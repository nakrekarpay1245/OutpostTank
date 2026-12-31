// Viewer: model switching, orbit, wireframe, bbox / triangle readout, turntable, test animation, GLB export.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { build as plTank } from './models/pl_tank.js';
import { build as d1 } from './models/d1.js';
import { build as d2 } from './models/d2.js';
import { build as d3 } from './models/d3.js';
import { build as d4 } from './models/d4.js';
import { build as boss } from './models/boss.js';
import { check, SPECS } from './checks.js';
import { exportModel } from './export.js';

export const BUILDERS = { PL_TANK: plTank, D1: d1, D2: d2, D3: d3, D4: d4, BOSS: boss };
const LABELS = { PL_TANK: 'Player Tank', D1: 'D1 Saw', D2: 'D2 Box Gun', D3: 'D3 Turtle', D4: 'D4 Rocket', BOSS: 'Boss Tank' };

// Animations only touch named moving parts; rest pose is restored from a snapshot.
function animate(model, t) {
  const g = (n) => model.getObjectByName(n);
  const each = (re, fn) => model.traverse((o) => { if (re.test(o.name)) fn(o); });
  const s = Math.sin, spin = t * 3;
  each(/^(PL|D1|D4|BOSS)_(roadwheel|sprocket|idler|topwheel|roller)_[LR](_(\d|front|back))?$/, (o) => { o.rotation.x = -spin; });
  switch (model.name) {
    case 'PL_TANK':
      g('PL_turret').rotation.y = s(t * 0.7) * 1.2;
      g('PL_barrel_L').rotation.x = g('PL_barrel_R').rotation.x = 0.12 + s(t * 1.6) * 0.12;
      break;
    case 'D1':
      g('D1_saw').rotation.z = t * 10;
      g('D1_arm_saw').rotation.x = s(t * 2) * 0.22;
      g('D1_arm_stub').rotation.x = s(t * 2 + 3) * 0.35;
      break;
    case 'D2':
      each(/^D2_wheel_[LR]$/, (o) => { o.rotation.x = -spin; });
      g('D2_gun_arm').rotation.x = (s(t * 1.8) + 1) * 0.3;
      g('D2_stub_arm').rotation.x = s(t * 2.4) * 0.4;
      break;
    case 'D3':
      ['FL', 'FR', 'BL', 'BR'].forEach((n, i) => {
        const leg = g(`D3_leg_${n}`), phase = t * 4 + (i === 0 || i === 3 ? 0 : Math.PI);
        leg.rotation.x = s(phase) * 0.22;
        leg.position.y = leg.userData.rest.p.y + Math.max(0, Math.cos(phase)) * 0.07;
      });
      g('D3_head_pod').rotation.y = s(t * 1.3) * 0.35;
      g('D3_cannon').position.z = g('D3_cannon').userData.rest.p.z + Math.pow(Math.max(0, s(t * 3)), 8) * 0.14;
      break;
    case 'D4':
      g('D4_rocket_pod').rotation.y = s(t * 0.9) * 1.4;
      [1, 2, 3].forEach((i) => { const r = g(`D4_rocket_${i}`); r.position.z = r.userData.rest.p.z - Math.pow(Math.max(0, s(t * 3 - i * 0.8)), 10) * 0.18; });
      break;
    case 'BOSS':
      g('BOSS_turret').rotation.y = s(t * 0.5) * 0.8;
      g('BOSS_cannon_L').rotation.x = 0.1 + s(t * 1.4) * 0.1;
      g('BOSS_cannon_R').rotation.x = 0.1 + s(t * 1.4 + 1.6) * 0.1;
      each(/^BOSS_banner_(front|side|rear)(_[LR])?$/, (o) => {
        const p = o.geometry.attributes.position, { w, len } = o.userData.wave;
        o.userData.base ??= p.array.slice();
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), k = Math.min(1, -y / len);
          p.setZ(i, o.userData.base[i * 3 + 2] + s(t * 4 + y * 5 + (x / w) * 3) * 0.04 * k + 0.04 * k);
        }
        p.needsUpdate = true;
      });
      break;
  }
}

function restPose(model) {
  model.traverse((o) => {
    const r = o.userData.rest;
    if (r) { o.position.copy(r.p); o.quaternion.copy(r.q); }
    if (o.userData.base) { o.geometry.attributes.position.array.set(o.userData.base); o.geometry.attributes.position.needsUpdate = true; }
  });
}

const CSS = `
.ov{position:fixed;inset:0;font:13px/1.35 system-ui,sans-serif;color:#2d2a25;background:#cfcabd;overflow:hidden}
.ov canvas{display:block;touch-action:none}
.ov .bar{position:absolute;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.ov .top{top:10px;left:10px;right:10px}
.ov .bottom{bottom:10px;left:10px;right:10px}
.ov button{border:1px solid #8f897a;background:#eeeae0;border-radius:8px;padding:7px 11px;cursor:pointer;color:inherit;font:inherit}
.ov button.on{background:#4a4f46;color:#fff;border-color:#4a4f46}
.ov .info{position:absolute;left:10px;top:96px;background:#eeeae0e6;border-radius:10px;padding:9px 13px;white-space:pre;pointer-events:none;font:12px/1.5 ui-monospace,monospace}
.ov .err{color:#a22020;white-space:pre-wrap;max-width:300px}
@media (max-width:560px){.ov .info{top:auto;bottom:100px;font-size:11px}.ov button{padding:5px 8px;font-size:12px}}`;

