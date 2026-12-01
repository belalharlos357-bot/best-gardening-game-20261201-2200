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
  bed.pest = opts.pest ? { x: bedCenter(i).x + 18, y: bedCenter(i).y - 8, wobble: 1.2 } : null;
  return bed;
}

function settle(world, seconds = 0.6) {
  const steps = Math.round(seconds * 60);
  for (let s = 0; s < steps; s++) step(world, 1 / 60, {});
}

function richSummerGarden(seed) {
  const world = createWorld(seed);
  world.day = 11; // Summer, day 4
  world.dayTime = 55;
  world.weather = 'sun';
  world.forecast = 'rain';
  world.coins = 137;
  world.rep = 6;
  world.stamina = 17;
  world.upgrades = { bigcan: true, hive: true, scarecrow: true };
  spawnBees(world);
  world.canCharges = 9;
  world.seeds = { pippea: 3, sunberry: 5, emberpepper: 2, starroot: 1, honeygourd: 0, frostmint: 2, sunpea: 2, emberberry: 1 };
  world.basket = { sunberry: [3, 2], pippea: [3] };
  world.discovered = { sunpea: true, emberberry: true };
  world.order = { crop: 'emberpepper', qty: 3, reward: 98, rep: 2, name: 'Mabel' };
  world.stats = { earned: 214, harvested: 19, ordersDone: 3, crosses: 4, pestsShooed: 5 };
  world.log = ['Bees crossed Sunberry × Emberpepper → Emberberry!', 'Harvested Sunberry (★★★). +1 Emberberry seed!'];

  // Row 0: ripe + blooming summer crops with a live cross in progress.
  plant(world, 0, 'sunberry', 1, 0.85, { crossedWith: 'emberberry' });
  plant(world, 1, 'emberpepper', 0.82, 0.8);
  plant(world, 2, 'sunberry', 0.7, 0.75);
  plant(world, 3, 'emberpepper', 0.35, 0.7);
  plant(world, 4, 'pippea', 1, 0.6);
  plant(world, 5, 'sunberry', 0.5, 0.9, { composted: true });
  // Row 1: every growth stage on show.
  plant(world, 6, 'pippea', 0.08, 0.85);
  plant(world, 7, 'sunberry', 0.3, 0.8);
  plant(world, 8, 'emberpepper', 0.62, 0.85);
  plant(world, 9, 'sunberry', 1, 0.7, { pest: true });
  plant(world, 10, 'emberberry', 0.66, 0.85, { composted: true });
  plant(world, 11, 'pippea', 0.45, 0.35);
  // Row 2: autumn bets planted early + the bed being watered.
  plant(world, 12, 'starroot', 0.4, 0.8);
  plant(world, 13, 'honeygourd', 0.25, 0.75);
  plant(world, 14, 'sunberry', 0.9, 0.3);
  plant(world, 15, 'emberpepper', 0.55, 0.85);
  plant(world, 16, 'sunpea', 0.75, 0.8);
  world.beds[17].state = 'tilled';
  world.beds[17].moisture = 0.5;
  // Row 3: mixed late beds.
  plant(world, 18, 'frostmint', 0.3, 0.7);
  plant(world, 19, 'sunberry', 0.15, 0.85);
  plant(world, 20, 'emberpepper', 1, 0.65);
  plant(world, 21, 'pippea', 0.6, 0.8);
  world.beds[22].state = 'tilled';
  world.beds[22].moisture = 0.45;
  // bed 23 stays grass.

  settle(world, 0.4);

  // Force a bee mid-cross between beds 1 and 2 (Emberpepper x Sunberry).
  const bee = world.bees[0];
  bee.pair = [1, 2, 'emberberry'];
  bee.progress = 1.8; // of 3s with the hive
  bee.leg = 1;
  const c1 = bedCenter(1);
  bee.x = c1.x + 40;
  bee.y = c1.y - 34;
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
  world.bees[2].x = 300;
  world.bees[2].y = 470;
  world.bees[3].x = 760;
  world.bees[3].y = 180;

  // Gardener caught mid-water on bed 14 (thirsty Sunberry).
  const c14 = bedCenter(14);
  world.gardener.x = c14.x - 6;
  world.gardener.y = c14.y + 56;
  world.gardener.tool = 'can';
  world.gardener.seed = 'sunberry';
  world.gardener.facing = 1;
  world.gardener.actionTimer = 0.4;
  world.gardener.actionBed = 14;
  world.beds[14].waterFx = 0.8;
  world.beds[14].moisture = 0.62;
  return world;
}

