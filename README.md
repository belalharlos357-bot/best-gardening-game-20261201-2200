# 🐝 Beesong Hollow

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/belalharlos357-bot/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/belalharlos357-bot/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

Entered in [make.fun's best gardening game competition](https://make.fun/bounty/best-gardening-game-20261201-2200?ref=wh5aaqez).

A gardening game about breeding. Tend 24 beds through a 28-day year of four seasons — till, sow, water with the can in your hand, harvest starred produce — and let your **bees cross-pollinate blooming neighbours** into eight hybrid crops no shop sells. Crops grow through **five visible stages** (seed → sprout → bud → bloom → ripe); the bud stage is your planning signal that a bloom — and a possible cross — is one step away. Plant different crops side by side and they boost each other; when two bloom together, a bee shuttles pollen between them, and harvesting a crossed crop yields hybrid seed for the next planting. Each day brings a **Cross Contract**: breed the named hybrid for bonus coins and reputation, with the parent beds outlined in gold and a progress bar tracking the cross.

## The garden

- **Eight base crops, eight bee-bred hybrids — 16 crops in all.** Pippea, Sunberry, Emberpepper, Starroot, Honeygourd, Frostmint, Dewmelon and Nightberry each favour a season and show five growth stages (seed → sprout → bud → bloom → ripe). Crossed pairs breed Sunpea, Emberberry, Mintpea, Emberroot, Stargourd, Frostgourd, Dewpea and Nightmint — faster or richer than either parent, tracked in the Breeding Ledger.
- **Daily Cross Contracts.** Every morning the hollow asks for one hybrid. The panel names the two parents, their current stages, the reward, and the next step ("Plant both parents side by side", "Bee crossing… 85%", "Harvest the crossed crop to collect!"). Bees favour the contract pair, and completed contracts add to the festival score.
- **Companion planting.** A different crop next door makes both grow 25% faster (dashed green links on screen), so bed layout is a real decision.
- **Bees you can watch.** Bees pick a crossable pair, shuttle pollen along a glowing arc with a BEE CROSS progress pill, and mark both beds CROSSED. A Bee Hive doubles the crew and the speed.
- **Soil that remembers water.** Every bed carries moisture between days — the blue bar under each crop shows stored water, dark soil is wet, and thirsty crops wilt and stop growing. The can holds 6 charges (12 with the Grand Can) and refills at the well.
- **Seasons on screen.** The season calendar shows all 28 days with today ringed; crops grow 60% faster in season, crawl out of it, and frost nips young crops unless the Glass Greenhouse stands.
- **Weather with a forecast.** Sun, rain, dry spells and frost roll from seasonal odds; tomorrow's forecast is always shown.
- **Quality stars.** Watering, compost, crossing and pest-free days earn care; a well-tended crop harvests at ★★★ and sells for 2.2×.
- **Six pests, six counters.** Aphid beetles drain quality (Shoo, 6); thrip mites spread to neighbours (Spray, 7); snails slow growth to a crawl (Salt ring, 8 — it also guards the bed for two days); moles dig up young roots and pause growth (Hoe, 1, flattens the mound); crows perch on ripe beds and steal them (Net, 9, or a Scarecrow); rust blight halves growth (Prune, 0 — at a small growth cost). The wrong tool never works — the game names the right one, and clicking a pest picks its counter.
- **Mulch and lamps.** Twelve tools in all: Mulch (Z) holds a bed's soil water for three days, and a Lamp (X) gives one bed winter light and frost guard for three days — both tagged on the bed while active.
- **Season quests.** Four quests per season, sixteen in all — harvests, breeds, deliveries, earnings and three-star crops — tracked on the quest board with live progress bars, each paying coins, reputation and festival points.
- **Market board and the 24-order book.** The hollow's villagers write 24 orders across the year; the board pins four at a time (preferring crops in season), delivering fills the best-paying order your basket covers and pins the next from the book, and finishing all 24 pays a 200-coin bonus. Spend on the Grand Can, Bee Hive, Scarecrow, Compost Bin, Sprinkler Line and Glass Greenhouse.
- **Hollow events.** Some mornings bring Pollen Drift (bees cross twice as fast), Market Day (orders pay +50%) or a Pest Swarm — named beside the weather forecast.
- **A year that ends.** Stamina limits each day; sleep to advance. Day 28 closes with the Harvest Festival score and rank, from Seedling Keeper to Grand Beekeeper of the Hollow.

## How to play

| Input | Action |
| --- | --- |
| WASD / arrow keys | Walk the gardener |
| Mouse click on a bed | Walk over and use the selected tool |
| 1–9, 0, Z, X | Tools: Hoe, Seeds, Watering Can, Compost, Harvest, Shoo, Spray, Salt, Net, Prune, Mulch, Lamp |
| Q | Cycle the picked seed |
| Space | Use the tool on the nearest bed |
| E | Sell the harvest basket |
| F | Deliver the villager order |
| Enter | Sleep (next day) |
| H | Help |
| P / Esc | Pause |
| M | Mute |
| R | New year |

Clicking a pest picks its counter-tool for you. Progress saves automatically in your browser (localStorage).

## Run it

Serve the `game/` folder with any static file server and open `index.html` in a desktop browser — no build step, no network, no assets. Everything is canvas-drawn and every sound is synthesized with WebAudio.

```sh
node serve.ts          # http://localhost:8080
```

Hand the entry in (writes `dossier.json` with the vendored make.fun library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source layout

- `game/src/config.js` — field geometry, palette, seasons, weather odds, tools, upgrades, tunables
- `game/src/random.js` — seeded RNG and small math helpers
- `game/src/crops.js` — the eight base crops, eight hybrids, cross table, growth stages
- `game/src/world.js` — the pure simulation: beds, moisture, growth, bees and cross-pollination, pests, weather, orders, festival (DOM-free)
- `game/src/effects.js` — particles and floating text
- `game/src/audio.js` — WebAudio synth SFX and the seasonal music loop
- `game/src/input.js` — keyboard/mouse sampling into per-frame intents
- `game/src/render.js` — field, crops, gardener, bees, calendar, panels, overlays; owns the button layout
- `game/src/shots.js` — staged screenshot scenes driven through the real simulation
- `game/src/main.js` — boot, fixed-timestep loop, events to effects/sound, autosave
- `tools/bot-test.mjs` — headless bot that plays a full year and asserts the design's promises
- `tools/shoot.mjs` — screenshot capture in headless Chromium, plus a play smoke test
