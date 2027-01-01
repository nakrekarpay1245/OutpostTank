// DOM HUD: vitals, balance, prompt, status, marker, damage numbers, shop and settings.
import * as THREE from 'three';
import { UPGRADES, FX } from './config.js';
import { MAX_LEVEL, costOf, effectText } from './upgrades.js';
import { tankHudMarkup, createTankHud } from './tankhud.js';
import { createPreview } from './preview.js';
import { PART_NAMES } from './tankkit.js';

const PATHS = {
  shield: '<path d="M12 3l8 3v6c0 5-3.5 7.8-8 9-4.5-1.2-8-4-8-9V6z"/><path d="M12 15.5s-3.6-2.1-3.6-4.6a1.9 1.9 0 013.6-.9 1.9 1.9 0 013.6.9c0 2.5-3.6 4.6-3.6 4.6z"/>',
  bullet: '<path d="M9 21h6M9 18h6v-8c0-3.5-1.5-5.800-3-7-1.500 1.200-3 3.500-3 7z"/><path d="M9 11h6"/>',
  watch: '<circle cx="12" cy="14" r="7"/><path d="M12 14l3-3M10 3h4M12 3v4M18.500 7.500l1.500-1.500"/>',
  twin: '<path d="M7 3v11M17 3v11M5 6h4M15 6h4M4 14h16v4H4zM8 21h8"/>',
  cone: '<path d="M12 20L4 6M12 20l8-14M12 20V4"/><path d="M4 6c5-3.500 11-3.500 16 0"/>',
  cross: '<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>',
  tracks: '<rect x="2" y="8" width="20" height="9" rx="4.500"/><circle cx="7" cy="12.500" r="1.800"/><circle cx="12" cy="12.500" r="1.800"/><circle cx="17" cy="12.500" r="1.800"/>',
  crate: '<rect x="4" y="4" width="16" height="16" rx="1.500"/><path d="M4 8h16M4 16h16M8 8l8 8"/>',
  magnet: '<path d="M5 3h5v9a2 2 0 004 0V3h5v9a7 7 0 01-14 0zM5 7h5M14 7h5"/>',
  coin: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 9.500v5"/>',
  gear: '<path d="M10.3 3h3.4l.5 2.6 1.7 1 2.5-.9 1.7 3-2 1.7v2l2 1.7-1.7 3-2.5-.9-1.7 1-.5 2.6h-3.4l-.5-2.6-1.7-1-2.5.9-1.7-3 2-1.7v-2l-2-1.7 1.7-3 2.5.9 1.7-1z"/><circle cx="12" cy="11.4" r="3"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
};
export const icon = name => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${PATHS[name]}</svg>`;

export function createHud(root, { state, touch, actions }) {
  const brackets = '<i></i><i></i><i></i><i></i>';
  const bar = '<div class="ot-bar"><i></i></div>';
  root.insertAdjacentHTML('beforeend', `
    <div class="ot-vignette"></div><div class="ot-flash"></div><div class="ot-fade"></div>
    <div class="ot-layer"><div class="ot-marker" hidden>${brackets}${bar}</div></div>
    <div class="ot-balance ot-panel">${icon('coin')}<b data-k="balance">0</b><small>Hangar</small></div>
    <button class="ot-gear" data-act="settings" aria-label="Ayarlar">${icon('gear')}</button>
    <div class="ot-top">
      <div class="ot-boss ot-panel" hidden><div><span>BOSS</span><span data-k="bossHp"></span></div>${bar}</div>
      <div class="ot-status ot-panel" hidden></div>
      <div class="ot-toast ot-panel" hidden></div>
    </div>
    ${tankHudMarkup(touch, icon)}
    <button class="ot-prompt" data-act="interact" hidden><span class="ot-key">E</span><span class="ot-tap">${icon('crate')}</span><span data-k="prompt"></span></button>
    <div class="ot-dead" hidden><h2>Tank imha edildi</h2><p data-k="lost"></p><div class="ot-bar ot-countdown"><i></i></div></div>
    <div class="ot-overlay" data-o="shop" hidden></div>
    <div class="ot-overlay" data-o="menu" hidden></div>`);

  const $ = s => root.querySelector(s);
  const el = {
    balance: $('[data-k=balance]'), status: $('.ot-status'), toast: $('.ot-toast'),
    boss: $('.ot-boss'), bossBar: $('.ot-boss .ot-bar i'), bossText: $('[data-k=bossHp]'),
    prompt: $('.ot-prompt'), promptText: $('[data-k=prompt]'), dead: $('.ot-dead'), lost: $('[data-k=lost]'),
    fade: $('.ot-fade'), countdown: $('.ot-countdown i'), balanceBox: $('.ot-balance'), marker: $('.ot-marker'), markerHp: $('.ot-marker .ot-bar i'), flash: $('.ot-flash'), layer: $('.ot-layer'),
    shop: $('[data-o=shop]'), menu: $('[data-o=menu]'),
  };

  const nums = Array.from({ length: FX.damageNumbers }, () => {
    const d = document.createElement('div'); d.className = 'ot-num'; el.layer.appendChild(d);
    return { el: d, t: 9, age: 9, x: 0, y: 0, z: 0, live: false, key: null, total: 0 };
  });
  const bars = Array.from({ length: FX.healthBars }, () => {
    const d = document.createElement('div'); d.className = 'ot-hpbar'; d.innerHTML = '<i></i>'; d.hidden = true; el.layer.appendChild(d);
    return d;
  });
  const ticks = Array.from({ length: 4 }, () => {
    const d = document.createElement('div'); d.className = 'ot-tick'; d.innerHTML = brackets; el.layer.appendChild(d);
    return { el: d, t: 9, unit: null, live: false };
  });
  const tankHud = createTankHud(root, state);
  const preview = createPreview();
  let selected = null; // upgrade whose next level is shown on the turntable
  let numNext = 0, tickNext = 0, toastTime = 0, flash = 0, shown = state.balance;
  const cache = new Map();
  const set = (node, key, value) => { // only touch the DOM when something changed
    let c = cache.get(node); if (!c) cache.set(node, c = {});
    if (c[key] === value) return;
    c[key] = value;
    if (key === 'text') node.textContent = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key === 'hidden') node.hidden = value;
    else node.style[key] = value;
  };

  const v = new THREE.Vector3(), v2 = new THREE.Vector3();
  let W = 1, H = 1, camera = null;
  function project(x, y, z, out) {
    v.set(x, y, z).project(camera);
    out.x = (v.x * 0.5 + 0.5) * W; out.y = (-v.y * 0.5 + 0.5) * H;
    return v.z < 1;
  }
  const a = { x: 0, y: 0 }, b = { x: 0, y: 0 };
  function frameUnit(node, unit, scale) {
    const x = unit.pos ? unit.pos.x : unit.x, z = unit.pos ? unit.pos.z : unit.z, radius = unit.radius;
    project(x, unit.isBoss ? 1.8 : 0.9, z, a);
    v2.setFromMatrixColumn(camera.matrixWorld, 0);
    project(x + v2.x * radius, (unit.isBoss ? 1.8 : 0.9) + v2.y * radius, z + v2.z * radius, b);
    const half = Math.max(16, Math.hypot(b.x - a.x, b.y - a.y) * 1.25) * scale;
    node.style.transform = `translate(${Math.round(a.x - half)}px, ${Math.round(a.y - half)}px)`;
    node.style.width = node.style.height = `${Math.round(half * 2)}px`;
  }

  // ---------- shop ----------
  function showPreview() {
    const level = selected ? state.levels[selected] : 0;
    preview.show({ ...state.levels }, selected && level < MAX_LEVEL ? { id: selected, level: level + 1 } : null);
    const u = UPGRADES.find(x => x.id === selected);
    const cap = el.shop.querySelector('.ot-caption');
    if (cap) cap.innerHTML = !u ? '' : level < MAX_LEVEL
      ? `<span>${u.name} · Sv ${level + 1}</span><b>${PART_NAMES[u.id][level]}</b>`
      : `<span>${u.name}</span><b>Tam donanım</b>`;
    for (const c of el.shop.querySelectorAll('[data-card]')) c.classList.toggle('sel', c.dataset.card === selected);
  }
  function renderShop(flashId) {
    if (flashId) selected = flashId;
    selected ??= UPGRADES[0].id;
    const scroll = el.shop.scrollTop, list = el.shop.querySelector('.ot-cards')?.scrollTop || 0;
    el.shop.innerHTML = `<div class="ot-sheet ot-shop ot-panel" role="dialog" aria-label="Mağaza">
      <div class="ot-head"><div><h2>Atölye</h2><p>Her seviye tankına yeni parça ekler</p></div>
        <div class="ot-wallet">${icon('coin')}<span>${state.balance}</span></div>
        <button class="ot-close" data-act="closeShop" aria-label="Kapat">${icon('close')}</button></div>
      <div class="ot-shop-body">
      <figure class="ot-bay"><figcaption class="ot-caption"></figcaption><p><i></i>Sarı parçalar: sonraki seviye</p></figure>
      <div class="ot-cards">${UPGRADES.map(u => {
        const level = state.levels[u.id], cost = costOf(u.id, level);
        return `<div class="ot-card${flashId === u.id ? ' bought' : ''}" data-card="${u.id}" tabindex="0">${icon(u.icon)}
          <div><h3>${u.name}</h3><em>${effectText(u.id, level)}</em><small>${level < MAX_LEVEL ? `+ ${PART_NAMES[u.id][level]}` : 'Tüm parçalar takılı'}</small></div>
          <div class="ot-pips" aria-label="Seviye ${level}/${MAX_LEVEL}">${Array.from({ length: MAX_LEVEL }, (_, i) => `<i class="${i < level ? 'on' : ''}"></i>`).join('')}</div>
          <button class="ot-buy" data-act="buy" data-id="${u.id}" ${cost == null || state.balance < cost ? 'disabled' : ''}>${cost == null ? 'Tamam' : `${icon('coin')}${cost}`}</button></div>`;
      }).join('')}</div></div></div>`;
    el.shop.querySelector('.ot-bay').prepend(preview.canvas);
    el.shop.scrollTop = scroll; el.shop.querySelector('.ot-cards').scrollTop = list;
    showPreview();
  }
  /** floating text; calls with the same key in quick succession add up into one number */
  function float(x, y, z, value, color, key, format, cls = '') {
    let n = key && nums.find(q => q.live && q.key === key && q.age < FX.numberMerge);
    if (!n) {
      n = nums[numNext]; numNext = (numNext + 1) % nums.length;
      n.total = 0; n.live = true; n.key = key;
      n.x = x + (Math.random() - 0.5) * 0.9; n.y = y; n.z = z + (Math.random() - 0.5) * 0.5;
      n.el.className = `ot-num ${cls}`; n.el.style.color = color;
    } else { n.x = x; n.z = z; }
    n.total += value; n.t = 0; n.age = 0;
    n.el.textContent = format(n.total);
  }

  /** small bars over every damaged robot (the current target already has one on its marker) */
  function updateBars(units, target) {
    let used = 0;
    for (const u of units) {
      if (used >= bars.length) break;
      if (!u.alive || u.isBoss || u === target || u.hp >= u.maxHp) continue;
      if (!project(u.pos.x, 2.3, u.pos.z, a) || a.x < 0 || a.x > W || a.y < 0 || a.y > H) continue;
      const bar = bars[used++];
      set(bar, 'hidden', false);
      set(bar, 'transform', `translate(${Math.round(a.x - 20)}px, ${Math.round(a.y)}px)`);
      set(bar.firstElementChild, 'transform', `scaleX(${Math.max(0, u.hp / u.maxHp).toFixed(2)})`);
    }
    for (let i = used; i < bars.length; i++) set(bars[i], 'hidden', true);
  }

  const onPick = e => {
    const card = e.target.closest?.('[data-card]');
    if (!card || card.dataset.card === selected) return;
    selected = card.dataset.card; showPreview();
  };
  for (const t of ['pointerover', 'focusin', 'click']) el.shop.addEventListener(t, onPick);

  // ---------- settings / pause ----------
  function renderMenu() {
    const s = state.settings;
    const slider = (key, mute, label) => `<div class="ot-field"><label for="ot-${key}">${label}</label>
      <button class="ot-mute${s[mute] ? ' on' : ''}" data-act="mute" data-id="${mute}">${s[mute] ? 'Sessiz' : 'Açık'}</button>
      <input id="ot-${key}" type="range" min="0" max="1" step="0.05" value="${s[key]}" data-set="${key}"></div>`;
    el.menu.innerHTML = `<div class="ot-sheet narrow ot-panel" role="dialog" aria-label="Duraklatıldı">
      <div class="ot-head"><h2>Duraklatıldı</h2></div>
      ${slider('sfx', 'muteSfx', 'Ses efektleri')}${slider('music', 'muteMusic', 'Müzik')}
      <div class="ot-field"><label for="ot-shadows">Gölge kalitesi</label><select id="ot-shadows" data-set="shadows">
        ${[['auto', 'Otomatik'], ['high', 'Yüksek'], ['low', 'Düşük'], ['off', 'Kapalı']].map(([k, l]) => `<option value="${k}" ${s.shadows === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="ot-field"><label for="ot-camera">Kamera</label><select id="ot-camera" data-set="camera">
        ${[['follow', 'Araç takip'], ['north', 'Sabit (kuzey)']].map(([k, l]) => `<option value="${k}" ${s.camera === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      ${touch ? `<div class="ot-field"><span>Titreşim</span><button class="ot-mute${s.haptics ? '' : ' on'}" data-act="haptics">${s.haptics ? 'Açık' : 'Kapalı'}</button></div>` : ''}
      <button class="ot-main" data-act="resume">Devam et</button>
      <p class="ot-help ot-pc">W/S: gaz ve geri · A/D: gövdeyi döndür · Boşluk: fren · Shift: turbo · C: kamera · E: mağaza · Tekerlek: yakınlaştır · Esc: duraklat</p>
      <p class="ot-help ot-touch">Sol başparmak gaz kolu, sağ başparmak direksiyon. Nişan ve ateş otomatik.</p></div>`;
  }

  const onClick = e => {
    const btn = e.target.closest('[data-act]');
    if (btn && !btn.disabled) actions[btn.dataset.act]?.(btn.dataset.id);
  };
  const onInput = e => { const k = e.target.dataset.set; if (k) actions.setting(k, k === 'shadows' || k === 'camera' ? e.target.value : +e.target.value); };
  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);

  return {
    resize(w, h) { W = w; H = h; },
    openShop() { renderShop(); el.shop.hidden = false; },
    renderShop,
    closeShop() { el.shop.hidden = true; },
    hit(sx, sz, dmg) { tankHud.hit(sx, sz, dmg); },
    renderPreview(dt) { preview.render(dt); },
    openMenu() { renderMenu(); el.menu.hidden = false; },
    renderMenu,
    closeMenu() { el.menu.hidden = true; },
    showDeath(lost) { toastTime = 0; el.toast.hidden = true; el.lost.textContent = lost ? `Yükteki ${lost} altın kayboldu. Kasan güvende.` : 'Kasan güvende. Hangara dönülüyor.'; el.dead.hidden = false; },
    hideDeath() {
      el.dead.hidden = true;
      el.fade.classList.remove('go'); void el.fade.offsetWidth; el.fade.classList.add('go'); // fade in from black at the hangar
    },
    toast(text, kind = '') { el.toast.textContent = text; el.toast.className = `ot-toast ot-panel ${kind}`; el.toast.hidden = true; void el.toast.offsetWidth; el.toast.hidden = false; toastTime = 2.8; },
    hurt() { flash = 0.75; },
    damage(unit, dmg) { float(unit.pos.x, unit.isBoss ? 4 : 2.2, unit.pos.z, dmg, unit.isBoss ? '#f0b35a' : '#fff4df', unit, v => String(Math.round(v))); },
    coin(x, z, gold) { float(x, 3, z, gold, '#f0b35a', 'coin', v => `+${v}`); },
    alert(unit) { float(unit.pos.x, 2.6, unit.pos.z, 0, '#ff8a6a', `alert${unit.index}${unit.zone.name}`, () => '!', 'alert'); },
    tick(unit) {
      let k = ticks.find(t => t.unit === unit);
      if (!k) { k = ticks[tickNext]; tickNext = (tickNext + 1) % ticks.length; }
      k.unit = unit; k.t = 0; k.live = true;
    },
    /** per frame */
    update(dt, view) {
      camera = view.camera;
      const { player, target, prompt, status, boss } = view;
      // the hangar counter rolls up to the new total and pulses when gold arrives
      if (state.balance > shown && shown === Math.round(shown)) { el.balanceBox.classList.remove('gain'); void el.balanceBox.offsetWidth; el.balanceBox.classList.add('gain'); }
      shown = state.balance < shown ? state.balance : Math.min(state.balance, shown + Math.max(dt * 20, (state.balance - shown) * dt * 6));
      set(el.balance, 'text', String(Math.floor(shown)));
      set(el.countdown, 'transform', `scaleX(${view.respawn.toFixed(2)})`);
      tankHud.update(dt, view);
      set(el.prompt, 'hidden', !prompt); if (prompt) set(el.promptText, 'text', prompt);
      set(el.status, 'hidden', !status); if (status) set(el.status, 'html', status);
      set(el.boss, 'hidden', !boss);
      if (boss) { set(el.bossText, 'text', `${Math.ceil(boss.hp)} / ${boss.maxHp}`); set(el.bossBar, 'transform', `scaleX(${Math.max(0, boss.hp / boss.maxHp).toFixed(3)})`); }
      if (toastTime > 0) {
        if ((toastTime -= dt) <= 0) el.toast.hidden = true;
        set(el.toast, 'opacity', Math.min(1, Math.max(0, toastTime * 3.5)).toFixed(2));
      }
      if (flash > 0 || el.flash.style.opacity > 0) { flash = Math.max(0, flash - dt * 2.2); el.flash.style.opacity = flash.toFixed(2); }

      const marked = target && target.pos; // robots and boss only
      set(el.marker, 'hidden', !marked);
      if (marked) { frameUnit(el.marker, target, 1); set(el.markerHp, 'width', `${Math.max(0, target.hp / target.maxHp * 100).toFixed(0)}%`); }
      for (const k of ticks) {
        if (!k.live) continue;
        k.t += dt;
        if (k.t > 0.14 || !k.unit.alive) { k.live = false; k.el.style.opacity = 0; continue; }
        k.el.style.opacity = 1; frameUnit(k.el, k.unit, 1.18);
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
    dispose() { preview.dispose(); root.removeEventListener('click', onClick); root.removeEventListener('input', onInput); },
  };
}
