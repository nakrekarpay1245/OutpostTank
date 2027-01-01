# Outpost Tank — oyun

Top-down arcade tank game on the integrated outpost map. No waves: the world has permanent enemy zones and one boss.

**Run** (any static server, from this folder, no build step, works offline):

```bash
python3 -m http.server 8081
# game:   http://localhost:8081/game.html
# viewer: http://localhost:8081/index.html   (has the "OYUN" link)
```

## Loop

Fight → collect gold → bank it in the hangar → upgrade at the terminal → challenge the crater boss → it returns stronger → repeat.

## UI Touch

**Design direction:** "field kit" — chamfered olive-steel plates that echo the low-poly facets, bone-coloured condensed lettering,
hazard amber and rust, equipment-tag cards. It should read as army hardware left in the dust, with amber reserved for things you can act on.

**What changed** (interface rebuilt from zero; `tankhud.js` removed, `hud.js` and `ui.css` rewritten):

- HUD: speed dial, vitals plate, kasa counter, boss bar, zone strip with robot pips, toasts, named target reticle, low-armour and turbo screen effects.
- Atölye: 3×3 rack with the selected part's turntable, before → after stats, missing-gold amount on disabled buttons, "Takıldı!" stamp.
- Mola: sliders with percentages and mute, segmented shadow / camera / vibration buttons, control reference, "Nasıl oynanır?".
- First run: a briefing that holds the game (stored as `settings.briefed`), then a three-step objective tracker with an arrow, until the first upgrade.
- Death: lost cargo versus safe balance, countdown, fade-in at the hangar. Boot screen while models build.

## Controls

The two schemes are separate: touch devices get only the on-screen controls, pointer devices only the keyboard.

| | PC | Touch |
|---|---|---|
| Throttle forward / reverse | W / S (↑ / ↓) | left thumb lever (analog, springs back) |
| Turn the hull (also at standstill) | A / D (← / →) | right thumb steering pad (analog) |
| Brake / skid | Space | FREN |
| Turbo | Shift | TURBO |
| Camera: follow ↔ north-fixed | C, or settings | settings |
| Workshop (at the terminal) | E, then 1–9 to pick a part | "Atölyeyi aç" button |
| Zoom | mouse wheel | — |
| Pause / settings | Esc, P or gear | gear |

Aim and fire stay automatic. The turret stays on its current robot unless another is at least 2.5 m closer. A = turn left and D = turn right, also while reversing (the tracks decide, not the direction of travel).
Touch UI is chosen by `(hover: none) and (pointer: coarse)`; `?touch` forces it for testing on a desktop.

## The tank

**Driving** (`TANK` in `config.js`): the engine spools up, torque falls off with speed, the opposite lever brakes before it reverses,
sideways motion is damped by track grip (the brake loosens it), and the yaw rate has its own inertia. Reverse is 60 % of top speed.
Turning costs a little speed. Walls take away the inward velocity, swing the hull on off-centre hits and thud on hard ones.
The hull rides on a spring-damper (squat, dive, lean, bumps, recoil, incoming hits); road wheels, sprockets and track links move
with each track's own surface speed.

**Turbo**: 2.2 s of +45 % speed, 8 s to refill. **Ramming** (above 3.6 m/s): flattens crates, hurts and shoves robots
(not the boss); above 5.5 m/s it flattens perimeter fence, which stays down until reload. Barrels stay solid.

**Damage**: smoke below 50 % armour, flames below 25 % plus a heartbeat; death throws the turret off the wreck in brief slow motion,
the camera closes in, a bar counts down the respawn and the screen fades in at the hangar.

**Upgrades on the model** (`tankkit.js`): cumulative, one set of parts per level.

