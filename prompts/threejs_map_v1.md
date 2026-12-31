# ONE-SHOT PROCEDURAL MAP PROMPT — Outpost Tank (code-only v1)

## 0. Output contract — hard constraints

Output ONLY three fenced code blocks, each preceded by exactly one line:
`=== src/textures.js ===`
`=== src/layout.js ===`
`=== src/map.js ===`
NO prose, NO README, NO viewer html, NO zip instructions, NO explanations. The game team assembles the viewer and zip themselves.

**Total output ≈ 1,100 lines max.** Compact style: several short related statements per line where natural, comments only where a value needs explanation, no blank-line padding, no repeated imports.

**Degradation order when output space runs short** (stop when safe): (1) reduce scatter counts (grass/rocks/bushes); (2) fewer variation passes inside texture generators (never delete a generator); (3) simplify decals.
**NEVER drop:** the ground + decals, the LAYOUT manifest with every placement, wall/fence modular runs, placeholder system with category colors, camp/boss zones, the `y = 0` rule. A slightly simpler scatter is acceptable; a missing or truncated file is a failure.

## 1. Role and style

Procedural battle-map code for **Outpost Tank**, a stylized low-poly mobile AND web game, Death's Door-inspired: dusty warm steppe, hand-painted canvas ground detail, soft readable shapes, muted palette (dirt #A08A6C, dry grass olive #8F8A5C, gravel grey-beige #A9A18C, cracked earth #97865F, road #B09A76). This session builds ONLY the terrain, the layout manifest and **cube placeholders** — buildings, props, enemies and characters are modeled in OTHER sessions and will be swapped in later by asset id. No external assets; every texture and mesh in code. ES modules; `map.js` imports `./layout.js` and `./textures.js`; assume an import map resolves `three` and `three/addons/`.

## 2. References (attached, in this exact order)

| # | File | What it contains |
|---|---|---|
| 1 | `MAP_FILLED_concept.jpg` | Full-map concept with the real assets placed — the layout authority for relations (what sits next to what). |
| 2 | `MAP_EMPTY_34.jpg` | Same terrain, empty, same camera — ground tint, patch and road character. |
| 3 | `MAP_EMPTY_top.jpg` | STRICT top-down orthographic empty-terrain sheet — the layout sheet: road skeleton, dirt patches, gravel aprons, cracked zones, outpost rectangle footprint. |

Image 3 is your primary placement guide; image 1 resolves what each patch/apron belongs to; image 2 confirms tones. Reconcile the numeric manifest in Section 5 against the images; if a position visibly differs, follow the image and keep the manifest structure.

## 3. Rules (all mandatory)

**World:** 1 unit = 1 m. Ground plane 220 × 220 m centered at origin, top surface exactly `y = 0`; nothing below it. North = `-Z`, South = `+Z`, East = `+X`. Player outpost is a rectangle X −40..+40, Z −30..+30 (80 × 60 m). Forward of a placement is `-Z` at `rotDeg = 0`.
**Performance (mobile AND web):** ground = ONE plane (≤ 96×96 segments) + layered alpha decal planes (roads/patches/aprons) at `y = 0.02/0.04/0.06` with `polygonOffset`; scatter (grass tufts, rocks, bushes) via `InstancedMesh` with seeded RNG; reuse cached textures; cap total map scene ≈ 120k triangles; decals share one material per type. No shadows computed by map meshes; renderer setup is the viewer's job.
**Placeholders:** every placement renders as a rounded box with the asset's footprint from `BOUNDS` (below), height scaled to read silhouette, category color (buildings `#C9B48A`, defense `#8FA3B0`, props `#A8A18A`, enemies `#B05A4A`, boss `#7A2F2A`, player `#6E8F5A`), named `PH_<id>` (duplicates `PH_<id>_2`, `_3`…), sitting exactly on `y = 0`. `export const PLACEHOLDER_MODE = true` and structure `map.js` so a registry `{id: buildFunction}` can replace placeholders 1:1 later.
**Zones:** enemy camps and the boss crater are painted dirt/crater decals + placeholder groups of enemies; `wavePath` waypoints are simple flat discs (visible in debug only).
**Forbidden:** emissive, lights, glow, text/letters/digits/labels anywhere (including decals), realistic photo textures, humans, buildings/props/enemies modeled as anything other than placeholders.

### BOUNDS dict (footprint W × D m, display height m — for placeholders)

