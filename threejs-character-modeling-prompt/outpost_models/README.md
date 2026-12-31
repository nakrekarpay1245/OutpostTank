# Outpost Tank – model set

## Run
- `python -m http.server` inside this folder, then open http://localhost:8000 (three.js 0.160.0 comes from unpkg, so this needs internet).
- Or double-click `index.html`. Browsers block ES modules on file://, so it loads `standalone.bundle.js` (three.js included, works offline).
- `standalone.bundle.js` is a generated copy of src/. Rebuild it after editing: `npx esbuild src/main.js --bundle --minify --format=iife --outfile=standalone.bundle.js`

## Conventions
1 unit = 1 m, ground y = 0, forward -Z, +X = model's right. The chassis / body is centred on x = z = 0; guns, arms and cannons overhang it.
Use `build()` from a file in src/models/. Look parts up with `getObjectByName`.
Extra files: src/geo.js (shared geometry), src/checks.js (acceptance checks, run by the viewer for each model).

## Summary
| Model | W × H × L (m) | Target | Triangles / budget | Bounds centre x, z | Checks |
|---|---|---|---|---|---|
| PL_TANK | 2.97 × 2.05 × 5.24 | 3 × 2 × 5.3 | 5846 / 6000 | 0.00, -0.43 | pass |
| D1 | 1.26 × 1.51 × 1.51 | 1.2 × 1.5 × 1.5 | 3962 / 4000 | 0.00, -0.26 | pass |
| D2 | 1.15 × 1.56 × 1.05 | 1.1 × 1.6 × 1.1 | 3476 / 3500 | 0.00, -0.09 | pass |
| D3 | 1.84 × 1.19 × 2.52 | 1.8 × 1.2 × 2.5 | 4432 / 4500 | 0.00, -0.10 | pass |
| D4 | 1.65 × 1.40 × 2.18 | 1.6 × 1.4 × 2.2 | 3960 / 4000 | 0.00, 0.00 | pass |
| BOSS | 4.71 × 3.52 × 5.88 | 4.5 × 3.5 × 6 | 9776 / 10000 | 0.00, -0.46 | pass |

## Deviations from the brief and references
- Sides (all from following your written pivots over the sheets): the D1 saw is on -X, the D2 gun arm and ammo box on +X, and the D3 head pod on -X. The front views on the sheets show each on the opposite side.
- Centering: the chassis/body is centred, not the full bounding box, so the specified pivots stay meaningful. See the "Bounds centre" column for the offset.
- PL hull and turret heights: hull top 1.30 m and turret pivot y = 1.30 (brief: 1.6), because a 0.8 m turret on a 1.6 m hull cannot end at 2.0 m. The turret is 0.6 m plus hatch.
- PL turret footprint is about 1.76 × 1.9 m (brief: 1.6 m diameter), following the elongated octagon in the sheet's top view.
- PL barrels: each has a thick 0.65 m sleeve ahead of the 1.5 m barrel so the tips reach about 1.1 m past the hull and total length is 5.24 m. The sheet shows much less overhang. Barrel colour is bronze-steel as on the sheet, not #3A3F44.
- PL road wheels are at z = 0, ±0.6, ±1.2 (brief: ±0.75, ±1.5) to leave room for the idler and sprocket. Road wheels are painted tan as on the sheet.
- D2: wheels at x = ±0.36 (brief: ±0.5), as on the sheet and to meet the 1.1 m width. The ammo box is only 0.11 m deep in x for the same reason. The gun sits low, below the side panel. Body raised to y 0.52–1.42 to reach the 1.6 m height. The cream cap is bevelled and smaller than 0.92 × 0.82.
- D3: the brief's shell height, cannon pivot (z = -1.2) and head pivot (-0.8, 1.0, -1.0) do not fit inside 1.2 × 2.5 m. Shell spans about y 0.62–1.18, cannon pivot is (0, 0.7, -0.46), head pivot is (-0.5, 0.8, -0.36).
- D4: tracks and fenders are 2.18 m long (brief: 1.5) to meet the 2.2 m length. The sheet and the hull suggest about 1.5 m, so it looks longer than your reference. Small middle rollers were added as on the sheet.
- D1: a small top wheel per tread gives the triangular track seen on the sheet. Tread height is about 0.37 m. Saw and shoulder parts put width at 1.26 m, at the +5 % limit.
- BOSS: road wheel radius is 0.29 m (brief: 0.42), because five 0.42 m wheels plus idler and sprocket do not fit 4.6 m. Cannons sit on a mount on top of the turret, as on the sheet. Added: rear banner, turret drape, banner bars.
- BOSS silhouette is still boxier than the sheet: the specified 3.2 × 4.6 m rounded-box hull shows through, and the sheet reads as one big dome. Width is 4.71 m (+4.7 %).
- Triangle budgets forced low detail: small teeth and bolts are 10-triangle lobes, many wheels and cylinders use 6–14 segments (brief: 14–20), and small boxes use a custom 44-triangle smooth bevel instead of RoundedBoxGeometry. Bevels on several small parts are wider or narrower than 8–15 %.
- Track links, hidden wheel faces and flat painted discs (bores) are simplified, and some joints have visible facets up close. Banners and the drape are single-sided sheets rendered double-sided.
- Painted detail is procedural, so rust, scratch and panel placement is approximate and flatter than the painted look on the sheets.
- Extra files beyond the brief's list: src/geo.js, src/checks.js and standalone.bundle.js (needed for file:// opening).
- GLB export keeps instanced parts as EXT_mesh_gpu_instancing. Check that your game engine supports it.

## PL_TANK
Position is the node origin (= pivot for groups) in model space, metres, rest pose.

