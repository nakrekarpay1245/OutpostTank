import * as THREE from 'three';
import { V, M, clothMat, A, GRP, mesh, at, rot, uvBox, RB, box, CYL, cyl, LATHE, rod, TUBE, instanced, bolts, pipeRun, valveWheel, barbWire, coil,
  bagGeometry, ladder, drum, plank, crate, hingeDoor, prism, extrude, archShell, arcPts, sheet, ground } from './helpers.js';
import * as TX from './textures.js';
import { stylize } from '../chars/shade.js';

const PI = Math.PI;
const torus = (p, R, r, mat, x, y, z, rs = 4, ts = 14, arc = PI * 2) => A(p, at(mesh(new THREE.TorusGeometry(R, r, rs, ts, arc), mat), x, y, z));
const disc = (p, r, t, mat, x, y, z, seg = 14) => A(p, rot(at(CYL(r, r, t, seg, mat), x, y, z), PI / 2));
function link(p, a, b, w, mat, d = w * 0.8) {
  const v = b.clone().sub(a), m = RB(w, v.length(), d, w * 0.25, mat);
  m.position.copy(a).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
  return A(p, m);
}
const gauge = (r = 0.11) => {
  const g = new THREE.Group();
  disc(g, r, 0.07, M('dark'), 0, 0, 0); disc(g, r * 0.78, 0.02, M('cream'), 0, 0, -0.035);
  A(g, rot(at(RB(r * 0.12, r * 0.7, 0.012, 0.003, M('dark')), r * 0.18, r * 0.2, -0.05), 0, 0, -0.7));
  return g;
};
const bags = (list, name, w = 0.56, h = 0.26, d = 0.38) => instanced(bagGeometry(), M('canvas'), list.map(([x, y, z, ry = 0], i) => ({ p: V(x, y, z), r: [0, ry + Math.sin(i * 7) * 0.07, Math.sin(i * 3) * 0.04], s: [w, h, d] })), name);
const ropeMat = () => M('woodDark');
function repeated(key, rx, ry) {
  const m = stylize(M(key).clone(), 'static'); m.map = m.map.clone();
  m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.repeat.set(rx, ry); m.map.needsUpdate = true;
  return m;
}

// ================= WALLS =================
// one wall run along local X from x0 to x1, with an end pilaster at x0
function wallRun(g, prefix, x0, x1) {
  const len = x1 - x0 - 0.3, cx = x0 + 0.3 + len / 2;
  box(g, len, 2.93, 0.3, M('conc'), cx, 1.465, 0, 0.035).name = prefix + 'body';
  box(g, len, 0.45, 0.38, M('concDark'), cx, 0.225, 0, 0.07).name = prefix + 'base';
  box(g, len, 0.1, 0.34, M('concLight'), cx, 2.92, 0, 0.035).name = prefix + 'top_cap';
  box(g, 0.3, 3, 0.4, M('conc'), x0 + 0.15, 1.5, 0, 0.045).name = prefix + 'pilaster';
}
function wireBracket(p, prefix, x, z, ry = 0) {
  const g = A(p, GRP(prefix + 'bracket', x, 0, z)); g.rotation.y = ry;
  box(g, 0.1, 0.5, 0.37, M('rust'), 0, 2.72, 0, 0.012);
  box(g, 0.08, 0.14, 0.07, M('rust'), 0, 3.01, 0, 0.012);
  [-1, 1].forEach(s => rod(g, V(0, 3.04, 0), V(0, 3.21, s * 0.13), 0.026, M('rust'), 3));
  bolts(g, [-1, 1].flatMap(s => [[0, 2.62, s * 0.184], [0, 2.84, s * 0.184]]), 0.018, M('dark'));
}
function wirePivot(root, name, origin, start, len, turns, ry = 0) {
  const g = A(root, GRP(name, ...origin)); g.rotation.y = ry;
  const c = A(g, coil(len, 0.153, turns, { spacing: 0.56, radius: 0.019, barb: 0.052 }));
  c.position.x = start;
}
let wallCount = 0;
function wallDressing(root, n) {
  for (const s of [-1, 1]) {
    if (n % 5 === 1) { // riveted sheet patch
      box(root, 0.72, 0.9, 0.03, M('corrGreen'), -0.5 + (n % 2), 1.45, s * 0.162, 0.008).name = 'WALL01_patch';
      box(root, 0.8, 0.07, 0.045, M('rust'), -0.5 + (n % 2), 1.93, s * 0.165, 0.008);
    } else if (n % 5 === 3) { // buttress
      box(root, 0.26, 1.7, 0.12, M('concDark'), 0.25, 0.85, s * 0.16, 0.035).name = 'WALL01_buttress';
    } else if (n % 7 === 2) { // painted warning band
      box(root, 1.3, 0.26, 0.02, M('hazard'), -0.2, 0.68, s * 0.156, 0.006).name = 'WALL01_band';
    }
  }
}
export function buildWall01() {
  const root = GRP('ENV-WALL-01');
  wallDressing(root, wallCount++);
  wallRun(root, 'WALL01_', -1.5, 1.5);
  box(root, 0.3, 3, 0.4, M('conc'), 1.35, 1.5, 0, 0.045).name = 'WALL01_pilaster';
  [-0.75, 0.75].forEach(x => wireBracket(root, 'WALL01_', x, 0));
  wirePivot(root, 'WALL01_wire_L', [-0.75, 3.05, 0], -0.43, 1.18, 5.5);
  wirePivot(root, 'WALL01_wire_R', [0.75, 3.05, 0], -0.75, 1.18, 5.5);
  return root;
}
// L-corner: origin is the centre of the 3×3 footprint; outer corner at (+1.5,+1.5), open ends at x=-1.5 and z=-1.5
export function buildWall02() {
  const root = GRP('ENV-WALL-02');
  const a = A(root, GRP('WALL02_armA', 0, 0, 1.3)); wallRun(a, 'WALL02_', -1.5, 1.07);
  const b = A(root, GRP('WALL02_armB', 1.3, 0, 0)); b.rotation.y = -PI / 2; wallRun(b, 'WALL02_', -1.5, 1.07);
  box(root, 0.46, 3, 0.46, M('conc'), 1.27, 1.5, 1.27, 0.05).name = 'WALL02_pier';
  wireBracket(root, 'WALL02_', -0.45, 1.3);
  wireBracket(root, 'WALL02_', 1.3, -0.45, PI / 2);
  wireBracket(root, 'WALL02_', 1.27, 1.27, PI / 4);
  wirePivot(root, 'WALL02_wire_A', [-0.45, 3.05, 1.3], -0.72, 2.4, 6.5);
  // arm B: local +X points to +Z
  wirePivot(root, 'WALL02_wire_B', [1.3, 3.05, -0.45], -0.72, 1.65, 4.5, -PI / 2);
  return root;
}

// ================= FENCE =================
export function buildFence01() {
  const root = GRP('ENV-FENCE-01'), body = A(root, GRP('FENCE_body'));
  [-1.5, 1.5].forEach(x => {
    cyl(body, 0.035, 2.15, M('galv'), x, 1.075, 0, 8).name = 'FENCE_post';
    cyl(body, 0.045, 0.05, M('galv'), x, 0.025, 0, 8);
    [0.2, 2.08].forEach(y => cyl(body, 0.045, 0.14, M('galv'), x, y, 0, 8));
    [0.55, 1.15, 1.72].forEach(y => { cyl(body, 0.042, 0.05, M('galv'), x, y, 0, 6); box(body, 0.1, 0.045, 0.03, M('galv'), x - Math.sign(x) * 0.055, y, 0, 0.008); });
    bolts(body, [[x - 0.03, 0.055, -0.03], [x + 0.03, 0.055, -0.03], [x - 0.03, 0.055, 0.03], [x + 0.03, 0.055, 0.03]], 0.012);
    rod(body, V(x - Math.sign(x) * 0.1, 0.22, 0), V(x - Math.sign(x) * 0.1, 2.06, 0), 0.014, M('galv'), 4);
    link(body, V(x, 2.13, 0), V(x, 2.47, -0.23), 0.06, M('galv'), 0.05);
  });
  [0.2, 2.08].forEach(y => rod(body, V(-1.5, y, 0), V(1.5, y, 0), 0.028, M('galv'), 6).name = 'FENCE_rail');
  A(body, mesh(new THREE.PlaneGeometry(2.8, 1.86), clothMat('chain', () => TX.diamondMesh(), { metalness: 0.3, roughness: 0.65 }), 0, 1.14, 0)).name = 'FENCE_mesh';
  const top = A(root, GRP('FENCE_wire_strands', 0, 2.47, -0.23));
  [0.3, 0.63, 0.96].forEach(t => {
    const y = -0.34 * (1 - t), z = 0.23 * (1 - t);
    A(top, barbWire([V(-1.5, y, z), V(-0.75, y - 0.018, z), V(0, y - 0.028, z), V(0.75, y - 0.018, z), V(1.5, y, z)], { spacing: 0.46, segs: 8, radius: 0.012, barb: 0.055 }));
  });
  return root;
}

