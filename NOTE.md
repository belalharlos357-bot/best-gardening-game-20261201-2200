# BEESONG HOLLOW v4 — build note (gardening comp, R1-informed visual pass, 2026-12-02)

Submission title to use: **BEESONG HOLLOW — 12 crops, 6 bee-bred hybrids: 24 beds, 5 growth stages, daily cross contracts, soil that remembers water**

Every claim is true in code and screenshots: 12 crops = 6 base + 6 bee-bred hybrids (crops.js), 24 beds (6×4), 5 growth stages (Seed→Sprout→Bud→Bloom→Ripe), a daily Cross Contract, and soil moisture that persists overnight (world.js never resets bed.moisture at day rollover; it only decays slowly) and is now drawn as a blue carry-over bar under every crop.

## Why v4 exists (R1 result, factual)

R1 judged v3 (01a2349a) at **264 of 4,297, score 669126**. Pay line = top 50, finalist cut = top 200. Neighbours above: 259 Terracotta Almanac 670311, 260 Polar Palette 670213, 261 Mossbrook Allotment 670042, 262 Sunpatch Garden 670021, 263 Luminous Delta 669327; below: 265 Bramblewick Allotment 668963. Generic-title entries sit above us and scores are dense (~0.4% spans 10 places), so the lever is screenshot visual quality plus the required checklist being visibly present — beds at several growth stages, a watering can IN HAND, seed + harvest inventory, season calendar on screen.

## v4 changes vs v3 (render + staging only; simulation untouched)

All v3 systems kept: 5 stages, daily Cross Contract, 6 hybrids, Breeding Ledger, companion bonus, weather + forecast, orders, upgrades, festival. No gameplay code changed (world.js/crops.js/config.js identical), so bot metrics are identical to v3 by construction.

1. **Farmer + can (the judged checklist item)**: gardener redrawn at 1.85× scale as a foreground character; the watering can is now a large blue can with rose head held in hand, with a dashed spray stream, a fan of droplets arcing onto the target bed, and splash rings where the water lands. The old "Watering Can in hand" text crutch is now a small nameplate under the feet; the can itself is unmistakable in the cover and breeding shots.
2. **Title strip fixed**: solid dark bar under the calendar reading "BEESONG HOLLOW — 12 crops · 6 hybrids · 5 stages" plus "blue bar = stored soil moisture", fully legible; the BEE CROSS pill now rides the pollen arc's midpoint clamped below the strip and above bed labels, so nothing overlaps.
3. **Watermark removed**: the breeding shot's giant translucent "BEE CROSS: Stargourd 85%" banner is gone; the clean BEE CROSS pill on the arc carries the same information.
4. **Painterly art pass**: gradient soil with deterministic speckle, lit furrow ridges and a wet sheen; wooden frames with plank lines, corner posts and drop shadows; two-tone layered crop mounds with contact shadows, larger blooms (bigger petals/centres) and 1.28× fruit; plant scale up (bloom/ripe 1.56×); sun glow, rolling hills and wildflower dots behind the field; bees 1.78×.
5. **Moisture made visible**: every planted bed now shows a blue soil-moisture carry-over bar above its growth bar (red when below the wilt threshold), labelled in the title strip, the help text and the title screen ("Soil moisture carries over: water stored today feeds tomorrow's growth").
6. **Label hygiene**: RIPE pill straddles the top frame so long names (Emberpepper) never collide with it; APHID! and "+ compost" are now pills clamped inside their bed; contract-pair outlines gained a gold glow + corner ticks; gardener/bee staging in every shot was repositioned so no character, bee or pill covers any bed label.
7. **Depth claims on screen**: seed panel titled "SEED INVENTORY · 12 crops (6 + 6 hybrids)"; ledger titled "BREEDING LEDGER — n/6 hybrids bred"; title screen shows all 12 crops in two labelled rows (6 base, 6 bee-bred hybrids) plus the moisture carry-over line; festival card reads "Hybrids bred: 6 of 6 (12 crops total) · Contracts done: 6".
8. **Restaged screenshots**: cover = summer, gardener mid-spray watering bed 14, bee cross at 60% on the gold-outlined contract pair (beds 1–2), all five stages on show, calendar + seed inventory + harvest basket + ledger + contract panel all in frame; breeding = autumn Stargourd cross at 85%, ledger 4/6, gardener watering the Honeygourd contract parent; festival = 6/6 hybrids, 6 contracts, winter frost; title = clean 12-crop banner.

