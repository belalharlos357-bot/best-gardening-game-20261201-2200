// All canvas drawing: the field, crops at five growth stages, the gardener
// with a tool in hand, bees mid-cross, the season calendar, inventories,
// orders, the breeding ledger and every overlay screen. Also owns the
// panel button layout so drawing and mouse hit-testing never disagree.

import {
  VIEW_W, VIEW_H, COLS, ROWS, FIELD_X, FIELD_Y, BED_W, BED_H, BED_GAP_X, BED_GAP_Y,
  PANEL_X, PANEL_W, SEASONS, DAYS_PER_SEASON, YEAR_DAYS, WEATHERS, TOOLS, UPGRADES,
  TUNING, PALETTE, WELL, STALL, PESTS, EVENTS, PRESERVES, fairOfDay, nextFair, bedRect, bedCenter,
} from './config.js';
import { CROPS, BASE_CROP_IDS, HYBRID_IDS, stageOf, STAGE_NAMES, BLOOM_STAGE, RIPE_STAGE } from './crops.js';
import { basketValue, basketCount, canCapacity, neighbours, seasonIndexOfDay, seasonOf, contractState, bestBedOf, contractPairBeds, beeNeedSeconds, questsOfSeason, questsDoneCount, fulfillableOrder, orderPayout, orderBookProgress, prizeStars, preserveCandidate, preservesKindsCount } from './world.js';
import { clamp, lerp } from './random.js';

const FONT = 'Georgia, "Times New Roman", serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(34,51,31,0.25)';
  roundRect(ctx, x + 3, y + 4, w, h, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (title) {
    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'bold 16px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 12, y + 22);
  }
}

function mixColor(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const c = pa.map((v, i) => Math.round(lerp(v, pb[i], t)));
  return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
}

// Deterministic per-bed plant offsets so crops don't jitter between frames.
function plantSpots(bedIdx) {
  const spots = [];
  let s = bedIdx * 37 + 11;
  for (let i = 0; i < 3; i++) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const dx = ((s >> 8) % 60) - 30;
    s = (s * 1103515245 + 12345) % 2147483648;
    const dy = ((s >> 8) % 26) - 10;
    spots.push({ dx: (i - 1) * 34 + dx * 0.4, dy: (i % 2) * 16 - 6 + dy * 0.4 });
  }
  return spots;
}

function drawLeaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len / 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlant(ctx, crop, stage, x, y, scale, wilted, t) {
  const droop = wilted ? 0.35 : 0;
  const sway = Math.sin(t * 1.6 + x * 0.05) * 0.03;
  // Soft contact shadow so the plant sits in the soil, not on it.
  ctx.fillStyle = 'rgba(46,28,10,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + 3, 17 * scale, 5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway + droop * 0.4);
  ctx.scale(scale, scale * (1 - droop * 0.3));
  if (stage === 0) {
    ctx.fillStyle = crop.fruitDark;
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.ellipse(dx, 2, 3.4, 2.2, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(2, -7, 5, -9);
    ctx.stroke();
  } else if (stage === 1) {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -16);
    ctx.stroke();
    drawLeaf(ctx, 0, -12, 15, -0.7, crop.leaf);
    drawLeaf(ctx, 0, -15, 15, Math.PI + 0.7, crop.leaf);
    drawLeaf(ctx, 0, -16, 11, -Math.PI / 2 + 0.3, crop.leaf);
  } else {
    // Bush: layered two-tone leaf circles with a dark under-layer and
    // sunlit top layer, so each crop reads as a plump painterly mound.
    ctx.fillStyle = crop.fruitDark;
    for (const [dx, dy, r] of [[-13, -11, 12], [13, -11, 12], [0, -18, 14], [-7, -5, 11], [8, -5, 11]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = crop.leaf;
    for (const [dx, dy, r] of [[-11, -15, 11.5], [11, -15, 11.5], [0, -23, 13.5], [-6, -9, 10.5], [7, -9, 10.5]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(-5, -26, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(7, -18, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // A few individual leaves poking out of the mound.
    drawLeaf(ctx, -13, -18, 13, -2.4, crop.leaf);
    drawLeaf(ctx, 13, -19, 13, -0.7, crop.leaf);
    drawLeaf(ctx, 1, -30, 12, -Math.PI / 2 + 0.2, crop.leaf);
    if (stage === 2) {
      // Bud: closed flower buds — the "bloom is coming" planning signal.
      for (const [dx, dy] of [[-12, -18], [10, -20], [0, -27], [-4, -12], [13, -11]]) {
        ctx.fillStyle = crop.leaf;
        ctx.beginPath();
        ctx.ellipse(dx, dy + 3, 3.4, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = crop.flower;
        ctx.beginPath();
        ctx.ellipse(dx, dy - 1, 2.4, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = crop.fruit;
        ctx.beginPath();
        ctx.arc(dx, dy - 4.4, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (stage === BLOOM_STAGE) {
      ctx.fillStyle = crop.flower;
      for (const [dx, dy] of [[-13, -19], [11, -21], [0, -29], [-5, -12], [14, -11]]) {
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(dx + Math.cos(a) * 4.6, dy + Math.sin(a) * 4.6, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f2b33d';
        ctx.beginPath();
        ctx.arc(dx, dy, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = crop.flower;
      }
    } else {
      drawFruit(ctx, crop);
    }
  }
  ctx.restore();
}

function drawFruit(ctx, crop) {
  ctx.save();
  ctx.scale(1.28, 1.28);
  ctx.translate(0, 2);
  ctx.fillStyle = crop.fruit;
  ctx.strokeStyle = crop.fruitDark;
  ctx.lineWidth = 1.4;
  if (crop.shape === 'pods') {
    for (const [dx, dy] of [[-13, -10], [0, -6], [13, -11], [-6, -16]]) {
      ctx.beginPath();
      ctx.ellipse(dx, dy, 3.4, 8, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (crop.shape === 'berries') {
    for (const [cx, cy] of [[-12, -12], [11, -14], [0, -20]]) {
      for (const [dx, dy] of [[0, 0], [5, 3], [-5, 3], [0, 6]]) {
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (crop.shape === 'peppers') {
    for (const [dx, dy] of [[-12, -12], [2, -8], [13, -13]]) {
      ctx.beginPath();
      ctx.moveTo(dx - 4, dy - 6);
      ctx.quadraticCurveTo(dx + 5, dy - 5, dx + 3, dy + 4);
      ctx.quadraticCurveTo(dx + 1, dy + 9, dx - 2, dy + 9);
      ctx.quadraticCurveTo(dx - 5, dy + 3, dx - 4, dy - 6);
      ctx.fill();
      ctx.stroke();
    }
  } else if (crop.shape === 'roots') {
    for (const [dx, dy] of [[-11, 0], [1, 2], [12, 0]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 6, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(dx - 2, dy - 3, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = crop.fruit;
    }
  } else if (crop.shape === 'gourds') {
    for (const [dx, dy, r] of [[-13, 2, 9], [9, 3, 11]]) {
      ctx.beginPath();
      ctx.ellipse(dx, dy, r, r * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(dx, dy, r * 0.45, r * 0.82, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#5b7d3f';
      ctx.fillRect(dx - 1.5, dy - r * 0.82 - 4, 3, 5);
      ctx.fillStyle = crop.fruit;
    }
  } else {
    // mint: pale sprig tips
    for (const [dx, dy] of [[-11, -18], [0, -24], [11, -18], [-5, -12], [6, -12]]) {
      drawLeaf(ctx, dx, dy, 9, -Math.PI / 2 + dx * 0.02, crop.fruit);
    }
  }
  ctx.restore();
}

function drawWeatherIcon(ctx, id, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (id === 'sun') {
    ctx.fillStyle = '#f7c948';
    ctx.strokeStyle = '#e0a813';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
      ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'rain') {
    ctx.fillStyle = '#9db8c9';
    ctx.beginPath();
    ctx.arc(-5, 0, 7, 0, Math.PI * 2);
    ctx.arc(4, -2, 8, 0, Math.PI * 2);
    ctx.arc(9, 1, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4db2e8';
    ctx.lineWidth = 2.4;
    for (const dx of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.moveTo(dx, 7);
      ctx.lineTo(dx - 2, 14);
      ctx.stroke();
    }
  } else if (id === 'drought') {
    ctx.fillStyle = '#e8833a';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b85c14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 11);
    ctx.lineTo(-2, 14);
    ctx.lineTo(2, 11);
    ctx.lineTo(6, 14);
    ctx.stroke();
  } else if (id === 'storm') {
    ctx.fillStyle = '#5a6d85';
    ctx.beginPath();
    ctx.arc(-5, -2, 7, 0, Math.PI * 2);
    ctx.arc(4, -4, 8, 0, Math.PI * 2);
    ctx.arc(9, -1, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7c948';
    ctx.beginPath();
    ctx.moveTo(1, 2);
    ctx.lineTo(-3, 9);
    ctx.lineTo(1, 9);
    ctx.lineTo(-2, 15);
    ctx.lineTo(5, 7);
    ctx.lineTo(1, 7);
    ctx.lineTo(4, 2);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'heat') {
    ctx.fillStyle = '#e5534b';
    ctx.beginPath();
    ctx.arc(0, -2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e5534b';
    ctx.lineWidth = 2;
    for (const dx of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.moveTo(dx, 9);
      ctx.quadraticCurveTo(dx - 2.4, 12, dx, 15);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = '#7fd0f7';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 12, Math.sin(a) * 12);
      ctx.stroke();
    }
    ctx.fillStyle = '#dff6ff';
    ctx.beginPath();
    ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCalendar(ctx, world) {
  const x = 16;
  const y = 10;
  const w = 560;
  const h = 78;
  panel(ctx, x, y, w, h, null);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 15px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('SEASON CALENDAR', x + 12, y + 20);
  ctx.font = '13px ' + FONT;
  ctx.fillText('Day ' + Math.min(world.day, YEAR_DAYS) + ' of ' + YEAR_DAYS, x + 170, y + 20);
  ctx.fillStyle = '#b8860b';
  ctx.font = 'bold 11px ' + FONT;
  ctx.fillText('★ = fair day (12 fairs)', x + 262, y + 20);
  const segW = (w - 24) / 4;
  const curSeason = seasonIndexOfDay(world.day);
  for (let s = 0; s < 4; s++) {
    const sx = x + 12 + s * segW;
    ctx.fillStyle = SEASONS[s].tint;
    roundRect(ctx, sx, y + 28, segW - 6, 16, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(SEASONS[s].name.toUpperCase(), sx + (segW - 6) / 2, y + 40);
    for (let d = 0; d < DAYS_PER_SEASON; d++) {
      const dayNum = s * DAYS_PER_SEASON + d + 1;
      const cx = sx + 12 + d * ((segW - 30) / 6);
      const cy = y + 58;
      const isToday = dayNum === world.day;
      ctx.beginPath();
      ctx.arc(cx, cy, isToday ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = dayNum < world.day ? '#8a7a5a' : isToday ? '#f2b33d' : '#e8dcc0';
      ctx.fill();
      if (isToday) {
        ctx.strokeStyle = '#b02a24';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.ink;
      ctx.font = '9px ' + FONT;
      ctx.fillText(String(d + 1), cx, cy + 3);
      // Fair days carry a gold star over their calendar dot.
      if (fairOfDay(dayNum)) {
        ctx.fillStyle = '#b8860b';
        ctx.font = 'bold 10px ' + FONT;
        ctx.fillText('★', cx, cy + 13);
      }
    }
    if (s === curSeason) {
      ctx.strokeStyle = '#b02a24';
      ctx.lineWidth = 2;
      roundRect(ctx, sx - 2, y + 26, segW - 2, 46, 8);
      ctx.stroke();
    }
  }
  ctx.textAlign = 'left';
}

function drawTopRight(ctx, world) {
  const x = 588;
  const y = 10;
  const w = 296;
  const h = 78;
  panel(ctx, x, y, w, h, null);
  drawWeatherIcon(ctx, world.weather, x + 24, y + 21, 0.9);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 14.5px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('Today: ' + WEATHERS[world.weather].name, x + 44, y + 20);
  // Today's hollow event, named beside the weather.
  const ev = EVENTS[world.event || 'none'];
  ctx.fillStyle = world.event && world.event !== 'none' ? '#6d4fc2' : '#8a7a5a';
  ctx.font = 'bold 11.5px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillText(world.event && world.event !== 'none' ? '✦ ' + ev.name : 'no hollow event', x + w - 12, y + 20);
  ctx.textAlign = 'left';
  // The 3-day forecast strip: tomorrow and the day after, icon + name.
  ctx.fillStyle = '#6b5a3e';
  ctx.font = 'bold 10.5px ' + FONT;
  ctx.fillText('Forecast', x + 12, y + 41);
  drawWeatherIcon(ctx, world.forecast, x + 74, y + 38, 0.62);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '11.5px ' + FONT;
  ctx.fillText('Tmr: ' + WEATHERS[world.forecast].name, x + 88, y + 41);
  drawWeatherIcon(ctx, world.forecast2 || world.forecast, x + 196, y + 38, 0.62);
  ctx.fillText('+2: ' + WEATHERS[world.forecast2 || world.forecast].name, x + 210, y + 41);
  // Day progress: a sun travelling its arc.
  const frac = clamp(world.dayTime / TUNING.dayLength, 0, 1);
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + 40, y + 74, 26, Math.PI, 0);
  ctx.stroke();
  const a = Math.PI + frac * Math.PI;
  ctx.fillStyle = '#f7c948';
  ctx.beginPath();
  ctx.arc(x + 40 + Math.cos(a) * 26, y + 74 + Math.sin(a) * 26, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '12px ' + FONT;
  ctx.fillText(frac > 0.85 ? 'Dusk — sleep soon' : 'Daylight', x + 84, y + 70);
  // Coins, reputation, stamina, can.
  ctx.font = 'bold 16px ' + FONT;
  ctx.fillStyle = '#b8860b';
  ctx.fillText('● ' + world.coins, x + 190, y + 66);
  ctx.fillStyle = '#6d4fc2';
  ctx.font = 'bold 13px ' + FONT;
  ctx.fillText('Rep ' + world.rep, x + 246, y + 66);
}

function drawBed(ctx, world, i, t, hoverBed) {
  const bed = world.beds[i];
  const r = bedRect(i);
  // Drop shadow + wooden frame with plank lines and corner posts.
  ctx.fillStyle = 'rgba(34,51,31,0.25)';
  roundRect(ctx, r.x - 1, r.y + 2, r.w + 6, r.h + 6, 9);
  ctx.fill();
  ctx.fillStyle = '#7a5230';
  roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(52,32,12,0.45)';
  ctx.lineWidth = 1.4;
  for (const px of [r.x + 30, r.x + 62, r.x + 94]) {
    ctx.beginPath();
    ctx.moveTo(px, r.y - 3);
    ctx.lineTo(px, r.y + 1);
    ctx.moveTo(px, r.y + r.h - 1);
    ctx.lineTo(px, r.y + r.h + 3);
    ctx.stroke();
  }
  ctx.fillStyle = '#5b3a22';
  for (const [px, py] of [[r.x - 3, r.y - 3], [r.x + r.w - 3, r.y - 3], [r.x - 3, r.y + r.h - 3], [r.x + r.w - 3, r.y + r.h - 3]]) {
    roundRect(ctx, px, py, 7, 7, 2);
    ctx.fill();
  }
  // Soil colour follows moisture; grass beds are green.
  if (bed.state === 'grass') {
    ctx.fillStyle = mixColor(seasonOf(world).tint, '#5da24a', 0.4);
    roundRect(ctx, r.x, r.y, r.w, r.h, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,110,46,0.6)';
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 5; k++) {
      const gx = r.x + 14 + k * 26 + ((i * 7 + k * 13) % 9);
      ctx.beginPath();
      ctx.moveTo(gx, r.y + r.h - 12);
      ctx.quadraticCurveTo(gx + 3, r.y + r.h - 26, gx + 7, r.y + r.h - 30);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,248,231,0.85)';
    ctx.font = '11px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('hoe to till', r.x + r.w / 2, r.y + r.h / 2 + 4);
  } else {
    // Painterly soil: vertical moisture gradient (dark wet base, lighter
    // worked top) plus deterministic speckle so no two beds look flat.
    const soilGrad = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    soilGrad.addColorStop(0, mixColor(PALETTE.soilDry, PALETTE.soilWet, bed.moisture * 0.75));
    soilGrad.addColorStop(1, mixColor(PALETTE.soilDry, PALETTE.soilWet, Math.min(1, bed.moisture + 0.18)));
    ctx.fillStyle = soilGrad;
    roundRect(ctx, r.x, r.y, r.w, r.h, 6);
    ctx.fill();
    let sp = i * 7919 + 104729;
    for (let k = 0; k < 26; k++) {
      sp = (sp * 1103515245 + 12345) % 2147483648;
      const sx = r.x + 6 + (sp % (r.w - 12));
      sp = (sp * 1103515245 + 12345) % 2147483648;
      const sy = r.y + 6 + (sp % (r.h - 26));
      ctx.fillStyle = k % 3 === 0 ? 'rgba(255,230,190,0.16)' : 'rgba(46,28,10,0.20)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 2.2 + (k % 3), 1.3, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Tilled rows with a lit ridge above each furrow.
    for (let row = 0; row < 3; row++) {
      const ry = r.y + 26 + row * 26;
      ctx.strokeStyle = 'rgba(255,226,180,0.20)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r.x + 8, ry - 3);
      ctx.lineTo(r.x + r.w - 8, ry - 3);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(60,38,18,0.38)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(r.x + 8, ry);
      ctx.lineTo(r.x + r.w - 8, ry);
      ctx.stroke();
    }
    // Wet sheen: stored water glints on the soil surface.
    if (bed.moisture > 0.55) {
      ctx.fillStyle = 'rgba(160,215,250,' + ((bed.moisture - 0.55) * 0.35) + ')';
      roundRect(ctx, r.x + 4, r.y + r.h - 30, r.w - 8, 12, 6);
      ctx.fill();
    }
    if (bed.state === 'tilled') {
      ctx.fillStyle = 'rgba(255,248,231,0.8)';
      ctx.font = '11px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('sow seeds', r.x + r.w / 2, r.y + r.h / 2 + 4);
    }
  }

  if (bed.state === 'planted') {
    const crop = CROPS[bed.crop];
    const stage = stageOf(bed.growth);
    const spots = plantSpots(i);
    const scale = stage === 0 ? 0.95 : stage === 1 ? 1.18 : stage === 2 ? 1.34 : 1.56;
    for (const s of spots) {
      drawPlant(ctx, crop, stage, r.x + r.w / 2 + s.dx, r.y + 60 + s.dy, scale, bed.wilted, t);
    }
    // Watering splash: rings + droplets where the can's spray lands.
    if (bed.waterFx > 0) {
      const cx = r.x + r.w / 2;
      const cy = r.y + 58;
      ctx.save();
      ctx.strokeStyle = 'rgba(127,208,247,0.8)';
      ctx.lineWidth = 2.2;
      for (let k = 0; k < 3; k++) {
        const rr = 10 + ((t * 46 + k * 14) % 30);
        ctx.globalAlpha = Math.max(0, 0.85 - rr / 42);
        ctx.beginPath();
        ctx.ellipse(cx, cy + 8, rr * 1.5, rr * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#7fd0f7';
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 + t * 3;
        const d = 14 + ((k * 17 + Math.floor(t * 40)) % 26);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * d * 1.4, cy + Math.sin(a) * d * 0.45 - 6, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    // Salt ring: a dotted white ring on the soil while it keeps snails
    // off, tagged at the bed's top-right (below the NET tag if both).
    if (world.day <= bed.saltUntil) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(r.x + r.w / 2, r.y + 64, 46, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    // Crow net: pale arcs over the crop so the protection reads at once.
    if (bed.netted) {
      ctx.save();
      ctx.strokeStyle = 'rgba(235,248,255,0.9)';
      ctx.lineWidth = 1.8;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(r.x + 10, r.y + 62);
        ctx.quadraticCurveTo(r.x + r.w / 2 + k * 30, r.y + 2, r.x + r.w - 10, r.y + 62);
        ctx.stroke();
      }
      for (const fy of [26, 40, 52]) {
        ctx.beginPath();
        ctx.moveTo(r.x + 12, r.y + fy + 18);
        ctx.quadraticCurveTo(r.x + r.w / 2, r.y + fy - 8, r.x + r.w - 12, r.y + fy + 18);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Mulch: pale straw flecks scattered on the soil while it holds water.
    if (world.day <= bed.mulchUntil) {
      ctx.save();
      ctx.strokeStyle = 'rgba(232,211,160,0.95)';
      ctx.lineWidth = 2;
      for (let k = 0; k < 9; k++) {
        const fx = r.x + 16 + ((k * 29) % 92);
        const fy = r.y + 52 + ((k * 17) % 26);
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + 9, fy - 3);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Lamp: a warm glow and a little lantern on a stake at the bed's
    // top-left corner while it lights the bed.
    if (world.day <= bed.lampUntil) {
      ctx.save();
      const glow = ctx.createRadialGradient(r.x + 18, r.y + 26, 2, r.x + 18, r.y + 26, 46);
      glow.addColorStop(0, 'rgba(255,214,110,0.55)');
      glow.addColorStop(1, 'rgba(255,214,110,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(r.x + 18, r.y + 26, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6e4a2c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(r.x + 18, r.y + 44);
      ctx.lineTo(r.x + 18, r.y + 30);
      ctx.stroke();
      ctx.fillStyle = '#f7c948';
      roundRect(ctx, r.x + 11, r.y + 16, 14, 15, 3);
      ctx.fill();
      ctx.strokeStyle = '#8a5f38';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(r.x + 18, r.y + 23, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Protection tags stacked at the bed's top-right: NET, SALT, MULCH,
    // LAMP, plus the bed-journal tags ROT +15% / TIRED — each shown
    // only while its effect is active.
    {
      const tags = [];
      if (bed.netted) tags.push({ text: 'NET ✓', bg: '#2f7fb8', fg: '#ffffff' });
      if (world.day <= bed.saltUntil) tags.push({ text: 'SALT ✓', bg: '#f4f6f8', fg: '#2f5d7d' });
      if (world.day <= bed.mulchUntil) tags.push({ text: 'MULCH ✓', bg: '#c9a86a', fg: '#ffffff' });
      if (world.day <= bed.lampUntil) tags.push({ text: 'LAMP ✓', bg: '#f2b33d', fg: '#ffffff' });
      if (bed.rotBonus) tags.push({ text: 'ROT +15%', bg: '#2f7d3c', fg: '#ffffff' });
      else if (bed.tired) tags.push({ text: 'TIRED', bg: '#8a5f38', fg: '#ffffff' });
      tags.forEach((tag, ti) => {
        const tagY = r.y + 23 + ti * 17;
        ctx.fillStyle = tag.bg;
        roundRect(ctx, r.x + r.w - 61, tagY, 56, 15, 8);
        ctx.fill();
        ctx.fillStyle = tag.fg;
        ctx.font = 'bold 9.5px ' + FONT;
        ctx.textAlign = 'center';
        ctx.fillText(tag.text, r.x + r.w - 33, tagY + 11.5);
      });
    }
    // Soil-moisture carry-over bar (blue, above the growth bar): the water
    // stored in this bed, which persists overnight until it dries out.
    ctx.fillStyle = 'rgba(20,40,60,0.55)';
    roundRect(ctx, r.x + 8, r.y + r.h - 27, r.w - 16, 6, 3);
    ctx.fill();
    ctx.fillStyle = bed.moisture < TUNING.dryThreshold ? '#e5534b' : '#4db2e8';
    roundRect(ctx, r.x + 8, r.y + r.h - 27, Math.max(4, (r.w - 16) * clamp(bed.moisture, 0, 1)), 6, 3);
    ctx.fill();
    // Growth bar + name/stage label.
    ctx.fillStyle = 'rgba(34,51,31,0.55)';
    roundRect(ctx, r.x + 8, r.y + r.h - 16, r.w - 16, 7, 3);
    ctx.fill();
    ctx.fillStyle = stage === RIPE_STAGE ? '#f2b33d' : '#7ec850';
    roundRect(ctx, r.x + 8, r.y + r.h - 16, (r.w - 16) * clamp(bed.growth, 0, 1), 7, 3);
    ctx.fill();
    // Stage ticks on the growth bar: bud and bloom thresholds stay legible.
    ctx.fillStyle = 'rgba(255,248,231,0.75)';
    for (const th of [0.16, 0.38, 0.62]) ctx.fillRect(r.x + 8 + (r.w - 16) * th, r.y + r.h - 16, 1.6, 7);
    // Name/stage label on a dark pill so it never fights the crop art.
    // Ripe beds show the name only — the gold RIPE pill carries the stage.
    const labelText = stage === RIPE_STAGE ? crop.name : crop.name + ' · ' + STAGE_NAMES[stage];
    ctx.font = 'bold 11px ' + FONT;
    const labelW = ctx.measureText(labelText).width + 12;
    ctx.fillStyle = 'rgba(34,51,31,0.72)';
    roundRect(ctx, r.x + 5, r.y + 4, labelW, 16, 7);
    ctx.fill();
    ctx.fillStyle = '#fff8e7';
    ctx.textAlign = 'left';
    ctx.fillText(labelText, r.x + 11, r.y + 16);
    // Moisture droplet marking the blue carry-over bar, bottom-right.
    ctx.fillStyle = bed.moisture < TUNING.dryThreshold ? '#e5534b' : '#4db2e8';
    ctx.beginPath();
    ctx.moveTo(r.x + r.w - 12, r.y + r.h - 42);
    ctx.quadraticCurveTo(r.x + r.w - 6, r.y + r.h - 34, r.x + r.w - 12, r.y + r.h - 30);
    ctx.quadraticCurveTo(r.x + r.w - 18, r.y + r.h - 34, r.x + r.w - 12, r.y + r.h - 42);
    ctx.fill();
    // One status pill at the bed's lower left, above the bars: crossed
    // beats prize beats thirsty beats compost. (The protection tags
    // own the upper right, so the two never overlap.)
    if (bed.crossedWith) {
      const label = '✿→ ' + CROPS[bed.crossedWith].name;
      ctx.font = 'bold 11px ' + FONT;
      const w = ctx.measureText(label).width + 14;
      ctx.fillStyle = '#6d4fc2';
      roundRect(ctx, r.x + 5, r.y + 52, w, 17, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(label, r.x + 12, r.y + 65);
    } else if (stage === RIPE_STAGE && prizeStars(bed) >= 3) {
      // A ripe 3-star crop is fair-ready: the judges would love it.
      ctx.fillStyle = '#f2b33d';
      roundRect(ctx, r.x + 5, r.y + 52, 84, 17, 8);
      ctx.fill();
      ctx.strokeStyle = '#b8860b';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#5a3d08';
      ctx.font = 'bold 11px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText('PRIZE ★★★', r.x + 12, r.y + 65);
    } else if (bed.wilted) {
      ctx.fillStyle = '#e5534b';
      roundRect(ctx, r.x + 5, r.y + 52, 66, 17, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText('THIRSTY!', r.x + 12, r.y + 65);
    } else if (bed.composted) {
      ctx.fillStyle = '#5b7d3f';
      roundRect(ctx, r.x + 5, r.y + 52, 74, 17, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText('+ compost', r.x + 12, r.y + 65);
    }
    if (stage === RIPE_STAGE) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      ctx.strokeStyle = 'rgba(242,179,61,' + (0.5 + pulse * 0.5) + ')';
      ctx.lineWidth = 3;
      roundRect(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, 7);
      ctx.stroke();
      // Gold RIPE pill straddling the top frame — clear of long crop
      // names (Emberpepper) in the label row below it.
      ctx.fillStyle = '#f2b33d';
      roundRect(ctx, r.x + r.w - 52, r.y - 9, 47, 16, 7);
      ctx.fill();
      ctx.strokeStyle = '#b8860b';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#5a3d08';
      ctx.font = 'bold 11px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('RIPE ★', r.x + r.w - 28, r.y + 3);
    }
    if (bed.pest) {
      const p = bed.pest;
      const kind = p.kind || 'aphid';
      const bob = Math.sin(p.wobble) * 2;
      if (kind === 'aphid') {
        ctx.fillStyle = '#3a2b4f';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + bob, 8, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e5534b';
        ctx.beginPath();
        ctx.arc(p.x - 3, p.y + bob - 2, 1.8, 0, Math.PI * 2);
        ctx.arc(p.x + 3, p.y + bob - 2, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#3a2b4f';
        ctx.lineWidth = 1.6;
        for (const sgn of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(p.x + sgn * 6, p.y + bob + 3);
          ctx.lineTo(p.x + sgn * 11, p.y + bob + 7);
          ctx.stroke();
        }
      } else if (kind === 'mite') {
        // A crawling cluster of tiny orange mites.
        ctx.fillStyle = '#e8833a';
        ctx.strokeStyle = '#b85c14';
        ctx.lineWidth = 1.2;
        for (let k = 0; k < 6; k++) {
          const mx2 = p.x + ((k * 37) % 26) - 13 + Math.sin(p.wobble + k * 2.1) * 2;
          const my2 = p.y + ((k * 23) % 16) - 8 + bob;
          ctx.beginPath();
          ctx.arc(mx2, my2, 3.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(mx2 - 4, my2 + 3);
          ctx.lineTo(mx2 + 4, my2 + 3);
          ctx.stroke();
        }
      } else if (kind === 'snail') {
        // Slime trail, soft body, spiral shell, eye stalks.
        ctx.strokeStyle = 'rgba(200,240,220,0.75)';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(p.x - 22, p.y + 8);
        ctx.quadraticCurveTo(p.x - 8, p.y + 12, p.x + 4, p.y + 7);
        ctx.stroke();
        ctx.fillStyle = '#b8c98a';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 5 + bob * 0.3, 13, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c98f3d';
        ctx.beginPath();
        ctx.arc(p.x - 3, p.y - 2 + bob * 0.3, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#8f5f1e';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(p.x - 3, p.y - 2 + bob * 0.3, 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.x - 3, p.y - 2 + bob * 0.3, 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#b8c98a';
        ctx.lineWidth = 2;
        for (const sgn of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(p.x + 10, p.y + 2);
          ctx.lineTo(p.x + 14 + sgn * 2, p.y - 7);
          ctx.stroke();
          ctx.fillStyle = '#3a2b1f';
          ctx.beginPath();
          ctx.arc(p.x + 14 + sgn * 2, p.y - 8, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === 'mole') {
        // A fresh mound with the mole's nose and claws poking out.
        ctx.fillStyle = '#6e4a2c';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 8, 20, 9, 0, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#4a3a3a';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - 2 + bob, 9, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e8a0a0';
        ctx.beginPath();
        ctx.arc(p.x, p.y + 1 + bob, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e8dcc0';
        ctx.lineWidth = 1.8;
        for (const sgn of [-1, 1]) {
          for (let k = 0; k < 3; k++) {
            ctx.beginPath();
            ctx.moveTo(p.x + sgn * 8, p.y + 4 + bob);
            ctx.lineTo(p.x + sgn * (12 + k * 2), p.y + 8 + bob);
            ctx.stroke();
          }
        }
      } else if (kind === 'blight') {
        // Rust blight: orange-brown pustules with yellow halos blooming
        // across the leaves.
        for (let k = 0; k < 6; k++) {
          const bx = p.x + ((k * 31) % 40) - 20 + Math.sin(p.wobble + k) * 1.5;
          const by = p.y + ((k * 19) % 24) - 14 + bob * 0.4;
          ctx.fillStyle = 'rgba(247,201,72,0.75)';
          ctx.beginPath();
          ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#c65a1e';
          ctx.beginPath();
          ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#8a3a10';
          ctx.beginPath();
          ctx.arc(bx - 1, by - 1, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Pest label on its own pill, clamped inside the bed so it never
      // garbles against the crop art or the name label. The pill names
      // the pest; the tool bar and help name its counter.
      const pillText = { aphid: 'APHID!', mite: 'MITES!', snail: 'SNAIL!', mole: 'MOLE!', blight: 'BLIGHT!' }[kind] || 'PEST!';
      const pillColor = { aphid: '#e5534b', mite: '#e8833a', snail: '#2f8f6e', mole: '#7a4a2c', blight: '#c65a1e' }[kind] || '#e5534b';
      ctx.font = 'bold 10.5px ' + FONT;
      const aw = ctx.measureText(pillText).width + 14;
      const ax = clamp(p.x - aw / 2, r.x + 4, r.x + r.w - aw - 4);
      const ay = clamp(p.y + bob - 26, r.y + 26, r.y + r.h - 46);
      ctx.fillStyle = pillColor;
      roundRect(ctx, ax, ay, aw, 16, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(pillText, ax + aw / 2, ay + 12);
    }
  }

  if (hoverBed === i) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    roundRect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 9);
    ctx.stroke();
  }
}

function drawSynergyLinks(ctx, world, t) {
  ctx.save();
  ctx.strokeStyle = 'rgba(126,200,80,0.55)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([6, 5]);
  ctx.lineDashOffset = -t * 14;
  for (let i = 0; i < world.beds.length; i++) {
    const a = world.beds[i];
    if (a.state !== 'planted') continue;
    for (const j of neighbours(i)) {
      if (j <= i) continue;
      const b = world.beds[j];
      if (b.state === 'planted' && b.crop !== a.crop) {
        const ca = bedCenter(i);
        const cb = bedCenter(j);
        ctx.beginPath();
        ctx.moveTo(ca.x, ca.y - 8);
        ctx.lineTo(cb.x, cb.y - 8);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawCrossLinks(ctx, world, t) {
  for (const bee of world.bees) {
    if (!bee.pair) continue;
    const [ai, bi] = bee.pair;
    const ca = bedCenter(ai);
    const cb = bedCenter(bi);
    const need = beeNeedSeconds(world);
    const frac = clamp(bee.progress / need, 0, 1);
    const mx = (ca.x + cb.x) / 2;
    const my = Math.min(ca.y, cb.y) - 88;
    ctx.save();
    // Glowing pollen arc: wide soft underlay, bright dashed core, pollen dots.
    ctx.strokeStyle = 'rgba(155,126,222,0.28)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(ca.x, ca.y - 30);
    ctx.quadraticCurveTo(mx, my, cb.x, cb.y - 30);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(155,126,222,0.95)';
    ctx.lineWidth = 3.4;
    ctx.setLineDash([5, 5]);
    ctx.lineDashOffset = -t * 22;
    ctx.beginPath();
    ctx.moveTo(ca.x, ca.y - 30);
    ctx.quadraticCurveTo(mx, my, cb.x, cb.y - 30);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffe97a';
    for (let k = 0; k < 5; k++) {
      const u = ((k / 5 + t * 0.14) % 1);
      const px = (1 - u) * (1 - u) * ca.x + 2 * (1 - u) * u * mx + u * u * cb.x;
      const py = (1 - u) * (1 - u) * (ca.y - 30) + 2 * (1 - u) * u * my + u * u * (cb.y - 30);
      ctx.beginPath();
      ctx.arc(px, py, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Progress pill: the hook, readable at thumbnail size. It rides the
    // arc's midpoint, clamped below the title strip (ends y=116) and
    // above the top-row bed labels (start y=142), so nothing overlaps.
    const pillW = 138;
    const midY = 0.25 * (ca.y - 30) + 0.5 * my + 0.25 * (cb.y - 30);
    const pillY = clamp(midY - 11, 119, VIEW_H - 60);
    ctx.fillStyle = '#6d4fc2';
    roundRect(ctx, mx - pillW / 2, pillY, pillW, 22, 11);
    ctx.fill();
    ctx.strokeStyle = '#e6dcff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('BEE CROSS ' + Math.round(frac * 100) + '%', mx, pillY + 15.5);
    ctx.restore();
  }
}

// Gold dashed outlines on today's Cross Contract parents — the day's plan,
// visible on the field itself.
function drawContractTargets(ctx, world, t) {
  const c = world.contract;
  if (!c || c.done) return;
  ctx.save();
  for (const i of contractPairBeds(world)) {
    if (i < 0) continue;
    const r = bedRect(i);
    // Soft gold glow under a bold dashed outline, plus corner ticks, so
    // today's contract pair reads at thumbnail size.
    ctx.strokeStyle = 'rgba(242,179,61,0.30)';
    ctx.lineWidth = 8;
    ctx.setLineDash([]);
    roundRect(ctx, r.x - 5, r.y - 5, r.w + 10, r.h + 10, 9);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(242,179,61,0.98)';
    ctx.lineWidth = 3.4;
    ctx.setLineDash([8, 5]);
    ctx.lineDashOffset = -t * 10;
    roundRect(ctx, r.x - 5, r.y - 5, r.w + 10, r.h + 10, 9);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f2b33d';
    for (const [cx, cy] of [[r.x - 5, r.y - 5], [r.x + r.w + 5, r.y - 5], [r.x - 5, r.y + r.h + 5], [r.x + r.w + 5, r.y + r.h + 5]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// The daytime crow: black body, flapping wing, and a steal-timer bar so
// the player can see exactly how long they have to net the bed.
function drawCrow(ctx, world, t) {
  const crow = world.crow;
  if (!crow) return;
  const flap = crow.perched ? Math.sin(crow.wobble) * 0.12 : Math.sin(t * 18) * 0.7;
  ctx.save();
  ctx.translate(crow.x, crow.y + (crow.perched ? Math.sin(crow.wobble * 1.4) * 1.5 : 0));
  ctx.scale(1.5, 1.5);
  // Tail.
  ctx.fillStyle = '#23232e';
  ctx.beginPath();
  ctx.moveTo(8, 2);
  ctx.lineTo(20, 7);
  ctx.lineTo(19, 11);
  ctx.lineTo(7, 7);
  ctx.closePath();
  ctx.fill();
  // Body + wing.
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 8, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#34344a';
  ctx.save();
  ctx.rotate(-0.4 - flap);
  ctx.beginPath();
  ctx.ellipse(-1, -5, 11, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Head, beak, eye.
  ctx.fillStyle = '#23232e';
  ctx.beginPath();
  ctx.arc(-11, -6, 5.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2b33d';
  ctx.beginPath();
  ctx.moveTo(-16, -7);
  ctx.lineTo(-22, -4.6);
  ctx.lineTo(-16, -3.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-12.4, -7.4, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e5534b';
  ctx.beginPath();
  ctx.arc(-12.4, -7.4, 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (crow.perched) {
    const frac = clamp(crow.timer / TUNING.crowStealSeconds, 0, 1);
    ctx.fillStyle = 'rgba(34,51,31,0.7)';
    roundRect(ctx, crow.x - 30, crow.y - 34, 60, 7, 3);
    ctx.fill();
    ctx.fillStyle = frac < 0.3 ? '#e5534b' : '#f2b33d';
    roundRect(ctx, crow.x - 30, crow.y - 34, Math.max(4, 60 * frac), 7, 3);
    ctx.fill();
    ctx.font = 'bold 11px ' + FONT;
    const label = 'CROW! NET (9)';
    const w = ctx.measureText(label).width + 14;
    ctx.fillStyle = '#23232e';
    roundRect(ctx, crow.x - w / 2, crow.y - 54, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(label, crow.x, crow.y - 41.5);
  }
}

function drawBee(ctx, bee, t) {
  ctx.save();
  ctx.translate(bee.x, bee.y + Math.sin(bee.wobble * 1.7) * 2);
  ctx.scale(1.78, 1.78);
  // Wings.
  const flap = Math.sin(t * 40 + bee.wobble) * 0.5;
  ctx.fillStyle = 'rgba(230,245,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(-3, -6, 6, 3, -0.5 - flap * 0.3, 0, Math.PI * 2);
  ctx.ellipse(4, -6, 6, 3, 0.5 + flap * 0.3, 0, Math.PI * 2);
  ctx.fill();
  // Body with stripes.
  ctx.fillStyle = PALETTE.beeBody;
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2b1f';
  ctx.fillRect(-4, -5.4, 2.6, 10.8);
  ctx.fillRect(1.4, -5.4, 2.6, 10.8);
  ctx.beginPath();
  ctx.arc(7.5, -1, 1.6, 0, Math.PI * 2);
  ctx.fill();
  if (bee.pollen) {
    ctx.fillStyle = '#ffe97a';
    ctx.beginPath();
    ctx.arc(-2, 5, 2.6, 0, Math.PI * 2);
    ctx.arc(2, 5.6, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawToolInHand(ctx, tool, x, y, facing, watering, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  if (tool === 'can') {
    // A big, unmistakable watering can: brass-blue body, long spout with a
    // rose head, arched handle — readable at thumbnail size.
    ctx.rotate(watering ? -0.55 : -0.12);
    ctx.fillStyle = '#3f9fd8';
    roundRect(ctx, -4, -7, 24, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#2f7fb8';
    ctx.fillRect(-4, -11, 24, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    roundRect(ctx, -1, -5, 5, 14, 2);
    ctx.fill();
    // Spout with rose head.
    ctx.strokeStyle = '#2f7fb8';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(18, 3);
    ctx.lineTo(33, -7);
    ctx.stroke();
    ctx.fillStyle = '#1f6396';
    ctx.beginPath();
    ctx.ellipse(35, -8, 6, 4, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7fd0f7';
    for (const [dx, dy] of [[-2, -1], [1, 1], [3, -2]]) {
      ctx.beginPath();
      ctx.arc(35 + dx, -8 + dy, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    // Handle.
    ctx.strokeStyle = '#1f6396';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(3, -10, 7.5, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
    return { spoutX: x + facing * 37, spoutY: y - 14 };
  }
  if (tool === 'hoe') {
    ctx.rotate(-0.6);
    ctx.strokeStyle = '#8a5f38';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(20, -16);
    ctx.stroke();
    ctx.fillStyle = '#9db8c9';
    ctx.beginPath();
    ctx.moveTo(18, -18);
    ctx.lineTo(28, -12);
    ctx.lineTo(22, -6);
    ctx.lineTo(16, -12);
    ctx.closePath();
    ctx.fill();
  } else if (tool === 'seeds') {
    ctx.fillStyle = '#c9a86a';
    roundRect(ctx, -2, -4, 15, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#8a5f38';
    ctx.fillRect(-2, -7, 15, 4);
    ctx.fillStyle = '#5cb85c';
    ctx.beginPath();
    ctx.arc(5, 3, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (tool === 'compost') {
    ctx.fillStyle = '#6e4a2c';
    roundRect(ctx, -3, -3, 17, 13, 3);
    ctx.fill();
    ctx.fillStyle = '#4d8f33';
    ctx.beginPath();
    ctx.ellipse(5, -4, 8, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (tool === 'harvest') {
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(6, -2, 8, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#a87f45';
    ctx.beginPath();
    ctx.moveTo(-3, -2);
    ctx.lineTo(15, -2);
    ctx.lineTo(12, 10);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e5534b';
    ctx.beginPath();
    ctx.arc(3, -4, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2b33d';
    ctx.beginPath();
    ctx.arc(9, -5, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (tool === 'spray') {
    // Neem spray bottle with a trigger nozzle and a mist fan.
    ctx.fillStyle = '#7ec850';
    roundRect(ctx, -3, -6, 13, 17, 4);
    ctx.fill();
    ctx.fillStyle = '#4d8f33';
    ctx.fillRect(0, -12, 7, 7);
    ctx.strokeStyle = '#2f5d22';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(7, -11);
    ctx.lineTo(16, -8);
    ctx.stroke();
    ctx.fillStyle = 'rgba(200,245,180,0.85)';
    for (let k = 0; k < 6; k++) {
      ctx.beginPath();
      ctx.arc(20 + k * 3.4, -8 + Math.sin(k * 2.4 + t * 6) * 4, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tool === 'salt') {
    // Salt shaker pouring a white ring of grains.
    ctx.fillStyle = '#f4f6f8';
    roundRect(ctx, -2, -8, 12, 16, 3);
    ctx.fill();
    ctx.fillStyle = '#9db8c9';
    ctx.fillRect(-2, -12, 12, 5);
    ctx.fillStyle = '#2f7fb8';
    ctx.font = 'bold 7px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('SALT', 4, 3);
    ctx.fillStyle = '#ffffff';
    for (let k = 0; k < 7; k++) {
      ctx.beginPath();
      ctx.arc(8 + (k % 3) * 3, 10 + Math.floor(k / 3) * 4 + Math.sin(t * 8 + k) * 1, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tool === 'net') {
    // A hoop net: ring with cross strands on a handle.
    ctx.strokeStyle = '#8a5f38';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(10, -4);
    ctx.stroke();
    ctx.strokeStyle = '#eaf6ff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(17, -11, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.3;
    for (const off of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.moveTo(17 + off, -20);
      ctx.lineTo(17 + off, -2);
      ctx.moveTo(8, -11 + off);
      ctx.lineTo(26, -11 + off);
      ctx.stroke();
    }
  } else if (tool === 'prune') {
    // Pruning shears: two crossed blades with red handles.
    ctx.strokeStyle = '#9db8c9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(2, 4);
    ctx.lineTo(18, -12);
    ctx.moveTo(2, -8);
    ctx.lineTo(18, 2);
    ctx.stroke();
    ctx.strokeStyle = '#e5534b';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(0, 6, 3.4, 0, Math.PI * 2);
    ctx.arc(0, -9, 3.4, 0, Math.PI * 2);
    ctx.stroke();
  } else if (tool === 'mulch') {
    // A sack of straw mulch with golden flecks spilling out.
    ctx.fillStyle = '#c9a86a';
    roundRect(ctx, -3, -4, 16, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#8a5f38';
    ctx.fillRect(-3, -7, 16, 4);
    ctx.strokeStyle = '#e8d3a0';
    ctx.lineWidth = 2;
    for (const [dx, dy] of [[2, 0], [7, -2], [11, 1]]) {
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx + 6, dy - 3);
      ctx.stroke();
    }
  } else if (tool === 'lamp') {
    // A lit lantern on a short stake.
    ctx.strokeStyle = '#6e4a2c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(4, 10);
    ctx.lineTo(4, -2);
    ctx.stroke();
    ctx.fillStyle = '#f7c948';
    roundRect(ctx, -2, -14, 13, 13, 3);
    ctx.fill();
    ctx.strokeStyle = '#8a5f38';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(4.5, -7.5, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // shoo: a little fan
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath();
    ctx.moveTo(2, 6);
    ctx.lineTo(14, -10);
    ctx.lineTo(20, -4);
    ctx.lineTo(8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a5f38';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(4, 6);
    ctx.lineTo(16, -8);
    ctx.stroke();
  }
  ctx.restore();
  return null;
}

function drawGardener(ctx, world, t) {
  const g = world.gardener;
  const bob = g.moving ? Math.abs(Math.sin(g.walkPhase)) * 3 : Math.sin(t * 2) * 1;
  const x = g.x;
  const y = g.y - bob;
  // The gardener stands ~1.85x the old sprite: a foreground character
  // whose watering can and spray read clearly in the cover frame.
  const S = 1.85;
  const feetY = g.y + 16;
  // Shadow.
  ctx.fillStyle = 'rgba(34,51,31,0.32)';
  ctx.beginPath();
  ctx.ellipse(x, feetY + 2, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, feetY);
  ctx.scale(S, S);
  ctx.translate(-x, -feetY);
  const legSwing = g.moving ? Math.sin(g.walkPhase) * 6 : 0;
  // Legs + boots.
  ctx.fillStyle = '#4a6b8a';
  ctx.fillRect(x - 9 + legSwing * 0.4, y + 2, 7, 13);
  ctx.fillRect(x + 2 - legSwing * 0.4, y + 2, 7, 13);
  ctx.fillStyle = '#5b3a22';
  ctx.fillRect(x - 10 + legSwing * 0.4, y + 14, 9, 4);
  ctx.fillRect(x + 1 - legSwing * 0.4, y + 14, 9, 4);
  // Body: shirt + overalls.
  ctx.fillStyle = '#e8833a';
  roundRect(ctx, x - 11, y - 18, 22, 16, 5);
  ctx.fill();
  ctx.fillStyle = '#4a6b8a';
  roundRect(ctx, x - 11, y - 8, 22, 12, 4);
  ctx.fill();
  // Back arm.
  ctx.strokeStyle = '#f2c094';
  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.moveTo(x - g.facing * 9, y - 14);
  ctx.lineTo(x - g.facing * 15, y - 2 + (g.moving ? -legSwing * 0.4 : 0));
  ctx.stroke();
  // Head + straw hat.
  ctx.fillStyle = '#f2c094';
  ctx.beginPath();
  ctx.arc(x, y - 26, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2b1f';
  ctx.beginPath();
  ctx.arc(x + g.facing * 4, y - 27, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2b1f';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x + g.facing * 3, y - 22, 3, 0.2, Math.PI - 0.6);
  ctx.stroke();
  ctx.fillStyle = '#f2d06b';
  ctx.beginPath();
  ctx.ellipse(x, y - 33, 15, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y - 35, 9, 5, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#e5534b';
  ctx.fillRect(x - 9, y - 35.5, 18, 2.6);
  // Front arm + tool in hand.
  const handX = x + g.facing * 14;
  const handY = y - 8;
  ctx.strokeStyle = '#f2c094';
  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.moveTo(x + g.facing * 9, y - 14);
  ctx.lineTo(handX, handY);
  ctx.stroke();
  const watering = g.actionTimer > 0 && g.tool === 'can';
  const spoutLocal = drawToolInHand(ctx, g.tool, handX, handY, g.facing, watering, t);
  ctx.restore();
  // Water spray from the rose head to the bed being watered: a dashed
  // stream plus a fan of droplets arcing onto the soil.
  if (watering && spoutLocal && g.actionBed != null) {
    const sx = x + (spoutLocal.spoutX - x) * S;
    const sy = feetY + (spoutLocal.spoutY - feetY) * S;
    const c = bedCenter(g.actionBed);
    const tx = c.x;
    const ty = c.y - 4;
    const mx = (sx + tx) / 2;
    const my = Math.min(sy, ty) - 30;
    ctx.save();
    ctx.strokeStyle = 'rgba(127,208,247,0.9)';
    ctx.lineWidth = 5;
    ctx.setLineDash([8, 5]);
    ctx.lineDashOffset = -t * 70;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(mx, my, tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#a8e0fb';
    for (let k = 0; k < 16; k++) {
      const u = ((k / 16 + t * 0.55) % 1);
      const px = (1 - u) * (1 - u) * sx + 2 * (1 - u) * u * mx + u * u * tx + Math.sin(k * 12.9) * 13 * u;
      const py = (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * my + u * u * ty + Math.cos(k * 7.7) * 8 * u;
      ctx.beginPath();
      ctx.arc(px, py, 2.2 + u * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // Tool nameplate under the feet — never collides with bed labels.
  ctx.fillStyle = 'rgba(34,51,31,0.85)';
  const label = TOOLS.find((tl) => tl.id === g.tool).name + ' in hand';
  ctx.font = 'bold 12px ' + FONT;
  const w = ctx.measureText(label).width + 16;
  roundRect(ctx, x - w / 2, feetY + 8, w, 19, 9);
  ctx.fill();
  ctx.fillStyle = '#fff8e7';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, feetY + 22);
}

function drawProps(ctx, world, t) {
  // Well.
  const wx = WELL.x;
  const wy = WELL.y;
  ctx.fillStyle = '#8a8f96';
  roundRect(ctx, wx - 26, wy - 8, 52, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#4db2e8';
  ctx.beginPath();
  ctx.ellipse(wx, wy - 6, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(wx - 24, wy - 8);
  ctx.lineTo(wx - 24, wy - 38);
  ctx.moveTo(wx + 24, wy - 8);
  ctx.lineTo(wx + 24, wy - 38);
  ctx.stroke();
  ctx.fillStyle = '#b02a24';
  ctx.beginPath();
  ctx.moveTo(wx - 30, wy - 36);
  ctx.lineTo(wx, wy - 52);
  ctx.lineTo(wx + 30, wy - 36);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 11px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('WELL', wx + 34, wy - 8);
  ctx.font = '10px ' + FONT;
  ctx.fillText('refill can', wx + 34, wy + 5);

  // Market stall.
  const sx = STALL.x;
  const sy = STALL.y;
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(sx - 44, sy - 6, 88, 10);
  ctx.fillRect(sx - 42, sy + 4, 6, 16);
  ctx.fillRect(sx + 36, sy + 4, 6, 16);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#e5534b' : '#fff8e7';
    ctx.beginPath();
    ctx.moveTo(sx - 50 + i * 20, sy - 34);
    ctx.lineTo(sx - 40 + i * 20, sy - 46);
    ctx.lineTo(sx - 30 + i * 20, sy - 34);
    ctx.closePath();
    ctx.fill();
  }
  // The preserve shelf in miniature: twelve jars on the stall counter,
  // coloured once that kind has been jarred.
  PRESERVES.forEach((p, i) => {
    const jx = sx - 42 + i * 7.4;
    const made = world.preservesKinds && world.preservesKinds[p.crop];
    ctx.fillStyle = made ? CROPS[p.crop].fruit : 'rgba(184,168,136,0.35)';
    roundRect(ctx, jx, sy - 15, 6, 9, 2);
    ctx.fill();
    ctx.fillStyle = made ? '#8a5f38' : '#b8a888';
    ctx.fillRect(jx, sy - 17, 6, 2.4);
  });
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 11px ' + FONT;
  ctx.textAlign = 'right';
  ctx.fillText('MARKET', sx - 56, sy - 8);
  ctx.fillText('STALL', sx - 56, sy + 5);

  if (world.upgrades.scarecrow) {
    const cx = 868;
    const cy = 210;
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 34);
    ctx.lineTo(cx, cy - 26);
    ctx.moveTo(cx - 20, cy - 14);
    ctx.lineTo(cx + 20, cy - 14);
    ctx.stroke();
    ctx.fillStyle = '#f2c094';
    ctx.beginPath();
    ctx.arc(cx, cy - 34, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2d06b';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 41, 15, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6d4fc2';
    roundRect(ctx, cx - 10, cy - 26, 20, 26, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'bold 9px ' + FONT;
    ctx.fillText('SCARECROW', cx, cy + 48);
  }
  if (world.upgrades.greenhouse) {
    ctx.save();
    ctx.strokeStyle = 'rgba(200,240,255,0.9)';
    ctx.lineWidth = 2.4;
    ctx.fillStyle = 'rgba(200,240,255,0.10)';
    roundRect(ctx, FIELD_X - 12, FIELD_Y - 14, COLS * (BED_W + BED_GAP_X) + 12, ROWS * (BED_H + BED_GAP_Y) + 16, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2f7fb8';
    ctx.font = 'bold 12px ' + FONT;
    ctx.textAlign = 'left';
    // Caption under the glass at the field's left edge, clear of the
    // sprinkler label up top and the market stall at bottom right.
    ctx.fillText('GLASS GREENHOUSE', FIELD_X + 4, FIELD_Y + ROWS * (BED_H + BED_GAP_Y) + 22);
    ctx.restore();
  }
  if (world.upgrades.sprinkler) {
    ctx.strokeStyle = '#4db2e8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(FIELD_X, FIELD_Y - 8);
    ctx.lineTo(FIELD_X + COLS * (BED_W + BED_GAP_X) - BED_GAP_X, FIELD_Y - 8);
    ctx.stroke();
    ctx.fillStyle = '#2f7fb8';
    ctx.font = 'bold 10px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText('SPRINKLER LINE', FIELD_X + COLS * (BED_W + BED_GAP_X) - BED_GAP_X, FIELD_Y - 14);
  }
  // Fair-day bunting strung over the field, with the judging promise.
  if (fairOfDay(world.day)) {
    const flagColors = ['#e5534b', '#f2b33d', '#7ec850', '#4db2e8', '#9b7ede', '#ff7a3c'];
    for (let k = 0; k < 20; k++) {
      const fx = 34 + k * 42;
      const fy = 121 + Math.sin(k * 0.9) * 3;
      ctx.fillStyle = flagColors[k % flagColors.length];
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + 16, fy);
      ctx.lineTo(fx + 8, fy + 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(90,61,8,0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(30, 121);
    ctx.lineTo(874, 121);
    ctx.stroke();
    ctx.fillStyle = '#f2b33d';
    roundRect(ctx, 348, 118, 204, 17, 8);
    ctx.fill();
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#5a3d08';
    ctx.font = 'bold 11px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('★ FAIR DAY · judged at dusk', 450, 130.5);
    ctx.textAlign = 'left';
  }
  if (world.upgrades.hive) {
    const hx = 863;
    const hy = 120;
    ctx.fillStyle = '#f2b33d';
    for (let i = 0; i < 3; i++) {
      roundRect(ctx, hx - 14 + i * 2, hy + i * 9, 28 - i * 4, 9, 4);
      ctx.fill();
    }
    ctx.fillStyle = '#3a2b1f';
    ctx.beginPath();
    ctx.arc(hx, hy + 22, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'bold 10px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('BEE HIVE', hx, hy + 42);
  }
}

// --- panel layout (shared by draw + hit-testing) ---------------------------
// Right panel: seed chips (2 columns), market board (basket + 3 orders),
// season quest board, breeding ledger, upgrades, cross contract.
// Bottom bar: nine tools, stamina and can. Geometry is computed once
// here so drawing and mouse hit-testing never disagree.

const SEED_PANEL_Y = 10;
const SEED_ROWS_Y = SEED_PANEL_Y + 30;
const SEED_CHIP_W = 166;
const SEED_CHIP_H = 14.5;
const SEED_ROW_H = 16;

export function panelLayout(world) {
  const seedIds = [...BASE_CROP_IDS, ...HYBRID_IDS.filter((id) => world.discovered[id])];
  const seedRows = Math.ceil(seedIds.length / 2);
  const seedPanelH = 30 + seedRows * SEED_ROW_H + 3;
  const marketY = SEED_PANEL_Y + seedPanelH + 4;
  const marketH = 112;
  const questY = marketY + marketH + 4;
  const questH = 94;
  const ledgerY = questY + questH + 4;
  const ledgerH = 64;
  const preservesY = ledgerY + ledgerH + 4;
  const preservesH = 84;
  const journalY = preservesY + preservesH + 4;
  const journalH = 52;
  const contractY = journalY + journalH + 4;
  const contractH = 54;
  return { seedIds, seedPanelH, marketY, marketH, questY, questH, ledgerY, ledgerH, preservesY, preservesH, journalY, journalH, contractY, contractH };
}

// The upgrades strip sits between the field and the tool bar, so the
// right-hand column has room for the preserves shelf and bed journal.
export const UPGRADES_STRIP = { x: 175, y: 584, w: 500, h: 50 };
const UPGRADE_SHORT = { bigcan: 'Grand Can', hive: 'Bee Hive', scarecrow: 'Scarecrow', compostbin: 'Compost', sprinkler: 'Sprinkler', greenhouse: 'Greenhouse' };

export function panelButtons(world) {
  const btns = [];
  const x = PANEL_X;
  const L = panelLayout(world);
  L.seedIds.forEach((id, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = x + 10 + col * (SEED_CHIP_W + 6);
    const cy = SEED_ROWS_Y + row * SEED_ROW_H;
    btns.push({ id: 'seed:' + id, x: cx, y: cy, w: 114, h: SEED_CHIP_H, crop: id, chipX: cx, chipY: cy });
    if (!CROPS[id].hybrid) btns.push({ id: 'buy:' + id, x: cx + 118, y: cy + 1, w: 44, h: 12.5, crop: id });
  });
  btns.push({ id: 'sell', x: x + 10, y: L.marketY + L.marketH - 24, w: 164, h: 20 });
  btns.push({ id: 'deliver', x: x + 184, y: L.marketY + L.marketH - 24, w: 164, h: 20 });
  btns.push({ id: 'jar', x: x + 10, y: L.preservesY + 62, w: 164, h: 18 });
  UPGRADES.forEach((u, i) => {
    btns.push({ id: 'upgrade:' + u.id, x: UPGRADES_STRIP.x + 8 + i * 81, y: UPGRADES_STRIP.y + 15, w: 77, h: 31, upgrade: u.id });
  });
  TOOLS.forEach((tl, i) => {
    btns.push({ id: 'tool:' + tl.id, x: 24 + i * 56, y: 646, w: 52, h: 40, tool: tl.id });
  });
  return btns;
}

function drawButton(ctx, b, label, sub, active, disabled) {
  ctx.fillStyle = disabled ? '#d8cdb2' : active ? '#7ec850' : '#fff3d0';
  roundRect(ctx, b.x, b.y, b.w, b.h, 8);
  ctx.fill();
  ctx.strokeStyle = active ? '#3c6e2e' : PALETTE.panelEdge;
  ctx.lineWidth = active ? 2.6 : 1.6;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.font = 'bold 13px ' + FONT;
  if (ctx.measureText(label).width > b.w - 6) ctx.font = 'bold 11px ' + FONT;
  ctx.fillText(label, b.x + b.w / 2, b.y + (sub ? b.h / 2 - 1 : b.h / 2 + 5));
  if (sub) {
    ctx.font = '11px ' + FONT;
    ctx.fillText(sub, b.x + b.w / 2, b.y + b.h / 2 + 13);
  }
}

function drawCropIcon(ctx, crop, x, y, scale = 0.62) {
  drawPlant(ctx, crop, RIPE_STAGE, x, y + 8, scale, false, 0);
}

function drawPanel(ctx, world) {
  const x = PANEL_X;
  const L = panelLayout(world);
  const byId = {};
  for (const b of panelButtons(world)) byId[b.id] = b;

  // Seed inventory: two-column chips, icon + name + count + buy tag.
  panel(ctx, x, SEED_PANEL_Y, PANEL_W, L.seedPanelH, 'SEED INVENTORY · 20 crops (10 + 10 hybrids)');
  for (const id of L.seedIds) {
    const crop = CROPS[id];
    const b = byId['seed:' + id];
    const count = world.seeds[id] || 0;
    const active = world.gardener.seed === id;
    ctx.fillStyle = active ? '#dff2c8' : '#fff8e7';
    roundRect(ctx, b.chipX, b.chipY, SEED_CHIP_W, SEED_CHIP_H, 6);
    ctx.fill();
    ctx.strokeStyle = active ? '#3c6e2e' : '#d8cdb2';
    ctx.lineWidth = active ? 2.2 : 1.1;
    ctx.stroke();
    drawCropIcon(ctx, crop, b.chipX + 14, b.chipY - 7, 0.34);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'bold 10px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(crop.name + (crop.hybrid ? ' ✿' : ''), b.chipX + 28, b.chipY + 11);
    ctx.fillStyle = count > 0 ? '#2f7d3c' : '#b02a24';
    ctx.font = 'bold 10.5px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText('×' + count, b.chipX + 112, b.chipY + 11);
    const buy = byId['buy:' + id];
    if (buy) {
      ctx.fillStyle = world.coins < crop.seedCost ? '#d8cdb2' : '#fff3d0';
      roundRect(ctx, buy.x, buy.y, buy.w, buy.h, 6);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = PALETTE.ink;
      ctx.font = 'bold 9.5px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('Buy ' + crop.seedCost, buy.x + buy.w / 2, buy.y + 10);
    } else {
      ctx.fillStyle = '#6d4fc2';
      ctx.font = 'bold 9px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('bee-bred', b.chipX + 140, b.chipY + 11);
    }
  }

  // Market board: harvest basket on top, four open orders from the
  // 24-order book below, with the book's delivery progress.
  const book = orderBookProgress(world);
  panel(ctx, x, L.marketY, PANEL_W, L.marketH, 'MARKET BOARD · ORDER BOOK ' + book.done + '/24');
  const entries = Object.entries(world.basket).filter(([, l]) => l.length);
  ctx.font = '11.5px ' + FONT;
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  if (!entries.length) {
    ctx.fillText('Basket empty — harvest a ripe crop (tool 5).', x + 12, L.marketY + 34);
  } else {
    let line = '';
    for (const [id, list] of entries) {
      const stars = list.map((st) => '★'.repeat(st)).join(' ');
      line += CROPS[id].name + ' ×' + list.length + ' ' + stars + '   ';
    }
    const cut = line.length > 44 ? line.slice(0, line.lastIndexOf(' ', 44)) : line;
    ctx.fillText(cut + '· ' + basketValue(world) + 'c', x + 12, L.marketY + 34);
  }
  const ready = fulfillableOrder(world);
  world.orders.forEach((order, i) => {
    const oy = L.marketY + 46 + i * 12.5;
    const have = (world.basket[order.crop] || []).length;
    const canFill = have >= order.qty;
    drawCropIcon(ctx, CROPS[order.crop], x + 20, oy - 9, 0.34);
    ctx.font = (canFill ? 'bold ' : '') + '11.5px ' + FONT;
    ctx.fillStyle = canFill ? '#2f7d3c' : PALETTE.ink;
    ctx.textAlign = 'left';
    ctx.fillText(order.name + ': ' + order.qty + ' ' + CROPS[order.crop].name + ' → ' + orderPayout(world, order) + 'c', x + 34, oy);
    ctx.textAlign = 'right';
    ctx.fillText(canFill ? 'READY ✓' : have + '/' + order.qty, x + PANEL_W - 12, oy);
  });
  ctx.textAlign = 'left';
  const sellB = byId.sell;
  ctx.fillStyle = basketValue(world) <= 0 ? '#d8cdb2' : '#fff3d0';
  roundRect(ctx, sellB.x, sellB.y, sellB.w, sellB.h, 7);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 11.5px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('Sell all (E) · +' + basketValue(world) + 'c', sellB.x + sellB.w / 2, sellB.y + 14);
  const delB = byId.deliver;
  ctx.fillStyle = ready ? '#7ec850' : '#d8cdb2';
  roundRect(ctx, delB.x, delB.y, delB.w, delB.h, 7);
  ctx.fill();
  ctx.strokeStyle = ready ? '#3c6e2e' : PALETTE.panelEdge;
  ctx.lineWidth = ready ? 2.2 : 1.4;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(ready ? 'Deliver (F) · +' + orderPayout(world, ready) + 'c' : 'Deliver (F) · no order ready', delB.x + delB.w / 2, delB.y + 14);
  ctx.textAlign = 'left';

  // Season quest board: this season's five quests with live progress.
  const season = seasonOf(world);
  panel(ctx, x, L.questY, PANEL_W, L.questH, 'SEASON QUESTS · ' + season.name + ' · ' + questsDoneCount(world) + '/20 done');
  questsOfSeason(world, season.id).forEach((q, i) => {
    const qy = L.questY + 23 + i * 14;
    ctx.font = 'bold 10.5px ' + FONT;
    ctx.fillStyle = q.done ? '#2f7d3c' : PALETTE.ink;
    ctx.textAlign = 'left';
    ctx.fillText((q.done ? '✓ ' : '• ') + q.text, x + 12, qy + 8);
    ctx.textAlign = 'right';
    ctx.fillText(q.done ? '+' + q.reward + 'c ✓' : Math.min(q.progress, q.target) + '/' + q.target + ' · ' + q.reward + 'c', x + PANEL_W - 12, qy + 8);
    ctx.fillStyle = 'rgba(34,51,31,0.22)';
    roundRect(ctx, x + 12, qy + 10, PANEL_W - 24, 2.6, 2);
    ctx.fill();
    ctx.fillStyle = q.done ? '#2f7d3c' : '#f2b33d';
    roundRect(ctx, x + 12, qy + 10, Math.max(3, (PANEL_W - 24) * clamp(q.progress / q.target, 0, 1)), 2.6, 2);
    ctx.fill();
  });
  ctx.textAlign = 'left';

  // Breeding ledger (4 columns x 3 rows for ten hybrids).
  const bredCount = HYBRID_IDS.filter((id) => world.discovered[id]).length;
  panel(ctx, x, L.ledgerY, PANEL_W, L.ledgerH, 'BREEDING LEDGER — ' + bredCount + '/10 hybrids bred');
  HYBRID_IDS.forEach((id, i) => {
    const crop = CROPS[id];
    const col = i % 4;
    const row = Math.floor(i / 4);
    const lx = x + 10 + col * 86;
    const ly = L.ledgerY + 26 + row * 13.5;
    if (world.discovered[id]) {
      drawCropIcon(ctx, crop, lx + 8, ly - 6, 0.28);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = 'bold 9.5px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText(crop.name, lx + 18, ly + 3.5);
    } else {
      ctx.fillStyle = '#b8a888';
      ctx.font = 'bold 9.5px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText('? × ? unknown', lx + 2, ly + 3.5);
    }
  });

  // Preserve shelf: twelve jar slots, filled in crop colour once that
  // kind has been jarred; the fair line names the next village fair.
  const kinds = preservesKindsCount(world);
  panel(ctx, x, L.preservesY, PANEL_W, L.preservesH, 'PRESERVE SHELF · ' + kinds + '/12 kinds · ' + (world.stats.preservesMade || 0) + ' jars');
  PRESERVES.forEach((p, i) => {
    const jx = x + 12 + i * 27.4;
    const jy = L.preservesY + 27;
    const made = world.preservesKinds && world.preservesKinds[p.crop];
    ctx.fillStyle = made ? CROPS[p.crop].fruit : 'rgba(184,168,136,0.25)';
    roundRect(ctx, jx, jy + 3, 20, 16, 4);
    ctx.fill();
    ctx.strokeStyle = made ? CROPS[p.crop].fruitDark : '#b8a888';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = made ? '#8a5f38' : '#b8a888';
    ctx.fillRect(jx + 2, jy, 16, 4);
    ctx.fillStyle = made ? PALETTE.ink : '#b8a888';
    ctx.font = 'bold 8px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(CROPS[p.crop].name.slice(0, 2).toUpperCase(), jx + 10, jy + 14.5);
  });
  const fairToday = fairOfDay(world.day);
  const nf = nextFair(world.day);
  ctx.textAlign = 'left';
  ctx.font = 'bold 10.5px ' + FONT;
  ctx.fillStyle = '#b8860b';
  if (fairToday) {
    ctx.fillText('★ TODAY: ' + fairToday.name + ' — best crop judged at dusk!', x + 12, L.preservesY + 57);
  } else if (nf) {
    ctx.fillText('★ Fairs: ribbons ' + (world.stats.ribbons || 0) + '/12 · next Day ' + nf.day + ' ' + nf.name, x + 12, L.preservesY + 57);
  } else {
    ctx.fillText('★ Fairs done: ribbons ' + (world.stats.ribbons || 0) + '/12', x + 12, L.preservesY + 57);
  }
  const jarB = byId.jar;
  const cand = preserveCandidate(world);
  ctx.fillStyle = cand ? '#fff3d0' : '#d8cdb2';
  roundRect(ctx, jarB.x, jarB.y, jarB.w, jarB.h, 7);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 10.5px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('Jar preserves (J)', jarB.x + jarB.w / 2, jarB.y + 13);
  ctx.textAlign = 'left';
  ctx.font = '10px ' + FONT;
  ctx.fillStyle = '#6b5a3e';
  ctx.fillText(cand ? PRESERVES.find((p) => p.crop === cand.crop).name + ' +' + cand.value + 'c' : 'needs 2 of a kind in basket', x + 182, L.preservesY + 74);

  // Bed journal: beds remember their last crop; the journal keeps the
  // latest harvest memories and the rotation count.
  panel(ctx, x, L.journalY, PANEL_W, L.journalH, 'BED JOURNAL · ' + (world.stats.rotations || 0) + ' rotations');
  ctx.font = '10.5px ' + FONT;
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  const journalLines = (world.journal || []).slice(-2);
  if (!journalLines.length) {
    ctx.fillText('Harvest a bed — it remembers its crop.', x + 12, L.journalY + 34);
    ctx.fillText('Sow a different crop next: +15% growth.', x + 12, L.journalY + 47);
  } else {
    journalLines.forEach((line, i) => ctx.fillText(line, x + 12, L.journalY + 34 + i * 13));
  }

  // Today's Cross Contract: the day's breeding goal, parents, progress.
  const cs = contractState(world);
  const c = world.contract;
  if (c && cs) {
    panel(ctx, x, L.contractY, PANEL_W, L.contractH, null);
    ctx.fillStyle = '#6d4fc2';
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText("TODAY'S CROSS — breed " + CROPS[c.hybrid].name + ' ✿', x + 12, L.contractY + 15);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '11.5px ' + FONT;
    const pairBeds = contractPairBeds(world);
    const stageOfBed = (p) => {
      const inPair = pairBeds.find((i) => i >= 0 && world.beds[i].crop === p);
      const i = inPair != null ? inPair : bestBedOf(world, p);
      return i < 0 ? 'not planted' : STAGE_NAMES[stageOf(world.beds[i].growth)];
    };
    ctx.fillText(
      CROPS[c.parents[0]].name + ' (' + stageOfBed(c.parents[0]) + ') × ' + CROPS[c.parents[1]].name + ' (' + stageOfBed(c.parents[1]) + ') → +' + c.reward + 'c +' + c.rep + ' rep',
      x + 12, L.contractY + 28,
    );
    // Progress bar + next-step text.
    ctx.fillStyle = 'rgba(34,51,31,0.25)';
    roundRect(ctx, x + 12, L.contractY + 32, PANEL_W - 24, 6, 3);
    ctx.fill();
    ctx.fillStyle = cs.status === 'done' ? '#2f7d3c' : '#9b7ede';
    roundRect(ctx, x + 12, L.contractY + 32, (PANEL_W - 24) * clamp(cs.pct, 0, 1), 6, 3);
    ctx.fill();
    ctx.fillStyle = '#4a3f2a';
    ctx.font = '11px ' + FONT;
    ctx.fillText(cs.text.slice(0, 58), x + 12, L.contractY + 48);
  }
}

function drawUpgradesStrip(ctx, world) {
  const s = UPGRADES_STRIP;
  panel(ctx, s.x, s.y, s.w, s.h, null);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 10.5px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('UPGRADES', s.x + 8, s.y + 12);
  const byId = {};
  for (const b of panelButtons(world)) byId[b.id] = b;
  for (const u of UPGRADES) {
    const b = byId['upgrade:' + u.id];
    const owned = world.upgrades[u.id];
    ctx.fillStyle = owned ? '#7ec850' : world.coins < u.cost ? '#d8cdb2' : '#fff3d0';
    roundRect(ctx, b.x, b.y, b.w, b.h, 7);
    ctx.fill();
    ctx.strokeStyle = owned ? '#3c6e2e' : PALETTE.panelEdge;
    ctx.lineWidth = owned ? 2.2 : 1.3;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.font = 'bold 10px ' + FONT;
    ctx.fillText(UPGRADE_SHORT[u.id], b.x + b.w / 2, b.y + 13);
    ctx.font = '9.5px ' + FONT;
    ctx.fillText(owned ? 'BUILT' : u.cost + ' coins', b.x + b.w / 2, b.y + 25);
  }
  ctx.textAlign = 'left';
}

function drawBottomBar(ctx, world) {
  panel(ctx, 16, 638, 868, 56, null);
  const byId = {};
  for (const b of panelButtons(world)) byId[b.id] = b;
  for (const tl of TOOLS) {
    const b = byId['tool:' + tl.id];
    drawButton(ctx, b, tl.short, tl.key.toUpperCase(), world.gardener.tool === tl.id, false);
  }
  // Stamina and can as labelled bars on the right of the twelve tools.
  const bx = 708;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 11px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('Stamina ' + world.stamina + '/' + TUNING.staminaPerDay, bx, 657);
  ctx.fillStyle = '#d8cdb2';
  roundRect(ctx, bx + 92, 649, 54, 9, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.heart;
  roundRect(ctx, bx + 92, 649, 54 * clamp(world.stamina / TUNING.staminaPerDay, 0, 1), 9, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('Can ' + world.canCharges + '/' + canCapacity(world), bx, 675);
  ctx.fillStyle = '#d8cdb2';
  roundRect(ctx, bx + 92, 666, 54, 9, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  roundRect(ctx, bx + 92, 666, 54 * clamp(world.canCharges / canCapacity(world), 0, 1), 9, 4);
  ctx.fill();
  ctx.fillStyle = '#2f7d3c';
  ctx.font = 'bold 11px ' + FONT;
  ctx.fillText('Seed: ' + CROPS[world.gardener.seed].name + ' ×' + (world.seeds[world.gardener.seed] || 0), bx, 690);
}

function drawBackground(ctx, world, t) {
  const season = seasonOf(world);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, season.sky);
  grad.addColorStop(0.24, mixColor(season.sky, season.tint, 0.45));
  grad.addColorStop(0.3, season.tint);
  grad.addColorStop(1, season.deep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun glow + rolling hills behind the field for depth.
  const sun = ctx.createRadialGradient(830, 60, 8, 830, 60, 190);
  sun.addColorStop(0, 'rgba(255,236,160,0.55)');
  sun.addColorStop(1, 'rgba(255,236,160,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(620, 0, 420, 260);
  ctx.fillStyle = mixColor(season.tint, season.deep, 0.35);
  ctx.beginPath();
  ctx.ellipse(180, 150, 320, 52, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = mixColor(season.tint, season.deep, 0.55);
  ctx.beginPath();
  ctx.ellipse(660, 156, 380, 60, 0, Math.PI, 0);
  ctx.fill();
  // Wildflower dots scattered on the grass (deterministic).
  let fs2 = 777;
  for (let i = 0; i < 42; i++) {
    fs2 = (fs2 * 1103515245 + 12345) % 2147483648;
    const fx2 = 12 + (fs2 % 862);
    fs2 = (fs2 * 1103515245 + 12345) % 2147483648;
    const fy2 = 560 + (fs2 % 70);
    ctx.fillStyle = ['#fff3b0', '#ffd6e8', '#ffffff', '#ffb03a'][i % 4];
    ctx.beginPath();
    ctx.arc(fx2, fy2, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + t * 7) % (VIEW_W + 240)) - 120;
    const cy = 96 + (i % 2) * 18;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 44, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 26, cy - 6, 30, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grass texture strokes (deterministic).
  ctx.strokeStyle = 'rgba(34,51,31,0.14)';
  ctx.lineWidth = 1.6;
  let s = 12345;
  for (let i = 0; i < 90; i++) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const gx = s % 880;
    s = (s * 1103515245 + 12345) % 2147483648;
    const gy = 120 + (s % 560);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 3, gy - 7);
    ctx.stroke();
  }
  // Season dressing: each season drifts its own particles over the field
  // — spring petals, summer pollen motes, autumn leaves, winter snow.
  {
    const seasonId = season.id;
    let ps = 31337;
    for (let i = 0; i < 26; i++) {
      ps = (ps * 1103515245 + 12345) % 2147483648;
      const baseX = ps % 880;
      ps = (ps * 1103515245 + 12345) % 2147483648;
      const speed = seasonId === 'winter' ? 26 : seasonId === 'autumn' ? 34 : 16;
      const py = 118 + ((ps + Math.floor(t * speed)) % 520);
      const px = baseX + Math.sin(t * 1.4 + i * 1.7) * 14;
      if (seasonId === 'spring') {
        ctx.fillStyle = 'rgba(255,214,232,0.85)';
        ctx.beginPath();
        ctx.ellipse(px, py, 3.6, 2.2, Math.sin(t + i), 0, Math.PI * 2);
        ctx.fill();
      } else if (seasonId === 'summer') {
        ctx.fillStyle = 'rgba(255,233,122,0.8)';
        ctx.beginPath();
        ctx.arc(px, py, 2.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (seasonId === 'autumn') {
        ctx.fillStyle = ['#e8833a', '#c98f3d', '#b85c14'][i % 3];
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.sin(t * 2 + i) * 0.9);
        ctx.beginPath();
        ctx.ellipse(0, 0, 5, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.arc(px, py, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (seasonId === 'winter') {
      ctx.fillStyle = 'rgba(240,248,255,0.35)';
      ctx.fillRect(0, 560, 900, 160);
    }
  }
  // Weather dressing.
  if (world.weather === 'rain') {
    ctx.strokeStyle = 'rgba(160,210,245,0.7)';
    ctx.lineWidth = 2;
    let rs = 999;
    for (let i = 0; i < 70; i++) {
      rs = (rs * 1103515245 + 12345) % 2147483648;
      const rx = (rs % 900) + ((t * 60) % 24);
      rs = (rs * 1103515245 + 12345) % 2147483648;
      const ry = 110 + ((rs + Math.floor(t * 260)) % 540);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 13);
      ctx.stroke();
    }
  } else if (world.weather === 'frost') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    let fs = 4242;
    for (let i = 0; i < 50; i++) {
      fs = (fs * 1103515245 + 12345) % 2147483648;
      const fx2 = fs % 880;
      fs = (fs * 1103515245 + 12345) % 2147483648;
      const fy = 120 + ((fs + Math.floor(t * 30)) % 540);
      ctx.beginPath();
      ctx.arc(fx2, fy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (world.weather === 'drought') {
    ctx.fillStyle = 'rgba(255,190,90,0.12)';
    ctx.fillRect(0, 100, 900, 620);
  } else if (world.weather === 'storm') {
    ctx.fillStyle = 'rgba(40,55,85,0.20)';
    ctx.fillRect(0, 100, 900, 620);
    ctx.strokeStyle = 'rgba(170,215,250,0.8)';
    ctx.lineWidth = 2.2;
    let ss = 777;
    for (let i = 0; i < 110; i++) {
      ss = (ss * 1103515245 + 12345) % 2147483648;
      const rx = (ss % 900) + ((t * 90) % 30);
      ss = (ss * 1103515245 + 12345) % 2147483648;
      const ry = 110 + ((ss + Math.floor(t * 420)) % 540);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 17);
      ctx.stroke();
    }
  } else if (world.weather === 'heat') {
    ctx.fillStyle = 'rgba(255,140,60,0.14)';
    ctx.fillRect(0, 100, 900, 620);
    ctx.strokeStyle = 'rgba(255,170,80,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const hx = 60 + i * 72;
      const hy = 180 + ((i * 53) % 380);
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.quadraticCurveTo(hx - 4, hy - 9, hx, hy - 18);
      ctx.quadraticCurveTo(hx + 4, hy - 27, hx, hy - 36);
      ctx.stroke();
    }
  }
  // Dusk tint late in the day.
  const frac = clamp(world.dayTime / TUNING.dayLength, 0, 1);
  if (frac > 0.8) {
    ctx.fillStyle = 'rgba(60,40,90,' + ((frac - 0.8) * 1.1) + ')';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawHintBar(ctx, world) {
  ctx.fillStyle = 'rgba(34,51,31,0.82)';
  ctx.fillRect(0, VIEW_H - 26, VIEW_W, 26);
  ctx.fillStyle = '#fff8e7';
  ctx.font = '13px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(
    'WASD walk · click a bed to work it · 1-9,0,Z,X tools · Q seed · Space use nearest · E sell · F deliver · J jar · Enter sleep · H help · M mute · R new year',
    VIEW_W / 2, VIEW_H - 8,
  );
}

export function drawTitle(ctx, world, t) {
  ctx.fillStyle = 'rgba(24,36,22,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 760;
  const h = 548;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2 - 10;
  panel(ctx, x, y, w, h, null);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 54px ' + FONT;
  ctx.fillText('BEESONG HOLLOW', VIEW_W / 2, y + 66);
  ctx.font = 'italic 18px ' + FONT;
  ctx.fillStyle = '#6d4fc2';
  ctx.fillText('Breed new crops by letting bees cross your blooming neighbours.', VIEW_W / 2, y + 96);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '15.5px ' + FONT;
  const lines = [
    'Till, sow, and water 24 beds through a 28-day year of four seasons.',
    '20 crops grow through five stages — seed, sprout, bud, bloom, ripe.',
    'Six weathers roll in on a 3-day forecast — storms soak, heatwaves push summer crops.',
    'Jar 12 preserves, enter 12 village fairs, and let beds remember their last crop.',
    'Six pests stalk the hollow — shoo, spray, salt, hoe, net, and prune the rust blight.',
    'Finish 20 season quests, deliver the 24-order book, and shine at the Festival.',
  ];
  lines.forEach((ln, i) => ctx.fillText(ln, VIEW_W / 2, y + 126 + i * 21));
  // All 20 crops as a banner: ten base crops, then the ten bee-bred
  // hybrids, each row spaced so no two names touch.
  ctx.font = 'bold 13px ' + FONT;
  ctx.fillStyle = '#2f7d3c';
  ctx.fillText('10 BASE CROPS', VIEW_W / 2, y + 264);
  BASE_CROP_IDS.forEach((id, i) => {
    const cx = VIEW_W / 2 - 315 + i * 70;
    drawCropIcon(ctx, CROPS[id], cx, y + 298, 0.85);
    ctx.font = 'bold 10px ' + FONT;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(CROPS[id].name, cx, y + 330);
  });
  ctx.font = 'bold 13px ' + FONT;
  ctx.fillStyle = '#6d4fc2';
  ctx.fillText('10 BEE-BRED HYBRIDS', VIEW_W / 2, y + 350);
  HYBRID_IDS.forEach((id, i) => {
    const cx = VIEW_W / 2 - 315 + i * 70;
    drawCropIcon(ctx, CROPS[id], cx, y + 384, 0.85);
    ctx.font = 'bold 10px ' + FONT;
    ctx.fillStyle = '#6d4fc2';
    ctx.fillText(CROPS[id].name, cx, y + 419);
  });
  ctx.font = 'bold 13px ' + FONT;
  ctx.fillStyle = '#4a3f2a';
  ctx.fillText('12 tools · 6 pests · 6 weathers · 12 preserves · 12 fairs · 20 quests · 24-order book', VIEW_W / 2, y + 446);
  ctx.font = 'bold 13.5px ' + FONT;
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('WASD walk · click beds · 1-9,0,Z,X tools · Q seed · E sell · F deliver · J jar · Enter sleep · H help', VIEW_W / 2, y + 472);
  const pulse = 0.6 + 0.4 * Math.sin(t * 3.4);
  ctx.fillStyle = 'rgba(47,125,60,' + pulse + ')';
  roundRect(ctx, VIEW_W / 2 - 170, y + 486, 340, 44, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px ' + FONT;
  ctx.fillText('Press Enter or click to garden', VIEW_W / 2, y + 515);
}

export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(24,36,22,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 840;
  const h = 640;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  panel(ctx, x, y, w, h, null);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 28px ' + FONT;
  ctx.fillText('How to garden', x + 32, y + 44);
  ctx.font = '14px ' + FONT;
  const rows = [
    ['The loop', 'Hoe (1) tills → Seeds (2) sows → Can (3) waters → Harvest (5) picks. Click a bed to work it; Space works the nearest. Twelve tools: pest counters are 6–9 and 0; mulch (Z) holds water, lamp (X) lights winter beds.'],
    ['Water & weather', 'The blue bar is stored soil moisture — it carries overnight; dry crops wilt and stop. Six weathers on a 3-day forecast: rain and storms water every bed (storms twice as fast), dry spells and heatwaves dry the soil, heat pushes summer crops +20%, frost nips young crops.'],
    ['Seasons & events', 'Crops grow 60% faster in season; winter crawls except winter crops, lamps (X) and the greenhouse. Mornings may bring Pollen Drift (bees cross 2× fast), Market Day (orders +50%) or a Pest Swarm.'],
    ['Bees & breeding', 'Different neighbours boost each other (+25%). Five stages — seed, sprout, bud, bloom, ripe. When two neighbours bloom, a bee crosses them; harvest a crossed crop for hybrid seed. Ten hybrids hide in the Ledger; daily Cross Contracts pay bonuses.'],
    ['Six pests, six counters', 'Aphid drains quality → Shoo (6). Mites spread → Spray (7). Snail slows growth → Salt ring (8, 2 days). Mole pauses young crops → Hoe (1). Crow steals ripe crops → Net (9) or a Scarecrow. Rust blight halves growth → Prune (0). Wrong tools never work.'],
    ['Preserves & fairs', 'Jar (J) turns 2 basket crops of one kind into a preserve worth +25% — twelve kinds fill the shelf. Twelve village fairs (★ on the calendar) judge your best crop at dusk: coins, reputation, and ribbons for ★★ or better. Ripe ★★★ crops wear a PRIZE pill.'],
    ['Bed journal', 'Beds remember their last crop. Sow a different crop next and it grows +15% on rested soil (ROT tag); repeat the same crop and it sulks at −10% (TIRED). The journal panel keeps the latest bed memories.'],
    ['Quests & market', 'Five quests per season — twenty in all — each pays coins, reputation and festival points. The board pins four orders from the 24-order book; Deliver (F) fills the best-paying one your basket covers. Finish the book for +200 coins.'],
    ['Money & days', 'Buy seeds and upgrades: Grand Can, Bee Hive, Scarecrow, Compost Bin, Sprinkler Line, Glass Greenhouse. Actions cost stamina; sleep (Enter) to advance — weather lands, fairs judge, night crows hunt. Day 28 ends at the Festival.'],
    ['Keys', 'WASD/arrows walk · 1-9,0,Z,X tools · Q seed · Space use · E sell · F deliver · J jar · Enter sleep · P pause · M mute · R new year · H close help. Progress saves automatically.'],
  ];
  let cy = y + 66;
  for (const [head, body] of rows) {
    ctx.font = 'bold 14px ' + FONT;
    ctx.fillStyle = '#2f7d3c';
    ctx.fillText(head, x + 32, cy);
    ctx.font = '13px ' + FONT;
    ctx.fillStyle = PALETTE.ink;
    // Word wrap by measured width so no line can leave the panel.
    const words = body.split(' ');
    let line = '';
    let ly = cy + 15;
    for (const word of words) {
      const next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width > w - 64) {
        ctx.fillText(line, x + 32, ly);
        ly += 14.5;
        line = word;
      } else {
        line = next;
      }
    }
    ctx.fillText(line, x + 32, ly);
    cy = ly + 16;
  }
  ctx.font = 'bold 15px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('Press H or Esc to return to the garden', VIEW_W / 2, y + h - 18);
}

export function drawFestival(ctx, world, t) {
  ctx.fillStyle = 'rgba(24,36,22,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 640;
  const h = 430;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  panel(ctx, x, y, w, h, null);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 40px ' + FONT;
  ctx.fillText('🌾 HARVEST FESTIVAL 🌾', VIEW_W / 2, y + 62);
  ctx.font = 'italic 17px ' + FONT;
  ctx.fillStyle = '#6b5a3e';
  ctx.fillText('The year is done. The hollow judges your garden…', VIEW_W / 2, y + 94);
  const f = world.festival;
  ctx.font = 'bold 64px ' + FONT;
  ctx.fillStyle = '#b8860b';
  ctx.fillText(String(f.score), VIEW_W / 2, y + 168);
  ctx.font = 'bold 24px ' + FONT;
  ctx.fillStyle = '#2f7d3c';
  ctx.fillText(f.rank, VIEW_W / 2, y + 204);
  ctx.font = '16px ' + FONT;
  ctx.fillStyle = PALETTE.ink;
  const handled = world.stats.pestsHandled || {};
  const pestsTotal = Object.values(handled).reduce((a, b) => a + b, 0);
  const rows = [
    'Coins earned: ' + world.stats.earned,
    'Crops harvested: ' + world.stats.harvested + '  ·  Orders delivered: ' + world.stats.ordersDone + ' (book ' + orderBookProgress(world).done + '/24)  ·  Reputation: ' + world.rep,
    'Hybrids bred: ' + f.hybrids + ' of 10 (20 crops total)  ·  Crosses: ' + world.stats.crosses + '  ·  Contracts done: ' + (world.stats.contracts || 0),
    'Season quests done: ' + (f.quests != null ? f.quests : questsDoneCount(world)) + ' of 20  ·  Bed rotations: ' + (world.stats.rotations || 0),
    'Preserves jarred: ' + (world.stats.preservesMade || 0) + ' (' + preservesKindsCount(world) + '/12 kinds)  ·  Fairs entered: ' + (world.stats.fairsEntered || 0) + '/12 · Ribbons: ' + (world.stats.ribbons || 0),
    'Pests handled: ' + pestsTotal + ' (aphid ' + (handled.aphid || 0) + ' · mite ' + (handled.mite || 0) + ' · snail ' + (handled.snail || 0) + ' · mole ' + (handled.mole || 0) + ' · crow ' + (handled.crow || 0) + ' · blight ' + (handled.blight || 0) + ')',
  ];
  rows.forEach((r, i) => ctx.fillText(r, VIEW_W / 2, y + 236 + i * 24));
  // Discovered hybrids banner.
  const found = HYBRID_IDS.filter((id) => world.discovered[id]);
  found.forEach((id, i) => {
    const cx = VIEW_W / 2 - (found.length - 1) * 30 + i * 60;
    drawCropIcon(ctx, CROPS[id], cx, y + 386, 0.62);
  });
  ctx.font = 'bold 18px ' + FONT;
  ctx.fillText('Press R to garden a new year', VIEW_W / 2, y + h - 8);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(24,36,22,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff8e7';
  ctx.font = 'bold 44px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('Paused', VIEW_W / 2, VIEW_H / 2 - 8);
  ctx.font = '17px ' + FONT;
  ctx.fillText('Press P or Esc to keep gardening', VIEW_W / 2, VIEW_H / 2 + 28);
}

// Main draw. ui: { screen: 'title'|'play'|'paused'|'help'|'festival', hoverBed }
export function draw(ctx, world, fx, ui, t) {
  drawBackground(ctx, world, t);
  drawCalendar(ctx, world);
  drawTopRight(ctx, world);
  // Field title strip: a solid bar under the calendar (y 92-116) with the
  // full claim legible; the bee-cross pill is clamped below it.
  ctx.fillStyle = 'rgba(34,51,31,0.88)';
  roundRect(ctx, FIELD_X - 4, 92, 856, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#fff8e7';
  ctx.font = 'bold 12.5px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('BEESONG HOLLOW — 20 crops · 10 hybrids · 6 weathers · 12 preserves · 12 fairs · 20 quests · 24-order book', FIELD_X + 6, 109);
  ctx.font = 'bold 10.5px ' + FONT;
  ctx.fillStyle = '#a8e0fb';
  ctx.textAlign = 'right';
  ctx.fillText('blue = soil water', FIELD_X + 844, 109);
  ctx.textAlign = 'left';
  drawSynergyLinks(ctx, world, t);
  for (let i = 0; i < world.beds.length; i++) drawBed(ctx, world, i, t, ui.hoverBed);
  drawContractTargets(ctx, world, t);
  drawCrossLinks(ctx, world, t);
  drawBottomBar(ctx, world);
  drawUpgradesStrip(ctx, world);
  drawProps(ctx, world, t);
  drawGardener(ctx, world, t);
  for (const bee of world.bees) drawBee(ctx, bee, t);
  drawCrow(ctx, world, t);
  drawPanel(ctx, world);
  drawHintBar(ctx, world);
  if (ui.screen === 'title') drawTitle(ctx, world, t);
  else if (ui.screen === 'help') drawHelp(ctx);
  else if (ui.screen === 'paused') drawPaused(ctx);
  else if (ui.screen === 'festival') drawFestival(ctx, world, t);
}

export function bedAt(x, y) {
  for (let i = 0; i < COLS * ROWS; i++) {
    const r = bedRect(i);
    if (x >= r.x - 3 && x <= r.x + r.w + 3 && y >= r.y - 3 && y <= r.y + r.h + 3) return i;
  }
  return null;
}

export { FIELD_X, FIELD_Y, BED_W, BED_H, BED_GAP_X, BED_GAP_Y };
