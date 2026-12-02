// The pure simulation: beds, moisture, growth, bees and cross-pollination,
// pests, weather, seasons, orders and the year-end festival. No DOM, no
// canvas — the same code runs in the browser, the bot test and the staged
// screenshot scenes, and replays identically from a seed.

import {
  COLS, ROWS, TUNING, SEASONS, DAYS_PER_SEASON, YEAR_DAYS,
  WEATHER_ODDS, UPGRADES, bedCenter, WELL,
} from './config.js';
import { CROPS, BASE_CROP_IDS, HYBRID_IDS, hybridFor, stageOf, BLOOM_STAGE, RIPE_STAGE } from './crops.js';
import { makeRng, clamp, dist } from './random.js';

const BED_COUNT = COLS * ROWS;

export function neighbours(i) {
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  const out = [];
  if (col > 0) out.push(i - 1);
  if (col < COLS - 1) out.push(i + 1);
  if (row > 0) out.push(i - COLS);
  if (row < ROWS - 1) out.push(i + COLS);
  return out;
}

export function seasonIndexOfDay(day) {
  return Math.min(3, Math.floor((day - 1) / DAYS_PER_SEASON));
}

function freshBed() {
  return {
    state: 'grass', // grass | tilled | planted
    crop: null,
    growth: 0,
    moisture: 0.35,
    care: 0, // seconds spent well-tended
    age: 0,
    composted: false,
    crossedWith: null, // hybrid id this crop was crossed into
    pest: null, // { x, y, wobble } aphid beetle on this bed
    synergy: false,
    wilted: false,
    waterFx: 0, // seconds of watering animation left (render hint)
  };
}

function rollWeather(rng, seasonId) {
  return rng.weighted(['sun', 'rain', 'drought', 'frost'], WEATHER_ODDS[seasonId]);
}

function makeOrder(rng, day) {
  const seasonId = SEASONS[seasonIndexOfDay(day)].id;
  const inSeason = BASE_CROP_IDS.filter((id) => CROPS[id].season === seasonId);
  const crop = inSeason.length && rng.chance(0.7) ? rng.pick(inSeason) : rng.pick(BASE_CROP_IDS);
  const qty = rng.int(2, 4);
  const reward = Math.round(CROPS[crop].sell * qty * 1.8) + 6;
  return { crop, qty, reward, rep: 2, name: rng.pick(['Mabel', 'Old Tom', 'Priya', 'June', 'Felix', 'Ana']) };
}

// The daily Cross Contract: one hybrid the hollow asks for today. It turns
// breeding from a happy accident into the day's plan — plant the two parents
// side by side, align their bloom windows, let a bee cross them, then
// harvest a crossed crop to collect the reward. Targets prefer hybrids not
// yet discovered, so the contract walks the player through the ledger.
export function makeContract(rng, day, discovered) {
  const seasonId = SEASONS[seasonIndexOfDay(day)].id;
  const undiscovered = HYBRID_IDS.filter((id) => !discovered[id]);
  const pool = undiscovered.length ? undiscovered : HYBRID_IDS;
  const seasonal = pool.filter((id) => CROPS[id].parents.some((p) => CROPS[p].season === seasonId));
  const hybrid = rng.pick(seasonal.length ? seasonal : pool);
  const crop = CROPS[hybrid];
  return {
    hybrid,
    parents: [...crop.parents],
    reward: 30 + crop.sell,
    rep: 2,
    done: false,
    day,
  };
}

// The best bed currently growing a crop (highest growth), or -1.
export function bestBedOf(world, cropId) {
  let best = -1;
  let bestGrowth = -1;
  world.beds.forEach((b, i) => {
    if (b.state === 'planted' && b.crop === cropId && b.growth > bestGrowth) {
      best = i;
      bestGrowth = b.growth;
    }
  });
  return best;
}

