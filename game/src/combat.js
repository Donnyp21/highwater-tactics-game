// Combat: forecasts, attacks with counterattacks, pushes into the sea, skills.
import { SKILLS, terrainAt } from './data.js';
import { inRange, isDry, isFlooded, manhattan, unitAt } from './pathfinding.js';
import { alive, checkResult } from './state.js';

export const effectiveAtk = (u) => u.atk + (u.rallyRounds > 0 ? 3 : 0);

export function hitChance(state, attacker, defender) {
  const cover = terrainAt(state.map, defender.x, defender.y).cover;
  const hill = terrainAt(state.map, attacker.x, attacker.y).rangeBonus ? 10 : 0;
  return Math.max(45, Math.min(100, 92 - cover + hill));
}
export function forecast(state, attacker, defender) {
  const dmg = effectiveAtk(attacker);
  const counter = inRange(state, defender, attacker) ? Math.ceil(effectiveAtk(defender) / 2) : 0;
  return {
    dmg, hit: hitChance(state, attacker, defender),
    crit: attacker.crit, kills: dmg >= defender.hp,
    counter, counterHit: counter ? hitChance(state, defender, attacker) : 0,
    push: attacker.pushes, seaBehind: attacker.pushes > 0 && seaBehind(state, attacker, defender),
  };
}
export function seaBehind(state, attacker, defender) {
  const dx = Math.sign(defender.x - attacker.x), dy = Math.sign(defender.y - attacker.y);
  return isFlooded(state, defender.x + dx, defender.y + dy);
}

function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, t: 0 });
}
export function damage(state, unit, amount, source = '') {
  unit.hp -= amount;
  unit.flash = 1; unit.shake = 1;
  addFloater(state, unit.x, unit.y, `-${amount}`, unit.side === 'hero' ? '#ff8787' : '#ffe066');
  if (unit.hp <= 0) {
    state.log.push(`${unit.name} falls${source ? ' ' + source : ''}.`);
    if (unit.side === 'hero') state.heroesLost++; else state.kills++;
  }
  checkResult(state);
}
export function heal(state, unit, amount) {
  const real = Math.min(amount, unit.maxHp - unit.hp);
  if (real > 0) { unit.hp += real; addFloater(state, unit.x, unit.y, `+${real}`, '#8be9c9'); }
  return real;
}

// Shove a unit step by step. Water at the end of a push = 10 sea damage
// and the unit stays on the last dry tile, soaked. Rocks and bodies stop it.
export function pushUnit(state, unit, dx, dy, steps) {
  if (unit.heavy) steps = Math.max(0, steps - 1);
  let moved = 0;
  for (let i = 0; i < steps; i++) {
    const nx = unit.x + dx, ny = unit.y + dy;
    if (isFlooded(state, nx, ny)) {
      state.stats.pushedIntoSea++;
      state.log.push(`${unit.name} is shoved into the sea!`);
      damage(state, unit, 10, 'in the sea');
      return moved;
    }
    if (!isDry(state, nx, ny) || unitAt(state, nx, ny)) break;
    unit.x = nx; unit.y = ny; moved++;
  }
  return moved;
}

export function applyAttack(state, attacker, defender) {
  const f = forecast(state, attacker, defender);
  const events = [];
  if (state.rng() * 100 < f.hit) {
    const crit = state.rng() * 100 < f.crit;
    const dmg = crit ? Math.round(f.dmg * 1.5) : f.dmg;
    if (attacker.side === 'hero') state.stats.damageDealt += dmg;
    damage(state, defender, dmg, crit ? 'to a critical hit' : '');
    if (crit) addFloater(state, defender.x, defender.y, 'CRIT!', '#ffd43b');
    events.push({ kind: 'hit', unit: defender, amount: dmg, crit });
    state.log.push(`${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' (crit)' : ''}.`);
    if (defender.hp > 0 && attacker.pushes) {
      pushUnit(state, defender, Math.sign(defender.x - attacker.x), Math.sign(defender.y - attacker.y), attacker.pushes);
    }
    if (defender.hp > 0 && attacker.pulls) {
      // Drowners drag heroes one tile toward the sea (south).
      pushUnit(state, defender, 0, 1, attacker.pulls);
    }
  } else {
    addFloater(state, defender.x, defender.y, 'MISS', '#ced4da');
    state.log.push(`${attacker.name} misses ${defender.name} (cover).`);
    events.push({ kind: 'miss', unit: defender });
  }
  if (defender.hp > 0 && f.counter && state.rng() * 100 < f.counterHit) {
    damage(state, attacker, f.counter, 'to a counterattack');
    state.log.push(`${defender.name} counters for ${f.counter}.`);
    events.push({ kind: 'counter', unit: attacker, amount: f.counter });
  }
  checkResult(state);
  return events;
}

// Hero skills. Target is a unit (shove), a tile (volley) or null (rally/surge/dash).
export function applySkill(state, unit, target = null) {
  const skill = SKILLS[unit.skill];
  if (!skill || unit.cooldown > 0) return false;
  unit.cooldown = skill.cooldown;
  state.log.push(`${unit.name} uses ${skill.name}!`);
  if (unit.skill === 'rally') {
    for (const h of alive(state, 'hero')) { h.rallyRounds = 2; addFloater(state, h.x, h.y, '+3 ATK', '#ffd166'); }
  } else if (unit.skill === 'volley' && target) {
    for (const foe of alive(state, 'foe')) {
      if (Math.abs(foe.x - target.x) <= 1 && Math.abs(foe.y - target.y) <= 1) damage(state, foe, 6, 'in the volley');
    }
    state.particles.push({ kind: 'volley', x: target.x, y: target.y, t: 0 });
  } else if (unit.skill === 'shove' && target) {
    damage(state, target, 5);
    if (target.hp > 0) pushUnit(state, target, Math.sign(target.x - unit.x), Math.sign(target.y - unit.y), 2);
  } else if (unit.skill === 'surge') {
    for (const foe of alive(state, 'foe')) {
      if (manhattan(unit, foe) === 1) {
        damage(state, foe, 5);
        if (foe.hp > 0) pushUnit(state, foe, Math.sign(foe.x - unit.x), Math.sign(foe.y - unit.y), 2);
      }
    }
    state.particles.push({ kind: 'surge', x: unit.x, y: unit.y, t: 0 });
  } else if (unit.skill === 'dash') {
    unit.moveLeft += 4;
    addFloater(state, unit.x, unit.y, 'DASH!', '#e7c6ff');
  }
  checkResult(state);
  return true;
}
