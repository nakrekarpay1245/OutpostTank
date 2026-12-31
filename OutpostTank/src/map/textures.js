// Painted canvas textures for Outpost Tank. Seeded and cached: each generator paints once.
import * as THREE from 'three';

const cache = new Map();
const cached = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const range = (r, a, b) => a + (b - a) * r();
const pick = (r, list) => list[Math.floor(r() * list.length)];

function makeCanvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function toTexture(canvas, repeatX = false, repeatY = false) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeatX) t.wrapS = THREE.RepeatWrapping;
  if (repeatY) t.wrapT = THREE.RepeatWrapping;
  return t;
}
function dot(g, x, y, rx, ry, color, alpha = 1, rot = 0) {
  g.globalAlpha = alpha; g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
}
function soft(g, x, y, rad, color, alpha) { // radial soft spot; color is '#rrggbb'
  const grd = g.createRadialGradient(x, y, 0, x, y, rad), a = Math.round(alpha * 255).toString(16).padStart(2, '0');
  grd.addColorStop(0, color + a); grd.addColorStop(0.55, color + a); grd.addColorStop(1, color + '00');
  g.fillStyle = grd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
}
// draw again across the borders so a tile stays seamless
function wrapped(size, x, y, pad, draw) {
  for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size])
    if (x + dx > -pad && x + dx < size + pad && y + dy > -pad && y + dy < size + pad) draw(x + dx, y + dy);
}
// cuts the painting to an irregular soft-edged shape
function feather(g, r, size, kind = 'blob') {
  const [mask, m] = makeCanvas(size), c = size / 2;
  if (kind === 'rect') {
    for (let y = 150; y <= size - 150; y += 60) for (let x = 150; x <= size - 150; x += 60)
      soft(m, x + range(r, -30, 30), y + range(r, -30, 30), range(r, 100, 140), '#000000', 0.95);
  } else {
    soft(m, c, c, size * 0.38, '#000000', 1);
    for (let i = 0; i < 90; i++) {
      const a = r() * Math.PI * 2, d = range(r, 0.2, 0.36) * size;
      soft(m, c + Math.cos(a) * d, c + Math.sin(a) * d, range(r, 0.05, 0.13) * size, '#000000', 0.9);
    }
  }
  g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0); g.globalCompositeOperation = 'source-over';
}
function speckle(g, r, size, count, colors, min, max, alpha = 1) {
  for (let i = 0; i < count; i++) dot(g, r() * size, r() * size, range(r, min, max), range(r, min, max) * 0.75, pick(r, colors), alpha, r() * 3);
}
function crackNetwork(g, r, x0, y0, x1, y1, cell, width) { // jittered cell lattice reads as dried mud
  const nx = Math.ceil((x1 - x0) / cell), ny = Math.ceil((y1 - y0) / cell);
  const pts = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) =>
    [x0 + i * cell + range(r, -0.38, 0.38) * cell + (j % 2) * cell * 0.5, y0 + j * cell + range(r, -0.38, 0.38) * cell]));
  const line = (a, b) => {
    const mx = (a[0] + b[0]) / 2 + range(r, -0.14, 0.14) * cell, my = (a[1] + b[1]) / 2 + range(r, -0.14, 0.14) * cell;
    for (const [color, w, off] of [['#BBA37A', width * 0.6, width * 0.8], ['#66533C', width, 0]]) {
      g.strokeStyle = color; g.lineWidth = w * range(r, 0.6, 1.2); g.beginPath();
      g.moveTo(a[0] + off, a[1] + off); g.lineTo(mx + off, my + off); g.lineTo(b[0] + off, b[1] + off); g.stroke();
    }
  };
  g.lineCap = 'round';
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    if (i < nx && r() < 0.86) line(pts[j][i], pts[j][i + 1]);
    if (j < ny && r() < 0.86) line(pts[j][i], pts[j + 1][i]);
  }
}

