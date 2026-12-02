// Keyboard and pointer input. Held keys give a movement direction; one-shot
// presses (start, pause, tool keys) are queued as bit flags and taken once.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_BUY = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);
const BUY = new Set(['KeyB']);

export function createInput(canvas) {
  let left = false; let right = false; let up = false; let down = false;
  let actions = 0;
  let click = null; // {x, y} in canvas CSS pixels, consumed by the loop
  let hover = { x: -1, y: -1 };
  const seedKeys = new Set();

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (RESTART.has(event.code)) { if (!event.repeat) actions |= ACTION_RESTART; }
    else if (MUTE.has(event.code)) { if (!event.repeat) actions |= ACTION_MUTE; }
    else if (BUY.has(event.code)) { if (!event.repeat) actions |= ACTION_BUY; }
    else if (/^Digit[1-5]$/.test(event.code)) seedKeys.add(event.code);
    else if (event.code === 'KeyZ') seedKeys.add('TOOL_CAN');
    else if (event.code === 'KeyX') seedKeys.add('TOOL_FERTILIZER');
    else if (event.code === 'KeyC') seedKeys.add('TOOL_SHOVEL');
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  window.addEventListener('blur', () => { left = right = up = down = false; });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    hover = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });

  return {
    direction() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    takeActions() { const taken = actions; actions = 0; return taken; },
    takeSeedKeys() { const taken = new Set(seedKeys); seedKeys.clear(); return taken; },
    takeClick() { const c = click; click = null; return c; },
    hover() { return hover; },
  };
}
