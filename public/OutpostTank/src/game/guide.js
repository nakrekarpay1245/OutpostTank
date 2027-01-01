// First-run objective tracker: three steps derived from the saved state, plus where to point.
// It never changes the game; it only reads it.
import { UPGRADES, PLAYER } from './config.js';
import { costOf, totalLevels } from './upgrades.js';

const HAUL = 10; // carried gold at which the tracker says "go bank it"

export function createGuide({ state, zones, terminal }) {
  // only players with no upgrade yet get the tracker
  const active = totalLevels(state.levels) === 0;
  let finished = !active;

  /** nearest camp with live robots, skipping anything with a turtle or a rocket robot */
  function camp(p) {
    let best = null, bd = Infinity;
    for (const z of zones) {
      if (!z.members.some(e => e.alive) || z.members.some(e => e.type === 'EN-D3' || e.type === 'EN-D4')) continue;
      const d = Math.hypot(p.x - z.x, p.z - z.z);
      if (d < bd) { bd = d; best = z; }
    }
    return best && { x: best.x, z: best.z, label: 'Robot kampı' };
  }

  return {
    /** null once the player has bought something */
    read(pos) {
      if (finished) return null;
      if (totalLevels(state.levels) > 0) { finished = true; return null; }
      const cheapest = Math.min(...UPGRADES.map(u => costOf(u.id, 0)));
      if (state.balance >= cheapest) {
        return { step: 3, title: 'Atölyede parça tak', note: 'Hangarın yanındaki terminale yanaş', goal: { x: terminal.x, z: terminal.z, label: 'Atölye' } };
      }
      // send them home once the load is worth the trip, not after the very first coin
      if (state.cargo >= HAUL || (state.cargo > 0 && state.balance + state.cargo >= cheapest)) {
        return { step: 2, title: 'Altını hangara getir', note: `Yükte ${state.cargo} altın · hangarın içinde dur`, goal: { ...PLAYER.respawn, label: 'Hangar' } };
      }
      return {
        step: 1,
        title: state.balance > 0 ? 'Altın biriktir' : 'Robotları avla',
        note: state.balance > 0 ? `İlk parça için ${state.balance + state.cargo}/${cheapest} altın`
          : state.cargo > 0 ? `Yükte ${state.cargo} altın · toplamaya devam` : 'Yaklaş yeter, top kendisi ateş eder',
        goal: camp(pos),
      };
    },
  };
}
