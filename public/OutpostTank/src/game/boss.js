// BOSS-TANK-01: permanent crater guardian with a respawn ladder.
import * as THREE from 'three';
import { LAYOUT } from '../map/layout.js';
import { buildAsset } from '../registry.js';
import { compact } from './meshutil.js';
import { BOSS, FX } from './config.js';
import { wrap, clamp } from './tank.js';
import { totalLevels } from './upgrades.js';

export const bossMaxHp = state => Math.round(BOSS.hp * (1 + BOSS.hpPerUpgrade * totalLevels(state.levels)) * (1 + BOSS.hpPerKill * state.bossKills));

export function createBoss(scene, state) {
  const root = new THREE.Group(); root.name = 'BOSS';
  const model = buildAsset('BOSS-TANK-01');
  compact(model, ['BOSS_turret', 'BOSS_cannon_L', 'BOSS_cannon_R']);
  root.add(model); scene.add(root);
  const turret = model.getObjectByName('BOSS_turret');
  const cannons = ['BOSS_cannon_L', 'BOSS_cannon_R'].map(n => model.getObjectByName(n));
  const cannonZ = cannons.map(c => c.position.z);
  const home = { x: LAYOUT.bossZone.x, z: LAYOUT.bossZone.z }, R = LAYOUT.bossZone.r;

  const boss = {
    isBoss: true, name: 'Boss', root, pos: root.position, radius: BOSS.radius, home, zoneRadius: R,
    hp: 0, maxHp: 0, alive: true, state: 'idle', yaw: Math.PI, quiet: 0, dying: 0,
    rise: 0, waiting: false, turretRel: 0, cannonTimer: 1, volleyTimer: 4, recoil: 0, patrolTimer: 0, goal: { x: home.x, z: home.z }, trackDist: 0, dustTimer: 0,

    spawn() {
      this.maxHp = bossMaxHp(state); this.hp = this.maxHp; this.salvo = BOSS.volleyPhases[0].count; this.alive = true; this.state = 'idle'; this.quiet = 0; this.dying = 0;
      this.pos.set(home.x, 0, home.z); this.yaw = Math.PI; this.turretRel = 0; root.visible = true; root.rotation.y = this.yaw;
    },
    /** upgrades bought while the boss rests raise its HP */
    rescale() {
      if (!this.alive || this.state !== 'idle' || this.hp < this.maxHp) return;
      this.maxHp = this.hp = bossMaxHp(state);
    },
    takeDamage(dmg, game) {
      this.hp -= dmg;
      // shooting it from outside the crater still wakes it, as long as you are within its chase limit
      const p = game.player.pos;
      if (Math.hypot(p.x - home.x, p.z - home.z) <= R + BOSS.chasePad) {
        if (this.state === 'idle' && this.hp > 0) { game.sfx('boss_wake'); game.toast('Krater Muhafızı uyandı', 'danger'); }
        this.state = 'aggro';
      }
    },
    die(game) {
      this.alive = false; this.state = 'dying'; this.hp = 0; this.dying = 2.4; this.boom = 0;
      state.bossKills++; state.balance += BOSS.bankedBonus; /* saved together with the kill */ this.quiet = BOSS.quietTime; state.persist();
      game.sfx('bigExplosion');
    },

    update(dt, game) {
      const { player, world, fx, combat } = game;
      if (this.state === 'dying') {
        this.dying -= dt; this.boom -= dt;
        if (this.boom <= 0) {
          this.boom = 0.22;
          fx.explosion(this.pos.x + (Math.random() - 0.5) * 4, 1 + Math.random() * 2, this.pos.z + (Math.random() - 0.5) * 4, 1.1);
          game.sfx('explosion');
        }
        root.rotation.z = Math.sin(this.dying * 40) * 0.03;
        if (this.dying <= 0) {
          root.visible = false; root.rotation.z = 0; this.state = 'dead';
          fx.explosion(this.pos.x, 2, this.pos.z, 3); fx.deathPop(this.pos.x, this.pos.z, 2); fx.shockwave(this.pos.x, this.pos.z, 12); fx.shake = 1;
          game.sfx('bigExplosion');
          game.onBossDead(this.pos.x, this.pos.z);
        }
        return;
      }
      if (this.state === 'dead') {
        this.quiet = Math.max(0, this.quiet - dt);
        this.waiting = this.quiet <= 0 && player.alive && Math.hypot(player.pos.x - home.x, player.pos.z - home.z) < R + BOSS.spawnClear;
        if (this.quiet <= 0 && !this.waiting) {
          this.spawn(); this.rise = BOSS.rise; model.position.y = -3.6;
          game.toast('Krater Muhafızı geri döndü', 'danger'); /* its roar: director.js, as it digs out */
        }
        return;
      }

      if (this.rise > 0) {
        this.rise = Math.max(0, this.rise - dt);
        const k = this.rise / BOSS.rise;
        model.position.y = -3.6 * k * k;
        if (Math.random() < dt * 30 * fx.density) fx.dust(this.pos.x + (Math.random() - 0.5) * 5, this.pos.z + (Math.random() - 0.5) * 6, 1.8);
        return;
      }

      const was = this.state;
      const dx = player.pos.x - this.pos.x, dz = player.pos.z - this.pos.z, dist = Math.hypot(dx, dz);
      const fromHome = Math.hypot(player.pos.x - home.x, player.pos.z - home.z);
      if (player.alive && fromHome <= BOSS.aggroRadius) this.state = 'aggro';
      if (this.state === 'aggro' && (!player.alive || fromHome > R + BOSS.chasePad)) this.state = 'return';

      // wake-up and retreat are announced once, on the change
      if (this.state === 'aggro' && was === 'idle') { game.sfx('boss_wake'); game.toast('Krater Muhafızı uyandı', 'danger'); fx.shake = Math.max(fx.shake, 0.5); }
      if (this.state === 'return' && was === 'aggro' && player.alive) game.toast('Krater Muhafızı geri çekiliyor — zırhı merkezde yenilenir');

      let goalX = this.pos.x, goalZ = this.pos.z, speed = 0;
      if (this.state === 'aggro') {
        if (dist > BOSS.keep) { goalX = player.pos.x; goalZ = player.pos.z; speed = BOSS.speed; }
      } else if (this.state === 'return') {
        goalX = home.x; goalZ = home.z; speed = BOSS.speed * 1.4;
        if (Math.hypot(home.x - this.pos.x, home.z - this.pos.z) < 1) { this.state = 'idle'; this.maxHp = this.hp = bossMaxHp(state); this.salvo = BOSS.volleyPhases[0].count; }
      } else {
        this.patrolTimer -= dt;
        if (this.patrolTimer <= 0) {
          this.patrolTimer = 7 + Math.random() * 4;
          const a = Math.random() * 6.28, r = Math.random() * BOSS.patrolRadius;
          this.goal.x = home.x + Math.cos(a) * r; this.goal.z = home.z + Math.sin(a) * r;
        }
        goalX = this.goal.x; goalZ = this.goal.z;
        speed = Math.hypot(goalX - this.pos.x, goalZ - this.pos.z) > 0.6 ? BOSS.speed * 0.4 : 0;
      }

      const ox = this.pos.x, oz = this.pos.z;
      const gx = goalX - this.pos.x, gz = goalZ - this.pos.z;
      let heading = null;
      if (speed > 0 && Math.hypot(gx, gz) > 0.3) heading = Math.atan2(-gx, -gz);
      else if (this.state === 'aggro') heading = Math.atan2(-dx, -dz);
      if (heading !== null) {
        const diff = wrap(heading - this.yaw);
        this.yaw = wrap(this.yaw + clamp(diff, -BOSS.turnRate * dt, BOSS.turnRate * dt));
        if (speed > 0 && Math.cos(diff) > 0.4) { this.pos.x -= Math.sin(this.yaw) * speed * dt; this.pos.z -= Math.cos(this.yaw) * speed * dt; }
      }
      world.resolve(this.pos, this.radius, c => { world.breakFence(c); fx.impact(this.pos.x, 1, this.pos.z, 30, true); game.sfxAt('crunch', this.pos.x, this.pos.z); });
      const hx = this.pos.x - home.x, hz = this.pos.z - home.z, hd = Math.hypot(hx, hz), limit = R + BOSS.chasePad;
      if (hd > limit) { this.pos.x = home.x + hx / hd * limit; this.pos.z = home.z + hz / hd * limit; }
      if (player.alive) { // solid against the player
        const sx = player.pos.x - this.pos.x, sz = player.pos.z - this.pos.z, sd = Math.hypot(sx, sz), min = this.radius + 1.6;
        if (sd < min && sd > 0.01) { player.pos.x += sx / sd * (min - sd); player.pos.z += sz / sd * (min - sd); }
      }

      // turret leads a moving target: driving in a straight line or circle gets hit, changing direction dodges
      const vx = -Math.sin(player.yaw) * player.speed, vz = -Math.cos(player.yaw) * player.speed;
      const flight = dist / BOSS.cannonSpeed * BOSS.lead;
      const wantRel = this.state === 'aggro' ? wrap(Math.atan2(-(dx + vx * flight), -(dz + vz * flight)) - this.yaw) : Math.sin(state.time * 0.35) * 0.9;
      const diff = wrap(wantRel - this.turretRel);
      this.turretRel = wrap(this.turretRel + clamp(diff, -BOSS.turretRate * dt, BOSS.turretRate * dt));
      turret.rotation.y = this.turretRel;
      this.recoil *= Math.exp(-7 * dt);
      cannons.forEach((c, i) => { c.position.z = cannonZ[i] + this.recoil; });

      if (this.state === 'aggro') {
        this.cannonTimer -= dt; this.volleyTimer -= dt;
        const yaw = this.yaw + this.turretRel;
        if (this.cannonTimer <= 0 && dist <= BOSS.range && Math.abs(diff) < 0.2) {
          this.cannonTimer = BOSS.cannonInterval; this.recoil = 0.5;
          const fdx = -Math.sin(yaw), fdz = -Math.cos(yaw), rdx = Math.cos(yaw), rdz = -Math.sin(yaw);
          for (const s of [-0.5, 0.5]) combat.fire({
            owner: 'enemy', kind: 'boss', x: this.pos.x + fdx * 3.4 + rdx * s, y: 2.7, z: this.pos.z + fdz * 3.4 + rdz * s,
            fromX: this.pos.x, fromZ: this.pos.z, yaw, speed: BOSS.cannonSpeed, damage: BOSS.cannonDamage, range: BOSS.range, splash: BOSS.cannonSplash,
          });
        }
        if (this.volleyTimer <= 0) {
          this.volleyTimer = BOSS.volleyInterval;
          const count = BOSS.volleyPhases.find(ph => this.hp / this.maxHp > ph.above)?.count ?? BOSS.volleyPhases.at(-1).count;
          if (count > this.salvo) game.toast('Krater Muhafızı ateşini artırdı', 'danger');
          this.salvo = count;
          for (let i = 0; i < count; i++) {
            // rocket 0 punishes standing still, 1 and 2 cut off the escape route, the rest scatter
            const a = Math.random() * 6.28, r = i < 3 ? 0 : 1.5 + Math.random() * BOSS.volleySpread, delay = BOSS.volleyDelay + i * 0.14;
            const k = i === 1 ? delay * 0.45 : i === 2 ? delay * 0.8 : i > 2 ? delay * 0.5 : 0;
            combat.lob(this.pos.x, 3.2, this.pos.z, player.pos.x + vx * k + Math.cos(a) * r, player.pos.z + vz * k + Math.sin(a) * r, delay, BOSS.volleyDamage, BOSS.volleyRadius);
          }
          game.sfx('boss_volley');
        }
      } else { this.cannonTimer = Math.max(this.cannonTimer, 0.8); this.volleyTimer = Math.max(this.volleyTimer, 3); }

      // ambient + trails
      const moved = Math.hypot(this.pos.x - ox, this.pos.z - oz);
      model.position.y = Math.sin(state.time * (this.state === 'aggro' ? 9 : 2.5)) * 0.015;
      root.rotation.y = this.yaw;
      this.trackDist += moved;
      for (const s of [-1, 1]) game.trails.lane(`boss${s}`, this.pos.x + Math.cos(this.yaw) * 1.9 * s, this.pos.z - Math.sin(this.yaw) * 1.9 * s, Math.cos(this.yaw), -Math.sin(this.yaw), 1.0, 0.75);
      this.dustTimer -= dt;
      if (moved / dt > BOSS.speed * FX.dustSpeedFrac && this.dustTimer <= 0) {
        this.dustTimer = 0.14 / fx.density;
        const bx = Math.sin(this.yaw), bz = Math.cos(this.yaw);
        for (const s of [-2, 2]) fx.dust(this.pos.x + bx * 2.8 + bz * s, this.pos.z + bz * 2.8 - bx * s, 1.3);
      }
      if (this.hp < this.maxHp * 0.4 && Math.random() < dt * 8) fx.smoke(this.pos.x, 3, this.pos.z, 1.2, fx.colors.smoke, 1.2);
    },
  };
  boss.spawn();
  return boss;
}