| Upgrade | L1 | L2 | L3 | L4 | L5 |
|---|---|---|---|---|---|
| Gövde | side skirt plates | front plates + spare links | turret cheek wedges | reactive bricks | side cage, ram blades, roof plate |
| Hasar | shell rack | wider rack | heavy mantlet | ammo locker | roof rounds, red barrel bands |
| Atış hızı | drum loader | feed chute | barrel cooling rings | second drum | spinning fan |
| Namlu | longer barrel | wide muzzle brake | twin-gun cradle | bore evacuators | siege brakes + braces |
| Saçılım | launcher tubes | side gun pods | armoured pods | rear tubes | outer pods |
| Menzil | whip antenna | gunner optic | flag antenna | rotating radar | rangefinder ears + sensor |
| Sürat | tall exhausts | air scoops | supercharger | mud flaps + stripes | twin turbines + wing |
| Kargo | rear basket | crates | side bags | jerry cans + tarp | trailer deck |
| Mıknatıs | right magnet | left magnet | copper coils | electromagnet boom | spinning field coils |

Gold bars stacked at the back show how full the hold is.

**HUD**: speed dial (km/h, turbo arc, live hull/turret schematic) and vitals plate (armour with damage ghost, cargo, gun reload, nine module
levels); on touch a compact copy sits top-left, away from the thumbs. Incoming-fire arcs around the tank. An off-screen arrow points to
the hangar when the hold is full or armour is below 30 %, otherwise (until the first upgrade) to the current objective. The workshop has a
draggable 3D turntable that paints the next level's parts amber.

**Track marks** (`trails.js`): one ribbon per track in a 3200-quad ring buffer (one draw call), darker on loose ground and in skids,
fading out in the shader after 26 s. D1, D4 and the boss leave ribbons; D2 and D3 leave footprints.

## Rules

- **Auto-fire** only at targets inside the dashed ring with a clear line of sight. Projectiles stop at ring range. With no robot in the ring, the turret breaks crates/barrels within 10 m.
- **Gold**: *Yük* (cargo, lost on death) and *Hangar* (safe). Park inside the hangar to bank and repair.
- **Death**: cargo is lost; you respawn in the hangar at full HP. Balance, upgrades and boss kill count persist in `localStorage` (`outpostTank.v2`).
- Crates give 1 gold. Red barrels explode (area damage, hurts you too) and give 2. Both come back after 90 s when you are away. Trees, rocks and walls are indestructible; only the boss knocks down fence.

## Feedback

- **Camera**: the view leans toward the robots fighting you (up to 4.5 m, boss 8 m, with a slight pull-back), so attackers are not hidden under the HUD. Shake is a smooth wobble and stops while a menu is open.
- **Hits**: numbers on the same robot add up; every damaged robot shows a health bar; a kill gives a very short freeze, a scorch mark and a smouldering wreck.
- **Gold**: pickup pitch climbs with a streak, `+N` adds up, the hangar counter rolls to its new value.
- **Hangar / terminal**: green motes and a chime while repairing; when an upgrade is affordable the terminal gets a pulsing ground ring and the hangar says so.

## Level Touch

18 zones / 63 robots (was 7 / 19). Difficulty is read from composition, not labels: saws near home, burst robots further out,
turtles and rocket robots at the edges. Distances are from the hangar.

```
                              N (-Z)
  Yıkık kale ····················  KRATER (boss)  ···················· Cephanelik ★
              Kuzeybatı kampı      Kaplumbağa          Kuzeydoğu kampı
  Batı nöbet hattı               ┌───────────────┐
              Batı kampı         │  üs  (hangar) │  Doğu kampı
                                 └───────────────┘              Doğu nöbet hattı
              Batı çayırı      Güney            Güney            Doğu çukuru
                              hurdalığı        talimgâhı
  Testere yuvası                  Güney yolu pususu                  Roket mevzii
                              S (+Z)
```

