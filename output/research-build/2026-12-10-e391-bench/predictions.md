# engine.391 Task 4 — predictions, written 2026-12-10 before any fire

All three arms fire C120 on SANDBOX 1004 from a fresh live sync (C119), the seeder's C120 feeds, guard 0, clearfire 120.

## Pre-fire snapshots
- a-pre and b-pre: identical in every tab except World_Config (b's four planted rows). Anything else different = live moved
  between the syncs; the a-vs-b comparison is then void and the pair is re-run.
- c-pre: also World_Config (3 hot plants), Event_Content_Ledger (+24 scandal rows), Citizen_Media_Usage (+1 hard-light row).

## (b) candidate at neutral vs (a) PROD — allowed differences only
1. World_Config: the four planted rows, plus the other engine.391 keys the seeder adds (19) — the positive marker that the
   candidate ran; the four planted values unchanged after the fire (plant.js check). `lastRun`.
2. Cultural_Ledger: TrendTrajectory / MediaSpread / CityTier on rows sighted or credited this Cycle may differ (D4: computed
   once from the flushed score; a SystemEngine sighting adds no spread). FameScore, MediaCount, LastSeenCycle, the row set
   and every other column: identical.
3. Media ledger rows written by recordMediaLedger_ this Cycle: the fame / trend / spread / tier fields read the flushed
   values (D4, agy F4) — may differ in those fields only.
4. Time-stamp / run-record columns, HookId-style per-run ids, Engine_Run_Log.
Everything else identical: Simulation_Ledger (every LifeHistory cell), LifeHistory_Log, Dial_Moves, Story_Hook_Deck,
Carry_Forward_Store PREV_EVENING_JSON famous sightings, Riley_Digest, every other tab. 0 new Engine_Errors either arm.

## (c) candidate at defaults + hot plants
- Every adult (18+) Active/Retired non-pillar citizen with a fact this Cycle gets exactly one scandal: a
  `[Scandal-Composure-Down-M]` line in the cell and one LifeHistory_Log row, a CITIZEN_SCANDAL hook, a Dial_Moves composure
  row (read the number; M = −2 before the dial-speed scale). Eligible set recounted from the post-fire cells independently.
- No pillar (POP-00001/3/18/19/21), no under-18, no one without a fact carries a scandal line or a `scandal.` pool line.
- Every scandal text is one of the 24 loaded lines (the ECL path, not the fallback key alone); urn no-repeat within kind
  until a pool of 8 is used up.
- Marin Tao (POP-00537, bench hard-light plant): badpress fact -> scandal; Cultural_Ledger FameScore 16 -> 16 − 2 (paper
  hard light, engine.312) − 2 (scandal) (+1 if also sighted).
- Night count inside [1,5] (world mode); 6 pilots air at C120 (POP-00818, 00929, 01110, 00186, 00215, 00823): the draw log
  is not readable from the sheet, so a pilot in the eligible pool is proven only if one is drawn; else stays unit-proven.
