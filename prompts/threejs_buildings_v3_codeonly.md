# MODEL-CODE-ONLY PROMPT — Outpost Tank, 13 Buildings (v3, minimal output)

## 0. Output contract — hard constraints

Output ONLY three fenced code blocks, each preceded by exactly one line:
`=== src/helpers.js ===`
`=== src/textures.js ===`
`=== src/models.js ===`
NO prose, NO README, NO viewer html, NO zip instructions, NO explanations. The game team assembles the viewer and zip themselves.

**Total output ≈ 1,400 lines max.** Compact style: several short related statements per line where natural, comments only where a name needs explanation, no blank-line padding, no repeated imports.

**Degradation order when output space runs short** (stop when safe): (1) drop `[d]`-tagged parts; (2) fewer variation passes inside texture generators (never delete a generator); (3) fewer per-asset extras.
**NEVER drop:** any of the 13 builders, a required pivot group with its exact name, the modular wall dimensions, the `y = 0` rule, painted textures on large surfaces. A slightly simpler model is acceptable; a missing or truncated file is a failure.

## 1. Role and style

Hand-coded Three.js (r160) model code for **Outpost Tank**, a stylized low-poly mobile AND web game, Death's Door-inspired: soft rounded edges everywhere, chunky readable silhouettes, detail carried by hand-painted canvas textures, warm dusty palette. No external assets: every mesh, texture and pivot in code. ES modules; `models.js` imports `./helpers.js` and `./textures.js`; assume an import map resolves `three` and `three/addons/`.

## 2. References (attached, in this exact order)

| # | File | What it contains |
|---|---|---|
| 1 | `PAIR_WALL_01_02.png` | **LEFT HALF** = `ENV-WALL-01` straight concrete perimeter wall segment with barbed wire coil on two brackets. **RIGHT HALF** = `ENV-WALL-02` 90-degree concrete perimeter wall corner piece with barbed wire on both arms. |
| 2 | `ENV-FENCE-01_ref.png` | `ENV-FENCE-01` chain-link fence panel (3/4 reference, galvanized posts, diamond mesh, angled arms with three barbed wire strands). |
| 3 | `ENV-GATE-01_ref.png` | `ENV-GATE-01` heavy steel double gate in a concrete arch frame, shown CLOSED and OPEN side by side (both states), hazard stripes on posts (3/4 reference). |
| 4 | `ENV-TOWER-01_4view.png` | `ENV-TOWER-01` corner watchtower: concrete base, steel lattice upper section, rooftop platform, railing, canopy, searchlight, door, ladder. |
| 5 | `ENV-BUNKER-01_4view.png` | `ENV-BUNKER-01` rounded reinforced concrete bunker, horizontal firing slits, steel door, sandbags at entrance, camo net over roof. |
| 6 | `ENV-BARRACK-01_4view.png` | `ENV-BARRACK-01` corrugated metal barracks on concrete plinth, rounded arched roof, two roof vents, grilled windows, metal door, exterior pipes. |
| 7 | `ENV-HANGAR-01_4view.png` | `ENV-HANGAR-01` open-front repair hangar bay, arched corrugated roof, hazard striped entrance frame, painted floor bay lines, workbench, crate and barrel outside. |
| 8 | `PAIR_TERM_FUEL.png` | **LEFT HALF** = `ENV-TERM-01` upgrade workstation: rounded steel desk, CRT monitor, mechanical arm, red toolbox, wrench. **RIGHT HALF** = `ENV-FUEL-01` fuel depot: horizontal rounded tank on saddles, ladder, gauge, pipes, valves, bund with four drums, hazard sign post. |
| 9 | `PAIR_RADAR_UTIL.png` | **LEFT HALF** = `ENV-RADAR-01` radar station: rounded concrete control room, roof pedestal with parabolic dish, antenna mast, door, cable boxes, fan unit. **RIGHT HALF** = `ENV-UTIL-01` vertical water tank with domed lid, ladder, pipes, plus boxy diesel generator with louvered vent on one shared concrete slab. |
| 10 | `ENV-CAMO-01_4view.png` | `ENV-CAMO-01` camouflaged lookout post: U-shaped sandbag wall, raised wooden plank platform, four corner posts, camo net canopy, bench, tripod binocular, lantern, crate. |

