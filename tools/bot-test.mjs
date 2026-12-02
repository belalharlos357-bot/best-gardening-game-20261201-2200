// Headless bot test: drives the pure simulation with a competent gardener
// policy and asserts the design's promises — a full year is playable, the
// loop earns coins, bees breed at least one hybrid, dry crops stall, and
// replays are deterministic.

import { createWorld, step, applyTool, basketValue, basketCount, serialize, deserialize, hashWorld, seasonOf, neighbours, bestBedOf } from '../game/src/world.js';
import { CROPS, BASE_CROP_IDS, HYBRID_IDS, stageOf, RIPE_STAGE, BLOOM_STAGE } from '../game/src/crops.js';
import { TUNING, WELL } from '../game/src/config.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ': ' + detail : ''));
  if (!ok) failures += 1;
}

function bestSeed(world) {
  const seasonId = seasonOf(world).id;
  const owned = [...HYBRID_IDS, ...BASE_CROP_IDS].filter((id) => (world.seeds[id] || 0) > 0);
  if (!owned.length) return null;
  owned.sort((a, b) => {
    const sa = (CROPS[a].season === seasonId ? 2 : 0) + CROPS[a].sell / 50;
    const sb = (CROPS[b].season === seasonId ? 2 : 0) + CROPS[b].sell / 50;
    return sb - sa;
  });
  return owned[0];
}

function botIntent(world) {
  const intent = {};
  const beds = world.beds;
  // Refill run: walk to the well when the can is dry and something is thirsty.
  const thirsty = beds.some((b) => b.state === 'planted' && b.moisture < 0.3);
  if (world.canCharges <= 0 && thirsty) {
    const dx = WELL.x - world.gardener.x;
    const dy = WELL.y - world.gardener.y;
    if (Math.hypot(dx, dy) > 30) {
      intent.mx = Math.sign(dx);
      intent.my = Math.sign(dy);
      return intent;
    }
  }
  // Deliver / sell when worthwhile.
  if (world.order && (world.basket[world.order.crop] || []).length >= world.order.qty) {
    intent.deliver = true;
    return intent;
  }
  // Hold order crops back from the market stall until the order can ship.
  const orderHave = world.order ? (world.basket[world.order.crop] || []).length : 0;
  const holdingForOrder = world.order && orderHave > 0 && orderHave < world.order.qty && basketCount(world) < 12;
  if (!holdingForOrder && (basketValue(world) >= 45 || basketCount(world) >= 7)) {
    intent.sell = true;
    return intent;
  }
  // Buy upgrades with spare coins, in a sensible order.
  for (const id of ['bigcan', 'hive', 'scarecrow', 'compostbin', 'sprinkler', 'greenhouse']) {
    if (!world.upgrades[id]) {
      const cost = { bigcan: 60, hive: 80, scarecrow: 70, compostbin: 50, sprinkler: 120, greenhouse: 160 }[id];
      if (world.coins >= cost + 25) {
        intent.buyUpgrade = id;
        return intent;
      }
      break;
    }
  }
  // Keep seeds stocked.
  const seed = bestSeed(world);
  if (!seed) {
    const seasonId = seasonOf(world).id;
    const buyable = BASE_CROP_IDS.filter((id) => world.coins >= CROPS[id].seedCost)
      .sort((a, b) => (CROPS[b].season === seasonId) - (CROPS[a].season === seasonId))[0];
    if (buyable) {
      intent.buySeed = buyable;
      return intent;
    }
  }
  // Cross Contract: plant the two parents side by side and keep them watered
  // so their bloom windows overlap and a bee can cross them.
  const contract = world.contract;
  if (contract && !contract.done) {
    const [pa, pb] = contract.parents;
    const ia = bestBedOf(world, pa);
    const ib = bestBedOf(world, pb);
    const missing = ia < 0 ? pa : ib < 0 ? pb : null;
    if (missing) {
      if ((world.seeds[missing] || 0) <= 0 && world.coins >= CROPS[missing].seedCost + 5) {
        return { buySeed: missing };
      }
      if ((world.seeds[missing] || 0) > 0) {
        const anchor = missing === pa ? ib : ia;
        let target = anchor >= 0 ? neighbours(anchor).find((n) => beds[n].state === 'tilled') : undefined;
        if (target == null) target = beds.findIndex((b) => b.state === 'tilled');
        if (target >= 0) return { tool: 'seeds', seed: missing, toolBed: target };
        const grass = beds.findIndex((b) => b.state === 'grass');
        if (grass >= 0) return { tool: 'hoe', toolBed: grass };
      }
    } else {
      // Both parents planted: keep the lagging one watered toward bloom.
      for (const i of [ia, ib]) {
        if (stageOf(beds[i].growth) < BLOOM_STAGE && beds[i].moisture < 0.55 && world.canCharges > 0) {
          return { tool: 'can', toolBed: i };
        }
      }
    }
  }
  // Work priorities.
  const ripe = beds.findIndex((b) => b.state === 'planted' && stageOf(b.growth) === RIPE_STAGE);
  if (ripe >= 0) return { tool: 'harvest', toolBed: ripe };
  const pest = beds.findIndex((b) => b.pest);
  if (pest >= 0) return { tool: 'shoo', toolBed: pest };
  const dry = beds.findIndex((b) => b.state === 'planted' && b.moisture < 0.35 && stageOf(b.growth) < RIPE_STAGE);
  if (dry >= 0 && world.canCharges > 0) return { tool: 'can', toolBed: dry };
  const tilled = beds.findIndex((b) => b.state === 'tilled');
  if (tilled >= 0 && seed) {
    // Sow the order crop while the order is still short of its quantity.
    let sowSeed = seed;
    if (world.order && (world.seeds[world.order.crop] || 0) > 0) {
      const planted = beds.filter((b) => b.state === 'planted' && b.crop === world.order.crop).length;
      if (orderHave + planted < world.order.qty + 1) sowSeed = world.order.crop;
    }
    return { tool: 'seeds', seed: sowSeed, toolBed: tilled };
  }
  const grass = beds.findIndex((b) => b.state === 'grass');
  if (grass >= 0) return { tool: 'hoe', toolBed: grass };
  const uncomposted = beds.findIndex((b) => b.state === 'planted' && !b.composted && stageOf(b.growth) < RIPE_STAGE);
  if (uncomposted >= 0 && world.coins > 30) return { tool: 'compost', toolBed: uncomposted };
  const damp = beds.findIndex((b) => b.state === 'planted' && b.moisture < 0.6 && stageOf(b.growth) < RIPE_STAGE);
  if (damp >= 0 && world.canCharges > 0) return { tool: 'can', toolBed: damp };
  return intent;
}

