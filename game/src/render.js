// Canvas rendering: board, units, initiative strip, forecast panel, screens.
// Everything is drawn from code — no image assets, no network.
import { COLS, ROWS, MAPS, SKILLS, UNIT_TYPES, HERO_ORDER, terrainAt } from './data.js';
import { activeUnit, alive, floodWarningRow } from './state.js';
import { isFlooded, key } from './pathfinding.js';

export const LAYOUT = { W: 1280, H: 720, boardX: 24, boardY: 108, tile: 64, panelX: 744, panelW: 512 };
const { boardX, boardY, tile } = LAYOUT;
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

function hash(x, y, n = 0) { let h = (x * 374761393 + y * 668265263 + n * 974634) >>> 0; h = (h ^ (h >> 13)) >>> 0; return (h % 1000) / 1000; }
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(ctx, s, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, size, color, lh = size * 1.3, weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const words = String(s).split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) { ctx.fillText(line, x, yy); yy += lh; line = w; }
    else line = line ? line + ' ' + w : w;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lh;
}
function button(ctx, view, id, x, y, w, h, label, opts = {}) {
  const disabled = opts.disabled;
  ctx.fillStyle = disabled ? 'rgba(70,80,95,.55)' : (opts.primary ? '#0e7490' : 'rgba(23,52,72,.92)');
  rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = disabled ? 'rgba(255,255,255,.15)' : (opts.primary ? '#67e8f9' : 'rgba(148,210,233,.55)');
  ctx.lineWidth = 2; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 17, disabled ? '#94a3b8' : '#f0fbff', 'center', 800);
  if (!disabled) view.buttons.push({ id, x, y, w, h });
}

function drawBackground(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#0b2239'); g.addColorStop(0.55, '#0a2e42'); g.addColorStop(1, '#06202f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  // distant sea sparkles + moon
  for (let i = 0; i < 90; i++) {
    const x = hash(i, 3) * 1280, y = hash(i, 7) * 720;
    ctx.fillStyle = `rgba(165,243,252,${0.05 + 0.08 * Math.abs(Math.sin(time / 900 + i))})`;
    ctx.fillRect(x, y, 3, 2);
  }
}

function drawTile(ctx, state, x, y, time) {
  const px = boardX + x * tile, py = boardY + y * tile;
  const ch = state.map.grid[y][x];
  const flooded = isFlooded(state, x, y);
  const base = { '.': '#3d7a52', ',': '#c2a15c', f: '#2c5f43', h: '#7a8b4f', '#': '#5b6672', s: '#4c7a5e', b: '#8a6b45', '~': '#0e4d6e' }[ch] || '#3d7a52';
  ctx.fillStyle = base; ctx.fillRect(px, py, tile, tile);
  if ((x + y) % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,.045)'; ctx.fillRect(px, py, tile, tile); }
  // speckles
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = 'rgba(0,0,0,.13)';
    ctx.fillRect(px + 6 + hash(x, y, i) * 50, py + 6 + hash(y, x, i + 9) * 50, 3, 3);
  }
  if (ch === 'f') {
    for (const [ox, oy, s] of [[18, 22, 15], [42, 18, 18], [30, 40, 16]]) {
      ctx.fillStyle = '#5b3a22'; ctx.fillRect(px + ox - 2, py + oy + 8, 4, 10);
      ctx.fillStyle = '#14532d'; ctx.beginPath(); ctx.arc(px + ox, py + oy, s, 0, 7); ctx.fill();
      ctx.fillStyle = '#1d7a45'; ctx.beginPath(); ctx.arc(px + ox - 4, py + oy - 5, s * 0.62, 0, 7); ctx.fill();
    }
  } else if (ch === 'h') {
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.beginPath(); ctx.moveTo(px + 8, py + 52); ctx.lineTo(px + 32, py + 16); ctx.lineTo(px + 56, py + 52); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e7f0b8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px + 20, py + 34); ctx.lineTo(px + 32, py + 20); ctx.lineTo(px + 44, py + 34); ctx.stroke();
    text(ctx, '▲', px + 52, py + 12, 13, '#fef9c3', 'center');
  } else if (ch === '#') {
    ctx.fillStyle = '#78838f';
    ctx.beginPath(); ctx.moveTo(px + 10, py + 54); ctx.lineTo(px + 20, py + 22); ctx.lineTo(px + 38, py + 12); ctx.lineTo(px + 54, py + 30); ctx.lineTo(px + 56, py + 54); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath(); ctx.moveTo(px + 20, py + 22); ctx.lineTo(px + 38, py + 12); ctx.lineTo(px + 42, py + 30); ctx.lineTo(px + 28, py + 36); ctx.closePath(); ctx.fill();
  } else if (ch === 's') {
    ctx.strokeStyle = '#f87171'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(px + 16, py + 54); ctx.lineTo(px + 16, py + 20); ctx.moveTo(px + 48, py + 54); ctx.lineTo(px + 48, py + 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px + 8, py + 18); ctx.lineTo(px + 56, py + 18); ctx.moveTo(px + 14, py + 30); ctx.lineTo(px + 50, py + 30); ctx.stroke();
    text(ctx, '✚', px + 32, py + 46, 18, '#bbf7d0', 'center');
  } else if (ch === 'b') {
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4, py + 8 + i * 15, tile - 8, 3);
    ctx.fillStyle = '#6d5233'; ctx.fillRect(px, py + 2, 5, tile - 4); ctx.fillRect(px + tile - 5, py + 2, 5, tile - 4);
  }
  if (flooded) {
    const g = ctx.createLinearGradient(px, py, px, py + tile);
    g.addColorStop(0, 'rgba(14,116,164,.88)'); g.addColorStop(1, 'rgba(8,62,102,.94)');
    ctx.fillStyle = g; ctx.fillRect(px, py, tile, tile);
    ctx.strokeStyle = 'rgba(186,240,253,.75)'; ctx.lineWidth = 2.5;
    for (let r = 0; r < 2; r++) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const wx = px + 8 + i * 12, wy = py + 20 + r * 24 + Math.sin(time / 420 + x * 1.3 + i) * 3;
        if (i === 0) ctx.moveTo(wx, wy); else ctx.quadraticCurveTo(wx - 6, wy - 6, wx, wy);
      }
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(4,24,36,.55)'; ctx.lineWidth = 1.5; ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
}