| Name | Type | Parent | Pivot / origin x, y, z |
|---|---|---|---|
| PL_TANK | **Group** | – | 0.00, 0.00, 0.00 |
| PL_hull | Mesh | PL_TANK | 0.00, 1.08, 0.24 |
| PL_hull_lower | Mesh | PL_TANK | 0.00, 0.72, 0.18 |
| PL_hull_front_glacis | Mesh | PL_TANK | 0.00, 0.00, 0.00 |
| PL_glacis_lug_L | Mesh | PL_TANK | -0.55, 0.68, -1.97 |
| PL_hull_visor_L | Mesh | PL_TANK | -0.44, 1.11, -1.79 |
| PL_hull_visor_slit_L | Mesh | PL_TANK | -0.44, 1.13, -1.81 |
| PL_glacis_lug_R | Mesh | PL_TANK | 0.55, 0.68, -1.97 |
| PL_hull_visor_R | Mesh | PL_TANK | 0.44, 1.11, -1.79 |
| PL_hull_visor_slit_R | Mesh | PL_TANK | 0.44, 1.13, -1.81 |
| PL_tow_hook | **Group** | PL_TANK | 0.00, 0.00, 0.00 |
| PL_tow_hook_1 | Mesh | PL_tow_hook | -0.60, 0.60, -1.92 |
| PL_tow_hook_2 | Mesh | PL_tow_hook | 0.60, 0.60, -1.92 |
| PL_tow_hook_3 | Mesh | PL_tow_hook | -0.55, 0.62, 2.04 |
| PL_tow_hook_4 | Mesh | PL_tow_hook | 0.55, 0.62, 2.04 |
| PL_engine_deck | Mesh | PL_TANK | 0.00, 1.31, 1.42 |
| PL_deck_grille_L | Mesh | PL_TANK | -0.66, 1.36, 1.48 |
| PL_deck_grille_R | Mesh | PL_TANK | 0.66, 1.36, 1.48 |
| PL_engine_grille | Mesh | PL_TANK | 0.00, 1.00, 2.00 |
| PL_exhaust_L | Mesh | PL_TANK | -0.62, 1.10, 2.08 |
| PL_exhaust_cap_L | Mesh | PL_TANK | -0.62, 1.36, 2.08 |
| PL_exhaust_R | Mesh | PL_TANK | 0.62, 1.10, 2.08 |
| PL_exhaust_cap_R | Mesh | PL_TANK | 0.62, 1.36, 2.08 |
| PL_hatch_front_right | Mesh | PL_TANK | 0.72, 1.29, -1.22 |
| PL_hatch_front_left | Mesh | PL_TANK | -0.72, 1.29, -1.22 |
| PL_skirt_L | Mesh | PL_TANK | -1.22, 0.00, 0.00 |
| PL_stowage_L_1 | Mesh | PL_TANK | -1.30, 1.11, 0.12 |
| PL_stowage_L_2 | Mesh | PL_TANK | -1.30, 1.11, 0.98 |
| PL_fender_box_L | Mesh | PL_TANK | -1.24, 1.08, -1.45 |
| PL_taillamp_L | Mesh | PL_TANK | -1.25, 0.90, 2.03 |
| PL_skirt_R | Mesh | PL_TANK | 1.22, 0.00, 0.00 |
| PL_stowage_R_1 | Mesh | PL_TANK | 1.30, 1.11, 0.12 |
| PL_stowage_R_2 | Mesh | PL_TANK | 1.30, 1.11, 0.98 |
| PL_fender_box_R | Mesh | PL_TANK | 1.24, 1.08, -1.45 |
| PL_taillamp_R | Mesh | PL_TANK | 1.25, 0.90, 2.03 |
| PL_track_L | **Group** | PL_TANK | -1.20, 0.35, 0.00 |
| PL_track_belt_L | Mesh | PL_track_L | -1.20, 0.00, 0.00 |
| PL_track_links_L | InstancedMesh ×28 | PL_track_L | -1.20, 0.37, 0.00 |
| PL_roadwheel_L_1 | **Group** | PL_track_L | -1.33, 0.35, -1.20 |
| PL_roadwheel_L_1_disc | Mesh | PL_roadwheel_L_1 | -1.33, 0.35, -1.20 |
| PL_roadwheel_L_2 | **Group** | PL_track_L | -1.33, 0.35, -0.60 |
| PL_roadwheel_L_2_disc | Mesh | PL_roadwheel_L_2 | -1.33, 0.35, -0.60 |
| PL_roadwheel_L_3 | **Group** | PL_track_L | -1.33, 0.35, 0.00 |
| PL_roadwheel_L_3_disc | Mesh | PL_roadwheel_L_3 | -1.33, 0.35, 0.00 |
| PL_roadwheel_L_4 | **Group** | PL_track_L | -1.33, 0.35, 0.60 |
| PL_roadwheel_L_4_disc | Mesh | PL_roadwheel_L_4 | -1.33, 0.35, 0.60 |
| PL_roadwheel_L_5 | **Group** | PL_track_L | -1.33, 0.35, 1.20 |
| PL_roadwheel_L_5_disc | Mesh | PL_roadwheel_L_5 | -1.33, 0.35, 1.20 |
| PL_idler_L | **Group** | PL_track_L | -1.33, 0.42, -1.69 |
| PL_idler_L_ring | Mesh | PL_idler_L | -1.33, 0.42, -1.69 |
| PL_sprocket_L | **Group** | PL_track_L | -1.33, 0.42, 1.69 |
| PL_sprocket_L_ring | Mesh | PL_sprocket_L | -1.33, 0.42, 1.69 |
| PL_sprocket_L_teeth | InstancedMesh ×9 | PL_sprocket_L | -1.33, 0.42, 1.69 |
| PL_track_R | **Group** | PL_TANK | 1.20, 0.35, 0.00 |
| PL_track_belt_R | Mesh | PL_track_R | 1.20, 0.00, 0.00 |
| PL_track_links_R | InstancedMesh ×28 | PL_track_R | 1.20, 0.37, 0.00 |
| PL_roadwheel_R_1 | **Group** | PL_track_R | 1.33, 0.35, -1.20 |
| PL_roadwheel_R_1_disc | Mesh | PL_roadwheel_R_1 | 1.33, 0.35, -1.20 |
| PL_roadwheel_R_2 | **Group** | PL_track_R | 1.33, 0.35, -0.60 |
| PL_roadwheel_R_2_disc | Mesh | PL_roadwheel_R_2 | 1.33, 0.35, -0.60 |
| PL_roadwheel_R_3 | **Group** | PL_track_R | 1.33, 0.35, 0.00 |
| PL_roadwheel_R_3_disc | Mesh | PL_roadwheel_R_3 | 1.33, 0.35, 0.00 |
| PL_roadwheel_R_4 | **Group** | PL_track_R | 1.33, 0.35, 0.60 |
| PL_roadwheel_R_4_disc | Mesh | PL_roadwheel_R_4 | 1.33, 0.35, 0.60 |
| PL_roadwheel_R_5 | **Group** | PL_track_R | 1.33, 0.35, 1.20 |
| PL_roadwheel_R_5_disc | Mesh | PL_roadwheel_R_5 | 1.33, 0.35, 1.20 |
| PL_idler_R | **Group** | PL_track_R | 1.33, 0.42, -1.69 |
| PL_idler_R_ring | Mesh | PL_idler_R | 1.33, 0.42, -1.69 |
| PL_sprocket_R | **Group** | PL_track_R | 1.33, 0.42, 1.69 |
| PL_sprocket_R_ring | Mesh | PL_sprocket_R | 1.33, 0.42, 1.69 |
| PL_sprocket_R_teeth | InstancedMesh ×9 | PL_sprocket_R | 1.33, 0.42, 1.69 |
| PL_turret | **Group** | PL_TANK | 0.00, 1.30, 0.20 |
| PL_turret_body | Mesh | PL_turret | 0.00, 1.30, 0.20 |
| PL_turret_roof | Mesh | PL_turret | 0.00, 1.30, 0.20 |
| PL_turret_hatch | Mesh | PL_turret | 0.22, 1.93, 0.42 |
| PL_turret_hatch_knob | Mesh | PL_turret | 0.22, 2.03, 0.42 |
| PL_turret_hatch_small | Mesh | PL_turret | -0.27, 1.93, 0.46 |
| PL_turret_sight | Mesh | PL_turret | -0.24, 1.97, -0.08 |
| PL_turret_bustle | Mesh | PL_turret | 0.00, 1.53, 1.18 |
| PL_turret_bustle_grille | Mesh | PL_turret | 0.00, 1.53, 1.33 |
| PL_turret_mantlet | Mesh | PL_turret | 0.00, 1.60, -0.76 |
| PL_barrel_L | **Group** | PL_turret | -0.35, 1.60, -0.85 |
| PL_barrel_L_sleeve | Mesh | PL_barrel_L | -0.35, 1.60, -0.85 |
| PL_barrel_L_tube | Mesh | PL_barrel_L | -0.35, 1.60, -0.85 |
| PL_barrel_L_brake | Mesh | PL_barrel_L | -0.35, 1.60, -0.85 |
| PL_barrel_L_bore | Mesh | PL_barrel_L | -0.35, 1.60, -3.00 |
| PL_barrel_R | **Group** | PL_turret | 0.35, 1.60, -0.85 |
| PL_barrel_R_sleeve | Mesh | PL_barrel_R | 0.35, 1.60, -0.85 |
| PL_barrel_R_tube | Mesh | PL_barrel_R | 0.35, 1.60, -0.85 |
| PL_barrel_R_brake | Mesh | PL_barrel_R | 0.35, 1.60, -0.85 |
| PL_barrel_R_bore | Mesh | PL_barrel_R | 0.35, 1.60, -3.00 |

