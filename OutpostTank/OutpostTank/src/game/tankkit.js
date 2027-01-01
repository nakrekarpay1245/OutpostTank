// Upgrade attachments for PL_TANK: 9 upgrades x 5 cumulative levels, every level adds visible parts.
// Coordinates: hull parts in model space, turret parts in PL_turret space, barrel parts in PL_barrel space
// (barrel axis = -Z, original muzzle at z = -2.2). No emissive materials.
import * as THREE from 'three';
import { group, mesh, rbox, cyl, torus } from '../chars/geo.js';
import { plain, steel, paint } from '../chars/textures.js';
import { compact } from './meshutil.js';

let M = null;
function materials() {
  if (M) return M;
  const std = (color, rough = 0.6, metal = 0.3) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  M = {
    armor: paint('pl_kit_armor', { base: '#A68E67', tone: '#8C7B55', rust: 10 }),
    plate: paint('pl_kit_plate', { base: '#8F805C', tone: '#776A4B', rust: 16 }),
    khaki: plain('pl_khaki', '#9C8A62'),
    dark: steel('pl_dark', '#3A3F44'),
    gun: steel('pl_barrel', '#75694F', { metal: 0.3 }),
    orange: std('#C8783A', 0.7, 0.1),
    red: std('#9A3B28', 0.7, 0.1),
    brass: std('#C79A46', 0.38, 0.7),
    steel: std('#9A9C9E', 0.42, 0.65),
    copper: std('#B06A3C', 0.4, 0.65),
    glass: std('#27424E', 0.12, 0.7),
    tarp: std('#66694A', 0.95, 0),
    wood: std('#8A6A42', 0.9, 0),
    rubber: std('#24221F', 0.92, 0),
    gold: std('#E3AE45', 0.32, 0.75),
    // shop preview only: the parts the next level adds are painted bright so they can be spotted
    preview: std('#FFC247', 0.55, 0.15),
  };
  return M;
}

/** small builder DSL bound to a parent group */
function tools(parent) {
  const m = materials();
  let n = 0;
  const add = (geo, mat, pos, rot, p = parent) => mesh(`K${n++}`, geo, typeof mat === 'string' ? m[mat] : mat, p, pos, rot);
  return {
    add,
    box: (w, h, d, mat, pos, rot, p) => add(rbox(w, h, d, Math.min(w, h, d) * 0.22), mat, pos, rot, p),
    cyl: (r, len, axis, mat, pos, rot, p, seg = 10) => add(cyl(r, len, axis, seg), mat, pos, rot, p),
    ring: (R, r, mat, pos, rot, p) => add(torus(R, r, 5, 14), mat, pos, rot, p),
    /** round bar between two points */
    rod(a, b, r, mat, p) {
      const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va);
      const geo = new THREE.CylinderGeometry(r, r, d.length(), 6);
      geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
      const c = va.add(vb).multiplyScalar(0.5);
      return add(geo, mat, [c.x, c.y, c.z], null, p);
    },
  };
}
const SIDES = [-1, 1];

