// Villager orders: neighbours ask for a handful of one crop and pay in coins
// plus reputation. Delivering builds the festival score and unlocks pride.

import { CROPS, CROP_BY_ID } from './crops.js';
import { seasonOfDay } from './seasons.js';

const VILLAGERS = ['Baker Bram', 'Widow Wren', 'Ferryhand Fenn', 'Auntie Alba', 'Miller Moss', 'Tinker Tova'];

/** Create a new villager order suited to the current season. */
export function makeQuest(state) {
  const season = seasonOfDay(state.day).name;
  const inSeason = CROPS.filter((crop) => crop.seasons.includes(season));
  const pool = inSeason.length > 0 ? inSeason : CROPS;
  const crop = pool[Math.floor(state.rng() * pool.length)];
  const count = 2 + Math.floor(state.rng() * 3);
  return {
    villager: VILLAGERS[Math.floor(state.rng() * VILLAGERS.length)],
    cropId: crop.id,
    count,
    rewardCoins: Math.round(crop.price * count * 1.5),
    rewardRep: 1 + Math.floor(state.rng() * 2),
  };
}

/** True when the basket holds enough of the quest crop. */
export function questReady(state) {
  if (!state.quest) return false;
  return (state.basket[state.quest.cropId] ?? []).length >= state.quest.count;
}

/** Deliver the quest crop from the basket; returns a result message. */
export function deliverQuest(state) {
  if (!state.quest) return 'No villager order right now.';
  const quest = state.quest;
  const held = state.basket[quest.cropId] ?? [];
  if (held.length < quest.count) {
    return `${quest.villager} wants ${quest.count} ${CROP_BY_ID[quest.cropId].name} — you hold ${held.length}.`;
  }
  state.basket[quest.cropId] = held.slice(quest.count);
  state.coins += quest.rewardCoins;
  state.reputation += quest.rewardRep;
  state.totalEarned += quest.rewardCoins;
  const message = `Delivered to ${quest.villager}! +${quest.rewardCoins} coins, +${quest.rewardRep} reputation.`;
  state.quest = makeQuest(state);
  return message;
}