## D1
Position is the node origin (= pivot for groups) in model space, metres, rest pose.

| Name | Type | Parent | Pivot / origin x, y, z |
|---|---|---|---|
| D1 | **Group** | – | 0.00, 0.00, 0.00 |
| D1_body | Mesh | D1 | 0.00, 0.00, 0.00 |
| D1_lid | Mesh | D1 | 0.00, 0.00, 0.00 |
| D1_eye_rig | **Group** | D1 | 0.00, 0.93, -0.45 |
| D1_eye_mount | Mesh | D1_eye_rig | 0.00, 0.93, -0.47 |
| D1_eye_rim | Mesh | D1_eye_rig | 0.00, 0.93, -0.53 |
| D1_eye_lens | Mesh | D1_eye_rig | 0.00, 0.93, -0.53 |
| D1_back_vent | Mesh | D1 | 0.24, 1.11, 0.39 |
| D1_back_box | Mesh | D1 | 0.15, 0.70, 0.44 |
| D1_back_cable | Mesh | D1 | 0.00, 0.00, 0.00 |
| D1_chassis | Mesh | D1 | 0.00, 0.23, 0.00 |
| D1_axle_block | Mesh | D1 | 0.00, 0.21, -0.22 |
| D1_waist | Mesh | D1 | 0.00, 0.38, 0.00 |
| D1_ring_bolt | InstancedMesh ×4 | D1 | 0.00, 0.00, 0.00 |
| D1_tread_base_L | **Group** | D1 | -0.42, 0.18, 0.00 |
| D1_tread_belt_L | Mesh | D1_tread_base_L | -0.42, 0.00, 0.00 |
| D1_tread_links_L | InstancedMesh ×18 | D1_tread_base_L | -0.42, 0.19, 0.00 |
| D1_tread_plate_L | Mesh | D1_tread_base_L | -0.42, 0.19, 0.00 |
| D1_roadwheel_L_front | **Group** | D1_tread_base_L | -0.47, 0.17, -0.27 |
| D1_roadwheel_L_front_disc | Mesh | D1_roadwheel_L_front | -0.47, 0.17, -0.27 |
| D1_roadwheel_L_back | **Group** | D1_tread_base_L | -0.47, 0.17, 0.27 |
| D1_roadwheel_L_back_disc | Mesh | D1_roadwheel_L_back | -0.47, 0.17, 0.27 |
| D1_topwheel_L | **Group** | D1_tread_base_L | -0.47, 0.27, 0.00 |
| D1_topwheel_L_disc | Mesh | D1_topwheel_L | -0.47, 0.27, 0.00 |
| D1_tread_base_R | **Group** | D1 | 0.42, 0.18, 0.00 |
| D1_tread_belt_R | Mesh | D1_tread_base_R | 0.42, 0.00, 0.00 |
| D1_tread_links_R | InstancedMesh ×18 | D1_tread_base_R | 0.42, 0.19, 0.00 |
| D1_tread_plate_R | Mesh | D1_tread_base_R | 0.42, 0.19, 0.00 |
| D1_roadwheel_R_front | **Group** | D1_tread_base_R | 0.47, 0.17, -0.27 |
| D1_roadwheel_R_front_disc | Mesh | D1_roadwheel_R_front | 0.47, 0.17, -0.27 |
| D1_roadwheel_R_back | **Group** | D1_tread_base_R | 0.47, 0.17, 0.27 |
| D1_roadwheel_R_back_disc | Mesh | D1_roadwheel_R_back | 0.47, 0.17, 0.27 |
| D1_topwheel_R | **Group** | D1_tread_base_R | 0.47, 0.27, 0.00 |
| D1_topwheel_R_disc | Mesh | D1_topwheel_R | 0.47, 0.27, 0.00 |
| D1_arm_saw | **Group** | D1 | -0.50, 0.85, 0.00 |
| D1_saw_shoulder | Mesh | D1_arm_saw | -0.52, 0.85, 0.00 |
| D1_saw_shoulder_bolt | Mesh | D1_arm_saw | -0.57, 0.85, 0.00 |
| D1_saw_upperarm | Mesh | D1_arm_saw | -0.54, 0.72, 0.04 |
| D1_saw_elbow | Mesh | D1_arm_saw | -0.55, 0.62, 0.07 |
| D1_saw_elbow_pin | Mesh | D1_arm_saw | -0.55, 0.62, 0.07 |
| D1_saw_forearm | **Group** | D1_arm_saw | -0.55, 0.62, 0.07 |
| D1_saw_forearm_cuff | Mesh | D1_saw_forearm | -0.55, 0.59, -0.11 |
| D1_saw_forearm_rail_top | Mesh | D1_saw_forearm | -0.59, 0.57, -0.46 |
| D1_saw_forearm_rail_bottom | Mesh | D1_saw_forearm | -0.59, 0.51, -0.46 |
| D1_saw | **Group** | D1_saw_forearm | -0.53, 0.50, -0.71 |
| D1_saw_disc | Mesh | D1_saw | -0.53, 0.50, -0.71 |
| D1_saw_teeth | InstancedMesh ×16 | D1_saw | -0.53, 0.50, -0.71 |
| D1_saw_hub | Mesh | D1_saw | -0.53, 0.50, -0.71 |
| D1_saw_hub_bolt | Mesh | D1_saw | -0.59, 0.50, -0.71 |
| D1_arm_stub | **Group** | D1 | 0.50, 0.85, 0.00 |
| D1_stub_shoulder | Mesh | D1_arm_stub | 0.51, 0.85, 0.00 |
| D1_stub_shoulder_bolt | Mesh | D1_arm_stub | 0.57, 0.85, 0.00 |
| D1_stub_upperarm | Mesh | D1_arm_stub | 0.53, 0.72, 0.01 |
| D1_stub_elbow | Mesh | D1_arm_stub | 0.54, 0.62, 0.03 |
| D1_stub_forearm | Mesh | D1_arm_stub | 0.54, 0.53, -0.06 |
| D1_stub_wrist | Mesh | D1_arm_stub | 0.54, 0.42, -0.14 |
| D1_claw_finger_1 | Mesh | D1_arm_stub | 0.49, 0.36, -0.16 |
| D1_claw_tip_1 | Mesh | D1_arm_stub | 0.49, 0.31, -0.19 |
| D1_claw_finger_2 | Mesh | D1_arm_stub | 0.58, 0.36, -0.16 |
| D1_claw_tip_2 | Mesh | D1_arm_stub | 0.58, 0.31, -0.19 |

