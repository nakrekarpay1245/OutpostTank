// Every sound in the game, as a recipe plus its mix settings.
// A cue name here is also its drop-in file name (assets/sfx/, see GAME.md).
//
// gain  loudness in the mix (all cues are peak-normalised first)
// n     number of variants rendered; one is picked at random, never twice in a row
// gap   shortest time between two plays (s)      max  simultaneous voices
// vary  random pitch spread                      pri  higher survives when voices run out
// rev   share sent to the shared reverb          duck how far the music dips under it
import { voice, finish, seamless, normalise, SR } from './dsp.js';

const cue = (dur, gain, make, o = {}) => ({ dur, gain, make, n: 2, gap: 0.04, max: 3, vary: 0.05, pri: 2, rev: 0.08, duck: 0, ...o });

/** common bodies */
const boom = (v, k, len) => v
  .noise({ f: 7000, to: 900, d: 0.06, amp: 0.9 })
  .noise({ f: 2600 / k, to: 120 / k, d: len * 0.55, amp: 0.9 })
  .tone({ f: 110 / k, to: 28 / k, d: len * 0.6, amp: 1 })
  .noise({ at: 0.04, a: 0.05, f: 700 / k, to: 80, d: len * 0.9, amp: 0.55 })
  .grains({ at: 0.08, span: len * 0.55, count: 22, f: 1800, spread: 1400, amp: 0.28 })
  .drive(1.8).echo(0.17, 0.28, 0.25);

const chime = (v, at, f, d, amp) => v
  .tone({ at, f, d, amp }).tone({ at, f: f * 2.01, d: d * 0.6, amp: amp * 0.35 }).tone({ at, f: f * 3.02, d: d * 0.3, amp: amp * 0.18 });

/** robot "voice": a short FM syllable */
const blip = (v, at, f, to, d, amp, ratio = 1.5, depth = 0.6) => v
  .tone({ at, f, to, a: 0.006, d, hold: d * 0.4, amp, wave: 'tri', fm: { ratio, depth } });

