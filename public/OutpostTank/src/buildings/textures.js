import * as THREE from 'three';

const CACHE = new Map();
function rng(seedStr) {
  let s = 2166136261;
  for (const c of seedStr) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function make(key, size, draw, srgb = true) {
  if (CACHE.has(key)) return CACHE.get(key);
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size, rng(key));
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4; t.name = key; c.dataset && (c.dataset.key = key);
  CACHE.set(key, t); return t;
}
const fill = (x, c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
const dot = (x, c, a, b, r) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
const line = (x, c, w, pts) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); };
function blotches(x, s, R, n, colors, rMin, rMax) {
  for (let i = 0; i < n; i++) {
    const cx = R() * s, cy = R() * s, r = rMin + R() * (rMax - rMin);
    x.fillStyle = colors[(R() * colors.length) | 0]; x.beginPath();
    for (let k = 0; k <= 9; k++) { const a = k / 9 * 6.283, q = r * (0.55 + R() * 0.7); x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.75); }
    x.fill();
  }
}
function drips(x, s, R, n, color, len, top = () => R() * s * 0.5) {
  for (let i = 0; i < n; i++) {
    const a = R() * s, b = top(), l = len * (0.4 + R()), g = x.createLinearGradient(0, b, 0, b + l);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    fill(x, g, a, b, 2 + R() * 7, l);
  }
}
function dirtBand(x, s, color = '110,88,62') {
  const g = x.createLinearGradient(0, s * 0.76, 0, s);
  g.addColorStop(0, `rgba(${color},0)`); g.addColorStop(1, `rgba(${color},0.55)`);
  fill(x, g, 0, s * 0.76, s, s * 0.24);
}
function crack(x, R, a, b, steps, step) {
  let ang = R() * 6.283; const pts = [[a, b]];
  for (let i = 0; i < steps; i++) { ang += (R() - 0.5) * 1.3; a += Math.cos(ang) * step; b += Math.sin(ang) * step; pts.push([a, b]); }
  line(x, 'rgba(230,222,200,0.55)', 2, pts.map(([p, q]) => [p + 2, q + 2]));
  line(x, 'rgba(92,82,64,0.85)', 3.2, pts);
}

export function concrete({ base = '#B8AE9A', cracked = false, stained = false } = {}) {
  return make(`concrete|${base}|${cracked}|${stained}`, 512, (x, s, R) => {
    fill(x, base, 0, 0, s, s);
    blotches(x, s, R, 260, ['rgba(201,192,172,0.22)', 'rgba(148,139,120,0.18)', 'rgba(142,123,98,0.10)'], 8, 60);
    for (let i = 0; i < 1400; i++) dot(x, R() < 0.5 ? 'rgba(110,102,88,0.3)' : 'rgba(225,217,196,0.35)', R() * s, R() * s, R() * 1.8);
    for (let i = 0; i < 3; i++) fill(x, i === 1 ? 'rgba(255,238,200,0.09)' : 'rgba(96,82,66,0.09)', s * i * 0.33, 0, s * 0.34, s);
    { const g = x.createLinearGradient(0, 0, 0, s * 0.3); g.addColorStop(0, 'rgba(255,241,208,0.34)'); g.addColorStop(1, 'rgba(255,241,208,0)'); fill(x, g, 0, 0, s, s * 0.3); }
    drips(x, s, R, 26, 'rgba(92,78,60,0.2)', s * 0.3, () => R() * s * 0.08);
    for (let i = 0; i < 9; i++) { const a = R() * s, b = R() * s, r = 4 + R() * 9; dot(x, 'rgba(232,220,192,0.65)', a + 2, b + 3, r); dot(x, 'rgba(92,80,62,0.62)', a, b, r * 0.85); }
    // formwork seams and tie dots
    for (const p of [0.34, 0.67]) { fill(x, 'rgba(110,102,88,0.28)', s * p, 0, 2, s); fill(x, 'rgba(225,217,196,0.35)', s * p + 2, 0, 2, s); }
    fill(x, 'rgba(110,102,88,0.2)', 0, s * 0.5, s, 2);
    for (const u of [0.17, 0.5, 0.83]) for (const v of [0.25, 0.75]) { dot(x, 'rgba(225,217,196,0.5)', u * s + 1, v * s + 2, 5); dot(x, 'rgba(110,102,88,0.55)', u * s, v * s, 4); }
    if (stained) { drips(x, s, R, 9, 'rgba(105,88,66,0.22)', s * 0.22, () => 0); drips(x, s, R, 3, 'rgba(138,78,43,0.3)', s * 0.18); }
    if (cracked) for (let i = 0; i < 7; i++) crack(x, R, R() * s, R() * s, 6 + R() * 8, 14);
    // chipped, light-caught edges
    x.lineWidth = 7; x.strokeStyle = 'rgba(221,212,190,0.6)'; x.strokeRect(3, 3, s - 6, s - 6);
    for (let i = 0; i < 46; i++) { const e = R() * s, k = R() < 0.5 ? 4 : s - 4; R() < 0.5 ? dot(x, 'rgba(110,102,88,0.5)', e, k, 2 + R() * 6) : dot(x, 'rgba(110,102,88,0.5)', k, e, 2 + R() * 6); }
    dirtBand(x, s);
    for (let i = 0; i < 70; i++) { const a = R() * s, b = s - R() * R() * s * 0.13; dot(x, R() < 0.35 ? 'rgba(104,104,58,0.5)' : 'rgba(104,80,54,0.42)', a, b, 3 + R() * 12); }
  });
}