| Ring | Zone (distance) | Robots | Why go there |
|---|---|---|---|
| Inside walls | Radar avlusu (39 m) | D1 D1 | first shots, almost no risk |
| | Kuzeydoğu devriyesi (38 m) | D1 D2 | first taste of gunfire |
| Welcome ≤ 55 m | Güney talimgâhı (50 m) | D1 D1 D2 | easy starter, short notice range |
| | Güney hurdalığı (52 m) | D1 D1 D1 | easy starter, short notice range |
| | Kaplumbağa yuvası (55 m) | D3 | lone turtle on the crater road |
| Frontier 55–75 m | Batı kampı (64 m) | D1 D2 D2 D2 | burst-fire line |
| | Doğu kampı (65 m) | D1 D1 D4 | first rocket robot, weak escort |
| | Doğu çukuru (66 m) | D3 D1 D1 | turtle with saw screen |
| | Batı çayırı (67 m) | D1 D1 D2 D2 | mixed skirmish |
| Deep 75–100 m | Kuzeybatı / Kuzeydoğu kampı (77 m) | D1 D1 D3 / D1 D3 D2 D4 | unchanged compositions |
| | Güney yolu pususu (78 m) | D1 D1 D2 D2 | ambush on the south road |
| | Doğu / Batı nöbet hattı (90 / 99 m) | D2 D2 D4 / D2 D2 D2 D3 | long open sight lines |
| Corners > 100 m | Testere yuvası SW (105 m) | D1×6 D4 | swarm with a prize in the middle |
| | Roket mevzii SE (105 m) | D4 D4 D2 D1 | 44 gold, rockets aim ahead |
| | Yıkık kale NW (120 m) | D3 D3 D3 D4 | 44 gold, a slow wall of armour |
| | **Cephanelik NE ★** (120 m) | D4 D4 D4 D3 D2 | **71 gold: richest and meanest** |

**Hot zones and why.** The four corners are off every road, so nobody stumbles into them. Cephanelik pays the most and punishes the most:
wide notice range (21 m), rockets and shells aimed ahead of a moving tank, and a rocket robot that returns every 30 s. Red barrels stand
in both eastern corners and the south-west one: shoot them next to robots, but do not stand by them. Rewards per robot are unchanged
(1 / 3 / 8 / 20); a corner pays more only because it holds more of the expensive robots, and the cargo hold (20) and the drive home limit the income.

**Per-zone data** (`camps` in `src/map/layout.js`): `aggro` (notice range, default 18 m), `lead` (0–1, how far D3/D4 aim ahead),
`dressing` (landmark props, solid; containers block sight). `ENV` props only, so no extra gold comes from dressing.

**Boss pacing.** The HP ladder is unchanged. Rocket volleys now grow with the fight: 3 rockets above 66 % HP, 4 above 33 %, then 5
(announced). Cannon lead 0.95 → 0.90, so changing direction pays a little more.

## Zones

Robot lists are in the table above.

- Idle robots pick a random point in their zone every 6–10 s.
- **Aggro/chase** while you are within the zone's notice range (18 m default; 14–15 m at the starter zones, 20–21 m at corners) of that robot **and** within zone radius + 10 m of the zone centre. Otherwise it walks home and heals fully on arrival. A robot shot while it has not noticed you (from outside the leash, or from beyond a short notice range) is **provoked**: it fights back, never further than the edge of its leash, for 4 s after the last hit, then walks home and heals. (It used to stand still, which made every camp and the turtle free to farm.)
- **Respawn**: one kill → that robot returns after 30 s. Whole zone killed → empty for 150 s, then all return together.
  A returning robot digs out of the ground (0.9 s, no attacking meanwhile) and waits while you are within 9 m of its spot; a wiped camp waits until every spot is clear.
- **Telegraphs**: a "!" and chirp when a robot notices you; D3 and D4 charge a glow at the muzzle (0.55 / 0.45 s) before each shot (the first shot of a fight therefore lands that much later; cadence is unchanged).

## Robots

| | HP | Speed | Attack | Damage | Reward |
|---|---|---|---|---|---|
| T1 (D1 saw) | 45 | 5.4 | melee | 5 / s | 1 |
| T2 (D2 box) | 75 | 3.6 | 3-round burst, 13 m | 3 × 3 | 3 |
| T3 (D3 turtle) | 220 | 1.7 | heavy shell + shockwave, 15 m | 15 | 8 |
| T4 (D4 rocket) | 120 | 3.0 | rocket, 16 m | 12 | 20 |

