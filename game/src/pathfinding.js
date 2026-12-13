// Grid maths: Dijkstra movement with terrain costs, Manhattan attack ranges.
import { COLS, ROWS, terrainAt } from './data.js';

export const key = (x, y) => x + ',' + y;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

export function isFlooded(state, x, y) {
  const t = terrainAt(state.map, x, y);
  if (!t.dry) return true;
  return y >= state.floodRow && !t.island && !t.blocked;
}
export function isDry(state, x, y) {
  const t = terrainAt(state.map, x, y);
  return inGrid(x, y) && !t.blocked && !isFlooded(state, x, y);
}
export function unitAt(state, x, y) {
  return state.units.find(u => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Every tile a unit can end its move on, with the cheapest path to each.
// Foes block passage; allies can be passed through but not landed on.
export function reachableTiles(state, unit, budget = unit.moveLeft) {
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [d, x, y] = queue.shift();
    if (d > dist.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!isDry(state, nx, ny)) continue;
      const occ = unitAt(state, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const nd = d + terrainAt(state.map, nx, ny).cost;
      if (nd > budget) continue;
      if (nd < (dist.get(key(nx, ny)) ?? 99)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(x, y));
        queue.push([nd, nx, ny]);
      }
    }
  }
  const out = new Map();
  for (const [k, d] of dist) {
    const [x, y] = k.split(',').map(Number);
    if (unitAt(state, x, y) && !(x === unit.x && y === unit.y)) continue;
    const path = [];
    let cur = k;
    while (cur) { const [px, py] = cur.split(',').map(Number); path.unshift({ x: px, y: py }); cur = prev.get(cur); }
    out.set(k, { x, y, cost: d, path });
  }
  return out;
}

// Tiles inside a unit's weapon range from a given spot (hill adds +1 max range).
export function attackTilesFrom(state, unit, from = unit) {
  const bonus = terrainAt(state.map, from.x, from.y).rangeBonus || 0;
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - from.x) + Math.abs(y - from.y);
    if (d >= unit.range[0] && d <= unit.range[1] + bonus) tiles.push({ x, y });
  }
  return tiles;
}
export function inRange(state, unit, target, from = unit) {
  const bonus = terrainAt(state.map, from.x, from.y).rangeBonus || 0;
  const d = manhattan(from, target);
  return d >= unit.range[0] && d <= unit.range[1] + bonus;
}
// Nearest dry, empty tile (used when the flood catches a unit).
export function nearestDryTile(state, x, y) {
  let best = null, bestD = 99;
  for (let yy = 0; yy < ROWS; yy++) for (let xx = 0; xx < COLS; xx++) {
    if (!isDry(state, xx, yy) || unitAt(state, xx, yy)) continue;
    const d = Math.abs(xx - x) + Math.abs(yy - y) + yy * 0.01;
    if (d < bestD) { bestD = d; best = { x: xx, y: yy }; }
  }
  return best;
}
