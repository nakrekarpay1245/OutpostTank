# THREE.JS MODELING PROMPT — Outpost Tank, 6 Characters (single session)

## 0. Your job
You are building the complete 3D character model set for a stylized low-poly mobile/web game called "Outpost Tank". You will write hand-coded Three.js (no external 3D files, no downloaded assets). You receive 6 reference images, one per character, each showing four views on one sheet in this order: FRONT, BACK, TOP, SIDE (sheet files are named *_4view.png). Reproduce each character to match its reference as closely as possible: same silhouette, same part count, same proportions, same paint layout and same placement of every part. Do not "improve" the design. Do not simplify away parts visible in the references.

The most common failure of this kind of task is under-modeling: too few parts, flat blobs, missing mechanical detail. Avoid that. Every visible part in the reference must exist as its own named mesh, and every moving part must be a separate, correctly pivoted group.

Deliver one zip file named `outpost_models.zip` with the structure in Section 9. Nothing outside that zip is needed.

## 1. References (attached, in this order)
1. `PL-TANK-01_4view.png` — player tank (sandy bronze, khaki, orange stripes, twin short barrels, octagonal turret, hull with side skirts over tracks)
2. `EN-D1-SAW-01_4view.png` — D1 saw robot (cylindrical body, dome lid, tread base, one saw arm, one stub arm, red band)
3. `EN-D2-BOX-01_4view.png` — D2 box gun robot (square rounded body, cream top cap, wheels/feet, one gun arm, ammo box on side, orange side panel)
4. `EN-D3-TUR-01_4view.png` — D3 turtle walker (rust-brown shell with plate pattern, four legs with round feet, head pod with two antennae and red eye, short thick cannon)
5. `EN-D4-ROK-01_4view.png` — D4 rocket tank (small tracked body, face panel with two lamps and smile line, three red rocket tubes on top, orange hazard stripes)
6. `BOSS-TANK-01_4view.png` — boss (black gunmetal tracked tank, twin cannons on turret, red painted eye, spikes, hanging red tattered banners)

Read every reference view before modeling. Use the TOP and SIDE views to set depth and height. Use FRONT and BACK to set width and symmetry.

## 2. Global rules (apply to all 6 models)
### 2.1 Units and orientation
- 1 unit = 1 meter.
- Ground plane is y = 0. Each model stands with its lowest point at y = 0 (track or foot bottom touches the ground).
- Model is centered at x = 0, z = 0 (centered on its own length and width).
- Forward is -Z. Left is -X, right is +X, up is +Y.
- Export and viewer must show the model at this scale. No auto-scaling inside the model code.

### 2.2 Dimensions (target bounding boxes; tolerance ±5%)
| Model | Bounding box (W × H × L in m) | Note |
|---|---|---|
| PL_TANK | 3.0 × 2.0 × 5.3 | hull (without barrels) is 3.0 wide × 2.0 tall × 4.0 long; the two barrels extend 1.0–1.3 m past the hull front, so the full bounding box length is about 5.3. Turret top is at the 2.0 height. |
| EN_D1 | 1.2 × 1.5 × 1.5 | tall cylinder body with tread base; saw arm extends to the side |
| EN_D2 | 1.1 × 1.6 × 1.1 | square body; gun arm extends forward |
| EN_D3 | 1.8 × 1.2 × 2.5 | shell + legs; cannon extends forward, head pod at front-left |
| EN_D4 | 1.6 × 1.4 × 2.2 | hull + rocket pod on top |
| BOSS | 4.5 × 3.5 × 6.0 | 6 m length includes the front cannons |

Where the reference suggests a different proportion, follow the reference and keep the listed bounding box as the tolerance target.

Player tank barrels: diameter about 0.25 m, length 1.0 to 1.5 m, SHORT AND THICK. Never long and thin.

### 2.3 Geometry style (rounded, not sharp)
- Every edge must be rounded. Use `RoundedBoxGeometry` from `three/addons/geometries/RoundedBoxGeometry.js` for boxy parts, radius 8–15% of the smallest side.
- Cylinders: 14–20 radial segments, with rounded rims (use `LatheGeometry` with a profile that has rounded corners for lids, caps and barrels).
- Spheres and domes: `SphereGeometry` with 14–20 width and 10–14 height segments, scaled where needed.
- Spikes, teeth and rocket noses: a cone or a short lathe with a rounded tip (tip sphere radius at least 0.02 m).
- Track links and saw teeth: use rounded geometry, never sharp triangle prisms.
- No geometry with sharp creases. Smooth normals.

