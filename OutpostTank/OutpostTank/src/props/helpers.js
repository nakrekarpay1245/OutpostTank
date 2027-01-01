import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { roughnessFrom } from './textures.js';
import { stylize } from '../chars/shade.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const matCache = new Map();

/** Cached standard material from a painted texture (or a flat hex colour for tiny parts). */
export function M(t, { rough = 0.82, metal = 0, roughMap = true } = {}) {
  const key = `${t.uuid || t}|${rough}|${metal}|${roughMap}`;
  if (!matCache.has(key)) {
    const p = { metalness: metal * 0.7, roughness: rough };
    if (t.isTexture) { p.map = t; if (roughMap) { p.roughnessMap = roughnessFrom(t.image, rough); p.roughness = 1; } }
    else p.color = new THREE.Color(t);
    matCache.set(key, stylize(new THREE.MeshStandardMaterial(p), 'prop'));
  }
  return matCache.get(key);
}

export function mesh(geo, mat) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; }
export function GRP(name, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); return g; }
export function A(parent, obj, pos, rot, name) {
  if (pos) obj.position.set(...pos);
  if (rot) obj.rotation.set(...rot);
  if (name) obj.name = name;
  parent.add(obj); return obj;
}

function buffer(pos, nor, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (idx) g.setIndex(idx);
  return g;
}

/** Bevelled rounded box, 44 triangles. mat may be [±X, ±Y, ±Z]. jit>0 crushes corners. */
export function RB(w, h, d, r, mat, jit = 0, seed = 1) {
  const half = [w / 2, h / 2, d / 2];
  r = Math.min(r, Math.min(w, h, d) * 0.45);
  const off = (sx, sy, sz, k) => jit * Math.sin(seed * 17.3 + sx * 3.1 + sy * 5.7 + sz * 9.2 + k * 2.3);
  // vertex of corner (s) lying on the face of axis f
  const vert = (s, f) => ({ p: [0, 1, 2].map(k => s[k] * (half[k] - (k === f ? 0 : r)) + off(...s, k)), n: [0, 1, 2].map(k => (k === f ? s[k] : 0)) });
  const polys = [[], [], []];
  for (let f = 0; f < 3; f++) {
    const [a, b] = [0, 1, 2].filter(k => k !== f);
    for (const s of [-1, 1]) {
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const c = []; c[f] = s; c[a] = i; c[b] = j; return vert(c, f); });
      polys[f].push({ v: q, s });
    }
    // edges parallel to axis f join the faces a and b
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      const c = t => { const s = []; s[f] = t; s[a] = i; s[b] = j; return s; };
      polys[a].push({ v: [vert(c(-1), a), vert(c(1), a), vert(c(1), b), vert(c(-1), b)], s: i });
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) polys[y > 0 ? 1 : 0].push({ v: [0, 1, 2].map(f => vert([x, y, z], f)), s: y > 0 ? 1 : x });
  const pos = [], nor = [], uv = [], groups = [];
  polys.forEach((list, axis) => {
    const start = pos.length / 3;
    for (const { v, s } of list) {
      const [p0, p1, p2] = v.map(q => V(...q.p));
      const out = v.reduce((acc, q) => acc.add(V(...q.p)), V(0, 0, 0));
      if (p1.sub(p0).cross(p2.sub(p0)).dot(out) < 0) v.reverse();
      for (let t = 1; t < v.length - 1; t++) for (const q of [v[0], v[t], v[t + 1]]) {
        const [x, y, z] = q.p;
        pos.push(x, y, z); nor.push(...q.n);
        if (axis === 0) uv.push(-s * z / d + 0.5, y / h + 0.5);
        else if (axis === 2) uv.push(s * x / w + 0.5, y / h + 0.5);
        else uv.push(x / w + 0.5, 0.27 + 0.73 * (-s * z / d + 0.5)); // tops skip the painted dirt band
      }
    }
    groups.push([start, pos.length / 3 - start, axis]);
  });
  const g = buffer(pos, nor, uv);
  if (Array.isArray(mat)) groups.forEach(a => g.addGroup(...a));
  return mesh(g, mat);
}

