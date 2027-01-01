// Pure data. 1 unit = 1 m, north = -Z, east = +X, rotDeg 0 faces -Z (positive turns counter-clockwise from above).
const P = (id, x, z, rotDeg = 0, extra = {}) => ({ id, x, z, rotDeg, ...extra });

export const LAYOUT = {
  ground: { size: 220 },
  outpost: { minX: -40, maxX: 40, minZ: -30, maxZ: 30 },
  // Openings follow the reference art: south gate, north gate, and the side road crossing west and east.
  wallRuns: [
    { from: [-40, -30], to: [11.8, -30] }, { from: [16.2, -30], to: [40, -30] }, // north, gate at x=14
    { from: [-40, 30], to: [-2.2, 30] }, { from: [2.2, 30], to: [40, 30] },      // south, gate at x=0
    { from: [-40, -30], to: [-40, -11] }, { from: [-40, -3], to: [-40, 30] },    // west
    { from: [40, -30], to: [40, -11] }, { from: [40, -3], to: [40, 30] } ],      // east
  corners: [[-40, -30, 90], [40, -30, 180], [40, 30, 270], [-40, 30, 0]],
  // gapDeg = compass bearings from the centre (0 north, 90 east); openings = [x, z, radius] for road crossings
  fenceRing: { offset: 2.2, gapDeg: [[250, 290]], openings: [[0, 32.2, 4], [14, -32.2, 4], [42.2, -7, 4]] },
  gate: { id: 'ENV-GATE-01', x: 0, z: 30, rotDeg: 0 },
  northGate: { id: 'ENV-GATE-01', x: 14, z: -30, rotDeg: 0 },
  roads: [ // first is main (6 m), the rest 4 m
    [[2, 109], [-1, 80], [1, 52], [0, 30], [0, 26]],
    [[0, 30], [-2, 24], [-9, 17], [-11, 8], [-7, -2], [3, -7], [12, -11], [14, -20], [14, -30], [11, -39], [2, -46], [0, -58]], // west of hangar
    [[0, 30], [3, 24], [12, 19], [17, 10], [17, -3], [12, -11]],                                  // east of hangar
    [[-109, -4], [-84, -7], [-60, -4], [-40, -7], [-22, -7], [-7, -2]],                           // west road
    [[17, -3], [28, -7], [40, -7], [60, -6], [84, -9], [109, -6]],                                // east road
    [[-60, -4], [-57, -20], [-52, -36], [-48, -46]],                                              // to NW camp
    [[13, -36], [26, -36], [37, -40], [46, -47]] ],                                               // to NE camp
  patches: [ { type: 'cracked', x: -22, z: 52, w: 30, h: 20 }, { type: 'cracked', x: 52, z: -22, w: 20, h: 15 },
             { type: 'cracked', x: 36, z: 46, w: 20, h: 14 }, { type: 'cracked', x: -31, z: -77, w: 18, h: 13 } ],
  gravel: [ { x: 1, z: 8, w: 30, h: 24 }, { x: -3, z: -18, w: 30, h: 14 }, { x: 29, z: 4, w: 14, h: 18 },
            { x: 25, z: 20, w: 15, h: 13 } ],
  yard: { x: -21, z: 12, w: 24, h: 24 },
  aprons: 'AUTO', // map.js paints an apronDecal under every building placement + the yard
  // Zone data (Level Touch). Rings are measured from the hangar: welcome <= 55 m, frontier 55-75 m,
  // deep 75-100 m, corners > 100 m. Optional: aggro (m, overrides ZONES.aggroRange),
  // lead (0..1: D3/D4 aim ahead of a moving tank),
  // dressing = landmark props as [id, dx, dz, rotDeg] from the zone centre (kept >= 9 m out, off the spawn spots).
  camps: [
    // ---- the four original camps ----
    { name: 'Batı kampı', x: -62, z: -6, robots: ['EN-D1', 'EN-D2', 'EN-D2', 'EN-D2'] },
    { name: 'Kuzeybatı kampı', x: -49, z: -49, robots: ['EN-D1', 'EN-D1', 'EN-D3'] },
    { name: 'Doğu kampı', x: 62, z: -8, robots: ['EN-D1', 'EN-D1', 'EN-D4'] },
    { name: 'Kuzeydoğu kampı', x: 49, z: -49, robots: ['EN-D1', 'EN-D3', 'EN-D2', 'EN-D4'] },
    // ---- welcome ring: south of the outpost ----
    { name: 'Güney hurdalığı', x: -24, z: 56, aggro: 14, robots: ['EN-D1', 'EN-D1', 'EN-D1'],
      dressing: [['ENV-SCRAP-01', -10, 3, 20], ['ENV-TIRE-01', -9, -4, 0], ['ENV-SCRAP-01', 3, 11, 110]] },
    { name: 'Güney talimgâhı', x: 24, z: 54, aggro: 15, robots: ['EN-D1', 'EN-D1', 'EN-D2'],
      dressing: [['ENV-SAND-01', 10, 2, 90], ['ENV-SAND-01', 10, 4, 90], ['ENV-JERSEY-01', 2, 11, 0]] },
    // ---- frontier ring ----
    { name: 'Güney yolu pususu', x: 4, z: 88, aggro: 17, robots: ['EN-D1', 'EN-D1', 'EN-D2', 'EN-D2'],
      dressing: [['ENV-JERSEY-01', -11, -3, 70], ['ENV-HEDGE-01', 10, 4, 20], ['ENV-HEDGE-01', 11, -3, 50]] },
    { name: 'Batı çayırı', x: -62, z: 36, robots: ['EN-D1', 'EN-D1', 'EN-D2', 'EN-D2'],
      dressing: [['ENV-CONT-01', -12, 1, 90], ['ENV-SCRAP-01', 2, 11, 40]] },
    { name: 'Doğu çukuru', x: 58, z: 42, robots: ['EN-D3', 'EN-D1', 'EN-D1'],
      dressing: [['ENV-CAMO-01', 11, 4, 30], ['ENV-SAND-01', 3, 11, 0], ['ENV-SAND-01', 5, 11, 0]] },
    // ---- deep ring: long sight lines ----
    { name: 'Batı nöbet hattı', x: -89, z: -34, robots: ['EN-D2', 'EN-D2', 'EN-D2', 'EN-D3'],
      dressing: [['ENV-TOWER-01', -11, -2, 270], ['ENV-JERSEY-01', -10, 6, 60], ['ENV-JERSEY-01', -10, -9, 120]] },
    { name: 'Doğu nöbet hattı', x: 90, z: 18, robots: ['EN-D2', 'EN-D2', 'EN-D4'],
      dressing: [['ENV-TOWER-01', 11, 0, 90], ['ENV-JERSEY-01', 9, 8, 120], ['ENV-JERSEY-01', 9, -8, 60]] },
    // ---- corners: optional, each with its own flavour ----
    { name: 'Testere yuvası', x: -82, z: 76, aggro: 21, robots: ['EN-D1', 'EN-D1', 'EN-D1', 'EN-D4', 'EN-D1', 'EN-D1', 'EN-D1'],
      dressing: [['ENV-CONT-01', -12, 2, 90], ['ENV-CONT-01', -2, 12, 0], ['ENV-SCRAP-01', -8, 10, 30], ['ENV-TIRE-01', -11, -5, 0]] },
    { name: 'Roket mevzii', x: 80, z: 78, aggro: 20, lead: 0.6, robots: ['EN-D4', 'EN-D2', 'EN-D4', 'EN-D1'],
      dressing: [['ENV-CAMO-01', 11, 6, 45], ['ENV-SAND-01', 11, -2, 90], ['ENV-SAND-01', 11, -4, 90], ['ENV-CONT-01', 0, 12, 0]] },
    { name: 'Yıkık kale', x: -82, z: -78, lead: 0.6, robots: ['EN-D3', 'EN-D3', 'EN-D3', 'EN-D4'],
      dressing: [['ENV-BUNKER-01', -12, -6, 0], ['ENV-TOWER-01', -11, 7, 270], ['ENV-JERSEY-01', -3, -11, 0], ['ENV-JERSEY-01', 4, -11, 10], ['ENV-SCRAP-01', -11, 2, 0]] },
    { name: 'Cephanelik', x: 82, z: -78, aggro: 21, lead: 0.85, robots: ['EN-D4', 'EN-D3', 'EN-D4', 'EN-D2', 'EN-D4'],
      dressing: [['ENV-CONT-01', 12, -3, 90], ['ENV-CONT-01', 12, 4, 90], ['ENV-CONT-01', 1, -12, 0], ['ENV-CONT-01', -6, -12, 0], ['ENV-TOWER-01', 11, -11, 90]] } ],
  turtle: { name: 'Kaplumbağa yuvası', id: 'EN-D3', x: -24, z: -40 },
  bossZone: { x: 0, z: -66, r: 16, boss: 'BOSS' },
  placements: [
    P('ENV-HANGAR-01', 0, 9, 180), P('ENV-TERM-01', 8, 8, 180),
    P('ENV-FUEL-01', 27, 20, 90), P('ENV-UTIL-01', 32, 7, 90),
    P('ENV-RADAR-01', 28, -1, 180), P('ENV-BARRACK-01', -23, -17),
    P('ENV-BUNKER-01', 0, -19), P('ENV-TOWER-01', 31, -22),
    P('ENV-TOWER-01', -32, 20, 180), P('ENV-CAMO-01', 23, -43, 45),
    // supply yard west-center
    P('ENV-CONT-01', -27, 6, 0, { tint: '#A8432F' }), P('ENV-CONT-01', -27, 6, 0, { y: 2.6, tint: '#3E5F6B' }),
    P('ENV-CONT-01', -24, 1.5, 0, { tint: '#56734A' }), P('ENV-CONT-01', -21, 10, 90, { tint: '#7A776E' }),
    P('ENV-CONT-01', -18, 22, 0, { tint: '#3E5F6B' }),
    P('ENV-CRATE-01', -23, 21, 15), P('ENV-CRATE-01', -17, 3, -10), P('ENV-BOX-01', -16, 5),
    P('ENV-BARREL-01', -24, 14), P('ENV-TIRE-01', -19, 14), P('ENV-TIRE-01', -18, 13),
    P('ENV-SCRAP-01', -13, 22), P('ENV-TOOLBOX-01', -15, 17, 30),
    // around barrack and bunker
    P('ENV-CRATE-01', -28, -12.5, 8), P('ENV-BARREL-01', -18, -12.5), P('ENV-CRATE-01', -8, -20, 20),
    P('ENV-SAND-01', -3.5, -14.5, 25), P('ENV-SAND-01', 3.5, -14.5, -25),
    // gate defense, outside the south wall
    P('ENV-SAND-01', -5.5, 34, 30), P('ENV-SAND-01', -7.2, 34.6), P('ENV-SAND-01', 5.5, 34, -30), P('ENV-SAND-01', 7.2, 34.6),
    P('ENV-JERSEY-01', -8, 39, 20), P('ENV-JERSEY-01', -11, 38), P('ENV-JERSEY-01', 8, 39, -20), P('ENV-JERSEY-01', 11, 38),
    P('ENV-HEDGE-01', -6, 45, 20), P('ENV-HEDGE-01', 7, 46, -15), P('ENV-HEDGE-01', -11, 43, 40), P('ENV-HEDGE-01', 12, 43, -35),
    // barrier arc in front of the boss crater
    P('ENV-HEDGE-01', -20, -53, 30), P('ENV-HEDGE-01', -13, -49, 10), P('ENV-HEDGE-01', -6, -48, 50),
    P('ENV-HEDGE-01', 7, -49, 15), P('ENV-HEDGE-01', 14, -51, 40), P('ENV-HEDGE-01', 20, -54, 5),
    // camp dressing
    P('ENV-SAND-01', -56, -45, 60), P('ENV-SAND-01', -43, -45, -45), P('ENV-CRATE-01', -55, -53), P('ENV-BARREL-01', -43, -54),
    P('ENV-SAND-01', 45, -53, 45), P('ENV-SAND-01', 56, -46, -55), P('ENV-BOX-01', 55, -54, 20),
    // player
    P('PL_TANK', 0, 19, 180) ],
  scatter: [ { kind: 'grass', count: 420, zone: 'everywhere' }, { kind: 'rock', count: 70, zone: 'outside' },
             { kind: 'bush', count: 50, zone: 'outside' }, { kind: 'pine', count: 26, zone: 'edgesN' },
             { kind: 'tree', count: 14, zone: 'edgesW' }, { kind: 'deadtree', count: 10, zone: 'edgesE' } ],
  wavePath: [[-52, -7], [-40, -7], [-22, -7], [-9, -1], [-11, 10], [0, 24]], // west camp -> gate approach
  playerStart: { x: 0, z: 19 }
};
