# ONE-SHOT MODELING PROMPT — Outpost Tank, ALL PROPS (code-only v1)

## 0. Output contract — hard constraints

Output ONLY three fenced code blocks, each preceded by exactly one line:
`=== src/helpers.js ===`
`=== src/textures.js ===`
`=== src/models.js ===`
NO prose, NO README, NO viewer html, NO zip instructions, NO explanations. The game team assembles the viewer and zip themselves.

**Total output ≈ 1,700 lines max.** Compact style: several short related statements per line where natural, comments only where a name needs explanation, no blank-line padding, no repeated imports.

**Degradation order when output space runs short** (stop when safe): (1) drop `[d]`-tagged parts; (2) fewer variation passes inside texture generators (never delete a generator); (3) simplify variant builders that are NOT in the ASSETS registry.
**NEVER drop:** any of the 17 builders, a required pivot group with its exact name, the `y = 0` rule, painted textures on large surfaces. A slightly simpler model is acceptable; a missing or truncated file is a failure.

## 1. Role and style

Hand-coded Three.js (r160) prop set for **Outpost Tank**, a stylized low-poly mobile AND web game, Death's Door-inspired: soft rounded bevels on every edge, rounded corners everywhere, chunky readable silhouettes, low polygon geometry with detail carried by **hand-painted canvas textures** (painted scratches, rust, wear, decals), not sculpted geometry. Warm moody lighting baked into the paint: warm key from upper left, muted dusty palette with rust and dark steel accents. Props are background dressing: silhouette-first, then texel-dense painting. No external assets: every mesh, texture and pivot in code. ES modules; `models.js` imports `./helpers.js` and `./textures.js`; assume an import map resolves `three` and `three/addons/`.

## 2. References (attached, in this exact order)

| # | File | What it contains |
|---|---|---|
| 1 | `ENV-SAND-01.jpg` | Sandbag stack barrier concept (stylized 3/4 render). |
| 2 | `ENV-JERSEY-01.jpg` | Concrete Jersey barrier concept. |
| 3 | `ENV-HEDGE-01.jpg` | Czech hedgehog anti-tank steel obstacle concept. |
| 4 | `ENV-CONT-01.jpg` | Red corrugated shipping container concept. |
| 5 | `ENV-CRATE-01.jpg` | Wooden supply crate concept (may show single / stack / broken set). |
| 6 | `ENV-BOX-01.jpg` | Cardboard box stack concept. |
| 7 | `ENV-BARREL-01.jpg` | Oil drums concept (red / grey / blue, one tipped over). |
| 8 | `ENV-TIRE-01.jpg` | Worn tire stack concept. |
| 9 | `ENV-TREE-PAIR_leafy_dead.jpg` | **TWO passive trees in ONE image: LEFT = leafy `ENV-TREE-01`, RIGHT = dry/dead `ENV-TREE-02`.** |
| 10 | `ENV-TREE-PINE-01.jpg` | Pine tree concept. |

These are **single stylized three-quarter concept renders, NOT 4-view sheets** — extract proportions, part layout, color and texture character from each render; keep silhouettes faithful; the reference always wins over this text. Where a concept shows a set (crate variants, drum colors), model every visible variant. The `[d]` tags and the degradation order are your only permitted simplifications.

## 3. Rules (all mandatory)