### 2.4 Detail through painted textures (not extra geometry)
Do not sculpt micro detail with polygons. Instead, paint it with canvas textures:
- Write a `textures.js` module that creates `CanvasTexture`s at 512×512 or 1024×1024 using `<canvas>`.
- Each material gets a painted base color map with: base color, two to three tone variation (large soft noise), scratches (thin light lines, random angles), rust patches (orange-brown blotches with darker edges, concentrated at panel seams and lower body), panel lines (dark thin rounded rectangles), rivet dots (small dark circles along seams).
- Create a matching roughness map (lighter where painted metal is worn, darker in paint).
- Stripes, warning hazard stripes, red bands, banners and eye decals are painted into the color map on the correct UVs, not added as separate geometry.
- Set `texture.colorSpace = THREE.SRGBColorSpace` for color maps.
- Use `MeshStandardMaterial` with roughness 0.6–0.85 for paint, metalness 0.2–0.5 for steel parts, metalness 0 for rubber treads.
- No emissive colors anywhere. The eyes and lamps are painted (cream or red circles with a dark rim and a highlight dot), not glowing.

### 2.5 Mesh naming and hierarchy (required)
Every mesh and group has a `.name` string using the prefix of its model:
`PL_`, `D1_`, `D2_`, `D3_`, `D4_`, `BOSS_`.

Every moving part is a `THREE.Group` whose origin is placed exactly at the pivot point of that part. The mesh (or meshes) of the part sits inside that group, offset so the pivot stays at the group's origin. Required pivots are listed in each model section below. Example: the turret group's origin is at the turret's rotation center on the hull top, so `turret.rotation.y = 1.0` rotates only the turret.

Required names must match exactly, because the game code will look them up by name.

### 2.6 Triangle budget per model (total triangles, all meshes)
- PL_TANK: 6000 max
- D1: 4000 max
- D2: 3500 max
- D3: 4500 max
- D4: 4000 max
- BOSS: 10000 max

Use `InstancedMesh` for repeating parts (track links, road wheels, teeth, rivets) when that saves triangles. Report the triangle count per model in the console.

### 2.7 Materials and palette
Use these exact palette colors as starting points. Adjust a little only if the reference shows a different tone.

Player tank:
- Sandy bronze base #B39A72, khaki variation #9C8A62
- Orange stripe #C8783A (painted)
- Dark steel (barrels, mounts, sprockets) #3A3F44
- Rubber track #2B2C2E, track link steel #4A4E54

D1:
- Petrol grey body #4A5560, darker #3A434C
- Red band #A8432F
- Rust #7A4A2A (patches)
- Lens rim #2A2E33, lens #B9C4C9 (painted, not glowing)
- Tread rubber #2B2C2E

D2:
- Night blue body #2F3E55, panel darker #26324A
- Orange side panel #C46A2B
- Cream top cap #E2D8B8
- Steel trims #5C6470
- Wheels #3A3F44

D3:
- Shell rust brown #9A5A35, plate seam #6E3F24, rust variation #B56C3C
- Underside petrol #3F4A52
- Legs steel #5C6470
- Red eye #C0282B with dark pupil dot #1A1A1A
- Antennae steel #6A7078

D4:
- Body petrol grey #4B5560
- Hazard stripe orange #D08A2E and black #1F1F1F
- Rocket tubes red #B0362D with cone tips #7A2B24
- Lamp cream #F2E9C8 (painted, no glow)
- Track rubber #2B2C2E

BOSS:
- Black gunmetal #1E2024, lighter steel edge #3D4148
- Crimson paint #7A1F22, bright crimson accents #A8242A
- Red eye #B01E24, rim #2A2A2A
- Banners #6B1D1F with darker jagged edges and tattered texture
- Spikes #4A4E54

