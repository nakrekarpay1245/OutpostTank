import * as THREE from 'three';

const S = 512, cache = new Map();

function rng(key) {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
function tex(key, paint) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), r = rng(key);
  paint(g, r);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  cache.set(key, t); return t;
}

// ---- brushes ----
const fill = (g, color, x = 0, y = 0, w = S, h = S) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
function blotches(g, r, n, color, min, max, alpha) {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = alpha * (0.4 + r() * 0.6);
    const x = r() * S, y = r() * S, rad = min + r() * (max - min);
    g.beginPath();
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, q = rad * (0.6 + r() * 0.6); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.75); }
    g.fill();
  }
  g.globalAlpha = 1;
}
function line(g, pts, color, width, alpha = 1) {
  g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); g.globalAlpha = 1;
}
function scratches(g, r, n, color, len, alpha) {
  for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, a = r() * 3.14, l = len * (0.3 + r()); line(g, [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], color, 1 + r() * 2, alpha); }
}
function crack(g, r, x, y, a, n, color) {
  const pts = [[x, y]];
  for (let i = 0; i < n; i++) { a += (r() - 0.5) * 1.3; x += Math.cos(a) * 22; y += Math.sin(a) * 22; pts.push([x, y]); }
  line(g, pts, '#f4ead2', 5, 0.35); line(g, pts.map(([u, v]) => [u - 2, v - 2]), color, 3, 0.85);
}
function drips(g, r, n, color, y0 = 0, max = 180) {
  for (let i = 0; i < n; i++) {
    const x = r() * S, y = y0 + r() * 30, l = 30 + r() * max, gr = g.createLinearGradient(0, y, 0, y + l);
    gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(110,74,52,0)');
    g.globalAlpha = 0.25 + r() * 0.4; g.fillStyle = gr; g.fillRect(x, y, 3 + r() * 10, l);
  }
  g.globalAlpha = 1;
}
function dirtBand(g, r, amount = 0.2, color = '#8E7B62') {
  const y = S * (1 - amount), gr = g.createLinearGradient(0, y - 30, 0, S);
  gr.addColorStop(0, 'rgba(142,123,98,0)'); gr.addColorStop(1, color);
  fill(g, gr, 0, y - 30, S, S - y + 30);
  for (let i = 0; i < 260; i++) { g.globalAlpha = 0.25 + r() * 0.4; g.fillStyle = r() < 0.5 ? color : '#6E6658'; g.beginPath(); g.arc(r() * S, S - r() * r() * S * amount * 1.3, 1 + r() * 4, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}
/** Baked warm key from the upper left, cool shade to the lower right. */
function bake(g, k = 1) {
  const gr = g.createLinearGradient(0, 0, S * 0.7, S);
  gr.addColorStop(0, `rgba(255,222,160,${0.24 * k})`); gr.addColorStop(0.45, 'rgba(255,220,170,0)'); gr.addColorStop(1, `rgba(40,30,48,${0.3 * k})`);
  fill(g, gr);
}
/** Abstract painted diamond mark with an inner ring or square. */
function diamond(g, x, y, w, h, color, ring = true) {
  const d = k => [[x, y - h * k], [x + w * k, y], [x, y + h * k], [x - w * k, y], [x, y - h * k]];
  line(g, d(1), color, 9, 0.8);
  if (ring) { g.globalAlpha = 0.8; g.strokeStyle = color; g.lineWidth = 9; g.beginPath(); g.ellipse(x, y, w * 0.3, h * 0.3, 0, 0.5, 6); g.stroke(); g.globalAlpha = 1; }
  else line(g, d(0.45), color, 12, 0.8);
}
const rivet = (g, x, y, rad = 6) => {
  for (const [c, dx, k] of [['#2b2522', 2, 1.15], ['#8C8E86', 0, 1], ['#e3d9bd', -2, 0.4]]) { g.fillStyle = c; g.beginPath(); g.arc(x + dx, y + dx, rad * k, 0, 7); g.fill(); }
};

// ---- generators ----
export function concrete({ cracked = false } = {}) {
  return tex(`concrete${cracked}`, (g, r) => {
    fill(g, '#B8AE9A');
    blotches(g, r, 90, '#948B78', 12, 60, 0.4); blotches(g, r, 60, '#d8cfb8', 10, 50, 0.4);
    blotches(g, r, 500, '#6E6658', 1, 4, 0.6);
    for (const x of [6, 506]) line(g, [[x, 0], [x, S]], '#6E6658', 5, 0.7);
    for (const x of [60, 452]) for (const y of [90, 330]) rivet(g, x, y, 5);
    drips(g, r, 26, '#8A4E2B', 0, 200); drips(g, r, 20, '#6E6658');
    if (cracked) { for (let i = 0; i < 7; i++) crack(g, r, r() * S, i % 2 ? 0 : 60 + r() * 250, 1 + r(), 5 + r() * 6, '#5b5347'); blotches(g, r, 14, '#8d8470', 6, 20, 0.9); }
    scratches(g, r, 70, '#efe6cf', 22, 0.5);
    dirtBand(g, r, 0.24); bake(g);
  });
}

export function metalPainted({ base = '#A8432F', ribs = 0, mark = false, rust = 1, rivets = true, dirt = true, bungs = false } = {}) {
  return tex(`metal${base}${ribs}${mark}${rust}${rivets}${dirt}${bungs}`, (g, r) => {
    fill(g, base);
    blotches(g, r, 50, '#ffffff', 14, 60, 0.07); blotches(g, r, 50, '#1F2022', 14, 60, 0.11);
    for (let i = 0; i < ribs; i++) {
      const x = (i + 0.5) * S / ribs, w = S / ribs;
      fill(g, 'rgba(255,225,180,0.16)', x - w * 0.28, 0, w * 0.2, S); fill(g, 'rgba(30,18,20,0.28)', x + w * 0.16, 0, w * 0.2, S);
    }
    for (const y of [14, 498]) { line(g, [[0, y], [S, y]], '#2a1c18', 5, 0.55); line(g, [[0, y + 5], [S, y + 5]], '#f1dcb8', 2, 0.4); if (rivets) for (let x = 32; x < S; x += 64) rivet(g, x, y + (y < 99 ? 14 : -14), 4); }
    blotches(g, r, 30 * rust, '#8A4E2B', 4, 22, 0.75); blotches(g, r, 60 * rust, '#5A321E', 2, 9, 0.85);
    drips(g, r, 34 * rust, '#5A321E', 8); drips(g, r, 14 * rust, '#8A4E2B', 230, 120);
    scratches(g, r, 90, '#d9cfc0', 20, 0.45); scratches(g, r, 30, '#3F454B', 34, 0.6);
    if (mark) { g.fillStyle = 'rgba(225,214,190,0.55)'; g.beginPath(); g.moveTo(256, 205); g.lineTo(296, 282); g.lineTo(256, 359); g.lineTo(216, 282); g.fill(); diamond(g, 256, 282, 40, 77, '#2a2624'); }
    if (bungs) for (const [x, y, rad] of [[385, 180, 36], [140, 340, 26]]) for (const [c, k] of [['#2a211d', 1.25], ['#9a968a', 1], ['#5A321E', 0.62], ['#77736a', 0.4]]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, rad * k, 0, 7); g.fill(); }
    if (dirt) dirtBand(g, r, 0.18);
    bake(g);
  });
}

export function wood({ planks = 5, base = '#8A6A46', mark = false, vertical = true } = {}) {
  return tex(`wood${planks}${base}${mark}${vertical}`, (g, r) => {
    fill(g, base);
    const w = S / planks;
    g.save(); if (!vertical) { g.translate(S, 0); g.rotate(Math.PI / 2); }
    for (let i = 0; i < planks; i++) {
      const x = i * w;
      fill(g, r() < 0.5 ? `rgba(255,214,150,${r() * 0.16})` : `rgba(45,28,14,${r() * 0.22})`, x, 0, w, S);
      for (let k = 0; k < 9; k++) { const u = x + 8 + r() * (w - 16); line(g, [[u, 0], [u + (r() - 0.5) * 12, 170], [u + (r() - 0.5) * 12, 340], [u, S]], k % 3 ? '#5F4930' : '#b4905f', 1 + r() * 2.5, 0.5); }
      line(g, [[x + 2, 0], [x + 2, S]], '#2e2014', 7, 0.85); line(g, [[x + 8, 0], [x + 8, S]], '#d0aa73', 3, 0.5);
      for (const y of [28, 484]) rivet(g, x + w / 2, y, 4);
    }
    g.restore();
    blotches(g, r, 8, '#3d2a19', 5, 11, 0.8); scratches(g, r, 80, '#d8bb88', 18, 0.45);
    if (mark) diamond(g, 256, 250, 105, 120, '#d3bd92', false);
    dirtBand(g, r, 0.17); bake(g);
  });
}

export function canvasWeave() {
  return tex('canvas', (g, r) => {
    fill(g, '#A89A78');
    for (let y = 0; y < S; y += 8) line(g, [[0, y], [S, y + (r() - 0.5) * 4]], y % 16 ? '#84775A' : '#cdbf9a', 2, 0.35);
    for (let x = 0; x < S; x += 8) line(g, [[x, 0], [x + (r() - 0.5) * 4, S]], x % 16 ? '#84775A' : '#cdbf9a', 2, 0.3);
    blotches(g, r, 40, '#84775A', 15, 55, 0.4); blotches(g, r, 24, '#d6c9a4', 15, 50, 0.35);
    g.setLineDash([14, 10]);
    for (const y of [62, 452]) line(g, [[20, y], [256, y + 10], [492, y]], '#5F4930', 4, 0.7);
    for (const x of [34, 478]) line(g, [[x, 60], [x, 450]], '#5F4930', 4, 0.6);
    g.setLineDash([]);
    for (let i = 0; i < 12; i++) crack(g, r, r() * S, r() * S, r() * 6, 2, '#84775A');
    dirtBand(g, r, 0.4); bake(g, 0.9);
  });
}

/** face: 'side' (abstract mark), 'top' (tape strip), 'front' (tape tabs). */
export function cardboard({ face = 'side' } = {}) {
  return tex(`card${face}`, (g, r) => {
    fill(g, '#A98D64');
    blotches(g, r, 60, '#8d7350', 10, 50, 0.3); blotches(g, r, 40, '#c8ad80', 10, 45, 0.35);
    for (let i = 0; i < 9; i++) { // dents and creases
      const x = r() * S, y = r() * S, dx = (r() - 0.5) * 230, dy = (r() - 0.5) * 230;
      line(g, [[x, y], [x + dx, y + dy]], '#6f5638', 4, 0.4); line(g, [[x + 5, y + 5], [x + dx + 5, y + dy + 5]], '#e0c696', 4, 0.45);
    }
    const tape = (x, y, w, h) => {
      g.globalAlpha = 0.88; fill(g, '#C7B27E', x, y, w, h); g.globalAlpha = 1;
      fill(g, 'rgba(255,240,200,0.3)', x + w * 0.18, y, w * 0.16, h);
      g.strokeStyle = '#7d6540'; g.lineWidth = 3; g.strokeRect(x, y, w, h);
    };
    if (face === 'top') { tape(214, -5, 84, S + 10); line(g, [[0, 256], [S, 256]], '#5F4930', 5, 0.7); }
    if (face === 'front') { tape(216, -5, 80, 130); tape(216, 400, 80, 118); }
    if (face === 'side') { diamond(g, 380, 370, 62, 70, '#5F4930', false); }
    for (const p of [[[5, 5], [507, 5]], [[5, 5], [5, 507]], [[507, 5], [507, 507]]]) line(g, p, '#d9bd8b', 7, 0.6);
    scratches(g, r, 60, '#e3caa0', 16, 0.4); dirtBand(g, r, 0.15); bake(g);
  });
}

/** v bands: 0-.2 and .8-1 sidewall, .33-.67 tread, hole at the ends. */
export function rubber() {
  return tex('rubber', (g, r) => {
    fill(g, '#2f3031');
    blotches(g, r, 70, '#4a4a46', 8, 40, 0.35);
    fill(g, '#151617', 0, S * 0.32, S, S * 0.36);
    const block = pts => { g.fillStyle = '#43433f'; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.fill(); line(g, [pts[0], pts[1]], '#8a8170', 4, 0.65); };
    for (let i = 0; i < 7; i++) { // chunky staggered lugs
      const x = i * S / 7, w = S / 7 - 14;
      block([[x + 6, 168], [x + w, 168], [x + w + 8, 208], [x + w / 2, 250], [x, 214]]);
      block([[x + 40, 262], [x + 40 + w / 2, 226], [x + 40 + w, 262], [x + 34 + w, 342], [x + 46, 342]]);
    }
    for (const y of [0.13, 0.2, 0.8, 0.87]) { line(g, [[0, S * y], [S, S * y]], '#111', 6, 0.7); line(g, [[0, S * y + 6], [S, S * y + 6]], '#77726a', 2, 0.5); }
    blotches(g, r, 130, '#8E7B62', 2, 12, 0.5); blotches(g, r, 24, '#8E7B62', 14, 34, 0.28);
    scratches(g, r, 80, '#9a9284', 14, 0.45);
    fill(g, 'rgba(8,8,9,0.6)', 0, 0, S, 40); fill(g, 'rgba(8,8,9,0.6)', 0, S - 40, S, 40);
  });
}

// leaf clumps painted in a top-to-bottom light gradient: canvas top = crown (v = 1)
export function foliage({ base = '#5C6B44', light = '#8f9558', needle = false } = {}) {
  return tex(`leaf${base}${needle}`, (g, r) => {
    fill(g, '#4c5a36');
    const mid = [base, '#6B7A4C', '#617042'], high = [light, '#939a52', '#7f8c4c'], low = ['#4b5a35', '#52623a', base];
    const count = needle ? 520 : 300;
    for (let i = 0; i < count; i++) {
      const y = (i / count) * (S + 40) - 20 + (r() - 0.5) * 46, x = r() * S;
      const h = y / S + (r() - 0.5) * 0.34;
      const set = needle ? (h > 0.68 ? high : h > 0.35 ? mid : low) : h < 0.34 ? high : h < 0.68 ? mid : low;
      const a = needle ? 1.57 + (r() - 0.5) * 0.6 : 1.1 + (r() - 0.5) * 1.6, l = needle ? 24 + r() * 26 : 24 + r() * 16, w = needle ? 7 : l * 0.56;
      for (const dx of [-S, 0, S]) {
        if (x + dx < -60 || x + dx > S + 60) continue;
        g.save(); g.translate(x + dx, y); g.rotate(a);
        g.fillStyle = 'rgba(30,40,22,0.32)'; g.beginPath(); g.ellipse(6, -4, l, w, 0, 0, 7); g.fill();
        g.fillStyle = set[i % 3]; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w * 1.5, l, 0); g.quadraticCurveTo(0, w * 1.5, -l, 0); g.fill();
        line(g, [[-l * 0.7, 0], [l * 0.6, 0]], '#e3d98c', 2, h < 0.5 ? 0.22 : 0.08); g.restore();
      }
    }
    bake(g, 0.5);
  });
}

