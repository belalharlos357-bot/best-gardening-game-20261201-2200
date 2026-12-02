// The pure simulation: beds, moisture, growth, bees and cross-pollination,
// pests, weather, seasons, orders and the year-end festival. No DOM, no
// canvas — the same code runs in the browser, the bot test and the staged
// screenshot scenes, and replays identically from a seed.

import {
  COLS, ROWS, TUNING, SEASONS, DAYS_PER_SEASON, YEAR_DAYS,
  WEATHER_ODDS, UPGRADES, PESTS, QUESTS, EVENTS, PRESERVES, PRESERVE_CROPS,
  fairOfDay, bedCenter, WELL,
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
    pest: null, // { kind, x, y, wobble } — one of the six pest kinds
    pestTimer: 0, // mite spread clock
    netted: false, // crow net over this bed
    saltUntil: 0, // last day a salt ring keeps snails off
    mulchUntil: 0, // last day mulch holds this bed's soil water
    lampUntil: 0, // last day a lamp lights this bed (winter light + frost guard)
    synergy: false,
    wilted: false,
    lastCrop: null, // bed journal: the crop this bed grew last
    rotBonus: false, // a different crop follows lastCrop: +15% growth
    tired: false, // the same crop follows itself: -10% growth
    waterFx: 0, // seconds of watering animation left (render hint)
  };
}

function rollWeather(rng, seasonId) {
  return rng.weighted(['sun', 'rain', 'drought', 'frost', 'storm', 'heat'], WEATHER_ODDS[seasonId]);
}

function makeOrder(rng, day) {
  const seasonId = SEASONS[seasonIndexOfDay(day)].id;
  const inSeason = BASE_CROP_IDS.filter((id) => CROPS[id].season === seasonId);
  const crop = inSeason.length && rng.chance(0.7) ? rng.pick(inSeason) : rng.pick(BASE_CROP_IDS);
  const qty = rng.int(2, 4);
  const reward = Math.round(CROPS[crop].sell * qty * 1.8) + 6;
  return { crop, qty, reward, rep: 2, name: rng.pick(['Mabel', 'Old Tom', 'Priya', 'June', 'Felix', 'Ana']) };
}

// The market board pins four open orders drawn from the year's 24-order
// book: the hollow's villagers write 24 orders across the seasons, the
// board shows the next four, and delivering one pins the next from the
// book. Delivering all 24 pays a completion bonus; after that the board
// refills with fresh walk-in orders.
export const MARKET_BOARD_SIZE = 4;
export const ORDER_BOOK_SIZE = 24;

function makeOrderBook(rng) {
  const book = [];
  for (let i = 0; i < ORDER_BOOK_SIZE; i++) {
    const day = 1 + Math.floor((i * YEAR_DAYS) / ORDER_BOOK_SIZE);
    book.push({ ...makeOrder(rng, day), done: false });
  }
  return book;
}

export function orderBookProgress(world) {
  const done = world.orderBook ? world.orderBook.filter((o) => o.done).length : 0;
  return { done, total: ORDER_BOOK_SIZE };
}

function nextBookOrder(world) {
  if (!world.orderBook) return null;
  const open = world.orderBook.filter((o) => !o.done && !world.orders.includes(o));
  // Prefer an order for a crop in season now, so the board stays
  // fillable instead of pinning a winter order in midsummer.
  const seasonId = seasonOf(world).id;
  return open.find((o) => CROPS[o.crop].season === seasonId) || open[0] || null;
}

function rollEvent(rng) {
  return rng.weighted(['none', 'pollen', 'market', 'swarm'], [0.55, 0.15, 0.15, 0.15]);
}

// --- season quests -----------------------------------------------------------

function freshQuests() {
  return QUESTS.map((q) => ({ ...q, progress: 0, done: false }));
}

export function questsOfSeason(world, seasonId) {
  return world.quests.filter((q) => q.season === seasonId);
}

export function questsDoneCount(world) {
  return world.quests.filter((q) => q.done).length;
}

function completeQuest(world, q) {
  q.done = true;
  q.progress = q.target;
  world.coins += q.reward;
  world.stats.earned += q.reward;
  world.rep += q.rep;
  world.stats.questsDone += 1;
  emit(world, { kind: 'quest', id: q.id, text: q.text, reward: q.reward });
  pushLog(world, 'Season quest complete: ' + q.text + ' (+' + q.reward + ' coins)!');
}

// Advance this season's quests. kind: harvest | orders | earn | stars.
// Breed quests are checked separately because discovery is lifetime state.
function bumpQuest(world, kind, amount, cropId, stars) {
  const seasonId = seasonOf(world).id;
  for (const q of world.quests) {
    if (q.done || q.season !== seasonId || q.kind !== kind) continue;
    if (kind === 'harvest' && !q.crops.includes(cropId)) continue;
    if (kind === 'stars' && stars < 3) continue;
    q.progress = Math.min(q.target, q.progress + amount);
    if (q.progress >= q.target) completeQuest(world, q);
  }
}