## Boss

HP = 2200 × (1 + 0.08 × upgrade levels bought) × (1 + 0.15 × boss kills). Wakes when you come within 20 m of the crater centre (or shoot it from within 31 m), never goes further than 31 m out, returns and heals. Twin cannons lead your movement; a rocket volley (3, then 4, then 5 as its HP drops) marks red circles (stand still, or keep going straight, and you get hit). Death: chain explosions, 150 gold on the ground (kept 5 min; cargo limit applies, so it takes trips), +25 straight to the balance, 5 minutes of quiet. Waking and retreating are announced. After the quiet time it digs out again, but not while you are within 8 m of the crater rim. The boss is alive again after a page reload.

## Upgrades

Price = `[25, 60, 120, 220, 400]` × multiplier.

| Upgrade | Per level | × |
|---|---|---|
| Gövde | +25 HP (base 100) | 1.0 |
| Hasar | +25 % damage (base 20) | 1.2 |
| Atış hızı | +15 % fire rate (base 0.7 s) | 1.2 |
| Namlu | +8 % barrel damage; **twin barrels at L3** (each 65 %) | 1.5 |
| Saçılım | L1 splash; **L2+ side shells** (L5: two pairs) | 1.4 |
| Menzil | +10 % (base 18 m) | 1.0 |
| Sürat | +8 % (base 8.5 m/s) | 0.8 |
| Kargo | +10 (base 20) | 0.8 |
| Mıknatıs | +1.5 m (base 3 m, pickup 1.2 m) | 0.7 |

## Tuning

Gameplay numbers are in `src/game/config.js`:

| Block | What |
|---|---|
| `PLAYER` | top speed, hull circles, suspension, recoil, weapon, repair, spawn points |
| `TANK` | drivetrain, steering, grip, turbo, ramming, thumb travel |
| `CAMERA` | tilt, zoom limits, follow, heading follow, speed zoom, portrait framing |
| `ENEMIES`, `ZONES` | robot stats; aggro, leash, respawn, interior zones, track-mark range |
| `BOSS` | HP ladder, weapons, leash, drops |
| `ECONOMY`, `COSTS`, `UPGRADES` | gold, magnet, destructibles, prices |
| `FX`, `LIGHT`, `DEGRADE`, `AUDIO` | pool caps, hit-stop, wreck smoke, shadows, quality ladder, mix |

Cosmetic values (particle sizes, synth envelopes, colours) stay next to the code that draws or plays them.

## Quality ladder

In "Otomatik", fps is checked every 2 s (after a 4 s warm-up). Below 30 fps one step engages and is logged as `[kalite] …`: shadow map 1024 → shadows off → lower pixelRatio → half particles. It does not step back up; choosing "Otomatik" again resets it.

## Audio

All sound is synthesised with WebAudio and starts after the first input. To use real CC0 files, put them in `assets/sfx/` and list them in `SFX_FILES` (`src/game/sfx.js`); missing entries fall back to the synth.

## Code map (`src/game/`)

`main` loop/camera/lights · `config` · `state` `save` · `input` (drive schemes) · `tank` (physics) `tankmodel` (visual) `tankkit` (upgrade parts) `trails` `preview` · `world` collisions, gates, destructibles · `meshutil` draw-call merging · `zones` `enemies` `boss` · `combat` · `fx` · `economy` `upgrades` · `hud` `dash` `shop` `menu` `guide` `icons` `dom` + `ui.css` · `sfx` `music`.

`game.html?debug` exposes `window.__game` (`tick(seconds)`, `draw()`), used for scripted testing.

## Modelling Touch

**Before:** flat pale sand with confetti gravel, rust-coloured camp blobs and a cream crater ring; robots and boss read as small dark shapes.
**After:** layered earth with ruts and pebbles, height-shaded craters, slab aprons, contact shading on every asset, and robots identifiable from above. Layout, collision code, ids and pivot names are unchanged.

