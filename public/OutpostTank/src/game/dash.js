// Vehicle dash (speed dial, armour, cargo, reload, modules), incoming-fire arcs,
// off-screen pointer and the touch controls' markup.
import { UPGRADES, TANK } from './config.js';
import { MAX_LEVEL } from './upgrades.js';
import { icon } from './icons.js';
import { createWriter } from './dom.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const STATE = { idle: 'Rölanti', drive: 'İleri', reverse: 'Geri', pivot: 'Dönüş', brake: 'Fren', boost: 'Turbo', dead: 'İmha' };

const touchMarkup = () => `
  <div class="fk-zone-l"></div><div class="fk-zone-r"></div>
  <div class="fk-lever" aria-label="Gaz kolu"><span>İleri</span><div class="fk-knob"></div><span>Geri</span></div>
  <div class="fk-steer" aria-label="Direksiyon"><span>❮❮</span><div class="fk-knob"></div><span>❯❯</span></div>
  <button class="fk-pedal fk-btn-brake"><span>Fren</span></button>
  <button class="fk-pedal fk-btn-boost"><b></b><span>Turbo</span></button>`;

// both arcs sweep 270° and are normalised to a length of 100
const ARC_SPEED = 'M23.2 96.8A52 52 0 1 1 96.8 96.8';
const ARC_TURBO = 'M29.6 90.4A43 43 0 1 1 90.4 90.4';

export function dashMarkup(touch) {
  return `${touch ? touchMarkup() : ''}
    <div class="fk-incoming" aria-hidden="true"></div>
    <div class="fk-pointer" hidden><div class="fk-pointer-arrow"></div><span></span></div>
    <section class="fk-dash" aria-label="Araç durumu">
      <div class="fk-dial">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <path class="track" d="${ARC_SPEED}"/><path class="speed" d="${ARC_SPEED}" pathLength="100"/>
          <path class="track thin" d="${ARC_TURBO}"/><path class="turbo" d="${ARC_TURBO}" pathLength="100"/>
          <g class="mini" transform="translate(60 40) scale(.34) translate(-50 -50)">
            <g class="hull"><path class="trk" d="M22 14h14v72H22zM64 14h14v72H64z"/><path class="body" d="M36 22l8-8h12l8 8v58l-6 6H42l-6-6z"/></g>
            <g class="tur"><path class="gun" d="M50 50V4"/><path class="dome" d="M40 38h20l8 10v10l-8 10H40l-8-10V48z"/></g>
          </g>
        </svg>
        <div class="fk-speed"><b>0</b><small>km/sa</small></div>
        <em class="fk-gear">Rölanti</em>
        <i class="fk-turbo-tag">Turbo</i>
      </div>
      <div class="fk-plate fk-vitals">
        <div class="fk-row-head"><span>${icon('shield')}Zırh</span><b class="fk-hp"></b></div>
        <div class="fk-armor"><u></u><i></i></div>
        <div class="fk-row-head"><span>${icon('crate')}Yük<em class="fk-full">Dolu!</em></span><b class="fk-cargo-text"></b></div>
        <div class="fk-cargo"><i></i></div>
        <div class="fk-reload" title="Topun dolumu"><span>Top</span><div><i></i></div></div>
        <ul class="fk-modules">${UPGRADES.map(u => `<li data-mod="${u.id}" title="${u.name}">${icon(u.icon)}<i></i></li>`).join('')}</ul>
      </div>
    </section>
    <div class="fk-alarm" role="alert" hidden>${icon('warn')}<span>Zırh kritik — hangara dön</span></div>
    ${touch ? '' : `<div class="fk-keys"><span><kbd>W</kbd><kbd>S</kbd>gaz · geri</span><span><kbd>A</kbd><kbd>D</kbd>dön</span><span><kbd>Boşluk</kbd>fren</span><span><kbd>Shift</kbd>turbo</span><span><kbd>C</kbd>kamera</span><span><kbd>Esc</kbd>mola</span></div>`}`;
}

