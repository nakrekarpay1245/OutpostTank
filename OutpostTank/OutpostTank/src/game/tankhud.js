// Vehicle instrument cluster, incoming-damage direction, hangar pointer and the touch controls' markup.
import { UPGRADES, TANK } from './config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const STATE = { idle: 'Rölanti', drive: 'İleri', reverse: 'Geri', pivot: 'Dönüş', brake: 'Fren', boost: 'Turbo', dead: 'İmha' };

export function tankHudMarkup(touch, icon) {
  const touchUi = !touch ? '' : `
    <div class="ot-zone-l ot-stickzone"></div><div class="ot-zone-r ot-stickzone"></div>
    <div class="ot-lever" aria-label="Gaz kolu"><span>İLERİ</span><div class="ot-knob"><i></i><i></i><i></i></div><span>GERİ</span></div>
    <div class="ot-steer" aria-label="Direksiyon"><span>◀</span><div class="ot-knob"><i></i><i></i><i></i></div><span>▶</span></div>
    <button class="ot-btn ot-btn-brake">FREN</button>
    <button class="ot-btn ot-btn-boost"><b></b><span>TURBO</span></button>`;
  const track = x => `<rect class="trk-bg" x="${x}" y="14" width="13" height="72" rx="6"/><path class="trk" d="M${x + 6.5} 19V81"/>`;
  return `${touchUi}
    <div class="ot-dir" aria-hidden="true"></div>
    <div class="ot-home" hidden><div class="ot-home-arrow"></div><span></span></div>
    <section class="ot-vehicle ot-panel" aria-label="Araç durumu">
      <header><strong>PL-01</strong><em class="ot-state">Rölanti</em></header>
      <div class="ot-schem">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <g class="hull">${track(22)}${track(65)}<path class="body" d="M37 20L43 15H57L63 20V80L58 85H42L37 80Z"/><path class="nose" d="M43 26L50 20L57 26"/></g>
          <g class="tur"><path class="gun" d="M50 50V8"/><path class="dome" d="M42 37H58L65 45V58L58 65H42L35 58V45Z"/></g>
        </svg>
        <div class="ot-speed"><b>0</b><small>km/sa</small></div>
      </div>
      <div class="ot-gauges">
        <div class="ot-armor" title="Zırh">${icon('shield')}<div class="ot-seg"><u></u><i></i></div><span></span></div>
        <div class="ot-g ot-reload" title="Topun dolumu"><label>Top</label><div class="ot-bar"><i></i></div></div>
        <div class="ot-g ot-turbo" title="Turbo"><label>Turbo</label><div class="ot-bar"><i></i></div></div>
        <div class="ot-g ot-cargo" title="Yük"><label>Yük</label><div class="ot-bar"><i></i></div><span></span></div>
      </div>
      <ul class="ot-modules">${UPGRADES.map(u => `<li data-mod="${u.id}" title="${u.name}">${icon(u.icon)}<b>0</b></li>`).join('')}</ul>
      <p class="ot-alarm" hidden>ZIRH KRİTİK — HANGARA DÖN</p>
    </section>
    ${touch ? '' : '<div class="ot-keys ot-panel"><span><kbd>W</kbd><kbd>S</kbd> gaz / geri</span><span><kbd>A</kbd><kbd>D</kbd> gövdeyi döndür</span><span><kbd>Boşluk</kbd> fren</span><span><kbd>Shift</kbd> turbo</span><span><kbd>C</kbd> kamera</span></div>'}`;
}

