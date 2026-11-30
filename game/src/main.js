// Last Ember — entry point. Boots the Game, wires input and audio, runs the frame loop, and
// honours the ?shot= staging used to render the store screenshots from the live build.

import { Game } from './game.js';
import { drawGame } from './render.js';
import { bindInput, endFrameInput, input, moveVector, pressed } from './input.js';
import { initAudio } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();
bindInput(canvas);

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;
const game = new Game(seed);
const shot = params.get('shot');
if (shot) applyShot(game, shot);
window.__game = game; // smoke tests and curious players can inspect the live state

const wakeAudio = () => initAudio();
window.addEventListener('pointerdown', wakeAudio, { once: false });
window.addEventListener('keydown', wakeAudio, { once: false });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const cam = game.viewCam ?? { x: 0, y: 0 };
  const wx = input.mouse.x + cam.x;
  const wy = input.mouse.y + cam.y;
  game.pointer = { sx: input.mouse.x, sy: input.mouse.y, wx, wy };
  const ctl = {
    move: moveVector(),
    pressed: (code) => pressed(code),
    clicked: input.mouse.clicked,
    sx: input.mouse.x,
    sy: input.mouse.y,
    wx,
    wy,
    mouseWorld: { x: wx, y: wy },
  };
  game.update(dt, ctl);
  drawGame(ctx, game, { w: canvas.width, h: canvas.height, t: now / 1000 });
  endFrameInput();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