export function initViewer(host, extraButtons = []) {
  const root = document.createElement('div');
  root.className = 'ov';
  root.innerHTML = `<style>${CSS}</style><div class="bar top"></div><div class="info">Building models…</div><div class="bar bottom"></div>`;
  host.appendChild(root);
  const [top, info, bottom] = [root.querySelector('.top'), root.querySelector('.info'), root.querySelector('.bottom')];

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  root.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#cfcabd');
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  scene.add(new THREE.HemisphereLight('#fff6e8', '#9c907c', 2.3));
  const sun = new THREE.DirectionalLight('#fff0da', 2.7);
  sun.position.set(-4, 9, -5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
  scene.add(sun);
  const fill = new THREE.DirectionalLight('#dfe8ff', 1.2);
  fill.position.set(6, 4, 6);
  scene.add(fill);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.MeshStandardMaterial({ color: '#bdb6a6', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.002;
  ground.receiveShadow = true;
  scene.add(ground);
  const turntable = new THREE.Group();
  scene.add(turntable);

  const cache = {};
  const state = { id: null, anim: false, turn: false, wire: false, box: false };
  let model, helper, clock = 0, last = 0, stats;

  const view = (name) => {
    const { size } = stats, h = size[1] / 2;
    const fit = Math.max(size[0], size[1], size[2] * 0.85) * 2.9 * Math.max(1, 1.1 / camera.aspect);
    const dir = { three: [-0.75, 0.55, -1], front: [0, 0, -1], back: [0, 0, 1], top: [0, 1, 0.0001], left: [-1, 0, 0], right: [1, 0, 0] }[name];
    camera.position.set(...dir).normalize().multiplyScalar(fit).add(new THREE.Vector3(0, h, 0));
    controls.target.set(0, h, 0);
    controls.update();
  };

  const readout = () => {
    const [w, h, l] = stats.size.map((v) => v.toFixed(2));
    const t = SPECS[state.id].size;
    info.innerHTML = `<b>${state.id}</b>\nW × H × L  ${w} × ${h} × ${l} m\ntarget     ${t.map((v) => v.toFixed(2)).join(' × ')} m\ntriangles  ${stats.tris} / ${stats.budget}\nground y   ${Math.abs(stats.box.min.y).toFixed(3)}\n` +
      (stats.errors.length ? `<div class="err">${stats.errors.join('\n')}</div>` : 'checks     all pass');
  };

  const show = (id) => {
    if (model) { restPose(model); turntable.remove(model); }
    if (!cache[id]) {
      const m = BUILDERS[id]();
      const result = check(m);
      m.traverse((o) => { o.userData.rest = { p: o.position.clone(), q: o.quaternion.clone() }; });
      console.log(`[${id}] triangles: ${result.tris} / ${result.budget}, size ${result.size.map((v) => v.toFixed(2)).join(' x ')}`);
      if (result.errors.length) console.error(`[${id}] ${result.errors.join('; ')}`);
      cache[id] = { m, result };
    }
    ({ m: model, result: stats } = cache[id]);
    state.id = id;
    turntable.rotation.y = 0;
    turntable.add(model);
    model.traverse((o) => { if (o.isMesh) for (const mt of [o.material].flat()) mt.wireframe = state.wire; });
    if (helper) scene.remove(helper);
    helper = new THREE.Box3Helper(stats.box, '#2f6f8f');
    helper.visible = state.box;
    scene.add(helper);
    readout();
    view('three');
    [...top.children].forEach((b) => b.classList.toggle('on', b.dataset.id === id));
  };

  const button = (bar, label, fn) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => fn(b);
    bar.appendChild(b);
    return b;
  };
  Object.keys(BUILDERS).forEach((id) => { button(top, LABELS[id], () => show(id)).dataset.id = id; });
  const toggle = (label, key, fn) => button(bottom, label, (b) => { state[key] = !state[key]; b.classList.toggle('on', state[key]); fn?.(); });
  toggle('Animate', 'anim', () => { if (!state.anim) { restPose(model); clock = 0; } });
  toggle('Turntable', 'turn');
  toggle('Wireframe', 'wire', () => model.traverse((o) => { if (o.isMesh) for (const mt of [o.material].flat()) mt.wireframe = state.wire; }));
  toggle('Bounding box', 'box', () => { helper.visible = state.box; });
  ['Front', 'Back', 'Left', 'Right', 'Top'].forEach((v) => button(bottom, v, () => { turntable.rotation.y = 0; view(v.toLowerCase()); }));
  button(bottom, '⬇ GLB', async (b) => {
    b.disabled = true;
    const wasAnim = state.anim, angle = turntable.rotation.y;
    state.anim = false;
    restPose(model);
    turntable.rotation.y = 0;
    try { await exportModel(model); } catch (e) { console.error(e); alert(`Export failed: ${e.message || e}`); }
    turntable.rotation.y = angle;
    state.anim = wasAnim;
    b.disabled = false;
  });
  extraButtons.forEach(([label, fn]) => button(bottom, label, fn));

  const resize = () => {
    const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  let raf;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (model) {
      if (state.anim) { clock += dt; animate(model, clock); }
      if (state.turn) turntable.rotation.y += dt * 0.6;
    }
    controls.update();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  };
  const start = setTimeout(() => { show('PL_TANK'); raf = requestAnimationFrame(loop); }, 30);

  const api = { show, view: (v) => view(v) };
  window.__outpost = api;
  return () => {
    clearTimeout(start);
    cancelAnimationFrame(raf);
    removeEventListener('resize', resize);
    controls.dispose();
    renderer.dispose();
    root.remove();
  };
}

const standalone = document.getElementById('outpost-root');
if (standalone) initViewer(standalone);
