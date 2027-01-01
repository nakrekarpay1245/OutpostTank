// Coins (pooled, magnetised), cargo, banking and repair.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildAsset } from '../registry.js';
import { ECONOMY, PLAYER } from './config.js';
import { affordable } from './upgrades.js';

export const inHangar = (x, z) => Math.abs(x) < 2.3 && z > 7 && z < 12.2;

function coinMesh(count) {
  const model = buildAsset('PU-GOLD-01'); model.updateMatrixWorld(true);
  const geos = []; let material = null;
  model.traverse(o => {
    if (!o.isMesh) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    geos.push(g); material ||= Array.isArray(o.material) ? o.material[0] : o.material;
  });
  const geo = mergeGeometries(geos); geo.center(); geo.computeBoundingSphere();
  geo.scale(...Array(3).fill(0.42 / geo.boundingSphere.radius));
  const mesh = new THREE.InstancedMesh(geo, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = true;
  return mesh;
}

export function createEconomy(scene, game) {
  const coins = Array.from({ length: ECONOMY.coinPool }, () => ({ on: false }));
  const mesh = coinMesh(ECONOMY.coinPool);
  scene.add(mesh);
  const dummy = new THREE.Object3D();
  let fullWarn = 0, streak = 0, streakT = 0, sparkT = 0;

  function spawn(x, z, value, life) {
    let c = coins.find(q => !q.on);
    if (!c) { // pool full: pile onto the freshest coin so the gold cannot expire early
      const keep = coins.reduce((a, b) => (b.ttl > a.ttl ? b : a));
      keep.value += value; keep.ttl = Math.max(keep.ttl, life); return;
    }
    const a = Math.random() * 6.28, v = 1.5 + Math.random() * 3;
    Object.assign(c, { on: true, x, y: 1, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 4 + Math.random() * 3, value, ttl: life, age: 0, pull: 0 });
  }

  return {
    coins,
    /** split `total` gold over a few coins */
    drop(x, z, total, pieces = Math.min(total, 5), life = ECONOMY.coinLife) {
      for (let i = 0; i < pieces; i++) spawn(x, z, Math.floor(total / pieces) + (i < total % pieces ? 1 : 0), life);
    },
    update(dt) {
      const { player, state, world } = game, stats = player.stats;
      fullWarn -= dt;
      if ((streakT -= dt) <= 0) streak = 0;
      let n = 0;
      for (const c of coins) {
        if (!c.on) continue;
        c.age += dt; c.ttl -= dt;
        if (c.ttl <= 0) { c.on = false; continue; }
        const dx = player.pos.x - c.x, dz = player.pos.z - c.z, d = Math.hypot(dx, dz), free = stats.cargo - state.cargo;
        if (player.alive && c.age > 0.35 && d < stats.magnet && free > 0) {
          c.pull = Math.min(34, c.pull + 60 * dt);
          const step = Math.min(d, (c.pull + 3) * dt);
          c.x += dx / (d || 1) * step; c.z += dz / (d || 1) * step; c.y += (1 - c.y) * Math.min(1, dt * 8);
          c.vx = c.vz = c.vy = 0;
        } else {
          c.pull = 0;
          c.vy -= 18 * dt; c.y += c.vy * dt; c.x += c.vx * dt; c.z += c.vz * dt;
          if (c.y < 0.45) { c.y = 0.45; c.vy = Math.abs(c.vy) > 2 ? -c.vy * 0.4 : 0; c.vx *= 0.8; c.vz *= 0.8; world.resolve(tmp.set(c.x, 0, c.z), 0.3); c.x = tmp.x; c.z = tmp.z; }
        }
        if (player.alive && c.age > 0.35 && Math.hypot(player.pos.x - c.x, player.pos.z - c.z) < ECONOMY.pickup) {
          if (free > 0) {
            const take = Math.min(free, c.value);
            state.cargo += take; c.value -= take;
            game.sfx(take >= 5 ? 'coin_big' : 'coin', 1, take >= 5 ? 1 : 1 + Math.min(streak, 8) * 0.045); game.onCoin(take);
            game.fx.pickup(c.x, c.y, c.z, take >= 5);
            streak++; streakT = 0.8;
            if (c.value <= 0) { c.on = false; continue; }
          } else if (fullWarn <= 0) { fullWarn = 4; game.sfx('full'); game.toast('Yük dolu — hangara dön', 'danger'); }
        }
        dummy.position.set(c.x, c.y + Math.sin(c.age * 4) * 0.08, c.z);
        dummy.rotation.set(0, c.age * 4, 0);
        dummy.scale.setScalar((c.value >= 10 ? 1.5 : 1) * (c.ttl < 8 && Math.sin(c.ttl * 14) < 0 ? 0.4 : 1));
        dummy.updateMatrix(); mesh.setMatrixAt(n++, dummy.matrix);
      }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true;

      // parked in the hangar: bank and repair
      const parked = player.alive && inHangar(player.pos.x, player.pos.z) && Math.abs(player.speed) < 1;
      if (parked) {
        const deposit = state.cargo;
        if (deposit > 0) {
          state.balance += deposit; state.cargo = 0; state.persist();
          const hint = affordable(state) ? ' · atölyede yükseltme hazır' : '';
          game.sfx('bank'); game.fx.bank(player.pos.x, player.pos.z, deposit); game.toast(`Kasaya yatırıldı: +${deposit}${hint}`, 'success');
        }
        if (player.hp < stats.maxHp) {
          player.hp = Math.min(stats.maxHp, player.hp + PLAYER.repairPerSec * dt);
          if ((sparkT -= dt) <= 0) { sparkT = 0.09; game.fx.repair(player.pos.x, player.pos.z); }
          if (player.hp >= stats.maxHp) { game.sfx('ready', 0.8); if (!deposit) game.toast('Zırh tamir edildi', 'success'); }
        }
      }
      this.parked = parked;
    },
    parked: false,
  };
}
const tmp = new THREE.Vector3();
