// Canvas rendering for Last Ember. Pure presentation: it reads the Game, draws the world
// through the camera, the night with punched-out firelight, weather, HUD, panels, minimap,
// and registers clickable rectangles into game.clicks for game.js to activate next frame.

import { WORLD_W, WORLD_H, TILE, TOTAL_DAYS, TERRAIN, TERRAIN_INFO, seasonOf, darknessOf } from './config.js';
import { clamp, hash2 } from './rng.js';
import { ITEMS, NODE_TYPES, RECIPES, BUILDINGS } from './items.js';
import { ANIMAL_TYPES } from './animals.js';
import { codexEntries } from './game.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
let darkCanvas = null;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, str, x, y, size = 13, color = '#e8e4da', align = 'left', weight = '400') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

const ITEM_COLORS = {
  log: '#8a6a42', stick: '#a3804f', stone: '#9a9a94', flint: '#5c5c66', fiber: '#b9c27a', clay: '#b0714f',
  scrap: '#7d8a99', feather: '#d8d4c4', hide: '#a5713f', berry: '#c23b4e', mushroom: '#cbb59a', herb: '#6fae5a',
  honey: '#e8a91c', rawMeat: '#b84a52', rawFish: '#7fa8b8', cleanWater: '#4d9fd6', cookedMeat: '#8a4f2c',
  cookedFish: '#c98d4e', trailSoup: '#c97b3c', roastShroom: '#a5713f', jerky: '#7a4630', preserve: '#d18f2d',
  stoneAxe: '#8f8578', stonePick: '#7d7468', fishingSpear: '#9ab8c4', club: '#8a5f36', bow: '#a5713f',
  arrow: '#c9c2ae', waterskin: '#b08954', bandage: '#e3ded0', fiberWrap: '#b9c27a', hideCloak: '#8a5a33',
  emberCharm: '#e86a2c',
};

export function drawItemIcon(ctx, id, x, y, size) {
  const def = ITEMS[id];
  if (!def) return;
  ctx.fillStyle = def.color ?? ITEM_COLORS[id] ?? '#888';
  rr(ctx, x, y, size, size, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.stroke();
  const initials = def.name.split(' ').map((w) => w[0]).join('').slice(0, 2);
  text(ctx, initials, x + size / 2, y + size / 2 + 1, Math.max(10, size * 0.34), '#fff', 'center', '700');
}

// ------------------------------------------------------------------ terrain
const SEASON_GRASS = ['#69a84b', '#7fae43', '#a39a4a', '#b9bfae'];
const SEASON_MEADOW = ['#84bd58', '#97bd4e', '#bfab54', '#c2c7b4'];

function terrainColor(terrain, tx, ty, seasonIdx) {
  const v = (hash2(tx, ty, 3) - 0.5) * 14;
  switch (terrain) {
    case TERRAIN.WATER: return hash2(tx, ty, 9) > 0.5 ? '#3d6f9e' : '#38668f';
    case TERRAIN.SAND: return '#d3bd8a';
    case TERRAIN.GRASS: return shade(SEASON_GRASS[seasonIdx], v);
    case TERRAIN.MEADOW: return shade(SEASON_MEADOW[seasonIdx], v);
    case TERRAIN.FOREST: return shade('#4d7d38', v);
    case TERRAIN.PINE: return shade('#3c6b3a', v);
    case TERRAIN.ROCK: return shade('#8d8d89', v);
    case TERRAIN.SNOW: return shade('#e8edf2', v * 0.4);
    case TERRAIN.SWAMP: return shade('#5d6e46', v);
    default: return '#666';
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 0xff) + amt, 0, 255);
  const b = clamp((n & 0xff) + amt, 0, 255);
  return `rgb(${r|0},${g|0},${b|0})`;
}

