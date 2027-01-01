// Painted canvas textures for Outpost Tank ground and decals. Seeded and cached: each generator paints once.
import * as THREE from 'three';

const cache = new Map();
const cached = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const range = (r, a, b) => a + (b - a) * r();
const pick = (r, list) => list[Math.floor(r() * list.length)];
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function makeCanvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function toTexture(canvas, repeatX = false, repeatY = false) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeatX) t.wrapS = THREE.RepeatWrapping;
  if (repeatY) t.wrapT = THREE.RepeatWrapping;
  return t;
}
function dot(g, x, y, rx, ry, color, alpha = 1, rot = 0) {
  g.globalAlpha = alpha; g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
}
// draw again across the borders so a tile stays seamless
function wrapped(w, h, x, y, pad, draw) {
  for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h])
    if (x + dx > -pad && x + dx < w + pad && y + dy > -pad && y + dy < h + pad) draw(x + dx, y + dy);
}
// periodic value-noise fbm: u, v in 0..1, seamless
function fbm(seed, baseFreq = 4, octaves = 4) {
  const r = mulberry32(seed), N = 256, lat = Float32Array.from({ length: N * N }, () => r());
  return (u, v) => {
    let sum = 0, amp = 0.5, f = baseFreq, norm = 0;
    for (let o = 0; o < octaves; o++) {
      const x = u * f, y = v * f, i = Math.floor(x), j = Math.floor(y);
      let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
      // u, v stay within -1..2, so one added period keeps the indices positive
      const i0 = (i + f) % f, i1 = (i0 + 1) % f, j0 = ((j + f) % f) * 256 + o * 4099, j1 = ((j + 1 + f) % f) * 256 + o * 4099;
      sum += amp * ((lat[(j0 + i0) & 65535] * (1 - a) + lat[(j0 + i1) & 65535] * a) * (1 - b) + (lat[(j1 + i0) & 65535] * (1 - a) + lat[(j1 + i1) & 65535] * a) * b);
      norm += amp; amp *= 0.55; f *= 2;
    }
    return sum / norm;
  };
}
// soft-layer painter: fn(u, v) -> [r, g, b, a?] evaluated at half resolution, then upscaled
function pixels(g, w, h, fn) {
  const hw = w >> 1, hh = h >> 1, [c, x2] = makeCanvas(hw, hh), img = x2.createImageData(hw, hh), d = img.data;
  for (let y = 0, i = 0; y < hh; y++) for (let x = 0; x < hw; x++, i += 4) {
    const col = fn((x + 0.5) / hw, (y + 0.5) / hh);
    d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = col.length > 3 ? col[3] * 255 : 255;
  }
  x2.putImageData(img, 0, 0);
  g.drawImage(c, 0, 0, w, h);
}
/** fine sand grain, tiled; keeps the alpha of what is already painted */
function grainOver(g, w, h, strength) {
  const [c, x] = makeCanvas(256), img = x.createImageData(256, 256), d = img.data, r = mulberry32(5);
  for (let i = 0; i < d.length; i += 4) {
    const n = r() - 0.5;
    d[i] = d[i + 1] = d[i + 2] = n > 0 ? 255 : 0; d[i + 3] = Math.abs(n) * 2 * strength * 255;
  }
  x.putImageData(img, 0, 0);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = g.createPattern(c, 'repeat'); g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
}
/** little stone with a cast shadow, lit from the upper left (matches the sun) */
function stone(g, r, x, y, s, color, light = '#d6c7a4', alpha = 1) {
  const a = r() * 3.14, k = range(r, 0.6, 0.85);
  dot(g, x + s * 0.45, y + s * 0.55, s * 1.05, s * k, '#3f3122', 0.38 * alpha, a);
  dot(g, x, y, s, s * k, color, alpha, a);
  dot(g, x - s * 0.25, y - s * 0.28, s * 0.52, s * k * 0.42, light, 0.55 * alpha, a);
}
function crackLine(g, r, x, y, len, width, color, alpha) {
  let a = r() * 6.283;
  g.strokeStyle = color; g.lineCap = 'round';
  const steps = Math.ceil(len / 11);
  for (let i = 0; i < steps; i++) {
    const nx = x + Math.cos(a) * 11, ny = y + Math.sin(a) * 11;
    g.globalAlpha = alpha; g.lineWidth = width * (1 - i / steps) + 0.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
    x = nx; y = ny; a += range(r, -0.75, 0.75);
    if (r() < 0.09 && len > 40) crackLine(g, r, x, y, len * 0.35, width * 0.6, color, alpha * 0.8);
  }
  g.globalAlpha = 1;
}