**Rebuilt**
- Ground and decals (`map/textures.js`): dirt, cracked mud, gravel, road, apron, crater, grass. The old stamps were the weakest part of the frame.
- Rock (faceted boulder + two chips, 352 → 120 tris), leaf canopies (leaf sprigs break up the outline), foliage and stone paint.

**Upgraded**
- `chars/shade.js` (new): albedo contact darkening, warm tops, mottling on statics, edge lift and a warm bounce fill on faces away from the sun. Shader-only, no emissive material, no extra triangles.
- Characters: brighter palettes and chipped paint; tank deck furniture, turret ring and chevrons; D1 crown and beacon; D2 roof hatch and antenna; boss crimson plates, brass, bone tusks and crest.
- Buildings: weathered concrete, patched corrugated roofs, calmer camo, lighter chain link, teal shop terminal, occasional wall repairs.
- Props: dark steel hedgehogs, marked jersey barriers, brighter crates and toolbox.

**Triangles** (every instance counted, without shadow pass): chars ≈ 80k, buildings ≈ 197k, props ≈ 124k, map ≈ 9k, total ≈ 411k (was 456k by the same count). Walls 1156 → ≈ 900 and fence 1226 → 914 through lighter barbed wire and posts. Textures stay ≤ 1024 px and cached.

**Verified** in headless Chromium (software GL): desktop driving, camp combat, boss wake-up, shop turntable, touch lever, viewer tabs, no console errors; root names and pivots compared with the previous build; scene asset counts identical (173 wall pieces, 70 placed, 170 scatter).
**Not verified:** frame rate on real desktop or mobile GPUs; the dish, searchlight, terminal arm and death/turret throw were not watched in motion. Ground painting adds about 1 s of load on the test machine.

**Deviations** (`[own]` = self-initiated)
- [own] Shared shading layer, including the bounce fill that compensates for the protected game lighting.
- [own] Wall repair patches, buttresses and hazard bands on some modules; shop terminal recoloured teal.
- [own] New silhouette parts: D1 is ≈ 0.12 m and D2 ≈ 0.27 m taller (footprints unchanged, D2 within BOUNDS height +10%).
- [own] Tree and bush outlines are up to ≈ 8% wider than before.
- `ENV-CAMO-01` lowest vertex is at y = 0.076; it was already so before this pass and was left.
- The brief's 248 placement figure was not reproduced by my count; before and after counts are identical.
- [own] Added a Vite/React host (`src/App.tsx`) that bundles the game into one `dist/index.html`, using npm `three@0.160.0` there; the static `game.html` still uses `vendor/`.

## Fix Touch

Correctness pass. No new features or content; economy numbers, handling, zones and boss ladder are unchanged.
The save key (`outpostTank.v2`) and format are unchanged.

| # | Bug — how to reproduce | Fix |
|---|---|---|
| 1 | **Progress lost with two tabs.** Open the game in two tabs, buy an upgrade in the second, then focus and leave the first: its old save overwrote gold and levels. | Removed the redundant save on blur; a tab now adopts saves written by another tab (`storage` event). |
| 2 | **Boss gold vanished.** Leave 90+ coins on the ground, then kill the boss: its 150 was merged into one old coin and expired with it. | A full coin pool merges into the freshest coin and refreshes its lifetime. |
| 3 | **Held Enter bought every level.** Workshop, focus "Satın al", hold Enter. | Key auto-repeat no longer clicks buttons. |
| 4 | **Boss bonus lost.** Close or reload during the ~2.4 s boss death: the kill was saved, the +25 was not. | The bonus is banked and saved with the kill. |
| 5 | **Crates and barrels respawned during pause, workshop and briefing.** | Their timer only runs while the game runs. |
| 6 | **Pause and workshop buttons dead while a thumb is on a control** (touch). | Second-finger taps on those two buttons are handled. |
| 7 | **"Yüksek / Düşük / Kapalı" kept the auto-reduced resolution and particles.** | Any shadow choice restores full resolution and particles. |
| 8 | **Workshop and pause menu could stack** (workshop open, Tab to the gear, Enter). | The gear is ignored while the workshop or briefing is open. |
| 9 | **C in the pause menu** changed the camera but not the highlighted button. | The menu resyncs. |
| 10 | **Cleared camp stuck at "1 sn"** while you stand in it. | Shows "Kamp toparlanıyor · Geri çekil". |
| 11 | **A wrong-typed volume in the save threw on first input** (edited or damaged save). | Settings are type-checked on load; bad values fall back to defaults. |
| 12 | **Armour alarm covered the HP number** on desktop windows under ~1100 px. | Alarm sits above the plate there. |
| 13 | **320 px phones:** armour plate ran under the Kasa counter, shadow buttons overflowed, sliders were 40 px. | Narrow-screen rules. |