**Units/orientation:** 1 unit = 1 m; ground `y = 0`, every asset's lowest point touches `y = 0`; each asset centered at `x = 0, z = 0`; forward `-Z`.
**Geometry:** every boxy part `RoundedBoxGeometry` (radius 8–15% of shortest side, segments 2); cylinders 14–16 radial segments; rounded forms via `LatheGeometry` with rounded profile corners; flat profiles via beveled `ExtrudeGeometry` (bevel ≥ 0.02 m); smooth normals; no sharp silhouette edges anywhere. Foliage canopies = 4–8 overlapping rounded blobs (scaled spheres) with painted foliage texture, never plane cards.
**Palette (hex):** dusty concrete #B8AE9A / #948B78 / seam #6E6658 · steel #8C8E86 / dark #3F454B · rust #8A4E2B / #6E4A34 / deep #5A321E · container red #A8432F · hazard yellow #C99A3B / black #1F2022 · wood #8A6A46 / dark #5F4930 · cardboard #A98D64 / tape #C7B27E · sandbag canvas #A89A78 / dark #84775A · rubber #2A2B2C · foliage olive #5C6B44 / dusty #6B7A4C / dry #8A7A4E · gold #D4A93C / highlight #F0D07A · dirt band #8E7B62.
**Materials:** `MeshStandardMaterial`; roughness 0.65–0.9 painted/concrete/wood/rubber; metalness 0.25–0.5 bare steel; metalness 0 concrete/fabric/wood/foliage; painted dirt band on the bottom 15–25% of vertical surfaces.
**Naming:** root group named exactly as the asset ID (`ENV-SAND-01`); static parts `<PREFIX>body/base…` with prefixes `SAND_ JERSEY_ HEDGE_ CONT_ CRATE_ BOX_ BARREL_ TIRE_ TREE_ PINE_ SCRAP_ TOOLBOX_ BUSH_ ROCK_ GOLD_ LOOT_`; every pivot below is its own `THREE.Group` with origin exactly at the hinge/joint, children offset so rotation moves only that part.
**Required pivots (exact names):** `CONT_door_L`, `CONT_door_R` (swing Y at container end hinges) · `CRATE_planks` (broken variant, loose planks group) · `TOOLBOX_lid` (X at back hinge, open) · `LOOT_lid` (X at back top hinge) · `GOLD_coin` (Y spin, origin at coin center) · `TREE_canopy` (leafy tree, swappable) · `PINE_canopy` (swappable). Drums named `BARREL_1..4`; tires `TIRE_1..4`.
**Forbidden:** emissive anywhere, lights attached to models, glow, text/letters/digits/logos on any texture (abstract painted marks only), humans, extra vehicles/buildings not listed.

### Triangle budgets (per asset, all meshes combined)

| Asset | Max | Asset | Max |
|---|---|---|---|
| `ENV-SAND-01` | 900 | `ENV-TREE-01` | 1,200 |
| `ENV-JERSEY-01` | 500 | `ENV-TREE-02` | 900 |
| `ENV-HEDGE-01` | 600 | `ENV-TREE-PINE-01` | 1,000 |
| `ENV-CONT-01` | 1,500 | `ENV-SCRAP-01` | 600 |
| `ENV-CRATE-01` | 700 | `ENV-TOOLBOX-01` | 500 |
| `ENV-BOX-01` | 500 | `ENV-BUSH-01` | 400 |
| `ENV-BARREL-01` | 900 | `ENV-ROCK-01` | 450 |
| `ENV-TIRE-01` | 600 | `PU-GOLD-01` | 300 |
| `PU-LOOT-01` | 700 | | |

Use `InstancedMesh` for repeated identical parts (sandbags, planks, rivets) where it saves triangles; instanced groups keep the required `.name`.

## 4. `src/helpers.js` — helper kit (write once, reuse everywhere)

`RB(w,h,d,r,mat)` rounded box mesh · `CYL(rt,rb,h,seg,mat)` capped cylinder · `LATHE(pts,mat)` · `TUBE(pts,r,mat)` CatmullRom tube + rounded caps · `GRP(name,x,y,z)` named pivot Group · `A(parent,...)` add+return · `hingeLid(w,h,d,mat)` lid group pivoted at its back top hinge (rotates X) · `sandbag(mat)` one squashed rounded bag · `plank(w,h,d,mat)` · `drum(mat)` 0.55Ø×0.9 drum, rolled rims + 2 ribs · `corrPanel(w,h,mat)` ribbed panel base + a few real rib strips · `bolts(parent,pts)` small bolt dots. Helpers set shadows, smooth normals, return the mesh/group so callers can `.name` it.

## 5. `src/textures.js` — painted canvas textures (the main source of detail)

