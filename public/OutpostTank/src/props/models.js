import * as THREE from 'three';
import { M, mesh, GRP, A, RB, BAR, LATHE, CYL, TUBE, EXT, hingeLid, sandbagGeo, plank, drum, corrPanel, bolts, ground } from './helpers.js';
import * as T from './textures.js';

const PI = Math.PI, HALF = PI / 2;
const steel = () => M(T.metalPainted({ base: '#6d6c67', rust: 1.3, dirt: false }), { metal: 0.4, rough: 0.65 });
const darkSteel = () => M(T.metalPainted({ base: '#3F454B', rust: 0.8, rivets: false, dirt: false }), { metal: 0.4, rough: 0.65 });
const rustSteel = () => M(T.metalPainted({ base: '#55595e', rust: 0.25, rivets: false, dirt: false }), { metal: 0.35, rough: 0.55 });
const woodM = (o) => M(T.wood(o), { rough: 0.85 });
const trimWood = () => woodM({ planks: 1, base: '#765637', vertical: false });
const rubberM = () => M(T.rubber(), { rough: 0.9 });
const barkM = (o) => M(T.bark(o), { rough: 0.9 });
const root = (id) => GRP(id);

// ---------------- M1 sandbags ----------------
export function buildSand01() {
  const g = root('ENV-SAND-01'), cloth = M(T.canvasWeave(), { rough: 0.9 }), tie = M('#84775A');
  // [height, length scale, bag centres]: staggered rows that taper inward
  const rows = [[0.14, 1, [-0.49, 0, 0.49]], [0.375, 0.91, [-0.43, 0.04, 0.47]], [0.61, 0.91, [-0.47, -0.04, 0.41]], [0.845, 0.86, [-0.38, 0.05, 0.44]]];
  const bags = new THREE.InstancedMesh(sandbagGeo(0.5, 0.29, 0.44), cloth, 12), o = new THREE.Object3D();
  let i = 0;
  rows.forEach(([y, len, xs], row) => xs.forEach((x, k) => {
    o.position.set(x * 0.9, y, Math.sin(i * 2.7) * 0.025);
    o.rotation.set(Math.sin(i * 1.9) * 0.05, Math.sin(i * 4.1) * 0.11, k === 0 && row ? 0.07 : k === xs.length - 1 && row ? -0.07 : Math.sin(i) * 0.03);
    o.scale.set(len, 1 + Math.sin(i * 3.3) * 0.05, 1 - row * 0.035);
    o.updateMatrix(); bags.setMatrixAt(i++, o.matrix);
  }));
  bags.name = 'SAND_bags'; bags.castShadow = bags.receiveShadow = true; g.add(bags);
  // tied necks on the exposed bag ends
  for (const [x, y, z, s] of [[-0.745, 0.13, 0.03, -1], [0.745, 0.15, -0.04, 1], [-0.665, 0.38, -0.02, -1], [0.66, 0.85, 0.02, 1]])
    A(g, LATHE([[0.018, 0], [0.048, 0.085], [0, 0.092]], tie, 5), [x * 0.9, y, z], [0, 0, -s * HALF], 'SAND_tie');
  // stakes, footing plank and the little tipped crate from the concept
  for (const x of [-0.45, 0.2]) A(g, BAR(0.2, 0.065, 0.065, trimWood(), false), [x, 0.1, -0.265], [0, 0, HALF], 'SAND_stake');
  A(g, BAR(0.46, 0.04, 0.09, trimWood()), [-0.12, 0.02, -0.295], [0, 0.07, 0], 'SAND_plank');
  const box = A(g, GRP('SAND_crate'), [0.52, 0.1, -0.28], [0.1, -0.15, 0.3]);
  A(box, BAR(0.24, 0.03, 0.12, trimWood(), false), [0, -0.075, 0]);
  for (const x of [-0.105, 0.105]) A(box, BAR(0.17, 0.03, 0.12, trimWood(), false), [x, 0, 0], [0, 0, HALF]);
  return ground(g);
}

// ---------------- M2 jersey barrier ----------------
export function buildJersey01() {
  const g = root('ENV-JERSEY-01'), con = M(T.concrete({ cracked: true }), { rough: 0.86 });
  const profile = [[-0.3, 0.085], [-0.29, 0.25], [-0.175, 0.37], [-0.135, 0.8], [0.135, 0.8], [0.175, 0.37], [0.29, 0.25], [0.3, 0.085]];
  // profile is drawn in [z,y] then turned so the extrusion runs along X
  const body = EXT(profile, 2.0, con, { steps: 6, bevel: 0.03, jit: 0.018, uvScale: [0.6, 0.8, 2] });
  body.geometry.rotateY(HALF); A(g, body, null, null, 'JERSEY_body');
  const uv = body.geometry.attributes.uv, p = body.geometry.attributes.position, n = body.geometry.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 2 + 0.5, y = p.getY(i) / 0.8, z = p.getZ(i) / 0.6 + 0.5, nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    if (nx > 0.7) uv.setXY(i, z, y); else if (ny > 0.8) uv.setXY(i, x, 0.35 + z * 0.6); else uv.setXY(i, x, y);
  }
  // three feet leave the two forklift notches of the concept
  for (const [x, w] of [[-0.82, 0.36], [0, 0.72], [0.82, 0.36]]) A(g, RB(w, 0.11, 0.6, 0.025, con), [x, 0.055, 0], null, 'JERSEY_base');
  const iron = M('#6E4A34', { rough: 0.7, metal: 0.35 });
  const warn = M(T.metalPainted({ base: '#C9762E', rust: 0.8, rivets: false, dirt: false }), { rough: 0.7, metal: 0.2 });
  for (const x of [-0.5, 0.5]) A(g, RB(0.2, 0.055, 0.29, 0.012, warn), [x, 0.79, 0], null, 'JERSEY_paint');
  for (const x of [-0.66, 0.66]) A(g, mesh(new THREE.TorusGeometry(0.07, 0.019, 5, 8, PI), iron), [x, 0.775, 0], null, 'JERSEY_rebar');
  return ground(g);
}