## D2
Position is the node origin (= pivot for groups) in model space, metres, rest pose.

| Name | Type | Parent | Pivot / origin x, y, z |
|---|---|---|---|
| D2 | **Group** | – | 0.00, 0.00, 0.00 |
| D2_body | Mesh | D2 | 0.00, 0.97, 0.00 |
| D2_top_cap | Mesh | D2 | 0.00, 0.00, 0.00 |
| D2_corners | InstancedMesh ×8 | D2 | 0.00, 0.00, 0.00 |
| D2_front_plate | Mesh | D2 | 0.00, 0.98, -0.39 |
| D2_front_eye | **Group** | D2 | 0.00, 1.02, -0.42 |
| D2_eye_housing | Mesh | D2_front_eye | 0.00, 1.02, -0.42 |
| D2_eye_rim | Mesh | D2_front_eye | 0.00, 1.02, -0.46 |
| D2_eye_lens | Mesh | D2_front_eye | 0.00, 1.02, -0.45 |
| D2_back_panel | Mesh | D2 | 0.00, 0.99, 0.41 |
| D2_side_panel_L | Mesh | D2 | -0.45, 0.97, 0.00 |
| D2_side_panel_R | Mesh | D2 | 0.45, 0.97, 0.00 |
| D2_shoulder_mount_L | Mesh | D2 | -0.48, 0.95, 0.00 |
| D2_ammo_box | **Group** | D2 | 0.51, 1.09, 0.00 |
| D2_ammo_case | Mesh | D2_ammo_box | 0.51, 1.09, 0.00 |
| D2_ammo_lid | Mesh | D2_ammo_box | 0.51, 1.23, 0.00 |
| D2_ammo_lid_band | Mesh | D2_ammo_box | 0.51, 1.22, 0.00 |
| D2_ammo_latch_1 | Mesh | D2_ammo_box | 0.55, 1.17, -0.09 |
| D2_ammo_latch_2 | Mesh | D2_ammo_box | 0.55, 1.17, 0.09 |
| D2_waist | Mesh | D2 | 0.00, 0.00, 0.00 |
| D2_pelvis | Mesh | D2 | 0.00, 0.31, 0.04 |
| D2_pelvis_plate | Mesh | D2 | 0.00, 0.31, -0.12 |
| D2_axle | Mesh | D2 | 0.00, 0.20, 0.10 |
| D2_leg_L | Mesh | D2 | -0.23, 0.38, 0.07 |
| D2_wheel_L | **Group** | D2 | -0.36, 0.20, 0.10 |
| D2_wheel_L_tyre | Mesh | D2_wheel_L | -0.36, 0.20, 0.10 |
| D2_wheel_L_hub | Mesh | D2_wheel_L | -0.36, 0.20, 0.10 |
| D2_leg_R | Mesh | D2 | 0.23, 0.38, 0.07 |
| D2_wheel_R | **Group** | D2 | 0.36, 0.20, 0.10 |
| D2_wheel_R_tyre | Mesh | D2_wheel_R | 0.36, 0.20, 0.10 |
| D2_wheel_R_hub | Mesh | D2_wheel_R | 0.36, 0.20, 0.10 |
| D2_gun_arm | **Group** | D2 | 0.50, 0.95, 0.00 |
| D2_gun_shoulder | Mesh | D2_gun_arm | 0.49, 0.93, 0.00 |
| D2_gun_shoulder_bolt | Mesh | D2_gun_arm | 0.55, 0.93, 0.00 |
| D2_gun_upperarm | Mesh | D2_gun_arm | 0.50, 0.81, 0.01 |
| D2_gun_elbow | Mesh | D2_gun_arm | 0.50, 0.70, 0.02 |
| D2_gun_forearm | **Group** | D2_gun_arm | 0.50, 0.70, 0.02 |
| D2_gun_forearm_bar | Mesh | D2_gun_forearm | 0.49, 0.59, -0.05 |
| D2_gun | **Group** | D2_gun_forearm | 0.46, 0.47, -0.18 |
| D2_gun_mount | Mesh | D2_gun | 0.46, 0.47, -0.13 |
| D2_gun_barrel | Mesh | D2_gun | 0.46, 0.47, -0.18 |
| D2_gun_bore | Mesh | D2_gun | 0.46, 0.47, -0.59 |
| D2_gun_rear | Mesh | D2_gun | 0.46, 0.47, 0.01 |
| D2_stub_arm | **Group** | D2 | -0.50, 0.95, 0.00 |
| D2_stub_shoulder | Mesh | D2_stub_arm | -0.52, 0.95, 0.00 |
| D2_stub_upperarm | Mesh | D2_stub_arm | -0.51, 0.80, 0.01 |
| D2_stub_elbow | Mesh | D2_stub_arm | -0.51, 0.69, 0.02 |
| D2_stub_forearm | Mesh | D2_stub_arm | -0.51, 0.58, -0.03 |
| D2_stub_wrist | Mesh | D2_stub_arm | -0.51, 0.45, -0.10 |
| D2_hand_finger_1 | Mesh | D2_stub_arm | -0.54, 0.40, -0.11 |
| D2_hand_tip_1 | Mesh | D2_stub_arm | -0.53, 0.34, -0.13 |
| D2_hand_finger_2 | Mesh | D2_stub_arm | -0.47, 0.40, -0.11 |
| D2_hand_tip_2 | Mesh | D2_stub_arm | -0.48, 0.34, -0.13 |