export function metalPainted({ base = '#6B6E69', hazard = false, corrugated = false, clean = false } = {}) {
  return make(`metal|${base}|${hazard}|${corrugated}|${clean}`, 512, (x, s, R) => {
    fill(x, base, 0, 0, s, s);
    if (clean) {
      blotches(x, s, R, 40, ['rgba(255,255,255,0.05)', 'rgba(0,0,0,0.07)'], 20, 70);
      line(x, 'rgba(232,222,194,0.45)', s * 0.07, [[s * 0.18, s * 0.45], [s * 0.45, s * 0.18]]); return;
    }
    blotches(x, s, R, 120, ['rgba(255,245,220,0.07)', 'rgba(30,28,24,0.09)'], 10, 60);
    if (corrugated) {
      for (let a = 0; a < s; a += s / 24) {
        const g = x.createLinearGradient(a, 0, a + s / 24, 0);
        g.addColorStop(0, 'rgba(40,36,30,0.35)'); g.addColorStop(0.45, 'rgba(235,230,210,0.28)'); g.addColorStop(1, 'rgba(40,36,30,0.25)');
        fill(x, g, a, 0, s / 24 + 1, s);
      }
    }
    if (corrugated) {
      for (const [u, v, w, h, col] of [[0.04, 0.5, 0.25, 0.46, 'rgba(150,92,56,0.5)'], [0.46, 0.03, 0.21, 0.45, 'rgba(225,215,180,0.24)'], [0.71, 0.53, 0.25, 0.43, 'rgba(76,96,92,0.4)']]) {
        fill(x, col, s * u, s * v, s * w, s * h);
        x.strokeStyle = 'rgba(30,28,24,0.5)'; x.lineWidth = 3; x.strokeRect(s * u, s * v, s * w, s * h);
        for (const a of [u + 0.02, u + w - 0.02]) for (const b of [v + 0.03, v + h - 0.03]) dot(x, 'rgba(225,215,190,0.75)', s * a, s * b, 4);
      }
      for (let i = 0; i < 5; i++) { const a = R() * s, b = R() * s * 0.7; for (let k = 0; k < 14; k++) dot(x, 'rgba(146,76,36,0.3)', a + (R() - 0.5) * 44, b + (R() - 0.5) * 30, 4 + R() * 14); fill(x, 'rgba(130,68,34,0.28)', a - 8, b, 16, 60 + R() * 110); }
    }
    if (hazard) {
      x.save(); x.fillStyle = '#1F2022';
      for (let a = -s; a < s * 2; a += s / 3) { x.beginPath(); x.moveTo(a, 0); x.lineTo(a + s / 6, 0); x.lineTo(a + s / 6 - s, s); x.lineTo(a - s, s); x.fill(); }
      x.restore();
    }
    blotches(x, s, R, hazard ? 20 : 34, ['rgba(138,78,43,0.38)', 'rgba(90,50,30,0.28)', 'rgba(196,106,43,0.18)'], 4, 30);
    for (let i = 0; i < 500; i++) dot(x, R() < 0.6 ? 'rgba(90,50,30,0.5)' : 'rgba(220,212,190,0.4)', R() * s, R() * s, R() * 2);
    // panel seams, rivets, rust drips
    for (const v of [0.02, 0.5, 0.98]) {
      fill(x, 'rgba(30,28,24,0.45)', 0, s * v - 2, s, 3); fill(x, 'rgba(230,222,200,0.3)', 0, s * v + 1, s, 2);
      for (let u = 0.04; u < 1; u += 0.115) { const b = s * v + (v > 0.9 ? -12 : 12); dot(x, 'rgba(30,28,24,0.55)', u * s + 1, b + 2, 4); dot(x, 'rgba(215,205,180,0.6)', u * s, b, 3); if (R() < 0.3) fill(x, 'rgba(138,78,43,0.35)', u * s - 2, b, 4, 20 + R() * 60); }
    }
    drips(x, s, R, 18, 'rgba(138,78,43,0.45)', s * 0.28);
    for (let i = 0; i < 40; i++) { const a = R() * s, b = (R() < 0.5 ? 0.04 : 0.53) * s + R() * 12, r = 2 + R() * 6; dot(x, 'rgba(240,228,198,0.5)', a - 1, b - 2, r); dot(x, 'rgba(70,46,30,0.7)', a, b, r * 0.8); }
    { const g = x.createLinearGradient(0, 0, 0, s * 0.35); g.addColorStop(0, 'rgba(255,236,196,0.2)'); g.addColorStop(1, 'rgba(255,236,196,0)'); fill(x, g, 0, 0, s, s * 0.35); }
    x.lineWidth = 8; x.strokeStyle = 'rgba(220,210,185,0.28)'; x.strokeRect(4, 4, s - 8, s - 8);
    dirtBand(x, s, '105,70,45');
  });
}

