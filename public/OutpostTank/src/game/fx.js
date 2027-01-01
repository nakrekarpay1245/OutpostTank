// Pooled effects: scorch, tracers, rings, billboard particles, gear debris. Nothing allocates per frame.
import * as THREE from 'three';
import { FX } from './config.js';

function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  return new THREE.CanvasTexture(c);
}
const radial = (ctx, s, stops) => {
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  stops.forEach(([o, a]) => g.addColorStop(o, `rgba(255,255,255,${a})`));
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
};

const textures = () => ({
  puff: canvasTex(64, (c, s) => {
    for (let i = 0; i < 14; i++) {
      const x = s / 2 + (Math.random() - 0.5) * s * 0.4, y = s / 2 + (Math.random() - 0.5) * s * 0.4, r = s * (0.14 + Math.random() * 0.14);
      const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, s, s);
    }
  }),
  glow: canvasTex(64, (c, s) => radial(c, s, [[0, 1], [0.25, 0.8], [0.6, 0.2], [1, 0]])),
  flash: canvasTex(128, (c, s) => {
    c.translate(s / 2, s / 2);
    c.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2, r = s * (i % 2 ? 0.34 : 0.5);
      c.beginPath(); c.moveTo(Math.cos(a - 0.35) * s * 0.1, Math.sin(a - 0.35) * s * 0.1); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a + 0.35) * s * 0.1, Math.sin(a + 0.35) * s * 0.1); c.fill();
    }
    c.translate(-s / 2, -s / 2); radial(c, s, [[0, 1], [0.3, 0.7], [0.55, 0]]);
  }),
  scorch: canvasTex(64, (c, s) => {
    radial(c, s, [[0, 0.9], [0.45, 0.6], [1, 0]]);
    c.fillStyle = 'rgba(255,255,255,.6)';
    for (let i = 0; i < 40; i++) { const a = Math.random() * 7, r = s * (0.15 + Math.random() * 0.33); c.fillRect(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r, 2, 2); }
  }),
  ring: canvasTex(128, (c, s) => radial(c, s, [[0, 0], [0.7, 0], [0.86, 1], [1, 0]])),
  warn: canvasTex(128, (c, s) => {
    c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.arc(s / 2, s / 2, s * 0.44, 0, 7); c.stroke();
    radial(c, s, [[0, 0.45], [0.8, 0.15], [0.82, 0]]);
  }),
  streak: canvasTex(64, (c, s) => {
    for (let y = 0; y < s; y++) { // bright head at v = 1, fading tail
      const k = 1 - y / s;
      const g = c.createLinearGradient(0, 0, s, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${k * k})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, y, s, 1);
    }
  }),
});