// The two beds that currently represent the contract: the live bee pair
// when a cross is in flight, else the best bed of each parent.
export function contractPairBeds(world) {
  const c = world.contract;
  if (!c) return [-1, -1];
  for (const bee of world.bees) {
    if (bee.pair && bee.pair[2] === c.hybrid) return [bee.pair[0], bee.pair[1]];
  }
  return [bestBedOf(world, c.parents[0]), bestBedOf(world, c.parents[1])];
}

// Contract progress for the HUD: what the gardener should do next, and how
// close the cross is. Pure read of world state — the panel and the bot
// both consume it.
export function contractState(world) {
  const c = world.contract;
  if (!c) return null;
  const target = CROPS[c.hybrid];
  if (c.done) return { status: 'done', pct: 1, text: 'Cross complete — +' + c.reward + ' coins banked!' };
  const crossed = world.beds.findIndex((b) => b.state === 'planted' && b.crossedWith === c.hybrid);
  if (crossed >= 0) {
    const ripe = stageOf(world.beds[crossed].growth) === RIPE_STAGE;
    return {
      status: 'crossed', pct: ripe ? 0.95 : 0.85,
      text: ripe ? 'Harvest the crossed ' + CROPS[world.beds[crossed].crop].name + ' to collect!' : 'Crossed! Let it ripen, then harvest.',
    };
  }
  for (const bee of world.bees) {
    if (bee.pair && bee.pair[2] === c.hybrid) {
      const need = TUNING.beeCrossSeconds / (world.upgrades.hive ? 2 : 1);
      const pct = clamp(bee.progress / need, 0, 1);
      return { status: 'crossing', pct: 0.55 + pct * 0.3, text: 'Bee crossing… ' + Math.round(pct * 100) + '%' };
    }
  }
  const [pa, pb] = c.parents;
  const ia = bestBedOf(world, pa);
  const ib = bestBedOf(world, pb);
  const nameA = CROPS[pa].name;
  const nameB = CROPS[pb].name;
  if (ia < 0 || ib < 0) {
    const missing = ia < 0 ? nameA : nameB;
    return { status: 'plant', pct: 0.1, text: 'Plant ' + missing + ' beside its partner.' };
  }
  const adjacent = neighbours(ia).includes(ib);
  if (!adjacent) return { status: 'plant', pct: 0.25, text: 'Grow ' + nameA + ' and ' + nameB + ' side by side.' };
  const sa = stageOf(world.beds[ia].growth);
  const sb = stageOf(world.beds[ib].growth);
  if (sa >= BLOOM_STAGE && sb >= BLOOM_STAGE) {
    return { status: 'bloom', pct: 0.55, text: 'Both blooming — a bee will cross them!' };
  }
  const lagging = sa < sb ? nameA : nameB;
  const dry = world.beds[ia].wilted || world.beds[ib].wilted;
  return {
    status: 'grow', pct: 0.4,
    text: dry ? 'A parent is thirsty — water it!' : 'Grow ' + lagging + ' to bloom (' + (sa < sb ? 'Bud→Bloom' : 'Bud→Bloom') + ').',
  };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const beds = [];
  for (let i = 0; i < BED_COUNT; i++) beds.push(freshBed());
  const world = {
    rng,
    time: 0,
    day: 1,
    dayTime: 0,
    weather: 'sun',
    forecast: 'sun',
    coins: TUNING.startCoins,
    rep: 0,
    stamina: TUNING.staminaPerDay,
    canCharges: TUNING.canCapacity,
    beds,
    gardener: {
      x: 430, y: 640, tx: null, ty: null, pendingBed: null, pendingTool: null,
      tool: 'can', seed: 'pippea', facing: 1, walkPhase: 0, moving: false,
      actionTimer: 0, actionBed: null,
    },
    seeds: { pippea: 4, sunberry: 2, emberpepper: 0, starroot: 0, honeygourd: 0, frostmint: 1 },
    basket: {}, // cropId -> [stars, ...]
    order: makeOrder(rng, 1),
    contract: makeContract(rng, 1, {}),
    upgrades: {},
    discovered: {}, // hybridId -> true
    bees: [],
    log: ['Welcome to Beesong Hollow. Till a bed with the hoe (1).'],
    stats: { earned: 0, harvested: 0, ordersDone: 0, crosses: 0, contracts: 0, pestsShooed: 0 },
    festival: null,
    events: [],
  };
  world.forecast = rollWeather(rng, 'spring');
  spawnBees(world);
  return world;
}

