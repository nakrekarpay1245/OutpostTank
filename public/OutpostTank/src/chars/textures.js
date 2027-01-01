// Canvas texture generators shared by all models. No emissive maps anywhere.
import * as THREE from 'three';
import { stylize } from './shade.js';

function rng(seedText) {
  let h = 2166136261;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const canvas = (s) => { const c = document.createElement('canvas'); c.width = c.height = s; return c; };
const grey = (v) => { const n = Math.round(v * 255); return `rgb(${n},${n},${n})`; };

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [16, 8, 0].map((s) => (n >> s) & 255).map((c) => Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f));
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

function blob(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, `${color}00`);
  ctx.globalAlpha = alpha; ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

function ragged(ctx, x, y, r, R) {
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2, k = r * (0.5 + R() * 0.7);
    ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k * 0.7);
  }
  ctx.closePath(); ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function rivet(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(20,16,12,0.7)';
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,215,0.35)';
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, 7); ctx.fill();
}

export function panel(ctx, x, y, w, h, r = 18, line = 6) {
  ctx.lineWidth = line; ctx.strokeStyle = 'rgba(25,20,14,0.6)';
  roundRect(ctx, x, y, w, h, r); ctx.stroke();
  ctx.lineWidth = line * 0.4; ctx.strokeStyle = 'rgba(255,240,215,0.18)';
  roundRect(ctx, x + line * 0.8, y + line * 0.8, w, h, r); ctx.stroke();
}

const cache = new Map();

/**
 * paint(key, options) -> MeshStandardMaterial with painted colour + roughness maps.
 * options.draw(ctx, size, random, roughnessCtx) adds model-specific paint.
 */