export function galvanized() {
  return make('galvanized', 512, (x, s, R) => {
    fill(x, '#9DA3A0', 0, 0, s, s);
    blotches(x, s, R, 420, ['rgba(200,206,202,0.28)', 'rgba(105,112,112,0.25)', 'rgba(130,136,134,0.3)'], 6, 34);
    blotches(x, s, R, 44, ['rgba(138,78,43,0.55)', 'rgba(90,50,30,0.45)'], 3, 22);
    drips(x, s, R, 14, 'rgba(138,78,43,0.4)', s * 0.2);
    dirtBand(x, s, '110,70,45');
  });
}

export function wood({ base = '#8A6A46', planks = 1 } = {}) {
  return make(`wood|${base}|${planks}`, 512, (x, s, R) => {
    fill(x, base, 0, 0, s, s);
    const h = s / planks;
    for (let p = 0; p < planks; p++) {
      fill(x, `rgba(${R() < 0.5 ? '255,230,190' : '40,24,10'},0.1)`, 0, p * h, s, h);
      for (let i = 0; i < 26 / Math.sqrt(planks); i++) { const b = p * h + R() * h; line(x, R() < 0.6 ? 'rgba(60,40,22,0.35)' : 'rgba(200,170,125,0.3)', 1 + R() * 3, [[0, b], [s * 0.3, b + (R() - 0.5) * 12], [s * 0.7, b + (R() - 0.5) * 12], [s, b]]); }
      for (let i = 0; i < 2; i++) { const a = R() * s, b = p * h + R() * h; x.strokeStyle = 'rgba(55,35,18,0.55)'; x.lineWidth = 3; x.beginPath(); x.ellipse(a, b, 14, 6, 0, 0, 7); x.stroke(); }
      fill(x, 'rgba(40,26,14,0.7)', 0, p * h, s, 5); fill(x, 'rgba(220,190,140,0.35)', 0, p * h + 5, s, 3);
      for (const a of [18, s - 18]) for (const b of [0.3, 0.7]) dot(x, 'rgba(35,28,22,0.8)', a, p * h + b * h, 5);
    }
    dirtBand(x, s, '75,55,35');
  });
}