// A breed quest completes as soon as its season arrives if the hybrid is
// already in the ledger, or the moment bees discover it in season.
function checkBreedQuests(world) {
  const seasonId = seasonOf(world).id;
  for (const q of world.quests) {
    if (q.done || q.kind !== 'breed' || q.season !== seasonId) continue;
    if (world.discovered[q.hybrid]) completeQuest(world, q);
  }
}

// Seconds a bee must shuttle to cross a pair, after hive and event boosts.
export function beeNeedSeconds(world) {
  let need = TUNING.beeCrossSeconds;
  if (world.upgrades.hive) need /= 2;
  if (world.event === 'pollen') need /= 2;
  return need;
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
      const need = beeNeedSeconds(world);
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
    forecast2: 'sun', // the 3-day forecast strip: today, tomorrow, day+2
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
    seeds: { pippea: 4, sunberry: 2, emberpepper: 0, starroot: 0, honeygourd: 0, frostmint: 1, dewmelon: 1, nightberry: 0, cloudkale: 1, goldcorn: 0 },
    basket: {}, // cropId -> [stars, ...]
    preservesKinds: {}, // cropId -> true once that preserve kind is jarred
    journal: [], // bed journal: latest bed-memory lines, newest last
    orderBook: makeOrderBook(rng),
    orders: [],
    quests: freshQuests(),
    event: 'none',
    crow: null, // { bed, x, y, timer, perched } daytime crow visitor
    contract: makeContract(rng, 1, {}),
    upgrades: {},
    discovered: {}, // hybridId -> true
    bees: [],
    log: ['Welcome to Beesong Hollow. Till a bed with the hoe (1).'],
    stats: {
      earned: 0, harvested: 0, ordersDone: 0, crosses: 0, contracts: 0, pestsShooed: 0,
      questsDone: 0, eventsSeen: 0, pestsHandled: { aphid: 0, mite: 0, snail: 0, mole: 0, crow: 0, blight: 0 },
      preservesMade: 0, fairsEntered: 0, ribbons: 0, fairPoints: 0, rotations: 0,
    },
    festival: null,
    events: [],
  };
  world.orders = world.orderBook.slice(0, MARKET_BOARD_SIZE);
  world.forecast = rollWeather(rng, 'spring');
  world.forecast2 = rollWeather(rng, 'spring');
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

function wrongToolMsg(kind) {
  const p = PESTS[kind];
  return 'That will not shift a ' + p.name + ' — use ' + p.toolName + '. ' + p.blurb;
}

