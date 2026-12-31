import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildAll } from './models.js';
import { countTris } from './helpers.js';

type Asset = { id: string; pivots: string[]; root: THREE.Group };
const VIEWS: Record<string, number[]> = { '3/4': [-0.75, 0.55, -1], Front: [0, 0.08, -1], Side: [-1, 0.08, 0], Back: [0, 0.08, 1], Top: [0, 1, -0.001] };

export default function App() {
  const host = useRef<HTMLDivElement>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const q = new URLSearchParams(location.search);
  const [index, setIndex] = useState(Number(q.get('a') ?? 0));
  const [view, setView] = useState(q.get('v') ?? '3/4');
  const [move, setMove] = useState(false);
  const moving = useRef(false);
  moving.current = move;

  useEffect(() => {
    const list = buildAll() as Asset[];
    console.table(list.map(a => ({ asset: a.id, triangles: countTris(a.root) })));
    setAssets(list);
  }, []);

  useEffect(() => {
    const asset = assets[index], el = host.current;
    if (!asset || !el) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#d8d3c6');
    scene.add(new THREE.HemisphereLight('#fff4de', '#8e7b62', 1.7));
    const sun = new THREE.DirectionalLight('#fff0d4', 2.2);
    sun.position.set(-6, 10, -7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
    sun.shadow.normalBias = 0.03;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.18 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    const fill = new THREE.DirectionalLight('#dfe6ee', 1); fill.position.set(5, 4, 8);
    scene.add(sun, fill, floor, asset.root);
    const sphere = new THREE.Box3().setFromObject(asset.root).getBoundingSphere(new THREE.Sphere());
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(sphere.center);
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    resize();
    const dist = sphere.radius / Math.sin(THREE.MathUtils.degToRad(14)) / Math.min(1, camera.aspect);
    camera.position.copy(sphere.center).addScaledVector(new THREE.Vector3(...(VIEWS[view] as [number, number, number])).normalize(), dist);
    const rest = asset.pivots.map(n => { const o = asset.root.getObjectByName(n)!; return { o, n, r: o.rotation.clone() }; });
    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const s = moving.current ? Math.sin(clock.getElapsedTime() * 1.6) : 0, open = Math.abs(s);
      rest.forEach(({ o, n, r }) => {
        o.rotation.copy(r);
        if (/leaf_L/.test(n)) o.rotation.y += open * 1.5;
        else if (/leaf_R/.test(n)) o.rotation.y -= open * 1.5;
        else if (/door/.test(n)) o.rotation.y += open * 1.4;
        else if (/valve/.test(n)) o.rotation.z += s * 3;
        else if (/searchlight|pedestal|bino|arm_base/.test(n)) o.rotation.y += s * 0.7;
        else if (/dish|arm_/.test(n)) o.rotation.x += s * 0.25;
        else o.rotation.z += s * 0.03;
      });
      controls.update(); renderer.render(scene, camera);
    });
    addEventListener('resize', resize);
    return () => {
      removeEventListener('resize', resize);
      renderer.setAnimationLoop(null);
      rest.forEach(({ o, r }) => o.rotation.copy(r));
      scene.remove(asset.root); controls.dispose(); renderer.dispose(); renderer.domElement.remove();
    };
  }, [assets, index, view]);

  const btn = (on: boolean) => `rounded px-2 py-1 text-left text-sm ${on ? 'bg-stone-800 text-stone-100' : 'bg-stone-100/80 text-stone-800 hover:bg-white'}`;
  return (
    <div className="relative h-screen w-screen overflow-hidden">
      <div ref={host} className="absolute inset-0" />
      <div className="absolute left-2 top-2 flex max-h-[96vh] flex-col gap-1 overflow-auto">
        {assets.map((a, i) => (
          <button key={a.id} className={btn(i === index)} onClick={() => setIndex(i)}>
            {a.id} <span className="opacity-60">{countTris(a.root)} tris</span>
          </button>
        ))}
      </div>
      <div className="absolute bottom-2 right-2 flex flex-wrap justify-end gap-1">
        {Object.keys(VIEWS).map(v => <button key={v} className={btn(v === view)} onClick={() => setView(v)}>{v}</button>)}
        <button className={btn(move)} onClick={() => setMove(!move)}>Move pivots</button>
      </div>
    </div>
  );
}
