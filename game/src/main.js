// Sunny Patch boot: canvas, game loop, input wiring, and the ?shot= hook the
// screenshot tool uses. `?shot=start|play|harvest|end&seed=N` stages a real
// game scene and sets window.__shotReady when the first frame is drawn.
import { H, W } from './config.js';
import { newState } from './state.js';
import { render } from './render.js';
import { handleClick, handleKey, handleMove } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);

let state;
if (shot) {
  state = stageShot(shot, Number.isFinite(seed) ? seed : 7);
} else {
  state = newState((Date.now() % 2147483647) || 1);
}
window.__game = { state };

function toCanvas(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * W,
    y: ((e.clientY - rect.top) / rect.height) * H,
  };
}

canvas.addEventListener('pointermove', (e) => {
  const p = toCanvas(e);
  handleMove(state, p.x, p.y);
});
canvas.addEventListener('pointerdown', (e) => {
  const p = toCanvas(e);
  state.mouse.down = true;
  handleClick(state, p.x, p.y);
});
canvas.addEventListener('pointerup', () => { state.mouse.down = false; });
canvas.addEventListener('pointerleave', () => {
  state.mouse.x = -100;
  state.mouse.y = -100;
  state.hoverPlot = null;
});
window.addEventListener('keydown', (e) => {
  if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault();
  handleKey(state, e.key);
});
window.addEventListener('contextmenu', (e) => {
  if (e.target === canvas) e.preventDefault();
});

let last = performance.now();
let firstFrame = true;
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  // Particles fall; toasts expire.
  for (const p of state.particles) {
    p.y += p.vy * (dt / 16);
    p.life -= 1;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.toast && Date.now() > state.toastUntil) state.toast = '';
  render(ctx, state);
  if (firstFrame) {
    firstFrame = false;
    if (shot) window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
