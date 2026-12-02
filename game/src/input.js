// Keyboard and mouse sampling: movement keys, mouse aim in field coords, one-shot actions.
import { FIELD, fitField } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DASH = 4;
export const ACTION_PULSE = 8;
export const ACTION_MUTE = 16;
export const ACTION_RESTART = 32;

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let mouseX = FIELD.width / 2;
  let mouseY = FIELD.height / 2 - 160;
  let mouseDown = false;
  let pending = 0;

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const fit = fitField(rect.width, rect.height);
    return {
      x: (clientX - rect.left - fit.offsetX) / fit.scale,
      y: (clientY - rect.top - fit.offsetY) / fit.scale,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') pending |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') pending |= ACTION_PAUSE;
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') pending |= ACTION_DASH;
    if (event.code === 'KeyE') pending |= ACTION_PULSE;
    if (event.code === 'KeyM') pending |= ACTION_MUTE;
    if (event.code === 'KeyR') pending |= ACTION_RESTART;
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousemove', (event) => {
    const point = toField(event.clientX, event.clientY);
    mouseX = point.x;
    mouseY = point.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = toField(event.clientX, event.clientY);
    mouseX = point.x;
    mouseY = point.y;
    if (event.button === 0) { mouseDown = true; pending |= ACTION_CONFIRM; }
    if (event.button === 2) pending |= ACTION_PULSE;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function direction() {
    let x = 0;
    let y = 0;
    for (const code of held) {
      const step = MOVE_KEYS[code];
      if (step) { x += step[0]; y += step[1]; }
    }
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  function aimPoint() {
    return { x: mouseX, y: mouseY };
  }

  function firing() {
    return mouseDown || held.has('Space');
  }

  function frame() {
    const dir = direction();
    const actions = pending;
    return {
      moveX: dir.x,
      moveY: dir.y,
      aimX: mouseX,
      aimY: mouseY,
      firing: firing(),
      dash: (actions & ACTION_DASH) !== 0,
      pulse: (actions & ACTION_PULSE) !== 0,
    };
  }

  function takeActions() {
    const actions = pending;
    pending = 0;
    return actions;
  }

  return { direction, aimPoint, firing, frame, takeActions };
}

export function idleFrame() {
  return { moveX: 0, moveY: 0, aimX: FIELD.width / 2, aimY: 120, firing: false, dash: false, pulse: false };
}
