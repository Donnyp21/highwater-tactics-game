// HIGHWATER data: terrain, the 14 unit types, 5 hero skills and 6 campaign maps.
// The sea floods one row from the south every round; hills and shrines stay dry.

export const COLS = 11;
export const ROWS = 8;

export const TERRAIN = {
  '.': { name: 'Shore', cost: 1, cover: 0, dry: true },
  ',': { name: 'Sand', cost: 1, cover: 0, dry: true },
  f: { name: 'Mangrove', cost: 2, cover: 20, dry: true },
  h: { name: 'High ground', cost: 2, cover: 10, dry: true, island: true, rangeBonus: 1 },
  '#': { name: 'Rock', cost: 99, cover: 0, dry: true, blocked: true },
  s: { name: 'Shrine', cost: 1, cover: 10, dry: true, island: true, heal: 6 },
  b: { name: 'Causeway', cost: 1, cover: 0, dry: true },
  '~': { name: 'Sea', cost: 99, cover: 0, dry: false, blocked: true },
};

// side: 'hero' | 'foe'. range is [min, max] in Manhattan tiles.
export const UNIT_TYPES = {
  captain:    { name: 'Mara',   title: 'Captain',    side: 'hero', hp: 36, move: 4, atk: 10, range: [1, 1], speed: 6,  icon: '⚑', color: '#ffd166', skill: 'rally' },
  archer:     { name: 'Ivo',    title: 'Archer',     side: 'hero', hp: 25, move: 4, atk: 9,  range: [2, 3], speed: 7,  icon: '➶', color: '#8be9c9', skill: 'volley' },
  lancer:     { name: 'Petra',  title: 'Lancer',     side: 'hero', hp: 31, move: 5, atk: 8,  range: [1, 1], speed: 8,  icon: '↗', color: '#f4a261', skill: 'shove', pushes: 1 },
  tidecaller: { name: 'Sela',   title: 'Tidecaller', side: 'hero', hp: 25, move: 4, atk: 7,  range: [1, 2], speed: 5,  icon: '≈', color: '#7fd4ff', skill: 'surge', mends: 3 },
  scout:      { name: 'Jun',    title: 'Scout',      side: 'hero', hp: 27, move: 6, atk: 8,  range: [1, 1], speed: 10, icon: '➤', color: '#e7c6ff', skill: 'dash', crit: 25 },
  raider:     { name: 'Raider',   title: 'Raider',   side: 'foe', hp: 24, move: 4, atk: 8,  range: [1, 1], speed: 6,  icon: '✕', color: '#ff7b72' },
  hound:      { name: 'Eel-hound', title: 'Eel-hound', side: 'foe', hp: 18, move: 6, atk: 7, range: [1, 1], speed: 9,  icon: '»', color: '#ffa8a8' },
  crossbow:   { name: 'Crossbow', title: 'Crossbow', side: 'foe', hp: 20, move: 4, atk: 8,  range: [2, 3], speed: 5,  icon: '⊕', color: '#ff8787' },
  brute:      { name: 'Brute',    title: 'Brute',    side: 'foe', hp: 42, move: 3, atk: 11, range: [1, 1], speed: 3,  icon: '⬢', color: '#e8590c', heavy: true },
  shaman:     { name: 'Shaman',   title: 'Shaman',   side: 'foe', hp: 21, move: 4, atk: 7,  range: [1, 2], speed: 6,  icon: '☾', color: '#da77f2', heals: 8 },
  drowner:    { name: 'Drowner',  title: 'Drowner',  side: 'foe', hp: 26, move: 4, atk: 7,  range: [1, 1], speed: 7,  icon: '↓', color: '#4dabf7', pulls: 1 },
  vex:        { name: 'Captain Vex', title: 'BOSS',  side: 'foe', hp: 48, move: 4, atk: 11, range: [1, 1], speed: 7,  icon: '♛', color: '#ffcf3f', boss: true, pushes: 1 },
  eelMother:  { name: 'Mother of Eels', title: 'BOSS', side: 'foe', hp: 56, move: 3, atk: 10, range: [1, 2], speed: 5, icon: '♛', color: '#63e6be', boss: true },
  drownedKing:{ name: 'The Drowned King', title: 'BOSS', side: 'foe', hp: 54, move: 3, atk: 11, range: [1, 1], speed: 6, icon: '♛', color: '#ffd43b', boss: true, heavy: true, pushes: 1 },
};

export const SKILLS = {
  rally:  { name: 'Rally',  icon: '⚑', cooldown: 3, text: 'All heroes +3 ATK for 2 rounds' },
  volley: { name: 'Volley', icon: '➶', cooldown: 3, text: '6 damage to a 3×3 area, range 3' },
  shove:  { name: 'Shove',  icon: '↗', cooldown: 2, text: 'Push an adjacent foe 2 tiles, 5 damage — into the sea for 10 more' },
  surge:  { name: 'Surge',  icon: '≈', cooldown: 3, text: 'Push every adjacent foe 2 tiles, 5 damage' },
  dash:   { name: 'Dash',   icon: '➤', cooldown: 2, text: 'Move again, up to 4 more tiles' },
};

