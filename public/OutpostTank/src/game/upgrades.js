// Upgrade levels -> derived stats, prices and shop copy.
import { COSTS, UPGRADES, PLAYER, ECONOMY } from './config.js';

const U = Object.fromEntries(UPGRADES.map(u => [u.id, u]));
export const MAX_LEVEL = COSTS.length;

export function statsFor(l) {
  const twin = l.barrels >= U.barrels.twinAt;
  return {
    maxHp: PLAYER.hp + U.hull.per * l.hull,
    damage: PLAYER.damage * (1 + U.damage.per * l.damage) * (1 + U.barrels.per * l.barrels),
    interval: PLAYER.fireInterval / (1 + U.rate.per * l.rate),
    twin, barrelShare: twin ? U.barrels.twinShare : 1,
    splash: l.spread >= 1 ? U.spread.per + 0.3 * l.spread : 0,
    sidePairs: l.spread >= 5 ? 2 : l.spread >= U.spread.sideAt ? 1 : 0,
    sideShare: U.spread.sideShare[l.spread], sideAngle: U.spread.angle,
    range: PLAYER.range * (1 + U.range.per * l.range),
    speed: PLAYER.speed * (1 + U.speed.per * l.speed),
    cargo: ECONOMY.cargo + U.cargo.per * l.cargo,
    magnet: ECONOMY.magnet + U.magnet.per * l.magnet,
  };
}

export const costOf = (id, level) => level >= MAX_LEVEL ? null : Math.round(COSTS[level] * U[id].mult);
export const totalLevels = levels => Object.values(levels).reduce((a, b) => a + b, 0);

export function effectText(id, level) {
  if (level >= MAX_LEVEL) return 'En yüksek seviye';
  const n = level + 1, u = U[id];
  switch (id) {
    case 'hull': return `+${u.per} HP`;
    case 'damage': return `+%${u.per * 100} hasar`;
    case 'rate': return `+%${u.per * 100} atış hızı`;
    case 'barrels': return n === u.twinAt ? 'Çift namlu' : `+%${u.per * 100} namlu gücü`;
    case 'spread': return n === 1 ? 'Patlama alanı' : n === u.sideAt ? '+2 yan mermi' : n === 5 ? '+2 yan mermi daha' : 'Daha güçlü saçma';
    case 'range': return `+%${u.per * 100} menzil`;
    case 'speed': return `+%${u.per * 100} sürat`;
    case 'cargo': return `+${u.per} kapasite`;
    case 'magnet': return `+${String(u.per).replace('.', ',')} m çekim`;
    default: return '';
  }
}

export function buy(state, id) {
  const cost = costOf(id, state.levels[id]);
  if (cost == null || state.balance < cost) return false;
  state.balance -= cost;
  state.levels[id]++;
  state.persist();
  return true;
}

/** true when at least one upgrade can be bought with the banked gold */
export const affordable = state => UPGRADES.some(u => { const c = costOf(u.id, state.levels[u.id]); return c != null && state.balance >= c; });
