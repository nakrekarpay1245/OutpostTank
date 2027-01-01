// The score's instruments, computed once. Pure functions (rendered in the synth worker).
import { voice, normalise, seamless, SR } from './dsp.js';

const hz = m => 440 * 2 ** ((m - 69) / 12);

// ---------- instruments: [base MIDI note, renderer] ----------
/** plucked string (Karplus-Strong) with a woody body */
function pluckString(midi, seconds) {
  const v = voice(seconds, midi);
  const d = v.data, n = Math.round(SR / hz(midi)), line = new Float32Array(n);
  let low = 0;
  for (let i = 0; i < n; i++) { low += ((v.rand() * 2 - 1) - low) * 0.55; line[i] = low; }
  for (let i = 0, j = 0; i < d.length; i++, j = (j + 1) % n) {
    d[i] = line[j];
    line[j] = (line[j] + line[(j + 1) % n]) * 0.4975;
  }
  v.tone({ f: hz(midi), d: 0.5, amp: 0.25 });
  return normalise(d, 0.8);
}
const render = (seconds, seed, make) => { const v = voice(seconds, seed); make(v); return normalise(v.data, 0.8); };
export const INSTRUMENTS = {
  pluck: [62, () => pluckString(62, 2.2)],
  pluckLow: [50, () => pluckString(50, 2.6)],
  piano: [62, () => render(3.4, 3, v => {
    const f = hz(62);
    for (const [h, amp, d] of [[1, 0.7, 3.2], [2.002, 0.22, 2], [3.005, 0.09, 1.2], [4.01, 0.05, 0.7], [1.003, 0.25, 2.8]]) v.tone({ f: f * h, a: 0.008, d, amp });
    v.noise({ f: 900, d: 0.05, amp: 0.2 });
  })],
  bell: [74, () => render(4, 5, v => {
    const f = hz(74);
    for (const [h, amp, d] of [[1, 0.6, 3.8], [2.756, 0.18, 1.7], [5.404, 0.06, 0.8], [1.004, 0.2, 3]]) v.tone({ f: f * h, a: 0.004, d, amp });
  })],
  bass: [38, () => render(2, 7, v => v.tone({ f: hz(38), a: 0.012, d: 1.8, amp: 0.8 }).tone({ f: hz(50), a: 0.006, d: 0.7, amp: 0.25, wave: 'tri' }).noise({ f: 300, d: 0.06, amp: 0.25 }))],
  drum: [60, () => render(0.9, 9, v => v.tone({ f: 112, to: 62, d: 0.6, amp: 0.9 }).tone({ f: 171, to: 118, d: 0.25, amp: 0.3 }).noise({ f: 1100, to: 180, d: 0.12, amp: 0.5 }))],
  tom: [60, () => render(0.7, 11, v => v.tone({ f: 178, to: 98, d: 0.45, amp: 0.9 }).noise({ type: 'bp', f: 420, q: 2, d: 0.16, amp: 0.4 }).drive(1.5))],
  rim: [60, () => render(0.12, 13, v => v.noise({ type: 'bp', f: 2300, q: 7, d: 0.06, amp: 0.8 }).tone({ f: 820, d: 0.03, amp: 0.4 }))],
  shaker: [60, () => render(0.16, 15, v => v.noise({ type: 'hp', a: 0.035, f: 5200, d: 0.09, amp: 0.8 }))],
  brass: [50, () => render(2.4, 17, v => {
    const f = hz(50);
    for (const det of [0.995, 1, 1.006]) v.tone({ f: f * det, a: 0.35, hold: 0.9, d: 1, amp: 0.3, wave: 'saw', lp: 900 });
    v.tone({ f: f * 2, a: 0.5, hold: 0.6, d: 0.9, amp: 0.12, wave: 'saw', lp: 1500 }).drive(1.5);
  })],
  // looped bed voice; its envelope is applied at play time
  pad: [50, () => {
    const f = hz(50), v = voice(5, 19);
    for (const [det, wave, amp] of [[0.996, 'saw', 0.2], [1.0045, 'saw', 0.18], [1, 'tri', 0.35], [2.002, 'sine', 0.08]]) v.tone({ f: f * det, a: 0.01, hold: 5, d: 0.01, amp, wave, lp: 1100 });
    return normalise(seamless(v.data, 4, 1), 0.8);
  }, true],
};