// ---------------- M3 czech hedgehog ----------------
export function buildHedge01() {
  const g = root('ENV-HEDGE-01'), iron = rustSteel(), plate = steel(), stud = darkSteel();
  const frame = A(g, GRP('HEDGE_body'));
  frame.quaternion.setFromUnitVectors(new THREE.Vector3(1, 1, 1).normalize(), new THREE.Vector3(0, 1, 0));
  const w = 0.095, h = 0.105, t = 0.028;
  const ibeam = [[-w, -h], [w, -h], [w, -h + 0.045], [t, -h + 0.045], [t, h - 0.045], [w, h - 0.045], [w, h], [-w, h], [-w, h - 0.045], [-t, h - 0.045], [-t, -h + 0.045], [-w, -h + 0.045]];
  [[0, HALF, 0.0], [-HALF, 0, 0.02], [0, 0, -0.02]].forEach(([rx, ry, tilt], i) => {
    const beam = A(frame, GRP(`HEDGE_beam${i + 1}`), [i === 0 ? 0 : 0.045, i === 1 ? 0 : 0.045, i === 2 ? 0 : -0.045], [rx + tilt, ry, tilt]);
    A(beam, EXT(ibeam, 1.75, iron, { bevel: 0.02, uvScale: [0.25, 0.25, 1.75] }));
    A(beam, RB(0.14, 0.035, 0.46, 0.012, plate), [0, h + 0.008, 0]);
    bolts(beam, [-0.16, 0, 0.16].map(z => [0, h + 0.025, z, 0, 1, 0]), stud, 0.032);
  });
  return ground(g);
}

// ---------------- M4 shipping container ----------------
export function buildCont01(tint = '#A8432F') {
  const g = root('ENV-CONT-01');
  const paint = M(T.metalPainted({ base: tint }), { rough: 0.72, metal: 0.25 });
  const trim = M(T.metalPainted({ base: tint, rust: 2, rivets: false, dirt: false }), { rough: 0.7, metal: 0.3 });
  const iron = M(T.metalPainted({ base: '#6E4A34', rust: 1.5, rivets: false }), { rough: 0.65, metal: 0.45 });
  const hole = M('#2a201c');
  const body = A(g, GRP('CONT_body'));
  for (const s of [-1, 1]) {
    A(body, corrPanel(5.78, 2.28, paint, 16, 0.06), [0, 1.33, s * 1.09], [0, s > 0 ? 0 : PI, 0], 'CONT_wall');
    A(body, BAR(5.84, 0.13, 0.13, trim, false), [0, 2.53, s * 1.135], null, 'CONT_rail');
    // bottom rail split by the two fork pockets
    for (const [x, len] of [[-2.1, 1.64], [0, 1.9], [2.1, 1.64]]) A(body, BAR(len, 0.2, 0.12, trim, false), [x, 0.13, s * 1.13], null, 'CONT_base');
    for (const x of [-2.92, 2.92]) {
      A(body, BAR(2.34, 0.13, 0.13, trim, false), [x, 1.3, s * 1.135], [0, 0, HALF], 'CONT_post');
      for (const y of [0.11, 2.49]) {
        A(body, BAR(0.17, 0.22, 0.17, iron), [x + Math.sign(x) * -0.005, y, s * 1.115], null, 'CONT_casting');
        A(body, mesh(new THREE.CircleGeometry(0.045, 6), hole), [x, y, s * 1.203], [0, s > 0 ? 0 : PI, 0]);
      }
    }
  }
  for (const x of [-2.92, 2.92]) {
    A(body, BAR(2.14, 0.13, 0.13, trim, false), [x, 2.53, 0], [0, HALF, 0], 'CONT_rail');
    A(body, BAR(2.14, 0.2, 0.12, trim, false), [x, 0.13, 0], [0, HALF, 0], 'CONT_base');
  }
  A(body, corrPanel(5.78, 2.2, paint, 16, 0.045), [0, 2.53, 0], [-HALF, 0, 0], 'CONT_roof');
  A(body, corrPanel(2.16, 2.28, paint, 7, 0.06), [-2.9, 1.33, 0], [0, -HALF, 0], 'CONT_end');
  A(body, BAR(5.8, 0.06, 2.2, darkSteel()), [0, 0.2, 0], null, 'CONT_floor');
  // doors on the +X end; L hinges at +Z, R at -Z (open: L.rotation.y<0, R.rotation.y>0)
  for (const [name, s] of [['CONT_door_L', 1], ['CONT_door_R', -1]]) {
    const door = A(g, GRP(name, 2.93, 1.33, s * 1.07));
    const ribs = corrPanel(2.24, 1.06, paint, 5, 0.045);
    // horizontal ribs: turn the sheet, keep the paint upright, facet the normals so they read
    ribs.geometry = ribs.geometry.rotateZ(HALF).toNonIndexed();
    ribs.geometry.computeVertexNormals();
    const rp = ribs.geometry.attributes.position;
    for (let i = 0; i < rp.count; i++) ribs.geometry.attributes.uv.setXY(i, rp.getX(i) / 1.06 + 0.5, rp.getY(i) / 2.24 + 0.5);
    A(door, ribs, [0.005, 0, -s * 0.535], [0, HALF, 0]);
    A(door, BAR(2.26, 0.05, 1.06, trim), [-0.025, 0, -s * 0.535], [0, 0, HALF]);
    for (const z of [0.36, 0.77]) {
      A(door, TUBE([[0, -1.18, 0], [0, 1.18, 0]], 0.022, iron, { seg: 1, rad: 5 }), [0.075, 0, -s * z]);
      for (const y of [-1.02, 1.02]) A(door, BAR(0.1, 0.06, 0.08, iron, false), [0.06, y, -s * z], [0, 0, HALF]);
      A(door, BAR(0.2, 0.04, 0.035, iron, false), [0.09, -0.42, -s * (z + 0.06)], [0, HALF, 0]);
    }
    for (const y of [-0.8, 0, 0.8]) A(door, BAR(0.17, 0.07, 0.07, iron, false), [0.04, y, 0], [0, 0, HALF]);
  }
  return ground(g);
}

