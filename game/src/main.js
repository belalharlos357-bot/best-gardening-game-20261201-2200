// Moonpetal Terraces — entry point. Wires the canvas, the fixed-step game
// loop, mouse and keyboard input, autosave, and the ?shot= screenshot scenes.

import { VIEW_W, VIEW_H, hitTest } from './layout.js';
import { freshState, stepWorld } from './world.js';
import { render } from './render.js';
import { handleClick, handleKey, applyMovement } from './input.js';
import { saveGame, loadGame } from './save.js';
import { stageShot } from './shots.js';
import { playChirp } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;

let state;
let shotLabel = null;
const ui = { hoverBed: -1, help: false, shotLabel: null };

if (shotName) {
  const staged = stageShot(shotName, seed);
  state = staged.state;
  shotLabel = staged.label;
  ui.shotLabel = shotLabel;
  render(ctx, state, ui);
  // Expose the staged state for automated verification.
  window.__moonpetal = { state, shot: shotName };
} else {
  state = freshState(seed);
  loadGame(state);
  window.__moonpetal = { state };
  const status = document.getElementById('status');
  status.textContent = 'Moonpetal Terraces loaded. Till a bed to begin.';

  const keysDown = new Set();
  let lastSave = 0;
  let lastChirp = 0;
  let last = performance.now();

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = toGameCoords(event);
    const hit = hitTest(x, y);
    ui.hoverBed = hit && hit.kind === 'bed' ? hit.index : -1;
    canvas.style.cursor = hit ? 'pointer' : 'default';
  });
  canvas.addEventListener('pointerdown', (event) => {
    const { x, y } = toGameCoords(event);
    handleClick(state, ui, x, y);
    saveGame(state);
  });
  window.addEventListener('keydown', (event) => {
    keysDown.add(event.key.toLowerCase());
    if (event.key === ' ') event.preventDefault();
    handleKey(state, ui, event.key);
  });
  window.addEventListener('keyup', (event) => keysDown.delete(event.key.toLowerCase()));

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    applyMovement(state, keysDown, dt);
    stepWorld(state, dt);
    render(ctx, state, ui);
    if (now - lastSave > 4000) { saveGame(state); lastSave = now; }
    if (state.weather === 'sun' && now - lastChirp > 9000) { playChirp(); lastChirp = now; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
