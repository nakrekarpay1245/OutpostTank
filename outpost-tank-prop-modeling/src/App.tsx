import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
// @ts-ignore -- plain JS asset modules
import { ASSETS, BUILDERS, buildCrateStack, buildCrateBroken } from './models.js';

const EXTRA: Record<string, () => THREE.Group> = { 'CRATE stack': buildCrateStack, 'CRATE broken': buildCrateBroken };
const IDS: string[] = [...ASSETS.map((a: { id: string }) => a.id), ...Object.keys(EXTRA)];

export default function App() {
  const host = useRef<HTMLDivElement>(null);
  const [id, setId] = useState(() => decodeURIComponent(location.hash.slice(1)) || IDS[0]);
  const [open, setOpen] = useState(false);
  const [tris, setTris] = useState(0);
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#a9a294');
    const model: THREE.Group = (BUILDERS[id] ?? EXTRA[id] ?? BUILDERS[IDS[0]])();
    scene.add(model);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3()).length();
    const mid = box.getCenter(new THREE.Vector3());

    scene.add(new THREE.HemisphereLight('#f3e9d6', '#6f6558', 1.4));
    const sun = new THREE.DirectionalLight('#ffd9a8', 2.4);
    // the camera looks toward +Z, so its left is +X
    sun.position.set(size, size * 1.6, -size * 0.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, far: size * 5 });
    scene.add(sun);

    const floor = new THREE.Mesh(new THREE.CircleGeometry(size * 4, 48), new THREE.MeshStandardMaterial({ color: '#b3aa98', roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.002;
    floor.receiveShadow = true;
    scene.add(floor);

    let count = 0;
    model.traverse((o: any) => {
      if (!o.isMesh) return;
      const g = o.geometry;
      count += ((g.index ?? g.attributes.position).count / 3) * (o.isInstancedMesh ? o.count : 1);
    });
    setTris(count);

    // forward is -Z; the container's doors are on +X, so view it from that end
    const dir = new THREE.Vector3(id === 'ENV-CONT-01' ? 1 : 0.55, 0.55, -0.85).normalize();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 200);
    camera.position.copy(mid).addScaledVector(dir, size * 1.9);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(mid);
    controls.enableDamping = true;

    const resize = () => {
      renderer.setSize(el.clientWidth, el.clientHeight);
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();

    const parts = ['CONT_door_L', 'CONT_door_R', 'LOOT_lid', 'TOOLBOX_lid', 'GOLD_coin'].map((n) => model.getObjectByName(n));
    const [dl, dr, loot, tool, coin] = parts;
    renderer.setAnimationLoop((t) => {
      const goal = openRef.current ? 1 : 0;
      if (dl) dl.rotation.y += (-1.9 * goal - dl.rotation.y) * 0.1;
      if (dr) dr.rotation.y += (1.9 * goal - dr.rotation.y) * 0.1;
      if (loot) loot.rotation.x += (1.7 * goal - loot.rotation.x) * 0.1;
      if (tool) tool.rotation.x += ((goal ? 0 : 1.22) - tool.rotation.x) * 0.1;
      if (coin) coin.rotation.y = t / 700;
      controls.update();
      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      controls.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, [id]);

  const canToggle = ['ENV-CONT-01', 'ENV-TOOLBOX-01', 'PU-LOOT-01'].includes(id);

  return (
    <div className="flex h-screen flex-col bg-stone-900 text-stone-200 md:flex-row">
      <nav className="flex shrink-0 gap-1 overflow-auto p-2 md:w-52 md:flex-col">
        <h1 className="hidden px-2 py-2 text-sm font-semibold tracking-wide text-amber-200 md:block">Outpost Tank props</h1>
        {IDS.map((x) => (
          <button
            key={x}
            onClick={() => { setId(x); setOpen(false); history.replaceState(null, '', '#' + x); }}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-left text-xs ${x === id ? 'bg-amber-700 text-white' : 'bg-stone-800 hover:bg-stone-700'}`}
          >
            {x}
          </button>
        ))}
      </nav>
      <main className="relative min-h-0 flex-1">
        <div ref={host} className="absolute inset-0" />
        <div className="absolute bottom-3 left-3 flex items-center gap-2 text-xs">
          <span className="rounded bg-stone-900/70 px-2 py-1">{tris} triangles · drag to orbit</span>
          {canToggle && (
            <button onClick={() => setOpen(!open)} className="rounded bg-amber-700 px-3 py-1 text-white">
              {id === 'ENV-TOOLBOX-01' ? (open ? 'Open lid' : 'Close lid') : open ? 'Close' : 'Open'}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
