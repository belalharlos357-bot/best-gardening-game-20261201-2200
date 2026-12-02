# BEESONG HOLLOW v3 — build note (gardening comp, optimized 2026-12-02)

Submission title to use: **BEESONG HOLLOW — breed 6 hybrid crops with bees: 24 beds, 5 growth stages, daily cross contracts, 28-day seasons**

## Field study (2026-12-02 ~10:22 CST, file ~/workspace/makefun/gardening-field-20261202-1018.json)
- 3,809 submissions; pay line top 50 = top 1.31%. Blind rounds at 04:00Z/10:00Z/16:00Z/22:00Z on Dec 2; final heat = top 200 of latest round + unranked, Swiss then playoff of top 40.
- Titles: 2,242 unique; duplicates dominated by generic names ("sunpatch garden" ×217, "sunpetal acres" ×94). Top words: garden 1292, seasons 448, crops 279, harvest 239, sprout 237, beds 154, four-season 131, water 125, market 102.
- Patterns: season/calendar/year claims 22.5%; numbers/systems claims 12.7%; **bee/pollination only 27 titles (0.7%); hybrid/breed/genetic only 9 (0.2%)**. Long descriptive titles boast 5 growth stages, 12+ crops, decorations, quests, story, isometric/3D.
- Closest competitors to our hook: "POLLEN POST" (cross-pollination routes), "Verdant Crossroads — 12 crops, 24 hybrids", "BLOOMWEAVE" (10 cross-pollinated hybrids + root-network rain sharing), KEBUN SENJA (6 secret hybrids + stories + crafts). Our bee-breeding hook is rare but not unique — it must be legible at thumbnail size and backed by depth claims (stages, contracts, numbers) to beat them.

## v1 vs v2 vs v3
- **v1 "Moonpetal Terraces"** (submitted 01a233bb, board title "Proper Cipher" — off-theme): 12 beds, 6 crops, 4 stages, generic till-sow-water-harvest loop. Cover readable but indistinguishable from the field's generic mass.
- **v2 "BEESONG HOLLOW"** (pushed f8a1061, never submitted): 24 beds, 28 days, bee cross-pollination breeding (6 hybrids, Breeding Ledger, companion +25%), 6 upgrades. Strong differentiator, but cover labels overlapped crop art, breeding screenshot nearly duplicated the cover, 4 growth stages vs field's 5-stage claims.
- **v3 (this build)**:
  1. **Five growth stages** Seed→Sprout→Bud→Bloom→Ripe; bud = planning window before a crossable bloom; stage ticks on growth bars; bud art distinct (closed buds).
  2. **Daily Cross Contract**: deterministic daily target hybrid (prefers undiscovered with an in-season parent), reward coins+rep, progress states (plant/grow/bloom/crossing/crossed/done), bees prioritize the contract pair, completion pays on crossed harvest, +60 festival score per contract, gold dashed outlines on the contract pair beds, HUD panel with next-step text.
  3. **Screenshot readability**: 1.55× bees, glowing pollen arc with moving dots, 132×24 "BEE CROSS n%" pill kept clear of the title strip, dark label pills, gold RIPE pill top-right (no more overlapping text), single-line ledger rows with short parent codes.
  4. **Restaged screenshots**: cover = summer contract-in-progress with all 5 stages visible; breeding = distinct autumn Stargourd cross (ledger 4/6, contract 85%); festival shows contracts count (6).

## Verification (2026-12-02, all on final files)
- `node --check` clean on all game/src + tools.
- `node tools/bot-test.mjs`: **all 13 checks PASS**. Bot year: festival score 12,938, earned 11,036 coins, harvested 246, orders 12, **all 6 hybrids bred**, crosses 16, **contracts completed 9**, five stages observed, deterministic replay hash 56257aff ×2, save round-trip identical, idle year score 0. (v2 bot: score 9,272, earned 8,500, orders 7, 2 hybrids — v3 is stronger on every axis.)
- `node tools/shoot.mjs`: 4 screenshots regenerated, zero page errors; sizes 240,759 / 187,742 / 238,793 / 184,978 B (cap 262,144 each). All four visually inspected: no overlapping labels, contract panel coherent, breeding shot is a distinct season/cross.
- Dossier double-run + sandbox simulation (read-only copy, cwd=/, `env -i`, `taskset -c 0`, 60s): **byte-identical sha256 e388452e1388a1e944b7443905ebda66c523d3e96dcf357be7ead844f6993a1b**, 1,262,668 B (cap 1.5 MiB).
- Kit check (level 91 kit): **4 passed, 1 failed (transcripts_present only — parent bundles sessions at submit), 0 code/gate failures**. game/ = 121,388 B, 11 files (caps: 48 MiB / 163,840 B source text — well under). No network references in game/.

## Top-50 contention assessment (honest)
Top 50 of 3,809 means beating ~98.7% of the field; the final heat takes the top 200. v3's edge: a hook only 0.2% of titles claim, now legible in the first frame (bee arc + BEE CROSS pill + gold contract outlines), plus a daily goal system and 5-stage progression matching the head-of-field claims, plus a submission title that states hook + numbers. Risks: descriptive-title competitors with 12 crops / 24 hybrids / story systems (Verdant Crossroads, BLOOMWEAVE) may out-depth us on paper; blind pairwise judging has variance. On evidence (bot year strictly stronger than v2 on every metric; v2 already judged stronger than v1), v3 credibly contends for the top-200 final heat and has a real shot at top 50 — it is not a lock, and no honest read can promise one in a 3,809-entry blind field.

## Submission recipe (parent)
- Repo: belalharlos357-bot/best-gardening-game-20261201-2200, current HEAD f8a106157a6b3c8e641348875889398729195d2a (ls-remote verified 2026-12-02 ~10:20). Push this src (gardening-v3-src/) over it; README already carries the 3 badges + bounty link; .makefun/owner.json present.
- Bundle sessions: v2 builder 4ab0e21c-4800-40da-9e58-07ead0a1d3be + this optimizer session 9aea836d-17df-48a6-a29e-250197198d9a (all v3 edits authored here via write/edit). Use the current site kit (level 92) for bundle/check; local kit is level 91.
- Title: see top of this note. Submit with --keypair (escrowed). R1 cutoff 2026-12-02T04:00:00Z (12:00 CST); entries close 2026-12-02T22:00:00Z.