/** Ground-aligned quads with per-quad RGBA, one draw call. */
class QuadPool {
  constructor(scene, max, map, { additive = false, order = 10 } = {}) {
    this.max = max; this.next = 0;
    this.items = Array.from({ length: max }, () => ({ live: false, t: 0, life: 1, x: 0, y: 0, z: 0, w: 1, l: 1, grow: 0, yaw: 0, r: 0, g: 0, b: 0, a: 1 }));
    const geo = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(max * 12), 3).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.BufferAttribute(new Float32Array(max * 16), 4).setUsage(THREE.DynamicDrawUsage);
    const uv = new Float32Array(max * 8), idx = new Uint16Array(max * 6);
    for (let i = 0; i < max; i++) {
      uv.set([0, 0, 1, 0, 0, 1, 1, 1], i * 8);
      idx.set([0, 1, 2, 2, 1, 3].map(k => i * 4 + k), i * 6);
    }
    geo.setAttribute('position', this.pos); geo.setAttribute('color', this.col);
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      map, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
    scene.add(this.mesh);
  }
  write(i, x, y, z, w, l, yaw, r, g, b, a) {
    const fx = -Math.sin(yaw) * l / 2, fz = -Math.cos(yaw) * l / 2, rx = Math.cos(yaw) * w / 2, rz = -Math.sin(yaw) * w / 2;
    const p = this.pos.array, o = i * 12;
    p[o] = x - fx - rx; p[o + 1] = y; p[o + 2] = z - fz - rz;
    p[o + 3] = x - fx + rx; p[o + 4] = y; p[o + 5] = z - fz + rz;
    p[o + 6] = x + fx - rx; p[o + 7] = y; p[o + 8] = z + fz - rz;
    p[o + 9] = x + fx + rx; p[o + 10] = y; p[o + 11] = z + fz + rz;
    const c = this.col.array;
    for (let k = 0; k < 4; k++) { const j = i * 16 + k * 4; c[j] = r * r; c[j + 1] = g * g; c[j + 2] = b * b; c[j + 3] = a; }
  }
  hide(i) { this.pos.array.fill(0, i * 12, i * 12 + 12); this.col.array.fill(0, i * 16, i * 16 + 16); }
  /** recycle oldest */
  spawn(life, x, y, z, w, l, yaw, color, a, grow = 0) {
    const i = this.next; this.next = (i + 1) % this.max;
    const q = this.items[i];
    q.live = true; q.t = 0; q.life = life; q.x = x; q.y = y; q.z = z; q.w = w; q.l = l; q.yaw = yaw; q.grow = grow;
    q.r = color[0]; q.g = color[1]; q.b = color[2]; q.a = a;
    return q;
  }
  update(dt, alphaFn) {
    let dirty = false;
    for (let i = 0; i < this.max; i++) {
      const q = this.items[i];
      if (!q.live) continue;
      dirty = true;
      q.t += dt;
      if (q.t >= q.life) { q.live = false; this.hide(i); continue; }
      const k = q.t / q.life, s = q.grow ? q.grow * (1 - (1 - k) * (1 - k)) : 0;
      this.write(i, q.x, q.y, q.z, q.w + s, q.l + s, q.yaw, q.r, q.g, q.b, q.a * alphaFn(k, q));
    }
    if (dirty) this.commit();
  }
  commit() { this.pos.needsUpdate = true; this.col.needsUpdate = true; }
  clearFrame() { if (this.next) { this.pos.array.fill(0); this.col.array.fill(0); this.next = 0; this.commit(); } }
  /** immediate mode: rewritten every frame (tracers) */
  push(x, y, z, w, l, yaw, color, a) {
    if (this.next >= this.max) return;
    this.write(this.next++, x, y, z, w, l, yaw, color[0], color[1], color[2], a);
    this.commit();
  }
}

