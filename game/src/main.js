// HIGHWATER controller: screens, hero turns, enemy turns, campaign progress.
import { MAPS, SKILLS, HERO_ORDER } from './data.js';
import { createBattle, activeUnit, advanceTurn, floodRound, alive, checkResult } from './state.js';
import { reachableTiles, attackTilesFrom, inRange, unitAt, key, manhattan } from './pathfinding.js';
import { applyAttack, applySkill, forecast, heal } from './combat.js';
import { runAiTurn } from './enemy-ai.js';
import { drawGame, LAYOUT } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const campaign = loadCampaign();
const view = {
  screen: 'title', state: null, campaign, buttons: [],
  reachable: null, targetTiles: null, cursor: null, inspect: null,
  forecast: null, hint: '', mode: 'move', enemyBusy: false, muted: false,
};
let heroLevels = {};
for (const type of HERO_ORDER) heroLevels[type] = 1 + campaign.cleared.length;

function loadCampaign() {
  try {
    const saved = JSON.parse(localStorage.getItem('highwater-campaign') || 'null');
    if (saved && Array.isArray(saved.cleared)) return { unlocked: Math.min(5, saved.unlocked || 0), cleared: saved.cleared };
  } catch { /* fresh campaign */ }
  return { unlocked: 0, cleared: [] };
}
function saveCampaign() {
  try { localStorage.setItem('highwater-campaign', JSON.stringify(campaign)); } catch { /* private mode */ }
}

function startMap(index) {
  view.state = createBattle(index, heroLevels, 7 + index * 13 + campaign.cleared.length);
  view.screen = 'battle';
  view.inspect = null; view.forecast = null;
  refreshHighlights();
  maybeEnemyTurn();
}

function refreshHighlights() {
  const s = view.state;
  view.reachable = null; view.targetTiles = null; view.forecast = null;
  if (!s || s.result) { view.hint = ''; return; }
  const u = activeUnit(s);
  if (!u || u.side !== 'hero') { view.hint = u ? `${u.name} is moving…` : ''; return; }
  view.mode = s.mode;
  if (s.mode === 'skill') {
    if (u.skill === 'volley') {
      view.targetTiles = [];
      for (let y = 0; y < 8; y++) for (let x = 0; x < 11; x++)
        if (Math.abs(x - u.x) + Math.abs(y - u.y) <= 3) view.targetTiles.push({ x, y });
      view.hint = '➶ Volley: click a tile — 6 damage to every foe in the 3×3 around it. Esc cancels.';
    } else if (u.skill === 'shove') {
      view.targetTiles = alive(s, 'foe').filter(f => manhattan(u, f) === 1).map(f => ({ x: f.x, y: f.y }));
      view.hint = '♞ Shove: click an adjacent foe to push it 2 tiles. Into the sea = +10 damage!';
    }
    return;
  }
  view.reachable = reachableTiles(s, u);
  view.targetTiles = attackTilesFrom(s, u).filter(t => {
    const occ = unitAt(s, t.x, t.y);
    return occ && occ.side === 'foe';
  });
  view.hint = s.phase === 'move'
    ? `⚑ ${u.name}'s turn — click a blue tile to move (MOV ${u.moveLeft}), or click a red foe to attack now.`
    : `⚔ ${u.name} has moved — click a red foe to attack, use ${SKILLS[u.skill].name}, or Wait.`;
}

function endActivation() {
  const s = view.state;
  checkResult(s);
  if (s.result) { onBattleEnd(); refreshHighlights(); return; }
  const next = advanceTurn(s);
  if (next === 'round-end') {
    const before = s.floodRow;
    floodRound(s);
    if (s.floodRow < before) sfx.flood();
    if (s.result) { onBattleEnd(); refreshHighlights(); return; }
  }
  refreshHighlights();
  maybeEnemyTurn();
}

function onBattleEnd() {
  const s = view.state;
  if (s.result === 'victory') {
    sfx.victory();
    if (!campaign.cleared.includes(s.mapIndex)) {
      campaign.cleared.push(s.mapIndex);
      campaign.unlocked = Math.max(campaign.unlocked, Math.min(5, s.mapIndex + 1));
      for (const type of HERO_ORDER) heroLevels[type] = 1 + campaign.cleared.length;
      saveCampaign();
    }
  } else sfx.defeat();
}

