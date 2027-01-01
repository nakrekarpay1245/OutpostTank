// One robot: model, movement, attack and animation. Zone rules live in zones.js.
import * as THREE from 'three';
import { buildAsset } from '../registry.js';
import { compact } from './meshutil.js';
import { ENEMIES, ZONES, FX } from './config.js';
import { wrap, clamp } from './tank.js';

const PIVOTS = {
  'EN-D1': ['D1_saw', 'D1_arm_saw'], 'EN-D2': ['D2_gun_arm'],
  'EN-D3': ['D3_cannon', 'D3_leg_1', 'D3_leg_2', 'D3_leg_3', 'D3_leg_4', 'D3_leg_FL', 'D3_leg_FR', 'D3_leg_BL', 'D3_leg_BR'],
  'EN-D4': ['D4_rocket_pod'],
};
const ASSET = { 'EN-D1': 'EN-D1-SAW-01', 'EN-D2': 'EN-D2-BOX-01', 'EN-D3': 'EN-D3-TUR-01', 'EN-D4': 'EN-D4-ROK-01' };
const protos = new Map();
function makeModel(type) { // build + merge once per type, then clone (geometry and materials shared)
  if (!protos.has(type)) {
    const m = buildAsset(ASSET[type]);
    const pivots = [...PIVOTS[type]];
    m.traverse(o => { if (o.name.startsWith('D3_leg_') && o.isGroup) pivots.push(o.name); });
    compact(m, pivots);
    protos.set(type, m);
  }
  return protos.get(type).clone(true);
}

const probe = new THREE.Vector3();

export class Enemy {
  constructor(scene, type, zone, index) {
    this.type = type; this.def = ENEMIES[type]; this.zone = zone; this.index = index;
    this.root = new THREE.Group(); this.root.name = `${type}_${index}`;
    this.body = makeModel(type); this.root.add(this.body); scene.add(this.root);
    this.baseYaw = this.body.rotation.y; this.look = 0;
    this.pos = this.root.position; this.radius = this.def.radius; this.maxHp = this.def.hp;
    this.saw = this.body.getObjectByName('D1_saw');
    this.arm = this.body.getObjectByName(type === 'EN-D1' ? 'D1_arm_saw' : 'D2_gun_arm');
    this.aimNode = this.body.getObjectByName('D3_cannon') || this.body.getObjectByName('D4_rocket_pod');
    this.legs = []; this.body.traverse(o => { if (o.name.startsWith('D3_leg_') && o.isGroup) this.legs.push(o); });
    this.home = { x: 0, z: 0 }; this.goal = { x: 0, z: 0 };
    this.spawn();
  }