## D3
Position is the node origin (= pivot for groups) in model space, metres, rest pose.

| Name | Type | Parent | Pivot / origin x, y, z |
|---|---|---|---|
| D3 | **Group** | – | 0.00, 0.00, 0.00 |
| D3_underbody | Mesh | D3 | 0.00, 0.64, 0.19 |
| D3_shell | Mesh | D3 | 0.00, 0.67, 0.19 |
| D3_shell_lip | Mesh | D3 | 0.00, 0.69, 0.19 |
| D3_plate_rim | Mesh | D3 | 0.00, 0.62, 0.19 |
| D3_side_hatch_L | Mesh | D3 | -0.58, 0.56, 0.19 |
| D3_side_hatch_R | Mesh | D3 | 0.58, 0.56, 0.19 |
| D3_cannon | **Group** | D3 | 0.00, 0.70, -0.46 |
| D3_cannon_mount | Mesh | D3_cannon | 0.00, 0.67, -0.46 |
| D3_cannon_collar | Mesh | D3_cannon | 0.00, 0.70, -0.60 |
| D3_cannon_body | Mesh | D3_cannon | 0.00, 0.70, -0.46 |
| D3_cannon_muzzle | Mesh | D3_cannon | 0.00, 0.70, -0.46 |
| D3_cannon_bore | Mesh | D3_cannon | 0.00, 0.70, -1.31 |
| D3_leg_FL | **Group** | D3 | -0.52, 0.65, -0.24 |
| D3_leg_FL_hip | Mesh | D3_leg_FL | -0.55, 0.65, -0.24 |
| D3_leg_FL_hip_cap | Mesh | D3_leg_FL | -0.63, 0.65, -0.24 |
| D3_leg_FL_upper | Mesh | D3_leg_FL | -0.64, 0.55, -0.31 |
| D3_leg_FL_knee | Mesh | D3_leg_FL | -0.71, 0.45, -0.38 |
| D3_leg_FL_knee_pin | Mesh | D3_leg_FL | -0.71, 0.45, -0.38 |
| D3_leg_FL_lower | Mesh | D3_leg_FL | -0.72, 0.29, -0.41 |
| D3_leg_FL_ankle | Mesh | D3_leg_FL | -0.72, 0.13, -0.45 |
| D3_leg_FL_foot | Mesh | D3_leg_FL | -0.72, 0.00, -0.45 |
| D3_leg_FR | **Group** | D3 | 0.52, 0.65, -0.24 |
| D3_leg_FR_hip | Mesh | D3_leg_FR | 0.55, 0.65, -0.24 |
| D3_leg_FR_hip_cap | Mesh | D3_leg_FR | 0.63, 0.65, -0.24 |
| D3_leg_FR_upper | Mesh | D3_leg_FR | 0.64, 0.55, -0.31 |
| D3_leg_FR_knee | Mesh | D3_leg_FR | 0.71, 0.45, -0.38 |
| D3_leg_FR_knee_pin | Mesh | D3_leg_FR | 0.71, 0.45, -0.38 |
| D3_leg_FR_lower | Mesh | D3_leg_FR | 0.72, 0.29, -0.41 |
| D3_leg_FR_ankle | Mesh | D3_leg_FR | 0.72, 0.13, -0.45 |
| D3_leg_FR_foot | Mesh | D3_leg_FR | 0.72, 0.00, -0.45 |
| D3_leg_BL | **Group** | D3 | -0.52, 0.65, 0.68 |
| D3_leg_BL_hip | Mesh | D3_leg_BL | -0.55, 0.65, 0.68 |
| D3_leg_BL_hip_cap | Mesh | D3_leg_BL | -0.63, 0.65, 0.68 |
| D3_leg_BL_upper | Mesh | D3_leg_BL | -0.64, 0.55, 0.75 |
| D3_leg_BL_knee | Mesh | D3_leg_BL | -0.71, 0.45, 0.82 |
| D3_leg_BL_knee_pin | Mesh | D3_leg_BL | -0.71, 0.45, 0.82 |
| D3_leg_BL_lower | Mesh | D3_leg_BL | -0.72, 0.29, 0.89 |
| D3_leg_BL_ankle | Mesh | D3_leg_BL | -0.72, 0.13, 0.96 |
| D3_leg_BL_foot | Mesh | D3_leg_BL | -0.72, 0.00, 0.96 |
| D3_leg_BR | **Group** | D3 | 0.52, 0.65, 0.68 |
| D3_leg_BR_hip | Mesh | D3_leg_BR | 0.55, 0.65, 0.68 |
| D3_leg_BR_hip_cap | Mesh | D3_leg_BR | 0.63, 0.65, 0.68 |
| D3_leg_BR_upper | Mesh | D3_leg_BR | 0.64, 0.55, 0.75 |
| D3_leg_BR_knee | Mesh | D3_leg_BR | 0.71, 0.45, 0.82 |
| D3_leg_BR_knee_pin | Mesh | D3_leg_BR | 0.71, 0.45, 0.82 |
| D3_leg_BR_lower | Mesh | D3_leg_BR | 0.72, 0.29, 0.89 |
| D3_leg_BR_ankle | Mesh | D3_leg_BR | 0.72, 0.13, 0.96 |
| D3_leg_BR_foot | Mesh | D3_leg_BR | 0.72, 0.00, 0.96 |
| D3_head_pod | **Group** | D3 | -0.50, 0.80, -0.36 |
| D3_head_neck | Mesh | D3_head_pod | -0.58, 0.85, -0.49 |
| D3_head | Mesh | D3_head_pod | -0.67, 0.89, -0.63 |
| D3_head_band | Mesh | D3_head_pod | -0.67, 0.89, -0.63 |
| D3_head_eye_rim | Mesh | D3_head_pod | -0.67, 0.89, -0.79 |
| D3_head_eye | Mesh | D3_head_pod | -0.67, 0.89, -0.79 |
| D3_antenna_1 | Mesh | D3_head_pod | -0.76, 1.09, -0.59 |
| D3_antenna_tip_1 | Mesh | D3_head_pod | -0.79, 1.16, -0.58 |
| D3_antenna_2 | Mesh | D3_head_pod | -0.58, 1.09, -0.59 |
| D3_antenna_tip_2 | Mesh | D3_head_pod | -0.55, 1.16, -0.58 |

