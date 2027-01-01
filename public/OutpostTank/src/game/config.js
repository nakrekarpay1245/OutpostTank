// Every gameplay / tuning number lives here. 1 unit = 1 m.

export const LOOP = { maxDt: 0.05, pixelRatioDesktop: 1.75, pixelRatioTouch: 1.4 };

export const PLAYER = {
  hp: 100, speed: 8.5,           // top forward speed (m/s); the speed upgrade scales it
  radius: 1.35, halfLen: 1.1, hitRadius: 1.6,    // two collision circles along the hull
  spring: 190, damping: 15,      // hull suspension: heavy, one visible rebound
  accelPitch: 1.5, turnRoll: 0.085, bumpGain: 1.0,
  fireInterval: 0.7, damage: 20, range: 18,
  projectileSpeed: 42, turretRate: 7, turretSharp: 12, aimTolerance: 0.12,
  recoilKick: 0.55, recoilNudge: 0.9,
  targetStick: 2.5,              // m: another target must be this much closer before the turret switches
  lowHpBeat: 0.25, beatInterval: 1.05,  // warning heartbeat below this share of armour
  respawnZoom: 0.78,             // camera closes in on the wreck
  repairPerSec: 12, spawn: { x: 0, z: 19, yaw: Math.PI }, respawn: { x: 0, z: 10.1, yaw: Math.PI },
  deathDelay: 2.2, deathFade: 0.35,  // s of fade to black before the hangar
};

// tracked-vehicle handling
export const TANK = {
  accel: 7.5, brake: 17, coast: 6.5, handbrake: 20,   // m/s^2
  reverse: 0.6,                    // reverse top speed as a share of forward
  spoolUp: 3.2, spoolDown: 6,      // engine response, 1/s
  pivotRate: 2.25, turnRate: 1.8,  // rad/s at standstill / at top speed
  yawAccel: 7.5, yawBrake: 12,     // rad/s^2
  turnDrag: 0.16,                  // share of top speed lost in a full turn
  grip: 10, slideGrip: 2.6, halfGauge: 1.2,
  boostTime: 2.2, boostRecharge: 8, boostMin: 0.25, boostSpeed: 1.45, boostAccel: 1.9,
  ramSpeed: 3.6, ramDamage: 3.2, ramCooldown: 0.7, fenceSpeed: 5.5,
  touchTravel: 58,                 // px of thumb travel for full input
};

export const CAMERA = { fov: 38, height: 27, back: 19, zoomMin: 0.65, zoomMax: 1.55, zoomEase: 12, portraitMax: 1.8, portraitPow: 0.75, lead: 0.3, follow: 6,
  yawFollow: 2.4, ahead: 2.2, speedZoom: 0.09,
  // combat framing: the view leans toward whoever is fighting you so they stay on screen
  threatLean: 0.4, threatMax: 4.5, bossLean: 0.65, bossMax: 10.5, bossZoom: 0.18, threatEase: 2.2,
  shake: 1.0,
  // opening shot: starts close on the tank and eases out once the player has control
  intro: 0.68, introEase: 1.5, respawnIntro: 0.86,
  // boss framing: visible before it wakes (approach), and on short landscape phones kept clear of the top HUD
  bossSight: 38, bossSightLean: 0.3, shortHeight: 500, shortBossZoom: 0.3, shortBossLean: 0.68, shortBossMax: 11 };

export const ENEMIES = {
  'EN-D1': { hp: 45, speed: 5.4, radius: 0.9, reward: 1, weapon: 'saw', damage: 5, range: 2.8, keep: 2.3, cooldown: 1.0, gauge: 1.1 },
  'EN-D2': { hp: 75, speed: 3.6, radius: 0.9, reward: 3, weapon: 'burst', damage: 3, range: 13, keep: 9, cooldown: 2.3, burst: 3, burstGap: 0.13, shotSpeed: 26, gauge: 1.0 },
  'EN-D3': { hp: 220, speed: 1.7, radius: 1.1, reward: 8, weapon: 'heavy', damage: 15, range: 15, keep: 11, cooldown: 3.6, shotSpeed: 15, splash: 2.4, gauge: 1.3 },
  'EN-D4': { hp: 120, speed: 3.0, radius: 1.0, reward: 20, weapon: 'rocket', damage: 12, range: 16, keep: 12, cooldown: 3.3, shotSpeed: 17, splash: 2.0, gauge: 1.5 },
};

export const ZONES = {
  aggroRange: 18, leashPad: 10,
  respawnOne: 30, respawnWipe: 150,
  wanderMin: 6, wanderMax: 10,
  healDelay: 4,               // s without being hit before a damaged, never-aggroed robot goes home to heal
  provokeTime: 4,             // s a robot keeps fighting back after being shot from outside its leash
  spawnRise: 0.9,             // s a respawning robot needs to dig out before it can move or shoot
  spawnClear: 9,              // m: robots wait to respawn while you stand this close to their spot
  windup: { heavy: 0.55, rocket: 0.45 }, // s of visible charge before the big shots
  returnGhostAfter: 14, // s: a robot still not home by then walks straight through obstacles
  campRadius: 9, turtleRadius: 5,
  interior: [ // inside the walls: the first fights of a new save, so mostly saws
    { name: 'Radar avlusu', x: 31, z: -13, r: 6, aggro: 15, robots: ['EN-D1', 'EN-D1'] },
    { name: 'Kuzeydoğu devriyesi', x: 20, z: -22, r: 6, aggro: 15, robots: ['EN-D1', 'EN-D2'] },
  ],
  fxRange: 48,                // m: robots further from you than this leave no track marks (keeps the trail ring for what you see)
};

