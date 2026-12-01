# Moonpetal Terraces — build & verification notes

Entry for make.fun `best-gardening-game-20261201-2200`. Built 2026-12-02 (CST), after the competition opened (2026-12-01T22:00Z).

## What was built

A complete static browser gardening game under `game/` (index.html + 13 ES modules in `game/src/`, no network, no external assets; all art is canvas-drawn, all sound is Web Audio synth). Twelve terraced beds; six original crops (Cloudpea, Sunberry, Emberpepper, Starroot, Moonmelon, Honeygourd) with 4 growth stages each; tools Hoe / Watering Can / Plant / Compost / Harvest / Shoo; per-bed soil moisture carried between days; 4-season × 7-day calendar on screen; weather with next-day forecast (sun/rain/drought/frost); aphids + crows vs scarecrow; ★ quality from care; villager orders; market-stall selling; 5 upgrades; stamina + sleep day cycle; year-end festival scoring; localStorage save; tutorial toasts; help overlay; WASD + mouse + hotkeys. `main.ts` adapts the kit starter (header rewritten, dossier refusal block kept verbatim); `vendor/makefun-game.ts` copied unchanged from the kit starter.

## Verification evidence

### 1. Headless play test (Playwright + Chromium, local HTTP server)
Full loop driven by real mouse/keyboard events against `game/index.html`:
- Click bed 0 with Hoe → `beds[0].tilled === true`
- Key `3` + click → `beds[0].cropId === "cloudpea"`
- Key `2` + click → moisture rose to 0.996
- Fast-forwarded via the game's own state (age 2.1 days, care 6), key `5` + click → basket `{"cloudpea":[{"stars":3}]}`
- Clicked **Sell all at market** → coins 40 → 54
- Quest present (Baker Bram, 4× Sunberry); **zero console errors / page errors** across all loads.

### 2. Deterministic hand-in
- `MAKEFUN_OUTPUT_DIR=/tmp/out1 node main.ts` and `...=/tmp/out2` → `diff -r` clean, dossier sha256 identical: `815d2db371abe5fabfe65c62c78efd6a8ea69060c6462564933f7e3cd572175d`
- Sandbox simulation: read-only copy of the tree, `cwd=/`, `taskset -c 0 node /tmp/sandbox/main.ts` → output byte-identical to the normal run.

### 3. Screenshots (real renders, `?shot=` scenes, 1280×720 JPEG, all ≤ 256 KiB)
- `screenshots/1-cover.jpg` (163,456 B) — cover: mid-summer terraces, crops at seed/sprout/growing/ripe stages, gardener mid-pour with watering can in hand, seed inventory + harvest basket, season calendar, villager order. Visually inspected.
- `screenshots/2-spring.jpg` (142,043 B) — spring planting in rain, tutorial banner, calendar day 2/7.
- `screenshots/3-harvest.jpg` (158,010 B) — autumn: basket of ★★★ crops, order ready to deliver, ripe beds sparkling.
- `screenshots/4-winter.jpg` (157,396 B) — winter frost, greenhouse built, year-end festival card (score 690, "Master of Moonpetal").
All four visually inspected after capture; required elements (beds at several growth stages, watering can in hand, seed + harvest inventory, season calendar) are visible, most completely on the cover. Two fixes were made from inspection and re-captured: seed-name/count overlap in the inventory, and the shot-label clipping at the right edge.

### 4. Gate self-checks
- `main.ts` runs clean (exit 0, dossier written; no refusal report).
- `game/` = 112 KiB, 15 files; `index.html` well under 1 MiB; no symlinks.
- No `http:`/`https:` references anywhere in `game/`; all imports are relative paths to files inside `game/`.
- Screenshots: 4 JPEGs, 1280×720 (long side 1280, short side 720 ≥ 480), each ≤ 256 KiB, valid names.
- The kit's `makefun check` needs the transcript bundle, which the top level builds at submission time; the dossier/gate portion is covered by the clean `main.ts` runs above.

## Notes for submission
- `shots.json` lists the four scenes used for the screenshots.
- Repo README badges/About and `.makefun/owner.json` are added by the top level at repo creation.
