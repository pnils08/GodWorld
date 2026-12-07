# Engine Review — C119

Drafted by `scripts/draftEngineReview.js` from `output/engine_audit_c119.json` (13 patterns), `engine_anomalies_c119.json` (4), `baseline_briefs_c119.json` (87), the execution log and the run-cycle record. The session writes the calls (§Calls). Written for the next engine session and the civic chain's reader: what is real, what is mechanism, what goes to engine-debug.

## Fire

- 132 phases, 233.8 s, 0 failed phase(s), 0 warning(s), 0 error(s) (`output/execution_log_c119.txt`, from the Engine_Run_Log record).
- Completed line: Cycle completed. Engine errors logged: 0; audit issues tracked: 0; rng draws: 37527
- Slowest: Phase11-MaintainLifeHistoryLog 48.2s · Phase10-ExecuteIntents 29.9s · Phase5-CitizenEvents 23.6s · Phase5-HouseholdFormation 15.9s · Phase5-Advancement 15.2s.
- Engine_Errors: 10 row(s), none for C119.
- Hand writes since C118 (Step 2.5): C118 close CLEAN.

## Scoreboard

married 4 · born 0 · promoted 0 · laidOff 0 · hired 0 · boughtHome 2 · soldHome 2 · forcedSale 0 · heritage 0.

## Findings

Each row is the record's own words; the id matches the desk signal's `finding C119-<i>`. The Call column is the session's.

| Id | Type | Sev | Where | Record | Call |
|---|---|---|---|---|---|
| C119-0 | stuck-initiative | low | Grand Lake · INIT-009 | Initiative "Commercial Stabilization for Grand Lake" in phase "vote-scheduled" for 3 cycles | _call_ |
| C119-1 | stuck-initiative | low | Dimond · INIT-012 | Initiative "Dimond Revitalization Initiative" in phase "announced" for 6 cycles (prior remedy remedy-overshot — surfacing low) | _call_ |
| C119-2 | stuck-initiative | low | Ivy Hill · INIT-014 | Initiative "Ivy Hill Community Support Initiative" in phase "vote-scheduled" for 3 cycles | _call_ |
| C119-3 | stuck-initiative | low | Laurel · INIT-015 | Initiative "Laurel Neighborhood Patch and Clean-Up" in phase "announced" for 3 cycles | _call_ |
| C119-4 | math-imbalance | medium | Fruitvale | Fruitvale: decay [Sentiment -0.160, RetailVitality -2.95] — Sentiment now 0.07 (14 of 22, city median 0.09); RetailVitality now 13.18 (7 of 22, city median 9.76) — with no matching active initiative | _call_ |
| C119-5 | math-imbalance | medium | Chinatown | Chinatown: decay [Sentiment -0.050, RetailVitality -1.18] — Sentiment now 0.01 (20 of 22, city median 0.09); RetailVitality now 10.58 (9 of 22, city median 9.76) — with no matching active initiative | _call_ |
| C119-6 | math-imbalance | medium | Brooklyn | Brooklyn: decay [Sentiment -0.030, RetailVitality -0.64] — Sentiment now 0.02 (18 of 22, city median 0.09); RetailVitality now 8.21 (14 of 22, city median 9.76) — with no matching active initiative | _call_ |
| C119-7 | math-imbalance | medium | KONO | KONO: decay [Sentiment -0.060, HousingPressure +1.000] — Sentiment now 0.14 (8 of 22, city median 0.09); HousingPressure now 3 (15 of 22, city median 0) — with no matching active initiative | _call_ |
| C119-8 | math-imbalance | medium | Uptown | Uptown: decay [Sentiment -0.030, RetailVitality -1.77] — Sentiment now 0.27 (2 of 22, city median 0.09); RetailVitality now 15.37 (5 of 22, city median 9.76) — with no matching active initiative | _call_ |
| C119-9 | coverage-gap | medium | Citywide | Domain "faith" produced 5 events this cycle with zero Tribune coverage last cycle | _call_ |
| C119-10 | setback | medium | Fruitvale · INIT-003 | Initiative "Fruitvale Transit Hub Phase II — Visioning" fell back: design-phase → stalled | _call_ |

## Improvements

- C119-11: Remedy overshot expectation on Neighborhood_Map.RetailVitality: observed 2.01 (expected 0.02) — from prior "stuck-initiative"
- C119-12: Remedy overshot expectation on Neighborhood_Map.RetailVitality: observed 0.29 (expected 0.02) — from prior "production-imbalance"

## Anomalies

- [high] POPID POP-00053 income Δ 680% (100000 → 780000); peer move share 0% — triage `route-to-engine-debug` (high). _call_
- [high] POPID POP-00598 income Δ 781% (2700000 → 23800000); peer move share 0% — triage `route-to-engine-debug` (high). _call_
- [high] POPID POP-01258 income Δ 1426% (65000 → 991689); peer move share 0% — triage `route-to-engine-debug` (high). _call_
- [medium] Chinatown migration flow shifted -1 → 3 — triage `suppress-until-verified` (medium). _call_

## Baseline briefs

87 written; pass-through to the civic chain (`cron-civic-run` required input). Not hand-edited.

## Calls

Session calls (engine-sheet, 2026-12-06):

- C119-0 to C119-3 (four initiatives sitting in announced / vote-scheduled): world event — the council's pace; the civic chain carries them. No engine fault read.
- C119-4 to C119-8 (five hoods decaying with no matching initiative): world event — the hoods' own drift; briefs pass through to the civic chain as written.
- C119-9 (faith: 5 events, no Tribune coverage last cycle): world event for the newsroom; not an engine fault.
- C119-10 (INIT-003 Fruitvale Transit Hub Phase II fell back to stalled): world event.
- C119-11 / C119-12 (remedies overshot their expected RetailVitality move): mechanism note — the engine's remedy expectation is low against what it produced; no row opened this fire.
- POP-01258 Oscar Ruiz 65,000 -> 991,689: the engine's own rule — the owner's draw from Blue Lantern Bar's books (generationalWealthEngine off-heritage draw; his life line reads "the books raised the draw"; Business_Ledger BIZ-00036 revenue 4,007,221, 31 staff). World event. Whether that draw size is right for a bar is a sim judgment, put to the builder.
- POP-00053 Kevin Clark 100,000 -> 780,000 and POP-00598 Vladimir Gonzalez 2,700,000 -> 23,800,000: each equals the 2042 line of the player's contract on As_Player_Data ("2042 $780K", "2042 $23.8M"), the tab Step 1's card pull wrote this afternoon. No engine file reads Contract and the sports layer is skipped by every engine pay writer read so far; the writer is not identified. Route: gap log (judgment entry), engine-debug. Not hand-touched.
- Chinatown migration -1 -> 3: suppress-until-verified, as triaged; one cycle's flow.
- Step 1 for this fire is recorded fired-before-check: the pre-fire check read READY at 21:35Z (old rule, Carmen Mesa's two rows a warning); a re-run at 21:48Z, after the 21:46Z fire, wrote NOT READY. Runner fixed (48a9dc076).