/** Camera-facing instanced sprites. */
class Billboards {
  constructor(scene, max, map, additive) {
    this.max = max; this.count = 0;
    this.p = Array.from({ length: max }, () => ({ t: 0, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: 1, s1: 1, rot: 0, r: 1, g: 1, b: 1, a: 1, drag: 0, grav: 0 }));
    const geo = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1);
    geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
    const attr = n => new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage);
    this.aPos = attr(3); this.aSize = attr(2); this.aCol = attr(4);
    geo.setAttribute('iPos', this.aPos); geo.setAttribute('iSize', this.aSize); geo.setAttribute('iColor', this.aCol);
    geo.instanceCount = 0;
    this.geo = geo;
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: map } }, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute vec3 iPos;attribute vec2 iSize;attribute vec4 iColor;varying vec2 vUv;varying vec4 vC;void main(){vUv=uv;vC=iColor;vec4 mv=modelViewMatrix*vec4(iPos,1.);float c=cos(iSize.y),s=sin(iSize.y);mv.xy+=mat2(c,s,-s,c)*position.xy*iSize.x;mv.z+=.6;gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform sampler2D map;varying vec2 vUv;varying vec4 vC;void main(){vec4 t=texture2D(map,vUv);gl_FragColor=vec4(vC.rgb,vC.a*t.a);if(gl_FragColor.a<.01)discard;}',
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 30 : 25;
    scene.add(this.mesh);
  }
  emit(life, x, y, z, vx, vy, vz, s0, s1, color, a, drag = 0, grav = 0, rot = Math.random() * 6.28) {
    const q = this.count < this.max ? this.p[this.count++] : this.p[(Math.random() * this.max) | 0];
    q.t = 0; q.life = life; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.s0 = s0; q.s1 = s1;
    q.r = color[0]; q.g = color[1]; q.b = color[2]; q.a = a; q.drag = drag; q.grav = grav; q.rot = rot;
  }
  update(dt) {
    const pos = this.aPos.array, size = this.aSize.array, col = this.aCol.array;
    let n = 0;
    for (let i = 0; i < this.count; i++) {
      const q = this.p[i];
      q.t += dt;
      if (q.t >= q.life) { // swap-remove keeps live particles packed
        const last = this.p[this.count - 1]; this.p[this.count - 1] = q; this.p[i] = last; this.count--; i--; continue;
      }
      const d = Math.exp(-q.drag * dt), k = q.t / q.life;
      q.vx *= d; q.vz *= d; q.vy = q.vy * d - q.grav * dt;
      q.x += q.vx * dt; q.y = Math.max(0.05, q.y + q.vy * dt); q.z += q.vz * dt;
      pos[n * 3] = q.x; pos[n * 3 + 1] = q.y; pos[n * 3 + 2] = q.z;
      size[n * 2] = q.s0 + (q.s1 - q.s0) * k; size[n * 2 + 1] = q.rot;
      col[n * 4] = q.r; col[n * 4 + 1] = q.g; col[n * 4 + 2] = q.b; col[n * 4 + 3] = q.a * Math.min(1, (1 - k) * 1.8);
      n++;
    }
    this.geo.instanceCount = n;
    this.aPos.needsUpdate = this.aSize.needsUpdate = this.aCol.needsUpdate = true;
  }
}

const C = {
  dust: [0.93, 0.83, 0.64], smoke: [0.42, 0.39, 0.35], white: [0.85, 0.83, 0.8], fire: [1, 0.55, 0.15], hot: [1, 0.9, 0.55],
  scorch: [0.1, 0.08, 0.06], dirt: [0.45, 0.34, 0.22], red: [0.95, 0.2, 0.12], shock: [1, 0.86, 0.6], heal: [0.55, 0.95, 0.65],
};
const rand = (a, b) => a + Math.random() * (b - a);