**How to read the three combined images:** each combined image is a plain side-by-side paste of two 1024×1024 four-view sheets with a 16-pixel neutral gap. Split each combined image mentally at its vertical midpoint: `x < 0.49 * width` is the LEFT asset, `x > 0.51 * width` is the RIGHT asset. Within each half, the 2×2 grid is FRONT (top-left), SIDE (top-right), BACK (bottom-left), TOP (bottom-right). Use FRONT and BACK for width and symmetry, SIDE and TOP for depth and height.

**Before writing a single line of code, describe to yourself each of the 13 references in 3–4 sentences (silhouette, dominant parts, colors, texture character).** If you cannot account for a visible feature in the reference, you are not done reading it.

The reference always wins over this text: if the reference shows a part the text does not name, model it; if the text names a part the reference does not show, omit it. Under-modeling is the most common failure of this task — the `[d]` tags and the degradation order are your only permitted simplifications.

## 3. Rules (condensed — all mandatory)

**Units/orientation:** 1 unit = 1 m; ground `y = 0`, every asset's lowest point touches `y = 0`; each asset centered at `x = 0, z = 0` (corner wall L-origin documented); forward `-Z`.
**Modular snapping:** `ENV-WALL-01` exactly 3.0 m along X, ends at `x = ±1.5` flat/vertical, 0.4 m thick; `ENV-WALL-02` two 3.0 m arms (-X and -Z), same thickness/height; `ENV-FENCE-01` exactly 3.0 m along X, post centers `x = ±1.5`, 2.5 m tall.

### 2.2 Target bounding boxes (W × H × L in meters)

| ID | Bounding box (W × H × L) | Tolerance |
|---|---|---|
| `ENV-WALL-01` | 3.0 × 3.0 × 0.4 (barbed wire may add ≤0.25 m to height) | ±2% on X and Z |
| `ENV-WALL-02` | 3.0 × 3.0 × 3.0 (L-shaped; barbed wire may add ≤0.25 m to height) | ±2% on arms |
| `ENV-FENCE-01` | 3.0 × 2.5 × 0.35 (angled wire arms may add ≤0.3 m to Z) | ±3% |
| `ENV-GATE-01` | 4.0 × 3.5 × 0.5 | ±5% |
| `ENV-TOWER-01` | 2.5 × 6.0 × 2.5 (searchlight may add ≤0.4 m) | ±5% |
| `ENV-BUNKER-01` | 5.0 × 3.0 × 5.0 (camo net overhang ≤0.3 m) | ±5% |
| `ENV-BARRACK-01` | 8.0 × 3.8 × 6.0 | ±5% |
| `ENV-HANGAR-01` | 6.0 × 3.5 × 4.5 | ±5% |
| `ENV-TERM-01` | 1.6 × 1.5 × 1.0 | ±5% |
| `ENV-FUEL-01` | 5.0 × 2.4 × 3.5 | ±5% |
| `ENV-RADAR-01` | 3.6 × 4.6 × 3.6 (dish at top) | ±5% |
| `ENV-UTIL-01` | 4.0 × 2.8 × 2.2 | ±5% |
| `ENV-CAMO-01` | 4.0 × 2.8 × 4.0 | ±5% |

Where the reference clearly differs from the table, **follow the reference** and report the difference in the deviations list.

**Geometry:** every boxy part `RoundedBoxGeometry` (radius 8–15% of shortest side, segments 2–3); cylinders 14–20 radial segments; domes/tank ends/sandbags/lids `LatheGeometry` with rounded profile corners; arches beveled `ExtrudeGeometry` (bevel ≥ 0.03 m); smooth normals; chain-link = painted alpha diamond plane (`alphaTest 0.45`, DoubleSide) + real posts/rails; camo net = sagging subdivided plane with alpha-frayed edges; sandbags = individual rounded flattened forms in staggered rows, never a slab; corrugation = painted rib map + a few real rib strips at silhouette edges; no sharp silhouette edges anywhere.

### 2.5 Shared palette (use as starting points, adjust to match the reference)

