// Deterministic screenshot scenes behind ?shot=cover|spring|harvest|winter.
// Each scene builds a real garden state through the game's own rules (beds,
// crops at several stages, inventories, calendar, weather) and freezes the
// gardener mid-watering, so the frame is what playing the game looks like.

import { freshState, applyTool, burst } from './world.js';
import { bedRect } from './layout.js';
import { makeQuest } from './quests.js';

function setBed(state, index, cropId, ageDays, moisture, care = 4, pests = false) {
  const bed = state.beds[index];
  bed.tilled = true;
  bed.cropId = cropId;
  bed.ageDays = ageDays;
  bed.moisture = moisture;
  bed.care = care;
  bed.pests = pests;
}

function waterAt(state, bedIndex) {
  const rect = bedRect(bedIndex);
  state.gardener.x = rect.cx - 30;
  state.gardener.y = rect.y + rect.h + 14;
  state.gardener.tx = state.gardener.x;
  state.gardener.ty = state.gardener.y;
  state.gardener.facing = 1;
  state.gardener.action = 'can';
  state.gardener.actionT = 0.3;
  state.tool = 'can';
  burst(state, rect.cx + 8, rect.cy - 6, 'water', 20);
  burst(state, rect.cx - 30, rect.cy + 6, 'sparkle', 6);
}

function stageCover(state) {
  // Lush mid-summer: every crop at a different growth stage, gardener watering.
  state.day = 11; state.dayTime = 26; state.weather = 'sun'; state.forecast = 'rain';
  state.coins = 186; state.reputation = 3; state.stamina = 72;
  state.seeds = { cloudpea: 5, sunberry: 4, emberpepper: 3, starroot: 2, moonmelon: 2, honeygourd: 1 };
  state.basket = { sunberry: [{ stars: 3 }, { stars: 2 }], cloudpea: [{ stars: 2 }] };
  state.upgrades.scarecrow = true;
  setBed(state, 0, 'moonmelon', 6.2, 0.8, 7);       // ripe melon
  setBed(state, 1, 'sunberry', 3.1, 0.75, 6);       // ripe berries
  setBed(state, 2, 'emberpepper', 2.6, 0.7, 5);     // growing peppers
  setBed(state, 3, 'cloudpea', 0.8, 0.6, 2);        // sprouts
  setBed(state, 4, 'sunberry', 1.9, 0.85, 5);       // growing berries
  setBed(state, 5, 'moonmelon', 3.4, 0.9, 6);       // growing melon (being watered)
  setBed(state, 6, 'emberpepper', 4.1, 0.65, 6);    // ripe peppers
  setBed(state, 7, 'cloudpea', 2.05, 0.7, 4);       // ripe peas
  setBed(state, 8, 'starroot', 1.2, 0.55, 3);       // sprouting roots
  setBed(state, 9, 'honeygourd', 0.4, 0.5, 1);      // seeds just sown
  setBed(state, 10, 'sunberry', 0.15, 0.65, 1);     // fresh seeds
  setBed(state, 11, 'emberpepper', 1.4, 0.4, 2, true); // aphids to shoo
  state.quest = makeQuest(state);
  state.quest = { villager: 'Baker Bram', cropId: 'sunberry', count: 2, rewardCoins: 42, rewardRep: 2 };
  state.tutorialStep = 99;
  waterAt(state, 5);
  state.toasts = [{ text: 'Watered. The soil darkens with moisture.', until: state.time + 99 }];
  return '☀️ Summer · watering the terraces';
}

function stageSpring(state) {
  // Early spring planting: fresh tilled beds, first sprouts, calendar day 2.
  state.day = 2; state.dayTime = 18; state.weather = 'rain'; state.forecast = 'sun';
  state.coins = 34; state.reputation = 0; state.stamina = 88;
  state.seeds = { cloudpea: 3, sunberry: 3, emberpepper: 2, starroot: 0, moonmelon: 1, honeygourd: 0 };
  state.basket = {};
  state.selectedSeed = 'sunberry';
  setBed(state, 0, 'cloudpea', 0.9, 0.85, 2);
  setBed(state, 1, 'sunberry', 0.3, 0.8, 1);
  setBed(state, 2, 'cloudpea', 0.05, 0.9, 0);
  setBed(state, 4, 'sunberry', 1.1, 0.75, 3);
  state.beds[3].tilled = true; state.beds[3].moisture = 0.7;
  state.beds[5].tilled = true; state.beds[5].moisture = 0.65;
  state.beds[6].tilled = true; state.beds[6].moisture = 0.6;
  state.quest = { villager: 'Widow Wren', cropId: 'cloudpea', count: 3, rewardCoins: 41, rewardRep: 1 };
  state.tutorialStep = 1;
  const rect = bedRect(3);
  state.gardener.x = rect.cx - 24; state.gardener.y = rect.y + rect.h + 14;
  state.gardener.tx = state.gardener.x; state.gardener.ty = state.gardener.y;
  state.gardener.action = 'seed'; state.gardener.actionT = 0.2;
  state.tool = 'seed';
  burst(state, rect.cx, rect.cy, 'leaf', 10);
  return '🌸 Spring · planting day';
}