// ---------------- base dirt (10 m tile) ----------------
export function dirtTile() {
  return cached('dirt', () => {
    const S = 1024, r = mulberry32(11), [c, g] = makeCanvas(S);
    const a = fbm(3, 3, 5), b = fbm(9, 6, 4);
    const base = rgb('#9E8761'), warm = rgb('#A68761'), pale = rgb('#AF9C78'), deep = rgb('#8B7453');
    const wx = fbm(13, 8, 3), wy = fbm(19, 8, 3);
    pixels(g, S, S, (u0, v0) => {
      const u = u0 + (wx(u0, v0) - 0.5) * 0.2, v = v0 + (wy(u0, v0) - 0.5) * 0.2; // warp hides the noise lattice
      let col = mix(base, warm, smooth(0.46, 0.72, a(u, v)));
      col = mix(col, pale, smooth(0.52, 0.76, b(u, v)) * 0.75);
      col = mix(col, deep, smooth(0.48, 0.28, b((u + 0.37) % 1, (v + 0.11) % 1)) * 0.5);
      return [col[0], col[1], col[2]];
    });
    grainOver(g, S, S, 0.11);
    // wind-blown sand streaks
    g.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const x = r() * S, y = r() * S, len = range(r, 30, 110);
      wrapped(S, S, x, y, 130, (px, py) => {
        g.strokeStyle = '#C2AE86'; g.globalAlpha = 0.16; g.lineWidth = range(r, 4, 10);
        g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + len / 2, py - len * 0.12, px + len, py - len * 0.06); g.stroke(); g.globalAlpha = 1;
      });
    }
    for (let i = 0; i < 34; i++) {
      const x = r() * S, y = r() * S, len = range(r, 25, 80), seed = r() * 1e9;
      wrapped(S, S, x, y, 110, (px, py) => crackLine(g, mulberry32(seed), px, py, len, 2.4, '#66513A', 0.45));
    }
    for (let i = 0; i < 520; i++) {
      const x = r() * S, y = r() * S, s = i < 30 ? range(r, 5, 9) : range(r, 1.4, 3.8), col = pick(r, ['#B4A07A', '#877254', '#9C9078', '#C0AC83']), seed = r() * 1e9;
      wrapped(S, S, x, y, 16, (px, py) => stone(g, mulberry32(seed), px, py, s, col));
    }
    for (let k = 0; k < 90; k++) { // dry grass stubble
      const cx = r() * S, cy = r() * S, col = pick(r, ['#837A47', '#76713F', '#B39E5C']), seed = r() * 1e9;
      wrapped(S, S, cx, cy, 30, (px, py) => {
        const q = mulberry32(seed);
        dot(g, px + 3, py + 2, 11, 6, '#4d3e2a', 0.18);
        for (let i = 0; i < 13; i++) {
          const x = px + range(q, -11, 11), y = py + range(q, -6, 6);
          g.strokeStyle = col; g.globalAlpha = 0.85; g.lineWidth = 1.8;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + range(q, -6, 6), y - range(q, 4, 11)); g.stroke();
        }
        g.globalAlpha = 1;
      });
    }
    for (let i = 0; i < 26; i++) { // twigs
      const x = r() * S, y = r() * S, a0 = r() * 6.28, l = range(r, 10, 24);
      g.strokeStyle = '#6a5136'; g.globalAlpha = 0.55; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a0) * l, y + Math.sin(a0) * l); g.lineTo(x + Math.cos(a0 + 0.5) * l * 1.4, y + Math.sin(a0 + 0.5) * l * 1.4); g.stroke(); g.globalAlpha = 1;
    }
    return toTexture(c, true, true);
  });
}