const stagesSeen = new Set();
function runYear(seed) {
  const world = createWorld(seed);
  let decisionCooldown = 0;
  let guard = 0;
  while (!world.festival && guard < 400000) {
    guard += 1;
    decisionCooldown -= 1;
    let intent = {};
    if (decisionCooldown <= 0) {
      intent = botIntent(world);
      decisionCooldown = 20; // re-decide every third of a second
      if (world.stamina <= 1 || world.dayTime > TUNING.dayLength - 4) intent.sleep = true;
    }
    step(world, 1 / 60, intent);
    if (guard % 30 === 0) {
      for (const b of world.beds) if (b.state === 'planted') stagesSeen.add(stageOf(b.growth));
    }
  }
  return world;
}

const year = runYear(42);
check('bot finishes the year', !!year.festival, 'festival=' + (year.festival ? year.festival.rank : 'none'));
check('bot earns coins', year.stats.earned >= 150, 'earned=' + year.stats.earned);
check('bot harvests regularly', year.stats.harvested >= 15, 'harvested=' + year.stats.harvested);
check('bees breed a hybrid', Object.keys(year.discovered).length >= 1,
  'discovered=' + Object.keys(year.discovered).join(',') + ' crosses=' + year.stats.crosses);
check('bot delivers orders', year.stats.ordersDone >= 1, 'orders=' + year.stats.ordersDone);
check('five growth stages observed', stagesSeen.size === 5, 'stages=' + [...stagesSeen].sort().join(','));
check('daily cross contract completes', year.stats.contracts >= 1, 'contracts=' + year.stats.contracts);
console.log('festival score=' + (year.festival ? year.festival.score : 0) + ' coins=' + year.coins + ' hash=' + hashWorld(year));

// Determinism: same seed, same year.
const again = runYear(42);
check('deterministic replay', hashWorld(year) === hashWorld(again), hashWorld(year) + ' vs ' + hashWorld(again));
const other = runYear(777);
check('seed changes the year', hashWorld(year) !== hashWorld(other), hashWorld(other));

// Moisture mechanic: a watered crop grows, a neglected one stalls.
function growthTrial(water) {
  const w = createWorld(5);
  applyTool(w, 7, 'hoe');
  w.gardener.seed = 'honeygourd';
  w.seeds.honeygourd = 1;
  applyTool(w, 7, 'seeds');
  for (let s = 0; s < 60 * 110; s++) {
    if (water && s % 300 === 0) {
      w.stamina = TUNING.staminaPerDay;
      w.canCharges = 6;
      applyTool(w, 7, 'can');
    }
    step(w, 1 / 60, {});
  }
  return w.beds[7].growth;
}
const wet = growthTrial(true);
const dry = growthTrial(false);
check('watered crop outgrows neglected crop', wet > dry + 0.3, 'wet=' + wet.toFixed(2) + ' dry=' + dry.toFixed(2));

// Tool guards and save round-trip.
const w2 = createWorld(9);
const msg = applyTool(w2, 3, 'seeds');
check('sowing grass is refused with guidance', /Till/.test(msg), msg);
applyTool(w2, 3, 'hoe');
w2.gardener.seed = 'sunberry';
applyTool(w2, 3, 'seeds');
const before = hashWorld(w2);
const restored = deserialize(serialize(w2), 9);
check('save round-trip preserves the garden', hashWorld(restored) === before, before + ' vs ' + hashWorld(restored));

// Passive garden: nothing planted, nothing earned, year still ends.
const idle = createWorld(3);
let guard = 0;
while (!idle.festival && guard < 400000) {
  guard += 1;
  step(idle, 1 / 60, { sleep: idle.dayTime > 10 });
}
check('idle year ends with no earnings', !!idle.festival && idle.stats.earned === 0 && idle.stats.harvested === 0,
  'score=' + (idle.festival ? idle.festival.score : 'none'));

if (failures > 0) {
  console.error(failures + ' bot-test failure(s)');
  process.exitCode = 1;
} else {
  console.log('bot-test: all checks passed');
}