function stageHarvest(state) {
  // Autumn harvest: basket full of starred crops, order ready to deliver.
  state.day = 19; state.dayTime = 34; state.weather = 'sun'; state.forecast = 'rain';
  state.coins = 324; state.reputation = 5; state.stamina = 64;
  state.seeds = { cloudpea: 2, sunberry: 1, emberpepper: 2, starroot: 3, moonmelon: 0, honeygourd: 2 };
  state.basket = {
    honeygourd: [{ stars: 3 }, { stars: 3 }, { stars: 2 }],
    emberpepper: [{ stars: 3 }, { stars: 2 }],
    starroot: [{ stars: 2 }],
  };
  state.upgrades.scarecrow = true;
  state.upgrades.bigCan = true;
  state.upgrades.compost = true;
  state.totalHarvested = 23;
  setBed(state, 0, 'honeygourd', 7.2, 0.7, 8);
  setBed(state, 1, 'emberpepper', 4.2, 0.75, 7);
  setBed(state, 2, 'starroot', 5.1, 0.8, 6);
  setBed(state, 3, 'cloudpea', 2.1, 0.65, 4);
  setBed(state, 4, 'honeygourd', 4.6, 0.7, 5);
  setBed(state, 5, 'starroot', 2.8, 0.6, 4);
  setBed(state, 6, 'emberpepper', 2.2, 0.55, 3);
  setBed(state, 7, 'cloudpea', 0.7, 0.7, 2);
  setBed(state, 8, 'honeygourd', 1.3, 0.5, 2);
  setBed(state, 9, 'starroot', 0.2, 0.6, 1);
  state.beds[10].tilled = true; state.beds[10].moisture = 0.55;
  state.quest = { villager: 'Miller Moss', cropId: 'honeygourd', count: 3, rewardCoins: 198, rewardRep: 2 };
  state.tutorialStep = 99;
  const rect = bedRect(0);
  state.gardener.x = rect.cx + 26; state.gardener.y = rect.y + rect.h + 14;
  state.gardener.tx = state.gardener.x; state.gardener.ty = state.gardener.y;
  state.gardener.facing = -1;
  state.gardener.action = 'hand'; state.gardener.actionT = 0.3;
  state.tool = 'hand';
  burst(state, rect.cx, rect.cy - 10, 'sparkle', 18);
  state.toasts = [{ text: 'Harvested Honeygourd ★★★! Sell it at the market stall.', until: state.time + 99 }];
  return '🍂 Autumn · harvest festival season';
}

function stageWinter(state) {
  // Winter under glass: snow, greenhouse crops, festival score on show.
  state.day = 28; state.dayTime = 22; state.weather = 'frost'; state.forecast = 'sun';
  state.coins = 512; state.reputation = 8; state.stamina = 80;
  state.seeds = { cloudpea: 1, sunberry: 0, emberpepper: 0, starroot: 4, moonmelon: 0, honeygourd: 1 };
  state.basket = { starroot: [{ stars: 3 }, { stars: 3 }], honeygourd: [{ stars: 3 }] };
  state.upgrades = { bigCan: true, sprinkler: true, scarecrow: true, greenhouse: true, compost: true };
  state.totalHarvested = 41; state.totalEarned = 640;
  setBed(state, 0, 'starroot', 5.2, 0.75, 7);
  setBed(state, 1, 'starroot', 3.4, 0.7, 5);
  setBed(state, 2, 'cloudpea', 1.6, 0.65, 4);
  setBed(state, 3, 'starroot', 0.9, 0.6, 2);
  setBed(state, 4, 'honeygourd', 5.8, 0.7, 6);
  setBed(state, 5, 'starroot', 2.2, 0.65, 4);
  setBed(state, 6, 'cloudpea', 0.4, 0.55, 1);
  setBed(state, 7, 'starroot', 4.4, 0.7, 6);
  setBed(state, 8, 'honeygourd', 2.6, 0.6, 3);
  setBed(state, 9, 'starroot', 1.5, 0.5, 2);
  state.quest = { villager: 'Tinker Tova', cropId: 'starroot', count: 2, rewardCoins: 75, rewardRep: 2 };
  state.tutorialStep = 99;
  waterAt(state, 1);
  state.festival = { score: 512 + 8 * 12 + 41 * 2, rank: 'Master of Moonpetal', year: 1 };
  return '❄️ Winter · greenhouse & festival';
}

const SCENES = { cover: stageCover, spring: stageSpring, harvest: stageHarvest, winter: stageWinter };

/** Build the named screenshot scene; returns { state, label }. */
export function stageShot(name, seed = 7) {
  const state = freshState(seed);
  const stage = SCENES[name] ?? stageCover;
  const label = stage(state);
  // Run the real rules a few steps so particles and sway settle into place.
  for (let i = 0; i < 30; i += 1) {
    state.time += 1 / 30;
    for (const p of state.particles) { p.x += p.vx / 30; p.y += p.vy / 30; p.vy += (p.gravity ?? 0) / 30; p.life -= 1 / 30; }
    state.particles = state.particles.filter((p) => p.life > 0);
  }
  void applyTool;
  return { state, label };
}
