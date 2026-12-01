// Input: mouse clicks on beds, panels and the hotbar; keyboard tool picks,
// seed cycling and WASD walking. Every action routes through the world rules
// so the gardener walks over and plays the tool animation.

import { TOOLS, applyTool, endDay, sellBasket, buySeed, burst, toast } from './world.js';
import { CROPS } from './crops.js';
import { buyUpgrade } from './economy.js';
import { deliverQuest } from './quests.js';
import { hitTest, bedRect } from './layout.js';
import { playPlant, playWater, playHarvest, playSell, playTill, playError, playFestival } from './audio.js';

const TOOL_SOUNDS = { hoe: playTill, can: playWater, seed: playPlant, feed: playPlant, hand: playHarvest, shoo: playTill };

export function useToolOnBed(state, bedIndex) {
  const rect = bedRect(bedIndex);
  state.gardener.tx = rect.cx;
  state.gardener.ty = rect.y + rect.h + 16;
  state.gardener.action = state.tool;
  state.gardener.actionT = 0;
  const message = applyTool(state, bedIndex);
  if (message) {
    toast(state, message, 3.6);
    const failed = /first|already|No |Not |Too |Nothing|empty/.test(message);
    if (failed) playError(); else (TOOL_SOUNDS[state.tool] ?? playPlant)();
    if (!failed) {
      const kind = state.tool === 'can' ? 'water' : state.tool === 'hand' ? 'sparkle' : 'leaf';
      burst(state, rect.cx, rect.cy - 8, kind, 16);
      advanceTutorial(state);
    }
  }
  return message;
}

function advanceTutorial(state) {
  if (state.tutorialStep === 0 && state.tool === 'hoe') state.tutorialStep = 1;
  else if (state.tutorialStep === 1 && state.tool === 'seed') state.tutorialStep = 2;
  else if (state.tutorialStep === 2 && state.tool === 'can') state.tutorialStep = 3;
  else if (state.tutorialStep === 3 && state.tool === 'hand') state.tutorialStep = 4;
}

export function nearestBed(state) {
  let best = 0; let bestDist = Infinity;
  state.beds.forEach((bed, i) => {
    const r = bedRect(i);
    const d = Math.hypot(r.cx - state.gardener.x, r.cy - state.gardener.y);
    if (d < bestDist) { bestDist = d; best = i; }
  });
  return best;
}

export function handleClick(state, ui, px, py) {
  if (ui.help) { ui.help = false; return; }
  if (state.festival) { state.festival = null; return; }
  const hit = hitTest(px, py);
  if (!hit) {
    state.gardener.tx = Math.max(230, Math.min(1050, px));
    state.gardener.ty = Math.max(120, Math.min(590, py));
    return;
  }
  if (hit.kind === 'bed') useToolOnBed(state, hit.index);
  else if (hit.kind === 'tool') { state.tool = hit.tool; playTill(); }
  else if (hit.kind === 'selectSeed') { state.selectedSeed = hit.cropId; state.tool = 'seed'; playPlant(); }
  else if (hit.kind === 'buySeed') { const m = buySeed(state, hit.cropId); if (m) toast(state, m, 3); playSell(); }
  else if (hit.kind === 'buyUpgrade') { const m = buyUpgrade(state, hit.upgradeId); if (m) toast(state, m, 4); playSell(); }
  else if (hit.kind === 'sell') { const m = sellBasket(state); toast(state, m, 4); playSell(); if (state.tutorialStep === 4) state.tutorialStep = 5; }
  else if (hit.kind === 'deliver') { const m = deliverQuest(state); toast(state, m, 4); playHarvest(); }
  else if (hit.kind === 'sleep') { endDay(state); if (state.festival) playFestival(); }
  else if (hit.kind === 'help') ui.help = true;
}

export function handleKey(state, ui, key) {
  const lower = key.toLowerCase();
  const tool = TOOLS.find((t) => t.key === lower);
  if (tool) { state.tool = tool.id; return; }
  if (lower === ' ') { useToolOnBed(state, nearestBed(state)); return; }
  if (lower === 'q') {
    const i = CROPS.findIndex((c) => c.id === state.selectedSeed);
    state.selectedSeed = CROPS[(i + 1) % CROPS.length].id;
    state.tool = 'seed';
    toast(state, `Seed selected: ${CROPS[(i + 1) % CROPS.length].name}`, 2);
    return;
  }
  if (lower === 'h') ui.help = !ui.help;
  if (lower === 'enter') { endDay(state); if (state.festival) playFestival(); }
}

const MOVE_KEYS = { w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] };

export function applyMovement(state, keysDown, dt) {
  let dx = 0; let dy = 0;
  for (const key of keysDown) {
    const move = MOVE_KEYS[key];
    if (move) { dx += move[0]; dy += move[1]; }
  }
  if (dx === 0 && dy === 0) return;
  const len = Math.hypot(dx, dy);
  state.gardener.tx = Math.max(230, Math.min(1050, state.gardener.x + (dx / len) * 240 * dt * 4));
  state.gardener.ty = Math.max(120, Math.min(600, state.gardener.y + (dy / len) * 240 * dt * 4));
}
