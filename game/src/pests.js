// Pests: aphid swarms settle on growing crops and sap their quality until
// shooed; crows snatch ripe crops overnight unless a scarecrow stands guard.

import { STAGE_RIPE, stageOf, CROP_BY_ID } from './crops.js';

/** Overnight, aphids may settle on one or two growing crops. */
export function maybeSpawnPests(state) {
  const growing = state.beds.filter((bed) => bed.cropId && !bed.pests);
  if (growing.length === 0) return;
  if (state.rng() < 0.55) {
    const target = growing[Math.floor(state.rng() * growing.length)];
    target.pests = true;
  }
  if (state.rng() < 0.2 && growing.length > 2) {
    const target = growing[Math.floor(state.rng() * growing.length)];
    target.pests = true;
  }
}

/** Overnight damage: aphids drain care; crows steal a ripe crop if unguarded. */
export function pestsEatCrops(state) {
  for (const bed of state.beds) {
    if (bed.pests && bed.cropId) bed.care = Math.max(0, bed.care - 1);
  }
  if (state.upgrades.scarecrow) return;
  const ripe = state.beds.filter((bed) => bed.cropId && stageOf(CROP_BY_ID[bed.cropId], bed.ageDays) === STAGE_RIPE);
  if (ripe.length > 0 && state.rng() < 0.3) {
    const target = ripe[Math.floor(state.rng() * ripe.length)];
    const name = CROP_BY_ID[target.cropId].name;
    target.cropId = null; target.ageDays = 0; target.care = 0; target.pests = false;
    state.toasts.push({ text: `🐦‍⬛ A crow snatched a ripe ${name}! A scarecrow would stop this.`, until: state.time + 5 });
  }
}