export function createFx(scene) {
  const T = textures();
  const scorch = new QuadPool(scene, 40, T.scorch, { order: 9 });
  const rings = new QuadPool(scene, 16, T.ring, { additive: true, order: 12 });
  const warns = new QuadPool(scene, 12, T.warn, { order: 13 });
  const tracers = new QuadPool(scene, 160, T.streak, { additive: true, order: 20 });
  const soft = new Billboards(scene, FX.particleCap, T.puff, false);
  const glow = new Billboards(scene, 160, T.glow, true);
  const flashes = new Billboards(scene, 32, T.flash, true);

  const DEBRIS = 80;
  const debrisMesh = new THREE.InstancedMesh(new THREE.TorusGeometry(0.14, 0.07, 4, 7), new THREE.MeshStandardMaterial({ color: '#8c8a84', roughness: 0.6, metalness: 0.4 }), DEBRIS);
  debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); debrisMesh.frustumCulled = false; debrisMesh.castShadow = true;
  const debris = Array.from({ length: DEBRIS }, () => ({ t: 9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, spin: 0, s: 1 }));
  const dummy = new THREE.Object3D();
  dummy.scale.setScalar(0); dummy.updateMatrix();
  for (let i = 0; i < DEBRIS; i++) debrisMesh.setMatrixAt(i, dummy.matrix);
  scene.add(debrisMesh);
  let debrisNext = 0, debrisLive = false;

  const CASINGS = 24;
  const casingMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.34, 7), new THREE.MeshStandardMaterial({ color: '#C79A46', roughness: 0.38, metalness: 0.7 }), CASINGS);
  casingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); casingMesh.frustumCulled = false;
  const casings = Array.from({ length: CASINGS }, () => ({ t: 9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, spin: 0 }));
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < CASINGS; i++) casingMesh.setMatrixAt(i, hidden);
  scene.add(casingMesh);
  let casingNext = 0, casingsLive = false;
  function updateCasings(dt) {
    casingsLive = false;
    for (let i = 0; i < CASINGS; i++) {
      const d = casings[i];
      if (d.t > 5) continue;
      d.t += dt;
      d.vy -= 20 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y < 0.1) { d.y = 0.1; d.vy *= -0.3; d.vx *= 0.55; d.vz *= 0.55; d.spin *= 0.5; }
      d.rx += d.spin * dt;
      dummy.position.set(d.x, d.y, d.z); dummy.rotation.set(d.y > 0.12 ? d.rx : Math.PI / 2, 0, d.rx * 0.5);
      dummy.scale.setScalar(d.t > 5 ? 0 : 1); dummy.updateMatrix();
      casingMesh.setMatrixAt(i, dummy.matrix);
      casingsLive = true;
    }
    casingMesh.instanceMatrix.needsUpdate = true;
  }

  const wrecks = Array.from({ length: 8 }, () => ({ t: 0, x: 0, z: 0, next: 0 }));
  let wreckNext = 0, moteTimer = 0;

  const fx = {
    shake: 0, density: 1,
    tracers,
    count: n => Math.max(1, Math.round(n * fx.density)),
    /** clods flicked up behind a fast track */
    grit(x, z, vx, vz) {
      for (let i = fx.count(2); i > 0; i--) soft.emit(rand(0.3, 0.55), x, 0.3, z, vx * rand(1, 4) + rand(-1, 1), rand(2.5, 5), vz * rand(1, 4) + rand(-1, 1), 0.22, 0.16, C.dirt, 1, 0.6, 16);
    },
    /** spent shell flipped out of the breech */
    casing(x, y, z, yaw) {
      const d = casings[casingNext]; casingNext = (casingNext + 1) % CASINGS;
      const side = yaw - Math.PI / 2;
      d.t = 0; d.x = x; d.y = y; d.z = z; d.vx = -Math.sin(side) * rand(2.2, 3.6); d.vz = -Math.cos(side) * rand(2.2, 3.6); d.vy = rand(3, 5); d.rx = rand(0, 6); d.spin = rand(-14, 14);
      casingsLive = true;
    },
    dust(x, z, size = 1, vx = 0, vz = 0) {
      soft.emit(rand(0.55, 0.95), x + rand(-0.2, 0.2), 0.25, z + rand(-0.2, 0.2), vx + rand(-0.4, 0.4), rand(0.3, 0.9), vz + rand(-0.4, 0.4), size * 0.7, size * rand(2, 2.9), C.dust, 0.72, 1.8);
    },
    /** muzzle glow that swells while a robot charges a big shot (called every frame) */
    charge(x, y, z, k) {
      glow.emit(0.05, x, y, z, 0, 0, 0, 0.5 + k * 2.1, 0.4 + k * 1.8, C.fire, 0.35 + k * 0.6);
      glow.emit(0.05, x, y, z, 0, 0, 0, 0.2 + k * 0.8, 0.2 + k * 0.7, C.hot, 0.9);
    },
    /** a destroyed robot leaves a burn mark and smoulders for a moment */
    wreck(x, z, size = 1) {
      scorch.spawn(14, x, 0.08, z, 2.4 * size, 2.4 * size, Math.random() * 6, C.scorch, 0.65);
      const w = wrecks[wreckNext]; wreckNext = (wreckNext + 1) % wrecks.length;
      w.t = FX.wreckSmoke; w.x = x; w.z = z; w.next = 0.25;
    },
    /** green motes rising off the hull while the hangar repairs it */
    repair(x, z) {
      glow.emit(rand(0.5, 0.8), x + rand(-1.3, 1.3), rand(0.8, 1.8), z + rand(-1.8, 1.8), 0, rand(1.2, 2.2), 0, 0.45, 0.1, C.heal, 0.9);
    },
    /** faint wisps blowing across the ground near the view */
    ambient(dt, x, z) {
      moteTimer -= dt;
      if (moteTimer > 0) return;
      moteTimer = FX.motes / fx.density;
      soft.emit(rand(2.2, 3.4), x + rand(-26, 18), rand(0.2, 0.7), z + rand(-20, 16), rand(2, 3.6), rand(0, 0.12), rand(0.3, 1), 0.5, rand(1.8, 3.2), C.dust, 0.26, 0.05);
    },
    smoke(x, y, z, size = 0.6, color = C.white, life = 0.6, a = 0.55) {
      soft.emit(life, x, y, z, rand(-0.3, 0.3), rand(0.2, 0.7), rand(-0.3, 0.3), size * 0.5, size * 1.8, color, a, 1.5);
    },
    fire(x, y, z, size) { glow.emit(rand(0.08, 0.16), x, y, z, 0, 0, 0, size, size * 0.4, C.fire, 0.9); },
    muzzle(x, y, z, yaw, scale, color = C.hot) {
      flashes.emit(0.075, x, y, z, 0, 0, 0, 2.3 * scale, 1.5 * scale, color, 1);
      glow.emit(0.1, x + Math.sin(yaw) * 1.4, y + 0.2, z + Math.cos(yaw) * 1.4, 0, 0, 0, 5 * scale, 4 * scale, C.fire, 0.45);
      for (let i = fx.count(3); i > 0; i--) soft.emit(rand(0.3, 0.55), x, y, z, -Math.sin(yaw) * rand(2, 5) + rand(-1, 1), rand(0, 1), -Math.cos(yaw) * rand(2, 5) + rand(-1, 1), 0.3 * scale, 1.3 * scale, C.white, 0.35, 5);
    },
    /** impact sized by damage; `ground` leaves a scorch */
    impact(x, y, z, dmg, ground) {
      const k = Math.min(2.2, 0.55 + dmg / 30);
      glow.emit(0.12, x, y, z, 0, 0, 0, 1.8 * k, 0.6 * k, C.hot, 1);
      for (let i = fx.count(5 * k); i > 0; i--) glow.emit(rand(0.18, 0.4), x, y, z, rand(-7, 7) * k * 0.7, rand(2, 7), rand(-7, 7) * k * 0.7, 0.28, 0.05, C.fire, 1, 2, 18);
      for (let i = fx.count(4 * k); i > 0; i--) soft.emit(rand(0.35, 0.7), x, y, z, rand(-2, 2) * k, rand(0.5, 2.5), rand(-2, 2) * k, 0.3 * k, 1.1 * k, C.dirt, 0.65, 2.5, 2);
      if (ground) scorch.spawn(10, x, 0.08, z, 0.9 * k, 0.9 * k, Math.random() * 6, C.scorch, 0.55);
    },
    shockwave(x, z, radius) { rings.spawn(0.42, x, 0.16, z, 0.6, 0.6, 0, C.shock, 0.85, radius * 2.2); },
    warning(x, z, radius, life) { warns.spawn(life, x, 0.14, z, radius * 2, radius * 2, 0, C.red, 0.95); },
    explosion(x, y, z, s = 1) {
      glow.emit(0.18, x, y, z, 0, 0, 0, 6 * s, 3 * s, C.hot, 1);
      for (let i = fx.count(10 * s); i > 0; i--) glow.emit(rand(0.2, 0.45), x + rand(-s, s), y + rand(-0.3, s), z + rand(-s, s), rand(-2, 2), rand(0, 3), rand(-2, 2), 1.8 * s, 0.5 * s, C.fire, 0.95, 3);
      for (let i = fx.count(10 * s); i > 0; i--) soft.emit(rand(0.8, 1.6), x + rand(-s, s), y + rand(0, s), z + rand(-s, s), rand(-2, 2), rand(0.8, 2.6), rand(-2, 2), 1 * s, 3 * s, C.smoke, 0.7, 1.6);
      for (let i = fx.count(12 * s); i > 0; i--) glow.emit(rand(0.3, 0.6), x, y, z, rand(-10, 10), rand(3, 10), rand(-10, 10), 0.3, 0.05, C.hot, 1, 1.5, 20);
      fx.shockwave(x, z, 2.6 * s);
      scorch.spawn(16, x, 0.08, z, 3 * s, 3 * s, Math.random() * 6, C.scorch, 0.7);
      fx.shake = Math.max(fx.shake, 0.18 * s);
    },
    deathPop(x, z, size = 1) {
      for (let i = fx.count(14 * size); i > 0; i--) {
        const d = debris[debrisNext]; debrisNext = (debrisNext + 1) % DEBRIS;
        d.t = 0; d.x = x; d.y = 0.9; d.z = z; d.vx = rand(-5, 5); d.vz = rand(-5, 5); d.vy = rand(4, 9); d.rx = rand(0, 6); d.spin = rand(-12, 12); d.s = rand(0.6, 1.4) * size;
      }
      for (let i = fx.count(10); i > 0; i--) soft.emit(rand(0.6, 1.1), x, 0.7, z, rand(-4, 4), rand(0.3, 2), rand(-4, 4), 0.8, 2.6 * size, C.dust, 0.75, 3);
      glow.emit(0.15, x, 1, z, 0, 0, 0, 3.5 * size, 1, C.hot, 0.9);
      debrisLive = true;
    },
    update(dt) {
      if (casingsLive) updateCasings(dt);
      scorch.update(dt, k => Math.min(1, (1 - k) * 2.5));
      rings.update(dt, k => 1 - k);
      warns.update(dt, (k, q) => 0.55 + 0.45 * Math.abs(Math.sin(q.t * (8 + k * 14))));
      for (const w of wrecks) {
        if (w.t <= 0) continue;
        w.t -= dt; w.next -= dt;
        if (w.next <= 0) { w.next = 0.16 / fx.density; fx.smoke(w.x + rand(-0.4, 0.4), 0.7, w.z + rand(-0.4, 0.4), 0.7, C.smoke, 1.1, 0.5 * Math.min(1, w.t)); }
      }
      soft.update(dt); glow.update(dt); flashes.update(dt);
      fx.shake *= Math.exp(-6 * dt);
      if (debrisLive) {
        debrisLive = false;
        for (let i = 0; i < DEBRIS; i++) {
          const d = debris[i];
          if (d.t > 2.4) continue;
          d.t += dt;
          d.vy -= 20 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
          if (d.y < 0.12) { d.y = 0.12; d.vy *= -0.35; d.vx *= 0.6; d.vz *= 0.6; d.spin *= 0.6; }
          d.rx += d.spin * dt;
          dummy.position.set(d.x, d.y, d.z); dummy.rotation.set(d.rx, d.rx * 0.7, 0);
          dummy.scale.setScalar(d.t > 2.4 ? 0 : d.s * Math.min(1, (2.4 - d.t) * 2)); dummy.updateMatrix();
          debrisMesh.setMatrixAt(i, dummy.matrix);
          debrisLive = true;
        }
        debrisMesh.instanceMatrix.needsUpdate = true;
      }
    },
    stats: () => ({ particles: soft.count + glow.count + flashes.count }),
    colors: C,
  };
  return fx;
}
