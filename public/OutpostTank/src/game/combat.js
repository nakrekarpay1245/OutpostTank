// Auto-aim / auto-fire, pooled projectiles, lobbed boss rockets, attack ring, damage resolution.
import * as THREE from 'three';
import { PLAYER, ECONOMY, FX } from './config.js';
import { wrap, clamp } from './tank.js';

const SHOT = {
  player: { color: [1, 0.72, 0.25], w: 0.45, len: 3.2, core: [0.14, 0.7], flash: 1 },
  burst: { color: [1, 0.96, 0.55], w: 0.26, len: 1.6, core: [0.1, 0.4], flash: 0.55 },
  heavy: { color: [1, 0.5, 0.2], w: 0.6, len: 1.8, core: [0.3, 0.7], flash: 1.3, puff: 0.07 },
  rocket: { color: [1, 0.62, 0.35], w: 0.35, len: 1.2, core: [0.17, 0.95], flash: 0.8, puff: 0.03 },
  boss: { color: [1, 0.3, 0.15], w: 0.75, len: 3, core: [0.32, 0.9], flash: 1.7, puff: 0.06 },
};
const POOL = 96;
const CUE = { player: 'shot', burst: 'burst', heavy: 'shell', rocket: 'rocket', boss: 'boss_cannon' };

