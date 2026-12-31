// Headless geometry check (canvas is stubbed; no rendering).
import { build } from 'esbuild';
const stub = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : stub), apply: () => stub, set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => stub }), getElementById: () => null };
await build({ stdin: { contents: `export * from './outpost_models/src/checks.js';
export {build as PL_TANK} from './outpost_models/src/models/pl_tank.js';export {build as D1} from './outpost_models/src/models/d1.js';
export {build as D2} from './outpost_models/src/models/d2.js';export {build as D3} from './outpost_models/src/models/d3.js';
export {build as D4} from './outpost_models/src/models/d4.js';export {build as BOSS} from './outpost_models/src/models/boss.js';`, resolveDir: '.' }, bundle: true, format: 'esm', platform: 'node', outfile: '/tmp/m.mjs', logLevel: 'error' });
const m = await import('/tmp/m.mjs?' + Date.now());
for (const id of ['PL_TANK','D1','D2','D3','D4','BOSS']) {
  const o = m[id](), r = m.check(o);
  console.log(id, r.tris, '/', r.budget, r.size.map((v) => v.toFixed(2)).join('x'), r.errors.join('; '));
  if (process.argv.includes('-v')) {
    const t = {};
    o.traverse((x) => { if (x.isMesh) { const k = x.name.replace(/_[LR](?=_|$)/g, '').replace(/_\d|_(FL|FR|BL|BR)/g, ''); t[k] = (t[k] || 0) + m.triangles(x); } });
    console.log(Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 22).map((e) => e.join(':')).join(' '));
  }
}
