// Boot and game loop: fixed-timestep simulation, input intents, world
// events turned into particles/sound, autosave, and the ?shot= staged
// scenes used for screenshots.

import { createWorld, step, serialize, deserialize, seasonOf } from './world.js';
import { createEffects, spawnDroplets, spawnSparkles, spawnPollen, spawnSoil, addText, stepEffects, drawEffects } from './effects.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { draw, bedAt, panelButtons } from './render.js';
import { buildShot } from './shots.js';
import { TOOLS, PESTS, EVENTS, bedCenter, WELL } from './config.js';
import { CROPS, BASE_CROP_IDS, HYBRID_IDS } from './crops.js';

const SAVE_KEY = 'beesong-hollow-save-v1';
const STEP = 1 / 60;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shotName = params.get('shot');

const audio = createAudio();
const fx = createEffects();

let world;
let screen = 'title';
let banner = null;

if (shotName) {
  const built = buildShot(shotName, seed);
  world = built.world;
  screen = built.screen;
  banner = built.banner || null;
  if (banner) addText(fx, banner.x, banner.y, banner.text, banner.color, 26);
  if (screen === 'play') {
    spawnDroplets(fx, bedCenter(14).x, bedCenter(14).y, 30);
    spawnSparkles(fx, bedCenter(0).x, bedCenter(0).y - 10, '#c9a0f2', 14);
  }
} else {
  let saved = null;
  try {
    saved = localStorage.getItem(SAVE_KEY);
  } catch {
    saved = null;
  }
  world = saved ? deserialize(saved, seed) : createWorld(seed);
  screen = 'title';
}

const input = createInput(canvas);
let hoverBed = null;
let saveTimer = 0;
let elapsed = 0;

function announce(msg) {
  statusEl.textContent = msg;
}

function save() {
  if (shotName) return;
  try {
    localStorage.setItem(SAVE_KEY, serialize(world));
  } catch {
    // Storage unavailable: play on without saving.
  }
}