function beeCount(world) {
  return world.upgrades.hive ? 4 : 2;
}

export function spawnBees(world) {
  world.bees = [];
  for (let i = 0; i < beeCount(world); i++) {
    world.bees.push({
      x: 200 + i * 90, y: 130, tx: 200 + i * 90, ty: 130,
      pair: null, progress: 0, leg: 0, wobble: world.rng.range(0, 6.28), pollen: false,
    });
  }
}

export function seasonOf(world) {
  return SEASONS[seasonIndexOfDay(world.day)];
}

export function canCapacity(world) {
  return world.upgrades.bigcan ? TUNING.bigCanCapacity : TUNING.canCapacity;
}

function pushLog(world, msg) {
  world.log.push(msg);
  if (world.log.length > 4) world.log.shift();
}

function emit(world, ev) {
  world.events.push(ev);
}

// --- tool actions ---------------------------------------------------------

export function applyTool(world, bedIdx, tool) {
  const bed = world.beds[bedIdx];
  const g = world.gardener;
  if (world.festival) return 'The year is over — press R for a new year.';
  if (world.stamina <= 0) return 'Too tired. Sleep (Enter) to start a new day.';
  const spend = () => { world.stamina -= 1; };

  if (tool === 'hoe') {
    if (bed.state !== 'grass') return 'That bed is already tilled.';
    bed.state = 'tilled';
    spend();
    emit(world, { kind: 'till', bed: bedIdx });
    return 'Tilled. Now sow seeds (2).';
  }
  if (tool === 'seeds') {
    if (bed.state === 'grass') return 'Till the bed first (hoe, 1).';
    if (bed.state === 'planted') return 'Something is already growing here.';
    const seedId = g.seed;
    if ((world.seeds[seedId] || 0) <= 0) return 'No ' + CROPS[seedId].name + ' seeds. Buy more in the Seed Inventory.';
    world.seeds[seedId] -= 1;
    bed.state = 'planted';
    bed.crop = seedId;
    bed.growth = 0.01;
    bed.care = 0;
    bed.age = 0;
    bed.composted = false;
    bed.crossedWith = null;
    bed.pest = null;
    spend();
    emit(world, { kind: 'sow', bed: bedIdx, crop: seedId });
    return 'Sowed ' + CROPS[seedId].name + '. Water it with the can (3).';
  }
  if (tool === 'can') {
    if (world.canCharges <= 0) return 'The can is empty — walk to the well to refill.';
    world.canCharges -= 1;
    bed.moisture = clamp(bed.moisture + TUNING.waterAmount, 0, 1);
    bed.waterFx = 0.9;
    if (world.upgrades.bigcan) {
      for (const n of neighbours(bedIdx)) {
        world.beds[n].moisture = clamp(world.beds[n].moisture + TUNING.neighbourSplash, 0, 1);
        world.beds[n].waterFx = Math.max(world.beds[n].waterFx, 0.5);
      }
    }
    spend();
    emit(world, { kind: 'water', bed: bedIdx });
    return bed.state === 'planted' ? 'Watered. Dark soil means a happy crop.' : 'Watered the soil.';
  }
  if (tool === 'compost') {
    if (bed.state !== 'planted') return 'Compost feeds a growing crop.';
    if (bed.composted) return 'Already composted.';
    const cost = world.upgrades.compostbin ? 0 : TUNING.compostCost;
    if (world.coins < cost) return 'Compost costs ' + cost + ' coins.';
    world.coins -= cost;
    bed.composted = true;
    bed.care += 6;
    spend();
    emit(world, { kind: 'compost', bed: bedIdx });
    return 'Composted: faster growth, better quality.';
  }
  if (tool === 'harvest') {
    if (bed.state !== 'planted') return 'Nothing to harvest here.';
    if (stageOf(bed.growth) < RIPE_STAGE) return CROPS[bed.crop].name + ' is not ripe yet.';
    return harvestBed(world, bedIdx);
  }
  if (tool === 'shoo') {
    if (!bed.pest) return 'No pests here.';
    bed.pest = null;
    world.stats.pestsShooed += 1;
    spend();
    emit(world, { kind: 'pop', bed: bedIdx });
    return 'Flicked the aphid beetle away!';
  }
  return '';
}

