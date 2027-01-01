// Workshop (upgrade terminal): turntable + detail of the selected part, and a 3×3 rack of the nine upgrades.
// Built once, then updated in place so focus and scroll never jump.
import { UPGRADES, TANK } from './config.js';
import { MAX_LEVEL, costOf, statsFor, effectText } from './upgrades.js';
import { PART_NAMES } from './tankkit.js';
import { createPreview } from './preview.js';
import { icon } from './icons.js';
import { replay, decimal, roll } from './dom.js';

const salvo = s => s.damage * s.barrelShare * (s.twin ? 2 : 1);

/** rows of [label, value(stats), unit] shown as "now → next" */
const ROWS = {
  hull: [['Azami zırh', s => s.maxHp, 'HP']],
  damage: [['Atış başı hasar', s => decimal(salvo(s)), '']],
  rate: [['Atış / saniye', s => decimal(1 / s.interval, 2), '']],
  barrels: [['Atış başı hasar', s => decimal(salvo(s)), ''], ['Namlu sayısı', s => (s.twin ? 2 : 1), '']],
  spread: [['Patlama yarıçapı', s => decimal(s.splash), 'm'], ['Yan mermi', s => s.sidePairs * 2, '']],
  range: [['Menzil', s => decimal(s.range), 'm']],
  speed: [['Azami sürat', s => Math.round(s.speed * 3.6), 'km/sa'], ['Turbo ile', s => Math.round(s.speed * TANK.boostSpeed * 3.6), 'km/sa']],
  cargo: [['Yük kapasitesi', s => s.cargo, 'altın']],
  magnet: [['Çekim alanı', s => decimal(s.magnet), 'm']],
};

export function shopMarkup() {
  return `<div class="fk-overlay fk-shop" hidden>
    <div class="fk-sheet fk-workshop" role="dialog" aria-modal="true" aria-label="Atölye">
      <header class="fk-sheet-head">
        <div><h2>Atölye</h2><p>Her seviye tankına yeni bir parça takar</p></div>
        <div class="fk-wallet" aria-label="Kasadaki altın">${icon('coin')}<b></b><small>Kasa</small></div>
        <button class="fk-x" data-act="closeShop" aria-label="Kapat">${icon('close')}</button>
      </header>
      <div class="fk-bay">
        <div class="fk-stage"><span class="fk-legend"><i></i>Sarı: takılacak parça</span><div class="fk-stamp" aria-live="polite">Takıldı!</div></div>
        <div class="fk-detail">
          <div class="fk-detail-title"><h3></h3><span></span></div>
          <div class="fk-pips"></div>
          <p class="fk-part"></p>
          <dl class="fk-stats"></dl>
          <button class="fk-cta fk-buy" data-act="buy"></button>
        </div>
      </div>
      <div class="fk-rack">${UPGRADES.map((u, i) => `
        <button class="fk-tile" data-pick="${u.id}">
          <span class="fk-tile-key">${i + 1}</span>${icon(u.icon)}<strong>${u.name}</strong>
          <span class="fk-pips">${'<i></i>'.repeat(MAX_LEVEL)}</span><span class="fk-price"></span>
        </button>`).join('')}
      </div>
    </div>
  </div>`;
}