`[own]` robustness (not reproduced bugs): 250 ms purchase debounce; audio unlock also on touch release and resume from iOS
"interrupted"; no vibrate call before the first tap; Ctrl/Cmd shortcuts are not read as driving (and releasing Cmd drops held keys);
touch sticks release on lost pointer capture; long-press menu suppressed on touch; 0×0 resize ignored; a Turkish error message
instead of an endless boot screen if the game cannot start.

Known and left as is: world state (coins on the ground, cargo, broken props, boss rest timer) is not saved, so a reload resets it,
including the boss's 5-minute rest.

## VFX & SFX Touch

### Audio design direction

"Dry metal in a wide, dusty basin." Weapons are a hard transient over a low body; robots speak in short FM chirps; gold and the hangar are the
only clean, tonal sounds, so rewards stand out. Everything is synthesised in code, offline, into buffers (`cues.js` recipes, `dsp.js` toolkit)
in a Web Worker after the first tap or key. Nothing makes a sound before that gesture; a hidden tab or unfocused window fades out and suspends.

- **Weapons:** main gun (deeper with each damage level), side pods, casing; robot MG, turtle shell, rocket, twin boss cannon. Impacts differ for
  robot, dirt, wall, own armour, saw and blast. Lobbed boss rockets whistle for exactly as long as they fall.
- **Robots:** each type has its own alert and death; idle ones chatter (zone murmur); turtles and the boss stamp; saws whine when near.
- **Telegraphs:** turtle/rocket charge-up, boss cannon whine, volley klaxon, wake-up roar.
- **World:** wind, gusts, creaks, a far bird, hangar/terminal hum, radar ping, welding while repairing.
- **Music** (`music.js`, 76 bpm, D minor): shuffled sections (drone, three themes, plucked walk, bells, rest) with a long quiet rest every 5–7,
  plus a combat layer, a boss layer, a muffled "next room" tone in menus and a short lament on death.
- **Mix:** *Efektler* covers effects and ambience, *Müzik* the score (both persist as before). Voices are capped (28, 20 on touch), far sounds are
  quieter, duller and panned, music dips under big moments, and a soft limiter stops pile-ups from clipping.

### VFX

Pooled sprites and ground quads only (no scene geometry): stretched sparks, colour-changing fire and smoke, muzzle and blast ground light,
per-type robot break-ups, damage smoke and arcing (you, robots, boss), turbo flame, brake skid, coin twinkle and pickup burst, gold pouring into
the hangar, upgrade / respawn bursts, boss charge glows and closing rings on rocket targets. Caps are `FX` in `config.js`; the quality ladder's last
step halves both emission and caps. `director.js` drives most of this by only reading game state.

### Drop-in sounds: `assets/sfx/`

Put a CC0 file in `assets/sfx/` and list it in `assets/sfx/manifest.json`. It replaces the synth for that cue; anything not listed stays synthesised.

```json
{ "shot": "shot.ogg", "explosion": ["boom1.ogg", "boom2.ogg"], "wind": "wind.ogg", "music": "theme.ogg" }
```

- The key is the cue name; the value is a file name or a list of variants (one is picked at random). `.ogg`, `.mp3`, `.wav` or anything the browser decodes
  (Safari needs mp3 / wav / m4a).
