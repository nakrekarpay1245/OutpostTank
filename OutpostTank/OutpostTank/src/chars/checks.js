// Acceptance checks: required names, size, ground contact, triangle budget, emissive.
import * as THREE from 'three';

const sides = (fn) => ['L', 'R'].flatMap(fn);
const nums = (n) => Array.from({ length: n }, (_, i) => i + 1);

export const SPECS = {
  PL_TANK: {
    size: [3.0, 2.0, 5.3], budget: 6000,
    required: ['PL_hull', 'PL_hull_front_glacis', 'PL_engine_grille', 'PL_turret', 'PL_tow_hook', 'PL_hatch_front_right', 'PL_hatch_front_left',
      ...sides((s) => [`PL_skirt_${s}`, `PL_barrel_${s}`, `PL_track_${s}`, `PL_sprocket_${s}`, `PL_idler_${s}`, ...nums(5).map((i) => `PL_roadwheel_${s}_${i}`)])],
  },
  D1: {
    size: [1.2, 1.5, 1.5], budget: 4000,
    required: ['D1_body', 'D1_lid', 'D1_eye_rig', 'D1_arm_saw', 'D1_saw', 'D1_arm_stub', 'D1_ring_bolt',
      ...sides((s) => [`D1_tread_base_${s}`, `D1_roadwheel_${s}_front`, `D1_roadwheel_${s}_back`])],
  },
  D2: {
    size: [1.1, 1.6, 1.1], budget: 3500,
    required: ['D2_body', 'D2_top_cap', 'D2_front_eye', 'D2_ammo_box', 'D2_gun_arm', 'D2_gun', 'D2_stub_arm',
      ...sides((s) => [`D2_side_panel_${s}`, `D2_wheel_${s}`, `D2_leg_${s}`])],
  },
  D3: {
    size: [1.8, 1.2, 2.5], budget: 4500,
    required: ['D3_underbody', 'D3_shell', 'D3_cannon', 'D3_leg_FL', 'D3_leg_FR', 'D3_leg_BL', 'D3_leg_BR', 'D3_head_pod', 'D3_plate_rim'],
  },
  D4: {
    size: [1.6, 1.4, 2.2], budget: 4000,
    required: ['D4_hull', 'D4_face', 'D4_rocket_pod', 'D4_rocket_1', 'D4_rocket_2', 'D4_rocket_3',
      ...sides((s) => [`D4_fender_${s}`, `D4_track_${s}`, `D4_roadwheel_${s}_1`, `D4_roadwheel_${s}_2`, `D4_sprocket_${s}`])],
  },
  BOSS: {
    size: [4.5, 3.5, 6.0], budget: 10000,
    required: ['BOSS_hull', 'BOSS_hull_dome', 'BOSS_front_plate', 'BOSS_eye', 'BOSS_turret', 'BOSS_banner_front_L', 'BOSS_banner_front_R',
      ...sides((s) => [`BOSS_side_plate_${s}`, `BOSS_spike_${s}`, `BOSS_banner_side_${s}`, `BOSS_cannon_${s}`, `BOSS_track_${s}`,
        `BOSS_sprocket_${s}`, `BOSS_idler_${s}`, `BOSS_exhaust_${s}`, ...nums(5).map((i) => `BOSS_roadwheel_${s}_${i}`)])],
  },
};

export function triangles(object) {
  let n = 0;
  object.traverse((m) => {
    if (!m.isMesh) return;
    const g = m.geometry;
    n += ((g.index ? g.index.count : g.attributes.position.count) / 3) * (m.isInstancedMesh ? m.count : 1);
  });
  return Math.round(n);
}

export function check(model) {
  const spec = SPECS[model.name];
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, true);
  const size = box.getSize(new THREE.Vector3()).toArray();
  const errors = [];
  const missing = spec.required.filter((n) => !model.getObjectByName(n));
  if (missing.length) errors.push(`missing names: ${missing.join(', ')}`);
  size.forEach((v, i) => {
    if (Math.abs(v / spec.size[i] - 1) > 0.05) errors.push(`${'WHL'[i]} = ${v.toFixed(2)} m, target ${spec.size[i]} m`);
  });
  if (Math.abs(box.min.y) > 0.012) errors.push(`lowest point y = ${box.min.y.toFixed(3)}`);
  const tris = triangles(model);
  if (tris > spec.budget) errors.push(`${tris} triangles exceeds ${spec.budget}`);
  model.traverse((m) => {
    if (!m.name) errors.push('unnamed object');
    if (m.isMesh) for (const mt of [m.material].flat()) if (mt.emissive.getHex() !== 0) errors.push(`emissive material on ${m.name}`);
  });
  return { size, tris, budget: spec.budget, box, errors };
}