// ---------------- M5 crates ----------------
function crateFrame(g, edgeMat, iron, rivetMat) {
  const e = 0.44;
  for (const a of [-e, e]) for (const b of [-e, e]) {
    A(g, BAR(0.82, 0.12, 0.12, edgeMat, false), [0, 0.5 + a, b], null, 'CRATE_frame');
    A(g, BAR(0.82, 0.12, 0.12, edgeMat, false), [a, 0.5, b], [0, 0, HALF], 'CRATE_frame');
    A(g, BAR(0.82, 0.12, 0.12, edgeMat, false), [a, 0.5 + b, 0], [0, HALF, 0], 'CRATE_frame');
    for (const y of [-e, e]) A(g, RB(0.165, 0.165, 0.165, 0.03, iron), [a * 0.954, 0.5 + y * 0.954, b * 0.954], null, 'CRATE_band');
  }
  const pts = [];
  for (const x of [-0.42, 0.42]) for (const z of [-0.42, 0.42]) pts.push([x, 1.003, z, 0, 1, 0], [x, 0.92, Math.sign(z) * 0.502, 0, 0, Math.sign(z)]);
  bolts(g, pts, rivetMat, 0.024, 'CRATE_rivets');
  const rope = M('#C7B27E', { rough: 0.9 });
  for (const s of [-1, 1]) A(g, TUBE([[s * 0.46, 0.62, -0.17], [s * 0.505, 0.47, -0.09], [s * 0.505, 0.47, 0.09], [s * 0.46, 0.62, 0.17]], 0.028, rope, { seg: 4, rad: 3 }), null, null, 'CRATE_rope');
}
export function buildCrate01() {
  const g = root('ENV-CRATE-01');
  const side = woodM({ planks: 6, base: '#A67A48' }), top = woodM({ planks: 6, vertical: false, base: '#B38A56' }), front = woodM({ planks: 6, mark: true, base: '#A67A48' });
  A(g, RB(0.9, 0.9, 0.9, 0.04, [side, top, front]), [0, 0.5, 0], null, 'CRATE_body');
  crateFrame(g, trimWood(), steel(), darkSteel());
  return ground(g);
}
export function buildCrateStack() {
  const g = GRP('ENV-CRATE-01_stack'), base = buildCrate01();
  [[-0.53, 0, 0.02, 0.06], [0.53, 0, 0.08, -0.14], [-0.03, 1.0, 0, 0.3]].forEach(([x, y, z, ry], i) => {
    const c = i ? base.clone() : base; c.name = `CRATE_unit${i + 1}`; A(g, c, [x, y, z], [0, ry, 0]);
  });
  return ground(g);
}
export function buildCrateBroken() {
  const g = GRP('ENV-CRATE-01_broken'), w = trimWood(), inner = woodM({ planks: 6, base: '#5F4930' });
  A(g, RB(0.88, 0.07, 0.88, 0.02, inner), [0, 0.07, 0], null, 'CRATE_base');
  A(g, RB(0.88, 0.86, 0.07, 0.02, inner), [0, 0.5, 0.41], null, 'CRATE_body');
  for (const x of [-0.41, 0.41]) A(g, RB(0.07, 0.86, 0.8, 0.02, inner), [x, 0.5, 0], null, 'CRATE_body');
  // jagged stubs on the smashed front and top
  [[-0.3, 0.3, 0.46], [-0.12, 0.17, 0.2], [0.14, 0.24, 0.34], [0.31, 0.38, 0.6]].forEach(([x, , h], i) =>
    A(g, BAR(h, 0.16, 0.05, w), [x, 0.08 + h / 2, -0.42], [0, 0, HALF + (i % 2 ? 0.09 : -0.07)], 'CRATE_stub'));
  [[-0.24, 0.3], [0.02, 0.18], [0.27, 0.42]].forEach(([x, l], i) => A(g, BAR(l, 0.05, 0.2, w), [x, 0.93, 0.42 - l / 2], [0, HALF + (i - 1) * 0.12, 0], 'CRATE_stub'));
  const loose = A(g, GRP('CRATE_planks', 0, 0, -0.5));
  [[-0.1, 0.17, -0.02, 0.62, 1.2, 0.5], [0.3, 0.025, -0.22, 0.4, 0.3, 0], [-0.5, 0.025, -0.1, 0.34, -0.5, 0], [0.62, 0.025, 0.02, 0.28, 0.9, 0], [0.08, 0.025, -0.34, 0.18, -1.1, 0]]
    .forEach(([x, y, z, l, ry, rz]) => A(loose, plank(l, 0.045, 0.11, w), [x, y, z], [0, ry, rz]));
  const iron = steel();
  A(g, TUBE([[-0.48, 0.92, -0.45], [-0.1, 0.96, -0.5], [0.2, 0.84, -0.55]], 0.03, iron, { rad: 6 }), null, null, 'CRATE_band');
  A(g, TUBE([[0.47, 0.1, -0.46], [0.52, 0.5, -0.47], [0.62, 0.7, -0.56]], 0.03, iron, { rad: 6 }), null, null, 'CRATE_band');
  for (const x of [-0.42, 0.42]) for (const y of [0.09, 0.9]) A(g, RB(0.17, 0.17, 0.17, 0.03, iron), [x, y, -0.41], null, 'CRATE_band');
  return ground(g);
}

