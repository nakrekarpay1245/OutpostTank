// Pause / settings panel and the first-run briefing.
import { icon } from './icons.js';

const SHADOWS = [['auto', 'Oto'], ['high', 'Yüksek'], ['low', 'Düşük'], ['off', 'Kapalı']];
const CAMERAS = [['follow', 'Araç takip'], ['north', 'Sabit (kuzey)']];

const slider = (key, mute, label) => `
  <div class="fk-field">
    <label for="fk-${key}">${label}</label>
    <button class="fk-mute" data-act="mute" data-id="${mute}" aria-label="${label}: sesi aç / kapat">${icon('sound', 'on')}${icon('mute', 'off')}</button>
    <input id="fk-${key}" type="range" min="0" max="1" step="0.05" data-set="${key}">
    <output></output>
  </div>`;

const segments = (key, label, options) => `
  <div class="fk-field">
    <span>${label}</span>
    <div class="fk-seg" role="group" aria-label="${label}">${options.map(([v, l]) => `<button data-act="choose" data-id="${key}:${v}">${l}</button>`).join('')}</div>
  </div>`;

const controlsHelp = touch => touch
  ? `<ul class="fk-controls touch">
      <li><b>Sol başparmak</b>Gaz kolu: yukarı ileri, aşağı geri</li>
      <li><b>Sağ başparmak</b>Direksiyon: sola, sağa kaydır</li>
      <li><b>Fren · Turbo</b>Basılı tut</li>
    </ul>`
  : `<ul class="fk-controls">
      <li><span><kbd>W</kbd><kbd>S</kbd></span>İleri / geri</li><li><span><kbd>A</kbd><kbd>D</kbd></span>Gövdeyi döndür</li>
      <li><span><kbd>Boşluk</kbd></span>Fren</li><li><span><kbd>Shift</kbd></span>Turbo</li>
      <li><span><kbd>E</kbd></span>Atölye</li><li><span><kbd>C</kbd></span>Kamera</li>
      <li><span><kbd>Tekerlek</kbd></span>Yakınlaştır</li><li><span><kbd>Esc</kbd><kbd>P</kbd></span>Mola</li>
    </ul>`;

export function menuMarkup(touch) {
  return `<div class="fk-overlay fk-menu" hidden>
    <div class="fk-sheet fk-pause" role="dialog" aria-modal="true" aria-label="Mola">
      <header class="fk-sheet-head">
        <div><h2>Mola</h2><p>Oyun duraklatıldı · ilerlemen kayıtlı</p></div>
        <button class="fk-x" data-act="resume" aria-label="Oyuna dön">${icon('close')}</button>
      </header>
      <div class="fk-settings">
        ${slider('sfx', 'muteSfx', 'Efektler')}
        ${slider('music', 'muteMusic', 'Müzik')}
        ${segments('shadows', 'Gölge kalitesi', SHADOWS)}
        ${segments('camera', 'Kamera', CAMERAS)}
        ${touch ? segments('haptics', 'Titreşim', [['true', 'Açık'], ['false', 'Kapalı']]) : ''}
      </div>
      <div class="fk-help">${controlsHelp(touch)}<p>Nişan ve ateş otomatik.</p></div>
      <footer>
        <button class="fk-ghost-btn" data-act="help">Nasıl oynanır?</button>
        <button class="fk-cta" data-act="resume">Devam et</button>
      </footer>
    </div>
  </div>
  <div class="fk-overlay fk-brief" hidden>
    <div class="fk-sheet fk-orders" role="dialog" aria-modal="true" aria-label="Görev emri">
      <header class="fk-sheet-head"><div><h2>Görev emri</h2><p>Karakol senin. Robotlardan temizle, tankını büyüt.</p></div></header>
      <ol>
        <li>${icon('robot')}<b>Avla</b><span>Robot kamplarına sür. Halkaya giren hedefe top kendisi ateş eder.</span></li>
        <li>${icon('hangar')}<b>Kasaya getir</b><span>Altını topla, hangarda dur. Ölürsen yalnızca yükteki altın gider.</span></li>
        <li>${icon('wrench')}<b>Güçlen</b><span>Hangar yanındaki terminalden parça tak. Sonra Krater Muhafızı’nı devir.</span></li>
      </ol>
      <div class="fk-help">${controlsHelp(touch)}</div>
      <footer><button class="fk-cta" data-act="briefDone">Yola çık</button></footer>
    </div>
  </div>`;
}

export function createMenu(root, { state, touch }) {
  const menu = root.querySelector('.fk-menu'), brief = root.querySelector('.fk-brief');

  function sync() {
    const s = state.settings;
    for (const input of menu.querySelectorAll('input[data-set]')) {
      const key = input.dataset.set, muted = s[key === 'sfx' ? 'muteSfx' : 'muteMusic'];
      input.value = s[key];
      input.style.setProperty('--fill', `${Math.round(s[key] * 100)}%`);
      input.nextElementSibling.textContent = muted ? 'Sessiz' : `%${Math.round(s[key] * 100)}`;
      input.parentElement.classList.toggle('muted', !!muted);
    }
    for (const b of menu.querySelectorAll('.fk-mute')) b.setAttribute('aria-pressed', String(!!s[b.dataset.id]));
    for (const b of menu.querySelectorAll('[data-act=choose]')) {
      const [key, value] = b.dataset.id.split(':');
      b.setAttribute('aria-pressed', String(String(s[key]) === value));
    }
  }
  const focus = (box, sel) => { if (!touch) box.querySelector(sel).focus({ preventScroll: true }); };

  return {
    sync,
    open() { sync(); menu.hidden = false; menu.scrollTop = 0; focus(menu, 'footer .fk-cta'); },
    close() { menu.hidden = true; document.activeElement?.blur(); },
    openBrief() { menu.hidden = true; brief.hidden = false; brief.scrollTop = 0; focus(brief, '.fk-cta'); },
    closeBrief() { brief.hidden = true; document.activeElement?.blur(); },
    get briefing() { return !brief.hidden; },
  };
}