export function createTankHud(root, state) {
  const $ = s => root.querySelector(s);
  const el = {
    box: $('.ot-vehicle'), state: $('.ot-state'), hull: $('.ot-schem .hull'), tur: $('.ot-schem .tur'),
    trk: [...root.querySelectorAll('.ot-schem .trk')], speed: $('.ot-speed b'),
    armor: $('.ot-seg i'), ghost: $('.ot-seg u'), hp: $('.ot-armor span'),
    reload: $('.ot-reload i'), turbo: $('.ot-turbo i'), turboRow: $('.ot-turbo'), cargo: $('.ot-cargo i'), cargoText: $('.ot-cargo span'), cargoRow: $('.ot-cargo'),
    mods: [...root.querySelectorAll('[data-mod]')], alarm: $('.ot-alarm'), dir: $('.ot-dir'), keys: $('.ot-keys'),
    home: $('.ot-home'), homeArrow: $('.ot-home-arrow'), homeText: $('.ot-home span'), boostBtn: $('.ot-btn-boost'),
  };
  const cache = new Map();
  const put = (node, key, value, apply) => {
    const id = `${key}`;
    let c = cache.get(node); if (!c) cache.set(node, c = {});
    if (c[id] === value) return;
    c[id] = value; apply(node, value);
  };
  const text = (n, v) => put(n, 'text', v, x => { x.textContent = v; });
  const style = (n, k, v) => put(n, k, v, x => { x.style[k] = v; });
  const attr = (n, k, v) => put(n, k, v, x => { x.setAttribute(k, v); });
  const cls = (n, k, v) => put(n, k, v, x => { x.classList.toggle(k, v); });

  let ghost = 1, hold = 0, last = 1, dash = [0, 0], dirs = [], driven = 0;

  return {
    hit(sx, sz, dmg) {
      if (sx === undefined) return;
      let m = dirs.find(d => d.t <= 0);
      if (!m) {
        if (dirs.length >= 4) m = dirs[0];
        else { const node = document.createElement('i'); el.dir.appendChild(node); dirs.push(m = { node, t: 0 }); }
      }
      m.t = 0.9; m.x = sx; m.z = sz; m.w = Math.min(1.5, 0.7 + dmg / 25);
    },
    /** view = { player, camYaw, screen: {x, y}, home: {x, z} } */
    update(dt, view) {
      const { player: p, camYaw, screen, home } = view;
      const hp = Math.max(0, p.hp / p.stats.maxHp);
      if (hp < last - 0.001) hold = 0.5;
      last = hp;
      if (hp >= ghost) ghost = hp; else if ((hold -= dt) <= 0) ghost = Math.max(hp, ghost - dt * 0.7);
      style(el.armor, 'clipPath', `inset(0 ${((1 - hp) * 100).toFixed(1)}% 0 0)`);
      style(el.ghost, 'clipPath', `inset(0 ${((1 - ghost) * 100).toFixed(1)}% 0 0)`);
      text(el.hp, `${Math.ceil(p.hp)}`);
      el.box.dataset.hp = hp < 0.25 ? 'crit' : hp < 0.5 ? 'low' : 'ok';
      put(el.alarm, 'hidden', !(p.alive && hp < 0.3), (n, v) => { n.hidden = v; });
      text(el.state, STATE[p.alive ? p.state : 'dead']);
      cls(el.state, 'hot', p.state === 'boost');
      // schematic is drawn as seen on screen: "up" is the camera's forward
      const hullDeg = -((p.yaw - camYaw) * 180 / Math.PI), turDeg = hullDeg - p.turretRel * 180 / Math.PI;
      attr(el.hull, 'transform', `rotate(${hullDeg.toFixed(0)} 50 50)`);
      attr(el.tur, 'transform', `rotate(${turDeg.toFixed(0)} 50 50)`);
      [p.leftSpeed, p.rightSpeed].forEach((v, i) => {
        dash[i] = (dash[i] + v * dt * 9) % 100;
        attr(el.trk[i], 'stroke-dashoffset', dash[i].toFixed(0));
        cls(el.trk[i], 'moving', Math.abs(v) > 0.3);
      });
      text(el.speed, String(Math.round(Math.abs(p.speed) * 3.6)));
      const reload = 1 - Math.max(0, Math.min(1, p.cooldown / p.stats.interval));
      style(el.reload, 'transform', `scaleX(${reload.toFixed(2)})`);
      style(el.turbo, 'transform', `scaleX(${p.boost.toFixed(2)})`);
      const ready = p.boost > TANK.boostMin || p.boosting;
      cls(el.turboRow, 'empty', !ready);
      if (el.boostBtn) { style(el.boostBtn.firstElementChild, 'transform', `scaleY(${p.boost.toFixed(2)})`); cls(el.boostBtn, 'empty', !ready); }
      const full = state.cargo >= p.stats.cargo;
      style(el.cargo, 'transform', `scaleX(${Math.min(1, state.cargo / p.stats.cargo).toFixed(2)})`);
      text(el.cargoText, `${state.cargo}/${p.stats.cargo}`);
      cls(el.cargoRow, 'full', full);
      for (const m of el.mods) {
        const lv = state.levels[m.dataset.mod];
        text(m.lastElementChild, String(lv));
        cls(m, 'on', lv > 0); cls(m, 'max', lv >= 5);
      }
      if (el.keys) {
        if (Math.abs(p.speed) > 2) driven += dt;
        cls(el.keys, 'faded', driven > 6);
      }

      // incoming fire: wedges around the tank pointing at the shooter
      const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
      const bearing = (x, z) => Math.atan2((x - p.pos.x) * rx + (z - p.pos.z) * rz, (x - p.pos.x) * fx + (z - p.pos.z) * fz);
      style(el.dir, 'transform', `translate(${Math.round(screen.x)}px, ${Math.round(screen.y)}px)`);
      for (const d of dirs) {
        if (d.t > 0) d.t -= dt;
        style(d.node, 'opacity', Math.max(0, Math.min(1, d.t * 1.8)).toFixed(2));
        if (d.t > 0) style(d.node, 'transform', `rotate(${bearing(d.x, d.z).toFixed(2)}rad) translateY(-92px) scaleX(${d.w.toFixed(2)})`);
      }
      // pointer home when the hold is full or the armour is nearly gone
      const dist = Math.hypot(home.x - p.pos.x, home.z - p.pos.z);
      const show = p.alive && dist > 9 && (full || hp < 0.3);
      put(el.home, 'hidden', !show, (n, v) => { n.hidden = v; });
      if (show) {
        const a = bearing(home.x, home.z), R = Math.min(screen.w, screen.h) * 0.27;
        // kept on screen even when combat framing has pushed the tank toward an edge
        const x = clamp(screen.x + Math.sin(a) * R, 52, screen.w - 52), y = clamp(screen.y - Math.cos(a) * R, 24, screen.h - 44);
        style(el.home, 'transform', `translate(${Math.round(x)}px, ${Math.round(y)}px)`);
        style(el.homeArrow, 'transform', `rotate(${a.toFixed(2)}rad)`);
        text(el.homeText, `Hangar ${Math.round(dist)} m`);
      }
    },
  };
}
