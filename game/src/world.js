// The garden world: twelve terraced beds, the gardener, and the rules that
// turn tools into tilled soil, planted seeds, watered crops and harvests.
// Soil moisture and care carry between days, so yesterday's watering matters.

import { CROP_BY_ID, stageOf, seasonGrowthFactor, qualityStars, harvestValue, STAGE_RIPE } from './crops.js';
import { seasonOfDay, dayOfSeason, isFestivalDay, festivalScore, festivalRank } from './seasons.js';
import { rollWeather, applyWeatherToBeds, WEATHER } from './weather.js';
import { maybeSpawnPests, pestsEatCrops } from './pests.js';
import { makeQuest } from './quests.js';

export const COLS = 4;
export const ROWS = 3;
export const DAY_SECONDS = 75; // one in-game day of real time
export const MAX_STAMINA = 100;

export const TOOLS = [
  { id: 'hoe', name: 'Hoe', icon: '⛏️', key: '1', hint: 'Till an empty bed' },
  { id: 'can', name: 'Watering Can', icon: '🪣', key: '2', hint: 'Water a bed' },
  { id: 'seed', name: 'Plant Seeds', icon: '🌱', key: '3', hint: 'Sow the selected seed' },
  { id: 'feed', name: 'Compost', icon: '🧺', key: '4', hint: 'Feed a growing crop' },
  { id: 'hand', name: 'Harvest', icon: '✋', key: '5', hint: 'Pick a ripe crop' },
  { id: 'shoo', name: 'Shoo Pests', icon: '🪶', key: '6', hint: 'Chase aphids away' },
];

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function makeBed(index) {
  return {
    index, tilled: false, cropId: null, ageDays: 0,
    moisture: 0.45, care: 0, fed: false, pests: false, frostBitten: false,
  };
}

export function freshState(seed = 7) {
  const rng = makeRng(seed);
  const state = {
    seed, rng, time: 0, day: 1, dayTime: 0,
    coins: 40, reputation: 0, stamina: MAX_STAMINA,
    beds: Array.from({ length: COLS * ROWS }, (_, i) => makeBed(i)),
    seeds: { cloudpea: 4, sunberry: 3, emberpepper: 2, starroot: 0, moonmelon: 1, honeygourd: 0 },
    basket: {}, // cropId -> [{stars}] harvested units
    tool: 'hoe', selectedSeed: 'cloudpea',
    weather: 'sun', forecast: 'sun',
    upgrades: { bigCan: false, sprinkler: false, scarecrow: false, greenhouse: false, compost: false },
    quest: null, totalHarvested: 0, totalEarned: 0,
    gardener: { x: 640, y: 470, tx: 640, ty: 470, action: null, actionT: 0, facing: 1 },
    particles: [], toasts: [], festival: null, tutorialStep: 0,
    dayStartedAt: 0,
  };
  state.weather = rollWeather(seasonOfDay(1).name, rng);
  state.forecast = rollWeather(seasonOfDay(2).name, rng);
  state.quest = makeQuest(state);
  return state;
}

export function basketCount(state, cropId) {
  return (state.basket[cropId] ?? []).length;
}

export function basketTotal(state) {
  return Object.values(state.basket).reduce((sum, list) => sum + list.length, 0);
}

export function bedStage(bed) {
  if (!bed.cropId) return -1;
  return stageOf(CROP_BY_ID[bed.cropId], bed.ageDays);
}

function spendStamina(state, amount) {
  if (state.stamina < amount) return false;
  state.stamina -= amount;
  return true;
}

export function toast(state, text, seconds = 4) {
  state.toasts.push({ text, until: state.time + seconds });
  if (state.toasts.length > 3) state.toasts.shift();
}

