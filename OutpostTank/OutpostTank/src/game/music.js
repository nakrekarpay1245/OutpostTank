// Generative ambient loop: dusty chord pad + sparse pentatonic pluck, ~90 bpm.
import { AUDIO } from './config.js';

// chords as MIDI notes; NEXT picks a musical successor so the loop never repeats exactly
const CHORDS = { Dm: [50, 57, 65], Bb: [46, 53, 62], F: [53, 57, 60], C: [48, 55, 64], Gm: [43, 55, 58], Am: [45, 52, 60] };
const NEXT = { Dm: ['Bb', 'F', 'Gm', 'Am'], Bb: ['F', 'C', 'Gm'], F: ['C', 'Dm', 'Bb'], C: ['Dm', 'Am', 'F'], Gm: ['Dm', 'Am', 'Bb'], Am: ['Dm', 'Bb', 'F'] };
const SCALE = [62, 65, 67, 69, 72, 74, 77, 79, 81]; // D minor pentatonic
const hz = m => 440 * 2 ** ((m - 69) / 12);
const pick = a => a[(Math.random() * a.length) | 0];

export function createMusic(core) {
  let timer = null, beat = 0, nextTime = 0, chord = 'Dm', degree = 3, padIn = null, delay = null, lfo = null;
  const spb = 60 / AUDIO.bpm;

  function pad(notes, t, dur) {
    const ctx = core.ctx;
    for (const n of notes) for (const [type, detune, v] of [['sawtooth', -7, 0.05], ['triangle', 6, 0.11], ['sine', 0, 0.1]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = hz(n); o.detune.value = detune + Math.random() * 4;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.15);
      o.connect(g); g.connect(padIn); o.start(t); o.stop(t + dur * 1.2);
    }
  }
  function pluck(note, t, v) {
    const ctx = core.ctx, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = hz(note);
    f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    o.connect(f); f.connect(g); g.connect(core.musicBus); g.connect(delay); o.start(t); o.stop(t + 1.2);
  }
  function schedule() {
    const ctx = core.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
    while (nextTime < ctx.currentTime + 0.4) {
      if (beat % 8 === 0) {
        if (beat) chord = pick(NEXT[chord]);
        pad(CHORDS[chord], nextTime, spb * 8);
      }
      const onBar = beat % 4 === 0;
      if (Math.random() < (onBar ? 0.55 : 0.28)) {
        degree = Math.max(0, Math.min(SCALE.length - 1, degree + pick([-2, -1, -1, 1, 1, 2])));
        pluck(SCALE[degree], nextTime + (Math.random() < 0.25 ? spb / 2 : 0), 0.16 + Math.random() * 0.1);
      }
      nextTime += spb; beat++;
    }
  }

  return {
    get running() { return !!timer; },
    start() {
      if (timer || !core.ctx) return;
      const ctx = core.ctx;
      padIn = ctx.createBiquadFilter(); padIn.type = 'lowpass'; padIn.frequency.value = 850; padIn.Q.value = 0.8; padIn.connect(core.musicBus);
      lfo = ctx.createOscillator(); const depth = ctx.createGain(); lfo.frequency.value = 0.07; depth.gain.value = 380; lfo.connect(depth); depth.connect(padIn.frequency); lfo.start();
      delay = ctx.createDelay(1.5); delay.delayTime.value = spb * 1.5; const fb = ctx.createGain(); fb.gain.value = 0.32;
      delay.connect(fb); fb.connect(delay); fb.connect(core.musicBus);
      timer = setInterval(schedule, 110);
    },
    stop() { clearInterval(timer); timer = null; },
  };
}