export const CUES = {
  // ---------------- player weapons ----------------
  shot: cue(0.75, 0.62, v => v
    .noise({ type: 'hp', f: 2200, d: 0.018, amp: 0.8 })
    .noise({ f: 6500, to: 500, d: 0.11, amp: 0.9 })
    .tone({ f: v.between(165, 185), to: 42, d: 0.24, amp: 1 })
    .tone({ f: 62, to: 40, d: 0.3, amp: 0.55 })
    .noise({ at: 0.02, a: 0.02, f: 1100, to: 130, d: 0.6, amp: 0.3 })
    .metal({ at: 0.012, f: v.between(520, 600), d: 0.09, amp: 0.12 })
    .drive(2.2).echo(0.15, 0.22, 0.2), { n: 4, vary: 0.04, pri: 5, gap: 0.05, max: 4 }),
  shot_side: cue(0.25, 0.22, v => v
    .noise({ type: 'bp', f: 2600, to: 700, q: 1, d: 0.09, amp: 0.8 })
    .tone({ f: 240, to: 90, d: 0.1, amp: 0.6 }).drive(1.5), { n: 3, pri: 1, max: 2 }),
  casing: cue(0.28, 0.075, v => {
    const f = v.between(3100, 3900);
    v.metal({ f, d: 0.09, amp: 0.6, partials: [1, 1.51] }).metal({ at: v.between(0.08, 0.13), f: f * 1.07, d: 0.07, amp: 0.3, partials: [1, 1.51] });
  }, { n: 3, pri: 0, max: 2, vary: 0.08, rev: 0 }),

  // ---------------- enemy weapons and flight ----------------
  burst: cue(0.2, 0.26, v => v
    .noise({ type: 'bp', f: v.between(3000, 3600), to: 1100, q: 1.6, d: 0.055, amp: 1 })
    .tone({ f: 420, to: 130, d: 0.07, amp: 0.45, wave: 'square', lp: 2200 })
    .noise({ at: 0.01, f: 900, to: 300, d: 0.12, amp: 0.2 }), { n: 4, gap: 0.08, max: 4 }),
  shell: cue(0.8, 0.55, v => v
    .tone({ f: 130, to: 38, d: 0.42, amp: 1 })
    .tone({ f: 245, to: 110, d: 0.2, amp: 0.35, wave: 'tri' })
    .noise({ f: 1600, to: 160, d: 0.28, amp: 0.7 })
    .noise({ type: 'bp', f: 420, to: 260, q: 5, d: 0.35, amp: 0.35 })
    .drive(1.8).echo(0.18, 0.3, 0.2), { pri: 3, gap: 0.08 }),
  boss_cannon: cue(1.1, 0.7, v => v
    .noise({ f: 5000, to: 300, d: 0.14, amp: 0.9 })
    .tone({ f: 95, to: 26, d: 0.75, amp: 1 })
    .tone({ f: 190, to: 60, d: 0.35, amp: 0.4, wave: 'saw', lp: 900 })
    .noise({ at: 0.03, f: 800, to: 80, d: 0.8, amp: 0.5 })
    .drive(2.4).echo(0.22, 0.35, 0.2), { pri: 5, gap: 0.1, rev: 0.2 }),
  rocket: cue(0.9, 0.42, v => v
    .noise({ f: 2500, to: 500, d: 0.08, amp: 0.8 }).tone({ f: 150, to: 60, d: 0.1, amp: 0.5 })
    .noise({ type: 'bp', at: 0.03, a: 0.12, f: 600, to: 3600, q: 2.4, d: 0.7, amp: 0.8, am: { rate: 38, depth: 0.35 } })
    .noise({ at: 0.03, a: 0.05, f: 900, to: 300, d: 0.5, amp: 0.3 }), { n: 3, pri: 3, gap: 0.08 }),
  incoming: cue(1.25, 0.24, v => v
    .tone({ a: 0.5, f: v.between(1750, 1950), to: 520, d: 0.75, amp: 0.6, vib: { rate: 11, depth: 0.012 } })
    .noise({ type: 'bp', a: 0.9, f: 2400, to: 700, q: 7, d: 0.3, amp: 0.35 }), { pri: 4, gap: 0.12, max: 2, vary: 0.04 }),

  // ---------------- impacts ----------------
  hit: cue(0.4, 0.4, v => v
    .noise({ type: 'hp', f: 3000, d: 0.012, amp: 0.7 })
    .noise({ type: 'bp', f: v.between(1900, 2700), to: 1200, q: 3, d: 0.09, amp: 0.8 })
    .metal({ f: v.between(330, 430), d: 0.2, amp: 0.35 })
    .tone({ f: 180, to: 70, d: 0.1, amp: 0.7 })
    .drive(1.6), { n: 4, gap: 0.05, pri: 4 }),
  hit_dirt: cue(0.35, 0.26, v => v
    .tone({ f: 120, to: 45, d: 0.14, amp: 0.9 })
    .noise({ f: 1400, to: 200, d: 0.16, amp: 0.8 })
    .grains({ at: 0.03, span: 0.2, count: 9, f: 1300, spread: 800, amp: 0.3, q: 2 }), { n: 3, pri: 1 }),
  hit_wall: cue(0.45, 0.24, v => {
    const f = v.between(1700, 2600);
    v.noise({ type: 'hp', f: 2500, d: 0.02, amp: 0.8 }).noise({ f: 1800, to: 300, d: 0.08, amp: 0.5 })
      .tone({ at: 0.015, f, to: f * v.between(0.4, 0.55), a: 0.01, d: 0.32, amp: 0.22, vib: { rate: 24, depth: 0.03 } });
  }, { n: 3, pri: 1 }),
  armor_hit: cue(0.3, 0.36, v => v
    .noise({ type: 'bp', f: 1800, q: 2.5, d: 0.04, amp: 0.8 })
    .metal({ f: v.between(900, 1300), d: 0.14, amp: 0.35, partials: [1, 1.73, 2.9] })
    .tone({ f: 150, to: 70, d: 0.09, amp: 0.7 }), { n: 3, pri: 4, gap: 0.07 }),
  hurt: cue(0.45, 0.4, v => v
    .tone({ f: 95, to: 38, d: 0.3, amp: 1 })
    .tone({ f: 155, to: 62, d: 0.2, amp: 0.35, wave: 'saw', lp: 700 })
    .noise({ f: 900, to: 150, d: 0.14, amp: 0.5 }).drive(2), { n: 3, pri: 5, gap: 0.09, max: 2 }),
  saw: cue(0.38, 0.34, v => v
    .tone({ f: 210, to: 160, a: 0.01, d: 0.3, amp: 0.4, wave: 'saw', vib: { rate: 47, depth: 0.18 }, lp: 3200 })
    .noise({ type: 'bp', a: 0.015, f: 3800, to: 2600, q: 3, d: 0.3, amp: 0.8, am: { rate: 61, depth: 0.8 } })
    .grains({ span: 0.22, count: 10, f: 5200, spread: 1500, amp: 0.35 }), { n: 3, pri: 4, gap: 0.12, max: 2 }),
  explosion_small: cue(0.9, 0.48, v => { boom(v, 0.85, 0.65); }, { n: 3, pri: 3, gap: 0.07, rev: 0.16 }),
  explosion: cue(1.3, 0.62, v => { boom(v, 1, 1.05); }, { n: 3, pri: 4, gap: 0.08, rev: 0.2, duck: 0.15 }),
  barrel: cue(1.6, 0.72, v => {
    boom(v, 1.1, 1.3);
    v.metal({ at: 0.03, f: 230, d: 0.5, amp: 0.25 }).noise({ type: 'bp', at: 0.12, a: 0.2, f: 500, to: 1500, q: 1.2, d: 0.9, amp: 0.3, am: { rate: 17, depth: 0.6 } });
  }, { pri: 5, rev: 0.22, duck: 0.3 }),
  bigExplosion: cue(2.8, 0.85, v => {
    boom(v, 1.5, 2.3);
    v.tone({ f: 50, to: 22, a: 0.01, d: 2.2, amp: 0.8 })
      .noise({ at: 0.28, f: 2200, to: 90, d: 1.2, amp: 0.55 }).noise({ at: 0.62, f: 1500, to: 70, d: 1.4, amp: 0.4 })
      .metal({ at: 0.35, f: 170, d: 0.9, amp: 0.2 }).drive(1.4);
  }, { pri: 7, gap: 0.2, max: 2, vary: 0.03, rev: 0.3, duck: 0.55 }),

  // ---------------- robot deaths (layered over the explosion) ----------------
  die_d1: cue(0.9, 0.34, v => v
    .tone({ f: 420, to: 45, a: 0.01, d: 0.75, amp: 0.4, wave: 'saw', vib: { rate: 34, depth: 0.16 }, lp: 2600 })
    .noise({ type: 'bp', f: 3600, to: 500, q: 4, d: 0.6, amp: 0.4, am: { rate: 45, depth: 0.9 } })
    .metal({ at: 0.32, f: 620, d: 0.25, amp: 0.3 }).metal({ at: 0.52, f: 910, d: 0.15, amp: 0.2 }), { pri: 4 }),
  die_d2: cue(0.9, 0.36, v => {
    for (let i = 0; i < 7; i++) v.noise({ at: 0.06 + i * i * 0.012, type: 'bp', f: v.between(1600, 3200), q: 2, d: 0.045, amp: 0.8 - i * 0.07 });
    blip(v, 0.05, 900, 180, 0.35, 0.3);
    v.metal({ at: 0.4, f: 480, d: 0.3, amp: 0.3 });
  }, { pri: 4 }),
  die_d3: cue(1.6, 0.5, v => v
    .tone({ f: 140, to: 48, a: 0.08, d: 1.1, amp: 0.5, wave: 'saw', fm: { ratio: 0.5, depth: 0.5 }, lp: 900 })
    .metal({ at: 0.1, f: 130, d: 0.9, amp: 0.45 })
    .tone({ at: 0.55, f: 80, to: 30, d: 0.6, amp: 0.9 }).noise({ at: 0.55, f: 900, to: 100, d: 0.5, amp: 0.6 })
    .grains({ at: 0.55, span: 0.6, count: 20, f: 900, spread: 600, d: 0.035, amp: 0.4, q: 7 }).drive(1.5), { pri: 5 }),
  die_d4: cue(1.5, 0.42, v => {
    v.tone({ f: 500, to: 2400, a: 0.25, d: 0.3, amp: 0.2, vib: { rate: 19, depth: 0.04 } })
      .noise({ type: 'bp', f: 900, to: 3800, q: 5, a: 0.3, d: 0.2, amp: 0.4 });
    for (const [at, k] of [[0.35, 1], [0.52, 0.7], [0.74, 0.5]]) v.noise({ at, f: 3000, to: 200, d: 0.25, amp: k }).tone({ at, f: 130, to: 40, d: 0.22, amp: k * 0.8 });
    v.grains({ at: 0.4, span: 0.8, count: 18, f: 3500, spread: 2000, amp: 0.25 });
  }, { pri: 5 }),

  // ---------------- robot voices and telegraphs ----------------
  alert: cue(0.3, 0.2, v => { blip(v, 0, 700, 960, 0.07, 0.6); blip(v, 0.11, 1080, 1100, 0.09, 0.6); }, { n: 1, pri: 3, gap: 0.2 }),
  alert_d1: cue(0.4, 0.22, v => { blip(v, 0, v.between(480, 560), 1500, 0.16, 0.6, 2.01, 0.9); blip(v, 0.2, 900, 1700, 0.08, 0.45, 2.01, 0.9); }, { pri: 3, gap: 0.25, max: 2 }),
  alert_d2: cue(0.45, 0.22, v => { for (const [at, f] of [[0, 880], [0.09, 880], [0.2, 1175]]) blip(v, at, f, f, 0.05, 0.6, 3, 0.35); v.noise({ type: 'bp', f: 2800, q: 2, d: 0.35, amp: 0.12 }); }, { pri: 3, gap: 0.25, max: 2 }),
  alert_d3: cue(0.9, 0.34, v => v
    .tone({ f: 98, to: 132, a: 0.09, hold: 0.25, d: 0.45, amp: 0.6, wave: 'saw', fm: { ratio: 0.5, depth: 0.35 }, lp: 700 })
    .tone({ f: 147, to: 196, a: 0.14, hold: 0.2, d: 0.4, amp: 0.3, wave: 'saw', lp: 900 })
    .echo(0.16, 0.3), { pri: 3, gap: 0.4, max: 2 }),
  alert_d4: cue(0.75, 0.24, v => { chime(v, 0, 1245, 0.22, 0.6); chime(v, 0.18, 1245, 0.4, 0.5); v.tone({ at: 0.18, f: 620, to: 930, a: 0.05, d: 0.2, amp: 0.15, wave: 'square', lp: 1800 }); }, { pri: 3, gap: 0.4, max: 2, rev: 0.25 }),
  chirp: cue(0.35, 0.09, v => {
    let at = 0;
    for (let i = 0, n = 2 + (v.rand() * 3 | 0); i < n; i++) { const f = v.between(260, 900); blip(v, at, f, f * v.between(0.7, 1.5), v.between(0.025, 0.055), 0.6, v.between(1, 3), 0.8); at += v.between(0.045, 0.08); }
  }, { n: 6, pri: 0, max: 2, vary: 0.1, rev: 0.2 }),
  charge_heavy: cue(0.62, 0.34, v => v
    .tone({ f: 55, to: 210, a: 0.5, d: 0.1, amp: 0.6, wave: 'saw', lp: 1100 })
    .noise({ type: 'bp', a: 0.5, f: 200, to: 1800, q: 3, d: 0.1, amp: 0.5 })
    .tone({ f: 330, to: 990, a: 0.52, d: 0.08, amp: 0.18 }), { n: 1, pri: 4, gap: 0.15, max: 2, vary: 0.03 }),
  charge_rocket: cue(0.52, 0.26, v => { for (const [at, f] of [[0, 900], [0.14, 1050], [0.25, 1200], [0.33, 1400], [0.39, 1600], [0.43, 1850]]) v.tone({ at, f, d: 0.05, amp: 0.5, wave: 'square', lp: 3000 }); v.noise({ type: 'bp', a: 0.4, f: 600, to: 2800, q: 4, d: 0.08, amp: 0.25 }); }, { n: 1, pri: 4, gap: 0.15, max: 2, vary: 0.02 }),
  emerge: cue(1, 0.3, v => v
    .noise({ a: 0.2, f: 240, to: 700, d: 0.7, amp: 0.8, am: { rate: 23, depth: 0.5 } })
    .grains({ at: 0.1, span: 0.7, count: 24, f: 1100, spread: 800, amp: 0.3, q: 2 })
    .tone({ at: 0.45, f: 120, to: 520, a: 0.15, d: 0.3, amp: 0.15, wave: 'tri', fm: { ratio: 2, depth: 0.5 } }), { pri: 2, gap: 0.2 }),
  step_d3: cue(0.3, 0.22, v => v
    .tone({ f: 85, to: 40, d: 0.15, amp: 0.9 }).noise({ f: 700, to: 150, d: 0.1, amp: 0.5 })
    .metal({ at: 0.01, f: v.between(190, 260), d: 0.08, amp: 0.2 }), { n: 3, pri: 1, gap: 0.12, max: 2, vary: 0.08 }),
  step_boss: cue(0.5, 0.45, v => v
    .tone({ f: 62, to: 28, d: 0.35, amp: 1 }).noise({ f: 500, to: 80, d: 0.25, amp: 0.7 })
    .metal({ at: 0.02, f: v.between(110, 150), d: 0.2, amp: 0.25 }).drive(1.6), { n: 3, pri: 3, gap: 0.2, max: 2 }),

  // ---------------- boss ----------------
  boss_wake: cue(2.2, 0.62, v => v
    .tone({ f: 55, to: 49, a: 0.15, hold: 0.9, d: 0.8, amp: 0.6, wave: 'saw', vib: { rate: 5.5, depth: 0.025 }, lp: 600 })
    .tone({ f: 82.5, to: 73, a: 0.25, hold: 0.8, d: 0.8, amp: 0.45, wave: 'saw', fm: { ratio: 0.5, depth: 0.4 }, lp: 900 })
    .tone({ at: 0.35, f: 233, to: 207, a: 0.2, hold: 0.5, d: 0.7, amp: 0.25, wave: 'saw', lp: 1300 })
    .noise({ a: 0.3, f: 300, to: 120, hold: 0.6, d: 0.9, amp: 0.35 }).drive(1.7).echo(0.24, 0.38), { n: 1, pri: 7, gap: 1, max: 1, vary: 0, rev: 0.35, duck: 0.5 }),
  boss_charge: cue(0.6, 0.3, v => v
    .tone({ f: 180, to: 720, a: 0.45, d: 0.1, amp: 0.4, wave: 'saw', lp: 2200, vib: { rate: 31, depth: 0.04 } })
    .noise({ type: 'bp', a: 0.5, f: 500, to: 3000, q: 5, d: 0.07, amp: 0.4 }), { n: 1, pri: 5, gap: 0.5, max: 1, vary: 0.02 }),
  boss_volley: cue(1.1, 0.42, v => {
    for (let i = 0; i < 3; i++) v.tone({ at: i * 0.17, f: 466, to: 370, a: 0.01, hold: 0.07, d: 0.07, amp: 0.4, wave: 'saw', lp: 1800 });
    for (let i = 0; i < 4; i++) v.noise({ at: 0.04 + i * 0.14, type: 'bp', a: 0.04, f: 700, to: 3000, q: 2, d: 0.28, amp: 0.55 }).tone({ at: 0.04 + i * 0.14, f: 110, to: 60, d: 0.1, amp: 0.5 });
  }, { n: 1, pri: 6, gap: 0.5, max: 1, vary: 0.02 }),
  warning: cue(0.65, 0.3, v => { for (let i = 0; i < 3; i++) v.tone({ at: i * 0.18, f: 520, to: 400, hold: 0.06, d: 0.07, amp: 0.5, wave: 'saw', lp: 1500 }).tone({ at: i * 0.18, f: 262, to: 202, hold: 0.06, d: 0.07, amp: 0.3, wave: 'square', lp: 900 }); }, { n: 1, pri: 6, gap: 0.5, max: 1, vary: 0 }),
  victory: cue(3.2, 0.5, v => {
    [293.66, 440, 587.33, 739.99, 880].forEach((f, i) => chime(v, i * 0.13, f, 1.8 - i * 0.1, 0.4));
    v.tone({ f: 73.4, a: 0.1, hold: 0.8, d: 1.6, amp: 0.5, wave: 'tri' }).echo(0.28, 0.35, 0.6);
  }, { n: 1, pri: 7, gap: 2, max: 1, vary: 0, rev: 0.4, duck: 0.7 }),

  // ---------------- tank body ----------------
  turbo: cue(1.1, 0.4, v => v
    .noise({ type: 'bp', a: 0.18, f: 300, to: 2800, q: 1.8, d: 0.75, amp: 0.8 })
    .tone({ f: 58, to: 150, a: 0.12, d: 0.7, amp: 0.6, wave: 'saw', lp: 600 })
    .tone({ at: 0.05, f: 700, to: 2300, a: 0.35, d: 0.5, amp: 0.1 })
    .noise({ f: 900, to: 200, d: 0.18, amp: 0.5 }), { n: 1, pri: 4, gap: 0.3, max: 1 }),
  turbo_end: cue(0.5, 0.18, v => v.noise({ type: 'bp', f: 2600, to: 700, q: 1.5, d: 0.35, amp: 0.7 }).tone({ f: 900, to: 300, d: 0.3, amp: 0.15 }), { n: 1, pri: 2, gap: 0.4 }),
  turbo_ready: cue(0.35, 0.17, v => { v.noise({ type: 'bp', f: 2200, q: 5, d: 0.03, amp: 0.5 }); chime(v, 0.02, 988, 0.12, 0.5); chime(v, 0.1, 1319, 0.2, 0.5); }, { n: 1, pri: 2, gap: 1, vary: 0 }),
  brake: cue(0.45, 0.2, v => v
    .noise({ type: 'bp', a: 0.02, f: v.between(1300, 1700), to: 900, q: 6, d: 0.35, amp: 0.6, am: { rate: 33, depth: 0.5 } })
    .noise({ f: 900, to: 200, d: 0.4, amp: 0.7 }), { n: 3, pri: 2, gap: 0.35, max: 1 }),
  thud: cue(0.35, 0.55, v => v.tone({ f: 88, to: 32, d: 0.26, amp: 1 }).noise({ f: 750, to: 90, d: 0.2, amp: 0.6 }).metal({ at: 0.01, f: 240, d: 0.12, amp: 0.18 }), { n: 3, pri: 3, gap: 0.12 }),
  crunch: cue(0.5, 0.48, v => v
    .noise({ type: 'bp', f: 1500, to: 350, q: 1.2, d: 0.24, amp: 0.8 })
    .grains({ span: 0.22, count: 12, f: 1800, spread: 1100, amp: 0.5, q: 7 })
    .tone({ f: 120, to: 45, d: 0.18, amp: 0.8 }).metal({ at: 0.04, f: v.between(280, 380), d: 0.25, amp: 0.2 }).drive(1.7), { n: 3, pri: 4, gap: 0.09 }),
  crate: cue(0.6, 0.42, v => {
    v.noise({ f: 3500, to: 500, d: 0.06, amp: 0.8 }).tone({ f: 190, to: 80, d: 0.12, amp: 0.8, wave: 'tri' });
    for (let i = 0; i < 6; i++) v.noise({ at: v.between(0, 0.22), type: 'bp', f: v.between(380, 1100), q: 9, d: 0.07, amp: 0.7 });
    v.grains({ at: 0.06, span: 0.3, count: 10, f: 2200, spread: 900, amp: 0.25 });
  }, { n: 3, pri: 3 }),
  clank: cue(0.14, 0.085, v => v
    .noise({ type: 'bp', f: v.between(1500, 2100), q: 9, d: 0.035, amp: 0.8 })
    .tone({ f: 95, to: 62, d: 0.06, amp: 0.5 }).metal({ f: v.between(700, 900), d: 0.03, amp: 0.15, partials: [1, 2.7] }), { n: 4, pri: 0, max: 2, vary: 0.1, rev: 0 }),
  beat: cue(0.5, 0.45, v => v.tone({ f: 70, to: 44, d: 0.13, amp: 1 }).tone({ at: 0.17, f: 62, to: 40, d: 0.16, amp: 0.75 }).noise({ f: 180, d: 0.08, amp: 0.2 }), { n: 1, pri: 5, vary: 0, rev: 0 }),
  death: cue(2.4, 0.4, v => v
    .tone({ f: 420, to: 40, a: 0.02, d: 1.9, amp: 0.35, wave: 'saw', vib: { rate: 8, depth: 0.05 }, lp: 1200 })
    .metal({ at: 0.15, f: 150, d: 1.1, amp: 0.4 }).metal({ at: 0.75, f: 310, d: 0.5, amp: 0.25 })
    .noise({ type: 'bp', at: 0.2, a: 0.3, f: 3000, to: 600, q: 1, d: 1.6, amp: 0.25, am: { rate: 27, depth: 0.7 } }), { n: 1, pri: 7, vary: 0, rev: 0.25, duck: 0.6 }),
  respawn: cue(1.5, 0.32, v => {
    v.noise({ type: 'bp', a: 0.5, f: 300, to: 3200, q: 2, d: 0.5, amp: 0.4 });
    [392, 523.25, 659.25, 783.99].forEach((f, i) => chime(v, 0.18 + i * 0.09, f, 0.7, 0.35));
    v.tone({ at: 0.52, f: 90, to: 45, d: 0.25, amp: 0.7 });
  }, { n: 1, pri: 6, vary: 0, rev: 0.3 }),

  // ---------------- gold, hangar, workshop ----------------
  coin: cue(0.4, 0.24, v => v
    .noise({ type: 'hp', f: 6000, d: 0.012, amp: 0.25 })
    .tone({ f: 1318.5, d: 0.11, amp: 0.55 }).tone({ f: 3636, d: 0.05, amp: 0.12 })
    .tone({ at: 0.062, f: 1975.5, d: 0.3, amp: 0.6 }).tone({ at: 0.062, f: 5447, d: 0.09, amp: 0.09 }), { n: 1, pri: 3, gap: 0.045, max: 4, vary: 0 }),
  coin_big: cue(0.8, 0.3, v => { [1046.5, 1318.5, 1568, 2093].forEach((f, i) => chime(v, i * 0.055, f, 0.42, 0.45)); v.grains({ span: 0.3, count: 8, f: 7000, spread: 1500, amp: 0.18, q: 8 }); }, { n: 1, pri: 5, gap: 0.12, max: 2, vary: 0.01, rev: 0.2 }),
  coin_drop: cue(0.45, 0.13, v => { for (let i = 0; i < 4; i++) v.metal({ at: 0.28 + i * v.between(0.025, 0.05), f: v.between(2300, 3800), d: 0.08, amp: 0.4 - i * 0.07, partials: [1, 1.47] }); }, { n: 3, pri: 1, gap: 0.12, max: 2 }),
  full: cue(0.4, 0.15, v => { v.tone({ f: 233, hold: 0.07, d: 0.05, amp: 0.6, wave: 'square', lp: 1300 }).tone({ at: 0.14, f: 175, hold: 0.1, d: 0.07, amp: 0.6, wave: 'square', lp: 1100 }); }, { n: 1, pri: 4, gap: 1, vary: 0 }),
  bank: cue(1.4, 0.36, v => {
    for (let i = 0; i < 11; i++) v.metal({ at: i * 0.045 + v.between(0, 0.015), f: 1900 + i * 160 + v.between(-100, 100), d: 0.09, amp: 0.22, partials: [1, 1.48] });
    [659.25, 880, 1318.5].forEach((f, i) => chime(v, 0.34 + i * 0.085, f, 0.6, 0.4));
    v.tone({ at: 0.34, f: 110, to: 70, d: 0.3, amp: 0.4 });
  }, { n: 1, pri: 5, gap: 0.3, max: 1, vary: 0, rev: 0.22, duck: 0.25 }),
  tick: cue(0.07, 0.18, v => v.tone({ f: 1600, to: 1400, d: 0.03, amp: 0.7, wave: 'tri' }).noise({ type: 'bp', f: 3600, q: 3, d: 0.012, amp: 0.5 }), { n: 1, pri: 1, gap: 0.04, max: 2, vary: 0.02, rev: 0 }),
  repair: cue(0.22, 0.12, v => v
    .grains({ span: 0.12, count: 9, f: 5200, spread: 2500, d: 0.012, amp: 0.6 })
    .tone({ f: v.between(280, 420), d: 0.09, amp: 0.25, wave: 'square', fm: { ratio: 2.7, depth: 0.5 }, lp: 2400 }), { n: 3, pri: 1, gap: 0.16, max: 1 }),
  ready: cue(0.9, 0.26, v => { [523.25, 783.99, 1046.5].forEach((f, i) => chime(v, i * 0.075, f, 0.5, 0.45)); }, { n: 1, pri: 4, gap: 0.4, vary: 0, rev: 0.25 }),
  buy: cue(1.2, 0.46, v => {
    for (let i = 0; i < 6; i++) v.noise({ at: i * 0.045, type: 'bp', f: 2600 + i * 220, q: 8, d: 0.024, amp: 0.8 }).tone({ at: i * 0.045, f: 190 + i * 22, d: 0.02, amp: 0.3 });
    v.metal({ at: 0.31, f: 340, d: 0.35, amp: 0.45 }).tone({ at: 0.31, f: 130, to: 60, d: 0.16, amp: 0.8 });
    [587.33, 739.99, 880, 1174.7].forEach((f, i) => chime(v, 0.4 + i * 0.07, f, 0.6, 0.3));
  }, { n: 1, pri: 6, gap: 0.2, max: 1, vary: 0, rev: 0.18, duck: 0.25 }),
  click: cue(0.08, 0.42, v => v.noise({ type: 'bp', f: 3200, q: 4, d: 0.022, amp: 0.8 }).tone({ f: 540, to: 380, d: 0.045, amp: 0.5, wave: 'tri' }), { n: 2, pri: 4, vary: 0.03, rev: 0 }),
  select: cue(0.12, 0.32, v => v.noise({ type: 'bp', f: 1800, q: 5, d: 0.02, amp: 0.6 }).tone({ f: 660, to: 880, d: 0.08, amp: 0.5, wave: 'tri' }), { n: 1, pri: 4, vary: 0.02, rev: 0 }),
  pause: cue(0.3, 0.2, v => { chime(v, 0, 659.25, 0.12, 0.5); chime(v, 0.07, 440, 0.2, 0.5); }, { n: 1, pri: 5, vary: 0 }),
  resume: cue(0.3, 0.2, v => { chime(v, 0, 440, 0.12, 0.5); chime(v, 0.07, 659.25, 0.2, 0.5); }, { n: 1, pri: 5, vary: 0 }),
  shop_open: cue(0.5, 0.28, v => v.noise({ type: 'bp', a: 0.08, f: 500, to: 2200, q: 2, d: 0.2, amp: 0.5 }).metal({ at: 0.2, f: 420, d: 0.2, amp: 0.4 }).tone({ at: 0.2, f: 140, to: 70, d: 0.12, amp: 0.6 }), { n: 1, pri: 5, vary: 0.02 }),
  shop_close: cue(0.35, 0.24, v => v.noise({ type: 'bp', f: 2000, to: 500, q: 2, d: 0.18, amp: 0.5 }).metal({ at: 0.1, f: 300, d: 0.14, amp: 0.4 }), { n: 1, pri: 5, vary: 0.02 }),
  zone_clear: cue(1.6, 0.3, v => { [440, 587.33, 698.46, 880].forEach((f, i) => chime(v, i * 0.14, f, 0.9, 0.4)); v.echo(0.23, 0.3, 0.6); }, { n: 1, pri: 5, gap: 2, max: 1, vary: 0, rev: 0.35, duck: 0.35 }),
  gate: cue(1.35, 0.4, v => {
    v.noise({ type: 'bp', a: 0.15, f: 190, to: 120, q: 3, hold: 0.6, d: 0.4, amp: 0.8 })
      .tone({ f: 48, to: 64, a: 0.1, hold: 0.7, d: 0.3, amp: 0.5, wave: 'saw', lp: 260 });
    for (let i = 0; i < 7; i++) v.noise({ at: 0.1 + i * 0.13, type: 'bp', f: 900 + i * 60, q: 8, d: 0.04, amp: 0.45 });
    v.metal({ at: 1.08, f: 180, d: 0.22, amp: 0.4 });
  }, { n: 1, pri: 2, gap: 0.5, max: 2, vary: 0.03 }),

  // ---------------- world one-shots ----------------
  gust: cue(3.4, 0.17, v => v
    .noise({ type: 'bp', a: 1.5, f: v.between(240, 380), to: v.between(600, 950), q: 1.6, d: 1.8, amp: 0.8 })
    .noise({ type: 'hp', a: 1.7, f: 2800, d: 1.5, amp: 0.08, am: { rate: 9, depth: 0.5 } }), { n: 3, pri: 0, gap: 2, max: 2, vary: 0.12 }),
  creak: cue(1, 0.12, v => {
    const f = v.between(150, 260);
    v.tone({ f, to: f * v.between(1.15, 1.4), a: 0.2, d: 0.4, amp: 0.25, wave: 'saw', vib: { rate: v.between(17, 29), depth: 0.12 }, lp: 1400 })
      .metal({ at: v.between(0.35, 0.55), f: f * 2.2, d: 0.35, amp: 0.25 }).echo(0.19, 0.35);
  }, { n: 3, pri: 0, gap: 3, max: 1, rev: 0.35 }),
  bird: cue(1.5, 0.09, v => {
    const f = v.between(1500, 1900);
    for (const [at, k] of [[0, 1], [0.34, 0.7]]) v.tone({ at, f: f * 1.12, to: f * 0.72, a: 0.03, d: 0.22, amp: 0.5 * k, wave: 'tri', vib: { rate: 36, depth: 0.04 }, fm: { ratio: 0.5, depth: 0.12 } });
    v.echo(0.27, 0.4, 0.4);
  }, { n: 3, pri: 0, gap: 6, max: 1, vary: 0.1, rev: 0.4 }),
  radar: cue(0.9, 0.08, v => { chime(v, 0, 1480, 0.35, 0.6); v.echo(0.24, 0.35, 0.5); }, { n: 1, pri: 0, gap: 1.5, max: 1, vary: 0.01, rev: 0.3 }),
  terminal: cue(0.5, 0.08, v => { for (let i = 0, at = 0; i < 4; i++, at += v.between(0.05, 0.11)) v.tone({ at, f: [880, 1175, 1319, 1760][v.rand() * 4 | 0], d: 0.05, amp: 0.4, wave: 'square', lp: 2600 }); }, { n: 4, pri: 0, gap: 1, max: 1 }),
};