// ================= GATE =================
function gateLeaf(name, s) {
  const g = GRP(name, -s * 1.55, 0, 0), cx = s * 0.775, w = 1.47, st = M('gateSteel'), fr = M('steel');
  box(g, w, 2.56, 0.07, st, cx, 1.34, 0, 0.02).name = 'GATE_plate';
  [-1, 1].forEach(k => box(g, 0.13, 2.58, 0.12, fr, cx + k * (w / 2 - 0.065), 1.34, 0, 0.025));
  [0.12, 0.92, 1.76, 2.56].forEach(y => box(g, w - 0.2, 0.13, 0.11, fr, cx, y, 0, 0.025));
  link(g, V(s * 0.18, 0.2, 0.05), V(s * 1.36, 1.7, 0.05), 0.09, fr, 0.04);
  link(g, V(s * 1.36, 1.8, 0.05), V(s * 0.18, 2.5, 0.05), 0.09, fr, 0.04);
  box(g, 1.2, 0.2, 0.03, M('rust'), cx, 0.3, -0.05, 0.01);
  [0.58, 2.15].forEach(y => {
    box(g, 0.62, 0.14, 0.04, M('dark'), s * 0.33, y, -0.08, 0.015);
    cyl(g, 0.065, 0.28, M('steel'), 0, y, -0.11, 10);
    bolts(g, [0.18, 0.5].map(x => [s * x, y, -0.11]), 0.028);
  });
  const riv = [];
  for (const z of [-0.065, 0.065]) {
    for (let y = 0.14; y < 2.6; y += 0.6) [0.105, 1.445].forEach(x => riv.push([s * x, y, z]));
    for (let x = 0.35; x < 1.3; x += 0.45) [0.12, 2.56].forEach(y => riv.push([s * x, y, z]));
  }
  bolts(g, riv, 0.024);
  box(g, 0.2, 0.28, 0.05, M('dark'), s * 1.33, 1.34, -0.08, 0.015);
  return g;
}
export function buildGate01() {
  const root = GRP('ENV-GATE-01'), body = A(root, GRP('GATE_body'));
  [-1, 1].forEach(s => {
    box(body, 0.45, 2.75, 0.46, M('conc'), s * 1.775, 1.375, 0, 0.05).name = 'GATE_post';
    box(body, 0.45, 0.22, 0.5, M('concDark'), s * 1.775, 0.11, 0, 0.04);
    [-1, 1].forEach(k => box(body, 0.4, 1.05, 0.02, M('hazard'), s * 1.775, 0.76, k * 0.235, 0.006));
    [0.58, 2.15].forEach(y => box(body, 0.2, 0.34, 0.05, M('dark'), s * 1.67, y, -0.222, 0.012));
    bolts(body, [0.45, 0.71, 2.02, 2.28].map(y => [s * 1.69, y, -0.244]), 0.018);
  });
  const sh = new THREE.Shape();
  sh.moveTo(-2, 2.77); sh.lineTo(-2, 2.95); sh.quadraticCurveTo(-2, 3.5, -1.42, 3.5); sh.lineTo(1.42, 3.5); sh.quadraticCurveTo(2, 3.5, 2, 2.95); sh.lineTo(2, 2.77);
  sh.lineTo(1.55, 2.77); sh.quadraticCurveTo(1.55, 3.14, 1.15, 3.14); sh.lineTo(-1.15, 3.14); sh.quadraticCurveTo(-1.55, 3.14, -1.55, 2.77);
  A(body, extrude(sh, 0.5, 0.05, M('conc'), 1, 4)).name = 'GATE_lintel';
  box(body, 3.1, 0.07, 0.08, M('rust'), 0, 2.72, 0);
  for (let i = 0; i < 8; i++) link(body, V(-1.4 + i * 0.35, i % 2 ? 3.14 : 2.73, 0), V(-1.4 + (i + 1) * 0.35, i % 2 ? 2.73 : 3.14, 0), 0.055, M('rust'), 0.05);
  box(body, 3.1, 0.04, 0.4, M('dark'), 0, 0.02, 0).name = 'GATE_threshold';
  const L = A(root, gateLeaf('GATE_leaf_L', 1)), R = A(root, gateLeaf('GATE_leaf_R', -1));
  box(L, 0.62, 0.08, 0.05, M('steel'), 1.21, 1.34, -0.125, 0.015).name = 'GATE_lockbar';
  box(L, 0.07, 0.16, 0.08, M('dark'), 1.05, 1.34, -0.11);
  box(R, 0.07, 0.16, 0.08, M('dark'), -1.33, 1.34, -0.11);
  return root;
}

// ================= WATCHTOWER =================
export function buildTower01() {
  const root = GRP('ENV-TOWER-01'), body = A(root, GRP('TOWER_body'));
  const base = A(root, GRP('TOWER_base'));
  box(base, 2.34, 1.65, 2.34, M('conc'), 0, 0.825, 0, 0.1, 1);
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(base, 0.75, 0.44, 0.75, M('concDark'), x * 0.875, 0.22, z * 0.875, 0.08);
  [-0.39, 0.39].forEach(x => box(base, 0.11, 1.0, 0.1, M('concLight'), x, 0.5, -1.19, 0.03));
  torus(base, 0.39, 0.06, M('concLight'), 0, 1.0, -1.19, 5, 10, PI);
  disc(base, 0.34, 0.04, M('rust'), 0, 0.98, -1.165);
  A(root, at(hingeDoor(0.66, 1.1, 0.06, M('rust'), 1), -0.33, 0, -1.2)).name = 'TOWER_door';
  // outside ladder on +X face
  A(base, rot(at(ladder(0.4, 1.75, 6), 1.22, 0, 0), 0, PI / 2));
  [-0.2, 0.2].forEach(z => A(base, TUBE([V(1.22, 1.7, z), V(1.21, 2.08, z), V(1.08, 2.14, z), V(1.0, 1.95, z), V(1.0, 1.65, z)], 0.025, M('rust'), 10)));
  const lo = 0.8, hi = 0.68, k = y => lo + (hi - lo) * (y - 1.65) / 2.75, plates = [];
  for (const x of [-1, 1]) for (const z of [-1, 1]) rod(body, V(x * lo, 1.65, z * lo), V(x * hi, 4.4, z * hi), 0.065, M('rust'), 8);
  for (let side = 0; side < 4; side++) {
    const f = A(body, GRP('TOWER_brace')); f.rotation.y = side * PI / 2;
    [1.75, 3.02, 4.28].forEach(y => { rod(f, V(-k(y), y, -k(y)), V(k(y), y, -k(y)), 0.045, M('rust'), 5); });
    for (const [a, b] of [[1.75, 3.02], [3.02, 4.28]]) {
      [-1, 1].forEach(s => rod(f, V(-s * k(a), a, -k(a)), V(s * k(b), b, -k(b)), 0.036, M('rust'), 5));
      box(f, 0.16, 0.16, 0.05, M('rust'), 0, (a + b) / 2, -k((a + b) / 2) - 0.02);
    }
    [1.75, 3.02, 4.28].forEach(y => plates.push({ p: V(0, y, 0), r: [0, side * PI / 2, 0], side, y }));
  }
  const gp = new THREE.BoxGeometry(0.17, 0.2, 0.05);
  A(body, instanced(gp, M('rust'), plates.map(q => ({ p: V(k(q.y), q.y, -k(q.y) - 0.04).applyAxisAngle(V(0, 1, 0), q.side * PI / 2), r: [0, q.side * PI / 2, 0] })), 'TOWER_gussets'));
  A(body, at(ladder(0.34, 2.85, 10), 0.25, 1.65, 0.45));
  A(body, at(prism(2.46, 2.46, 0.13, 0.3, 0.03, M('rust'), 1), 0, 4.34, 0)).name = 'TOWER_deck';
  const loop = y => [[0, -1.17], [0.9, -1.17], [1.17, -0.9], [1.17, 0.9], [0.9, 1.17], [-0.9, 1.17], [-1.17, 0.9], [-1.17, -0.9], [-0.9, -1.17], [0, -1.17]].map(([x, z]) => [x, y, z]);
  [4.75, 5.08].forEach(y => A(body, pipeRun(loop(y), 0.028, M('rust'), false)).name = 'TOWER_rail');
  const posts = [];
  for (const t of [-0.9, -0.45, 0, 0.45, 0.9]) posts.push([t, -1.17], [t, 1.17], [-1.17, t], [1.17, t]);
  A(body, instanced(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 5, 1, true), M('rust'), posts.map(([x, z]) => ({ p: V(x, 4.78, z) })), 'TOWER_rail_posts'));
  // hooded shelter
  const roof = A(root, GRP('TOWER_roof'));
  for (const x of [-0.98, -0.22]) for (const z of [-0.36, 0.56]) box(roof, 0.07, 1.3, 0.07, M('rust'), x, 5.11, z, 0.015);
  A(roof, rot(at(archShell(0.52, 0.22, 0.05, 0.96, M('rust'), 10), -0.6, 5.73, 0.1), 0, PI / 2));
  [-0.37, 0.57].forEach(z => box(roof, 0.96, 0.1, 0.07, M('rust'), -0.6, 5.75, z, 0.02));
  box(roof, 0.82, 0.62, 0.08, M('dark'), -0.6, 4.78, -0.36, 0.02);
  cyl(body, 0.13, 0.28, M('rust'), 0.66, 4.61, -0.6, 12);
  cyl(body, 0.09, 0.14, M('dark'), 0.66, 4.81, -0.6, 12);
  const sl = A(root, GRP('TOWER_searchlight', 0.66, 5.29, -0.6));
  box(sl, 0.64, 0.07, 0.12, M('dark'), 0, -0.37, 0);
  [-0.31, 0.31].forEach(x => { box(sl, 0.06, 0.42, 0.11, M('dark'), x, -0.18, 0); A(sl, rot(at(CYL(0.06, 0.06, 0.09, 8, M('steel')), x, 0, 0), 0, 0, PI / 2)); });
  A(sl, rot(LATHE([[0, -0.27], [0.15, -0.26], [0.25, -0.18], [0.27, 0.2], [0.31, 0.22], [0.31, 0.27], [0.24, 0.28]], M('rust'), 16), -PI / 2)).name = 'TOWER_lamp_housing';
  disc(sl, 0.245, 0.03, M('cream'), 0, 0, -0.27);
  torus(sl, 0.27, 0.035, M('steel'), 0, 0, -0.28, 4, 16);
  box(sl, 0.14, 0.08, 0.2, M('dark'), 0, 0.29, 0.02);
  return ground(root, false);
}

