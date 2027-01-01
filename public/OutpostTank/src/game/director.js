// Audio/FX director. It only READS the game: robot and boss timers, tank state, coins, zones.
// From that it drives ambience, voices, loop layers, telegraphs, damage states and the music's mood,
// so gameplay code needs no extra hooks for any of them. Nothing here may change gameplay state.
import { LAYOUT } from '../map/layout.js';
import { BOSS, PLAYER } from './config.js';

const rand = (a, b) => a + Math.random() * (b - a);
const clamp01 = v => Math.max(0, Math.min(1, v));
const spot = id => LAYOUT.placements.find(p => p.id === id);
const HANGAR = spot('ENV-HANGAR-01'), TERMINAL = spot('ENV-TERM-01'), RADAR = spot('ENV-RADAR-01');
const CHIRP_PITCH = { 'EN-D1': 1.35, 'EN-D2': 1, 'EN-D3': 0.55, 'EN-D4': 0.78 };

export function createDirector({ game, sfx, music, root }) {
  const { state, player, zones, boss, fx, combat, economy } = game;
  const units = new Map(zones.enemies.map(e => [e, { rise: 0, step: 0 }]));
  const wiped = new Map(zones.zones.map(z => [z, false]));
  const timers = { gust: 2, creak: 9, bird: 14, chirp: 2, radar: 4, terminal: 3, glint: 0, crackle: 0, hurtSmoke: 0, repair: 0, skid: 0, trail: 0 };
  const was = { boost: false, boostFull: true, braking: false, cannon: false, volley: false, state: boss.state, rise: 0, salvo: boss.salvo, coins: 0, turret: 0, hp: player.hp };
  let heat = 0, calm = 0;

  const due = (key, dt, min, max) => {
    if ((timers[key] -= dt) > 0) return false;
    timers[key] = rand(min, max);
    return true;
  };
  const dist = (x, z) => Math.hypot(player.pos.x - x, player.pos.z - z);
  const near = (p, reach) => clamp01(1 - dist(p.x, p.z) / reach);

  // ---------- interface sounds the HUD does not raise itself ----------
  const onClick = e => { if (e.target.closest?.('[data-pick]')) sfx.play('select'); };
  const onInput = e => { if (e.target.dataset?.set) sfx.play('tick', 1, 0.7 + Number(e.target.value) * 0.8); };
  const onKey = e => { if (state.shopOpen && /^(Digit|Numpad)[1-9]$/.test(e.code) && !e.repeat) sfx.play('select'); };
  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  window.addEventListener('keydown', onKey);

  function ambience(dt, active) {
    // wind never stops; it leans a little stronger away from the walls
    const o = LAYOUT.outpost, p = player.pos;
    const outside = Math.max(0, Math.abs(p.x) - o.maxX, Math.abs(p.z) - o.maxZ);
    const quiet = active ? 1 : 0.5;
    sfx.loop('wind', (0.085 + clamp01(outside / 50) * 0.05) * quiet, 1);
    const hangar = near(HANGAR, 20), term = near(TERMINAL, 12);
    sfx.loop('hum', (hangar * hangar * 0.07 + term * term * 0.04) * quiet, 1);
    if (!active) return;
    if (due('gust', dt, 5, 13)) sfx.play('gust', rand(0.5, 1), rand(0.85, 1.15), { pan: rand(-0.7, 0.7) });
    if (due('creak', dt, 11, 28)) sfx.play('creak', rand(0.5, 1), rand(0.8, 1.2), { pan: rand(-0.8, 0.8) });
    if (due('bird', dt, 22, 55) && heat < 0.2) sfx.play('bird', rand(0.5, 1), 1, { pan: rand(-0.9, 0.9), lp: 5000 });
    if (due('radar', dt, 5, 6) && near(RADAR, 32) > 0) sfx.at('radar', RADAR.x, RADAR.z, 1, 1, 32);
    if (due('terminal', dt, 2.5, 7) && term > 0) sfx.at('terminal', TERMINAL.x, TERMINAL.z, 1, 1, 14);
  }

  const chirpers = [];
  function robots(dt, active) {
    let saw = null, sawD = 24, threats = 0;
    const idle = chirpers; idle.length = 0;
    units.forEach((m, e) => { // forEach: no [key, value] pair allocated per robot per frame
      const d = e.alive ? dist(e.pos.x, e.pos.z) : Infinity;
      if (active && e.alive) {
        // digging out after a respawn
        if (e.rise > 0 && m.rise <= 0 && d < 50) { fx.emerge(e.pos.x, e.pos.z, e.type === 'EN-D3' ? 1.4 : 1); sfx.at('emerge', e.pos.x, e.pos.z); }
        // the turtle stamps
        if (e.type === 'EN-D3') {
          const step = Math.floor(e.phase / Math.PI);
          if (step !== m.step) {
            m.step = step;
            if (d < 34 && e.rise <= 0) { sfx.at('step_d3', e.pos.x, e.pos.z, 1, 1, 34); fx.dust(e.pos.x, e.pos.z, 0.6); }
          }
        }
        // a badly hurt robot smokes and arcs, so you can see who is nearly done
        if (e.hp < e.maxHp * 0.4 && d < 40) {
          if (Math.random() < dt * 5 * fx.density) fx.smoke(e.pos.x + rand(-0.4, 0.4), 1.3, e.pos.z + rand(-0.4, 0.4), 0.45, fx.colors.soot, 0.8, 0.5);
          if (Math.random() < dt * 1.6 * fx.density) fx.crackle(e.pos.x + rand(-0.5, 0.5), rand(0.7, 1.4), e.pos.z + rand(-0.5, 0.5));
        }
        if (e.state === 'chase') {
          if (d < 30) threats++;
          if (e.type === 'EN-D1' && d < sawD && e.rise <= 0) { saw = e; sawD = d; }
        } else if (d < 30 && e.rise <= 0) idle.push(e);
      }
      m.rise = e.alive ? e.rise : 0;
    });
    if (saw) {
      const p = sfx.place(saw.pos.x, saw.pos.z, 24);
      sfx.loop('saw_spin', p.vol * 0.11, sawD < 4 ? 1.25 : 1, p.pan);
    } else sfx.loop('saw_spin', 0);
    // zone murmur: idle machines talking to themselves
    if (active && due('chirp', dt, 0.9, 3.4) && idle.length) {
      const e = idle[(Math.random() * idle.length) | 0];
      sfx.at('chirp', e.pos.x, e.pos.z, rand(0.5, 1), CHIRP_PITCH[e.type], 34);
    }
    for (const [zone, done] of wiped) {
      const now = zone.wipeTimer > 0;
      if (now && !done && dist(zone.x, zone.z) < 45) { // the camp falls: chime, ring, then its name a beat later
        sfx.play('zone_clear', 1, 1, { delay: 0.45 });
        fx.later(0.45, () => { fx.pulse(zone.x, zone.z, 8, fx.colors.gold, 1, 0.45); game.toast(`${zone.name} temizlendi`, 'success'); });
      }
      wiped.set(zone, now);
    }
    return threats;
  }

  function guardian(dt, active) {
    const x = boss.pos.x, z = boss.pos.z, d = dist(x, z), alive = boss.alive;
    const p = sfx.place(x, z, 58);
    const aggro = alive && boss.state === 'aggro';
    sfx.loop('boss', active && alive && d < 55 ? p.vol * (aggro ? 0.24 : 0.13) : 0, aggro ? 1.12 : 0.85, p.pan, Math.max(350, 2200 - d * 30));
    if (!active) return;

    if (alive && boss.rise > 0 && was.rise <= 0) { fx.emerge(x, z, 3.2); sfx.at('emerge', x, z, 1, 0.55, 70); sfx.play('boss_wake', clamp01(1.4 - d / 60)); }
    was.rise = alive ? boss.rise : 0;
    if (aggro && was.state === 'idle') { // it wakes: ring, ground shudder and a second, wider ring
      fx.pulse(x, z, 12, fx.colors.red, 1, 0.9); fx.later(0.22, () => fx.pulse(x, z, 17, fx.colors.red, 1, 0.5));
      if (d < 45) { fx.shake = Math.max(fx.shake, 0.4); game.haptic(70); }
    }
    // the salvo grows: say it with more than a toast
    if (alive && boss.salvo > was.salvo) { fx.pulse(x, z, 10, fx.colors.red, 0.8, 1); sfx.play('boss_wake', 0.6, 1.35); }
    was.salvo = boss.salvo;

    // heavy footfalls from the tracks
    if (alive && boss.rise <= 0 && boss.trackDist !== undefined) {
      const moving = was.bx !== undefined && Math.hypot(x - was.bx, z - was.bz) > dt * 0.5;
      if (moving && d < 45 && (timers.bossStep = (timers.bossStep ?? 0) - dt) <= 0) {
        timers.bossStep = 0.55;
        sfx.at('step_boss', x, z, 1, 1, 45);
        if (d < 20) fx.shake = Math.max(fx.shake, 0.07);
      }
    }
    was.bx = x; was.bz = z;

    // ---------- telegraphs ----------
    const yaw = boss.yaw + boss.turretRel, fxd = -Math.sin(yaw), fzd = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const cannon = aggro && boss.rise <= 0 && boss.cannonTimer > 0 && boss.cannonTimer < 0.55 && d <= BOSS.range;
    if (cannon) {
      if (!was.cannon) sfx.at('boss_charge', x, z, 1, 1, 60);
      const k = 1 - boss.cannonTimer / 0.55;
      for (const s of [-0.5, 0.5]) fx.charge(x + fxd * 3.4 + rx * s, 2.7, z + fzd * 3.4 + rz * s, k * 0.8, fx.colors.red);
    }
    was.cannon = cannon;
    const volley = aggro && boss.rise <= 0 && boss.volleyTimer > 0 && boss.volleyTimer < 0.9;
    if (volley) {
      if (!was.volley) { sfx.at('charge_rocket', x, z, 1, 0.75, 60); fx.pulse(x, z, 5.5, fx.colors.red, 0.9, 0.9); }
      fx.charge(x - fxd * 1.2, 4, z - fzd * 1.2, 1 - boss.volleyTimer / 0.9, fx.colors.red);
    }
    was.volley = volley;

    // damage states
    if (alive && boss.hp < boss.maxHp * 0.6 && d < 55) {
      const bad = boss.hp < boss.maxHp * 0.3;
      if (Math.random() < dt * (bad ? 11 : 5) * fx.density) fx.smoke(x + rand(-1.6, 1.6), 2.8, z + rand(-1.6, 1.6), 1, fx.colors.soot, 1.2, 0.5);
      if (bad && Math.random() < dt * 3 * fx.density) fx.crackle(x + rand(-2, 2), rand(1.5, 3), z + rand(-2, 2));
    }
    if (boss.state === 'dying' && Math.random() < dt * 20 * fx.density) fx.spray(x + rand(-2, 2), rand(1, 3), z + rand(-2, 2), 8, 11, { life: 0.6 });
    if (boss.state === 'dead' && was.state === 'dying') sfx.play('victory', 1, 1, { delay: 0.9 });
    was.state = boss.state;
  }

  function tank(dt, active) {
    const alive = player.alive, speed = Math.abs(player.speed);
    const fwdX = -Math.sin(player.yaw), fwdZ = -Math.cos(player.yaw), rgtX = Math.cos(player.yaw), rgtZ = -Math.sin(player.yaw);
    const at = (side, back) => [player.pos.x + rgtX * side - fwdX * back, player.pos.z + rgtZ * side - fwdZ * back];

    // turret motor
    const turn = active && dt > 0 ? Math.abs(Math.atan2(Math.sin(player.turretRel - was.turret), Math.cos(player.turretRel - was.turret))) / dt : 0;
    was.turret = player.turretRel;
    sfx.loop('servo', alive && turn > 0.6 ? Math.min(1, turn / 5) * 0.045 : 0, 0.75 + Math.min(1, turn / 7) * 0.6);

    // locked tracks
    const braking = active && alive && player.braking && speed > 2.5;
    const sliding = active && alive && (braking || player.slip > 2.2);
    if (braking && !was.braking) sfx.play('brake', clamp01(speed / 7));
    was.braking = braking;
    sfx.loop('skid', sliding ? Math.min(1, (speed + player.slip) / 10) * 0.13 : 0, 0.8 + speed * 0.03);
    if (sliding && (timers.skid -= dt) <= 0) {
      timers.skid = 0.035 / fx.density;
      const dir = Math.sign(player.speed) || 1;
      for (const s of [-1.2, 1.2]) { const [x, z] = at(s, 1.4 * dir); fx.skid(x, z, fwdX * dir, fwdZ * dir); }
    }

    // turbo
    const boost = alive && player.boosting;
    if (active) {
      if (was.boost && !boost && alive) sfx.play('turbo_end');
      if (boost && (timers.trail -= dt) <= 0) {
        timers.trail = 0.025 / fx.density;
        for (const s of [-0.7, 0.7]) { const [x, z] = at(s, 2.3); fx.exhaust(x, 1.25, z, -fwdX, -fwdZ); }
      }
      const full = player.boost >= 1;
      if (full && !was.boostFull && alive) { sfx.play('turbo_ready'); fx.pulse(player.pos.x, player.pos.z, 2.6, fx.colors.teal, 0.4, 0.6); }
      was.boostFull = full;
    }
    was.boost = boost;

    if (!active) { sfx.loop('fire', 0); return; }
    // damage: arcing hull, crackling fire
    const share = player.hp / player.stats.maxHp;
    if (alive && share < 0.4 && due('crackle', dt, 0.25 + share, 0.7 + share * 2)) fx.crackle(player.pos.x + rand(-1.1, 1.1), rand(1.3, 2.1), player.pos.z + rand(-1.3, 1.3));
    sfx.loop('fire', !alive ? 0.2 : share < PLAYER.lowHpBeat ? 0.11 : 0);
    // hangar welding while the armour comes back
    if (alive && economy.parked && player.hp > was.hp + 0.001 && due('repair', dt, 0.17, 0.34)) sfx.play('repair', rand(0.6, 1), rand(0.8, 1.25));
    was.hp = player.hp;
  }

  function loot(dt, active) {
    if (!active) return;
    let count = 0, latest = null;
    for (const c of economy.coins) if (c.on) { count++; if (!latest || c.age < latest.age) latest = c; }
    if (count > was.coins && latest && dist(latest.x, latest.z) < 40) sfx.at('coin_drop', latest.x, latest.z);
    was.coins = count;
    // coins waiting in the dust twinkle
    if (count && (timers.glint -= dt) <= 0) {
      timers.glint = Math.max(0.06, 0.9 / count) / fx.density;
      let i = (Math.random() * count) | 0;
      for (const c of economy.coins) if (c.on && i-- === 0) { if (!c.pull && dist(c.x, c.z) < 40) fx.glint(c.x, c.y, c.z); break; }
    }
  }

  return {
    /** @param dt seconds since the last call  @param active false while paused or in the workshop */
    update(dt, active) {
      ambience(dt, active);
      const threats = robots(dt, active);
      guardian(dt, active);
      tank(dt, active);
      loot(dt, active);

      // music mood: rises at once, cools slowly, so it does not flap between targets
      const fighting = player.alive && (threats > 0 || state.time - combat.lastHitAt < 2.5);
      const want = fighting ? clamp01(0.35 + threats * 0.16) : 0;
      if (active) {
        calm = fighting ? 0 : calm + dt;
        if (want > heat) heat += (want - heat) * Math.min(1, dt * 3);
        else if (calm > 3) heat += (want - heat) * Math.min(1, dt * 0.5);
      }
      music.set({
        intensity: active && player.alive ? heat : 0, // no war drums behind a menu
        boss: active && player.alive && boss.alive && boss.state === 'aggro',
        menu: state.paused || state.shopOpen,
        dead: !player.alive,
      });
    },
    dispose() {
      root.removeEventListener('click', onClick);
      root.removeEventListener('input', onInput);
      window.removeEventListener('keydown', onKey);
    },
    get heat() { return heat; },
  };
}