// ---------------- continuous layers (seamless loops, volume and pitch driven every frame) ----------------
const loop = (dur, make, fade = 0.25) => ({ dur, make, fade });

export const LOOPS = {
  // diesel: a train of soft combustion thumps
  engine: loop(2, v => {
    for (let i = 0, t = 0; t < 2.3; i++, t += 1 / 24) {
      const k = i % 4 === 0 ? 1 : i % 2 ? 0.6 : 0.78;
      v.tone({ at: t, f: 82, to: 44, a: 0.004, d: 0.07, amp: 0.7 * k }).noise({ at: t, f: 700, to: 160, d: 0.032, amp: 0.4 * k });
    }
    v.noise({ f: 240, a: 0.01, hold: 2.3, d: 0.01, amp: 0.35 }).drive(1.7);
  }),
  tracks: loop(1.5, v => {
    for (let t = 0; t < 1.75; t += 0.075) v.noise({ at: t, type: 'bp', f: v.between(1200, 2400), q: 7, d: 0.028, amp: v.between(0.35, 0.8) });
    v.noise({ f: 420, a: 0.01, hold: 1.75, d: 0.01, amp: 0.25, am: { rate: 13.33, depth: 0.5 } });
  }),
  servo: loop(1, v => v.tone({ f: 430, hold: 1.25, d: 0.01, amp: 0.3, wave: 'saw', vib: { rate: 53, depth: 0.012 }, lp: 1500 }).noise({ type: 'bp', f: 2100, q: 5, hold: 1.25, d: 0.01, amp: 0.1 })),
  boost: loop(1.5, v => v.noise({ type: 'bp', f: 900, q: 0.9, hold: 1.75, d: 0.01, amp: 0.6, am: { rate: 22, depth: 0.25 } }).tone({ f: 1180, hold: 1.75, d: 0.01, amp: 0.07, vib: { rate: 6, depth: 0.02 } })),
  skid: loop(1.2, v => v.noise({ f: 1100, hold: 1.45, d: 0.01, amp: 0.7 }).noise({ type: 'bp', f: 1500, q: 5, hold: 1.45, d: 0.01, amp: 0.25, am: { rate: 29, depth: 0.7 } })),
  wind: loop(8, v => {
    v.noise({ type: 'bp', f: 360, q: 0.8, a: 0.01, hold: 9, d: 0.01, amp: 0.55, am: { rate: 0.125, depth: 0.45 } })
      .noise({ type: 'bp', f: 820, q: 3, a: 0.01, hold: 9, d: 0.01, amp: 0.12, am: { rate: 0.375, depth: 0.85 } })
      .noise({ type: 'hp', f: 3800, a: 0.01, hold: 9, d: 0.01, amp: 0.02, am: { rate: 0.25, depth: 0.7 } });
  }, 1),
  hum: loop(4, v => {
    for (const [f, amp] of [[55, 0.5], [110, 0.22], [165.5, 0.08], [220.5, 0.05]]) v.tone({ f, hold: 4.4, d: 0.01, a: 0.01, amp });
    v.noise({ type: 'bp', f: 1900, q: 12, a: 0.01, hold: 4.4, d: 0.01, amp: 0.03, am: { rate: 0.5, depth: 0.9 } });
  }, 0.4),
  fire: loop(3, v => {
    v.noise({ f: 500, hold: 3.4, d: 0.01, amp: 0.45, am: { rate: 7.3, depth: 0.4 } })
    for (let i = 0; i < 90; i++) v.noise({ at: v.between(0, 3.2), type: 'hp', f: v.between(1500, 5000), d: v.between(0.003, 0.018), amp: v.between(0.1, 0.8) ** 2 });
  }, 0.3),
  saw_spin: loop(1, v => v
    .tone({ f: 188, hold: 1.25, d: 0.01, amp: 0.3, wave: 'saw', vib: { rate: 31, depth: 0.05 }, lp: 2600 })
    .noise({ type: 'bp', f: 3300, q: 4, hold: 1.25, d: 0.01, amp: 0.35, am: { rate: 47, depth: 0.75 } }), 0.15),
  boss: loop(2, v => {
    for (let t = 0; t < 2.3; t += 1 / 11) v.tone({ at: t, f: 52, to: 30, a: 0.006, d: 0.16, amp: 0.7 }).noise({ at: t, f: 400, to: 90, d: 0.07, amp: 0.4 });
    v.tone({ f: 36.5, hold: 2.3, d: 0.01, amp: 0.2, wave: 'saw', lp: 300 }).noise({ type: 'bp', f: 1100, q: 9, hold: 2.3, d: 0.01, amp: 0.06, am: { rate: 5.5, depth: 1 } }).drive(1.6);
  }),
};

export function renderCue(name, variant = 0) {
  const c = CUES[name];
  const v = voice(c.dur, hash(name) + variant * 131);
  c.make(v);
  return finish(v.data);
}

export function renderLoop(name) {
  const l = LOOPS[name];
  const v = voice(l.dur + l.fade, hash(name));
  l.make(v);
  return normalise(seamless(v.data, l.dur, l.fade), 0.8);
}

const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export { SR };
