// Optimization Touch: draws the same triangles and texels with far less work.
//  · mergeShadows: one depth-only mesh per rigid node instead of one shadow draw per material
//  · createBatcher: repeated models (robots, fences, crates, barrels, scatter) drawn instanced,
//    culled per object for the camera and for the sun separately
//  · fitTextures: drops painted-canvas resolution the game camera can never sample
// Nothing here changes what is built or how it plays: it only changes how it is submitted to the GPU.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PERF, CAMERA } from './config.js';

// ---------- shadow proxies ----------
// Their materials are visible only while the shadow map renders, so the colour pass never sees them.
const proxyMats = new Map();
function proxyMat(side) {
  if (!proxyMats.has(side)) proxyMats.set(side, new THREE.MeshBasicMaterial({ side, colorWrite: false, visible: false }));
  return proxyMats.get(side);
}
const isProxy = o => o.userData.shadowProxy === true;

/** Call once per renderer: shows the proxies for the shadow pass only, and lets the batcher swap its counts. */
export function hookShadowPass(renderer, before, after) {
  const install = () => {
    const map = renderer.shadowMap, render = map.render.bind(map);
    map.render = (...args) => {
      for (const m of proxyMats.values()) m.visible = true;
      before?.();
      render(...args);
      after?.();
      for (const m of proxyMats.values()) m.visible = false;
    };
  };
  install();
  // a restored context gets a brand new shadowMap object (this listener runs after three's own)
  renderer.domElement.addEventListener('webglcontextrestored', install);
}

const positionsOnly = (geometry, matrix) => {
  const g = new THREE.BufferGeometry();
  const src = geometry.index ? geometry.toNonIndexed() : geometry;
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(src.attributes.position.array), 3));
  return matrix ? g.applyMatrix4(matrix) : g;
};
const proxyCache = new Map(); // clones share geometry, so they share the proxy geometry too
const plain = m => !Array.isArray(m) && !m.transparent && !m.alphaTest && !m.alphaMap;

/**
 * Under `root`, merge the shadow casting of sibling meshes that `meshutil` merged (static within their node).
 * `force` also accepts hand-built static meshes. Safe to call again after parts were rebuilt.
 */
