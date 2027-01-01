// Interface root: builds the DOM, owns world-anchored overlays (reticle, health bars, numbers),
// top messages, prompt and death screen, and wires the workshop, menus and dash.
import * as THREE from 'three';
import { FX, PLAYER } from './config.js';
import { icon } from './icons.js';
import { createWriter, replay, roll } from './dom.js';
import { dashMarkup, createDash } from './dash.js';
import { shopMarkup, createShop } from './shop.js';
import { menuMarkup, createMenu } from './menu.js';
import { createGuide } from './guide.js';

const NAMES = { 'EN-D1': 'Testereli', 'EN-D2': 'Taramalı', 'EN-D3': 'Kaplumbağa', 'EN-D4': 'Roketçi' };
const TOAST_ICON = { success: 'check', danger: 'warn', amber: 'coin', '': 'clock' };
const TOAST_TIME = 2.8;

const markup = touch => `
  <div class="fk-vignette"></div><div class="fk-rush"></div><div class="fk-lowhp"></div><div class="fk-flash"></div>
  <div class="fk-layer"><div class="fk-reticle" hidden><i></i><i></i><i></i><i></i><span></span><div class="fk-mini"><b></b></div></div></div>
  <div class="fk-bank">${icon('coin')}<div><small>Kasa</small><b>0</b></div></div>
  <button class="fk-menu-btn" data-act="settings" aria-label="Mola ve ayarlar">${icon('pause')}</button>
  <div class="fk-top">
    <div class="fk-boss" hidden><div class="fk-boss-head"><span>${icon('warn')}Krater Muhafızı</span><b></b></div><div class="fk-boss-bar"><u></u><i></i></div></div>
    <div class="fk-zone" hidden>${Object.entries({ robot: 'robot', hangar: 'hangar', clock: 'clock', wrench: 'wrench', warn: 'warn' }).map(([k, n]) => icon(n, `z-${k}`)).join('')}<span></span><b></b><em></em></div>
    <div class="fk-toast" role="status" hidden><i></i><span></span></div>
  </div>
  <aside class="fk-guide" hidden><div class="fk-guide-step"></div><div><strong></strong><small></small></div></aside>
  ${dashMarkup(touch)}
  <button class="fk-prompt" data-act="interact" hidden>${touch ? '' : '<kbd>E</kbd>'}${icon('wrench')}<span></span></button>
  ${shopMarkup()}${menuMarkup(touch)}
  <div class="fk-dead" hidden>
    <div class="fk-dead-card">
      <h2>Tank imha edildi</h2>
      <div class="fk-loss"><div><small>Kaybolan yük</small><b class="lost"></b></div><div><small>Kasada güvende</small><b class="safe"></b></div></div>
      <p>Hangara dönüş <b></b></p>
      <div class="fk-count"><i></i></div>
    </div>
  </div>
  <div class="fk-fade"></div>`;

