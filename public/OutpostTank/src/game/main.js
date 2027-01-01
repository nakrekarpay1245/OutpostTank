// Composition root: renderer, lights, camera, loop, degrade ladder and game events.
import * as THREE from 'three';
import { createTrails } from './trails.js';
import { LOOP, CAMERA, LIGHT, DEGRADE, PLAYER, ECONOMY, BOSS, AUDIO, ENEMIES, FX } from './config.js';
import { createState } from './state.js';
import { load, SAVE_KEY } from './save.js';
import { createInput, isTouchDevice } from './input.js';
import { createWorld } from './world.js';
import { createFx } from './fx.js';
import { createTank, wrap } from './tank.js';
import { createZones } from './zones.js';
import { createBoss } from './boss.js';
import { createCombat } from './combat.js';
import { createEconomy } from './economy.js';
import { createHud } from './hud.js';
import { createAudioCore, createSfx } from './sfx.js';
import { createMusic } from './music.js';
import { createDirector } from './director.js';
import { clock } from './dom.js';
import { statsFor, buy, totalLevels, affordable } from './upgrades.js';
import { LAYOUT } from '../map/layout.js';
import { createBatcher, mergeShadows, fitTextures, pixelsPerMetre, freeze, steadyPrograms } from './perf.js';

export function startGame(container) {
  const touch = isTouchDevice();
  const root = document.createElement('div');
  root.className = `fk${touch ? ' fk-touch' : ''}`;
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
  const trails = createTrails(scene);
  const player = createTank(scene, statsFor(state.levels), state.levels);
  const zones = createZones(scene);
  const boss = createBoss(scene, state);
  const audio = createAudioCore(state.settings, { lite: touch });
  const sfx = createSfx(audio);
  const music = createMusic(audio);
  let dead = 0, hitStop = 0, slow = 0, beat = 0, firstFit = false;

  const game = {
    state, player, world, fx, trails, zones, boss, scene, camera, renderer,
    units: [...zones.enemies, boss],
    sfx: (name, vol, pitch, delay) => sfx.play(name, vol, pitch, { delay }),
    haptic: ms => { if (touch && state.settings.haptics && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(ms); },
    sfxAt: (name, x, z, pitch) => sfx.at(name, x, z, 1, pitch),
  };
  const combat = game.combat = createCombat(scene, game);
  const economy = game.economy = createEconomy(scene, game);

  const terminal = LAYOUT.placements.find(p => p.id === 'ENV-TERM-01');
  const hud = createHud(root, {
    state, touch, zones: zones.zones, terminal,
    actions: {
      interact: () => interact(),
      closeShop: () => closeShop(),
      resume: () => { sfx.play('resume'); setPaused(false); },
      help: () => { sfx.play('click'); hud.openBrief(); },
      briefDone: () => { sfx.play('click'); endBriefing(); },
      settings: () => { if (state.shopOpen || hud.briefing) return; sfx.play('pause'); setPaused(true); },
      buy: id => {
        const before = player.stats.maxHp;
        if (!buy(state, id)) return;
        player.applyStats(statsFor(state.levels));
        player.applyLevels(state.levels);
        mergeShadows(player.root);
        player.stats.maxHp > before && (player.hv += 1.5);
        player.hp = Math.min(player.stats.maxHp, player.hp + player.stats.maxHp - before);
        boss.rescale();
        if (totalLevels(state.levels) === 1) firstFit = true;
        sfx.play('buy'); hud.bought(id);
        fx.upgrade(player.pos.x, player.pos.z); // seen as the workshop closes
      },
      mute: key => { state.settings[key] = !state.settings[key]; audio.apply(AUDIO.musicRatio); state.persist(); sfx.play('click'); hud.syncMenu(); },
      choose: id => {
        const [key, value] = id.split(':');
        if (key === 'haptics') { state.settings.haptics = value === 'true'; state.persist(); game.haptic(30); }
        else { state.settings[key] = value; state.persist(); if (key === 'shadows') applyShadowSetting(); }
        sfx.play('click'); hud.syncMenu();
      },
      setting: (key, value) => {
        state.settings[key] = value; state.persist();
        audio.apply(AUDIO.musicRatio);
      },
    },
  });
  game.toast = (t, k) => hud.toast(t, k);

  const controls = createInput(root, {
    touch,
    onInteract: () => interact(),
    onCamera: () => {
      state.settings.camera = state.settings.camera === 'follow' ? 'north' : 'follow'; state.persist();
      hud.syncMenu();
      hud.toast(state.settings.camera === 'follow' ? 'Kamera: araç takip' : 'Kamera: sabit (kuzey)');
    },
    onPause: code => {
      if (state.shopOpen) { if (code === 'Escape') closeShop(); }
      else if (hud.briefing) endBriefing();
      else { sfx.play(state.paused ? 'resume' : 'pause'); setPaused(!state.paused); }
    },
    onFirstGesture: () => {
      if (audio.unlock()) { audio.apply(AUDIO.musicRatio); sfx.init(); setTimeout(() => music.start(), 150); /* not inside the tap */ }
      else audio.resume();
    },
  });

  const director = createDirector({ game, sfx, music, root });

  // ---------- shop / pause ----------
  const nearTerminal = () => player.alive && Math.hypot(player.pos.x - terminal.x, player.pos.z - terminal.z) < ECONOMY.interactRange;
  function interact() {
    if (state.paused) return;
    if (state.shopOpen) { closeShop(); return; }
    if (!nearTerminal()) return;
    state.shopOpen = true; controls.clear(); player.stop(); sfx.play('shop_open'); hud.openShop();
  }
  function closeShop() {
    state.shopOpen = false; sfx.play('shop_close'); hud.closeShop();
    // the tutorial ends here: say so, and name what comes next
    if (firstFit) { firstFit = false; hud.toast('İlk parça takıldı · sıradaki hedef: Krater Muhafızı', 'success'); }
  }
  function setPaused(p) {
    state.paused = p; controls.clear(); sfx.engine(0, false);
    if (p) hud.openMenu(); else hud.closeMenu();
  }
  /** the first-run briefing holds the game until it is dismissed */
  function endBriefing() {
    if (!state.settings.briefed) intro = CAMERA.intro; // the opening shot, once: not when re-reading it from the pause menu
    state.settings.briefed = true; state.persist();
    hud.closeBrief(); setPaused(false);
  }

  // ---------- events ----------
  game.onPlayerHurt = (dmg, sx, sz) => {
    hud.hurt(); hud.hit(sx, sz, dmg); sfx.play('hurt', Math.min(1, 0.45 + dmg / 18)); fx.shake = Math.max(fx.shake, 0.22);
    player.jolt(dmg, sx, sz); game.haptic(Math.min(80, 20 + dmg * 3));
  };
  game.onPlayerDeath = () => {
    player.alive = false; dead = PLAYER.deathDelay;
    const lost = state.cargo; state.cargo = 0; state.persist();
    fx.explosion(player.pos.x, 1.2, player.pos.z, 1.8); fx.deathPop(player.pos.x, player.pos.z, 1.3); fx.playerDeath(player.pos.x, player.pos.z); sfx.play('bigExplosion'); sfx.play('death', 1, 1, { delay: 0.25 });
    player.die(); controls.clear();
    slow = FX.deathSlow;
    combat.clearEnemyFire();
    hud.showDeath(lost);
  };
  function respawn() {
    player.place(PLAYER.respawn); player.hp = player.stats.maxHp; player.alive = true; player.drop(); trails.lift('pl0'); trails.lift('pl1');
    slow = 0; hud.hideDeath(); snapCamera(); intro = CAMERA.respawnIntro;
    fx.respawn(player.pos.x, player.pos.z); sfx.play('respawn');
  }
  game.onUnitHit = (u, dmg) => { hud.damage(u, dmg); hud.tick(u); };
  game.onAlert = e => { hud.alert(e); game.sfxAt(`alert_${e.type.slice(3).toLowerCase()}`, e.pos.x, e.pos.z); };
  game.onUnitKilled = u => {
    if (u.isBoss) { u.die(game); hitStop = FX.bossHitStop; fx.shake = 0.5; game.haptic(60); return; }
    u.die(); zones.onKill(u);
    hitStop = FX.hitStop; fx.shake = Math.max(fx.shake, 0.14);
    fx.wreck(u.pos.x, u.pos.z, u.type === 'EN-D3' ? 1.4 : 1);
    fx.deathPop(u.pos.x, u.pos.z, u.type === 'EN-D3' ? 1.4 : 1); game.sfxAt('explosion', u.pos.x, u.pos.z, u.type === 'EN-D3' ? 0.82 : 1);
    fx.robotDeath(u.type, u.pos.x, u.pos.z); game.sfxAt(`die_${u.type.slice(3).toLowerCase()}`, u.pos.x, u.pos.z);
    economy.drop(u.pos.x, u.pos.z, ENEMIES[u.type].reward);
  };
  game.onBossDead = (x, z) => {
    economy.drop(x, z, BOSS.dropGold, BOSS.dropPieces, BOSS.coinLife);
    hud.toast(`Krater Muhafızı yok edildi · kasaya +${BOSS.bankedBonus}`, 'amber');
    slow = FX.bossSlow; game.haptic(80);
  };
  game.onCoin = n => hud.coin(player.pos.x, player.pos.z, n);
  world.onGate = gate => game.sfxAt('gate', gate.x, gate.z);

  // ---------- terminal hint: a pulsing ground ring while an upgrade is affordable ----------
  const hintRing = new THREE.Mesh(new THREE.RingGeometry(1.65, 1.95, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffc860', transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  hintRing.position.set(terminal.x, 0.13, terminal.z); hintRing.renderOrder = 14; hintRing.visible = false;
  scene.add(hintRing);
  function updateHint() {
    hintRing.visible = affordable(state);
    if (!hintRing.visible) return;
    const k = (state.time * 0.9) % 1;
    hintRing.scale.setScalar(0.85 + k * 0.5);
    hintRing.material.opacity = 0.85 * (1 - k);
  }

  // ---------- draw submission (perf.js): the same scene, far fewer draws ----------
  function optimize() {
    const map = world.root, part = name => map.getObjectByName(name);
    fitTextures(scene, pixelsPerMetre(baseRatio), [player.root]);
    const batcher = createBatcher(scene, camera, sun, renderer);
    for (const e of zones.enemies) batcher.add(e.root);
    for (const d of world.destructibles) batcher.add(d.obj);
    for (const c of world.colliders) if (c.kind === 'fence') batcher.add(c.obj);
    for (const side of player.view.sides) for (const wheel of side.wheels) batcher.add(wheel.node, { fixed: true });
    for (const mesh of part('MAP_scatter').children) batcher.addScatter(mesh);
    batcher.build();
    mergeShadows(map); mergeShadows(boss.root ?? scene); mergeShadows(player.root);
    for (const o of [part('MAP_ground'), part('MAP_decals'), ...map.children.filter(c => c.isMesh)]) freeze(o);
    steadyPrograms(scene);
  }
  optimize();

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
    // any choice starts from full resolution and particles; only 'auto' may step them down again
    quality.step = 0; quality.log.length = 0; fx.density = 1;
    if (quality.ratio !== baseRatio) setRatio(baseRatio);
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
  let distance = 1, stale = true;
  function resize() {
    const w = root.clientWidth || window.innerWidth, h = root.clientHeight || window.innerHeight;
    if (!w || !h) return; // hidden frame: a 0×0 size would make the camera matrix NaN
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // portrait screens pull the camera back so the sides stay visible
    distance = w < h ? Math.min(CAMERA.portraitMax, Math.pow(h / w, CAMERA.portraitPow)) : h < 500 ? 0.9 : 1;
    short = w > h && h < CAMERA.shortHeight;
    camera.updateProjectionMatrix();
    hud?.resize(w, h);
    stale = true;
  }
  let camYaw = 0, zoomOut = 0, leanX = 0, leanZ = 0, bossFrame = 0, deathZoom = 1, intro = CAMERA.intro, short = false, wheel = 1;
  /** the boss holds the view while it fights, and while it blows apart */
  const bossShowing = () => (boss.state === 'dying' || (boss.alive && boss.state === 'aggro'))
    && Math.hypot(boss.pos.x - player.pos.x, boss.pos.z - player.pos.z) < 45;
  const bossZoom = () => short ? CAMERA.shortBossZoom : CAMERA.bossZoom;

  /** how far the view should lean toward the robots that are fighting the player */
  function threatLean() {
    let x = 0, z = 0, n = 0;
    for (const e of zones.enemies) {
      if (!e.alive || (e.state !== 'chase' && e !== combat.target)) continue;
      const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z;
      if (dx * dx + dz * dz > 900) continue;
      x += dx; z += dz; n++;
    }
    const clampLen = (vx, vz, k, max) => { const len = Math.hypot(vx, vz) * k; const f = len > max ? max / len * k : k; return [vx * f, vz * f]; };
    const bx = boss.pos.x - player.pos.x, bz = boss.pos.z - player.pos.z;
    if (bossShowing()) return clampLen(bx, bz, short ? CAMERA.shortBossLean : CAMERA.bossLean, short ? CAMERA.shortBossMax : CAMERA.bossMax);
    // first sight: on the way in, the view drifts toward the sleeping guardian (never over a live fight)
    if (!n && boss.alive && boss.state === 'idle') {
      const near = Math.max(0, Math.min(1, (CAMERA.bossSight - Math.hypot(bx, bz)) / 12));
      if (near) return clampLen(bx, bz, CAMERA.bossSightLean * near, CAMERA.bossMax);
    }
    return n ? clampLen(x / n, z / n, CAMERA.threatLean, CAMERA.threatMax) : [0, 0];
  }
  const wantYaw = () => state.settings.camera === 'follow' ? player.yaw : 0;
  function updateCamera(dt) {
    // the camera swings round behind the hull with a lag, so steering feels like driving
    if (player.alive) camYaw = wrap(camYaw + wrap(wantYaw() - camYaw) * (1 - Math.exp(-CAMERA.yawFollow * dt)));
    const fx0 = -Math.sin(camYaw), fz0 = -Math.cos(camYaw);
    const ahead = state.settings.camera === 'follow' ? CAMERA.ahead : 0;
    const k = 1 - Math.exp(-CAMERA.follow * dt);
    focus.x += (player.pos.x + player.vx * CAMERA.lead + fx0 * ahead - focus.x) * k;
    focus.z += (player.pos.z + player.vz * CAMERA.lead + fz0 * ahead - focus.z) * k;
    zoomOut += (Math.min(1.5, Math.abs(player.speed) / player.stats.speed) * CAMERA.speedZoom - zoomOut) * (1 - Math.exp(-2 * dt));
    const ease = 1 - Math.exp(-CAMERA.threatEase * dt);
    const [tx, tz] = player.alive ? threatLean() : [0, 0];
    leanX += (tx - leanX) * ease; leanZ += (tz - leanZ) * ease;
    bossFrame += ((player.alive && bossShowing() ? bossZoom() : 0) - bossFrame) * ease;
    deathZoom += ((player.alive ? 1 : PLAYER.respawnZoom) - deathZoom) * (1 - Math.exp(-2.5 * dt));
    if (!state.paused) intro += (1 - intro) * (1 - Math.exp(-CAMERA.introEase * dt));
    wheel += (controls.zoom - wheel) * (1 - Math.exp(-CAMERA.zoomEase * dt)); // wheel steps glide
    const z = wheel * distance * (1 + zoomOut + bossFrame) * deathZoom * intro;
    // shake is a fast smooth wobble, and holds still while a menu is open
    const s = state.paused || state.shopOpen ? 0 : fx.shake * CAMERA.shake * 0.5, t = performance.now() / 1000;
    const sx = (Math.sin(t * 71) + Math.sin(t * 43)) * s * 0.5, sy = (Math.sin(t * 59 + 2) + Math.sin(t * 37)) * s * 0.5;
    const cx = focus.x + leanX + sx, cz = focus.z + leanZ + sy;
    camera.position.set(cx - fx0 * CAMERA.back * z, CAMERA.height * z, cz - fz0 * CAMERA.back * z);
    camera.lookAt(cx, 0.5, cz);
    scene.fog.near = LIGHT.fog[1] * Math.max(1, z); scene.fog.far = LIGHT.fog[2] * Math.max(1, z);
    // the small shadow box follows the player, snapped to texels so edges do not shimmer
    const texel = LIGHT.shadowBox / sun.shadow.mapSize.x;
    snapped.set(player.pos.x + fx0 * 4, 0, player.pos.z + fz0 * 4);
    const u = snapped.dot(lightRight), v = snapped.dot(lightUp);
    snapped.addScaledVector(lightRight, Math.round(u / texel) * texel - u).addScaledVector(lightUp, Math.round(v / texel) * texel - v);
    sun.target.position.copy(snapped); sun.position.copy(snapped).add(sunOffset);
  }
  function snapCamera() {
    wheel = controls?.zoom ?? 1; camYaw = wantYaw(); focus.set(player.pos.x, 0, player.pos.z);
    [leanX, leanZ] = player.alive ? threatLean() : [0, 0]; deathZoom = player.alive ? 1 : PLAYER.respawnZoom;
    bossFrame = bossShowing() ? bossZoom() : 0;
  }

  // ---------- simulation ----------
  function step(dt) {
    state.time += dt;
    if (dead > 0 && (dead -= dt) <= 0) respawn();
    player.update(dt, controls.read(), game);
    zones.update(dt, game);
    boss.update(dt, game);
    combat.updatePlayer(dt, player);
    combat.update(dt);
    economy.update(dt);
    trails.update(state.time);
    updateHint();
    fx.ambient(dt, player.pos.x, player.pos.z);
    // heartbeat while the armour is nearly gone
    if (player.alive && player.hp < player.stats.maxHp * PLAYER.lowHpBeat && !economy.parked) {
      if ((beat -= dt) <= 0) { beat = PLAYER.beatInterval; game.sfx('beat'); }
    } else beat = 0;
  }

  /** what the zone strip says: { kind (icon), title, note, alive/total (robot pips) } or null */
  function status() {
    if (boss.state === 'dead' && Math.hypot(player.pos.x - boss.home.x, player.pos.z - boss.home.z) < boss.zoneRadius + 14)
      return boss.waiting ? { kind: 'warn', title: 'Krater kıpırdanıyor', note: 'Geri çekil' } : { kind: 'clock', title: 'Krater sessiz', note: clock(boss.quiet) };
    if (boss.alive && boss.state === 'idle' && Math.hypot(player.pos.x - boss.pos.x, player.pos.z - boss.pos.z) < CAMERA.bossSight && !(zones.near(player.pos.x, player.pos.z)?.members.some(e => e.alive)))
      return { kind: 'warn', title: 'Krater', note: 'Muhafız uykuda' };
    const zone = zones.near(player.pos.x, player.pos.z);
    if (zone?.wipeTimer > 0 && zone.blocked) return { kind: 'warn', title: 'Kamp toparlanıyor', note: 'Geri çekil' };
    if (zone?.wipeTimer > 0) return { kind: 'clock', title: 'Bölge temizlendi', note: clock(zone.wipeTimer) };
    if (economy.parked) {
      if (player.hp < player.stats.maxHp) return { kind: 'hangar', title: 'Hangarda', note: 'Onarılıyor' };
      return affordable(state) ? { kind: 'wrench', title: 'Yükseltme hazır', note: 'Terminale git' } : { kind: 'hangar', title: 'Hangarda', note: 'Kasa güvende' };
    }
    if (zone) {
      const alive = zone.members.filter(e => e.alive).length;
      return { kind: 'robot', title: zone.name, note: `${alive}/${zone.members.length}`, alive, total: zone.members.length };
    }
    return null;
  }
  const view = { camera, player, camYaw: 0, screen: { x: 0, y: 0, w: 1, h: 1 }, home: PLAYER.respawn, target: null, prompt: '', status: null, goal: null, boss: null, units: game.units, respawn: 0 };
  const projected = new THREE.Vector3();
  /** worldDt is 0 while the game is held, so breakable respawn timers wait too */
  function render(dt, worldDt = dt) {
    world.update(worldDt, state.time, player.pos, state.shopOpen);
    updateCamera(dt);
    camera.updateMatrixWorld();
    projected.set(player.pos.x, 1.2, player.pos.z).project(camera);
    view.screen.w = root.clientWidth || window.innerWidth; view.screen.h = root.clientHeight || window.innerHeight;
    view.screen.x = (projected.x * 0.5 + 0.5) * view.screen.w; view.screen.y = (0.5 - projected.y * 0.5) * view.screen.h;
    view.camYaw = camYaw;
    view.respawn = Math.max(0, Math.min(1, dead / PLAYER.deathDelay));
    view.target = combat.target;
    view.prompt = !state.shopOpen && !state.paused && nearTerminal() ? 'Atölyeyi aç' : '';
    view.status = status();
    view.boss = boss.alive && (boss.state === 'aggro' || boss.state === 'return') ? boss : null;
    hud.update(dt, view);
    // the workshop covers the world: keep the last frame and leave the GPU to the turntable
    if (!state.shopOpen || stale) renderer.render(scene, camera);
    stale = false;
  }

  let raf = 0, last = performance.now(), running = true;
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const real = (now - last) / 1000; last = now;
    const dt = Math.max(0, Math.min(LOOP.maxDt, real));
    const active = !state.paused && !state.shopOpen;
    if (active) {
      const scale = hitStop > 0 ? FX.hitStopScale : slow > 0 ? FX.deathSlowScale : 1;
      hitStop -= dt; slow -= dt;
      step(dt * scale); fx.update(dt * scale);
    }
    else if (state.shopOpen) state.time += dt;
    const drive = controls.drive;
    sfx.engine(Math.abs(player.speed) / player.stats.speed, active && player.alive, Math.min(1, Math.abs(player.throttle) + Math.abs(player.yawRate) * 0.35 + (drive.brake ? 0 : 0.0)), player.boosting);
    sfx.listen(player.pos.x, player.pos.z, camYaw);
    director.update(dt, active);
    render(dt, active ? dt : 0);
    if (state.shopOpen) hud.renderPreview(dt || 1 / 60);
    if (active && !document.hidden && real < 5) quality.sample(real); // only skips tab-switch gaps
  }

  const onBlur = () => { controls.clear(); if (!state.paused && !state.shopOpen) setPaused(true); audio.suspend(); }; // no save here: every change already saves itself, and a stale tab must not overwrite a newer one
  const onFocus = () => { last = performance.now(); audio.resume(); };
  const onVisibility = () => (document.hidden ? onBlur() : onFocus());
  /** another tab of the game saved: adopt its progress, so this one never writes older gold or levels over it */
  const onStorage = e => {
    if (e.key !== SAVE_KEY || !e.newValue) return;
    const data = load(e.newValue);
    if (!data) return;
    const maxHp = player.stats.maxHp;
    state.balance = data.balance; state.bossKills = data.bossKills;
    Object.assign(state.levels, data.levels); Object.assign(state.settings, data.settings);
    player.applyStats(statsFor(state.levels)); player.applyLevels(state.levels); mergeShadows(player.root);
    if (player.alive) player.hp = Math.max(1, Math.min(player.stats.maxHp, player.hp + Math.max(0, player.stats.maxHp - maxHp)));
    boss.rescale(); audio.apply(AUDIO.musicRatio); applyShadowSetting(); hud.syncMenu();
    if (state.shopOpen) hud.openShop();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener('resize', resize);
  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);
  document.addEventListener('visibilitychange', onVisibility);

  resize(); snapCamera(); applyShadowSetting(); hud.reveal();
  renderer.compile(scene, camera); // every program now, not at the first sight of a fight
  raf = requestAnimationFrame(frame);
  // brand-new players get the briefing first
  if (!state.settings.briefed && totalLevels(state.levels) === 0 && state.balance === 0) { state.paused = true; hud.openBrief(); }

  if (new URLSearchParams(location.search).has('debug')) {
    window.__game = Object.assign(game, {
      input: controls, audio, music, sfxSystem: sfx, director, quality, sun,
      /** advance the simulation without waiting for frames */
      tick(seconds, dt = 1 / 30) { for (let t = 0; t < seconds; t += dt) { step(dt); fx.update(dt); world.update(dt, state.time, player.pos, false); sfx.listen(player.pos.x, player.pos.z, camYaw); director.update(dt, true); } },
      draw() { intro = 1; snapCamera(); render(1 / 60); if (state.shopOpen) hud.renderPreview(1 / 60); },
    });
  }

  return function dispose() {
    running = false; cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('focus', onFocus);
    document.removeEventListener('visibilitychange', onVisibility);
    controls.dispose(); director.dispose(); hud.dispose(); music.stop(); audio.close(); renderer.dispose(); root.remove();
  };
}