export function mergeShadows(root) {
  const nodes = [];
  root.traverse(o => { if (o.children.length > 1 && !o.children.some(isProxy)) nodes.push(o); });
  for (const node of nodes) {
    const groups = new Map();
    for (const c of node.children) {
      if (!c.isMesh || c.isInstancedMesh || !c.userData.merged || !c.castShadow || !c.visible || c.children.length || !plain(c.material)) continue;
      const key = `${c.material.side}|${c.userData.cell ?? ''}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(c);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const key = list.map(c => c.geometry.uuid).join();
      let geo = proxyCache.get(key);
      if (!geo) {
        geo = mergeGeometries(list.map(c => { c.updateMatrix(); return positionsOnly(c.geometry, c.matrix); }));
        geo.computeBoundingSphere();
        proxyCache.set(key, geo);
      }
      const proxy = new THREE.Mesh(geo, proxyMat(list[0].material.side));
      proxy.userData = { shadowProxy: true, merged: true };
      proxy.castShadow = true;
      for (const c of list) c.castShadow = false;
      node.add(proxy);
    }
  }
}

// ---------- instanced batching ----------
/** identical geometry built twice (every crate, every fence module) collapses onto one copy */
function geometryKey(geo) {
  let h = 2166136261;
  const eat = arr => { const u = new Uint32Array(arr.buffer, arr.byteOffset, arr.byteLength >> 2); for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); };
  for (const name of Object.keys(geo.attributes).sort()) eat(geo.attributes[name].array);
  if (geo.index) eat(geo.index.array);
  return `${geo.attributes.position.count}:${h >>> 0}:${geo.groups.length}`;
}

/** a material drawn both instanced and not recompiles its program key on every switch, so batches get their own copy */
const instancedMats = new Map();
function forInstancing(m) {
  if (!instancedMats.has(m)) {
    const c = m.clone();
    c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey;
    instancedMats.set(m, c);
  }
  return instancedMats.get(m);
}

/** reorder a multi-material mesh so each material is one group (one draw) instead of one per source part */
function regroup(mesh) {
  if (!Array.isArray(mesh.material)) return;
  const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const mats = [...new Set(mesh.material)], names = Object.keys(geo.attributes);
  const out = new THREE.BufferGeometry(), data = names.map(() => []);
  let at = 0;
  mats.forEach((mat, mi) => {
    let n = 0;
    for (const g of geo.groups) {
      if (mesh.material[g.materialIndex] !== mat) continue;
      const count = Math.min(g.count, geo.attributes.position.count - g.start);
      names.forEach((name, k) => { const a = geo.attributes[name]; data[k].push(a.array.subarray(g.start * a.itemSize, (g.start + count) * a.itemSize)); });
      n += count;
    }
    out.addGroup(at, n, mi); at += n;
  });
  names.forEach((name, k) => {
    const arr = new Float32Array(data[k].reduce((s, a) => s + a.length, 0));
    let o = 0; for (const a of data[k]) { arr.set(a, o); o += a.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, geo.attributes[name].itemSize));
  });
  out.computeBoundingSphere();
  mesh.geometry = out; mesh.material = mats;
}

export function createBatcher(scene, camera, sun, renderer) {
  const batches = new Map(), geometries = new Map(), owners = [], scatters = [], parts = [], list = [];
  const group = new THREE.Group(); group.name = 'PERF_batches'; scene.add(group);

  function batchFor(mesh) {
    const key = [mesh.material.uuid, mesh.geometry.uuid, mesh.castShadow, mesh.receiveShadow].join('|');
    let b = batches.get(key);
    if (!b) batches.set(key, b = { source: mesh, cap: 0, cam: 0, all: 0, mesh: null });
    b.cap++;
    return b;
  }

  const api = {
    /** `root`: an object placed directly in world space whose meshes keep their shape (pivots may move) */
    add(root, { fixed = false } = {}) {
      root.updateMatrixWorld(true);
      root.traverse(o => { // dedupe first, so the shadow proxies of identical models are shared as well
        if (!o.isMesh || o.isInstancedMesh) return;
        const key = geometryKey(o.geometry);
        if (geometries.has(key)) o.geometry = geometries.get(key); else geometries.set(key, o.geometry);
      });
      mergeShadows(root);
      root.updateMatrixWorld(true);
      const items = [];
      root.traverse(o => {
        if (!o.isMesh || o.isInstancedMesh || o.children.length || !o.visible || Array.isArray(o.material) || o.material.transparent) return;
        items.push({ mesh: o, batch: batchFor(o) });
        o.visible = false; // still carries the transform, no longer drawn by itself
      });
      // `fixed`: a part of something always on screen (the tank's wheels); never culled, moved by the scene as usual
      if (fixed) { parts.push(...items); return; }
      const box = new THREE.Box3().setFromObject(root);
      const reach = Math.max(box.min.distanceTo(root.position), box.max.distanceTo(root.position));
      root.matrixWorldAutoUpdate = false; // updated below, and only while it can be seen
      owners.push({ root, items, radius: reach * PERF.cullSlack + PERF.cullPad });
    },

    /** an InstancedMesh spread over the whole map: draw only the instances in view */
    addScatter(mesh) {
      regroup(mesh);
      mesh.geometry.computeBoundingSphere();
      const n = mesh.count, matrices = Float32Array.from(mesh.instanceMatrix.array.subarray(0, n * 16)), spheres = [];
      const m = new THREE.Matrix4();
      for (let i = 0; i < n; i++) spheres.push(mesh.geometry.boundingSphere.clone().applyMatrix4(m.fromArray(matrices, i * 16)));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      let proxy = null;
      const mats = [].concat(mesh.material);
      if (mesh.castShadow && mats.every(x => !x.transparent && !x.alphaTest)) {
        proxy = new THREE.InstancedMesh(positionsOnly(mesh.geometry), proxyMat(mats[0].side), n);
        proxy.instanceMatrix = mesh.instanceMatrix; // same instances, one draw
        proxy.userData.shadowProxy = true; proxy.castShadow = true; proxy.frustumCulled = false;
        mesh.castShadow = false;
        group.add(proxy);
      }
      scatters.push({ mesh, proxy, matrices, spheres, cam: 0, all: 0, outside: new Int32Array(n), range: { start: 0, count: 0 } });
    },

    /** create the instanced meshes once everything has been added */
    build() {
      for (const b of batches.values()) {
        const s = b.source, proxy = isProxy(s);
        const m = new THREE.InstancedMesh(s.geometry, proxy ? s.material : forInstancing(s.material), b.cap);
        m.userData.shadowProxy = proxy;
        m.castShadow = s.castShadow; m.receiveShadow = s.receiveShadow; m.renderOrder = s.renderOrder;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.frustumCulled = false; m.matrixAutoUpdate = false;
        b.mesh = m; group.add(m); list.push(b);
        b.range = { start: 0, count: 0 };
      }
    },
  };

  const frustum = new THREE.Frustum(), view = new THREE.Matrix4(), sphere = new THREE.Sphere(), late = [];
  let sunFrustum = null;
  const upload = (attr, n, range) => { // one reused range object: no garbage per batch per frame
    attr.clearUpdateRanges();
    if (n) { range.count = n * 16; attr.updateRanges.push(range); attr.needsUpdate = true; }
  };
  const copy = (from, i, to, j) => { for (let k = 0; k < 16; k++) to[j * 16 + k] = from[i * 16 + k]; };

  function update() {
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    sunFrustum = null;
    if (sun.castShadow && renderer.shadowMap.enabled) {
      sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
      sun.shadow.updateMatrices(sun);
      sunFrustum = sun.shadow.getFrustum();
    }
    for (let i = 0; i < list.length; i++) list[i].cam = 0;
    for (let i = 0; i < parts.length; i++) parts[i].batch.mesh.setMatrixAt(parts[i].batch.cam++, parts[i].mesh.matrixWorld);
    late.length = 0;
    // in view first, so the colour pass draws exactly those; shadow-only casters are appended after them
    for (const o of owners) {
      const root = o.root;
      if (!root.visible) continue;
      sphere.center.copy(root.position); sphere.radius = o.radius;
      const seen = frustum.intersectsSphere(sphere);
      if (!seen && !sunFrustum?.intersectsSphere(sphere)) continue;
      root.updateMatrixWorld(true);
      if (seen) for (const it of o.items) it.batch.mesh.setMatrixAt(it.batch.cam++, it.mesh.matrixWorld);
      else late.push(o);
    }
    for (let i = 0; i < list.length; i++) list[i].all = list[i].cam;
    for (const o of late) for (const it of o.items) if (it.batch.mesh.castShadow) it.batch.mesh.setMatrixAt(it.batch.all++, it.mesh.matrixWorld);
    for (let i = 0; i < list.length; i++) {
      const b = list[i], m = b.mesh;
      m.count = b.cam; m.visible = b.cam > 0;
      upload(m.instanceMatrix, b.all, b.range);
    }
    for (const s of scatters) {
      const out = s.mesh.instanceMatrix.array, n = s.spheres.length;
      let cam = 0, extra = 0;
      for (let i = 0; i < n; i++) {
        if (frustum.intersectsSphere(s.spheres[i])) copy(s.matrices, i, out, cam++);
        else if (s.proxy && sunFrustum?.intersectsSphere(s.spheres[i])) s.outside[extra++] = i;
      }
      for (let k = 0; k < extra; k++) copy(s.matrices, s.outside[k], out, cam + k);
      s.cam = cam; s.all = cam + extra;
      s.mesh.count = cam; s.mesh.visible = cam > 0;
      upload(s.mesh.instanceMatrix, s.all, s.range);
    }
  }
  scene.onBeforeRender = (r, s, cam) => { if (cam === camera) update(); };

  const counts = shadow => {
    for (let i = 0; i < list.length; i++) { const b = list[i], n = shadow ? b.all : b.cam; b.mesh.count = n; b.mesh.visible = n > 0; }
    for (const s of scatters) if (s.proxy) { s.proxy.count = s.all; s.proxy.visible = s.all > 0; }
  };
  hookShadowPass(renderer, () => counts(true), () => counts(false));
  for (const s of scatters) if (s.proxy) s.proxy.visible = false;

  return api;
}

// ---------- texture budget ----------
/** screen pixels per world metre at the closest the game camera gets on this device */
export function pixelsPerMetre(ratio) {
  const long = Math.max(screen.width, screen.height, innerWidth, innerHeight), shortSide = Math.min(screen.width, screen.height) || Math.min(innerWidth, innerHeight);
  const portrait = long * ratio / Math.min(CAMERA.portraitMax, Math.pow(long / shortSide, CAMERA.portraitPow));
  const landscape = shortSide * ratio / (shortSide < 500 ? 0.9 : 1);
  const nearest = Math.hypot(CAMERA.height, CAMERA.back) * CAMERA.zoomMin;
  return Math.max(portrait, landscape) / (2 * nearest * Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2)));
}

/** area-weighted percentile of the metres one full texture spans, along u and along v */
function texelSpan(geo, start, count, scale, repeat) {
  const pos = geo.attributes.position, uv = geo.attributes.uv, index = geo.index;
  const list = [];
  let total = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), t = new THREE.Vector3();
  const end = Math.min(start + count, index ? index.count : pos.count);
  for (let i = start; i + 2 < end; i += 3) {
    const i0 = index ? index.getX(i) : i, i1 = index ? index.getX(i + 1) : i + 1, i2 = index ? index.getX(i + 2) : i + 2;
    a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2);
    e1.subVectors(b, a); e2.subVectors(c, a);
    const du1 = (uv.getX(i1) - uv.getX(i0)) * repeat.x, dv1 = (uv.getY(i1) - uv.getY(i0)) * repeat.y;
    const du2 = (uv.getX(i2) - uv.getX(i0)) * repeat.x, dv2 = (uv.getY(i2) - uv.getY(i0)) * repeat.y;
    const det = du1 * dv2 - du2 * dv1;
    if (Math.abs(det) < 1e-7) continue;
    const area = t.crossVectors(e1, e2).length();
    const u = t.copy(e1).multiplyScalar(dv2).addScaledVector(e2, -dv1).length() / Math.abs(det);
    const v = t.copy(e2).multiplyScalar(du1).addScaledVector(e1, -du2).length() / Math.abs(det);
    list.push([u * scale, v * scale, area]);
    total += area;
  }
  const pick = k => {
    list.sort((p, q) => p[k] - q[k]);
    let sum = 0;
    for (const row of list) { sum += row[2]; if (sum >= total * PERF.texCoverage) return row[k]; }
    return 0;
  };
  return total ? [pick(0), pick(1)] : [Infinity, Infinity];
}

/**
 * Mip levels above what the closest camera can sample are never read, so they are not uploaded at all.
 * `skip` holds subtrees whose textures are also seen close up (the tank, on the workshop turntable).
 */
export function fitTextures(scene, ppm, skip = []) {
  const meshesOf = root => { const out = []; root.traverse(o => { if (o.isMesh) out.push(o); }); return out; };
  const maps = m => [m.map, m.roughnessMap].filter(Boolean);
  const keep = new Set();
  for (const root of skip) for (const o of meshesOf(root)) for (const m of [].concat(o.material)) for (const t of maps(m)) keep.add(t.source);
  const need = new Map(), spans = new Map(), scale = new THREE.Vector3(), mx = new THREE.Matrix4();
  scene.updateMatrixWorld(true);
  for (const o of meshesOf(scene)) {
    const mats = [].concat(o.material), geo = o.geometry;
    if (!mats.some(m => m.map || m.roughnessMap)) continue;
    let s = o.matrixWorld.getMaxScaleOnAxis();
    if (o.isInstancedMesh) { let big = 0; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, mx); big = Math.max(big, scale.setFromMatrixScale(mx).length() / Math.sqrt(3)); } s *= big || 1; }
    const total = geo.index ? geo.index.count : geo.attributes.position.count;
    const groups = Array.isArray(o.material) ? geo.groups : [{ start: 0, count: total, materialIndex: 0 }];
    for (const g of groups) for (const t of maps(mats[g.materialIndex])) {
      if (keep.has(t.source) || !t.image?.getContext || !geo.attributes.uv) continue;
      const key = `${geo.uuid}|${g.start}|${s.toFixed(2)}|${t.repeat.x},${t.repeat.y}`;
      if (!spans.has(key)) spans.set(key, texelSpan(geo, g.start, g.count, s, t.repeat));
      const [u, v] = spans.get(key);
      const wanted = Math.max(u * ppm / t.image.width, v * ppm / t.image.height) * PERF.texSafety;
      const e = need.get(t.source) ?? { t: [], wanted: 0 };
      e.t.push(t); e.wanted = Math.max(e.wanted, wanted);
      need.set(t.source, e);
    }
  }
  let shrunk = 0;
  for (const [source, e] of need) {
    let image = source.data, k = 1;
    while (k / 2 >= e.wanted && Math.min(source.data.width, source.data.height) * k / 2 >= PERF.texMin) k /= 2;
    if (k === 1) continue;
    for (let f = 0.5; f >= k; f /= 2) { // halve step by step, like the mip chain does
      const c = document.createElement('canvas');
      c.width = source.data.width * f; c.height = source.data.height * f;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
      x.drawImage(image, 0, 0, c.width, c.height);
      image = c;
    }
    source.data = image; source.needsUpdate = true;
    for (const t of e.t) t.needsUpdate = true;
    shrunk++;
  }
  return { considered: need.size, shrunk };
}

/**
 * Two renderer habits that rebuild a program key (garbage + CPU) many times a frame:
 * one depth material shared by instanced and plain casters, and one material drawn both ways.
 * Also: transparent double-sided materials are drawn twice; for flat ground quads once is identical.
 */
export function steadyPrograms(scene) {
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  const solo = new Set();
  scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh) for (const m of [].concat(o.material)) solo.add(m); });
  scene.traverse(o => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
    if (!o.isInstancedMesh) return;
    // not the proxy materials: a copy would miss the shadow-pass toggle and the caster would vanish
    if (!isProxy(o) && solo.has(o.material)) o.material = forInstancing(o.material);
    const mats = [].concat(o.material);
    if (mats.every(m => !m.alphaTest)) o.customDepthMaterial = depth;
  });
}

/** never moves again: skip its matrix work every frame */
export function freeze(object) {
  object.updateMatrixWorld(true);
  object.traverse(o => { o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; });
}