- List only files that exist: a missing one keeps the synth but logs a 404. An unknown name is reported in the console. The shipped manifest is `{}`.
- `music` replaces the whole score with one seamless loop (combat and boss layers go with it).
- Record close to full scale; the per-cue mix level still applies. Loops (marked *loop*) must be seamless.

| Group | Cue names |
|---|---|
| Player weapons | `shot` `shot_side` `casing` |
| Enemy weapons | `burst` `shell` `boss_cannon` `rocket` `incoming` `saw` |
| Impacts | `hit` `hit_dirt` `hit_wall` `armor_hit` `hurt` `explosion_small` `explosion` `barrel` `bigExplosion` |
| Robots | `alert` `alert_d1` `alert_d2` `alert_d3` `alert_d4` `die_d1` `die_d2` `die_d3` `die_d4` `chirp` `charge_heavy` `charge_rocket` `emerge` `step_d3` |
| Boss | `step_boss` `boss_wake` `boss_charge` `boss_volley` `warning` `victory` |
| Tank | `turbo` `turbo_end` `turbo_ready` `brake` `thud` `crunch` `crate` `clank` `beat` `death` `respawn` |
| Gold, UI | `coin` `coin_big` `coin_drop` `full` `bank` `tick` `repair` `ready` `buy` `click` `select` `pause` `resume` `shop_open` `shop_close` `zone_clear` `gate` |
| World | `gust` `creak` `bird` `radar` `terminal` |
| *loop* | `engine` `tracks` `servo` `boost` `skid` `wind` `hum` `fire` `saw_spin` `boss` |

## Polish Touch

**Sheen philosophy:** nothing pops, cuts or jumps, and every moment that matters gets one clear beat (sight, sound, words) and then gets out of the way.
One timing language (`--fast` 160 ms taps and exits, `--med` 240 ms arrivals, `--slow` 700 ms moments, one easing), one counter easing, one timer format, one name for the boss.

- **Transitions:** HUD plates, toasts, prompts and sheets fade and slide both in and out; the boot screen fades; the boss bar fills as it arrives and keeps a damage ghost.
- **Camera:** opening shot that eases out from the tank (also a small one after respawn); view drifts toward the sleeping boss; holds on it while it blows apart; wheel zoom glides; wider boss framing, wider still on short landscape phones.
- **Moments:** dip to black before the hangar; boss wake shudder and double ring; hit-stop on the killing blow and slow motion on the final blast; camp toast with its name; one line after the first upgrade naming the next goal; barrel blasts shake by distance.
- **Readability:** on touch the armour alarm sits under the armour readout; the tutorial card and arrow stand down for boss fights (the card also for critical armour); "Muhafız uykuda" on the approach.
- **Copy and numbers:** "Krater Muhafızı" everywhere, no exclamation marks in toasts, waits of a minute or more read as `m:ss`, the workshop wallet rolls like the HUD counter.
- **World life:** idle robots glance around; a parked tank's turret looks about after 5 s with nothing in reach.

Numbers live in `config.js` (`CAMERA`, `FX`, `PLAYER.deathFade`). Gameplay, economy, save format and the audio drop-in convention are unchanged.

## Optimization Touch

Same scene, submitted to the GPU with far less work. Models, layout, gameplay and economy numbers, save key and audio are untouched.

**What was costing what**
- Draw calls: every fence, crate, barrel and robot was drawn mesh by mesh, then again for shadows (about 830 calls at the base).
- Triangles: the instanced scatter (trees, rocks, grass) covered the whole map as one object, so all of it was always drawn.
- Texture memory: about 300 painted canvases, mostly 512 px, on parts a few pixels wide (345 MB after exploring).
- Per frame: program-key rebuilding (shared instanced/plain materials, double-pass transparent quads) and throwaway arrays.

