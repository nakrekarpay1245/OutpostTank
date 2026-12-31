// Shared rounded-geometry helpers (extra module used by all models).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function group(name, parent, pos = [0, 0, 0]) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(...pos);
  if (parent) parent.add(g);
  return g;
}

export function mesh(name, geo, mat, parent, pos = [0, 0, 0], rot = null) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  m.castShadow = m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}

export function instanced(name, geo, mat, parent, matrices) {
  const m = new THREE.InstancedMesh(geo, mat, matrices.length);
  m.name = name;
  matrices.forEach((mx, i) => m.setMatrixAt(i, mx));
  m.instanceMatrix.needsUpdate = true;
  m.computeBoundingBox();
  m.computeBoundingSphere();
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function matrix(pos, rot = [0, 0, 0], scale = [1, 1, 1]) {
  const q = Array.isArray(rot) ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)) : rot;
  return new THREE.Matrix4().compose(V(...pos), q, V(...scale));
}

/** Planar UVs chosen by dominant normal axis, normalised to the geometry bounds. */
export function boxUV(geo, faceFromGroups = false) {
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  const axisOf = (i) => {
    if (faceFromGroups && !geo.index) {
      const gi = geo.groups.findIndex((g) => i >= g.start && i < g.start + g.count);
      if (gi >= 0) return [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]][gi];
    }
    const a = [n.getX(i), n.getY(i), n.getZ(i)];
    let k = 0;
    if (Math.abs(a[1]) > Math.abs(a[k])) k = 1;
    if (Math.abs(a[2]) > Math.abs(a[k])) k = 2;
    return [k, Math.sign(a[k]) || 1];
  };
  const nx = (v, k) => (v - min.getComponent(k)) / Math.max(1e-5, max.getComponent(k) - min.getComponent(k));
  for (let i = 0; i < p.count; i++) {
    const [k, s] = axisOf(i);
    const x = nx(p.getX(i), 0), y = nx(p.getY(i), 1), z = nx(p.getZ(i), 2);
    let u, v;
    if (k === 0) { u = s > 0 ? 1 - z : z; v = y; }
    else if (k === 1) { u = x; v = s > 0 ? 1 - z : z; }
    else { u = s > 0 ? x : 1 - x; v = y; }
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Builds a flat-shaded-per-vertex triangle list, fixing winding against supplied normals. */
function fromTris(tris) {
  const pos = [], nor = [];
  const a = V(), b = V(), c = V();
  for (let [p0, p1, p2] of tris) {
    a.subVectors(p1.p, p0.p); b.subVectors(p2.p, p0.p); c.crossVectors(a, b);
    if (c.lengthSq() < 1e-12) continue;
    const avg = V().add(p0.n).add(p1.n).add(p2.n);
    if (c.dot(avg) < 0) [p1, p2] = [p2, p1];
    for (const q of [p0, p1, p2]) { pos.push(q.p.x, q.p.y, q.p.z); nor.push(q.n.x, q.n.y, q.n.z); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** 44-triangle rounded (chamfered, smooth-normal) box for small parts. */
function chamferBox(w, h, d, r) {
  const H = [w / 2, h / 2, d / 2];
  const corner = {};
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const s = [sx, sy, sz];
    corner[s.join()] = [0, 1, 2].map((face) => {
      const p = [0, 1, 2].map((k) => s[k] * (H[k] - (k === face ? 0 : r)));
      const n = [0, 1, 2].map((k) => (k === face ? s[k] : 0));
      return { p: V(...p), n: V(...n) };
    });
  }
  const C = (s, f) => corner[s.join()][f];
  const tris = [];
  const quad = (a, b, c, e) => tris.push([a, b, c], [a, c, e]);
  for (let f = 0; f < 3; f++) {
    const [u, v] = [0, 1, 2].filter((k) => k !== f);
    for (const s of [-1, 1]) {
      const at = (i, j) => { const q = [0, 0, 0]; q[f] = s; q[u] = i; q[v] = j; return C(q, f); };
      quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1));
    }
  }
  for (let along = 0; along < 3; along++) {
    const [u, v] = [0, 1, 2].filter((k) => k !== along);
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      const at = (t, f) => { const q = [0, 0, 0]; q[along] = t; q[u] = su; q[v] = sv; return C(q, f); };
      quad(at(-1, u), at(1, u), at(1, v), at(-1, v));
    }
  }
  for (const k in corner) tris.push(corner[k]);
  return fromTris(tris);
}

