// Weather: each day rolls sun, rain, drought or frost from seasonal odds, and
// tomorrow's forecast is shown so planting choices can plan ahead. Rain waters
// every bed, drought drains soil faster, frost bites unprotected crops.

export const WEATHER = {
  sun: { name: 'Sunny', icon: '☀️', moistureDelta: -0.06, growthFactor: 1.1 },
  rain: { name: 'Rain', icon: '🌧️', moistureDelta: 0.5, growthFactor: 1.05 },
  drought: { name: 'Dry spell', icon: '🏜️', moistureDelta: -0.22, growthFactor: 0.8 },
  frost: { name: 'Frost', icon: '🌨️', moistureDelta: -0.02, growthFactor: 0.5 },
};

const SEASON_ODDS = {
  Spring: [['sun', 0.5], ['rain', 0.35], ['drought', 0.1], ['frost', 0.05]],
  Summer: [['sun', 0.6], ['rain', 0.15], ['drought', 0.25], ['frost', 0]],
  Autumn: [['sun', 0.4], ['rain', 0.35], ['drought', 0.1], ['frost', 0.15]],
  Winter: [['sun', 0.3], ['rain', 0.2], ['drought', 0.05], ['frost', 0.45]],
};

/** Roll one day's weather for a season using the seeded rng function. */
export function rollWeather(seasonName, rng) {
  const odds = SEASON_ODDS[seasonName] ?? SEASON_ODDS.Spring;
  let roll = rng();
  for (const [kind, weight] of odds) {
    roll -= weight;
    if (roll <= 0) return kind;
  }
  return 'sun';
}

/** Apply a day of weather to every bed's soil moisture (0..1). */
export function applyWeatherToBeds(beds, weatherKind) {
  const delta = WEATHER[weatherKind].moistureDelta;
  for (const bed of beds) {
    bed.moisture = Math.max(0, Math.min(1, bed.moisture + delta));
  }
}
