// EN-D3-TUR-01 turtle walker. 1 unit = 1 m, forward = -Z.
import * as THREE from 'three';
import { V, group, mesh, rbox, lathe, forwardLathe, cyl, sphere, torus, lensCap, limb } from '../geo.js';
import { paint, plain, steel, eye, rivet, bore } from '../textures.js';

const SHELL = '#9A5A35', SEAM = '#6E3F24', RUSTV = '#B56C3C', PETROL = '#3F4A52', LEG = '#5C6470';

export function build() {
  const root = group('D3');
  const Z = 0.19; // shell centre

  // Plates painted in a top-down azimuthal layout: centre hexagon, two rings.
  const shellMat = paint('d3_shell', {
    base: SHELL, tone: '#84492a', light: RUSTV, size: 1024, border: false, rivets: false, rust: 0, scratches: 80,
    draw: (ctx, s, R) => {
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = [RUSTV, '#7d4526', '#8b6a55', '#c07a45'][i % 4]; ctx.globalAlpha = 0.28;
        ctx.beginPath(); ctx.ellipse(R() * s, R() * s, 6 + R() * 46, 5 + R() * 28, R() * 3, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
      const P = (r, a) => [s / 2 + Math.cos(a) * r * s / 2, s / 2 + Math.sin(a) * r * s / 2];
      const lines = [];
      const hex = (r) => Array.from({ length: 6 }, (_, i) => P(r, (i / 6) * Math.PI * 2));
      const inner = hex(0.34), mid = hex(0.72);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        lines.push([inner[i], inner[(i + 1) % 6]], [inner[i], mid[i]], [mid[i], P(0.82, a + 0.52)], [P(0.82, a + 0.52), mid[(i + 1) % 6]]);
        lines.push([P(0.82, a + 0.52), P(1.05, a + 0.52)], [mid[i], P(1.05, a)]);
      }
      const stroke = (color, width, off) => {
        ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
        for (const [a, b] of lines) { ctx.beginPath(); ctx.moveTo(a[0] + off, a[1] + off); ctx.lineTo(b[0] + off, b[1] + off); ctx.stroke(); }
      };
      stroke('rgba(235,160,100,0.55)', 26, -5);
      stroke(SEAM, 20, 0);
      stroke('#35200f', 7, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        for (const [r, d] of [[0.27, 0], [0.62, 0.18], [0.62, 0.86], [0.92, 0.3], [0.92, 0.74]]) rivet(ctx, ...P(r, a + d), 9);
      }
    },
  });
  const lipMat = paint('d3_lip', {
    base: '#935433', tone: SEAM, border: false, rivets: false, rust: 14, rustColor: RUSTV,
    draw: (ctx, s) => {
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = '#3d2413'; ctx.fillRect((i / 12) * s, 0, 8, s);
        rivet(ctx, (i + 0.28) * s / 12, s / 2, 11); rivet(ctx, (i + 0.78) * s / 12, s / 2, 11);
      }
    },
  });
  const petrol = paint('d3_petrol', {
    base: PETROL, rust: 16, border: false, rivets: false,
    draw: (ctx, s) => {
      ctx.fillStyle = 'rgba(12,16,20,0.65)';
      for (let i = 0; i < 6; i++) ctx.fillRect((i / 6) * s + 30, 0, 9, s);
      ctx.fillRect(0, s * 0.62, s, 10);
      for (let i = 0; i < 18; i++) rivet(ctx, (i / 18) * s + 14, s * 0.68, 9);
    },
  });
  const legMat = steel('d3_leg', LEG, { rust: 9 });
  const armor = paint('d3_armor', { base: '#8a5034', tone: SEAM, rustColor: RUSTV, rust: 14 });
  const dark = steel('d3_dark', '#343b42');
  const cannonMat = steel('d3_cannon', '#55585a', {
    rust: 12,
    draw: (ctx, s) => { ctx.fillStyle = '#121212'; ctx.fillRect(s * 0.485, s * 0.3, s * 0.03, s * 0.42); },
  });
  const headMat = paint('d3_head', { base: '#8c5033', tone: SEAM, border: false, rivets: false, rust: 8 });
  const antenna = steel('d3_antenna', '#6A7078');
  const redEye = eye('d3_eye', { rim: '#3a1a14', iris: '#C0282B', edge: '#6b1416', pupil: '#1A1A1A' });

  // ---------------- body and shell ----------------
  mesh('D3_underbody', sphere(1, 16, 10).scale(0.62, 0.3, 0.74), petrol, root, [0, 0.64, Z]);

  const dome = new THREE.SphereGeometry(1, 20, 7, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = dome.attributes.position, uv = dome.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), t = Math.acos(Math.min(1, p.getY(i))) / (Math.PI / 2), a = Math.atan2(z, x);
    uv.setXY(i, 0.5 + 0.5 * t * Math.cos(a + 0.52), 0.5 - 0.5 * t * Math.sin(a + 0.52));
  }
  dome.scale(0.76, 0.51, 0.84);
  mesh('D3_shell', dome, shellMat, root, [0, 0.67, Z]);
  mesh('D3_shell_lip', lathe([[0.7, 0.05], [0.765, 0.04], [0.815, -0.01], [0.815, -0.055], [0.76, -0.08], [0.68, -0.055]], 20).scale(1, 1, 1.1), lipMat, root, [0, 0.69, Z]);
  mesh('D3_plate_rim', lathe([[0.66, 0.05], [0.71, 0.03], [0.71, -0.04], [0.64, -0.075], [0.55, -0.07]], 20).scale(1, 1, 1.1), petrol, root, [0, 0.62, Z]);
  mesh('D3_side_hatch_L', rbox(0.12, 0.17, 0.32, 0.03), petrol, root, [-0.585, 0.56, Z]);
  mesh('D3_side_hatch_R', rbox(0.12, 0.17, 0.32, 0.03), petrol, root, [0.585, 0.56, Z]);

  // ---------------- cannon ----------------
  const cannon = group('D3_cannon', root, [0, 0.7, -0.46]);
  mesh('D3_cannon_mount', rbox(0.44, 0.4, 0.26, 0.08, 1), dark, cannon, [0, -0.03, 0]);
  mesh('D3_cannon_collar', cyl(0.245, 0.14, 'z', 14, 0.035), legMat, cannon, [0, 0, -0.14]);
  mesh('D3_cannon_body', forwardLathe([[0, 0.15], [0.19, 0.16], [0.2, 0.2], [0.2, 0.38], [0.175, 0.4], [0.175, 0.72]], 14), cannonMat, cannon);
  mesh('D3_cannon_muzzle', forwardLathe([[0.17, 0.68], [0.22, 0.69], [0.23, 0.73], [0.23, 0.87], [0.21, 0.9], [0.13, 0.9], [0.115, 0.85]], 14), cannonMat, cannon);
  mesh('D3_cannon_bore', new THREE.CircleGeometry(0.12, 16).rotateY(Math.PI), bore(), cannon, [0, 0, -0.855]);

  // ---------------- legs ----------------
  const footGeo = lathe([[0, 0], [0.175, 0], [0.2, 0.03], [0.2, 0.07], [0.15, 0.11], [0, 0.135]], 12);
  for (const [n, sx, sz] of [['FL', -1, -1], ['FR', 1, -1], ['BL', -1, 1], ['BR', 1, 1]]) {
    const hz = sz < 0 ? -0.24 : 0.68;
    const leg = group(`D3_leg_${n}`, root, [sx * 0.52, 0.65, hz]);
    const knee = [sx * 0.19, -0.2, sz * 0.14];
    const ankle = [sx * 0.2, -0.52, sz * (sz < 0 ? 0.21 : 0.28)];
    mesh(`D3_leg_${n}_hip`, cyl(0.145, 0.14, 'x', 10, 0.03), legMat, leg, [sx * 0.03, 0, 0]);
    mesh(`D3_leg_${n}_hip_cap`, cyl(0.07, 0.05, 'x', 8), dark, leg, [sx * 0.105, 0, 0]);
    limb(`D3_leg_${n}_upper`, [sx * 0.04, -0.01, 0], knee, 0.19, 0.19, legMat, leg);
    mesh(`D3_leg_${n}_knee`, sphere(0.11, 8, 6), dark, leg, knee);
    mesh(`D3_leg_${n}_knee_pin`, cyl(0.065, 0.27, 'x', 8), legMat, leg, knee);
    limb(`D3_leg_${n}_lower`, knee, ankle, 0.23, 0.23, armor, leg);
    mesh(`D3_leg_${n}_ankle`, sphere(0.095, 6, 4), dark, leg, ankle);
    mesh(`D3_leg_${n}_foot`, footGeo, legMat, leg, [ankle[0], -0.65, ankle[2]]);
  }

  // ---------------- head pod (front-left) ----------------
  const head = group('D3_head_pod', root, [-0.5, 0.8, -0.36]);
  const c = [-0.17, 0.09, -0.27];
  const neck = V(...c).multiplyScalar(0.5);
  const nm = mesh('D3_head_neck', cyl(0.08, V(...c).length(), 'y', 14, 0.02), dark, head, neck.toArray());
  nm.quaternion.setFromUnitVectors(V(0, 1, 0), V(...c).normalize());
  mesh('D3_head', sphere(0.165, 14, 10), headMat, head, c);
  mesh('D3_head_band', torus(0.163, 0.018, 4, 14), legMat, head, c, [0, Math.PI / 2, 0]);
  mesh('D3_head_eye_rim', torus(0.088, 0.024, 6, 14), dark, head, [c[0], c[1], c[2] - 0.158]);
  mesh('D3_head_eye', lensCap(0.082, 0.038, 14, 3), redEye, head, [c[0], c[1], c[2] - 0.155]);
  for (const [i, d] of [[1, -1], [2, 1]]) {
    const a = [c[0] + d * 0.06, c[1] + 0.14, c[2] + 0.02], b = [c[0] + d * 0.12, c[1] + 0.27, c[2] + 0.05];
    limb(`D3_antenna_${i}`, a, b, 0.024, 0.024, antenna, head);
    mesh(`D3_antenna_tip_${i}`, sphere(0.028, 6, 4), antenna, head, b);
  }
  return root;
}