function starsFor(bed) {
  const ratio = bed.age > 0 ? bed.care / bed.age : 0;
  let score = ratio + (bed.composted ? 0.15 : 0) + (bed.crossedWith ? 0.2 : 0);
  if (score >= 0.78) return 3;
  if (score >= 0.48) return 2;
  return 1;
}

function harvestBed(world, bedIdx) {
  const bed = world.beds[bedIdx];
  const cropId = bed.crop;
  const stars = starsFor(bed);
  if (!world.basket[cropId]) world.basket[cropId] = [];
  world.basket[cropId].push(stars);
  world.stats.harvested += 1;
  let msg = 'Harvested ' + CROPS[cropId].name + ' (' + '★'.repeat(stars) + ').';
  if (bed.crossedWith) {
    const hybridId = bed.crossedWith;
    const got = world.rng.int(1, 2);
    world.seeds[hybridId] = (world.seeds[hybridId] || 0) + got;
    msg += ' Bees crossed it — +' + got + ' ' + CROPS[hybridId].name + ' seed!';
    emit(world, { kind: 'hybridSeed', bed: bedIdx, hybrid: hybridId, count: got });
    // Completing today's Cross Contract pays out on the crossed harvest.
    const c = world.contract;
    if (c && !c.done && c.hybrid === hybridId) {
      c.done = true;
      world.coins += c.reward;
      world.stats.earned += c.reward;
      world.rep += c.rep;
      world.stats.contracts += 1;
      msg += ' Cross Contract complete: +' + c.reward + ' coins, +' + c.rep + ' reputation!';
      emit(world, { kind: 'contract', bed: bedIdx, hybrid: hybridId, reward: c.reward });
    }
  }
  emit(world, { kind: 'harvest', bed: bedIdx, crop: cropId, stars });
  bed.state = 'tilled';
  bed.crop = null;
  bed.growth = 0;
  bed.care = 0;
  bed.age = 0;
  bed.composted = false;
  bed.crossedWith = null;
  bed.pest = null;
  bed.moisture = clamp(bed.moisture * 0.6, 0, 1);
  world.stamina -= 1;
  return msg;
}

// --- economy ---------------------------------------------------------------

export function basketValue(world) {
  let total = 0;
  for (const [cropId, list] of Object.entries(world.basket)) {
    for (const stars of list) total += Math.round(CROPS[cropId].sell * TUNING.starMul[stars - 1]);
  }
  return total;
}

export function basketCount(world) {
  let n = 0;
  for (const list of Object.values(world.basket)) n += list.length;
  return n;
}

export function sellBasket(world) {
  const value = basketValue(world);
  if (value <= 0) return 'The basket is empty.';
  world.coins += value;
  world.stats.earned += value;
  world.basket = {};
  emit(world, { kind: 'coin', amount: value });
  return 'Sold the harvest for ' + value + ' coins.';
}

