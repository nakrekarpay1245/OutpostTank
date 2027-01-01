// EN-D2-BOX-01 box gun robot. 1 unit = 1 m, forward = -Z, body centred on origin.
import * as THREE from 'three';
import { group, mesh, instanced, matrix, rbox, lathe, forwardLathe, prism, cyl, sphere, torus, lensCap, limb, wheelGeometry } from '../geo.js';
import { paint, plain, steel, eye, rivet, panel, bore } from '../textures.js';

const BLUE = '#466083', PANEL = '#374B6B', ORANGE = '#DB7A2C', CREAM = '#EBE0BC', TRIM = '#737D8A';

export function build() {
  const root = group('D2');
  const o = { tone: PANEL };
  const body = paint('d2_body', { base: BLUE, ...o, size: 1024, rivets: false, rust: 26 });
  const front = paint('d2_front', { base: PANEL, draw: (ctx, s) => { ctx.fillStyle = 'rgba(10,14,24,0.5)'; ctx.fillRect(0, s * 0.63, s, 7); } });
  const back = paint('d2_backpanel', { base: '#4A6084', rust: 8 });
  const orange = paint('d2_orange', {
    base: ORANGE, rivets: false, rust: 16,
    draw: (ctx, s) => { for (const x of [0.11, 0.89]) for (const y of [0.11, 0.89]) rivet(ctx, s * x, s * y, 22); },
  });
  const cream = paint('d2_cream', { base: CREAM, tone: '#cdbf98', rivets: false, rust: 6 });
  const trim = steel('d2_trim', TRIM, { draw: (ctx, s) => { rivet(ctx, s / 2, s / 2, 42); panel(ctx, 40, 40, s - 80, s - 80, 40, 12); } });
  const metal = steel('d2_metal', TRIM);
  const dark = steel('d2_dark', '#3A3F44');
  const armM = steel('d2_arm', '#55688A');
  const ammo = paint('d2_ammo', { base: '#636b78', tone: PANEL, rust: 10 });
  const tyre = plain('d2_tyre', '#3A3F44', { metal: 0.1, rough: 0.84 });
  const hub = steel('d2_hub', '#4d535b', {
    draw: (ctx, s) => {
      ctx.strokeStyle = 'rgba(12,14,18,0.85)'; ctx.lineWidth = 28;
      for (const r of [0.33, 0.14]) { ctx.beginPath(); ctx.arc(s / 2, s / 2, s * r, 0, 7); ctx.stroke(); }
    },
  });
  const lens = eye('d2_lens', { rim: '#1b1f24', iris: '#2c3a38', edge: '#101615', pupil: '#14201e' });

  // ---------------- body ----------------
  mesh('D2_body', rbox(0.9, 0.9, 0.8, 0.14, 2), body, root, [0, 0.97, 0]);
  const rect = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  const capGeo = prism(rect(0.76, 0.66), [[0.03, 1.405], [0, 1.43], [0, 1.47], [0.085, 1.545], [0.12, 1.56]], { corner: 0.09 });
  mesh('D2_top_cap', capGeo, [cream, cream], root);

  mesh('D2_roof_hatch', rbox(0.34, 0.05, 0.3, 0.02), orange, root, [0, 1.575, 0.04]);
  mesh('D2_roof_handle', rbox(0.16, 0.035, 0.035, 0.012), dark, root, [0, 1.615, 0.04]);
  for (let i = 0; i < 3; i++) mesh(`D2_roof_slot_${i + 1}`, rbox(0.3, 0.014, 0.035, 0.006), dark, root, [0, 1.562, 0.22 + i * 0.065]);
  mesh('D2_antenna', cyl(0.016, 0.22, 'y', 5), dark, root, [-0.24, 1.66, 0.2]);
  mesh('D2_antenna_tip', sphere(0.045, 8, 6), orange, root, [-0.24, 1.78, 0.2]);

  const cm = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) cm.push(matrix([x * 0.357, 0.97 + y * 0.357, z * 0.325]));
  instanced('D2_corners', rbox(0.19, 0.19, 0.17, 0.055), trim, root, cm);

  mesh('D2_front_plate', rbox(0.62, 0.64, 0.05, 0.02), front, root, [0, 0.98, -0.39]);
  const ey = group('D2_front_eye', root, [0, 1.02, -0.42]);
  mesh('D2_eye_housing', cyl(0.19, 0.07, 'z', 14, 0.02), dark, ey, [0, 0, -0.005]);
  mesh('D2_eye_rim', torus(0.16, 0.036, 5, 14), metal, ey, [0, 0, -0.045]);
  mesh('D2_eye_lens', lensCap(0.132, 0.06, 16, 3), lens, ey, [0, 0, -0.035]);
  mesh('D2_back_panel', rbox(0.42, 0.42, 0.07, 0.03), back, root, [0, 0.99, 0.405]);
  mesh('D2_side_panel_L', rbox(0.06, 0.66, 0.54, 0.028), orange, root, [-0.453, 0.97, 0]);
  mesh('D2_side_panel_R', rbox(0.06, 0.66, 0.54, 0.028), orange, root, [0.453, 0.97, 0]);
  mesh('D2_shoulder_mount_L', cyl(0.13, 0.04, 'x', 10), dark, root, [-0.478, 0.95, 0]);

  // ---------------- ammo box (right, +X) ----------------
  const box = group('D2_ammo_box', root, [0.508, 1.09, 0]);
  mesh('D2_ammo_case', rbox(0.11, 0.27, 0.36, 0.03), ammo, box);
  const lidGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.36, 8, 1, false, -Math.PI / 2, Math.PI);
  lidGeo.rotateX(-Math.PI / 2);
  mesh('D2_ammo_lid', lidGeo, ammo, box, [0, 0.135, 0]);
  mesh('D2_ammo_lid_band', rbox(0.12, 0.035, 0.37, 0.012), metal, box, [0, 0.13, 0]);
  for (const [i, z] of [[1, -0.09], [2, 0.09]]) mesh(`D2_ammo_latch_${i}`, rbox(0.035, 0.09, 0.055, 0.016), metal, box, [0.044, 0.08, z]);

  // ---------------- hips, legs, wheels ----------------
  mesh('D2_waist', lathe([[0.17, 0.39], [0.19, 0.42], [0.14, 0.455], [0.19, 0.49], [0.19, 0.53]], 14), dark, root);
  mesh('D2_pelvis', rbox(0.38, 0.17, 0.3, 0.035), ammo, root, [0, 0.31, 0.04]);
  mesh('D2_pelvis_plate', rbox(0.2, 0.08, 0.03, 0.012), metal, root, [0, 0.31, -0.12]);
  mesh('D2_axle', cyl(0.045, 0.66, 'x', 8), metal, root, [0, 0.2, 0.1]);
  for (const [s, sx] of [['L', -1], ['R', 1]]) {
    limb(`D2_leg_${s}`, [sx * 0.23, 0.55, 0.03], [sx * 0.23, 0.2, 0.1], 0.1, 0.11, armM, root);
    const w = group(`D2_wheel_${s}`, root, [sx * 0.36, 0.2, 0.1]);
    const tg = lathe([[0.12, -0.08], [0.17, -0.08], [0.2, -0.05], [0.2, 0.05], [0.17, 0.08], [0.12, 0.08]], 12).rotateZ(Math.PI / 2);
    mesh(`D2_wheel_${s}_tyre`, tg, tyre, w);
    mesh(`D2_wheel_${s}_hub`, wheelGeometry(0.14, 0.15, sx, 14), hub, w);
  }

  // ---------------- gun arm (right, +X) ----------------
  const gunArm = group('D2_gun_arm', root, [0.5, 0.95, 0]);
  mesh('D2_gun_shoulder', cyl(0.085, 0.09, 'x', 10), armM, gunArm, [-0.005, -0.02, 0]);
  mesh('D2_gun_shoulder_bolt', cyl(0.045, 0.03, 'x', 8), metal, gunArm, [0.045, -0.02, 0]);
  limb('D2_gun_upperarm', [0, -0.05, 0], [0, -0.23, 0.02], 0.08, 0.085, armM, gunArm);
  mesh('D2_gun_elbow', sphere(0.062, 8, 6), dark, gunArm, [0, -0.25, 0.02]);
  const fore = group('D2_gun_forearm', gunArm, [0, -0.25, 0.02]);
  limb('D2_gun_forearm_bar', [0, -0.02, -0.01], [-0.01, -0.19, -0.13], 0.1, 0.11, metal, fore);
  const gun = group('D2_gun', fore, [-0.045, -0.23, -0.2]);
  mesh('D2_gun_mount', rbox(0.2, 0.2, 0.2, 0.04), ammo, gun, [0, 0, 0.05]);
  mesh('D2_gun_barrel', forwardLathe([[0, -0.02], [0.115, 0], [0.095, 0.06], [0.095, 0.2], [0.12, 0.23], [0.12, 0.4], [0.1, 0.43], [0.072, 0.41]], 14), metal, gun);
  mesh('D2_gun_bore', new THREE.CircleGeometry(0.072, 14).rotateY(Math.PI), bore(), gun, [0, 0, -0.405]);
  mesh('D2_gun_rear', cyl(0.085, 0.12, 'z', 10), dark, gun, [0, 0, 0.19]);

  // ---------------- stub arm (left, -X) ----------------
  const stub = group('D2_stub_arm', root, [-0.5, 0.95, 0]);
  mesh('D2_stub_shoulder', cyl(0.1, 0.09, 'x', 10), armM, stub, [-0.015, 0, 0]);
  limb('D2_stub_upperarm', [-0.02, -0.05, 0], [-0.005, -0.24, 0.02], 0.075, 0.085, armM, stub);
  mesh('D2_stub_elbow', sphere(0.058, 8, 6), metal, stub, [-0.005, -0.26, 0.02]);
  limb('D2_stub_forearm', [-0.005, -0.27, 0.01], [-0.005, -0.47, -0.08], 0.125, 0.125, armM, stub);
  mesh('D2_stub_wrist', sphere(0.05, 8, 6), dark, stub, [-0.005, -0.5, -0.095]);
  for (const [i, d] of [[1, -1], [2, 1]]) {
    limb(`D2_hand_finger_${i}`, [-0.005 + d * 0.026, -0.52, -0.1], [-0.005 + d * 0.042, -0.59, -0.12], 0.034, 0.065, metal, stub);
    limb(`D2_hand_tip_${i}`, [-0.005 + d * 0.042, -0.585, -0.12], [-0.005 + d * 0.014, -0.635, -0.13], 0.03, 0.055, metal, stub);
  }
  return root;
}