// ================= BUNKER =================
function slit(p, w, x, y, z, ry) {
  const g = A(p, GRP('BUNKER_slit', x, y, z)); g.rotation.y = ry;
  box(g, w, 0.23, 0.06, M('dark'), 0, 0, 0);
  A(g, mesh(new THREE.PlaneGeometry(w - 0.14, 0.13), M('glass'), 0, -0.02, -0.035)).rotation.y = PI;
  box(g, w + 0.18, 0.1, 0.16, M('concLight'), 0, 0.16, -0.03);
  box(g, w + 0.14, 0.09, 0.15, M('concDark'), 0, -0.16, -0.03);
}
export function buildBunker01() {
  const root = GRP('ENV-BUNKER-01'), body = A(root, GRP('BUNKER_body'));
  A(body, prism(4.75, 4.5, 0.28, 0.35, 0.06, M('concDark'))).name = 'BUNKER_base';
  A(body, at(prism(4.4, 4.2, 1.92, 0.42, 0.08, M('conc')), 0, 0.26, 0));
  A(body, at(prism(4.5, 4.3, 0.74, 0.55, 0.22, M('concLight')), 0, 2.18, 0)).name = 'BUNKER_roof';
  // footing buttresses, two per face
  for (const t of [-1.3, 1.3]) {
    [-1, 1].forEach(s => { box(body, 0.34, 0.55, 0.42, M('concLight'), s * 2.29, 0.4, t, 0.07); box(body, 0.34, 0.16, 0.48, M('concDark'), s * 2.33, 0.08, t, 0.04); });
    box(body, 0.42, 0.55, 0.3, M('concLight'), t, 0.4, 2.18, 0.07); box(body, 0.48, 0.16, 0.3, M('concDark'), t, 0.08, 2.2, 0.04);
  }
  [-1.42, 1.42].forEach(x => slit(body, 1.12, x, 1.62, -2.11, 0));
  for (const z of [-1.05, 1.05]) [-1, 1].forEach(s => slit(body, 1.0, s * 2.21, 1.62, z, -s * PI / 2));
  const vent = A(body, GRP('BUNKER_vent', -2.22, 2.0, 1.15));
  box(vent, 0.06, 0.3, 0.48, M('steel'), 0, 0, 0);
  [-0.08, 0, 0.08].forEach(y => box(vent, 0.04, 0.035, 0.4, M('dark'), -0.035, y, 0));
  [-0.52, 0.52].forEach(x => box(body, 0.12, 1.75, 0.14, M('concDark'), x, 1.13, -2.11, 0.04));
  box(body, 1.16, 0.13, 0.14, M('concDark'), 0, 2.02, -2.11, 0.04);
  A(root, at(hingeDoor(0.9, 1.65, 0.09, M('dark'), 1), -0.45, 0.28, -2.13)).name = 'BUNKER_door';
  const list = [];
  [3, 3, 3, 3, 2, 2].forEach((n, row) => [-1, 1].forEach(s => {
    for (let i = 0; i < n - (row === 5 ? 1 : 0); i++) list.push([s * (0.8 + i * 0.47 + (row % 2) * 0.1), 0.1 + row * 0.18, -2.38, 0]);
  }));
  A(body, bags(list, 'BUNKER_sandbags', 0.54, 0.23, 0.42));
  const net = A(root, GRP('BUNKER_camo_net', 0, 2.92, 0)), mat = clothMat('netSolid', () => TX.camo({ fray: true }));
  A(net, sheet((u, v) => {
    const a = u * 2 - 1, b = v * 2 - 1, x = a * 2.3 * (1 - 0.22 * b ** 4), z = -b * 2.2 * (1 - 0.22 * a ** 4);
    const drop = Math.max(0, Math.abs(x) - 2.08) * 1.7 + Math.max(0, Math.abs(z) - 1.98) * 1.7;
    return [x, 0.05 - drop + Math.sin(x * 4) * Math.sin(z * 3) * 0.018, z];
  }, 14, 14, mat));
  const pegs = [];
  [[0, -1, 2.21], [0, 1, 2.21], [1, 0, 2.31], [-1, 0, 2.31]].forEach(([sx, sz, d], k) => {
    A(net, sheet((u, v) => {
      const t = (u - 0.5) * 1.9 * (1 - v) + (k % 2 ? 0.35 : -0.35) * v, o = d - Math.max(0, 0.15 - v) * 1.2 + Math.sin(u * 9) * 0.015 * v;
      return [sx ? sx * o : t, 0.04 - v * 0.9, sz ? sz * o : t];
    }, 5, 3, mat));
    pegs.push([sx ? sx * d : (k % 2 ? 0.35 : -0.35), -0.92, sz ? sz * d : (k % 2 ? 0.35 : -0.35)]);
  });
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    pegs.push([x * 2.17, -0.55, z * 1.65]);
    rod(net, V(x * 1.8, 0, z * 1.7), V(x * 2.17, -0.52, z * 1.65), 0.02, ropeMat(), 4);
  }
  A(net, instanced(new THREE.CylinderGeometry(0.035, 0.065, 0.17, 7), M('woodDark'), pegs.map(p => ({ p: V(...p) })), 'BUNKER_net_ties'));
  return ground(root);
}

// ================= BARRACK (long axis Z, gable door faces -Z, per reference) =================
function louver(p, w, h, x, y, z, ry = 0) {
  const g = A(p, GRP('BARRACK_louver', x, y, z)); g.rotation.y = ry;
  box(g, w, h, 0.09, M('trim'), 0, 0, 0, 0.04);
  A(g, mesh(new THREE.PlaneGeometry(w - 0.14, h - 0.14), M('dark'), 0, 0, -0.047)).rotation.y = PI;
  const n = Math.round((h - 0.16) / 0.14);
  A(g, instanced(new THREE.BoxGeometry(w - 0.18, 0.055, 0.035), M('steel'), Array.from({ length: n }, (_, i) => ({ p: V(0, -(h - 0.2) / 2 + i * (h - 0.2) / (n - 1), -0.06), r: [0.5, 0, 0] })), 'slats'));
}
function barredWindow(p, x, z, s) {
  const g = A(p, GRP('BARRACK_window', x, 1.5, z)); g.rotation.y = -s * PI / 2;
  box(g, 1.12, 0.68, 0.1, M('trim'), 0, 0, 0, 0.05);
  A(g, mesh(new THREE.PlaneGeometry(0.92, 0.48), M('glass'), 0, 0, -0.055)).rotation.y = PI;
  A(g, instanced(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 4, 1, true), M('steel'), [-0.3, -0.1, 0.1, 0.3].map(a => ({ p: V(a, 0, -0.075) })), 'bars'));
  box(g, 0.92, 0.035, 0.03, M('steel'), 0, 0, -0.08);
}
function archShape(rx, eave, ry, y0) {
  const s = new THREE.Shape(); s.moveTo(-rx, y0); s.lineTo(rx, y0); s.lineTo(rx, eave);
  s.absellipse(0, eave, rx, ry, 0, PI, false); s.lineTo(-rx, y0);
  return s;
}
export function buildBarrack01() {
  const root = GRP('ENV-BARRACK-01'), body = A(root, GRP('BARRACK_body')), roof = A(root, GRP('BARRACK_roof'));
  // two courses of stone blocks
  box(body, 5.6, 0.66, 7.3, M('concDark'), 0, 0.34, 0, 0.04).name = 'BARRACK_base';
  const joints = [];
  for (const [y, hx, hz, off] of [[0.175, 2.86, 3.71, 0], [0.52, 2.76, 3.61, 0.5]]) {
    [-1, 1].forEach(k => {
      box(body, hx * 2 + 0.28, 0.34, 0.28, M('concPlain'), 0, y, k * hz, 0.05);
      box(body, 0.28, 0.34, hz * 2 - 0.28, M('concPlain'), k * hx, y, 0, 0.05);
      for (let i = 0; i < 3; i++) joints.push({ p: V(-hx + (i + 0.75 + off * 0.5) * hx / 1.75, y, k * (hz + 0.142)), r: [0, k < 0 ? PI : 0, 0] });
      for (let i = 0; i < 4; i++) joints.push({ p: V(k * (hx + 0.142), y, -hz + (i + 0.75 + off * 0.5) * hz / 2.25), r: [0, k * PI / 2, 0] });
    });
  }
  A(body, instanced(new THREE.PlaneGeometry(0.035, 0.3), M('dark'), joints, 'BARRACK_stone_joints'));
  box(body, 1.5, 0.35, 0.3, M('concLight'), 0, 0.175, -3.98, 0.05).name = 'BARRACK_step';
  A(body, extrude(archShape(2.7, 2.1, 1.3, 0.68), 7.24, 0.04, M('corrGreen'), 1, 12)).name = 'BARRACK_walls';
  A(roof, at(archShell(2.88, 1.43, 0.09, 7.5, M('corr'), 18), 0, 2.1, 0));
  for (const z of [-3.74, 3.74]) A(roof, TUBE(arcPts(2.88, 1.43, 2.1, z), 0.085, M('trim'), 16, 5)).name = 'BARRACK_roof_trim';
  for (const z of [-1.25, 1.25]) A(roof, TUBE(arcPts(2.885, 1.435, 2.1, z), 0.022, M('steel'), 12, 3));
  rod(roof, V(0, 3.55, -3.75), V(0, 3.55, 3.75), 0.05, M('trim'), 8).name = 'BARRACK_ridge';
  [-1, 1].forEach(s => box(roof, 0.14, 0.12, 7.6, M('rust'), s * 2.89, 2.09, 0, 0.04));
  for (const z of [-3.66, 3.66]) {
    box(body, 5.45, 0.09, 0.06, M('trim'), 0, 2.1, z);
    box(body, 5.4, 0.1, 0.06, M('rust'), 0, 0.74, z);
    [-2.66, 2.66].forEach(x => box(body, 0.12, 1.45, 0.12, M('trim'), x, 1.4, z, 0.03));
    const ry = z < 0 ? 0 : PI;
    [-1.75, 1.75].forEach(x => louver(body, 0.72, 0.95, x, 1.45, z, ry));
    louver(body, 0.66, 0.46, 0, 2.86, z, ry);
    const s = Math.sign(z);
    A(body, pipeRun([[0, 2.6, z + s * 0.05], [0, 2.42, z + s * 0.05], [-0.85, 2.42, z + s * 0.05], [-0.85, 1.25, z + s * 0.05]], 0.035, M('steel'), false));
    box(body, 0.18, 0.26, 0.07, M('steel'), -0.85, 1.3, z + s * 0.05);
  }
  [-0.57, 0.57].forEach(x => box(body, 0.13, 1.88, 0.1, M('trim'), x, 1.6, -3.66, 0.04));
  box(body, 1.27, 0.13, 0.1, M('trim'), 0, 2.53, -3.66, 0.04);
  A(root, at(hingeDoor(0.98, 1.76, 0.09, M('olive'), 1), -0.49, 0.7, -3.66)).name = 'BARRACK_door';
  [-1, 1].forEach(s => {
    [-2.35, 0, 2.35].forEach(z => barredWindow(body, s * 2.7, z, s));
    A(body, pipeRun([[s * 2.84, 2.05, -3.3], [s * 2.84, 0.95, -3.3], [s * 2.95, 0.7, -3.3], [s * 2.95, 0.02, -3.3]], 0.05, M('rust'), false));
    A(body, pipeRun([[s * 2.84, 2.05, 3.3], [s * 2.84, 0.6, 3.3], [s * 2.95, 0.02, 3.3]], 0.05, M('rust'), false));
    for (const z of [-1.2, 1.2]) box(body, 0.07, 0.27, 0.2, M('steel'), s * 2.75, 1.55, z);
    A(body, pipeRun([[s * 2.77, 1.45, -1.2], [s * 2.77, 0.95, -1.2], [s * 2.8, 0.95, -3.1]], 0.035, M('steel'), false));
  });
  A(roof, pipeRun([[2.95, 0.9, 0.9], ...arcPts(2.94, 1.49, 2.1, 0.9, 8).map(v => v.toArray()), [-2.95, 0.9, 0.9]], 0.065, M('rust'))).name = 'BARRACK_conduit';
  const vents = A(roof, GRP('BARRACK_vents'));
  [[-1.7, -2.4], [1.7, -2.4], [-1.7, 2.2], [1.7, 2.2]].forEach(([x, z]) => {
    const y = 2.1 + 1.43 * Math.sqrt(1 - (x / 2.88) ** 2);
    box(vents, 0.46, 0.07, 0.46, M('rust'), x, y, z, 0.03);
    cyl(vents, 0.14, 0.34, M('steel'), x, y + 0.18, z, 9);
    A(vents, at(LATHE([[0, 0], [0.24, 0], [0.24, 0.07], [0.14, 0.13], [0, 0.15]], M('trim'), 10), x, y + 0.33, z));
  });
  A(vents, pipeRun([[0.6, 3.45, -0.4], [0.6, 3.73, -0.4], [0.95, 3.73, -0.4]], 0.09, M('steel'), false));
  return ground(root);
}