export function deliverOrder(world) {
  const order = world.order;
  if (!order) return 'No order today.';
  const list = world.basket[order.crop] || [];
  if (list.length < order.qty) {
    return order.name + ' wants ' + order.qty + ' ' + CROPS[order.crop].name + ' — you have ' + list.length + '.';
  }
  list.sort((a, b) => a - b);
  list.splice(0, order.qty);
  if (list.length === 0) delete world.basket[order.crop];
  world.coins += order.reward;
  world.stats.earned += order.reward;
  world.rep += order.rep;
  world.stats.ordersDone += 1;
  emit(world, { kind: 'coin', amount: order.reward });
  const msg = 'Order delivered to ' + order.name + ': +' + order.reward + ' coins, +' + order.rep + ' reputation.';
  world.order = makeOrder(world.rng, world.day);
  return msg;
}

export function buySeed(world, cropId) {
  const crop = CROPS[cropId];
  if (!crop || crop.hybrid) return 'Hybrid seed is bred by bees, never sold.';
  if (world.coins < crop.seedCost) return 'Need ' + crop.seedCost + ' coins for ' + crop.name + ' seed.';
  world.coins -= crop.seedCost;
  world.seeds[cropId] = (world.seeds[cropId] || 0) + 1;
  emit(world, { kind: 'buy', crop: cropId });
  return 'Bought ' + crop.name + ' seed.';
}

export function buyUpgrade(world, upgradeId) {
  const up = UPGRADES.find((u) => u.id === upgradeId);
  if (!up) return '';
  if (world.upgrades[upgradeId]) return up.name + ' is already built.';
  if (world.coins < up.cost) return up.name + ' costs ' + up.cost + ' coins.';
  world.coins -= up.cost;
  world.upgrades[upgradeId] = true;
  if (upgradeId === 'bigcan') world.canCharges = canCapacity(world);
  if (upgradeId === 'hive') spawnBees(world);
  emit(world, { kind: 'upgrade', id: upgradeId });
  return 'Built: ' + up.name + '. ' + up.blurb + '.';
}

// --- day cycle -------------------------------------------------------------

function endDay(world) {
  // Crows steal one ripe crop overnight unless a scarecrow stands guard.
  if (!world.upgrades.scarecrow) {
    const ripe = world.beds.map((b, i) => (b.state === 'planted' && stageOf(b.growth) === RIPE_STAGE ? i : -1)).filter((i) => i >= 0);
    if (ripe.length && world.rng.chance(0.55)) {
      const i = world.rng.pick(ripe);
      const stolen = world.beds[i].crop;
      world.beds[i].state = 'tilled';
      world.beds[i].crop = null;
      world.beds[i].growth = 0;
      emit(world, { kind: 'crow', bed: i, crop: stolen });
      pushLog(world, 'A crow stole your ripe ' + CROPS[stolen].name + ' overnight!');
    }
  }
  world.day += 1;
  world.dayTime = 0;
  world.stamina = TUNING.staminaPerDay;
  world.canCharges = canCapacity(world);
  world.weather = world.forecast;
  if (world.day > YEAR_DAYS) {
    finishYear(world);
    return;
  }
  world.forecast = rollWeather(world.rng, seasonOf(world).id);
  if (world.upgrades.sprinkler) {
    for (const bed of world.beds) bed.moisture = clamp(bed.moisture + 0.45, 0, 1);
    pushLog(world, 'The sprinkler line watered every bed at dawn.');
  }
  if (!world.order) world.order = makeOrder(world.rng, world.day);
  world.contract = makeContract(world.rng, world.day, world.discovered);
  emit(world, { kind: 'day', day: world.day });
  pushLog(world, 'Day ' + world.day + ' — ' + seasonOf(world).name + ', ' + world.weather + '.');
}

function finishYear(world) {
  const hybrids = Object.keys(world.discovered).length;
  const score = world.stats.earned + world.rep * 15 + hybrids * 40 + world.stats.contracts * 60 + world.stats.harvested * 2;
  let rank = 'Seedling Keeper';
  if (score >= 4500) rank = 'Grand Beekeeper of the Hollow';
  else if (score >= 2600) rank = 'Master Gardener';
  else if (score >= 1400) rank = 'Seasoned Grower';
  else if (score >= 600) rank = 'Green Thumb';
  world.festival = { score, rank, hybrids };
  emit(world, { kind: 'festival' });
  pushLog(world, 'The Harvest Festival! Score ' + score + ' — ' + rank + '.');
}

