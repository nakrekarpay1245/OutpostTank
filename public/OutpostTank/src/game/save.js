// localStorage persistence: hangar balance, upgrade levels, boss ladder, settings.
import { AUDIO, UPGRADES } from './config.js';

export const SAVE_KEY = 'outpostTank.v2'; // unchanged: existing saves load as they are

export const defaults = () => ({
  balance: 0,
  levels: Object.fromEntries(UPGRADES.map(u => [u.id, 0])),
  bossKills: 0,
  settings: { sfx: AUDIO.sfx, music: AUDIO.music, muteSfx: false, muteMusic: false, shadows: 'auto', camera: 'follow', haptics: true },
});

const count = v => (Number.isFinite(+v) ? Math.max(0, Math.floor(+v)) : 0);

/** a setting of the wrong type keeps its default (a bad volume used to throw inside WebAudio) */
function readSettings(into, from) {
  if (!from || typeof from !== 'object') return;
  for (const k of ['sfx', 'music']) if (Number.isFinite(from[k])) into[k] = Math.min(1, Math.max(0, from[k]));
  for (const k of ['muteSfx', 'muteMusic', 'haptics', 'briefed']) if (typeof from[k] === 'boolean') into[k] = from[k];
  if (['auto', 'high', 'low', 'off'].includes(from.shadows)) into.shadows = from.shadows;
  if (['follow', 'north'].includes(from.camera)) into.camera = from.camera;
}

/** without an argument: the stored save, or defaults. With raw text: that save, or null if unreadable */
export function load(raw) {
  const d = defaults();
  try {
    const s = JSON.parse(raw ?? (localStorage.getItem(SAVE_KEY) || 'null'));
    if (!s) return d;
    d.balance = count(s.balance);
    d.bossKills = count(s.bossKills);
    for (const u of UPGRADES) d.levels[u.id] = Math.min(5, count(s.levels?.[u.id]));
    readSettings(d.settings, s.settings);
  } catch { if (raw !== undefined) return null; /* storage blocked or corrupt: play with defaults */ }
  return d;
}

export function save(data) {
  try {
    const { balance, levels, bossKills, settings } = data;
    localStorage.setItem(SAVE_KEY, JSON.stringify({ balance, levels, bossKills, settings }));
  } catch { /* ignore */ }
}
