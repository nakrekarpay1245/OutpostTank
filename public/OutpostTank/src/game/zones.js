// Ambient enemy zones: fixed composition, wander, leash, respawn. There is no wave concept.
import { LAYOUT } from '../map/layout.js';
import { ZONES } from './config.js';
import { Enemy } from './enemies.js';

export function createZones(scene) {
  const defs = [
    ...LAYOUT.camps.map(c => ({ name: c.name, x: c.x, z: c.z, r: ZONES.campRadius, aggro: c.aggro, lead: c.lead, robots: c.robots })),
    { name: LAYOUT.turtle.name, x: LAYOUT.turtle.x, z: LAYOUT.turtle.z, r: ZONES.turtleRadius, robots: [LAYOUT.turtle.id] },
    ...ZONES.interior,
  ];
  const zones = defs.map(def => {
    const zone = { ...def, wipeTimer: 0, members: [] };
    zone.members = def.robots.map((type, i) => new Enemy(scene, type, zone, i));
    return zone;
  });
  const enemies = zones.flatMap(z => z.members);

  return {
    zones, enemies,
    /** respawn rule: one kill -> 30 s for that robot; whole zone down -> 150 s, then everyone together */
    onKill(enemy) {
      const zone = enemy.zone;
      if (zone.members.every(e => !e.alive)) {
        zone.wipeTimer = ZONES.respawnWipe;
        zone.members.forEach(e => { e.respawnTimer = 0; });
      } else enemy.respawnTimer = ZONES.respawnOne;
    },
    update(dt, game) {
      const p = game.player;
      for (const zone of zones) {
        if (zone.wipeTimer > 0) {
          zone.wipeTimer -= dt;
          if (zone.wipeTimer <= 0) {
            zone.blocked = !zone.members.every(e => clearOf(p, e.home));
            if (zone.blocked) zone.wipeTimer = 0.5; // never rebuild a camp on top of the player
            else { zone.wipeTimer = 0; zone.members.forEach(e => e.emerge()); }
          }
          continue;
        }
        const inLeash = p.alive && Math.hypot(p.pos.x - zone.x, p.pos.z - zone.z) <= zone.r + ZONES.leashPad;
        for (const e of zone.members) {
          if (!e.alive) {
            e.respawnTimer -= dt;
            if (e.respawnTimer <= 0 && clearOf(p, e.home)) e.emerge();
            continue;
          }
          const aggro = inLeash && Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z) <= (zone.aggro ?? ZONES.aggroRange);
          // shot from beyond its notice (outside the leash, or a short-sighted zone): fight back instead of standing still
          const provoked = p.alive && !aggro && e.sinceHit < ZONES.provokeTime;
          const was = e.state;
          if (aggro || provoked) { e.state = 'chase'; if (was !== 'chase' && was !== 'return') game.onAlert(e); }
          else if (e.state === 'chase' || (!inLeash && e.hp < e.maxHp && e.sinceHit > ZONES.healDelay)) { e.state = 'return'; e.burstLeft = 0; } // go home, heal on arrival
          e.update(dt, game);
        }
      }
      // keep robots from stacking on each other or inside the player
      for (let i = 0; i < enemies.length; i++) {
        const a = enemies[i];
        if (!a.alive) continue;
        for (let j = i + 1; j < enemies.length; j++) {
          const b = enemies[j];
          if (!b.alive) continue;
          push(a.pos, b.pos, a.radius + b.radius, 0.5);
        }
        push(p.pos, a.pos, a.radius + 1.6, 0.95);
      }
    },
    /** zone the player is at or near, for the status line */
    near(x, z) {
      let best = null, bd = Infinity;
      for (const zone of zones) {
        const d = Math.hypot(x - zone.x, z - zone.z) - zone.r - ZONES.leashPad;
        if (d < 4 && d < bd) { best = zone; bd = d; }
      }
      return best;
    },
  };
}

const clearOf = (p, home) => !p.alive || Math.hypot(p.pos.x - home.x, p.pos.z - home.z) > ZONES.spawnClear;

// separate two circles; `share` = fraction of the correction applied to b
function push(a, b, min, share) {
  const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
  if (d2 >= min * min || d2 < 1e-6) return;
  const d = Math.sqrt(d2), o = (min - d) / d;
  b.x += dx * o * share; b.z += dz * o * share;
  a.x -= dx * o * (1 - share); a.z -= dz * o * (1 - share);
}
