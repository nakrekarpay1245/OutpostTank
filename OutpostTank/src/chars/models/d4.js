// EN-D4-ROK-01 rocket tank. 1 unit = 1 m, forward = -Z, chassis centred on origin.
import * as THREE from 'three';
import { group, mesh, lobe, instanced, matrix, rbox, lathe, forwardLathe, xslab, cyl, torus, lensCap, makeTrack, wheelGeometry } from '../geo.js';
import { paint, plain, steel, rubber, eye, stripes, rivet, panel, bore } from '../textures.js';

const BODY = '#4B5560', ORANGE = '#D08A2E', BLACK = '#1F1F1F', RED = '#B0362D', TIP = '#7A2B24';

export function build() {
  const root = group('D4');
  const hull = paint('d4_hull', { base: BODY, size: 1024, rust: 34 });
  const faceFront = paint('d4_face', {
    base: '#56616c', rust: 10,
    draw: (ctx, s) => {
      // smile line (canvas is stretched 0.7 x 0.4 across the panel)
      ctx.strokeStyle = '#161a1f'; ctx.lineWidth = 17; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(s * 0.34, s * 0.69); ctx.quadraticCurveTo(s * 0.37, s * 0.79, s * 0.43, s * 0.8);
      ctx.lineTo(s * 0.57, s * 0.8); ctx.quadraticCurveTo(s * 0.63, s * 0.79, s * 0.66, s * 0.69); ctx.stroke();
    },
  });
  const faceSide = paint('d4_face_side', { base: '#56616c', rivets: false });
  const fender = paint('d4_fender', {
    base: BODY, size: 1024, border: false, rivets: false, rust: 24,
    draw: (ctx, s) => {
      stripes(ctx, 0, 0, s * 0.1, s, ORANGE, BLACK, 72);
      stripes(ctx, s * 0.92, 0, s * 0.08, s, ORANGE, BLACK, 72);
      for (const x of [0.16, 0.4, 0.62, 0.84]) { ctx.fillStyle = 'rgba(15,18,22,0.6)'; ctx.fillRect(s * x, 0, 8, s); rivet(ctx, s * x + 28, s * 0.2, 12); rivet(ctx, s * x + 28, s * 0.8, 12); }
    },
  });
  const hazard = paint('d4_hazard', { base: BODY, rivets: false, rust: 4, draw: (ctx, s) => { stripes(ctx, s * 0.12, s * 0.12, s * 0.76, s * 0.76, ORANGE, BLACK, 72); panel(ctx, s * 0.12, s * 0.12, s * 0.76, s * 0.76, 20, 18); } });
  const box = paint('d4_box', { base: '#515b66', rust: 10 });
  const dark = steel('d4_dark', '#343a42');
  const metal = steel('d4_metal', '#606973');
  const red = plain('d4_red', RED, { rust: 5, rustColor: '#5e241c', draw: (ctx, s) => { ctx.fillStyle = TIP; ctx.fillRect(0, s * 0.16, s, s * 0.06); ctx.fillStyle = '#2b100d'; ctx.fillRect(0, s * 0.9, s, s * 0.1); } });
  const tip = plain('d4_tip', TIP, { rust: 3 });
  const lamp = eye('d4_lamp', { rim: '#20242a', iris: '#F2E9C8', edge: '#8d866b' });
  const belt = rubber('d4_belt', '#2B2C2E', '#474a4f');
  const link = plain('d4_link', '#3d3f43', { metal: 0.1, rough: 0.84 });
  const wheel = steel('d4_wheel', '#5d656e', {
    draw: (ctx, s) => {
      ctx.strokeStyle = 'rgba(14,17,21,0.85)'; ctx.lineWidth = 26;
      for (const r of [0.35, 0.15]) { ctx.beginPath(); ctx.arc(s / 2, s / 2, s * r, 0, 7); ctx.stroke(); }
      for (let i = 0; i < 6; i++) rivet(ctx, s / 2 + Math.cos(i * 1.047) * s * 0.25, s / 2 + Math.sin(i * 1.047) * s * 0.25, 18);
    },
  });

  // ---------------- hull ----------------
  mesh('D4_hull', rbox(1.0, 0.6, 1.5, 0.12, 1), hull, root, [0, 0.65, 0]);
  mesh('D4_belly', xslab([[-0.95, 0.33], [-0.66, 0.55], [0.8, 0.55], [0.95, 0.33], [0.7, 0.22], [-0.7, 0.22]], 0.94, 0.04), hull, root);
  mesh('D4_face', rbox(0.72, 0.42, 0.09, 0.035, 1), [faceSide, faceSide, faceSide, faceSide, faceSide, faceFront], root, [0, 0.68, -0.775]);
  for (const [s, x] of [['L', -0.18], ['R', 0.18]]) {
    mesh(`D4_lamp_rim_${s}`, torus(0.085, 0.022, 4, 10), dark, root, [x, 0.74, -0.83]);
    mesh(`D4_lamp_${s}`, lensCap(0.08, 0.032, 14, 2), lamp, root, [x, 0.74, -0.822]);
  }
  mesh('D4_back_door', rbox(0.4, 0.36, 0.06, 0.025), box, root, [0.2, 0.64, 0.765]);
  mesh('D4_back_box', rbox(0.18, 0.15, 0.08, 0.03), box, root, [-0.27, 0.8, 0.765]);
  mesh('D4_back_latch', rbox(0.08, 0.12, 0.06, 0.022), metal, root, [-0.27, 0.48, 0.765]);
  [0.54, 0.74].forEach((y, i) => mesh(`D4_back_hinge_${i + 1}`, cyl(0.026, 0.1, 'y', 6), metal, root, [0.4, y, 0.795]));

  // ---------------- fenders and tracks ----------------
  for (const [s, sx] of [['L', -1], ['R', 1]]) {
    const geo = xslab([[-1.09, 0.39], [-1.02, 0.5], [-0.82, 0.61], [0.82, 0.61], [1.02, 0.5], [1.09, 0.39], [0.93, 0.38], [-0.93, 0.38]], 0.32, 0.035);
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const across = sx * p.getX(i) + 0.16;
      uv.setXY(i, (p.getZ(i) + 1.09) / 2.18, Math.abs(n.getX(i)) > 0.7 ? p.getY(i) * 2 : across * 3);
    }
    mesh(`D4_fender_${s}`, geo, fender, root, [sx * 0.64, 0, 0]);
    mesh(`D4_side_skirt_${s}`, rbox(0.06, 0.24, 0.66, 0.025), box, root, [sx * 0.795, 0.43, 0]);
    mesh(`D4_hazard_plate_${s}`, rbox(0.04, 0.22, 0.26, 0.015), hazard, root, [sx * 0.503, 0.76, 0.4]);
    mesh(`D4_hull_hatch_${s}`, rbox(0.04, 0.3, 0.34, 0.015), box, root, [sx * 0.503, 0.66, -0.3]);

    const t = group(`D4_track_${s}`, root, [sx * 0.64, 0.195, 0]);
    makeTrack({
      prefix: 'D4_track', side: s, parent: t, originY: 0.195, width: 0.29, samples: 11, pads: 22, padDepth: 0.042, thick: 0.038,
      circles: [[-0.89, 0.195, 0.195], [0.89, 0.195, 0.195]], beltMat: belt, padMat: link,
    });
    const wg = wheelGeometry(0.15, 0.17, sx, 14);
    [[1, -0.89], [2, 0.4]].forEach(([i, z]) => {
      const w = group(`D4_roadwheel_${s}_${i}`, t, [sx * 0.045, 0, z]);
      mesh(`D4_roadwheel_${s}_${i}_disc`, wg, wheel, w);
    });
    [[1, -0.33], [2, 0.01]].forEach(([i, z]) => {
      const w = group(`D4_roller_${s}_${i}`, t, [sx * 0.045, -0.065, z]);
      mesh(`D4_roller_${s}_${i}_disc`, cyl(0.085, 0.15, 'x', 6), wheel, w);
    });
    const spr = group(`D4_sprocket_${s}`, t, [sx * 0.045, 0, 0.89]);
    mesh(`D4_sprocket_${s}_ring`, wheelGeometry(0.13, 0.17, sx, 12), wheel, spr);
    instanced(`D4_sprocket_${s}_teeth`, lobe(0.055, 0.055, 0.055), dark, spr, Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2;
      return matrix([0, Math.cos(a) * 0.132, Math.sin(a) * 0.132], [a, 0, 0]);
    }));
  }

  // ---------------- rocket pod ----------------
  const pod = group('D4_rocket_pod', root, [0, 0.95, 0]);
  mesh('D4_pod_base', lathe([[0, 0], [0.27, 0], [0.3, 0.025], [0.3, 0.055], [0.27, 0.08], [0, 0.08]], 12), dark, pod, [0, -0.01, 0.1]);
  mesh('D4_pod_mount', rbox(0.3, 0.16, 0.3, 0.045, 1), box, pod, [0, 0.11, 0.14]);
  mesh('D4_pod_bar', rbox(0.86, 0.07, 0.17, 0.025), metal, pod, [0, 0.17, 0.14]);
  for (const [s, sx] of [['L', -1], ['R', 1]]) mesh(`D4_pod_bracket_${s}`, rbox(0.055, 0.19, 0.15, 0.02), metal, pod, [sx * 0.41, 0.26, 0.14]);

  const tube = forwardLathe([[0.085, -0.34], [0.132, -0.35], [0.122, -0.28], [0.122, 0.3], [0.132, 0.33], [0.1, 0.37]], 14);
  const nose = forwardLathe([[0.1, 0.355], [0.108, 0.39], [0.03, 0.505], [0, 0.52]], 14);
  const hole = new THREE.CircleGeometry(0.09, 14);
  for (let i = 1; i <= 3; i++) {
    const r = group(`D4_rocket_${i}`, pod, [(i - 2) * 0.25, 0.32, 0.1]);
    mesh(`D4_rocket_${i}_tube`, tube, red, r);
    mesh(`D4_rocket_${i}_nose`, nose, tip, r);
    mesh(`D4_rocket_${i}_bore`, hole, bore(), r, [0, 0, 0.342]);
  }
  return root;
}