- Dusty concrete base `#B8AE9A`, darker `#948B78`, light edge `#C9C0AC`, dark seam `#6E6658`
- Aged corrugated steel `#8C8E86`, darker `#6B6E69`, galvanized fence post `#9DA3A0`
- Dark structural steel `#3F454B`, rusted steel `#6E4A34`, rust patches `#8A4E2B`, deep rust `#5A321E`
- Hazard yellow `#C99A3B`, hazard black `#1F2022`, orange warning `#C46A2B`
- Drums / red accents `#A8432F`, toolbox red `#9E322C`
- Wood planks `#8A6A46`, dark wood `#5F4930`
- Sandbag canvas `#A89A78`, darker `#84775A`
- Camo net olive `#546046`, dark olive `#3E4A34`, khaki `#6B5B3C`
- Painted glass / lens `#2F3B40` with a pale cream highlight `#E8DEC2`
- Ground dirt tint `#8E7B62`

**Naming:** root group named exactly as the asset ID (`ENV-TOWER-01`); static parts `<PREFIX>body/roof/base…`; every pivot below is its own `THREE.Group` with origin exactly at the hinge/joint, children offset so rotation moves only that part.
**Required pivots (exact names):** `WALL01_wire_L/R`, `WALL02_wire_A/B`, `FENCE_wire_strands`, `GATE_leaf_L/R` (origins ±1.55,0,0, swing Y), `TOWER_door`, `TOWER_searchlight` (Y+X), `BUNKER_door`, `BUNKER_camo_net`, `BARRACK_door`, `HANGAR_shutter`, `HANGAR_toolbox`, `TERM_arm_base`(Y)→`TERM_arm_upper`(X)→`TERM_arm_fore`(X) nested, `FUEL_valve_1/2` (Z), `FUEL_ladder`, `RADAR_pedestal`(Y)→`RADAR_dish` nested (X), `UTIL_valve` (Z), `UTIL_gen_door`, `CAMO_bino` (Y), `CAMO_net`. Drums named `FUEL_drum_1..4`.

### 2.7 Triangle budgets (total triangles per asset, all meshes combined)

| Asset | Max triangles | Asset | Max triangles |
|---|---|---|---|
| `ENV-WALL-01` | 1,200 | `ENV-HANGAR-01` | 6,000 |
| `ENV-WALL-02` | 1,600 | `ENV-TERM-01` | 3,500 |
| `ENV-FENCE-01` | 1,800 | `ENV-FUEL-01` | 4,500 |
| `ENV-GATE-01` | 3,000 | `ENV-RADAR-01` | 4,000 |
| `ENV-TOWER-01` | 4,500 | `ENV-UTIL-01` | 4,000 |
| `ENV-BUNKER-01` | 4,000 | `ENV-CAMO-01` | 4,000 |
| `ENV-BARRACK-01` | 5,000 | | |

Use `InstancedMesh` for repeated small parts (rivets, sandbags if identical, fence barbs, ladder rungs, corrugated ribs) where it saves triangles, but ensure every instanced group still has the required `.name` and is readable by the viewer. Report the triangle count of every asset in the console and in the viewer UI.

**Materials:** `MeshStandardMaterial`; roughness 0.65–0.9 (painted/concrete/wood), metalness 0.25–0.5 (bare steel), 0 (concrete/fabric/wood); dirt band on bottom 15–25% of vertical surfaces.
**Forbidden:** emissive anywhere, lights attached to models, glow, text/letters/digits/logos on any texture (abstract painted marks only), humans, invented extra buildings/vehicles.

## 4. `src/helpers.js` — helper kit (write once, reuse everywhere)

`RB(w,h,d,r,mat)` rounded box mesh · `CYL(rt,rb,h,seg,mat)` capped cylinder · `LATHE(pts,mat)` · `TUBE(pts,r,mat)` CatmullRom tube + rounded caps · `GRP(name,x,y,z)` named pivot Group · `A(parent,...)` add+return · `hingeDoor(w,h,d,mat,side)` door group with frame+hinges+handle at correct pivot · `barbWire(pts)` rusted strand + rounded barbs ~0.25 m apart · `sandbag(mat)` one squashed bag · `ladder(w,h,rungs,mat)` · `pipeRun(pts,r,mat)` tube + flange rings · `valveWheel(r,mat)` 4-spoke wheel (spins Z) · `drum(mat)` 0.55Ø×0.9 drum, rolled rims + 2 ribs · `plank(w,h,d,mat)` · `corrPanel(w,h,mat)` base + rib strips · `flange(r,mat)` · `bolts(parent,pts)` bolt dots. Helpers set shadows, smooth normals, return the mesh/group so callers can `.name` it.