// ---------------- M6 cardboard boxes (five-box pyramid from the concept) ----------------
export function buildBox01() {
  const g = root('ENV-BOX-01');
  const side = M(T.cardboard(), { rough: 0.9 }), top = M(T.cardboard({ face: 'top' }), { rough: 0.85 }), front = M(T.cardboard({ face: 'front' }), { rough: 0.9 });
  [[-0.31, 0, 0.02, 0.56, 0.37, 0.56, 0.12], [0.31, 0, -0.01, 0.57, 0.38, 0.6, -0.07], [-0.25, 0.37, 0.05, 0.51, 0.35, 0.48, -0.1],
    [0.29, 0.38, 0.03, 0.52, 0.35, 0.5, 0.14], [0.01, 0.73, 0.04, 0.5, 0.31, 0.44, 0.02]].forEach(([x, y, z, w, h, d, ry], i) =>
    A(g, RB(w, h, d * 1.15, 0.025, [side, top, front], 0.012, i + 2), [x, y + h / 2, z], [0, ry, 0], `BOX_body${i + 1}`));
  return ground(g);
}

// ---------------- M7 oil drums ----------------
export function buildBarrel01() {
  const g = root('ENV-BARREL-01');
  const mats = (base) => [M(T.metalPainted({ base, mark: true, rivets: false }), { rough: 0.68, metal: 0.3 }), M(T.metalPainted({ base, rust: 0.8, dirt: false, bungs: true }), { rough: 0.7, metal: 0.3 })];
  const red = mats('#A8432F'), grey = mats('#72756f'), blue = mats('#48677f');
  [[red, -0.8, -0.02, 0.15], [grey, -0.02, 0.38, -0.2], [blue, 0.8, 0.3, 0.35]].forEach(([m, x, z, ry], i) => {
    const d = A(g, GRP(`BARREL_${i + 1}`), [x, 0, z], [0, ry, 0]);
    A(d, drum(m, false), null, null, 'BARREL_body');
  });
  const tip = A(g, GRP('BARREL_4'), [0.5, 0.335, -0.46], [0, 0.3, 0]);
  const lying = drum(red); lying.geometry.translate(0, -0.45, 0);
  A(tip, lying, null, [0, 0, HALF], 'BARREL_body');
  for (const x of [-0.25, 0.25]) A(tip, BAR(0.34, 0.075, 0.09, trimWood(), false), [x, -0.297, 0], [0, HALF, 0], 'BARREL_chock');
  return ground(g);
}

// ---------------- M8 tires ----------------
function tire(mat, seg = 14) {
  const lugs = (i, j) => [j === 2 || j === 3 ? (i % 2 ? 1 : 0.945) : 1, 0];
  return LATHE([[0.27, 0.144], [0.34, 0.004], [0.475, 0.055], [0.475, 0.233], [0.34, 0.284]], mat, seg, { closed: true, v: [0, 0.2, 0.33, 0.67, 0.8, 1], mod: lugs });
}
export function buildTire01() {
  const g = root('ENV-TIRE-01'), m = rubberM();
  [[0, 0, 0], [0.025, -0.012, 0.23], [-0.022, 0.015, 0.1], [0.012, 0.006, 0.37]].forEach(([x, z, ry], i) => {
    const t = A(g, GRP(`TIRE_${i + 1}`), [x, i * 0.284, z], [0, ry, 0]);
    A(t, tire(m), null, null, 'TIRE_body');
  });
  A(g, mesh(new THREE.CircleGeometry(0.3, 14).rotateX(-HALF), M('#141415', { rough: 0.95 })), [0, 0.02, 0], null, 'TIRE_hub');
  return ground(g);
}

// ---------------- M9 / M10 trees ----------------
// soft canopy clump: a lumpy icosahedron with radial normals plus leaf sprigs that break up the outline
function blob(mat, r, sy, seed, geo = new THREE.IcosahedronGeometry(1, 1), sprigs = 14) {
  r *= 0.79; // sprigs make up the difference, footprint stays as before
  const src = geo.index ? geo.toNonIndexed() : geo;
  const p = src.attributes.position, uv0 = src.attributes.uv, v = new THREE.Vector3();
  const pos = [], nor = [], uv = [];
  const put = (q, n, u, w) => { pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); uv.push(u, w); };
  const lump = (d) => 1 + 0.2 * Math.sin(d.x * 7 + seed) * Math.sin(d.y * 8 + seed * 2) + 0.15 * Math.sin(d.z * 11 + d.x * 5 + seed);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const k = lump(v) * r, n = new THREE.Vector3(v.x, v.y / sy, v.z).normalize();
    put(new THREE.Vector3(v.x * k, v.y * k * sy, v.z * k), n, uv0.getX(i), uv0.getY(i));
  }
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < sprigs; i++) { // golden-spiral placement, skipping the hidden underside
    const y = 0.95 - (i / sprigs) * 1.35, a = i * 2.39996 + seed, c = Math.sqrt(Math.max(0, 1 - y * y));
    const d = new THREE.Vector3(Math.cos(a) * c, y, Math.sin(a) * c);
    const k = lump(d) * r, at = new THREE.Vector3(d.x * k, d.y * k * sy, d.z * k);
    const t1 = new THREE.Vector3().crossVectors(d, up).normalize(), t2 = new THREE.Vector3().crossVectors(d, t1).normalize();
    const tip = at.clone().addScaledVector(d, r * 0.34).addScaledVector(t2, r * 0.2);
    const base = [0, 1, 2].map((j) => at.clone().addScaledVector(d, -r * 0.1)
      .addScaledVector(t1, Math.cos(j * 2.094) * r * 0.24).addScaledVector(t2, Math.sin(j * 2.094) * r * 0.24));
    const vv = Math.min(0.95, Math.max(0.1, 0.55 + y * 0.45)), u = (i * 0.37) % 0.8;
    const mid = at.clone().addScaledVector(d, -r * 0.1);
    for (let j = 0; j < 3; j++) {
      let A1 = base[j], B1 = base[(j + 1) % 3];
      const face = new THREE.Vector3().crossVectors(B1.clone().sub(A1), tip.clone().sub(A1));
      if (face.dot(A1.clone().add(B1).add(tip).divideScalar(3).sub(mid)) < 0) [A1, B1] = [B1, A1];
      const n = d.clone().addScaledVector(up, 0.4).normalize();
      put(A1, n, u, vv - 0.1); put(B1, n, u + 0.2, vv - 0.05); put(tip, n, u + 0.1, Math.min(1, vv + 0.14));
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return mesh(out, mat);
}
// fixed recentring (not bounds-derived) so pivot origins stay exactly where gameplay and tools expect them
const settle = (g, x, y, z) => { g.children.forEach(o => o.position.sub(new THREE.Vector3(x, y, z))); return g; };
function roots(g, mat, name) {
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * PI * 2 + 0.4, c = Math.cos(a), s = Math.sin(a), len = 0.46 + (i % 2) * 0.14;
    A(g, TUBE([[c * 0.08, 0.34, s * 0.08], [c * 0.26, 0.09, s * 0.26], [c * len, 0.035, s * len]], [0.11, 0.028], mat, { seg: 2, rad: 5 }), null, null, name);
  }
}
const limb = (g, mat, pts, r0, r1, seg = 3, rad = 5, name = 'TREE_branch') => A(g, TUBE(pts, [r0, r1], mat, { seg, rad, vScale: 0.8 }), null, null, name);

