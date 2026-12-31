// Player tank: tracked-vehicle physics, sprung hull, running gear, turret, overdrive, ramming,
// engine smoke, damage states and the wreck.
import * as THREE from 'three';
import { createTankModel } from './tankmodel.js';
import { PLAYER, TANK, FX } from './config.js';

export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const approach = (v, target, step) => v + clamp(target - v, -step, step);

export function createTank(scene, stats, levels) {
  const root = new THREE.Group(); root.name = 'PLAYER';
  const view = createTankModel();
  const { model, susp, turret, barrels } = view;
  root.add(model);
  scene.add(root);
  const turretBase = turret.position.clone();

  const tank = {
    root, view, pos: root.position, susp, turret, stats,
    yaw: PLAYER.spawn.yaw, yawRate: 0, vx: 0, vz: 0, speed: 0, slip: 0, throttle: 0,
    leftSpeed: 0, rightSpeed: 0, knockX: 0, knockZ: 0,
    hp: stats.maxHp, alive: true, turretRel: 0, cooldown: 0, lastFire: -9,
    pitch: 0, roll: 0, heave: 0, pv: 0, rv: 0, hv: 0, recoil: 0, barrelRecoil: [0, 0], twin: false,
    boost: 1, boosting: false, braking: false, state: 'idle', muzzle: 3.1,
    dustTimer: 0, exhaustTimer: 0, smokeTimer: 0, clankDist: 0, ramCooldown: new Map(), thudAt: -9, anim: 0,
  };

  /** local (x right, z back) -> world ground coordinates */
  const toWorld = (x, z, out = {}) => {
    const c = Math.cos(tank.yaw), s = Math.sin(tank.yaw);
    out.x = tank.pos.x + x * c + z * s; out.z = tank.pos.z - x * s + z * c;
    return out;
  };
  tank.toWorld = toWorld;

  tank.applyStats = s => { tank.stats = s; tank.twin = s.twin; };
  tank.applyLevels = lv => { view.setLevels(lv); tank.muzzle = view.muzzle; };
  tank.applyStats(stats);
  tank.applyLevels(levels);

  tank.stop = () => { tank.vx = tank.vz = tank.speed = tank.yawRate = tank.throttle = tank.knockX = tank.knockZ = 0; tank.boosting = false; };

  tank.place = ({ x, z, yaw }) => {
    tank.stop();
    tank.pos.set(x, 0, z); tank.yaw = yaw; tank.turretRel = 0;
    tank.pitch = tank.roll = tank.pv = tank.rv = tank.hv = tank.heave = 0; tank.boost = 1;
    root.rotation.y = yaw;
    wreck = null; turret.position.copy(turretBase); turret.rotation.set(0, 0, 0); susp.position.y = view.suspY; susp.rotation.set(0, 0, 0);
  };
  let wreck = null;
  tank.place(PLAYER.spawn);

  /** hangar drop-in after a respawn */
  tank.drop = () => { tank.heave = 0.9; tank.hv = 0; tank.pv = 0.8; };

  tank.die = () => {
    tank.stop();
    wreck = { t: 0, vy: 9, vx: (Math.random() - 0.5) * 2.4, spin: (Math.random() - 0.5) * 7, smoke: 0 };
  };

  /** firing: kick the turret back, rock the hull, shove the tank */
  tank.kick = (barrel, strength = 1) => {
    const rel = tank.turretRel, world = tank.yaw + rel;
    tank.pv += Math.cos(rel) * PLAYER.recoilKick * strength;
    tank.rv -= Math.sin(rel) * PLAYER.recoilKick * strength;
    tank.recoil = 0.16 * strength; tank.barrelRecoil[barrel] = 0.38 * strength;
    tank.knockX += Math.sin(world) * PLAYER.recoilNudge * strength;
    tank.knockZ += Math.cos(world) * PLAYER.recoilNudge * strength;
  };

  /** an incoming hit rocks the hull away from the source */
  tank.jolt = (dmg, sx, sz) => {
    const k = Math.min(1.1, 0.12 + dmg / 28);
    if (sx === undefined) { tank.hv += k * 1.2; return; }
    const rel = Math.atan2(-(sx - tank.pos.x), -(sz - tank.pos.z)) - tank.yaw;
    tank.pv -= Math.cos(rel) * k; tank.rv += Math.sin(rel) * k; tank.hv -= k * 0.6;
  };

  const probe = new THREE.Vector3(), p = {};

  function updateWreck(dt, fx) {
    wreck.t += dt;
    wreck.vy -= 18 * dt;
    turret.position.y += wreck.vy * dt;
    turret.position.x += wreck.vx * dt;
    if (turret.position.y < turretBase.y - 0.12) { turret.position.y = turretBase.y - 0.12; wreck.vy *= -0.3; wreck.spin *= 0.5; wreck.vx *= 0.5; }
    else { turret.rotation.x += wreck.spin * 0.35 * dt; turret.rotation.y += wreck.spin * dt; turret.rotation.z += wreck.spin * 0.2 * dt; }
    susp.position.y = approach(susp.position.y, view.suspY - 0.18, dt);
    susp.rotation.z = approach(susp.rotation.z, 0.09, dt * 0.4);
    wreck.smoke -= dt;
    if (wreck.smoke <= 0) {
      wreck.smoke = 0.07;
      fx.smoke(tank.pos.x + Math.random() - 0.5, 1.6, tank.pos.z + Math.random() - 0.5, 1.3, fx.colors.smoke, 1.4, 0.7);
      fx.fire(tank.pos.x + Math.random() - 0.5, 1.5, tank.pos.z + Math.random() - 0.5, 1.2 + Math.random());
    }
  }

  tank.update = (dt, input, game) => {
    const { world, fx, trails } = game, time = game.state.time, s = tank.stats;
    if (!tank.alive) { if (wreck) updateWreck(dt, fx); return; }

    // ---------- engine + drivetrain ----------
    const stick = clamp(input.throttle, -1, 1), steer = clamp(input.steer, -1, 1);
    tank.braking = input.brake;
    const wantBoost = input.boost && tank.boost > (tank.boosting ? 0 : TANK.boostMin) && stick > -0.1 && !input.brake;
    if (wantBoost && !tank.boosting) { game.sfx('turbo', 0.8); fx.shake = Math.max(fx.shake, 0.12); }
    tank.boosting = wantBoost;
    tank.boost = clamp(tank.boost + dt * (wantBoost ? -1 / TANK.boostTime : 1 / TANK.boostRecharge), 0, 1);
    // the engine spools up instead of answering instantly
    const goal = input.brake ? 0 : wantBoost ? 1 : stick;
    tank.throttle = approach(tank.throttle, goal, dt * (Math.abs(goal) > Math.abs(tank.throttle) ? TANK.spoolUp : TANK.spoolDown));

    const fwdX = -Math.sin(tank.yaw), fwdZ = -Math.cos(tank.yaw), rgtX = Math.cos(tank.yaw), rgtZ = -Math.sin(tank.yaw);
    let vF = tank.vx * fwdX + tank.vz * fwdZ, vL = tank.vx * rgtX + tank.vz * rgtZ;
    const top = s.speed * (wantBoost ? TANK.boostSpeed : 1) * (1 - TANK.turnDrag * Math.abs(steer));
    const target = tank.throttle * top * (tank.throttle < 0 ? TANK.reverse : 1);
    const power = TANK.accel * (s.speed / PLAYER.speed) * (wantBoost ? TANK.boostAccel : 1);
    if (input.brake) vF = approach(vF, 0, TANK.handbrake * dt);
    else if (Math.abs(goal) < 0.02) vF = approach(vF, 0, TANK.coast * dt);
    else if (target * vF < 0) vF = approach(vF, 0, TANK.brake * dt); // opposite lever = braking first
    else if (Math.abs(target) > Math.abs(vF)) { // torque falls off as the speed builds
      const u = Math.min(1, Math.abs(vF) / Math.max(1, top));
      vF = approach(vF, target, power * (1.25 - 0.8 * u * u) * dt);
    } else vF = approach(vF, target, TANK.coast * dt);
    const rough = world.roughness(tank.pos.x, tank.pos.z);
    vL *= Math.exp(-(input.brake ? TANK.slideGrip : TANK.grip - rough * 2) * dt); // tracks resist sideways motion

    // ---------- steering: differential tracks, works at a standstill ----------
    const speedFrac = Math.min(1, Math.abs(vF) / s.speed);
    const rate = TANK.pivotRate + (TANK.turnRate - TANK.pivotRate) * speedFrac;
    const wantRate = -steer * rate * (input.brake && speedFrac > 0.3 ? 1.35 : 1);
    const angAccel = Math.abs(wantRate) > Math.abs(tank.yawRate) && wantRate * tank.yawRate >= 0 ? TANK.yawAccel : TANK.yawBrake;
    tank.yawRate = approach(tank.yawRate, wantRate, angAccel * dt);
    const prevF = tank.speed;
    tank.yaw = wrap(tank.yaw + tank.yawRate * dt);
    tank.vx = fwdX * vF + rgtX * vL; tank.vz = fwdZ * vF + rgtZ * vL;
    tank.speed = vF; tank.slip = Math.abs(vL);

    const ox = tank.pos.x, oz = tank.pos.z;
    tank.pos.x += (tank.vx + tank.knockX) * dt;
    tank.pos.z += (tank.vz + tank.knockZ) * dt;
    const decay = Math.exp(-9 * dt); tank.knockX *= decay; tank.knockZ *= decay;

    ram(dt, game, time);
    collide(game, time);
    const moved = Math.hypot(tank.pos.x - ox, tank.pos.z - oz);

    // ---------- suspension ----------
    const accel = clamp((vF - prevF) / Math.max(dt, 1e-4), -24, 24);
    const lat = tank.yawRate * vF;
    const bump = rough * PLAYER.bumpGain * Math.min(1, (Math.abs(vF) + Math.abs(tank.yawRate) * 1.3) / s.speed);
    const n = (a, b) => Math.sin(tank.pos.x * a + tank.pos.z * b) * Math.sin(tank.pos.x * b * 0.73 - tank.pos.z * a * 1.31);
    const pitchTarget = accel * PLAYER.accelPitch / PLAYER.spring + n(2.9, 4.1) * 0.028 * bump;
    const rollTarget = -clamp(lat, -30, 30) * PLAYER.turnRoll / 14 + n(4.7, 2.3) * 0.032 * bump;
    tank.anim += dt;
    const idle = Math.sin(tank.anim * 38) * (0.004 + Math.abs(tank.throttle) * 0.004);
    const heaveTarget = n(5.3, 3.7) * 0.08 * bump;
    const sub = Math.ceil(dt / 0.012), h = dt / sub;
    for (let i = 0; i < sub; i++) {
      tank.pv += ((pitchTarget - tank.pitch) * PLAYER.spring - tank.pv * PLAYER.damping) * h; tank.pitch += tank.pv * h;
      tank.rv += ((rollTarget - tank.roll) * PLAYER.spring - tank.rv * PLAYER.damping) * h; tank.roll += tank.rv * h;
      tank.hv += ((heaveTarget - tank.heave) * 300 - tank.hv * 17) * h; tank.heave += tank.hv * h;
    }
    tank.pitch = clamp(tank.pitch, -0.16, 0.16); tank.roll = clamp(tank.roll, -0.14, 0.14);
    susp.rotation.set(tank.pitch, 0, tank.roll);
    susp.position.y = view.suspY + tank.heave + idle;
    root.rotation.y = tank.yaw;

    // ---------- turret + guns ----------
    tank.recoil *= Math.exp(-9 * dt);
    turret.position.set(turretBase.x + Math.sin(tank.turretRel) * tank.recoil, turretBase.y, turretBase.z + Math.cos(tank.turretRel) * tank.recoil);
    for (let i = 0; i < 2; i++) { tank.barrelRecoil[i] *= Math.exp(-8 * dt); barrels[i].position.z = -1.05 + tank.barrelRecoil[i]; }
    turret.rotation.set(0, tank.turretRel, 0);

    // ---------- running gear ----------
    // surface speed of each track: forward speed -/+ the rotation share
    tank.leftSpeed = vF - tank.yawRate * TANK.halfGauge;
    tank.rightSpeed = vF + tank.yawRate * TANK.halfGauge;
    view.roll(0, tank.leftSpeed * dt); view.roll(1, tank.rightSpeed * dt);
    for (let i = 0; i < 2; i++) {
      const x = i ? 1.2 : -1.2;
      view.sides[i].wheels.forEach((w, j) => {
        if (!w.road) return;
        toWorld(x, -1.2 + j * 0.6, p);
        w.node.position.y = w.y + Math.sin(p.x * 4.3 + p.z * 1.9) * Math.sin(p.z * 3.7 - p.x * 2.1) * 0.05 * rough;
      });
      // marks: under the rear half of each track, darker on loose ground and when skidding
      toWorld(x, 0.9, p);
      const scrub = clamp((tank.slip - 0.8) / 2.5 + (input.brake && Math.abs(vF) > 2 ? 0.5 : 0), 0, 1);
      trails.lane(`pl${i}`, p.x, p.z, rgtX, rgtZ, 0.62 + scrub * 0.12, clamp(0.34 + rough * 0.55 + scrub * 0.25, 0, 1));
    }

    animateKit(dt, time, vF);
    view.setCargo(game.state.cargo / s.cargo);
    effects(dt, game, moved, rough, stick, speedFrac);

    tank.state = tank.boosting ? 'boost' : input.brake ? 'brake' : vF > 0.6 ? 'drive' : vF < -0.6 ? 'reverse' : Math.abs(tank.yawRate) > 0.35 ? 'pivot' : 'idle';
  };

  // crates get flattened, fences go down and light robots are knocked aside
  function ram(dt, game, time) {
    const speed = Math.abs(tank.speed);
    for (const [u, t] of tank.ramCooldown) if (time - t > TANK.ramCooldown) tank.ramCooldown.delete(u);
    if (speed < TANK.ramSpeed) return;
    const dir = Math.sign(tank.speed);
    toWorld(0, -1.9 * dir, p);
    for (const d of game.world.destructibles) {
      if (!d.alive || d.type !== 'crate' || Math.hypot(d.x - p.x, d.z - p.z) > d.radius + 1.0) continue;
      game.combat.damageDestructible(d, 999);
      tank.vx *= 0.82; tank.vz *= 0.82; tank.pv -= 0.5 * dir;
      game.fx.impact(d.x, 0.7, d.z, 28, false); game.sfxAt('crunch', d.x, d.z); game.fx.shake = Math.max(game.fx.shake, 0.18);
    }
    for (const u of game.units) {
      if (!u.alive || u.isBoss || tank.ramCooldown.has(u)) continue;
      const dx = u.pos.x - p.x, dz = u.pos.z - p.z, d = Math.hypot(dx, dz);
      if (d > u.radius + 1.0) continue;
      tank.ramCooldown.set(u, time);
      u.pos.x += dx / (d || 1) * 1.1; u.pos.z += dz / (d || 1) * 1.1;
      tank.vx *= 0.7; tank.vz *= 0.7; tank.pv -= 0.7 * dir;
      game.fx.impact(u.pos.x, 1, u.pos.z, 30, false); game.sfxAt('crunch', u.pos.x, u.pos.z); game.fx.shake = Math.max(game.fx.shake, 0.22);
      game.combat.damageUnit(u, speed * TANK.ramDamage);
    }
  }

  // two circles along the hull; wall contact removes the inward velocity and can swing the hull
  function collide(game, time) {
    const world = game.world, fast = Math.abs(tank.speed) > TANK.fenceSpeed;
    const crush = col => {
      world.breakFence(col); tank.vx *= 0.72; tank.vz *= 0.72; tank.pv -= 0.6 * Math.sign(tank.speed);
      game.sfx('crunch'); game.fx.deathPop((col.minX + col.maxX) / 2, (col.minZ + col.maxZ) / 2, 0.5); game.fx.shake = Math.max(game.fx.shake, 0.2);
    };
    for (const off of [-PLAYER.halfLen, PLAYER.halfLen]) {
      toWorld(0, off, p);
      probe.set(p.x, 0, p.z);
      if (!world.resolve(probe, PLAYER.radius, fast ? crush : undefined)) continue;
      const nx = probe.x - p.x, nz = probe.z - p.z, len = Math.hypot(nx, nz);
      tank.pos.x += nx; tank.pos.z += nz;
      if (len < 1e-5) continue;
      const ux = nx / len, uz = nz / len, into = tank.vx * ux + tank.vz * uz;
      // an off-centre contact swings the hull away from the wall
      const rx = p.x - tank.pos.x + nx, rz = p.z - tank.pos.z + nz;
      tank.yawRate += clamp((rz * ux - rx * uz) * Math.min(0, into) * -0.045, -0.5, 0.5);
      if (into < 0) {
        tank.vx -= into * ux * 1.08; tank.vz -= into * uz * 1.08;
        if (into < -3.2 && time - tank.thudAt > 0.4) {
          tank.thudAt = time;
          const k = Math.min(1, -into / 9);
          game.sfx('thud', 0.5 + k * 0.5); game.fx.shake = Math.max(game.fx.shake, 0.3 * k);
          tank.pv += into * 0.12 * Math.sign(tank.speed || 1); tank.hv += k;
          game.fx.impact(tank.pos.x - ux * 2, 0.8, tank.pos.z - uz * 2, 14 * k, false);
          game.haptic(30);
        }
      }
    }
    tank.speed = -tank.vx * Math.sin(tank.yaw) - tank.vz * Math.cos(tank.yaw);
  }

  function animateKit(dt, time, vF) {
    for (const [name, node] of Object.entries(view.anim)) {
      if (name.startsWith('spin_fan')) node.rotation.y += dt * 14;
      else if (name.startsWith('spin_radar2')) node.rotation.y -= dt * 2.6;
      else if (name.startsWith('spin_radar')) node.rotation.y += dt * 1.8;
      else if (name.startsWith('spin_coil')) node.rotation.y += dt * (name.includes('_L') ? 4 : -4);
      else { // whip antennas lag behind the hull
        node.rotation.x = clamp(-tank.pv * 0.35 - tank.pitch * 2.2 + vF * 0.022, -0.5, 0.5) + Math.sin(time * 9) * 0.012;
        node.rotation.z = clamp(-tank.rv * 0.35 - tank.roll * 2.2 + tank.yawRate * 0.09, -0.4, 0.4);
      }
    }
  }

  function effects(dt, game, moved, rough, stick, speedFrac) {
    const { fx } = game, lv = view.levels;
    const fwdX = -Math.sin(tank.yaw), fwdZ = -Math.cos(tank.yaw);
    // dust thrown from the trailing end of each track
    const work = Math.max(speedFrac, Math.min(1, Math.abs(tank.yawRate) / TANK.pivotRate) * 0.75);
    tank.dustTimer -= dt;
    if (work > FX.dustSpeedFrac && rough > 0.1 && tank.dustTimer <= 0) {
      tank.dustTimer = (0.14 - 0.07 * work) / fx.density;
      const dir = Math.sign(tank.speed) || 1;
      for (const side of [-1, 1]) {
        toWorld(side * 1.25, 2.0 * (speedFrac < 0.25 ? side * Math.sign(tank.yawRate) : dir), p);
        fx.dust(p.x, p.z, 0.55 + work * 0.65 * rough + (tank.boosting ? 0.35 : 0), -fwdX * dir, -fwdZ * dir);
      }
      if (speedFrac > 0.55 && rough > 0.4) { toWorld((Math.random() < 0.5 ? -1 : 1) * 1.3, 1.9 * dir, p); fx.grit(p.x, p.z, -fwdX * dir, -fwdZ * dir); }
    }
    // exhaust follows the engine load
    const load = Math.min(1, Math.abs(stick) * (1.2 - speedFrac) + Math.abs(tank.yawRate) * 0.2);
    tank.exhaustTimer -= dt;
    if (tank.exhaustTimer <= 0) {
      tank.exhaustTimer = (tank.boosting ? 0.035 : 0.24 - load * 0.18) / fx.density;
      const y = lv.speed >= 1 ? 1.9 : 1.5;
      for (const side of [-1, 1]) {
        toWorld(side * 0.62, 2.15, p);
        fx.smoke(p.x, y + tank.heave, p.z, 0.3 + load * 0.45, fx.colors.smoke, 0.5 + load * 0.3, 0.22 + load * 0.35);
        if (tank.boosting) { toWorld(side * (lv.speed >= 5 ? 1.0 : 0.62), lv.speed >= 5 ? 2.45 : 2.2, p); fx.fire(p.x, lv.speed >= 5 ? 1.45 : y, p.z, 0.9 + Math.random() * 0.5); }
      }
    }
    // damage: smoke below half health, flames below a quarter
    const hp = tank.hp / tank.stats.maxHp;
    tank.smokeTimer -= dt;
    if (hp < 0.5 && tank.smokeTimer <= 0) {
      tank.smokeTimer = (hp < 0.25 ? 0.08 : 0.2) / fx.density;
      toWorld((Math.random() - 0.5) * 1.2, 1.3 + Math.random() * 0.4, p);
      fx.smoke(p.x, 1.7, p.z, 0.8, fx.colors.smoke, 1.1, 0.6);
      if (hp < 0.25) fx.fire(p.x, 1.55, p.z, 0.7 + Math.random() * 0.6);
    }
    tank.clankDist += moved + Math.abs(tank.yawRate) * TANK.halfGauge * dt;
    if (tank.clankDist > 0.85) { tank.clankDist %= 0.85; game.sfx('clank', 0.18 + speedFrac * 0.2); }
  }

  return tank;
}