## 3. Player tank — PL_TANK (from PL-TANK-01_4view.png)
Shape: a boxy rounded hull with a sloped front, a low octagonal turret with rounded edges, two short thick barrels from the turret front, two track assemblies on the sides, side skirts that cover the top of the tracks.

Required parts (each separate mesh; pivots are required where stated):
- `PL_hull` — main hull body, rounded box 2.3 wide × 0.9 tall × 4.0 long, sitting from y = 0.7 to 1.6, with sloped front plate (a lathe or rotated rounded box) and engine deck (rounded box at rear).
- `PL_hull_front_glacis` — the sloped front plate, separate mesh, with two hook lugs (small torus) at the bottom front.
- `PL_skirt_L`, `PL_skirt_R` — side armor skirts that cover the top of each track, rounded slab with rivet panel texture, with orange stripe painted on them.
- `PL_engine_grille` — rear grille (rounded rectangle with slats, dark texture) and two exhaust stubs.
- `PL_hatch_*` — two small hatch domes on the hull top (rounded caps), one on the front-right.
- `PL_turret` — GROUP. Pivot at turret center on the hull top (approximately y = 1.6, x = 0, z = 0.2). Contains:
  - turret body: octagonal rounded prism (lathe with 8 sides or a rounded cylinder with 8 segments), 1.6 diameter at base, 0.8 tall, sitting on the hull.
  - turret roof with rounded top and a ring hatch (dome with a rim).
  - a rear bustle box (rounded), with a grille texture.
  - `PL_barrel_L`, `PL_barrel_R` — GROUP each, pivot at the front face of the turret at each barrel's side (x = ±0.35, z = front face). Each barrel: lathe with diameter 0.25, length 1.2, rounded muzzle end, muzzle brake (wider short ring at the tip with 2 slots painted in texture). The barrel elevation pivot can be the same as the barrel group origin.
- `PL_track_L`, `PL_track_R` — GROUP each, at x = ±1.2 (outer edge at ±1.475 so total width is 3.0), y center 0.35, height 0.7, width 0.55, length 4.0. Contains:
  - track belt: rounded capsule or rounded box loop (rubber, tread texture on the outside face, wide link pattern painted)
  - `PL_roadwheel_L_1..5` (and R_1..5): GROUP each. Wheel: lathe disc radius 0.28, width 0.18, with hub cap and rounded rim. Positioned along the track at z = -1.5, -0.75, 0, 0.75, 1.5, y = 0.35. Each is a separate group so they can spin around the local X axis.
  - `PL_sprocket_L/R` (drive wheel at rear, toothed rounded ring) and `PL_idler_L/R` (front wheel, plain ring). Sprocket teeth as 8–10 rounded instanced lobes, not spikes. Sprocket is a GROUP so it can rotate.
- `PL_tow_hook` — small torus hooks at the front and rear.

Reference notes: from the TOP view, the hull is wider at the front and the turret sits slightly toward the rear. From the SIDE view, the turret is low and the barrels point forward with a slight upward angle. Keep the barrels exactly horizontal in the default pose.

## 4. D1 testere robotu — D1 (from EN-D1-SAW-01_4view.png)
Shape: a cylindrical body like a cooking pot with a dome lid, tread base on both sides, a big round camera eye on the front, two stubby arms. One arm holds a round saw blade with rounded teeth. Total height 1.5.