export function canvasWeave() {
  return make('canvas', 512, (x, s, R) => {
    fill(x, '#A89A78', 0, 0, s, s);
    blotches(x, s, R, 130, ['rgba(132,119,90,0.3)', 'rgba(205,192,155,0.22)'], 12, 55);
    for (let a = 0; a < s; a += 6) { fill(x, 'rgba(100,88,62,0.16)', a, 0, 2, s); fill(x, 'rgba(225,214,180,0.14)', 0, a, s, 2); }
    x.setLineDash([14, 10]);
    for (const v of [0.14, 0.86]) line(x, 'rgba(85,72,48,0.75)', 5, [[20, s * v], [s - 20, s * v]]);
    for (const u of [0.08, 0.92]) line(x, 'rgba(85,72,48,0.6)', 4, [[s * u, 40], [s * u, s - 40]]);
    x.setLineDash([]);
    for (let i = 0; i < 16; i++) { const a = R() * s, b = R() * s; line(x, 'rgba(110,96,68,0.35)', 4, [[a, b], [a + 30 + R() * 50, b + (R() - 0.5) * 24]]); }
    dirtBand(x, s);
  });
}

// fray: ragged transparent border; net: punched mesh holes
export function camo({ fray = true, net = false } = {}) {
  return make(`camo|${fray}|${net}`, 512, (x, s, R) => {
    fill(x, '#79774F', 0, 0, s, s);
    blotches(x, s, R, 74, ['#656844', '#59603F', '#85744E', '#99905F'], 24, 66);
    for (let i = 0; i < 260; i++) line(x, R() < 0.5 ? 'rgba(190,175,115,0.4)' : 'rgba(48,50,30,0.35)', 3, [[R() * s, R() * s], [R() * s * 0.06 + R() * s, R() * s]].map((p, k, q) => k ? [q[0][0] + 14, q[0][1] + (R() - 0.5) * 14] : p));
    for (let a = 0; a < s; a += 9) { fill(x, 'rgba(40,40,20,0.16)', a, 0, 2, s); fill(x, 'rgba(220,210,160,0.1)', 0, a, s, 2); }
    if (net) { x.globalCompositeOperation = 'destination-out'; for (let a = 6; a < s; a += 18) for (let b = 6; b < s; b += 18) fill(x, '#000', a, b, 4, 4); x.globalCompositeOperation = 'source-over'; }
    if (fray) {
      x.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 300; i++) { const e = R() * s, side = i % 4, r = 2 + R() * 8; dot(x, '#000', side < 2 ? e : side === 2 ? 0 : s, side < 2 ? (side ? s : 0) : e, r); }
      x.globalCompositeOperation = 'source-over';
    }
  });
}