// Each entry: array of 5 functions (level 1..5). `k` = { hull, turret, barrelL, barrelR, anim(), mounts }.
const PARTS = {
  // ---------------- armour ----------------
  hull: [
    k => { const t = k.hull; for (const s of SIDES) for (let i = 0; i < 4; i++) { // side skirt plates
      const z = -1.3 + i * 0.86;
      t.box(0.09, 0.42, 0.8, 'armor', [s * 1.53, 0.86, z], [0, 0, s * -0.1]);
      t.box(0.04, 0.1, 0.62, 'orange', [s * 1.585, 0.91, z], [0, 0, s * -0.1]);
      for (const dz of [-0.3, 0.3]) t.cyl(0.035, 0.05, 'x', 'dark', [s * 1.56, 1.01, z + dz]);
    } },
    k => { const t = k.hull; // front appliqué + spare track links
      for (const s of SIDES) t.box(0.34, 0.1, 0.56, 'plate', [s * 0.78, 1.17, -1.77], [0.72, 0, 0]);
      for (let i = -3; i <= 3; i++) { t.box(0.2, 0.17, 0.1, 'dark', [i * 0.23, 0.83, -2.08]); t.box(0.05, 0.19, 0.05, 'steel', [i * 0.23, 0.83, -2.13]); }
    },
    k => { const t = k.turret; // turret cheek wedges
      for (const s of SIDES) {
        t.box(0.6, 0.38, 0.2, 'armor', [s * 0.74, 0.28, -0.8], [0, s * -0.78, 0]);
        t.box(0.46, 0.07, 0.22, 'orange', [s * 0.75, 0.5, -0.81], [0, s * -0.78, 0]);
      } },
    k => { const t = k.turret, h = k.hull; // reactive armour bricks
      for (const s of SIDES) {
        for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) t.box(0.12, 0.17, 0.2, 'plate', [s * (0.95 - j * 0.035), 0.16 + j * 0.2, -0.34 + i * 0.23], [0, 0, s * 0.22]);
        for (let i = 0; i < 3; i++) h.box(0.24, 0.1, 0.22, 'plate', [s * 1.28, 1.19, -1.2 + i * 0.26]);
      }
      for (let i = -2; i <= 2; i++) h.box(0.25, 0.09, 0.2, 'plate', [i * 0.29, 1.36, -1.3]);
    },
    k => { const t = k.turret, h = k.hull; // cage armour, ram blade, roof plate
      for (const s of SIDES) {
        for (let i = 0; i < 5; i++) h.rod([s * 1.62, 0.55, -1.2 + i * 0.6], [s * 1.62, 1.28, -1.2 + i * 0.6], 0.028, 'dark');
        for (const y of [0.78, 1.03, 1.28]) h.rod([s * 1.62, y, -1.25], [s * 1.62, y, 1.25], 0.025, 'dark');
        h.box(0.14, 0.5, 0.14, 'dark', [s * 0.95, 0.62, -2.18]);
        h.box(0.95, 0.56, 0.1, 'plate', [s * 0.9, 0.5, -2.4], [-0.18, s * -0.32, 0]);
        h.box(0.9, 0.09, 0.16, 'steel', [s * 0.9, 0.23, -2.46], [0, s * -0.32, 0]);
        h.box(0.2, 0.3, 0.05, 'orange', [s * 0.7, 0.55, -2.49], [-0.18, s * -0.32, s * 0.6]);
      }
      t.box(0.8, 0.06, 0.34, 'armor', [0, 0.68, -0.52]);
      for (const s of SIDES) t.box(0.34, 0.025, 0.09, 'orange', [s * 0.14, 0.72, -0.52], [0, s * 0.5, 0]);
    },
  ],
  // ---------------- ammunition ----------------
  damage: [
    k => shells(k.hull, 0, 2), k => shells(k.hull, 2, 4),
    k => { const t = k.turret; // reinforced mantlet
      t.box(1.34, 0.2, 0.34, 'armor', [0, 0.6, -0.98]); t.box(1.34, 0.12, 0.3, 'plate', [0, 0.04, -1.0]);
      for (const x of [-0.56, -0.2, 0.2, 0.56]) t.cyl(0.055, 0.06, 'y', 'dark', [x, 0.72, -0.98]);
      for (const s of SIDES) t.box(0.16, 0.56, 0.4, 'armor', [s * 0.66, 0.31, -0.98]);
    },
    k => { shells(k.hull, 4, 6); const h = k.hull; // ammo locker
      h.box(0.48, 0.3, 0.66, 'plate', [-0.64, 1.53, 1.5]);
      for (const z of [1.33, 1.67]) h.box(0.5, 0.32, 0.09, 'red', [-0.64, 1.53, z]);
    },
    k => { const t = k.turret; // ammo belts and red-tipped heavy rounds on the roof
      t.cyl(0.075, 0.32, 'z', 'brass', [-0.5, 0.72, -0.22]);
      for (let i = 0; i < 4; i++) { t.cyl(0.07, 0.34, 'z', 'brass', [0.1 + i * 0.16, 0.73, -0.3]); t.cyl(0.05, 0.14, 'z', 'red', [0.1 + i * 0.16, 0.73, -0.53]); }
      t.box(0.68, 0.05, 0.1, 'dark', [0.34, 0.68, -0.22]);
      for (const b of [k.barrelL, k.barrelR]) for (const z of [-0.36, -0.52]) b.ring(0.19, 0.035, 'red', [0, 0, z]);
    },
  ],
  // ---------------- autoloader ----------------
  rate: [
    k => drum(k.turret, -1),
    k => { const t = k.turret; // feed chute
      for (let i = 0; i < 6; i++) t.box(0.17, 0.11, 0.2, i % 2 ? 'dark' : 'brass', [-0.82 + Math.max(0, i - 3) * 0.08, 0.6 - i * 0.012, 0.3 - i * 0.2], [0, i > 3 ? -0.35 : 0, 0]);
    },
    k => { for (const b of [k.barrelL, k.barrelR]) for (let i = 0; i < 5; i++) b.ring(0.165, 0.028, 'steel', [0, 0, -0.74 - i * 0.11]); },
    k => { drum(k.turret, 1); const t = k.turret;
      for (let i = 0; i < 4; i++) t.box(0.17, 0.11, 0.2, i % 2 ? 'dark' : 'brass', [0.82, 0.6, 0.3 - i * 0.2]);
    },
    k => { const t = k.turret; // powered cooling fan on the bustle
      t.cyl(0.3, 0.12, 'y', 'dark', [0, 0.46, 0.93], null, undefined, 14);
      t.ring(0.3, 0.035, 'steel', [0, 0.54, 0.93], [Math.PI / 2, 0, 0]);
      const fan = k.anim('turret', 'spin_fan', [0, 0.54, 0.93]);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; fan.box(0.09, 0.025, 0.25, 'steel', [Math.sin(a) * 0.14, 0, Math.cos(a) * 0.14], [0, a, 0.35]); }
      fan.cyl(0.07, 0.07, 'y', 'orange', [0, 0.01, 0]);
    },
  ],
  // ---------------- gun ----------------
  barrels: [
    k => both(k, b => { b.cyl(0.11, 0.32, 'z', 'gun', [0, 0, -2.3]); b.cyl(0.145, 0.12, 'z', 'dark', [0, 0, -2.42]); }),
    k => both(k, b => { b.box(0.42, 0.24, 0.24, 'dark', [0, 0, -2.42]); for (const s of SIDES) b.box(0.05, 0.14, 0.14, 'orange', [s * 0.22, 0, -2.42]); }),
    k => { const t = k.turret; // twin-gun cradle
      t.box(0.98, 0.14, 0.2, 'plate', [0, 0.5, -1.22]); for (const s of SIDES) t.box(0.12, 0.26, 0.2, 'plate', [s * 0.55, 0.36, -1.22]);
      both(k, b => b.ring(0.17, 0.035, 'brass', [0, 0, -0.62]));
    },
    k => both(k, b => { b.cyl(0.195, 0.44, 'z', 'khaki', [0, 0, -1.42], null, undefined, 12); b.ring(0.19, 0.03, 'dark', [0, 0, -1.22]); b.ring(0.19, 0.03, 'dark', [0, 0, -1.62]);
      b.cyl(0.1, 0.3, 'z', 'gun', [0, 0, -2.62]); b.cyl(0.15, 0.1, 'z', 'dark', [0, 0, -2.72]); }),
    k => both(k, b => { b.box(0.46, 0.34, 0.3, 'plate', [0, 0, -2.83]); for (const s of SIDES) for (const z of [-2.76, -2.9]) b.box(0.04, 0.2, 0.07, 'rubber', [s * 0.232, 0, z]);
      b.cyl(0.12, 0.1, 'z', 'dark', [0, 0, -3.0]); for (const s of SIDES) b.rod([s * 0.13, 0.11, -0.8], [s * 0.09, 0.09, -2.7], 0.022, 'steel'); }),
  ],
  // ---------------- side guns / launchers ----------------
  spread: [
    k => launchers(k.turret, -0.66, 0.78),
    k => pods(k, 1, false), k => pods(k, 1, true),
    k => launchers(k.turret, -0.3, 1.02),
    k => pods(k, 2, true),
  ],
  // ---------------- sensors ----------------
  range: [
    k => antenna(k, 'ant_a', [-0.58, 0.55, 0.78], 1.5, false),
    k => { const t = k.turret; // gunner optic
      t.box(0.3, 0.2, 0.32, 'armor', [-0.3, 0.8, -0.3]); t.box(0.2, 0.11, 0.05, 'glass', [-0.3, 0.81, -0.48]); t.box(0.34, 0.04, 0.16, 'dark', [-0.3, 0.92, -0.42]);
    },
    k => antenna(k, 'ant_b', [0.6, 0.55, 0.8], 1.85, true),
    k => { const t = k.turret; // radar mast
      t.cyl(0.05, 0.55, 'y', 'dark', [0, 0.92, 0.6]);
      const dish = k.anim('turret', 'spin_radar', [0, 1.22, 0.6]);
      dish.box(0.66, 0.18, 0.07, 'steel', [0, 0, 0]); dish.box(0.56, 0.1, 0.05, 'glass', [0, 0, -0.05]); dish.cyl(0.07, 0.1, 'y', 'orange', [0, -0.12, 0]);
    },
    k => { const t = k.turret; // stereoscopic rangefinder "ears" and tall sensor head
      for (const s of SIDES) { t.cyl(0.11, 0.42, 'x', 'khaki', [s * 1.06, 0.5, -0.2]); t.box(0.18, 0.24, 0.26, 'armor', [s * 1.3, 0.5, -0.2]); t.box(0.12, 0.13, 0.04, 'glass', [s * 1.3, 0.5, -0.34]); }
      const dish = k.anim('turret', 'spin_radar2', [0, 1.45, 0.6]);
      dish.cyl(0.035, 0.24, 'y', 'dark', [0, -0.06, 0]); dish.box(0.09, 0.09, 0.62, 'orange', [0, 0.08, 0]); for (const s of SIDES) dish.box(0.22, 0.14, 0.07, 'steel', [0, 0.08, s * 0.33]);
    },
  ],
  // ---------------- engine ----------------
  speed: [
    k => { for (const s of SIDES) { const h = k.hull; h.cyl(0.095, 0.4, 'y', 'steel', [s * 0.62, 1.58, 2.08]); h.ring(0.1, 0.028, 'dark', [s * 0.62, 1.78, 2.08], [Math.PI / 2, 0, 0]); h.box(0.3, 0.3, 0.12, 'dark', [s * 0.62, 1.35, 2.12]); } },
    k => { for (const s of SIDES) { const h = k.hull; h.box(0.3, 0.24, 0.62, 'armor', [s * 1.0, 1.38, 1.32]); h.box(0.24, 0.17, 0.05, 'rubber', [s * 1.0, 1.39, 1.0]); h.box(0.32, 0.04, 0.12, 'orange', [s * 1.0, 1.52, 1.06]); } },
    k => { const h = k.hull; // supercharger
      h.box(0.5, 0.2, 0.62, 'steel', [0, 1.44, 1.52]); for (let i = 0; i < 4; i++) h.box(0.56, 0.06, 0.06, 'dark', [0, 1.56, 1.3 + i * 0.15]);
      h.box(0.4, 0.16, 0.24, 'orange', [0, 1.65, 1.42]); h.box(0.32, 0.1, 0.04, 'rubber', [0, 1.65, 1.29]);
    },
    k => { for (const s of SIDES) { const h = k.hull;
      h.box(0.56, 0.42, 0.05, 'rubber', [s * 1.21, 0.6, 2.14], [-0.12, 0, 0]); h.box(0.4, 0.07, 0.03, 'orange', [s * 1.21, 0.62, 2.18], [-0.12, 0, 0]);
      h.box(0.62, 0.07, 0.56, 'armor', [s * 1.22, 1.07, -1.83], [-0.42, 0, 0]); h.box(0.13, 0.025, 2.2, 'orange', [s * 0.9, 1.315, 0.2]);
    } },
    k => { const h = k.hull; // twin turbines + rear wing
      for (const s of SIDES) {
        h.cyl(0.19, 0.55, 'z', 'steel', [s * 1.0, 1.42, 2.02], null, undefined, 12); h.cyl(0.13, 0.06, 'z', 'rubber', [s * 1.0, 1.42, 2.31]); h.ring(0.18, 0.035, 'copper', [s * 1.0, 1.42, 2.28]);
        h.rod([s * 0.82, 1.3, 1.9], [s * 0.82, 1.95, 2.18], 0.035, 'dark');
        h.box(0.07, 0.26, 0.4, 'orange', [s * 1.32, 1.98, 2.2]);
      }
      h.box(2.62, 0.07, 0.32, 'armor', [0, 1.95, 2.2], [0.14, 0, 0]);
    },
  ],
  // ---------------- cargo ----------------
  cargo: [
    k => basket(k.hull, 2.14, 2.7, 1.16),
    k => { const h = k.hull; h.box(0.5, 0.36, 0.4, 'wood', [-0.52, 1.1, 2.42], [0, 0.1, 0]); h.box(0.52, 0.06, 0.42, 'dark', [-0.52, 1.1, 2.42], [0, 0.1, 0]); h.box(0.36, 0.28, 0.36, 'wood', [0.56, 1.06, 2.42], [0, -0.2, 0]); },
    k => { for (const s of SIDES) { const h = k.hull; h.box(0.3, 0.26, 0.5, 'tarp', [s * 1.34, 1.24, -0.58]); for (const z of [-0.72, -0.44]) h.box(0.32, 0.28, 0.05, 'dark', [s * 1.34, 1.24, z]); } },
    k => { const h = k.hull;
      for (const s of SIDES) for (let i = 0; i < 2; i++) { h.box(0.15, 0.4, 0.24, i ? 'red' : 'khaki', [s * 1.17, 1.14, 2.22 + i * 0.28]); h.box(0.1, 0.07, 0.14, 'dark', [s * 1.17, 1.38, 2.22 + i * 0.28]); }
      h.cyl(0.17, 1.8, 'x', 'tarp', [0, 1.44, 2.66]); for (const x of [-0.55, 0.55]) h.cyl(0.18, 0.08, 'x', 'dark', [x, 1.44, 2.66]);
    },
    k => { const h = k.hull; basket(h, 2.74, 3.3, 1.45); // trailer deck
      h.box(1.1, 0.46, 0.44, 'plate', [0, 1.14, 3.02]); h.box(1.14, 0.08, 0.48, 'orange', [0, 1.2, 3.02]);
      for (const s of SIDES) { h.cyl(0.2, 0.16, 'x', 'rubber', [s * 1.06, 0.42, 3.04], null, undefined, 12); h.cyl(0.08, 0.19, 'x', 'steel', [s * 1.06, 0.42, 3.04]); h.rod([s * 0.98, 0.42, 3.04], [s * 0.9, 0.9, 3.0], 0.04, 'dark'); }
    },
  ],
  // ---------------- magnet ----------------
  magnet: [
    k => horseshoe(k.hull, 1), k => horseshoe(k.hull, -1),
    k => { const h = k.hull; for (const x of [-0.28, 0.28]) { h.cyl(0.07, 0.34, 'z', 'dark', [x, 0.62, -2.08]); for (let i = 0; i < 3; i++) h.ring(0.11, 0.035, 'copper', [x, 0.62, -2.02 - i * 0.09]); } },
    k => { const h = k.hull; // electromagnet boom
      for (const s of SIDES) h.rod([s * 0.5, 0.72, -1.95], [0, 0.48, -2.72], 0.04, 'dark');
      h.cyl(0.36, 0.11, 'y', 'dark', [0, 0.45, -2.78], null, undefined, 14); h.ring(0.27, 0.05, 'copper', [0, 0.52, -2.78], [Math.PI / 2, 0, 0]); h.cyl(0.11, 0.08, 'y', 'red', [0, 0.53, -2.78]);
    },
    k => { const h = k.hull; // field coils on rear pylons
      for (const s of SIDES) {
        h.cyl(0.05, 0.5, 'y', 'dark', [s * 1.3, 1.38, 1.82]);
        const coil = k.anim('hull', s < 0 ? 'spin_coil_L' : 'spin_coil_R', [s * 1.3, 1.7, 1.82]);
        coil.ring(0.2, 0.04, 'copper', [0, 0, 0], [1.1, 0, 0]); coil.cyl(0.09, 0.09, 'y', 'red', [0, 0, 0]); coil.box(0.4, 0.03, 0.05, 'steel', [0, 0, 0]);
      }
    },
  ],
};