`ENV-WALL-01` 3×0.4 h3 · `ENV-WALL-02` 3×3 h3 · `ENV-FENCE-01` 3×0.35 h2.5 · `ENV-GATE-01` 4×0.5 h3.5 · `ENV-TOWER-01` 2.5×2.5 h6 · `ENV-BUNKER-01` 5×5 h3 · `ENV-BARRACK-01` 8×6 h3.8 · `ENV-HANGAR-01` 6×4.5 h3.5 · `ENV-TERM-01` 1.6×1 h1.5 · `ENV-FUEL-01` 5×3.5 h2.4 · `ENV-RADAR-01` 3.6×3.6 h4.6 · `ENV-UTIL-01` 4×2.2 h2.8 · `ENV-CAMO-01` 4×4 h2.8 · `ENV-SAND-01` 1.5×0.6 h1 · `ENV-JERSEY-01` 2×0.6 h0.8 · `ENV-HEDGE-01` 1.4×1.4 h1.4 · `ENV-CONT-01` 6×2.4 h2.6 · `ENV-CRATE-01` 1×1 h1 · `ENV-BOX-01` 1.2×0.8 h1 · `ENV-BARREL-01` 2.2×1.5 h0.9 · `ENV-TIRE-01` 0.95×0.95 h1.15 · `ENV-TREE-01/-02/PINE` 3×3 h4 · `ENV-BUSH-01` 1×1 h0.8 · `ENV-ROCK-01` 1.2×1.2 h0.9 · `EN-D1..D4` 2×2.5 h1.8 · `BOSS` 6×4 h3 · `PL_TANK` 3×5.3 h2

## 4. `src/textures.js` — ground generators (all painted canvas, seeded, cached, 1024 px; SRGBColorSpace; alpha decals use transparent PNG-style canvas + `alphaTest 0.05`)

`dirtTile()` base steppe dirt: sandy base with 2–3 blotch tones, tiny pebbles, sparse dry-grass speck clusters, RepeatWrapping (repeat ~22 over 220 m) · `crackedDecal({size})` irregular cracked-earth patch, dark crack network + lighter rim, feathered alpha edge · `gravelDecal({size})` gravel apron blob, dense grey-beige speckle, feathered edge · `roadDecal()` dirt road strip with two darker wheel-track lines and soft edges, length-parameterized · `apronDecal()` rounded-rect gravel pad for under buildings · `craterDecal()` big impact crater: dark ellipse + raised rim highlight + debris speckle · `grassTuft()` small alpha sprite: 3–5 rounded blades, dusty olive · `roughnessFrom(canvas, base)` helper. Every decal type = one cached material.

## 5. `src/layout.js` — manifest (pure data; emit exactly this structure, values may be nudged ±3 m to match image 3)

```
export const LAYOUT = {
  ground: { size: 220 },
  outpost: { minX: -40, maxX: 40, minZ: -30, maxZ: 30 },
  wallRuns: [ // straight runs, segments every 3.0 m; gateGap in south run
    { from:[-40,-30], to:[40,-30] },              // north
    { from:[-40,30], to:[-2.2,30] },              // south-west of gate
    { from:[2.2,30], to:[40,30] },                // south-east of gate (gateGap 4.4 m at x≈0)
    { from:[-40,-30], to:[-40,30] },              // west
    { from:[40,-30], to:[40,30] } ],              // east
  corners: [[-40,-30,90],[40,-30,180],[40,30,270],[-40,30,0]], // ENV-WALL-02, rotDeg
  fenceRing: { offset: 2.2, gapDeg: [[250,290]] },             // fence line outside walls; small gap west = breach
  gate: { id:'ENV-GATE-01', x:0, z:30, rotDeg:0 },
  roads: [ [[0,52],[0,30],[0,12]], [[0,12],[-24,8]], [[0,12],[30,-2]], [[0,12],[0,-18]] ], // polylines, first is main
  patches: [ {type:'cracked', x:-12,z:-52, w:34, h:22}, {type:'cracked', x:44,z:-44, w:22, h:16},
             {type:'cracked', x:36,z:38, w:20, h:14}, {type:'cracked', x:-38,z:44, w:18, h:12} ],
  aprons: 'AUTO',   // map.js paints an apronDecal under every building placement + the yard
  camps: [ {x:-52,z:-8, robots:['EN-D1','EN-D2','EN-D2','EN-D4']}, {x:-50,z:18, robots:['EN-D1','EN-D1','EN-D3']},
           {x:52,z:-10, robots:['EN-D2','EN-D4','EN-D1']}, {x:50,z:16, robots:['EN-D1','EN-D3','EN-D2','EN-D4']} ],
  turtle: { id:'EN-D3', x:-42, z:-16 },
  bossZone: { x:0, z:-62, r:16, boss:'BOSS' },
  placements: [ // buildings & props; rotDeg 0 faces -Z
    { id:'ENV-HANGAR-01', x:0, z:10, rotDeg:180 }, { id:'ENV-TERM-01', x:9, z:10, rotDeg:180 },
    { id:'ENV-FUEL-01', x:24, z:18, rotDeg:90 }, { id:'ENV-UTIL-01', x:32, z:12, rotDeg:90 },
    { id:'ENV-RADAR-01', x:30, z:-2, rotDeg:180 }, { id:'ENV-BARRACK-01', x:-24, z:-8, rotDeg:90 },
    { id:'ENV-BUNKER-01', x:0, z:-18, rotDeg:0 }, { id:'ENV-TOWER-01', x:32, z:-22, rotDeg:0 },
    { id:'ENV-TOWER-01', x:-32, z:22, rotDeg:180 }, { id:'ENV-CAMO-01', x:-16, z:-26, rotDeg:45 },
    // supply yard west-center
    { id:'ENV-CONT-01', x:-26, z:6, rotDeg:0, tint:'#A8432F' }, { id:'ENV-CONT-01', x:-26, z:6, rotDeg:0, y:2.6, tint:'#3E5F6B' },
    { id:'ENV-CONT-01', x:-22, z:12, rotDeg:90, tint:'#7A776E' },
    { id:'ENV-CRATE-01', x:-18, z:14, rotDeg:15 }, { id:'ENV-BOX-01', x:-16, z:17, rotDeg:0 },
    { id:'ENV-BARREL-01', x:-20, z:2, rotDeg:0 }, { id:'ENV-TIRE-01', x:-23, z:16, rotDeg:0 },
    { id:'ENV-SCRAP-01', x:-14, z:19, rotDeg:0 }, { id:'ENV-TOOLBOX-01', x:-17, z:10, rotDeg:30 },
    // gate defense
    { id:'ENV-SAND-01', x:-6, z:26, rotDeg:0 }, { id:'ENV-SAND-01', x:-9, z:26, rotDeg:0 },
    { id:'ENV-SAND-01', x:6, z:26, rotDeg:0 }, { id:'ENV-SAND-01', x:9, z:26, rotDeg:0 },
    { id:'ENV-JERSEY-01', x:-5, z:23, rotDeg:0 }, { id:'ENV-JERSEY-01', x:5, z:23, rotDeg:0 },
    { id:'ENV-HEDGE-01', x:-6, z:35, rotDeg:20 }, { id:'ENV-HEDGE-01', x:6, z:35, rotDeg:-15 },
    { id:'ENV-HEDGE-01', x:-11, z:34, rotDeg:40 }, { id:'ENV-HEDGE-01', x:11, z:34, rotDeg:-35 },
    // player
    { id:'PL_TANK', x:0, z:19, rotDeg:180 } ],
  scatter: [ {kind:'grass', count:420, zone:'everywhere'}, {kind:'rock', count:70, zone:'outside'},
             {kind:'bush', count:50, zone:'outside'}, {kind:'pine', count:26, zone:'edgesN'},
             {kind:'tree', count:14, zone:'edgesW'}, {kind:'deadtree', count:10, zone:'edgesE'} ],
  wavePath: [[-52,-8],[-30,-8],[-10,10],[0,24]], // camp → gate approach
  playerStart: { x:0, z:19 }
};
```

