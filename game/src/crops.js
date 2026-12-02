// The crop catalogue: ten base crops and the ten hybrids bees can
// breed by cross-pollinating two different blooming neighbours — twenty
// crops in all. Every crop has five visible growth stages (seed, sprout,
// bud, bloom, ripe) drawn from its shape and colour family. The bud stage
// is the planning window: it tells the gardener a bloom — and a possible
// bee cross — is one step away.

export const CROPS = {
  pippea: {
    id: 'pippea', name: 'Pippea', season: 'spring', growSeconds: 55,
    seedCost: 3, sell: 7, shape: 'pods',
    leaf: '#4da34d', fruit: '#c8f79a', fruitDark: '#2f7d2f', flower: '#eaffea',
    blurb: 'Quick spring pods. Pays little, pays often.',
  },
  sunberry: {
    id: 'sunberry', name: 'Sunberry', season: 'summer', growSeconds: 75,
    seedCost: 5, sell: 11, shape: 'berries',
    leaf: '#3f9e4d', fruit: '#ffb03a', fruitDark: '#e07f13', flower: '#fff3b0',
    blurb: 'Amber summer berries that love a neighbour.',
  },
  emberpepper: {
    id: 'emberpepper', name: 'Emberpepper', season: 'summer', growSeconds: 95,
    seedCost: 8, sell: 17, shape: 'peppers',
    leaf: '#357a3d', fruit: '#e5534b', fruitDark: '#b02a24', flower: '#ffe3e0',
    blurb: 'Slow, hot, and worth the wait.',
  },
  starroot: {
    id: 'starroot', name: 'Starroot', season: 'autumn', growSeconds: 120,
    seedCost: 12, sell: 25, shape: 'roots',
    leaf: '#5b7d4f', fruit: '#9b7ede', fruitDark: '#6d4fc2', flower: '#e6dcff',
    blurb: 'Violet autumn roots with starry tops.',
  },
  honeygourd: {
    id: 'honeygourd', name: 'Honeygourd', season: 'autumn', growSeconds: 155,
    seedCost: 18, sell: 38, shape: 'gourds',
    leaf: '#6f9e3f', fruit: '#f2b33d', fruitDark: '#c07f14', flower: '#fff7cc',
    blurb: 'A season-long bet in golden rind.',
  },
  frostmint: {
    id: 'frostmint', name: 'Frostmint', season: 'winter', growSeconds: 65,
    seedCost: 6, sell: 13, shape: 'mint',
    leaf: '#57b8a2', fruit: '#b8f1e4', fruitDark: '#3f9e8c', flower: '#eafffb',
    blurb: 'The one crop that laughs at frost.',
  },
  dewmelon: {
    id: 'dewmelon', name: 'Dewmelon', season: 'spring', growSeconds: 90,
    seedCost: 9, sell: 19, shape: 'gourds',
    leaf: '#4d9e6e', fruit: '#7fe0c3', fruitDark: '#2f9e7d', flower: '#eafff5',
    blurb: 'Spring melons beaded with morning dew.',
  },
  nightberry: {
    id: 'nightberry', name: 'Nightberry', season: 'winter', growSeconds: 85,
    seedCost: 10, sell: 21, shape: 'berries',
    leaf: '#4a5d8a', fruit: '#7a6fe0', fruitDark: '#4a3fa0', flower: '#e8e4ff',
    blurb: 'Indigo berries that ripen by moonlight.',
  },
  cloudkale: {
    id: 'cloudkale', name: 'Cloudkale', season: 'spring', growSeconds: 72,
    seedCost: 7, sell: 16, shape: 'mint',
    leaf: '#3e7d5a', fruit: '#a8d8b8', fruitDark: '#2f6e4a', flower: '#eafff0',
    blurb: 'Frilly spring kale that loves a rainy morning.',
  },
  goldcorn: {
    id: 'goldcorn', name: 'Goldcorn', season: 'summer', growSeconds: 100,
    seedCost: 11, sell: 23, shape: 'peppers',
    leaf: '#5a9e3f', fruit: '#f7c948', fruitDark: '#c9920e', flower: '#fff7cc',
    blurb: 'Tall summer corn with ears like ingots.',
  },

  // Hybrids: bred, never bought. Seed comes from harvesting a crossed crop.
  sunpea: {
    id: 'sunpea', name: 'Sunpea', season: 'spring', growSeconds: 55, hybrid: true,
    parents: ['pippea', 'sunberry'], seedCost: 0, sell: 24, shape: 'pods',
    leaf: '#57b84d', fruit: '#ffd23e', fruitDark: '#e0a813', flower: '#fffbe0',
    blurb: 'Pippea speed with a Sunberry glow.',
  },
  emberberry: {
    id: 'emberberry', name: 'Emberberry', season: 'summer', growSeconds: 68, hybrid: true,
    parents: ['sunberry', 'emberpepper'], seedCost: 0, sell: 32, shape: 'berries',
    leaf: '#3f8e4d', fruit: '#ff7a3c', fruitDark: '#c94f16', flower: '#ffe9d6',
    blurb: 'Sweet heat: berries with a pepper kick.',
  },
  mintpea: {
    id: 'mintpea', name: 'Mintpea', season: 'winter', growSeconds: 58, hybrid: true,
    parents: ['pippea', 'frostmint'], seedCost: 0, sell: 27, shape: 'mint',
    leaf: '#4db894', fruit: '#c8f7c5', fruitDark: '#4da34d', flower: '#f2ffea',
    blurb: 'Cool pods that shrug off the cold.',
  },
  emberroot: {
    id: 'emberroot', name: 'Emberroot', season: 'autumn', growSeconds: 105, hybrid: true,
    parents: ['emberpepper', 'starroot'], seedCost: 0, sell: 50, shape: 'roots',
    leaf: '#5b7d4f', fruit: '#d96a4f', fruitDark: '#9b3a24', flower: '#ffe0d6',
    blurb: 'A root that smoulders violet-red.',
  },
  stargourd: {
    id: 'stargourd', name: 'Stargourd', season: 'autumn', growSeconds: 130, hybrid: true,
    parents: ['starroot', 'honeygourd'], seedCost: 0, sell: 72, shape: 'gourds',
    leaf: '#6f9e3f', fruit: '#c9a0f2', fruitDark: '#8a5fc9', flower: '#f3eaff',
    blurb: 'Golden rind dusted with starlight.',
  },
  frostgourd: {
    id: 'frostgourd', name: 'Frostgourd', season: 'winter', growSeconds: 112, hybrid: true,
    parents: ['frostmint', 'honeygourd'], seedCost: 0, sell: 58, shape: 'gourds',
    leaf: '#57a88a', fruit: '#a8e6f0', fruitDark: '#4f9eb8', flower: '#eaffff',
    blurb: 'A gourd that ripens in the snow.',
  },
  dewpea: {
    id: 'dewpea', name: 'Dewpea', season: 'spring', growSeconds: 60, hybrid: true,
    parents: ['pippea', 'dewmelon'], seedCost: 0, sell: 34, shape: 'pods',
    leaf: '#57b88a', fruit: '#a8f0d0', fruitDark: '#3f9e6e', flower: '#f0fff5',
    blurb: 'Dew-bright pods on a pippea vine.',
  },
  nightmint: {
    id: 'nightmint', name: 'Nightmint', season: 'winter', growSeconds: 70, hybrid: true,
    parents: ['nightberry', 'frostmint'], seedCost: 0, sell: 42, shape: 'mint',
    leaf: '#5a7db8', fruit: '#b8c8ff', fruitDark: '#5a6fc9', flower: '#eef2ff',
    blurb: 'Moonlit mint with a berry heart.',
  },
  kalpea: {
    id: 'kalpea', name: 'Kalpea', season: 'spring', growSeconds: 62, hybrid: true,
    parents: ['pippea', 'cloudkale'], seedCost: 0, sell: 36, shape: 'pods',
    leaf: '#4da86e', fruit: '#c8f0a8', fruitDark: '#3f8a4d', flower: '#f2ffea',
    blurb: 'Frilly kale leaves on a pippea vine.',
  },
  goldgourd: {
    id: 'goldgourd', name: 'Goldgourd', season: 'autumn', growSeconds: 122, hybrid: true,
    parents: ['goldcorn', 'honeygourd'], seedCost: 0, sell: 66, shape: 'gourds',
    leaf: '#7da83f', fruit: '#ffd23e', fruitDark: '#c9920e', flower: '#fffbe0',
    blurb: 'A gourd ribbed like an ear of goldcorn.',
  },
};