// Heroes always enter from the north shore; the sea eats the south.
export const HERO_ORDER = ['captain', 'archer', 'lancer', 'tidecaller', 'scout'];

export const MAPS = [
  {
    name: '1 · Saltmarsh Landing',
    objective: 'Defeat the raiders before the marsh drowns',
    intro: 'Raiders took the landing at low tide. The sea is already coming back for it.',
    grid: [
      '..f...h....',
      '....f......',
      '..##...f...',
      '....s......',
      '.f....##.f.',
      '.....f.....',
      ',,,,,,,,,,,',
      '~~~~~~~~~~~',
    ],
    heroes: [[4, 0], [3, 1], [6, 0], [5, 1], [7, 1]],
    foes: [['raider', 3, 4], ['raider', 7, 4], ['hound', 5, 5], ['crossbow', 8, 3], ['raider', 2, 5]],
  },
  {
    name: '2 · The Sunken Causeway',
    objective: 'Break Captain Vex on the causeway',
    intro: 'One stone road, water both sides. Vex holds the middle and the tide holds the rest.',
    grid: [
      '..f..h...f.',
      '....bbb....',
      '~~..bbb..~~',
      '~~f.bbb..~~',
      '~~..bsb..~~',
      '~~..bbb.f~~',
      ',,,.bbb.,,,',
      '~~~~~~~~~~~',
    ],
    heroes: [[4, 0], [6, 0], [5, 1], [4, 1], [6, 1]],
    foes: [['raider', 4, 4], ['crossbow', 6, 3], ['vex', 5, 5], ['hound', 4, 6], ['raider', 6, 6]],
  },
  {
    name: '3 · Mangrove Ambush',
    objective: 'Clear the mangroves — cover cuts both ways',
    intro: 'Hounds in the roots, a shaman mending them. Mangrove cover stops arrows, not water.',
    grid: [
      '.f..h..f...',
      '...f...f.f.',
      'f..##.f....',
      '..f..s..f..',
      '.f...f...f.',
      '....f..##..',
      ',f,,,,,,,f,',
      '~~~~~~~~~~~',
    ],
    heroes: [[4, 0], [3, 0], [6, 0], [5, 1], [7, 0]],
    foes: [['hound', 2, 4], ['hound', 8, 4], ['shaman', 5, 4], ['raider', 4, 5], ['crossbow', 7, 3], ['drowner', 3, 6]],
  },
  {
    name: '4 · Bellrock Shrine',
    objective: 'Hold the shrine rocks against the crossbows',
    intro: 'The bell rock never floods. Everyone on this coast knows it, including the enemy.',
    grid: [
      '..h..s..h..',
      '....###....',
      '.f..#s#..f.',
      '....###....',
      '..f.....f..',
      '.h..f.f..h.',
      ',,,,,,,,,,,',
      '~~~~~~~~~~~',
    ],
    heroes: [[2, 0], [4, 0], [8, 0], [6, 0], [5, 0]],
    foes: [['crossbow', 1, 5], ['crossbow', 9, 5], ['brute', 5, 5], ['raider', 3, 4], ['raider', 7, 4], ['shaman', 5, 6]],
  },
  {
    name: '5 · Eelwater Deep',
    objective: 'Kill the Mother of Eels in her own water',
    intro: 'She sings the hounds in from the deep. Push her children back to her.',
    grid: [
      '..f..h..f..',
      '....f......',
      '.~~..s..~~.',
      '.~~.f.f.~~.',
      '..f.....f..',
      '.h..~~~..h.',
      ',,,~~~~~,,,',
      '~~~~~~~~~~~',
    ],
    heroes: [[4, 0], [3, 1], [6, 0], [5, 1], [7, 1]],
    foes: [['hound', 2, 4], ['hound', 8, 4], ['eelMother', 5, 5], ['drowner', 4, 4], ['drowner', 6, 4], ['crossbow', 5, 3]],
  },
  {
    name: '6 · Throne of the Drowned King',
    objective: 'End the Drowned King before his sea ends you',
    intro: 'His throne is the last dry stone on the coast. Take it, or join the court below.',
    grid: [
      '.h...s...h.',
      '..f.....f..',
      '..f.....f..',
      '.f...h...f.',
      '....f.f....',
      '..h.....h..',
      ',,f,,,,,f,,',
      '~~~~~~~~~~~',
    ],
    heroes: [[4, 0], [3, 0], [6, 0], [5, 0], [7, 0]],
    foes: [['brute', 3, 5], ['raider', 7, 5], ['drownedKing', 5, 3], ['shaman', 4, 5], ['crossbow', 2, 4], ['crossbow', 8, 4]],
  },
];

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return TERRAIN['~'];
  return TERRAIN[map.grid[y][x]] || TERRAIN['.'];
}