// ---------------- dried, cracked mud ----------------
export function crackedDecal({ size = 1024 } = {}) {
  return cached('cracked' + size, () => {
    const [c, g] = makeCanvas(size), r = mulberry32(23);
    const N = 11, pts = [];
    for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) pts[(j + 1) * (N + 2) + i + 1] = [i + range(r, 0.08, 0.92), j + range(r, 0.08, 0.92), r()];
    const warpA = fbm(31, 7, 4), warpB = fbm(47, 7, 4), tone = fbm(5, 4, 4), edge = fbm(8, 5, 5);
    pixels(g, size, size, (u, v) => {
      const dx = u - 0.5, dy = v - 0.5, rad = Math.hypot(dx, dy) * 2 + (edge(u, v) - 0.5) * 1.15;
      const alpha = smooth(0.98, 0.42, rad);
      if (alpha <= 0) return [140, 115, 84, 0];
      const px = (u + (warpA(u, v) - 0.5) * 0.17) * N, py = (v + (warpB(u, v) - 0.5) * 0.17) * N;
      const ci = Math.floor(px), cj = Math.floor(py);
      let d1 = 9, d2 = 9, id = 0, ox = 0, oy = 0;
      for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
        const p = pts[(j + 1) * (N + 2) + i + 1]; if (!p) continue;
        const d = Math.hypot(p[0] - px, p[1] - py);
        if (d < d1) { d2 = d1; d1 = d; id = p[2]; ox = px - p[0]; oy = py - p[1]; } else if (d < d2) d2 = d;
      }
      const gap = d2 - d1, t = tone(u, v);
      let col = mix(rgb('#987C59'), rgb('#B39A72'), clamp(t * 1.7 - 0.35 + (id - 0.5) * 0.35));
      // curled plate edges catch the light on the upper left
      const lip = smooth(0.2, 0.05, gap);
      col = mix(col, (ox + oy < 0) ? rgb('#C4AD83') : rgb('#856B4C'), lip * 0.6);
      const crackW = 0.012 + 0.055 * smooth(0.38, 0.72, warpA((u + 0.5) % 1, v));
      col = mix(col, rgb('#6E563C'), smooth(crackW, crackW * 0.35, gap) * smooth(0.95, 0.5, rad));
      return [col[0], col[1], col[2], alpha * 0.84];
    });
    grainOver(g, size, size, 0.1);
    for (let i = 0; i < 240; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 0.34 * size;
      stone(g, r, size / 2 + Math.cos(a) * d, size / 2 + Math.sin(a) * d, range(r, 2, 5), pick(r, ['#B8A27A', '#8A7354']));
    }
    return toTexture(c);
  });
}

// ---------------- loose gravel (also tinted by map.js for camp and boss dirt) ----------------
export function gravelDecal({ size = 1024 } = {}) {
  return cached('gravel' + size, () => {
    const r = mulberry32(37), [c, g] = makeCanvas(size), k = size / 1024;
    const edge = fbm(21, 5, 5), tone = fbm(25, 5, 4);
    const fall = (u, v) => smooth(0.96, 0.34, Math.hypot(u - 0.5, v - 0.5) * 2 + (edge(u, v) - 0.5) * 1.3);
    pixels(g, size, size, (u, v) => {
      const a = fall(u, v), t = tone(u, v);
      const col = mix(rgb('#958870'), rgb('#B2A58A'), smooth(0.35, 0.65, t));
      return [col[0], col[1], col[2], a * (0.5 + smooth(0.4, 0.65, t) * 0.3)];
    });
    grainOver(g, size, size, 0.2);
    for (let i = 0; i < 2900; i++) {
      const u = range(r, 0.04, 0.96), v = range(r, 0.04, 0.96), a = fall(u, v);
      if (r() > a * 1.15 || tone(u * 2 % 1, v * 2 % 1) < 0.4) continue;
      const s = (r() < 0.04 ? range(r, 7, 11) : range(r, 2, 5)) * k;
      stone(g, r, u * size, v * size, s, pick(r, ['#ACA38D', '#8F856F', '#B7AA8B', '#9D9887', '#A48F6E']), '#d3cab0', clamp(a + 0.2));
    }
    return toTexture(c);
  });
}