**What was done** (`src/game/perf.js`, tunables in `PERF` in `config.js`)
- Instanced batching of repeated models, culled per object, separately for the camera and the sun.
- Merged shadow-only proxies; hangar and gates compacted like the other props; tank road wheels batched.
- `fitTextures`: drops resolution the closest game camera cannot sample (player tank excluded: the workshop shows it close up).
- One depth material for instanced casters, single-pass ground quads, idle FX pools hidden, static matrices frozen,
  far robots' matrices skipped, trail/track/director allocations removed.
- [own] Shadow hook re-installed after a lost WebGL context is restored.
- [own] Shaders compiled at load instead of at first sight.

**Measured: identical poses, original → now (draw calls / triangles, shadow pass included, desktop 1280×720)**

| Pose | Calls | Triangles |
|---|---|---|
| Base | 833 → 214 | 497k → 378k |
| Biggest camp | 528 → 141 | 279k → 178k |
| Boss | 411 → 150 | 306k → 227k |
| Open scatter | 429 → 141 | 285k → 188k |
| Near tower | 620 → 187 | 453k → 340k |

**Measured: scripted scenarios, original → now.** Headless Chromium with a **software GPU (SwiftShader), 2 GB RAM, no real GPU or phone**.
Touch = 844×390 at DPR 3 with touch emulation and 4× CPU throttle.

| Desktop | fps | Calls | Triangles | Texture MB | GC: count / total / max ms | CPU ms/frame (median) |
|---|---|---|---|---|---|---|
| Base | 1.2 → 0.7 | 729 → 172 | 392k → 300k | 158 → 118 | 11/55/24 → 5/18/14 | 12.1 → 9.8 |
| Many-enemy fight | 1.1 → 0.4 | 440 → 84 | 192k → 114k | 234 → 144 | 6/9/4 → 2/2/1 | 8.2 → 12.6 |
| Boss | 0.9 → 0.5 | 454 → 166 | 296k → 252k | 345 → 198 | 8/8/2 → 4/21/11 | 5.9 → 6.0 |
| Map sweep ~30 m/s | 1.4 → 1.5 | 361 → 123 | 206k → 127k | 345 → 156* | 8/5/1 → 6/20/12 | 5.1 → 3.5 |
| Workshop open | 7.7 → 8.8 | world not drawn | – | 393 → 204* | 396/408/21 → 397/312/17 | 0.4 → 0.4 |

| Touch | fps | Calls | Triangles | Texture MB | GC: count / total / max ms | CPU ms/frame (median) |
|---|---|---|---|---|---|---|
| Base | 0.9 → 1.3 | 722 → 166 | 391k → 299k | 153 → 118 | 9/114/47 → 4/85/40 | 47 → 29 |
| Many-enemy fight | 1.3 → 1.5 | 433 → 106 | 191k → 102k | 229 → 134* | 8/29/12 → 10/112/43 | 37 → 36 |
| Boss | 0.4 → 1.1 | 514 → 185 | 360k → 242k | 251 → 165* | 10/194/62 → 6/113/49 | 63 → 21 |
| Map sweep ~30 m/s | 0.2 → 1.9 | 326 → 136 | 241k → 141k | 286 → 153* | 7/129/50 → 8/17/4 | 45 → 30 |
| Workshop open | 5.9 → 6.8 | world not drawn | – | 334 → 213* | 392/838/158 → 383/530/50 | 4.5 → 2.3 |

\* Textures upload on first sight, and these rows were run in a fresh browser (the sandbox ran out of memory on long sessions),
so their texture totals are not like-for-like with the original's longer session.

**Reading the numbers**
- The fps column is software rasterising. It swings several-fold between runs of the same build and says nothing about real hardware.
  **60 fps desktop, 30 fps mobile and the quality ladder staying on its top rung are not verified.** Runs pin shadows to `high`.
- CPU and GC figures are also noisy on this machine (2 cores); draw calls, triangles and texture bytes are exact counts.
- The first workshop opening costs about 450 GC events (new WebGL context), in the original too; afterwards it is about 5 per 5 s.
- Parity: nine fixed desktop views, original against now, differ by more than 24/255 in at most 0.035 % of pixels.
  Touch and moving gameplay were not pixel-compared.