export function createDash(root, state) {
  const $ = s => root.querySelector(s);
  const el = {
    dash: $('.fk-dash'), hull: $('.fk-dial .hull'), tur: $('.fk-dial .tur'), speedArc: $('.fk-dial .speed'), turboArc: $('.fk-dial .turbo'),
    speed: $('.fk-speed b'), gear: $('.fk-gear'), dial: $('.fk-dial'),
    armor: $('.fk-armor i'), ghost: $('.fk-armor u'), hp: $('.fk-hp'), cargo: $('.fk-cargo i'), cargoText: $('.fk-cargo-text'),
    reload: $('.fk-reload i'), mods: [...root.querySelectorAll('[data-mod]')], alarm: $('.fk-alarm'),
    incoming: $('.fk-incoming'), keys: $('.fk-keys'), pointer: $('.fk-pointer'), arrow: $('.fk-pointer-arrow'), pointerText: $('.fk-pointer span'),
    boostBtn: $('.fk-btn-boost'), rush: $('.fk-rush'), danger: $('.fk-lowhp'),
  };
  const w = createWriter();
  const dirs = [];
  let ghost = 1, hold = 0, last = 1, driven = 0;

  return {
    hit(sx, sz, dmg) {
      if (sx === undefined) return;
      let m = dirs.find(d => d.t <= 0);
      if (!m) {
        if (dirs.length >= 4) m = dirs[0];
        else { const node = document.createElement('i'); el.incoming.appendChild(node); dirs.push(m = { node, t: 0 }); }
      }
      m.t = 0.9; m.x = sx; m.z = sz; m.w = Math.min(1.5, 0.7 + dmg / 25);
    },
    /** view = { player, camYaw, screen, home, goal } */
    update(dt, view) {
      const { player: p, camYaw, screen, home, goal } = view;
      const hp = Math.max(0, p.hp / p.stats.maxHp);
      if (hp < last - 0.001) hold = 0.5;
      last = hp;
      if (hp >= ghost) ghost = hp; else if ((hold -= dt) <= 0) ghost = Math.max(hp, ghost - dt * 0.7);
      w.style(el.armor, 'clip-path', `inset(0 ${((1 - hp) * 100).toFixed(1)}% 0 0)`);
      w.style(el.ghost, 'clip-path', `inset(0 ${((1 - ghost) * 100).toFixed(1)}% 0 0)`);
      w.text(el.hp, `${Math.ceil(p.hp)} / ${p.stats.maxHp}`);
      w.attr(el.dash, 'data-hp', hp < 0.25 ? 'crit' : hp < 0.5 ? 'low' : 'ok');
      w.show(el.alarm, p.alive && hp < 0.3);
      w.cls(el.danger, 'on', p.alive && hp < 0.3);

      // motion: gear label, speedometer, turbo reserve, speed streaks
      w.text(el.gear, STATE[p.alive ? p.state : 'dead']);
      w.text(el.speed, String(Math.round(Math.abs(p.speed) * 3.6)));
      const frac = clamp(Math.abs(p.speed) / (p.stats.speed * TANK.boostSpeed), 0, 1);
      w.style(el.speedArc, 'stroke-dashoffset', (100 - frac * 100).toFixed(0));
      w.style(el.turboArc, 'stroke-dashoffset', (100 - p.boost * 100).toFixed(0));
      const ready = p.boost > TANK.boostMin || p.boosting;
      w.cls(el.dial, 'boost', p.boosting);
      w.cls(el.dial, 'spent', !ready);
      w.cls(el.rush, 'on', p.alive && p.boosting);
      if (el.boostBtn) {
        w.style(el.boostBtn.firstElementChild, 'transform', `scaleY(${p.boost.toFixed(2)})`);
        w.cls(el.boostBtn, 'spent', !ready);
      }
      // schematic is drawn as seen on screen: "up" is the camera's forward
      const hullDeg = -((p.yaw - camYaw) * 180 / Math.PI), turDeg = hullDeg - p.turretRel * 180 / Math.PI;
      w.attr(el.hull, 'transform', `rotate(${hullDeg.toFixed(0)} 50 50)`);
      w.attr(el.tur, 'transform', `rotate(${turDeg.toFixed(0)} 50 50)`);

      const reload = 1 - clamp(p.cooldown / p.stats.interval, 0, 1);
      w.style(el.reload, 'transform', `scaleX(${reload.toFixed(2)})`);
      const full = state.cargo >= p.stats.cargo;
      w.style(el.cargo, 'transform', `scaleX(${Math.min(1, state.cargo / p.stats.cargo).toFixed(2)})`);
      w.text(el.cargoText, `${state.cargo} / ${p.stats.cargo}`);
      w.cls(el.dash, 'full', full);
      for (const m of el.mods) {
        const lv = state.levels[m.dataset.mod];
        w.style(m, '--lv', String(lv / MAX_LEVEL));
        w.cls(m, 'on', lv > 0);
        w.cls(m, 'max', lv >= MAX_LEVEL);
      }
      if (el.keys) {
        if (Math.abs(p.speed) > 2) driven += dt;
        w.cls(el.keys, 'faded', driven > 6);
      }

      // incoming fire: arcs around the tank pointing at the shooter
      const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
      const bearing = (x, z) => Math.atan2((x - p.pos.x) * rx + (z - p.pos.z) * rz, (x - p.pos.x) * fx + (z - p.pos.z) * fz);
      w.style(el.incoming, 'transform', `translate(${Math.round(screen.x)}px, ${Math.round(screen.y)}px)`);
      for (const d of dirs) {
        if (d.t > 0) d.t -= dt;
        w.style(d.node, 'opacity', clamp(d.t * 1.8, 0, 1).toFixed(2));
        if (d.t > 0) w.style(d.node, 'transform', `rotate(${bearing(d.x, d.z).toFixed(2)}rad) translateY(-92px) scaleX(${d.w.toFixed(2)})`);
      }

      // pointer: home when the hold is full or the armour is nearly gone, otherwise the current objective
      const urgent = full || hp < 0.3;
      const aim = urgent ? home : goal;
      const dist = aim ? Math.hypot(aim.x - p.pos.x, aim.z - p.pos.z) : 0;
      const show = p.alive && aim && dist > (urgent ? 9 : 14);
      w.show(el.pointer, show);
      if (show) {
        const a = bearing(aim.x, aim.z), R = Math.min(screen.w, screen.h) * 0.27;
        // kept on screen even when combat framing has pushed the tank toward an edge
        // on touch screens it also stays clear of the HUD above and the thumbs below
        const top = el.boostBtn ? (screen.w < screen.h ? 226 : 132) : 70;
        const bottom = el.boostBtn ? (screen.w < screen.h ? 300 : 158) : 60;
        const x = clamp(screen.x + Math.sin(a) * R, 60, screen.w - 60), y = clamp(screen.y - Math.cos(a) * R, top, screen.h - bottom);
        w.style(el.pointer, 'transform', `translate(${Math.round(x)}px, ${Math.round(y)}px)`);
        w.style(el.arrow, 'transform', `rotate(${a.toFixed(2)}rad)`);
        w.cls(el.pointer, 'urgent', urgent);
        w.text(el.pointerText, `${urgent ? 'Hangar' : goal.label} · ${Math.round(dist)} m`);
      }
    },
  };
}
