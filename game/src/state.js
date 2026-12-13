// Battle state: initiative order, rounds, the rising sea, win and lose.
import { MAPS, UNIT_TYPES, HERO_ORDER, ROWS, terrainAt } from './data.js';
import { isFlooded, nearestDryTile } from './pathfinding.js';

let nextId = 1;
export function makeUnit(type, x, y, level = 1) {
  const base = UNIT_TYPES[type];
  const bonusHp = base.side === 'hero' ? (level - 1) * 3 : 0;
  const bonusAtk = base.side === 'hero' ? Math.floor((level - 1) / 2) : 0;
  return {
    id: nextId++, type, x, y, level,
    name: base.name, title: base.title, side: base.side, icon: base.icon, color: base.color,
    maxHp: base.hp + bonusHp, hp: base.hp + bonusHp,
    move: base.move, moveLeft: base.move, atk: base.atk + bonusAtk,
    range: base.range, speed: base.speed, skill: base.skill || null,
    pushes: base.pushes || 0, pulls: base.pulls || 0, heavy: !!base.heavy,
    boss: !!base.boss, heals: base.heals || 0, mends: base.mends || 0, crit: base.crit || 10,
    cooldown: 0, rallyRounds: 0, acted: false, flash: 0, shake: 0,
  };
}

// Deterministic RNG so a seed always plays the same battle.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBattle(mapIndex, heroLevels = {}, seed = 7) {
  const map = MAPS[mapIndex];
  const units = [];
  HERO_ORDER.forEach((type, i) => {
    const [x, y] = map.heroes[i];
    units.push(makeUnit(type, x, y, heroLevels[type] || 1));
  });
  for (const [type, x, y] of map.foes) {
    const foe = makeUnit(type, x, y);
    foe.maxHp += mapIndex * 2; foe.hp += mapIndex * 2; foe.atk += Math.floor(mapIndex / 2);
    units.push(foe);
  }
  const state = {
    mapIndex, map, units, seed, rng: mulberry32(seed * 7919 + mapIndex * 131),
    round: 1, floodRow: ROWS - 1, // row 7 starts as sea on every map
    order: [], turnIndex: 0, phase: 'move', mode: 'move',
    log: [map.intro], floaters: [], particles: [],
    result: null, kills: 0, heroesLost: 0, cursor: null, hover: null,
    stats: { damageDealt: 0, pushedIntoSea: 0, floodDamage: 0 },
  };
  startRound(state, true);
  return state;
}

export const alive = (state, side) => state.units.filter(u => u.hp > 0 && (!side || u.side === side));
export const activeUnit = (state) => state.order[state.turnIndex] || null;
// The row the sea takes when this round ends (warned about all round).
export const floodWarningRow = (state) => state.floodRow - 1;

export function startRound(state, first = false) {
  state.order = alive(state).sort((a, b) => b.speed - a.speed || a.id - b.id);
  state.turnIndex = 0;
  for (const u of state.units) { u.acted = false; u.moveLeft = u.move; }
  if (!first) state.log.push(`— Round ${state.round}: the sea will take row ${state.floodRow} —`);
}

export function checkResult(state) {
  if (state.result) return state.result;
  if (alive(state, 'foe').length === 0) state.result = 'victory';
  else if (alive(state, 'hero').length === 0) state.result = 'defeat';
  return state.result;
}

// End of round: the warned row floods. Units caught take 8 and scramble
// to the nearest dry tile; with nowhere dry left, the sea keeps them.
export function floodRound(state, events = []) {
  if (state.floodRow <= 0) {
    // The whole coast is sea: the storm finishes what the flood started.
    state.log.push('The storm takes the last dry stone — everyone suffers.');
    for (const u of alive(state)) { u.hp -= 6; events.push({ kind: 'flood', unit: u, amount: 6 }); if (u.hp <= 0) { if (u.side === 'hero') state.heroesLost++; else state.kills++; } }
  }
  state.floodRow -= 1;
  for (const u of alive(state)) {
    if (!isFlooded(state, u.x, u.y)) continue;
    u.hp -= 8;
    state.stats.floodDamage += 8;
    events.push({ kind: 'flood', unit: u, amount: 8 });
    if (u.hp <= 0) {
      state.log.push(`${u.name} is taken by the sea.`);
      if (u.side === 'hero') state.heroesLost++; else state.kills++;
      continue;
    }
    const dry = nearestDryTile(state, u.x, u.y);
    if (dry) { u.x = dry.x; u.y = dry.y; state.log.push(`${u.name} scrambles out of the flood (-8).`); }
    else { u.hp = 0; state.log.push(`No dry ground left for ${u.name}.`); }
  }
  // Shrines mend whoever ends the round standing on one.
  for (const u of alive(state)) {
    const heal = terrainAt(state.map, u.x, u.y).heal;
    if (heal && u.hp < u.maxHp) { u.hp = Math.min(u.maxHp, u.hp + heal); events.push({ kind: 'heal', unit: u, amount: heal }); }
  }
  for (const u of state.units) {
    if (u.cooldown > 0) u.cooldown--;
    if (u.rallyRounds > 0) u.rallyRounds--;
  }
  state.round++;
  checkResult(state);
  if (!state.result) startRound(state);
  return events;
}

// Advance initiative; returns 'hero' | 'foe' | 'round-end' | result.
export function advanceTurn(state) {
  const cur = activeUnit(state);
  if (cur) cur.acted = true;
  if (checkResult(state)) return state.result;
  state.turnIndex++;
  while (state.turnIndex < state.order.length && state.order[state.turnIndex].hp <= 0) state.turnIndex++;
  if (state.turnIndex >= state.order.length) return 'round-end';
  const next = activeUnit(state);
  next.moveLeft = next.move;
  state.phase = 'move'; state.mode = 'move';
  return next.side;
}