// --- bees and cross-pollination ---------------------------------------------

function crossablePairs(world) {
  const pairs = [];
  for (let i = 0; i < BED_COUNT; i++) {
    const a = world.beds[i];
    if (a.state !== 'planted' || stageOf(a.growth) < BLOOM_STAGE || a.crossedWith) continue;
    for (const j of neighbours(i)) {
      if (j <= i) continue;
      const b = world.beds[j];
      if (b.state !== 'planted' || stageOf(b.growth) < BLOOM_STAGE || b.crossedWith) continue;
      if (a.crop === b.crop) continue;
      const hybrid = hybridFor(a.crop, b.crop);
      if (hybrid) pairs.push([i, j, hybrid]);
    }
  }
  return pairs;
}

function stepBees(world, dt) {
  const pairs = crossablePairs(world);
  for (const bee of world.bees) {
    bee.wobble += dt * 6;
    if (!bee.pair) {
      if (pairs.length) {
        // Bees favour today's Cross Contract pair — the hollow's request
        // gets pollinated first, which makes the daily goal achievable.
        const wanted = world.contract && !world.contract.done
          ? pairs.find((p) => p[2] === world.contract.hybrid)
          : null;
        bee.pair = wanted || pairs[world.rng.int(0, pairs.length - 1)];
        bee.progress = 0;
        bee.leg = 0;
      } else {
        // Idle drift over the field.
        if (dist(bee.x, bee.y, bee.tx, bee.ty) < 8) {
          bee.tx = world.rng.range(80, 820);
          bee.ty = world.rng.range(150, 560);
        }
      }
    }
    if (bee.pair) {
      const [ai, bi] = bee.pair;
      const a = world.beds[ai];
      const b = world.beds[bi];
      const stillValid = a.state === 'planted' && b.state === 'planted' && !a.crossedWith && !b.crossedWith;
      if (!stillValid) {
        bee.pair = null;
        bee.pollen = false;
        continue;
      }
      const target = bedCenter(bee.leg === 0 ? ai : bi);
      bee.tx = target.x;
      bee.ty = target.y - 26;
      if (dist(bee.x, bee.y, bee.tx, bee.ty) < 10) {
        bee.leg = 1 - bee.leg;
        bee.pollen = true;
      }
      bee.progress += dt;
      const need = TUNING.beeCrossSeconds / (world.upgrades.hive ? 2 : 1);
      if (bee.progress >= need) {
        const hybrid = bee.pair[2];
        a.crossedWith = hybrid;
        b.crossedWith = hybrid;
        world.discovered[hybrid] = true;
        world.stats.crosses += 1;
        emit(world, { kind: 'cross', a: ai, b: bi, hybrid });
        pushLog(world, 'Bees crossed ' + CROPS[a.crop].name + ' × ' + CROPS[b.crop].name + ' → ' + CROPS[hybrid].name + '!');
        bee.pair = null;
        bee.pollen = false;
        bee.progress = 0;
      }
    }
    const speed = 150;
    const d = dist(bee.x, bee.y, bee.tx, bee.ty);
    if (d > 1) {
      const stepLen = Math.min(d, speed * dt);
      bee.x += ((bee.tx - bee.x) / d) * stepLen;
      bee.y += ((bee.ty - bee.y) / d) * stepLen + Math.sin(bee.wobble) * 0.4;
    }
  }
}

// --- main step ---------------------------------------------------------------

function seasonMul(world, crop) {
  const seasonId = seasonOf(world).id;
  if (crop.season === seasonId) return TUNING.seasonFavouredMul;
  if (seasonId === 'winter') return world.upgrades.greenhouse ? TUNING.greenhouseWinterMul : TUNING.winterMul;
  return TUNING.seasonOffMul;
}