export function dirtTile() {
  return cached('dirt', () => {
    const S = 1024, r = mulberry32(11), [c, g] = makeCanvas(S);
    g.fillStyle = '#AD966F'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 150; i++) {
      const x = r() * S, y = r() * S, rad = range(r, 40, 130), col = pick(r, ['#B9A378', '#9F8A66', '#A89268']);
      wrapped(S, x, y, rad, (px, py) => soft(g, px, py, rad, col, 0.32));
    }
    for (let i = 0; i < 1300; i++) { // pebbles with a soft shadow
      const x = r() * S, y = r() * S, s = range(r, 1.5, 5), col = pick(r, ['#C9B791', '#8D7A5C', '#A9A18C']);
      wrapped(S, x, y, 8, (px, py) => { dot(g, px + 1.5, py + 2, s, s * 0.7, '#6F5E45', 0.3); dot(g, px, py, s, s * 0.7, col, 0.85); });
    }
    g.lineCap = 'round';
    for (let k = 0; k < 120; k++) { // dry-grass speck clusters
      const cx = r() * S, cy = r() * S, col = pick(r, ['#8F8A5C', '#7F7C50', '#B3A468']);
      for (let i = 0; i < 14; i++) {
        const x = cx + range(r, -20, 20), y = cy + range(r, -14, 14), lean = range(r, -5, 5), len = range(r, 5, 13);
        wrapped(S, x, y, 16, (px, py) => { g.strokeStyle = col; g.globalAlpha = 0.7; g.lineWidth = 2;
          g.beginPath(); g.moveTo(px, py); g.lineTo(px + lean, py - len); g.stroke(); g.globalAlpha = 1; });
      }
    }
    return toTexture(c, true, true);
  });
}

export function crackedDecal({ size = 1024 } = {}) {
  return cached('cracked' + size, () => {
    const r = mulberry32(23), [c, g] = makeCanvas(size), k = size / 1024;
    g.fillStyle = '#A08866'; g.fillRect(0, 0, size, size);
    for (let i = 0; i < 70; i++) soft(g, r() * size, r() * size, range(r, 40, 140) * k, pick(r, ['#97865F', '#B29C74', '#8E7656']), 0.5);
    crackNetwork(g, r, 0, 0, size, size, 118 * k, 6 * k);
    speckle(g, r, size, 500, ['#7E6A4E', '#C4AC82'], 2 * k, 5 * k, 0.6);
    feather(g, r, size);
    return toTexture(c);
  });
}

export function gravelDecal({ size = 1024 } = {}) {
  return cached('gravel' + size, () => {
    const r = mulberry32(37), [c, g] = makeCanvas(size), k = size / 1024;
    g.fillStyle = '#A9A18C'; g.fillRect(0, 0, size, size);
    for (let i = 0; i < 40; i++) soft(g, r() * size, r() * size, range(r, 60, 150) * k, pick(r, ['#B6AE99', '#99917D', '#B5A07A']), 0.55);
    speckle(g, r, size, 6500, ['#C2BBA7', '#8B8474', '#B3AB95', '#7D7666', '#A9A18C'], 2 * k, 7 * k, 0.9);
    feather(g, r, size);
    return toTexture(c);
  });
}

export function roadDecal() { // u runs along the road and tiles; v runs across
  return cached('road', () => {
    const W = 1024, H = 384, r = mulberry32(41), [c, g] = makeCanvas(W, H);
    for (let y = 0; y < H; y++) { // soft shoulders
      const t = Math.min(y, H - 1 - y) / 80;
      g.fillStyle = `rgba(184,160,116,${Math.min(1, t) * 0.97})`; g.fillRect(0, y, W, 1);
    }
    const wave = (x, p) => Math.sin(x / W * Math.PI * 2 * 2 + p) * 6 + Math.sin(x / W * Math.PI * 2 * 5 + p * 3) * 3; // periodic
    for (let i = 0; i < 1600; i++) dot(g, r() * W, range(r, 50, H - 50), range(r, 2, 8), range(r, 1.5, 4), pick(r, ['#C6AF83', '#A38C66', '#D0BB8F']), 0.6);
    for (const [base, p] of [[H * 0.31, 0.5], [H * 0.69, 2.4]]) {
      for (const [dy, width, color, alpha] of [[0, 40, '#96805C', 0.55], [-13, 6, '#7F6A4B', 0.75], [12, 5, '#7F6A4B', 0.6], [21, 4, '#D3BF93', 0.8]]) {
        g.strokeStyle = color; g.globalAlpha = alpha; g.lineWidth = width; g.beginPath();
        for (let x = 0; x <= W; x += 16) g.lineTo(x, base + dy + wave(x, p));
        g.stroke();
      }
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 500; i++) { // ragged edge tufts of dirt
      const top = r() < 0.5, y = top ? range(r, 14, 75) : range(r, H - 75, H - 14);
      dot(g, r() * W, y, range(r, 4, 18), range(r, 3, 8), '#B59E73', 0.45);
    }
    return toTexture(c, true, false);
  });
}

