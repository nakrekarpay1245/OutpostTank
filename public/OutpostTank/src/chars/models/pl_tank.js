// PL-TANK-01 player tank. 1 unit = 1 m, forward = -Z, chassis centred on origin.
import * as THREE from 'three';
import { group, mesh, lobe, instanced, matrix, rbox, lathe, forwardLathe, prism, xslab, cyl, torus, makeTrack, wheelGeometry } from '../geo.js';
import { paint, plain, steel, rubber, stripes, grille, panel, rivet, bore } from '../textures.js';

const SAND = '#B09466', KHAKI = '#8F7E54', ORANGE = '#D4702C', DARK = '#343A3F', CREAM = '#D9C596';

export function build() {
  const root = group('PL_TANK');
  const orangeBand = (ctx, x, y, w, h) => { ctx.globalAlpha = 0.85; ctx.fillStyle = ORANGE; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1; };

  const armor = paint('pl_armor', { base: SAND, tone: KHAKI, size: 1024 });
  const glacisMat = paint('pl_glacis', {
    base: SAND, tone: KHAKI,
    draw: (ctx, s) => {
      ctx.save(); ctx.translate(s * 0.2, s / 2); ctx.rotate(0.35); orangeBand(ctx, -40, -s, 80, s * 2); ctx.restore();
      ctx.save(); ctx.translate(s * 0.82, s / 2); ctx.rotate(-0.35); orangeBand(ctx, -28, -s, 56, s * 2); ctx.restore();
    },
  });
  // skirt UV: u = front (0) to rear (1), v = unfolded top then outer side
  const skirtMat = paint('pl_skirt', {
    base: SAND, tone: KHAKI, size: 1024, border: false, rivets: false, rust: 22,
    draw: (ctx, s) => {
      orangeBand(ctx, 0, s * 0.42, s * 0.27, s * 0.3);
      orangeBand(ctx, s * 0.93, s * 0.42, s * 0.07, s * 0.3);
      for (let i = 0; i < 5; i++) {
        panel(ctx, i * s * 0.2 + 8, 12, s * 0.2 - 16, s - 24, 26, 8);
        for (const y of [44, s * 0.5, s - 44]) { rivet(ctx, i * s * 0.2 + 34, y, 11); rivet(ctx, (i + 1) * s * 0.2 - 34, y, 11); }
      }
    },
  });
  const turretSide = paint('pl_turret_side', {
    base: '#BEA474', tone: '#A38F62', size: 1024,
    draw: (ctx, s) => { orangeBand(ctx, 0, s * 0.52, s, s * 0.28); ctx.fillStyle = 'rgba(240,226,190,0.8)'; ctx.fillRect(0, s * 0.49, s, s * 0.025); },
  });
  const turretTop = paint('pl_turret_top', { base: CREAM, tone: '#C0AC7C', draw: (ctx, s) => orangeBand(ctx, s * 0.06, s * 0.66, s * 0.3, s * 0.08) });
  const small = paint('pl_small', { base: SAND, tone: KHAKI, size: 512, rust: 8 });
  const box = paint('pl_stowage', {
    base: '#A89269', tone: KHAKI,
    draw: (ctx, s) => { ctx.fillStyle = 'rgba(70,55,35,0.75)'; for (const x of [0.22, 0.7]) ctx.fillRect(s * x, 0, s * 0.08, s); },
  });
  const khaki = plain('pl_khaki', KHAKI);
  const dark = steel('pl_dark', DARK);
  const barrelMat = steel('pl_barrel', '#75694F', { metal: 0.3 });
  const brakeMat = steel('pl_brake', '#6B614C', {
    draw: (ctx, s) => { ctx.fillStyle = '#17140f'; for (const u of [0.25, 0.75]) ctx.fillRect(s * u - 34, s * 0.3, 68, s * 0.4); },
  });
  const wheelMat = paint('pl_wheel', {
    base: '#8F7A55', border: false, rivets: false, rust: 8,
    draw: (ctx, s) => {
      ctx.strokeStyle = 'rgba(40,30,18,0.75)'; ctx.lineWidth = 20;
      for (const r of [0.34, 0.16]) { ctx.beginPath(); ctx.arc(s / 2, s / 2, s * r, 0, 7); ctx.stroke(); }
      for (let i = 0; i < 6; i++) rivet(ctx, s / 2 + Math.cos(i * 1.047) * s * 0.24, s / 2 + Math.sin(i * 1.047) * s * 0.24, 17);
    },
  });
  const belt = rubber('pl_belt');
  const link = steel('pl_link', '#4A4E54', { metal: 0.3, rust: 10 });
  const grilleMat = paint('pl_grille', { base: '#77684A', rivets: false, draw: (ctx, s) => grille(ctx, s * 0.09, s * 0.09, s * 0.82, s * 0.82, 7) });
  const red = plain('pl_red', '#8E3B2A', { rust: 2 });

  // ---------------- hull ----------------
  mesh('PL_hull', rbox(2.3, 0.44, 3.5, 0.08, 2), armor, root, [0, 1.08, 0.24]);
  mesh('PL_hull_lower', rbox(1.82, 0.62, 3.6, 0.09, 1), armor, root, [0, 0.72, 0.18]);
  mesh('PL_hull_front_glacis', xslab([[-2.0, 0.76], [-1.98, 0.92], [-1.55, 1.3], [-1.38, 1.3], [-1.38, 0.66], [-1.82, 0.6]], 1.86, 0.05), glacisMat, root);
  for (const [s, x] of [['L', -0.55], ['R', 0.55]]) {
    mesh(`PL_glacis_lug_${s}`, torus(0.075, 0.024, 4, 8), dark, root, [x, 0.68, -1.97]);
    mesh(`PL_hull_visor_${s}`, rbox(0.34, 0.06, 0.15, 0.025), small, root, [x * 0.8, 1.11, -1.79], [0.72, 0, 0]);
    mesh(`PL_hull_visor_slit_${s}`, rbox(0.24, 0.035, 0.05, 0.012), dark, root, [x * 0.8, 1.13, -1.81], [0.72, 0, 0]);
  }
  const hooks = group('PL_tow_hook', root);
  [[-0.6, 0.6, -1.92], [0.6, 0.6, -1.92], [-0.55, 0.62, 2.04], [0.55, 0.62, 2.04]].forEach((p, i) =>
    mesh(`PL_tow_hook_${i + 1}`, torus(0.075, 0.022, 4, 8), dark, hooks, p));

  mesh('PL_engine_deck', rbox(1.9, 0.08, 0.95, 0.03), small, root, [0, 1.31, 1.42]);
  for (const [s, x] of [['L', -0.66], ['R', 0.66]])
    mesh(`PL_deck_grille_${s}`, rbox(0.42, 0.05, 0.62, 0.02), grilleMat, root, [x, 1.365, 1.48]);
  mesh('PL_engine_grille', rbox(0.7, 0.42, 0.08, 0.03), grilleMat, root, [0, 1.0, 2.0]);
  for (const [s, x] of [['L', -0.62], ['R', 0.62]]) {
    mesh(`PL_exhaust_${s}`, cyl(0.11, 0.46, 'y', 8, 0.04), khaki, root, [x, 1.1, 2.08]);
    mesh(`PL_exhaust_cap_${s}`, cyl(0.075, 0.09, 'y', 6), dark, root, [x, 1.36, 2.08]);
  }
  [['PL_hatch_front_right', 0.72, -1.22], ['PL_hatch_front_left', -0.72, -1.22]].forEach(([n, x, z]) =>
    mesh(n, lathe([[0.2, 0], [0.2, 0.035], [0.15, 0.04], [0, 0.095]], 10), small, root, [x, 1.29, z]));

  // ---------------- deck furniture ----------------
  const lampGlass = plain('pl_lamp', '#F3E3AE', { rust: 0, scratches: 4, wear: false });
  const wood = plain('pl_wood', '#7A5634', { rust: 0, metal: 0 });
  for (const [s, sx] of [['L', -1], ['R', 1]]) {
    mesh(`PL_headlamp_${s}`, cyl(0.105, 0.14, 'z', 10, 0.03), dark, root, [sx * 0.8, 1.33, -1.4]);
    mesh(`PL_headlamp_lens_${s}`, cyl(0.07, 0.03, 'z', 10), lampGlass, root, [sx * 0.8, 1.33, -1.48]);
    mesh(`PL_deck_slot_${s}`, rbox(0.2, 0.025, 0.74, 0.01), dark, root, [sx * 0.24, 1.355, 1.44]);
    mesh(`PL_fender_trim_${s}`, rbox(0.05, 0.05, 3.25, 0.015), dark, root, [sx * 1.48, 1.04, 0.03]);
  }
  mesh('PL_shovel_handle', cyl(0.028, 0.78, 'z', 6), wood, root, [-1.36, 1.085, -0.72]);
  mesh('PL_shovel_blade', rbox(0.19, 0.035, 0.24, 0.012), dark, root, [-1.36, 1.085, -1.17]);
  mesh('PL_cable_coil', torus(0.15, 0.035, 5, 14).rotateX(Math.PI / 2), dark, root, [1.3, 1.09, -0.72]);
  mesh('PL_cable_coil_inner', torus(0.085, 0.032, 5, 12).rotateX(Math.PI / 2), dark, root, [1.3, 1.1, -0.72]);

  // ---------------- skirts and fenders ----------------
  for (const [s, sx] of [['L', -1], ['R', 1]]) {
    const geo = xslab([[-2.02, 0.74], [-1.93, 0.9], [-1.62, 1.04], [1.68, 1.04], [2.0, 0.88], [2.04, 0.74], [1.8, 0.71], [-1.8, 0.71]], 0.54, 0.04);
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const across = sx * p.getX(i) + 0.27;
      const v = Math.abs(n.getY(i)) > 0.6 ? across * 0.62 / 0.54 : 0.62 + (1.04 - p.getY(i));
      uv.setXY(i, (p.getZ(i) + 2.02) / 4.06, 1 - v);
    }
    mesh(`PL_skirt_${s}`, geo, skirtMat, root, [sx * 1.215, 0, 0]);
    [[1, 0.12, 0.62], [2, 0.98, 0.7]].forEach(([i, z, len]) =>
      mesh(`PL_stowage_${s}_${i}`, rbox(0.3, 0.16, len, 0.045), box, root, [sx * 1.3, 1.11, z]));
    mesh(`PL_fender_box_${s}`, rbox(0.34, 0.13, 0.36, 0.04), small, root, [sx * 1.24, 1.08, -1.45], [0.04, 0, 0]);
    mesh(`PL_taillamp_${s}`, rbox(0.11, 0.09, 0.07, 0.03), red, root, [sx * 1.25, 0.9, 2.03]);
  }

  // ---------------- tracks ----------------
  const Y = 0.35;
  for (const [s, sx] of [['L', -1], ['R', 1]]) {
    const track = group(`PL_track_${s}`, root, [sx * 1.2, Y, 0]);
    const zs = [-1.2, -0.6, 0, 0.6, 1.2];
    makeTrack({
      prefix: 'PL_track', side: s, parent: track, originY: Y, width: 0.55, samples: 12, pads: 28, padDepth: 0.05, thick: 0.05,
      circles: [...zs.map((z) => [z, Y, 0.35]), [-1.69, 0.42, 0.31], [1.69, 0.42, 0.31]], beltMat: belt, padMat: link,
    });
    const wg = wheelGeometry(0.28, 0.2, sx, 14);
    zs.forEach((z, i) => {
      const w = group(`PL_roadwheel_${s}_${i + 1}`, track, [sx * 0.13, 0, z]);
      mesh(`PL_roadwheel_${s}_${i + 1}_disc`, wg, wheelMat, w);
    });
    const idler = group(`PL_idler_${s}`, track, [sx * 0.13, 0.07, -1.69]);
    mesh(`PL_idler_${s}_ring`, wheelGeometry(0.235, 0.2, sx, 14), wheelMat, idler);
    const spr = group(`PL_sprocket_${s}`, track, [sx * 0.13, 0.07, 1.69]);
    mesh(`PL_sprocket_${s}_ring`, wheelGeometry(0.19, 0.2, sx, 14), wheelMat, spr);
    instanced(`PL_sprocket_${s}_teeth`, lobe(0.08, 0.085, 0.08), dark, spr,
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2;
        return matrix([sx * 0.07, Math.cos(a) * 0.2, Math.sin(a) * 0.2], [a, 0, 0]);
      }));
  }

  // ---------------- turret ----------------
  const turret = group('PL_turret', root, [0, 1.3, 0.2]);
  const oct = [[-0.46, -0.95], [0.46, -0.95], [0.88, -0.46], [0.88, 0.46], [0.54, 0.92], [-0.54, 0.92], [-0.88, 0.46], [-0.88, -0.46]];
  mesh('PL_turret_body', prism(oct, [[0.06, 0], [0, 0.05], [0, 0.3], [0.14, 0.55], [0.19, 0.59]], { corner: 0.07 }), [turretSide, turretTop], turret);
  mesh('PL_turret_roof', prism(oct.map(([x, z]) => [x * 0.7, z * 0.7]), [[0, 0.57], [0, 0.62], [0.04, 0.645]], { corner: 0.06 }), [turretTop, turretTop], turret);
  mesh('PL_turret_hatch', lathe([[0.29, 0], [0.29, 0.045], [0.25, 0.06], [0.18, 0.07], [0, 0.1]], 12), small, turret, [0.22, 0.63, 0.22]);
  mesh('PL_turret_hatch_knob', rbox(0.2, 0.035, 0.05, 0.015), dark, turret, [0.22, 0.732, 0.22]);
  mesh('PL_turret_hatch_small', lathe([[0.17, 0], [0.17, 0.035], [0.12, 0.055], [0, 0.065]], 14), small, turret, [-0.27, 0.63, 0.26]);
  mesh('PL_turret_sight', rbox(0.18, 0.1, 0.18, 0.03), khaki, turret, [-0.24, 0.67, -0.28]);
  mesh('PL_turret_ring', cyl(0.93, 0.09, 'y', 20, 0.02), dark, turret, [0, 0.0, 0]);
  const orange = plain('pl_emblem', ORANGE, { rust: 4 });
  for (const sx of [-1, 1]) mesh(`PL_turret_chevron_${sx > 0 ? 'R' : 'L'}`, rbox(0.38, 0.014, 0.11, 0.005), orange, turret, [sx * 0.15, 0.649, -0.47], [0, sx * -0.62, 0]);
  mesh('PL_periscope', rbox(0.3, 0.06, 0.07, 0.022), dark, turret, [-0.52, 0.655, -0.08], [0, 0.5, 0]);
  mesh('PL_turret_bustle', rbox(1.0, 0.36, 0.28, 0.06), small, turret, [0, 0.23, 0.98]);
  mesh('PL_turret_bustle_grille', rbox(0.66, 0.18, 0.05, 0.02), grilleMat, turret, [0, 0.23, 1.13]);
  mesh('PL_turret_mantlet', rbox(1.14, 0.5, 0.22, 0.06), small, turret, [0, 0.3, -0.96]);

  const sleeve = forwardLathe([[0, 0], [0.155, 0.01], [0.165, 0.05], [0.165, 0.62], [0.125, 0.68]], 12);
  const tube = forwardLathe([[0.125, 0.66], [0.125, 1.82], [0.11, 1.86]], 12);
  const brake = forwardLathe([[0.12, 1.84], [0.175, 1.88], [0.175, 2.16], [0.145, 2.2], [0.095, 2.19]], 12);
  const hole = new THREE.CircleGeometry(0.095, 14).rotateY(Math.PI);
  for (const [s, sx] of [['L', -1], ['R', 1]]) {
    const b = group(`PL_barrel_${s}`, turret, [sx * 0.35, 0.3, -1.05]);
    mesh(`PL_barrel_${s}_sleeve`, sleeve, barrelMat, b);
    mesh(`PL_barrel_${s}_tube`, tube, barrelMat, b);
    mesh(`PL_barrel_${s}_brake`, brake, brakeMat, b);
    mesh(`PL_barrel_${s}_bore`, hole, bore(), b, [0, 0, -2.155]);
  }
  return root;
}