// ================= HANGAR =================
function horseshoe(rx, ry, t, eave, y0) {
  const s = new THREE.Shape(); s.moveTo(rx, y0); s.lineTo(rx, eave); s.absellipse(0, eave, rx, ry, 0, PI, false); s.lineTo(-rx, y0);
  s.lineTo(-rx + t, y0); s.lineTo(-rx + t, eave); s.absellipse(0, eave, rx - t, ry - t, PI, 0, true); s.lineTo(rx - t, y0);
  return s;
}
export function buildHangar01() {
  const root = GRP('ENV-HANGAR-01'), body = A(root, GRP('HANGAR_body')), roof = A(root, GRP('HANGAR_roof'));
  const slab = A(body, prism(6, 4.25, 0.2, 0.3, 0.04, M('floor'))); slab.name = 'HANGAR_base';
  box(body, 2.4, 0.1, 0.3, M('concLight'), 0, 0.05, -2.23, 0.035);
  [-1, 1].forEach(s => {
    box(body, 0.12, 1.42, 3.5, M('concPlain'), s * 2.27, 0.9, 0.1, 0.03).name = 'HANGAR_wall';
    box(body, 0.16, 0.12, 3.55, M('trim'), s * 2.3, 1.6, 0.1, 0.03);
    box(body, 0.08, 0.5, 3.4, M('concDark'), s * 2.2, 0.45, 0.1);
  });
  A(roof, at(archShell(2.36, 1.75, 0.09, 3.6, M('corr'), 22), 0, 1.6, 0.1));
  [[-0.9, 0.55, 1.1], [0.35, 2.1, 0.5], [-0.2, 1.3, 1.9]].forEach(([z, a, len]) => A(roof, at(archShell(2.385, 1.775, 0.02, 0.9, M('corrGreen'), 6, len - 0.45, len + a * 0.3), 0, 1.6, z)).name = 'HANGAR_patch');
  A(body, at(extrude(archShape(2.3, 1.6, 1.7, 0.2), 0.12, 0.025, M('corr'), 1, 10), 0, 0, 1.85)).name = 'HANGAR_backwall';
  A(body, at(extrude(archShape(2.2, 1.6, 1.6, 0.2), 0.05, 0.012, M('concPlain'), 1, 8), 0, 0, 1.76));
  box(body, 4.6, 0.11, 0.07, M('trim'), 0, 1.6, 1.93);
  box(body, 4.4, 0.08, 0.05, M('dark'), 0, 1.6, 1.72);
  A(body, at(extrude(horseshoe(2.47, 1.86, 0.26, 1.6, 0.2), 0.24, 0.05, M('trim'), 1, 12), 0, 0, -1.72)).name = 'HANGAR_front_frame';
  A(body, at(extrude(horseshoe(2.23, 1.62, 0.3, 1.6, 0.2), 0.16, 0.03, repeated('hazard', 4, 3), 1, 12), 0, 0, -1.7)).name = 'HANGAR_hazard_frame';
  A(body, at(extrude(horseshoe(2.45, 1.84, 0.2, 1.6, 0.2), 0.14, 0.035, M('trim'), 1, 9), 0, 0, 1.88));
  for (const z of [-1.72, 1.88]) [-1, 1].forEach(s => box(body, 0.34, 0.42, 0.34, M('concDark'), s * 2.34, 0.4, z, 0.06));
  const sh = A(root, GRP('HANGAR_shutter', 0, 2.66, -1.45));
  A(sh, rot(CYL(0.13, 0.13, 2.1, 14, M('corrGreen')), 0, 0, PI / 2));
  [-1.08, 1.08].forEach(x => A(sh, rot(at(CYL(0.16, 0.16, 0.08, 12, M('dark')), x, 0, 0), 0, 0, PI / 2)));
  box(sh, 2.05, 0.1, 0.035, M('corrGreen'), 0, -0.14, -0.1);
  box(sh, 2.08, 0.06, 0.07, M('dark'), 0, -0.21, -0.1);
  // workbench (+X)
  const wb = A(body, GRP('HANGAR_workbench', 1.55, 0.2, 1.4));
  box(wb, 1.15, 0.08, 0.55, M('wood'), 0, 0.78, 0);
  for (const x of [-0.5, 0.5]) for (const z of [-0.2, 0.2]) box(wb, 0.07, 0.76, 0.07, M('dark'), x, 0.38, z);
  box(wb, 1.05, 0.05, 0.45, M('steel'), 0, 0.3, 0);
  box(wb, 0.16, 0.1, 0.16, M('steel'), -0.35, 0.87, -0.15); box(wb, 0.18, 0.12, 0.05, M('dark'), -0.35, 0.95, -0.2);
  box(wb, 0.3, 0.36, 0.25, M('olive'), 0.3, 1.0, 0.08); cyl(wb, 0.08, 0.16, M('drumRed'), 0.3, 1.26, 0.08, 10);
  box(wb, 0.85, 0.7, 0.04, M('woodDark'), -0.1, 1.38, 0.3);
  [-0.4, -0.2, 0, 0.2].forEach((x, i) => { box(wb, 0.05, 0.3 - i * 0.03, 0.03, M('steel'), x, 1.38, 0.26); torus(wb, 0.05, 0.015, M('steel'), x, 1.57, 0.26, 3, 8); });
  const tb = A(root, GRP('HANGAR_toolbox', 1.5, 0.2, 0.75));
  box(tb, 0.62, 0.24, 0.3, M('red'), 0, 0.12, 0, 0.04);
  box(tb, 0.64, 0.1, 0.32, M('red'), 0, 0.29, 0, 0.045);
  A(tb, TUBE([V(-0.15, 0.33, 0), V(-0.13, 0.42, 0), V(0.13, 0.42, 0), V(0.15, 0.33, 0)], 0.022, M('dark'), 10));
  [-0.18, 0.18].forEach(x => box(tb, 0.06, 0.1, 0.03, M('steel'), x, 0.24, -0.17));
  const shelf = A(body, GRP('HANGAR_shelf', -1.45, 0.2, 1.55));
  for (const x of [-0.45, 0.45]) box(shelf, 0.05, 1.35, 0.32, M('dark'), x, 0.68, 0);
  [0.15, 0.55, 0.95, 1.33].forEach(y => box(shelf, 0.95, 0.04, 0.34, M('olive'), 0, y, 0));
  [[-0.25, 0.27, 'olive'], [0.2, 0.27, 'drumRed'], [-0.15, 0.67, 'drumRed'], [0.22, 0.67, 'steel'], [0, 1.07, 'olive'], [-0.2, 1.45, 'drumRed'], [0.15, 1.45, 'drumRed']].forEach(([x, y, m]) => cyl(shelf, 0.1, 0.2, M(m), x, y, 0, 8));
  const lamp = A(body, GRP('HANGAR_lamp', 0, 2.86, 0.3));
  [-0.4, 0.4].forEach(x => rod(lamp, V(x, 0, 0), V(x, 0.45, 0), 0.012, M('dark'), 4));
  box(lamp, 1.1, 0.11, 0.24, M('dark'), 0, 0, 0); box(lamp, 0.98, 0.05, 0.16, M('cream'), 0, -0.07, 0);
  A(body, at(crate(0.54), -2.7, 0.2, 0.45)).name = 'HANGAR_crate';
  A(body, at(drum(M('drumRed')), -2.7, 0.2, -0.3)).name = 'HANGAR_barrel';
  return ground(root);
}

