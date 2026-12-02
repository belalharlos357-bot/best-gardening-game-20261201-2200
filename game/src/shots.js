// Staged screenshot scenes. Each one builds a real world through the same
// simulation the game runs — beds are planted, bees are set crossing, the
// gardener is caught mid-water — so every screenshot is an honest render
// of the game's own code in a rich, late-game state.

import { createWorld, step, applyTool, spawnBees } from './world.js';
import { bedCenter } from './config.js';

function plant(world, i, crop, growth, moisture = 0.8, opts = {}) {
  const bed = world.beds[i];
  bed.state = 'planted';
  bed.crop = crop;
  bed.growth = growth;
  bed.moisture = moisture;
  bed.age = 60;
  bed.care = opts.care != null ? opts.care : 50;
  bed.composted = !!opts.composted;
  bed.crossedWith = opts.crossedWith || null;
  bed.pest = opts.pest ? { kind: opts.pest === true ? 'aphid' : opts.pest, x: bedCenter(i).x + 18, y: bedCenter(i).y - 8, wobble: 1.2 } : null;
  bed.netted = !!opts.netted;
  bed.saltUntil = opts.salt ? world.day + 1 : 0;
  bed.mulchUntil = opts.mulch ? world.day + 2 : 0;
  bed.lampUntil = opts.lamp ? world.day + 2 : 0;
  bed.lastCrop = opts.lastCrop || null;
  bed.rotBonus = !!opts.rot;
  bed.tired = !!opts.tired;
  return bed;
}

// Stage the preserve shelf: the named kinds jarred, `jars` made in all.
function setPreserves(world, kinds, jars) {
  world.preservesKinds = {};
  for (const k of kinds) world.preservesKinds[k] = true;
  world.stats.preservesMade = jars;
}

// Stage the 24-order book: the first `doneCount` orders delivered, the
// next four pinned on the board with the given faces.
function setBook(world, doneCount, board) {
  world.orderBook.forEach((o, i) => { o.done = i < doneCount; });
  board.forEach((o, k) => Object.assign(world.orderBook[doneCount + k], o, { done: false }));
  world.orders = world.orderBook.slice(doneCount, doneCount + board.length);
}

function setQuest(world, id, progress, done) {
  const q = world.quests.find((qq) => qq.id === id);
  if (q) {
    q.progress = progress;
    q.done = !!done;
  }
}

function settle(world, seconds = 0.6) {
  const steps = Math.round(seconds * 60);
  for (let s = 0; s < steps; s++) step(world, 1 / 60, {});
}