export function buildShot(name, seed) {
  if (name === 'cover') {
    return { world: richSummerGarden(seed), screen: 'play' };
  }
  if (name === 'title') {
    return { world: richSummerGarden(seed), screen: 'title' };
  }
  if (name === 'breeding') {
    const world = richSummerGarden(seed);
    world.day = 12;
    world.coins = 164;
    world.discovered = { sunpea: true, emberberry: true, mintpea: true };
    world.seeds.emberberry = 3;
    world.seeds.mintpea = 2;
    world.log = ['Bees crossed Pippea × Frostmint → Mintpea!', 'Harvested Emberpepper (★★★). +2 Emberberry seed!'];
    // A second cross nearly done, gardener watching with the seed pouch.
    const bee = world.bees[0];
    bee.progress = 2.7;
    const c2 = bedCenter(2);
    bee.x = c2.x - 24;
    bee.y = c2.y - 40;
    const c8 = bedCenter(8);
    world.gardener.x = c8.x + 30;
    world.gardener.y = c8.y + 58;
    world.gardener.tool = 'seeds';
    world.gardener.seed = 'emberberry';
    world.gardener.actionTimer = 0;
    world.gardener.actionBed = null;
    world.beds[14].waterFx = 0;
    return { world, screen: 'play', banner: { x: 430, y: 106, text: '✿ NEW CROSS: Emberberry! ✿', color: '#e6dcff' } };
  }
  if (name === 'festival') {
    const world = createWorld(seed);
    world.day = 27;
    world.dayTime = 70;
    world.weather = 'sun';
    world.forecast = 'frost';
    world.coins = 388;
    world.rep = 18;
    world.upgrades = { bigcan: true, hive: true, scarecrow: true, compostbin: true, sprinkler: true, greenhouse: true };
    spawnBees(world);
    world.canCharges = 12;
    world.seeds = { pippea: 2, sunberry: 3, emberpepper: 1, starroot: 2, honeygourd: 1, frostmint: 4, sunpea: 1, emberberry: 2, mintpea: 1, emberroot: 1, stargourd: 1 };
    world.basket = { honeygourd: [3, 3], starroot: [3], stargourd: [3] };
    world.discovered = { sunpea: true, emberberry: true, mintpea: true, emberroot: true, stargourd: true };
    world.stats = { earned: 2418, harvested: 88, ordersDone: 9, crosses: 11, pestsShooed: 14 };
    const autumnBeds = [
      ['honeygourd', 1], ['starroot', 1], ['stargourd', 0.9], ['emberroot', 0.8], ['starroot', 0.65], ['honeygourd', 0.7],
      ['frostmint', 0.6], ['emberpepper', 0.85], ['starroot', 1], ['honeygourd', 0.5], ['mintpea', 0.75], ['sunberry', 0.4],
      ['starroot', 0.3], ['stargourd', 1], ['emberroot', 0.55], ['frostmint', 0.9], ['honeygourd', 0.85], ['starroot', 0.45],
      ['pippea', 0.5], ['frostmint', 0.35], ['emberroot', 1], ['starroot', 0.7], ['mintpea', 0.6], ['honeygourd', 0.3],
    ];
    autumnBeds.forEach(([crop, growth], i) => plant(world, i, crop, growth, 0.8, { composted: i % 3 === 0 }));
    settle(world, 0.4);
    const c = bedCenter(9);
    world.gardener.x = c.x;
    world.gardener.y = c.y + 56;
    world.gardener.tool = 'harvest';
    world.gardener.seed = 'stargourd';
    // End the year: sleep through day 28 into the festival.
    world.day = 28;
    step(world, 1 / 60, { sleep: true });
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