Required parts:
- `D1_body` — cylinder body, radius 0.45, height 0.85, from y = 0.45 to 1.3, with rounded top and bottom rims (lathe).
- `D1_lid` — dome on top of the body, radius 0.47, height 0.22, with a rim that overlaps the body. Painted rust patches.
- `D1_red_band` — NOT a separate geometry. Paint the red band into the body's color texture at mid height (around 55% of the body height), wrapping the full circumference.
- `D1_eye_rig` — lens assembly on the front of the body: rim torus or lathe at radius 0.18, plus a lens sphere cap, rim color steel. Painted highlight dot.
- `D1_tread_base_L`, `D1_tread_base_R` — GROUP each. Two tread blocks at x = ±0.42, y = 0.18 (height 0.36), length 0.85 (front-back), width 0.22 (side-to-side, protruding outward). Each contains: rounded rubber belt body, tread texture, two road wheels (`D1_roadwheel_L_front`, `D1_roadwheel_L_back`, and the R side, GROUP each, radius 0.14, rounded).
- `D1_arm_saw` — GROUP. Pivot at the shoulder (x = -0.5, y = 0.85, z = 0). Contains a short upper arm (rounded box), an elbow joint (sphere), a forearm (rounded box) that holds the saw. The forearm extends forward-left.
- `D1_saw` — GROUP child of the forearm. Disc radius 0.28, thickness 0.05 with rounded edge, with 16 rounded teeth made by InstancedMesh (small rounded lobes, not sharp triangles). The saw disc rotates around its own local axis (`D1_saw` rotation.z), so the group origin is the axle center.
- `D1_arm_stub` — GROUP. Pivot at the right shoulder (x = +0.5, y = 0.85). Short stubby arm with a rounded claw (two small rounded fingers).
- `D1_ring_bolt` — 4 small rounded bolts on the tread base (instanced).

Reference notes: from the TOP view, the body is perfectly round. From the BACK view, the saw arm is hidden on the left and the stub arm is on the right.

## 5. D2 kare gövde silahlı robot — D2 (from EN-D2-BOX-01_4view.png)
Shape: square body with heavily rounded corners, two small rounded wheels as feet, one round eye sensor on the front panel, one gun arm, one stub arm, ammo box on side, cream top cap, orange side panel. Height 1.6.

Required parts:
- `D2_body` — RoundedBox 0.9 wide × 0.9 tall × 0.8 long, radius 0.14, from y = 0.45 to 1.35.
- `D2_top_cap` — cream rounded slab (RoundedBox 0.92 × 0.1 × 0.82, radius 0.04) on top of the body.
- `D2_front_eye` — round sensor on the front panel: rim torus (radius 0.16), lens sphere cap (radius 0.13), painted dark lens with highlight.
- `D2_side_panel_L`, `D2_side_panel_R` — thin rounded slabs on each side, orange, with rivets painted in texture (not geometry).
- `D2_ammo_box` — GROUP on the right side. Rounded box 0.3 × 0.3 × 0.35, with a rounded lid (half cylinder on top, lathe), two latch blobs on the lid front. The box is a separate mesh so it reads clearly.
- `D2_wheel_L`, `D2_wheel_R` — GROUP each. Wheel: lathe disc radius 0.2, width 0.16, rounded rim, hub cap. Positioned at x = ±0.5, y = 0.2, z = 0.1 (feet at the bottom front). Each wheel group rotates around its local X axis.
- `D2_leg_L`, `D2_leg_R` — short rounded struts connecting body to wheels (rounded box 0.1 × 0.25 × 0.1).
- `D2_gun_arm` — GROUP. Pivot at the right shoulder (x = +0.5, y = 0.95, z = 0). Upper arm (rounded box), elbow joint (sphere), forearm (rounded box). The gun is attached to the forearm.
- `D2_gun` — GROUP child of the forearm, pointing forward. Thick short barrel (lathe): body radius 0.12, length 0.35, wide stubby muzzle with rounded lip and a dark bore disc painted on the muzzle end. Mounted on a small rounded block.
- `D2_stub_arm` — GROUP. Pivot at the left shoulder (x = -0.5, y = 0.95). Short arm with a rounded hand (two rounded fingers).

Reference notes: from the BACK view, the ammo box is on the right side. From the TOP view, the cream cap is centered.

## 6. D3 kaplumbağa yürüyen tank — D3 (from EN-D3-TUR-01_4view.png)
Shape: a domed rust-brown carapace shell with a plate pattern, dark petrol underside, four legs with round feet, a head pod on a short neck with antennae and a red eye at the front-left, a short thick cannon at the front. Length 2.5.

