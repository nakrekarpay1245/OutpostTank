// WebAudio mixer and sound player. Every cue is synthesised in code (cues.js) into an AudioBuffer;
// a file listed in assets/sfx/manifest.json replaces the synth for that cue (naming contract in GAME.md).
import { CUES, LOOPS, renderCue, SR } from './cues.js';
import { synthesise } from './synth.js';
import { AUDIO } from './config.js';

const ASSETS = './assets/sfx/';
/** code-side overrides, same contract as the manifest: { shot: 'shot.ogg' } */
export const SFX_FILES = {};
const AMBIENT = new Set(['wind', 'hum']);

export function createAudioCore(settings, { lite = false } = {}) {
  let ctx = null, comp, master, limit, sfxBus, musicBus, duckGain, reverbIn;
  let ratio = AUDIO.musicRatio, asleep = false;

  /** decaying stereo noise: the sense of an open, dusty basin */
  function impulse(context, seconds, dampen) {
    const n = Math.floor(context.sampleRate * seconds), buf = context.createBuffer(2, n, context.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let low = 0;
      for (let i = 0; i < n; i++) {
        low += ((Math.random() * 2 - 1) - low) * dampen;
        d[i] = low * Math.pow(1 - i / n, 2.6) * (i < context.sampleRate * 0.012 ? 0 : 1);
      }
    }
    return buf;
  }

  /** the whole mixer graph; `context` may be an OfflineAudioContext (used to measure the mix) */
  function build(context) {
    ctx = context;
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.22;
    master = ctx.createGain(); master.gain.value = AUDIO.master;
    // last stage: transparent below -3 dBFS, rounds off pile-ups instead of letting them clip
    limit = ctx.createWaveShaper();
    const curve = new Float32Array(2049), knee = 0.7, room = 0.28;
    for (let i = 0; i < curve.length; i++) {
      const x = i / 1024 - 1, a = Math.abs(x);
      curve[i] = a <= knee ? x : Math.sign(x) * (knee + room * Math.tanh((a - knee) / room));
    }
    limit.curve = curve;
    comp.connect(master); master.connect(limit); limit.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.connect(comp);
    musicBus = ctx.createGain(); duckGain = ctx.createGain(); musicBus.connect(duckGain); duckGain.connect(comp);
    reverbIn = ctx.createGain();
    const verb = ctx.createConvolver(); verb.buffer = impulse(ctx, lite ? 0.8 : 1.4, 0.35);
    const wet = ctx.createGain(); wet.gain.value = 0.7;
    reverbIn.connect(verb); verb.connect(wet); wet.connect(sfxBus);
  }

  const core = {
    lite,
    get ctx() { return ctx; }, get sfxBus() { return sfxBus; }, get musicBus() { return musicBus; }, get reverbIn() { return reverbIn; },
    get output() { return limit; },
    impulse: (seconds, dampen) => impulse(ctx, seconds, dampen),
    /** must be called from a user gesture (autoplay policy) */
    unlock() {
      if (ctx) { core.resume(); return false; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      build(new AC({ latencyHint: 'interactive' }));
      core.apply();
      core.resume();
      return true;
    },
    build(context) { build(context); core.apply(); },
    apply(musicRatio = ratio) {
      ratio = musicRatio;
      if (!ctx) return;
      const t = ctx.currentTime;
      // the slider is squared: half way sounds half as loud
      const curve = v => v * v / AUDIO.sfx;
      sfxBus.gain.setTargetAtTime(settings.muteSfx ? 0 : curve(settings.sfx), t, 0.02);
      musicBus.gain.setTargetAtTime(settings.muteMusic ? 0 : curve(settings.music) * musicRatio, t, 0.02);
    },
    /** dip the music under a big moment, then let it back */
    duck(amount) {
      if (!ctx || amount <= 0) return;
      const g = duckGain.gain, t = ctx.currentTime;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(1 - amount, t, 0.03);
      g.setTargetAtTime(1, t + 0.25 + amount, 0.6);
    },
    /** tab hidden or window left: fade out, then stop the audio clock */
    suspend() {
      if (!ctx) return;
      asleep = true;
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.025);
      setTimeout(() => { if (asleep && ctx?.state === 'running') ctx.suspend(); }, 110);
    },
    resume() {
      if (!ctx || document.hidden) return;
      if (ctx.state !== 'running') ctx.resume()?.catch(() => {}); // iOS also reports 'interrupted'
      if (asleep) { asleep = false; master.gain.setTargetAtTime(AUDIO.master, ctx.currentTime, 0.08); }
    },
    close() { ctx?.close(); ctx = null; },
  };
  return core;
}