export function apronDecal() {
  return cached('apron', () => {
    const S = 1024, r = mulberry32(53), [c, g] = makeCanvas(S);
    g.fillStyle = '#ADA48C'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) soft(g, r() * S, r() * S, range(r, 60, 180), pick(r, ['#B7AF9A', '#9C9582', '#B39E78']), 0.6);
    speckle(g, r, S, 4200, ['#C5BEAA', '#8F8878', '#817A69', '#B9B19B'], 2, 8, 0.85);
    feather(g, r, S, 'rect');
    return toTexture(c);
  });
}

export function craterDecal() {
  return cached('crater', () => {
    const S = 1024, C = S / 2, r = mulberry32(67), [c, g] = makeCanvas(S);
    const ring = (rad, jitter) => { g.beginPath();
      for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, d = rad + (i % 48 ? range(r, -jitter, jitter) : 0);
        g.lineTo(C + Math.cos(a) * d, C + Math.sin(a) * d); }
      g.closePath(); };
    soft(g, C, C, 500, '#8B7052', 0.75);
    g.fillStyle = '#B59D75'; ring(390, 22); g.fill();         // raised rim highlight
    g.fillStyle = '#6C5540'; ring(345, 18); g.fill();         // inner wall
    g.fillStyle = '#85694D'; g.beginPath(); g.ellipse(C, C + 34, 305, 290, 0, 0, Math.PI * 2); g.fill();
    soft(g, C, C + 40, 230, '#6E563F', 0.65);
    g.lineCap = 'round';
    for (let i = 0; i < 70; i++) { // gullies down the wall and cracks beyond the rim
      const a = r() * Math.PI * 2, out = i % 2 === 0, d0 = out ? 390 : 290, d1 = out ? range(r, 430, 500) : 345;
      g.strokeStyle = '#59442F'; g.globalAlpha = 0.75; g.lineWidth = range(r, 3, 9); g.beginPath();
      g.moveTo(C + Math.cos(a) * d0, C + Math.sin(a) * d0); g.lineTo(C + Math.cos(a + range(r, -0.08, 0.08)) * d1, C + Math.sin(a + range(r, -0.08, 0.08)) * d1); g.stroke();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 260; i++) {
      const a = r() * Math.PI * 2, d = range(r, 60, 475), s = range(r, 3, 12), x = C + Math.cos(a) * d, y = C + Math.sin(a) * d;
      dot(g, x + 3, y + 4, s, s * 0.7, '#4F3D2B', 0.45); dot(g, x, y, s, s * 0.7, pick(r, ['#B8A37D', '#937B5B', '#A9A18C']));
    }
    return toTexture(c);
  });
}

export function grassTuft() {
  return cached('tuft', () => {
    const S = 128, r = mulberry32(71), [c, g] = makeCanvas(S);
    g.lineCap = 'round';
    [-42, -20, 0, 22, 44].forEach((lean, i) => {
      g.strokeStyle = ['#8F8A5C', '#A49B63', '#7F7D50', '#B0A268', '#8F8A5C'][i]; g.lineWidth = 11; g.beginPath();
      const x = S / 2 + lean * 0.3; g.moveTo(x, S - 6);
      g.quadraticCurveTo(x + lean * 0.3, S * 0.55, x + lean, range(r, 14, 54)); g.stroke();
    });
    return toTexture(c);
  });
}

// grayscale roughness map derived from a painted canvas (lighter paint reads slightly smoother)
export function roughnessFrom(canvas, base = 0.95) {
  const [c, g] = makeCanvas(256);
  g.drawImage(canvas, 0, 0, 256, 256);
  const img = g.getImageData(0, 0, 256, 256), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0, Math.min(255, base * 255 - ((d[i] + d[i + 1] + d[i + 2]) / 3 - 140) * 0.25));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