export function paint(key, o) {
  if (cache.has(key)) return cache.get(key);
  const { base, tone = shade(base, -0.18), light = shade(base, 0.16), size = 512, rough = 0.74, metal = 0.15,
    rust = 14, rustColor = '#7A4A2A', scratches = 45, border = true, rivets = true, wear = true, draw, side } = o;
  const R = rng(key), c = canvas(size), ctx = c.getContext('2d'), rc = canvas(size / 2), r = rc.getContext('2d');
  r.scale(0.5, 0.5);
  ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
  r.fillStyle = grey(rough); r.fillRect(0, 0, size, size);
  for (let i = 0; i < 34; i++) blob(ctx, R() * size, R() * size, size * (0.08 + R() * 0.2), [tone, light, base][i % 3], 0.55);
  draw?.(ctx, size, R, r);
  if (border) {
    const m = size * 0.045;
    panel(ctx, m, m, size - 2 * m, size - 2 * m, size * 0.06, size * 0.014);
  }
  if (rivets) {
    const m = size * 0.1;
    for (const x of [m, size / 2, size - m]) for (const y of [m, size / 2, size - m])
      if (x !== size / 2 || y !== size / 2) rivet(ctx, x, y, size * 0.017);
  }
  // rust: seams and lower body
  for (let i = 0; i < rust; i++) {
    const edge = R();
    const x = edge < 0.25 ? R() * size * 0.12 : edge < 0.4 ? size - R() * size * 0.12 : R() * size;
    const y = edge >= 0.4 ? size - Math.pow(R(), 2.2) * size * 0.42 : R() * size;
    const rr = size * (0.008 + R() * R() * 0.05);
    ctx.fillStyle = shade(rustColor, -0.3); ctx.globalAlpha = 0.55; ragged(ctx, x, y, rr * 1.35, R);
    ctx.fillStyle = rustColor; ctx.globalAlpha = 0.75; ragged(ctx, x, y, rr, R);
    ctx.fillStyle = shade(rustColor, 0.25); ctx.globalAlpha = 0.5; ragged(ctx, x, y, rr * 0.45, R);
    ctx.globalAlpha = 1;
    r.fillStyle = grey(0.88); ragged(r, x, y, rr, R);
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < scratches; i++) {
    const x = R() * size, y = R() * size, a = R() * Math.PI, l = size * (0.015 + R() * 0.07);
    ctx.strokeStyle = R() < 0.75 ? 'rgba(255,238,205,0.28)' : 'rgba(30,22,14,0.3)';
    ctx.lineWidth = 0.8 + R() * 1.6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    r.strokeStyle = grey(Math.min(1, rough + 0.14)); r.lineWidth = 2;
    r.beginPath(); r.moveTo(x, y); r.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); r.stroke();
  }
  if (wear && border) { // chipped paint along the panel edges: dark primer with a bright bare-metal lip
    const m = size * 0.05;
    for (let i = 0; i < 46; i++) {
      const e = m + R() * (size - 2 * m), k = R() < 0.5 ? m : size - m, flip = R() < 0.5, x = flip ? e : k, y = flip ? k : e;
      const rr = size * (0.006 + R() * R() * 0.022);
      ctx.fillStyle = 'rgba(255,240,212,0.5)'; ragged(ctx, x - rr * 0.25, y - rr * 0.3, rr * 1.15, R);
      ctx.fillStyle = 'rgba(52,36,24,0.72)'; ragged(ctx, x, y, rr, R);
    }
  }
  { // soft painted light: a warm bloom up-left, cool falloff down-right
    const g = ctx.createLinearGradient(0, 0, size * 0.75, size);
    g.addColorStop(0, 'rgba(255,226,170,0.14)'); g.addColorStop(0.5, 'rgba(255,226,170,0)'); g.addColorStop(1, 'rgba(36,26,46,0.16)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  }
  if (wear) {
    ctx.fillStyle = 'rgba(255,236,200,0.14)';
    for (let i = 0; i < 90; i++) ragged(ctx, R() * size, R() < 0.5 ? R() * size * 0.06 : size - R() * size * 0.06, size * 0.012, R);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  const mat = stylize(new THREE.MeshStandardMaterial({ map, roughnessMap, roughness: 1, metalness: metal * 0.6 }), 'unit');
  mat.name = key;
  if (side) mat.side = side;
  cache.set(key, mat);
  return mat;
}

/** Plain painted metal without panel borders or rivets (round parts, small parts). */
export const plain = (key, base, extra = {}) => paint(key, { base, border: false, rivets: false, rust: 6, scratches: 30, size: 512, ...extra });
export const steel = (key, base, extra = {}) => plain(key, base, { metal: 0.38, rough: 0.66, ...extra });

/** Rubber track with a link pattern. metalness 0. */
export const rubber = (key, base = '#2B2C2E', link = '#4A4E54') => paint(key, {
  base, metal: 0, rough: 0.85, rust: 0, scratches: 10, border: false, rivets: false, wear: false,
  draw: (ctx, s) => {
    for (let y = 0; y < s; y += s / 8) {
      ctx.fillStyle = link; roundRect(ctx, s * 0.06, y + 8, s * 0.88, s / 16, 10); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, y + s / 16 + 14, s, 9);
    }
  },
});

export function stripes(ctx, x, y, w, h, a, b, step) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = b; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = a;
  for (let i = -h; i < w + h; i += step * 2) {
    ctx.beginPath();
    ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + step, y + h); ctx.lineTo(x + i + step + h, y); ctx.lineTo(x + i + h, y);
    ctx.fill();
  }
  ctx.restore();
}

export function grille(ctx, x, y, w, h, n) {
  ctx.fillStyle = '#1b1a19'; roundRect(ctx, x, y, w, h, 24); ctx.fill();
  ctx.fillStyle = 'rgba(190,175,145,0.5)';
  for (let i = 0; i < n; i++) { roundRect(ctx, x + w * 0.08, y + (h / n) * (i + 0.3), w * 0.84, (h / n) * 0.3, 6); ctx.fill(); }
}

/** Painted eye / lens / lamp: dark rim, iris, optional pupil, highlight dot. */
export function eye(key, { rim, iris, pupil, edge }) {
  return paint(key, {
    base: rim, border: false, rivets: false, rust: 0, scratches: 0, wear: false, rough: 0.6, metal: 0.05,
    draw: (ctx, s) => {
      const c = s / 2;
      const disc = (r, color, x = c, y = c) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, s * r, 0, 7); ctx.fill(); };
      disc(0.5, rim); disc(0.4, edge ?? shade(iris, -0.45)); disc(0.34, iris); disc(0.24, shade(iris, 0.08), c - s * 0.02, c - s * 0.03);
      if (pupil) disc(0.15, pupil);
      disc(0.075, '#f6f3e6', c - s * 0.13, c - s * 0.14); disc(0.03, '#f6f3e6', c - s * 0.03, c - s * 0.2);
    },
  });
}

export const bore = () => plain('bore', '#141414', { rust: 0, scratches: 0, wear: false });