function richSummerGarden(seed) {
  const world = createWorld(seed);
  world.day = 12; // Summer, day 5 — Midsummer Fair day
  world.dayTime = 55;
  world.weather = 'rain';
  world.forecast = 'storm';
  world.forecast2 = 'heat';
  world.coins = 164;
  world.rep = 9;
  world.stamina = 17;
  // No scarecrow yet: the net on bed 0 is this garden's crow defence,
  // which is why a crow can be perched on bed 4.
  world.upgrades = { bigcan: true, hive: true };
  spawnBees(world);
  world.canCharges = 9;
  world.seeds = { pippea: 3, sunberry: 5, emberpepper: 2, starroot: 1, honeygourd: 0, frostmint: 2, dewmelon: 2, nightberry: 1, cloudkale: 3, goldcorn: 2, sunpea: 2, emberberry: 1, dewpea: 1, kalpea: 2 };
  world.basket = { sunberry: [3, 2], pippea: [3], goldcorn: [2] };
  world.discovered = { sunpea: true, emberberry: true, dewpea: true, kalpea: true };
  setBook(world, 9, [
    { crop: 'emberpepper', qty: 3, reward: 98, rep: 2, name: 'Mabel' },
    { crop: 'sunberry', qty: 2, reward: 46, rep: 2, name: 'Priya' },
    { crop: 'pippea', qty: 4, reward: 56, rep: 2, name: 'June' },
    { crop: 'goldcorn', qty: 2, reward: 82, rep: 2, name: 'Felix' },
  ]);
  world.event = 'pollen';
  setQuest(world, 'sq1', 3, true);
  setQuest(world, 'sq2', 1, true);
  setQuest(world, 'sq3', 2, true);
  setQuest(world, 'sq13', 2, true);
  setQuest(world, 'sq17', 2, true);
  setQuest(world, 'sq4', 3, false);
  setQuest(world, 'sq5', 1, true);
  setQuest(world, 'sq6', 210, false);
  setQuest(world, 'sq14', 2, false);
  setQuest(world, 'sq18', 1, false);
  world.contract = { hybrid: 'emberberry', parents: ['sunberry', 'emberpepper'], reward: 62, rep: 2, done: false, day: 12 };
  world.stats = { earned: 486, harvested: 31, ordersDone: 9, crosses: 5, contracts: 2, pestsShooed: 5, questsDone: 6, eventsSeen: 3, pestsHandled: { aphid: 5, mite: 2, snail: 1, mole: 1, crow: 1, blight: 2 }, preservesMade: 14, fairsEntered: 4, ribbons: 3, fairPoints: 520, rotations: 23 };
  setPreserves(world, ['pippea', 'sunberry', 'dewmelon', 'cloudkale', 'emberpepper', 'sunpea', 'goldcorn'], 14);
  world.journal = ['Bed 3 · Pippea ★★★ → next crop +15%', 'Bed 7 · Sunberry ★★ → next crop +15%', 'Bed 12 · Dewmelon ★★★ → next crop +15%'];
  world.log = ['Bees crossed Sunberry × Emberpepper → Emberberry!', 'Harvested Sunberry (★★★). +1 Emberberry seed!'];

  // Row 0: ripe + blooming summer crops with a live contract cross in
  // progress; bed 0 is netted against crows, bed 5 wears a salt ring,
  // mulch and a rotation tag on rested soil.
  plant(world, 0, 'sunberry', 1, 0.85, { crossedWith: 'emberberry', netted: true });
  plant(world, 1, 'emberpepper', 0.78, 0.8);
  plant(world, 2, 'sunberry', 0.72, 0.75);
  plant(world, 3, 'emberpepper', 0.5, 0.7, { lastCrop: 'pippea', rot: true });
  plant(world, 4, 'pippea', 1, 0.6);
  plant(world, 5, 'goldcorn', 0.3, 0.9, { salt: true, mulch: true, lastCrop: 'sunberry', rot: true });
  // Row 1: all five growth stages, plus a mole in the seed bed, an
  // aphid beetle on the ripe Sunberry and a snail on the sprout.
  plant(world, 6, 'pippea', 0.08, 0.85, { pest: 'mole' });
  plant(world, 7, 'cloudkale', 0.45, 0.8, { lastCrop: 'dewmelon', rot: true });
  plant(world, 8, 'emberpepper', 0.8, 0.85);
  plant(world, 9, 'sunberry', 1, 0.7, { pest: 'aphid' });
  plant(world, 10, 'emberberry', 0.85, 0.85, { composted: true });
  plant(world, 11, 'pippea', 0.28, 0.35, { pest: 'snail' });
  // Row 2: autumn bets planted early (one on tired soil), thrip mites
  // on the Sunpea, and the bed being watered.
  plant(world, 12, 'starroot', 0.5, 0.8, { lamp: true });
  plant(world, 13, 'honeygourd', 0.3, 0.75, { lastCrop: 'honeygourd', tired: true });
  plant(world, 14, 'sunberry', 0.9, 0.3);
  plant(world, 15, 'emberpepper', 0.55, 0.85, { pest: 'blight' });
  plant(world, 16, 'sunpea', 0.8, 0.8, { pest: 'mite' });
  world.beds[17].state = 'tilled';
  world.beds[17].moisture = 0.5;
  world.beds[17].lastCrop = 'pippea';
  // Row 3: mixed late beds; bed 20 is ripe at three stars — fair-ready.
  plant(world, 18, 'frostmint', 0.35, 0.7, { lastCrop: 'sunberry', rot: true });
  plant(world, 19, 'nightberry', 0.12, 0.85);
  plant(world, 20, 'emberpepper', 1, 0.65);
  plant(world, 21, 'kalpea', 0.55, 0.8, { lastCrop: 'cloudkale', rot: true });
  world.beds[22].state = 'tilled';
  world.beds[22].moisture = 0.45;
  // bed 23 stays grass.

  settle(world, 0.4);

  // Force a bee mid-cross between beds 1 and 2 (Emberpepper x Sunberry).
  const bee = world.bees[0];
  bee.pair = [1, 2, 'emberberry'];
  bee.progress = 1.05; // of 1.5s with hive + Pollen Drift = 70%
  bee.leg = 1;
  const c1 = bedCenter(1);
  bee.x = c1.x + 52;
  bee.y = c1.y - 18;
  bee.pollen = true;
  for (let bi = 1; bi < world.bees.length; bi++) {
    world.bees[bi].pair = null;
    world.bees[bi].progress = 0;
    world.bees[bi].pollen = false;
  }
  const bee2 = world.bees[1];
  bee2.x = 640;
  bee2.y = 300;
  bee2.tx = 700;
  bee2.ty = 280;
  world.bees[2].x = 180;
  world.bees[2].y = 540;
  world.bees[3].x = 858;
  world.bees[3].y = 300;

  // Gardener caught mid-water on bed 14 (thirsty Sunberry), standing
  // left of the bed so the big can and its spray arc land on the crop
  // without covering any bed label.
  const c14 = bedCenter(14);
  world.gardener.x = c14.x - 72;
  world.gardener.y = c14.y + 62;
  world.gardener.tool = 'can';
  world.gardener.seed = 'sunberry';
  world.gardener.facing = 1;
  world.gardener.actionTimer = 0.4;
  world.gardener.actionBed = 14;
  world.beds[14].waterFx = 0.8;
  world.beds[14].moisture = 0.62;

  // A crow perched on the ripe Pippea (bed 4), steal timer running —
  // the fifth pest, caught in the act. Perched at the bed's right
  // frame so its pill clears the title strip and every bed label.
  world.crow = { bed: 4, x: 676, y: 176, tx: 676, ty: 176, timer: 17, perched: true, wobble: 1.1 };
  return world;
}

