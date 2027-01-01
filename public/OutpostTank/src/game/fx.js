// Pooled effects: scorch, tracers, rings, ground light, sprites, stretched sparks, gear debris.
// Every pool has a hard cap; `density` (the quality ladder) lowers both emission counts and the caps.
// No scene geometry is added: everything here is a sprite or a ground quad in a fixed buffer.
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
  star: canvasTex(64, (c, s) => {
    radial(c, s, [[0, 1], [0.16, 0.55], [0.4, 0]]);
    c.fillStyle = '#fff'; c.translate(s / 2, s / 2);
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-2.4, 0); c.lineTo(0, -s / 2); c.lineTo(2.4, 0); c.fill(); c.rotate(Math.PI / 2); }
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
    this.mesh.visible = true;
    q.live = true; q.t = 0; q.life = life; q.x = x; q.y = y; q.z = z; q.w = w; q.l = l; q.yaw = yaw; q.grow = grow; q.linear = false;
    q.r = color[0]; q.g = color[1]; q.b = color[2]; q.a = a;
    return q;
  }
  update(dt, alphaFn) {
    let dirty = false, live = false;
    for (let i = 0; i < this.max; i++) {
      const q = this.items[i];
      if (!q.live) continue;
      dirty = true;
      q.t += dt;
      if (q.t >= q.life) { q.live = false; this.hide(i); continue; }
      live = true;
      const k = q.t / q.life, s = q.grow ? q.grow * (q.linear ? k : 1 - (1 - k) * (1 - k)) : 0;
      this.write(i, q.x, q.y, q.z, q.w + s, q.l + s, q.yaw, q.r, q.g, q.b, q.a * alphaFn(k, q));
    }
    if (dirty) this.commit();
    this.mesh.visible = live;
  }
  commit() { this.pos.needsUpdate = true; this.col.needsUpdate = true; }
  clearFrame() { this.mesh.visible = false; if (this.next) { this.pos.array.fill(0); this.col.array.fill(0); this.next = 0; this.commit(); } }
  /** immediate mode: rewritten every frame (tracers) */
  push(x, y, z, w, l, yaw, color, a) {
    if (this.next >= this.max) return;
    this.mesh.visible = true;
    this.write(this.next++, x, y, z, w, l, yaw, color[0], color[1], color[2], a);
    this.commit();
  }
}

/** Camera-facing instanced sprites with colour and size over life. */
class Billboards {
  constructor(scene, max, map, additive) {
    this.max = max; this.limit = max; this.count = 0;
    this.p = Array.from({ length: max }, () => ({ t: 0, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: 1, s1: 1, rot: 0, spin: 0, r: 1, g: 1, b: 1, er: 1, eg: 1, eb: 1, a: 1, drag: 0, grav: 0 }));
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
  emit(life, x, y, z, vx, vy, vz, s0, s1, color, a, drag = 0, grav = 0, rot = Math.random() * 6.28, end = color, spin = 0) {
    // full pool: overwrite a random particle, never grow
    const q = this.count < this.limit ? this.p[this.count++] : this.p[(Math.random() * this.count) | 0];
    q.t = 0; q.life = life; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.s0 = s0; q.s1 = s1;
    q.r = color[0]; q.g = color[1]; q.b = color[2]; q.er = end[0]; q.eg = end[1]; q.eb = end[2]; q.a = a; q.drag = drag; q.grav = grav; q.rot = rot; q.spin = spin;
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
      const d = Math.exp(-q.drag * dt), k = q.t / q.life, c = Math.min(1, k * 1.6);
      q.vx *= d; q.vz *= d; q.vy = q.vy * d - q.grav * dt;
      q.x += q.vx * dt; q.y = Math.max(0.05, q.y + q.vy * dt); q.z += q.vz * dt; q.rot += q.spin * dt;
      pos[n * 3] = q.x; pos[n * 3 + 1] = q.y; pos[n * 3 + 2] = q.z;
      size[n * 2] = q.s0 + (q.s1 - q.s0) * k; size[n * 2 + 1] = q.rot;
      col[n * 4] = q.r + (q.er - q.r) * c; col[n * 4 + 1] = q.g + (q.eg - q.g) * c; col[n * 4 + 2] = q.b + (q.eb - q.b) * c;
      col[n * 4 + 3] = q.a * Math.min(1, (1 - k) * 1.8);
      n++;
    }
    this.geo.instanceCount = n; this.mesh.visible = n > 0;
    this.aPos.needsUpdate = this.aSize.needsUpdate = this.aCol.needsUpdate = true;
  }
}