// ================= TERMINAL =================
export function buildTerm01() {
  const root = GRP('ENV-TERM-01'), body = A(root, GRP('TERM_body'));
  [-0.54, 0.54].forEach(x => {
    box(body, 0.46, 0.09, 0.84, M('dark'), x, 0.045, 0, 0.03).name = 'TERM_footplate';
    box(body, 0.36, 0.66, 0.7, M('termTeal'), x, 0.41, 0, 0.06, 1).name = 'TERM_cabinet';
    box(body, 0.26, 0.44, 0.02, M('trim'), x, 0.4, -0.353, 0.008);
    for (const y of [0.13, 0.69]) { box(body, 0.12, 0.13, 0.04, M('steel'), x, y, -0.36); bolts(body, [[x, y, -0.385]], 0.022); }
  });
  box(body, 0.74, 0.54, 0.05, M('dark'), 0, 0.45, 0.24);
  box(body, 0.42, 0.1, 0.08, M('steel'), 0, 0.22, 0.19);
  A(body, at(prism(1.6, 0.96, 0.11, 0.09, 0.03, M('termTeal')), 0, 0.72, 0)).name = 'TERM_desk';
  const crt = A(body, GRP('TERM_monitor', 0, 0.83, 0.1));
  box(crt, 0.7, 0.14, 0.34, M('termTeal'), 0, 0.07, -0.02, 0.03);
  box(crt, 0.66, 0.52, 0.34, M('termTeal'), 0, 0.4, 0.04, 0.07, 1);
  box(crt, 0.5, 0.4, 0.16, M('termTeal'), 0, 0.39, 0.27, 0.06);
  box(crt, 0.53, 0.4, 0.03, M('dark'), 0, 0.41, -0.135, 0.012);
  A(crt, rot(at(mesh(new THREE.PlaneGeometry(0.46, 0.33), M('screen')), 0, 0.41, -0.153), 0, PI)).name = 'TERM_screen';
  [0.34, 0.39, 0.44, 0.49].forEach(y => box(crt, 0.02, 0.022, 0.18, M('dark'), -0.332, y, 0.04));
  const pad = A(crt, GRP('TERM_keypad', 0, 0.075, -0.23)); pad.rotation.x = -0.4;
  box(pad, 0.66, 0.11, 0.1, M('trim'), 0, 0, 0, 0.025);
  A(pad, instanced(new THREE.CylinderGeometry(0.018, 0.022, 0.035, 7), M('dark'), [-0.27, -0.2, -0.13, -0.06, 0.01].map(x => ({ p: V(x, -0.01, -0.06), r: [PI / 2, 0, 0] })), 'keys'));
  [0.14, 0.19, 0.24, 0.29].forEach(x => box(pad, 0.016, 0.07, 0.03, M('dark'), x, 0, -0.06));
  A(pad, at(mesh(new THREE.SphereGeometry(0.035, 8, 5), M('red')), 0.075, 0, -0.045)).name = 'TERM_trackball';
  box(body, 1.5, 0.05, 0.03, M('hazard'), 0, 0.66, -0.485, 0.008).name = 'TERM_stripe';
  const base = A(root, GRP('TERM_arm_base', 0.6, 0.83, -0.02));
  cyl(base, 0.09, 0.07, M('dark'), 0, 0.035, 0); cyl(base, 0.055, 0.05, M('steel'), 0, 0.09, 0);
  const up = A(base, GRP('TERM_arm_upper', 0, 0.1, 0)), elbow = V(0.11, 0.34, 0);
  link(up, V(), elbow, 0.075, M('trim'));
  rod(up, V(-0.06, 0.02, 0), V(0.02, 0.22, 0), 0.018, M('galv'), 8);
  disc(up, 0.055, 0.12, M('dark'), 0, 0, 0, 10);
  const fore = A(up, GRP('TERM_arm_fore', elbow.x, elbow.y, 0)), wrist = V(-0.23, 0.1, -0.05);
  disc(fore, 0.055, 0.12, M('dark'), 0, 0, 0, 10);
  link(fore, V(), wrist, 0.065, M('trim'));
  rod(fore, V(-0.02, -0.07, 0), V(-0.14, 0.02, -0.03), 0.014, M('galv'), 6);
  A(fore, at(mesh(new THREE.SphereGeometry(0.042, 10, 6), M('dark')), wrist.x, wrist.y, wrist.z));
  [-1, 1].forEach(s => { const m = wrist.clone().add(V(-0.07, s * 0.055, 0)); link(fore, wrist, m, 0.03, M('steel')); link(fore, m, m.clone().add(V(-0.05, -s * 0.035, 0)), 0.026, M('steel')); });
  const tool = A(body, GRP('TERM_toolbox', -0.56, 0.83, 0.05)); tool.rotation.y = 0.12;
  box(tool, 0.38, 0.14, 0.24, M('red'), 0, 0.07, 0, 0.025); box(tool, 0.4, 0.07, 0.26, M('red'), 0, 0.18, 0, 0.03);
  A(tool, TUBE([V(-0.1, 0.21, 0), V(-0.09, 0.28, 0), V(0.09, 0.28, 0), V(0.1, 0.21, 0)], 0.016, M('dark'), 10));
  box(tool, 0.05, 0.07, 0.02, M('steel'), 0, 0.14, -0.135);
  const wr = A(body, GRP('TERM_wrench', -0.52, 0.845, -0.29)); wr.rotation.y = -0.3;
  box(wr, 0.28, 0.025, 0.045, M('galv'), 0, 0, 0);
  [-1, 1].forEach(s => torus(wr, 0.042, 0.016, M('galv'), s * 0.17, 0, 0, 4, 10, PI * 1.5).rotation.set(PI / 2, 0, s > 0 ? PI / 4 : -PI * 0.75));
  torus(body, 0.055, 0.02, M('steel'), -0.69, 0.845, -0.18, 4, 9).rotation.x = PI / 2;
  const vise = A(body, GRP('TERM_vise', 0.3, 0.83, -0.35));
  box(vise, 0.14, 0.06, 0.16, M('dark'), 0, 0.03, 0); [-0.04, 0.05].forEach(z => box(vise, 0.13, 0.09, 0.035, M('steel'), 0, 0.1, z));
  rod(vise, V(0, 0.04, -0.08), V(0, 0.04, -0.14), 0.014, M('galv')); rod(vise, V(0, 0.09, -0.14), V(0, -0.15, -0.14), 0.012, M('galv'));
  [[-0.1, 0.22], [0, 0.0], [0.16, 0.3]].forEach(([x, e]) => A(body, TUBE([V(x, 1.18, 0.43), V(x * 1.4, 0.98, 0.48), V(x * 1.7, 0.62, 0.45), V(x * 1.5 + e, 0.3, 0.36), V(e, 0.22, 0.23)], 0.018, M('dark'), 10, 4)).name = 'TERM_cable');
  return ground(root);
}

