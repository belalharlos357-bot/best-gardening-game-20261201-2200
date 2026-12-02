// Headless bot test: drives the pure simulation with a competent gardener
// policy and asserts the design's promises — a full year is playable, the
// loop earns coins, bees breed at least one hybrid, dry crops stall, and
// replays are deterministic.

import { createWorld, step, applyTool, basketValue, basketCount, serialize, deserialize, hashWorld, seasonOf, neighbours, bestBedOf, fulfillableOrder, questsDoneCount, deliverOrder, orderBookProgress, jarPreserve, preserveCandidate, preservesKindsCount, judgeFair, MARKET_BOARD_SIZE, ORDER_BOOK_SIZE } from '../game/src/world.js';
import { CROPS, BASE_CROP_IDS, HYBRID_IDS, stageOf, RIPE_STAGE, BLOOM_STAGE } from '../game/src/crops.js';
import { TUNING, WELL, PESTS, TOOLS, PRESERVES, FAIRS, fairOfDay } from '../game/src/config.js';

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
  // Deliver / sell when worthwhile: the market board pins 4 book orders.
  if (fulfillableOrder(world)) {
    intent.deliver = true;
    return intent;
  }
  // Jar preserves: an active preserve quest jars at once; otherwise jar
  // only true surplus (two beyond what open orders still need).
  const cand = preserveCandidate(world);
  if (cand) {
    const seasonId0 = seasonOf(world).id;
    const preserveQuest = world.quests.some((q) => !q.done && q.season === seasonId0 && q.kind === 'preserve');
    const orderNeed = world.orders.filter((o) => o.crop === cand.crop).reduce((n, o) => n + o.qty, 0);
    const have = (world.basket[cand.crop] || []).length;
    if (preserveQuest || have - orderNeed >= 2) return { jar: true };
  }
  // Hold order crops back from the market stall until an order can ship,
  // and keep a 3-star crop in the basket when a fair judges tonight or
  // tomorrow night.
  const holdingForOrder = world.orders.some((o) => {
    const have = (world.basket[o.crop] || []).length;
    return have > 0 && have < o.qty;
  }) && basketCount(world) < 16;
  const fairSoon = fairOfDay(world.day) || fairOfDay(world.day + 1);
  const holdingForFair = !!fairSoon && Object.values(world.basket).some((l) => l.includes(3));
  if (!holdingForOrder && !holdingForFair && (basketValue(world) >= 45 || basketCount(world) >= 7)) {
    intent.sell = true;
    return intent;
  }
  // Crow on a ripe bed: net it before the steal timer runs out.
  if (world.crow && world.crow.perched && world.coins >= TUNING.netCost) {
    return { tool: 'net', toolBed: world.crow.bed };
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
  // Season-quest crop: this season's unfinished harvest quest gets
  // sowing priority so the quest board actually completes.
  const seasonId = seasonOf(world).id;
  const questCrop = (() => {
    const q = world.quests.find((qq) => !qq.done && qq.season === seasonId && qq.kind === 'harvest');
    if (!q) return null;
    const planted = beds.filter((b) => b.state === 'planted' && q.crops.includes(b.crop)).length;
    const inBasket = q.crops.reduce((n, c) => n + (world.basket[c] || []).length, 0);
    if (q.progress + planted + inBasket >= q.target + 1) return null;
    const owned = q.crops.find((c) => (world.seeds[c] || 0) > 0);
    if (owned) return owned;
    const buyable = q.crops.find((c) => !CROPS[c].hybrid && world.coins >= CROPS[c].seedCost + 5);
    return buyable ? 'buy:' + buyable : null;
  })();
  if (questCrop && questCrop.startsWith('buy:')) return { buySeed: questCrop.slice(4) };

  // Work priorities.
  const ripe = beds.findIndex((b) => b.state === 'planted' && stageOf(b.growth) === RIPE_STAGE);
  if (ripe >= 0) return { tool: 'harvest', toolBed: ripe };
  // Each pest gets its own counter-tool.
  const pest = beds.findIndex((b) => b.pest);
  if (pest >= 0) {
    const kind = beds[pest].pest.kind || 'aphid';
    const tool = PESTS[kind].tool;
    if (tool === 'spray' && world.coins < TUNING.sprayCost) { /* fall through, earn first */ }
    else if (tool === 'salt' && world.coins < TUNING.saltCost) { /* fall through */ }
    else return { tool, toolBed: pest };
  }
  const dry = beds.findIndex((b) => b.state === 'planted' && b.moisture < 0.35 && stageOf(b.growth) < RIPE_STAGE);
  if (dry >= 0 && world.canCharges > 0) return { tool: 'can', toolBed: dry };
  // Mulch beds that are drying out so the water lasts; lamp winter beds
  // so they keep growing through the cold.
  const mulchy = beds.findIndex((b) => b.state === 'planted' && b.moisture < 0.5 && world.day > b.mulchUntil && stageOf(b.growth) < RIPE_STAGE);
  if (mulchy >= 0 && world.coins >= TUNING.mulchCost + 8) return { tool: 'mulch', toolBed: mulchy };
  if (seasonId === 'winter') {
    const dark = beds.findIndex((b) => b.state === 'planted' && world.day > b.lampUntil && stageOf(b.growth) < RIPE_STAGE);
    if (dark >= 0 && world.coins >= TUNING.lampCost + 15) return { tool: 'lamp', toolBed: dark };
  }
  const tilled = beds.findIndex((b) => b.state === 'tilled');
  if (tilled >= 0 && seed) {
    // Sow the quest crop first, then an order crop still short — buying
    // its seed first when the board asks for a crop we cannot sow yet.
    let sowSeed = questCrop || seed;
    if (!questCrop) {
      const short = world.orders.find((o) => (world.seeds[o.crop] || 0) > 0
        && (world.basket[o.crop] || []).length + beds.filter((b) => b.state === 'planted' && b.crop === o.crop).length < o.qty + 1);
      if (short) sowSeed = short.crop;
      else {
        const needSeed = world.orders.find((o) => !CROPS[o.crop].hybrid && (world.seeds[o.crop] || 0) === 0
          && (world.basket[o.crop] || []).length + beds.filter((b) => b.state === 'planted' && b.crop === o.crop).length < o.qty
          && world.coins >= CROPS[o.crop].seedCost + 10);
        if (needSeed) return { buySeed: needSeed.crop };
      }
    }
    // Bed journal: sow where the bed's last crop differs (rotation
    // bonus), and never into a tired bed when a rested one exists.
    let target = beds.findIndex((b) => b.state === 'tilled' && b.lastCrop && b.lastCrop !== sowSeed);
    if (target < 0) target = beds.findIndex((b) => b.state === 'tilled' && b.lastCrop !== sowSeed);
    if (target < 0) target = tilled;
    return { tool: 'seeds', seed: sowSeed, toolBed: target };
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
check('season quests complete', questsDoneCount(year) >= 17,
  'quests=' + questsDoneCount(year) + '/20 done: ' + year.quests.filter((q) => q.done).map((q) => q.id).join(','));
check('market board pins four book orders', year.orders.length === MARKET_BOARD_SIZE && year.stats.ordersDone >= 3,
  'ordersDone=' + year.stats.ordersDone + ' board=' + year.orders.map((o) => o.crop).join(','));
check('order book advances with deliveries', orderBookProgress(year).done >= 8,
  'book=' + orderBookProgress(year).done + '/' + ORDER_BOOK_SIZE);
check('twenty crops in the catalogue', Object.keys(CROPS).length === 20 && BASE_CROP_IDS.length === 10 && HYBRID_IDS.length === 10,
  'crops=' + Object.keys(CROPS).length);
check('bot breeds most hybrids', Object.keys(year.discovered).length >= 8,
  'hybrids=' + Object.keys(year.discovered).length + '/10: ' + Object.keys(year.discovered).join(','));
check('twelve tools on the bar', TOOLS.length === 12, 'tools=' + TOOLS.map((t) => t.id).join(','));
check('festival beats v6 (17612)', year.festival && year.festival.score > 17612,
  'score=' + (year.festival ? year.festival.score : 0));
check('bot jars preserves', year.stats.preservesMade >= 3 && preservesKindsCount(year) >= 2,
  'jars=' + year.stats.preservesMade + ' kinds=' + preservesKindsCount(year) + '/12');
check('bot enters fairs and wins ribbons', year.stats.fairsEntered >= 6 && year.stats.ribbons >= 2,
  'entered=' + year.stats.fairsEntered + '/12 ribbons=' + year.stats.ribbons + ' fairPoints=' + year.stats.fairPoints);
check('bot rotates beds', year.stats.rotations >= 20, 'rotations=' + year.stats.rotations);
check('hollow events occur', year.stats.eventsSeen >= 1, 'eventsSeen=' + year.stats.eventsSeen);
check('bot handles multiple pest kinds', Object.values(year.stats.pestsHandled).filter((n) => n > 0).length >= 3,
  'handled=' + JSON.stringify(year.stats.pestsHandled));
console.log('festival score=' + (year.festival ? year.festival.score : 0) + ' coins=' + year.coins + ' hash=' + hashWorld(year));

// Six pests, six counters: the wrong tool never clears a pest, the
// right one always does. The crow is countered by netting its bed.
function pestTrial(kind) {
  const w = createWorld(11);
  w.coins = 100;
  applyTool(w, 7, 'hoe');
  w.gardener.seed = 'sunberry';
  applyTool(w, 7, 'seeds');
  w.beds[7].growth = 0.5;
  w.beds[7].pest = { kind, x: 0, y: 0, wobble: 0 };
  const wrongTool = kind === 'aphid' ? 'spray' : 'shoo';
  applyTool(w, 7, wrongTool);
  const survivedWrong = !!w.beds[7].pest;
  applyTool(w, 7, PESTS[kind].tool);
  return survivedWrong && !w.beds[7].pest;
}
for (const kind of ['aphid', 'mite', 'snail', 'mole', 'blight']) {
  check('pest counter works: ' + kind + ' -> ' + PESTS[kind].tool, pestTrial(kind));
}
// Mulch holds soil water; a lamp keeps a winter bed growing through frost.
{
  function mulchTrial(mulchIt) {
    const w = createWorld(19);
    w.coins = 100;
    applyTool(w, 7, 'hoe');
    w.gardener.seed = 'sunberry';
    applyTool(w, 7, 'seeds');
    w.beds[7].moisture = 0.9;
    if (mulchIt) applyTool(w, 7, 'mulch');
    for (let s = 0; s < 60 * 60; s++) step(w, 1 / 60, {});
    return w.beds[7].moisture;
  }
  const mulched = mulchTrial(true);
  const bare = mulchTrial(false);
  check('mulch slows soil drying', mulched > bare + 0.05, 'mulched=' + mulched.toFixed(2) + ' bare=' + bare.toFixed(2));
}
{
  function lampTrial(lampIt) {
    const w = createWorld(23);
    w.day = 24; // winter
    w.weather = 'frost';
    w.coins = 100;
    applyTool(w, 7, 'hoe');
    w.gardener.seed = 'honeygourd';
    w.seeds.honeygourd = 1;
    applyTool(w, 7, 'seeds');
    w.beds[7].growth = 0.3;
    w.beds[7].moisture = 0.9;
    if (lampIt) applyTool(w, 7, 'lamp');
    for (let s = 0; s < 60 * 60; s++) { w.beds[7].moisture = 0.9; step(w, 1 / 60, {}); }
    return w.beds[7].growth;
  }
  const lit = lampTrial(true);
  const dark = lampTrial(false);
  check('lamp keeps a winter bed growing', lit > dark + 0.1, 'lit=' + lit.toFixed(2) + ' dark=' + dark.toFixed(2));
}
// The 24-order book: delivering pins the next book order.
{
  const w = createWorld(29);
  check('order book holds 24 orders', w.orderBook.length === ORDER_BOOK_SIZE && w.orders.length === MARKET_BOARD_SIZE,
    'book=' + w.orderBook.length + ' board=' + w.orders.length);
  const first = w.orders[0];
  w.basket[first.crop] = Array.from({ length: first.qty }, () => 2);
  const msg = deliverOrder(w);
  check('delivery advances the book', orderBookProgress(w).done === 1 && w.orders.length === MARKET_BOARD_SIZE && /Book 1\/24/.test(msg),
    'done=' + orderBookProgress(w).done + ' msg=' + msg.slice(0, 60));
}
// Preserves: a jar pays more than the raw pair and fills the shelf.
{
  const w = createWorld(31);
  w.basket.sunberry = [1, 1];
  const rawPair = CROPS.sunberry.sell * 2;
  const before = w.coins;
  const msg = jarPreserve(w);
  check('preserve jar beats raw sale', w.coins - before > rawPair && w.stats.preservesMade === 1 && preservesKindsCount(w) === 1 && /Sunberry Jam/.test(msg),
    'paid=' + (w.coins - before) + ' raw=' + rawPair + ' kinds=' + preservesKindsCount(w));
  check('twelve preserve kinds on the shelf', PRESERVES.length === 12, 'kinds=' + PRESERVES.map((p) => p.name).join(', '));
  const msg2 = jarPreserve(w);
  check('jar with no pair is refused', /need 2/.test(msg2), msg2);
}
// Fairs: dusk judging pays a ribbon for a 3-star entry, nothing off-day.
{
  const w = createWorld(37);
  w.day = 12; // Midsummer Fair
  w.basket.sunberry = [3];
  const before = w.coins;
  const res = judgeFair(w);
  check('fair judges a 3-star entry', !!res && res.entered && res.stars === 3 && w.stats.ribbons === 1 && w.coins > before && !w.basket.sunberry,
    'prize=' + (res && res.prize) + ' points=' + (res && res.points) + ' ribbons=' + w.stats.ribbons);
  const w2 = createWorld(37);
  w2.day = 13;
  w2.basket.sunberry = [3];
  check('no judging on a non-fair day', judgeFair(w2) === null && w2.stats.fairsEntered === 0);
  check('twelve fairs on the calendar', FAIRS.length === 12 && FAIRS.every((f) => f.day >= 1 && f.day <= 28), 'days=' + FAIRS.map((f) => f.day).join(','));
}
// Bed journal: rotation outgrows a tired bed; the journal remembers.
{
  function rotationTrial(lastCrop) {
    const w = createWorld(41);
    w.coins = 100;
    applyTool(w, 7, 'hoe');
    w.beds[7].lastCrop = lastCrop;
    w.gardener.seed = 'sunberry';
    applyTool(w, 7, 'seeds');
    for (let s = 0; s < 60 * 60; s++) { w.beds[7].moisture = 0.9; step(w, 1 / 60, {}); }
    return w.beds[7].growth;
  }
  const rotated = rotationTrial('pippea');
  const tired = rotationTrial('sunberry');
  check('rotation bonus outgrows tired soil', rotated > tired + 0.05, 'rotated=' + rotated.toFixed(2) + ' tired=' + tired.toFixed(2));
  const w = createWorld(43);
  applyTool(w, 7, 'hoe');
  w.gardener.seed = 'pippea';
  applyTool(w, 7, 'seeds');
  w.beds[7].growth = 1;
  applyTool(w, 7, 'harvest');
  check('bed journal remembers the harvest', w.beds[7].lastCrop === 'pippea' && w.journal.length === 1 && /Bed 8/.test(w.journal[0]),
    'lastCrop=' + w.beds[7].lastCrop + ' journal=' + w.journal[0]);
}
// Weather: storms soak faster than rain; heat pushes summer crops.
{
  function moistureTrial(weather) {
    const w = createWorld(47);
    w.weather = weather;
    w.beds[7].moisture = 0.2;
    for (let s = 0; s < 60 * 30; s++) step(w, 1 / 60, {});
    return w.beds[7].moisture;
  }
  const storm = moistureTrial('storm');
  const rain = moistureTrial('rain');
  check('storm soaks beds faster than rain', storm > rain + 0.1, 'storm=' + storm.toFixed(2) + ' rain=' + rain.toFixed(2));
  function heatTrial(weather) {
    const w = createWorld(53);
    w.day = 11; // summer
    w.weather = weather;
    applyTool(w, 7, 'hoe');
    w.gardener.seed = 'sunberry';
    applyTool(w, 7, 'seeds');
    for (let s = 0; s < 60 * 30; s++) { w.beds[7].moisture = 0.9; step(w, 1 / 60, {}); }
    return w.beds[7].growth;
  }
  const hot = heatTrial('heat');
  const mild = heatTrial('sun');
  check('heatwave pushes summer crops', hot > mild + 0.03, 'heat=' + hot.toFixed(2) + ' sun=' + mild.toFixed(2));
  // The 3-day forecast strip shifts at dawn.
  const w = createWorld(59);
  const tmr = w.forecast;
  const plus2 = w.forecast2;
  step(w, 1 / 60, { sleep: true });
  check('forecast strip shifts at dawn', w.weather === tmr && w.forecast === plus2 && typeof w.forecast2 === 'string',
    'today=' + w.weather + ' tmr=' + w.forecast + ' +2=' + w.forecast2);
}
function crowTrial(netIt) {
  const w = createWorld(13);
  w.coins = 100;
  applyTool(w, 7, 'hoe');
  w.gardener.seed = 'sunberry';
  applyTool(w, 7, 'seeds');
  w.beds[7].growth = 1;
  w.dayTime = 60;
  w.crow = { bed: 7, x: 0, y: 0, tx: 0, ty: 0, timer: 0.05, perched: true, wobble: 0 };
  if (netIt) applyTool(w, 7, 'net');
  for (let s = 0; s < 30; s++) step(w, 1 / 60, {});
  return w.beds[7].state === 'planted';
}
check('crow steals an un-netted ripe crop', crowTrial(false) === false);
check('netting saves the crop from the crow', crowTrial(true) === true);
// Salt ring prevention: a salted bed refuses snails.
{
  const w = createWorld(17);
  w.coins = 100;
  applyTool(w, 7, 'hoe');
  w.gardener.seed = 'sunberry';
  applyTool(w, 7, 'seeds');
  applyTool(w, 7, 'salt');
  check('salt ring guards the bed for 2 days', w.day <= w.beds[7].saltUntil && w.beds[7].saltUntil === w.day + TUNING.saltRingDays,
    'saltUntil=' + w.beds[7].saltUntil + ' day=' + w.day);
}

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

// Optional 5-seed comparison table (node tools/bot-test.mjs --seeds).
if (process.argv.includes('--seeds')) {
  const seeds = [42, 7, 777, 123, 2026];
  let total = 0;
  for (const s of seeds) {
    const w = s === 42 ? year : runYear(s);
    total += w.festival.score;
    console.log('seed ' + s + ': festival=' + w.festival.score + ' earned=' + w.stats.earned + ' hybrids=' + Object.keys(w.discovered).length + '/10 quests=' + questsDoneCount(w) + '/20 jars=' + w.stats.preservesMade + ' kinds=' + preservesKindsCount(w) + '/12 fairs=' + w.stats.fairsEntered + '/12 ribbons=' + w.stats.ribbons + ' rotations=' + w.stats.rotations + ' book=' + orderBookProgress(w).done + '/24');
  }
  console.log('v7 5-seed mean=' + Math.round(total / seeds.length) + ' (v6 mean=16473)');
}

if (failures > 0) {
  console.error(failures + ' bot-test failure(s)');
  process.exitCode = 1;
} else {
  console.log('bot-test: all checks passed');
}