export function applyTool(world, bedIdx, tool) {
  const bed = world.beds[bedIdx];
  const g = world.gardener;
  if (world.festival) return 'The year is over — press R for a new year.';
  if (world.stamina <= 0) return 'Too tired. Sleep (Enter) to start a new day.';
  const spend = () => { world.stamina -= 1; };

  if (tool === 'hoe') {
    if (bed.pest && bed.pest.kind === 'mole') {
      bed.pest = null;
      world.stats.pestsHandled.mole += 1;
      spend();
      emit(world, { kind: 'pop', bed: bedIdx });
      return 'Flattened the molehill — the mole has moved on!';
    }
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
    // The bed journal at work: a crop that differs from the bed's last
    // crop grows 15% faster on rested soil; the same crop again sulks.
    bed.rotBonus = !!bed.lastCrop && bed.lastCrop !== seedId;
    bed.tired = !!bed.lastCrop && bed.lastCrop === seedId;
    if (bed.rotBonus) world.stats.rotations += 1;
    bed.growth = 0.01;
    bed.care = 0;
    bed.age = 0;
    bed.composted = false;
    bed.crossedWith = null;
    bed.pest = null;
    bed.pestTimer = 0;
    bed.netted = false;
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
    if (world.crow && world.crow.bed === bedIdx) return 'The crow ignores your hand — net the bed (9) before it steals!';
    if (!bed.pest) return 'No pests here.';
    if (bed.pest.kind !== 'aphid') return wrongToolMsg(bed.pest.kind);
    bed.pest = null;
    world.stats.pestsShooed += 1;
    world.stats.pestsHandled.aphid += 1;
    spend();
    emit(world, { kind: 'pop', bed: bedIdx });
    return 'Flicked the aphid beetle away!';
  }
  if (tool === 'spray') {
    if (!bed.pest) return 'No mites here — save the spray.';
    if (bed.pest.kind !== 'mite') return wrongToolMsg(bed.pest.kind);
    if (world.coins < TUNING.sprayCost) return 'Neem spray costs ' + TUNING.sprayCost + ' coins.';
    world.coins -= TUNING.sprayCost;
    bed.pest = null;
    bed.pestTimer = 0;
    world.stats.pestsHandled.mite += 1;
    spend();
    emit(world, { kind: 'spray', bed: bedIdx });
    return 'Sprayed the thrip mites away!';
  }
  if (tool === 'salt') {
    if (bed.pest && bed.pest.kind !== 'snail') return wrongToolMsg(bed.pest.kind);
    if (bed.state !== 'planted') return 'A salt ring guards a growing crop.';
    if (world.day <= bed.saltUntil && !bed.pest) return 'This bed already has a salt ring.';
    if (world.coins < TUNING.saltCost) return 'Salt costs ' + TUNING.saltCost + ' coins.';
    world.coins -= TUNING.saltCost;
    const hadSnail = !!(bed.pest && bed.pest.kind === 'snail');
    bed.pest = null;
    bed.saltUntil = world.day + TUNING.saltRingDays;
    if (hadSnail) world.stats.pestsHandled.snail += 1;
    spend();
    emit(world, { kind: 'salt', bed: bedIdx });
    return hadSnail ? 'Salt ring laid — the snail is gone and stays gone!' : 'Salt ring laid — snails will keep off for ' + TUNING.saltRingDays + ' days.';
  }
  if (tool === 'net') {
    if (bed.state !== 'planted') return 'Netting protects a growing crop.';
    if (bed.netted) {
      bed.netted = false;
      spend();
      emit(world, { kind: 'net', bed: bedIdx });
      return 'Net lifted.';
    }
    if (world.coins < TUNING.netCost) return 'Netting costs ' + TUNING.netCost + ' coins.';
    world.coins -= TUNING.netCost;
    bed.netted = true;
    world.stats.pestsHandled.crow += 1;
    spend();
    emit(world, { kind: 'net', bed: bedIdx });
    return world.crow && world.crow.bed === bedIdx
      ? 'Netted just in time — the crow flaps off empty-beaked!'
      : 'Netted. No crow can steal this crop.';
  }
  if (tool === 'prune') {
    if (!bed.pest) return 'Nothing to prune — no rust blight here.';
    if (bed.pest.kind !== 'blight') return wrongToolMsg(bed.pest.kind);
    bed.pest = null;
    bed.pestTimer = 0;
    bed.growth = clamp(bed.growth - TUNING.pruneGrowthCost, 0.01, 1);
    bed.care += 2;
    world.stats.pestsHandled.blight += 1;
    spend();
    emit(world, { kind: 'pop', bed: bedIdx });
    return 'Pruned the rust-blighted leaves — the crop breathes again!';
  }
  if (tool === 'mulch') {
    if (bed.state !== 'planted') return 'Mulch goes around a growing crop.';
    if (world.day <= bed.mulchUntil) return 'This bed is already mulched.';
    if (world.coins < TUNING.mulchCost) return 'Mulch costs ' + TUNING.mulchCost + ' coins.';
    world.coins -= TUNING.mulchCost;
    bed.mulchUntil = world.day + TUNING.mulchDays;
    spend();
    emit(world, { kind: 'compost', bed: bedIdx });
    return 'Mulched — the soil will hold its water for ' + TUNING.mulchDays + ' days.';
  }
  if (tool === 'lamp') {
    if (bed.state !== 'planted') return 'A lamp lights a growing crop.';
    if (world.day <= bed.lampUntil) return 'This bed already has a lamp.';
    if (world.coins < TUNING.lampCost) return 'A lamp costs ' + TUNING.lampCost + ' coins.';
    world.coins -= TUNING.lampCost;
    bed.lampUntil = world.day + TUNING.lampDays;
    spend();
    emit(world, { kind: 'net', bed: bedIdx });
    return 'Lamp lit — winter light and frost guard for ' + TUNING.lampDays + ' days.';
  }
  return '';
}

// Live star rating a bed would harvest at right now — the fair judges
// (and the PRIZE pill) read the same number the harvest will pay.
export function prizeStars(bed) {
  return starsFor(bed);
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
  bumpQuest(world, 'harvest', 1, cropId, stars);
  bumpQuest(world, 'stars', 1, cropId, stars);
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
      bumpQuest(world, 'earn', c.reward);
      world.rep += c.rep;
      world.stats.contracts += 1;
      msg += ' Cross Contract complete: +' + c.reward + ' coins, +' + c.rep + ' reputation!';
      emit(world, { kind: 'contract', bed: bedIdx, hybrid: hybridId, reward: c.reward });
    }
  }
  emit(world, { kind: 'harvest', bed: bedIdx, crop: cropId, stars });
  // Bed journal: the bed remembers what it grew, and the journal notes
  // the rotation the next sowing can cash in.
  bed.lastCrop = cropId;
  bed.rotBonus = false;
  bed.tired = false;
  world.journal.push('Bed ' + (bedIdx + 1) + ' · ' + CROPS[cropId].name + ' ' + '★'.repeat(stars) + ' → next crop +15%');
  if (world.journal.length > 4) world.journal.shift();
  bed.state = 'tilled';
  bed.crop = null;
  bed.growth = 0;
  bed.care = 0;
  bed.age = 0;
  bed.composted = false;
  bed.crossedWith = null;
  bed.pest = null;
  bed.pestTimer = 0;
  bed.netted = false;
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
  bumpQuest(world, 'earn', value);
  world.basket = {};
  emit(world, { kind: 'coin', amount: value });
  return 'Sold the harvest for ' + value + ' coins.';
}