// ------------------------------------------------------------------ world pieces
function drawNode(ctx, node, t) {
  const { x, y } = node;
  const sway = Math.sin(t * 1.4 + node.sway) * 1.5;
  ctx.save();
  ctx.translate(x, y);
  if (node.depleted) ctx.globalAlpha = 0.35;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(0, 7, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
  switch (node.type) {
    case 'berryBush':
      ctx.fillStyle = '#3f7031'; blob(ctx, 0, 0, 12);
      ctx.fillStyle = '#c23b4e';
      for (const [ox, oy] of [[-6, -3], [5, -6], [2, 3], [-3, 6]]) { ctx.beginPath(); ctx.arc(ox + sway * 0.3, oy, 2.4, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'oakTree':
      ctx.fillStyle = '#6e4f30'; ctx.fillRect(-2.5, 0, 5, 10);
      ctx.fillStyle = '#41703a'; blob(ctx, sway * 0.4, -8, 13); blob(ctx, -8, -3, 9); blob(ctx, 8, -3, 9);
      break;
    case 'pineTree':
      ctx.fillStyle = '#5d4630'; ctx.fillRect(-2, 2, 4, 8);
      ctx.fillStyle = '#2e5c33';
      for (const [w, yy] of [[15, 2], [11, -5], [7, -12]]) { ctx.beginPath(); ctx.moveTo(-w / 2, yy); ctx.lineTo(w / 2, yy); ctx.lineTo(0, yy - 9); ctx.closePath(); ctx.fill(); }
      break;
    case 'rockPile':
      ctx.fillStyle = '#8d8d89'; poly(ctx, [[-10, 6], [-4, -6], [4, -4], [10, 6]]);
      ctx.fillStyle = '#a5a5a0'; poly(ctx, [[-4, 4], [0, -3], [6, 4]]);
      break;
    case 'flintSeam':
      ctx.fillStyle = '#6d6d74'; poly(ctx, [[-10, 6], [-5, -5], [6, -6], [10, 6]]);
      ctx.fillStyle = '#d8d8e2';
      for (const [ox, oy] of [[-4, 0], [3, -2], [0, 3]]) { ctx.fillRect(ox, oy, 2.4, 2.4); }
      break;
    case 'herbPatch':
      ctx.strokeStyle = '#69b45c'; ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i += 1) { ctx.beginPath(); ctx.moveTo(i * 4, 7); ctx.quadraticCurveTo(i * 4 + sway, 0, i * 4 + sway * 1.6, -6); ctx.stroke(); }
      break;
    case 'mushroomRing':
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const mx = Math.cos(a) * 9; const my = Math.sin(a) * 6 + 2;
        ctx.fillStyle = '#e8e0cc'; ctx.fillRect(mx - 1, my - 2, 2, 3);
        ctx.fillStyle = '#b0572f'; ctx.beginPath(); ctx.arc(mx, my - 2, 3, Math.PI, 0); ctx.fill();
      }
      break;
    case 'reedBed':
      ctx.strokeStyle = '#b8a86a'; ctx.lineWidth = 2;
      for (let i = -3; i <= 3; i += 1) { ctx.beginPath(); ctx.moveTo(i * 3.4, 8); ctx.lineTo(i * 3.4 + sway, -10 - Math.abs(i)); ctx.stroke(); }
      break;
    case 'clayBank':
      ctx.fillStyle = '#b0714f'; blob(ctx, 0, 3, 11);
      ctx.fillStyle = '#c07d58'; blob(ctx, -3, 0, 6);
      break;
    case 'beehive':
      ctx.fillStyle = '#e0aa3c'; ctx.beginPath(); ctx.ellipse(0, -2, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a87820'; ctx.lineWidth = 2;
      for (const yy of [-6, -1, 4]) { ctx.beginPath(); ctx.moveTo(-7, yy); ctx.lineTo(7, yy); ctx.stroke(); }
      break;
    case 'carcass':
      ctx.strokeStyle = '#ded8c8'; ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) { ctx.beginPath(); ctx.arc(-6 + i * 4, 2, 4.5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      ctx.fillStyle = '#cfc8b4'; ctx.beginPath(); ctx.arc(10, 0, 3.4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'wreckScrap':
      ctx.fillStyle = '#77828f'; poly(ctx, [[-11, 5], [-6, -7], [7, -5], [11, 6]]);
      ctx.fillStyle = '#93a2b2'; poly(ctx, [[-6, 3], [-2, -4], [5, -2], [7, 4]]);
      ctx.fillStyle = '#c96a2c'; ctx.fillRect(-2, 0, 4, 3);
      break;
    default: break;
  }
  ctx.restore();
}

function blob(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.arc(x + r * 0.5, y + r * 0.3, r * 0.7, 0, Math.PI * 2);
  ctx.fill();
}

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
}

function drawBuilding(ctx, b, t) {
  const def = BUILDINGS[b.kind];
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(0, 8, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  const flame = (h) => {
    const f = 1 + Math.sin(t * 11 + b.tx) * 0.18;
    ctx.fillStyle = '#e86a2c'; ctx.beginPath(); ctx.ellipse(0, -h, 4.4, 7 * f, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5b93c'; ctx.beginPath(); ctx.ellipse(0, -h + 1, 2.4, 4 * f, 0, 0, Math.PI * 2); ctx.fill();
  };
  switch (b.kind) {
    case 'campfire':
      ctx.fillStyle = '#8d8d89';
      for (let i = 0; i < 6; i += 1) { const a = (i / 6) * Math.PI * 2; ctx.beginPath(); ctx.arc(Math.cos(a) * 8, Math.sin(a) * 5 + 3, 2.6, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#5d4630'; ctx.fillRect(-6, 2, 12, 3);
      flame(2);
      break;
    case 'leanTo':
      ctx.fillStyle = '#7a6248'; poly(ctx, [[-13, 8], [0, -11], [13, 8]]);
      ctx.fillStyle = '#93765a'; poly(ctx, [[-13, 8], [0, -11], [2, 8]]);
      break;
    case 'workbench':
      ctx.fillStyle = '#8a6a42'; ctx.fillRect(-12, -2, 24, 5);
      ctx.fillRect(-10, 3, 4, 7); ctx.fillRect(6, 3, 4, 7);
      ctx.fillStyle = '#c9c2ae'; ctx.fillRect(-4, -6, 8, 4);
      break;
    case 'dryingRack':
      ctx.strokeStyle = '#7a6248'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-11, 9); ctx.lineTo(-11, -9); ctx.moveTo(11, 9); ctx.lineTo(11, -9); ctx.moveTo(-11, -7); ctx.lineTo(11, -7); ctx.stroke();
      ctx.fillStyle = '#b84a52';
      for (const ox of [-7, 0, 7]) ctx.fillRect(ox - 2, -7, 4, 9);
      break;
    case 'furnace':
      ctx.fillStyle = '#7c7c78'; blob(ctx, 0, 2, 12);
      ctx.fillStyle = '#3a3a38'; ctx.beginPath(); ctx.ellipse(0, 4, 5, 4, 0, 0, Math.PI * 2); ctx.fill();
      flame(3);
      break;
    case 'shelterFrame':
      ctx.fillStyle = '#6e5136'; ctx.fillRect(-13, -12, 4, 22); ctx.fillRect(9, -12, 4, 22);
      ctx.fillStyle = '#a3804f'; poly(ctx, [[-16, -10], [0, -18], [16, -10], [12, -6], [0, -13], [-12, -6]]);
      ctx.fillStyle = '#8a6a42'; ctx.fillRect(-12, 6, 24, 4);
      break;
    case 'bed':
      ctx.fillStyle = '#7a6248'; rr(ctx, -12, -6, 24, 13, 3); ctx.fill();
      ctx.fillStyle = '#d8d2c0'; rr(ctx, -12, -6, 8, 13, 3); ctx.fill();
      ctx.fillStyle = '#9a4a3c'; rr(ctx, -3, -5, 14, 11, 3); ctx.fill();
      break;
    case 'storageBox':
      ctx.fillStyle = '#8a6a42'; rr(ctx, -11, -6, 22, 13, 2); ctx.fill();
      ctx.fillStyle = '#6e5136'; ctx.fillRect(-11, -1, 22, 3);
      ctx.fillStyle = '#c9c2ae'; ctx.fillRect(-2, -2, 4, 5);
      break;
    case 'torchPost':
      ctx.fillStyle = '#5d4630'; ctx.fillRect(-1.6, -8, 3.2, 17);
      flame(11);
      break;
    case 'rainCollector':
      ctx.fillStyle = '#7d6a52'; rr(ctx, -8, -4, 16, 13, 3); ctx.fill();
      ctx.fillStyle = '#9a8a70'; poly(ctx, [[-12, -12], [12, -12], [4, -4], [-4, -4]]);
      if (b.store > 0) { ctx.fillStyle = '#4d9fd6'; ctx.fillRect(-6, -3, 12, 3); }
      break;
    case 'snareTrap':
      ctx.strokeStyle = '#c9c2ae'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(0, 4, 9, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, 1); ctx.lineTo(12, -8); ctx.stroke();
      if (b.store > 0) { ctx.fillStyle = '#b8a88f'; ctx.beginPath(); ctx.arc(0, 3, 4, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'gardenPlot':
      ctx.fillStyle = '#5d4630'; rr(ctx, -13, -8, 26, 16, 2); ctx.fill();
      ctx.strokeStyle = '#7fae4e'; ctx.lineWidth = 2;
      for (let rI = 0; rI < 3; rI += 1) for (let cI = 0; cI < 4; cI += 1) {
        const gx = -9 + cI * 6; const gy = -4 + rI * 5;
        ctx.beginPath(); ctx.moveTo(gx, gy + 2); ctx.lineTo(gx, gy - 2 - (b.store > 0 ? 1.5 : 0)); ctx.stroke();
      }
      break;
    default: break;
  }
  ctx.restore();
  if (def && (def.collector || def.garden || def.trap) && b.store > 0) {
    text(ctx, `${b.store}`, b.x, b.y - 20, 11, '#ffe9a8', 'center', '700');
  }
}

function drawAnimal(ctx, a, t) {
  const def = ANIMAL_TYPES[a.kind];
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.angle);
  if (a.dead) { ctx.globalAlpha = 0.55; ctx.rotate(Math.PI / 2); }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(0, 4, def.size, def.size * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = a.hitFlash > 0.3 ? '#ffffff' : def.color;
  const s = def.size;
  ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 0.95, 0, s * 0.45, 0, Math.PI * 2); ctx.fill(); // head
  if (a.kind === 'deer') {
    ctx.strokeStyle = '#7a6248'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(s * 1.1, -2); ctx.lineTo(s * 1.35, -8); ctx.moveTo(s * 1.1, 2); ctx.lineTo(s * 1.35, 8); ctx.stroke();
  }
  if (a.kind === 'fox') { ctx.fillStyle = '#e8e0cc'; ctx.beginPath(); ctx.ellipse(-s * 1.05, 0, s * 0.4, s * 0.2, 0, 0, Math.PI * 2); ctx.fill(); }
  if (a.kind === 'crow') {
    const flap = Math.sin(t * 14 + a.id) * 4;
    ctx.fillStyle = a.hitFlash > 0.3 ? '#fff' : '#33333c';
    ctx.beginPath(); ctx.ellipse(-2, -5 - flap, 7, 2.6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-2, 5 + flap, 7, 2.6, 0.5, 0, Math.PI * 2); ctx.fill();
  }
  if (a.kind === 'wolf' || a.kind === 'bear') {
    ctx.fillStyle = a.hitFlash > 0.3 ? '#fff' : def.color;
    ctx.beginPath(); ctx.ellipse(-s * 0.95, 0, s * 0.42, s * 0.18, 0.3, 0, Math.PI * 2); ctx.fill(); // tail
  }
  ctx.restore();
  if (!a.dead && a.hp < a.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(a.x - 12, a.y - def.size - 12, 24, 4);
    ctx.fillStyle = '#c23b4e'; ctx.fillRect(a.x - 12, a.y - def.size - 12, 24 * (a.hp / a.maxHp), 4);
  }
}

function drawPlayer(ctx, p, t) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 7, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(p.angle);
  const bob = p.moving ? Math.sin(t * 10) * 1.2 : 0;
  ctx.fillStyle = '#7a4a2c'; // pack
  rr(ctx, -9, -6 + bob * 0.2, 8, 12, 3); ctx.fill();
  ctx.fillStyle = '#3f6186'; // jacket
  ctx.beginPath(); ctx.arc(0, bob * 0.3, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e0b48f'; // head
  ctx.beginPath(); ctx.arc(2.5, bob * 0.3, 5.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c23b2e'; // ember-red cap, the survivor's marker
  ctx.beginPath(); ctx.arc(2.5, bob * 0.3, 5.6, Math.PI * 0.9, Math.PI * 1.9); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ HUD
const BAR_DEFS = [
  ['health', 'Health', '#c23b4e'], ['hunger', 'Hunger', '#e08a2c'], ['thirst', 'Thirst', '#4d9fd6'],
  ['warmth', 'Warmth', '#e8b93c'], ['energy', 'Energy', '#6fae4e'],
];

function drawBars(ctx, game, x, y) {
  const p = game.player;
  ctx.fillStyle = 'rgba(12,14,18,0.62)';
  rr(ctx, x - 8, y - 8, 208, BAR_DEFS.length * 21 + 14, 8); ctx.fill();
  BAR_DEFS.forEach(([key, label, color], i) => {
    const yy = y + i * 21;
    text(ctx, label, x, yy + 6, 11, '#cfc9ba');
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    rr(ctx, x + 52, yy, 118, 12, 4); ctx.fill();
    ctx.fillStyle = color;
    const val = clamp(p[key], 0, 100);
    if (val > 0.5) { rr(ctx, x + 52, yy, 118 * (val / 100), 12, 4); ctx.fill(); }
    text(ctx, `${Math.round(val)}`, x + 178, yy + 6, 11, '#e8e4da', 'left', '700');
  });
}

function clockText(hour) {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function drawTopCenter(ctx, game, w) {
  const season = seasonOf(game.day);
  const wNow = game.weather();
  const line = `Day ${game.day} of ${TOTAL_DAYS}  •  ${season.name}  •  ${clockText(game.hour)}  •  ${wNow.name}  •  ${Math.round(game.ambientTemp ?? 0)}°C`;
  ctx.fillStyle = 'rgba(12,14,18,0.62)';
  const tw = ctx.measureText(line).width + 30;
  rr(ctx, w / 2 - tw / 2, 8, tw, 30, 8); ctx.fill();
  text(ctx, line, w / 2, 24, 14, '#f0ead8', 'center', '600');
  if (game.day === TOTAL_DAYS) text(ctx, 'Rescue plane at dawn tomorrow — live through tonight.', w / 2, 52, 12, '#ffe9a8', 'center');
}

function drawGoals(ctx, game, x, y) {
  ctx.fillStyle = 'rgba(12,14,18,0.62)';
  rr(ctx, x, y, 228, 26 + game.goals.length * 19, 8); ctx.fill();
  text(ctx, 'TODAY’S GOALS', x + 10, y + 14, 10.5, '#b9b2a0', 'left', '700');
  game.goals.forEach((g, i) => {
    const yy = y + 32 + i * 19;
    const progress = clamp(((game.stats[g.metric] ?? 0) - (game.dayStartStats[g.metric] ?? 0)) / g.target, 0, 1);
    ctx.fillStyle = g.done ? '#6fae4e' : 'rgba(255,255,255,0.2)';
    rr(ctx, x + 10, yy - 6, 12, 12, 3); ctx.fill();
    if (g.done) text(ctx, '✓', x + 16, yy + 1, 11, '#fff', 'center', '700');
    text(ctx, g.text, x + 28, yy + 1, 11.5, g.done ? '#9fbf8f' : '#e8e4da');
    if (!g.done) text(ctx, `${Math.floor(progress * g.target)}/${g.target}`, x + 218, yy + 1, 11, '#b9b2a0', 'right');
  });
  return y + 34 + game.goals.length * 19;
}

function drawMinimap(ctx, game, x, y, size) {
  const s = size / WORLD_W;
  ctx.fillStyle = 'rgba(12,14,18,0.7)';
  rr(ctx, x - 4, y - 4, size + 8, size + 8, 8); ctx.fill();
  const seasonIdx = seasonOf(game.day).index;
  for (let ty = 0; ty < WORLD_H; ty += 1) {
    for (let tx = 0; tx < WORLD_W; tx += 1) {
      if (!game.explored[ty * WORLD_W + tx]) continue;
      ctx.fillStyle = terrainColor(game.world.tiles[ty * WORLD_W + tx], tx, ty, seasonIdx);
      ctx.fillRect(x + tx * s, y + ty * s, s + 0.5, s + 0.5);
    }
  }
  ctx.fillStyle = '#f5b93c';
  for (const b of game.buildings) { ctx.fillRect(x + (b.x / TILE) * s - 1.5, y + (b.y / TILE) * s - 1.5, 3, 3); }
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x + (game.player.x / TILE) * s, y + (game.player.y / TILE) * s, 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c23b2e'; ctx.stroke();
}

function drawHotbar(ctx, game, w, h) {
  const bar = game.hotbar();
  const slot = 52;
  const totalW = slot * 8 + 7 * 4;
  const x0 = w / 2 - totalW / 2;
  const y0 = h - slot - 12;
  for (let i = 0; i < 8; i += 1) {
    const x = x0 + i * (slot + 4);
    ctx.fillStyle = i === game.selectedSlot ? 'rgba(245,185,60,0.85)' : 'rgba(12,14,18,0.66)';
    rr(ctx, x, y0, slot, slot, 8); ctx.fill();
    ctx.fillStyle = 'rgba(12,14,18,0.5)';
    rr(ctx, x + 3, y0 + 3, slot - 6, slot - 6, 6); ctx.fill();
    text(ctx, `${i + 1}`, x + 8, y0 + 9, 10, '#b9b2a0', 'center', '700');
    const id = bar[i];
    if (id) {
      drawItemIcon(ctx, id, x + 11, y0 + 8, 30);
      const n = game.inv(id);
      if (n > 1) text(ctx, `${n}`, x + slot - 8, y0 + slot - 9, 12, '#fff', 'center', '700');
    }
    game.clicks.push({ x, y: y0, w: slot, h: slot, action: 'selectSlot', data: i });
  }
}

function drawButtons(ctx, game, w, h) {
  const defs = [['Bag', 'inventory'], ['Craft', 'craft'], ['Build', 'build'], ['Codex', 'codex']];
  const bw = 64;
  let x = w - 12 - bw;
  const y = h - 44;
  for (let i = defs.length - 1; i >= 0; i -= 1) {
    ctx.fillStyle = game.panel === defs[i][1] ? 'rgba(245,185,60,0.85)' : 'rgba(12,14,18,0.66)';
    rr(ctx, x, y, bw, 32, 8); ctx.fill();
    text(ctx, defs[i][0], x + bw / 2, y + 17, 12.5, '#f0ead8', 'center', '600');
    game.clicks.push({ x, y, w: bw, h: 32, action: 'openPanel', data: defs[i][1] });
    x -= bw + 8;
  }
}

// ------------------------------------------------------------------ panels
function panelFrame(ctx, w, h, title) {
  const pw = Math.min(700, w - 40);
  const ph = Math.min(470, h - 60);
  const x = w / 2 - pw / 2;
  const y = h / 2 - ph / 2;
  ctx.fillStyle = 'rgba(8,9,12,0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(22,24,30,0.96)';
  rr(ctx, x, y, pw, ph, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(245,185,60,0.5)';
  ctx.stroke();
  text(ctx, title, x + 20, y + 26, 17, '#f5b93c', 'left', '700');
  return { x, y, w: pw, h: ph };
}

function closeButton(ctx, game, f) {
  const x = f.x + f.w - 40;
  const y = f.y + 10;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  rr(ctx, x, y, 28, 28, 6); ctx.fill();
  text(ctx, '✕', x + 14, y + 15, 13, '#e8e4da', 'center', '700');
  game.clicks.push({ x, y, w: 28, h: 28, action: 'closePanel' });
}

function drawInventory(ctx, game, w, h) {
  const f = panelFrame(ctx, w, h, 'Inventory — click food, drink and medicine to use them');
  closeButton(ctx, game, f);
  const ids = Object.keys(game.player.inventory);
  const cell = 74;
  const cols = 8;
  ids.forEach((id, i) => {
    const cx = f.x + 18 + (i % cols) * (cell + 6);
    const cy = f.y + 52 + Math.floor(i / cols) * (cell + 16);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    rr(ctx, cx, cy, cell, cell, 8); ctx.fill();
    drawItemIcon(ctx, id, cx + 15, cy + 7, 44);
    text(ctx, `${game.inv(id)}`, cx + cell - 10, cy + 18, 13, '#fff', 'center', '700');
    text(ctx, ITEMS[id].name, cx + cell / 2, cy + cell + 8, 10.5, '#cfc9ba', 'center');
    const usable = ['food', 'drink', 'medicine'].includes(ITEMS[id].kind);
    if (usable) game.clicks.push({ x: cx, y: cy, w: cell, h: cell, action: 'useItem', data: id });
  });
  if (ids.length === 0) text(ctx, 'Empty. The valley provides — go and gather.', f.x + f.w / 2, f.y + 120, 14, '#b9b2a0', 'center');
  const totalKinds = ids.length;
  text(ctx, `${totalKinds} kinds carried • F uses the selected hotbar item • E gathers • Space attacks`, f.x + 20, f.y + f.h - 16, 11.5, '#8f897c');
}

function costText(cost) {
  return Object.entries(cost).map(([id, n]) => `${ITEMS[id].name} ${n}`).join('  •  ');
}

function drawCraft(ctx, game, w, h) {
  const f = panelFrame(ctx, w, h, 'Crafting — stations unlock the lower rows');
  closeButton(ctx, game, f);
  const rowH = 34;
  const perPage = Math.floor((f.h - 70) / rowH);
  RECIPES.slice(0, perPage).forEach((r, i) => {
    const y = f.y + 50 + i * rowH;
    const has = game.hasItems(r.inputs);
    const stationOk = game.stationNear(r.station);
    const ok = has && stationOk;
    ctx.fillStyle = ok ? 'rgba(111,174,78,0.16)' : 'rgba(255,255,255,0.05)';
    rr(ctx, f.x + 14, y, f.w - 28, rowH - 5, 6); ctx.fill();
    text(ctx, r.name, f.x + 24, y + 15, 13, ok ? '#e8f2da' : '#b9b2a0', 'left', '600');
    const outs = Object.entries(r.outputs).map(([id, n]) => `${ITEMS[id].name} x${n}`).join(', ');
    text(ctx, `→ ${outs}`, f.x + 210, y + 15, 11.5, '#cfc9ba');
    const need = `${costText(r.inputs)}${r.station ? `  •  needs ${r.station}` : ''}`;
    text(ctx, need, f.x + f.w - 24, y + 15, 11, stationOk ? '#8f897c' : '#c96a5a', 'right');
    if (ok) game.clicks.push({ x: f.x + 14, y, w: f.w - 28, h: rowH - 5, action: 'craft', data: r.id });
  });
}

function drawBuild(ctx, game, w, h) {
  const f = panelFrame(ctx, w, h, 'Building — pick a structure, then click the ground near you');
  closeButton(ctx, game, f);
  const kinds = Object.keys(BUILDINGS);
  const cellW = (f.w - 28) / 2;
  kinds.forEach((kind, i) => {
    const def = BUILDINGS[kind];
    const cx = f.x + 14 + (i % 2) * cellW;
    const cy = f.y + 50 + Math.floor(i / 2) * 58;
    const has = game.hasItems(def.cost);
    ctx.fillStyle = has ? 'rgba(111,174,78,0.14)' : 'rgba(255,255,255,0.05)';
    rr(ctx, cx, cy, cellW - 10, 50, 7); ctx.fill();
    text(ctx, def.name, cx + 10, cy + 14, 13, has ? '#e8f2da' : '#b9b2a0', 'left', '700');
    text(ctx, def.blurb, cx + 10, cy + 31, 10.5, '#a49d8c');
    text(ctx, costText(def.cost), cx + 10, cy + 44, 10.5, '#8f897c');
    if (has) game.clicks.push({ x: cx, y: cy, w: cellW - 10, h: 50, action: 'buildPick', data: kind });
  });
}

function drawCodex(ctx, game, w, h) {
  const entries = codexEntries();
  const f = panelFrame(ctx, w, h, `Codex — ${game.discovered.size} of ${entries.length} discovered`);
  closeButton(ctx, game, f);
  const listW = 240;
  const rowH = 21;
  const perPage = Math.floor((f.h - 66) / rowH);
  entries.slice(0, perPage).forEach((e, i) => {
    const y = f.y + 52 + i * rowH;
    const found = game.discovered.has(e.key);
    const sel = game.codexSel === i;
    if (sel) { ctx.fillStyle = 'rgba(245,185,60,0.18)'; rr(ctx, f.x + 12, y - 9, listW, rowH, 4); ctx.fill(); }
    text(ctx, found ? e.name : '? ? ?', f.x + 20, y + 1, 12, found ? '#e8e4da' : '#6d675c');
    game.clicks.push({ x: f.x + 12, y, w: listW, h: rowH, action: 'codexPick', data: i });
  });
  const sel = entries[clamp(game.codexSel, 0, entries.length - 1)];
  const dx = f.x + listW + 36;
  if (sel && game.discovered.has(sel.key)) {
    text(ctx, sel.name, dx, f.y + 66, 19, '#f5b93c', 'left', '700');
    text(ctx, sel.kind, dx, f.y + 90, 12, '#b9b2a0');
    wrapText(ctx, sel.text, dx, f.y + 122, f.x + f.w - dx - 22, 14, '#e8e4da', 21);
  } else if (sel) {
    text(ctx, 'Undiscovered', dx, f.y + 66, 17, '#8f897c', 'left', '700');
    wrapText(ctx, 'Walk the valley, gather, build and watch the wildlife. What you meet is written here.', dx, f.y + 100, f.x + f.w - dx - 22, 13.5, '#b9b2a0', 20);
  }
  const ach = [...game.achievementsDone];
  text(ctx, `Achievements: ${ach.length} of 20`, dx, f.y + f.h - 44, 12.5, '#b9b2a0');
}

function wrapText(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.font = `${size}px ${FONT}`;
  const words = str.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > maxW && line) {
      text(ctx, line, x, yy, size, color);
      line = word;
      yy += lineH;
    } else line = testLine;
  }
  if (line) text(ctx, line, x, yy, size, color);
}

// ------------------------------------------------------------------ screens
function drawTitle(ctx, game, w, h) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#1c2a1e');
  grad.addColorStop(0.6, '#24351f');
  grad.addColorStop(1, '#10150f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // ember particles
  for (let i = 0; i < 40; i += 1) {
    const px = hash2(i, 7, 1) * w;
    const py = hash2(i, 3, 2) * h;
    ctx.fillStyle = `rgba(232,106,44,${0.25 + hash2(i, 5, 3) * 0.4})`;
    ctx.beginPath(); ctx.arc(px, py, 1.6 + hash2(i, 9, 4) * 2, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, 'LAST EMBER', w / 2, h * 0.26, 64, '#f5b93c', 'center', '800');
  text(ctx, '15 Days in the Wildwood', w / 2, h * 0.26 + 52, 22, '#e8e4da', 'center', '300');
  wrapText(ctx, 'Your plane went down in a valley no map admits to. The rescue plane crosses at dawn on day 16 — if you are alive to wave at it. Gather, craft, build, hunt, and mind the cold: the valley keeps what it catches.', w / 2 - 300, h * 0.26 + 100, 600, 14.5, '#cfc9ba', 22);
  const bw = 250;
  const bx = w / 2 - bw / 2;
  let by = h * 0.58;
  const button = (label, action, primary) => {
    ctx.fillStyle = primary ? '#c2571f' : 'rgba(255,255,255,0.1)';
    rr(ctx, bx, by, bw, 46, 9); ctx.fill();
    text(ctx, label, w / 2, by + 24, 16, '#fff', 'center', '700');
    game.clicks.push({ x: bx, y: by, w: bw, h: 46, action });
    by += 58;
  };
  if (game.savedExists) button('Continue the Run', 'continueGame', true);
  button(game.savedExists ? 'New Run (fresh valley)' : 'Begin — Day 1', 'newGame', !game.savedExists);
  text(ctx, 'WASD move • E gather • Space attack • F use item • C craft • B build • I bag • M codex • P pause', w / 2, by + 16, 12.5, '#8f897c', 'center');
  text(ctx, 'A new seed every run: the valley below is procedural, the winter is not negotiable.', w / 2, by + 40, 12, '#6d675c', 'center');
}

function drawOver(ctx, game, w, h) {
  ctx.fillStyle = game.won ? 'rgba(20,34,18,0.92)' : 'rgba(24,12,12,0.92)';
  ctx.fillRect(0, 0, w, h);
  const s = game.stats;
  if (game.won) {
    text(ctx, 'RESCUED AT DAWN', w / 2, h * 0.22, 46, '#f5b93c', 'center', '800');
    text(ctx, 'The plane banks low over the valley. You are going home, thinner and wiser.', w / 2, h * 0.22 + 44, 15, '#e8e4da', 'center');
  } else {
    text(ctx, 'THE EMBER GOES OUT', w / 2, h * 0.22, 42, '#c23b4e', 'center', '800');
    text(ctx, game.deathCause, w / 2, h * 0.22 + 42, 17, '#e8e4da', 'center', '600');
    text(ctx, `Survived ${game.day - 1} full days — fell on day ${game.day} of ${TOTAL_DAYS}.`, w / 2, h * 0.22 + 68, 13.5, '#b9b2a0', 'center');
  }
  const rows = [
    ['Days reached', s.daysReached], ['Things gathered', s.gathered], ['Items crafted', s.crafted],
    ['Structures built', s.built], ['Animals hunted', s.kills], ['Meals eaten', s.mealsEaten],
    ['Valley explored', `${s.revealPct}%`], ['Codex entries', `${s.codexCount} / 46`],
    ['Achievements', `${game.achievementsDone.size} / 20`], ['Perfect goal days', s.fullGoalDays],
  ];
  rows.forEach(([label, val], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = w / 2 - 260 + col * 280;
    const y = h * 0.42 + row * 30;
    text(ctx, label, x, y, 13.5, '#b9b2a0');
    text(ctx, `${val}`, x + 220, y, 14.5, '#f0ead8', 'right', '700');
  });
  const bw = 240;
  const bx = w / 2 - bw / 2;
  const by = h * 0.42 + 170;
  ctx.fillStyle = '#c2571f';
  rr(ctx, bx, by, bw, 46, 9); ctx.fill();
  text(ctx, 'Survive Again', w / 2, by + 24, 16, '#fff', 'center', '700');
  game.clicks.push({ x: bx, y: by, w: bw, h: 46, action: 'restart' });
}

function drawPause(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(8,9,12,0.6)';
  ctx.fillRect(0, 0, w, h);
  text(ctx, 'PAUSED', w / 2, h * 0.34, 34, '#f0ead8', 'center', '800');
  const bw = 240;
  const bx = w / 2 - bw / 2;
  let by = h * 0.42;
  for (const [label, action] of [['Keep Surviving', 'resume'], ['Save & Title Screen', 'saveAndTitle']]) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    rr(ctx, bx, by, bw, 44, 9); ctx.fill();
    text(ctx, label, w / 2, by + 23, 15, '#fff', 'center', '600');
    game.clicks.push({ x: bx, y: by, w: bw, h: 44, action });
    by += 56;
  }
  text(ctx, 'Progress also saves itself at every dawn.', w / 2, by + 10, 12, '#8f897c', 'center');
}

// ------------------------------------------------------------------ main draw
export function drawGame(ctx, game, view) {
  const { w, h } = view;
  const t = view.t ?? 0;
  game.clicks = [];
  ctx.clearRect(0, 0, w, h);

  if (game.screen === 'title') { drawTitle(ctx, game, w, h); return; }
  if (game.screen === 'over') { drawOver(ctx, game, w, h); return; }

  const camX = clamp(game.camera.x - w / 2, 0, Math.max(0, WORLD_W * TILE - w));
  const camY = clamp(game.camera.y - h / 2, 0, Math.max(0, WORLD_H * TILE - h));
  game.viewCam = { x: camX, y: camY };
  const seasonIdx = seasonOf(game.day).index;
  const winterFrost = seasonIdx === 3 ? 0.35 : 0;

  // Tiles.
  const tx0 = Math.max(0, Math.floor(camX / TILE));
  const ty0 = Math.max(0, Math.floor(camY / TILE));
  const tx1 = Math.min(WORLD_W - 1, Math.ceil((camX + w) / TILE));
  const ty1 = Math.min(WORLD_H - 1, Math.ceil((camY + h) / TILE));
  for (let ty = ty0; ty <= ty1; ty += 1) {
    for (let tx = tx0; tx <= tx1; tx += 1) {
      const terrain = game.world.tiles[ty * WORLD_W + tx];
      ctx.fillStyle = terrainColor(terrain, tx, ty, seasonIdx);
      ctx.fillRect(tx * TILE - camX, ty * TILE - camY, TILE + 1, TILE + 1);
      if (winterFrost && terrain !== TERRAIN.SNOW && terrain !== TERRAIN.WATER) {
        ctx.fillStyle = `rgba(230,238,244,${winterFrost})`;
        ctx.fillRect(tx * TILE - camX, ty * TILE - camY, TILE + 1, TILE + 1);
      }
      // speckle detail
      const hv = hash2(tx, ty, 21);
      if (hv > 0.72 && terrain !== TERRAIN.WATER) {
        ctx.fillStyle = 'rgba(0,0,0,0.10)';
        ctx.fillRect(tx * TILE - camX + hv * 20, ty * TILE - camY + hv * 14, 3, 3);
      }
    }
  }

  const toScreen = (x, y) => [x - camX, y - camY];
  // Entities in view, back to front.
  const visible = [];
  for (const n of game.nodes) {
    const [sx, sy] = toScreen(n.x, n.y);
    if (sx > -40 && sy > -40 && sx < w + 40 && sy < h + 40) visible.push({ y: n.y, draw: () => drawNode(ctx, { ...n, x: sx, y: sy }, t) });
  }
  for (const b of game.buildings) {
    const [sx, sy] = toScreen(b.x, b.y);
    if (sx > -50 && sy > -50 && sx < w + 50 && sy < h + 50) visible.push({ y: b.y, draw: () => drawBuilding(ctx, { ...b, x: sx, y: sy }, t) });
  }
  for (const a of game.animals) {
    const [sx, sy] = toScreen(a.x, a.y);
    if (sx > -40 && sy > -40 && sx < w + 40 && sy < h + 40) visible.push({ y: a.y, draw: () => drawAnimal(ctx, { ...a, x: sx, y: sy }, t) });
  }
  visible.sort((m, n) => m.y - n.y);
  for (const v of visible) v.draw();
  {
    const [sx, sy] = toScreen(game.player.x, game.player.y);
    drawPlayer(ctx, { ...game.player, x: sx, y: sy }, t);
  }

  // Placement ghost.
  if (game.placing) {
    const tx = Math.floor(game.pointer.wx / TILE);
    const ty = Math.floor(game.pointer.wy / TILE);
    const problem = game.canBuildAt(game.placing, tx, ty);
    const inRange = Math.hypot(game.pointer.wx - game.player.x, game.pointer.wy - game.player.y) < 170;
    ctx.fillStyle = problem || !inRange ? 'rgba(194,59,78,0.4)' : 'rgba(111,174,78,0.45)';
    ctx.fillRect(tx * TILE - camX, ty * TILE - camY, TILE, TILE);
    ctx.strokeStyle = '#fff';
    ctx.strokeRect(tx * TILE - camX + 0.5, ty * TILE - camY + 0.5, TILE - 1, TILE - 1);
    text(ctx, `Placing: ${BUILDINGS[game.placing].name} — click to build, Esc to cancel`, w / 2, h - 92, 13, '#ffe9a8', 'center', '600');
  }

  // Interact prompt.
  if (game.panel === 'none' && !game.placing) {
    const b = game.nearestBuilding();
    const n = game.nearestNode();
    let prompt = null;
    if (b && BUILDINGS[b.kind].sleep) prompt = `[E] Sleep in the ${BUILDINGS[b.kind].name}`;
    else if (b && b.store > 0) prompt = `[E] Collect from ${BUILDINGS[b.kind].name}`;
    else if (n) prompt = `[E] Gather: ${NODE_TYPES[n.type].name}`;
    if (prompt) {
      const [sx, sy] = toScreen(game.player.x, game.player.y);
      ctx.fillStyle = 'rgba(12,14,18,0.7)';
      const pw = ctx.measureText(prompt).width + 20;
      rr(ctx, sx - pw / 2, sy - 46, pw, 22, 6); ctx.fill();
      text(ctx, prompt, sx, sy - 34, 12, '#f0ead8', 'center', '600');
    }
  }

  drawNightAndWeather(ctx, game, w, h, t, camX, camY);

  // HUD.
  drawBars(ctx, game, 14, 14);
  drawTopCenter(ctx, game, w);
  const goalsBottom = drawGoals(ctx, game, w - 242, 12);
  drawMinimap(ctx, game, w - 150, goalsBottom + 8, 138);
  drawHotbar(ctx, game, w, h);
  drawButtons(ctx, game, w, h);
  text(ctx, 'WASD move • E gather • Space attack • F use • C craft • B build • M codex', 14, h - 18, 11, 'rgba(232,228,218,0.75)');

  if (game.messageT > 0) {
    ctx.fillStyle = 'rgba(12,14,18,0.72)';
    const mw = ctx.measureText(game.message).width + 26;
    rr(ctx, w / 2 - mw / 2, h - 108, mw, 26, 7); ctx.fill();
    text(ctx, game.message, w / 2, h - 94, 13, '#ffe9a8', 'center', '600');
  }
  // Toasts.
  game.toasts.forEach((toast, i) => {
    const y = 64 + i * 44;
    const alpha = toast.t > 3.6 ? clamp((4.5 - toast.t) / 0.9, 0, 1) : 1;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(20,22,16,0.85)';
    const tw = Math.max(ctx.measureText(toast.title).width, ctx.measureText(toast.sub).width) + 30;
    rr(ctx, w / 2 - tw / 2, y, tw, 38, 8); ctx.fill();
    text(ctx, toast.title, w / 2, y + 14, 13, '#f5b93c', 'center', '700');
    if (toast.sub) text(ctx, toast.sub, w / 2, y + 29, 11, '#cfc9ba', 'center');
    ctx.globalAlpha = 1;
  });

  if (game.hurtFlash > 0) {
    ctx.fillStyle = `rgba(160,20,30,${game.hurtFlash * 0.28})`;
    ctx.fillRect(0, 0, w, h);
  }
  if (game.lightningFlash > 0) {
    ctx.fillStyle = `rgba(240,244,255,${game.lightningFlash * 0.45})`;
    ctx.fillRect(0, 0, w, h);
  }

  if (game.panel === 'inventory') drawInventory(ctx, game, w, h);
  else if (game.panel === 'craft') drawCraft(ctx, game, w, h);
  else if (game.panel === 'build') drawBuild(ctx, game, w, h);
  else if (game.panel === 'codex') drawCodex(ctx, game, w, h);
  if (game.paused) drawPause(ctx, game, w, h);
}

function drawNightAndWeather(ctx, game, w, h, t, camX, camY) {
  const dark = darknessOf(game.hour);
  const wNow = game.weather();
  if (dark > 0.02) {
    if (!darkCanvas) darkCanvas = document.createElement('canvas');
    if (darkCanvas.width !== w || darkCanvas.height !== h) { darkCanvas.width = w; darkCanvas.height = h; }
    const dctx = darkCanvas.getContext('2d');
    dctx.clearRect(0, 0, w, h);
    dctx.fillStyle = `rgba(7,10,28,${dark})`;
    dctx.fillRect(0, 0, w, h);
    dctx.globalCompositeOperation = 'destination-out';
    const punch = (x, y, r, strength) => {
      const g = dctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g;
      dctx.beginPath(); dctx.arc(x, y, r, 0, Math.PI * 2); dctx.fill();
    };
    punch(game.player.x - camX, game.player.y - camY, 46, 0.55);
    if (game.inv('torch') > 0) punch(game.player.x - camX, game.player.y - camY, 128, 0.85);
    for (const b of game.buildings) {
      const def = BUILDINGS[b.kind];
      if (def.light) {
        const flicker = 1 + Math.sin(t * 9 + b.tx * 3) * 0.07;
        punch(b.x - camX, b.y - camY, def.light * flicker, 0.92);
      }
    }
    dctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(darkCanvas, 0, 0);
    // Warm tint inside the light.
    ctx.globalCompositeOperation = 'lighter';
    for (const b of game.buildings) {
      const def = BUILDINGS[b.kind];
      if (def.light) {
        const g = ctx.createRadialGradient(b.x - camX, b.y - camY, 0, b.x - camX, b.y - camY, def.light * 0.7);
        g.addColorStop(0, 'rgba(255,150,50,0.13)');
        g.addColorStop(1, 'rgba(255,150,50,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(b.x - camX, b.y - camY, def.light * 0.7, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // Precipitation and fog, screen-space and time-driven (deterministic per frame index).
  const frame = Math.floor(t * 30);
  if (wNow.wet > 0 && !wNow.snowing) {
    ctx.strokeStyle = 'rgba(180,205,235,0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const drops = wNow.name === 'Storm' ? 130 : 70;
    for (let i = 0; i < drops; i += 1) {
      const x = (hash2(i, frame % 7, 5) * (w + 80) + frame * 3) % (w + 40) - 20;
      const y = (hash2(i, 2, 6) * h + frame * 22) % (h + 30) - 15;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y + 11);
    }
    ctx.stroke();
  }
  if (wNow.snowing) {
    ctx.fillStyle = 'rgba(240,246,252,0.85)';
    const flakes = wNow.name === 'Blizzard' ? 150 : 70;
    for (let i = 0; i < flakes; i += 1) {
      const x = (hash2(i, 4, 7) * w + t * (14 + (i % 5) * 6)) % (w + 10);
      const y = (hash2(i, 8, 8) * h + t * (22 + (i % 4) * 9)) % (h + 10);
      ctx.beginPath(); ctx.arc(x, y, 1.4 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (wNow.name === 'Fog') {
    ctx.fillStyle = 'rgba(220,224,228,0.16)';
    for (let i = 0; i < 7; i += 1) {
      const x = ((hash2(i, 1, 9) * 1.4 - 0.2) * w + t * 8 * (i % 2 ? 1 : -1) + w * 2) % (w * 1.4) - w * 0.2;
      const y = hash2(i, 6, 10) * h;
      ctx.beginPath(); ctx.ellipse(x, y, 190, 46, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}