/** Hot metal: additive streaks stretched along their own velocity. */
class Sparks {
  constructor(scene, max) {
    this.max = max; this.limit = max; this.count = 0;
    this.p = Array.from({ length: max }, () => ({ t: 0, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 0.1, r: 1, g: 1, b: 1 }));
    const geo = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1);
    geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
    const attr = n => new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage);
    this.aPos = attr(3); this.aTail = attr(3); this.aCol = attr(4);
    geo.setAttribute('iPos', this.aPos); geo.setAttribute('iTail', this.aTail); geo.setAttribute('iColor', this.aCol);
    geo.instanceCount = 0;
    this.geo = geo;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'attribute vec3 iPos;attribute vec3 iTail;attribute vec4 iColor;varying vec2 vUv;varying vec4 vC;void main(){vUv=uv;vC=iColor;vec4 a=modelViewMatrix*vec4(iPos,1.),b=modelViewMatrix*vec4(iTail,1.);vec2 d=a.xy-b.xy;float l=length(d);d=l>1e-4?d/l:vec2(0.,1.);vec4 p=mix(b,a,uv.y);p.xy+=vec2(-d.y,d.x)*position.x*iColor.a+d*position.y*iColor.a;p.z+=.7;gl_Position=projectionMatrix*p;}',
      fragmentShader: 'varying vec2 vUv;varying vec4 vC;void main(){float k=(1.-abs(vUv.x-.5)*2.)*smoothstep(0.,.75,vUv.y);gl_FragColor=vec4(vC.rgb,k);if(k<.02)discard;}',
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 31;
    scene.add(this.mesh);
  }
  emit(life, x, y, z, vx, vy, vz, w, color) {
    const q = this.count < this.limit ? this.p[this.count++] : this.p[(Math.random() * this.count) | 0];
    q.t = 0; q.life = life; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.w = w; q.r = color[0]; q.g = color[1]; q.b = color[2];
  }
  update(dt) {
    const pos = this.aPos.array, tail = this.aTail.array, col = this.aCol.array;
    let n = 0;
    for (let i = 0; i < this.count; i++) {
      const q = this.p[i];
      q.t += dt;
      if (q.t >= q.life) { const last = this.p[this.count - 1]; this.p[this.count - 1] = q; this.p[i] = last; this.count--; i--; continue; }
      q.vy -= 22 * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.y < 0.08) { q.y = 0.08; q.vy *= -0.4; q.vx *= 0.7; q.vz *= 0.7; }
      pos[n * 3] = q.x; pos[n * 3 + 1] = q.y; pos[n * 3 + 2] = q.z;
      tail[n * 3] = q.x - q.vx * 0.055; tail[n * 3 + 1] = q.y - q.vy * 0.055; tail[n * 3 + 2] = q.z - q.vz * 0.055;
      col[n * 4] = q.r; col[n * 4 + 1] = q.g; col[n * 4 + 2] = q.b; col[n * 4 + 3] = q.w * Math.min(1, (1 - q.t / q.life) * 2);
      n++;
    }
    this.geo.instanceCount = n; this.mesh.visible = n > 0;
    this.aPos.needsUpdate = this.aTail.needsUpdate = this.aCol.needsUpdate = true;
  }
}

const C = {
  dust: [0.93, 0.83, 0.64], smoke: [0.36, 0.33, 0.3], soot: [0.2, 0.17, 0.15], white: [0.85, 0.83, 0.8], fire: [1, 0.55, 0.15], ember: [0.85, 0.2, 0.06], hot: [1, 0.9, 0.55],
  burnt: [0.75, 0.4, 0.14], scorch: [0.1, 0.08, 0.06], dirt: [0.45, 0.34, 0.22], wood: [0.62, 0.43, 0.22], red: [0.95, 0.2, 0.12], shock: [1, 0.86, 0.6], heal: [0.55, 0.95, 0.65],
  gold: [1, 0.82, 0.3], teal: [0.5, 0.9, 0.95], spark: [1, 0.72, 0.28], zap: [0.75, 0.88, 1],
};
const rand = (a, b) => a + Math.random() * (b - a);