export function buildTree01() {
  const g = root('ENV-TREE-01'), bark = barkM();
  A(g, TUBE([[0, 0.02, 0], [0.11, 0.55, 0], [-0.07, 1.15, 0.02], [0.02, 1.7, 0]], [0.2, 0.135], bark, { seg: 6, rad: 8, flare: 0.09, vScale: 0.7 }), null, null, 'TREE_body');
  roots(g, bark, 'TREE_base');
  const canopy = A(g, GRP('TREE_canopy', 0.02, 1.68, 0));
  const local = (p) => [p[0] - 0.02, p[1] - 1.68, p[2]];
  const up = (pts, r0, r1, seg, rad) => limb(canopy, bark, pts.map(local), r0, r1, seg, rad);
  up([[0.02, 1.65, 0], [0.15, 2.35, 0], [-0.08, 2.95, 0], [0.05, 3.6, 0]], 0.135, 0.04, 4, 6);
  up([[0, 1.62, 0], [-0.45, 2.15, 0.02], [-0.7, 2.6, 0.05], [-1.15, 2.85, 0.1]], 0.1, 0.03);
  up([[0.08, 1.9, 0], [0.5, 2.25, -0.02], [0.75, 2.6, -0.08], [1.15, 2.72, -0.1]], 0.095, 0.03);
  up([[0.1, 2.4, 0], [0.45, 2.9, 0.15], [0.75, 3.42, 0.35]], 0.065, 0.025);
  up([[0, 2.6, 0], [-0.3, 3.05, -0.2], [-0.68, 3.45, -0.35]], 0.065, 0.025);
  up([[0.05, 2.2, 0], [0.1, 2.5, 0.35], [0.2, 2.82, 0.62]], 0.05, 0.02, 3, 5);
  up([[0.05, 2.0, 0], [-0.15, 2.3, -0.3], [-0.35, 2.52, -0.55]], 0.05, 0.02, 3, 5);
  const leaves = [M(T.foliage({ base: '#6B7A4C', light: '#b0a562' }), { rough: 0.9 }), M(T.foliage(), { rough: 0.9 })];
  [[0.04, 3.63, 0, 0.56], [-1.17, 2.9, 0.1, 0.55], [1.17, 2.76, -0.1, 0.54], [-0.7, 3.48, -0.35, 0.5], [0.78, 3.43, 0.35, 0.5], [0.2, 2.88, 0.72, 0.43], [-0.4, 2.55, -0.65, 0.42]]
    .forEach(([x, y, z, r], i) => A(canopy, blob(leaves[i % 2], r, 0.7, i * 1.7 + 1), local([x, y, z]), [0, i, 0], 'TREE_foliage'));
  return settle(g, 0.032, -0.039, 0.041);
}

