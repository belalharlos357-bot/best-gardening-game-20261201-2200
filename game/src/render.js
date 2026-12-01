// Rendering: every pixel is drawn with canvas shapes — terraced beds, crops
// at four growth stages, the gardener with watering can in hand, weather,
// wildlife and the full HUD (season calendar, seed and harvest inventories,
// tool hotbar, quest card). No images, no fonts beyond the system stack.

import { CROPS, CROP_BY_ID, STAGE_RIPE } from './crops.js';
import { SEASONS, seasonOfDay, dayOfSeason, yearOfDay, DAYS_PER_SEASON } from './seasons.js';
import { WEATHER } from './weather.js';
import { TOOLS, bedStage, basketCount, basketTotal, MAX_STAMINA, DAY_SECONDS } from './world.js';
import { UPGRADES } from './economy.js';
import { questReady } from './quests.js';
import {
  VIEW_W, VIEW_H, GARDEN, bedRect, terraceRect, TOPBAR, SLEEP_BTN, HELP_BTN,
  LEFT_PANEL, RIGHT_PANEL, seasonBoxRect, QUEST_CARD, DELIVER_BTN, seedRowRect,
  seedBuyRect, BASKET_BOX, SELL_BTN, upgradeRect, toolSlotRect, MARKET_STALL, POND,
} from './layout.js';

const FONT = '"Segoe UI", "Trebuchet MS", Verdana, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '600') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function panel(ctx, rect, fill = 'rgba(255,250,235,0.94)') {
  ctx.save();
  ctx.shadowColor = 'rgba(40,30,10,0.25)';
  ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.strokeStyle = 'rgba(120,90,40,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
}

function button(ctx, rect, label, enabled, accent = '#7ec850') {
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 9);
  ctx.fillStyle = enabled ? accent : '#c9c2b0'; ctx.fill();
  ctx.strokeStyle = 'rgba(60,45,15,0.4)'; ctx.lineWidth = 1.2; ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 14, enabled ? '#17300f' : '#6b6350', 'center', '700');
}

