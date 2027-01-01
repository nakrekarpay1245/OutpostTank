// Shared runtime state. Persistent part comes from save.js.
import { load, save } from './save.js';

export function createState() {
  const data = load();
  const state = {
    ...data,
    cargo: 0,
    time: 0,
    paused: false,
    shopOpen: false,
    persist() { save(state); },
  };
  return state;
}