## 5. `src/textures.js` — painted canvas textures (the main source of detail)

Named generators returning cached `CanvasTexture`s, 512/1024 px, deterministic seeded randomness, `SRGBColorSpace`, cache by key:
`concrete({cracked,stained})` formwork seams + tie dots + cracks + drip stains + chipped edges · `metalPainted({base,hazard,corrugated})` panel seams + rivets + rust drips + optional hazard stripes / corrugation bands · `galvanized()` zinc mottling + rust spots · `wood({planks})` plank seams + grain + nail dots · `canvasWeave()` sandbag canvas + stitching · `camo()` olive/khaki blotches · `screen()` abstract icons, NO text · `diamondMesh()` alpha chain-link · `floorBay()` parking lines + oil + tire marks · `roughnessFrom(colorCanvas, base)` helper. Every large surface uses one; flat untextured large surfaces forbidden.

## 6. Asset briefs (reference first; `[d]` = drop first when out of space)

**M1 `ENV-WALL-01`** 3.0(X)×3.0(Y)×0.4 (+wire ≤0.25): `WALL01_base` footing 3.08×0.18×0.48 dirt band · `WALL01_body` slab 3.0×2.75×0.4 concrete tex (form seams, panel joints ~1 m, cracks, tie-dot grid, drip stains, chipped corners) · `WALL01_top_cap` 3.06×0.14×0.46 light top · brackets at x=±1.0 (plate + 2 bolts + angled post, rust) · pivots `WALL01_wire_L/R` origins at brackets: `barbWire` coil spanning wall top. [d] base warning stripe.

**M2 `ENV-WALL-02`** L-corner, arms 3.0 along -X/-Z, 3.0 tall: L footing · corner pier 0.46×3.0×0.46 · both arms same tex/cap as M1, open ends flat for snapping · caps mitered at corner · brackets ×3 · pivots `WALL02_wire_A/B` coils along both arms.

**M3 `ENV-FENCE-01`** 3.0×2.5×0.35: posts x=±1.5 Ø0.07 h2.5 domed caps + flange plates 4 bolts · rails y=2.4/0.15 + collars · full-panel alpha diamond mesh (cells ~0.12, rust, sag painted) · 35° arms on posts + mid · pivot `FENCE_wire_strands` origin top center: 3 sagging `barbWire` strands. [d] tie wires/clips.

**M4 `ENV-GATE-01`** 4.0×3.5×0.5: posts x=±1.8 0.45×2.9×0.5 hazard-striped fronts + footings · beveled arch lintel to 3.5 · leaves L/R ~1.5×2.6×0.12, pivots `GATE_leaf_L/R` origins (±1.55,0,0): frame rails/stiles, riveted inner plate, cross+diagonal braces, kick plate, offset mesh so rotation swings clean · hinge knuckles ×3/side on axis · central lock bar + hasp · threshold strip. [d] keystone.

**M5 `ENV-TOWER-01`** ~2.5×6.0×2.5: base block 2.5×2.2×2.5 + footing, conc tex rust-stained · pivot `TOWER_door` at hinge edge: 0.8×1.7 steel door + window + handle · side ladder 5–6 rungs · deck y≈3.4 2.3×2.3 diamond-plate + rim · 4 legs · X-braces 4 sides · railing h0.9 perimeter · canopy 2.3×2.3 corrugated + 4 posts + fascia · pivot `TOWER_searchlight` at canopy edge: yoke + housing + cream lens. [d] antenna mast.

**M6 `ENV-BUNKER-01`** ~5.0×3.0×5.0: plinth 5.2×0.25×5.2 · body 5.0×2.6×5.0 rounded r≥0.2 conc tex · firing slits per ref ~1.2×0.25 with recessed dark inset box + lintel/sill · pivot `BUNKER_door`: steel door + window + hinges · 12–20 individual `sandbag`s staggered at entrance sides · pivot `BUNKER_camo_net` origin roof center: sagging camo plane + rope ties. [d] vent pipe.

**M7 `ENV-BARRACK-01`** ~8.0×3.8×6.0: plinth 8.2×0.35×6.2 · walls 7.8×2.7×5.8 corrugated tex + corner rib strips · arched roof full length + ridge cap + eave rust streaks · 2 grilled windows (frame + 3-4 bars + dark glass) · pivot `BARRACK_door` + concrete step · conduit pipes + clamps + junction box · corner trims. [d] roof vents.

