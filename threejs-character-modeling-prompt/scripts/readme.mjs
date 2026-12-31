import { writeFileSync } from 'node:fs';
process.argv.push('--quiet');
const log = console.log; console.log = () => {};
await import('./stats.mjs');
console.log = log;
const m = await import('/tmp/m.mjs?readme');
const f = (a) => a.map((v) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2)).join(', ');
let out = `# Outpost Tank – model set

## Run
- \`python -m http.server\` inside this folder, then open http://localhost:8000 (three.js 0.160.0 comes from unpkg, so this needs internet).
- Or double-click \`index.html\`. Browsers block ES modules on file://, so it loads \`standalone.bundle.js\` (three.js included, works offline).
- \`standalone.bundle.js\` is a generated copy of src/. Rebuild it after editing: \`npx esbuild src/main.js --bundle --minify --format=iife --outfile=standalone.bundle.js\`

## Conventions
1 unit = 1 m, ground y = 0, forward -Z, +X = model's right. The chassis / body is centred on x = z = 0; guns, arms and cannons overhang it.
Use \`build()\` from a file in src/models/. Look parts up with \`getObjectByName\`.
Extra files: src/geo.js (shared geometry), src/checks.js (acceptance checks, run by the viewer for each model).

## Summary
| Model | W × H × L (m) | Target | Triangles / budget | Bounds centre x, z | Checks |
|---|---|---|---|---|---|
`;
let detail = '';
for (const id of ['PL_TANK', 'D1', 'D2', 'D3', 'D4', 'BOSS']) {
  const o = m[id](), r = m.check(o);
  const c = [(r.box.min.x + r.box.max.x) / 2, (r.box.min.z + r.box.max.z) / 2];
  out += `| ${id} | ${r.size.map((v) => v.toFixed(2)).join(' × ')} | ${m.SPECS[id].size.join(' × ')} | ${r.tris} / ${r.budget} | ${f(c)} | ${r.errors.length ? r.errors.join('; ') : 'pass'} |\n`;
  detail += `\n## ${id}\nPosition is the node origin (= pivot for groups) in model space, metres, rest pose.\n\n| Name | Type | Parent | Pivot / origin x, y, z |\n|---|---|---|---|\n`;
  o.updateMatrixWorld(true);
  o.traverse((n) => {
    const e = n.matrixWorld.elements;
    detail += `| ${n.name} | ${n.isInstancedMesh ? `InstancedMesh ×${n.count}` : n.isMesh ? 'Mesh' : '**Group**'} | ${n.parent?.name ?? '–'} | ${f([e[12], e[13], e[14]])} |\n`;
  });
}
const dev = `
## Deviations from the brief and references
${(await import('./deviations.mjs')).default.map((d) => `- ${d}`).join('\n')}
`;
writeFileSync('outpost_models/README.md', out + dev + detail);
log(out);