export const BOSS = {
  hp: 2200, hpPerUpgrade: 0.08, hpPerKill: 0.15,
  aggroRadius: 20, chasePad: 15, patrolRadius: 4, speed: 2.6, keep: 11, turnRate: 1.4, turretRate: 1.8, radius: 2.7,
  range: 24, cannonDamage: 9, lead: 0.9, cannonInterval: 2.4, cannonSpeed: 22, cannonSplash: 2.2,
  volleyInterval: 9,
  // rockets per volley by remaining boss HP: the opening teaches the pattern, the full salvo arrives late
  volleyPhases: [{ above: 0.66, count: 3 }, { above: 0.33, count: 4 }, { above: 0, count: 5 }],
  volleyDelay: 1.25, volleySpread: 5.5, volleyDamage: 16, volleyRadius: 2.4,
  spawnClear: 8, rise: 1.8,     // waits until you are this far outside the crater rim, then digs out
  dropGold: 150, dropPieces: 15, bankedBonus: 25, quietTime: 300, coinLife: 300,
};

export const ECONOMY = {
  cargo: 20, magnet: 3.0, pickup: 1.2, coinLife: 120, coinPool: 90,
  crateReward: 1, barrelReward: 2, barrelRadius: 4.2, barrelDamage: 70, barrelPlayerDamage: 18,
  crateHp: 20, barrelHp: 20, destructibleRespawn: 90, destructibleAimRange: 10,
  interactRange: 4.2,
  gateOpenDist: 11, gateCloseDist: 13,
  // extra breakables placed by the game (the map itself only has a few)
  extraCrates: [[-44, 4], [-58, -14], [44, 3], [61, -13], [-41, -56], [57, -41], [-9, -40], [9, 37]],
  extraBarrels: [[-59, 2], [59, 1], [41, -55], [-55, -41],
    [76, -72], [89, -74], [74, 72], [-75, 70]], // the last four sit in the corner zones: a tool, and a trap
};

// cost(level) = COSTS[level] * mult
export const COSTS = [25, 60, 120, 220, 400];
export const UPGRADES = [
  { id: 'hull', name: 'Gövde', icon: 'shield', mult: 1.0, per: 25 },
  { id: 'damage', name: 'Hasar', icon: 'bullet', mult: 1.2, per: 0.25 },
  { id: 'rate', name: 'Atış hızı', icon: 'watch', mult: 1.2, per: 0.15 },
  { id: 'barrels', name: 'Namlu', icon: 'twin', mult: 1.5, per: 0.08, twinAt: 3, twinShare: 0.65 },
  { id: 'spread', name: 'Saçılım', icon: 'cone', mult: 1.4, per: 0.4, sideAt: 2, sideShare: [0, 0, 0.22, 0.28, 0.33, 0.33], angle: 0.16 },
  { id: 'range', name: 'Menzil', icon: 'cross', mult: 1.0, per: 0.10 },
  { id: 'speed', name: 'Sürat', icon: 'tracks', mult: 0.8, per: 0.08 },
  { id: 'cargo', name: 'Kargo', icon: 'crate', mult: 0.8, per: 10 },
  { id: 'magnet', name: 'Mıknatıs', icon: 'magnet', mult: 0.7, per: 1.5 },
];

export const FX = {
  trailQuads: 3200, trackLife: 26, trackStep: 0.3,
  particleCap: 520, glowCap: 220, sparkCap: 260, starCap: 72, dustSpeedFrac: 0.4,
  damageNumbers: 40, numberMerge: 0.35,  // s: hits on one robot inside this window add up
  healthBars: 10,             // damaged robots that can show a bar at once
  hitStop: 0.055, hitStopScale: 0.15,     // micro freeze on a kill
  deathSlow: 0.7, deathSlowScale: 0.4,    // slow motion as your own tank goes up
  wreckSmoke: 2.6,            // s a destroyed robot keeps smouldering
  bossHitStop: 0.14, bossSlow: 0.9,  // the killing blow on the boss, then its final blast in slow motion
  idleScan: 5,                 // s of standing with nothing in reach before the turret starts looking around
  motes: 0.22,                // s between drifting dust wisps (world liveliness)
};

export const LIGHT = { shadowBox: 55, shadowMap: 2048, sunOffset: [-22, 34, -12], sunIntensity: 2.3, hemiIntensity: 1.05, fog: ['#C4B49C', 55, 150] };
export const DEGRADE = { interval: 2, minFps: 30, shadowMapLow: 1024, pixelRatioLow: 1.4, warmup: 4 };

export const AUDIO = { sfx: 0.8, music: 0.8, master: 1.15, musicRatio: 0.45, bpm: 76 };

// Optimization Touch: how the scene is submitted to the GPU. None of these affect gameplay.
export const PERF = {
  cullSlack: 1.25, cullPad: 0.6,   // bounding sphere growth so animation (legs, emerge, flinch) never pops at the edge
  texSafety: 1.5,                  // texels kept per screen pixel at the closest zoom, before a mip level is dropped
  texCoverage: 0.98,               // share of a texture's surface area that must meet that density
  texMin: 64,
};
