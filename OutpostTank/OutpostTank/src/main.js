// Outpost Tank — integrated repo viewer (static, no build step).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildMap, BOUNDS } from './map/map.js';
import { REGISTRY, CHAR_ASSETS, buildAsset, pivotsOf } from './registry.js';
import { ASSETS as B_ASSETS } from './buildings/models.js';
import { ASSETS as P_ASSETS } from './props/models.js';

const $ = s => document.querySelector(s);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('#view').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#C9C2B4');
scene.fog = new THREE.Fog('#C9C2B4', 170, 460);
const cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 900);
const controls = new OrbitControls(cam, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.HemisphereLight('#FFF6E0', '#8E7B62', 1.05));
const sun = new THREE.DirectionalLight('#FFE8C0', 1.7);
sun.position.set(60, 90, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = sun.shadow.camera.bottom = -130;
sun.shadow.camera.right = sun.shadow.camera.top = 130;
sun.shadow.camera.far = 340;
scene.add(sun); scene.add(sun.target);

let current = null, isMapView = false, animated = [], wire = false;
const clock = new THREE.Clock();

function clear() {
  if (!current) return;
  if (!isMapView) current.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); // map geometries are module-cached, never dispose
  scene.remove(current); current = null; animated = [];
}
function show(obj, opts = {}) {
  clear(); current = obj; isMapView = !!opts.map; scene.add(obj);
  const bb = new THREE.Box3().setFromObject(obj), c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3());
  const d = Math.max(s.x, s.y, s.z);
  cam.position.set(c.x + d * 0.75, c.y + d * 0.7, c.z + d * 0.9);
  controls.target.copy(c); controls.update(); fitSun(bb);
  let tri = 0, meshes = 0;
  obj.traverse(o => { if (o.isMesh) { meshes++; tri += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  $('#stats').textContent = (opts.label || '') + ` · üçgen: ${Math.round(tri).toLocaleString('tr')} · mesh: ${meshes}` + (opts.extra || '');
  applyWire();
}
function fitSun(bb) { const c = bb.getCenter(new THREE.Vector3()); sun.target.position.copy(c); sun.position.copy(c).add(new THREE.Vector3(60, 90, 40)); }
function applyWire() { if (current) current.traverse(o => { if (o.isMesh && o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if ('wireframe' in m) m.wireframe = wire; }); }); }

const LABELS = Object.fromEntries([...B_ASSETS, ...P_ASSETS].map(a => [a.id, a.id]));
CHAR_ASSETS.forEach(a => LABELS[a.id] = a.label);
const TABS = {
  map:   { label: 'Harita',        ids: null },
  chars: { label: 'Karakterler',   ids: CHAR_ASSETS.map(a => a.id) },
  buildings: { label: 'Binalar',   ids: B_ASSETS.map(a => a.id) },
  props: { label: 'Proplar',       ids: P_ASSETS.map(a => a.id) },
};
let tab = 'map', sel = null;

function buildTabButtons() {
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, t]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${t.label}</button>`).join('');
  $('#tabs').querySelectorAll('button').forEach(b => b.onclick = () => { tab = b.dataset.tab; sel = null; buildTabButtons(); renderList(); renderMain(); });
}
function renderList() {
  const ids = TABS[tab].ids;
  if (!ids) { $('#list').style.display = 'none'; return; }
  $('#list').style.display = 'grid';
  $('#list').innerHTML = ids.map(id => `<button data-id="${id}" class="${id === sel ? 'on' : ''}">${LABELS[id] || id}</button>`).join('');
  $('#list').querySelectorAll('button').forEach(b => b.onclick = () => { sel = b.dataset.id; renderList(); renderMain(); });
}
function renderMain() {
  if (tab === 'map') {
    const { root } = buildMap({ models: REGISTRY });
    const bb = new THREE.Box3().setFromObject(root);
    cam.position.set(55, 80, 108); controls.target.set(0, 0, 0); controls.update();
    show(root, { label: 'HARİTA (220×220 m)', map: true, extra: ' · 45 gerçek model · tüm yerleşimler takıldı (0 placeholder)' });
    fitSun(bb);
    return;
  }
  const ids = TABS[tab].ids;
  if (!ids.includes(sel)) sel = ids[0];
  const root = buildAsset(sel);
  const [w, d, h] = BOUNDS[sel] || [0, 0, 0];
  show(root, { label: sel, extra: ` · hedef bbox: ${w}×${d}×${h} m · pivot: ${pivotsOf(sel).length}` });
  animated = [];
  pivotsOf(sel).forEach(name => root.traverse(o => { if (o.name === name) animated.push(o); }));
}
buildTabButtons(); renderList(); renderMain();

$('#wire').onclick = e => { wire = !wire; e.target.classList.toggle('on', wire); applyWire(); };
$('#anim').onclick = e => e.target.classList.toggle('on');
$('#glb').onclick = () => {
  if (!current) return;
  new GLTFExporter().parse(current, gltf => {
    const blob = new Blob([JSON.stringify(gltf)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = (sel || 'outpost_map') + '.gltf'; a.click();
  }, () => alert('Export başarısız'), {});
};

addEventListener('resize', () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  if ($('#anim').classList.contains('on')) animated.forEach(g => { g.rotation.y = Math.sin(t * 1.2) * 0.5; });
  controls.update(); renderer.render(scene, cam);
});