Required parts:
- `D3_underbody` — ellipsoid (sphere scaled 1.0 × 0.55 × 1.2) in petrol grey, from y = 0.45 to 0.85.
- `D3_shell` — dome shell (sphere scaled 1.1 × 0.65 × 1.2, top half only, from y = 0.75 to 1.3). Rust brown. The plate pattern (hexagonal-looking plates with raised seams) is painted into the texture, not modeled. Add a rim lathe at the bottom edge of the shell.
- `D3_cannon` — GROUP. Pivot at the front of the underbody (x = 0, y = 0.7, z = -1.2). Contains a mount block (rounded box), a cannon body (lathe, radius 0.2, length 0.9, pointing forward), and a muzzle ring (radius 0.23). Short and thick. Slot painted on top of the cannon.
- `D3_leg_FL`, `D3_leg_FR`, `D3_leg_BL`, `D3_leg_BR` — GROUP each. Pivot at hip (on the underbody, sides). Each leg contains: upper segment (rounded box), knee joint (sphere), lower segment (rounded box), round foot (short cylinder radius 0.2 with rounded rim). The feet touch y = 0 when standing.
- `D3_head_pod` — GROUP. Pivot at the neck base (x = -0.8, y = 1.0, z = -1.0). Contains a short neck (cylinder radius 0.08), a rounded head sphere (radius 0.2), two antennae (thin cylinders with small sphere tips), and a red eye on the front of the head (painted, not glowing).
- `D3_plate_rim` — the carapace rim band (lathe) around the shell edge, petrol color.

Reference notes: from the TOP view, the cannon is at the front center-left and the head pod is at the front-left. Match this placement.

## 7. D4 roket tank robotu — D4 (from EN-D4-ROK-01_4view.png)
Shape: a small rounded tracked body with fenders, a face panel with two cream lamps and a painted smile line, a pod on top with three red rocket tubes, orange hazard stripes on the fenders. Length 2.2.

Required parts:
- `D4_hull` — RoundedBox 1.0 wide × 0.6 tall × 1.5 long, radius 0.12, from y = 0.35 to 0.95.
- `D4_face` — front face panel (rounded box 0.7 × 0.4 × 0.08 on the front) in petrol grey. The two lamps are cream painted circles (sphere caps with dark rims, painted highlights in the texture). The smile line is a thin dark arc painted into the face texture.
- `D4_fender_L`, `D4_fender_R` — rounded slab fenders over the tracks, orange hazard stripes painted on each.
- `D4_track_L`, `D4_track_R` — GROUP each. Rubber track belt (rounded capsule loop, 1.5 long × 0.3 tall × 0.25 wide), two road wheels (`D4_roadwheel_L_1`, `D4_roadwheel_L_2`, and R side), each a GROUP that rotates around its local X axis, plus a drive sprocket at the rear.
- `D4_rocket_pod` — GROUP. Pivot at the top center of the hull (x = 0, y = 0.95, z = 0). Contains a round base disc (radius 0.3, height 0.08), a pod mount block (rounded box), and a horizontal bar holding three rocket tubes.
- `D4_rocket_1`, `D4_rocket_2`, `D4_rocket_3` — GROUP each, arranged side by side along X at x = -0.25, 0, +0.25. Each rocket: tube (lathe radius 0.13, length 0.7, rounded back), with a cone-shaped rounded nose tip (cone with rounded tip) pointing forward (-Z). Painted red. Each has a dark ring at the back of the tube painted in texture.

Reference notes: from the FRONT view, the three rockets are horizontal in a row. From the SIDE view, the rocket pod sits on top of the rear half of the hull. Match this.

## 8. Boss — BOSS (from BOSS-TANK-01_4view.png)
Shape: a big black gunmetal tracked tank with a rounded dome-shaped hull, a turret dome with twin cannons, one large painted red eye on the front, spikes on the shoulders, side armor plates, and hanging red tattered banners on the front and sides.