// ================= FUEL DEPOT =================
export function buildFuel01() {
  const root = GRP('ENV-FUEL-01'), body = A(root, GRP('FUEL_body'));
  A(body, prism(5, 3.5, 0.18, 0.42, 0.05, M('concPlain'))).name = 'FUEL_base';
  const tank = A(body, GRP('FUEL_tank', 0, 1.45, 0.72));
  A(tank, rot(LATHE([[0, -1.5], [0.32, -1.48], [0.55, -1.41], [0.68, -1.3], [0.7, -1.16], [0.7, 1.16], [0.68, 1.3], [0.55, 1.41], [0.32, 1.48], [0, 1.5]], M('tankGreen'), 16), 0, 0, PI / 2));
  const riv = [];
  [-1.15, -0.55, 0.55, 1.15].forEach(x => {
    torus(tank, 0.702, 0.022, M('trim'), x, 0, 0, 3, 16).rotation.y = PI / 2;
    for (let i = 0; i < 8; i++) riv.push([x, Math.sin(i / 8 * 2 * PI) * 0.728, Math.cos(i / 8 * 2 * PI) * 0.728]);
  });
  [-1, 1].forEach(s => {
    A(tank, rot(at(CYL(0.3, 0.3, 0.08, 18, M('steel')), s * 1.49, 0, 0), 0, 0, PI / 2));
    for (let i = 0; i < 8; i++) riv.push([s * 1.54, Math.sin(i / 8 * 2 * PI) * 0.23, Math.cos(i / 8 * 2 * PI) * 0.23]);
  });
  bolts(tank, riv, 0.028);
  cyl(tank, 0.2, 0.14, M('steel'), -0.8, 0.73, 0); cyl(tank, 0.24, 0.05, M('dark'), -0.8, 0.82, 0);
  A(tank, pipeRun([[-0.15, 0.66, 0], [-0.15, 0.9, 0], [0.7, 0.9, 0], [0.7, 0.66, 0]], 0.06, M('steel')));
  A(tank, at(gauge(0.11), 0.62, 0.15, -0.71));
  const sadShape = new THREE.Shape();
  sadShape.moveTo(-0.75, 0); sadShape.lineTo(0.75, 0); sadShape.lineTo(0.66, 0.96); sadShape.absarc(0, 1.27, 0.71, -0.5, -PI + 0.5, true); sadShape.lineTo(-0.66, 0.96);
  [-0.82, 0.82].forEach(x => A(body, rot(at(extrude(sadShape, 0.34, 0.04, M('conc'), 1, 10), x, 0.18, 0.72), 0, PI / 2)).name = 'FUEL_saddle');
  const lad = A(root, GRP('FUEL_ladder', 0, 0.18, -0.06));
  A(lad, ladder(0.32, 1.9, 8, M('dark'), 0.022));
  [-0.16, 0.16].forEach(x => A(lad, TUBE([V(x, 1.88, 0), V(x, 2.05, 0.1), V(x, 2.08, 0.4)], 0.022, M('dark'), 8)));
  [[[1.45, 1.05, 0.72], [1.98, 1.05, 0.72], [1.98, 0.36, 0.72], [1.98, 0.36, -1.0], [1.0, 0.36, -1.0]],
   [[1.25, 0.95, 0.4], [1.25, 0.95, -0.02], [1.25, 0.34, -0.02], [1.25, 0.34, -0.62], [0.9, 0.34, -0.62]],
   [[1.98, 0.55, 0.72], [2.2, 0.55, 0.72], [2.2, 0.16, 0.72]]].forEach(p => A(body, pipeRun(p, 0.075, M('steel'))).name = 'FUEL_pipe');
  [[1, 1.98, 0.66, -0.3, 0.36], [2, 1.25, 0.68, -0.14, 0.62]].forEach(([n, x, y, z, from]) => {
    rod(body, V(x, from, z + 0.07), V(x, y, z + 0.07), 0.035, M('dark'), 8);
    A(root, at(valveWheel(0.15), x, y, z)).name = `FUEL_valve_${n}`;
  });
  const bund = A(body, GRP('FUEL_bund', -0.25, 0.18, -0.9));
  box(bund, 2.2, 0.04, 1.35, M('concDark'), 0, 0.02, 0);
  [-0.66, 0.66].forEach(z => box(bund, 2.3, 0.34, 0.14, M('concLight'), 0, 0.17, z, 0.05));
  [-1.08, 1.08].forEach(x => box(bund, 0.14, 0.34, 1.24, M('concLight'), x, 0.17, 0, 0.05));
  [[-0.72, 0.28, 'drumRed'], [-0.28, -0.22, 'drumGrey'], [0.18, 0.25, 'drumRed'], [0.68, -0.18, 'drumGrey']].forEach(([x, z, m], i) => {
    const d = A(root, drum(M(m), 10)); d.name = `FUEL_drum_${i + 1}`; d.scale.setScalar(0.68); d.position.set(-0.25 + x, 0.22, -0.9 + z); d.rotation.y = i * 1.3;
  });
  [[-0.75, -0.25, 'drumGrey']].forEach(([x, z, m]) => { const d = A(bund, drum(M(m), 8)); d.scale.setScalar(0.66); d.position.set(x, 0.04, z); });
  const lying = A(bund, drum(M('drumRed'), 8)); lying.scale.setScalar(0.62); lying.rotation.set(0, 0.5, PI / 2); lying.position.set(0.42, 0.22, -0.3);
  const sign = A(body, GRP('FUEL_sign', -1.9, 0.18, -0.95)); sign.rotation.y = 0.25;
  cyl(sign, 0.04, 1.15, M('rust'), 0, 0.575, 0, 8); box(sign, 0.52, 0.4, 0.06, M('hazard'), 0, 1.25, -0.02, 0.025);
  return ground(root, false);
}

// ================= RADAR =================
export function buildRadar01() {
  const root = GRP('ENV-RADAR-01'), body = A(root, GRP('RADAR_body')), roof = A(root, GRP('RADAR_roof'));
  A(body, prism(3.6, 3.6, 0.22, 0.3, 0.05, M('concDark'))).name = 'RADAR_base';
  A(body, at(prism(3.0, 3.0, 1.66, 0.22, 0.07, M('conc')), 0, 0.21, 0));
  A(roof, at(prism(3.16, 3.16, 0.3, 0.3, 0.08, M('concLight')), 0, 1.86, 0));
  [-1.36, 1.36].forEach(t => { box(roof, 2.55, 0.16, 0.2, M('concLight'), 0, 2.2, t, 0.06); box(roof, 0.2, 0.16, 2.55, M('concLight'), t, 2.2, 0, 0.06); });
  [-0.46, 0.46].forEach(x => box(body, 0.12, 1.1, 0.1, M('concDark'), x, 0.77, -1.51, 0.035));
  torus(body, 0.46, 0.065, M('concDark'), 0, 1.3, -1.51, 5, 10, PI).scale.y = 0.55;
  A(root, at(hingeDoor(0.78, 1.28, 0.08, M('rust'), 1), -0.39, 0.22, -1.52)).name = 'RADAR_door';
  box(body, 0.95, 0.1, 0.24, M('concLight'), 0, 0.17, -1.66, 0.03);
  const cbox = (x, y, z, ry) => { const g = A(body, GRP('RADAR_cablebox', x, y, z)); g.rotation.y = ry; box(g, 0.3, 0.38, 0.14, M('rust'), 0, 0, 0, 0.035); box(g, 0.2, 0.26, 0.02, M('steel'), 0, 0, -0.075); };
  cbox(-1.05, 0.95, -1.56, 0); cbox(0.75, 0.9, 1.56, PI); cbox(1.56, 1.45, -0.7, -PI / 2);
  [[[-1.45, 0.25, -1.55], [-1.45, 1.72, -1.55], [1.3, 1.72, -1.55], [1.3, 2.3, -1.55], [1.3, 2.3, -1.2]],
   [[-1.05, 0.8, -1.56], [-1.05, 0.25, -1.56]], [[1.56, 0.25, -0.7], [1.56, 2.3, -0.7], [1.2, 2.3, -0.7]],
   [[0.75, 0.25, 1.55], [0.75, 1.75, 1.55], [-0.9, 1.75, 1.55], [-0.9, 2.35, 1.55], [-0.9, 2.35, 1.2]]].forEach(p => A(body, pipeRun(p, 0.035, M('dark'), false)));
  const win = A(body, GRP('RADAR_window', -1.52, 1.3, -0.3));
  box(win, 0.06, 0.3, 0.75, M('dark'), 0, 0, 0); box(win, 0.2, 0.08, 0.9, M('rust'), -0.06, 0.21, 0);
  const fan = A(body, GRP('RADAR_fan', -1.62, 0.55, -0.5)); fan.rotation.y = PI / 2;
  box(fan, 0.5, 0.48, 0.24, M('trim'), 0, 0, 0, 0.05); torus(fan, 0.17, 0.028, M('dark'), 0, 0, -0.13, 4, 14);
  for (let i = 0; i < 4; i++) A(fan, rot(at(RB(0.3, 0.055, 0.015, 0.005, M('steel')), 0, 0, -0.13), 0, 0, i * PI / 4));
  A(body, rot(at(ladder(0.36, 2.35, 8, M('rust')), -1.62, 0.22, 0.65), 0, PI / 2));
  const mast = A(roof, GRP('RADAR_mast', -1.2, 2.16, 0.8));
  rod(mast, V(), V(0, 1.35, 0), 0.04, M('dark'), 8);
  [[0.95, 0.6], [1.2, 0.4]].forEach(([y, w]) => { rod(mast, V(-w / 2, y, 0), V(w / 2, y, 0), 0.02, M('dark'), 5); [-w / 2, w / 2].forEach(x => cyl(mast, 0.028, 0.18, M('steel'), x, y + 0.05, 0, 6)); });
  [[-0.25, -0.35], [0.4, -0.1], [-0.05, 0.4]].forEach(([x, z]) => rod(mast, V(0, 0.9, 0), V(x, 0, z), 0.012, M('dark'), 4));
  const ped = A(root, GRP('RADAR_pedestal', 0, 2.16, 0));
  cyl(ped, 0.55, 0.12, M('rust'), 0, 0.06, 0, 18);
  A(ped, at(CYL(0.22, 0.34, 0.34, 14, M('steel')), 0, 0.29, 0));
  [-0.25, 0.25].forEach(x => { link(ped, V(x * 0.8, 0.4, 0.05), V(x, 0.78, 0), 0.11, M('rust'), 0.22); A(ped, rot(at(CYL(0.09, 0.09, 0.14, 10, M('dark')), x, 0.76, 0), 0, 0, PI / 2)); });
  const dish = A(ped, GRP('RADAR_dish', 0, 0.76, 0)); dish.rotation.x = 0.6;
  A(dish, rot(CYL(0.05, 0.05, 0.5, 8, M('dark')), 0, 0, PI / 2));
  box(dish, 0.24, 0.24, 0.24, M('rust'), 0, 0, -0.1);
  const bowl = A(dish, GRP('RADAR_bowl', 0, 0, -0.22)); bowl.rotation.x = -PI / 2;
  const prof = [0, 0.2, 0.4, 0.6, 0.8, 0.95].map(r => [r, 0.3 * (r / 0.95) ** 2]);
  const front = M('concLight').clone(); front.map = TX.metalPainted({ base: '#B5AFA0' }); front.side = THREE.BackSide; front.metalness = 0.25;
  A(bowl, LATHE(prof, M('steel'), 12)).name = 'RADAR_dish_back';
  A(bowl, LATHE(prof, front, 12)).name = 'RADAR_dish_front';
  torus(bowl, 0.95, 0.04, M('trim'), 0, 0.3, 0, 5, 12).rotation.x = PI / 2;
  const spokes = Array.from({ length: 12 }, (_, i) => ({ p: V(), r: [0, i * PI / 6, 0] }));
  const rib = dy => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(prof.map(([r, y]) => V(r, y + dy, 0))), 4, 0.014, 3);
  A(bowl, instanced(rib(-0.025), M('dark'), spokes, 'RADAR_dish_ribs'));
  A(bowl, instanced(rib(0.008), M('steel'), spokes, 'RADAR_dish_seams'));
  bolts(bowl, spokes.map((_, i) => [Math.cos(i * PI / 6) * 0.83, 0.25, Math.sin(i * PI / 6) * 0.83]), 0.025);
  [0, 1, 2].forEach(i => { const a = i * 2 * PI / 3 - PI / 2; rod(bowl, V(Math.cos(a) * 0.72, 0.18, Math.sin(a) * 0.72), V(0, 0.66, 0), 0.022, M('dark'), 6); });
  cyl(bowl, 0.09, 0.14, M('rust'), 0, 0.68, 0, 10); cyl(bowl, 0.05, 0.6, M('steel'), 0, 0.3, 0, 8);
  return ground(root, false);
}

