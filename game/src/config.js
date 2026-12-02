// BEESONG HOLLOW — shared constants: canvas size, field layout, palette,
// season/weather tables and every gameplay tunable in one place.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The field: a 6 x 4 grid of raised beds on the left of the screen.
export const COLS = 6;
export const ROWS = 4;
export const FIELD_X = 26;
export const FIELD_Y = 138;
export const BED_W = 124;
export const BED_H = 98;
export const BED_GAP_X = 12;
export const BED_GAP_Y = 12;

export function bedRect(i) {
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  return {
    x: FIELD_X + col * (BED_W + BED_GAP_X),
    y: FIELD_Y + row * (BED_H + BED_GAP_Y),
    w: BED_W,
    h: BED_H,
    col,
    row,
  };
}

export function bedCenter(i) {
  const r = bedRect(i);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

// Right-hand panel geometry.
export const PANEL_X = 896;
export const PANEL_W = 358;

// The well (can refill) and the market stall sit below the field.
export const WELL = { x: 90, y: 622 };
export const STALL = { x: 786, y: 622 };

export const SEASONS = [
  { id: 'spring', name: 'Spring', tint: '#7ec850', deep: '#4d8f33', sky: '#bfe8ff' },
  { id: 'summer', name: 'Summer', tint: '#58b368', deep: '#2f7d3c', sky: '#aee3ff' },
  { id: 'autumn', name: 'Autumn', tint: '#c98f3d', deep: '#8f5f1e', sky: '#ffd9a8' },
  { id: 'winter', name: 'Winter', tint: '#b9cdd6', deep: '#7d97a5', sky: '#dfeef7' },
];
export const DAYS_PER_SEASON = 7;
export const YEAR_DAYS = DAYS_PER_SEASON * 4;

export const WEATHERS = {
  sun: { id: 'sun', name: 'Sunny', icon: 'sun' },
  rain: { id: 'rain', name: 'Rain', icon: 'rain' },
  drought: { id: 'drought', name: 'Dry spell', icon: 'dry' },
  frost: { id: 'frost', name: 'Frost', icon: 'frost' },
  storm: { id: 'storm', name: 'Storm', icon: 'storm' },
  heat: { id: 'heat', name: 'Heatwave', icon: 'heat' },
};

// Seasonal weather odds: [sun, rain, drought, frost, storm, heat].
// Storms soak every bed twice as fast as rain (but stir up snails and
// blight); heatwaves dry the soil fast yet push summer crops +20%.
export const WEATHER_ODDS = {
  spring: [0.42, 0.3, 0.06, 0.0, 0.14, 0.08],
  summer: [0.45, 0.14, 0.2, 0.0, 0.06, 0.15],
  autumn: [0.4, 0.26, 0.07, 0.08, 0.14, 0.05],
  winter: [0.28, 0.12, 0.03, 0.48, 0.07, 0.02],
};

// Twelve tools. `short` is the bottom-bar label; keys run 1-9, 0, Z, X.
export const TOOLS = [
  { id: 'hoe', name: 'Hoe', short: 'Hoe', key: '1', hint: 'Till grass; flatten molehills' },
  { id: 'seeds', name: 'Seeds', short: 'Seed', key: '2', hint: 'Sow the picked seed' },
  { id: 'can', name: 'Watering Can', short: 'Can', key: '3', hint: 'Water a bed (refill at the well)' },
  { id: 'compost', name: 'Compost', short: 'Feed', key: '4', hint: 'Feed a crop for quality' },
  { id: 'harvest', name: 'Harvest', short: 'Pick', key: '5', hint: 'Pick a ripe crop' },
  { id: 'shoo', name: 'Shoo', short: 'Shoo', key: '6', hint: 'Flick aphid beetles away' },
  { id: 'spray', name: 'Spray', short: 'Spray', key: '7', hint: 'Neem spray clears thrip mites' },
  { id: 'salt', name: 'Salt', short: 'Salt', key: '8', hint: 'Salt ring stops snails for 2 days' },
  { id: 'net', name: 'Net', short: 'Net', key: '9', hint: 'Net a bed so crows cannot steal it' },
  { id: 'prune', name: 'Prune', short: 'Prune', key: '0', hint: 'Prune rust-blighted leaves (costs a little growth)' },
  { id: 'mulch', name: 'Mulch', short: 'Mulch', key: 'z', hint: 'Mulch holds soil water for 3 days' },
  { id: 'lamp', name: 'Lamp', short: 'Lamp', key: 'x', hint: 'Lamp gives winter light and frost guard for 3 days' },
];

// Six pest kinds, each with its own counter-tool. The wrong tool never
// clears a pest — the game names the right one instead.
export const PESTS = {
  aphid: { id: 'aphid', name: 'Aphid Beetle', tool: 'shoo', toolName: 'Shoo (6)', blurb: 'Drains crop quality. Flick it away.' },
  mite: { id: 'mite', name: 'Thrip Mites', tool: 'spray', toolName: 'Spray (7)', blurb: 'Spread to neighbouring beds. Neem spray stops them.' },
  snail: { id: 'snail', name: 'Snail', tool: 'salt', toolName: 'Salt (8)', blurb: 'Slows growth to a crawl. A salt ring stops it.' },
  mole: { id: 'mole', name: 'Mole', tool: 'hoe', toolName: 'Hoe (1)', blurb: 'Digs up young roots. Flatten the mound with the hoe.' },
  crow: { id: 'crow', name: 'Crow', tool: 'net', toolName: 'Net (9)', blurb: 'Steals ripe crops. Net the bed or build a scarecrow.' },
  blight: { id: 'blight', name: 'Rust Blight', tool: 'prune', toolName: 'Prune (0)', blurb: 'Orange rust halves growth. Prune the sick leaves.' },
};
export const PEST_IDS = ['aphid', 'mite', 'snail', 'mole', 'crow', 'blight'];

// Twenty season quests — five per season — tracked on the quest board.
// kind: harvest (crops list) | breed (hybrid discovered) | orders |
// earn (coins earned in the season) | stars (3-star harvests in season) |
// preserve (jars made in the season) | fair (fairs entered in the season).
export const QUESTS = [
  { id: 'sq1', season: 'spring', kind: 'harvest', crops: ['pippea'], target: 3, reward: 40, rep: 2, text: 'Harvest 3 Pippea' },
  { id: 'sq2', season: 'spring', kind: 'breed', hybrid: 'sunpea', target: 1, reward: 60, rep: 2, text: 'Breed Sunpea' },
  { id: 'sq3', season: 'spring', kind: 'orders', target: 2, reward: 50, rep: 2, text: 'Deliver 2 market orders' },
  { id: 'sq4', season: 'summer', kind: 'harvest', crops: ['sunberry'], target: 4, reward: 50, rep: 2, text: 'Harvest 4 Sunberry' },
  { id: 'sq5', season: 'summer', kind: 'breed', hybrid: 'emberberry', target: 1, reward: 70, rep: 2, text: 'Breed Emberberry' },
  { id: 'sq6', season: 'summer', kind: 'earn', target: 350, reward: 60, rep: 2, text: 'Earn 350 coins this season' },
  { id: 'sq7', season: 'autumn', kind: 'harvest', crops: ['honeygourd'], target: 3, reward: 70, rep: 2, text: 'Harvest 3 Honeygourd' },
  { id: 'sq8', season: 'autumn', kind: 'breed', hybrid: 'stargourd', target: 1, reward: 90, rep: 2, text: 'Breed Stargourd' },
  { id: 'sq9', season: 'autumn', kind: 'stars', target: 5, reward: 70, rep: 2, text: 'Harvest 5 three-star crops' },
  { id: 'sq10', season: 'winter', kind: 'harvest', crops: ['frostmint', 'mintpea', 'frostgourd'], target: 3, reward: 70, rep: 2, text: 'Harvest 3 frost crops' },
  { id: 'sq11', season: 'winter', kind: 'breed', hybrid: 'frostgourd', target: 1, reward: 90, rep: 2, text: 'Breed Frostgourd' },
  { id: 'sq12', season: 'winter', kind: 'orders', target: 2, reward: 60, rep: 2, text: 'Deliver 2 market orders' },
  { id: 'sq13', season: 'spring', kind: 'harvest', crops: ['dewmelon'], target: 2, reward: 50, rep: 2, text: 'Harvest 2 Dewmelon' },
  { id: 'sq14', season: 'summer', kind: 'orders', target: 3, reward: 60, rep: 2, text: 'Deliver 3 market orders' },
  { id: 'sq15', season: 'autumn', kind: 'breed', hybrid: 'emberroot', target: 1, reward: 80, rep: 2, text: 'Breed Emberroot' },
  { id: 'sq16', season: 'winter', kind: 'harvest', crops: ['nightberry', 'nightmint'], target: 2, reward: 70, rep: 2, text: 'Harvest 2 night crops' },
  { id: 'sq17', season: 'spring', kind: 'harvest', crops: ['cloudkale'], target: 2, reward: 50, rep: 2, text: 'Harvest 2 Cloudkale' },
  { id: 'sq18', season: 'summer', kind: 'fair', target: 2, reward: 70, rep: 2, text: 'Enter 2 village fairs' },
  { id: 'sq19', season: 'autumn', kind: 'preserve', target: 3, reward: 80, rep: 2, text: 'Jar 3 preserves' },
  { id: 'sq20', season: 'winter', kind: 'preserve', target: 2, reward: 70, rep: 2, text: 'Jar 2 preserves' },
];

// Twelve preserves: jar two basket crops of one kind into a shelf jar
// worth 25% more than selling them raw, plus festival points. The shelf
// tracks which of the twelve kinds have ever been made.
export const PRESERVES = [
  { crop: 'pippea', name: 'Pippea Pickle' },
  { crop: 'sunberry', name: 'Sunberry Jam' },
  { crop: 'emberpepper', name: 'Ember Relish' },
  { crop: 'starroot', name: 'Starroot Preserve' },
  { crop: 'honeygourd', name: 'Honeygourd Butter' },
  { crop: 'frostmint', name: 'Frostmint Jelly' },
  { crop: 'dewmelon', name: 'Dewmelon Jam' },
  { crop: 'nightberry', name: 'Nightberry Jam' },
  { crop: 'cloudkale', name: 'Kale Kraut' },
  { crop: 'goldcorn', name: 'Goldcorn Relish' },
  { crop: 'sunpea', name: 'Sunpea Pickle' },
  { crop: 'stargourd', name: 'Stargourd Jam' },
];
export const PRESERVE_CROPS = PRESERVES.map((p) => p.crop);

// Twelve village fairs across the 28-day year (starred on the calendar).
// At dusk on a fair day the hollow judges your best crop — the finest
// basket item, else the ripest bed — and pays coins, reputation and
// festival points; a 2-star or better entry wins a ribbon.
export const FAIRS = [
  { day: 3, name: 'Sprout Fair' },
  { day: 5, name: 'Blossom Fair' },
  { day: 8, name: 'Berry Fair' },
  { day: 10, name: 'Sun Fair' },
  { day: 12, name: 'Midsummer Fair' },
  { day: 15, name: 'Pollen Fair' },
  { day: 17, name: 'Harvest Fair' },
  { day: 19, name: 'Orchard Fair' },
  { day: 21, name: 'Ember Fair' },
  { day: 24, name: 'Frost Fair' },
  { day: 26, name: 'Lantern Fair' },
  { day: 28, name: 'Grand Festival Fair' },
];
export function fairOfDay(day) {
  return FAIRS.find((f) => f.day === day) || null;
}
export function nextFair(day) {
  return FAIRS.find((f) => f.day >= day) || null;
}

// Hollow events: a twist rolled each morning alongside the weather.
export const EVENTS = {
  none: { id: 'none', name: 'A quiet day', blurb: 'No hollow event today.' },
  pollen: { id: 'pollen', name: 'Pollen Drift', blurb: 'Bees cross twice as fast today.' },
  market: { id: 'market', name: 'Market Day', blurb: 'Market orders pay +50% today.' },
  swarm: { id: 'swarm', name: 'Pest Swarm', blurb: 'Pests arrive three times as often today.' },
};

export const UPGRADES = [
  { id: 'bigcan', name: 'Grand Can', cost: 60, blurb: '12 charges, splashes neighbours' },
  { id: 'hive', name: 'Bee Hive', cost: 80, blurb: '4 bees: crosses happen twice as fast' },
  { id: 'scarecrow', name: 'Scarecrow', cost: 70, blurb: 'Crows never steal at night' },
  { id: 'compostbin', name: 'Compost Bin', cost: 50, blurb: 'Compost is free and stronger' },
  { id: 'sprinkler', name: 'Sprinkler Line', cost: 120, blurb: 'Every bed watered each morning' },
  { id: 'greenhouse', name: 'Glass Greenhouse', cost: 160, blurb: 'Frost-proof; winter grows at 80%' },
];

export const TUNING = {
  dayLength: 150, // seconds of daylight per day
  staminaPerDay: 26,
  canCapacity: 6,
  bigCanCapacity: 12,
  waterAmount: 0.65,
  neighbourSplash: 0.3,
  moistureDecay: 0.009, // per second at 1x weather
  droughtDecayMul: 2.1,
  rainMoisturePerSec: 0.02,
  stormMoisturePerSec: 0.042, // storms soak beds twice as fast as rain
  stormDecayMul: 0.2,
  heatDecayMul: 1.7, // heatwaves dry soil fast…
  heatSummerMul: 1.2, // …but push summer crops 20% faster
  preserveValueMul: 1.25, // a jar pays 25% over the two raw crops
  preserveFestival: 15, // festival points per jar made
  preserveKindFestival: 30, // festival points per distinct preserve kind
  fairFestivalPerStar: 35, // festival points per star of the judged crop
  fairGoldBonus: 40, // extra festival points for a 3-star fair entry
  rotationMul: 1.15, // beds remember: a new crop after a different one
  tiredMul: 0.9, // …and sulk when the same crop follows itself
  dryThreshold: 0.15, // below this a crop wilts and stops growing
  seasonFavouredMul: 1.6,
  seasonOffMul: 0.55,
  winterMul: 0.3,
  greenhouseWinterMul: 0.8,
  synergyMul: 1.25, // adjacent different crops
  compostMul: 1.35,
  compostCost: 4,
  pestChancePerSec: 0.004,
  pestDrainPerSec: 0.006,
  miteSpreadSeconds: 18, // untreated mites hop to a neighbour this often
  sprayCost: 3,
  saltCost: 2,
  saltRingDays: 2, // a salt ring keeps snails off a bed this long
  netCost: 5,
  crowChancePerSec: 0.006, // a crow spots an un-netted ripe bed
  crowStealSeconds: 25, // perched this long, it steals the crop
  questFestivalBonus: 90, // festival points per completed season quest
  orderFestivalBonus: 10, // festival points per delivered market order
  bookCompleteBonus: 200, // coins for delivering all 24 order-book orders
  mulchCost: 3,
  mulchDays: 3, // mulch keeps soil moisture this long
  mulchDecayMul: 0.45, // moisture decay while mulched
  lampCost: 6,
  lampDays: 3, // a lamp lights one bed this long
  lampWinterMul: 0.85, // winter growth under a lamp (frost-proof too)
  pruneGrowthCost: 0.06, // growth trimmed away with blighted leaves
  beeCrossSeconds: 6, // bee must shuttle this long to cross a pair
  gardenerSpeed: 260, // px per second
  startCoins: 40,
  starMul: [1, 1.5, 2.2],
};

export const PALETTE = {
  ink: '#22331f',
  paper: '#fff8e7',
  panel: '#fdf3d8',
  panelEdge: '#c9a86a',
  soilDry: '#b98a5a',
  soilWet: '#6e4a2c',
  soilTilled: '#8a5f38',
  grassEdge: '#3c6e2e',
  gold: '#f2b33d',
  heart: '#e5534b',
  water: '#4db2e8',
  beeBody: '#f7c948',
};
