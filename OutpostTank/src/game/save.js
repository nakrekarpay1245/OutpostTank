// localStorage persistence: hangar balance, upgrade levels, boss ladder, settings.
import { AUDIO, UPGRADES } from './config.js';

const KEY = 'outpostTank.v2';

export const defaults = () => ({
  balance: 0,
  levels: Object.fromEntries(UPGRADES.map(u => [u.id, 0])),
  bossKills: 0,
  settings: { sfx: AUDIO.sfx, music: AUDIO.music, muteSfx: false, muteMusic: false, shadows: 'auto', camera: 'follow', haptics: true },
});

export function load() {
  const d = defaults();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!s) return d;
    d.balance = Math.max(0, Math.floor(+s.balance || 0));
    d.bossKills = Math.max(0, Math.floor(+s.bossKills || 0));
    for (const u of UPGRADES) d.levels[u.id] = Math.min(5, Math.max(0, Math.floor(+s.levels?.[u.id] || 0)));
    Object.assign(d.settings, s.settings || {});
  } catch { /* storage blocked or corrupt: play with defaults */ }
  return d;
}

export function save(data) {
  try {
    const { balance, levels, bossKills, settings } = data;
    localStorage.setItem(KEY, JSON.stringify({ balance, levels, bossKills, settings }));
  } catch { /* ignore */ }
}
