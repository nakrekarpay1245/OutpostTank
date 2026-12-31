// Outpost Tank — integration registry: real model adapters keyed by map ids.
// Adapter contract (from src/map/map.js makeSpawner): (entry, bounds) => Object3D
//   origin at base centre, lowest point y = 0, forward -Z. entry = {id,x,z,rotDeg,tint,y}.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as B from './buildings/models.js';
import * as P from './props/models.js';
import { build as buildPL }    from './chars/models/pl_tank.js';
import { build as buildD1 }    from './chars/models/d1.js';
import { build as buildD2 }    from './chars/models/d2.js';
import { build as buildD3 }    from './chars/models/d3.js';
import { build as buildD4 }    from './chars/models/d4.js';
import { build as buildBoss }  from './chars/models/boss.js';

// ---------- adapters ----------
const plain = (fn, id) => () => { const root = fn(); if (id) root.name = id; return root; };
const tinted = fn => entry => fn(entry?.tint || '#A8432F');

// merges a model into ONE single-material mesh so map.js can instance it (scatter path)
function merged(fn, id) {
  const root = fn(); if (id) root.name = id;
  root.updateMatrixWorld(true);
  const geos = [], mats = [];
  root.traverse(o => { if (o.isMesh) { let g = o.geometry.clone().applyMatrix4(o.matrixWorld); if (g.index) g = g.toNonIndexed(); geos.push(g); mats.push(o.material); } });
  const out = mergeGeometries(geos, true);
  return out ? new THREE.Mesh(out, mats) : root;
}

// ---------- building builders (id -> function) ----------
const BFN = {
  'ENV-WALL-01': B.buildWall01,   'ENV-WALL-02': B.buildWall02,  'ENV-FENCE-01': B.buildFence01,
  'ENV-GATE-01': B.buildGate01,   'ENV-TOWER-01': B.buildTower01,'ENV-BUNKER-01': B.buildBunker01,
  'ENV-BARRACK-01': B.buildBarrack01, 'ENV-HANGAR-01': B.buildHangar01, 'ENV-TERM-01': B.buildTerm01,
  'ENV-FUEL-01': B.buildFuel01,   'ENV-RADAR-01': B.buildRadar01,'ENV-UTIL-01': B.buildUtil01,
  'ENV-CAMO-01': B.buildCamo01,
};

// ---------- registry ----------
export const REGISTRY = {
  // buildings
  ...Object.fromEntries(Object.entries(BFN).map(([id, fn]) => [id, plain(fn, id)])),
  // props (container keeps its tint support; rest are plain)
  'ENV-SAND-01':    plain(P.buildSand01,   'ENV-SAND-01'),
  'ENV-JERSEY-01':  plain(P.buildJersey01, 'ENV-JERSEY-01'),
  'ENV-HEDGE-01':   plain(P.buildHedge01,  'ENV-HEDGE-01'),
  'ENV-CONT-01':    tinted(P.buildCont01),
  'ENV-CRATE-01':   plain(P.buildCrate01,  'ENV-CRATE-01'),
  'ENV-BOX-01':     plain(P.buildBox01,    'ENV-BOX-01'),
  'ENV-BARREL-01':  plain(P.buildBarrel01, 'ENV-BARREL-01'),
  'ENV-TIRE-01':    plain(P.buildTire01,   'ENV-TIRE-01'),
  'ENV-SCRAP-01':   plain(P.buildScrap01,  'ENV-SCRAP-01'),
  'ENV-TOOLBOX-01': plain(P.buildToolbox01,'ENV-TOOLBOX-01'),
  'PU-GOLD-01':     plain(P.buildGold01,   'PU-GOLD-01'),
  'PU-LOOT-01':     plain(P.buildLoot01,   'PU-LOOT-01'),
  // characters (LAYOUT uses short ids; full ids included for the game)
  'PL_TANK': plain(buildPL, 'PL_TANK'),
  'EN-D1': plain(buildD1, 'EN-D1-SAW-01'), 'EN-D1-SAW-01': plain(buildD1, 'EN-D1-SAW-01'),
  'EN-D2': plain(buildD2, 'EN-D2-BOX-01'), 'EN-D2-BOX-01': plain(buildD2, 'EN-D2-BOX-01'),
  'EN-D3': plain(buildD3, 'EN-D3-TUR-01'), 'EN-D3-TUR-01': plain(buildD3, 'EN-D3-TUR-01'),
  'EN-D4': plain(buildD4, 'EN-D4-ROK-01'), 'EN-D4-ROK-01': plain(buildD4, 'EN-D4-ROK-01'),
  'BOSS': plain(buildBoss, 'BOSS-TANK-01'), 'BOSS-TANK-01': plain(buildBoss, 'BOSS-TANK-01'),
  // scatter-capable single-mesh versions (map.js buildScatter instances the first mesh)
  'ENV-TREE-01': entry => merged(P.buildTree01, 'ENV-TREE-01'),
  'ENV-TREE-02': entry => merged(P.buildTree02, 'ENV-TREE-02'),
  'ENV-PINE':    entry => merged(P.buildPine01, 'ENV-TREE-PINE-01'),
  'ENV-BUSH-01': entry => merged(P.buildBush01, 'ENV-BUSH-01'),
  'ENV-ROCK-01': entry => merged(P.buildRock01, 'ENV-ROCK-01'),
};

// ---------- asset browser data (viewer tabs) ----------
export const CHAR_ASSETS = [
  { id: 'PL_TANK',       label: 'Oyuncu Tankı',  file: 'pl_tank', pivots: ['PL_turret'] },
  { id: 'EN-D1-SAW-01',  label: 'T1 Testere',    file: 'd1',      pivots: [] },
  { id: 'EN-D2-BOX-01',  label: 'T2 Kare',       file: 'd2',      pivots: [] },
  { id: 'EN-D3-TUR-01',  label: 'T3 Kaplumbağa', file: 'd3',      pivots: ['D3_cannon'] },
  { id: 'EN-D4-ROK-01',  label: 'T4 Roket',      file: 'd4',      pivots: [] },
  { id: 'BOSS-TANK-01',  label: 'Boss',          file: 'boss',    pivots: [] },
];
const CHAR_BUILD = { PL_TANK: buildPL, 'EN-D1-SAW-01': buildD1, 'EN-D2-BOX-01': buildD2, 'EN-D3-TUR-01': buildD3, 'EN-D4-ROK-01': buildD4, 'BOSS-TANK-01': buildBoss };

export function buildAsset(id) {          // fresh instance for the asset browser
  if (BFN[id]) return BFN[id]();
  if (P.BUILDERS[id]) return P.BUILDERS[id]();
  if (CHAR_BUILD[id]) { const r = CHAR_BUILD[id](); r.name = id; return r; }
  return null;
}
export function pivotsOf(id) {
  const a = [...B.ASSETS, ...P.ASSETS].find(a => a.id === id);
  return a ? a.pivots : (CHAR_ASSETS.find(a => a.id === id)?.pivots || []);
}