/** Apply the selected tool to a bed. Returns a short result message or null. */
export function applyTool(state, bedIndex) {
  const bed = state.beds[bedIndex];
  const tool = state.tool;
  if (tool === 'hoe') {
    if (bed.cropId) return 'That bed is already planted.';
    if (bed.tilled) return 'Already tilled and ready.';
    if (!spendStamina(state, 6)) return 'Too tired — sleep to rest.';
    bed.tilled = true; bed.moisture = Math.max(bed.moisture, 0.35);
    return 'Bed tilled. Now plant a seed (key 3).';
  }
  if (tool === 'seed') {
    if (!bed.tilled) return 'Till the bed first (key 1).';
    if (bed.cropId) return 'Something is already growing here.';
    const cropId = state.selectedSeed;
    if ((state.seeds[cropId] ?? 0) <= 0) return `No ${CROP_BY_ID[cropId].name} seeds — buy more on the right.`;
    if (!spendStamina(state, 4)) return 'Too tired — sleep to rest.';
    state.seeds[cropId] -= 1;
    bed.cropId = cropId; bed.ageDays = 0; bed.care = 0; bed.fed = false; bed.frostBitten = false;
    return `${CROP_BY_ID[cropId].name} planted. Water it daily!`;
  }
  if (tool === 'can') {
    if (!spendStamina(state, 3)) return 'Too tired — sleep to rest.';
    const targets = state.upgrades.bigCan
      ? state.beds.filter((b) => Math.abs(b.index % COLS - bedIndex % COLS) + Math.abs(Math.floor(b.index / COLS) - Math.floor(bedIndex / COLS)) <= 1)
      : [bed];
    for (const b of targets) { b.moisture = Math.min(1, b.moisture + 0.55); if (b.cropId) b.care += 1; }
    return state.upgrades.bigCan ? 'Watered this bed and its neighbours.' : 'Watered. The soil darkens with moisture.';
  }
  if (tool === 'feed') {
    if (!bed.cropId) return 'Nothing growing to feed.';
    if (bed.fed) return 'Already fed today.';
    if (!spendStamina(state, 3)) return 'Too tired — sleep to rest.';
    bed.fed = true; bed.care += state.upgrades.compost ? 3 : 2; bed.ageDays += 0.15;
    return 'Compost worked in. This crop will shine.';
  }
  if (tool === 'hand') {
    if (!bed.cropId) return 'Nothing to pick here.';
    if (bedStage(bed) !== STAGE_RIPE) return 'Not ripe yet — give it more days.';
    if (!spendStamina(state, 4)) return 'Too tired — sleep to rest.';
    const crop = CROP_BY_ID[bed.cropId];
    const stars = qualityStars(bed.care);
    (state.basket[bed.cropId] ??= []).push({ stars });
    state.totalHarvested += 1;
    const wasCrop = bed.cropId;
    bed.cropId = null; bed.ageDays = 0; bed.care = 0; bed.fed = false; bed.pests = false; bed.tilled = true;
    return `Harvested ${crop.name} ${'★'.repeat(stars)}! Sell it at the market stall. (${wasCrop})`;
  }
  if (tool === 'shoo') {
    if (!bed.pests) return 'No pests here.';
    if (!spendStamina(state, 2)) return 'Too tired — sleep to rest.';
    bed.pests = false; bed.care += 1;
    return 'Aphids shooed away!';
  }
  return null;
}

