// Player tank: arcade drive, spring-damper suspension, turret pivot, barrel setup, track marks and dust.
import * as THREE from 'three';
import { buildAsset } from '../registry.js';
import { compact } from './meshutil.js';
import { PLAYER, FX } from './config.js';

export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export function createTank(scene, stats) {
  const root = new THREE.Group(); root.name = 'PLAYER';
  const model = buildAsset('PL_TANK');
  const susp = new THREE.Group(); susp.name = 'PL_suspension'; susp.position.y = 0.7;
  for (const child of [...model.children]) {
    if (child.name.startsWith('PL_track_')) continue; // tracks stay planted
    model.remove(child); child.position.y -= 0.7; susp.add(child);
  }
  model.add(susp);
  model.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  compact(model, ['PL_suspension', 'PL_turret', 'PL_barrel_L', 'PL_barrel_R', 'PL_track_L', 'PL_track_R']);
  root.add(model);
  scene.add(root);
  const turret = model.getObjectByName('PL_turret');
  const barrels = [model.getObjectByName('PL_barrel_L'), model.getObjectByName('PL_barrel_R')];
  const turretZ = turret.position.z;

  const tank = {
    root, pos: root.position, yaw: PLAYER.spawn.yaw, speed: 0, knockX: 0, knockZ: 0,
    hp: stats.maxHp, alive: true, turretRel: 0, cooldown: 0, lastFire: -9,
    pitch: 0, roll: 0, heave: 0, pv: 0, rv: 0, hv: 0, recoil: 0, barrelRecoil: [0, 0], twin: false,
    trackDist: 0, dustTimer: 0, stats, susp, turret,
  };
  tank.pos.set(PLAYER.spawn.x, 0, PLAYER.spawn.z);

  tank.applyStats = s => {
    tank.stats = s; tank.twin = s.twin;
    barrels[0].position.x = s.twin ? -0.35 : 0;
    barrels[1].visible = s.twin;
  };
  tank.applyStats(stats);

  tank.place = ({ x, z, yaw }) => {
    tank.pos.set(x, 0, z); tank.yaw = yaw; tank.speed = tank.knockX = tank.knockZ = 0; tank.turretRel = 0;
    tank.pitch = tank.roll = tank.pv = tank.rv = tank.hv = tank.heave = 0; root.rotation.y = yaw;
  };
  tank.place(PLAYER.spawn);

  /** firing: kick the turret back, rock the hull, nudge the tank */
  tank.kick = (barrel, strength = 1) => {
    const rel = tank.turretRel, world = tank.yaw + rel;
    tank.pv += Math.cos(rel) * PLAYER.recoilKick * strength;
    tank.rv -= Math.sin(rel) * PLAYER.recoilKick * strength;
    tank.recoil = 0.16 * strength; tank.barrelRecoil[barrel] = 0.34 * strength;
    tank.knockX += Math.sin(world) * PLAYER.recoilNudge * strength;
    tank.knockZ += Math.cos(world) * PLAYER.recoilNudge * strength;
  };

  tank.update = (dt, move, world, fx, time) => {
    const s = tank.stats, mag = tank.alive ? Math.min(1, Math.hypot(move.x, move.z)) : 0;
    const prevSpeed = tank.speed;
    let target = 0, yawRate = 0;
    if (mag > 0.01) {
      const want = Math.atan2(-move.x, -move.z), diff = wrap(want - tank.yaw);
      const step = clamp(diff * (1 - Math.exp(-dt / PLAYER.turnTau)), -PLAYER.maxTurnRate * dt, PLAYER.maxTurnRate * dt);
      tank.yaw = wrap(tank.yaw + step);
      yawRate = step / Math.max(dt, 1e-4);
      // pull away only once the hull points roughly the right way
      target = s.speed * mag * clamp((Math.cos(diff) - Math.cos(PLAYER.driveCone)) / (1 - Math.cos(PLAYER.driveCone)) * 1.4, 0, 1);
    }
    const rate = target > tank.speed ? PLAYER.accel : PLAYER.brake;
    tank.speed += clamp(target - tank.speed, -rate * dt, rate * dt);

    const fx0 = -Math.sin(tank.yaw), fz0 = -Math.cos(tank.yaw);
    const ox = tank.pos.x, oz = tank.pos.z;
    tank.pos.x += (fx0 * tank.speed + tank.knockX) * dt;
    tank.pos.z += (fz0 * tank.speed + tank.knockZ) * dt;
    const decay = Math.exp(-9 * dt); tank.knockX *= decay; tank.knockZ *= decay;

    // two circles along the hull
    for (const off of [PLAYER.halfLen, -PLAYER.halfLen]) {
      probe.set(tank.pos.x + fx0 * off, 0, tank.pos.z + fz0 * off);
      const px = probe.x, pz = probe.z;
      if (world.resolve(probe, PLAYER.radius)) { tank.pos.x += probe.x - px; tank.pos.z += probe.z - pz; }
    }
    const moved = Math.hypot(tank.pos.x - ox, tank.pos.z - oz);
    const actual = moved / Math.max(dt, 1e-4);
    if (tank.speed > 0.5 && actual < tank.speed * 0.4) tank.speed = Math.max(actual, tank.speed - 40 * dt); // ran into something

    // ---------- suspension ----------
    const accel = clamp((tank.speed - prevSpeed) / Math.max(dt, 1e-4), -24, 24);
    const lat = yawRate * tank.speed;
    const rough = world.roughness(tank.pos.x, tank.pos.z) * PLAYER.bumpGain * Math.min(1, tank.speed / s.speed);
    const n = (a, b) => Math.sin(tank.pos.x * a + tank.pos.z * b) * Math.sin(tank.pos.x * b * 0.73 - tank.pos.z * a * 1.31);
    const pitchTarget = accel * PLAYER.accelPitch / PLAYER.spring + n(2.9, 4.1) * 0.022 * rough;
    const rollTarget = -clamp(lat, -45, 45) * PLAYER.turnRoll / 40 + n(4.7, 2.3) * 0.028 * rough;
    const heaveTarget = n(5.3, 3.7) * 0.07 * rough;
    const sub = Math.ceil(dt / 0.012), h = dt / sub;
    for (let i = 0; i < sub; i++) {
      tank.pv += ((pitchTarget - tank.pitch) * PLAYER.spring - tank.pv * PLAYER.damping) * h; tank.pitch += tank.pv * h;
      tank.rv += ((rollTarget - tank.roll) * PLAYER.spring - tank.rv * PLAYER.damping) * h; tank.roll += tank.rv * h;
      tank.hv += ((heaveTarget - tank.heave) * 420 - tank.hv * 24) * h; tank.heave += tank.hv * h;
    }
    susp.rotation.set(tank.pitch, 0, tank.roll);
    susp.position.y = 0.7 + tank.heave;
    tank.recoil *= Math.exp(-9 * dt);
    turret.position.set(Math.sin(tank.turretRel) * tank.recoil, turret.position.y, turretZ + Math.cos(tank.turretRel) * tank.recoil);
    for (let i = 0; i < 2; i++) { tank.barrelRecoil[i] *= Math.exp(-10 * dt); barrels[i].position.z = -1.05 + tank.barrelRecoil[i]; }
    turret.rotation.y = tank.turretRel;
    root.rotation.y = tank.yaw;

    // ---------- tracks + dust ----------
    tank.trackDist += moved;
    if (tank.trackDist > FX.trackStep) {
      tank.trackDist %= FX.trackStep;
      fx.trackMark(tank.pos.x + fx0 * -1.6, tank.pos.z + fz0 * -1.6, tank.yaw, 1.2);
    }
    const frac = tank.speed / s.speed;
    tank.dustTimer -= dt;
    if (frac > FX.dustSpeedFrac && actual > 2 && tank.dustTimer <= 0) {
      tank.dustTimer = (0.13 - 0.06 * frac) / fx.density;
      const rx = Math.cos(tank.yaw) * 1.25, rz = -Math.sin(tank.yaw) * 1.25;
      for (const side of [-1, 1]) fx.dust(tank.pos.x - fx0 * 2.3 + rx * side, tank.pos.z - fz0 * 2.3 + rz * side, 0.75 + frac * 0.4, -fx0, -fz0);
    }
  };
  const probe = new THREE.Vector3();
  return tank;
}
