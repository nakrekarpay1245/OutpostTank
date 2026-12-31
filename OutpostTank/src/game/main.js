// Composition root: renderer, lights, camera, loop, degrade ladder and game events.
import * as THREE from 'three';
import { LOOP, CAMERA, LIGHT, DEGRADE, PLAYER, ECONOMY, BOSS, AUDIO, ENEMIES } from './config.js';
import { createState } from './state.js';
import { createInput, isTouchDevice } from './input.js';
import { createWorld } from './world.js';
import { createFx } from './fx.js';
import { createTank } from './tank.js';
import { createZones } from './zones.js';
import { createBoss } from './boss.js';
import { createCombat } from './combat.js';
import { createEconomy } from './economy.js';
import { createHud } from './hud.js';
import { createAudioCore, createSfx } from './sfx.js';
import { createMusic } from './music.js';
import { statsFor, buy, totalLevels } from './upgrades.js';
import { LAYOUT } from '../map/layout.js';

export function startGame(container) {
  const touch = isTouchDevice();
  const root = document.createElement('div');
  root.className = `ot${touch ? ' touch' : ''}`;
  container.appendChild(root);

  const state = createState();
  const baseRatio = Math.min(window.devicePixelRatio || 1, touch ? LOOP.pixelRatioTouch : LOOP.pixelRatioDesktop);

  // ---------- renderer + lighting ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(baseRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  root.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(LIGHT.fog[0]);
  scene.fog = new THREE.Fog(...LIGHT.fog);
  scene.add(new THREE.HemisphereLight('#cfdcf5', '#8a7458', LIGHT.hemiIntensity));
  const sun = new THREE.DirectionalLight('#ffdcae', LIGHT.sunIntensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(LIGHT.shadowMap, LIGHT.shadowMap);
  const half = LIGHT.shadowBox / 2;
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 110 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 1, 400);

  // ---------- systems ----------
  const world = createWorld(scene);
  const fx = createFx(scene);
  const player = createTank(scene, statsFor(state.levels));
  const zones = createZones(scene);
  const boss = createBoss(scene, state);
  const audio = createAudioCore(state.settings);
  const sfx = createSfx(audio);
  const music = createMusic(audio);
  let dead = 0;

  const game = {
    state, player, world, fx, zones, boss, scene, camera, renderer,
    units: [...zones.enemies, boss],
    sfx: (name, vol) => sfx.play(name, vol),
    sfxAt: (name, x, z) => sfx.play(name, Math.max(0, Math.min(1, 1.25 - Math.hypot(x - player.pos.x, z - player.pos.z) / 40))),
  };
  const combat = game.combat = createCombat(scene, game);
  const economy = game.economy = createEconomy(scene, game);

  const hud = createHud(root, {
    state, touch,
    actions: {
      interact: () => interact(),
      closeShop: () => { sfx.play('click'); closeShop(); },
      resume: () => { sfx.play('click'); setPaused(false); },
      settings: () => { sfx.play('click'); setPaused(true); },
      buy: id => {
        const before = player.stats.maxHp;
        if (!buy(state, id)) return;
        player.applyStats(statsFor(state.levels));
        player.hp = Math.min(player.stats.maxHp, player.hp + player.stats.maxHp - before);
        boss.rescale();
        sfx.play('buy'); hud.renderShop(id);
      },
      mute: key => { state.settings[key] = !state.settings[key]; audio.apply(AUDIO.musicRatio); state.persist(); sfx.play('click'); hud.renderMenu(); },
      setting: (key, value) => {
        state.settings[key] = value; state.persist();
        if (key === 'shadows') applyShadowSetting(); else audio.apply(AUDIO.musicRatio);
      },
    },
  });
  game.toast = (t, k) => hud.toast(t, k);

  const controls = createInput(root, {
    touch,
    onInteract: () => interact(),
    onPause: code => { if (state.shopOpen) { if (code === 'Escape') closeShop(); } else setPaused(!state.paused); },
    onFirstGesture: () => {
      if (audio.unlock()) { audio.apply(AUDIO.musicRatio); sfx.init(); music.start(); }
      else audio.resume();
    },
  });

  // ---------- shop / pause ----------
  const nearTerminal = () => {
    const t = LAYOUT.placements.find(p => p.id === 'ENV-TERM-01');
    return player.alive && Math.hypot(player.pos.x - t.x, player.pos.z - t.z) < ECONOMY.interactRange;
  };
  function interact() {
    if (state.paused) return;
    if (state.shopOpen) { closeShop(); return; }
    if (!nearTerminal()) return;
    state.shopOpen = true; controls.clear(); player.speed = 0; sfx.play('click'); hud.openShop();
  }
  function closeShop() { state.shopOpen = false; hud.closeShop(); }
  function setPaused(p) {
    state.paused = p; controls.clear(); sfx.engine(0, false);
    if (p) hud.openMenu(); else hud.closeMenu();
  }

  // ---------- events ----------
  game.onPlayerHurt = () => { hud.hurt(); sfx.play('hurt'); fx.shake = Math.max(fx.shake, 0.22); };
  game.onPlayerDeath = () => {
    player.alive = false; dead = PLAYER.deathDelay;
    const lost = state.cargo; state.cargo = 0; state.persist();
    fx.explosion(player.pos.x, 1.2, player.pos.z, 1.8); fx.deathPop(player.pos.x, player.pos.z, 1.3); sfx.play('bigExplosion');
    player.root.visible = false;
    combat.clearEnemyFire();
    hud.showDeath(lost);
  };
  function respawn() {
    player.place(PLAYER.respawn); player.hp = player.stats.maxHp; player.alive = true; player.root.visible = true;
    hud.hideDeath(); snapCamera();
  }
  game.onUnitHit = (u, dmg) => { hud.number(u.pos.x, u.isBoss ? 4 : 2.2, u.pos.z, String(Math.round(dmg)), u.isBoss ? '#f0b35a' : '#fff4df'); hud.tick(u); };
  game.onUnitKilled = u => {
    if (u.isBoss) { u.die(game); return; }
    u.die(); zones.onKill(u);
    fx.deathPop(u.pos.x, u.pos.z, u.type === 'EN-D3' ? 1.4 : 1); game.sfxAt('explosion', u.pos.x, u.pos.z);
    economy.drop(u.pos.x, u.pos.z, ENEMIES[u.type].reward);
  };
  game.onBossDead = (x, z) => {
    economy.drop(x, z, BOSS.dropGold, BOSS.dropPieces, BOSS.coinLife);
    state.balance += BOSS.bankedBonus; state.persist();
    hud.toast(`Boss yok edildi! Kasaya +${BOSS.bankedBonus}`, 'amber');
  };
  game.onCoin = n => hud.number(player.pos.x, 3, player.pos.z, `+${n}`, '#f0b35a');
  world.onGate = gate => game.sfxAt('gate', gate.x, gate.z);

  // ---------- quality ----------
  const quality = { step: 0, log: [], ratio: baseRatio };
  function setShadow(size) {
    const on = size > 0;
    if (on && sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    sun.castShadow = on;
  }
  function setRatio(r) { quality.ratio = r; renderer.setPixelRatio(r); resize(); }
  function applyShadowSetting() {
    const s = state.settings.shadows;
    setShadow(s === 'off' ? 0 : s === 'low' ? DEGRADE.shadowMapLow : LIGHT.shadowMap);
    if (s === 'auto') { quality.step = 0; fx.density = 1; setRatio(baseRatio); }
  }
  const LADDER = [
    ['gölge haritası 1024', () => setShadow(DEGRADE.shadowMapLow)],
    ['gölgeler kapalı', () => setShadow(0)],
    ['pixelRatio düşürüldü', () => setRatio(Math.min(DEGRADE.pixelRatioLow, baseRatio > DEGRADE.pixelRatioLow ? DEGRADE.pixelRatioLow : baseRatio * 0.75))],
    ['parçacıklar yarıya', () => { fx.density = 0.5; }],
  ];
  let fpsFrames = 0, fpsTime = 0, warm = DEGRADE.warmup;
  quality.sample = dt => {
    if (warm > 0) { warm -= dt; return; }
    fpsFrames++; fpsTime += dt;
    if (fpsTime < DEGRADE.interval) return;
    const fps = fpsFrames / fpsTime; fpsFrames = fpsTime = 0; quality.fps = fps;
    if (state.settings.shadows === 'auto' && fps < DEGRADE.minFps && quality.step < LADDER.length) {
      const [label, apply] = LADDER[quality.step++];
      apply(); quality.log.push(label);
      console.info(`[kalite] ${fps.toFixed(0)} fps — adım ${quality.step}: ${label}`);
    }
  };

  // ---------- camera ----------
  const focus = new THREE.Vector3(), sunOffset = new THREE.Vector3(...LIGHT.sunOffset);
  const lightRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), sunOffset).normalize();
  const lightUp = new THREE.Vector3().crossVectors(sunOffset, lightRight).normalize(), snapped = new THREE.Vector3();
  let distance = 1;
  function resize() {
    const w = root.clientWidth || window.innerWidth, h = root.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // portrait screens pull the camera back so the sides stay visible
    distance = w < h ? Math.min(CAMERA.portraitMax, Math.pow(h / w, CAMERA.portraitPow)) : h < 500 ? 0.9 : 1;
    camera.updateProjectionMatrix();
    hud?.resize(w, h);
  }
  function updateCamera(dt) {
    const lead = player.speed * CAMERA.lead;
    const k = 1 - Math.exp(-CAMERA.follow * dt);
    focus.x += (player.pos.x - Math.sin(player.yaw) * lead - focus.x) * k;
    focus.z += (player.pos.z - Math.cos(player.yaw) * lead - focus.z) * k;
    const z = controls.zoom * distance, s = fx.shake;
    camera.position.set(focus.x + (Math.random() - 0.5) * s, CAMERA.height * z + (Math.random() - 0.5) * s, focus.z + CAMERA.back * z);
    camera.lookAt(focus.x, 0.5, focus.z);
    scene.fog.near = LIGHT.fog[1] * Math.max(1, z); scene.fog.far = LIGHT.fog[2] * Math.max(1, z);
    // the small shadow box follows the player, snapped to texels so edges do not shimmer
    const texel = LIGHT.shadowBox / sun.shadow.mapSize.x;
    snapped.set(player.pos.x, 0, player.pos.z - 4);
    const u = snapped.dot(lightRight), v = snapped.dot(lightUp);
    snapped.addScaledVector(lightRight, Math.round(u / texel) * texel - u).addScaledVector(lightUp, Math.round(v / texel) * texel - v);
    sun.target.position.copy(snapped); sun.position.copy(snapped).add(sunOffset);
  }
  function snapCamera() { focus.set(player.pos.x, 0, player.pos.z); }

  // ---------- simulation ----------
  function step(dt) {
    state.time += dt;
    if (dead > 0 && (dead -= dt) <= 0) respawn();
    const move = controls.read();
    player.update(dt, move, world, fx, state.time);
    zones.update(dt, game);
    boss.update(dt, game);
    combat.updatePlayer(dt, player);
    combat.update(dt);
    economy.update(dt);
  }

  function status() {
    if (boss.state === 'dead' && Math.hypot(player.pos.x - boss.home.x, player.pos.z - boss.home.z) < boss.zoneRadius + 14)
      return `Krater sessiz — <b>${Math.ceil(boss.quiet)} s</b>`;
    const zone = zones.near(player.pos.x, player.pos.z);
    if (zone?.wipeTimer > 0) return `Bölge temizlendi — <b>${Math.ceil(zone.wipeTimer)} s</b>`;
    if (economy.parked) return player.hp < player.stats.maxHp ? 'Hangarda — <b>onarılıyor</b>' : 'Hangarda — <b>kasa güvende</b>';
    if (zone) return `${zone.name} — <b>${zone.members.filter(e => e.alive).length}/${zone.members.length}</b>`;
    return '';
  }
  const view = { camera, player, target: null, prompt: '', status: '', boss: null };
  function render(dt) {
    world.update(dt, state.time, player.pos, state.shopOpen);
    updateCamera(dt);
    camera.updateMatrixWorld();
    view.target = combat.target;
    view.prompt = !state.shopOpen && !state.paused && nearTerminal() ? 'Mağaza' : '';
    view.status = status();
    view.boss = boss.alive && (boss.state === 'aggro' || boss.state === 'return') ? boss : null;
    hud.update(dt, view);
    renderer.render(scene, camera);
  }

  let raf = 0, last = performance.now(), running = true;
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const real = (now - last) / 1000; last = now;
    const dt = Math.max(0, Math.min(LOOP.maxDt, real));
    const active = !state.paused && !state.shopOpen;
    if (active) { step(dt); fx.update(dt); }
    else if (state.shopOpen) state.time += dt;
    sfx.engine(player.speed / player.stats.speed, active && player.alive);
    render(dt);
    if (active && !document.hidden && real < 5) quality.sample(real); // only skips tab-switch gaps
  }

  const onBlur = () => { controls.clear(); if (!state.paused && !state.shopOpen) setPaused(true); audio.suspend(); state.persist(); };
  const onFocus = () => { last = performance.now(); audio.resume(); };
  const onVisibility = () => (document.hidden ? onBlur() : onFocus());
  window.addEventListener('resize', resize);
  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);
  document.addEventListener('visibilitychange', onVisibility);

  resize(); snapCamera(); applyShadowSetting();
  raf = requestAnimationFrame(frame);
  if (totalLevels(state.levels) === 0 && state.balance === 0) hud.toast('Robot avla, altını hangara getir, güçlen', 'amber');

  if (new URLSearchParams(location.search).has('debug')) {
    window.__game = Object.assign(game, {
      input: controls, audio, music, sfxSystem: sfx, quality, sun,
      /** advance the simulation without waiting for frames */
      tick(seconds, dt = 1 / 30) { for (let t = 0; t < seconds; t += dt) { step(dt); fx.update(dt); world.update(dt, state.time, player.pos, false); } },
      draw() { snapCamera(); render(1 / 60); },
    });
  }

  return function dispose() {
    running = false; cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('focus', onFocus);
    document.removeEventListener('visibilitychange', onVisibility);
    controls.dispose(); hud.dispose(); music.stop(); audio.close(); renderer.dispose(); root.remove();
  };
}