export function buildTree02() {
  const g = root('ENV-TREE-02'), bark = barkM({ base: '#6d5744', dark: '#2a1e16' });
  A(g, TUBE([[0, 0.02, 0], [0.12, 0.6, 0], [-0.08, 1.3, 0.02], [0.05, 2.0, 0]], [0.21, 0.13], bark, { seg: 6, rad: 8, flare: 0.09, vScale: 0.7 }), null, null, 'TREE_body');
  roots(g, bark, 'TREE_base');
  const b = (pts, r0, r1, seg = 3, rad = 5) => limb(g, bark, pts, r0, r1, seg, rad);
  b([[0.05, 1.95, 0], [0.2, 2.6, 0], [-0.05, 3.2, 0.03], [0.2, 3.96, 0]], 0.13, 0.024, 5, 6);
  b([[-0.02, 1.6, 0], [-0.5, 2.1, 0], [-0.8, 2.25, 0.08], [-1.45, 2.45, 0.1]], 0.095, 0.022);
  b([[0.05, 1.8, 0], [0.55, 2.15, 0], [0.8, 2.5, -0.1], [1.45, 2.7, -0.15]], 0.095, 0.022);
  b([[0.15, 2.5, 0], [-0.4, 2.85, -0.25], [-0.65, 3.4, -0.55], [-1.0, 3.6, -0.65]], 0.075, 0.02);
  b([[0.05, 2.95, 0], [0.6, 3.15, 0.2], [0.95, 3.6, 0.35]], 0.065, 0.02);
  b([[0.02, 2.3, 0], [0.05, 2.65, 0.6], [0.1, 3.0, 1.1]], 0.06, 0.018);
  b([[0, 2.15, 0], [-0.1, 2.5, -0.6], [-0.15, 2.95, -1.1]], 0.06, 0.018);
  // forked twigs
  [[[-0.82, 2.26, 0.08], [-1.0, 2.62, 0.1], [-0.98, 2.95, 0.12]], [[-1.15, 2.36, 0.1], [-1.35, 2.16, 0.1], [-1.55, 2.14, 0.1]],
    [[0.82, 2.5, -0.1], [0.82, 2.9, -0.1], [1.02, 3.18, -0.1]], [[1.1, 2.6, -0.12], [1.3, 2.4, -0.1], [1.52, 2.42, -0.1]],
    [[-0.62, 3.32, -0.52], [-0.55, 3.62, -0.6], [-0.62, 3.88, -0.62]], [[0.65, 3.2, 0.22], [1.05, 3.18, 0.3], [1.3, 3.35, 0.3]],
    [[0.02, 3.5, 0.02], [-0.25, 3.68, 0], [-0.32, 3.95, 0]], [[0.08, 3.2, 0.03], [0.35, 3.45, 0], [0.55, 3.82, 0]],
    [[-0.5, 2.08, 0], [-0.62, 1.8, 0.05], [-0.88, 1.75, 0.08]], [[0.07, 2.85, 0.88], [0.35, 3.0, 1.12], [0.45, 3.28, 1.18]]].forEach(p => b(p, 0.04, 0.012, 2, 4));
  return ground(g);
}

// ---------------- M11 pine ----------------
export function buildPine01() {
  const g = root('ENV-TREE-PINE-01'), bark = barkM({ base: '#8A5a38', dark: '#44291a' });
  A(g, TUBE([[0, 0.02, 0], [0.03, 0.7, 0], [0, 1.42, 0]], [0.17, 0.13], bark, { seg: 4, rad: 10, flare: 0.08, vScale: 0.7 }), null, null, 'PINE_body');
  roots(g, bark, 'PINE_base');
  for (const s of [-1, 1]) {
    const y = s < 0 ? 0.95 : 0.75;
    limb(g, bark, [[s * 0.08, y, 0], [s * 0.3, y + 0.14, 0], [s * 0.55, y + 0.24, 0]], 0.06, 0.025, 3, 5, 'PINE_stub');
    limb(g, bark, [[s * 0.3, y + 0.14, 0], [s * 0.34, y + 0.34, 0]], 0.035, 0.018, 1, 5, 'PINE_stub');
  }
  const canopy = A(g, GRP('PINE_canopy', 0, 1.4, 0));
  const needles = M(T.foliage({ base: '#4d6540', light: '#83945a', needle: true }), { rough: 0.9 });
  [[1.27, 1.29, 1.0], [1.87, 1.06, 0.95], [2.47, 0.82, 0.92], [3.05, 0.56, 0.95]].forEach(([y, r, h], t) => {
    const flap = (i, j) => (j === 1 || j === 2 ? (i % 2 ? [1.02, -0.035] : [0.91, 0.035]) : j === 3 ? [i % 2 ? 1.02 : 0.97, 0] : [1, 0]);
    const tier = LATHE([[0, 0.3], [r * 0.82, 0.05], [r, 0.13], [r * 0.58, h * 0.42], [r * 0.2, h * 0.83], [0, h]], needles, 16, { mod: flap });
    A(canopy, tier, [0, y - 1.4, 0], [0, t * 0.55, 0], 'PINE_tier');
  });
  return ground(g);
}

// ---------------- M12 scrap pile ----------------
export function buildScrap01() {
  const g = root('ENV-SCRAP-01'), rust = rustSteel(), metal = steel();
  const bent = [[-0.36, 0], [0.12, 0], [0.38, 0.17], [0.34, 0.22], [0.1, 0.06], [-0.36, 0.06]];
  A(g, EXT(bent, 0.6, rust, { uvScale: [0.75, 0.3, 0.6] }), [-0.1, 0, 0.1], [0, 0.35, 0], 'SCRAP_body');
  A(g, EXT(bent, 0.45, metal, { uvScale: [0.75, 0.3, 0.45] }), [0.05, 0.17, -0.08], [0.15, 2.5, 0.22], 'SCRAP_plate');
  A(g, TUBE([[-0.46, 0.05, -0.3], [-0.2, 0.3, -0.12], [0.1, 0.6, 0.1], [0.25, 0.5, 0.3], [0.2, 0.2, 0.45]], 0.055, rust, { seg: 10, rad: 8 }), null, null, 'SCRAP_pipe');
  const t = tire(rubberM()); t.geometry.translate(0, -0.144, 0); t.scale.setScalar(0.62);
  A(g, t, [0.22, 0.34, -0.08], [-0.55, 0, 0.5], 'SCRAP_tire');
  return ground(g);
}