// ---------------- road: u runs along the road and tiles (14 m); v runs across ----------------
export function roadDecal() {
  return cached('road', () => {
    const W = 1024, H = 512, r = mulberry32(41), [c, g] = makeCanvas(W, H);
    const tone = fbm(51, 6, 4), edge = fbm(57, 12, 4);
    const wave = (u, p) => Math.sin(u * Math.PI * 4 + p) * 0.012 + Math.sin(u * Math.PI * 10 + p * 3) * 0.005; // periodic
    const ruts = [[0.3, 0.5], [0.7, 2.4]];
    pixels(g, W, H, (u, v) => {
      const side = Math.min(v, 1 - v) + (edge(u, v * 0.5) - 0.5) * 0.3;
      const t = tone(u, v * 0.5);
      let col = mix(rgb('#AD946D'), rgb('#BFA882'), smooth(0.35, 0.68, t));
      for (const [base, p] of ruts) {
        const d = Math.abs(v - base - wave(u, p));
        col = mix(col, rgb('#967B58'), smooth(0.115, 0.04, d) * 0.85);
        col = mix(col, rgb('#CDB991'), smooth(0.03, 0, Math.abs(d - 0.115)) * 0.65);
        // tread bars pressed into the rut
        const tread = ((u * 56 + Math.abs(v - base - wave(u, p)) * 22) % 1);
        if (d < 0.062 && tread < 0.34) col = mix(col, rgb('#765F43'), 0.5 * smooth(0.062, 0.035, d));
      }
      return [col[0], col[1], col[2], smooth(0.02, 0.2, side) * 0.95];
    });
    grainOver(g, W, H, 0.1);
    for (let i = 0; i < 520; i++) { // stones gather on the crown and shoulders
      const x = r() * W, m = r(), y = H * (m < 0.4 ? range(r, 0.45, 0.55) : m < 0.7 ? range(r, 0.07, 0.19) : range(r, 0.81, 0.93)), seed = r() * 1e9;
      const s = range(r, 2, r() < 0.05 ? 8 : 5), col = pick(r, ['#BBA77F', '#8E795A', '#A29577']);
      wrapped(W, 1e5, x, y, 12, px => stone(g, mulberry32(seed), px, y, s, col));
    }
    for (let i = 0; i < 70; i++) {
      const x = range(r, 10, W - 10), y = H * (r() < 0.5 ? range(r, 0.09, 0.16) : range(r, 0.84, 0.91));
      for (let j = 0; j < 7; j++) {
        g.strokeStyle = pick(r, ['#86804C', '#A5954F']); g.globalAlpha = 0.8; g.lineWidth = 2.5; g.lineCap = 'round';
        const px = x + range(r, -9, 9); g.beginPath(); g.moveTo(px, y); g.lineTo(px + range(r, -6, 6), y - range(r, 6, 15)); g.stroke();
      }
      g.globalAlpha = 1;
    }
    return toTexture(c, true, false);
  });
}

// ---------------- worn concrete pad under buildings and the supply yard ----------------
export function apronDecal() {
  return cached('apron', () => {
    const S = 1024, r = mulberry32(53), [c, g] = makeCanvas(S);
    const edge = fbm(71, 7, 5), tone = fbm(73, 5, 4), dust = fbm(83, 4, 5);
    const N = 6, jit = Array.from({ length: 64 }, () => r());
    pixels(g, S, S, (u, v) => {
      const dx = Math.abs(u - 0.5) * 2, dy = Math.abs(v - 0.5) * 2;
      const box = Math.pow(dx ** 5 + dy ** 5, 0.2) + (edge(u, v) - 0.5) * 0.65;
      const a = smooth(0.98, 0.72, box);
      // offset slab courses
      const row = Math.floor(v * N), su = u * N + (row % 2) * 0.5, col0 = Math.floor(su);
      const fu = su - col0, fv = v * N - row, seam = Math.min(fu, 1 - fu, fv, 1 - fv);
      const id = jit[(row * 7 + col0 * 3) & 63];
      let col = mix(rgb('#9D937D'), rgb('#B3A890'), clamp(tone(u, v) * 1.6 - 0.35 + (id - 0.5) * 0.45));
      const buried = smooth(0.46, 0.62, dust(u, v)); // drifted sand hides parts of the pad
      col = mix(col, rgb('#6F6553'), smooth(0.028, 0.008, seam) * 0.75 * (1 - buried));
      col = mix(col, rgb('#C6BBA0'), smooth(0.05, 0.03, seam) * smooth(0.02, 0.03, seam) * 0.6 * (1 - buried));
      col = mix(col, rgb('#A89069'), buried * 0.9);
      return [col[0], col[1], col[2], a * 0.94];
    });
    grainOver(g, S, S, 0.13);
    for (let i = 0; i < 14; i++) { // oil and fuel stains
      const x = range(r, 160, S - 160), y = range(r, 160, S - 160);
      for (let j = 0; j < 9; j++) dot(g, x + range(r, -28, 28), y + range(r, -22, 22), range(r, 6, 30), range(r, 5, 22), '#453a2c', 0.09);
    }
    for (let i = 0; i < 18; i++) crackLine(g, r, range(r, 150, S - 150), range(r, 150, S - 150), range(r, 40, 120), 3, '#5f543f', 0.55);
    for (let i = 0; i < 900; i++) {
      const a = r() * 6.283, e = range(r, 0.3, 0.46) * S;
      const x = S / 2 + clamp(Math.cos(a) * 1.35 / 2 + 0.5) * e * 2 - e, y = S / 2 + clamp(Math.sin(a) * 1.35 / 2 + 0.5) * e * 2 - e;
      stone(g, r, x + range(r, -30, 30), y + range(r, -30, 30), range(r, 2, 6), pick(r, ['#B5AC95', '#8A816C', '#A18E6C']), '#d3cab0', 0.9);
    }
    return toTexture(c);
  });
}