Named generators returning cached `CanvasTexture`s, 512 px, deterministic seeded randomness, `SRGBColorSpace`, cache by key:
`concrete({cracked})` seams + tie dots + cracks + dirt band · `metalPainted({base,ribs})` panel seams + rivets + rust drips + optional vertical rib bands · `wood({planks})` plank seams + grain + nail dots · `canvasWeave()` sandbag canvas + stitching + dust · `cardboard()` tan faces + tape seams + dents · `rubber()` dark rubber + tread band + paint wear · `foliage()` dusty olive blotch clusters · `gold()` warm gold + emboss ring + painted shine streaks · `roughnessFrom(colorCanvas, base)` helper. Every large surface uses one; flat untextured large surfaces forbidden.

## 6. Asset briefs (reference first; `[d]` = drop first when out of space)

**M1 `ENV-SAND-01`** barrier 1.5×1.0×0.6: 12–18 individual `sandbag`s in 3–4 staggered overlapping rows, each slightly rotated/squashed, ends tapering inward; canvas tex + heavy dust on lower rows. [d] one loose bag beside the stack.

**M2 `ENV-JERSEY-01`** 2.0(X)×0.8(H)×0.6: classic Jersey profile via beveled `ExtrudeGeometry` side profile; concrete tex, painted cracks, chipped corners, bottom dirt. [d] two rebar stubs on top.

**M3 `ENV-HEDGE-01`** ~1.4 cube: three rounded steel beams crossed (two diagonals + one horizontal), slightly random tilts, bolted center plates, rounded end spheres, rust tex.

