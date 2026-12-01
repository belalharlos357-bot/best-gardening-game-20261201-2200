// The year wheel: four seasons of seven days each, 28 days a year. The season
// drives growth speed, crop availability, weather odds and the garden's light.

export const DAYS_PER_SEASON = 7;
export const DAYS_PER_YEAR = DAYS_PER_SEASON * 4;

export const SEASONS = [
  { name: 'Spring', icon: '🌸', sky: ['#bfe8ff', '#eafbe7'], grass: '#7ec850', soil: '#8a5a33', accent: '#ff9ecb' },
  { name: 'Summer', icon: '☀️', sky: ['#8fd4ff', '#fff3c4'], grass: '#5fb83e', soil: '#7c4f2a', accent: '#ffd94d' },
  { name: 'Autumn', icon: '🍂', sky: ['#ffd9a0', '#ffe9c9'], grass: '#a8a04a', soil: '#6e4525', accent: '#ff9a3d' },
  { name: 'Winter', icon: '❄️', sky: ['#c9dcff', '#eef4ff'], grass: '#cfe3d8', soil: '#5d4630', accent: '#9fd0ff' },
];

/** Season record for an absolute day number (day 1 is the first spring day). */
export function seasonOfDay(day) {
  const index = Math.floor(((day - 1) % DAYS_PER_YEAR) / DAYS_PER_SEASON);
  return SEASONS[index];
}

/** Day within its season, 1..7. */
export function dayOfSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** Year number, starting at 1. */
export function yearOfDay(day) {
  return Math.floor((day - 1) / DAYS_PER_YEAR) + 1;
}

/** True on the last day of winter, when the year-end festival is scored. */
export function isFestivalDay(day) {
  return day % DAYS_PER_YEAR === 0;
}

/** The festival score: coins banked, reputation earned, crops harvested. */
export function festivalScore(state) {
  return state.coins + state.reputation * 12 + state.totalHarvested * 2;
}

/** A friendly rank for a festival score. */
export function festivalRank(score) {
  if (score >= 900) return 'Grand Gardener of the Terraces';
  if (score >= 600) return 'Master of Moonpetal';
  if (score >= 380) return 'Terrace Keeper';
  if (score >= 200) return 'Green Thumb';
  return 'Sprout Tender';
}