function both(k, fn) { fn(k.barrelL); fn(k.barrelR); }
function shells(t, from, to) {
  for (let i = from; i < to; i++) {
    const row = i < 4 ? 0 : 1, x = row ? 0.51 + (i - 4) * 0.19 : 0.32 + i * 0.19, y = 1.45 + row * 0.16;
    t.cyl(0.085, 0.46, 'z', 'brass', [x, y, 1.55]); t.cyl(0.065, 0.16, 'z', 'red', [x, y, 1.24]); t.cyl(0.092, 0.05, 'z', 'steel', [x, y, 1.77]);
  }
  if (from === 0) for (const z of [1.34, 1.72]) t.box(0.78, 0.07, 0.09, 'dark', [0.62, 1.37, z]);
}
function drum(t, s) {
  t.cyl(0.27, 0.34, 'y', 'khaki', [s * 0.82, 0.55, 0.52], null, undefined, 14);
  t.ring(0.27, 0.035, 'dark', [s * 0.82, 0.62, 0.52], [Math.PI / 2, 0, 0]);
  t.cyl(0.13, 0.07, 'y', 'brass', [s * 0.82, 0.75, 0.52]);
  for (let i = 0; i < 6; i++) { const a = i * 1.047; t.cyl(0.035, 0.05, 'y', 'dark', [s * 0.82 + Math.cos(a) * 0.19, 0.73, 0.52 + Math.sin(a) * 0.19]); }
}
function launchers(t, z, x) {
  for (const s of SIDES) {
    t.box(0.22, 0.1, 0.4, 'dark', [s * x, 0.46, z + 0.04], [0, s * -0.5, 0]);
    for (let i = 0; i < 3; i++) t.cyl(0.062, 0.3, 'z', 'khaki', [s * (x + 0.02 + i * 0.05), 0.56, z - 0.08 + i * 0.13], [0.5, s * -0.6, 0]);
  }
}
function pods(k, pair, housing) {
  const t = k.turret, x = pair === 1 ? 1.14 : 1.42, y = pair === 1 ? 0.24 : 0.34, ang = 0.16 * pair;
  for (const s of SIDES) {
    // yaw +angle points left, so the left pod (s = -1) turns by +angle
    const yaw = -s * ang, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rot = [0, yaw, 0], cz = 0.02;
    t.rod([s * 0.75, 0.22, 0.1], [s * x, y, 0.1], 0.06, 'dark');
    const at = d => [s * x + fx * d, y, cz + fz * d];
    t.box(0.22, 0.2, 0.55, 'khaki', at(0), rot);
    t.cyl(0.065, housing ? 0.85 : 0.6, 'z', 'gun', at(housing ? 0.66 : 0.54), rot);
    t.cyl(0.092, 0.14, 'z', 'dark', at(housing ? 1.1 : 0.82), rot);
    if (housing) { t.box(0.3, 0.09, 0.5, 'armor', [at(0)[0], y + 0.14, at(0)[2]], rot); t.box(0.31, 0.04, 0.12, 'orange', [at(0)[0], y + 0.2, at(0)[2]], rot); }
  }
}
function antenna(k, name, pos, len, flag) {
  k.turret.cyl(0.07, 0.12, 'y', 'dark', pos);
  const a = k.anim('turret', name, pos);
  a.cyl(0.022, len, 'y', 'dark', [0, len / 2, 0], null, undefined, 6);
  a.cyl(0.045, 0.09, 'y', flag ? 'red' : 'orange', [0, len, 0], null, undefined, 8);
  if (flag) { a.box(0.02, 0.26, 0.42, 'orange', [0, len - 0.22, 0.23]); a.box(0.025, 0.07, 0.42, 'tarp', [0, len - 0.22, 0.23]); }
}
function basket(h, z0, z1, hw) {
  const zm = (z0 + z1) / 2;
  h.box(hw * 2, 0.07, z1 - z0, 'plate', [0, 0.86, zm]);
  for (const s of SIDES) {
    for (const z of [z0 + 0.04, z1 - 0.03]) h.rod([s * hw, 0.86, z], [s * hw, 1.22, z], 0.035, 'dark');
    h.rod([s * hw, 1.22, z0], [s * hw, 1.22, z1], 0.035, 'dark');
  }
  h.rod([-hw, 1.22, z1 - 0.03], [hw, 1.22, z1 - 0.03], 0.035, 'dark');
  h.rod([-hw, 1.04, z1 - 0.03], [hw, 1.04, z1 - 0.03], 0.025, 'dark');
}
function horseshoe(h, s) {
  const x = s * 1.24, z = -1.66;
  h.add(new THREE.TorusGeometry(0.17, 0.065, 6, 10, Math.PI), 'red', [x, 1.23, z], [Math.PI / 2, 0, 0]);
  for (const dx of [-0.17, 0.17]) h.box(0.13, 0.13, 0.2, 'steel', [x + dx, 1.23, z - 0.09]);
}