**M4 `ENV-CONT-01`** 6.0(X)×2.6(H)×2.4(Z): corrugated walls via `corrPanel` rib map + corner rib strips; roof panel + underframe with 2 fork pockets; doors on the +Z end: pivots `CONT_door_L/R` at end hinges (locking bars, hinge knuckles, painted ribs); builder accepts optional tint hex (defaults red #A8432F; variants blue #3E5F6B, green #55603B, grey #7A776E). [d] roof walk strip.

**M5 `ENV-CRATE-01`** 1.0 cube: plank tex walls, 2 steel corner bands + rivets; primary builder = single crate (in ASSETS); also export `buildCrateStack()` (3 crates offset-rotated) and `buildCrateBroken()` (loose planks in pivot `CRATE_planks` + 2 bent bands) — not in ASSETS. [d] abstract stencil band.

**M6 `ENV-BOX-01`** three cardboard boxes 0.5–0.7 m stacked offset: rounded corners, tape seams, slightly crushed corners, cardboard tex.

**M7 `ENV-BARREL-01`** four `drum`s: `BARREL_1` red upright, `BARREL_2` grey upright, `BARREL_3` blue upright, `BARREL_4` red tipped 90° on its side; painted label bands (no text), rust rims; group ~2.2×0.95×1.5.

**M8 `ENV-TIRE-01`** four tires `TIRE_1..4` stacked with slight offsets: rubber tex tread band, dusty sidewalls, dark hubs; ~0.95Ø, stack h ~1.15.

**M9 `ENV-TREE-01`** leafy tree, LEFT half of ref 9, 4.0 m tall: rounded trunk Ø0.25 h1.6 + 2 branch tubes; canopy = 5–7 overlapping rounded foliage blobs (2.8–3.4 m wide, at 2.2–3.9 m) with foliage tex; pivot `TREE_canopy` origin at trunk top (swappable). Painted bark bands.

**M10 `ENV-TREE-02`** dry/dead tree, RIGHT half of ref 9, 4.0 m tall: trunk + 5–7 bare rounded tapering branch tubes, no canopy, darker cracked bark. [d] 2 dry twig clusters.

**M11 `ENV-TREE-PINE-01`** pine 4.0 m: trunk Ø0.22 h1.4; 4 stacked conical rounded tiers (Ø 2.6 → 0.9) in darker olive foliage tex; pivot `PINE_canopy` at trunk top.

**M12 `ENV-SCRAP-01`** pile ~1.0×0.7×1.0: two bent rusted plates + one curved pipe (`TUBE`) + one small worn tire stacked naturally; rust + dust.

**M13 `ENV-TOOLBOX-01`** 0.6×0.35×0.3: rounded steel box, pivot `TOOLBOX_lid` at back hinge open ~70°, simple rounded tool silhouettes inside (wrench + hammer blobs), tray; dusty red paint, chipped edges.

**M14 `ENV-BUSH-01`** mound ~1.0×0.8: 6–8 rounded foliage blobs, dusty olive; a few dry twigs. [d] tiny pebbles at base.

**M15 `ENV-ROCK-01`** boulder 1.2×0.9: rounded deformed `LatheGeometry`/sphere, sandstone tex with painted cracks and light banding; game scales 0.5×/1×/1.6× from this one.

**M16 `PU-GOLD-01`** coin Ø0.3 × 0.07 standing upright on edge (slight 12° tilt), gold tex with raised rounded rim + embossed circle + painted shine; pivot `GOLD_coin` origin at the coin's center (group lifted so coin bottom touches `y = 0`).

**M17 `PU-LOOT-01`** chest 1.0×0.75×0.6: curved rounded lid in pivot `LOOT_lid` (X at back top hinge), plank wood tex, 2 dark steel bands + rivets, front latch plate, dusty corners.

## 7. `src/models.js` — required structure

- `export const ASSETS = [ {id:'ENV-SAND-01', bounds:[1.5,1.0,0.6], pivots:[]}, {id:'ENV-JERSEY-01', bounds:[2.0,0.8,0.6], pivots:[]}, {id:'ENV-HEDGE-01', bounds:[1.4,1.4,1.4], pivots:[]}, {id:'ENV-CONT-01', bounds:[6.0,2.6,2.4], pivots:['CONT_door_L','CONT_door_R']}, {id:'ENV-CRATE-01', bounds:[1,1,1], pivots:[]}, {id:'ENV-BOX-01', bounds:[1.2,1.0,0.8], pivots:[]}, {id:'ENV-BARREL-01', bounds:[2.2,0.95,1.5], pivots:[]}, {id:'ENV-TIRE-01', bounds:[0.95,1.15,0.95], pivots:[]}, {id:'ENV-TREE-01', bounds:[3.4,4.0,3.4], pivots:['TREE_canopy']}, {id:'ENV-TREE-02', bounds:[3.0,4.0,3.0], pivots:[]}, {id:'ENV-TREE-PINE-01', bounds:[2.6,4.0,2.6], pivots:['PINE_canopy']}, {id:'ENV-SCRAP-01', bounds:[1.0,0.7,1.0], pivots:[]}, {id:'ENV-TOOLBOX-01', bounds:[0.6,0.35,0.3], pivots:['TOOLBOX_lid']}, {id:'ENV-BUSH-01', bounds:[1.0,0.8,1.0], pivots:[]}, {id:'ENV-ROCK-01', bounds:[1.2,0.9,1.2], pivots:[]}, {id:'PU-GOLD-01', bounds:[0.32,0.32,0.07], pivots:['GOLD_coin']}, {id:'PU-LOOT-01', bounds:[1.0,0.75,0.6], pivots:['LOOT_lid']} ]` — 17 entries, in reference order (trees split; extras after the 10 refs).
- 17 exported builders (`export function buildSand01() { ... return root; }` … `buildLoot01()`), root = `THREE.Group` named with the exact asset ID, lowest point `y = 0`, centered. Plus `buildCrateStack()`, `buildCrateBroken()` outside ASSETS.
- End with `export const BUILDERS = {...}` and `export function buildAll() { return ASSETS.map(a => ({...a, root: BUILDERS[a.id]()})); }`.

## 8. Self-checks (run mentally, fix before finishing)

17 builders, exact root names, `y = 0`, every required pivot present with exact name, triangle budgets respected, no sharp silhouette edges, no emissive, no text in textures, three code blocks complete (no truncation).