export function bark({ base = '#7a5c40', dark = '#3b2a1e' } = {}) {
  return tex(`bark${base}`, (g, r) => {
    fill(g, base);
    for (let i = 0; i < 70; i++) {
      const x = r() * S, y = r() * S, pts = [0, 1, 2, 3].map(k => [x + (r() - 0.5) * 26, y + k * (30 + r() * 30)]);
      line(g, pts, i % 3 ? dark : '#b4946c', i % 3 ? 3 + r() * 7 : 4, 0.7);
    }
    for (let i = 0; i < 4; i++) { const x = 60 + r() * 390, y = 60 + r() * 390; for (const [rad, c] of [[28, '#b4946c'], [20, dark], [9, '#1d140e']]) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rad * 0.6, rad, 0, 0, 7); g.fill(); } }
    blotches(g, r, 40, '#8E7B62', 8, 30, 0.35); bake(g, 0.8);
  });
}

export function stone() {
  return tex('stone', (g, r) => {
    fill(g, '#93846e');
    for (let y = 20; y < S; y += 44 + r() * 40) { const pts = [0, 128, 256, 384, 512].map(x => [x, y + (x % 512 ? (r() - 0.5) * 44 : 0)]); line(g, pts, r() < 0.5 ? '#ad9c80' : '#6f6253', 12 + r() * 26, 0.6); }
    blotches(g, r, 80, '#766a58', 8, 40, 0.45); blotches(g, r, 40, '#c2b190', 8, 34, 0.5); blotches(g, r, 40, '#7c7a4c', 10, 30, 0.45); blotches(g, r, 500, '#524a3e', 1, 4, 0.6);
    for (let i = 0; i < 9; i++) crack(g, r, r() * S, r() * S, r() * 6, 4 + r() * 5, '#453b30');
    scratches(g, r, 60, '#d9caa8', 20, 0.5);
    dirtBand(g, r, 0.22); bake(g);
  });
}