export const PART_NAMES = {
  hull: ['Yan etek zırhı', 'Ön zırh + yedek palet', 'Taret yanak zırhı', 'Reaktif zırh tuğlaları', 'Kafes zırh + koçbaşı'],
  damage: ['Mermi rafı', 'Geniş mermi rafı', 'Güçlendirilmiş kalkan', 'Cephane sandığı', 'Ağır mühimmat'],
  rate: ['Tambur doldurucu', 'Mermi şeridi', 'Namlu soğutma halkaları', 'İkinci tambur', 'Soğutma fanı'],
  barrels: ['Uzatılmış namlu', 'Geniş ağız freni', 'Çift namlu beşiği', 'Gaz tahliye gömleği', 'Ağır kuşatma topu'],
  spread: ['Fırlatma tüpleri', 'Yan top kapsülleri', 'Zırhlı yan toplar', 'Arka tüp bataryası', 'Dış yan toplar'],
  range: ['Telsiz anteni', 'Nişancı optiği', 'Flamalı anten', 'Döner radar', 'Mesafe ölçer kulaklar'],
  speed: ['Yüksek egzoz', 'Hava emişleri', 'Süperşarj', 'Çamurluk + yarış şeridi', 'İkiz türbin + kanat'],
  cargo: ['Arka sepet', 'Yük sandıkları', 'Yan heybeler', 'Bidon + branda', 'Yük römorku'],
  magnet: ['Sağ nal mıknatıs', 'Sol nal mıknatıs', 'Bakır bobinler', 'Elektromıknatıs kolu', 'Döner alan bobinleri'],
};