// ================= UTILITIES =================
export function buildUtil01() {
  const root = GRP('ENV-UTIL-01'), body = A(root, GRP('UTIL_body'));
  A(body, prism(4, 2.6, 0.2, 0.26, 0.05, M('concPlain'))).name = 'UTIL_base';
  const tank = A(body, GRP('UTIL_tank', 0.8, 0, 0));
  A(tank, LATHE([[0, 0.58], [0.36, 0.62], [0.66, 0.73], [0.78, 0.86], [0.8, 0.98], [0.8, 2.58], [0.78, 2.7], [0.8, 2.74], [0.72, 2.84], [0.46, 2.99], [0, 3.07]], M('tankGreen'), 20));
  [1.0, 1.75, 2.58].forEach(y => torus(tank, 0.805, 0.025, M('trim'), 0, y, 0, 3, 18).rotation.x = PI / 2);
  cyl(tank, 0.26, 0.14, M('steel'), 0, 3.1, 0); cyl(tank, 0.3, 0.05, M('rust'), 0, 3.18, 0);
  bolts(tank, Array.from({ length: 8 }, (_, i) => [Math.cos(i * PI / 4) * 0.25, 3.22, Math.sin(i * PI / 4) * 0.25]), 0.028);
  A(tank, pipeRun([[0, 3.18, 0], [0, 3.38, 0], [-0.4, 3.38, 0], [-0.4, 2.98, 0]], 0.055, M('rust'), false)).name = 'UTIL_filler';
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    A(tank, pipeRun([[x * 0.5, 1.2, z * 0.5], [x * 0.64, 1.18, z * 0.64], [x * 0.64, 0.25, z * 0.64]], 0.085, M('rust'), false)).name = 'UTIL_leg';
    box(tank, 0.3, 0.07, 0.3, M('rust'), x * 0.64, 0.23, z * 0.64);
    bolts(tank, [[x * 0.74, 0.27, z * 0.74], [x * 0.54, 0.27, z * 0.74]], 0.03, M('dark'));
  }
  A(tank, at(ladder(0.34, 2.45, 9), 0, 0.6, -0.87)).name = 'UTIL_ladder';
  [1.1, 2.5].forEach(y => [-0.17, 0.17].forEach(x => rod(tank, V(x, y, -0.87), V(x, y, -0.76), 0.018, M('rust'), 4)));
  A(tank, rot(at(gauge(0.14), -0.6, 1.5, -0.6), 0, PI / 4));
  A(tank, pipeRun([[0, 0.62, 0], [0, 0.34, 0], [0, 0.34, -0.55], [0, 0.2, -0.55]], 0.075, M('rust'))).name = 'UTIL_drain';
  A(body, pipeRun([[0.1, 2.3, 0.3], [-0.16, 2.3, 0.3], [-0.16, 0.5, 0.3], [-0.55, 0.5, 0.3]], 0.075, M('steel'))).name = 'UTIL_pipe';
  rod(body, V(-0.16, 1.2, 0.3), V(-0.16, 1.2, 0.08), 0.03, M('dark'), 8);
  A(root, at(valveWheel(0.13), -0.16, 1.2, 0.06)).name = 'UTIL_valve';
  const gen = A(body, GRP('UTIL_generator', -0.98, 0.2, 0));
  [-0.55, 0.55].forEach(z => box(gen, 1.06, 0.12, 0.18, M('dark'), 0, 0.06, z));
  box(gen, 0.96, 0.96, 1.44, M('genTeal'), 0, 0.6, 0, 0.08, 1);
  box(gen, 1.0, 0.08, 1.48, M('genTeal'), 0, 1.07, 0, 0.035);
  box(gen, 0.68, 0.46, 0.05, M('trim'), 0, 0.74, -0.73); box(gen, 0.56, 0.36, 0.02, M('dark'), 0, 0.74, -0.755);
  for (let i = 0; i < 5; i++) A(gen, rot(at(RB(0.54, 0.035, 0.035, 0.008, M('steel')), 0, 0.61 + i * 0.065, -0.775), 0.5));
  [-0.18, 0.1].forEach(x => { disc(gen, 0.07, 0.05, M('dark'), x, 0.34, -0.73, 10); disc(gen, 0.045, 0.02, M('cream'), x, 0.34, -0.76, 10); });
  bolts(gen, [-0.4, 0.4].flatMap(x => [[x, 0.2, -0.735], [x, 1.0, -0.735]]), 0.03);
  A(gen, pipeRun([[0, 1.05, 0.35], [0, 1.46, 0.35], [-0.3, 1.6, 0.35]], 0.075, M('rust'))).name = 'UTIL_exhaust';
  torus(gen, 0.09, 0.02, M('dark'), -0.3, 1.6, 0.35, 4, 10).rotation.set(0, PI / 2, 0);
  const door = A(root, GRP('UTIL_gen_door', -1.49, 0.36, 0.55)); door.rotation.y = PI / 2;
  A(door, hingeDoor(0.7, 0.72, 0.045, M('genTeal'), 1, { win: false }));
  [[-0.18, -1.45], [0.1, -1.1]].forEach(([x, ex]) => A(body, TUBE([V(-0.98 + x, 0.62, -0.74), V(-0.98 + x, 0.4, -0.95), V(-0.9 + x, 0.23, -1.05), V(ex + 0.3, 0.23, -0.9), V(0.25, 0.23, -0.5 - x)], 0.03, M('dark'), 12, 4)).name = 'UTIL_cable');
  A(body, TUBE([V(-1.4, 0.5, 0.4), V(-1.7, 0.3, 0.45), V(-1.85, 0.24, 0.1), V(-1.96, 0.05, 0.1)], 0.055, M('dark'), 14, 6)).name = 'UTIL_hose';
  return ground(root, false);
}