/** Rounded box. seg 0 = 44 tris, seg 1 = RoundedBoxGeometry (108), seg 2 = (300). */
export function rbox(w, h, d, r, seg = 0) {
  const min = Math.min(w, h, d);
  const rad = Math.min(r ?? min * 0.12, min * 0.49);
  const g = seg === 0 ? chamferBox(w, h, d, rad) : new RoundedBoxGeometry(w, h, d, seg, rad);
  return boxUV(g, seg > 0);
}

/** Lathe around +Y from [radius, y] pairs, degenerate pole triangles removed. */
export function lathe(profile, segs = 16, uvByHeight = false) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs);
  const p = g.attributes.position, idx = g.index.array, keep = [];
  const a = V(), b = V(), c = V();
  for (let i = 0; i < idx.length; i += 3) {
    a.fromBufferAttribute(p, idx[i]); b.fromBufferAttribute(p, idx[i + 1]); c.fromBufferAttribute(p, idx[i + 2]);
    if (b.sub(a).cross(c.sub(a)).lengthSq() > 1e-12) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  g.setIndex(keep);
  if (uvByHeight) {
    const ys = profile.map((q) => q[1]), lo = Math.min(...ys), hi = Math.max(...ys);
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setY(i, (p.getY(i) - lo) / (hi - lo));
  }
  return g;
}

/** Rounded cylinder centred on the origin. axis: 'y' | 'x' | 'z'. */
export function cyl(r, h, axis = 'y', segs = 14, bevel) {
  const b = bevel ?? Math.min(r, h) * 0.18;
  const g = lathe([[0, -h / 2], [r - b, -h / 2], [r, -h / 2 + b], [r, h / 2 - b], [r - b, h / 2], [0, h / 2]], segs);
  if (axis === 'x') g.rotateZ(-Math.PI / 2);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  return g;
}

/** Lathe pointing forward (-Z): profile is [radius, distance forward]. u=0.5 is the top. */
export function forwardLathe(profile, segs = 14) {
  const g = lathe(profile, segs, true);
  g.rotateX(-Math.PI / 2);
  g.rotateZ(Math.PI);
  return g;
}

export function sphere(r, w = 14, h = 10) { return new THREE.SphereGeometry(r, w, h); }
export function torus(R, r, rs = 6, ts = 16) { return new THREE.TorusGeometry(R, r, rs, ts); }

/** Shallow dome cap facing -Z, planar UVs (for painted lenses, lamps and eyes). */
export function lensCap(r, bulge, segs = 16, rings = 3) {
  const R = (r * r + bulge * bulge) / (2 * bulge);
  const g = new THREE.SphereGeometry(R, segs, rings, 0, Math.PI * 2, 0, Math.asin(r / R));
  g.translate(0, -(R - bulge), 0);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 - p.getX(i) / (2 * r), 0.5 + p.getY(i) / (2 * r));
  return g;
}

/**
 * Rounded prism: convex outline [[a,b]] with chamfered corners, stacked layers [inset, h].
 * axis 'y': outline is (x,z), h is y. axis 'x': outline is (z,y), h is x.
 * Groups: 0 = sides, 1 = caps.
 */
