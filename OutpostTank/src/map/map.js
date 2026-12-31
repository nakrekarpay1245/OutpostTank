// Outpost Tank map builder: ground, decals, wall runs, placeholders and instanced scatter.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LAYOUT } from './layout.js';
import { dirtTile, crackedDecal, gravelDecal, roadDecal, apronDecal, craterDecal, grassTuft, roughnessFrom } from './textures.js';

export const PLACEHOLDER_MODE = true;
export const DEBUG_ZONES = false;
// id -> (entry, bounds) => Object3D with its origin at base centre, forward -Z.
// swapIn(modelsById) one-liner: buildMap({ models: { ...REGISTRY, 'ENV-HANGAR-01': buildHangar } })
export const REGISTRY = {};

// [width, depth, height]. SCRAP and TOOLBOX are not in the brief's BOUNDS list; sizes assumed here.
export const BOUNDS = {
  'ENV-WALL-01': [3, 0.4, 3], 'ENV-WALL-02': [3, 3, 3], 'ENV-FENCE-01': [3, 0.35, 2.5], 'ENV-GATE-01': [4, 0.5, 3.5],
  'ENV-TOWER-01': [2.5, 2.5, 6], 'ENV-BUNKER-01': [5, 5, 3], 'ENV-BARRACK-01': [8, 6, 3.8], 'ENV-HANGAR-01': [6, 4.5, 3.5],
  'ENV-TERM-01': [1.6, 1, 1.5], 'ENV-FUEL-01': [5, 3.5, 2.4], 'ENV-RADAR-01': [3.6, 3.6, 4.6], 'ENV-UTIL-01': [4, 2.2, 2.8],
  'ENV-CAMO-01': [4, 4, 2.8], 'ENV-SAND-01': [1.5, 0.6, 1], 'ENV-JERSEY-01': [2, 0.6, 0.8], 'ENV-HEDGE-01': [1.4, 1.4, 1.4],
  'ENV-CONT-01': [6, 2.4, 2.6], 'ENV-CRATE-01': [1, 1, 1], 'ENV-BOX-01': [1.2, 0.8, 1], 'ENV-BARREL-01': [2.2, 1.5, 0.9],
  'ENV-TIRE-01': [0.95, 0.95, 1.15], 'ENV-SCRAP-01': [2, 1.6, 0.8], 'ENV-TOOLBOX-01': [0.8, 0.5, 0.5],
  'ENV-TREE-01': [3, 3, 4], 'ENV-TREE-02': [3, 3, 4], 'ENV-PINE': [3, 3, 4], 'ENV-BUSH-01': [1, 1, 0.8], 'ENV-ROCK-01': [1.2, 1.2, 0.9],
  'EN-D1': [2, 2.5, 1.8], 'EN-D2': [2, 2.5, 1.8], 'EN-D3': [2, 2.5, 1.8], 'EN-D4': [2, 2.5, 1.8], BOSS: [6, 4, 3], PL_TANK: [3, 5.3, 2]
};
const DEFENSE = new Set(['ENV-WALL-01', 'ENV-WALL-02', 'ENV-FENCE-01', 'ENV-GATE-01', 'ENV-TOWER-01', 'ENV-SAND-01', 'ENV-JERSEY-01', 'ENV-HEDGE-01']);
const BUILDINGS = new Set(['ENV-BUNKER-01', 'ENV-BARRACK-01', 'ENV-HANGAR-01', 'ENV-TERM-01', 'ENV-FUEL-01', 'ENV-RADAR-01', 'ENV-UTIL-01']);
const colorFor = id => id === 'BOSS' ? '#7A2F2A' : id.startsWith('EN-') ? '#B05A4A' : id.startsWith('PL_') ? '#6E8F5A'
  : BUILDINGS.has(id) ? '#C9B48A' : DEFENSE.has(id) ? '#8FA3B0' : '#A8A18A';

