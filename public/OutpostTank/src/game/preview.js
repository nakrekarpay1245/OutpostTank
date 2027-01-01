// Workshop turntable: the tank as it is now, with the parts of the hovered upgrade's next level
// painted amber. Own small renderer; runs only while the shop is open.
import * as THREE from 'three';
import { createTankModel } from './tankmodel.js';

export function createPreview() {
  let renderer = null, scene, camera, view, spin, key = '', angle = 2.4, drag = null, zoom = 7;
  const canvas = document.createElement('canvas');
  canvas.className = 'fk-turntable';
  canvas.setAttribute('aria-label', 'Tank önizlemesi (döndürmek için sürükle)');
  canvas.addEventListener('pointerdown', e => { drag = e.clientX; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ } });
  canvas.addEventListener('pointermove', e => { if (drag !== null) { angle += (e.clientX - drag) * 0.012; drag = e.clientX; } });
  canvas.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('pointercancel', () => { drag = null; });

  function init() {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#dfe8fa', '#8f7c60', 2.4));
    const sun = new THREE.DirectionalLight('#ffe6c4', 3.4); sun.position.set(-4, 7, -3); scene.add(sun);
    camera = new THREE.PerspectiveCamera(34, 1, 0.5, 60);
    view = createTankModel();
    spin = new THREE.Group(); spin.add(view.model); scene.add(spin);
    const pad = new THREE.Mesh(new THREE.CircleGeometry(3.7, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4a4430', roughness: 0.95 }));
    const rim = new THREE.Mesh(new THREE.RingGeometry(3.55, 3.7, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffb62e', roughness: 0.8 }));
    pad.position.y = -0.02; rim.position.y = -0.01; scene.add(pad, rim);
  }

  return {
    canvas,
    show(levels, highlight) {
      if (!renderer) init();
      const k = JSON.stringify([levels, highlight]);
      if (k === key) return;
      key = k;
      view.setLevels(levels, highlight);
      // frame the whole tank, including long barrels and trailers
      zoom = 8.2 + (view.muzzle - 3.1) * 1.3 + (Math.max(levels.cargo, highlight?.id === 'cargo' ? highlight.level : 0) >= 5 ? 0.8 : 0);
    },
    render(dt) {
      if (!renderer || !canvas.isConnected) return;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const pr = renderer.getPixelRatio();
      if (canvas.width !== Math.floor(w * pr) || canvas.height !== Math.floor(h * pr)) renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      const fit = zoom * 1.08 * Math.max(1, 1.45 / camera.aspect);
      camera.position.set(0, fit * 0.62, fit * 0.85); camera.lookAt(0, 0.7, 0);
      if (drag === null) angle += dt * 0.45;
      spin.rotation.y = angle;
      for (const [name, node] of Object.entries(view.anim)) if (name.startsWith('spin')) node.rotation.y += dt * (name.includes('fan') ? 10 : 2);
      renderer.render(scene, camera);
    },
    dispose() { renderer?.dispose(); renderer?.forceContextLoss(); renderer = null; key = ''; },
  };
}
