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

## Controls

| | PC (pointer devices) | Touch devices |
|---|---|---|
| Drive (8-way, arcade) | WASD / arrows | one left joystick (appears where you touch) |
| Aim + fire | automatic | automatic |
| Shop (at the terminal) | E | "Mağaza" button |
| Zoom | mouse wheel | — |
| Pause / settings | Esc, P or gear | gear |

Touch UI is chosen by `(hover: none) and (pointer: coarse)`; `?touch` forces it for testing on a desktop.

## Rules

- **Auto-fire** only at targets inside the dashed ring with a clear line of sight. Projectiles stop at ring range. With no robot in the ring, the turret breaks crates/barrels within 10 m.
- **Gold**: *Yük* (cargo, lost on death) and *Hangar* (safe). Park inside the hangar to bank and repair.
- **Death**: cargo is lost; you respawn in the hangar at full HP. Balance, upgrades and boss kill count persist in `localStorage` (`outpostTank.v2`).
- Crates give 1 gold. Red barrels explode (area damage, hurts you too) and give 2. Both come back after 90 s when you are away. Trees, rocks and walls are indestructible; only the boss knocks down fence.

## Zones

| Zone | Robots | Radius |
|---|---|---|
| Batı kampı | D1, D2, D2, D4 | 9 |
| Kuzeybatı kampı | D1, D1, D3 | 9 |
| Doğu kampı | D2, D4, D1 | 9 |
| Kuzeydoğu kampı | D1, D3, D2, D4 | 9 |
| Kaplumbağa yuvası | D3 | 5 |
| Radar avlusu (inside walls) | D1, D2 | 6 |
| Kuzeydoğu devriyesi (inside walls) | D1, D2 | 6 |
| Krater | boss | 16 |

- Idle robots pick a random point in their zone every 6–10 s.
- **Aggro/chase** while you are within 18 m of that robot **and** within zone radius + 10 m of the zone centre. Otherwise it walks home and heals fully on arrival. A robot damaged from outside the leash (possible, since your ring can reach past it) does not fight back; it goes home and heals once you stop hitting it for 4 s.
- **Respawn**: one kill → that robot returns after 30 s. Whole zone killed → empty for 150 s, then all return together.

## Robots

| | HP | Speed | Attack | Damage | Reward |
|---|---|---|---|---|---|
| T1 (D1 saw) | 45 | 5.4 | melee | 5 / s | 1 |
| T2 (D2 box) | 75 | 3.6 | 3-round burst, 13 m | 3 × 3 | 3 |
| T3 (D3 turtle) | 220 | 1.7 | heavy shell + shockwave, 15 m | 15 | 8 |
| T4 (D4 rocket) | 120 | 3.0 | rocket, 16 m | 12 | 20 |

## Boss

HP = 2200 × (1 + 0.08 × upgrade levels bought) × (1 + 0.15 × boss kills). Wakes when you come within 20 m of the crater centre (or shoot it from within 31 m), never goes further than 31 m out, returns and heals. Twin cannons lead your movement; a 5-rocket volley marks red circles (stand still, or keep going straight, and you get hit). Death: chain explosions, 150 gold on the ground (kept 5 min; cargo limit applies, so it takes trips), +25 straight to the balance, 5 minutes of quiet. The boss is alive again after a page reload.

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
| `PLAYER` | drive, turn, suspension spring, recoil, weapon, repair, spawn points |
| `CAMERA` | tilt, zoom limits, follow, portrait framing |
| `ENEMIES`, `ZONES` | robot stats; aggro, leash, respawn, interior zones |
| `BOSS` | HP ladder, weapons, leash, drops |
| `ECONOMY`, `COSTS`, `UPGRADES` | gold, magnet, destructibles, prices |
| `FX`, `LIGHT`, `DEGRADE`, `AUDIO` | pool caps, shadows, quality ladder, mix |

Cosmetic values (particle sizes, synth envelopes, colours) stay next to the code that draws or plays them.

## Quality ladder

In "Otomatik", fps is checked every 2 s (after a 4 s warm-up). Below 30 fps one step engages and is logged as `[kalite] …`: shadow map 1024 → shadows off → lower pixelRatio → half particles. It does not step back up; choosing "Otomatik" again resets it.

## Audio

All sound is synthesised with WebAudio and starts after the first input. To use real CC0 files, put them in `assets/sfx/` and list them in `SFX_FILES` (`src/game/sfx.js`); missing entries fall back to the synth.

## Code map (`src/game/`)

`main` loop/camera/lights · `config` · `state` `save` · `input` · `world` collisions, gates, destructibles · `meshutil` draw-call merging · `tank` · `zones` `enemies` `boss` · `combat` · `fx` · `economy` `upgrades` · `hud` + `ui.css` · `sfx` `music`.

`game.html?debug` exposes `window.__game` (`tick(seconds)`, `draw()`), used for scripted testing.
