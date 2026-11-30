// Last Ember — boot and the main loop. Input steers the survivor, the engine advances the
// simulation, the renderer paints the world, the UI layer keeps the HUD and panels current.
// ?seed=N fixes the valley; ?shot=cover|camp|storm|winter stages a screenshot scene instead.
import { BUILDINGS, VIEW } from './config.js';
import { Game } from './engine.js';
import { Renderer, drawMinimap } from './render.js';
import { UI } from './ui.js';
import { SoundKit } from './audio.js';
import {
  ACT_ACHIEVE, ACT_ATTACK, ACT_BUILD, ACT_CLOSE, ACT_CODEX, ACT_CRAFT, ACT_HELP,
  ACT_INTERACT, ACT_INVENTORY, createInput,
} from './input.js';
import { clearSave, loadGame, peekSaveDay, saveGame } from './save.js';
import { setupShot } from './shots.js';

const TILE = VIEW.tile;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261130;

const canvas = document.getElementById('game');
const minimap = document.getElementById('minimap');
const sounds = new SoundKit();
const renderer = new Renderer(canvas);
const input = createInput();

let game = new Game(seed);
let playing = false;
let placing = null;
let ended = false;
let saveTimer = 0;
let minimapTimer = 0;
let lastDay = 1;

const ui = new UI(game, {
  useItem: (id) => { sounds.ensure(); game.useItem(id); },
  craft: (id) => { sounds.ensure(); if (!game.craft(id)) sounds.play('error'); },
  startPlace: (id) => { placing = id; document.getElementById('placehint').classList.remove('hidden'); },
});

function camX() { return game.player.x * TILE - VIEW.w / 2; }
function camY() { return game.player.y * TILE - VIEW.h / 2; }
input.bindCanvas(canvas, (mx, my) => ({
  x: Math.floor((mx + camX()) / TILE),
  y: Math.floor((my + camY()) / TILE),
}));

function drainEvents() {
  for (const e of game.drainEvents()) {
    if (e.kind === 'log') ui.log(e.text);
    else if (e.kind === 'toast') ui.toast(e.title, e.sub);
    else if (e.kind === 'sound') sounds.play(e.name);
    else if (e.kind === 'openPanel') ui.open(e.panel);
  }
}

function showChrome() {
  for (const id of ['hud', 'menubar', 'minimap', 'hotbar']) document.getElementById(id).classList.remove('hidden');
  document.getElementById('title').classList.add('hidden');
}

function startGame(fresh) {
  sounds.ensure();
  if (fresh) {
    game = new Game((Math.random() * 4294967296) | 0);
    clearSave();
  }
  ui.setGame(game);
  lastDay = game.day;
  ended = false;
  playing = true;
  showChrome();
  drainEvents();
}

function endGame() {
  ended = true;
  playing = false;
  clearSave();
  ui.showEnd(game);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last ?? now)) / 1000);
  frame.last = now;

  if (playing && !game.over) {
    const actions = input.takeActions();
    const quick = input.takeQuickUse();
    if (quick) ui.quickUse(quick);
    if (actions & ACT_CLOSE) {
      if (placing) { placing = null; document.getElementById('placehint').classList.add('hidden'); }
      else if (ui.isOpen) ui.close();
    }
    if (!ui.isOpen) {
      if (actions & ACT_INTERACT) game.interact();
      if (actions & ACT_ATTACK) game.attackNearest();
    }
    if (actions & ACT_INVENTORY) ui.toggle('inventory');
    if (actions & ACT_CRAFT) ui.toggle('craft');
    if (actions & ACT_BUILD) ui.toggle('build');
    if (actions & ACT_CODEX) ui.toggle('codex');
    if (actions & ACT_ACHIEVE) ui.toggle('achieve');
    if (actions & ACT_HELP) ui.toggle('help');

    if (placing && input.takeClick()) {
      const { tx, ty } = input.mouse;
      if (game.build(placing, tx, ty)) { placing = null; document.getElementById('placehint').classList.add('hidden'); }
      else sounds.play('error');
    }

    if (!ui.isOpen) {
      const dir = input.direction();
      game._moving = dir.x !== 0 || dir.y !== 0;
      if (game._moving) game.movePlayer(dir.x, dir.y, dt, input.held.sprint);
      game.update(dt);
    }
    if (game.day !== lastDay) { lastDay = game.day; saveGame(game); }
    saveTimer -= dt;
    if (saveTimer <= 0) { saveTimer = 20; saveGame(game); }
    if (game.over && !ended) { drainEvents(); endGame(); }
  }

  renderer.draw(game);
  if (placing) drawGhost();
  ui.refresh(dt);
  drainEvents();
  minimapTimer -= dt;
  if (minimapTimer <= 0 && playing) { minimapTimer = 0.3; drawMinimap(minimap, game); }
}

function drawGhost() {
  const ctx = renderer.ctx;
  const def = BUILDINGS.find((b) => b.id === placing);
  const { tx, ty } = input.mouse;
  const sx = tx * TILE - camX(); const sy = ty * TILE - camY();
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = game.canBuildAt(placing, tx, ty) ? 'rgba(143,209,79,0.35)' : 'rgba(255,80,60,0.35)';
  ctx.fillRect(sx, sy, TILE, TILE);
  ctx.font = '34px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(def.icon, sx + TILE / 2, sy + TILE / 2);
  ctx.restore();
}

// ---------------------------------------------------------------- boot
document.getElementById('btn-new').addEventListener('click', () => startGame(true));
document.getElementById('btn-again').addEventListener('click', () => {
  document.getElementById('endscreen').classList.add('hidden');
  startGame(true);
});
const savedDay = peekSaveDay();
if (savedDay) {
  document.getElementById('btn-continue').classList.remove('hidden');
  document.getElementById('cont-day').textContent = savedDay;
  document.getElementById('btn-continue').addEventListener('click', () => {
    const loaded = loadGame();
    if (loaded) { game = loaded; startGame(false); } else startGame(true);
  });
}
window.addEventListener('pointerdown', () => sounds.ensure(), { once: true });

if (shot) {
  const mode = setupShot(game, ui, shot);
  if (mode === 'play') { showChrome(); ui.setGame(game); }
  game.tempC = game.ambientTemp();
  game.drainEvents();
  let frames = 0;
  const paint = () => {
    renderer.draw(game);
    if (frames === 0 && mode === 'play') drawMinimap(minimap, game);
    ui.refresh(0.016);
    frames += 1;
    if (frames < 14) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  requestAnimationFrame(frame);
}