export function prism(outline, layers, { corner = 0.04, axis = 'y' } = {}) {
  const pts = [];
  outline.forEach((p, i) => {
    const prev = outline[(i - 1 + outline.length) % outline.length], next = outline[(i + 1) % outline.length];
    for (const q of [prev, next]) {
      const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy);
      const t = Math.min(corner, l * 0.4) / l;
      pts.push([p[0] + dx * t, p[1] + dy * t]);
    }
  });
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const map = axis === 'y' ? (a, b, h) => V(a, h, b) : (a, b, h) => V(h, b, a);
  const rings = layers.map(([inset, h]) => pts.map(([a, b]) => {
    const da = a - cx, db = b - cy, l = Math.hypot(da, db);
    const k = Math.max(0, 1 - inset / l);
    return map(cx + da * k, cy + db * k, h);
  }));
  const N = pts.length, faces = [];
  const mid = map(cx, cy, (layers[0][1] + layers[layers.length - 1][1]) / 2);
  const face = (a, b, c, grp) => {
    const n = V().subVectors(b, a).cross(V().subVectors(c, a));
    if (n.lengthSq() < 1e-12) return;
    n.normalize();
    const centre = V().add(a).add(b).add(c).divideScalar(3).sub(mid);
    if (n.dot(centre) < 0) { n.negate(); [b, c] = [c, b]; }
    faces.push({ v: [a, b, c], n, grp });
  };
  for (let l = 0; l < rings.length - 1; l++) for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    face(rings[l][i], rings[l][j], rings[l + 1][j], 0);
    face(rings[l][i], rings[l + 1][j], rings[l + 1][i], 0);
  }
  for (const [ring] of [[rings[0]], [rings[rings.length - 1]]])
    for (let i = 1; i < N - 1; i++) face(ring[0], ring[i], ring[i + 1], 1);
  // smooth across shallow angles (chamfers), flat across big ones
  const map2 = new Map(), key = (v) => `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`;
  faces.forEach((f) => f.v.forEach((v) => { const k = key(v); if (!map2.has(k)) map2.set(k, []); map2.get(k).push(f.n); }));
  const pos = [], nor = [], counts = [0, 0];
  for (const grp of [0, 1]) for (const f of faces.filter((q) => q.grp === grp)) for (const v of f.v) {
    const n = V();
    for (const m of map2.get(key(v))) if (m.dot(f.n) > 0.68) n.add(m);
    n.normalize();
    pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); counts[grp]++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.addGroup(0, counts[0], 0);
  g.addGroup(counts[0], counts[1], 1);
  return boxUV(g);
}

/** Side-profile slab: profile [[z,y]], extruded across X with rounded edges. */
export function xslab(profile, width, bevel = 0.03) {
  const h = width / 2;
  const g = prism(profile, [[bevel, -h], [0, -h + bevel], [0, h - bevel], [bevel, h]], { axis: 'x', corner: bevel * 1.5 });
  g.clearGroups();
  return g;
}

/** Rounded bar between two points (local to the parent). */
export function limb(name, a, b, w, d, mat, parent, seg = 0) {
  const A = V(...a), B = V(...b), dir = V().subVectors(B, A), len = dir.length();
  const m = mesh(name, rbox(w, len, d, Math.min(w, d) * 0.22, seg), mat, parent);
  m.position.copy(A).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
  return m;
}

/** Convex outline around wheel circles [[z,y,r]], resampled evenly. */
export function trackPath(circles, n, turnStep = 0) {
  const pts = [];
  for (const [z, y, r] of circles) for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    pts.push([z + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const h = [];
    for (const p of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); }
    h.pop();
    return h;
  };
  const hull = [...half(pts), ...half([...pts].reverse())]; // counter-clockwise
  if (turnStep) {
    // belt mode: points only where the outline bends, so the ends stay round
    const L = hull.length, dirs = hull.map((p, i) => Math.atan2(hull[(i + 1) % L][1] - p[1], hull[(i + 1) % L][0] - p[0]));
    const len = (i) => Math.hypot(hull[(i + 1) % L][0] - hull[i][0], hull[(i + 1) % L][1] - hull[i][1]);
    const out = [];
    let turned = turnStep, travelled = 0, total = 0;
    for (let i = 0; i < L; i++) {
      const prev = (i - 1 + L) % L, d = dirs[i] - dirs[prev];
      turned += Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
      if (turned >= turnStep || len(i) > 0.15 || len(prev) > 0.15) {
        const a = dirs[prev], b = dirs[i], tz = Math.cos(a) + Math.cos(b), ty = Math.sin(a) + Math.sin(b), l = Math.hypot(tz, ty);
        out.push({ z: hull[i][0], y: hull[i][1], nz: ty / l, ny: -tz / l, s: travelled });
        turned = 0;
      }
      travelled += len(i);
      total += len(i);
    }
    return { points: out, length: total };
  }
  const lens = hull.map((p, i) => Math.hypot(hull[(i + 1) % hull.length][0] - p[0], hull[(i + 1) % hull.length][1] - p[1]));
  const total = lens.reduce((s, l) => s + l, 0);
  const out = [];
  let seg = 0, acc = 0;
  for (let i = 0; i < n; i++) {
    const s = (i / n) * total;
    while (acc + lens[seg] < s) acc += lens[seg++];
    const p = hull[seg], q = hull[(seg + 1) % hull.length], t = (s - acc) / lens[seg];
    const tz = (q[0] - p[0]) / lens[seg], ty = (q[1] - p[1]) / lens[seg];
    out.push({ z: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t, tz, ty, nz: ty, ny: -tz });
  }
  // smooth the outward normals at resample points
  const sm = out.map((o, i) => {
    const a = out[(i - 1 + n) % n], b = out[(i + 1) % n];
    const nz = a.nz + 2 * o.nz + b.nz, ny = a.ny + 2 * o.ny + b.ny, l = Math.hypot(nz, ny);
    return { ...o, nz: nz / l, ny: ny / l };
  });
  return { points: sm, length: total };
}

