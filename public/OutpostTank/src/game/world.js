// Map instance: collision, line of sight, gates, destructibles, ambient building animation.
import * as THREE from 'three';
import { buildMap, BOUNDS } from '../map/map.js';
import { LAYOUT } from '../map/layout.js';
import { REGISTRY, buildAsset } from '../registry.js';
import { mergeStatic, compact } from './meshutil.js';
import { ECONOMY } from './config.js';

const UNIT_IDS = ['EN-D1', 'EN-D2', 'EN-D3', 'EN-D4', 'BOSS', 'PL_TANK'];
const DESTRUCTIBLE = { 'ENV-CRATE-01': 'crate', 'ENV-BOX-01': 'crate', 'ENV-BARREL-01': 'barrel' };

export function createWorld(scene) {
  const models = { ...REGISTRY };
  for (const id of UNIT_IDS) models[id] = () => new THREE.Group(); // live units are spawned by the game
  const { root } = buildMap({ models, debugZones: false });
  scene.add(root);
  root.updateMatrixWorld(true);

  const colliders = [], destructibles = [], gates = [], anim = { lights: [], radar: [], term: [] };
  let hangarRoof = [];

  function box(x, z, w, d, rotDeg, opt) {
    const a = THREE.MathUtils.degToRad(rotDeg), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2;
    const col = { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd, on: true, blocks: false, ...opt };
    colliders.push(col);
    return col;
  }

  const placed = root.getObjectByName('MAP_placeholders'), walls = root.getObjectByName('MAP_walls');
  const statics = [];

  for (const obj of [...walls.children, ...placed.children]) {
    if (obj.name === 'MAP_baseDiscs') { obj.visible = false; continue; }
    const id = obj.userData.assetId;
    if (!id) continue;
    if (UNIT_IDS.includes(id)) { obj.removeFromParent(); continue; }
    const { x, y, z } = obj.position, rot = THREE.MathUtils.radToDeg(obj.rotation.y);
    if (y > 0.1) { statics.push(obj); continue; }
    const [w, d, h] = BOUNDS[id];

    if (DESTRUCTIBLE[id]) { addDestructible(DESTRUCTIBLE[id], obj, x, z, Math.max(w, d) * 0.5); continue; }

    if (id === 'ENV-GATE-01') {
      compact(obj, ['GATE_leaf_L', 'GATE_leaf_R']);
      const leaves = ['GATE_leaf_L', 'GATE_leaf_R'].map(n => obj.getObjectByName(n));
      const closed = box(x, z, 4.4, 0.5, rot, { kind: 'gate', blocks: true });
      box(x - 2.0, z, 0.45, 0.6, rot, { kind: 'wall', blocks: true });
      box(x + 2.0, z, 0.45, 0.6, rot, { kind: 'wall', blocks: true });
      closed.minX += 0.4; closed.maxX -= 0.4;
      gates.push({ x, z, leaves, closed, open: 0, target: 0 });
      continue;
    }
    if (id === 'ENV-HANGAR-01') {
      // hollow: two side walls and a back wall, open toward +Z
      box(x - 2.3, z, 0.3, 3.9, 0, { kind: 'wall', blocks: true });
      box(x + 2.3, z, 0.3, 3.9, 0, { kind: 'wall', blocks: true });
      box(x, z - 1.9, 4.9, 0.3, 0, { kind: 'wall', blocks: true });
      hangarRoof = ['HANGAR_roof', 'HANGAR_shutter', 'HANGAR_lamp'].map(n => obj.getObjectByName(n)).filter(Boolean);
      obj.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
      compact(obj, ['HANGAR_roof', 'HANGAR_shutter', 'HANGAR_lamp']); // roof parts still hide while parked
      hangarRoof = ['HANGAR_roof', 'HANGAR_shutter', 'HANGAR_lamp'].map(n => obj.getObjectByName(n)).filter(Boolean);
      continue;
    }
    if (id === 'ENV-FENCE-01') {
      const col = box(x, z, w * obj.scale.x, d, rot, { kind: 'fence', obj });
      col.broken = false;
      continue; // stays individual so the boss can knock it down
    }
    box(x, z, w * obj.scale.x, d, rot, { kind: id.startsWith('ENV-WALL') ? 'wall' : 'prop', blocks: h >= 2.4 });
    if (id === 'ENV-TOWER-01') {
      const sl = obj.getObjectByName('TOWER_searchlight');
      if (sl) anim.lights.push({ node: sl, base: sl.rotation.y, phase: x });
    }
    if (id === 'ENV-RADAR-01') {
      const ped = obj.getObjectByName('RADAR_pedestal'), dish = obj.getObjectByName('RADAR_dish');
      if (ped) anim.radar.push({ ped, dish, base: dish ? dish.rotation.x : 0 });
    }
    if (id === 'ENV-TERM-01') {
      for (const n of ['TERM_arm_base', 'TERM_arm_upper', 'TERM_arm_fore']) {
        const node = obj.getObjectByName(n);
        if (node) anim.term.push({ node, x: node.rotation.x, y: node.rotation.y, z: node.rotation.z });
      }
    }
    if (id === 'ENV-TOWER-01' || id === 'ENV-RADAR-01' || id === 'ENV-TERM-01') {
      obj.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
      compact(obj, ['TOWER_searchlight', 'RADAR_pedestal', 'RADAR_dish', 'TERM_arm_base', 'TERM_arm_upper', 'TERM_arm_fore']);
      continue;
    }
    statics.push(obj);
  }
  // fences: one compacted mesh each (cheap, still individually removable)
  for (const c of colliders) if (c.kind === 'fence') compact(c.obj);
  // zone landmarks (layout data): solid like any other prop, merged with the rest of the static map
  for (const camp of LAYOUT.camps) for (const [id, dx, dz, rotDeg] of camp.dressing ?? []) {
    const obj = buildAsset(id), x = camp.x + dx, z = camp.z + dz, [w, d, h] = BOUNDS[id];
    obj.position.set(x, 0, z); obj.rotation.y = THREE.MathUtils.degToRad(rotDeg);
    root.add(obj);
    box(x, z, w, d, rotDeg, { kind: 'prop', blocks: h >= 2.4 });
    statics.push(obj);
  }
  mergeStatic(statics, root);

  // big scatter (trees, pines, rocks) is solid and indestructible
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  for (const mesh of root.getObjectByName('MAP_scatter').children) {
    mesh.receiveShadow = true;
    const id = mesh.userData.assetId;
    const radius = id === 'ENV-TREE-01' ? 0.6 : id === 'ENV-PINE' ? 0.6 : id === 'ENV-TREE-02' ? 0.35 : id === 'ENV-ROCK-01' ? 0.5 : 0;
    if (!radius) continue;
    mesh.castShadow = true;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m); m.decompose(p, q, s);
      if (id === 'ENV-ROCK-01' && s.x < 1.1) continue;
      const r = radius * s.x;
      box(p.x, p.z, r * 2, r * 2, 0, { kind: 'prop' });
    }
  }
  root.getObjectByName('MAP_ground').receiveShadow = true;

  function addDestructible(type, obj, x, z, r) {
    obj.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
    compact(obj);
    const col = box(x, z, r * 1.6, r * 1.6, 0, { kind: 'prop' });
    const d = { type, obj, x, z, radius: r, hp: type === 'crate' ? ECONOMY.crateHp : ECONOMY.barrelHp, alive: true, timer: 0, col };
    col.destructible = d;
    destructibles.push(d);
  }
  for (const [type, list, id] of [['crate', ECONOMY.extraCrates, 'ENV-CRATE-01'], ['barrel', ECONOMY.extraBarrels, 'ENV-BARREL-01']]) {
    for (const [x, z] of list) {
      const obj = buildAsset(id);
      obj.position.set(x, 0, z); obj.rotation.y = x * 0.37;
      root.add(obj);
      addDestructible(type, obj, x, z, type === 'crate' ? 0.55 : 1.1);
    }
  }

  // ---------- queries ----------
  /** Push a circle out of every active AABB. Mutates pos, returns true on contact. */
  function resolve(pos, radius, onFence) {
    let hit = false;
    for (const c of colliders) {
      if (!c.on) continue;
      if (pos.x + radius <= c.minX || pos.x - radius >= c.maxX || pos.z + radius <= c.minZ || pos.z - radius >= c.maxZ) continue;
      const cx = Math.max(c.minX, Math.min(pos.x, c.maxX)), cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      let dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      if (onFence && c.kind === 'fence') { onFence(c); continue; }
      hit = true;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2), push = radius - d;
        pos.x += dx / d * push; pos.z += dz / d * push;
      } else { // centre inside the box: leave through the nearest face
        const l = pos.x - c.minX, r = c.maxX - pos.x, t = pos.z - c.minZ, b = c.maxZ - pos.z, m2 = Math.min(l, r, t, b);
        if (m2 === l) pos.x = c.minX - radius; else if (m2 === r) pos.x = c.maxX + radius;
        else if (m2 === t) pos.z = c.minZ - radius; else pos.z = c.maxZ + radius;
      }
    }
    pos.x = Math.max(-105, Math.min(105, pos.x)); pos.z = Math.max(-105, Math.min(105, pos.z));
    return hit;
  }

  const inside = (c, x, z) => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ;
  /** Tall obstacle at this point? (projectile stop) */
  function solidAt(x, z) {
    for (const c of colliders) if (c.on && c.blocks && inside(c, x, z)) return true;
    return false;
  }
  function lineOfSight(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    for (const c of colliders) {
      if (!c.on || !c.blocks) continue;
      let t0 = 0, t1 = 1;
      if (Math.abs(dx) < 1e-6) { if (ax < c.minX || ax > c.maxX) continue; }
      else { const a = (c.minX - ax) / dx, b = (c.maxX - ax) / dx; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
      if (Math.abs(dz) < 1e-6) { if (az < c.minZ || az > c.maxZ) continue; }
      else { const a = (c.minZ - az) / dz, b = (c.maxZ - az) / dz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
      if (t0 <= t1) return false;
    }
    return true;
  }

  function breakFence(col) { col.on = false; col.broken = true; col.obj.rotation.x = 1.35; col.obj.position.y = 0.05; }

  function setDestroyed(d) {
    d.alive = false; d.obj.visible = false; d.col.on = false; d.timer = ECONOMY.destructibleRespawn;
  }

  const roadPoints = LAYOUT.roads.flatMap(pts => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    return curve.getSpacedPoints(Math.ceil(curve.getLength() / 2));
  });
  /** 0 = smooth apron, 1 = rough open dirt */
  function roughness(x, z) {
    if (Math.abs(x) < 3 && z > 6 && z < 13) return 0;
    for (const p of roadPoints) if (Math.abs(p.x - x) < 2.5 && Math.abs(p.z - z) < 2.5) return 0.25;
    const o = LAYOUT.outpost;
    return x > o.minX && x < o.maxX && z > o.minZ && z < o.maxZ ? 0.45 : 1;
  }

  let onGate = () => {};
  function update(dt, time, player, shopOpen) {
    for (const g of gates) {
      const dist = Math.hypot(player.x - g.x, player.z - g.z);
      const target = dist < ECONOMY.gateOpenDist ? 1 : dist > ECONOMY.gateCloseDist ? 0 : g.target;
      if (target !== g.target) { g.target = target; onGate(g); }
      g.open += Math.sign(g.target - g.open) * Math.min(Math.abs(g.target - g.open), dt * 1.1);
      const e = g.open * g.open * (3 - 2 * g.open);
      if (g.leaves[0]) g.leaves[0].rotation.y = e * 1.65;
      if (g.leaves[1]) g.leaves[1].rotation.y = -e * 1.65;
      g.closed.on = g.open < 0.55;
    }
    for (const l of anim.lights) l.node.rotation.y = l.base + Math.sin(time * 0.45 + l.phase) * 1.1;
    for (const r of anim.radar) { r.ped.rotation.y = time * 0.35; if (r.dish) r.dish.rotation.x = r.base + Math.sin(time * 0.6) * 0.12; }
    anim.term.forEach((t, i) => {
      const k = shopOpen ? 1 : 0;
      t.node.rotation.y = t.y + k * Math.sin(time * 2.4 + i * 1.7) * 0.45;
      t.node.rotation.z = t.z + k * Math.sin(time * 3.1 + i) * 0.18;
    });
    for (const d of destructibles) {
      if (d.alive) continue;
      d.timer -= dt;
      if (d.timer <= 0 && Math.hypot(player.x - d.x, player.z - d.z) > 22) {
        d.alive = true; d.obj.visible = true; d.col.on = true; d.hp = d.type === 'crate' ? ECONOMY.crateHp : ECONOMY.barrelHp;
      }
    }
    const inHangar = Math.abs(player.x) < 3.2 && player.z > 6 && player.z < 13.6;
    for (const o of hangarRoof) o.visible = !inHangar;
  }

  return {
    root, colliders, destructibles, gates, resolve, solidAt, lineOfSight, breakFence, setDestroyed, roughness, update,
    set onGate(fn) { onGate = fn; },
  };
}
