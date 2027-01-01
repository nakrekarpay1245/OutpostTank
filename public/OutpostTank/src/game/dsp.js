// Tiny offline synthesiser: cues are computed into Float32Arrays, then played as ordinary AudioBuffers.
// Pure functions, no DOM and no WebAudio, so every sound can be rendered and measured under Node too.

export const SR = 32000;
const TAU = Math.PI * 2;

/** seeded noise, so a variant sounds the same on every machine */
export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function voice(dur, seed = 1) {
  const data = new Float32Array(Math.ceil(dur * SR));
  const rand = rng(seed + 7);
  for (let i = 0; i < 6; i++) rand();
  const api = {
    data, rand,
    between: (a, b) => a + rand() * (b - a),

    /**
     * Pitched layer. f glides exponentially to `to`; amp rises over `a` and falls to -60 dB over `d`.
     * wave: sine | tri | saw | square. fm: { ratio, depth } for metallic and vocal timbres.
     */
    tone({ at = 0, f, to = f, a = 0.002, d = 0.2, amp = 0.5, wave = 'sine', fm, vib, hold = 0, lp }) {
      const n0 = Math.floor(at * SR), len = Math.min(data.length - n0, Math.ceil((a + hold + d) * SR));
      const total = a + hold + d;
      let ph = 0, mph = 0, low = 0;
      const k = lp ? 1 - Math.exp(-TAU * lp / SR) : 1;
      for (let i = 0; i < len; i++) {
        const t = i / SR;
        let freq = f * Math.pow(to / f, t / total);
        if (vib) freq *= 1 + vib.depth * Math.sin(TAU * vib.rate * t);
        if (fm) { mph += freq * fm.ratio / SR; freq += Math.sin(TAU * mph) * fm.depth * freq * Math.exp(-3 * t / total); }
        ph += freq / SR;
        const p = ph - Math.floor(ph);
        const s = wave === 'sine' ? Math.sin(TAU * p)
          : wave === 'tri' ? 1 - 4 * Math.abs(p - 0.5)
            : wave === 'saw' ? 2 * p - 1
              : p < 0.5 ? 0.7 : -0.7;
        low += (s - low) * k;
        const env = t < a ? t / a : t < a + hold ? 1 : Math.exp(-6.9 * (t - a - hold) / d);
        data[n0 + i] += low * env * amp;
      }
      return api;
    },

    /** Noise layer through a swept state-variable filter (lp | hp | bp). */
    noise({ at = 0, a = 0.001, d = 0.2, amp = 0.5, type = 'lp', f = 2000, to = f, q = 0.7, hold = 0, am }) {
      const n0 = Math.floor(at * SR), len = Math.min(data.length - n0, Math.ceil((a + hold + d) * SR));
      const total = a + hold + d;
      let ic1 = 0, ic2 = 0, a1 = 0, a2 = 0, a3 = 0;
      const k = 1 / q;
      for (let i = 0; i < len; i++) {
        const t = i / SR;
        if ((i & 15) === 0) {
          const fc = Math.min(SR * 0.45, f * Math.pow(to / f, t / total));
          const g = Math.tan(Math.PI * fc / SR);
          a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
        }
        const v0 = rand() * 2 - 1, v3 = v0 - ic2;
        const v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
        const s = type === 'lp' ? v2 : type === 'bp' ? v1 * k : v0 - k * v1 - v2;
        let env = t < a ? t / a : t < a + hold ? 1 : Math.exp(-6.9 * (t - a - hold) / d);
        if (am) env *= 1 - am.depth * (0.5 + 0.5 * Math.sin(TAU * am.rate * t));
        data[n0 + i] += s * env * amp;
      }
      return api;
    },

    /** struck metal: a handful of inharmonic partials */
    metal({ at = 0, f = 800, d = 0.25, amp = 0.3, partials = [1, 2.32, 3.86, 5.18] }) {
      partials.forEach((p, i) => api.tone({ at, f: f * p * api.between(0.985, 1.015), d: d / (1 + i * 0.6), amp: amp / (1 + i * 0.7), a: 0.001 }));
      return api;
    },

    /** scattered clicks: rubble, sparks, loose parts */
    grains({ at = 0, span = 0.4, count = 12, f = 2500, spread = 1500, d = 0.02, amp = 0.3, q = 5 }) {
      for (let i = 0; i < count; i++) {
        const k = rand();
        api.noise({ at: at + k * k * span, type: 'bp', f: Math.max(80, f + (rand() - 0.5) * 2 * spread), q, d: d * api.between(0.5, 1.6), amp: amp * (1 - k * 0.6) * api.between(0.5, 1) });
      }
      return api;
    },

    /** soft saturation: adds weight and glue */
    drive(k = 2) {
      const norm = Math.tanh(k);
      for (let i = 0; i < data.length; i++) data[i] = Math.tanh(data[i] * k) / norm;
      return api;
    },

    /** feedback echo with darkening repeats (the open basin around the outpost) */
    echo(time = 0.13, feedback = 0.3, damp = 0.45) {
      const n = Math.floor(time * SR), line = new Float32Array(n);
      let low = 0;
      for (let i = 0, j = 0; i < data.length; i++, j = (j + 1) % n) {
        const out = line[j];
        low += (out - low) * damp;
        line[j] = data[i] + low * feedback;
        data[i] += low * feedback;
      }
      return api;
    },
  };
  return api;
}

/** peak-normalise and de-click both ends, so the mix table alone decides loudness */
export function finish(data, peak = 0.9, fadeOut = 0.012) {
  let max = 0;
  for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i]));
  const g = max > 1e-6 ? peak / max : 0;
  const fi = Math.floor(0.0008 * SR), fo = Math.min(data.length, Math.floor(fadeOut * SR));
  for (let i = 0; i < data.length; i++) {
    let k = g;
    if (i < fi) k *= i / fi;
    if (i >= data.length - fo) k *= (data.length - 1 - i) / fo;
    data[i] *= k;
  }
  return data;
}

/** seamless loop: the overhang past `dur` is cross-faded into the head */
export function seamless(data, dur, fade) {
  const n = Math.floor(dur * SR), f = Math.floor(fade * SR), out = data.slice(0, n);
  for (let i = 0; i < f && n + i < data.length; i++) {
    const k = i / f;
    out[i] = data[i] * Math.sqrt(k) + data[n + i] * Math.sqrt(1 - k);
  }
  return out;
}

export function normalise(data, peak = 0.9) {
  let max = 0;
  for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i]));
  if (max > 1e-6) for (let i = 0; i < data.length; i++) data[i] *= peak / max;
  return data;
}
