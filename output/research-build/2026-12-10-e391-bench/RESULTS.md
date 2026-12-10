# engine.391 Task 4 — sandbox proof, 2026-12-10 00:15–00:43 CST (research-build)

SANDBOX 1004. Three fires at C120, each from a fresh live sync (C119), guard 0, clearfire 120, the seeder's C120 feeds
(`seedSandboxFeeds.js`: 4 coverage rows, 22 byline rows, the A's off-season row; the Oaks C120 row already on the tab).
Scripts in this folder; predictions written before the first fire (`predictions.md`). Run log `logs/run.out`.

| Arm | Code | Plants | Fire |
|---|---|---|---|
| a | @326 = PROD stage 112 (pull-back byte-identical to `stage112.sha256`) | none | PASS 187 s, 0 new Engine_Errors |
| b | @327 = stage 112 + 17 files at `a262be8f7` (16 overlaid + new `citizenScandal.js`; pull-back byte-identical) | World_Config famousFameTilt 0, famousPilotWeight 0, famousCountMode ladder, scandalBaseChance 0 | PASS 178 s, 0 new |
| c | @327 | scandalBaseChance 1, scandalIntegrityHigh 1, scandalOutaboutLow 1 (every multiplier and weight ≥ 1 → chance 1 for every eligible citizen); the 24 scandal lines on Event_Content_Ledger (`../2026-12-10-e391-ecl/apply.js --target bench`); one hard-light Citizen_Media_Usage row for Marin Tao (POP-00537) | PASS 174 s, 0 new |

Each arm waited ≥ 335 s after its version cut (340 / 341 / 660 s).

## Pre-fire inputs
- a-pre vs b-pre: 91 tabs identical; World_Config differs by exactly the 4 planted rows. a-pre vs c-pre: 89 identical;
  World_Config +3, Event_Content_Ledger +24, Citizen_Media_Usage +1 — exactly the plants. Live did not move between syncs.

## (b) neutral = (a) PROD — Acceptance 1: PASS
a-post vs b-post: 81 tabs identical, 6 equal but for time-stamp columns, 5 different — each on the predicted list:
- **World_Config:** lastRun, and 26 engine.391 keys present — the 4 planted values held after the fire (`plant.js check`),
  the other 22 seeded at the defaults by `ensureEngine391Config_`. This is the positive marker that @327 ran.
- **Cultural_Ledger:** 3 rows (the 3 sighted: Travis Coles, Nina Reyes, Alma Vasquez), MediaSpread only: PROD 4/8/5,
  candidate 3/7/4 = the pre-fire 3/7/4. A `SystemEngine` sighting adds no spread (D4). FameScore, MediaCount,
  LastSeenCycle, TrendTrajectory, CityTier identical.
- **Media_Ledger:** the same 3 rows: MediaSpread as above; Alma Vasquez FameScore PROD 0 → candidate 1 = the flushed
  Cultural_Ledger score (pre 0, +1 sighting). PROD logged the pre-flush score (agy F4); the candidate logs the final one.
- **Story_Hook_Deck:** 64 rows, HookId only (per-run ids). **Riley_Digest:** the C120 row's WorldEvents JSON, inner
  `timestamp` only.
- Identical: Simulation_Ledger (every cell, LastUpdated aside), LifeHistory_Log, Dial_Moves, Household / Business / every
  other ledger. The night: the same 3 sightings at the same 3 venues (PREV_EVENING_JSON famousNames / famousSeen).

## (c) the defaults, every eligible citizen hit — Acceptance 5: PASS (`check-c.js`, `fieldiff.js`)
- **52 scandals** = 51 lapse + 1 bad press. An independent recount from the post-fire cells (an adult Active/Retired
  non-pillar with a `*-Integrity-Down-*` or `BoundaryCompromised` line stamped Y3C16) finds 51; all 51 hit, none missed.
  The 52nd is Marin Tao, the bench hard-light plant (their week has no lapse line): the bad-press fact path works.
- 0 violations: one scandal line per citizen; every carrier Active; none carried one before. No pillar was hit, but no pillar
  had a fact this week (0 lapse / setback lines on POP-00001/3/18/19/21) — the pillar exemption is not exercised (below).
- Dial weighting did not decide anything here: the plants set scandalIntegrityHigh and scandalOutaboutLow to 1, so every
  multiplier was ≥ 1 and chance clamped to 1. Arm (c) proves who is eligible and what a hit writes; the rate at the real
  defaults is first read live (Task 6).
- Every scandal text is one of the 24 loaded lines (the ECL pool, not the fallback key). Urn: lapse 51 draws over all 8
  lines, 6–7 each — no repeat until the pool was used up.
- LifeHistory_Log: 52 `Scandal-Composure-Down-M` rows, POPIDs = the cells. No scandal text under any other tag, in the log
  or any cell (generator skip holds).
- Story_Hook_Deck: 52 `CITIZEN_SCANDAL` hooks, Priority 5, COMMUNITY, the hood, the sentence and the fact in the
  citizen's own words ("… (on the record this week: told the version of events that left out their own small mistake)").
- Dial_Moves (**P1 proven**: the scandal folds into composure the same Cycle): 49 composure rows name `Scandal`
  (e.g. `lines -1 (Scandal)` — the M band's −2 at the live dial-line scale). The other 3 (POP-00437, 00595, 01144)
  have no composure row because their week's composure lines net to 0 with the scandal (Money-Composure-Up-M; two
  Composure-Up-S): the fold ran, the sum was zero.
- Fame: Marin Tao FameScore 16 → 13 in (c) against 15 in (a) (the week's fade): the scandal's −2 on their row, nothing
  minted for anyone without a row (Cultural_Ledger row set identical in a / b / c: 57 rows, same CUL-IDs). **Prediction corrected (twice):** the hard light moved FameScore by 0 here, but not because the −2 paper rate is
  famous-only (an earlier version of this file said so — wrong). `paperFameDelta_` scores a row only when its Source is
  blank or `print` (`culturalLedger.js:116-123`); the bench plant's Source was `E391-BENCH NON-CANON` (`mediaplant.js`),
  so its paper credit was 0. The −2 hard-light rate applies to any citizen with a fame row; it was not exercised here.
  The UsageCount drop ("UsageCount now 0") is the separate engine.118 usage rule. (Found by the G-EC58 planning agent.)
- Night count (world mode): 3, inside [1, 5]. The draw differs from (a)/(b) (fame-weighted): Marcus Duval, Marcus Webb,
  Jordan Velez.

## Acceptance 6 — trend / spread / tier by hand (`accept6.js`): PASS
The rules transcribed (not loaded) and applied to each row SIGHTED this Cycle (LastSeenCycle 120) from its pre-fire row and
its post-fire FameScore / MediaCount: (b) Nina Reyes, Alma Vasquez, Travis Coles; (c) Marcus Webb, Marcus Duval, Jordan
Velez — 6 of 6 match on MediaSpread (= pre, SystemEngine), TrendTrajectory and CityTier, and each one's C120 Media_Ledger
row carries the same four values. **Observation (not this build; gap log):** rows that change without a sighting (the
fade's −1, and now a scandal's −2) keep last week's trend and tier — 11 in (b), 13 in (c); e.g. Marin Tao 16 → 13 still
`viral` / `Iconic`. PROD behaves the same for fade rows ((a) and (b) differ on only the 3 sighted rows); D4 scoped the
helpers to sighted rows.

## Not proven on the bench (empty this week; unit-proven only; first live reads in Task 6)
- **Setback facts:** no ticket fine, court fine, Transgression or Setback-sized casino loss at C120 on this data (4 casino
  losses were ordinary `Casino-Loss-*`, below `dialSetbackLossPct`, so correctly no fact). The five writers are driven
  in their own suites (`2c7571160`).
- **Pillar exemption:** no pillar had a fact at C120.
- **Under-18 gate:** no citizen under 18 (sim year 2042; born 2025+) had a lapse this week. Youngest hit: born 2023 (19).
- **Pilots in the draw:** 6 pilots aired at C120; none was drawn, and the eligible pool / weights are not written to a
  sheet. Unit tests (`engine391WhoTheNightSees`) carry Acceptance 4.
- The count against D2's inputs cannot be read term by term (the draw log is in-memory only); 3 is consistent with
  base 1.5 + chaos 0.5 + 0.1 × booming hoods.

## Bench after
Final sync from live: data = live C119, guard 0, fire record C120 cleared (no clearfire owed), checkpoint clear.
Code left at **@327 = the engine.391 candidate** (stage 112 + 17 files at `a262be8f7`) — the PROD candidate.