export function gold() {
  return tex('gold', (g, r) => {
    fill(g, '#D4A93C');
    blotches(g, r, 40, '#a87b24', 10, 45, 0.35); blotches(g, r, 30, '#F0D07A', 10, 40, 0.45);
    const ring = (rad, c, w, off = 0) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(256 + off, 256 + off, rad, 0, 7); g.stroke(); };
    ring(226, '#8f6720', 22); ring(222, '#F0D07A', 8, -5);
    ring(140, '#7d5a1c', 16, 5); ring(140, '#F0D07A', 14, -3);
    diamond(g, 256, 256, 62, 78, '#8f6720', false);
    for (const [x, w] of [[120, 46], [205, 16]]) line(g, [[x, 390], [x + 200, 70]], '#fff1bd', w, 0.42);
    scratches(g, r, 60, '#fbe7a6', 20, 0.6); bake(g, 0.8);
  });
}

/** Roughness map derived from paint: darker (rust, grime) reads rougher. */
export function roughnessFrom(colorCanvas, base = 0.8) {
  const key = `rough${base}`;
  colorCanvas._rough ||= {};
  if (colorCanvas._rough[key]) return colorCanvas._rough[key];
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.drawImage(colorCanvas, 0, 0, 128, 128);
  const img = g.getImageData(0, 0, 128, 128), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = (d[i] * 0.3 + d[i + 1] * 0.6 + d[i + 2] * 0.1) / 255;
    d[i] = d[i + 1] = d[i + 2] = Math.min(1, Math.max(0.2, base + (0.45 - lum) * 0.3)) * 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (colorCanvas._rough[key] = t);
}