/** Eight-sided chamfered bar along X: 28 triangles, 16 without end caps. */
export function BAR(len, h, d, mat, caps = true) {
  const c = Math.min(h, d) * 0.25, a = h / 2, b = d / 2;
  const ring = [[a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b], [a, -b + c]];
  const pos = [], nor = [], uv = [], idx = [];
  for (const x of [-len / 2, len / 2]) for (let i = 0; i <= 8; i++) {
    const [y, z] = ring[i % 8], n = V(0, y / a, z / b).normalize();
    pos.push(x, y, z); nor.push(0, n.y, n.z); uv.push(x / len + 0.5, i / 8);
  }
  for (let i = 0; i < 8; i++) idx.push(i, i + 9, i + 1, i + 1, i + 9, i + 10);
  if (caps) for (const s of [-1, 1]) {
    const base = pos.length / 3;
    for (const [y, z] of ring) { pos.push(s * len / 2, y, z); nor.push(s, 0, 0); uv.push(z / d + 0.5, y / h + 0.5); }
    for (let i = 1; i < 7; i++) idx.push(...(s > 0 ? [base, base + i + 1, base + i] : [base, base + i, base + i + 1]));
  }
  return mesh(buffer(pos, nor, uv, idx), mat);
}

/** Surface of revolution from [r,y] points (bottom to top). Skips degenerate triangles at the axis.
 *  o.mod(i,j) -> [radiusScale, dy]; o.closed joins the profile ends; o.v gives per-point v; o.groups(band) -> material index. */
export function LATHE(pts, mat, seg = 16, o = {}) {
  const P = o.closed ? [...pts, pts[0]] : pts, n = P.length;
  const ys = P.map(p => p[1]), y0 = Math.min(...ys), H = Math.max(...ys) - y0 || 1;
  const pos = [], nor = [], uv = [], idx = [];
  for (let j = 0; j < n; j++) {
    const prev = P[j > 0 ? j - 1 : o.closed ? n - 2 : 0], next = P[j < n - 1 ? j + 1 : o.closed ? 1 : n - 1];
    const dr = next[0] - prev[0], dy = next[1] - prev[1], l = Math.hypot(dr, dy) || 1;
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, [k, lift] = o.mod ? o.mod(i % seg, o.closed ? j % (n - 1) : j) : [1, 0];
      pos.push(P[j][0] * k * Math.sin(a), P[j][1] + lift, P[j][0] * k * Math.cos(a));
      nor.push(dy / l * Math.sin(a), -dr / l, dy / l * Math.cos(a));
      uv.push(i / seg, o.v ? o.v[j] : (P[j][1] - y0) / H);
    }
  }
  const groups = [];
  for (let j = 0; j < n - 1; j++) {
    const start = idx.length;
    for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i, b = a + 1, c = b + seg + 1, d = a + seg + 1;
      if (P[j][0] > 0) idx.push(a, b, d);
      if (P[j + 1][0] > 0) idx.push(b, c, d);
    }
    groups.push([start, idx.length - start, o.groups ? o.groups(j) : 0]);
  }
  const g = buffer(pos, nor, uv, idx);
  if (Array.isArray(mat)) groups.forEach(q => g.addGroup(...q));
  return mesh(g, mat);
}

/** Chamfered cylinder centred on its origin (8 * seg triangles). */
export function CYL(rt, rb, h, seg, mat) {
  const c = Math.min(rt, rb, h) * 0.25;
  return LATHE([[0, -h / 2], [rb - c, -h / 2], [rb, -h / 2 + c], [rt, h / 2 - c], [rt - c, h / 2], [0, h / 2]], mat, seg);
}