// --- preserves ---------------------------------------------------------------
// Jar two basket crops of one kind into a preserve worth 25% more than
// the raw pair, plus festival points. Twelve kinds fill the shelf; the
// first jar of a kind also earns reputation.

export function preserveCandidate(world) {
  let best = null;
  for (const cropId of PRESERVE_CROPS) {
    const list = world.basket[cropId] || [];
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a - b);
    const raw = CROPS[cropId].sell * (TUNING.starMul[sorted[0] - 1] + TUNING.starMul[sorted[1] - 1]);
    const value = Math.round(raw * TUNING.preserveValueMul);
    if (!best || value > best.value) best = { crop: cropId, value };
  }
  return best;
}

export function preservesKindsCount(world) {
  return PRESERVE_CROPS.filter((id) => world.preservesKinds && world.preservesKinds[id]).length;
}

export function jarPreserve(world) {
  const cand = preserveCandidate(world);
  if (!cand) return 'Preserves need 2 basket crops of one kind — harvest more first.';
  const list = world.basket[cand.crop].sort((a, b) => a - b);
  list.splice(0, 2);
  if (list.length === 0) delete world.basket[cand.crop];
  const kind = PRESERVES.find((p) => p.crop === cand.crop);
  const isNewKind = !world.preservesKinds[cand.crop];
  world.preservesKinds[cand.crop] = true;
  world.coins += cand.value;
  world.stats.earned += cand.value;
  world.stats.preservesMade += 1;
  if (isNewKind) world.rep += 1;
  bumpQuest(world, 'earn', cand.value);
  bumpQuest(world, 'preserve', 1);
  emit(world, { kind: 'coin', amount: cand.value });
  return 'Jarred ' + kind.name + ': +' + cand.value + ' coins' + (isNewKind ? ' — new shelf kind ' + preservesKindsCount(world) + '/12!' : '.');
}

// --- village fairs -------------------------------------------------------------
// At dusk on a fair day the hollow judges the best crop: the finest
// basket item, else the ripest bed (harvested into the fair). The entry
// pays coins and reputation; 2 stars or better wins a ribbon.

export function judgeFair(world) {
  const fair = fairOfDay(world.day);
  if (!fair) return null;
  let entry = null;
  for (const [cropId, list] of Object.entries(world.basket)) {
    for (const stars of list) {
      const worth = CROPS[cropId].sell * TUNING.starMul[stars - 1];
      if (!entry || worth > entry.worth) entry = { crop: cropId, stars, worth, fromBed: -1 };
    }
  }
  if (!entry) {
    world.beds.forEach((b, i) => {
      if (b.state === 'planted' && stageOf(b.growth) === RIPE_STAGE) {
        const stars = starsFor(b);
        const worth = CROPS[b.crop].sell * TUNING.starMul[stars - 1];
        if (!entry || worth > entry.worth) entry = { crop: b.crop, stars, worth, fromBed: i };
      }
    });
  }
  if (!entry) {
    pushLog(world, fair.name + ' — no crop entered. The hollow sighs.');
    return { fair, entered: false };
  }
  if (entry.fromBed >= 0) {
    harvestBed(world, entry.fromBed);
    // harvestBed banked it; take it back out for the judges.
    const list = world.basket[entry.crop];
    list.splice(list.indexOf(entry.stars), 1);
    if (list.length === 0) delete world.basket[entry.crop];
  } else {
    const list = world.basket[entry.crop];
    list.splice(list.indexOf(entry.stars), 1);
    if (list.length === 0) delete world.basket[entry.crop];
  }
  const prize = Math.round(entry.worth * 1.5) + 10;
  const points = entry.stars * TUNING.fairFestivalPerStar + (entry.stars >= 3 ? TUNING.fairGoldBonus : 0);
  world.coins += prize;
  world.stats.earned += prize;
  world.rep += 2;
  world.stats.fairsEntered += 1;
  world.stats.fairPoints += points;
  if (entry.stars >= 2) world.stats.ribbons += 1;
  bumpQuest(world, 'earn', prize);
  bumpQuest(world, 'fair', 1);
  emit(world, { kind: 'coin', amount: prize });
  const ribbon = entry.stars >= 3 ? ' Gold ribbon!' : entry.stars >= 2 ? ' Ribbon won!' : '';
  pushLog(world, fair.name + ': your ' + CROPS[entry.crop].name + ' ' + '★'.repeat(entry.stars) + ' wins +' + prize + ' coins!' + ribbon);
  return { fair, entered: true, crop: entry.crop, stars: entry.stars, prize, points };
}