function maybeEnemyTurn() {
  const s = view.state;
  if (!s || s.result || view.enemyBusy) return;
  const u = activeUnit(s);
  if (!u || u.side !== 'foe') return;
  view.enemyBusy = true;
  refreshHighlights();
  setTimeout(() => {
    view.enemyBusy = false;
    if (view.state !== s || s.result) return;
    const action = runAiTurn(s, u);
    sfx.move();
    if (action.target && action.target.hp > 0) {
      const events = applyAttack(s, u, action.target);
      if (events.some(e => e.kind === 'hit')) sfx.hit(); else sfx.miss();
      if (s.stats.pushedIntoSea > 0) sfx.splash();
    } else if (action.healTarget) sfx.heal();
    endActivation();
  }, shot ? 10 : 720);
}

function heroAttack(target) {
  const s = view.state, u = activeUnit(s);
  const events = applyAttack(s, u, target);
  if (events.some(e => e.kind === 'hit')) sfx.hit(); else sfx.miss();
  endActivation();
}

function useSkillButton() {
  const s = view.state, u = activeUnit(s);
  if (!u || u.side !== 'hero' || u.cooldown > 0) return;
  if (u.skill === 'volley' || u.skill === 'shove') {
    s.mode = s.mode === 'skill' ? 'move' : 'skill';
    sfx.select(); refreshHighlights(); return;
  }
  // Instant skills. Dash keeps the turn; rally/surge end it.
  applySkill(s, u);
  sfx.skill();
  if (u.skill === 'dash') { s.phase = 'move'; s.mode = 'move'; refreshHighlights(); }
  else endActivation();
}

function clickTile(x, y) {
  const s = view.state;
  if (!s || s.result || view.enemyBusy) return;
  const u = activeUnit(s);
  if (!u || u.side !== 'hero') return;
  const occ = unitAt(s, x, y);
  if (s.mode === 'skill') {
    if (u.skill === 'volley' && Math.abs(x - u.x) + Math.abs(y - u.y) <= 3) {
      applySkill(s, u, { x, y }); sfx.skill(); s.mode = 'move'; endActivation();
    } else if (u.skill === 'shove' && occ && occ.side === 'foe' && manhattan(u, occ) === 1) {
      const before = s.stats.pushedIntoSea;
      applySkill(s, u, occ); sfx.skill();
      if (s.stats.pushedIntoSea > before) sfx.splash();
      s.mode = 'move'; endActivation();
    }
    return;
  }
  if (occ && occ.side === 'foe' && inRange(s, u, occ)) { heroAttack(occ); return; }
  if (occ && occ.side === 'hero') { view.inspect = occ; sfx.select(); return; }
  if (s.phase === 'move' && view.reachable && view.reachable.has(key(x, y))) {
    const tile = view.reachable.get(key(x, y));
    u.x = x; u.y = y; u.moveLeft -= tile.cost;
    s.phase = 'act';
    sfx.move();
    // Tidecaller mends adjacent allies at the end of her move.
    if (u.mends) for (const ally of alive(s, 'hero')) if (ally !== u && manhattan(u, ally) === 1) heal(s, ally, u.mends);
    refreshHighlights();
    return;
  }
  if (occ) view.inspect = occ;
}

function handleButton(id) {
  const s = view.state;
  if (id === 'play') { sfx.select(); startMap(Math.min(campaign.unlocked, 5)); }
  else if (id.startsWith('map:')) { sfx.select(); startMap(Number(id.slice(4))); }
  else if (id === 'menu') { view.screen = 'title'; view.state = null; sfx.select(); }
  else if (id === 'mute') { view.muted = !view.muted; setMuted(view.muted); }
  else if (id === 'skill') useSkillButton();
  else if (id === 'wait') { sfx.select(); endActivation(); }
  else if (id === 'next' && s) startMap(Math.min(5, s.mapIndex + 1));
  else if (id === 'retry' && s) startMap(s.mapIndex);
}

