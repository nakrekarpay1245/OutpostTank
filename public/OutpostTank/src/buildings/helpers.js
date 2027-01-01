import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as TX from './textures.js';
import { stylize } from '../chars/shade.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export { V };

// ---------- materials ----------
const MATS = new Map();
const std = (key, map, rough = 0.8, metal = 0, extra = {}) => () => {
  const m = new THREE.MeshStandardMaterial({ map: map(), roughness: rough, metalness: metal * 0.7, ...extra });
  m.name = key; return stylize(m, 'static');
};
const paint = (base, opt = {}) => () => TX.metalPainted({ base, ...opt });
const DEFS = {
  conc: [() => TX.concrete({ cracked: true, stained: true }), 0.85],
  concPlain: [() => TX.concrete({ stained: true }), 0.85],
  concDark: [() => TX.concrete({ base: '#948B78', cracked: true }), 0.9],
  concLight: [() => TX.concrete({ base: '#C9C0AC' }), 0.82],
  corr: [paint('#8C8E86', { corrugated: true }), 0.65, 0.35],
  corrGreen: [paint('#77796A', { corrugated: true }), 0.7, 0.3],
  steel: [paint('#5C6063'), 0.65, 0.4],
  dark: [paint('#4B535B'), 0.65, 0.4],
  termTeal: [paint('#5E8C86'), 0.6, 0.25],
  trim: [paint('#81837C'), 0.65, 0.4],
  rust: [paint('#80553A'), 0.72, 0.3],
  gateSteel: [paint('#706A60'), 0.7, 0.35],
  olive: [paint('#7C8066'), 0.7, 0.3],
  tankGreen: [paint('#7F877C'), 0.68, 0.3],
  genTeal: [paint('#788880'), 0.7, 0.3],
  red: [paint('#9E322C'), 0.65, 0.2],
  drumRed: [paint('#A8432F'), 0.7, 0.25],
  drumGrey: [paint('#6B6E69'), 0.7, 0.3],
  hazard: [paint('#C99A3B', { hazard: true }), 0.75, 0.15],
  galv: [() => TX.galvanized(), 0.65, 0.45],
  wood: [() => TX.wood({}), 0.85],
  woodDark: [() => TX.wood({ base: '#5F4930' }), 0.88],
  planks: [() => TX.wood({ planks: 4 }), 0.85],
  canvas: [() => TX.canvasWeave(), 0.9],
  dirt: [() => TX.concrete({ base: '#8E7B62' }), 0.9],
  glass: [paint('#2F3B40', { clean: true }), 0.65, 0.1],
  cream: [paint('#E8DEC2', { clean: true }), 0.65, 0.1],
  screen: [() => TX.screen(), 0.65],
  floor: [() => TX.floorBay(), 0.85],
};
export function M(key) {
  if (!MATS.has(key)) {
    const [map, r, metal] = DEFS[key];
    MATS.set(key, std(key, map, r, metal || 0)());
  }
  return MATS.get(key);
}
export function clothMat(key, map, extra = {}) {
  if (!MATS.has(key)) MATS.set(key, std(key, map, 0.9, 0, { side: THREE.DoubleSide, alphaTest: 0.45, ...extra })());
  return MATS.get(key);
}

// ---------- scene graph ----------
export function A(parent, ...kids) { parent.add(...kids); return kids[0]; }
export function GRP(name, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); return g; }
export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m;
}
export const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
export const rot = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };

// planar UVs per dominant face axis, normalised to the part's bounds
export function uvBox(geo) {
  geo.computeBoundingBox();
  const b = geo.boundingBox, s = b.getSize(V()), p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  const f = (i, ax) => (p.getComponent(i, ax) - b.min.getComponent(ax)) / (s.getComponent(ax) || 1);
  for (let t = 0; t < p.count; t += 3) {
    const sum = [0, 1, 2].map(a => Math.abs(n.getComponent(t, a) + n.getComponent(t + 1, a) + n.getComponent(t + 2, a)));
    const ax = sum.indexOf(Math.max(...sum)), [a, c] = ax === 0 ? [2, 1] : ax === 1 ? [0, 2] : [0, 1];
    for (let i = t; i < t + 3; i++) { uv[i * 2] = f(i, a); uv[i * 2 + 1] = f(i, c); }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// 44-triangle rounded box: one bevel step, smooth normals across the edges
const CHAMFER = new Map();
function chamferGeo(w, h, d, r) {
  const key = [w, h, d, r].map(v => v.toFixed(3)).join();
  if (CHAMFER.has(key)) return CHAMFER.get(key);
  const H = [w / 2, h / 2, d / 2], pos = [], nor = [];
  const P = (s, ax) => { const v = [0, 1, 2].map(i => s[i] * (i === ax ? H[i] : H[i] - r)); const n = [0, 0, 0]; n[ax] = s[ax]; return { v: V(...v), n: V(...n) }; };
  const tri = (a, b, c) => {
    const face = b.v.clone().sub(a.v).cross(c.v.clone().sub(a.v));
    const list = face.dot(a.v.clone().add(b.v).add(c.v)) < 0 ? [a, c, b] : [a, b, c];
    list.forEach(q => { pos.push(q.v.x, q.v.y, q.v.z); nor.push(q.n.x, q.n.y, q.n.z); });
  };
  const quad = (a, b, c, e) => { tri(a, b, c); tri(a, c, e); };
  const S = [-1, 1];
  for (let ax = 0; ax < 3; ax++) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3;
    const C = (su, sv, sa) => { const s = []; s[ax] = sa; s[u] = su; s[v] = sv; return s; };
    S.forEach(sa => quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => P(C(i, j, sa), ax))));
    S.forEach(su => S.forEach(sv => quad(P(C(su, sv, -1), u), P(C(su, sv, 1), u), P(C(su, sv, 1), v), P(C(su, sv, -1), v))));
  }
  S.forEach(x => S.forEach(y => S.forEach(z => tri(P([x, y, z], 0), P([x, y, z], 1), P([x, y, z], 2)))));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  uvBox(g); CHAMFER.set(key, g);
  return g;
}
// seg 0 = budget chamfer box, seg >= 1 = RoundedBoxGeometry
export function RB(w, h, d, r, mat, seg = 0) {
  r = Math.min(r ?? Math.min(w, h, d) * 0.12, Math.min(w, h, d) * 0.45);
  if (seg) return mesh(uvBox(new RoundedBoxGeometry(w, h, d, seg, r)), mat);
  // plates thinner than 7 cm: a bevel would be sub-pixel, so spend 12 triangles instead of 44
  return mesh(Math.min(w, h, d) <= 0.07 ? uvBox(new THREE.BoxGeometry(w, h, d).toNonIndexed()) : chamferGeo(w, h, d, r), mat);
}
// shorthand: rounded box added at a position
export const box = (p, w, h, d, mat, x, y, z, r, seg) => A(p, at(RB(w, h, d, r, mat, seg), x, y, z));
export const CYL = (rt, rb, h, seg, mat, open = false) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), mat);
export const cyl = (p, r, h, mat, x, y, z, seg = 14) => A(p, at(CYL(r, r, h, seg, mat), x, y, z));
export function LATHE(pts, mat, seg = 16) { return mesh(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), seg), mat); }
export function rod(p, a, b, r, mat, seg = 6) {
  const d = b.clone().sub(a), m = CYL(r, r, d.length(), seg, mat, true);
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  return A(p, m);
}
export function TUBE(pts, r, mat, segs = pts.length * 6, radial = 6) {
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, r, radial), mat);
}
export function instanced(geo, mat, list, name) {
  const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((t, i) => {
    o.position.copy(t.p); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
    if (t.r) o.rotation.set(...t.r); if (t.q) o.quaternion.copy(t.q); if (t.s) o.scale.set(...t.s);
    o.updateMatrix(); im.setMatrixAt(i, o.matrix);
  });
  im.name = name; im.castShadow = im.receiveShadow = true; return im;
}
export function bolts(parent, pts, r = 0.025, mat = M('rust')) {
  return A(parent, instanced(new THREE.OctahedronGeometry(r), mat, pts.map(p => ({ p: V(...p) })), 'bolts'));
}

