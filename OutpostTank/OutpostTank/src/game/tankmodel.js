// The player's visual: PL_TANK split into a sprung body and planted running gear, plus the upgrade kit,
// rolling wheels, crawling track links and the cargo bay. Used by the game and by the shop preview.
import * as THREE from 'three';
import { buildAsset } from '../registry.js';
import { compact } from './meshutil.js';
import { buildKit, muzzleExtension, goldMaterial } from './tankkit.js';

const WHEEL = /^PL_(roadwheel|idler|sprocket)_[LR](_\d)?$/;
const WHEEL_R = { roadwheel: 0.28, idler: 0.235, sprocket: 0.22 };
const SUSP_Y = 0.7;

export function createTankModel() {
  const model = buildAsset('PL_TANK');
  const susp = new THREE.Group(); susp.name = 'PL_suspension'; susp.position.y = SUSP_Y;
  const trackNodes = ['L', 'R'].map(s => model.getObjectByName(`PL_track_${s}`));
  for (const child of [...model.children]) {
    model.remove(child);
    if (trackNodes.includes(child)) continue;
    child.position.y -= SUSP_Y; susp.add(child);
  }
  model.add(susp);
  model.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  compact(model, ['PL_suspension', 'PL_turret', 'PL_barrel_L', 'PL_barrel_R']);

  // running gear stays individual so that it can move
  const sides = trackNodes.map((track, i) => {
    model.add(track);
    const side = i ? 'R' : 'L';
    track.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    const wheels = track.children.filter(o => WHEEL.test(o.name)).map(node => {
      compact(node);
      return { node, r: WHEEL_R[node.name.split('_')[1]], y: node.position.y, road: node.name.includes('roadwheel') };
    });
    const links = track.getObjectByName(`PL_track_links_${side}`);
    const base = [];
    let low = 0;
    for (let k = 0; k < links.count; k++) {
      const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      links.getMatrixAt(k, m); m.decompose(p, q, s); base.push({ p, q });
      if (p.y < base[low].p.y) low = k;
    }
    const next = base[(low + 1) % base.length].p;
    const spacing = base[low].p.distanceTo(next), dir = Math.sign(next.z - base[low].p.z) || 1;
    links.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return { track, wheels, links, base, spacing, dir, dist: 0 };
  });

  const turret = model.getObjectByName('PL_turret');
  const barrels = [model.getObjectByName('PL_barrel_L'), model.getObjectByName('PL_barrel_R')];
  const hullMount = new THREE.Group(); hullMount.position.y = -SUSP_Y; susp.add(hullMount);

  // gold bars stacked on the rear deck / basket, showing how full the hold is
  const INGOTS = 16;
  const ingots = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.13, 0.16), goldMaterial(), INGOTS);
  const mx = new THREE.Matrix4(), rot = new THREE.Matrix4();
  for (let i = 0; i < INGOTS; i++) {
    const layer = Math.floor(i / 8), col = i % 4, row = Math.floor(i / 4) % 2;
    mx.makeTranslation((col - 1.5) * 0.34, layer * 0.14, row * 0.19).multiply(rot.makeRotationY(((i * 37) % 7 - 3) * 0.05));
    ingots.setMatrixAt(i, mx);
  }
  ingots.count = 0; ingots.castShadow = true; ingots.frustumCulled = false;
  hullMount.add(ingots);

  const out = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  let kit = null;
  const view = {
    model, susp, suspY: SUSP_Y, turret, barrels, sides, anim: {}, muzzle: 3.1, levels: null,

    setLevels(levels, highlight = null) {
      kit?.dispose();
      kit = buildKit({ hull: hullMount, turret, barrelL: barrels[0], barrelR: barrels[1] }, levels, highlight);
      view.anim = kit.anim;
      view.levels = { ...levels };
      const gun = highlight?.id === 'barrels' ? highlight.level : levels.barrels;
      view.muzzle = 3.1 + muzzleExtension(gun);
      const twin = gun >= 3;
      barrels[0].position.x = twin ? -0.35 : 0;
      barrels[1].position.x = 0.35;
      barrels[1].visible = twin;
      // the bay moves back once a basket exists
      ingots.position.set(0, levels.cargo >= 1 ? 0.97 : 1.44, levels.cargo >= 1 ? 2.22 : 1.3);
    },

    setCargo(frac) { ingots.count = frac <= 0 ? 0 : Math.max(1, Math.min(INGOTS, Math.round(frac * INGOTS))); },

    /** advance one track by `d` metres (positive = tank moving forward on that side) */
    roll(i, d) {
      const s = sides[i];
      if (!d) return;
      s.dist += d;
      for (const w of s.wheels) w.node.rotation.x -= d / w.r;
      const f = (((s.dist * s.dir) / s.spacing) % 1 + 1) % 1, n = s.base.length;
      for (let k = 0; k < n; k++) {
        const a = s.base[k], b = s.base[(k + 1) % n];
        pos.lerpVectors(a.p, b.p, f); quat.slerpQuaternions(a.q, b.q, f);
        s.links.setMatrixAt(k, out.compose(pos, quat, one));
      }
      s.links.instanceMatrix.needsUpdate = true;
    },
  };
  return view;
}