export function createFx(scene) {
  const T = textures();
  const scorch = new QuadPool(scene, 40, T.scorch, { order: 9 });
  const lights = new QuadPool(scene, 20, T.glow, { additive: true, order: 11 });
  const rings = new QuadPool(scene, 24, T.ring, { additive: true, order: 12 });
  const warns = new QuadPool(scene, 12, T.warn, { order: 13 });
  const tracers = new QuadPool(scene, 160, T.streak, { additive: true, order: 20 });
  const soft = new Billboards(scene, FX.particleCap, T.puff, false);
  const glow = new Billboards(scene, FX.glowCap, T.glow, true);
  const stars = new Billboards(scene, FX.starCap, T.star, true);
  const flashes = new Billboards(scene, 32, T.flash, true);
  const sparks = new Sparks(scene, FX.sparkCap);
  const pools = [soft, glow, stars, sparks];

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
  const queue = Array.from({ length: 16 }, () => ({ t: 0, fn: null }));
  let wreckNext = 0, moteTimer = 0, density = 1;

  /** secondary bursts a moment after the first */
  function later(seconds, fn) {
    const q = queue.find(e => !e.fn);
    if (q) { q.t = seconds; q.fn = fn; }
  }
  function light(x, z, size, life, color = C.fire, a = 0.55) { lights.spawn(life, x, 0.18, z, size, size, 0, color, a); }
  function throwDebris(x, y, z, n, size, speed = 5) {
    for (let i = fx.count(n); i > 0; i--) {
      const d = debris[debrisNext]; debrisNext = (debrisNext + 1) % DEBRIS;
      d.t = 0; d.x = x; d.y = y; d.z = z; d.vx = rand(-speed, speed); d.vz = rand(-speed, speed); d.vy = rand(4, 9); d.rx = rand(0, 6); d.spin = rand(-12, 12); d.s = rand(0.6, 1.4) * size;
    }
    debrisLive = true;
  }
  /** a spray of sparks; dx/dz bias the spray away from the surface */
  function spray(x, y, z, n, speed, { dx = 0, dz = 0, up = 1, color = C.spark, width = 0.13, life = 0.35 } = {}) {
    for (let i = fx.count(n); i > 0; i--) {
      const a = Math.random() * 6.28, v = rand(0.35, 1) * speed;
      sparks.emit(rand(0.6, 1.3) * life, x, y, z, Math.cos(a) * v + dx * speed, rand(0.15, 1) * speed * up, Math.sin(a) * v + dz * speed, width * rand(0.7, 1.3), color);
    }
  }

  const fx = {
    shake: 0,
    get density() { return density; },
    set density(v) {
      density = v;
      for (const p of pools) { p.limit = Math.max(8, Math.round(p.max * (v < 1 ? v : 1))); p.count = Math.min(p.count, p.limit); }
    },
    tracers,
    later, light, spray,
    count: n => Math.max(1, Math.round(n * density)),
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
    charge(x, y, z, k, color = C.fire) {
      glow.emit(0.05, x, y, z, 0, 0, 0, 0.5 + k * 2.1, 0.4 + k * 1.8, color, 0.35 + k * 0.6);
      glow.emit(0.05, x, y, z, 0, 0, 0, 0.2 + k * 0.8, 0.2 + k * 0.7, C.hot, 0.9);
      // motes sucked into the muzzle
      if (Math.random() < 0.5 * density) {
        const a = Math.random() * 6.28, r = 1.6 - k * 0.7;
        glow.emit(0.16, x + Math.cos(a) * r, y + rand(-0.4, 0.8), z + Math.sin(a) * r, -Math.cos(a) * r * 6, 0, -Math.sin(a) * r * 6, 0.35, 0.12, C.hot, 0.9);
      }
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
      if (Math.random() < 0.6) spray(x + rand(-1.2, 1.2), rand(0.8, 1.6), z + rand(-1.6, 1.6), 3, 3.5, { color: C.zap, width: 0.08, life: 0.22 });
    },
    /** faint wisps blowing across the ground near the view */
    ambient(dt, x, z) {
      moteTimer -= dt;
      if (moteTimer > 0) return;
      moteTimer = FX.motes / density;
      soft.emit(rand(2.2, 3.4), x + rand(-26, 18), rand(0.2, 0.7), z + rand(-20, 16), rand(2, 3.6), rand(0, 0.12), rand(0.3, 1), 0.5, rand(1.8, 3.2), C.dust, 0.26, 0.05);
    },
    smoke(x, y, z, size = 0.6, color = C.white, life = 0.6, a = 0.55) {
      soft.emit(life, x, y, z, rand(-0.3, 0.3), rand(0.2, 0.7), rand(-0.3, 0.3), size * 0.5, size * 1.8, color, a, 1.5);
    },
    fire(x, y, z, size) { glow.emit(rand(0.08, 0.16), x, y, z, 0, 0, 0, size, size * 0.4, C.fire, 0.9); },
    muzzle(x, y, z, yaw, scale, color = C.hot) {
      const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
      flashes.emit(0.075, x, y, z, 0, 0, 0, 2.3 * scale, 1.5 * scale, color, 1);
      glow.emit(0.1, x - dx * 1.4, y + 0.2, z - dz * 1.4, 0, 0, 0, 4.2 * scale, 3.4 * scale, C.fire, 0.36);
      if (scale >= 0.8) light(x + dx * 2, z + dz * 2, 5.5 * scale, 0.1, C.fire, 0.28);
      for (let i = fx.count(3); i > 0; i--) soft.emit(rand(0.3, 0.55), x, y, z, dx * rand(2, 5) + rand(-1, 1), rand(0, 1), dz * rand(2, 5) + rand(-1, 1), 0.3 * scale, 1.3 * scale, C.white, 0.35, 5);
      for (let i = fx.count(3 * scale); i > 0; i--) sparks.emit(rand(0.07, 0.15), x, y, z, dx * rand(12, 24) + rand(-3, 3), rand(-1, 4), dz * rand(12, 24) + rand(-3, 3), 0.11 * scale, C.hot);
      if (scale >= 1) { // the blast lifts a little dust off the ground under the barrel
        for (let i = fx.count(3); i > 0; i--) soft.emit(rand(0.4, 0.7), x - dx * 0.6, 0.2, z - dz * 0.6, dx * rand(1, 4) + rand(-2.5, 2.5), rand(0.1, 0.5), dz * rand(1, 4) + rand(-2.5, 2.5), 0.5, 1.7, C.dust, 0.4, 3.5);
      }
    },
    /** impact sized by damage; `ground` leaves a scorch; dx/dz is the way the sparks fly back */
    impact(x, y, z, dmg, ground, dx = 0, dz = 0) {
      const k = Math.min(2.2, 0.55 + dmg / 30);
      glow.emit(0.12, x, y, z, 0, 0, 0, 1.8 * k, 0.6 * k, C.hot, 1);
      spray(x, y, z, 7 * k, 7 + 2 * k, { dx: dx * 0.6, dz: dz * 0.6, width: 0.1 + 0.03 * k, life: 0.3 });
      for (let i = fx.count(4 * k); i > 0; i--) soft.emit(rand(0.35, 0.7), x, y, z, rand(-2, 2) * k, rand(0.5, 2.5), rand(-2, 2) * k, 0.3 * k, 1.1 * k, ground ? C.dirt : C.smoke, 0.6, 2.5, 2);
      if (ground) scorch.spawn(10, x, 0.08, z, 0.9 * k, 0.9 * k, Math.random() * 6, C.scorch, 0.55);
      else stars.emit(0.09, x, y + 0.2, z, 0, 0, 0, 1.7 * k, 0.6 * k, C.hot, 0.85);
    },
    shockwave(x, z, radius) { rings.spawn(0.42, x, 0.16, z, 0.6, 0.6, 0, C.shock, 0.85, radius * 2.2); },
    pulse(x, z, radius, color = C.shock, life = 0.7, a = 0.8) { rings.spawn(life, x, 0.17, z, 0.8, 0.8, 0, color, a, radius * 2); },
    /** incoming rocket: the painted circle plus a ring that closes on it as the rocket falls */
    warning(x, z, radius, life) {
      warns.spawn(life, x, 0.14, z, radius * 2, radius * 2, 0, C.red, 0.95);
      rings.spawn(life, x, 0.15, z, radius * 5, radius * 5, 0, C.red, 0.9, -radius * 3.1).linear = true;
    },
    explosion(x, y, z, s = 1) {
      glow.emit(0.16, x, y, z, 0, 0, 0, 6 * s, 3 * s, C.hot, 1);
      light(x, z, 10 * s, 0.28, C.fire, 0.7);
      for (let i = fx.count(9 * s); i > 0; i--) glow.emit(rand(0.22, 0.48), x + rand(-s, s), y + rand(-0.3, s), z + rand(-s, s), rand(-2, 2), rand(0, 3), rand(-2, 2), 1.9 * s, 0.6 * s, C.hot, 0.95, 3, 0, 0, C.ember);
      for (let i = fx.count(9 * s); i > 0; i--) soft.emit(rand(0.8, 1.7), x + rand(-s, s), y + rand(0, s), z + rand(-s, s), rand(-2, 2), rand(0.8, 2.8), rand(-2, 2), 0.9 * s, 3 * s, C.burnt, 0.6, 1.6, 0, Math.random() * 6, C.soot, rand(-0.6, 0.6));
      spray(x, y, z, 16 * s, 10 + 2 * s, { width: 0.14, life: 0.5 });
      for (let i = fx.count(7 * s); i > 0; i--) soft.emit(rand(0.4, 0.8), x, 0.4, z, rand(-5, 5) * s, rand(3, 7), rand(-5, 5) * s, 0.26, 0.18, C.dirt, 1, 0.5, 18);
      fx.shockwave(x, z, 2.6 * s);
      scorch.spawn(16, x, 0.08, z, 3 * s, 3 * s, Math.random() * 6, C.scorch, 0.7);
      fx.shake = Math.max(fx.shake, 0.18 * s);
    },
    deathPop(x, z, size = 1) {
      throwDebris(x, 0.9, z, 14 * size, size);
      for (let i = fx.count(10); i > 0; i--) soft.emit(rand(0.6, 1.1), x, 0.7, z, rand(-4, 4), rand(0.3, 2), rand(-4, 4), 0.8, 2.6 * size, C.dust, 0.65, 3);
      glow.emit(0.15, x, 1, z, 0, 0, 0, 3.5 * size, 1, C.hot, 0.9);
    },
    /** each robot type comes apart in its own way (on top of deathPop) */
    robotDeath(type, x, z) {
      fx.explosion(x, 1, z, type === 'EN-D3' ? 0.95 : 0.65);
      if (type === 'EN-D1') { // the saw keeps spinning: a catherine wheel of sparks
        for (let i = 1; i <= 3; i++) later(i * 0.12, () => { spray(x, 0.6, z, 9, 7, { up: 0.5, color: C.hot, life: 0.3 }); });
      } else if (type === 'EN-D2') { // ammunition cooks off
        for (let i = 1; i <= 4; i++) later(i * 0.09, () => { const ox = x + rand(-1, 1), oz = z + rand(-1, 1); stars.emit(0.12, ox, rand(0.8, 1.8), oz, 0, 0, 0, 2, 0.5, C.hot, 1); spray(ox, 1.2, oz, 5, 6); });
      } else if (type === 'EN-D3') { // heavy: a second slump and a plate-sized ring
        fx.pulse(x, z, 4.5, C.dust, 0.6, 0.6);
        later(0.45, () => { fx.explosion(x, 0.8, z, 0.8); throwDebris(x, 0.6, z, 10, 1.6, 3); });
      } else { // rocket pod: stray rockets whizz up, then pop
        for (let i = 0; i < 3; i++) later(0.28 + i * 0.16, () => {
          const ox = x + rand(-1.4, 1.4), oz = z + rand(-1.4, 1.4), oy = rand(1.8, 3.2);
          glow.emit(0.16, ox, oy, oz, 0, 0, 0, 2.6, 1, C.hot, 1); spray(ox, oy, oz, 8, 7, { up: 0.6 });
          soft.emit(0.9, ox, oy, oz, rand(-1, 1), 0.6, rand(-1, 1), 0.6, 1.8, C.smoke, 0.55, 1.5);
        });
      }
    },
    /** hit on the player's own armour */
    armorHit(x, y, z, dx, dz) {
      spray(x, y, z, 6, 7, { dx: dx * 0.7, dz: dz * 0.7, color: C.hot, width: 0.1, life: 0.25 });
      stars.emit(0.1, x, y + 0.2, z, 0, 0, 0, 1.6, 0.5, C.hot, 0.9);
    },
    splinters(x, z) {
      for (let i = fx.count(16); i > 0; i--) soft.emit(rand(0.5, 0.9), x, 0.6, z, rand(-5, 5), rand(2, 6), rand(-5, 5), rand(0.2, 0.38), 0.14, C.wood, 1, 0.8, 17);
      for (let i = fx.count(6); i > 0; i--) soft.emit(rand(0.5, 0.9), x, 0.5, z, rand(-2, 2), rand(0.3, 1.2), rand(-2, 2), 0.7, 2.2, C.dust, 0.65, 2.5);
    },
    /** twinkle on a coin lying in the dust */
    glint(x, y, z) { stars.emit(0.35, x + rand(-0.25, 0.25), y + rand(0.1, 0.5), z, 0, 0.4, 0, 0.2, 1.05, C.gold, 0.95, 0, 0, rand(0, 1), C.hot, 3); },
    pickup(x, y, z, big) {
      stars.emit(0.22, x, y + 0.6, z, 0, 1.5, 0, big ? 3 : 1.7, 0.4, C.gold, 1, 0, 0, 0, C.gold, 4);
      for (let i = fx.count(big ? 10 : 3); i > 0; i--) glow.emit(rand(0.3, 0.55), x + rand(-0.5, 0.5), y, z + rand(-0.5, 0.5), rand(-1.5, 1.5), rand(2, 4.5), rand(-1.5, 1.5), 0.36, 0.08, C.gold, 1, 1.5, 6);
      if (big) fx.pulse(x, z, 2.4, C.gold, 0.4, 0.8);
    },
    /** gold pouring into the hangar */
    bank(x, z, amount) {
      fx.pulse(x, z, 4, C.gold, 0.6, 0.85);
      const n = Math.min(28, 8 + amount);
      for (let i = fx.count(n); i > 0; i--) stars.emit(rand(0.5, 1), x + rand(-1.6, 1.6), rand(0.8, 2), z + rand(-1.8, 1.8), 0, rand(2.5, 6), 0, rand(0.5, 1), 0.15, C.gold, 1, 1.2, 0, rand(0, 1), C.hot, rand(-4, 4));
    },
    /** a new part bolted on */
    upgrade(x, z) {
      fx.pulse(x, z, 4.5, C.gold, 0.7, 0.9);
      light(x, z, 8, 0.6, C.gold, 0.6);
      spray(x, 1.4, z, 26, 8, { color: C.gold, width: 0.12, life: 0.6 });
      for (let i = fx.count(12); i > 0; i--) stars.emit(rand(0.5, 0.9), x + rand(-1.8, 1.8), rand(1, 3), z + rand(-2, 2), 0, rand(0.5, 2), 0, rand(0.5, 1.1), 0.1, C.hot, 1);
    },
    respawn(x, z) {
      fx.pulse(x, z, 5, C.teal, 0.8, 0.9);
      light(x, z, 9, 0.7, C.teal, 0.6);
      for (let i = fx.count(30); i > 0; i--) {
        const a = Math.random() * 6.28, r = rand(1.4, 2.4);
        glow.emit(rand(0.5, 1), x + Math.cos(a) * r, rand(0.1, 0.8), z + Math.sin(a) * r, 0, rand(2.5, 6), 0, 0.5, 0.08, i % 2 ? C.teal : C.heal, 0.95, 0.6);
      }
    },
    /** the player's tank going up */
    playerDeath(x, z) {
      fx.pulse(x, z, 8, C.shock, 0.7, 0.65);
      spray(x, 1.5, z, 40, 13, { width: 0.17, life: 0.8 });
      later(0.35, () => fx.explosion(x + rand(-1, 1), 1.4, z + rand(-1, 1), 0.9));
      later(0.8, () => { fx.explosion(x + rand(-1, 1), 1.2, z + rand(-1, 1), 0.7); throwDebris(x, 1, z, 8, 1.1); });
    },
    /** dark exhaust turns to flame while the turbo burns */
    exhaust(x, y, z, vx, vz) {
      glow.emit(rand(0.07, 0.13), x, y, z, vx * rand(3, 7), rand(0, 0.5), vz * rand(3, 7), rand(0.7, 1.1), 0.25, C.hot, 0.95, 0, 0, 0, C.ember);
      if (Math.random() < 0.5 * density) sparks.emit(rand(0.15, 0.3), x, y, z, vx * rand(6, 12) + rand(-1.5, 1.5), rand(0, 2), vz * rand(6, 12) + rand(-1.5, 1.5), 0.08, C.spark);
    },
    /** steel track biting as the brake locks */
    skid(x, z, vx, vz) {
      soft.emit(rand(0.4, 0.75), x, 0.2, z, vx * rand(1, 3) + rand(-1, 1), rand(0.3, 1.2), vz * rand(1, 3) + rand(-1, 1), 0.45, rand(1.4, 2.2), C.dust, 0.65, 2.5);
      if (Math.random() < 0.45 * density) sparks.emit(rand(0.15, 0.3), x, 0.15, z, vx * rand(3, 7) + rand(-2, 2), rand(1, 3.5), vz * rand(3, 7) + rand(-2, 2), 0.09, C.spark);
    },
    /** a damaged hull arcing */
    crackle(x, y, z) {
      spray(x, y, z, 6, 4.5, { color: C.zap, width: 0.09, life: 0.25 });
      glow.emit(0.09, x, y, z, 0, 0, 0, 1.1, 0.4, C.zap, 0.8);
    },
    /** something digging itself out of the ground */
    emerge(x, z, size = 1) {
      fx.pulse(x, z, 2.6 * size, C.dust, 0.8, 0.55);
      for (let i = fx.count(12 * size); i > 0; i--) { const a = Math.random() * 6.28; soft.emit(rand(0.6, 1.2), x + Math.cos(a) * size, 0.2, z + Math.sin(a) * size, Math.cos(a) * rand(1, 3.5), rand(0.4, 1.8), Math.sin(a) * rand(1, 3.5), 0.6, 2.3 * Math.min(1.6, size), C.dust, 0.75, 2.2); }
      for (let i = fx.count(10 * size); i > 0; i--) soft.emit(rand(0.4, 0.8), x + rand(-size, size), 0.3, z + rand(-size, size), rand(-2, 2), rand(3, 7), rand(-2, 2), 0.24, 0.18, C.dirt, 1, 0.5, 17);
    },
    update(dt) {
      if (casingsLive) updateCasings(dt);
      for (const q of queue) if (q.fn && (q.t -= dt) <= 0) { const fn = q.fn; q.fn = null; fn(); }
      scorch.update(dt, k => Math.min(1, (1 - k) * 2.5));
      lights.update(dt, k => (1 - k) * (1 - k));
      rings.update(dt, (k, q) => q.linear ? Math.min(1, k * 3) : 1 - k);
      warns.update(dt, (k, q) => 0.55 + 0.45 * Math.abs(Math.sin(q.t * (8 + k * 14))));
      for (const w of wrecks) {
        if (w.t <= 0) continue;
        w.t -= dt; w.next -= dt;
        if (w.next <= 0) {
          w.next = 0.16 / density; fx.smoke(w.x + rand(-0.4, 0.4), 0.7, w.z + rand(-0.4, 0.4), 0.7, C.smoke, 1.1, 0.5 * Math.min(1, w.t));
          if (Math.random() < 0.18) fx.crackle(w.x + rand(-0.6, 0.6), rand(0.4, 1), w.z + rand(-0.6, 0.6));
        }
      }
      soft.update(dt); glow.update(dt); stars.update(dt); flashes.update(dt); sparks.update(dt);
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
      casingMesh.visible = casingsLive; debrisMesh.visible = debrisLive; // empty pools are not submitted
    },
    stats: () => ({
      particles: soft.count + glow.count + stars.count + flashes.count + sparks.count,
      soft: soft.count, glow: glow.count, stars: stars.count, sparks: sparks.count,
      limits: { soft: soft.limit, glow: glow.limit, stars: stars.limit, sparks: sparks.limit },
    }),
    colors: C,
  };
  return fx;
}
