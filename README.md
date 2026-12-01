# 🌙 Moonpetal Terraces

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/belalharlos357-bot/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/belalharlos357-bot/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

Entered in [make.fun's best gardening game competition](https://make.fun/bounty/best-gardening-game-20261201-2200?ref=wh5aaqez).

A cozy-but-deep gardening game for the browser. Tend twelve terraced beds through a 28-day year of four seasons: till the soil, plant six original crops, water them with the can in your hand, feed them compost, shoo the aphids, harvest starred produce, sell it at the market stall, fill villager orders, and build upgrades — then shine at the year-end festival.

## The garden

- **Six original crops**, each with its own growth schedule, favoured seasons and four visible growth stages (seed → sprout → growing → ripe): Cloudpea (2 days), Sunberry (3), Emberpepper (4), Starroot (5), Moonmelon (6) and Honeygourd (7). Fast crops pay little and often; slow crops are a season-long bet.
- **Soil that remembers.** Every bed carries its moisture between days — dark soil is wet, pale cracked soil is dry and thirsty. Watering, rain, droughts and sprinklers all move it.
- **Seasons on screen.** The season calendar shows all four seasons and today; crops grow at full speed in their season and crawl out of it, so what you plant now is a real choice against what the season rewards.
- **Weather with a forecast.** Sun, rain, dry spells and frost roll from seasonal odds, and tomorrow's forecast is always shown. Frost nips young crops unless you build the greenhouse.
- **Pests.** Aphid swarms sap a crop's quality until shooed; crows snatch ripe crops overnight unless a scarecrow stands guard.
- **Quality stars.** Watering, feeding and shooing earn care points; a well-tended crop harvests at ★★★ and sells for more.
- **Villager orders.** Neighbours ask for a handful of one crop and pay bonus coins plus reputation.
- **Upgrades.** Grand Watering Can (waters neighbours too), Scarecrow, Rich Compost, Sprinkler Line, and a Glass Greenhouse.
- **A day that ends cleanly.** Actions cost stamina; sleep (or let the day run out) to land the weather, grow the crops and wake to a new day. The year ends with a festival score and rank.

## How to play

- **Click a bed** to use the selected tool; the gardener walks over and does the work.
- **Keys 1–6** pick tools: Hoe, Watering Can, Plant Seeds, Compost, Harvest, Shoo Pests.
- **WASD / arrow keys** walk the gardener; **Space** uses the tool on the nearest bed; **Q** cycles seeds; **Enter** sleeps; **H** toggles help.
- Pick seeds and buy more in the **Seed Inventory** (right); your **Harvest Basket** sells at the market stall; the **Season Calendar** and villager order live on the left.
- Progress saves automatically in your browser (localStorage).

## Running it

Serve the `game/` folder with any static HTTP server and open `game/index.html` in desktop Chrome — no build step, no network, no dependencies. Locally: `node serve.ts`, then open http://localhost:8080.

## Screenshots

Deterministic scenes are built into the game: `?shot=cover`, `?shot=spring`, `?shot=harvest`, `?shot=winter` (see `shots.json`). Each stages a real garden state through the game's own rules with a seeded RNG.

## Source layout

`game/src/` is split by job: `crops.js` (catalogue, stages, quality), `seasons.js` (the year wheel, festival), `weather.js` (forecasts, soil effects), `world.js` (beds, tools, day cycle), `pests.js`, `economy.js` (upgrades), `quests.js` (villager orders), `layout.js` (screen geometry + hit-testing), `render.js` (all canvas art and HUD), `input.js`, `audio.js` (Web Audio synth), `save.js`, `shots.js` (screenshot scenes), `main.js` (entry point).

## License

MIT — see `LICENSE`.
