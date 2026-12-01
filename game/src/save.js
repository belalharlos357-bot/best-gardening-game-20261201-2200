// Saving: the garden persists in localStorage between visits. Only plain
// data is stored; the seeded rng is rebuilt from a stored counter.

const SAVE_KEY = 'moonpetal-terraces-save-v1';

export function saveGame(state) {
  try {
    const data = {
      day: state.day, coins: state.coins, reputation: state.reputation,
      stamina: state.stamina, beds: state.beds, seeds: state.seeds,
      basket: state.basket, tool: state.tool, selectedSeed: state.selectedSeed,
      weather: state.weather, forecast: state.forecast, upgrades: state.upgrades,
      quest: state.quest, totalHarvested: state.totalHarvested,
      totalEarned: state.totalEarned, tutorialStep: state.tutorialStep,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch { /* storage unavailable: play on without saving */ }
}

export function loadGame(state) {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.beds) || data.beds.length !== state.beds.length) return false;
    Object.assign(state, data);
    state.dayTime = 0;
    return true;
  } catch {
    return false;
  }
}

export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
}