function drawUnit(ctx, state, u, time, isActive) {
  const px = boardX + u.x * tile + tile / 2, py = boardY + u.y * tile + tile / 2;
  const bob = Math.sin(time / 500 + u.id * 1.7) * 1.6;
  const shakeX = u.shake > 0 ? Math.sin(time / 28) * 4 * u.shake : 0;
  const R = u.boss ? 27 : 23;
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(px, py + 24, R * 0.85, 7, 0, 0, 7); ctx.fill();
  if (isActive) {
    ctx.strokeStyle = `rgba(253,224,71,${0.75 + 0.25 * Math.sin(time / 180)})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(px, py + bob, R + 7, 0, 7); ctx.stroke();
    text(ctx, '▼', px, py - R - 16 + Math.sin(time / 220) * 3, 18, '#fde047', 'center');
  }
  // cloak body
  ctx.fillStyle = u.side === 'hero' ? '#0f766e' : '#7f1d2d';
  if (u.acted && !isActive) ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.moveTo(px - R * 0.78 + shakeX, py + R + bob);
  ctx.quadraticCurveTo(px - R * 0.9 + shakeX, py - R * 0.2 + bob, px + shakeX, py - R * 0.55 + bob);
  ctx.quadraticCurveTo(px + R * 0.9 + shakeX, py - R * 0.2 + bob, px + R * 0.78 + shakeX, py + R + bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = u.color; ctx.lineWidth = u.boss ? 4 : 3; ctx.stroke();
  // head
  ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(px + shakeX, py - R * 0.52 + bob, R * 0.42, 0, 7); ctx.fill();
  ctx.fillStyle = u.side === 'hero' ? '#134e4a' : '#450a0a';
  ctx.beginPath(); ctx.arc(px + shakeX, py - R * 0.66 + bob, R * 0.44, Math.PI, 0); ctx.fill();
  if (u.boss) text(ctx, '♛', px + shakeX, py - R - 6 + bob, 26, '#fde047', 'center');
  // class icon badge
  ctx.fillStyle = u.color; ctx.beginPath(); ctx.arc(px + shakeX, py + R * 0.28 + bob, 13, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, u.icon, px + shakeX, py + R * 0.3 + bob, 17, '#10222e', 'center', 900);
  if (u.flash > 0) { ctx.fillStyle = `rgba(255,80,80,${u.flash * 0.45})`; ctx.beginPath(); ctx.arc(px, py + bob, R + 3, 0, 7); ctx.fill(); }
  if (u.rallyRounds > 0) text(ctx, '⚑+3', px + R - 2, py - R + 2, 13, '#ffd166', 'center', 900);
  // HP bar
  const w = 52, ratio = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(2,12,20,.82)'; rr(ctx, px - w / 2, py + R + 3, w, 11, 5); ctx.fill();
  ctx.fillStyle = ratio > 0.45 ? '#4ade80' : ratio > 0.22 ? '#facc15' : '#f87171';
  if (ratio > 0) { rr(ctx, px - w / 2 + 1.5, py + R + 4.5, (w - 3) * ratio, 8, 4); ctx.fill(); }
  text(ctx, `${Math.ceil(u.hp)}`, px, py + R + 9, 10.5, '#ffffff', 'center', 900);
}

function drawInitiative(ctx, state, time) {
  text(ctx, 'HIGHWATER', 24, 30, 27, '#a5f3fc', 'left', 900);
  text(ctx, 'the sea takes one row every round', 24, 58, 15, '#bae6fd', 'left', 600);
  text(ctx, 'TURN ORDER →', 300, 24, 13, '#7dd3fc', 'left', 800);
  const order = state.order.filter(u => u.hp > 0);
  const startIdx = Math.max(0, state.order.indexOf(activeUnit(state)));
  const shown = [...state.order.slice(startIdx), ...state.order.slice(0, startIdx)].filter(u => u.hp > 0).slice(0, 12);
  shown.forEach((u, i) => {
    const x = 300 + i * 58, y = 38;
    const isActive = i === 0;
    ctx.fillStyle = isActive ? 'rgba(253,224,71,.92)' : u.side === 'hero' ? 'rgba(13,84,84,.92)' : 'rgba(96,28,40,.92)';
    rr(ctx, x, y, 50, 52, 10); ctx.fill();
    ctx.strokeStyle = isActive ? '#fff7cc' : u.color; ctx.lineWidth = isActive ? 3.5 : 2; ctx.stroke();
    text(ctx, u.icon, x + 25, y + 18, 21, isActive ? '#422006' : '#ffffff', 'center', 900);
    text(ctx, u.name.split(' ')[0].slice(0, 7), x + 25, y + 38, 11, isActive ? '#422006' : '#e0f2fe', 'center', 800);
    if (isActive) text(ctx, '▼', x + 25, y - 9 + Math.sin(time / 220) * 2, 14, '#fde047', 'center');
  });
  void order;
}

function drawPanel(ctx, view, time) {
  const { state } = view;
  const x = LAYOUT.panelX, w = LAYOUT.panelW;
  ctx.fillStyle = 'rgba(6,30,46,.88)'; rr(ctx, x, 108, w, 512, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(125,211,252,.4)'; ctx.lineWidth = 2; ctx.stroke();
  let y = 134;
  text(ctx, state.map.name.toUpperCase(), x + 20, y, 21, '#f0fbff', 'left', 900); y += 26;
  y = wrap(ctx, '🎯 ' + state.map.objective, x + 20, y, w - 40, 16, '#bae6fd', 21) + 4;
  // flood warning box
  const warn = floodWarningRow(state);
  ctx.fillStyle = 'rgba(154,52,18,.85)'; rr(ctx, x + 16, y, w - 32, 44, 10); ctx.fill();
  ctx.strokeStyle = '#fdba74'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, `🌊 ROUND ${state.round} — ${warn >= 0 ? 'the orange row floods when it ends!' : 'the storm is here!'}`, x + w / 2, y + 22, 17.5, '#fff7ed', 'center', 900);
  y += 58;
  const heroes = alive(state, 'hero').length, foes = alive(state, 'foe').length;
  text(ctx, `Heroes ${heroes}/5`, x + 20, y, 16, '#5eead4', 'left', 800);
  text(ctx, `Foes left ${foes}`, x + w - 20, y, 16, '#fda4af', 'right', 800);
  y += 16;
  // active / inspected unit card
  const u = view.inspect || activeUnit(state);
  if (u) {
    ctx.fillStyle = 'rgba(255,255,255,.06)'; rr(ctx, x + 16, y, w - 32, 118, 12); ctx.fill();
    ctx.fillStyle = u.color; ctx.beginPath(); ctx.arc(x + 58, y + 44, 30, 0, 7); ctx.fill();
    text(ctx, u.icon, x + 58, y + 46, 34, '#10222e', 'center', 900);
    text(ctx, `${u.name} · ${u.title}${u.level > 1 ? ' Lv' + u.level : ''}`, x + 100, y + 26, 21, '#ffffff', 'left', 900);
    const ratio = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,.55)'; rr(ctx, x + 100, y + 42, 250, 16, 8); ctx.fill();
    ctx.fillStyle = ratio > 0.45 ? '#4ade80' : ratio > 0.22 ? '#facc15' : '#f87171';
    if (ratio > 0) { rr(ctx, x + 102, y + 44, 246 * ratio, 12, 6); ctx.fill(); }
    text(ctx, `HP ${Math.ceil(u.hp)}/${u.maxHp}`, x + 100, y + 74, 15.5, '#e2e8f0', 'left', 800);
    text(ctx, `MOV ${u.move}   ATK ${u.atk}${u.rallyRounds ? '+3' : ''}   RNG ${u.range[0]}–${u.range[1]}   SPD ${u.speed}`, x + 100, y + 97, 16.5, '#bae6fd', 'left', 800);
    const terr = terrainAt(state.map, u.x, u.y);
    text(ctx, terr.name + (terr.island ? ' · never floods' : ''), x + w - 20, y + 97, 14, '#a5f3fc', 'right', 700);
    y += 130;
  }
  // forecast
  if (view.forecast) {
    const f = view.forecast;
    ctx.fillStyle = 'rgba(127,29,29,.75)'; rr(ctx, x + 16, y, w - 32, 74, 12); ctx.fill();
    ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, `⚔ ${f.attackerName} → ${f.defenderName}`, x + 32, y + 20, 18, '#fff1f2', 'left', 900);
    text(ctx, `${f.dmg} dmg · ${f.hit}% hit · crit ${f.crit}%${f.kills ? ' · KILLS!' : ''}${f.seaBehind ? ' · 🌊 into sea +10!' : ''}`, x + 32, y + 46, 16.5, '#ffe4e6', 'left', 800);
    if (f.counter) text(ctx, `counter ${f.counter}`, x + w - 32, y + 46, 15, '#fecdd3', 'right', 700);
    y += 86;
  } else if (view.hint) {
    y = wrap(ctx, view.hint, x + 20, y + 8, w - 40, 16.5, '#e0f2fe', 22, 700) + 2;
  }
  // action buttons (hero turn only)
  const act = activeUnit(state);
  if (act && act.side === 'hero' && !state.result && !view.enemyBusy) {
    const skill = SKILLS[act.skill];
    const cd = act.cooldown;
    button(ctx, view, 'skill', x + 16, 520, 300, 46,
      view.mode === 'skill' ? `${skill.icon} ${skill.name} — pick a target!` : `${skill.icon} ${skill.name}${cd ? ` (ready in ${cd})` : ''}`,
      { disabled: cd > 0, primary: view.mode === 'skill', size: 18 });
    button(ctx, view, 'wait', x + 330, 520, 166, 46, '⏭ Wait', { size: 18 });
    text(ctx, skill.text.slice(0, 62), x + 20, 578, 14, '#93c5fd', 'left', 600);
  }
  // log (last two events, inside the panel)
  const lines = state.log.slice(-2);
  let ly = 596;
  for (const line of lines) { text(ctx, line.slice(0, 62), x + 20, ly, 13.5, 'rgba(203,225,240,.8)', 'left', 600); ly += 17; }
  void time;
}

function drawBoard(ctx, view, time) {
  const { state } = view;
  ctx.fillStyle = 'rgba(3,18,28,.65)'; rr(ctx, boardX - 8, boardY - 8, COLS * tile + 16, ROWS * tile + 16, 14); ctx.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, state, x, y, time);
  // flood warning row
  const warn = floodWarningRow(state);
  if (warn >= 0 && !state.result) {
    const py = boardY + warn * tile;
    ctx.fillStyle = `rgba(249,115,22,${0.20 + 0.12 * Math.sin(time / 240)})`;
    for (let x = 0; x < COLS; x++) {
      if (terrainAt(state.map, x, warn).island) continue;
      ctx.fillRect(boardX + x * tile, py, tile, tile);
    }
    ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 3.5;
    ctx.setLineDash([12, 8]); ctx.strokeRect(boardX + 2, py + 2, COLS * tile - 4, tile - 4); ctx.setLineDash([]);
    ctx.fillStyle = '#9a3412'; rr(ctx, boardX + 6, py + tile - 24, 196, 20, 6); ctx.fill();
    text(ctx, '🌊 FLOODS NEXT ROUND', boardX + 104, py + tile - 13, 13, '#fff7ed', 'center', 900);
  }
  // move highlights
  if (view.reachable) {
    for (const t of view.reachable.values()) {
      if (t.cost === 0) continue;
      ctx.fillStyle = 'rgba(56,189,248,.48)';
      ctx.fillRect(boardX + t.x * tile + 3, boardY + t.y * tile + 3, tile - 6, tile - 6);
      ctx.fillStyle = 'rgba(224,242,254,.9)';
      ctx.beginPath(); ctx.arc(boardX + t.x * tile + tile / 2, boardY + t.y * tile + tile / 2, 5, 0, 7); ctx.fill();
    }
  }
  // attack / skill target highlights
  if (view.targetTiles) {
    for (const t of view.targetTiles) {
      ctx.fillStyle = view.mode === 'skill' ? 'rgba(192,132,252,.55)' : 'rgba(248,113,113,.55)';
      ctx.fillRect(boardX + t.x * tile + 3, boardY + t.y * tile + 3, tile - 6, tile - 6);
      ctx.strokeStyle = view.mode === 'skill' ? '#d8b4fe' : '#fca5a5'; ctx.lineWidth = 2.5;
      ctx.strokeRect(boardX + t.x * tile + 4, boardY + t.y * tile + 4, tile - 8, tile - 8);
    }
  }
  if (view.cursor) {
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 3.5;
    ctx.strokeRect(boardX + view.cursor.x * tile + 3, boardY + view.cursor.y * tile + 3, tile - 6, tile - 6);
  }
  const act = activeUnit(state);
  for (const u of state.units) if (u.hp > 0) drawUnit(ctx, state, u, time, u === act && !state.result);
  // floaters
  for (const f of state.floaters) {
    text(ctx, f.text, boardX + f.x * tile + tile / 2, boardY + f.y * tile + 8 - f.t * 34, 21, f.color, 'center', 900);
  }
  // volley / surge particles
  for (const p of state.particles) {
    const cx = boardX + p.x * tile + tile / 2, cy = boardY + p.y * tile + tile / 2;
    ctx.strokeStyle = p.kind === 'surge' ? 'rgba(125,211,252,.9)' : 'rgba(216,180,254,.9)';
    ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, 18 + p.t * 90, 0, 7); ctx.stroke();
  }
  // bottom bar
  text(ctx, 'Click blue tile to move · click red foe to attack · Q skill · E wait · arrows + Enter · M mute · R restart', 24, 652, 15.5, '#93c5fd', 'left', 600);
  text(ctx, 'Blue = move   Red = attack range   Orange row = floods next   ▲/✚ = never floods', 24, 680, 15.5, '#bae6fd', 'left', 700);
}

function drawTitle(ctx, view, time) {
  drawBackground(ctx, time);
  // sea at the bottom, animated
  for (let x = 0; x < 1280; x += 64) {
    ctx.fillStyle = 'rgba(14,116,164,.75)';
    ctx.fillRect(x, 648 + Math.sin(time / 500 + x / 90) * 5, 64, 80);
  }
  text(ctx, '🌊 HIGHWATER', 640, 92, 86, '#a5f3fc', 'center', 900);
  text(ctx, 'The sea takes one row every round. Push them in before it takes you.', 640, 150, 25, '#e0f2fe', 'center', 700);
  text(ctx, 'Turn-based tactics · 6 maps · 14 unit types · 5 hero skills · 3 bosses', 640, 186, 19, '#7dd3fc', 'center', 700);
  // campaign nodes
  MAPS.forEach((map, i) => {
    const x = 90 + i * 190, y = 300 + Math.sin(i * 1.4) * 26;
    const unlocked = i <= view.campaign.unlocked;
    const cleared = view.campaign.cleared.includes(i);
    if (i > 0) {
      ctx.strokeStyle = 'rgba(125,211,252,.55)'; ctx.lineWidth = 4; ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.moveTo(x - 190 + 44, 300 + Math.sin((i - 1) * 1.4) * 26); ctx.lineTo(x - 44, y); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.fillStyle = cleared ? '#0f766e' : unlocked ? '#0e7490' : 'rgba(51,65,85,.9)';
    ctx.beginPath(); ctx.arc(x, y, 44, 0, 7); ctx.fill();
    ctx.strokeStyle = cleared ? '#5eead4' : unlocked ? '#67e8f9' : '#64748b'; ctx.lineWidth = 4; ctx.stroke();
    text(ctx, cleared ? '★' : unlocked ? String(i + 1) : '🔒', x, y + 2, 36, '#ffffff', 'center', 900);
    const label = map.name.split('· ')[1] || map.name;
    wrap(ctx, label, x - 82, y + 66, 164, 15.5, unlocked ? '#e0f2fe' : '#94a3b8', 19, 800);
    if (unlocked) view.buttons.push({ id: 'map:' + i, x: x - 48, y: y - 48, w: 96, h: 96 });
  });
  // hero lineup
  HERO_ORDER.forEach((type, i) => {
    const u = UNIT_TYPES[type];
    const x = 150 + i * 205, y = 500;
    ctx.fillStyle = 'rgba(6,30,46,.88)'; rr(ctx, x - 92, y - 58, 184, 128, 14); ctx.fill();
    ctx.strokeStyle = u.color; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = u.color; ctx.beginPath(); ctx.arc(x, y - 24, 26, 0, 7); ctx.fill();
    text(ctx, u.icon, x, y - 22, 28, '#10222e', 'center', 900);
    text(ctx, `${u.name} · ${u.title}`, x, y + 16, 16.5, '#ffffff', 'center', 900);
    text(ctx, `${SKILLS[u.skill].icon} ${SKILLS[u.skill].name}`, x, y + 40, 15, '#bae6fd', 'center', 700);
  });
  button(ctx, view, 'play', 490, 596, 300, 54, `▶  Play map ${Math.min(view.campaign.unlocked + 1, 6)}`, { primary: true, size: 22 });
  text(ctx, 'Mouse or keyboard · click a map node to replay it', 640, 678, 15, '#93c5fd', 'center', 600);
}

function drawEndOverlay(ctx, view) {
  const { state } = view;
  ctx.fillStyle = 'rgba(2,10,18,.72)'; ctx.fillRect(0, 0, 1280, 720);
  const win = state.result === 'victory';
  ctx.fillStyle = 'rgba(6,34,52,.97)'; rr(ctx, 340, 118, 600, 492, 22); ctx.fill();
  ctx.strokeStyle = win ? '#5eead4' : '#f87171'; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, win ? '★ MAP CLEARED ★' : '🌊 THE SEA KEEPS YOU', 640, 196, 44, win ? '#5eead4' : '#fca5a5', 'center', 900);
  text(ctx, state.map.name, 640, 242, 21, '#e0f2fe', 'center', 800);
  const rows = [
    ['Rounds', state.round], ['Foes defeated', state.kills],
    ['Heroes lost', state.heroesLost], ['Shoved into the sea', state.stats.pushedIntoSea],
    ['Damage dealt', state.stats.damageDealt],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, 460, 296 + i * 38, 19, '#bae6fd', 'left', 700);
    text(ctx, String(value), 820, 296 + i * 38, 21, '#ffffff', 'right', 900);
  });
  if (win && state.mapIndex < 5) text(ctx, 'Your heroes level up: +3 HP, +ATK every other level.', 640, 500, 17, '#fde68a', 'center', 700);
  if (win && state.mapIndex === 5) text(ctx, 'The coast is dry again. The Drowned King keeps his throne — under water.', 640, 500, 17, '#fde68a', 'center', 700);
  if (win && state.mapIndex < 5) button(ctx, view, 'next', 440, 524, 400, 48, '▶  Next map', { primary: true, size: 20 });
  else button(ctx, view, 'retry', 440, 524, 400, 48, win ? '↻  Play again' : '↻  Try again', { primary: true, size: 20 });
  button(ctx, view, 'menu', 540, 586, 200, 40, 'Campaign map', { size: 16 });
}

export function drawGame(ctx, view, time) {
  view.buttons = [];
  if (view.screen === 'title') { drawTitle(ctx, view, time); return; }
  drawBackground(ctx, time);
  drawInitiative(ctx, view.state, time);
  drawBoard(ctx, view, time);
  drawPanel(ctx, view, time);
  button(ctx, view, 'menu', 1086, 16, 82, 38, '☰ Maps', { size: 15 });
  button(ctx, view, 'mute', 1176, 16, 80, 38, view.muted ? '🔇 Off' : '🔊 On', { size: 15 });
  if (view.state.result) drawEndOverlay(ctx, view);
}
export { key };