/** Continuous belt loop swept from a track path, inset below the pad surface. */
export function beltGeometry(path, width, inset, thick) {
  const c = thick * 0.3, w = width / 2;
  const section = [[-w + c, 0], [w - c, 0], [w, -thick], [-w, -thick]];
  const sn = [[-0.6, 1], [0.6, 1], [1, -0.6], [-1, -0.6]].map(([x, y]) => { const l = Math.hypot(x, y); return [x / l, y / l]; });
  const N = path.points.length, S = section.length;
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const p = path.points[i % N];
    section.forEach(([x, off], j) => {
      const o = off - inset;
      pos.push(x, p.y + p.ny * o, p.z + p.nz * o);
      nor.push(sn[j][0], p.ny * sn[j][1], p.nz * sn[j][1]);
      uv.push((x + w) / width, (i === N ? path.length : p.s) * 2.5);
    });
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) {
    const a = i * S + j, b = i * S + ((j + 1) % S), c2 = a + S, d = b + S;
    idx.push(a, c2, b, b, c2, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  // orient faces outwards
  const P = g.attributes.position, a = V().fromBufferAttribute(P, idx[0]), b = V().fromBufferAttribute(P, idx[1]), d = V().fromBufferAttribute(P, idx[2]);
  if (b.sub(a).cross(d.sub(a)).dot(V(0, path.points[0].ny, path.points[0].nz)) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    g.setIndex(idx);
  }
  return g;
}

/** 10-triangle rounded track link: local +Y is outward, its top lies at y = 0. */
export function padGeometry(w, depth, len) {
  const top = [w * 0.42, len * 0.3], bot = [w * 0.5, len * 0.5];
  const P = (x, y, z, nx, ny, nz) => ({ p: V(x, y, z), n: V(nx, ny, nz).normalize() });
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const t = c.map(([sx, sz]) => P(sx * top[0], 0, sz * top[1], sx * 0.25, 1, sz * 0.35));
  const b = c.map(([sx, sz]) => P(sx * bot[0], -depth, sz * bot[1], sx, 0.35, sz));
  const tris = [[t[0], t[1], t[2]], [t[0], t[2], t[3]]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tris.push([b[i], b[j], t[j]], [b[i], t[j], t[i]]); }
  return boxUV(fromTris(tris));
}

/** Rounded tooth / bolt head, 10 triangles, centred. */
export function lobe(w, h, len) { return padGeometry(w, h, len).translate(0, h / 2, 0); }

/** Belt + instanced links inside a track group whose origin is (x, originY, 0). */
export function makeTrack({ prefix, side, parent, originY, circles, width, samples, pads, padDepth, thick, beltMat, padMat }) {
  const path = trackPath(circles, samples, (Math.PI * 2) / samples);
  mesh(`${prefix}_belt_${side}`, beltGeometry(path, width * 0.92, padDepth * 0.8, thick), beltMat, parent, [0, -originY, 0]);
  const pp = trackPath(circles, pads);
  const mats = pp.points.map((p) => {
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, p.ny, p.nz), V(0, -p.nz, p.ny)));
    return matrix([0, p.y - originY, p.z], q);
  });
  const links = instanced(`${prefix}_links_${side}`, padGeometry(width, padDepth, (pp.length / pads) * 0.82), padMat, parent, mats);
  links.position.y = -(links.boundingBox.min.y + originY); // lowest link touches y = 0
}

/** Road wheel, axle on local X; detailed face on the +dir side. */
export function wheelGeometry(r, w, dir, segs = 14) {
  const g = lathe([[0, -w * 0.45], [r, -w * 0.45], [r, w * 0.3], [r * 0.85, w * 0.5], [r * 0.6, w * 0.26], [0, w * 0.46]], segs);
  const p = g.attributes.position, uv = g.attributes.uv;
  g.rotateZ(dir > 0 ? -Math.PI / 2 : Math.PI / 2);
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getZ(i) / (2 * r), 0.5 + p.getY(i) / (2 * r));
  return g;
}
