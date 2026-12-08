// Neon Cup Soccer — keyboard + mouse input.
// Movement is WASD or arrows; mouse aims; click or Space shoots;
// Shift or J passes; Enter starts; R restarts from full time.
// Presses are consumed once per frame so a held key fires a single action.

import { W, H } from './config.js';

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: W / 2, y: H / 2, down: false, clicked: false };

  function toLogical(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const p = toLogical(e);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toLogical(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  return {
    mouse,
    // Normalised movement vector from the held movement keys.
    moveVec() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const d = MOVE_KEYS[code];
        if (d) { x += d[0]; y += d[1]; }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    held(code) { return keys.has(code); },
    // True once, on the frame the key went down.
    wasPressed(code) { return pressed.has(code); },
    shootPressed() {
      return pressed.has('Space') || mouse.clicked;
    },
    passPressed() {
      return pressed.has('ShiftLeft') || pressed.has('ShiftRight') || pressed.has('KeyJ');
    },
    startPressed() { return pressed.has('Enter'); },
    restartPressed() { return pressed.has('KeyR'); },
    // Call at the end of each frame: a press counts for exactly one frame.
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
