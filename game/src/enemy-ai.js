// Enemy AI: score every reachable tile + target, pick the best.
// Values kills, low-HP heroes, dry high ground, and staying out of the
// flood-warning row. Shamans mend the most wounded ally instead.
import { terrainAt } from './data.js';
import { reachableTiles, inRange, manhattan } from './pathfinding.js';
import { alive, floodWarningRow } from './state.js';
import { effectiveAtk, forecast, heal, damage } from './combat.js';

function tileScore(state, unit, x, y) {
  let score = 0;
  const t = terrainAt(state.map, x, y);
  score += t.cover * 0.25;
  if (t.island) score += 6;
  if (y === floodWarningRow(state)) score -= 40; // the sea takes this row tonight
  if (y > floodWarningRow(state)) score -= 60;
  const foes = alive(state, unit.side === 'hero' ? 'foe' : 'hero');
  const nearest = Math.min(...foes.map(f => Math.abs(f.x - x) + Math.abs(f.y - y)));
  score -= nearest * 2.2;
  return score;
}

export function chooseAction(state, unit) {
  const enemies = alive(state, unit.side === 'hero' ? 'foe' : 'hero');
  const reach = reachableTiles(state, unit);
  let best = { score: -1e9, moveTo: { x: unit.x, y: unit.y }, target: null, healTarget: null };

  // Shaman behaviour: mend a wounded ally if one is in reach of a move.
  if (unit.heals) {
    const wounded = alive(state, unit.side).filter(u => u !== unit && u.hp < u.maxHp * 0.7)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded) {
      for (const tile of reach.values()) {
        if (Math.abs(tile.x - wounded.x) + Math.abs(tile.y - wounded.y) <= 2) {
          const score = 55 + tileScore(state, unit, tile.x, tile.y);
          if (score > best.score) best = { score, moveTo: tile, target: null, healTarget: wounded };
        }
      }
      if (best.healTarget) return best;
    }
  }

  for (const tile of reach.values()) {
    const base = tileScore(state, unit, tile.x, tile.y) - tile.cost * 0.3;
    if (base > best.score && !best.target) best = { score: base, moveTo: tile, target: null, healTarget: null };
    for (const foe of enemies) {
      if (!inRange(state, unit, foe, tile)) continue;
      const f = forecast(state, { ...unit, x: tile.x, y: tile.y }, foe);
      let score = base + f.dmg * (f.hit / 100) * 3;
      if (f.kills) score += 70;
      score += (1 - foe.hp / foe.maxHp) * 18;      // finish the wounded
      if (foe.side === 'hero' && foe.hp <= 12) score += 20;
      if (f.seaBehind) score += 45;                 // shove them in!
      score -= f.counter * 1.6;
      if (score > best.score) best = { score, moveTo: tile, target: foe, healTarget: null };
    }
  }
  return best;
}

// Execute one AI activation (used for foes in game, heroes in bot playtests).
export function runAiTurn(state, unit) {
  const action = chooseAction(state, unit);
  unit.x = action.moveTo.x; unit.y = action.moveTo.y;
  unit.moveLeft = 0;
  if (action.healTarget) {
    const amount = heal(state, action.healTarget, unit.heals);
    state.log.push(`${unit.name} mends ${action.healTarget.name} for ${amount}.`);
  } else if (action.target) {
    return action; // caller applies the attack so it can animate/log it
  }
  return action;
}
export { effectiveAtk, damage, manhattan };