function stepBeds(world, dt) {
  const decayMul = world.weather === 'drought' ? TUNING.droughtDecayMul : world.weather === 'rain' ? 0.3 : 1;
  for (let i = 0; i < BED_COUNT; i++) {
    const bed = world.beds[i];
    if (bed.waterFx > 0) bed.waterFx -= dt;
    bed.moisture = clamp(bed.moisture - TUNING.moistureDecay * decayMul * dt, 0, 1);
    if (world.weather === 'rain') bed.moisture = clamp(bed.moisture + TUNING.rainMoisturePerSec * dt, 0, 1);

    // Companion synergy: a different crop next door.
    bed.synergy = bed.state === 'planted' && neighbours(i).some((n) => {
      const o = world.beds[n];
      return o.state === 'planted' && o.crop !== bed.crop;
    });

    if (bed.state !== 'planted') {
      bed.wilted = false;
      continue;
    }
    const crop = CROPS[bed.crop];
    bed.age += dt;
    bed.wilted = bed.moisture < TUNING.dryThreshold;

    // Pests arrive on growing crops and drain quality until shooed.
    if (!bed.pest && stageOf(bed.growth) >= 1 && world.rng.chance(TUNING.pestChancePerSec * dt)) {
      const c = bedCenter(i);
      bed.pest = { x: c.x + world.rng.range(-30, 30), y: c.y + world.rng.range(-14, 14), wobble: world.rng.range(0, 6.28) };
      emit(world, { kind: 'pest', bed: i });
    }
    if (bed.pest) {
      bed.pest.wobble += dt * 5;
      bed.care = Math.max(0, bed.care - TUNING.pestDrainPerSec * dt * 10);
    }

    if (!bed.wilted && bed.moisture >= 0.25 && !bed.pest) bed.care += dt;

    if (bed.growth < 1) {
      let rate = dt / crop.growSeconds;
      rate *= seasonMul(world, crop);
      rate *= 0.6 + 0.4 * bed.moisture;
      if (bed.synergy) rate *= TUNING.synergyMul;
      if (bed.composted) rate *= TUNING.compostMul * (world.upgrades.compostbin ? 1.15 : 1);
      if (bed.pest) rate *= 0.5;
      if (bed.wilted) rate = 0;
      bed.growth = clamp(bed.growth + rate, 0, 1);
      if (bed.growth >= 1) emit(world, { kind: 'ripe', bed: i, crop: bed.crop });
    }

    // Frost nips young, cold-hating crops.
    if (world.weather === 'frost' && !world.upgrades.greenhouse && stageOf(bed.growth) < BLOOM_STAGE) {
      const hardy = bed.crop === 'frostmint' || bed.crop === 'mintpea' || bed.crop === 'frostgourd';
      if (!hardy) bed.growth = clamp(bed.growth - 0.004 * dt, 0.01, 1);
    }
  }
}