// ---------- mini helpers ----------
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rad = THREE.MathUtils.degToRad;
const GRP = name => Object.assign(new THREE.Group(), { name });
const cache = new Map();
const cached = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
const RB = (w, h, d, r, mat) => new THREE.Mesh(cached(`rb${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 1, r)), mat);
const radiusFor = (w, d, h) => Math.min(0.18, Math.min(w, d, h) * 0.25);
const solidMat = color => cached('solid' + color, () => new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
const decalMat = (key, tex, color = '#ffffff', extra = {}) => cached('decal' + key, () => new THREE.MeshStandardMaterial({
  map: tex(), color, roughness: 1, transparent: true, alphaTest: 0.05, depthWrite: false,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra }));
function decalPlane(w, h, mat, y, rotDeg = 0, x = 0, z = 0) {
  const m = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), mat);
  m.scale.set(w, 1, h); m.position.set(x, y, z); m.rotation.y = rad(rotDeg); m.renderOrder = Math.round(y * 100);
  return m;
}
const roadCurves = () => cached('curves', () => LAYOUT.roads.map((pts, i) => {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const length = curve.getLength(), steps = Math.ceil(length / 1.5);
  return { curve, length, steps, width: i === 0 ? 6 : 4, samples: curve.getSpacedPoints(steps) };
}));
function noise(x, z) { // smooth value noise, 0..1
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(x), j = Math.floor(z), u = THREE.MathUtils.smoothstep(x - i, 0, 1), v = THREE.MathUtils.smoothstep(z - j, 0, 1);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(h(i, j), h(i + 1, j), u), THREE.MathUtils.lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
}

// ---------- ground ----------
export function buildGround() {
  const S = LAYOUT.ground.size, geo = new THREE.PlaneGeometry(S, S, 64, 64).rotateX(-Math.PI / 2);
  // vertex colours give large olive-grass versus sandy areas so the 10 m tile does not read as repetition
  const base = new THREE.Color('#AD966F'), ratio = hex => { const c = new THREE.Color(hex); return new THREE.Color(c.r / base.r, c.g / base.g, c.b / base.b); };
  const olive = ratio('#999460'), sand = ratio('#B59D76'), pos = geo.attributes.position, colors = [], c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    let grass = THREE.MathUtils.smoothstep(noise(x / 17, z / 17) * 0.7 + noise(x / 6 + 9, z / 6) * 0.3, 0.3, 0.6);
    if (Math.abs(x) < 40 && Math.abs(z) < 30) grass *= 0.45; // trampled yard
    if (Math.hypot(x, z - LAYOUT.bossZone.z) < 30) grass *= 0.15;
    c.copy(sand).lerp(olive, grass); colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const tex = dirtTile(), rough = cached('dirtRough', () => roughnessFrom(tex.image, 0.95));
  tex.repeat.set(22, 22); rough.repeat.set(22, 22);
  const mesh = new THREE.Mesh(geo, cached('ground', () => new THREE.MeshStandardMaterial({ map: tex, roughnessMap: rough, vertexColors: true, roughness: 1 })));
  mesh.name = 'MAP_ground';
  return mesh;
}

// ---------- decals ----------
function roadRibbon({ curve, length, steps, width, samples }, mat) { // every segment follows the polyline direction, no joint overlaps
  const pos = [], uv = [], col = [], nor = [], idx = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, p = samples[i], tan = curve.getTangentAt(t), half = width / 2 * (1 + 0.08 * Math.sin(t * length * 0.35));
    const fade = Math.min(1, t * length / 4, (1 - t) * length / 4);
    for (const side of [-1, 1]) {
      pos.push(p.x - tan.z * half * side, 0.04, p.z + tan.x * half * side);
      uv.push(t * length / 14, side < 0 ? 0 : 1); col.push(1, 1, 1, fade); nor.push(0, 1, 0);
    }
    if (i < steps) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 4;
  return mesh;
}

export function paintDecals({ debugZones = DEBUG_ZONES } = {}) {
  const g = GRP('MAP_decals'), r = rng(5);
  const add = (w, h, mat, y, rot, x, z) => g.add(decalPlane(w, h, mat, y, rot, x, z));
  const gravel = decalMat('gravel', () => gravelDecal()), cracked = decalMat('cracked', () => crackedDecal());
  const apron = decalMat('apron', apronDecal), crater = decalMat('crater', craterDecal);
  const camp = decalMat('campDirt', () => gravelDecal(), '#C29C72'), scar = decalMat('bossDirt', () => gravelDecal(), '#A58562');
  for (const p of LAYOUT.patches) add(p.w, p.h, cracked, 0.02, r() * 30 - 15, p.x, p.z);
  for (const p of LAYOUT.gravel) add(p.w, p.h, gravel, 0.02, r() * 16 - 8, p.x, p.z);
  const yard = LAYOUT.yard; add(yard.w, yard.h, apron, 0.02, 3, yard.x, yard.z);
  for (const c of LAYOUT.camps) { add(19, 17, camp, 0.02, r() * 360, c.x, c.z); add(10, 9, camp, 0.02, r() * 360, c.x + 2, c.z - 1); }
  const b = LAYOUT.bossZone;
  add(b.r * 3.7, b.r * 2.5, scar, 0.02, 0, b.x, b.z); add(b.r * 2.4, b.r * 2.1, scar, 0.02, 180, b.x, b.z);
  add(b.r * 1.7, b.r * 1.5, crater, 0.02, 0, b.x, b.z);
  for (const [dx, dz, s] of [[-19, 3, 11], [18, 6, 10], [-15, -12, 8], [21, -8, 13], [7, 13, 6]]) add(s, s * 0.85, crater, 0.02, r() * 360, b.x + dx, b.z + dz);
  const road = decalMat('road', roadDecal, '#ffffff', { vertexColors: true });
  for (const curve of roadCurves()) g.add(roadRibbon(curve, road));
  for (const p of LAYOUT.placements) {
    if (!BUILDINGS.has(p.id) && p.id !== 'ENV-TOWER-01') continue;
    const [w, d] = BOUNDS[p.id];
    add(w + 3.2, d + 3.2, apron, 0.06, p.rotDeg, p.x, p.z); // 1.6 m margin each side
  }
  if (debugZones) {
    const disc = cached('wpGeo', () => new THREE.CircleGeometry(1.2, 16).rotateX(-Math.PI / 2));
    const mat = cached('wpMat', () => new THREE.MeshBasicMaterial({ color: '#B05A4A', polygonOffset: true, polygonOffsetFactor: -4 }));
    LAYOUT.wavePath.forEach(([x, z]) => { const m = new THREE.Mesh(disc, mat); m.position.set(x, 0.08, z); m.renderOrder = 8; g.add(m); });
  }
  return g;
}

// ---------- assets ----------
function placeholder(id) {
  const [w, d, h] = BOUNDS[id], obj = GRP(''), box = RB(w, h, d, radiusFor(w, d, h), solidMat(colorFor(id)));
  box.position.y = h / 2; obj.add(box);
  return obj;
}
function makeSpawner(models) { // shared duplicate counter for PH_<id>, PH_<id>_2, ...
  const count = {};
  return (parent, entry) => {
    const { id, x, z, y = 0, rotDeg = 0 } = entry, obj = models[id] ? models[id](entry, BOUNDS[id]) : placeholder(id);
    count[id] = (count[id] || 0) + 1;
    obj.name = `PH_${id}` + (count[id] > 1 ? `_${count[id]}` : '');
    obj.position.set(x, y, z); obj.rotation.y = rad(rotDeg);
    obj.userData = { ...obj.userData, assetId: id, tint: entry.tint };
    parent.add(obj);
    return obj;
  };
}

export function buildWalls({ spawn = makeSpawner(REGISTRY) } = {}) {
  const g = GRP('MAP_walls'), { wallRuns, corners, gate, northGate, fenceRing: f, outpost: o } = LAYOUT;
  const isCorner = ([x, z]) => corners.some(c => c[0] === x && c[1] === z);
  const run = (id, a, b, skip) => { // 3 m modules, stretched down slightly so each run tiles exactly
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), n = Math.ceil(len / 3 - 0.001), step = len / n;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = a[0] + dx * t, z = a[1] + dz * t;
      if (skip?.(x, z)) continue;
      spawn(g, { id, x, z, rotDeg: Math.abs(dx) > Math.abs(dz) ? 0 : 90 }).scale.x = step / 3;
    }
  };
  for (const { from, to } of wallRuns) {
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]), ux = (to[0] - from[0]) / len, uz = (to[1] - from[1]) / len;
    const s = isCorner(from) ? 1.5 : 0, e = isCorner(to) ? 1.5 : 0; // stop at the corner block face
    run('ENV-WALL-01', [from[0] + ux * s, from[1] + uz * s], [to[0] - ux * e, to[1] - uz * e]);
  }
  for (const [x, z, rotDeg] of corners) spawn(g, { id: 'ENV-WALL-02', x, z, rotDeg });
  for (const entry of [gate, northGate]) spawn(g, entry).scale.x = 4.4 / 4; // fill the 4.4 m gap
  const open = (x, z) => {
    const bearing = (THREE.MathUtils.radToDeg(Math.atan2(x, -z)) + 360) % 360;
    return f.gapDeg.some(([a, b]) => bearing >= a && bearing <= b) || f.openings.some(([ox, oz, r]) => Math.hypot(x - ox, z - oz) < r + 1.5);
  };
  const x0 = o.minX - f.offset, x1 = o.maxX + f.offset, z0 = o.minZ - f.offset, z1 = o.maxZ + f.offset;
  for (const [a, b] of [[[x0, z0], [x1, z0]], [[x0, z1], [x1, z1]], [[x0, z0], [x0, z1]], [[x1, z0], [x1, z1]]]) run('ENV-FENCE-01', a, b, open);
  return g;
}

export function buildPlaceholders({ spawn = makeSpawner(REGISTRY) } = {}) {
  const g = GRP('MAP_placeholders'), discs = [];
  const put = entry => {
    spawn(g, entry);
    const [w, d] = BOUNDS[entry.id];
    if (!entry.y) discs.push([entry.x, entry.z, Math.hypot(w, d) * 0.55]); // stacked pieces get no floating disc
  };
  const facing = (x, z, tx, tz) => THREE.MathUtils.radToDeg(Math.atan2(x - tx, z - tz)); // turns -Z toward target
  LAYOUT.placements.forEach(put);
  for (const camp of LAYOUT.camps) camp.robots.forEach((id, i) => {
    const a = i / camp.robots.length * Math.PI * 2 + 0.6, x = camp.x + Math.cos(a) * 4, z = camp.z + Math.sin(a) * 3.8;
    put({ id, x, z, rotDeg: facing(x, z, 0, 0) });
  });
  const t = LAYOUT.turtle; put({ ...t, rotDeg: facing(t.x, t.z, 0, 0) });
  const b = LAYOUT.bossZone; put({ id: b.boss, x: b.x, z: b.z, rotDeg: 180 });
  const mesh = new THREE.InstancedMesh(cached('discGeo', () => new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2)),
    cached('discMat', () => new THREE.MeshBasicMaterial({ color: '#3C3023', transparent: true, opacity: 0.22, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), discs.length);
  const m = new THREE.Matrix4();
  discs.forEach(([x, z, s], i) => mesh.setMatrixAt(i, m.makeScale(s, 1, s).setPosition(x, 0.07, z)));
  mesh.name = 'MAP_baseDiscs'; mesh.renderOrder = 7; g.add(mesh);
  return g;
}

// ---------- scatter ----------
function tuftGeometry() { // two crossed cards, normals up so they light like the ground
  const pos = [], uv = [], nor = [], idx = [];
  [[0.55, 0], [0, 0.55]].forEach(([dx, dz], k) => {
    pos.push(-dx, 0, -dz, dx, 0, dz, -dx, 0.75, -dz, dx, 0.75, dz); uv.push(0, 0, 1, 0, 0, 1, 1, 1);
    for (let i = 0; i < 4; i++) nor.push(0, 1, 0);
    const a = k * 4; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3, a, a + 2, a + 1, a + 2, a + 3, a + 1); // both windings keep the up normal
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
  return geo;
}

export function buildScatter({ models = REGISTRY } = {}) {
  const g = GRP('MAP_scatter'), r = rng(2024), range = (a, b) => a + (b - a) * r(), curves = roadCurves();
  const nearRoad = (x, z, pad) => curves.some(c => c.samples.some(p => Math.hypot(p.x - x, p.z - z) < c.width / 2 + pad));
  const inRect = (x, z, p, pad) => Math.abs(x - p.x) < p.w / 2 + pad && Math.abs(z - p.z) < p.h / 2 + pad;
  const built = (x, z, pad) => inRect(x, z, LAYOUT.yard, pad) || LAYOUT.gravel.some(p => inRect(x, z, p, pad - 2))
    || LAYOUT.placements.some(p => Math.hypot(p.x - x, p.z - z) < Math.hypot(BOUNDS[p.id][0], BOUNDS[p.id][1]) / 2 + pad);
  const inZone = (x, z, pad) => Math.hypot(x - LAYOUT.bossZone.x, z - LAYOUT.bossZone.z) < LAYOUT.bossZone.r + 8 + pad
    || LAYOUT.camps.some(c => Math.hypot(x - c.x, z - c.z) < 8 + pad) || Math.hypot(x - LAYOUT.turtle.x, z - LAYOUT.turtle.z) < 2 + pad;
  const onWall = (x, z) => Math.abs(x) < 46 && Math.abs(z) < 36 && !(Math.abs(x) < 38 && Math.abs(z) < 28);
  const clusters = (xs, zs, n) => Array.from({ length: n }, (_, i) => [range(...xs[i % xs.length]), range(...zs)]);
  const edges = { edgesN: clusters([[-92, -30], [30, 92]], [-100, -68], 6), edgesW: clusters([[-100, -72]], [-45, 90], 5),
    edgesE: clusters([[72, 100]], [-35, 90], 5) };
  const sample = (kind, zone) => {
    for (let tries = 0; tries < 80; tries++) {
      let x = range(-106, 106), z = range(-106, 106);
      if (kind === 'grass') {
        if (r() < 0.4) { // roadside bias
          const c = curves[Math.floor(r() * curves.length)], p = c.samples[Math.floor(r() * c.samples.length)];
          const a = r() * Math.PI * 2, d = c.width / 2 + range(0.5, 3); x = p.x + Math.cos(a) * d; z = p.z + Math.sin(a) * d;
        }
        if (Math.abs(x) > 108 || Math.abs(z) > 108 || nearRoad(x, z, 0.4) || built(x, z, 0.5) || inZone(x, z, -2) || onWall(x, z)) continue;
      } else {
        if (edges[zone]) { const [cx, cz] = edges[zone][Math.floor(r() * edges[zone].length)]; x = cx + range(-10, 10); z = cz + range(-10, 10); }
        if (Math.abs(x) > 107 || Math.abs(z) > 107 || (Math.abs(x) < 47 && Math.abs(z) < 37)) continue;
        if (nearRoad(x, z, 2) || built(x, z, 2) || inZone(x, z, 1)) continue;
      }
      return [x, z];
    }
    return null;
  };
  const IDS = { rock: 'ENV-ROCK-01', bush: 'ENV-BUSH-01', pine: 'ENV-PINE', tree: 'ENV-TREE-01', deadtree: 'ENV-TREE-02' };
  // per-kind proportions [width, height, depth] so placeholder silhouettes stay readable inside the BOUNDS footprint
  const SHAPE = { rock: [1, 1, 1], bush: [1, 1, 1], pine: [0.65, 1.3, 0.65], tree: [1, 0.9, 1], deadtree: [0.3, 1, 0.3] };
  const dummy = new THREE.Object3D();
  for (const { kind, count, zone } of LAYOUT.scatter) {
    const id = IDS[kind];
    let geo, mat;
    if (kind === 'grass') {
      geo = cached('tuftGeo', tuftGeometry);
      mat = cached('tuftMat', () => new THREE.MeshLambertMaterial({ map: grassTuft(), alphaTest: 0.3 }));
    } else if (models[id]) { // instanced swap uses the model's first mesh: supply a single merged mesh
      const model = models[id]({ id }, BOUNDS[id]); let source;
      model.updateMatrixWorld(true); model.traverse(o => { if (o.isMesh && !source) source = o; });
      geo = source.geometry.clone().applyMatrix4(source.matrixWorld); mat = source.material;
    } else {
      const [w, d, h] = BOUNDS[id], [sw, sh, sd] = SHAPE[kind];
      geo = cached('scatter' + kind, () => new RoundedBoxGeometry(w * sw, h * sh, d * sd, 1, radiusFor(w * sw, d * sd, h * sh)).translate(0, h * sh / 2, 0));
      mat = solidMat(colorFor(id));
    }
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    let n = 0;
    for (let i = 0; i < count; i++) {
      const p = sample(kind, zone);
      if (!p) continue;
      const s = kind === 'rock' ? range(0.6, 2.2) : range(0.75, 1.3) * (kind === 'grass' ? 1.4 : 1);
      dummy.position.set(p[0], 0, p[1]); dummy.rotation.y = r() * Math.PI * 2; dummy.scale.setScalar(s); dummy.updateMatrix();
      mesh.setMatrixAt(n++, dummy.matrix);
    }
    mesh.count = n;
    mesh.name = kind === 'grass' ? 'MAP_grass' : `PH_${id}`;
    mesh.userData.assetId = id;
    g.add(mesh);
  }
  return g;
}

export function buildMap({ models = REGISTRY, debugZones = DEBUG_ZONES } = {}) {
  const root = GRP('MAP_root'), spawn = makeSpawner(models);
  root.add(buildGround(), paintDecals({ debugZones }), buildWalls({ spawn }), buildPlaceholders({ spawn }), buildScatter({ models }));
  root.userData.placeholderMode = PLACEHOLDER_MODE;
  return { root, LAYOUT };
}