// ---------------- M13 toolbox ----------------
export function buildToolbox01() {
  const g = root('ENV-TOOLBOX-01');
  const red = M(T.metalPainted({ base: '#C0503A', rivets: false }), { rough: 0.68, metal: 0.3 }), iron = steel(), dark = darkSteel();
  A(g, BAR(0.6, 0.035, 0.3, red), [0, 0.018, 0], null, 'TOOLBOX_base');
  for (const z of [-0.138, 0.138]) A(g, BAR(0.6, 0.155, 0.03, red), [0, 0.095, z], null, 'TOOLBOX_body');
  for (const x of [-0.285, 0.285]) A(g, BAR(0.26, 0.155, 0.03, red), [x, 0.095, 0], [0, HALF, 0], 'TOOLBOX_body');
  A(g, BAR(0.54, 0.02, 0.1, dark), [0, 0.11, 0.07], null, 'TOOLBOX_tray');
  const wrench = [[-0.2, -0.02], [0.1, -0.018], [0.14, -0.05], [0.2, -0.042], [0.16, -0.012], [0.16, 0.012], [0.2, 0.042], [0.14, 0.05], [0.1, 0.018], [-0.2, 0.02]];
  A(g, EXT(wrench, 0.06, iron, { bevel: 0.02 }), [-0.02, 0.165, -0.05], [-HALF, 0, 0.14], 'TOOLBOX_wrench');
  A(g, BAR(0.34, 0.032, 0.032, trimWood()), [0.0, 0.148, 0.05], [0, -0.12, 0], 'TOOLBOX_hammer');
  A(g, CYL(0.033, 0.033, 0.11, 8, dark), [0.17, 0.156, 0.07], [HALF, 0, -0.12], 'TOOLBOX_hammer');
  for (const x of [-0.18, 0.18]) A(g, BAR(0.07, 0.045, 0.02, iron), [x, 0.13, -0.157], [0, 0, HALF], 'TOOLBOX_latch');
  const lid = hingeLid('TOOLBOX_lid', 0.61, 0.065, 0.3, red);
  lid.position.set(0, 0.174, 0.15);
  A(lid, TUBE([[-0.11, 0.065, -0.15], [-0.09, 0.11, -0.15], [0.09, 0.11, -0.15], [0.11, 0.065, -0.15]], 0.014, dark, { seg: 5, rad: 5 }));
  lid.rotation.x = 1.22; g.add(lid);
  return ground(g);
}

// ---------------- M14 bush ----------------
export function buildBush01() {
  const g = root('ENV-BUSH-01'), body = A(g, GRP('BUSH_body'));
  const leaves = [M(T.foliage(), { rough: 0.9 }), M(T.foliage({ base: '#6B7A4C', light: '#b0a562' }), { rough: 0.9 })];
  [[0, 0.43, 0, 0.35], [-0.27, 0.25, 0.04, 0.27], [0.28, 0.27, -0.02, 0.28], [0.04, 0.23, -0.25, 0.26], [-0.05, 0.25, 0.27, 0.26], [0.17, 0.52, 0.11, 0.22]]
    .forEach(([x, y, z, r], i) => A(body, blob(leaves[i % 2], r * 1.04, 0.86, i * 2.1, new THREE.SphereGeometry(1, 7, 5), 11), [x, y - (y < 0.4 ? 0.06 : 0.03), z], [0, i, 0]));
  const twig = M('#8A7A4E', { rough: 0.9 });
  for (const p of [[[-0.2, 0.3, 0], [-0.4, 0.55, -0.1], [-0.46, 0.72, -0.08]], [[0.2, 0.3, 0.05], [0.42, 0.48, 0.15], [0.5, 0.62, 0.14]], [[0, 0.5, -0.1], [-0.08, 0.72, -0.2], [0, 0.8, -0.26]]])
    A(g, TUBE(p, [0.018, 0.006], twig, { seg: 2, rad: 3 }), null, null, 'BUSH_twig');
  return settle(g, 0.019, -0.027, 0.041);
}

// ---------------- M15 rock ----------------
export function buildRock01() {
  const g = root('ENV-ROCK-01');
  const mat = M(T.stone(), { rough: 0.9 });
  // chunky faceted boulder with two companions: flat facets catch the low sun
  const boulder = (detail, sx, sy, sz, seed, name, pos, ry) => {
    const geo = new THREE.IcosahedronGeometry(1, detail);
    const p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      let k = 1 + 0.2 * Math.sin(v.x * 3.1 + seed) * Math.sin(v.y * 4.3 + seed * 2) + 0.16 * Math.sin(v.z * 5.2 + v.x * 2.5 + seed);
      for (const n of [[0.7, 0.6, -0.4], [-0.8, 0.3, -0.5], [-0.2, 0.95, 0.35], [0.5, 0.1, 0.85]]) {
        const d = (v.x * n[0] + v.y * n[1] + v.z * n[2]) / Math.hypot(...n);
        if (d > 0.7) k *= 1 - (d - 0.7) * 0.75;
      }
      p.setXYZ(i, v.x * k * sx, Math.max(v.y * k * sy, -sy * 0.45), v.z * k * sz);
    }
    geo.computeVertexNormals(); // non-indexed: flat facets
    A(g, mesh(geo, mat), pos, [0, ry, 0], name);
  };
  boulder(1, 0.55, 0.6, 0.54, 1.3, 'ROCK_body', [-0.06, 0.27, 0.02], 0.4);
  boulder(0, 0.27, 0.28, 0.27, 4.1, 'ROCK_chip', [0.38, 0.12, 0.3], 1.9);
  boulder(0, 0.18, 0.17, 0.2, 2.7, 'ROCK_chip', [0.21, 0.07, -0.43], 0.7);
  return ground(g);
}

// ---------------- M16 gold coin ----------------
export function buildGold01() {
  const g = root('PU-GOLD-01'), pivot = A(g, GRP('GOLD_coin'));
  const geo = LATHE([[0, -0.027], [0.108, -0.027], [0.122, -0.036], [0.14, -0.034], [0.15, -0.018], [0.15, 0.018], [0.14, 0.034], [0.122, 0.036], [0.108, 0.027], [0, 0.027]],
    M(T.gold(), { rough: 0.42, metal: 0.45 }), 16).geometry;
  geo.rotateX(HALF);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.305 * (p.getZ(i) < 0 ? -1 : 1) + 0.5, p.getY(i) / 0.305 + 0.5);
  const coin = A(pivot, mesh(geo, M(T.gold(), { rough: 0.42, metal: 0.45 })), null, [0.21, 0, 0], 'GOLD_body');
  pivot.position.y = -new THREE.Box3().setFromObject(coin, true).min.y;
  return g; // already centred and grounded with the pivot on the coin centre
}

