// BOSS-TANK-01. 1 unit = 1 m, forward = -Z, chassis centred on origin.
import * as THREE from 'three';
import { V, group, mesh, lobe, instanced, matrix, rbox, lathe, forwardLathe, xslab, cyl, sphere, torus, lensCap, limb, makeTrack, wheelGeometry } from '../geo.js';
import { paint, plain, steel, eye, rivet, panel, grille, bore } from '../textures.js';

const BLACK = '#352F30', EDGE = '#6A605C', CRIMSON = '#9C2A26', BRIGHT = '#CC3B2E', BANNER = '#8E2424', SPIKE = '#CDBD95';

export function build() {
  const root = group('BOSS');
  const streaks = (n) => (ctx, s, R) => {
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i % 4 ? CRIMSON : BRIGHT; ctx.globalAlpha = 0.55 + R() * 0.3;
      const x = R() * s, y = R() * s * 0.8, w = 14 + R() * 60;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + R() * 24); ctx.lineTo(x + w * 0.7, y + 20 + R() * 90); ctx.lineTo(x + w * 0.45, y + 30); ctx.lineTo(x + 4, y + 25 + R() * 40); ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  const o = { base: '#685D55', tone: BLACK, light: EDGE, rustColor: '#5a3422', metal: 0.3 };
  const hull = paint('boss_hull', { ...o, size: 1024, rust: 40, draw: streaks(7) });
  const armor = paint('boss_armor', { ...o, base: '#7C6B5E', rust: 24, draw: streaks(2) });
  const domeMat = paint('boss_dome', {
    ...o, size: 1024, border: false, rivets: false, rust: 36,
    draw: (ctx, s, R) => {
      streaks(14)(ctx, s, R);
      ctx.fillStyle = 'rgba(8,8,10,0.7)';
      for (let i = 0; i < 8; i++) ctx.fillRect((i / 8) * s, 0, 8, s);
      ctx.fillRect(0, s * 0.72, s, 10);
      for (let i = 0; i < 32; i++) { rivet(ctx, (i + 0.5) * s / 32, s * 0.77, 10); rivet(ctx, (i + 0.5) * s / 32, s * 0.2, 8); }
    },
  });
  const side = paint('boss_side', {
    ...o, base: '#7A6A5C', size: 1024, rivets: false, rust: 36,
    draw: (ctx, s, R) => {
      streaks(4)(ctx, s, R);
      ctx.fillStyle = 'rgba(10,9,8,0.6)';
      for (const x of [0.27, 0.73]) ctx.fillRect(s * x, 0, 12, s);
      for (let i = 0; i < 12; i++) { rivet(ctx, s * (0.08 + i * 0.076), s * 0.12, 15); rivet(ctx, s * (0.08 + i * 0.076), s * 0.86, 15); }
    },
  });
  const metal = steel('boss_metal', '#73695E', { rust: 16, rustColor: '#5a3422' });
  const dark = steel('boss_dark', BLACK);
  const gun = steel('boss_gun', '#6A6468', { rust: 14, rustColor: '#5a3422' });
  const brakeMat = steel('boss_brake', '#8A6E45', { draw: (ctx, s) => { ctx.fillStyle = '#0c0b0b'; for (const u of [0.25, 0.75]) ctx.fillRect(s * u - 36, s * 0.28, 72, s * 0.42); } });
  const spikeMat = steel('boss_spike', SPIKE, { metal: 0.45, rust: 4 });
  const beltMat = steel('boss_belt', '#2c2a29', { metal: 0.25, rough: 0.8 });
  const linkMat = steel('boss_link', '#4b443d', { metal: 0.25, rough: 0.78, rust: 14 });
  const wheelMat = steel('boss_wheel', '#4c4741', {
    rust: 10,
    draw: (ctx, s) => {
      ctx.strokeStyle = 'rgba(10,9,8,0.85)'; ctx.lineWidth = 28;
      for (const r of [0.35, 0.16]) { ctx.beginPath(); ctx.arc(s / 2, s / 2, s * r, 0, 7); ctx.stroke(); }
      for (let i = 0; i < 6; i++) rivet(ctx, s / 2 + Math.cos(i * 1.047) * s * 0.25, s / 2 + Math.sin(i * 1.047) * s * 0.25, 18);
    },
  });
  const vent = paint('boss_vent', { ...o, rivets: true, draw: (ctx, s) => grille(ctx, s * 0.18, s * 0.5, s * 0.64, s * 0.38, 4) });
  const redEye = eye('boss_eye', { rim: '#2A2A2A', iris: '#B01E24', edge: '#5c0f13', pupil: '#190a0a' });
  const cloth = paint('boss_banner', {
    base: BANNER, tone: '#6C191B', light: '#B4423A', metal: 0, rough: 0.85, rust: 0, border: false, rivets: false, wear: false, scratches: 25, side: THREE.DoubleSide,
    draw: (ctx, s, R) => {
      for (let i = 0; i < 26; i++) { ctx.fillStyle = i % 2 ? 'rgba(30,6,6,0.4)' : 'rgba(95,60,35,0.3)'; ctx.beginPath(); ctx.ellipse(R() * s, R() * s, 8 + R() * 40, 10 + R() * 60, 0, 0, 7); ctx.fill(); }
      ctx.strokeStyle = 'rgba(25,4,4,0.85)'; ctx.lineCap = 'round';
      for (let i = 0; i < 9; i++) { const x = R() * s, y = s * (0.25 + R() * 0.7); ctx.lineWidth = 3 + R() * 9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (R() - 0.5) * 30, y + 30 + R() * 70); ctx.stroke(); }
      ctx.fillStyle = 'rgba(30,5,6,0.65)'; ctx.fillRect(0, s * 0.82, s, s * 0.18); ctx.fillRect(0, 0, s * 0.06, s); ctx.fillRect(s * 0.94, 0, s * 0.06, s);
      ctx.fillStyle = 'rgba(30,8,8,0.6)'; ctx.fillRect(0, s * 0.06, s, 10);
    },
  });

  // Hanging cloth: origin at the top edge, jagged hem, sine wave on Z.
  function banner(name, w, len, parent, pos, rotY, seed) {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    const teeth = [0.72, 0.9, 0.68, 1.0, 0.76, 0.95, 0.7, 0.86, 0.74];
    for (let i = 0; i < teeth.length; i++) {
      const x = w / 2 - (i / (teeth.length - 1)) * w;
      shape.lineTo(x * (i === 0 || i === teeth.length - 1 ? 0.9 : 1), -len * teeth[(i + seed) % teeth.length]);
    }
    shape.closePath();
    let g = new THREE.ShapeGeometry(shape).toNonIndexed();
    // one midpoint subdivision so the wave reads smoothly
    for (let pass = 0; pass < 2; pass++) {
      const s = g.attributes.position.array, out = [];
      for (let i = 0; i < s.length; i += 9) {
        const a = V(s[i], s[i + 1], 0), b = V(s[i + 3], s[i + 4], 0), c = V(s[i + 6], s[i + 7], 0);
        const ab = a.clone().lerp(b, 0.5), bc = b.clone().lerp(c, 0.5), ca = c.clone().lerp(a, 0.5);
        for (const v of [a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca]) out.push(v.x, v.y, 0);
      }
      g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    }
    const p = g.attributes.position, uv = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      uv.push(x / w + 0.5, 1 + y / len);
      p.setZ(i, Math.sin((x / w) * Math.PI * 3 + seed) * 0.022 * Math.min(1, -y / len * 2));
    }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const m = mesh(name, g, cloth, parent, pos, [0, rotY, 0]);
    m.rotation.order = 'YXZ';
    m.userData.wave = { w, len };
    return m;
  }

  // ---------------- hull ----------------
  mesh('BOSS_hull', rbox(3.2, 1.2, 4.6, 0.46, 2), hull, root, [0, 1.6, 0]);
  mesh('BOSS_belly', rbox(2.9, 0.65, 3.8, 0.14, 1), armor, root, [0, 0.85, 0]);
  const half = (ws = 20, hs = 7) => new THREE.SphereGeometry(1, ws, hs, 0, Math.PI * 2, 0, Math.PI / 2);
  mesh('BOSS_hull_dome', half().scale(1.45, 0.66, 1.05), domeMat, root, [0, 2.14, 1.18]);
  mesh('BOSS_hull_deck', lathe([[1.55, 0], [1.56, 0.08], [1.45, 0.2], [1.25, 0.29], [1.0, 0.33], [0, 0.33]], 20, true).scale(1, 1, 1.08), domeMat, root, [0, 2.08, -0.1]);

  mesh('BOSS_front_plate', rbox(1.95, 1.3, 0.28, 0.13, 1), armor, root, [0, 1.73, -2.34]);
  mesh('BOSS_eye_housing', forwardLathe([[0.62, 0], [0.63, 0.05], [0.56, 0.14], [0.47, 0.15], [0.42, 0.08]], 20), metal, root, [0, 1.77, -2.46]);
  mesh('BOSS_eye', lensCap(0.43, 0.055, 20, 3), redEye, root, [0, 1.77, -2.555]);
  const eb = [];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; eb.push(matrix([Math.cos(a) * 0.535, 1.77 + Math.sin(a) * 0.535, -2.605])); }
  instanced('BOSS_eye_bolts', lobe(0.09, 0.06, 0.09).rotateX(-Math.PI / 2), spikeMat, root, eb);

  for (const [s, sx] of [['L', -1], ['R', 1]]) {
    mesh(`BOSS_fender_${s}`, rbox(0.66, 0.16, 3.9, 0.05, 1), armor, root, [sx * 1.93, 1.18, 0]);
    mesh(`BOSS_side_plate_${s}`, xslab([[-2.18, 0.82], [-1.68, 1.42], [1.68, 1.42], [2.18, 0.82], [1.55, 0.5], [-1.55, 0.5]], 0.09, 0.028), side, root, [sx * 2.255, 0, 0]);
    mesh(`BOSS_fender_front_${s}`, rbox(0.56, 0.1, 0.62, 0.035), side, root, [sx * 1.98, 1.02, -2.02], [-0.72, 0, 0]);
    mesh(`BOSS_fender_rear_${s}`, rbox(0.56, 0.1, 0.62, 0.035), side, root, [sx * 1.98, 1.02, 2.02], [0.72, 0, 0]);

    // shoulder pad with 6 spikes
    const cx = sx * 1.5, cy = 1.78, cz = 0.05, R = V(0.46, 0.62, 1.02);
    const pad = half(18, 6).scale(R.y, R.x, R.z).rotateZ(-sx * Math.PI / 2);
    mesh(`BOSS_shoulder_${s}`, pad, domeMat, root, [cx, cy, cz]);
    mesh(`BOSS_shoulder_rim_${s}`, torus(1, 0.085, 5, 18).rotateY(Math.PI / 2).scale(1, R.y, R.z), metal, root, [cx + sx * 0.02, cy, cz]);
    const dirs = [[0.62, 0.78, 0], [0.64, 0.56, -0.54], [0.64, 0.56, 0.54], [0.66, 0.1, -0.74], [0.66, 0.1, 0.74], [0.9, 0.44, 0]];
    instanced(`BOSS_spike_${s}`, lathe([[0.14, 0], [0.13, 0.05], [0.028, 0.325], [0, 0.35]], 10), spikeMat, root,
      dirs.map((d) => {
        const u = V(...d).normalize();
        const at = V(cx + sx * u.x * R.x * 0.94, cy + u.y * R.y * 0.94, cz + u.z * R.z * 0.94);
        const n = V(sx * u.x / R.x, u.y / R.y, u.z / R.z).normalize().lerp(V(sx * u.x, u.y, u.z), 0.5).normalize();
        return matrix(at.toArray(), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n));
      }));

    // side banner with strap
    mesh(`BOSS_banner_strap_${s}`, rbox(0.42, 0.09, 1.0, 0.03), dark, root, [sx * 2.12, 1.74, 0.05]);
    banner(`BOSS_banner_side_${s}`, 0.95, 1.22, root, [sx * 2.335, 1.74, 0.05], sx * Math.PI / 2, s === 'L' ? 1 : 4);
  }

  // crimson war plates, brass bands and a bone crest so the silhouette reads from above
  const red = plain('boss_red', CRIMSON, { rust: 18, rustColor: '#5a2a1c', size: 512, draw: (ctx, s) => { panel(ctx, s * 0.08, s * 0.08, s * 0.84, s * 0.84, 40, 12); for (const x of [0.17, 0.83]) for (const y of [0.17, 0.83]) rivet(ctx, s * x, s * y, 18); } });
  const brass = steel('boss_brass', '#C09448', { rust: 8 });
  for (const [s, sx] of [['L', -1], ['R', 1]]) {
    mesh(`BOSS_war_plate_${s}`, rbox(0.52, 0.09, 1.25, 0.035, 1), red, root, [sx * 1.93, 1.29, -1.05]);
    mesh(`BOSS_war_plate_rear_${s}`, rbox(0.52, 0.09, 0.85, 0.035, 1), red, root, [sx * 1.93, 1.29, 1.35]);
    mesh(`BOSS_shoulder_band_${s}`, torus(1, 0.07, 5, 20).scale(0.46, 0.63, 1), brass, root, [sx * 1.5, 1.78, -0.28]);
    mesh(`BOSS_tusk_${s}`, lathe([[0.13, 0], [0.11, 0.18], [0.06, 0.44], [0, 0.62]], 8), spikeMat, root, [sx * 0.86, 1.18, -2.4], [-1.25, 0, sx * -0.22]);
  }
  instanced('BOSS_crest', lathe([[0.12, 0], [0.09, 0.08], [0, 0.34]], 8), spikeMat, root,
    [0.75, 1.18, 1.61, 2.0].map((z, i) => matrix([0, 2.14 + 0.66 * Math.sqrt(Math.max(0, 1 - ((z - 1.18) / 1.05) ** 2)) - 0.06, z], [0.25, 0, 0], [1, 1 - i * 0.09, 1])));
  mesh('BOSS_eye_brow', new THREE.TorusGeometry(0.6, 0.075, 5, 14, Math.PI), brass, root, [0, 1.77, -2.56]);

  // front and rear banners
  mesh('BOSS_banner_bar_front', cyl(0.045, 1.55, 'x', 10), metal, root, [0, 1.13, -2.51]);
  banner('BOSS_banner_front_L', 0.72, 1.02, root, [-0.34, 1.13, -2.55], Math.PI, 0);
  banner('BOSS_banner_front_R', 0.72, 0.96, root, [0.34, 1.13, -2.57], Math.PI, 3);
  mesh('BOSS_banner_bar_rear', cyl(0.045, 1.45, 'x', 10), metal, root, [0, 1.22, 2.36]);
  banner('BOSS_banner_rear', 1.3, 1.05, root, [0, 1.22, 2.42], 0, 2);

  // rear deck
  mesh('BOSS_rear_vent', rbox(1.0, 0.86, 0.3, 0.08, 1), vent, root, [0, 1.82, 2.27]);
  for (const [s, sx] of [['L', -1], ['R', 1]]) {
    mesh(`BOSS_exhaust_${s}`, lathe([[0.17, 0], [0.2, 0.05], [0.2, 0.58], [0.165, 0.63], [0.2, 0.68], [0.165, 0.73], [0.2, 0.78], [0.2, 0.98], [0.16, 1.02], [0.11, 0.97]], 14), metal, root, [sx * 0.76, 1.6, 2.28]);
    mesh(`BOSS_exhaust_hole_${s}`, new THREE.CircleGeometry(0.11, 14).rotateX(-Math.PI / 2), bore(), root, [sx * 0.76, 2.57, 2.28]);
  }

  // ---------------- tracks ----------------
  const Y = 0.6;
  for (const [s, sx] of [['L', -1], ['R', 1]]) {
    const t = group(`BOSS_track_${s}`, root, [sx * 2.0, Y, 0]);
    const zs = [-1.2, -0.6, 0, 0.6, 1.2];
    makeTrack({
      prefix: 'BOSS_track', side: s, parent: t, originY: Y, width: 0.56, samples: 16, pads: 38, padDepth: 0.09, thick: 0.07,
      circles: [...zs.map((z) => [z, 0.42, 0.42]), [-1.85, 0.66, 0.44], [1.85, 0.66, 0.44]], beltMat, padMat: linkMat,
    });
    const wg = wheelGeometry(0.29, 0.3, sx, 14);
    zs.forEach((z, i) => {
      const w = group(`BOSS_roadwheel_${s}_${i + 1}`, t, [sx * 0.08, 0.42 - Y, z]);
      mesh(`BOSS_roadwheel_${s}_${i + 1}_disc`, wg, wheelMat, w);
    });
    const idler = group(`BOSS_idler_${s}`, t, [sx * 0.1, 0.06, -1.85]);
    mesh(`BOSS_idler_${s}_ring`, wheelGeometry(0.32, 0.3, sx, 14), wheelMat, idler);
    const spr = group(`BOSS_sprocket_${s}`, t, [sx * 0.1, 0.06, 1.85]);
    mesh(`BOSS_sprocket_${s}_ring`, wheelGeometry(0.265, 0.3, sx, 14), wheelMat, spr);
    instanced(`BOSS_sprocket_${s}_teeth`, lobe(0.13, 0.11, 0.12), spikeMat, spr, Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return matrix([sx * 0.09, Math.cos(a) * 0.285, Math.sin(a) * 0.285], [a, 0, 0]);
    }));
  }

  // ---------------- turret ----------------
  const turret = group('BOSS_turret', root, [0, 2.2, 0.2]);
  mesh('BOSS_turret_ring', lathe([[0.9, 0.02], [1.02, 0.03], [1.06, 0.1], [1.0, 0.18], [0.86, 0.19]], 20), metal, turret);
  mesh('BOSS_turret_body', lathe([[0.9, 0], [0.9, 0.22], [0.86, 0.4], [0.76, 0.57], [0.6, 0.7], [0.4, 0.8], [0.2, 0.87], [0, 0.89]], 20, true), domeMat, turret);
  const tb = [];
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; tb.push(matrix([Math.sin(a) * 1.03, 0.14, Math.cos(a) * 1.03], [0, a, 0])); }
  instanced('BOSS_turret_bolts', lobe(0.1, 0.07, 0.1).rotateX(Math.PI / 2), spikeMat, turret, tb);
  mesh('BOSS_turret_mount_base', rbox(1.12, 0.26, 0.9, 0.07, 1), armor, turret, [0, 0.82, 0.02]);

  const barrel = forwardLathe([[0, 0], [0.25, 0.02], [0.25, 0.42], [0.2, 0.46], [0.2, 1.5], [0.245, 1.54], [0.245, 1.72], [0.19, 1.76], [0.19, 2.42]], 14);
  const brake = forwardLathe([[0.19, 2.34], [0.27, 2.36], [0.3, 2.41], [0.3, 2.69], [0.27, 2.74], [0.17, 2.75], [0.14, 2.68]], 14);
  for (const [s, sx] of [['L', -1], ['R', 1]]) {
    const c = group(`BOSS_cannon_${s}`, turret, [sx * 0.37, 1.02, -0.85]);
    mesh(`BOSS_cannon_${s}_mount`, rbox(0.56, 0.5, 0.95, 0.11, 1), armor, c, [0, -0.01, 0.34]);
    mesh(`BOSS_cannon_${s}_rear`, cyl(0.2, 0.32, 'z', 12), metal, c, [0, 0, 0.9]);
    mesh(`BOSS_cannon_${s}_barrel`, barrel, gun, c);
    mesh(`BOSS_cannon_${s}_brake`, brake, brakeMat, c);
    mesh(`BOSS_cannon_${s}_bore`, new THREE.CircleGeometry(0.145, 16).rotateY(Math.PI), bore(), c, [0, 0, -2.685]);
    mesh(`BOSS_cannon_${s}_pin`, cyl(0.13, 0.08, 'x', 8), spikeMat, c, [sx * 0.3, 0, 0.35]);
  }

  // torn cloth draped over the turret front-right
  const drape = new THREE.PlaneGeometry(1, 1, 8, 6);
  const dp = drape.attributes.position;
  for (let i = 0; i < dp.count; i++) {
    const u = dp.getX(i) + 0.5, v = 0.5 - dp.getY(i);
    const a = Math.PI - 0.95 + u * 0.55;
    const hem = 1 - (v > 0.95 ? [0, 0.22, 0.04, 0.3, 0, 0.26, 0.08, 0.2, 0.02][i % 9] : 0);
    const y = 0.78 - v * 0.68 * hem;
    const r = (y > 0.57 ? 0.76 - (y - 0.57) * 1.4 : y > 0.22 ? 0.9 - (y - 0.22) * 0.4 : 0.9) + 0.035 + Math.sin(u * 14) * 0.012;
    dp.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r);
  }
  drape.computeVertexNormals();
  mesh('BOSS_drape', drape, cloth, turret);
  return root;
}