**M8 `ENV-HANGAR-01`** 6.0×3.5×4.5 open front -Z (player park bay — highest priority, no vehicle inside): slab 6.0×0.2×4.5 `floorBay` tex · back+side walls + low wainscot · arched corrugated roof + ridge + beveled front edge · front frame pillars hazard stripes · pivot `HANGAR_shutter` at lintel (rolled slat assembly) if ref shows · workbench back wall (top, 4 legs, shelf, vise, pegboard hooks) · pivot `HANGAR_toolbox` red box · crate + barrel outside per ref · painted hanging lamp, no emissive. [d] shelf, floor arrow decals.

**M9 `ENV-TERM-01`** ~1.6×1.5×1.0: footplate · desk body on 2 cabinet pillars · CRT monitor chunky bezel + `screen()` tex · sloped keypad + trackball · nested pivots `TERM_arm_base`(Y at desk) → `TERM_arm_upper`(X shoulder) → `TERM_arm_fore`(X elbow): 2 rounded links + claw + piston detail · red toolbox on desk · wrench · 2-3 cable tubes. [d] cabinet door pivots.

**M10 `ENV-FUEL-01`** ~5.0×2.4×3.5: pad 5.0×0.18×3.5 · 2 saddles with curved notches + rust streaks · tank ~2.8 L × 1.4 Ø domed `LATHE` ends + weld seams + filler cap + hazard band + end gauge · pivot `FUEL_ladder` · `pipeRun` tank→bund with flanges · pivots `FUEL_valve_1/2` `valveWheel`s spin Z · bund 2.0×0.35×1.4 raised rim · `FUEL_drum_1..4` individual `drum`s red/grey, slightly rotated · sign post + hazard plate, no text.

**M11 `ENV-RADAR-01`** ~3.6×4.6×3.6: plinth 3.4×0.25×3.4 · room 3.0×2.2×3.0 rounded + roof slab + parapet lip · steel door + step · 2 wall cable boxes + conduit · roof mast + crossbars · pivot `RADAR_pedestal` origin roof center: base ring + tapered column + yoke · pivot `RADAR_dish` nested at yoke (tilts X): Ø1.8 parabolic `LATHE`, rounded thick rim, pale front + seams + rivets, dark ribbed back, 3-strut feed horn · fan unit shroud + painted blades. [d] door pivot.

**M12 `ENV-UTIL-01`** ~4.0×2.8×2.2 one slab: slab 4.0×0.2×2.2 · 4 legs + foot plates · vertical tank 1.6 Ø × 2.4 domed-lid `LATHE` + weld bands + hatch + filler port · ladder group · gauge cream dial, dark needle · `pipeRun` tank→generator · pivot `UTIL_valve` spin Z · generator 1.2×1.0×0.9 rounded housing + louvered vent panel + exhaust rain cap + dial panel · pivot `UTIL_gen_door` swings Y. [d] cable loops.

**M13 `ENV-CAMO-01`** ~4.0×2.8×4.0: plank platform 3.0×3.0 at y≈0.65 individual `plank`s + 4 timber legs + braces · 2 steps · U-shaped sandbag wall 3 staggered rows (25–35 bags) around 3 sides · 4 corner posts h2.6 + rope lashings · pivot `CAMO_net`: sagging camo canopy + tie ropes + cloth strips · bench · pivot `CAMO_bino` Y at tripod head: twin-lens body + focus knob · crate. [d] `CAMO_lantern` hanging pivot.


## 7. `src/models.js` — required structure

- `export const ASSETS = [ {id:'ENV-WALL-01', bounds:[3,3,0.4], pivots:['WALL01_wire_L','WALL01_wire_R']}, ... ]` — all 13, in reference order, bounds as `[w,h,l]`.
- 13 exported builder functions (`export function buildWall01() { ... return root; }` …), root = `THREE.Group` named with the exact asset ID, lowest point `y = 0`, centered.
- End with `export function buildAll() { return ASSETS.map(a => ({...a, root: BUILDERS[a.id]()})); }`.

## 8. Self-checks (run mentally, fix before finishing)

13 builders, exact root names, `y = 0`, modular dims ±2%, every required pivot present with exact name, triangle budgets respected, no sharp silhouette edges, no emissive, no text in textures, three code blocks complete (no truncation).
