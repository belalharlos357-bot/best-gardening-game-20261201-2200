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
};

// Seasonal weather odds: [sun, rain, drought, frost].
export const WEATHER_ODDS = {
  spring: [0.5, 0.4, 0.1, 0.0],
  summer: [0.55, 0.2, 0.25, 0.0],
  autumn: [0.45, 0.35, 0.1, 0.1],
  winter: [0.3, 0.15, 0.05, 0.5],
};

export const TOOLS = [
  { id: 'hoe', name: 'Hoe', key: '1', hint: 'Till a grass bed' },
  { id: 'seeds', name: 'Seeds', key: '2', hint: 'Sow the picked seed' },
  { id: 'can', name: 'Watering Can', key: '3', hint: 'Water a bed (refill at the well)' },
  { id: 'compost', name: 'Compost', key: '4', hint: 'Feed a crop for quality' },
  { id: 'harvest', name: 'Harvest', key: '5', hint: 'Pick a ripe crop' },
  { id: 'shoo', name: 'Shoo', key: '6', hint: 'Flick aphid beetles away' },
];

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