// ---------------- M17 loot chest ----------------
export function buildLoot01() {
  const g = root('PU-LOOT-01');
  const wood = woodM({ planks: 4, vertical: false }), end = woodM({ planks: 4, vertical: false, base: '#76593a' });
  const band = M(T.metalPainted({ base: '#4a4a4a', rust: 1.2, dirt: false }), { metal: 0.45, rough: 0.6 }), iron = steel();
  A(g, RB(0.96, 0.48, 0.56, 0.045, [end, end, wood]), [0, 0.25, 0], null, 'LOOT_body');
  const lid = A(g, GRP('LOOT_lid', 0, 0.49, 0.29));
  const arc = (r, h) => [0, 1, 2, 3, 4, 5, 6].map(i => [Math.cos(i / 6 * PI) * r, Math.sin(i / 6 * PI) * h]);
  const curved = (pts, len, mat, name, x) => {
    const m = EXT(pts, len, mat, { bevel: 0.02, uvScale: [0.6, 0.6, len] });
    m.geometry.rotateY(HALF); return A(lid, m, [x, 0, -0.29], null, name);
  };
  curved(arc(0.29, 0.245), 0.96, wood, 'LOOT_lidBody', 0);
  const studs = [], lidStuds = [];
  for (const x of [-0.31, 0.31]) {
    curved(arc(0.305, 0.262), 0.095, band, 'LOOT_lidBand', x);
    A(g, BAR(0.47, 0.095, 0.585, band), [x, 0.25, 0], [0, 0, HALF], 'LOOT_band');
    for (const y of [0.1, 0.4]) studs.push([x, y, -0.293, 0, 0, -1]);
    for (const a of [0.5, 1.57, 2.64]) lidStuds.push([x, Math.sin(a) * 0.262, -0.29 + Math.cos(a) * 0.305, 0, Math.sin(a), Math.cos(a)]);
  }
  for (const x of [-0.45, 0.45]) for (const z of [-0.26, 0.26]) A(g, RB(0.1, 0.11, 0.08, 0.02, band), [x, 0.055, z], null, 'LOOT_corner');
  bolts(g, studs, iron, 0.024, 'LOOT_rivets'); bolts(lid, lidStuds, iron, 0.024, 'LOOT_lidRivets');
  A(g, RB(0.15, 0.16, 0.035, 0.012, iron), [0, 0.41, -0.29], null, 'LOOT_latch');
  A(lid, BAR(0.11, 0.075, 0.03, iron), [0, 0.02, -0.588], [0, 0, HALF], 'LOOT_hasp');
  return ground(g);
}

// ---------------- registry ----------------
export const ASSETS = [
  { id: 'ENV-SAND-01', bounds: [1.5, 1.0, 0.6], pivots: [] },
  { id: 'ENV-JERSEY-01', bounds: [2.0, 0.8, 0.6], pivots: [] },
  { id: 'ENV-HEDGE-01', bounds: [1.4, 1.4, 1.4], pivots: [] },
  { id: 'ENV-CONT-01', bounds: [6.0, 2.6, 2.4], pivots: ['CONT_door_L', 'CONT_door_R'] },
  { id: 'ENV-CRATE-01', bounds: [1, 1, 1], pivots: [] },
  { id: 'ENV-BOX-01', bounds: [1.2, 1.0, 0.8], pivots: [] },
  { id: 'ENV-BARREL-01', bounds: [2.2, 0.95, 1.5], pivots: [] },
  { id: 'ENV-TIRE-01', bounds: [0.95, 1.15, 0.95], pivots: [] },
  { id: 'ENV-TREE-01', bounds: [3.4, 4.0, 3.4], pivots: ['TREE_canopy'] },
  { id: 'ENV-TREE-02', bounds: [3.0, 4.0, 3.0], pivots: [] },
  { id: 'ENV-TREE-PINE-01', bounds: [2.6, 4.0, 2.6], pivots: ['PINE_canopy'] },
  { id: 'ENV-SCRAP-01', bounds: [1.0, 0.7, 1.0], pivots: [] },
  { id: 'ENV-TOOLBOX-01', bounds: [0.6, 0.35, 0.3], pivots: ['TOOLBOX_lid'] },
  { id: 'ENV-BUSH-01', bounds: [1.0, 0.8, 1.0], pivots: [] },
  { id: 'ENV-ROCK-01', bounds: [1.2, 0.9, 1.2], pivots: [] },
  { id: 'PU-GOLD-01', bounds: [0.32, 0.32, 0.07], pivots: ['GOLD_coin'] },
  { id: 'PU-LOOT-01', bounds: [1.0, 0.75, 0.6], pivots: ['LOOT_lid'] },
];

export const BUILDERS = {
  'ENV-SAND-01': buildSand01, 'ENV-JERSEY-01': buildJersey01, 'ENV-HEDGE-01': buildHedge01, 'ENV-CONT-01': buildCont01,
  'ENV-CRATE-01': buildCrate01, 'ENV-BOX-01': buildBox01, 'ENV-BARREL-01': buildBarrel01, 'ENV-TIRE-01': buildTire01,
  'ENV-TREE-01': buildTree01, 'ENV-TREE-02': buildTree02, 'ENV-TREE-PINE-01': buildPine01, 'ENV-SCRAP-01': buildScrap01,
  'ENV-TOOLBOX-01': buildToolbox01, 'ENV-BUSH-01': buildBush01, 'ENV-ROCK-01': buildRock01, 'PU-GOLD-01': buildGold01, 'PU-LOOT-01': buildLoot01,
};

export function buildAll() { return ASSETS.map(a => ({ ...a, root: BUILDERS[a.id]() })); }