## 6. `src/map.js` — builders

Local mini-helpers (no separate file): `GRP(name)`, `RB(w,h,d,r,mat)`, `decalPlane(w,h,mat,y,rotDeg)` (plane with cached alpha material, `polygonOffset`, renders after ground), seeded `rng()` (mulberry32).
- `buildGround()` — 220×220 plane, `dirtTile` repeat ≈ 22, 64×64 segments; returns mesh named `MAP_ground`.
- `paintDecals()` — one parent `MAP_decals`: road strips along every `roads` polyline (segment decals rotated to each segment direction, width 6 m main / 4 m side), cracked patches from `patches`, gravel aprons under EVERY building placement (footprint +1.6 m margin) and one big apron under the supply yard, camp dirt blobs (gravelDecal tinted darker) at every camp, `craterDecal` at `bossZone`, wavePath debug discs (only when `DEBUG_ZONES = true`, default false).
- `buildWalls()` — from `wallRuns` + `corners` + `gate`: ENV-WALL-01 placeholders every 3.0 m (skip gateGap), ENV-WALL-02 at corners with rotDeg, ENV-GATE-01 at `gate`; fence ring from `fenceRing` (ENV-FENCE-01 every 3.0 m, skip the breach gap).
- `buildPlaceholders()` — every `placements` entry + camp robots + `turtle` + `bossZone.boss` → rounded box per BOUNDS dict (footprint W×D, height from dict; `y` offset supported for the stacked container), category color by id prefix (`ENV-` building vs prop via a small set, `EN-`/`BOSS` red family, `PL_` green), named `PH_<id>` with dup counter, plus a flat dark base disc under each.
- `buildScatter()` — instanced grass tufts (everywhere, denser near roadsides), rocks/bushes outside the outpost, pine/leafy/dead trees clustered on the named edges; all seeded, all `InstancedMesh`, keep ≤ 120k tris total.
- `buildMap()` — assembles `MAP_root` group (ground + decals + walls + placeholders + scatter), sets `PLACEHOLDER_MODE = true`, exports `{ root, LAYOUT }`; include `swapIn(modelsById)` one-liner in a comment showing how real models replace placeholders by id.

## 7. Self-checks (run mentally, fix before finishing)

Ground exactly at `y = 0`, decals layered above it, nothing floats; gate gap aligns with the main road; wall segments tile with no gaps (3.0 m modules); every placement inside ground bounds; camp/boss zones painted + populated with placeholders; instanced scatter only; total tri budget respected; no text anywhere; three code blocks complete (no truncation).