attachInput(canvas, LAYOUT, {
  hover({ x, y, inBoard }) {
    const s = view.state;
    view.cursor = inBoard ? { x, y } : null;
    view.forecast = null;
    if (!s || !inBoard || s.result) return;
    const occ = unitAt(s, x, y);
    if (occ) view.inspect = occ;
    const u = activeUnit(s);
    if (u && u.side === 'hero' && occ && occ.side === 'foe' && inRange(s, u, occ)) {
      view.forecast = { ...forecast(s, u, occ), attackerName: u.name, defenderName: occ.name };
    }
  },
  click({ px, py, x, y, inBoard }) {
    for (const b of view.buttons) {
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) { handleButton(b.id); return; }
    }
    if (inBoard && view.screen === 'battle') clickTile(x, y);
  },
  key(k) {
    const s = view.state;
    if (view.screen === 'title') {
      if (k === 'Enter' || k === ' ') handleButton('play');
      if (/^[1-6]$/.test(k) && Number(k) - 1 <= campaign.unlocked) startMap(Number(k) - 1);
      return;
    }
    if (!s) return;
    if (k === 'm' || k === 'M') { view.muted = !view.muted; setMuted(view.muted); return; }
    if (k === 'r' || k === 'R') { startMap(s.mapIndex); return; }
    if (s.result) { if (k === 'Enter') handleButton(s.mapIndex < 5 && s.result === 'victory' ? 'next' : 'retry'); return; }
    const u = activeUnit(s);
    if (!u || u.side !== 'hero' || view.enemyBusy) return;
    if (!view.cursor) view.cursor = { x: u.x, y: u.y };
    const dirs = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
    if (dirs[k]) {
      view.cursor.x = Math.max(0, Math.min(10, view.cursor.x + dirs[k][0]));
      view.cursor.y = Math.max(0, Math.min(7, view.cursor.y + dirs[k][1]));
      const occ = unitAt(s, view.cursor.x, view.cursor.y);
      if (occ) view.inspect = occ;
      view.forecast = occ && occ.side === 'foe' && inRange(s, u, occ)
        ? { ...forecast(s, u, occ), attackerName: u.name, defenderName: occ.name } : null;
    } else if (k === 'Enter' || k === ' ') clickTile(view.cursor.x, view.cursor.y);
    else if (k === 'q' || k === 'Q') useSkillButton();
    else if (k === 'e' || k === 'E') endActivation();
    else if (k === 'Escape') { s.mode = 'move'; refreshHighlights(); }
  },
});

// Screenshot staging: a real battle state, drawn by the real renderer.
if (shot) {
  const staged = stageShot(shot);
  if (staged.screen === 'title') {
    campaign.unlocked = 3; campaign.cleared = [0, 1, 2];
    view.screen = 'title';
  } else {
    view.screen = 'battle'; view.state = staged.state;
    if (staged.mode) view.state.mode = staged.mode;
    refreshHighlights();
    if (staged.hoverFoe) {
      const foe = view.state.units.find(u => u.name === staged.hoverFoe);
      const u = activeUnit(view.state);
      if (foe && u) {
        view.inspect = u; view.cursor = { x: foe.x, y: foe.y };
        view.forecast = { ...forecast(view.state, u, foe), attackerName: u.name, defenderName: foe.name };
      }
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const s = view.state;
  if (s) {
    for (const u of s.units) { u.flash = Math.max(0, u.flash - dt * 2.2); u.shake = Math.max(0, u.shake - dt * 2.6); }
    for (const f of s.floaters) f.t += dt;
    s.floaters = s.floaters.filter(f => f.t < 1.15);
    for (const p of s.particles) p.t += dt;
    s.particles = s.particles.filter(p => p.t < 0.7);
  }
  drawGame(ctx, view, shot ? 1400 : now);
  const status = document.getElementById('status');
  if (status && s) {
    const u = activeUnit(s);
    status.textContent = s.result ? `${s.map.name}: ${s.result}`
      : `${s.map.name}, round ${s.round}, ${u ? u.name + "'s turn" : ''}, ${alive(s, 'foe').length} foes left.`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
void MAPS; void isMuted;