/** barrel tip extension (metres) added by the gun upgrade */
export const muzzleExtension = level => [0, 0.28, 0.36, 0.36, 0.57, 0.86][level] || 0;

/**
 * Build all attachments for `levels`. mounts = { hull, turret, barrelL, barrelR } (existing nodes).
 * `highlight` = { id, level } additionally builds that level in preview paint.
 * Returns { anim: {name: node}, dispose() }.
 */
export function buildKit(mounts, levels, highlight = null) {
  const roots = [], anim = {};
  const make = (isPreview) => {
    const own = {};
    for (const [key, node] of Object.entries(mounts)) { own[key] = group(`KIT_${key}`, node); roots.push(own[key]); }
    const k = Object.fromEntries(Object.entries(own).map(([key, g]) => [key, tools(g)]));
    k.anim = (mount, name, pos) => {
      const id = isPreview ? `${name}_new` : name;
      const g = anim[id] || group(id, own[mount], pos);
      anim[id] = g;
      return tools(g);
    };
    return { k, own };
  };
  const base = make(false);
  for (const [id, list] of Object.entries(PARTS)) for (let l = 0; l < Math.min(5, levels[id] || 0); l++) list[l](base.k);
  const previews = [];
  if (highlight && PARTS[highlight.id]?.[highlight.level - 1]) {
    const extra = make(true);
    PARTS[highlight.id][highlight.level - 1](extra.k);
    previews.push(...Object.values(extra.own));
  }
  for (const p of previews) p.traverse(o => { if (o.isMesh) o.material = materials().preview; });
  // merge per material, keeping animated nodes as their own pivots
  const keep = Object.keys(anim);
  for (const r of roots) compact(r, keep);
  return {
    anim,
    dispose() {
      for (const r of roots) { r.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); r.removeFromParent(); }
    },
  };
}

export const goldMaterial = () => materials().gold;
