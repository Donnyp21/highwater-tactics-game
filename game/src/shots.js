// Deterministic screenshot scenes (?shot=cover|title|boss|victory).
// Each stages a real battle state; the renderer draws it like any frame.
import { createBattle, alive } from './state.js';

function place(state, name, x, y, hp) {
  const u = state.units.find(v => v.name === name);
  if (u) { u.x = x; u.y = y; if (hp) u.hp = hp; }
  return u;
}
function setActive(state, name) {
  const idx = state.order.findIndex(u => u.name === name);
  if (idx >= 0) { state.turnIndex = idx; const u = state.order[idx]; u.acted = false; u.moveLeft = u.move; }
  state.phase = 'move'; state.mode = 'move';
}

export function stageShot(name) {
  if (name === 'cover') {
    // Map 3 mid-battle: two rows already sea, orange row warned, archer
    // to move with attack range on the shaman, rally buff up.
    const s = createBattle(2, { captain: 3, archer: 3, lancer: 3, tidecaller: 3, scout: 3 }, 7);
    s.round = 3; s.floodRow = 6;
    place(s, 'Mara', 4, 3, 30); place(s, 'Ivo', 5, 2, 25); place(s, 'Petra', 6, 4, 24);
    place(s, 'Sela', 3, 2, 21); place(s, 'Jun', 7, 2, 19);
    place(s, 'Eel-hound', 2, 4, 11); place(s, 'Shaman', 5, 4, 14);
    place(s, 'Raider', 4, 5, 18); place(s, 'Crossbow', 7, 3, 20); place(s, 'Drowner', 3, 5, 16);
    const hounds = s.units.filter(u => u.type === 'hound');
    if (hounds[1]) { hounds[1].x = 8; hounds[1].y = 4; hounds[1].hp = 18; }
    for (const h of alive(s, 'hero')) h.rallyRounds = 2;
    s.log = ['Mara uses Rally! All heroes +3 ATK.', 'Petra shoves Raider toward the sea.', '🌊 Round 3 — the orange row floods tonight.'];
    setActive(s, 'Ivo');
    return { screen: 'battle', state: s, hoverFoe: 'Shaman' };
  }
  if (name === 'boss') {
    const s = createBattle(5, { captain: 6, archer: 6, lancer: 6, tidecaller: 6, scout: 6 }, 7);
    s.round = 4; s.floodRow = 5;
    place(s, 'Mara', 4, 2, 38); place(s, 'Ivo', 3, 2, 28); place(s, 'Petra', 5, 3, 33);
    place(s, 'Sela', 6, 2, 24); place(s, 'Jun', 7, 3, 26);
    place(s, 'The Drowned King', 5, 4, 41);
    place(s, 'Brute', 3, 4, 30); place(s, 'Raider', 7, 4, 17); place(s, 'Shaman', 8, 5, 15);
    const xb = s.units.filter(u => u.type === 'crossbow');
    if (xb[0]) { xb[0].x = 2; xb[0].y = 4; xb[0].hp = 18; }
    if (xb[1]) { xb[1].x = 8; xb[1].y = 4; xb[1].hp = 12; }
    s.log = ['The Drowned King rises from his throne.', 'Sela uses Surge! Foes scatter.', '🌊 Round 4 — two rows left above water.'];
    setActive(s, 'Petra');
    return { screen: 'battle', state: s, hoverFoe: 'The Drowned King', mode: 'skill' };
  }
  if (name === 'victory') {
    const s = createBattle(1, { captain: 2, archer: 2, lancer: 2, tidecaller: 2, scout: 2 }, 7);
    s.round = 5; s.floodRow = 4; s.result = 'victory';
    s.kills = 5; s.heroesLost = 0; s.stats.pushedIntoSea = 2; s.stats.damageDealt = 148;
    for (const foe of alive(s, 'foe')) foe.hp = 0;
    place(s, 'Mara', 5, 3, 29); place(s, 'Ivo', 4, 2, 22); place(s, 'Petra', 6, 3, 26);
    place(s, 'Sela', 5, 2, 25); place(s, 'Jun', 6, 2, 20);
    s.log = ['Captain Vex is shoved into the sea!', 'The causeway is yours — for one more tide.'];
    return { screen: 'battle', state: s };
  }
  return { screen: 'title', state: null };
}