export const BASE_CROP_IDS = ['pippea', 'sunberry', 'emberpepper', 'starroot', 'honeygourd', 'frostmint', 'dewmelon', 'nightberry', 'cloudkale', 'goldcorn'];
export const HYBRID_IDS = Object.values(CROPS).filter((c) => c.hybrid).map((c) => c.id);

// The hybrid two base crops breed, or null when the pair has no cross.
export function hybridFor(a, b) {
  for (const id of HYBRID_IDS) {
    const p = CROPS[id].parents;
    if ((p[0] === a && p[1] === b) || (p[0] === b && p[1] === a)) return id;
  }
  return null;
}

// Growth stage from 0..1 progress: 0 seed, 1 sprout, 2 bud, 3 bloom, 4 ripe.
// Bees cross neighbours at bloom or ripe (stage >= BLOOM_STAGE); only ripe
// crops can be harvested.
export const BLOOM_STAGE = 3;
export const RIPE_STAGE = 4;

export function stageOf(growth) {
  if (growth >= 1) return RIPE_STAGE;
  if (growth >= 0.62) return BLOOM_STAGE;
  if (growth >= 0.38) return 2;
  if (growth >= 0.16) return 1;
  return 0;
}

export const STAGE_NAMES = ['Seed', 'Sprout', 'Bud', 'Bloom', 'Ripe'];