  randomPoint(out) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * this.zone.r * 0.8;
    out.x = this.zone.x + Math.cos(a) * r; out.z = this.zone.z + Math.sin(a) * r;
    return out;
  }

  spawn() {
    const n = this.zone.robots.length, a = this.index / n * Math.PI * 2 + 0.6, r = Math.min(4, this.zone.r * 0.6);
    this.home.x = this.zone.x + (n > 1 ? Math.cos(a) * r : 0); this.home.z = this.zone.z + (n > 1 ? Math.sin(a) * r : 0);
    this.pos.set(this.home.x, 0, this.home.z);
    this.yaw = Math.random() * 6.28; this.hp = this.maxHp; this.alive = true; this.state = 'idle';
    this.wander = Math.random() * ZONES.wanderMax; this.cooldown = 1; this.burstLeft = 0; this.burstTimer = 0;
    this.trackDist = 0; this.dustTimer = 0; this.phase = Math.random() * 9; this.flinch = 0; this.respawnTimer = 0; this.sinceHit = 99;
    this.windup = 0; this.rise = 0;
    this.body.position.y = 0; this.body.scale.set(1, 1, 1);
    this.root.visible = true; this.root.rotation.y = this.yaw;
  }

  /** respawn: dig out of the ground instead of popping into existence */
  emerge() { this.spawn(); this.rise = ZONES.spawnRise; this.body.position.y = -1.6; }

  die() { this.alive = false; this.state = 'dead'; this.hp = 0; this.root.visible = false; }

  // D1 and D4 run on tracks (continuous ribbons); D2 and D3 walk (alternating prints)
  leaveMarks(trails, walking) {
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw), half = this.def.gauge * 0.55;
    if (this.type === 'EN-D1' || this.type === 'EN-D4') {
      this.lanes ||= [`${this.root.id}-1`, `${this.root.id}1`]; // built once, not per frame
      for (let i = 0; i < 2; i++) { const s = i * 2 - 1; trails.lane(this.lanes[i], this.pos.x + rx * half * s, this.pos.z + rz * half * s, rx, rz, 0.34, 0.5); }
    } else if (walking && this.trackDist > 0.8) {
      this.trackDist = 0; this.foot = -(this.foot || 1);
      trails.stamp(this.pos.x + rx * half * this.foot, this.pos.z + rz * half * this.foot, this.yaw, 0.4, 0.45, 0.55);
    }
  }

  takeDamage(dmg) { this.hp -= dmg; this.flinch = 1; this.sinceHit = 0; }

  update(dt, game) {
    if (!this.alive) return;
    this.sinceHit += dt;
    const { player, world, fx, combat } = game, d = this.def;
    const dx = player.pos.x - this.pos.x, dz = player.pos.z - this.pos.z, dist = Math.hypot(dx, dz);
    let goalX = this.pos.x, goalZ = this.pos.z, speed = 0, face = null;

    if (this.rise > 0) {
      this.rise = Math.max(0, this.rise - dt);
      const k = this.rise / ZONES.spawnRise;
      this.body.position.y = -1.6 * k * k;
      this.flinch = Math.max(0, this.flinch - dt * 7);
      if (dist < 45 && Math.random() < dt * 22 * fx.density) fx.dust(this.pos.x + (Math.random() - 0.5) * 1.8, this.pos.z + (Math.random() - 0.5) * 1.8, 0.9);
      return;
    }

    if (this.state === 'chase') {
      face = Math.atan2(-dx, -dz);
      if (dist > d.keep) { goalX = player.pos.x; goalZ = player.pos.z; speed = d.speed; }
      else if (d.weapon !== 'saw' && dist < d.keep * 0.55) { goalX = this.pos.x - dx; goalZ = this.pos.z - dz; speed = d.speed * 0.6; }
      // ranged robots also close in when a wall blocks the shot
      if (d.weapon !== 'saw' && speed === 0 && !world.lineOfSight(this.pos.x, this.pos.z, player.pos.x, player.pos.z)) { goalX = player.pos.x; goalZ = player.pos.z; speed = d.speed; }
    } else if (this.state === 'return') {
      goalX = this.home.x; goalZ = this.home.z; speed = d.speed;
      if (Math.hypot(goalX - this.pos.x, goalZ - this.pos.z) < 0.8) { this.hp = this.maxHp; this.state = 'idle'; this.wander = 2; speed = 0; }
    } else {
      this.wander -= dt;
      if (this.wander <= 0) {
        this.randomPoint(this.goal); this.state = 'walk';
        this.wander = ZONES.wanderMin + Math.random() * (ZONES.wanderMax - ZONES.wanderMin);
      }
      if (this.state === 'walk') {
        goalX = this.goal.x; goalZ = this.goal.z; speed = d.speed * 0.45;
        if (Math.hypot(goalX - this.pos.x, goalZ - this.pos.z) < 0.5) { this.state = 'idle'; speed = 0; }
      }
    }

    const ox = this.pos.x, oz = this.pos.z;
    let heading = face;
    if (speed > 0) {
      const gx = goalX - this.pos.x, gz = goalZ - this.pos.z, len = Math.hypot(gx, gz) || 1;
      this.pos.x += gx / len * speed * dt; this.pos.z += gz / len * speed * dt;
      if (heading === null) heading = Math.atan2(-gx, -gz);
    }
    if (heading !== null) this.yaw = wrap(this.yaw + clamp(wrap(heading - this.yaw), -5 * dt, 5 * dt));
    this.returnTime = this.state === 'return' ? (this.returnTime || 0) + dt : 0;
    if (this.returnTime < ZONES.returnGhostAfter) world.resolve(this.pos, this.radius);
    // never outside the leash circle
    const cx = this.pos.x - this.zone.x, cz = this.pos.z - this.zone.z, cd = Math.hypot(cx, cz), limit = this.zone.r + ZONES.leashPad;
    if (cd > limit) { this.pos.x = this.zone.x + cx / cd * limit; this.pos.z = this.zone.z + cz / cd * limit; }
    const moved = Math.hypot(this.pos.x - ox, this.pos.z - oz), walking = moved > dt * 0.4;

    // ---------- attack ----------
    this.cooldown -= dt;
    if (this.state === 'chase' && player.alive) {
      if (d.weapon === 'saw') {
        if (dist < d.range && this.cooldown <= 0) { this.cooldown = d.cooldown; combat.damagePlayer(d.damage, this.pos.x, this.pos.z); game.sfxAt('saw', this.pos.x, this.pos.z); fx.impact(player.pos.x - dx / dist * 1.6, 1, player.pos.z - dz / dist * 1.6, 6, false); }
      } else if (dist <= d.range && this.cooldown <= 0 && world.lineOfSight(this.pos.x, this.pos.z, player.pos.x, player.pos.z)) {
        this.cooldown = d.cooldown;
        if (d.weapon === 'burst') { this.burstLeft = d.burst; this.burstTimer = 0; }
        else { this.windup = ZONES.windup[d.weapon]; game.sfxAt(`charge_${d.weapon}`, this.pos.x, this.pos.z); }
      }
    }
    // the big shots charge up first: a swelling glow at the muzzle, then the round leaves
    let charge = 0;
    if (this.windup > 0) {
      if (this.state !== 'chase' || !player.alive) this.windup = 0;
      else {
        this.windup -= dt;
        charge = 1 - Math.max(0, this.windup) / ZONES.windup[d.weapon];
        const aim = Math.atan2(-dx, -dz), y = d.weapon === 'rocket' ? 1.7 : 1.1;
        fx.charge(this.pos.x - Math.sin(aim) * 1.4, y, this.pos.z - Math.cos(aim) * 1.4, charge);
        if (this.windup <= 0 && world.lineOfSight(this.pos.x, this.pos.z, player.pos.x, player.pos.z)) {
          // veteran zones (zone.lead) fire where the tank is heading: circling alone no longer dodges
          const k = (this.zone.lead || 0) * dist / d.shotSpeed * player.speed;
          this.shoot(combat, k ? Math.atan2(-(dx - Math.sin(player.yaw) * k), -(dz - Math.cos(player.yaw) * k)) : aim, d.weapon);
        }
      }
    }
    if (this.burstLeft > 0) {
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) { this.burstLeft--; this.burstTimer = d.burstGap; this.shoot(combat, Math.atan2(-dx, -dz) + (Math.random() - 0.5) * 0.1, 'burst'); }
    }

    // ---------- animation ----------
    this.phase += moved * 4;
    this.flinch = Math.max(0, this.flinch - dt * 7);
    this.body.position.y = walking ? Math.abs(Math.sin(this.phase)) * 0.07 : Math.sin(game.state.time * 2 + this.index) * 0.012;
    this.body.rotation.z = walking && this.type === 'EN-D1' ? Math.sin(this.phase) * 0.06 : 0;
    // standing guard, each robot glances about in its own time; it squares up as soon as it moves or fights
    const look = !walking && this.state === 'idle' ? Math.sin(game.state.time * 0.6 + this.phase * 3) * Math.sin(game.state.time * 0.23 + this.index * 2) * 0.5 : 0;
    this.look += (look - this.look) * Math.min(1, dt * 6);
    this.body.rotation.y = this.baseYaw + this.look;
    const f = 1 + this.flinch * 0.09 + charge * 0.07; this.body.scale.set(f, 2 - f, f);
    const chasing = this.state === 'chase';
    if (this.saw) this.saw.rotation.x += dt * (chasing ? 18 : 1);
    if (this.arm) this.arm.rotation.x = chasing ? (this.type === 'EN-D1' && dist < d.range + 1 ? 0.4 + Math.sin(game.state.time * 12) * 0.45 : 0.5) : Math.sin(game.state.time * 1.3 + this.index) * 0.08;
    if (this.aimNode) {
      const rel = chasing ? wrap(Math.atan2(-dx, -dz) - this.yaw) : Math.sin(game.state.time * 0.5 + this.index) * 0.4;
      this.aimNode.rotation.y += wrap(rel - this.aimNode.rotation.y) * (1 - Math.exp(-6 * dt));
    }
    this.legs.forEach((l, i) => { l.rotation.x = walking ? Math.sin(this.phase + i * 1.9) * 0.28 : 0; });
    this.root.rotation.y = this.yaw;

    this.trackDist += moved;
    if (dist < ZONES.fxRange) this.leaveMarks(game.trails, walking);
    this.dustTimer -= dt;
    if (walking && moved / dt > d.speed * FX.dustSpeedFrac && this.dustTimer <= 0 && dist < 45) {
      this.dustTimer = (this.type === 'EN-D1' ? 0.22 : 0.16) / fx.density;
      const bx = Math.sin(this.yaw), bz = Math.cos(this.yaw), side = this.type === 'EN-D1' ? (Math.sin(this.phase) > 0 ? 0.4 : -0.4) : 0; // D1 kicks up per foot
      fx.dust(this.pos.x + bx * 0.9 + bz * side, this.pos.z + bz * 0.9 - bx * side, this.type === 'EN-D1' ? 0.45 : 0.7);
    }
  }

  shoot(combat, yaw, weapon) {
    const d = this.def, fx = -Math.sin(yaw), fz = -Math.cos(yaw), y = weapon === 'rocket' ? 1.5 : 0.95;
    combat.fire({
      owner: 'enemy', kind: weapon, x: this.pos.x + fx * 1.2, y, z: this.pos.z + fz * 1.2, fromX: this.pos.x, fromZ: this.pos.z,
      yaw, speed: d.shotSpeed, damage: d.damage, range: d.range, splash: d.splash || 0,
    });
  }
}
