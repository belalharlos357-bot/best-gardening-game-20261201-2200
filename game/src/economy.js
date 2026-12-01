// The terrace economy: garden upgrades bought with market coins. Each one
// changes how the garden plays — wider watering, automatic sprinklers, crow
// protection, frost-proof glass, and richer compost.

export const UPGRADES = [
  { id: 'bigCan', name: 'Grand Watering Can', cost: 60, icon: '🪣', blurb: 'Water a bed and its neighbours at once' },
  { id: 'scarecrow', name: 'Scarecrow', cost: 80, icon: '🎃', blurb: 'Crows stop stealing ripe crops' },
  { id: 'compost', name: 'Rich Compost', cost: 50, icon: '🧺', blurb: 'Feeding grants extra quality' },
  { id: 'sprinkler', name: 'Sprinkler Line', cost: 120, icon: '💦', blurb: 'Beds stay moist on their own' },
  { id: 'greenhouse', name: 'Glass Greenhouse', cost: 200, icon: '🏡', blurb: 'Frost-proof, faster growth all year' },
];

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

/** Buy an upgrade; returns a result message. */
export function buyUpgrade(state, upgradeId) {
  const upgrade = UPGRADE_BY_ID[upgradeId];
  if (!upgrade) return null;
  if (state.upgrades[upgradeId]) return `${upgrade.name} is already built.`;
  if (state.coins < upgrade.cost) return `${upgrade.name} costs ${upgrade.cost} coins — sell more crops.`;
  state.coins -= upgrade.cost;
  state.upgrades[upgradeId] = true;
  return `${upgrade.icon} ${upgrade.name} built! ${upgrade.blurb}.`;
}