// straight runs with filleted bends, rounded end caps; samples are spent only on the bends
class PolyCurve extends THREE.Curve {
  constructor(p) { super(); this.p = p; }
  getPoint(u, out = V()) { return out.copy(this.p[Math.round(u * (this.p.length - 1))]); }
  getPointAt(u, out) { return this.getPoint(u, out); }
  getTangent(u, out = V()) { const n = this.p.length - 1, i = Math.round(u * n); return out.subVectors(this.p[Math.min(n, i + 1)], this.p[Math.max(0, i - 1)]).normalize(); }
  getTangentAt(u, out) { return this.getTangent(u, out); }
}
export function pipeRun(pts, r, mat, flanges = true) {
  const g = new THREE.Group(), v = pts.map(p => V(...p)), path = [v[0]];
  for (let i = 1; i < v.length - 1; i++) {
    const inD = v[i].clone().sub(v[i - 1]), outD = v[i + 1].clone().sub(v[i]);
    if (inD.angleTo(outD) < 0.3) { path.push(v[i]); continue; }
    const f = Math.min(r * 3, inD.length() * 0.45, outD.length() * 0.45);
    const a = v[i].clone().addScaledVector(inD.normalize(), -f), b = v[i].clone().addScaledVector(outD.normalize(), f);
    const q = new THREE.QuadraticBezierCurve3(a, v[i], b);
    path.push(a, q.getPoint(0.5), b);
  }
  path.push(v[v.length - 1]);
  A(g, mesh(new THREE.TubeGeometry(new PolyCurve(path), path.length - 1, r, 5), mat));
  for (const [end, nxt] of [[v[0], v[1]], [v[v.length - 1], v[v.length - 2]]]) {
    if (!flanges) A(g, mesh(new THREE.SphereGeometry(r, 6, 3), mat, end.x, end.y, end.z));
    if (flanges) { const fl = A(g, flange(r * 1.45, mat)); const d = nxt.clone().sub(end).normalize(); fl.position.copy(end).addScaledVector(d, r * 1.2); fl.quaternion.setFromUnitVectors(V(0, 1, 0), d); }
  }
  return g;
}
export const flange = (r, mat) => CYL(r, r, r * 0.55, 8, mat);

export function valveWheel(r, mat = M('red')) {
  const g = new THREE.Group();
  A(g, mesh(new THREE.TorusGeometry(r, r * 0.16, 4, 12), mat));
  for (let i = 0; i < 2; i++) A(g, rot(RB(r * 2, r * 0.16, r * 0.14, r * 0.04, mat), 0, 0, i * Math.PI / 2 + 0.4));
  A(g, rot(CYL(r * 0.22, r * 0.22, r * 0.45, 8, mat), Math.PI / 2));
  return g;
}

// ---------- barbed wire ----------
const barbGeo = new THREE.TetrahedronGeometry(1);
export function barbWire(pts, { radius = 0.009, spacing = 0.25, segs, barb = 0.035 } = {}) {
  const g = new THREE.Group(), c = new THREE.CatmullRomCurve3(pts), len = c.getLength(), list = [];
  A(g, mesh(new THREE.TubeGeometry(c, segs || pts.length * 4, radius, 3), M('rust')));
  const n = Math.max(1, Math.round(len / spacing));
  for (let i = 0; i < n; i++) {
    const p = c.getPointAt((i + 0.5) / n);
    list.push({ p, r: [i, i * 2.1, 0.7], s: [barb * 1.1, barb * 0.26, barb * 0.26] }, { p, r: [i, i * 2.1, -0.9], s: [barb * 0.22, barb, barb * 0.22] });
  }
  A(g, instanced(barbGeo, M('rust'), list, 'barbs'));
  return g;
}
// helical concertina coil running along local +X
export function coil(length, rad, turns, opt) {
  turns *= 0.8; // lighter wire: 6 segments per turn reads the same at game distance
  const n = Math.round(turns * 6), pts = [];
  for (let i = 0; i <= n; i++) { const a = i / 6 * Math.PI * 2; pts.push(V(length * i / n, Math.cos(a) * rad, Math.sin(a) * rad)); }
  return barbWire(pts, { segs: n, ...opt });
}