## D4
Position is the node origin (= pivot for groups) in model space, metres, rest pose.

| Name | Type | Parent | Pivot / origin x, y, z |
|---|---|---|---|
| D4 | **Group** | – | 0.00, 0.00, 0.00 |
| D4_hull | Mesh | D4 | 0.00, 0.65, 0.00 |
| D4_belly | Mesh | D4 | 0.00, 0.00, 0.00 |
| D4_face | Mesh | D4 | 0.00, 0.68, -0.78 |
| D4_lamp_rim_L | Mesh | D4 | -0.18, 0.74, -0.83 |
| D4_lamp_L | Mesh | D4 | -0.18, 0.74, -0.82 |
| D4_lamp_rim_R | Mesh | D4 | 0.18, 0.74, -0.83 |
| D4_lamp_R | Mesh | D4 | 0.18, 0.74, -0.82 |
| D4_back_door | Mesh | D4 | 0.20, 0.64, 0.77 |
| D4_back_box | Mesh | D4 | -0.27, 0.80, 0.77 |
| D4_back_latch | Mesh | D4 | -0.27, 0.48, 0.77 |
| D4_back_hinge_1 | Mesh | D4 | 0.40, 0.54, 0.80 |
| D4_back_hinge_2 | Mesh | D4 | 0.40, 0.74, 0.80 |
| D4_fender_L | Mesh | D4 | -0.64, 0.00, 0.00 |
| D4_side_skirt_L | Mesh | D4 | -0.80, 0.43, 0.00 |
| D4_hazard_plate_L | Mesh | D4 | -0.50, 0.76, 0.40 |
| D4_hull_hatch_L | Mesh | D4 | -0.50, 0.66, -0.30 |
| D4_track_L | **Group** | D4 | -0.64, 0.20, 0.00 |
| D4_track_belt_L | Mesh | D4_track_L | -0.64, 0.00, 0.00 |
| D4_track_links_L | InstancedMesh ×22 | D4_track_L | -0.64, 0.22, 0.00 |
| D4_roadwheel_L_1 | **Group** | D4_track_L | -0.69, 0.20, -0.89 |
| D4_roadwheel_L_1_disc | Mesh | D4_roadwheel_L_1 | -0.69, 0.20, -0.89 |
| D4_roadwheel_L_2 | **Group** | D4_track_L | -0.69, 0.20, 0.40 |
| D4_roadwheel_L_2_disc | Mesh | D4_roadwheel_L_2 | -0.69, 0.20, 0.40 |
| D4_roller_L_1 | **Group** | D4_track_L | -0.69, 0.13, -0.33 |
| D4_roller_L_1_disc | Mesh | D4_roller_L_1 | -0.69, 0.13, -0.33 |
| D4_roller_L_2 | **Group** | D4_track_L | -0.69, 0.13, 0.01 |
| D4_roller_L_2_disc | Mesh | D4_roller_L_2 | -0.69, 0.13, 0.01 |
| D4_sprocket_L | **Group** | D4_track_L | -0.69, 0.20, 0.89 |
| D4_sprocket_L_ring | Mesh | D4_sprocket_L | -0.69, 0.20, 0.89 |
| D4_sprocket_L_teeth | InstancedMesh ×9 | D4_sprocket_L | -0.69, 0.20, 0.89 |
| D4_fender_R | Mesh | D4 | 0.64, 0.00, 0.00 |
| D4_side_skirt_R | Mesh | D4 | 0.80, 0.43, 0.00 |
| D4_hazard_plate_R | Mesh | D4 | 0.50, 0.76, 0.40 |
| D4_hull_hatch_R | Mesh | D4 | 0.50, 0.66, -0.30 |
| D4_track_R | **Group** | D4 | 0.64, 0.20, 0.00 |
| D4_track_belt_R | Mesh | D4_track_R | 0.64, 0.00, 0.00 |
| D4_track_links_R | InstancedMesh ×22 | D4_track_R | 0.64, 0.22, 0.00 |
| D4_roadwheel_R_1 | **Group** | D4_track_R | 0.69, 0.20, -0.89 |
| D4_roadwheel_R_1_disc | Mesh | D4_roadwheel_R_1 | 0.69, 0.20, -0.89 |
| D4_roadwheel_R_2 | **Group** | D4_track_R | 0.69, 0.20, 0.40 |
| D4_roadwheel_R_2_disc | Mesh | D4_roadwheel_R_2 | 0.69, 0.20, 0.40 |
| D4_roller_R_1 | **Group** | D4_track_R | 0.69, 0.13, -0.33 |
| D4_roller_R_1_disc | Mesh | D4_roller_R_1 | 0.69, 0.13, -0.33 |
| D4_roller_R_2 | **Group** | D4_track_R | 0.69, 0.13, 0.01 |
| D4_roller_R_2_disc | Mesh | D4_roller_R_2 | 0.69, 0.13, 0.01 |
| D4_sprocket_R | **Group** | D4_track_R | 0.69, 0.20, 0.89 |
| D4_sprocket_R_ring | Mesh | D4_sprocket_R | 0.69, 0.20, 0.89 |
| D4_sprocket_R_teeth | InstancedMesh ×9 | D4_sprocket_R | 0.69, 0.20, 0.89 |
| D4_rocket_pod | **Group** | D4 | 0.00, 0.95, 0.00 |
| D4_pod_base | Mesh | D4_rocket_pod | 0.00, 0.94, 0.10 |
| D4_pod_mount | Mesh | D4_rocket_pod | 0.00, 1.06, 0.14 |
| D4_pod_bar | Mesh | D4_rocket_pod | 0.00, 1.12, 0.14 |
| D4_pod_bracket_L | Mesh | D4_rocket_pod | -0.41, 1.21, 0.14 |
| D4_pod_bracket_R | Mesh | D4_rocket_pod | 0.41, 1.21, 0.14 |
| D4_rocket_1 | **Group** | D4_rocket_pod | -0.25, 1.27, 0.10 |
| D4_rocket_1_tube | Mesh | D4_rocket_1 | -0.25, 1.27, 0.10 |
| D4_rocket_1_nose | Mesh | D4_rocket_1 | -0.25, 1.27, 0.10 |
| D4_rocket_1_bore | Mesh | D4_rocket_1 | -0.25, 1.27, 0.44 |
| D4_rocket_2 | **Group** | D4_rocket_pod | 0.00, 1.27, 0.10 |
| D4_rocket_2_tube | Mesh | D4_rocket_2 | 0.00, 1.27, 0.10 |
| D4_rocket_2_nose | Mesh | D4_rocket_2 | 0.00, 1.27, 0.10 |
| D4_rocket_2_bore | Mesh | D4_rocket_2 | 0.00, 1.27, 0.44 |
| D4_rocket_3 | **Group** | D4_rocket_pod | 0.25, 1.27, 0.10 |
| D4_rocket_3_tube | Mesh | D4_rocket_3 | 0.25, 1.27, 0.10 |
| D4_rocket_3_nose | Mesh | D4_rocket_3 | 0.25, 1.27, 0.10 |
| D4_rocket_3_bore | Mesh | D4_rocket_3 | 0.25, 1.27, 0.44 |