/** CatmullRom tube with tapering radius and pointed-round caps. r = number or [start,end]. */
export function TUBE(pts, r, mat, { seg = 6, rad = 8, flare = 0, vScale = 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p)));
  const [r0, r1] = Array.isArray(r) ? r : [r, r];
  const F = curve.computeFrenetFrames(seg, false), len = curve.getLength();
  const pos = [], nor = [], uv = [], idx = [];
  for (let j = 0; j <= seg; j++) {
    const t = j / seg, p = curve.getPointAt(t), rr = r0 + (r1 - r0) * t + flare * (1 - t) ** 4;
    for (let i = 0; i <= rad; i++) {
      const a = i / rad * Math.PI * 2;
      const n = F.normals[j].clone().multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[j], Math.sin(a));
      const q = p.clone().addScaledVector(n, rr);
      pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); uv.push(i / rad, t * len * vScale);
    }
  }
  for (let j = 0; j < seg; j++) for (let i = 0; i < rad; i++) {
    const a = j * (rad + 1) + i, b = a + rad + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  for (const [j, s, rr] of [[0, -1, r0 + flare], [seg, 1, r1]]) {
    const t = curve.getTangentAt(j / seg).multiplyScalar(s), tip = curve.getPointAt(j / seg).addScaledVector(t, rr * (flare && s < 0 ? 0 : 0.6)); // flared trunk bases stay flat
    const c = pos.length / 3;
    pos.push(tip.x, tip.y, tip.z); nor.push(t.x, t.y, t.z); uv.push(0.5, j / seg * len * vScale);
    for (let i = 0; i < rad; i++) {
      const a = j * (rad + 1) + i;
      idx.push(...(s > 0 ? [a, a + 1, c] : [a + 1, a, c]));
    }
  }
  return mesh(buffer(pos, nor, uv, idx), mat);
}

/** Bevelled extrusion of an [x,y] outline, centred on Z, with metric box-projected UVs. */
export function EXT(pts, depth, mat, { bevel = 0.02, steps = 1, uvScale = [1, 1, 1], jit = 0 } = {}) {
  const shape = new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
  let g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, steps, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1 });
  g.translate(0, 0, -depth / 2 + bevel);
  const p = g.attributes.position, uv = g.attributes.uv;
  if (jit) for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.sin(x * 37.1 + y * 53.7 + z * 11.9);
    if (y > 0.3) p.setXYZ(i, x + k * jit, y - Math.abs(k) * jit, z);
  }
  g.computeVertexNormals();
  const n = g.attributes.normal, [sx, sy, sz] = uvScale;
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    const x = p.getX(i) / sx + 0.5, y = p.getY(i) / sy, z = p.getZ(i) / sz + 0.5;
    if (nx > ny && nx > nz) uv.setXY(i, z, y); else if (ny > nz) uv.setXY(i, x, 0.3 + 0.7 * z); else uv.setXY(i, x, y);
  }
  return mesh(toCreasedNormals(g, 1.1), mat);
}

/** Lid group pivoted at its back (+Z) bottom edge; positive rotation.x opens it. */
export function hingeLid(name, w, h, d, mat) { const g = GRP(name); A(g, RB(w, h, d, h * 0.4, mat), [0, h / 2, -d / 2]); return g; }

/** Unit-pillow sandbag geometry (60 triangles) scaled to size. */
export function sandbagGeo(w = 0.42, h = 0.29, d = 0.5) {
  const out = [[1, 0.6], [0.74, 0.94], [0, 1], [-0.74, 0.94], [-1, 0.6], [-1, -0.6], [-0.74, -0.94], [0, -1], [0.74, -0.94], [1, -0.6]];
  const rings = [[0.84, -0.44], [1, -0.02], [0.84, 0.39]];
  const pos = [0, -0.5, 0], uv = [0.5, 0.05], idx = [];
  for (const [k, y] of rings) for (const [x, z] of out) { pos.push(x * k / 2, y, z * k / 2); uv.push(x * k / 2 + 0.5, (y + 0.5) * 0.7 + (z * k + 1) * 0.15); }
  pos.push(0, 0.5, 0); uv.push(0.5, 0.85);
  const at = (r, i) => 1 + r * 10 + (i % 10);
  for (let i = 0; i < 10; i++) {
    idx.push(0, at(0, i + 1), at(0, i), 31, at(2, i), at(2, i + 1));
    for (let r = 0; r < 2; r++) idx.push(at(r, i), at(r, i + 1), at(r + 1, i), at(r, i + 1), at(r + 1, i + 1), at(r + 1, i));
  }
  // outline runs clockwise seen from above, so flip every triangle
  for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  const g = buffer(pos, null, uv, idx);
  g.scale(w, h, d); g.computeVertexNormals(); return g;
}
export function sandbag(mat) { return mesh(sandbagGeo(), mat); }
export function plank(w, h, d, mat) { return RB(w, h, d, Math.min(h, d) * 0.15, mat); }

