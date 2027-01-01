// Track marks: continuous ribbons per track in one ring buffer (one draw call). Ageing happens in
// the shader, so nothing is touched per frame; only newly laid quads are uploaded.
import * as THREE from 'three';
import { FX } from './config.js';

/** One tread period. Across: pushed-up ridge | cleat bed | ridge. */
function treadTexture() {
  const W = 64, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const fill = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  fill(9, 0, 46, H, 'rgba(88,66,44,0.46)'); // compacted bed
  for (let y = 0; y < H; y += 32) {
    // chevron cleat: deep shadow with a sunlit lip
    const bar = (dy, h, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(10, y + dy); g.lineTo(32, y + dy + 7); g.lineTo(54, y + dy); g.lineTo(54, y + dy + h); g.lineTo(32, y + dy + h + 7); g.lineTo(10, y + dy + h); g.fill(); };
    bar(4, 11, 'rgba(48,33,20,0.92)');
    bar(15, 4, 'rgba(226,203,162,0.55)');
    fill(29, y + 24, 6, 5, 'rgba(50,36,22,0.7)'); // guide-horn dimple
  }
  for (const [x, dir] of [[9, -1], [55, 1]]) {
    for (let y = 0; y < H; y += 4) {
      const j = Math.sin(y * 0.39) * 1.4 + Math.sin(y * 1.17) * 0.9;
      fill(x - 2 + j, y, 4, 4, 'rgba(58,42,27,0.8)');
      fill(x + dir * 4 + j - 2, y, 5, 4, 'rgba(232,210,170,0.6)'); // berm of displaced dirt
    }
  }
  for (let i = 0; i < 130; i++) fill(Math.random() * W, Math.random() * H, 2, 2, Math.random() < 0.5 ? 'rgba(60,44,28,0.7)' : 'rgba(225,205,170,0.6)');
  const t = new THREE.CanvasTexture(c);
  t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

export function createTrails(scene) {
  const MAX = FX.trailQuads;
  const geo = new THREE.BufferGeometry();
  const attr = n => new THREE.BufferAttribute(new Float32Array(MAX * 4 * n), n).setUsage(THREE.DynamicDrawUsage);
  const aPos = attr(3), aUv = attr(2), aData = attr(2); // data: birth time, strength
  const idx = new Uint16Array(MAX * 6);
  for (let i = 0; i < MAX; i++) idx.set([0, 1, 2, 2, 1, 3].map(k => i * 4 + k), i * 6);
  geo.setAttribute('position', aPos); geo.setAttribute('uv', aUv); geo.setAttribute('data', aData);
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  for (let i = 0; i < MAX * 4; i++) aData.array[i * 2] = -1e4;
  const uniforms = { map: { value: treadTexture() }, time: { value: 0 }, life: { value: FX.trackLife } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
    vertexShader: 'attribute vec2 data;uniform float time,life;varying vec2 vUv;varying float vA;void main(){vUv=uv;float age=time-data.x;vA=data.y*(1.0-smoothstep(life*0.6,life,age));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform sampler2D map;varying vec2 vUv;varying float vA;void main(){vec4 t=texture2D(map,vUv);float a=t.a*vA;if(a<0.01)discard;gl_FragColor=vec4(t.rgb,a);}',
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 8;
  mesh.onAfterRender = () => { dirtyFrom = -1; dirtyCount = 0; };
  scene.add(mesh);

  let next = 0, dirtyFrom = -1, dirtyCount = 0, laid = 0;
  const lanes = new Map();

  function quad(ax, az, bx, bz, cx, cz, dx, dz, v0, v1, strength) {
    const i = next; next = (next + 1) % MAX; laid++;
    const y = 0.075 + (i % 7) * 0.0004;
    const p = aPos.array, o = i * 12, uv = aUv.array, d = aData.array, q = i * 8, t = uniforms.time.value; // written in place: no per-quad arrays
    p[o] = ax; p[o + 1] = y; p[o + 2] = az; p[o + 3] = bx; p[o + 4] = y; p[o + 5] = bz;
    p[o + 6] = cx; p[o + 7] = y; p[o + 8] = cz; p[o + 9] = dx; p[o + 10] = y; p[o + 11] = dz;
    uv[q] = 0; uv[q + 1] = v0; uv[q + 2] = 1; uv[q + 3] = v0; uv[q + 4] = 0; uv[q + 5] = v1; uv[q + 6] = 1; uv[q + 7] = v1;
    for (let k = 0; k < 8; k += 2) { d[q + k] = t; d[q + k + 1] = strength; }
    if (dirtyFrom < 0) dirtyFrom = i;
    dirtyCount++;
  }

  function mark(a, per, whole) {
    a.clearUpdateRanges();
    if (!whole) a.addUpdateRange(dirtyFrom * per, dirtyCount * per);
    a.needsUpdate = true;
  }

  const trails = {
    /**
     * Continue the ribbon `key` to (x, z). (rx, rz) = the vehicle's right vector, width in metres.
     * Calls closer than one step are ignored; big jumps (respawn) start a new ribbon.
     */
    lane(key, x, z, rx, rz, width, strength) {
      const hx = rx * width / 2, hz = rz * width / 2;
      let l = lanes.get(key);
      if (!l) lanes.set(key, l = { x, z, lx: x - hx, lz: z - hz, rx: x + hx, rz: z + hz, v: 0 });
      const d = Math.hypot(x - l.x, z - l.z);
      if (d < FX.trackStep) return;
      if (d < 2.5) {
        const v = l.v + d / 1.25;
        quad(l.lx, l.lz, l.rx, l.rz, x - hx, z - hz, x + hx, z + hz, l.v, v, strength);
        l.v = v % 64;
      }
      l.x = x; l.z = z; l.lx = x - hx; l.lz = z - hz; l.rx = x + hx; l.rz = z + hz;
    },
    /** single print (footstep) */
    stamp(x, z, yaw, width, length, strength) {
      const fx = -Math.sin(yaw) * length / 2, fz = -Math.cos(yaw) * length / 2, rx = Math.cos(yaw) * width / 2, rz = -Math.sin(yaw) * width / 2;
      const v = Math.random();
      quad(x - fx - rx, z - fz - rz, x - fx + rx, z - fz + rz, x + fx - rx, z + fz - rz, x + fx + rx, z + fz + rz, v, v + 0.25, strength);
    },
    /** forget a ribbon end so the next call does not connect to it */
    lift(key) { lanes.delete(key); },
    update(time) {
      uniforms.time.value = time;
      if (!dirtyCount) return;
      // the pending range grows until a frame has actually uploaded it (see onAfterRender);
      // if it wraps around the ring, fall back to a full upload
      const whole = dirtyFrom + dirtyCount > MAX;
      mark(aPos, 12, whole); mark(aUv, 8, whole); mark(aData, 8, whole);
    },
    stats: () => ({ laid }),
  };
  return trails;
}