export function createShop(root, { state, touch }) {
  const box = root.querySelector('.fk-shop');
  const $ = s => box.querySelector(s);
  const el = {
    wallet: $('.fk-wallet b'), walletBox: $('.fk-wallet'), name: $('.fk-detail h3'), level: $('.fk-detail-title span'), pips: $('.fk-detail .fk-pips'),
    part: $('.fk-part'), stats: $('.fk-stats'), buy: $('.fk-buy'), stage: $('.fk-stage'), stamp: $('.fk-stamp'),
    tiles: [...box.querySelectorAll('[data-pick]')],
  };
  const preview = createPreview();
  el.stage.prepend(preview.canvas);
  let selected = UPGRADES[0].id, wallet = 0;

  function render() {
    const u = UPGRADES.find(x => x.id === selected);
    const level = state.levels[u.id], cost = costOf(u.id, level), maxed = cost == null;
    el.wallet.textContent = Math.round(wallet);
    el.name.textContent = u.name;
    el.level.textContent = maxed ? `Seviye ${level} · azami` : `Seviye ${level} → ${level + 1}`;
    el.pips.innerHTML = Array.from({ length: MAX_LEVEL }, (_, i) => `<i class="${i < level ? 'on' : i === level ? 'next' : ''}"></i>`).join('');
    el.part.innerHTML = maxed ? `${icon('check')}<span>Tüm parçalar takılı</span>` : `${icon(u.icon)}<span>${PART_NAMES[u.id][level]}<small>${effectText(u.id, level)}</small></span>`;
    const now = statsFor(state.levels), next = maxed ? null : statsFor({ ...state.levels, [u.id]: level + 1 });
    el.stats.innerHTML = ROWS[u.id].map(([label, get, unit]) => {
      const a = get(now), b = next && get(next);
      return `<div><dt>${label}</dt><dd>${next && a !== b ? `<s>${a}</s><em>➜</em><b>${b}</b>` : `<b>${a}</b>`} <small>${unit}</small></dd></div>`;
    }).join('');
    const short = maxed ? 0 : cost - state.balance;
    el.buy.disabled = maxed || short > 0;
    el.buy.dataset.id = u.id;
    el.buy.innerHTML = maxed ? 'Tam donanım'
      : short > 0 ? `<span>${icon('coin')}${cost}</span><small>${short} altın eksik</small>`
        : `<span>Satın al ve tak</span><span class="fk-cta-price">${icon('coin')}${cost}</span>`;
    for (const tile of el.tiles) {
      const id = tile.dataset.pick, lv = state.levels[id], c = costOf(id, lv);
      tile.classList.toggle('sel', id === selected);
      tile.setAttribute('aria-pressed', String(id === selected));
      tile.classList.toggle('can', c != null && state.balance >= c);
      tile.classList.toggle('max', c == null);
      tile.querySelectorAll('.fk-pips i').forEach((p, i) => p.classList.toggle('on', i < lv));
      tile.querySelector('.fk-price').innerHTML = c == null ? 'Tamam' : `${icon('coin')}${c}`;
      tile.setAttribute('aria-label', `${UPGRADES.find(x => x.id === id).name}, seviye ${lv}/${MAX_LEVEL}, ${c == null ? 'azami' : `${c} altın`}`);
    }
    preview.show({ ...state.levels }, maxed ? null : { id: u.id, level: level + 1 });
  }

  const pick = id => { if (id !== selected) { selected = id; el.stamp.classList.remove('go'); render(); } };
  box.addEventListener('click', e => { const t = e.target.closest('[data-pick]'); if (t) pick(t.dataset.pick); });
  // keyboard players can jump straight to a part with 1-9
  const onKey = e => {
    if (touch || box.hidden) return;
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
    if (n && UPGRADES[n - 1]) pick(UPGRADES[n - 1].id);
  };
  window.addEventListener('keydown', onKey);

  return {
    open() {
      box.hidden = false;
      el.stamp.classList.remove('go');
      wallet = state.balance;
      render();
      if (!touch) el.tiles.find(t => t.dataset.pick === selected).focus({ preventScroll: true });
    },
    close() { box.hidden = true; document.activeElement?.blur(); },
    /** called after a successful purchase */
    bought(id) {
      selected = id;
      render();
      replay(el.stamp, 'go');
      replay(el.walletBox, 'spent');
      replay(el.tiles.find(t => t.dataset.pick === id), 'bought');
      // the button may have just become disabled: keep keyboard focus inside the dialog
      if (!touch && el.buy.disabled) el.tiles.find(t => t.dataset.pick === id).focus({ preventScroll: true });
    },
    render: dt => {
      if (wallet !== state.balance) { wallet = roll(wallet, state.balance, dt); el.wallet.textContent = Math.round(wallet); }
      preview.render(dt);
    },
    dispose() { window.removeEventListener('keydown', onKey); preview.dispose(); },
  };
}
