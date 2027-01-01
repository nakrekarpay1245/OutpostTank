// Runs synthesis jobs [kind, name, variant] in a worker; falls back to small main-thread slices.
import { render } from './synth-jobs.js';

/** @param onData receives { kind, name, i, data }  @param skip true when a job is no longer needed */
export function synthesise(jobs, onData, skip = () => false, onDone = () => {}) {
  const seen = new Set();
  let left = jobs.length, worker = null, dead = false;
  const done = () => { worker?.terminate(); onDone(); };
  function fallback() {
    if (dead) return;
    dead = true; worker?.terminate(); worker = null;
    const queue = jobs.filter(j => !seen.has(j.join()));
    (function pump() {
      const t0 = performance.now();
      while (queue.length && performance.now() - t0 < 6) {
        const [kind, name, i] = queue.shift();
        if (!skip({ kind, name, i })) onData({ kind, name, i, data: render(kind, name, i) });
      }
      if (queue.length) setTimeout(pump, 30); else onDone();
    })();
  }
  try {
    worker = new Worker(new URL('./synth-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: m }) => {
      seen.add([m.kind, m.name, m.i].join());
      onData(m);
      if (--left === 0) done();
    };
    worker.onerror = e => { e.preventDefault(); fallback(); };
    worker.postMessage(jobs);
  } catch { fallback(); }
}