// ---------------- crater: height-shaded bowl with a raised rim ----------------
export function craterDecal() {
  return cached('crater', () => {
    const S = 1024, C = S / 2, r = mulberry32(67), [c, g] = makeCanvas(S);
    const warp = fbm(91, 6, 5), tone = fbm(93, 5, 4), halo = fbm(99, 9, 4);
    const LX = -0.74, LY = -0.4; // sun comes from the upper left
    pixels(g, S, S, (u, v) => {
      const dx = (u - 0.5) * 2, dy = (v - 0.5) * 2, len = Math.hypot(dx, dy) || 1e-4;
      const rad = len + (warp(u, v) - 0.5) * 0.24;
      const rim = Math.exp(-(((rad - 0.66) / 0.075) ** 2));
      const slope = rad < 0.66 ? smooth(0.22, 0.5, rad) * smooth(0.68, 0.56, rad) : -smooth(0.66, 0.74, rad) * smooth(0.9, 0.76, rad);
      // inward-facing wall: lit where it faces the light
      const lit = -(dx * LX + dy * LY) / len * slope;
      let col = mix(rgb('#8A6E4E'), rgb('#A4875F'), smooth(0.35, 0.65, tone(u, v)));
      col = mix(col, rgb('#5F4834'), smooth(0.62, 0.1, rad) * 0.72);
      col = mix(col, rgb('#B79F75'), rim * 0.7);
      col = lit > 0 ? mix(col, rgb('#D2BB8E'), clamp(lit * 1.05)) : mix(col, rgb('#3F2F21'), clamp(-lit * 1.1));
      const ang = Math.atan2(dy, dx);
      const ray = Math.pow(Math.abs(Math.sin(ang * 9 + warp(u, v) * 9)), 6) * smooth(0.68, 0.76, rad) * smooth(1, 0.8, rad);
      col = mix(col, rgb('#5A452F'), ray * 0.5);
      const a = smooth(0.98, 0.6, rad + (halo(u, v) - 0.5) * 0.5);
      return [col[0], col[1], col[2], a * 0.97];
    });
    grainOver(g, S, S, 0.11);
    for (let i = 0; i < 34; i++) crackLine(g, r, C + Math.cos(i * 0.185 * 7) * 360, C + Math.sin(i * 0.185 * 7) * 360, range(r, 40, 100), 5, '#4d3a27', 0.55);
    for (let i = 0; i < 300; i++) { // ejecta, biggest near the rim
      const a = r() * 6.283, ring = r() < 0.6, d = ring ? range(r, 310, 420) : range(r, 60, 470);
      const s = ring && r() < 0.14 ? range(r, 10, 19) : range(r, 2.5, 7);
      stone(g, r, C + Math.cos(a) * d, C + Math.sin(a) * d, s, pick(r, ['#A8916A', '#7E6749', '#95866B']), '#d6c29a', d > 430 ? 0.6 : 1);
    }
    return toTexture(c);
  });
}

export function grassTuft() {
  return cached('tuft', () => {
    const S = 256, r = mulberry32(71), [c, g] = makeCanvas(S);
    for (let i = 0; i < 70; i++) {
      const base = S / 2 + range(r, -40, 40), lean = (base - S / 2) * 1.6 + range(r, -50, 50), h = range(r, 80, 230) * (1 - Math.abs(lean) / 400);
      const grd = g.createLinearGradient(0, S, 0, S - h);
      grd.addColorStop(0, '#554a26'); grd.addColorStop(0.5, pick(r, ['#87813f', '#96893f', '#75763c'])); grd.addColorStop(1, pick(r, ['#d3bd6c', '#b7ab5b', '#e0c980']));
      g.fillStyle = grd;
      g.beginPath(); g.moveTo(base - 3, S); g.quadraticCurveTo(base + lean * 0.25 - 2, S - h * 0.7, base + lean, S - h);
      g.quadraticCurveTo(base + lean * 0.35 + 2, S - h * 0.6, base + 3, S); g.fill();
    }
    return toTexture(c);
  });
}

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
