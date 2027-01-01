// WebAudio synth engine. No files needed; add entries to SFX_FILES to override a synth with real audio.
export const SFX_FILES = {
  // shot: './assets/sfx/shot.ogg',
};

export function createAudioCore(settings) {
  let ctx = null, sfxBus, musicBus, noise;
  const core = {
    get ctx() { return ctx; }, get sfxBus() { return sfxBus; }, get musicBus() { return musicBus; }, get noise() { return noise; },
    /** must be called from a user gesture (autoplay policy) */
    unlock() {
      if (ctx) { if (ctx.state !== 'running') ctx.resume(); return false; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
      sfxBus = ctx.createGain(); musicBus = ctx.createGain(); sfxBus.connect(comp); musicBus.connect(comp);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      core.apply();
      return true;
    },
    apply(musicRatio = 0.25) {
      if (!ctx) return;
      sfxBus.gain.value = settings.muteSfx ? 0 : settings.sfx;
      musicBus.gain.value = settings.muteMusic ? 0 : settings.music * musicRatio;
    },
    suspend() { ctx?.suspend(); },
    resume() { if (ctx && ctx.state !== 'running') ctx.resume(); }, // iOS also reports 'interrupted'
    close() { ctx?.close(); ctx = null; },
  };
  return core;
}

export function createSfx(core) {
  const buffers = new Map(), last = new Map();
  let engine = null;

  function env(peak, attack, decay, when) {
    const g = core.ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + attack + decay);
    g.connect(out);
    return g;
  }
  let out = null;
  /** filtered noise burst with a cutoff sweep */
  function burst({ type = 'lowpass', from, to = from, q = 0.7, peak, attack = 0.003, decay, delay = 0, rate = 1 }) {
    const t = core.ctx.currentTime + delay, src = core.ctx.createBufferSource(), f = core.ctx.createBiquadFilter();
    src.buffer = core.noise; src.loop = true; src.playbackRate.value = rate;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
    src.connect(f); f.connect(env(peak, attack, decay, t));
    src.start(t, Math.random()); src.stop(t + attack + decay + 0.05);
  }
  /** pitched body with a glide */
  function tone({ wave = 'sine', from, to = from, peak, attack = 0.004, decay, delay = 0, cutoff }) {
    const t = core.ctx.currentTime + delay, o = core.ctx.createOscillator();
    o.type = wave; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
    let node = o;
    if (cutoff) { const f = core.ctx.createBiquadFilter(); f.frequency.value = cutoff; o.connect(f); node = f; }
    node.connect(env(peak, attack, decay, t));
    o.start(t); o.stop(t + attack + decay + 0.05);
  }

  const synth = {
    turbo() { burst({ type: 'bandpass', from: 300, to: 2600, q: 1.8, peak: 0.45, attack: 0.18, decay: 0.7 }); tone({ wave: 'sawtooth', from: 60, to: 150, cutoff: 600, peak: 0.3, attack: 0.1, decay: 0.6 }); },
    thud() { tone({ from: 85, to: 32, peak: 0.8, decay: 0.24 }); burst({ from: 700, to: 90, peak: 0.45, decay: 0.2 }); },
    crunch() { burst({ type: 'bandpass', from: 1500, to: 350, q: 1.2, peak: 0.6, decay: 0.22 }); for (let i = 0; i < 4; i++) burst({ type: 'bandpass', from: 900 + i * 420, q: 6, peak: 0.25, delay: i * 0.035, decay: 0.05 }); },
    clank() { burst({ type: 'bandpass', from: 1500 + Math.random() * 500, q: 9, peak: 0.3, decay: 0.035 }); tone({ from: 92, to: 60, peak: 0.16, decay: 0.05 }); },
    shot() { burst({ from: 5200, to: 300, peak: 0.55, decay: 0.16 }); tone({ from: 150, to: 42, peak: 0.75, decay: 0.22 }); burst({ from: 900, to: 120, peak: 0.22, attack: 0.04, decay: 0.55 }); },
    burst() { burst({ type: 'bandpass', from: 2600, to: 900, q: 1.4, peak: 0.3, decay: 0.07 }); tone({ wave: 'triangle', from: 260, to: 110, peak: 0.18, decay: 0.07 }); },
    shell() { burst({ from: 2400, to: 160, peak: 0.55, decay: 0.3 }); tone({ from: 95, to: 30, peak: 0.8, decay: 0.45 }); },
    rocket() { burst({ type: 'bandpass', from: 500, to: 3200, q: 2.2, peak: 0.4, attack: 0.07, decay: 0.5 }); burst({ from: 700, to: 200, peak: 0.2, decay: 0.35 }); },
    explosion() { burst({ from: 3800, to: 90, peak: 0.7, decay: 0.7 }); burst({ type: 'highpass', from: 1800, to: 600, peak: 0.2, decay: 0.22 }); tone({ from: 80, to: 26, peak: 0.85, decay: 0.75 }); },
    bigExplosion() { burst({ from: 2600, to: 50, peak: 0.9, decay: 1.9, rate: 0.7 }); tone({ from: 62, to: 20, peak: 1, decay: 1.7 }); burst({ from: 1200, to: 100, peak: 0.45, delay: 0.25, decay: 1.1 }); },
    coin(k = 1) { tone({ wave: 'triangle', from: 1320 * k, peak: 0.2, decay: 0.12 }); tone({ wave: 'triangle', from: 1976 * k, peak: 0.2, delay: 0.07, decay: 0.28 }); tone({ from: 3952 * k, peak: 0.04, delay: 0.07, decay: 0.2 }); }, // pitch climbs with a pickup streak
    charge() { tone({ wave: 'sawtooth', from: 110, to: 440, cutoff: 1200, peak: 0.14, attack: 0.3, decay: 0.2 }); },
    alert() { tone({ wave: 'square', from: 720, to: 960, cutoff: 2400, peak: 0.1, decay: 0.07 }); tone({ wave: 'square', from: 1080, cutoff: 2400, peak: 0.1, delay: 0.08, decay: 0.09 }); },
    beat() { tone({ from: 70, to: 45, peak: 0.55, decay: 0.12 }); tone({ from: 62, to: 40, peak: 0.4, delay: 0.17, decay: 0.14 }); },
    ready() { [523, 784, 1047].forEach((f, i) => tone({ wave: 'sine', from: f, peak: 0.16, delay: i * 0.07, decay: 0.35 })); },
    bank() { [660, 880, 1320].forEach((f, i) => tone({ wave: 'triangle', from: f, peak: 0.2, delay: i * 0.085, decay: 0.3 })); },
    buy() { synth.bank(); burst({ type: 'bandpass', from: 4000, q: 3, peak: 0.15, decay: 0.09 }); },
    hit() { burst({ type: 'bandpass', from: 2300, to: 1500, q: 6, peak: 0.45, decay: 0.09 }); tone({ wave: 'square', from: 340, to: 180, cutoff: 1400, peak: 0.14, decay: 0.12 }); tone({ from: 1130, to: 1090, peak: 0.07, decay: 0.2 }); },
    hurt() { tone({ wave: 'sawtooth', from: 130, to: 55, cutoff: 700, peak: 0.35, decay: 0.2 }); burst({ type: 'bandpass', from: 800, q: 2, peak: 0.25, decay: 0.12 }); },
    click() { burst({ type: 'bandpass', from: 3200, q: 4, peak: 0.25, decay: 0.035 }); tone({ wave: 'triangle', from: 520, to: 380, peak: 0.12, decay: 0.05 }); },
    gate() {
      burst({ type: 'bandpass', from: 190, to: 120, q: 3, peak: 0.55, attack: 0.15, decay: 0.95, rate: 0.5 });
      tone({ wave: 'sawtooth', from: 48, to: 62, cutoff: 260, peak: 0.25, attack: 0.1, decay: 0.85 });
      for (let i = 0; i < 6; i++) burst({ type: 'bandpass', from: 900 + i * 60, q: 8, peak: 0.12, delay: 0.1 + i * 0.13, decay: 0.04 });
    },
    warning() { for (let i = 0; i < 3; i++) tone({ wave: 'sawtooth', from: 520, to: 400, cutoff: 1500, peak: 0.16, delay: i * 0.18, decay: 0.13 }); },
  };

  async function loadFiles() {
    for (const [name, url] of Object.entries(SFX_FILES)) {
      try { buffers.set(name, await core.ctx.decodeAudioData(await (await fetch(url)).arrayBuffer())); } catch { /* keep synth */ }
    }
  }

  return {
    played: {}, // counters, handy for testing
    init() {
      if (!core.ctx) return;
      loadFiles();
      // engine loop: filtered noise + two low oscillators
      const ctx = core.ctx, gain = ctx.createGain(), lp = ctx.createBiquadFilter(), src = ctx.createBufferSource(), nGain = ctx.createGain();
      gain.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 180; lp.Q.value = 3;
      src.buffer = core.noise; src.loop = true; nGain.gain.value = 0.9; src.connect(nGain); nGain.connect(lp);
      const oscs = [['sawtooth', 38, 0.35], ['square', 57, 0.12]].map(([type, f, v]) => {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(lp); o.start(); return { o, f };
      });
      lp.connect(gain); gain.connect(core.sfxBus); src.start();
      engine = { gain, lp, oscs, src };
    },
    /** speedFrac = road speed, load = how hard the engine is working, boost = turbo */
    engine(speedFrac, active, load = 0, boost = false) {
      if (!engine) return;
      const t = core.ctx.currentTime, road = Math.max(0, Math.min(1.45, speedFrac));
      // three gears: revs climb, drop at the change and climb again
      const gear = Math.min(2, Math.floor(road * 3)), revs = road < 0.03 ? 0 : 0.35 + (road * 3 - gear) * 0.45 + gear * 0.1;
      const k = Math.min(1.3, Math.max(revs, load * 0.55) + (boost ? 0.35 : 0));
      engine.gain.gain.setTargetAtTime(active ? 0.11 + k * 0.13 + load * 0.07 : 0, t, 0.12);
      engine.lp.frequency.setTargetAtTime(150 + k * 380 + load * 160, t, 0.12);
      engine.src.playbackRate.setTargetAtTime(0.6 + k * 0.7, t, 0.15);
      for (const { o, f } of engine.oscs) o.frequency.setTargetAtTime(f * (1 + k * 0.85), t, 0.14);
    },
    play(name, volume = 1, pitch = 1) {
      this.played[name] = (this.played[name] || 0) + 1;
      if (!core.ctx || core.ctx.state !== 'running' || volume < 0.02) return;
      const t = core.ctx.currentTime;
      if (t - (last.get(name) ?? -1) < 0.045) return;
      last.set(name, t);
      out = core.ctx.createGain(); out.gain.value = volume; out.connect(core.sfxBus);
      if (buffers.has(name)) { const s = core.ctx.createBufferSource(); s.buffer = buffers.get(name); s.connect(out); s.start(); }
      else synth[name]?.(pitch);
    },
  };
}