export function screen() {
  return make('screen', 512, (x, s, R) => {
    fill(x, '#2F3B40', 0, 0, s, s);
    const ink = '#B9C6A6';
    // abstract icons only: crossed tools, cog, bars, blocks
    line(x, ink, 26, [[70, 90], [190, 210]]); line(x, ink, 26, [[190, 90], [70, 210]]);
    dot(x, ink, 70, 90, 30); dot(x, '#2F3B40', 56, 76, 18);
    for (let i = 0; i < 8; i++) { const a = i * 0.785; line(x, ink, 22, [[130, 350], [130 + Math.cos(a) * 66, 350 + Math.sin(a) * 66]]); }
    dot(x, ink, 130, 350, 48); dot(x, '#2F3B40', 130, 350, 20);
    for (let i = 0; i < 4; i++) fill(x, ink, 260, 90 + i * 40, 90 + R() * 110, 14);
    x.strokeStyle = ink; x.lineWidth = 8; x.strokeRect(240, 360, 220, 50); fill(x, ink, 254, 374, 140, 22);
    fill(x, ink, 390, 260, 56, 56); fill(x, ink, 320, 290, 50, 26);
    for (let a = 0; a < s; a += 8) fill(x, 'rgba(0,0,0,0.18)', 0, a, s, 3);
    line(x, 'rgba(232,222,194,0.2)', 40, [[40, 170], [170, 40]]);
  });
}

// alpha chain link; cells repeat with the material UVs
export function diamondMesh() {
  return make('diamond', 1024, (x, s, R) => {
    x.clearRect(0, 0, s, s);
    const nx = 22, ny = 16, cw = s / nx, ch = s / ny, sag = u => Math.sin(u / s * Math.PI) * 9;
    for (const [c, w, off] of [['#7d827c', 10, 2], ['#cdd0c4', 5.5, 0]]) for (let i = -ny; i <= nx + ny; i++) for (const dir of [1, -1]) {
      const pts = [];
      for (let k = 0; k <= 32; k++) { const b = k / 32 * s, a = i * cw + dir * b / ch * cw; pts.push([a + off, b + sag(a) + off]); }
      line(x, c, w, pts);
    }
    x.globalCompositeOperation = 'source-atop';
    blotches(x, s, R, 90, ['rgba(138,78,43,0.6)', 'rgba(90,50,30,0.45)'], 8, 44);
    x.globalCompositeOperation = 'source-over';
  });
}

// canvas top = back of the hangar bay
export function floorBay() {
  return make('floorBay', 1024, (x, s, R) => {
    fill(x, '#A39A87', 0, 0, s, s);
    blotches(x, s, R, 320, ['rgba(201,192,172,0.18)', 'rgba(110,102,88,0.16)'], 12, 80);
    for (const a of [0.5]) { fill(x, 'rgba(110,102,88,0.5)', 0, s * a, s, 4); fill(x, 'rgba(110,102,88,0.3)', s * a, 0, 3, s); }
    for (const u of [0.3, 0.7]) { fill(x, '#C99A3B', s * u - 14, s * 0.12, 28, s * 0.82); for (let i = 0; i < 90; i++) dot(x, 'rgba(163,154,135,0.8)', s * u - 16 + R() * 32, s * (0.12 + R() * 0.82), 2 + R() * 7); }
    for (const u of [0.4, 0.6]) for (let b = s * 0.3; b < s; b += 22) line(x, 'rgba(45,40,34,0.22)', 8, [[s * u - 24, b], [s * u, b - 10], [s * u + 24, b]]);
    blotches(x, s, R, 9, ['rgba(40,34,28,0.35)'], 18, 55);
    for (let i = 0; i < 9; i++) crack(x, R, R() * s, R() * s, 8, 18);
  });
}

export function roughnessFrom(colorCanvas, base = 0.8) {
  return make(`rough|${base}|${colorCanvas.dataset.key}`, colorCanvas.width, (x, s) => {
    x.drawImage(colorCanvas, 0, 0);
    const d = x.getImageData(0, 0, s, s);
    for (let i = 0; i < d.data.length; i += 4) {
      const lum = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 765;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.max(0, Math.min(255, (base + (0.5 - lum) * 0.2) * 255));
      d.data[i + 3] = 255;
    }
    x.putImageData(d, 0, 0);
  }, false);
}
