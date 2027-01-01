// Generative score, composed as it plays: slow D-minor "dusty outpost" music.
// Sections (drone, theme, walk, bells, rest) are shuffled so a long session never settles into a loop;
// combat and boss layers sit on top and follow what is happening. Instruments are synthesised once.
import { SR } from './dsp.js';
import { INSTRUMENTS } from './instruments.js';
import { synthesise } from './synth.js';
import { AUDIO } from './config.js';

const pick = a => a[(Math.random() * a.length) | 0];

// ---------- composition ----------
const CHORDS = {
  Dm: [50, 57, 65], Bb: [46, 53, 62], F: [53, 57, 60], C: [48, 55, 64], Gm: [43, 50, 58], Am: [45, 52, 60],
  Gsus: [43, 50, 57], Dm9: [50, 57, 64], Eb: [51, 55, 58], A: [45, 49, 52],
};
const ROOT = { Dm: 38, Bb: 34, F: 41, C: 36, Gm: 31, Am: 33, Gsus: 31, Dm9: 38, Eb: 39, A: 33 };
const PROGRESSIONS = [
  ['Dm', 'Dm', 'Bb', 'C'], ['Dm', 'F', 'C', 'Gm'], ['Dm9', 'Gsus', 'Dm', 'Am'], ['Bb', 'F', 'Gm', 'Dm'], ['Dm', 'C', 'Bb', 'Am'],
];
const BOSS_PROGRESSION = ['Dm', 'Eb', 'Dm', 'A'];
// themes: [beat inside an 8-bar section, MIDI note, strength]. Slow, with room to breathe.
const THEMES = [
  [[0, 69, 1], [3, 74, 0.8], [4, 72, 0.7], [6, 69, 0.8], [8, 65, 0.9], [12, 67, 0.7], [14, 69, 0.6], [16, 70, 1], [19, 69, 0.7], [20, 65, 0.7], [24, 64, 0.9], [27, 62, 0.8]],
  [[0, 74, 0.9], [1.5, 72, 0.6], [2, 69, 0.8], [8, 72, 0.9], [9.5, 69, 0.6], [10, 67, 0.8], [16, 65, 0.9], [18, 67, 0.7], [20, 69, 0.8], [24, 62, 1]],
  [[2, 62, 0.8], [3, 65, 0.7], [4, 69, 1], [10, 70, 0.8], [11, 69, 0.6], [12, 65, 0.9], [18, 67, 0.7], [19, 69, 0.7], [20, 72, 1], [26, 69, 0.7], [28, 74, 0.9]],
];
const ARPS = [[0, 1, 2, 1], [0, 2, 1, 2], [0, 1, 2, 0], [2, 1, 0, 1]];
const SCALE = [62, 64, 65, 67, 69, 72, 74, 76, 77, 81];
const BARS = 8;