// ================= CAMO LOOKOUT =================
export function buildCamo01() {
  const root = GRP('ENV-CAMO-01'), body = A(root, GRP('CAMO_body'));
  const dirt = new THREE.Shape();
  [[-1.6, -2], [-0.4, -1.93], [0.8, -2], [1.7, -1.85], [2, -1], [1.88, 0.2], [2, 1.3], [1.6, 2], [0.2, 1.88], [-1.2, 2], [-2, 1.55], [-1.9, 0.2], [-2, -1.2]].forEach(([x, y], i) => i ? dirt.lineTo(x, y) : dirt.moveTo(x, y));
  A(body, extrude(dirt, 0.12, 0.04, M('dirt'), 1).rotateOnAxisY()).name = 'CAMO_base';
  const rocks = [[-1.85, -1.3], [-1.78, -0.6], [-1.3, -1.82], [1.55, -1.75], [1.8, 0.7], [1.2, 1.82], [-0.7, 1.82], [-1.75, 1.0]];
  A(body, instanced(new THREE.OctahedronGeometry(0.11), M('concDark'), rocks.map(([x, z], i) => ({ p: V(x, 0.13, z), r: [i, i * 2, 0], s: [1 + (i % 3) * 0.25, 0.6, 1] })), 'CAMO_rocks'));
  const tufts = [];
  [[-1.6, -1.7], [-1.1, -1.75], [1.15, -1.8], [1.8, -1.3], [1.8, 1.6], [-1.7, 1.7]].forEach(([x, z]) => {
    for (let i = 0; i < 4; i++) tufts.push({ p: V(x + Math.cos(i * 2) * 0.05, 0.2, z + Math.sin(i * 2) * 0.05), r: [Math.sin(i * 2) * 0.5, 0, -Math.cos(i * 2) * 0.5] });
  });
  A(body, instanced(new THREE.ConeGeometry(0.02, 0.2, 3, 1, true), clothMat('grass', () => TX.camo({ fray: false })), tufts, 'CAMO_grass'));
  const deck = A(body, GRP('CAMO_platform'));
  for (let i = 0; i < 7; i++) A(deck, at(plank(2.4, 0.07, 0.34, M(i % 3 ? 'wood' : 'woodDark')), 0, 0.61, -0.97 + i * 0.355));
  for (const x of [-1.05, 1.05]) for (const z of [-0.95, 1.1]) box(deck, 0.14, 0.48, 0.14, M('woodDark'), x, 0.35, z);
  [-0.95, 1.1].forEach(z => box(deck, 2.2, 0.08, 0.07, M('woodDark'), 0, 0.5, z));
  [[-1.3, 0.47], [-1.62, 0.29]].forEach(([z, y]) => A(deck, at(plank(0.85, 0.07, 0.34), 0, y, z)).name = 'CAMO_step');
  [-0.46, 0.46].forEach(x => link(deck, V(x, 0.12, -1.82), V(x, 0.68, -1.1), 0.09, M('woodDark'), 0.14));
  const list = [];
  for (let row = 0; row < 3; row++) {
    const y = 0.27 + row * 0.31, odd = row % 2;
    for (let i = 0; i < 5 - odd; i++) list.push([-1.12 + odd * 0.28 + i * 0.56, y, 1.45]);
    [-1, 1].forEach(s => {
      for (let i = 0; i < 4 + odd; i++) list.push([s * 1.45, y, (odd ? -1.02 : -0.82) + i * 0.54, PI / 2]);
      list.push([s * (0.82 + odd * 0.04), y, -1.32], [s * (1.33 - odd * 0.04), y, -1.32]);
    });
  }
  A(body, bags(list, 'CAMO_sandbags', 0.57, 0.37, 0.42));
  const frame = A(body, GRP('CAMO_frame'));
  for (const x of [-1.17, 1.17]) for (const z of [-1.0, 1.12]) {
    box(frame, 0.16, 2.55, 0.16, M('wood'), x, 1.39, z, 0.03);
    torus(frame, 0.12, 0.028, M('canvas'), x, 2.45, z, 3, 6).rotation.x = PI / 2;
    link(frame, V(x, 1.98, z), V(x * 0.66, 2.42, z), 0.08, M('woodDark'));
  }
  [-1.0, 1.12].forEach(z => box(frame, 2.75, 0.13, 0.13, M('wood'), 0, 2.45, z, 0.03));
  [-1.17, 1.17].forEach(x => box(frame, 0.12, 0.12, 2.4, M('woodDark'), x, 2.55, 0.06, 0.03));
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    cyl(body, 0.06, 0.4, M('wood'), x * 1.86, 0.3, z * 1.6, 6);
    rod(body, V(x * 1.86, 0.45, z * 1.6), V(x * 1.2, 2.45, z > 0 ? 1.12 : -1.0), 0.014, M('canvas'), 4);
  }
  const net = A(root, GRP('CAMO_net', 0, 2.62, 0)), mat = clothMat('netOpen', () => TX.camo({ net: true }));
  [-1, 1].forEach(s => A(net, sheet((u, v) => {
    const z = -1.08 + u * 2.3, over = Math.min(v / 0.4, 1), hang = Math.max(0, (v - 0.4) / 0.6);
    return [s * (0.72 + over * 0.6 + hang * 0.32 + Math.sin(u * 14) * 0.03 * hang), 0.06 + Math.sin(over * PI) * -0.07 + (over === 1 ? 0.03 : 0) - hang * (1.05 + 0.3 * Math.sin(u * 5 + s)), z];
  }, 6, 5, mat)).name = 'CAMO_net_side');
  A(net, sheet((u, v) => [-1.3 + u * 2.6, 0.1 - Math.sin(u * PI) * (0.2 + v * 0.06) + Math.sin(u * 11 + v * 4) * 0.015, 0.45 + v * 0.8], 8, 3, mat)).name = 'CAMO_net_back';
  A(net, sheet((u, v) => [-1.3 + u * 2.6, 0.08 - Math.sin(u * PI) * 0.17 - v * (0.3 + 0.12 * Math.sin(u * 9)), -1.1 - v * 0.03], 8, 2, mat)).name = 'CAMO_net_front';
  A(net, sheet((u, v) => [-1.3 + u * 2.6, 0.1 - Math.sin(u * PI) * 0.26 - v * (0.36 + 0.12 * Math.sin(u * 11)), 1.26 + v * 0.04], 8, 2, mat)).name = 'CAMO_net_rear';
  const bench = A(body, GRP('CAMO_bench', -0.1, 0.65, 0.95));
  A(bench, at(plank(1.25, 0.07, 0.32), 0, 0.38, 0));
  [-0.48, 0.48].forEach(x => box(bench, 0.1, 0.36, 0.26, M('woodDark'), x, 0.18, 0));
  const bino = A(root, GRP('CAMO_bino', 0.55, 1.58, -0.6)); bino.rotation.y = 1.15;
  [[0, -0.34], [-0.3, 0.2], [0.3, 0.2]].forEach(([x, z]) => rod(body, V(0.55, 1.56, -0.6), V(0.55 + x, 0.65, -0.6 + z), 0.022, M('dark'), 5));
  cyl(bino, 0.05, 0.09, M('dark'), 0, 0.02, 0, 8);
  disc(bino, 0.085, 0.44, M('olive'), 0, 0.14, 0, 12);
  disc(bino, 0.105, 0.1, M('dark'), 0, 0.14, -0.25, 12); disc(bino, 0.082, 0.02, M('glass'), 0, 0.14, -0.305, 12);
  disc(bino, 0.055, 0.14, M('dark'), 0, 0.14, 0.27, 10);
  A(bino, rot(at(CYL(0.035, 0.035, 0.07, 8, M('rust')), 0.11, 0.14, 0.05), 0, 0, PI / 2)).name = 'CAMO_focus_knob';
  const lan = A(root, GRP('CAMO_lantern', 0.72, 2.39, -1.0));
  rod(lan, V(), V(0, -0.2, 0), 0.01, M('dark'), 4);
  A(lan, at(LATHE([[0, 0], [0.04, 0], [0.11, -0.05], [0.07, -0.09]], M('dark'), 10), 0, -0.16, 0)).scale.y = -1;
  cyl(lan, 0.07, 0.17, M('cream'), 0, -0.34, 0, 10); cyl(lan, 0.09, 0.06, M('dark'), 0, -0.45, 0, 10);
  [-0.075, 0.075].forEach(x => rod(lan, V(x, -0.24, 0), V(x, -0.43, 0), 0.008, M('dark'), 4));
  A(body, at(crate(0.42), -0.75, 0.65, -0.55)).name = 'CAMO_crate';
  return ground(root, false);
}

// ================= REGISTRY =================
export const ASSETS = [
  { id: 'ENV-WALL-01', bounds: [3, 3, 0.4], pivots: ['WALL01_wire_L', 'WALL01_wire_R'] },
  { id: 'ENV-WALL-02', bounds: [3, 3, 3], pivots: ['WALL02_wire_A', 'WALL02_wire_B'] },
  { id: 'ENV-FENCE-01', bounds: [3, 2.5, 0.35], pivots: ['FENCE_wire_strands'] },
  { id: 'ENV-GATE-01', bounds: [4, 3.5, 0.5], pivots: ['GATE_leaf_L', 'GATE_leaf_R'] },
  { id: 'ENV-TOWER-01', bounds: [2.5, 6, 2.5], pivots: ['TOWER_door', 'TOWER_searchlight'] },
  { id: 'ENV-BUNKER-01', bounds: [5, 3, 5], pivots: ['BUNKER_door', 'BUNKER_camo_net'] },
  { id: 'ENV-BARRACK-01', bounds: [6, 3.8, 8], pivots: ['BARRACK_door'] },
  { id: 'ENV-HANGAR-01', bounds: [6, 3.5, 4.5], pivots: ['HANGAR_shutter', 'HANGAR_toolbox'] },
  { id: 'ENV-TERM-01', bounds: [1.6, 1.5, 1], pivots: ['TERM_arm_base', 'TERM_arm_upper', 'TERM_arm_fore'] },
  { id: 'ENV-FUEL-01', bounds: [5, 2.4, 3.5], pivots: ['FUEL_valve_1', 'FUEL_valve_2', 'FUEL_ladder'] },
  { id: 'ENV-RADAR-01', bounds: [3.6, 4, 3.6], pivots: ['RADAR_pedestal', 'RADAR_dish'] },
  { id: 'ENV-UTIL-01', bounds: [4, 3.45, 2.6], pivots: ['UTIL_valve', 'UTIL_gen_door'] },
  { id: 'ENV-CAMO-01', bounds: [4, 2.8, 4], pivots: ['CAMO_bino', 'CAMO_net'] },
];
const BUILDERS = {
  'ENV-WALL-01': buildWall01, 'ENV-WALL-02': buildWall02, 'ENV-FENCE-01': buildFence01, 'ENV-GATE-01': buildGate01,
  'ENV-TOWER-01': buildTower01, 'ENV-BUNKER-01': buildBunker01, 'ENV-BARRACK-01': buildBarrack01, 'ENV-HANGAR-01': buildHangar01,
  'ENV-TERM-01': buildTerm01, 'ENV-FUEL-01': buildFuel01, 'ENV-RADAR-01': buildRadar01, 'ENV-UTIL-01': buildUtil01, 'ENV-CAMO-01': buildCamo01,
};
export function buildAll() { return ASSETS.map(a => ({ ...a, root: BUILDERS[a.id]() })); }
