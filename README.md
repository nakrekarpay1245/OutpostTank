# Outpost Tank — Integrated Repo (Buildings + Props + Characters + Map)

Stylized low-poly, Death's Door-inspired, mobile AND web. Hand-coded Three.js (r160) — no build step, no external assets: every mesh, texture and pivot is in code. All four modeling sessions are merged here and the procedural map spawns **real models** (0 placeholders).

## Run

Any static server from this folder:

```bash
python3 -m http.server 8081
# → http://localhost:8081
```

The bundled viewer (`index.html`) has tabs: **Harita** (full 220×220 m outpost with all 248 placements of real models), **Karakterler** (6), **Binalar** (13), **Proplar** (17+). Orbit controls, wireframe, pivot animation demo, GLTF export.

## Structure

```
index.html              viewer shell + local import map (vendor/, works offline)
src/main.js             viewer app
src/registry.js         INTEGRATION LAYER: id -> model adapters consumed by the map
src/buildings/          13 buildings (helpers.js textures.js models.js) — roots ENV-*, pivots per ASSETS
src/props/              17 prop builders + crate stack/broken variants
src/chars/              6 characters (pl_tank, d1..d4, boss) + checks.js
src/map/                procedural map: layout.js (manifest) map.js (builders) textures.js (canvas ground)
vendor/                 three.module.js + addons (RoundedBoxGeometry, OrbitControls, GLTFExporter, BufferGeometryUtils)
prompts/                the exact prompts that produced each set (+ Gemini map pipeline)
```

## Registry (how the map swaps in models)

`src/map/map.js` spawns via `models[id](entry, bounds) => Object3D` (origin base-centre, `y=0`, forward `-Z`). `src/registry.js` maps every `BOUNDS` id to a real builder:

- buildings `ENV-*` → `src/buildings/models.js`
- props `ENV-*`, `PU-*` → `src/props/models.js` (`ENV-CONT-01` accepts `entry.tint`)
- characters `PL_TANK`, `EN-D1..D4`, `BOSS` → `src/chars/models/*` (short and full ids both registered)
- scatter (`ENV-TREE-01/-02`, `ENV-PINE`, `ENV-BUSH-01`, `ENV-ROCK-01`) → merged single-mesh adapters (instanced by the map)

`buildAsset(id)` returns a fresh instance for UI/game use. `pivotsOf(id)` returns the required pivot names per asset (from each set's `ASSETS` manifest; characters use `PL_turret`, `D3_cannon`).

## Verified status

- 20/20 JS files pass `node --check`; all builders executed headless (three r160).
- 13/13 buildings: exact root names, `y=0`, pivot names complete, triangle budgets respected.
- 19/19 props + variants: ok. 6/6 characters: ok (PL_TANK 3.0×5.2×2.1 m, BOSS 4.7×5.9×3.5 m).
- Map: 220×220 m ground, 248/248 placements carry real models, ~300k triangles total, instanced scatter.
- No emissive, no lights in models, no text in textures.

## Notes

- `package.json` is `{ "type": "module" }` only — no dependencies required; `node_modules` was only for headless testing and is not part of the deliverable.
- Known follow-ups for the game-code session: wall/fence/gate modules are stretched ≤ a few % to close runs (`buildWalls` scale tweak); `TIRE_1..4` individual naming inside the tire stack; character root names normalized to full ids by the registry.
- Next stage (Group 5): game code prompt (waves, gold economy, hangar upgrades, boss fight, mobile touch + web controls) on top of this exact repo layout.