## BOSS
Position is the node origin (= pivot for groups) in model space, metres, rest pose.

| Name | Type | Parent | Pivot / origin x, y, z |
|---|---|---|---|
| BOSS | **Group** | – | 0.00, 0.00, 0.00 |
| BOSS_hull | Mesh | BOSS | 0.00, 1.60, 0.00 |
| BOSS_belly | Mesh | BOSS | 0.00, 0.85, 0.00 |
| BOSS_hull_dome | Mesh | BOSS | 0.00, 2.14, 1.18 |
| BOSS_hull_deck | Mesh | BOSS | 0.00, 2.08, -0.10 |
| BOSS_front_plate | Mesh | BOSS | 0.00, 1.73, -2.34 |
| BOSS_eye_housing | Mesh | BOSS | 0.00, 1.77, -2.46 |
| BOSS_eye | Mesh | BOSS | 0.00, 1.77, -2.56 |
| BOSS_eye_bolts | InstancedMesh ×8 | BOSS | 0.00, 0.00, 0.00 |
| BOSS_fender_L | Mesh | BOSS | -1.93, 1.18, 0.00 |
| BOSS_side_plate_L | Mesh | BOSS | -2.25, 0.00, 0.00 |
| BOSS_fender_front_L | Mesh | BOSS | -1.98, 1.02, -2.02 |
| BOSS_fender_rear_L | Mesh | BOSS | -1.98, 1.02, 2.02 |
| BOSS_shoulder_L | Mesh | BOSS | -1.50, 1.78, 0.05 |
| BOSS_shoulder_rim_L | Mesh | BOSS | -1.52, 1.78, 0.05 |
| BOSS_spike_L | InstancedMesh ×6 | BOSS | 0.00, 0.00, 0.00 |
| BOSS_banner_strap_L | Mesh | BOSS | -2.12, 1.74, 0.05 |
| BOSS_banner_side_L | Mesh | BOSS | -2.33, 1.74, 0.05 |
| BOSS_fender_R | Mesh | BOSS | 1.93, 1.18, 0.00 |
| BOSS_side_plate_R | Mesh | BOSS | 2.25, 0.00, 0.00 |
| BOSS_fender_front_R | Mesh | BOSS | 1.98, 1.02, -2.02 |
| BOSS_fender_rear_R | Mesh | BOSS | 1.98, 1.02, 2.02 |
| BOSS_shoulder_R | Mesh | BOSS | 1.50, 1.78, 0.05 |
| BOSS_shoulder_rim_R | Mesh | BOSS | 1.52, 1.78, 0.05 |
| BOSS_spike_R | InstancedMesh ×6 | BOSS | 0.00, 0.00, 0.00 |
| BOSS_banner_strap_R | Mesh | BOSS | 2.12, 1.74, 0.05 |
| BOSS_banner_side_R | Mesh | BOSS | 2.33, 1.74, 0.05 |
| BOSS_banner_bar_front | Mesh | BOSS | 0.00, 1.13, -2.51 |
| BOSS_banner_front_L | Mesh | BOSS | -0.34, 1.13, -2.55 |
| BOSS_banner_front_R | Mesh | BOSS | 0.34, 1.13, -2.57 |
| BOSS_banner_bar_rear | Mesh | BOSS | 0.00, 1.22, 2.36 |
| BOSS_banner_rear | Mesh | BOSS | 0.00, 1.22, 2.42 |
| BOSS_rear_vent | Mesh | BOSS | 0.00, 1.82, 2.27 |
| BOSS_exhaust_L | Mesh | BOSS | -0.76, 1.60, 2.28 |
| BOSS_exhaust_hole_L | Mesh | BOSS | -0.76, 2.57, 2.28 |
| BOSS_exhaust_R | Mesh | BOSS | 0.76, 1.60, 2.28 |
| BOSS_exhaust_hole_R | Mesh | BOSS | 0.76, 2.57, 2.28 |
| BOSS_track_L | **Group** | BOSS | -2.00, 0.60, 0.00 |
| BOSS_track_belt_L | Mesh | BOSS_track_L | -2.00, 0.00, 0.00 |
| BOSS_track_links_L | InstancedMesh ×38 | BOSS_track_L | -2.00, 0.61, 0.00 |
| BOSS_roadwheel_L_1 | **Group** | BOSS_track_L | -2.08, 0.42, -1.20 |
| BOSS_roadwheel_L_1_disc | Mesh | BOSS_roadwheel_L_1 | -2.08, 0.42, -1.20 |
| BOSS_roadwheel_L_2 | **Group** | BOSS_track_L | -2.08, 0.42, -0.60 |
| BOSS_roadwheel_L_2_disc | Mesh | BOSS_roadwheel_L_2 | -2.08, 0.42, -0.60 |
| BOSS_roadwheel_L_3 | **Group** | BOSS_track_L | -2.08, 0.42, 0.00 |
| BOSS_roadwheel_L_3_disc | Mesh | BOSS_roadwheel_L_3 | -2.08, 0.42, 0.00 |
| BOSS_roadwheel_L_4 | **Group** | BOSS_track_L | -2.08, 0.42, 0.60 |
| BOSS_roadwheel_L_4_disc | Mesh | BOSS_roadwheel_L_4 | -2.08, 0.42, 0.60 |
| BOSS_roadwheel_L_5 | **Group** | BOSS_track_L | -2.08, 0.42, 1.20 |
| BOSS_roadwheel_L_5_disc | Mesh | BOSS_roadwheel_L_5 | -2.08, 0.42, 1.20 |
| BOSS_idler_L | **Group** | BOSS_track_L | -2.10, 0.66, -1.85 |
| BOSS_idler_L_ring | Mesh | BOSS_idler_L | -2.10, 0.66, -1.85 |
| BOSS_sprocket_L | **Group** | BOSS_track_L | -2.10, 0.66, 1.85 |
| BOSS_sprocket_L_ring | Mesh | BOSS_sprocket_L | -2.10, 0.66, 1.85 |
| BOSS_sprocket_L_teeth | InstancedMesh ×10 | BOSS_sprocket_L | -2.10, 0.66, 1.85 |
| BOSS_track_R | **Group** | BOSS | 2.00, 0.60, 0.00 |
| BOSS_track_belt_R | Mesh | BOSS_track_R | 2.00, 0.00, 0.00 |
| BOSS_track_links_R | InstancedMesh ×38 | BOSS_track_R | 2.00, 0.61, 0.00 |
| BOSS_roadwheel_R_1 | **Group** | BOSS_track_R | 2.08, 0.42, -1.20 |
| BOSS_roadwheel_R_1_disc | Mesh | BOSS_roadwheel_R_1 | 2.08, 0.42, -1.20 |
| BOSS_roadwheel_R_2 | **Group** | BOSS_track_R | 2.08, 0.42, -0.60 |
| BOSS_roadwheel_R_2_disc | Mesh | BOSS_roadwheel_R_2 | 2.08, 0.42, -0.60 |
| BOSS_roadwheel_R_3 | **Group** | BOSS_track_R | 2.08, 0.42, 0.00 |
| BOSS_roadwheel_R_3_disc | Mesh | BOSS_roadwheel_R_3 | 2.08, 0.42, 0.00 |
| BOSS_roadwheel_R_4 | **Group** | BOSS_track_R | 2.08, 0.42, 0.60 |
| BOSS_roadwheel_R_4_disc | Mesh | BOSS_roadwheel_R_4 | 2.08, 0.42, 0.60 |
| BOSS_roadwheel_R_5 | **Group** | BOSS_track_R | 2.08, 0.42, 1.20 |
| BOSS_roadwheel_R_5_disc | Mesh | BOSS_roadwheel_R_5 | 2.08, 0.42, 1.20 |
| BOSS_idler_R | **Group** | BOSS_track_R | 2.10, 0.66, -1.85 |
| BOSS_idler_R_ring | Mesh | BOSS_idler_R | 2.10, 0.66, -1.85 |
| BOSS_sprocket_R | **Group** | BOSS_track_R | 2.10, 0.66, 1.85 |
| BOSS_sprocket_R_ring | Mesh | BOSS_sprocket_R | 2.10, 0.66, 1.85 |
| BOSS_sprocket_R_teeth | InstancedMesh ×10 | BOSS_sprocket_R | 2.10, 0.66, 1.85 |
| BOSS_turret | **Group** | BOSS | 0.00, 2.20, 0.20 |
| BOSS_turret_ring | Mesh | BOSS_turret | 0.00, 2.20, 0.20 |
| BOSS_turret_body | Mesh | BOSS_turret | 0.00, 2.20, 0.20 |
| BOSS_turret_bolts | InstancedMesh ×16 | BOSS_turret | 0.00, 2.20, 0.20 |
| BOSS_turret_mount_base | Mesh | BOSS_turret | 0.00, 3.02, 0.22 |
| BOSS_cannon_L | **Group** | BOSS_turret | -0.37, 3.22, -0.65 |
| BOSS_cannon_L_mount | Mesh | BOSS_cannon_L | -0.37, 3.21, -0.31 |
| BOSS_cannon_L_rear | Mesh | BOSS_cannon_L | -0.37, 3.22, 0.25 |
| BOSS_cannon_L_barrel | Mesh | BOSS_cannon_L | -0.37, 3.22, -0.65 |
| BOSS_cannon_L_brake | Mesh | BOSS_cannon_L | -0.37, 3.22, -0.65 |
| BOSS_cannon_L_bore | Mesh | BOSS_cannon_L | -0.37, 3.22, -3.33 |
| BOSS_cannon_L_pin | Mesh | BOSS_cannon_L | -0.67, 3.22, -0.30 |
| BOSS_cannon_R | **Group** | BOSS_turret | 0.37, 3.22, -0.65 |
| BOSS_cannon_R_mount | Mesh | BOSS_cannon_R | 0.37, 3.21, -0.31 |
| BOSS_cannon_R_rear | Mesh | BOSS_cannon_R | 0.37, 3.22, 0.25 |
| BOSS_cannon_R_barrel | Mesh | BOSS_cannon_R | 0.37, 3.22, -0.65 |
| BOSS_cannon_R_brake | Mesh | BOSS_cannon_R | 0.37, 3.22, -0.65 |
| BOSS_cannon_R_bore | Mesh | BOSS_cannon_R | 0.37, 3.22, -3.33 |
| BOSS_cannon_R_pin | Mesh | BOSS_cannon_R | 0.67, 3.22, -0.30 |
| BOSS_drape | Mesh | BOSS_turret | 0.00, 2.20, 0.20 |