// The market-board order a delivery would fulfil: the best-paying order
// the basket can currently cover, or null.
export function fulfillableOrder(world) {
  let best = null;
  for (const order of world.orders) {
    if ((world.basket[order.crop] || []).length >= order.qty) {
      if (!best || order.reward > best.reward) best = order;
    }
  }
  return best;
}

export function orderPayout(world, order) {
  return world.event === 'market' ? Math.round(order.reward * 1.5) : order.reward;
}

export function deliverOrder(world) {
  const order = fulfillableOrder(world);
  if (!order) {
    const first = world.orders[0];
    if (!first) return 'The market board is empty.';
    const have = (world.basket[first.crop] || []).length;
    return first.name + ' wants ' + first.qty + ' ' + CROPS[first.crop].name + ' — you have ' + have + '.';
  }
  const list = world.basket[order.crop];
  list.sort((a, b) => a - b);
  list.splice(0, order.qty);
  if (list.length === 0) delete world.basket[order.crop];
  const payout = orderPayout(world, order);
  world.coins += payout;
  world.stats.earned += payout;
  bumpQuest(world, 'earn', payout);
  bumpQuest(world, 'orders', 1);
  world.rep += order.rep;
  world.stats.ordersDone += 1;
  emit(world, { kind: 'coin', amount: payout });
  const bonus = payout > order.reward ? ' (Market Day +50%!)' : '';
  let msg = 'Order delivered to ' + order.name + ': +' + payout + ' coins' + bonus + ', +' + order.rep + ' reputation.';
  // Advance the order book: mark this order done, pin the next one, and
  // pay the completion bonus when the 24th book order ships.
  const slot = world.orders.indexOf(order);
  if (world.orderBook && world.orderBook.includes(order)) {
    order.done = true;
    const prog = orderBookProgress(world);
    if (prog.done >= ORDER_BOOK_SIZE && !world.stats.bookBonusPaid) {
      world.stats.bookBonusPaid = true;
      world.coins += TUNING.bookCompleteBonus;
      world.stats.earned += TUNING.bookCompleteBonus;
      bumpQuest(world, 'earn', TUNING.bookCompleteBonus);
      msg += ' Order book complete — +' + TUNING.bookCompleteBonus + ' coin bonus!';
      pushLog(world, 'The 24-order book is complete! +' + TUNING.bookCompleteBonus + ' coins.');
    } else {
      msg += ' Book ' + prog.done + '/' + ORDER_BOOK_SIZE + '.';
    }
    const next = nextBookOrder(world);
    world.orders[slot] = next || makeOrder(world.rng, world.day);
  } else {
    world.orders[slot] = makeOrder(world.rng, world.day);
  }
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
  // Fair judging happens at dusk, before the night crows.
  judgeFair(world);
  // Crows steal one ripe, un-netted crop overnight unless a scarecrow
  // stands guard. Netted beds are safe.
  if (!world.upgrades.scarecrow) {
    const ripe = world.beds.map((b, i) => (b.state === 'planted' && !b.netted && stageOf(b.growth) === RIPE_STAGE ? i : -1)).filter((i) => i >= 0);
    if (ripe.length && world.rng.chance(0.55)) {
      const i = world.rng.pick(ripe);
      const stolen = world.beds[i].crop;
      world.beds[i].lastCrop = stolen;
      world.beds[i].rotBonus = false;
      world.beds[i].tired = false;
      world.beds[i].state = 'tilled';
      world.beds[i].crop = null;
      world.beds[i].growth = 0;
      world.beds[i].pest = null;
      world.beds[i].crossedWith = null;
      emit(world, { kind: 'crow', bed: i, crop: stolen });
      pushLog(world, 'A crow stole your ripe ' + CROPS[stolen].name + ' overnight!');
    }
  }
  world.crow = null;
  world.day += 1;
  world.dayTime = 0;
  world.stamina = TUNING.staminaPerDay;
  world.canCharges = canCapacity(world);
  world.weather = world.forecast;
  if (world.day > YEAR_DAYS) {
    finishYear(world);
    return;
  }
  // The 3-day forecast strip shifts: tomorrow becomes today, day+2
  // becomes tomorrow, and a fresh day+2 rolls from its own season.
  world.forecast = world.forecast2;
  world.forecast2 = rollWeather(world.rng, SEASONS[seasonIndexOfDay(Math.min(world.day + 1, YEAR_DAYS))].id);
  world.event = rollEvent(world.rng);
  if (world.event !== 'none') {
    world.stats.eventsSeen += 1;
    pushLog(world, EVENTS[world.event].name + '! ' + EVENTS[world.event].blurb);
  }
  if (world.upgrades.sprinkler) {
    for (const bed of world.beds) bed.moisture = clamp(bed.moisture + 0.45, 0, 1);
    pushLog(world, 'The sprinkler line watered every bed at dawn.');
  }
  while (world.orders.length < MARKET_BOARD_SIZE) world.orders.push(nextBookOrder(world) || makeOrder(world.rng, world.day));
  world.contract = makeContract(world.rng, world.day, world.discovered);
  checkBreedQuests(world);
  emit(world, { kind: 'day', day: world.day });
  pushLog(world, 'Day ' + world.day + ' — ' + seasonOf(world).name + ', ' + world.weather + '.');
}