/** The watering can, drawn once and reused in the gardener's hand and hotbar. */
export function drawWateringCan(ctx, x, y, scale, tilt, pouring) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  // body
  rr(ctx, -13, -8, 26, 18, 5);
  ctx.fillStyle = '#4aa3c7'; ctx.fill();
  ctx.strokeStyle = '#2c6e8a'; ctx.lineWidth = 1.6; ctx.stroke();
  // spout
  ctx.beginPath();
  ctx.moveTo(11, 2); ctx.lineTo(24, -6); ctx.lineTo(27, -2); ctx.lineTo(13, 7); ctx.closePath();
  ctx.fillStyle = '#5fb2d4'; ctx.fill(); ctx.stroke();
  // rose head
  ctx.beginPath(); ctx.ellipse(26, -4, 4.5, 3, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = '#2c6e8a'; ctx.fill();
  // handle
  ctx.beginPath(); ctx.arc(-4, -9, 8, Math.PI * 0.9, Math.PI * 2.05);
  ctx.strokeStyle = '#2c6e8a'; ctx.lineWidth = 2.4; ctx.stroke();
  // water level stripe
  ctx.fillStyle = 'rgba(190,235,255,0.8)';
  ctx.fillRect(-10, 2, 20, 3);
  if (pouring) {
    ctx.strokeStyle = 'rgba(120,200,255,0.85)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(27 + i * 1.5, -1);
      ctx.quadraticCurveTo(34 + i * 2, 8, 33 + i * 2.4, 18 + i * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSky(ctx, state) {
  const season = seasonOfDay(state.day);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, season.sky[0]);
  grad.addColorStop(0.55, season.sky[1]);
  grad.addColorStop(1, '#f7e8c8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // sun travelling across the day
  const t = state.dayTime / DAY_SECONDS;
  const sunX = 120 + t * (VIEW_W - 240);
  const sunY = 120 - Math.sin(t * Math.PI) * 62;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 70);
  glow.addColorStop(0, 'rgba(255,240,170,0.95)');
  glow.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 70, sunY - 70, 140, 140);
  ctx.beginPath(); ctx.arc(sunX, sunY, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd94d'; ctx.fill();
  ctx.strokeStyle = '#e8a13c'; ctx.lineWidth = 2; ctx.stroke();
  // drifting clouds
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  for (let i = 0; i < 5; i += 1) {
    const cx = ((state.time * (6 + i * 2) + i * 300) % (VIEW_W + 240)) - 120;
    const cy = 84 + i * 16;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 42, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 26, cy + 3, 30, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 28, cy + 4, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // distant hills
  ctx.fillStyle = 'rgba(140,190,120,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, 150);
  ctx.quadraticCurveTo(300, 96, 620, 140);
  ctx.quadraticCurveTo(940, 180, VIEW_W, 124);
  ctx.lineTo(VIEW_W, 200); ctx.lineTo(0, 200); ctx.closePath(); ctx.fill();
}

function drawPond(ctx, state) {
  const p = POND;
  rr(ctx, p.x, p.y, p.w, p.h, 20);
  const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
  grad.addColorStop(0, '#8fd8f2'); grad.addColorStop(1, '#4aa3c7');
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = '#2c6e8a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i += 1) {
    const r = 6 + ((state.time * 9 + i * 9) % 26);
    ctx.beginPath(); ctx.ellipse(p.x + 34 + i * 26, p.y + 22, r, r * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
  }
  text(ctx, '💧 pond', p.x + p.w / 2, p.y + p.h - 8, 10, '#eaf7ff', 'center', '700');
}

function drawMarketStall(ctx, state) {
  const m = MARKET_STALL;
  // stall counter
  rr(ctx, m.x, m.y + 18, m.w, m.h - 14, 6);
  ctx.fillStyle = '#a4713b'; ctx.fill();
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 2; ctx.stroke();
  // striped awning
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = i % 2 ? '#ff8a5c' : '#fff3d6';
    ctx.beginPath();
    ctx.moveTo(m.x - 4 + i * 23, m.y + 20);
    ctx.lineTo(m.x + 8 + i * 23, m.y + 2);
    ctx.lineTo(m.x + 26 + i * 23, m.y + 2);
    ctx.lineTo(m.x + 19 + i * 23, m.y + 20);
    ctx.closePath(); ctx.fill();
  }
  // produce on the counter
  const colors = ['#ffcf4d', '#ff7a59', '#a8e063', '#9fe8d8'];
  for (let i = 0; i < 8; i += 1) {
    ctx.beginPath(); ctx.arc(m.x + 16 + i * 14, m.y + 26 + (i % 2) * 3, 5, 0, Math.PI * 2);
    ctx.fillStyle = colors[i % colors.length]; ctx.fill();
  }
  text(ctx, 'MARKET', m.x + m.w / 2, m.y + m.h - 4, 11, '#fff3d6', 'center', '800');
  if (basketTotal(state) > 0) {
    const pulse = 1 + Math.sin(state.time * 4) * 0.06;
    ctx.save(); ctx.translate(m.x + m.w / 2, m.y - 4); ctx.scale(pulse, pulse);
    text(ctx, '▼ sell here ▼', 0, 0, 11, '#b3541e', 'center', '800');
    ctx.restore();
  }
}

function drawTerraces(ctx, state) {
  const season = seasonOfDay(state.day);
  for (let row = 0; row < 3; row += 1) {
    const t = terraceRect(row);
    // grass platform
    rr(ctx, t.x, t.y, t.w, t.h, 14);
    ctx.fillStyle = season.grass; ctx.fill();
    // stone retaining wall
    ctx.fillStyle = '#9a8a76';
    ctx.fillRect(t.x + 4, t.y + t.h - 12, t.w - 8, 10);
    ctx.fillStyle = '#7d6f5c';
    for (let x = t.x + 12; x < t.x + t.w - 12; x += 26) ctx.fillRect(x, t.y + t.h - 11, 3, 8);
    // grass tufts
    ctx.strokeStyle = 'rgba(40,110,40,0.5)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 14; i += 1) {
      const gx = t.x + 14 + ((i * 173 + row * 61) % (t.w - 28));
      const gy = t.y + 8 + ((i * 47) % 10);
      ctx.beginPath(); ctx.moveTo(gx, gy + 6); ctx.lineTo(gx - 3, gy - 3); ctx.moveTo(gx + 3, gy + 6); ctx.lineTo(gx + 5, gy - 2); ctx.stroke();
    }
  }
  if (state.upgrades.greenhouse) {
    const t = terraceRect(0);
    ctx.save();
    ctx.strokeStyle = 'rgba(160,220,255,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(t.x + 6, t.y + t.h - 4);
    ctx.quadraticCurveTo(t.x + t.w / 2, t.y - 46, t.x + t.w - 6, t.y + t.h - 4);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160,220,255,0.45)'; ctx.lineWidth = 1.6;
    for (let i = 1; i < 6; i += 1) {
      const x = t.x + (t.w / 6) * i;
      ctx.beginPath(); ctx.moveTo(x, t.y + t.h - 4); ctx.lineTo(x, t.y - 20 + Math.abs(i - 3) * 7); ctx.stroke();
    }
    ctx.restore();
    text(ctx, '🏡 GREENHOUSE', t.x + t.w / 2, t.y - 24, 12, '#2c6e8a', 'center', '800');
  }
  if (state.upgrades.scarecrow) {
    const x = GARDEN.x + GARDEN.w / 2; const y = GARDEN.y + GARDEN.h - 24;
    ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 44); ctx.moveTo(x - 18, y - 32); ctx.lineTo(x + 18, y - 32); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y - 50, 8, 0, Math.PI * 2); ctx.fillStyle = '#ffb84d'; ctx.fill();
    ctx.fillStyle = '#7a4a21'; ctx.fillRect(x - 11, y - 58, 22, 4);
    ctx.fillRect(x - 7, y - 64, 14, 7);
    text(ctx, 'scarecrow', x, y + 8, 10, '#5d4630', 'center', '700');
  }
  if (state.upgrades.sprinkler) {
    for (let row = 0; row < 3; row += 1) {
      const t = terraceRect(row);
      ctx.strokeStyle = 'rgba(120,200,255,0.7)'; ctx.lineWidth = 1.4;
      for (let i = 0; i < 5; i += 1) {
        const sx = t.x + 60 + i * ((t.w - 120) / 4);
        ctx.beginPath(); ctx.arc(sx, t.y + 10, 12 + Math.sin(state.time * 6 + i) * 2, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      }
    }
  }
}

function soilColor(bed, season) {
  const base = season.soil;
  const wet = bed.moisture;
  // blend dry pale soil toward dark wet soil
  const dry = [196, 154, 102]; const dark = [84, 55, 30];
  const mix = (a, b) => Math.round(a + (b - a) * wet);
  void base;
  return `rgb(${mix(dry[0], dark[0])},${mix(dry[1], dark[1])},${mix(dry[2], dark[2])})`;
}