function stepGardener(world, dt, intent) {
  const g = world.gardener;
  if (intent.tool) g.tool = intent.tool;
  if (intent.seed) g.seed = intent.seed;
  if (g.actionTimer > 0) {
    g.actionTimer -= dt;
    g.moving = false;
    return;
  }
  if (intent.toolBed != null) {
    g.pendingBed = intent.toolBed;
    g.pendingTool = g.tool;
    const c = bedCenter(intent.toolBed);
    g.tx = c.x;
    g.ty = c.y + 58;
  }
  let mx = intent.mx || 0;
  let my = intent.my || 0;
  if (mx !== 0 || my !== 0) {
    g.tx = null;
    g.pendingBed = null;
  } else if (g.tx != null) {
    const d = dist(g.x, g.y, g.tx, g.ty);
    if (d < 6) {
      if (g.pendingBed != null) {
        const msg = applyTool(world, g.pendingBed, g.pendingTool || g.tool);
        if (msg) pushLog(world, msg);
        g.actionTimer = 0.45;
        g.actionBed = g.pendingBed;
        g.pendingBed = null;
      }
      g.tx = null;
    } else {
      mx = (g.tx - g.x) / d;
      my = (g.ty - g.y) / d;
    }
  }
  const len = Math.sqrt(mx * mx + my * my);
  g.moving = len > 0;
  if (len > 0) {
    g.x = clamp(g.x + (mx / len) * TUNING.gardenerSpeed * dt, 30, 880);
    g.y = clamp(g.y + (my / len) * TUNING.gardenerSpeed * dt, 112, 688);
    if (mx !== 0) g.facing = mx > 0 ? 1 : -1;
    g.walkPhase += dt * 10;
  }
  // Refill the can at the well.
  if (dist(g.x, g.y, WELL.x, WELL.y) < 56 && world.canCharges < canCapacity(world)) {
    world.canCharges = canCapacity(world);
    emit(world, { kind: 'refill' });
    pushLog(world, 'Can refilled at the well.');
  }
}

// intent: { mx, my, tool, seed, toolBed, sleep, sell, deliver, buySeed, buyUpgrade }
export function step(world, dt, intent = {}) {
  if (world.festival) return;
  world.time += dt;
  world.dayTime += dt;

  if (intent.sell) pushLog(world, sellBasket(world));
  if (intent.deliver) pushLog(world, deliverOrder(world));
  if (intent.buySeed) pushLog(world, buySeed(world, intent.buySeed));
  if (intent.buyUpgrade) pushLog(world, buyUpgrade(world, intent.buyUpgrade));

  stepGardener(world, dt, intent);
  stepBeds(world, dt);
  stepBees(world, dt);

  if (intent.sleep || world.dayTime >= TUNING.dayLength) endDay(world);
}

// --- save / load ---------------------------------------------------------------

export function serialize(world) {
  return JSON.stringify({
    day: world.day, dayTime: world.dayTime, weather: world.weather, forecast: world.forecast,
    coins: world.coins, rep: world.rep, stamina: world.stamina, canCharges: world.canCharges,
    beds: world.beds.map((b) => ({ ...b, pest: b.pest ? { ...b.pest } : null })),
    seeds: world.seeds, basket: world.basket, order: world.order, contract: world.contract,
    upgrades: world.upgrades, discovered: world.discovered, stats: world.stats,
    gardener: { x: world.gardener.x, y: world.gardener.y, tool: world.gardener.tool, seed: world.gardener.seed },
    festival: world.festival,
  });
}

export function deserialize(json, seed) {
  const world = createWorld(seed);
  try {
    const d = JSON.parse(json);
    Object.assign(world, {
      day: d.day, dayTime: d.dayTime, weather: d.weather, forecast: d.forecast,
      coins: d.coins, rep: d.rep, stamina: d.stamina, canCharges: d.canCharges,
      seeds: d.seeds, basket: d.basket, order: d.order, contract: d.contract || world.contract, upgrades: d.upgrades,
      discovered: d.discovered, stats: { contracts: 0, ...d.stats }, festival: d.festival,
    });
    world.beds = d.beds.map((b) => ({ ...freshBed(), ...b }));
    Object.assign(world.gardener, d.gardener);
    spawnBees(world);
    pushLog(world, 'Welcome back to the Hollow.');
  } catch {
    // Corrupt save: keep the fresh world.
  }
  return world;
}

// A compact fingerprint for determinism checks.
export function hashWorld(world) {
  const parts = [world.day, world.coins, world.stats.harvested, world.stats.crosses, world.stats.contracts || 0, world.contract ? world.contract.hybrid : '-'];
  for (const b of world.beds) {
    parts.push(b.state, b.crop || '-', Math.round(b.growth * 1000), Math.round(b.moisture * 1000), b.crossedWith || '-');
  }
  let h = 2166136261;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