function finishYear(world) {
  const hybrids = Object.keys(world.discovered).length;
  const quests = questsDoneCount(world);
  const preserveKinds = preservesKindsCount(world);
  const score = world.stats.earned + world.rep * 15 + hybrids * 40 + world.stats.contracts * 60 + world.stats.harvested * 2 + quests * TUNING.questFestivalBonus + world.stats.ordersDone * TUNING.orderFestivalBonus
    + (world.stats.preservesMade || 0) * TUNING.preserveFestival + preserveKinds * TUNING.preserveKindFestival
    + (world.stats.fairPoints || 0) + (world.stats.rotations || 0);
  let rank = 'Seedling Keeper';
  if (score >= 4500) rank = 'Grand Beekeeper of the Hollow';
  else if (score >= 2600) rank = 'Master Gardener';
  else if (score >= 1400) rank = 'Seasoned Grower';
  else if (score >= 600) rank = 'Green Thumb';
  world.festival = { score, rank, hybrids, quests, preserveKinds, ribbons: world.stats.ribbons || 0 };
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
      const need = beeNeedSeconds(world);
      if (bee.progress >= need) {
        const hybrid = bee.pair[2];
        a.crossedWith = hybrid;
        b.crossedWith = hybrid;
        world.discovered[hybrid] = true;
        world.stats.crosses += 1;
        checkBreedQuests(world);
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

// Which pest kind visits this bed, by season, weather and growth stage.
// Moles only dig up young crops; salt rings keep snails away entirely.
function pickPestKind(world, bed) {
  const stage = stageOf(bed.growth);
  const seasonId = seasonOf(world).id;
  const kinds = [];
  const weights = [];
  if (stage >= 1) { kinds.push('aphid'); weights.push(seasonId === 'winter' ? 0.4 : 1); }
  if (stage >= 1) { kinds.push('mite'); weights.push(seasonId === 'summer' ? 0.9 : seasonId === 'autumn' ? 0.6 : 0.3); }
  if (stage >= 1 && world.day > bed.saltUntil) {
    kinds.push('snail');
    weights.push(((world.weather === 'rain' || world.weather === 'storm') ? 1.4 : 0.5) * (seasonId === 'winter' ? 0.3 : 1));
  }
  if (stage <= 1) { kinds.push('mole'); weights.push(0.7); }
  if (stage >= 2) {
    kinds.push('blight');
    weights.push((seasonId === 'autumn' ? 0.8 : seasonId === 'summer' ? 0.5 : 0.3) * ((world.weather === 'rain' || world.weather === 'storm') ? 1.3 : 1));
  }
  if (!kinds.length) return null;
  return world.rng.weighted(kinds, weights);
}

// The daytime crow: spots an un-netted ripe bed, perches, and steals the
// crop if the gardener does not net or harvest it in time. A scarecrow
// keeps crows away entirely.
function stepCrow(world, dt) {
  if (world.upgrades.scarecrow) { world.crow = null; return; }
  if (!world.crow) {
    if (world.dayTime < 15) return;
    const ripe = world.beds.map((b, i) => (b.state === 'planted' && !b.netted && stageOf(b.growth) === RIPE_STAGE ? i : -1)).filter((i) => i >= 0);
    if (ripe.length && world.rng.chance(TUNING.crowChancePerSec * dt)) {
      const bed = world.rng.pick(ripe);
      const c = bedCenter(bed);
      world.crow = { bed, x: c.x + 260, y: c.y - 190, tx: c.x + 44, ty: c.y - 34, timer: TUNING.crowStealSeconds, perched: false, wobble: 0 };
      emit(world, { kind: 'crowArrive', bed });
      pushLog(world, 'A crow is eyeing your ripe ' + CROPS[world.beds[bed].crop].name + ' — net it (9)!');
    }
    return;
  }
  const crow = world.crow;
  const bed = world.beds[crow.bed];
  if (!bed || bed.state !== 'planted' || bed.netted || stageOf(bed.growth) < RIPE_STAGE) {
    world.crow = null;
    return;
  }
  crow.wobble += dt * 7;
  if (!crow.perched) {
    const d = dist(crow.x, crow.y, crow.tx, crow.ty);
    if (d < 8) crow.perched = true;
    else {
      const stepLen = Math.min(d, 230 * dt);
      crow.x += ((crow.tx - crow.x) / d) * stepLen;
      crow.y += ((crow.ty - crow.y) / d) * stepLen;
    }
    return;
  }
  crow.timer -= dt;
  if (crow.timer <= 0) {
    const stolen = bed.crop;
    bed.lastCrop = stolen;
    bed.rotBonus = false;
    bed.tired = false;
    bed.state = 'tilled';
    bed.crop = null;
    bed.growth = 0;
    bed.care = 0;
    bed.age = 0;
    bed.composted = false;
    bed.crossedWith = null;
    bed.pest = null;
    bed.netted = false;
    emit(world, { kind: 'crow', bed: crow.bed, crop: stolen });
    pushLog(world, 'The crow stole your ripe ' + CROPS[stolen].name + '! Net ripe beds (9).');
    world.crow = null;
  }
}

function seasonMul(world, crop, bed) {
  const seasonId = seasonOf(world).id;
  if (crop.season === seasonId) return TUNING.seasonFavouredMul;
  if (seasonId === 'winter') {
    if (bed && world.day <= bed.lampUntil) return TUNING.lampWinterMul;
    return world.upgrades.greenhouse ? TUNING.greenhouseWinterMul : TUNING.winterMul;
  }
  return TUNING.seasonOffMul;
}

function stepBeds(world, dt) {
  const decayMul = world.weather === 'drought' ? TUNING.droughtDecayMul
    : world.weather === 'heat' ? TUNING.heatDecayMul
    : world.weather === 'storm' ? TUNING.stormDecayMul
    : world.weather === 'rain' ? 0.3 : 1;
  for (let i = 0; i < BED_COUNT; i++) {
    const bed = world.beds[i];
    if (bed.waterFx > 0) bed.waterFx -= dt;
    const mulchMul = world.day <= bed.mulchUntil ? TUNING.mulchDecayMul : 1;
    bed.moisture = clamp(bed.moisture - TUNING.moistureDecay * decayMul * mulchMul * dt, 0, 1);
    if (world.weather === 'rain') bed.moisture = clamp(bed.moisture + TUNING.rainMoisturePerSec * dt, 0, 1);
    if (world.weather === 'storm') bed.moisture = clamp(bed.moisture + TUNING.stormMoisturePerSec * dt, 0, 1);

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

    // Pests arrive on growing crops. Each kind hurts differently and
    // only its own counter-tool clears it.
    if (!bed.pest && world.rng.chance(TUNING.pestChancePerSec * (world.event === 'swarm' ? 3 : 1) * dt)) {
      const kind = pickPestKind(world, bed);
      if (kind) {
        const c = bedCenter(i);
        bed.pest = { kind, x: c.x + world.rng.range(-30, 30), y: c.y + world.rng.range(-14, 14), wobble: world.rng.range(0, 6.28) };
        bed.pestTimer = 0;
        if (kind === 'mole') bed.growth = clamp(bed.growth - 0.04, 0.01, 1);
        emit(world, { kind: 'pest', bed: i, pest: kind });
      }
    }
    if (bed.pest) {
      bed.pest.wobble += dt * 5;
      const kind = bed.pest.kind;
      if (kind === 'aphid') bed.care = Math.max(0, bed.care - TUNING.pestDrainPerSec * dt * 10);
      else if (kind === 'mite') {
        bed.care = Math.max(0, bed.care - TUNING.pestDrainPerSec * dt * 5);
        bed.pestTimer += dt;
        if (bed.pestTimer >= TUNING.miteSpreadSeconds) {
          bed.pestTimer = 0;
          const target = neighbours(i).find((n) => world.beds[n].state === 'planted' && !world.beds[n].pest);
          if (target != null) {
            const c = bedCenter(target);
            world.beds[target].pest = { kind: 'mite', x: c.x, y: c.y - 6, wobble: world.rng.range(0, 6.28) };
            world.beds[target].pestTimer = 0;
            emit(world, { kind: 'pest', bed: target, pest: 'mite' });
            pushLog(world, 'Thrip mites spread to a neighbouring bed!');
          }
        }
      } else if (kind === 'snail') bed.care = Math.max(0, bed.care - TUNING.pestDrainPerSec * dt * 3);
      else if (kind === 'blight') bed.care = Math.max(0, bed.care - TUNING.pestDrainPerSec * dt * 4);
    }

    if (!bed.wilted && bed.moisture >= 0.25 && !bed.pest) bed.care += dt;

    if (bed.growth < 1) {
      let rate = dt / crop.growSeconds;
      rate *= seasonMul(world, crop, bed);
      rate *= 0.6 + 0.4 * bed.moisture;
      // Bed memory and weather temperament: rotation rests the soil,
      // the same crop again tires it, heatwaves push summer crops.
      if (bed.rotBonus) rate *= TUNING.rotationMul;
      else if (bed.tired) rate *= TUNING.tiredMul;
      if (world.weather === 'heat' && crop.season === 'summer') rate *= TUNING.heatSummerMul;
      if (bed.synergy) rate *= TUNING.synergyMul;
      if (bed.composted) rate *= TUNING.compostMul * (world.upgrades.compostbin ? 1.15 : 1);
      if (bed.pest) {
        if (bed.pest.kind === 'mole') rate = 0;
        else if (bed.pest.kind === 'snail') rate *= 0.35;
        else rate *= 0.5;
      }
      if (bed.wilted) rate = 0;
      bed.growth = clamp(bed.growth + rate, 0, 1);
      if (bed.growth >= 1) emit(world, { kind: 'ripe', bed: i, crop: bed.crop });
    }

    // Frost nips young, cold-hating crops. Winter-season crops are
    // hardy; a lit lamp guards its bed from frost too.
    if (world.weather === 'frost' && !world.upgrades.greenhouse && stageOf(bed.growth) < BLOOM_STAGE) {
      const hardy = crop.season === 'winter' || world.day <= bed.lampUntil;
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

// intent: { mx, my, tool, seed, toolBed, sleep, sell, deliver, jar, buySeed, buyUpgrade }
export function step(world, dt, intent = {}) {
  if (world.festival) return;
  world.time += dt;
  world.dayTime += dt;

  if (intent.jar) pushLog(world, jarPreserve(world));
  if (intent.sell) pushLog(world, sellBasket(world));
  if (intent.deliver) pushLog(world, deliverOrder(world));
  if (intent.buySeed) pushLog(world, buySeed(world, intent.buySeed));
  if (intent.buyUpgrade) pushLog(world, buyUpgrade(world, intent.buyUpgrade));

  stepGardener(world, dt, intent);
  stepBeds(world, dt);
  stepBees(world, dt);
  stepCrow(world, dt);

  if (intent.sleep || world.dayTime >= TUNING.dayLength) endDay(world);
}

// --- save / load ---------------------------------------------------------------

export function serialize(world) {
  return JSON.stringify({
    day: world.day, dayTime: world.dayTime, weather: world.weather, forecast: world.forecast, forecast2: world.forecast2,
    coins: world.coins, rep: world.rep, stamina: world.stamina, canCharges: world.canCharges,
    beds: world.beds.map((b) => ({ ...b, pest: b.pest ? { ...b.pest } : null })),
    seeds: world.seeds, basket: world.basket, preservesKinds: world.preservesKinds, journal: world.journal, orders: world.orders, orderBook: world.orderBook, quests: world.quests, event: world.event, contract: world.contract,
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
      day: d.day, dayTime: d.dayTime, weather: d.weather, forecast: d.forecast, forecast2: d.forecast2 || d.forecast,
      coins: d.coins, rep: d.rep, stamina: d.stamina, canCharges: d.canCharges,
      seeds: d.seeds, basket: d.basket, preservesKinds: d.preservesKinds || {}, journal: d.journal || [],
      quests: d.quests || world.quests,
      event: d.event || 'none',
      contract: d.contract || world.contract, upgrades: d.upgrades,
      discovered: d.discovered,
      stats: { contracts: 0, questsDone: 0, eventsSeen: 0, pestsHandled: { aphid: 0, mite: 0, snail: 0, mole: 0, crow: 0, blight: 0 }, preservesMade: 0, fairsEntered: 0, ribbons: 0, fairPoints: 0, rotations: 0, ...d.stats },
      festival: d.festival,
    });
    // Re-link the board to the book so deliveries keep advancing it.
    if (Array.isArray(d.orderBook) && d.orderBook.length) {
      world.orderBook = d.orderBook;
      world.orders = world.orderBook.filter((o) => !o.done).slice(0, MARKET_BOARD_SIZE);
      while (world.orders.length < MARKET_BOARD_SIZE) world.orders.push(makeOrder(world.rng, world.day));
    } else if (d.orders) {
      world.orders = d.orders;
    }
    world.stats.pestsHandled = { aphid: 0, mite: 0, snail: 0, mole: 0, crow: 0, blight: 0, ...(d.stats && d.stats.pestsHandled) };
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
  const parts = [world.day, world.coins, world.stats.harvested, world.stats.crosses, world.stats.contracts || 0, world.stats.questsDone || 0, world.event || '-', world.contract ? world.contract.hybrid : '-', world.orders.map((o) => o.crop + o.qty).join(','), orderBookProgress(world).done, world.forecast2 || '-', world.stats.preservesMade || 0, preservesKindsCount(world), world.stats.fairsEntered || 0, world.stats.ribbons || 0, world.stats.fairPoints || 0, world.stats.rotations || 0];
  for (const b of world.beds) {
    parts.push(b.state, b.crop || '-', Math.round(b.growth * 1000), Math.round(b.moisture * 1000), b.crossedWith || '-', b.pest ? b.pest.kind : '-', (b.netted ? 'N' : '') + (world.day <= b.mulchUntil ? 'M' : '') + (world.day <= b.lampUntil ? 'L' : '') + (b.rotBonus ? 'R' : '') + (b.tired ? 'T' : ''), b.lastCrop || '-');
  }
  let h = 2166136261;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
