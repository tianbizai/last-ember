// Keyboard and pointer input. Held keys steer; one-shot presses (interact, attack, panels,
// quick-use) are queued as action flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice.

export const ACT_INTERACT = 1;
export const ACT_ATTACK = 2;
export const ACT_INVENTORY = 4;
export const ACT_CRAFT = 8;
export const ACT_BUILD = 16;
export const ACT_CODEX = 32;
export const ACT_ACHIEVE = 64;
export const ACT_HELP = 128;
export const ACT_CLOSE = 256;

const HELD = {
  left: new Set(['ArrowLeft', 'KeyA']),
  right: new Set(['ArrowRight', 'KeyD']),
  up: new Set(['ArrowUp', 'KeyW']),
  down: new Set(['ArrowDown', 'KeyS']),
  sprint: new Set(['ShiftLeft', 'ShiftRight']),
};
const PRESS = new Map([
  ['KeyE', ACT_INTERACT], ['KeyF', ACT_ATTACK],
  ['KeyI', ACT_INVENTORY], ['KeyC', ACT_CRAFT], ['KeyB', ACT_BUILD],
  ['KeyX', ACT_CODEX], ['KeyT', ACT_ACHIEVE], ['KeyH', ACT_HELP],
  ['Escape', ACT_CLOSE],
]);

export function createInput() {
  const held = { left: false, right: false, up: false, down: false, sprint: false };
  let actions = 0;
  let quickUse = 0; // 1..6 hotbar slot pressed, 0 = none
  const mouse = { x: 0, y: 0, clicked: false, tx: 0, ty: 0 };

  window.addEventListener('keydown', (event) => {
    let used = false;
    for (const [name, codes] of Object.entries(HELD)) {
      if (codes.has(event.code)) { held[name] = true; used = true; }
    }
    if (PRESS.has(event.code)) {
      if (!event.repeat) actions |= PRESS.get(event.code);
      used = true;
    }
    if (/^Digit[1-6]$/.test(event.code)) {
      if (!event.repeat) quickUse = Number(event.code.slice(5));
      used = true;
    }
    if (used && !event.ctrlKey && !event.metaKey) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    for (const [name, codes] of Object.entries(HELD)) {
      if (codes.has(event.code)) held[name] = false;
    }
  });
  window.addEventListener('blur', () => {
    for (const name of Object.keys(held)) held[name] = false;
  });

  return {
    held,
    mouse,
    direction() {
      return {
        x: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        y: (held.down ? 1 : 0) - (held.up ? 1 : 0),
      };
    },
    takeActions() { const a = actions; actions = 0; return a; },
    takeQuickUse() { const q = quickUse; quickUse = 0; return q; },
    bindCanvas(canvas, toTile) {
      canvas.addEventListener('pointermove', (event) => {
        const rect = canvas.getBoundingClientRect();
        mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
        mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
        const t = toTile(mouse.x, mouse.y);
        mouse.tx = t.x; mouse.ty = t.y;
      });
      canvas.addEventListener('pointerdown', (event) => {
        const rect = canvas.getBoundingClientRect();
        mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
        mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
        const t = toTile(mouse.x, mouse.y);
        mouse.tx = t.x; mouse.ty = t.y;
        mouse.clicked = true;
      });
    },
    takeClick() { const c = mouse.clicked; mouse.clicked = false; return c; },
  };
}
