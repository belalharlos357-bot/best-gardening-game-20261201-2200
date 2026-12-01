// Screen layout for the 1280x720 canvas: where the terraces, beds, panels,
// hotbar and buttons live. Render draws from these numbers and input hit-tests
// against the same numbers, so what you see is exactly what you can click.

import { COLS, ROWS } from './world.js';
import { CROPS } from './crops.js';
import { UPGRADES } from './economy.js';
import { TOOLS } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const GARDEN = { x: 216, y: 84, w: 848, h: 512 };
export const BED_W = 178;
export const BED_H = 128;
export const BED_GAP_X = 26;
export const BED_GAP_Y = 34;

export function bedRect(index) {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  const totalW = COLS * BED_W + (COLS - 1) * BED_GAP_X;
  const x = GARDEN.x + (GARDEN.w - totalW) / 2 + col * (BED_W + BED_GAP_X);
  const y = GARDEN.y + 58 + row * (BED_H + BED_GAP_Y);
  return { x, y, w: BED_W, h: BED_H, cx: x + BED_W / 2, cy: y + BED_H / 2 };
}

export function terraceRect(row) {
  const first = bedRect(row * COLS);
  return { x: GARDEN.x + 18, y: first.y - 16, w: GARDEN.w - 36, h: BED_H + 40 };
}

export const TOPBAR = { x: 0, y: 0, w: VIEW_W, h: 66 };
export const SLEEP_BTN = { x: 1096, y: 12, w: 84, h: 42, label: '🌙 Sleep' };
export const HELP_BTN = { x: 1190, y: 12, w: 78, h: 42, label: '❓ Help' };

export const LEFT_PANEL = { x: 8, y: 74, w: 198, h: 522 };
export const RIGHT_PANEL = { x: 1074, y: 74, w: 198, h: 522 };

export function seasonBoxRect(seasonIndex) {
  return { x: LEFT_PANEL.x + 10, y: LEFT_PANEL.y + 44 + seasonIndex * 66, w: LEFT_PANEL.w - 20, h: 58 };
}

export const QUEST_CARD = { x: LEFT_PANEL.x + 10, y: LEFT_PANEL.y + 322, w: LEFT_PANEL.w - 20, h: 128 };
export const DELIVER_BTN = { x: QUEST_CARD.x + 10, y: QUEST_CARD.y + 88, w: QUEST_CARD.w - 20, h: 30, label: 'Deliver order' };

export function seedRowRect(i) {
  return { x: RIGHT_PANEL.x + 10, y: RIGHT_PANEL.y + 40 + i * 34, w: RIGHT_PANEL.w - 20, h: 30 };
}
export function seedBuyRect(i) {
  const row = seedRowRect(i);
  return { x: row.x + row.w - 52, y: row.y + 3, w: 48, h: 24 };
}

export const BASKET_BOX = { x: RIGHT_PANEL.x + 10, y: RIGHT_PANEL.y + 252, w: RIGHT_PANEL.w - 20, h: 118 };
export const SELL_BTN = { x: BASKET_BOX.x + 8, y: BASKET_BOX.y + 80, w: BASKET_BOX.w - 16, h: 30, label: 'Sell at market' };

export function upgradeRect(i) {
  return { x: RIGHT_PANEL.x + 10, y: RIGHT_PANEL.y + 392 + i * 25, w: RIGHT_PANEL.w - 20, h: 22 };
}

export const HOTBAR = { y: 632, slot: 76, gap: 10 };
export function toolSlotRect(i) {
  const totalW = TOOLS.length * HOTBAR.slot + (TOOLS.length - 1) * HOTBAR.gap;
  const x = (VIEW_W - totalW) / 2 + i * (HOTBAR.slot + HOTBAR.gap);
  return { x, y: HOTBAR.y, w: HOTBAR.slot, h: 72 };
}

export const MARKET_STALL = { x: GARDEN.x + GARDEN.w - 150, y: GARDEN.y + 2, w: 132, h: 48 };
export const POND = { x: GARDEN.x + 16, y: GARDEN.y + 4, w: 120, h: 44 };

export function inside(rect, px, py) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

/** Which clickable thing is at (px, py)? Returns a descriptor or null. */
export function hitTest(px, py) {
  if (inside(SLEEP_BTN, px, py)) return { kind: 'sleep' };
  if (inside(HELP_BTN, px, py)) return { kind: 'help' };
  if (inside(DELIVER_BTN, px, py)) return { kind: 'deliver' };
  if (inside(SELL_BTN, px, py)) return { kind: 'sell' };
  if (inside(MARKET_STALL, px, py)) return { kind: 'sell' };
  for (let i = 0; i < CROPS.length; i += 1) {
    if (inside(seedBuyRect(i), px, py)) return { kind: 'buySeed', cropId: CROPS[i].id };
    if (inside(seedRowRect(i), px, py)) return { kind: 'selectSeed', cropId: CROPS[i].id };
  }
  for (let i = 0; i < UPGRADES.length; i += 1) {
    if (inside(upgradeRect(i), px, py)) return { kind: 'buyUpgrade', upgradeId: UPGRADES[i].id };
  }
  for (let i = 0; i < TOOLS.length; i += 1) {
    if (inside(toolSlotRect(i), px, py)) return { kind: 'tool', tool: TOOLS[i].id };
  }
  for (let i = 0; i < COLS * ROWS; i += 1) {
    if (inside(bedRect(i), px, py)) return { kind: 'bed', index: i };
  }
  return null;
}