export function createMusic(core) {
  const samples = new Map(), log = [];
  let timer = null, nextTime = 0, beat = 0, section = null, sinceRest = 0, sections = 0;
  let filter, bed, melody, perc, boss, echo, combatLevel = 0, override = null;
  const mood = { intensity: 0, boss: false, menu: false, dead: false };
  const spb = 60 / AUDIO.bpm;

  function store(name, data) {
    if (!core.ctx || samples.has(name)) return;
    const [base, , looped] = INSTRUMENTS[name];
    const buffer = core.ctx.createBuffer(1, data.length, SR);
    buffer.getChannelData(0).set(data);
    samples.set(name, { buffer, base, looped });
  }
  function sample(name) {
    if (!samples.has(name)) store(name, INSTRUMENTS[name][1]()); // only if a note beats the worker to it
    return samples.get(name);
  }
  function note(name, midi, t, vel, dest, { pan = 0, echoSend = 0, off = 0 } = {}) {
    const ctx = core.ctx, s = sample(name), src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = s.buffer;
    src.playbackRate.value = 2 ** ((midi - s.base + off) / 12);
    g.gain.value = vel;
    src.connect(g);
    let out = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    out.connect(dest);
    if (echoSend) { const e = ctx.createGain(); e.gain.value = echoSend; out.connect(e); e.connect(echo); }
    src.start(t);
    src.onended = () => { g.disconnect(); out.disconnect(); };
  }
  /** a held chord voice with a slow swell */
  function padNote(midi, t, dur, vel, pan) {
    const ctx = core.ctx, s = sample('pad'), src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = s.buffer; src.loop = true;
    src.playbackRate.value = 2 ** ((midi - s.base) / 12) * (1 + (Math.random() - 0.5) * 0.004);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + dur * 0.35);
    g.gain.setValueAtTime(vel, t + dur * 0.75);
    g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.25);
    src.connect(g);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(bed); src.onended = () => p.disconnect(); }
    else g.connect(bed);
    src.start(t); src.stop(t + dur * 1.3);
  }

  function nextSection() {
    sections++;
    let kind;
    if (!section) kind = 'drone';
    else if (sinceRest >= 5 + (Math.random() * 2 | 0)) kind = 'rest';
    else if (section.kind === 'rest') kind = 'drone';
    else kind = pick(['theme', 'theme', 'walk', 'walk', 'bells', 'drone'].filter(k => k !== section.kind));
    sinceRest = kind === 'rest' ? 0 : sinceRest + 1;
    const theme = (Math.random() * THEMES.length) | 0;
    section = {
      kind, beat: 0,
      length: (kind === 'rest' ? 4 : BARS) * 4,
      chords: pick(PROGRESSIONS),
      theme: THEMES[theme], themeId: theme,
      lead: pick(['piano', 'piano', 'pluck', 'bell']),
      shift: kind === 'theme' && Math.random() < 0.25 ? 5 : 0, // now and then the whole thought moves up a fourth
      thin: Math.random() < 0.4 ? 0.3 : 0,                      // variation: leave notes out
      arp: pick(ARPS),
    };
    if (log.length < 400) log.push(`${kind}${kind === 'theme' ? `:${'ABC'[theme]}/${section.lead}` : ''}`);
  }

  function playBeat(t) {
    if (!section || section.beat >= section.length) nextSection();
    const s = section, b = s.beat, bar = b >> 2, inBar = b % 4;
    const fighting = mood.intensity > 0.25 || mood.boss;
    // combat layer swells in quickly and lets go slowly
    combatLevel += ((fighting ? 1 : 0) - combatLevel) * (fighting ? 0.34 : 0.09);
    const prog = mood.boss ? BOSS_PROGRESSION : s.chords;
    const name = prog[(bar >> 1) % prog.length], chord = CHORDS[name], shift = mood.boss ? 0 : s.shift;

    // bed: one chord every two bars
    if (b % 8 === 0) {
      const quiet = s.kind === 'rest' ? 0.5 : 1;
      chord.forEach((n, i) => padNote(n + shift, t, spb * 8, (i ? 0.085 : 0.11) * quiet, [0, -0.45, 0.45][i]));
      if (s.kind !== 'rest') note('bass', ROOT[name] + shift, t, 0.3, bed);
      else if (bar === 0) padNote(38, t, spb * 16, 0.09, 0);
    }

    if (!mood.dead) {
      if (s.kind === 'theme') {
        for (const [at, n, vel] of s.theme) {
          if (at < b || at >= b + 1 || (s.thin && Math.random() < s.thin)) continue;
          note(s.lead, n + shift, t + (at - b) * spb + Math.random() * 0.012, vel * 0.24, melody, { pan: -0.15, echoSend: 0.35 });
        }
        if (inBar === 0 && bar % 2 === 1) note('pluckLow', chord[1] + shift, t + spb * 2, 0.14, melody, { pan: 0.25 });
      } else if (s.kind === 'walk') {
        const n = chord[s.arp[b % 4]] + 12 + shift;
        if (!(s.thin && inBar === 3)) note('pluck', n, t + Math.random() * 0.01, inBar === 0 ? 0.17 : 0.11, melody, { pan: 0.2, echoSend: 0.2 });
        if (inBar === 2 && Math.random() < 0.35) note('pluck', n + 12, t + spb * 0.5, 0.07, melody, { pan: -0.3, echoSend: 0.4 });
        note('shaker', 60, t + spb * 0.5, 0.05, melody, { pan: 0.35 });
        if (inBar === 2) note('bass', ROOT[name] + 7 + shift, t, 0.16, bed);
        if (bar >= 4 && inBar === 0 && Math.random() < 0.6) note('piano', pick(SCALE) + shift, t + spb, 0.15, melody, { echoSend: 0.4 });
      } else if (s.kind === 'bells') {
        if (b % 3 === 0 && Math.random() < 0.6) note('bell', pick(chord) + 24 + shift, t + Math.random() * 0.06, 0.07 + Math.random() * 0.05, melody, { pan: Math.random() * 1.2 - 0.6, echoSend: 0.55 });
        if (inBar === 0 && bar % 2 === 0) note('piano', chord[2] + shift, t + spb, 0.16, melody, { echoSend: 0.4 });
      } else if (s.kind === 'drone') {
        if (inBar === 0 && Math.random() < 0.3) note(pick(['piano', 'bell']), pick(SCALE), t + spb * (Math.random() * 3), 0.09, melody, { echoSend: 0.5, pan: Math.random() - 0.5 });
      }
    }

    // ---------- combat: frame drum, driving strings ----------
    if (combatLevel > 0.08 && !mood.dead) {
      const k = combatLevel * (0.55 + 0.45 * Math.max(mood.intensity, mood.boss ? 1 : 0));
      if (inBar === 0) note('drum', 60, t, 0.42 * k, perc);
      if (inBar === 2) { note('drum', 60, t, 0.28 * k, perc); note('drum', 60, t + spb * 0.75, 0.16 * k, perc); }
      if (inBar % 2 === 1) note('rim', 60, t, 0.14 * k, perc, { pan: 0.3 });
      for (let e = 0; e < 2; e++) {
        note('pluckLow', (e && inBar % 2 ? chord[1] : chord[0]) + shift, t + e * spb / 2, (e ? 0.09 : 0.14) * k, perc, { pan: -0.25 });
        note('shaker', 60, t + e * spb / 2 + spb / 4, 0.05 * k, perc, { pan: -0.4 });
      }
    }
    // ---------- boss: war toms and low horns ----------
    if (mood.boss && !mood.dead) {
      const pattern = [[0, 0.75], [1, 0.5, 0.75], [0, 0.5], [0, 0.25, 0.5, 0.75]][bar % 4 === 3 ? 3 : inBar];
      for (const [i, o] of (bar % 4 === 3 ? [0, 0.25, 0.5, 0.75] : pattern).entries()) note('tom', 60, t + o * spb, i ? 0.2 : 0.34, boss, { pan: o - 0.35, off: inBar === 3 ? -3 : 0 });
      if (inBar === 0) note('bass', ROOT[name], t, 0.34, boss);
      if (b % 8 === 0) note('brass', chord[0], t, 0.2, boss, { echoSend: 0.15 });
      if (b % 8 === 4) note('brass', chord[0] + 6, t, 0.1, boss);
    }
    s.beat++; beat++;
  }

  function scheduleUntil(until) {
    while (nextTime < until) {
      if (!override) playBeat(nextTime);
      nextTime += spb;
    }
  }
  function tick() {
    const ctx = core.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
    scheduleUntil(ctx.currentTime + 0.45);
  }

  function build() {
    const ctx = core.ctx;
    filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = mood.dead ? 700 : mood.menu ? 1300 : 7000; filter.Q.value = 0.4;
    const out = ctx.createGain(); out.gain.setValueAtTime(0.0001, ctx.currentTime); out.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.5);
    filter.connect(out); out.connect(core.musicBus);
    const verb = ctx.createConvolver(); verb.buffer = core.impulse(core.lite ? 1.4 : 2.8, 0.22);
    const send = ctx.createGain(); send.gain.value = 0.55; filter.connect(send); send.connect(verb); verb.connect(out);
    const group = level => { const g = ctx.createGain(); g.gain.value = level; g.connect(filter); return g; };
    bed = group(1); melody = group(1); perc = group(1.4); boss = group(0.9);
    echo = ctx.createDelay(2); echo.delayTime.value = spb * 1.5;
    const fb = ctx.createGain(), damp = ctx.createBiquadFilter(); fb.gain.value = 0.36; damp.frequency.value = 2200;
    echo.connect(damp); damp.connect(fb); fb.connect(echo); damp.connect(filter);
  }

  return {
    get running() { return !!timer; },
    get log() { return log; },
    get mood() { return { ...mood, combatLevel, sections, beat }; },
    /** what the world is doing right now */
    set(next) {
      const menuChanged = next.menu !== undefined && next.menu !== mood.menu;
      const deadChanged = next.dead !== undefined && next.dead !== mood.dead;
      Object.assign(mood, next);
      if (!filter || !(menuChanged || deadChanged)) return;
      const t = core.ctx.currentTime;
      // in a menu or on a wreck the music steps into the next room
      filter.frequency.setTargetAtTime(mood.dead ? 700 : mood.menu ? 1300 : 7000, t, 0.4);
      if (deadChanged && mood.dead) [[0.5, 69], [1.4, 65], [2.3, 62]].forEach(([at, n]) => note('piano', n, t + at, 0.26, melody, { echoSend: 0.5 }));
    },
    start() {
      if (timer || !core.ctx) return;
      build();
      nextTime = core.ctx.currentTime + 0.3;
      synthesise(Object.keys(INSTRUMENTS).map(n => ['inst', n, 0]), ({ name, data }) => store(name, data), ({ name }) => samples.has(name));
      loadOverride();
      timer = setInterval(tick, 110);
    },
    stop() { clearInterval(timer); timer = null; },
    /** offline measurement (no timers): connect to the current context, then compose up to a time */
    prepare() { build(); nextTime = 0.05; },
    advance(until, moodAt) {
      while (nextTime < until) { if (moodAt) Object.assign(mood, moodAt(nextTime)); playBeat(nextTime); nextTime += spb; }
    },
  };

  /** assets/sfx/manifest.json { "music": "loop.ogg" } replaces the score with a looping file */
  async function loadOverride() {
    try {
      const r = await fetch('./assets/sfx/manifest.json', { cache: 'no-cache' });
      const file = r.ok && [].concat((await r.json()).music ?? [])[0];
      if (!file) return;
      const res = await fetch(/^(\.|\/|https?:)/.test(file) ? file : `./assets/sfx/${file}`);
      if (!res.ok) return;
      const src = core.ctx.createBufferSource();
      src.buffer = await core.ctx.decodeAudioData(await res.arrayBuffer());
      src.loop = true; src.connect(core.musicBus); src.start();
      override = src;
    } catch { /* keep the synth score */ }
  }
}