export function createHud(root, { state, touch, actions, zones, terminal }) {
  root.insertAdjacentHTML('beforeend', markup(touch));
  const $ = s => root.querySelector(s);
  const el = {
    layer: $('.fk-layer'), flash: $('.fk-flash'), fade: $('.fk-fade'),
    bank: $('.fk-bank'), balance: $('.fk-bank b'),
    boss: $('.fk-boss'), bossText: $('.fk-boss-head b'), bossBar: $('.fk-boss-bar i'), bossGhost: $('.fk-boss-bar u'),
    zone: $('.fk-zone'), zoneTitle: $('.fk-zone > span'), zoneNote: $('.fk-zone > b'), zonePips: $('.fk-zone > em'),
    toast: $('.fk-toast'), toastIcon: $('.fk-toast i'), toastText: $('.fk-toast span'),
    guide: $('.fk-guide'), guideStep: $('.fk-guide-step'), guideTitle: $('.fk-guide strong'), guideNote: $('.fk-guide small'),
    prompt: $('.fk-prompt'), promptText: $('.fk-prompt span'),
    dead: $('.fk-dead'), lost: $('.fk-loss .lost'), safe: $('.fk-loss .safe'), seconds: $('.fk-dead p b'), count: $('.fk-count i'),
    reticle: $('.fk-reticle'), reticleName: $('.fk-reticle span'), reticleHp: $('.fk-reticle .fk-mini b'),
  };
  const w = createWriter();

  const pool = (count, make) => Array.from({ length: count }, make);
  const nums = pool(FX.damageNumbers, () => {
    const d = document.createElement('div'); d.className = 'fk-num'; el.layer.appendChild(d);
    return { el: d, t: 9, age: 9, x: 0, y: 0, z: 0, live: false, key: null, total: 0 };
  });
  const bars = pool(FX.healthBars, () => {
    const d = document.createElement('div'); d.className = 'fk-mini fk-float'; d.innerHTML = '<b></b>'; d.hidden = true; el.layer.appendChild(d);
    return d;
  });
  const ticks = pool(4, () => {
    const d = document.createElement('div'); d.className = 'fk-hitmark'; d.innerHTML = '<i></i><i></i><i></i><i></i>'; el.layer.appendChild(d);
    return { el: d, t: 9, unit: null, live: false };
  });

  const dash = createDash(root, state);
  const shop = createShop(root, { state, touch });
  const menu = createMenu(root, { state, touch });
  const guide = createGuide({ state, zones, terminal });
  let numNext = 0, tickNext = 0, toastTime = 0, flash = 0, shown = state.balance;

  // ---------- world → screen ----------
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), a = { x: 0, y: 0 }, b = { x: 0, y: 0 };
  let W = 1, H = 1, camera = null;
  function project(x, y, z, out) {
    v.set(x, y, z).project(camera);
    out.x = (v.x * 0.5 + 0.5) * W; out.y = (-v.y * 0.5 + 0.5) * H;
    return v.z < 1;
  }
  function frameUnit(node, unit, scale) {
    const x = unit.pos.x, z = unit.pos.z, y = unit.isBoss ? 1.8 : 0.9;
    project(x, y, z, a);
    v2.setFromMatrixColumn(camera.matrixWorld, 0);
    project(x + v2.x * unit.radius, y + v2.y * unit.radius, z + v2.z * unit.radius, b);
    const half = Math.max(18, Math.hypot(b.x - a.x, b.y - a.y) * 1.25) * scale;
    node.style.transform = `translate(${Math.round(a.x - half)}px, ${Math.round(a.y - half)}px)`;
    node.style.width = node.style.height = `${Math.round(half * 2)}px`;
  }
  /** floating text; calls with the same key in quick succession add up into one number */
  function float(x, y, z, value, cls, key, format) {
    let n = key && nums.find(q => q.live && q.key === key && q.age < FX.numberMerge);
    if (!n) {
      n = nums[numNext]; numNext = (numNext + 1) % nums.length;
      n.total = 0; n.live = true; n.key = key;
      n.x = x + (Math.random() - 0.5) * 0.9; n.y = y; n.z = z + (Math.random() - 0.5) * 0.5;
      n.el.className = `fk-num ${cls}`;
    } else { n.x = x; n.z = z; }
    n.total += value; n.t = 0; n.age = 0;
    n.el.textContent = format(n.total);
  }
  /** small bars over every damaged robot (the current target already has one on its reticle) */
  function updateBars(units, target) {
    let used = 0;
    for (const u of units) {
      if (used >= bars.length) break;
      if (!u.alive || u.isBoss || u === target || u.hp >= u.maxHp) continue;
      if (!project(u.pos.x, 2.3, u.pos.z, a) || a.x < 0 || a.x > W || a.y < 0 || a.y > H) continue;
      const bar = bars[used++];
      w.show(bar, true);
      w.style(bar, 'transform', `translate(${Math.round(a.x - 20)}px, ${Math.round(a.y)}px)`);
      w.style(bar.firstElementChild, 'transform', `scaleX(${Math.max(0, u.hp / u.maxHp).toFixed(2)})`);
    }
    for (let i = used; i < bars.length; i++) w.show(bars[i], false);
  }

  // a held Enter would otherwise click the focused button again and again (and buy every level)
  const onKeyDown = e => { if (e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter') && e.target.closest?.('button')) e.preventDefault(); };
  let boughtAt = -1e9;
  const onClick = e => {
    const btn = e.target.closest('[data-act]');
    if (!btn || btn.disabled) return;
    if (btn.dataset.act === 'buy') { // [own] one purchase per tap, even when the tap bounces
      if (e.timeStamp - boughtAt < 250) return;
      boughtAt = e.timeStamp;
    }
    // a mouse click must not leave focus on a HUD button, or Space would press it again
    if (e.detail && !btn.closest('.fk-overlay')) btn.blur();
    actions[btn.dataset.act]?.(btn.dataset.id);
  };
  // browsers send `click` for the first finger only: with a thumb on a stick, pause and workshop were dead
  const onSecondFinger = e => {
    if (e.pointerType !== 'touch' || e.isPrimary) return;
    const btn = e.target.closest('.fk-menu-btn, .fk-prompt');
    if (!btn) return;
    const r = btn.getBoundingClientRect(); // a finger that slid off cancels, like a normal click
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) actions[btn.dataset.act]?.();
  };
  root.addEventListener('pointerup', onSecondFinger);
  const onInput = e => {
    const k = e.target.dataset.set;
    if (k) { actions.setting(k, +e.target.value); menu.sync(); }
  };
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('input', onInput);

  return {
    resize(width, height) { W = width; H = height; },
    openShop: () => shop.open(),
    closeShop: () => shop.close(),
    bought: id => shop.bought(id),
    renderPreview: dt => shop.render(dt),
    openMenu: () => menu.open(),
    closeMenu: () => menu.close(),
    syncMenu: () => menu.sync(),
    openBrief: () => menu.openBrief(),
    closeBrief: () => menu.closeBrief(),
    get briefing() { return menu.briefing; },
    hit(sx, sz, dmg) { dash.hit(sx, sz, dmg); },
    hurt() { flash = 0.75; },
    showDeath(lost) {
      toastTime = 0; el.toast.hidden = true;
      el.lost.innerHTML = `${icon('coin')}${lost}`;
      el.safe.innerHTML = `${icon('coin')}${state.balance}`;
      el.lost.parentElement.classList.toggle('none', !lost);
      el.dead.hidden = false;
    },
    hideDeath() { el.dead.hidden = true; el.fade.style.opacity = ''; replay(el.fade, 'go'); /* fade in from black at the hangar */ },
    /** fade in from black (first frame of a session) */
    reveal() { replay(el.fade, 'go'); },
    toast(text, kind = '') {
      el.toastText.textContent = text;
      el.toastIcon.innerHTML = icon(TOAST_ICON[kind] ?? 'clock');
      el.toast.className = `fk-toast ${kind}`;
      el.toast.hidden = false;
      replay(el.toast, 'in');
      toastTime = TOAST_TIME;
    },
    damage(unit, dmg) { float(unit.pos.x, unit.isBoss ? 4 : 2.2, unit.pos.z, dmg, unit.isBoss ? 'boss' : '', unit, n => String(Math.round(n))); },
    coin(x, z, gold) { float(x, 3, z, gold, 'gold', 'coin', n => `+${n}`); },
    alert(unit) { float(unit.pos.x, 2.6, unit.pos.z, 0, 'alert', `alert${unit.index}${unit.zone.name}`, () => '!'); },
    tick(unit) {
      let k = ticks.find(t => t.unit === unit);
      if (!k) { k = ticks[tickNext]; tickNext = (tickNext + 1) % ticks.length; }
      k.unit = unit; k.t = 0; k.live = true;
    },
    /** per frame */
    update(dt, view) {
      camera = view.camera;
      const { player, target, prompt, status, boss } = view;

      // the bank counter rolls up to the new total and pulses when gold arrives
      if (state.balance > shown && shown === Math.round(shown)) replay(el.bank, 'gain');
      shown = roll(shown, state.balance, dt);
      w.text(el.balance, String(Math.floor(shown)));

      const hint = guide.read(player.pos);
      // the armour alarm takes this corner on touch, and outranks the tutorial everywhere
      w.show(el.guide, hint && player.alive && !boss && player.hp >= player.stats.maxHp * 0.3);
      if (hint) {
        w.text(el.guideStep, `${hint.step}/3`);
        w.text(el.guideTitle, hint.title);
        w.text(el.guideNote, hint.note);
      }
      view.goal = !boss ? hint?.goal ?? null : null; // no tutorial arrow in the middle of a boss fight
      dash.update(dt, view);

      w.show(el.prompt, prompt); if (prompt) w.text(el.promptText, prompt);
      w.show(el.zone, status);
      if (status) {
        w.attr(el.zone, 'data-kind', status.kind);
        w.text(el.zoneTitle, status.title);
        w.text(el.zoneNote, status.note ?? '');
        w.html(el.zonePips, status.total ? Array.from({ length: status.total }, (_, i) => `<i class="${i < status.alive ? 'on' : ''}"></i>`).join('') : '');
      }
      w.show(el.boss, boss);
      if (boss) {
        w.text(el.bossText, `${Math.ceil(boss.hp)} / ${boss.maxHp}`);
        const share = `scaleX(${Math.max(0, boss.hp / boss.maxHp).toFixed(3)})`;
        w.style(el.bossBar, 'transform', share); w.style(el.bossGhost, 'transform', share); // the ghost trails by CSS
      }
      if (!el.dead.hidden) {
        w.text(el.seconds, `${Math.max(1, Math.ceil(view.respawn * PLAYER.deathDelay))} sn`);
        w.style(el.count, 'transform', `scaleX(${view.respawn.toFixed(2)})`);
        // dip to black before the jump home, so the cut never shows
        const left = view.respawn * PLAYER.deathDelay;
        el.fade.style.opacity = state.paused ? 0 : Math.max(0, Math.min(1, 1 - left / PLAYER.deathFade)).toFixed(2);
      }
      if (toastTime > 0) {
        if ((toastTime -= dt) <= 0) el.toast.hidden = true; // the exit fade is CSS, like every other plate
      }
      if (flash > 0 || el.flash.style.opacity > 0) { flash = Math.max(0, flash - dt * 2.2); el.flash.style.opacity = flash.toFixed(2); }

      const marked = target && target.pos; // robots and boss only
      w.show(el.reticle, marked);
      if (marked) {
        frameUnit(el.reticle, target, 1);
        w.text(el.reticleName, target.isBoss ? 'Muhafız' : NAMES[target.type] ?? '');
        w.style(el.reticleHp, 'transform', `scaleX(${Math.max(0, target.hp / target.maxHp).toFixed(2)})`);
      }
      for (const k of ticks) {
        if (!k.live) continue;
        k.t += dt;
        if (k.t > 0.14 || !k.unit.alive) { k.live = false; k.el.style.opacity = 0; continue; }
        k.el.style.opacity = 1; frameUnit(k.el, k.unit, 1.05);
      }
      updateBars(view.units, marked ? target : null);
      for (const n of nums) {
        if (!n.live) continue;
        n.t += dt; n.age += dt;
        if (n.t > 0.75) { n.live = false; n.el.style.opacity = 0; continue; }
        project(n.x, n.y + n.t * 2.2, n.z, a);
        const pop = 1 + Math.max(0, 1 - n.t / 0.14) * 0.45; // lands big, settles quickly
        n.el.style.transform = `translate(${Math.round(a.x)}px, ${Math.round(a.y)}px) translate(-50%, -50%) scale(${pop.toFixed(2)})`;
        n.el.style.opacity = Math.min(1, (0.75 - n.t) * 3);
      }
    },
    dispose() { shop.dispose(); root.removeEventListener('click', onClick); root.removeEventListener('keydown', onKeyDown); root.removeEventListener('input', onInput); root.removeEventListener('pointerup', onSecondFinger); },
  };
}
