// Keyboard and mouse input: a held-keys set, edge-triggered presses, and canvas clicks with
// their world position resolved by the renderer's camera. main.js polls this each frame.

export const input = {
  keys: new Set(),
  pressed: new Set(), // keys that went down since the last frame
  mouse: { x: 0, y: 0, down: false, clicked: false, rightClicked: false },
  anyGesture: false,
};

const GAME_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyE', 'KeyF', 'KeyB', 'KeyC', 'KeyI', 'KeyM', 'KeyP', 'Space', 'Tab', 'Escape',
  'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8',
]);

export function bindInput(canvas) {
  window.addEventListener('keydown', (ev) => {
    if (GAME_KEYS.has(ev.code)) ev.preventDefault();
    if (!ev.repeat) input.pressed.add(ev.code);
    input.keys.add(ev.code);
    input.anyGesture = true;
  });
  window.addEventListener('keyup', (ev) => input.keys.delete(ev.code));
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (ev) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ev.clientX - rect.left;
    input.mouse.y = ev.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (ev) => {
    input.anyGesture = true;
    input.mouse.down = true;
    if (ev.button === 0) input.mouse.clicked = true;
    if (ev.button === 2) input.mouse.rightClicked = true;
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
}

/** Call at the end of each frame: clears the edge-triggered sets. */
export function endFrameInput() {
  input.pressed.clear();
  input.mouse.clicked = false;
  input.mouse.rightClicked = false;
}

export const pressed = (code) => input.pressed.has(code);
export const held = (code) => input.keys.has(code);

/** The movement vector from WASD/arrows, normalised; {x:0,y:0} when idle. */
export function moveVector() {
  let x = 0;
  let y = 0;
  if (held('KeyA') || held('ArrowLeft')) x -= 1;
  if (held('KeyD') || held('ArrowRight')) x += 1;
  if (held('KeyW') || held('ArrowUp')) y -= 1;
  if (held('KeyS') || held('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const inv = 1 / Math.SQRT2;
    x *= inv;
    y *= inv;
  }
  return { x, y };
}