export function buildShot(name, seed) {
  if (name === 'cover') {
    return { world: richSummerGarden(seed), screen: 'play' };
  }
  if (name === 'title') {
    const world = richSummerGarden(seed);
    // No watering spray under the title card — keep the banner clean.
    world.beds[14].waterFx = 0;
    world.gardener.actionTimer = 0;
    return { world, screen: 'title' };
  }
  if (name === 'help') {
    return { world: richSummerGarden(seed), screen: 'help' };
  }
  if (name === 'breeding') {
    // Autumn: a different season, a different cross — Goldcorn × Honeygourd
    // becoming Goldgourd, today's contract at 85%, ledger at 6 of 10,
    // Harvest Fair judging at dusk.
    const world = createWorld(seed);
    world.day = 17; // Autumn, day 3 — Harvest Fair day
    world.dayTime = 60;
    world.weather = 'sun';
    world.forecast = 'storm';
    world.forecast2 = 'frost';
    world.coins = 342;
    world.rep = 15;
    world.stamina = 15;
    world.upgrades = { bigcan: true, hive: true, scarecrow: true, compostbin: true };
    spawnBees(world);
    world.canCharges = 10;
    world.seeds = { pippea: 1, sunberry: 2, emberpepper: 1, starroot: 3, honeygourd: 2, frostmint: 2, dewmelon: 1, nightberry: 2, cloudkale: 2, goldcorn: 3, sunpea: 1, emberberry: 2, mintpea: 1, emberroot: 1, dewpea: 1, kalpea: 1 };
    world.basket = { starroot: [3, 2], honeygourd: [3], goldcorn: [3, 2] };
    world.discovered = { sunpea: true, emberberry: true, mintpea: true, emberroot: true, dewpea: true, kalpea: true };
    setBook(world, 15, [
      { crop: 'starroot', qty: 4, reward: 186, rep: 2, name: 'Felix' },
      { crop: 'honeygourd', qty: 2, reward: 142, rep: 2, name: 'Ana' },
      { crop: 'goldcorn', qty: 3, reward: 120, rep: 2, name: 'Old Tom' },
      { crop: 'nightberry', qty: 3, reward: 118, rep: 2, name: 'June' },
    ]);
    world.event = 'market';
    setQuest(world, 'sq1', 3, true);
    setQuest(world, 'sq2', 1, true);
    setQuest(world, 'sq3', 2, true);
    setQuest(world, 'sq13', 2, true);
    setQuest(world, 'sq17', 2, true);
    setQuest(world, 'sq4', 4, true);
    setQuest(world, 'sq5', 1, true);
    setQuest(world, 'sq6', 350, true);
    setQuest(world, 'sq14', 3, true);
    setQuest(world, 'sq18', 2, true);
    setQuest(world, 'sq7', 2, false);
    setQuest(world, 'sq9', 4, false);
    setQuest(world, 'sq15', 1, true);
    setQuest(world, 'sq19', 2, false);
    world.contract = { hybrid: 'goldgourd', parents: ['goldcorn', 'honeygourd'], reward: 96, rep: 2, done: false, day: 17 };
    world.stats = { earned: 1680, harvested: 64, ordersDone: 15, crosses: 9, contracts: 4, pestsShooed: 9, questsDone: 11, eventsSeen: 6, pestsHandled: { aphid: 9, mite: 4, snail: 3, mole: 2, crow: 3, blight: 3 }, preservesMade: 26, fairsEntered: 6, ribbons: 5, fairPoints: 780, rotations: 88 };
    setPreserves(world, ['pippea', 'sunberry', 'dewmelon', 'cloudkale', 'emberpepper', 'sunpea', 'goldcorn', 'starroot', 'honeygourd'], 26);
    world.journal = ['Bed 5 · Goldcorn ★★★ → next crop +15%', 'Bed 14 · Starroot ★★ → next crop +15%', 'Bed 20 · Honeygourd ★★★ → next crop +15%'];
    world.log = ['Bees crossed Pippea × Cloudkale → Kalpea!', 'Cross Contract complete: Mintpea +57 coins!'];
    const autumn = [
      ['starroot', 1], ['honeygourd', 0.85], ['emberroot', 0.75], ['starroot', 0.5], ['honeygourd', 0.3], ['frostmint', 0.45],
      ['emberpepper', 0.55], ['starroot', 0.3], ['goldcorn', 0.8], ['honeygourd', 0.75], ['emberberry', 0.65], ['pippea', 0.5],
      ['honeygourd', 1], ['starroot', 0.65], ['frostmint', 0.7], ['emberroot', 0.45], ['sunberry', 0.3], ['starroot', 0.12],
      ['mintpea', 0.8], ['goldcorn', 0.55], ['kalpea', 0.9], ['emberpepper', 0.28], ['cloudkale', 0.5], ['honeygourd', 0.08],
    ];
    autumn.forEach(([crop, growth], i) => plant(world, i, crop, growth, 0.8, {
      composted: i % 4 === 0,
      pest: i === 13 ? 'snail' : i === 4 ? 'mite' : i === 23 ? 'mole' : i === 10 ? 'blight' : null,
      netted: i === 0,
      salt: i === 12,
      mulch: i === 1,
      lamp: i === 5,
      lastCrop: i === 8 ? 'sunberry' : i === 19 ? 'starroot' : i === 20 ? 'pippea' : null,
      rot: i === 8 || i === 19 || i === 20,
    }));
    world.beds[2].crossedWith = 'emberroot';
    settle(world, 0.4);
    // Contract cross at 85%: Goldcorn (bed 8) × Honeygourd (bed 9).
    const bee = world.bees[0];
    bee.pair = [8, 9, 'goldgourd'];
    bee.progress = 2.55; // of 3s with the hive
    bee.leg = 1;
    const c9 = bedCenter(9);
    bee.x = c9.x - 30;
    bee.y = c9.y - 8;
    bee.pollen = true;
    for (let bi = 1; bi < world.bees.length; bi++) {
      world.bees[bi].pair = null;
      world.bees[bi].progress = 0;
      world.bees[bi].pollen = false;
    }
    world.bees[1].x = 240;
    world.bees[1].y = 210;
    world.bees[2].x = 700;
    world.bees[2].y = 470;
    world.bees[3].x = 520;
    world.bees[3].y = 180;
    // Gardener watering the Honeygourd contract parent (bed 9) so its
    // bloom window stays open while the bee finishes the cross.
    world.gardener.x = c9.x - 76;
    world.gardener.y = c9.y + 78;
    world.gardener.tool = 'can';
    world.gardener.seed = 'emberroot';
    world.gardener.facing = 1;
    world.gardener.actionTimer = 0.4;
    world.gardener.actionBed = 9;
    world.beds[9].waterFx = 0.8;
    return { world, screen: 'play' };
  }
  if (name === 'festival') {
    const world = createWorld(seed);
    world.day = 27;
    world.dayTime = 70;
    world.weather = 'sun';
    world.forecast = 'frost';
    world.forecast2 = 'storm';
    world.coins = 512;
    world.rep = 26;
    world.upgrades = { bigcan: true, hive: true, scarecrow: true, compostbin: true, sprinkler: true, greenhouse: true };
    spawnBees(world);
    world.canCharges = 12;
    world.seeds = { pippea: 2, sunberry: 3, emberpepper: 1, starroot: 2, honeygourd: 1, frostmint: 4, dewmelon: 2, nightberry: 2, cloudkale: 2, goldcorn: 2, sunpea: 1, emberberry: 2, mintpea: 1, emberroot: 1, stargourd: 1, frostgourd: 1, dewpea: 1, nightmint: 1, kalpea: 1, goldgourd: 1 };
    world.basket = { honeygourd: [3, 3], starroot: [3], stargourd: [3] };
    world.discovered = { sunpea: true, emberberry: true, mintpea: true, emberroot: true, stargourd: true, frostgourd: true, dewpea: true, nightmint: true, kalpea: true, goldgourd: true };
    setBook(world, 24, []);
    world.orders = [
      { crop: 'honeygourd', qty: 2, reward: 142, rep: 2, name: 'Ana' },
      { crop: 'frostmint', qty: 3, reward: 76, rep: 2, name: 'June' },
      { crop: 'starroot', qty: 2, reward: 96, rep: 2, name: 'Felix' },
      { crop: 'nightmint', qty: 2, reward: 158, rep: 2, name: 'Priya' },
    ];
    for (const q of world.quests) {
      if (q.id === 'sq20') { q.progress = 1; q.done = false; } else { q.progress = q.target; q.done = true; }
    }
    world.stats = { earned: 4300, harvested: 150, ordersDone: 24, crosses: 22, contracts: 11, pestsShooed: 14, questsDone: 19, eventsSeen: 11, bookBonusPaid: true, pestsHandled: { aphid: 14, mite: 8, snail: 6, mole: 4, crow: 7, blight: 5 }, preservesMade: 38, fairsEntered: 11, ribbons: 11, fairPoints: 1560, rotations: 160 };
    setPreserves(world, ['pippea', 'sunberry', 'emberpepper', 'starroot', 'honeygourd', 'frostmint', 'dewmelon', 'nightberry', 'cloudkale', 'goldcorn', 'sunpea', 'stargourd'], 38);
    world.journal = ['Bed 9 · Goldgourd ★★★ → next crop +15%', 'Bed 15 · Frostmint ★★★ → next crop +15%', 'Bed 21 · Kalpea ★★ → next crop +15%'];
    const autumnBeds = [
      ['honeygourd', 1], ['starroot', 1], ['stargourd', 0.9], ['emberroot', 0.8], ['starroot', 0.65], ['honeygourd', 0.7],
      ['nightberry', 0.6], ['emberpepper', 0.85], ['goldgourd', 1], ['honeygourd', 0.5], ['mintpea', 0.75], ['sunberry', 0.4],
      ['starroot', 0.3], ['stargourd', 1], ['emberroot', 0.55], ['frostmint', 0.9], ['goldcorn', 0.85], ['starroot', 0.45],
      ['dewpea', 0.5], ['nightmint', 0.35], ['kalpea', 1], ['starroot', 0.7], ['cloudkale', 0.6], ['honeygourd', 0.3],
    ];
    autumnBeds.forEach(([crop, growth], i) => plant(world, i, crop, growth, 0.8, {
      composted: i % 3 === 0,
      lastCrop: i === 8 ? 'honeygourd' : i === 20 ? 'pippea' : null,
      rot: i === 8 || i === 20,
    }));
    settle(world, 0.4);
    const c = bedCenter(9);
    world.gardener.x = c.x;
    world.gardener.y = c.y + 56;
    world.gardener.tool = 'harvest';
    world.gardener.seed = 'stargourd';
    // End the year: sleep through day 28 into the festival. Bees rest —
    // no cross pills compete with the festival card.
    world.day = 28;
    step(world, 1 / 60, { sleep: true });
    for (const bee of world.bees) { bee.pair = null; bee.pollen = false; bee.progress = 0; }
    return { world, screen: 'festival' };
  }
  // Fallback: a fresh garden after a few honest actions.
  const world = createWorld(seed);
  world.gardener.tool = 'hoe';
  applyTool(world, 7, 'hoe');
  applyTool(world, 8, 'hoe');
  world.gardener.seed = 'pippea';
  applyTool(world, 7, 'seeds');
  applyTool(world, 7, 'can');
  settle(world, 1);
  return { world, screen: 'play' };
}
