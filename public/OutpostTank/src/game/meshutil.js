// Geometry merging so hundreds of small model meshes become a few draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const tmp = new THREE.Matrix4();

function prepare(geometry, start, count, matrix, needColor) {
  const src = geometry.index ? geometry.toNonIndexed() : geometry;
  const n = src.attributes.position.count;
  const end = Math.min(n, start + count);
  const out = new THREE.BufferGeometry();
  const copy = (name, size) => {
    const a = src.attributes[name];
    const arr = new Float32Array((end - start) * size);
    if (a) for (let i = start; i < end; i++) for (let k = 0; k < size; k++) arr[(i - start) * size + k] = a.getComponent(i, k);
    else if (name === 'color') arr.fill(1);
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  };
  copy('position', 3); copy('normal', 3); copy('uv', 2);
  if (needColor) copy('color', needColor);
  out.applyMatrix4(matrix);
  if (matrix.determinant() < 0) { // mirrored: restore winding
    for (const a of Object.values(out.attributes)) {
      const s = a.itemSize, d = a.array;
      for (let t = 0; t < a.count; t += 3) for (let k = 0; k < s; k++) {
        const i = (t + 1) * s + k, j = (t + 2) * s + k, v = d[i]; d[i] = d[j]; d[j] = v;
      }
    }
  }
  return out;
}

// add every triangle of `mesh` (handles instancing and multi-material) into `bins`
function collect(mesh, base, bins, keyExtra) {
  const geo = mesh.geometry, mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const matrices = [];
  if (mesh.isInstancedMesh) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, tmp); matrices.push(base.clone().multiply(tmp)); }
  else matrices.push(base);
  const total = geo.index ? geo.index.count : geo.attributes.position.count;
  const groups = Array.isArray(mesh.material) && geo.groups.length ? geo.groups : [{ start: 0, count: total, materialIndex: 0 }];
  for (const g of groups) {
    const mat = mats[g.materialIndex] || mats[0];
    const key = mat.uuid + keyExtra;
    if (!bins.has(key)) bins.set(key, { mat, geos: [], cell: keyExtra || undefined });
    const color = mat.vertexColors && geo.attributes.color ? geo.attributes.color.itemSize : mat.vertexColors ? 3 : 0;
    for (const m of matrices) bins.get(key).geos.push(prepare(geo, g.start, g.count, m, color));
  }
}

function emit(bins, parent) {
  for (const { mat, geos, cell } of bins.values()) {
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = !mat.transparent; mesh.receiveShadow = true;
    mesh.userData.merged = true; // static within its node: perf.js may merge its shadow casting
    if (cell !== undefined) mesh.userData.cell = cell;
    parent.add(mesh);
  }
}

/** Merge all meshes under `root` per pivot group; named pivots stay animatable. */
export function compact(root, pivotNames = []) {
  const keep = new Set(pivotNames);
  root.updateMatrixWorld(true);
  const pivots = [root];
  root.traverse(o => { if (o !== root && keep.has(o.name)) pivots.push(o); });
  const work = pivots.map(p => {
    const meshes = [], inv = p.matrixWorld.clone().invert(), bins = new Map();
    const walk = o => {
      if (o !== p && keep.has(o.name)) return;
      if (o.isMesh) meshes.push(o);
      o.children.forEach(walk);
    };
    walk(p);
    for (const m of meshes) collect(m, inv.clone().multiply(m.matrixWorld), bins, '');
    return { p, meshes, bins };
  });
  for (const { p, meshes, bins } of work) {
    // detach merged meshes but keep any pivot that was parented under one of them
    for (const m of meshes) {
      for (const c of [...m.children]) if (keep.has(c.name)) p.attach(c);
      m.removeFromParent();
    }
    emit(bins, p);
  }
  return root;
}

/** Merge many static objects into world-space chunks (one mesh per material per cell). */
export function mergeStatic(objects, parent, cell = 44) {
  const bins = new Map();
  for (const obj of objects) {
    obj.updateMatrixWorld(true);
    const e = obj.matrixWorld.elements, key = `|${Math.floor(e[12] / cell)},${Math.floor(e[14] / cell)}`;
    obj.traverse(o => { if (o.isMesh) collect(o, o.matrixWorld.clone(), bins, key); });
    obj.removeFromParent();
  }
  emit(bins, parent);
}