## Verification (2026-12-02, all on final files)

- `node --check` clean on all game/src + tools.
- `node tools/bot-test.mjs`: **all 13 checks PASS, identical to v3** — festival score 12,938, earned 11,036 coins, harvested 246, orders 12, **6/6 hybrids**, crosses 16, **contracts completed 9**, five stages observed, deterministic replay hash 56257aff ×2, save round-trip identical, idle year score 0. (Simulation untouched, so v4 ≥ v3 holds exactly; the improvement is on the judged visual surface.)
- `node tools/shoot.mjs`: 4 screenshots regenerated, **zero page errors**, normal-play smoke passed; sizes 201,596 / 210,013 / 197,056 / 198,782 B (cap 262,144 each), 1280×720. All four visually inspected frame by frame: no overlapping or truncated labels, title strip fully legible, watering can + spray clearly visible in cover and breeding shots, all five stages + calendar + seed/harvest inventories + ledger + contract panel visible in the cover.
- Dossier double-run + sandbox simulation (read-only copy, cwd=/, `env -i`, `taskset -c 0`, 60 s timeout, exit 0): **byte-identical sha256 1322fefaaabfbbf449b11b2228a0288938ed53589779e692f3aa4839630de733**, 1,212,907 B.
- Kit check (gardening-kit-v3, level 92): **4 passed, 1 failed (transcripts_present only — parent bundles sessions at submit), 15 skipped, 5 checked at submission**; competition_open/snapshot/license/entrypoint all pass. game/ = 131,163 B, 11 files. No network references in game/.

## Top-50 contention assessment (honest)

R1 put v3 at 264/4,297 with the pay line 214 places away and the finalist cut 64 places away, in a dense band where ~0.4% of score spans 10 places. v4 attacks exactly what R1 exposed: the three verified screenshot flaws (truncated/overlapped title, can-as-text-label, watermark + garbled aphid label) are fixed, the judged checklist (multi-stage beds, can in hand mid-spray, seed + harvest inventory, season calendar) is now unambiguous in the first frame, and the depth claims the neighbours above us make (12 crops, moisture persistence, contracts) are stated on screen and true in code. That should move v4 up through the dense band around 264 and gives a credible shot at the top-200 finalist cut; top 50 still requires beating entries like Terracotta Almanac whose depth claims (12 heirloom crops, drip ollas, harvest-fair contracts) match ours on paper, so it is possible, not guaranteed. v4 is strictly stronger than v3 on the judged surface and identical in simulation, so submitting it can only replace a weaker entry.

## Submission recipe (parent)

- Repo: belalharlos357-bot/best-gardening-game-20261201-2200. Push this src (gardening-v4-src/) over it; README carries the 3 badges + bounty link; .makefun/owner.json present. Submit with --keypair ~/workspace/makefun/makefun-keypair.json.
- Title: see top of this note.
- Bundle sessions: v2 builder 4ab0e21c-4800-40da-9e58-07ead0a1d3be + v3 optimizer 9aea836d-17df-48a6-a29e-250197198d9a + **this v4 builder session 6d1c21ba-0504-44c3-816c-133ab6e5d2e6** (all v4 edits authored here via edit/write; session file ~/agents/agent-6d1c21ba-0504-44c3-816c-133ab6e5d2e6/sessions/6d1c21ba-0504-44c3-816c-133ab6e5d2e6.jsonl). Use --no-discover with explicit --session flags, as in v3.
- Timing: R2 cutoff 2026-12-02 18:00 CST; final deadline 2026-12-03 06:00 CST (2026-12-02T22:00:00Z). v3 remains the live entry until v4 is submitted.