function drawBed(ctx, state, bed, hover) {
  const r = bedRect(bed.index);
  const season = seasonOfDay(state.day);
  // wooden frame
  rr(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 10);
  ctx.fillStyle = '#8a5a33'; ctx.fill();
  ctx.strokeStyle = hover ? '#ffd94d' : '#5d3a1e'; ctx.lineWidth = hover ? 3 : 2; ctx.stroke();
  rr(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fillStyle = soilColor(bed, season); ctx.fill();
  if (bed.tilled) {
    ctx.strokeStyle = 'rgba(60,38,18,0.35)'; ctx.lineWidth = 3;
    for (let i = 1; i <= 3; i += 1) {
      const y = r.y + (r.h / 4) * i;
      ctx.beginPath(); ctx.moveTo(r.x + 10, y); ctx.lineTo(r.x + r.w - 10, y); ctx.stroke();
    }
  }
  // moisture droplets / dry cracks
  if (bed.moisture > 0.55) {
    ctx.fillStyle = 'rgba(160,220,255,0.75)';
    for (let i = 0; i < 5; i += 1) {
      const dx = r.x + 18 + ((i * 53 + bed.index * 29) % (r.w - 36));
      const dy = r.y + 14 + ((i * 37) % (r.h - 28));
      ctx.beginPath(); ctx.ellipse(dx, dy, 3, 4.4, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (bed.moisture < 0.2 && bed.tilled) {
    ctx.strokeStyle = 'rgba(230,205,160,0.8)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(r.x + 20, r.y + 20); ctx.lineTo(r.x + 44, r.y + 34); ctx.lineTo(r.x + 60, r.y + 26);
    ctx.moveTo(r.x + r.w - 56, r.y + r.h - 24); ctx.lineTo(r.x + r.w - 34, r.y + r.h - 38);
    ctx.stroke();
    text(ctx, 'dry!', r.x + r.w - 22, r.y + 13, 11, '#ffe9b0', 'center', '800');
  }
  if (bed.cropId) drawCrop(ctx, state, bed, r);
  else if (bed.tilled) text(ctx, 'ready to plant', r.cx, r.cy, 12, 'rgba(255,243,214,0.75)', 'center', '600');
  else text(ctx, 'untilled', r.cx, r.cy, 12, 'rgba(255,243,214,0.6)', 'center', '600');
  if (bed.pests) {
    ctx.fillStyle = '#3a5f2a';
    for (let i = 0; i < 7; i += 1) {
      const px = r.x + 26 + ((i * 41 + Math.floor(state.time * 3)) % (r.w - 52));
      const py = r.y + 26 + ((i * 29) % (r.h - 52));
      ctx.beginPath(); ctx.arc(px, py, 3.4, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, '🐛 aphids!', r.cx, r.y + 12, 12, '#d8ffb0', 'center', '800');
  }
  if (bed.frostBitten && bed.cropId) text(ctx, '❄ frost-nipped', r.cx, r.y + r.h - 11, 11, '#dff2ff', 'center', '700');
}

function leaf(ctx, x, y, size, angle, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.beginPath(); ctx.ellipse(size / 2, 0, size / 2, size / 4.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = color; ctx.fill();
  ctx.restore();
}

function drawCrop(ctx, state, bed, r) {
  const crop = CROP_BY_ID[bed.cropId];
  const stage = bedStage(bed);
  const spots = [[0.24, 0.32], [0.5, 0.24], [0.76, 0.34], [0.34, 0.66], [0.66, 0.64]];
  const sway = Math.sin(state.time * 1.6 + bed.index) * 2;
  for (const [fx, fy] of spots) {
    const x = r.x + fx * r.w; const y = r.y + fy * r.h;
    if (stage === 0) {
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = crop.fruit; ctx.fill();
      ctx.strokeStyle = 'rgba(60,38,18,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      continue;
    }
    const size = stage === 1 ? 15 : stage === 2 ? 30 : 38;
    // stem
    ctx.strokeStyle = '#3e7d32'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x, y + size * 0.4); ctx.quadraticCurveTo(x + sway, y, x + sway, y - size * 0.5); ctx.stroke();
    leaf(ctx, x + sway, y - size * 0.2, size, -0.5, crop.hue);
    leaf(ctx, x + sway, y - size * 0.32, size * 0.85, Math.PI + 0.4, crop.hue);
    if (stage >= 2) leaf(ctx, x + sway, y - size * 0.5, size * 0.7, -1.2, crop.hue);
    if (stage === STAGE_RIPE || (stage === 2 && crop.glyph === 'berry')) {
      drawFruit(ctx, crop, x + sway, y - size * 0.28, stage === STAGE_RIPE ? 1 : 0.55);
    }
  }
  if (stage === STAGE_RIPE) {
    const bob = Math.sin(state.time * 3 + bed.index) * 2;
    text(ctx, `✨ ${crop.name} ripe!`, r.cx, r.y + 12 + bob, 12, '#fff3b0', 'center', '800');
  } else {
    const label = ['seed', 'sprout', 'growing'][stage];
    text(ctx, `${crop.name} · ${label}`, r.cx, r.y + r.h - 11, 11, 'rgba(255,243,214,0.9)', 'center', '700');
  }
}

function drawFruit(ctx, crop, x, y, scale) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  if (crop.glyph === 'berry') {
    for (const [dx, dy] of [[-7, 2], [0, -3], [7, 2], [-3, 7], [4, 7]]) {
      ctx.beginPath(); ctx.arc(dx, dy, 4.6, 0, Math.PI * 2);
      ctx.fillStyle = crop.fruit; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.arc(dx - 1.4, dy - 1.4, 1.4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (crop.glyph === 'pepper') {
    for (const dx of [-8, 2, 10]) {
      ctx.beginPath(); ctx.ellipse(dx, 3, 4, 8, 0.2, 0, Math.PI * 2);
      ctx.fillStyle = crop.fruit; ctx.fill();
      ctx.fillStyle = '#3e7d32'; ctx.fillRect(dx - 2, -6, 4, 3);
    }
  } else if (crop.glyph === 'melon') {
    ctx.beginPath(); ctx.ellipse(0, 6, 13, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = crop.fruit; ctx.fill();
    ctx.strokeStyle = '#3e9d8a'; ctx.lineWidth = 1.6;
    for (const dx of [-7, 0, 7]) { ctx.beginPath(); ctx.ellipse(dx, 6, 3, 8, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, 1, 3.4, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#eaf7ff'; ctx.fill();
  } else if (crop.glyph === 'pea') {
    for (const dx of [-8, 4]) {
      ctx.beginPath(); ctx.ellipse(dx, 2, 3.4, 8, 0.3, 0, Math.PI * 2);
      ctx.fillStyle = crop.fruit; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (const dy of [-3, 1, 5]) { ctx.beginPath(); ctx.arc(dx, dy + 2, 1.5, 0, Math.PI * 2); ctx.fill(); }
    }
  } else if (crop.glyph === 'root') {
    ctx.beginPath();
    ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.lineTo(0, 13); ctx.closePath();
    ctx.fillStyle = crop.fruit; ctx.fill();
    ctx.strokeStyle = '#8f7fd8'; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, '★', 0, 5, 9, '#6a55b8', 'center', '800');
  } else if (crop.glyph === 'gourd') {
    ctx.beginPath(); ctx.arc(0, 5, 8, 0, Math.PI * 2); ctx.fillStyle = crop.fruit; ctx.fill();
    ctx.beginPath(); ctx.arc(0, -3, 5.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3e7d32'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(3, -12, 6, -11); ctx.stroke();
  }
  ctx.restore();
}

function drawGardener(ctx, state) {
  const g = state.gardener;
  const bob = Math.sin(state.time * 7) * (g.action ? 0.6 : 1.4);
  const x = g.x; const y = g.y + bob;
  // shadow
  ctx.beginPath(); ctx.ellipse(x, g.y + 26, 16, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40,60,20,0.3)'; ctx.fill();
  // legs & boots
  ctx.fillStyle = '#5d4630';
  ctx.fillRect(x - 9, y + 12, 7, 12); ctx.fillRect(x + 3, y + 12, 7, 12);
  // overalls
  rr(ctx, x - 11, y - 6, 22, 20, 5);
  ctx.fillStyle = '#4a7fb5'; ctx.fill();
  // shirt
  rr(ctx, x - 12, y - 20, 24, 16, 6);
  ctx.fillStyle = '#e8734a'; ctx.fill();
  // head
  ctx.beginPath(); ctx.arc(x, y - 27, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#f2c79b'; ctx.fill();
  // straw hat
  ctx.beginPath(); ctx.ellipse(x, y - 33, 14, 4, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f2d06b'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - 34, 7.5, Math.PI, Math.PI * 2); ctx.fill();
  // smile
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(x + g.facing * 2, y - 26, 3.4, 0.2, Math.PI - 0.6); ctx.stroke();
  // arm + watering can in hand (always visible: the gardener carries it)
  const pouring = g.action === 'can';
  const tilt = pouring ? 0.55 + Math.sin(state.time * 10) * 0.06 : 0.08;
  ctx.strokeStyle = '#f2c79b'; ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(x + g.facing * 10, y - 14);
  ctx.lineTo(x + g.facing * 22, y - 4);
  ctx.stroke();
  drawWateringCan(ctx, x + g.facing * 26, y - 2, 1.05, g.facing * tilt, pouring);
  if (pouring) {
    ctx.fillStyle = 'rgba(140,210,255,0.9)';
    for (let i = 0; i < 8; i += 1) {
      const px = x + g.facing * (44 + i * 3.4);
      const py = y + 4 + ((state.time * 130 + i * 17) % 26);
      ctx.beginPath(); ctx.arc(px, py, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (g.action === 'hoe') {
    ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 3.4;
    const swing = Math.sin(state.time * 9) * 0.4;
    ctx.beginPath(); ctx.moveTo(x - g.facing * 8, y - 12); ctx.lineTo(x - g.facing * 26, y + 8 + swing * 8); ctx.stroke();
  }
  if (g.action === 'hand') {
    text(ctx, '🧺', x - g.facing * 20, y - 2, 20, '#000', 'center');
  }
  text(ctx, 'you', x, y - 46, 10, 'rgba(40,60,20,0.75)', 'center', '700');
}

function drawWildlife(ctx, state) {
  // bees looping over the beds
  for (let i = 0; i < 3; i += 1) {
    const bx = GARDEN.x + 120 + i * 260 + Math.sin(state.time * 0.7 + i * 2.1) * 60;
    const by = GARDEN.y + 150 + i * 110 + Math.cos(state.time * 1.1 + i) * 22;
    ctx.beginPath(); ctx.ellipse(bx, by, 6, 4.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd94d'; ctx.fill();
    ctx.fillStyle = '#3a2c14'; ctx.fillRect(bx - 2, by - 4, 2.4, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(bx - 2, by - 6, 4.4, 2, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(bx + 3, by - 6, 4.4, 2, 0.5, 0, Math.PI * 2); ctx.fill();
  }
  // a butterfly
  const fx = GARDEN.x + 420 + Math.sin(state.time * 0.45) * 180;
  const fy = GARDEN.y + 220 + Math.cos(state.time * 0.8) * 60;
  const flap = Math.abs(Math.sin(state.time * 9)) * 0.7 + 0.3;
  ctx.save(); ctx.translate(fx, fy); ctx.scale(flap, 1);
  ctx.beginPath(); ctx.ellipse(-6, 0, 7, 4.6, -0.4, 0, Math.PI * 2); ctx.fillStyle = '#ff9ecb'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(6, 0, 7, 4.6, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawWeatherFx(ctx, state) {
  if (state.weather === 'rain') {
    ctx.strokeStyle = 'rgba(120,180,255,0.55)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 70; i += 1) {
      const x = ((i * 173 + state.time * 220) % VIEW_W);
      const y = ((i * 97 + state.time * 420) % VIEW_H);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 13); ctx.stroke();
    }
  }
  if (state.weather === 'frost' || seasonOfDay(state.day).name === 'Winter') {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 60; i += 1) {
      const x = ((i * 149 + state.time * 26 + Math.sin(state.time + i) * 12) % VIEW_W);
      const y = ((i * 83 + state.time * 46) % VIEW_H);
      ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3) * 0.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(240,248,255,0.35)';
    ctx.fillRect(0, VIEW_H - 90, VIEW_W, 90);
  }
  // pollen sparkles on sunny days
  if (state.weather === 'sun') {
    ctx.fillStyle = 'rgba(255,244,170,0.8)';
    for (let i = 0; i < 22; i += 1) {
      const x = GARDEN.x + ((i * 211 + state.time * 14) % GARDEN.w);
      const y = GARDEN.y + 60 + ((i * 67 + Math.sin(state.time + i) * 9) % 420);
      ctx.beginPath(); ctx.arc(x, y, 1.7, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const p of state.particles) {
    ctx.fillStyle = p.kind === 'water' ? 'rgba(130,205,255,0.9)' : p.kind === 'sparkle' ? 'rgba(255,230,140,0.95)' : 'rgba(140,220,120,0.9)';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.kind === 'sparkle' ? 2.6 : 2.1, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTopbar(ctx, state) {
  const season = seasonOfDay(state.day);
  ctx.fillStyle = 'rgba(46,74,38,0.96)';
  ctx.fillRect(TOPBAR.x, TOPBAR.y, TOPBAR.w, TOPBAR.h);
  ctx.fillStyle = 'rgba(255,217,77,0.9)';
  ctx.fillRect(0, TOPBAR.h - 3, VIEW_W, 3);
  text(ctx, '🌙 MOONPETAL TERRACES', 16, 24, 21, '#fff3d6', 'left', '800');
  text(ctx, 'a cozy gardening year', 16, 48, 11, '#cfe8b8', 'left', '600');
  // coins & reputation
  text(ctx, `🪙 ${state.coins}`, 330, 33, 20, '#ffd94d', 'left', '800');
  text(ctx, `⭐ rep ${state.reputation}`, 430, 33, 16, '#ffe9a8', 'left', '700');
  // day & season
  text(ctx, `📅 Year ${yearOfDay(state.day)} · ${season.icon} ${season.name} day ${dayOfSeason(state.day)}`, 540, 24, 16, '#ffffff', 'left', '800');
  // day progress
  const t = state.dayTime / DAY_SECONDS;
  rr(ctx, 540, 40, 180, 9, 4); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
  rr(ctx, 540, 40, 180 * t, 9, 4); ctx.fillStyle = '#ffd94d'; ctx.fill();
  text(ctx, 'day', 726, 45, 10, '#cfe8b8', 'left', '600');
  // weather + forecast
  const w = WEATHER[state.weather]; const f = WEATHER[state.forecast];
  text(ctx, `${w.icon} ${w.name}  →  tomorrow ${f.icon} ${f.name}`, 790, 24, 15, '#dff2ff', 'left', '700');
  // stamina
  text(ctx, '💪', 790, 46, 13, '#fff', 'left');
  rr(ctx, 814, 40, 130, 11, 5); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
  const frac = state.stamina / MAX_STAMINA;
  rr(ctx, 814, 40, 130 * frac, 11, 5);
  ctx.fillStyle = frac > 0.3 ? '#7ec850' : '#ff8a5c'; ctx.fill();
  text(ctx, `${Math.round(state.stamina)}`, 950, 46, 12, '#fff', 'left', '700');
  button(ctx, SLEEP_BTN, SLEEP_BTN.label, true, '#9fd0ff');
  button(ctx, HELP_BTN, HELP_BTN.label, true, '#ffe9a8');
}

function drawCalendar(ctx, state) {
  panel(ctx, LEFT_PANEL);
  text(ctx, '🗓️ SEASON CALENDAR', LEFT_PANEL.x + LEFT_PANEL.w / 2, LEFT_PANEL.y + 20, 15, '#4a3517', 'center', '800');
  const current = seasonOfDay(state.day);
  SEASONS.forEach((season, i) => {
    const r = seasonBoxRect(i);
    const active = season.name === current.name;
    rr(ctx, r.x, r.y, r.w, r.h, 9);
    ctx.fillStyle = active ? '#ffe9a8' : '#f3ecd9'; ctx.fill();
    ctx.strokeStyle = active ? '#e8a13c' : 'rgba(120,90,40,0.35)';
    ctx.lineWidth = active ? 2.4 : 1.2; ctx.stroke();
    text(ctx, `${season.icon} ${season.name}`, r.x + 9, r.y + 15, 14, '#4a3517', 'left', '800');
    if (active) text(ctx, `day ${dayOfSeason(state.day)}/${DAYS_PER_SEASON}`, r.x + r.w - 8, r.y + 15, 11, '#b3541e', 'right', '800');
    // seven day dots
    for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
      const dx = r.x + 16 + d * 23; const dy = r.y + 40;
      const done = active && d < dayOfSeason(state.day) - 1;
      const today = active && d === dayOfSeason(state.day) - 1;
      ctx.beginPath(); ctx.arc(dx, dy, today ? 8 : 6.4, 0, Math.PI * 2);
      ctx.fillStyle = today ? '#e8734a' : done ? '#7ec850' : '#ddd3b8'; ctx.fill();
      ctx.strokeStyle = 'rgba(90,65,25,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      text(ctx, String(d + 1), dx, dy + 0.5, 9, today || done ? '#fff' : '#8a7a55', 'center', '800');
    }
  });
}

function drawQuest(ctx, state) {
  const q = state.quest;
  rr(ctx, QUEST_CARD.x, QUEST_CARD.y, QUEST_CARD.w, QUEST_CARD.h, 10);
  ctx.fillStyle = '#fff7e0'; ctx.fill();
  ctx.strokeStyle = '#e8a13c'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, '📜 VILLAGER ORDER', QUEST_CARD.x + QUEST_CARD.w / 2, QUEST_CARD.y + 15, 13, '#7a4a12', 'center', '800');
  if (!q) {
    text(ctx, 'No order today.', QUEST_CARD.x + QUEST_CARD.w / 2, QUEST_CARD.y + 46, 13, '#7a6238', 'center');
    return;
  }
  const crop = CROP_BY_ID[q.cropId];
  const held = basketCount(state, q.cropId);
  text(ctx, `${q.villager} asks for`, QUEST_CARD.x + QUEST_CARD.w / 2, QUEST_CARD.y + 36, 12.5, '#5d4630', 'center', '600');
  text(ctx, `${q.count} × ${crop.name}`, QUEST_CARD.x + QUEST_CARD.w / 2, QUEST_CARD.y + 55, 16, '#17300f', 'center', '800');
  text(ctx, `in basket: ${held} · pays 🪙${q.rewardCoins} +⭐${q.rewardRep}`, QUEST_CARD.x + QUEST_CARD.w / 2, QUEST_CARD.y + 74, 11.5, '#7a6238', 'center', '700');
  button(ctx, DELIVER_BTN, questReady(state) ? '✔ Deliver order' : `Deliver (${held}/${q.count})`, questReady(state), '#ffb84d');
}

function drawCropGlyph(ctx, crop, x, y, scale = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  leaf(ctx, -2, 2, 13, -0.5, crop.hue);
  leaf(ctx, -2, 0, 11, Math.PI + 0.4, crop.hue);
  drawFruit(ctx, crop, 3, 1, 0.8);
  ctx.restore();
}

function drawInventories(ctx, state) {
  panel(ctx, RIGHT_PANEL);
  text(ctx, '🌱 SEED INVENTORY', RIGHT_PANEL.x + RIGHT_PANEL.w / 2, RIGHT_PANEL.y + 20, 15, '#4a3517', 'center', '800');
  CROPS.forEach((crop, i) => {
    const r = seedRowRect(i);
    const selected = state.selectedSeed === crop.id;
    const inSeasonNow = crop.seasons.includes(seasonOfDay(state.day).name);
    rr(ctx, r.x, r.y, r.w, r.h, 7);
    ctx.fillStyle = selected ? '#dff2c8' : '#f3ecd9'; ctx.fill();
    ctx.strokeStyle = selected ? '#5fb83e' : 'rgba(120,90,40,0.3)';
    ctx.lineWidth = selected ? 2.2 : 1; ctx.stroke();
    drawCropGlyph(ctx, crop, r.x + 16, r.y + 15, 0.85);
    text(ctx, crop.name, r.x + 31, r.y + 11, 11.5, '#3a2c14', 'left', '800');
    text(ctx, `${crop.daysToRipe}d · sells ${crop.price}${inSeasonNow ? ' · in season' : ''}`, r.x + 31, r.y + 23, 9, inSeasonNow ? '#3e7d32' : '#9a8a68', 'left', '600');
    const buy = seedBuyRect(i);
    text(ctx, `×${state.seeds[crop.id] ?? 0}`, buy.x - 6, r.y + 15, 14, '#17300f', 'right', '800');
    rr(ctx, buy.x, buy.y, buy.w, buy.h, 6);
    ctx.fillStyle = state.coins >= crop.seedCost ? '#ffd94d' : '#ddd3b8'; ctx.fill();
    ctx.strokeStyle = 'rgba(90,65,25,0.45)'; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, `buy ${crop.seedCost}`, buy.x + buy.w / 2, buy.y + buy.h / 2 + 0.5, 11, '#5d3a1e', 'center', '800');
  });
  // harvest basket
  rr(ctx, BASKET_BOX.x, BASKET_BOX.y, BASKET_BOX.w, BASKET_BOX.h, 10);
  ctx.fillStyle = '#fdf3d8'; ctx.fill();
  ctx.strokeStyle = 'rgba(120,90,40,0.4)'; ctx.lineWidth = 1.2; ctx.stroke();
  text(ctx, '🧺 HARVEST BASKET', BASKET_BOX.x + BASKET_BOX.w / 2, BASKET_BOX.y + 15, 14, '#4a3517', 'center', '800');
  const held = CROPS.filter((crop) => basketCount(state, crop.id) > 0);
  if (held.length === 0) {
    text(ctx, 'empty — pick ripe crops', BASKET_BOX.x + BASKET_BOX.w / 2, BASKET_BOX.y + 44, 12, '#9a8a68', 'center', '600');
    text(ctx, 'with the Harvest tool (5)', BASKET_BOX.x + BASKET_BOX.w / 2, BASKET_BOX.y + 60, 11, '#9a8a68', 'center', '600');
  } else {
    held.slice(0, 3).forEach((crop, i) => {
      const y = BASKET_BOX.y + 36 + i * 15;
      drawCropGlyph(ctx, crop, BASKET_BOX.x + 18, y, 0.7);
      const stars = (state.basket[crop.id] ?? []).map((u) => u.stars);
      const best = Math.max(...stars);
      text(ctx, `${crop.name} ×${basketCount(state, crop.id)}  ${'★'.repeat(best)}`, BASKET_BOX.x + 32, y, 12, '#3a2c14', 'left', '700');
    });
  }
  button(ctx, SELL_BTN, `Sell all (${basketTotal(state)}) at market`, basketTotal(state) > 0, '#ffb84d');
  // upgrades
  text(ctx, '🔨 UPGRADES', RIGHT_PANEL.x + RIGHT_PANEL.w / 2, RIGHT_PANEL.y + 384, 13, '#4a3517', 'center', '800');
  UPGRADES.forEach((upgrade, i) => {
    const r = upgradeRect(i);
    const owned = state.upgrades[upgrade.id];
    rr(ctx, r.x, r.y, r.w, r.h, 6);
    ctx.fillStyle = owned ? '#dff2c8' : '#f3ecd9'; ctx.fill();
    ctx.strokeStyle = 'rgba(120,90,40,0.3)'; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, `${upgrade.icon} ${upgrade.name}`, r.x + 7, r.y + r.h / 2, 11, '#3a2c14', 'left', '700');
    text(ctx, owned ? 'built ✓' : `🪙${upgrade.cost}`, r.x + r.w - 7, r.y + r.h / 2, 11, owned ? '#3e7d32' : '#b3541e', 'right', '800');
  });
}

function drawHotbar(ctx, state) {
  TOOLS.forEach((tool, i) => {
    const r = toolSlotRect(i);
    const active = state.tool === tool.id;
    ctx.save();
    if (active) { ctx.shadowColor = 'rgba(255,217,77,0.8)'; ctx.shadowBlur = 12; }
    rr(ctx, r.x, r.y, r.w, r.h, 11);
    ctx.fillStyle = active ? '#fff3b0' : 'rgba(255,250,235,0.94)'; ctx.fill();
    ctx.restore();
    rr(ctx, r.x, r.y, r.w, r.h, 11);
    ctx.strokeStyle = active ? '#e8a13c' : 'rgba(120,90,40,0.45)';
    ctx.lineWidth = active ? 3 : 1.4; ctx.stroke();
    if (tool.id === 'can') drawWateringCan(ctx, r.x + r.w / 2 - 4, r.y + 26, 1.15, 0.1, active);
    else text(ctx, tool.icon, r.x + r.w / 2, r.y + 24, 26, '#000', 'center');
    text(ctx, tool.name, r.x + r.w / 2, r.y + 50, 10.5, '#3a2c14', 'center', '800');
    text(ctx, tool.key, r.x + 10, r.y + 11, 11, '#b3541e', 'left', '800');
    if (tool.id === 'seed') {
      const crop = CROP_BY_ID[state.selectedSeed];
      drawCropGlyph(ctx, crop, r.x + r.w - 13, r.y + 12, 0.62);
    }
  });
  const activeTool = TOOLS.find((t) => t.id === state.tool);
  text(ctx, `${activeTool.icon} ${activeTool.name}: ${activeTool.hint}  ·  click a bed  ·  WASD walk  ·  Space = use tool on nearest bed`,
    VIEW_W / 2, 622, 13, '#fff3d6', 'center', '700');
}

function drawToasts(ctx, state) {
  const live = state.toasts.filter((t) => t.until > state.time);
  live.forEach((toastItem, i) => {
    const y = 600 - i * 34;
    const w = Math.min(560, 24 + toastItem.text.length * 7.4);
    rr(ctx, 16, y - 14, w, 28, 8);
    ctx.fillStyle = 'rgba(46,74,38,0.92)'; ctx.fill();
    text(ctx, toastItem.text, 28, y + 0.5, 13, '#fff3d6', 'left', '600');
  });
}

const TUTORIAL = [
  'Welcome to Moonpetal Terraces! Pick the Hoe (1) and click a bed to till it.',
  'Now plant: press 3, choose a seed on the right, click the tilled bed.',
  'Water daily with the Watering Can (2) — dark soil means happy roots.',
  'When a crop sparkles ripe, harvest it (5), then sell at the market stall.',
  'Fill villager orders, watch the season calendar, and sleep (🌙) to grow a new day.',
];

function drawTutorial(ctx, state) {
  if (state.tutorialStep >= TUTORIAL.length) return;
  const msg = TUTORIAL[state.tutorialStep];
  const w = Math.min(760, 40 + msg.length * 7.6);
  const x = (VIEW_W - w) / 2;
  rr(ctx, x, 72, w, 34, 10);
  ctx.fillStyle = 'rgba(255,243,176,0.97)'; ctx.fill();
  ctx.strokeStyle = '#e8a13c'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, `🌱 ${msg}`, VIEW_W / 2, 89.5, 14, '#5d3a1e', 'center', '700');
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(20,32,16,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const box = { x: 290, y: 90, w: 700, h: 540 };
  panel(ctx, box, '#fffaf0');
  text(ctx, '🌙 MOONPETAL TERRACES — HOW TO GARDEN', VIEW_W / 2, box.y + 32, 21, '#2e4a26', 'center', '800');
  const lines = [
    '🎯 Goal: grow a thriving terrace garden through a 28-day year.',
    '   Earn coins, fill villager orders, and shine at the year-end festival.',
    '',
    '🖱️  Click a bed to use the selected tool. WASD / arrows walk the gardener.',
    '⌨️  Keys 1–6 pick tools · Space uses the tool on the nearest bed · Q cycles seeds.',
    '',
    '⛏️ 1 Hoe — till soil      🪣 2 Watering Can — keep soil dark & moist',
    '🌱 3 Plant — sow the selected seed (pick seeds in the right panel)',
    '🧺 4 Compost — feed for ★ quality   ✋ 5 Harvest — pick sparkling ripe crops',
    '🪶 6 Shoo — chase aphids before they sap quality',
    '',
    '🗓️ Seasons: crops grow fast in their season, slow out of it. The calendar',
    '   (left) shows all four seasons and today. Weather is forecast a day ahead:',
    '   rain waters everything, drought dries soil, frost bites without a greenhouse.',
    '',
    '🧺 Sell your basket at the MARKET stall, buy seeds, and build upgrades:',
    '   Grand Can, Scarecrow, Compost, Sprinklers, Greenhouse.',
    '📜 Villager orders pay bonus coins + reputation. 💪 Actions cost stamina;',
    '   🌙 Sleep ends the day — crops grow, weather lands, pests may visit.',
    '',
    'Progress saves automatically in your browser. Click anywhere to close.',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, box.x + 36, box.y + 74 + i * 22.5, 14.5, '#3a2c14', 'left', i === 0 ? '700' : '500');
  });
}

function drawFestival(ctx, state) {
  const f = state.festival;
  if (!f) return;
  const box = { x: 390, y: 250, w: 500, h: 180 };
  ctx.save();
  ctx.shadowColor = 'rgba(255,180,60,0.7)'; ctx.shadowBlur = 26;
  panel(ctx, box, '#fff7e0');
  ctx.restore();
  text(ctx, '🎉 YEAR-END FESTIVAL 🎉', VIEW_W / 2, box.y + 34, 22, '#b3541e', 'center', '800');
  text(ctx, `Year ${f.year} score: ${f.score}`, VIEW_W / 2, box.y + 70, 20, '#2e4a26', 'center', '800');
  text(ctx, f.rank, VIEW_W / 2, box.y + 100, 17, '#7a4a12', 'center', '700');
  text(ctx, `🪙 ${state.coins} coins · ⭐ ${state.reputation} reputation · 🧺 ${state.totalHarvested} harvested`, VIEW_W / 2, box.y + 130, 13.5, '#5d4630', 'center', '600');
  text(ctx, 'A new year begins — click to keep gardening.', VIEW_W / 2, box.y + 156, 12.5, '#9a8a68', 'center', '600');
  for (let i = 0; i < 16; i += 1) {
    const x = box.x + 20 + ((i * 97 + state.time * 30) % (box.w - 40));
    const y = box.y + 14 + ((i * 53 + state.time * 18) % 50);
    text(ctx, '✨', x, y, 13, '#000', 'center');
  }
}

/** Draw one full frame. `ui` carries hover bed, help flag and shot label. */
export function render(ctx, state, ui) {
  drawSky(ctx, state);
  // garden backdrop
  rr(ctx, GARDEN.x - 8, GARDEN.y - 8, GARDEN.w + 16, GARDEN.h + 16, 18);
  ctx.fillStyle = 'rgba(90,150,70,0.35)'; ctx.fill();
  drawPond(ctx, state);
  drawMarketStall(ctx, state);
  drawTerraces(ctx, state);
  for (const bed of state.beds) drawBed(ctx, state, bed, ui.hoverBed === bed.index);
  drawWildlife(ctx, state);
  drawGardener(ctx, state);
  drawWeatherFx(ctx, state);
  drawTopbar(ctx, state);
  drawCalendar(ctx, state);
  drawQuest(ctx, state);
  drawInventories(ctx, state);
  drawHotbar(ctx, state);
  drawToasts(ctx, state);
  drawTutorial(ctx, state);
  if (state.festival) drawFestival(ctx, state);
  if (ui.help) drawHelp(ctx);
  if (ui.shotLabel) {
    ctx.font = `700 12px ${FONT}`;
    const w = Math.ceil(ctx.measureText(ui.shotLabel).width) + 22;
    rr(ctx, VIEW_W - w - 8, VIEW_H - 34, w, 26, 7);
    ctx.fillStyle = 'rgba(20,32,16,0.75)'; ctx.fill();
    text(ctx, ui.shotLabel, VIEW_W - w / 2 - 8, VIEW_H - 20.5, 12, '#fff3d6', 'center', '700');
  }
}
