// EN-D1-SAW-01 saw robot. 1 unit = 1 m, forward = -Z, body centred on origin.
import * as THREE from 'three';
import { V, group, mesh, lobe, instanced, matrix, rbox, lathe, cyl, sphere, torus, lensCap, limb, makeTrack, wheelGeometry } from '../geo.js';
import { paint, plain, steel, rubber, eye, rivet, grille, roundRect } from '../textures.js';

const GREY = '#60707E', DARKER = '#46525E', RED = '#C9492F', RUST = '#8A5230';

export function build() {
  const root = group('D1');
  const o = { tone: DARKER, rustColor: RUST };
  const body = paint('d1_body', {
    base: GREY, ...o, size: 1024, border: false, rivets: false, rust: 46, scratches: 90,
    draw: (ctx, s, R) => {
      // red band painted at 55 % of body height, full circumference
      const y = s * (1 - 0.55), h = s * 0.19;
      ctx.fillStyle = RED; ctx.fillRect(0, y - h / 2, s, h);
      ctx.fillStyle = 'rgba(60,35,30,0.35)';
      for (let i = 0; i < 60; i++) ctx.fillRect(R() * s, y - h / 2 + R() * h, 4 + R() * 18, 3 + R() * 8);
      ctx.strokeStyle = 'rgba(20,20,22,0.35)'; ctx.lineWidth = 5;
      for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo((i + 0.5) * s / 8, 0); ctx.lineTo((i + 0.5) * s / 8, s); ctx.stroke(); }
      for (let i = 0; i < 16; i++) { rivet(ctx, i * s / 16 + 12, s * 0.09, 8); rivet(ctx, i * s / 16 + 12, s * 0.91, 8); }
    },
  });
  const lid = plain('d1_lid', '#768593', { ...o, rust: 30 });
  const metal = steel('d1_metal', '#5A636C', o);
  const darkM = steel('d1_dark', DARKER, o);
  const rim = steel('d1_rim', '#6B737A', { ...o, metal: 0.45 });
  const arm = steel('d1_arm', '#56606A', { ...o, rust: 10 });
  const bolt = steel('d1_bolt', '#6A7178', {
    draw: (ctx, s) => { ctx.strokeStyle = '#1d2023'; ctx.lineWidth = 46; ctx.beginPath(); ctx.moveTo(s * 0.28, s * 0.72); ctx.lineTo(s * 0.72, s * 0.28); ctx.stroke(); },
  });
  const belt = rubber('d1_belt', '#2B2C2E', '#45474a');
  const link = plain('d1_link', '#3a3b3d', { metal: 0, rough: 0.85, rust: 2 });
  const wheel = steel('d1_wheel', '#666D73', {
    draw: (ctx, s) => {
      ctx.strokeStyle = 'rgba(20,22,25,0.8)'; ctx.lineWidth = 30;
      for (const r of [0.34, 0.14]) { ctx.beginPath(); ctx.arc(s / 2, s / 2, s * r, 0, 7); ctx.stroke(); }
    },
  });
  const saw = steel('d1_sawsteel', '#A9A59B', {
    metal: 0.48, rust: 16,
    draw: (ctx, s) => { ctx.strokeStyle = 'rgba(30,28,26,0.6)'; ctx.lineWidth = 14; for (const r of [0.36, 0.24]) { ctx.beginPath(); ctx.arc(s / 2, s / 2, s * r, 0, 7); ctx.stroke(); } },
  });
  const lens = eye('d1_lens', { rim: '#2A2E33', iris: '#B9C4C9', edge: '#6d787e' });
  const vent = paint('d1_vent', { base: GREY, ...o, rivets: false, draw: (ctx, s) => grille(ctx, s * 0.14, s * 0.1, s * 0.72, s * 0.8, 6) });
  const hatch = paint('d1_box', { base: GREY, ...o, draw: (ctx, s) => { ctx.fillStyle = '#2b3036'; roundRect(ctx, s * 0.3, s * 0.4, s * 0.4, s * 0.2, 30); ctx.fill(); } });

  // ---------------- body ----------------
  mesh('D1_body', lathe([[0, 0.45], [0.35, 0.45], [0.405, 0.465], [0.44, 0.5], [0.45, 0.54], [0.45, 1.23], [0.44, 1.275], [0.4, 1.3], [0, 1.3]], 16, true), body, root);
  mesh('D1_lid', lathe([[0.43, 1.245], [0.47, 1.25], [0.485, 1.285], [0.47, 1.32], [0.43, 1.33], [0.42, 1.365], [0.36, 1.43], [0.25, 1.48], [0, 1.51]], 14), lid, root);

  const crown = plain('d1_crown', RED, { rust: 10 }), amber = plain('d1_amber', '#F2A532', { rust: 0, scratches: 5 });
  mesh('D1_crown_ring', torus(0.365, 0.036, 5, 20).rotateX(Math.PI / 2), crown, root, [0, 1.43, 0]);
  mesh('D1_crown_cap', lathe([[0.2, 1.485], [0.2, 1.52], [0.16, 1.535], [0, 1.54]], 14), crown, root);
  mesh('D1_beacon', lathe([[0.075, 1.53], [0.075, 1.575], [0.05, 1.615], [0, 1.63]], 10), amber, root);
  instanced('D1_lid_rivets', lobe(0.045, 0.035, 0.045), crown, root,
    Array.from({ length: 8 }, (_, i) => matrix([Math.cos(i * 0.785) * 0.47, 1.335, Math.sin(i * 0.785) * 0.47])));

  const rig = group('D1_eye_rig', root, [0, 0.93, -0.45]);
  mesh('D1_eye_mount', cyl(0.205, 0.12, 'z', 16, 0.025), darkM, rig, [0, 0, -0.015]);
  mesh('D1_eye_rim', torus(0.163, 0.035, 6, 14), rim, rig, [0, 0, -0.08]);
  mesh('D1_eye_lens', lensCap(0.14, 0.055, 16, 3), lens, rig, [0, 0, -0.076]);

  // back panel, vent and cable
  const onBody = (a, r) => [Math.sin(a) * r, 0, Math.cos(a) * r];
  const put = (name, geo, mat, a, y, r) => { const p = onBody(a, r); return mesh(name, geo, mat, root, [p[0], y, p[2]], [0, a, 0]); };
  put('D1_back_vent', rbox(0.15, 0.24, 0.06, 0.02), vent, 0.55, 1.11, 0.455);
  put('D1_back_box', rbox(0.18, 0.18, 0.08, 0.03), hatch, 0.32, 0.7, 0.465);
  const curve = new THREE.CatmullRomCurve3([V(0.24, 1.02, 0.4), V(0.35, 0.9, 0.39), V(0.31, 0.78, 0.43), V(0.2, 0.72, 0.48)]);
  mesh('D1_back_cable', new THREE.TubeGeometry(curve, 8, 0.022, 5), darkM, root);

  // ---------------- chassis and treads ----------------
  mesh('D1_chassis', rbox(0.56, 0.15, 0.4, 0.035), darkM, root, [0, 0.23, 0]);
  mesh('D1_axle_block', rbox(0.26, 0.13, 0.1, 0.025), metal, root, [0, 0.21, -0.22]);
  mesh('D1_waist', cyl(0.19, 0.22, 'y', 10, 0.03), metal, root, [0, 0.38, 0]);

  const bolts = [];
  for (const x of [-0.19, 0.19]) for (const y of [0.195, 0.265]) bolts.push(matrix([x, y, -0.202]));
  instanced('D1_ring_bolt', lobe(0.04, 0.03, 0.04).rotateX(-Math.PI / 2), rim, root, bolts);

  for (const [s, sx] of [['L', -1], ['R', 1]]) {
    const t = group(`D1_tread_base_${s}`, root, [sx * 0.42, 0.18, 0]);
    makeTrack({
      prefix: 'D1_tread', side: s, parent: t, originY: 0.18, width: 0.23, samples: 10, pads: 18, padDepth: 0.035, thick: 0.035,
      circles: [[-0.265, 0.17, 0.17], [0.265, 0.17, 0.17], [0, 0.27, 0.095]], beltMat: belt, padMat: link,
    });
    mesh(`D1_tread_plate_${s}`, rbox(0.15, 0.17, 0.36, 0.05), darkM, t, [0, 0.01, 0]);
    const wg = wheelGeometry(0.135, 0.11, sx, 14);
    for (const [n, z] of [['front', -0.265], ['back', 0.265]]) {
      const w = group(`D1_roadwheel_${s}_${n}`, t, [sx * 0.05, -0.01, z]);
      mesh(`D1_roadwheel_${s}_${n}_disc`, wg, wheel, w);
    }
    const top = group(`D1_topwheel_${s}`, t, [sx * 0.05, 0.085, 0]);
    mesh(`D1_topwheel_${s}_disc`, cyl(0.072, 0.11, 'x', 8), wheel, top);
  }

  // ---------------- saw arm (left, -X) ----------------
  const sawArm = group('D1_arm_saw', root, [-0.5, 0.85, 0]);
  mesh('D1_saw_shoulder', cyl(0.125, 0.11, 'x', 10), arm, sawArm, [-0.015, 0, 0]);
  mesh('D1_saw_shoulder_bolt', cyl(0.065, 0.04, 'x', 10), bolt, sawArm, [-0.075, 0, 0]);
  const elbow = [-0.05, -0.23, 0.07];
  limb('D1_saw_upperarm', [-0.025, -0.03, 0.01], elbow, 0.085, 0.095, arm, sawArm);
  mesh('D1_saw_elbow', sphere(0.08, 8, 6), darkM, sawArm, elbow);
  mesh('D1_saw_elbow_pin', cyl(0.045, 0.14, 'x', 8), rim, sawArm, elbow);
  const fore = group('D1_saw_forearm', sawArm, elbow);
  const axle = [0.02, -0.12, -0.78];
  const at = (t, dx = 0, dy = 0) => [axle[0] * t + dx, axle[1] * t + dy, axle[2] * t];
  const cuff = limb('D1_saw_forearm_cuff', at(0.05), at(0.42), 0.14, 0.14, arm, fore);
  cuff.name = 'D1_saw_forearm_cuff';
  limb('D1_saw_forearm_rail_top', at(0.35, -0.05, 0.04), at(1, -0.05, 0.02), 0.035, 0.05, metal, fore);
  limb('D1_saw_forearm_rail_bottom', at(0.35, -0.05, -0.04), at(1, -0.05, -0.02), 0.035, 0.05, metal, fore);

  const disc = group('D1_saw', fore, axle);
  disc.rotation.y = Math.PI / 2;
  const discGeo = cyl(0.245, 0.05, 'z', 16, 0.015);
  const p = discGeo.attributes.position, uv = discGeo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 0.5, 0.5 + p.getY(i) / 0.5);
  mesh('D1_saw_disc', discGeo, saw, disc);
  instanced('D1_saw_teeth', lobe(0.055, 0.085, 0.05), saw, disc, Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return matrix([Math.cos(a) * 0.252, Math.sin(a) * 0.252, 0], [0, 0, a - Math.PI / 2 + 0.3]);
  }));
  // local +Z of the saw group faces world +X, so the outward hub sits at -Z
  mesh('D1_saw_hub', cyl(0.075, 0.1, 'z', 12), rim, disc);
  mesh('D1_saw_hub_bolt', cyl(0.035, 0.03, 'z', 8), bolt, disc, [0, 0, -0.058]);

  // ---------------- stub arm (right, +X) ----------------
  const stub = group('D1_arm_stub', root, [0.5, 0.85, 0]);
  mesh('D1_stub_shoulder', cyl(0.115, 0.11, 'x', 10), arm, stub, [0.012, 0, 0]);
  mesh('D1_stub_shoulder_bolt', cyl(0.06, 0.04, 'x', 10), bolt, stub, [0.07, 0, 0]);
  limb('D1_stub_upperarm', [0.02, -0.04, 0], [0.035, -0.22, 0.03], 0.08, 0.085, arm, stub);
  mesh('D1_stub_elbow', sphere(0.07, 8, 6), darkM, stub, [0.035, -0.23, 0.03]);
  limb('D1_stub_forearm', [0.035, -0.23, 0.01], [0.035, -0.4, -0.12], 0.13, 0.13, arm, stub);
  mesh('D1_stub_wrist', sphere(0.055, 8, 6), darkM, stub, [0.035, -0.43, -0.145]);
  for (const [i, d] of [[1, -1], [2, 1]]) {
    limb(`D1_claw_finger_${i}`, [0.035 + d * 0.035, -0.45, -0.15], [0.035 + d * 0.062, -0.52, -0.18], 0.035, 0.065, metal, stub);
    limb(`D1_claw_tip_${i}`, [0.035 + d * 0.062, -0.515, -0.18], [0.035 + d * 0.02, -0.57, -0.2], 0.03, 0.055, metal, stub);
  }
  return root;
}