// ---------- props ----------
let bagGeo;
export function bagGeometry() {
  if (bagGeo) return bagGeo;
  bagGeo = new THREE.SphereGeometry(1, 8, 3);
  const p = bagGeo.attributes.position, f = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i), 0.45) * 0.5, f(p.getY(i), 0.7) * 0.5, f(p.getZ(i), 0.55) * 0.5);
  bagGeo.computeVertexNormals();
  return bagGeo;
}
export function sandbag(mat = M('canvas'), w = 0.56, h = 0.26, d = 0.36) { const m = mesh(bagGeometry(), mat); m.scale.set(w, h, d); return m; }

export function ladder(w, h, rungs, mat = M('rust'), r = 0.025) {
  const g = new THREE.Group();
  [-w / 2, w / 2].forEach(x => cyl(g, r, h, mat, x, h / 2, 0, 6));
  const geo = new THREE.CylinderGeometry(r * 0.75, r * 0.75, w, 5, 1, true).rotateZ(Math.PI / 2);
  A(g, instanced(geo, mat, Array.from({ length: rungs }, (_, i) => ({ p: V(0, h * (i + 0.7) / (rungs + 0.4), 0) })), 'rungs'));
  return g;
}

export function drum(mat = M('drumRed'), seg = 12) {
  const R = 0.275, H = 0.9;
  const prof = [[0, 0], [R + 0.02, 0.02], [R, 0.3], [R + 0.022, 0.32], [R, 0.58], [R + 0.022, 0.6], [R + 0.02, H - 0.01], [R - 0.03, H - 0.02], [0, H - 0.02]];
  const g = new THREE.Group(); A(g, LATHE(prof, mat, seg));
  cyl(g, 0.045, 0.03, M('dark'), 0.12, H - 0.01, 0, 6);
  return g;
}
export const plank = (w, h, d, mat = M('wood')) => RB(w, h, d, Math.min(h, d) * 0.15, mat);
export function crate(s = 0.6) {
  const g = new THREE.Group(), e = s * 0.12;
  box(g, s * 0.92, s * 0.92, s * 0.92, M('wood'), 0, s / 2, 0);
  for (const y of [e / 2, s - e / 2]) for (const k of [-1, 1]) {
    box(g, s, e, e, M('woodDark'), 0, y, k * (s - e) / 2); box(g, e, e, s, M('woodDark'), k * (s - e) / 2, y, 0);
  }
  [-1, 1].forEach(k => A(g, rot(at(RB(e, s * 1.1, e * 0.5, 0.01, M('woodDark')), 0, s / 2, k * s * 0.47), 0, 0, 0.78)));
  return g;
}

export function corrPanel(w, h, mat = M('corr'), rib = 0.3) {
  const g = new THREE.Group(); box(g, w, h, 0.06, mat, 0, 0, 0, 0.02);
  const n = Math.max(1, Math.floor(w / rib));
  A(g, instanced(new THREE.CylinderGeometry(0.022, 0.022, h * 0.98, 4, 1, true), M('trim'), Array.from({ length: n }, (_, i) => ({ p: V(-w / 2 + (i + 0.5) * w / n, 0, -0.032) })), 'ribs'));
  return g;
}