/** Advance the world by dt seconds of real time. */
export function stepWorld(state, dt) {
  state.time += dt;
  state.dayTime += dt;
  const dayFraction = dt / DAY_SECONDS;
  const season = seasonOfDay(state.day);
  const weatherFactor = WEATHER[state.weather].growthFactor;

  for (const bed of state.beds) {
    // Soil slowly dries; rain keeps it wet.
    bed.moisture = Math.max(0, bed.moisture - dayFraction * (state.weather === 'rain' ? -0.4 : 0.22));
    if (!bed.cropId) continue;
    const crop = CROP_BY_ID[bed.cropId];
    const moistureFactor = bed.moisture > 0.25 ? 1 : 0.35;
    const greenhouseFactor = state.upgrades.greenhouse ? 1.15 : 1;
    bed.ageDays += dayFraction * seasonGrowthFactor(crop, season.name) * weatherFactor * moistureFactor * greenhouseFactor;
    if (bed.pests) bed.care = Math.max(0, bed.care - dayFraction * 0.5);
  }

  if (state.upgrades.sprinkler) {
    for (const bed of state.beds) bed.moisture = Math.min(1, bed.moisture + dayFraction * 0.3);
  }

  // Gardener walks toward target, then plays the tool animation.
  const g = state.gardener;
  const dx = g.tx - g.x; const dy = g.ty - g.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 4) {
    const speed = 260 * dt;
    g.x += (dx / dist) * Math.min(speed, dist);
    g.y += (dy / dist) * Math.min(speed, dist);
    g.facing = dx >= 0 ? 1 : -1;
  } else if (g.action) {
    g.actionT += dt;
    if (g.actionT > 0.9) { g.action = null; g.actionT = 0; }
  }

  stepParticles(state, dt);
  if (state.dayTime >= DAY_SECONDS) endDay(state);
}

export function stepParticles(state, dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.gravity ?? 0) * dt; p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

export function burst(state, x, y, kind, count = 14) {
  for (let i = 0; i < count; i += 1) {
    state.particles.push({
      x, y, kind, life: 0.5 + state.rng() * 0.7,
      vx: (state.rng() - 0.5) * 120, vy: -40 - state.rng() * 90, gravity: kind === 'water' ? 260 : 30,
    });
  }
}

/** End the day: weather lands, pests act, frost bites, a new day begins. */
export function endDay(state) {
  applyWeatherToBeds(state.beds, state.weather);
  pestsEatCrops(state);
  maybeSpawnPests(state);
  if (state.weather === 'frost' && !state.upgrades.greenhouse) {
    for (const bed of state.beds) {
      if (bed.cropId && bedStage(bed) < STAGE_RIPE) { bed.ageDays = Math.max(0, bed.ageDays - 0.4); bed.frostBitten = true; }
    }
    toast(state, 'Frost nipped the young crops. A greenhouse would protect them.', 5);
  }
  for (const bed of state.beds) bed.fed = false;
  state.day += 1;
  state.dayTime = 0;
  state.stamina = MAX_STAMINA;
  state.weather = state.forecast;
  state.forecast = rollWeather(seasonOfDay(state.day + 1).name, state.rng);
  const season = seasonOfDay(state.day);
  toast(state, `Day ${state.day} — ${season.name} ${dayOfSeason(state.day)}. ${WEATHER[state.weather].name} today.`, 4.5);
  if (isFestivalDay(state.day - 1)) {
    const score = festivalScore(state);
    state.festival = { score, rank: festivalRank(score), year: Math.floor((state.day - 2) / 28) + 1 };
    toast(state, `🎉 Year-end festival! Score ${score} — ${state.festival.rank}.`, 7);
  }
  if (!state.quest) state.quest = makeQuest(state);
}

export function sellBasket(state) {
  let earned = 0; let units = 0;
  for (const [cropId, list] of Object.entries(state.basket)) {
    for (const unit of list) { earned += harvestValue(CROP_BY_ID[cropId], unit.stars); units += 1; }
  }
  if (units === 0) return 'Your basket is empty — harvest ripe crops first.';
  state.basket = {};
  state.coins += earned; state.totalEarned += earned;
  return `Sold ${units} crops for ${earned} coins at the market stall!`;
}

export function buySeed(state, cropId) {
  const crop = CROP_BY_ID[cropId];
  if (state.coins < crop.seedCost) return `Not enough coins for ${crop.name} seed (${crop.seedCost}).`;
  state.coins -= crop.seedCost;
  state.seeds[cropId] = (state.seeds[cropId] ?? 0) + 1;
  return `Bought a ${crop.name} seed.`;
}