export function createCombat(scene, game) {
  const shots = Array.from({ length: POOL }, () => ({ on: false }));
  const lobs = Array.from({ length: 12 }, () => ({ on: false }));
  const cores = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.5, 1, 2, 6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ toneMapped: false }), POOL + 12);
  cores.instanceMatrix.setUsage(THREE.DynamicDrawUsage); cores.frustumCulled = false;
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  for (let i = 0; i < POOL + 12; i++) cores.setColorAt(i, color.set('#fff'));
  scene.add(cores);

  // thin dashed attack ring, unit radius scaled to weapon range
  const ringGeo = (() => {
    const pos = [], idx = [], N = 72, seg = 4;
    for (let i = 0; i < N; i++) {
      const a0 = i / N * Math.PI * 2, a1 = a0 + Math.PI * 2 / N * 0.55, base = pos.length / 3;
      for (let k = 0; k <= seg; k++) {
        const a = a0 + (a1 - a0) * k / seg;
        for (const r of [1 - 0.0055, 1 + 0.0055]) pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
        if (k < seg) { const v = base + k * 2; idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    return g;
  })();
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#f6dfb0', transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
  ring.renderOrder = 14; scene.add(ring);

  const combat = { target: null, lastHit: null, lastHitAt: -9, ring, shots };

  combat.fire = o => {
    const s = shots.find(q => !q.on);
    if (!s) return;
    Object.assign(s, o);
    s.on = true; s.style = SHOT[o.kind]; s.ox = o.fromX; s.oz = o.fromZ; s.px = o.fromX; s.pz = o.fromZ; s.puffT = 0; s.age = 0;
    s.vx = -Math.sin(o.yaw) * o.speed; s.vz = -Math.cos(o.yaw) * o.speed;
    game.fx.muzzle(o.x, o.y, o.z, o.yaw, s.style.flash);
    if (!o.silent) game.sfxAt(CUE[o.kind], o.x, o.z, o.kind === 'player' ? 1 - game.state.levels.damage * 0.028 : 1); // bigger rounds sound deeper
  };

  combat.lob = (x, y, z, tx, tz, time, damage, radius) => {
    const l = lobs.find(q => !q.on);
    if (!l) return;
    Object.assign(l, { on: true, x0: x, y0: y, z0: z, tx, tz, t: 0, time, damage, radius, puffT: 0, x, y, z });
    game.fx.warning(tx, tz, radius, time);
    game.sfxAt('incoming', tx, tz, 1.25 / time); // the whistle lasts as long as the fall
  };

  combat.damagePlayer = (dmg, sx, sz) => {
    const p = game.player;
    if (!p.alive) return;
    p.hp = Math.max(0, p.hp - dmg);
    game.onPlayerHurt(dmg, sx, sz);
    if (p.hp <= 0) game.onPlayerDeath();
  };

  combat.damageUnit = (u, dmg) => {
    if (!u.alive) return;
    u.takeDamage(dmg, game);
    combat.lastHit = u; combat.lastHitAt = game.state.time;
    game.onUnitHit(u, dmg);
    if (u.hp <= 0) game.onUnitKilled(u);
  };

  combat.damageDestructible = (d, dmg) => {
    if (!d.alive) return;
    d.hp -= dmg;
    if (d.hp > 0) return;
    game.world.setDestroyed(d);
    if (d.type === 'crate') {
      game.fx.deathPop(d.x, d.z, 0.6); game.fx.splinters(d.x, d.z); game.sfxAt('crate', d.x, d.z);
      game.economy.drop(d.x, d.z, ECONOMY.crateReward);
    } else {
      game.fx.explosion(d.x, 0.8, d.z, 1.5); game.sfxAt('barrel', d.x, d.z);
      // a barrel should be felt, more the closer you are
      game.fx.shake = Math.max(game.fx.shake, 0.3 * Math.max(0, 1 - Math.hypot(game.player.pos.x - d.x, game.player.pos.z - d.z) / 30));
      for (let i = 0; i < 8; i++) game.fx.fire(d.x + Math.random() * 2 - 1, 0.8 + Math.random(), d.z + Math.random() * 2 - 1, 2);
      game.economy.drop(d.x, d.z, ECONOMY.barrelReward);
      combat.splash(d.x, d.z, ECONOMY.barrelRadius, ECONOMY.barrelDamage, null);
      if (Math.hypot(game.player.pos.x - d.x, game.player.pos.z - d.z) < ECONOMY.barrelRadius) combat.damagePlayer(ECONOMY.barrelPlayerDamage, d.x, d.z);
    }
  };

  combat.splash = (x, z, radius, dmg, except) => {
    for (const u of game.units) if (u !== except && u.alive && Math.hypot(u.pos.x - x, u.pos.z - z) < radius + u.radius * 0.5) combat.damageUnit(u, dmg);
    for (const d of game.world.destructibles) if (d !== except && d.alive && Math.hypot(d.x - x, d.z - z) < radius) combat.damageDestructible(d, dmg);
  };

  // ---------- targeting ----------
  function pickTarget(tank, range) {
    let best = null, bd = Infinity;
    for (const u of game.units) {
      if (!u.alive) continue;
      const d = Math.hypot(u.pos.x - tank.pos.x, u.pos.z - tank.pos.z);
      if (d > range || d >= bd || !game.world.lineOfSight(tank.pos.x, tank.pos.z, u.pos.x, u.pos.z)) continue;
      best = u; bd = d;
    }
    // stay on the current robot unless another is clearly closer, so the turret does not flick between two
    const prev = combat.target;
    if (best && prev && prev !== best && prev.pos && prev.alive) {
      const d = Math.hypot(prev.pos.x - tank.pos.x, prev.pos.z - tank.pos.z);
      if (d <= range && d < bd + PLAYER.targetStick && game.world.lineOfSight(tank.pos.x, tank.pos.z, prev.pos.x, prev.pos.z)) best = prev;
    }
    if (best) return best;
    bd = Math.min(range, ECONOMY.destructibleAimRange); // no robot in the ring: break nearby crates and barrels
    for (const d of game.world.destructibles) {
      if (!d.alive) continue;
      const dist = Math.hypot(d.x - tank.pos.x, d.z - tank.pos.z);
      if (dist >= bd || (d.type === 'barrel' && dist < ECONOMY.barrelRadius + 1) || !game.world.lineOfSight(tank.pos.x, tank.pos.z, d.x, d.z)) continue;
      best = d; bd = dist;
    }
    return best;
  }

  let barrelIndex = 0;
  function playerFire(tank) {
    const s = tank.stats, yaw = tank.yaw + tank.turretRel;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const px = tank.pos.x + Math.sin(tank.yaw) * 0.2, pz = tank.pos.z + Math.cos(tank.yaw) * 0.2;
    const barrels = s.twin ? [-0.35, 0.35] : [0];
    const make = (off, yawOff, damage, silent) => combat.fire({
      owner: 'player', kind: 'player', x: px + fx * tank.muzzle + rx * off, y: 1.6, z: pz + fz * tank.muzzle + rz * off, fromX: tank.pos.x, fromZ: tank.pos.z,
      yaw: yaw + yawOff, speed: PLAYER.projectileSpeed, damage, range: s.range, splash: s.splash, silent,
    });
    barrels.forEach((off, i) => make(off, 0, s.damage * s.barrelShare, i > 0));
    for (let k = 1; k <= s.sidePairs; k++) for (const sign of [-1, 1]) make(0, sign * k * s.sideAngle, s.damage * s.sideShare, true);
    // flashes at the side gun pods, and a spent casing out of the breech
    const spread = game.state.levels.spread;
    for (let k = 1; k <= s.sidePairs; k++) if (spread >= (k === 1 ? 2 : 5)) for (const sign of [-1, 1]) {
      const x = k === 1 ? 1.14 : 1.42, a = yaw - sign * k * s.sideAngle;
      game.fx.muzzle(px + rx * x * sign - Math.sin(a) * 1.1, 1.65, pz + rz * x * sign - Math.cos(a) * 1.1, a, 0.45);
    }
    game.fx.casing(px - fx * 0.3 + rx * 0.9, 1.9, pz - fz * 0.3 + rz * 0.9, yaw);
    if (s.sidePairs) game.sfx('shot_side');
    game.sfx('casing', 1, 1, 0.3);
    game.haptic(12);
    barrelIndex = s.twin ? 1 - barrelIndex : 0;
    tank.kick(barrelIndex);
    if (s.twin) tank.barrelRecoil[1 - barrelIndex] = 0.34;
    tank.lastFire = game.state.time;
    game.fx.shake = Math.max(game.fx.shake, 0.06);
  }

  let idle = 0;
  combat.updatePlayer = (dt, tank) => {
    const range = tank.stats.range;
    const t = tank.alive ? pickTarget(tank, range) : null;
    combat.target = t;
    tank.cooldown -= dt;
    let want = 0, rate = PLAYER.turretRate * 0.5;
    if (t) {
      const tx = t.pos ? t.pos.x : t.x, tz = t.pos ? t.pos.z : t.z;
      want = wrap(Math.atan2(-(tx - tank.pos.x), -(tz - tank.pos.z)) - tank.yaw); rate = PLAYER.turretRate;
    }
    // nothing to shoot and standing still for a while: the turret has a slow look around
    idle = !t && tank.alive && Math.abs(tank.speed) < 0.3 && Math.abs(tank.yawRate) < 0.2 ? idle + dt : 0;
    if (idle > FX.idleScan) want = Math.sin((idle - FX.idleScan) * 0.45) * 0.55;
    const diff = wrap(want - tank.turretRel);
    tank.turretRel = wrap(tank.turretRel + clamp(diff * (1 - Math.exp(-PLAYER.turretSharp * dt)), -rate * dt, rate * dt));
    if (t && tank.cooldown <= 0 && Math.abs(wrap(want - tank.turretRel)) < PLAYER.aimTolerance) {
      tank.cooldown = tank.stats.interval;
      playerFire(tank);
    }
    ring.position.set(tank.pos.x, 0.11, tank.pos.z);
    ring.material.opacity = t ? 0.46 : 0.2; // quieter while nothing is in reach
    ring.scale.set(range, 1, range);
    ring.rotation.y = game.state.time * 0.04;
    ring.visible = tank.alive;
  };

  // distance from point to the segment travelled this frame
  function segDist(x, z, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, len = dx * dx + dz * dz;
    const t = len ? clamp(((x - ax) * dx + (z - az) * dz) / len, 0, 1) : 0;
    return Math.hypot(x - ax - dx * t, z - az - dz * t);
  }

  function endShot(s, x, z, ground) {
    s.on = false;
    const heavy = s.kind === 'heavy' || s.kind === 'boss';
    game.fx.impact(x, ground ? 0.25 : s.y, z, s.damage, ground, -s.vx / s.speed, -s.vz / s.speed);
    if (heavy || s.kind === 'rocket') { game.fx.shockwave(x, z, s.splash); game.sfxAt('explosion_small', x, z); }
  }

  function stepShot(s, dt) {
    const fromFirst = s.age === 0;
    s.age += dt;
    let nx = s.x + s.vx * dt, nz = s.z + s.vz * dt;
    let reached = false;
    // hard range: never travel further than the ring radius from where it was fired
    const od = Math.hypot(nx - s.ox, nz - s.oz);
    if (od >= s.range) { const k = s.range / od; nx = s.ox + (nx - s.ox) * k; nz = s.oz + (nz - s.oz) * k; reached = true; }
    const ax = fromFirst ? s.ox : s.x, az = fromFirst ? s.oz : s.z;
    s.x = nx; s.z = nz;
    if (s.owner === 'player') {
      for (const u of game.units) {
        if (!u.alive || segDist(u.pos.x, u.pos.z, ax, az, nx, nz) > u.radius + 0.15) continue;
        const hx = u.pos.x - s.vx / s.speed * u.radius * 0.7, hz = u.pos.z - s.vz / s.speed * u.radius * 0.7;
        endShot(s, hx, hz, false); game.sfxAt('hit', hx, hz);
        combat.damageUnit(u, s.damage);
        if (s.splash) combat.splash(u.pos.x, u.pos.z, s.splash, s.damage * 0.3, u);
        return;
      }
      for (const d of game.world.destructibles) {
        if (!d.alive || segDist(d.x, d.z, ax, az, nx, nz) > d.radius + 0.1) continue;
        endShot(s, d.x, d.z, false); combat.damageDestructible(d, s.damage);
        return;
      }
    } else {
      const p = game.player;
      if (p.alive && segDist(p.pos.x, p.pos.z, ax, az, nx, nz) < PLAYER.hitRadius) { endShot(s, nx, nz, false); game.sfxAt('armor_hit', nx, nz); game.fx.armorHit(p.pos.x - s.vx / s.speed * 1.4, 1.5, p.pos.z - s.vz / s.speed * 1.4, -s.vx / s.speed, -s.vz / s.speed); combat.damagePlayer(s.damage, s.ox, s.oz); return; }
    }
    if (!game.world.lineOfSight(ax, az, nx, nz)) { endShot(s, ax, az, false); game.sfxAt('hit_wall', ax, az); return; }
    if (reached) {
      endShot(s, nx, nz, true);
      if (!s.splash || s.owner === 'player') game.sfxAt('hit_dirt', nx, nz);
      if (s.owner === 'enemy' && s.splash && game.player.alive && Math.hypot(game.player.pos.x - nx, game.player.pos.z - nz) < s.splash + 1) combat.damagePlayer(s.damage * 0.5, nx, nz);
    }
  }

  combat.update = dt => {
    const fx = game.fx;
    fx.tracers.clearFrame();
    let n = 0;
    const core = (x, y, z, yaw, w, l, c) => {
      dummy.position.set(x, y, z); dummy.rotation.set(0, yaw, 0); dummy.scale.set(w, w, l / 2); dummy.updateMatrix();
      cores.setMatrixAt(n, dummy.matrix); cores.setColorAt(n, color.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace)); n++;
    };
    for (const s of shots) {
      if (!s.on) continue;
      stepShot(s, dt);
      if (!s.on) continue;
      const st = s.style, travelled = Math.hypot(s.x - s.ox, s.z - s.oz);
      const len = Math.min(st.len, travelled), ux = s.vx / s.speed, uz = s.vz / s.speed;
      fx.tracers.push(s.x - ux * len / 2, s.y, s.z - uz * len / 2, st.w, len, s.yaw, st.color, 1);
      core(s.x, s.y, s.z, s.yaw, st.core[0], st.core[1], st.color);
      if (st.puff) {
        s.puffT -= dt;
        if (s.puffT <= 0) { s.puffT = st.puff / fx.density; fx.smoke(s.x - ux * 0.6, s.y, s.z - uz * 0.6, s.kind === 'rocket' ? 0.55 : 0.7, s.kind === 'rocket' ? fx.colors.white : fx.colors.smoke, 0.55); }
      }
    }
    for (const l of lobs) {
      if (!l.on) continue;
      l.t += dt;
      const k = Math.min(1, l.t / l.time), px = l.x, py = l.y, pz = l.z;
      l.x = l.x0 + (l.tx - l.x0) * k; l.z = l.z0 + (l.tz - l.z0) * k; l.y = l.y0 * (1 - k) + Math.sin(k * Math.PI) * 9 + 0.3 * k;
      const yaw = Math.atan2(-(l.x - px), -(l.z - pz));
      dummy.position.set(l.x, l.y, l.z); dummy.lookAt(px, py, pz); dummy.scale.set(0.3, 0.3, 0.55); dummy.updateMatrix();
      cores.setMatrixAt(n, dummy.matrix); cores.setColorAt(n, color.set('#ff7a3c')); n++;
      fx.tracers.push(l.x, l.y, l.z, 0.4, 1, yaw, SHOT.rocket.color, 0.8);
      l.puffT -= dt;
      if (l.puffT <= 0) { l.puffT = 0.028 / fx.density; fx.smoke(l.x, l.y, l.z, 0.75, fx.colors.white, 0.7); }
      if (k >= 1) {
        l.on = false;
        fx.explosion(l.tx, 0.6, l.tz, 0.9); game.sfxAt('explosion', l.tx, l.tz);
        if (game.player.alive && Math.hypot(game.player.pos.x - l.tx, game.player.pos.z - l.tz) < l.radius + 0.8) combat.damagePlayer(l.damage, l.tx, l.tz);
      }
    }
    cores.count = n;
    cores.instanceMatrix.needsUpdate = true; cores.instanceColor.needsUpdate = true;
  };

  combat.clearEnemyFire = () => { for (const s of shots) if (s.owner === 'enemy') s.on = false; for (const l of lobs) l.on = false; };
  return combat;
}