// steel door; group origin = hinge edge at floor, panel extends toward side (+1: +X), face toward -Z
export function hingeDoor(w, h, d, mat = M('rust'), side = 1, { win = true } = {}) {
  const g = new THREE.Group(), cx = side * w / 2;
  box(g, w, h, d, mat, cx, h / 2, 0, 0.025);
  for (const x of [0.05, w - 0.05]) box(g, 0.06, h - 0.06, 0.03, M('dark'), side * x, h / 2, -d / 2);
  for (const y of [0.05, h - 0.05]) box(g, w - 0.04, 0.06, 0.03, M('dark'), cx, y, -d / 2);
  if (win) { box(g, w * 0.4, h * 0.14, 0.04, M('dark'), cx, h * 0.75, -d / 2); box(g, w * 0.28, h * 0.08, 0.03, M('glass'), cx, h * 0.75, -d / 2 - 0.02); }
  [0.2, 0.78].forEach(f => { cyl(g, 0.035, 0.16, M('dark'), 0, h * f, -d / 2, 8); box(g, 0.16, 0.07, 0.025, M('dark'), side * 0.08, h * f, -d / 2 - 0.01); });
  box(g, 0.04, 0.2, 0.05, M('dark'), side * (w - 0.16), h * 0.47, -d / 2 - 0.05);
  bolts(g, [0.12, 0.35, 0.65, 0.9].flatMap(f => [[side * 0.1, h * f, -d / 2 - 0.02], [side * (w - 0.1), h * f, -d / 2 - 0.02]]), 0.02);
  return g;
}

// vertical prism with chamfered plan corners and beveled top/bottom, base at y=0
export function prism(w, d, h, ch, bev, mat, bseg = 2) {
  const x = w / 2, z = d / 2, s = new THREE.Shape();
  [[-x + ch, -z], [x - ch, -z], [x, -z + ch], [x, z - ch], [x - ch, z], [-x + ch, z], [-x, z - ch], [-x, -z + ch]].forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b));
  return extrude(s, h, bev, mat, bseg).rotateOnAxisY();
}
// extrude a shape along Z (total depth `depth`, centred), bevel kept inside the outline
export function extrude(shape, depth, bev, mat, bseg = 2, curveSegments = 8) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: bseg, curveSegments });
  g.translate(0, 0, -depth / 2 + bev);
  const m = mesh(uvBox(g), mat);
  m.rotateOnAxisY = () => { g.rotateX(-Math.PI / 2); g.translate(0, depth / 2, 0); uvBox(g); return m; };
  return m;
}

// elliptical corrugated shell running along Z, smooth, with closed rims
export function archShell(rx, ry, th, len, mat, segs = 18, a0 = 0, a1 = Math.PI) {
  const pos = [], uv = [], idx = [];
  const strip = (f, flip) => {
    const base = pos.length / 3;
    for (let i = 0; i <= segs; i++) { const u = i / segs, a = a0 + (a1 - a0) * u; for (let j = 0; j < 2; j++) { const [r, z, v] = f(j); pos.push(Math.cos(a) * (rx - r), Math.sin(a) * (ry - r), z); uv.push(v, u); } }
    for (let i = 0; i < segs; i++) { const k = base + i * 2; const q = [k, k + 2, k + 1, k + 1, k + 2, k + 3]; if (flip) q.reverse(); idx.push(...q); }
  };
  const L = len / 2;
  strip(j => [0, j ? L : -L, j], false);
  strip(j => [th, j ? L : -L, j], true);
  strip(j => [j ? th : 0, -L, j * 0.1], true);
  strip(j => [j ? th : 0, L, j * 0.1], false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return mesh(g, mat);
}
export const arcPts = (rx, ry, y, z, n = 12, a0 = 0, a1 = Math.PI) =>
  Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return V(Math.cos(a) * rx, y + Math.sin(a) * ry, z); });

// cloth sheet from a surface function f(u,v), u,v in 0..1
export function sheet(f, nu, nv, mat) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const q = f(uv.getX(i), uv.getY(i)); p.setXYZ(i, q[0], q[1], q[2]); }
  g.computeVertexNormals();
  return mesh(g, mat);
}

export function countTris(root) {
  let n = 0;
  root.traverse(o => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); });
  return n;
}
// centre on x/z and rest the lowest point on y = 0 without moving the root
export function ground(root, centre = true) {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(root, true), c = b.getCenter(V());
  root.children.forEach(k => { k.position.y -= b.min.y; if (centre) { k.position.x -= c.x; k.position.z -= c.z; } });
  return root;
}