Required parts:
- `BOSS_hull` — RoundedBox 3.2 wide × 1.2 tall × 4.6 long, radius 0.2, from y = 1.0 to 2.2, with a rounded front and a rounded rear.
- `BOSS_hull_dome` — dome bulge on the hull top behind the turret (sphere scaled, top half).
- `BOSS_front_plate` — armored front plate, rounded slab with a painted red eye (a flat disc on the front with a dark rim, painted red iris and a dark pupil).
- `BOSS_eye` — the red eye disc. Flat circle (CircleGeometry with rounded rim) placed on the front plate, slightly in front of it to avoid z-fighting. Paint red iris and dark pupil in the texture. No glow.
- `BOSS_side_plate_L`, `BOSS_side_plate_R` — rounded armor plates over the tracks, with rivet lines painted and crimson accents.
- `BOSS_spike_*` — spikes on the shoulders: 6 spikes on each side (instanced). Each spike: cone with a rounded tip (tip sphere radius 0.03), base radius 0.14, height 0.35.
- `BOSS_banner_front_L`, `BOSS_banner_front_R`, `BOSS_banner_side_L`, `BOSS_banner_side_R` — hanging crimson banners. Build each as a ShapeGeometry with a jagged bottom edge (tattered) and a slight vertex wave (displace vertices on Z with a sine wave), with a dark red texture painted with stains and tears. Keep banners as separate meshes so the animation can wave them.
- `BOSS_turret` — GROUP. Pivot at turret center on the hull top (x = 0, y = 2.2, z = 0.2). Contains:
  - turret body: rounded dome (lathe), 1.8 diameter, 0.9 tall, black gunmetal.
  - turret ring plate: rounded ring around the base.
  - `BOSS_cannon_L`, `BOSS_cannon_R` — GROUP each, pivot at the front face of the turret at x = ±0.35 (side by side). Each cannon: thick barrel (lathe radius 0.25, length 2.6, rounded muzzle end), muzzle brake (wider rounded ring at the tip with 2 slots painted), mount block (rounded box).
- `BOSS_track_L`, `BOSS_track_R` — GROUP each. At x = ±2.0, y = 0.6, height 1.1, length 4.6. Contains:
  - belt (rubber-look steel track, dark gunmetal, painted link pattern)
  - `BOSS_roadwheel_L_1..5` and R (GROUP each, radius 0.42, width 0.3, rounded rim, spins around local X)
  - `BOSS_sprocket_L`, `BOSS_sprocket_R` (rear, GROUP each, toothed rounded ring with 10 lobes instanced)
  - `BOSS_idler_L`, `BOSS_idler_R` (front, GROUP each, plain rounded ring)
- `BOSS_exhaust_*` — two rounded exhaust stacks on the rear deck.

Reference notes: from the FRONT view, the eye is in the center of the front plate and the banners hang from the front and both sides. From the TOP view, the twin cannons are side by side at the front of the turret.

## 9. Deliverables (zip structure)
```
outpost_models/
  index.html          (viewer page: buttons for each model, orbit controls, wireframe toggle, bounding box readout, triangle count, turntable toggle, animation test buttons)
  src/main.js         (viewer logic, export buttons)
  src/textures.js     (canvas texture generators, shared by all models)
  src/export.js       (GLTFExporter wrapper, download button handler)
  src/models/pl_tank.js
  src/models/d1.js
  src/models/d2.js
  src/models/d3.js
  src/models/d4.js
  src/models/boss.js
  README.md           (list of every mesh and group name with its pivot, plus the bounding box and triangle count for each model)
```
Use an import map in index.html:
```html
<script type="importmap">
{ "imports": {
  "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
  "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"
} }
</script>
```

Each model file exports one function: `export function build() { return group; }` where `group` is a `THREE.Group` at the origin with all required named parts inside.

The viewer must:
- show one model at a time on a neutral warm grey background with a ground disc and soft shadows,
- let the user switch models with buttons,
- show a small test animation for moving parts (turret rotate, barrels elevate, legs step, saw spins, rocket pod rotates, banners wave) with a toggle,
- print the bounding box size and triangle count for the current model in the UI,
- export the current model as `.glb` through `GLTFExporter` with a download button.

## 10. Checks before you finish
1. Each model's bounding box is within ±5% of the table in Section 2.2.
2. Each model's lowest point is at y = 0 (ground contact).
3. Each model faces -Z.
4. Every part listed in Sections 3–8 exists with the exact name. Run a check in code that lists missing names and prints an error.
5. Triangle counts are within Section 2.6 budgets.
6. No sharp edges: check that every geometry uses rounded edges, rounded caps or smooth normals.
7. No emissive materials.
8. Moving parts work in the test animation without moving other parts.
9. Every file runs when opened with a local static server (`python -m http.server`) and when loaded from a file path zipped with the rest.

Then output the zip and a short list of any deviations from the references, with the reason. Do not hide deviations.