export function createSfx(core) {
  const bank = new Map(), loops = new Map(), lastPlay = new Map(), lastVariant = new Map(), overridden = new Set();
  const voices = [];
  const maxVoices = core.lite ? 20 : 28;
  let ambientBus = null, ready = false, listener = { x: 0, z: 0, yaw: 0 };

  function toBuffer(data) {
    const b = core.ctx.createBuffer(1, data.length, SR);
    b.getChannelData(0).set(data);
    return b;
  }
  function variants(name) {
    let list = bank.get(name);
    if (!list) bank.set(name, list = []);
    return list;
  }
  function renderOne(name, i) {
    if (overridden.has(name)) return;
    const list = variants(name);
    list[i] ??= toBuffer(renderCue(name, i)); // only if asked for before the worker delivered it
  }

  /** one buffer arrived (from the worker or the fallback): keep it unless a file or an earlier render owns the slot */
  function store(name, i, data) {
    if (!core.ctx || overridden.has(name)) return;
    variants(name)[i] ??= toBuffer(data);
  }
  async function loadFiles() {
    const files = { ...SFX_FILES };
    try {
      const r = await fetch(`${ASSETS}manifest.json`, { cache: 'no-cache' });
      if (r.ok) Object.assign(files, await r.json());
    } catch { /* no manifest: synth only */ }
    for (const [name, value] of Object.entries(files)) {
      if (!CUES[name] && !LOOPS[name]) { if (name !== 'music') console.info(`[ses] assets/sfx: bilinmeyen ad "${name}"`); continue; }
      const decoded = [];
      for (const file of [].concat(value)) {
        try {
          const res = await fetch(/^(\.|\/|https?:)/.test(file) ? file : ASSETS + file);
          if (res.ok) decoded.push(await core.ctx.decodeAudioData(await res.arrayBuffer()));
        } catch { /* keep the synth */ }
      }
      if (!decoded.length) continue;
      overridden.add(name);
      bank.set(name, decoded);
      const l = loops.get(name);
      if (l) { l.src.stop(); loops.delete(name); }
    }
  }

  function drop(v) {
    const i = voices.indexOf(v);
    if (i >= 0) voices.splice(i, 1);
  }
  function stopVoice(v) {
    drop(v);
    const t = core.ctx.currentTime;
    v.gain.gain.setTargetAtTime(0, t, 0.012);
    v.src.stop(t + 0.07);
  }

  function makeLoop(name) {
    const ctx = core.ctx;
    const list = variants(name);
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    src.buffer = list[0]; src.loop = true;
    filter.type = 'lowpass'; filter.frequency.value = 14000; filter.Q.value = 0.5;
    gain.gain.value = 0;
    src.connect(filter); filter.connect(gain);
    const bus = AMBIENT.has(name) ? ambientBus : core.sfxBus;
    if (pan) { gain.connect(pan); pan.connect(bus); } else gain.connect(bus);
    src.start(ctx.currentTime, Math.random() * list[0].duration);
    const l = { src, filter, gain, pan, g: 0, r: 1, p: 0, f: 14000 };
    loops.set(name, l);
    return l;
  }

  const api = {
    played: {}, // counters, handy for testing
    get ready() { return ready; },
    get voiceCount() { return voices.length; },
    get loopLevels() { return Object.fromEntries([...loops].map(([k, l]) => [k, +l.g.toFixed(3)])); },

    init() {
      if (!core.ctx) return;
      ambientBus = core.ctx.createGain();
      ambientBus.connect(core.sfxBus);
      // what the player needs first is rendered first
      const first = ['click', 'select', 'shot', 'hit', 'explosion', 'coin', 'alert_d1', 'saw', 'hurt'];
      const names = [...first, ...Object.keys(CUES).filter(n => !first.includes(n))];
      loadFiles();
      synthesise([
        ...['engine', 'wind', 'tracks'].map(n => ['loop', n, 0]),
        ...names.map(n => ['cue', n, 0]),
        ...Object.keys(LOOPS).filter(n => !['engine', 'wind', 'tracks'].includes(n)).map(n => ['loop', n, 0]),
        ...names.flatMap(n => Array.from({ length: CUES[n].n - 1 }, (_, i) => ['cue', n, i + 1])),
      ], m => store(m.name, m.i, m.data), m => overridden.has(m.name) || bank.get(m.name)?.[m.i], () => { ready = true; });
    },

    /** where the ears are: the tank, turned with the camera */
    listen(x, z, yaw) { listener.x = x; listener.z = z; listener.yaw = yaw; },
    /** distance -> loudness, dullness and stereo position */
    place(x, z, reach = 40) {
      const dx = x - listener.x, dz = z - listener.z, d = Math.hypot(dx, dz);
      const vol = Math.max(0, Math.min(1, 1.25 - d / reach));
      const right = dx * Math.cos(listener.yaw) - dz * Math.sin(listener.yaw);
      return { vol, pan: Math.max(-0.85, Math.min(0.85, right / 20)), lp: d > 14 ? Math.max(1100, 14000 - (d - 14) * 520) : 0 };
    },

    play(name, volume = 1, pitch = 1, { pan = 0, lp = 0, delay = 0 } = {}) {
      this.played[name] = (this.played[name] || 0) + 1;
      const ctx = core.ctx, c = CUES[name];
      if (!ctx || !c || ctx.state !== 'running' || volume < 0.02) return false;
      const t = ctx.currentTime + delay;
      if (t - (lastPlay.get(name) ?? -9) < c.gap) return false;
      // voice budget: a cue steals from itself first, then from anything less important
      const same = voices.filter(v => v.name === name);
      if (same.length >= c.max) stopVoice(same[0]);
      if (voices.length >= maxVoices) {
        const weakest = voices.reduce((a, b) => (b.pri < a.pri ? b : a));
        if (weakest.pri > c.pri) return false;
        stopVoice(weakest);
      }
      let list = bank.get(name);
      if (!list?.length) { renderOne(name, 0); list = bank.get(name); }
      const have = list.filter(Boolean);
      if (!have.length) return false;
      let i = (Math.random() * have.length) | 0;
      if (have.length > 1 && i === lastVariant.get(name)) i = (i + 1) % have.length;
      lastVariant.set(name, i);
      lastPlay.set(name, t);

      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = have[i];
      src.playbackRate.value = pitch * (1 + (Math.random() * 2 - 1) * c.vary);
      gain.gain.value = c.gain * volume;
      let node = src;
      if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node.connect(f); node = f; }
      node.connect(gain);
      let out = gain;
      if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; gain.connect(p); out = p; }
      out.connect(core.sfxBus);
      if (c.rev) { const send = ctx.createGain(); send.gain.value = c.rev; out.connect(send); send.connect(core.reverbIn); }
      const v = { name, pri: c.pri, src, gain };
      voices.push(v);
      src.onended = () => { drop(v); gain.disconnect(); if (out !== gain) out.disconnect(); };
      src.start(t);
      if (c.duck) core.duck(c.duck * volume);
      return true;
    },

    /** a cue somewhere in the world */
    at(name, x, z, volume = 1, pitch = 1, reach = 40) {
      const p = this.place(x, z, reach);
      return this.play(name, p.vol * volume, pitch, p);
    },

    /** continuous layer; created the first time it is audible */
    loop(name, level, rate = 1, pan = 0, lp = 14000) {
      const ctx = core.ctx;
      if (!ctx || ctx.state !== 'running' || !ambientBus) return;
      let l = loops.get(name);
      if (!l) {
        if (level < 0.005 || !bank.get(name)?.[0]) return;
        l = makeLoop(name);
      }
      const t = ctx.currentTime;
      // only touch a parameter when it really moves, so automation lists stay short
      if (Math.abs(level - l.g) > 0.004 || (level === 0 && l.g !== 0)) { l.g = level; l.gain.gain.setTargetAtTime(level, t, 0.09); }
      if (Math.abs(rate - l.r) > 0.01) { l.r = rate; l.src.playbackRate.setTargetAtTime(rate, t, 0.12); }
      if (l.pan && Math.abs(pan - l.p) > 0.03) { l.p = pan; l.pan.pan.setTargetAtTime(pan, t, 0.1); }
      if (Math.abs(lp - l.f) > l.f * 0.05) { l.f = lp; l.filter.frequency.setTargetAtTime(lp, t, 0.1); }
    },

    /** speedFrac = road speed, load = how hard the engine is working, boost = turbo */
    engine(speedFrac, active, load = 0, boost = false) {
      const road = Math.max(0, Math.min(1.45, speedFrac));
      // three gears: revs climb, drop at the change and climb again
      const gear = Math.min(2, Math.floor(road * 3)), revs = road < 0.03 ? 0 : 0.35 + (road * 3 - gear) * 0.45 + gear * 0.1;
      const k = Math.min(1.3, Math.max(revs, load * 0.55) + (boost ? 0.35 : 0));
      // deliberately modest: it is the one sound that never stops
      this.loop('engine', active ? 0.085 + k * 0.085 + load * 0.04 : 0, 0.72 + k * 0.85, 0, 320 + k * 900 + load * 300);
      this.loop('tracks', active ? Math.min(1, road * 1.4) * 0.085 : 0, 0.65 + road * 0.8);
      this.loop('boost', active && boost ? 0.12 : 0, 0.9 + road * 0.2);
    },
  };
  return api;
}