function nearestBed() {
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < world.beds.length; i++) {
    const c = bedCenter(i);
    const d = Math.hypot(c.x - world.gardener.x, c.y - world.gardener.y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function cycleSeed() {
  const ids = [...BASE_CROP_IDS, ...HYBRID_IDS.filter((id) => world.discovered[id])];
  const idx = ids.indexOf(world.gardener.seed);
  world.gardener.seed = ids[(idx + 1) % ids.length];
  world.gardener.tool = 'seeds';
  audio.click();
  announce('Seed picked: ' + CROPS[world.gardener.seed].name);
}

function handleClick(click, intent) {
  // Panel buttons first.
  for (const b of panelButtons(world)) {
    if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
      if (b.id.startsWith('seed:')) {
        world.gardener.seed = b.crop;
        world.gardener.tool = 'seeds';
        audio.click();
      } else if (b.id.startsWith('buy:')) {
        intent.buySeed = b.crop;
      } else if (b.id === 'sell') {
        intent.sell = true;
      } else if (b.id === 'deliver') {
        intent.deliver = true;
      } else if (b.id === 'jar') {
        intent.jar = true;
      } else if (b.id.startsWith('upgrade:')) {
        intent.buyUpgrade = b.upgrade;
      } else if (b.id.startsWith('tool:')) {
        world.gardener.tool = b.tool;
        audio.click();
      }
      return;
    }
  }
  // A pest under the cursor picks its own counter-tool.
  if (world.crow && Math.hypot(click.x - world.crow.x, click.y - world.crow.y) < 30) {
    world.gardener.tool = 'net';
    intent.toolBed = world.crow.bed;
    return;
  }
  for (let i = 0; i < world.beds.length; i++) {
    const pest = world.beds[i].pest;
    if (pest && Math.hypot(click.x - pest.x, click.y - pest.y) < 22) {
      world.gardener.tool = PESTS[pest.kind || 'aphid'].tool;
      intent.toolBed = i;
      return;
    }
  }
  const bed = bedAt(click.x, click.y);
  if (bed != null) intent.toolBed = bed;
}

function drainEvents() {
  for (const ev of world.events) {
    if (ev.kind === 'water') {
      const c = bedCenter(ev.bed);
      spawnDroplets(fx, c.x, c.y);
      audio.water();
    } else if (ev.kind === 'till') {
      const c = bedCenter(ev.bed);
      spawnSoil(fx, c.x, c.y);
      audio.till();
    } else if (ev.kind === 'sow') {
      const c = bedCenter(ev.bed);
      spawnSparkles(fx, c.x, c.y - 6, '#9fe870', 10);
      audio.sow();
    } else if (ev.kind === 'compost') {
      const c = bedCenter(ev.bed);
      spawnSparkles(fx, c.x, c.y - 6, '#7ec850', 10);
      audio.compost();
    } else if (ev.kind === 'harvest') {
      const c = bedCenter(ev.bed);
      spawnSparkles(fx, c.x, c.y - 14, '#ffd23e', 20);
      addText(fx, c.x, c.y - 44, '★'.repeat(ev.stars) + ' ' + CROPS[ev.crop].name + '!', '#ffe97a', 19);
      audio.harvest(ev.stars);
    } else if (ev.kind === 'hybridSeed') {
      const c = bedCenter(ev.bed);
      addText(fx, c.x, c.y - 66, '✿ +' + ev.count + ' ' + CROPS[ev.hybrid].name + ' seed!', '#e6dcff', 18);
      audio.hybridSeed();
    } else if (ev.kind === 'cross') {
      const a = bedCenter(ev.a);
      const b = bedCenter(ev.b);
      spawnSparkles(fx, (a.x + b.x) / 2, (a.y + b.y) / 2 - 30, '#c9a0f2', 24);
      addText(fx, (a.x + b.x) / 2, (a.y + b.y) / 2 - 64, '✿ CROSSED → ' + CROPS[ev.hybrid].name + '!', '#e6dcff', 20);
      audio.cross();
    } else if (ev.kind === 'contract') {
      const c = bedCenter(ev.bed);
      spawnSparkles(fx, c.x, c.y - 20, '#ffe97a', 30);
      addText(fx, 450, 150, '✿ CROSS CONTRACT COMPLETE: ' + CROPS[ev.hybrid].name + ' +' + ev.reward + ' coins! ✿', '#ffe97a', 24);
      audio.coin();
      announce('Cross Contract complete: ' + CROPS[ev.hybrid].name + '.');
    } else if (ev.kind === 'pop') {
      const c = bedCenter(ev.bed);
      spawnSparkles(fx, c.x, c.y - 10, '#e5534b', 12);
      addText(fx, c.x, c.y - 36, 'Cleared!', '#ffb3ab', 16);
      audio.pop();
    } else if (ev.kind === 'spray') {
      const c = bedCenter(ev.bed);
      spawnSparkles(fx, c.x, c.y - 10, '#9fe870', 14);
      addText(fx, c.x, c.y - 36, 'Mites sprayed!', '#c8f7c5', 16);
      audio.pop();
    } else if (ev.kind === 'salt') {
      const c = bedCenter(ev.bed);
      spawnSparkles(fx, c.x, c.y - 6, '#ffffff', 12);
      addText(fx, c.x, c.y - 36, 'Salt ring!', '#eafffb', 16);
      audio.pop();
    } else if (ev.kind === 'net') {
      const c = bedCenter(ev.bed);
      spawnSparkles(fx, c.x, c.y - 16, '#a8e0fb', 12);
      addText(fx, c.x, c.y - 40, 'Netted!', '#dff2ff', 16);
      audio.click();
    } else if (ev.kind === 'quest') {
      addText(fx, 450, 150, '★ SEASON QUEST: ' + ev.text + ' +' + ev.reward + ' coins! ★', '#ffe97a', 22);
      audio.coin();
      announce('Season quest complete: ' + ev.text + '.');
    } else if (ev.kind === 'crowArrive') {
      audio.crow();
      announce('A crow is eyeing a ripe crop — net it with tool 9!');
    } else if (ev.kind === 'coin') {
      addText(fx, 760, 620, '+' + ev.amount + ' coins', '#ffe97a', 20);
      audio.coin();
    } else if (ev.kind === 'buy') {
      audio.buy();
    } else if (ev.kind === 'upgrade') {
      audio.upgrade();
      addText(fx, 640, 120, 'Upgrade built!', '#ffe97a', 20);
    } else if (ev.kind === 'refill') {
      spawnDroplets(fx, WELL.x, WELL.y - 10, 16);
      audio.refill();
    } else if (ev.kind === 'ripe') {
      const c = bedCenter(ev.bed);
      addText(fx, c.x, c.y - 40, CROPS[ev.crop].name + ' ripe!', '#ffe97a', 15);
      audio.ripe();
    } else if (ev.kind === 'pest') {
      audio.pest();
    } else if (ev.kind === 'crow') {
      audio.crow();
    } else if (ev.kind === 'day') {
      audio.day();
      const evName = world.event && world.event !== 'none' ? ' ' + EVENTS[world.event].name + '!' : '';
      announce('Day ' + ev.day + ', ' + seasonOf(world).name + '.' + evName);
    } else if (ev.kind === 'festival') {
      audio.festival();
      screen = 'festival';
      announce('Harvest Festival! Score ' + world.festival.score + '.');
    }
  }
  world.events.length = 0;
}

function newYear() {
  world = createWorld(seed + Math.floor(elapsed));
  screen = 'play';
  save();
  announce('A new year in Beesong Hollow.');
}

let last = performance.now();
let accumulator = 0;
let shotFrames = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  elapsed += dt;
  const inp = input.poll();
  hoverBed = bedAt(inp.mouse.x, inp.mouse.y);

  if (shotName) {
    // Screenshot mode: let effects breathe for a few frames, hold the scene.
    shotFrames += 1;
    if (shotFrames % 3 === 0) {
      for (const bee of world.bees) if (bee.pollen) spawnPollen(fx, bee.x, bee.y);
    }
    const g = world.gardener;
    if (g.actionTimer > 0 && g.tool === 'can' && g.actionBed != null && shotFrames % 2 === 0) {
      const c = bedCenter(g.actionBed);
      spawnDroplets(fx, c.x, c.y, 10);
    }
    stepEffects(fx, dt);
    draw(ctx, world, fx, { screen, hoverBed: null }, elapsed);
    drawEffects(ctx, fx);
    if (shotFrames === 12) window.__shotReady = true;
    return;
  }

  if (inp.click) audio.unlock();
  if (inp.mute) announce(audio.toggleMute() ? 'Muted.' : 'Sound on.');

  if (screen === 'title') {
    if (inp.confirm || inp.click) {
      screen = 'play';
      audio.unlock();
      announce('Gardening. ' + (world.log[world.log.length - 1] || ''));
    }
    draw(ctx, world, fx, { screen, hoverBed }, elapsed);
    drawEffects(ctx, fx);
    return;
  }
  if (screen === 'festival') {
    if (inp.restart) newYear();
    draw(ctx, world, fx, { screen, hoverBed }, elapsed);
    drawEffects(ctx, fx);
    return;
  }
  if (inp.help) {
    screen = screen === 'help' ? 'play' : 'help';
  } else if (inp.pause) {
    screen = screen === 'paused' ? 'play' : screen === 'help' ? 'play' : 'paused';
  }
  if (screen !== 'play') {
    draw(ctx, world, fx, { screen, hoverBed }, elapsed);
    drawEffects(ctx, fx);
    return;
  }
  if (inp.restart) {
    newYear();
    return;
  }

  const intent = { mx: inp.mx, my: inp.my };
  if (inp.toolKey) {
    const tool = TOOLS.find((tl) => tl.key === inp.toolKey);
    if (tool) world.gardener.tool = tool.id;
  }
  if (inp.cycleSeed) cycleSeed();
  if (inp.click) handleClick(inp.click, intent);
  if (inp.useTool) intent.toolBed = nearestBed();
  if (inp.sleep) intent.sleep = true;
  if (inp.sell) intent.sell = true;
  if (inp.deliver) intent.deliver = true;
  if (inp.jar) intent.jar = true;

  accumulator += dt;
  let guard = 0;
  while (accumulator >= STEP && guard < 8) {
    step(world, STEP, intent);
    intent.toolBed = null;
    intent.sleep = false;
    intent.sell = false;
    intent.deliver = false;
    intent.jar = false;
    intent.buySeed = null;
    intent.buyUpgrade = null;
    accumulator -= STEP;
    guard += 1;
  }
  if (guard >= 8) accumulator = 0;

  drainEvents();
  for (const bee of world.bees) if (bee.pollen && Math.random() < 0.4) spawnPollen(fx, bee.x, bee.y);
  stepEffects(fx, dt);
  audio.stepMusic(dt, seasonOf(world).id);

  saveTimer += dt;
  if (saveTimer > 2) {
    saveTimer = 0;
    save();
  }

  draw(ctx, world, fx, { screen, hoverBed }, elapsed);
  drawEffects(ctx, fx);
}

announce('Beesong Hollow. Press Enter to garden.');
requestAnimationFrame(frame);