/** 0.55 dia x 0.9 drum, base at y=0, rolled rims and two ribs. mat = [side, lid]. */
export function drum(mat, bottom = true) {
  const R = 0.262, P = [[R + 0.016, 0.02], [R, 0.27], [R + 0.024, 0.3], [R, 0.33], [R, 0.57], [R + 0.024, 0.6], [R, 0.63], [R + 0.016, 0.89], [0, 0.875]];
  if (bottom) P.unshift([0, 0.012]);
  const m = LATHE(P, mat, 14, { groups: j => ((bottom && j === 0) || j === P.length - 2 ? 1 : 0) });
  m.geometry = m.geometry.toNonIndexed(); // planar lid UVs need unshared vertices
  const p = m.geometry.attributes.position, uv = m.geometry.attributes.uv;
  for (const g of m.geometry.groups.filter(q => q.materialIndex === 1)) for (let i = g.start; i < g.start + g.count; i++) {
    uv.setXY(i, p.getX(i) / 0.56 + 0.5, p.getZ(i) / 0.56 + 0.5);
  }
  return m;

}

/** Corrugated sheet facing +Z (8 triangles per rib); ribs run along Y. */
export function corrPanel(w, h, mat, ribs = 16, depth = 0.06) {
  const p = w / ribs, prof = [[-w / 2, 0]];
  for (let i = 0; i < ribs; i++) {
    const u = -w / 2 + i * p;
    prof.push([u + p * 0.18, 0], [u + p * 0.36, depth], [u + p * 0.72, depth], [u + p * 0.9, 0]);
  }
  prof[prof.length - 1][0] = w / 2;
  const pos = [], nor = [], uv = [], idx = [];
  prof.forEach(([x, z], i) => {
    const a = prof[Math.max(i - 1, 0)], b = prof[Math.min(i + 1, prof.length - 1)];
    const n = V(-(b[1] - a[1]), 0, b[0] - a[0]).normalize();
    for (const y of [-h / 2, h / 2]) { pos.push(x, y, z); nor.push(n.x, 0, n.z); uv.push(x / w + 0.5, y / h + 0.5); }
  });
  for (let i = 0; i < prof.length - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 2, a + 3, a + 1); }
  return mesh(buffer(pos, nor, uv, idx), mat);
}

/** Instanced 5-triangle rivet heads. pts = [x,y,z,nx,ny,nz]. */
export function bolts(parent, pts, mat, r = 0.022, name = 'bolts') {
  const g = LATHE([[r, -r * 0.05], [0, r * 0.65]], mat, 5).geometry;
  const im = new THREE.InstancedMesh(g, mat, pts.length), o = new THREE.Object3D();
  pts.forEach(([x, y, z, nx, ny, nz], i) => {
    o.position.set(x, y, z); o.quaternion.setFromUnitVectors(V(0, 1, 0), V(nx, ny, nz).normalize()); o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
  });
  im.name = name; im.castShadow = true; parent.add(im); return im;
}

/** Exact bounds (instances included). */
export function exactBox(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3(), v = V(0, 0, 0), m = new THREE.Matrix4();
  root.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position;
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
      if (o.isInstancedMesh) { o.getMatrixAt(k, m); m.premultiply(o.matrixWorld); } else m.copy(o.matrixWorld);
      for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m));
    }
  });
  return box;
}

/** Centre on x/z and drop the lowest point to y=0, keeping the root at the origin. */
export function ground(root) {
  const b = exactBox(root), c = b.getCenter(V(0, 0, 0));
  root.children.forEach(o => o.position.sub(V(c.x, b.min.y, c.z)));
  return root;
}
