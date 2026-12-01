// The crop catalogue: six original Moonpetal crops, each with its own growth
// schedule, favoured seasons, seed cost and market price. A crop grows through
// four visible stages: seed, sprout, growing plant, ripe harvest.

export const STAGE_SEED = 0;
export const STAGE_SPROUT = 1;
export const STAGE_GROWING = 2;
export const STAGE_RIPE = 3;

export const CROPS = [
  {
    id: 'cloudpea', name: 'Cloudpea', glyph: 'pea',
    daysToRipe: 2, seedCost: 4, price: 9,
    seasons: ['Spring', 'Autumn'], hue: '#7ec850', fruit: '#a8e063',
    blurb: 'Fast and forgiving. A spring favourite.',
  },
  {
    id: 'sunberry', name: 'Sunberry', glyph: 'berry',
    daysToRipe: 3, seedCost: 6, price: 14,
    seasons: ['Spring', 'Summer'], hue: '#e8a13c', fruit: '#ffcf4d',
    blurb: 'Golden berries that love long days.',
  },
  {
    id: 'emberpepper', name: 'Emberpepper', glyph: 'pepper',
    daysToRipe: 4, seedCost: 8, price: 19,
    seasons: ['Summer', 'Autumn'], hue: '#d95f43', fruit: '#ff7a59',
    blurb: 'Warm spice for late-summer stews.',
  },
  {
    id: 'starroot', name: 'Starroot', glyph: 'root',
    daysToRipe: 5, seedCost: 10, price: 25,
    seasons: ['Autumn', 'Winter'], hue: '#8f7fd8', fruit: '#c9b8ff',
    blurb: 'A pale root that sweetens in cold soil.',
  },
  {
    id: 'moonmelon', name: 'Moonmelon', glyph: 'melon',
    daysToRipe: 6, seedCost: 12, price: 33,
    seasons: ['Summer'], hue: '#5fb8a6', fruit: '#9fe8d8',
    blurb: 'Slow, heavy, and worth every day.',
  },
  {
    id: 'honeygourd', name: 'Honeygourd', glyph: 'gourd',
    daysToRipe: 7, seedCost: 14, price: 44,
    seasons: ['Autumn'], hue: '#c98f2e', fruit: '#ffb84d',
    blurb: 'The festival prize. Plant early in autumn.',
  },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((crop) => [crop.id, crop]));

/** The growth stage (0..3) of a crop that has been growing `ageDays`. */
export function stageOf(crop, ageDays) {
  const t = ageDays / crop.daysToRipe;
  if (t >= 1) return STAGE_RIPE;
  if (t >= 0.55) return STAGE_GROWING;
  if (t >= 0.22) return STAGE_SPROUT;
  return STAGE_SEED;
}

/** True when the crop thrives in `seasonName` (grows at full speed). */
export function inSeason(crop, seasonName) {
  return crop.seasons.includes(seasonName);
}

/** Growth speed multiplier for a crop in a season: 1 in season, slower out. */
export function seasonGrowthFactor(crop, seasonName) {
  return inSeason(crop, seasonName) ? 1 : 0.45;
}

/** Star quality 1..3 from care points gathered while growing. */
export function qualityStars(carePoints) {
  if (carePoints >= 6) return 3;
  if (carePoints >= 3) return 2;
  return 1;
}

/** Sale value of one harvested unit at the given star quality. */
export function harvestValue(crop, stars) {
  return Math.round(crop.price * (0.7 + 0.3 * stars));
}
