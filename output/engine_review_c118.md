# Engine Review — C118

Drafted by `scripts/draftEngineReview.js` from `output/engine_audit_c118.json` (9 patterns), `engine_anomalies_c118.json` (0), `baseline_briefs_c118.json` (119), the execution log and the run-cycle record. The session writes the calls (§Calls). Written for the next engine session and the civic chain's reader: what is real, what is mechanism, what goes to engine-debug.

## Fire

- 132 phases, 208.2 s, 0 failed phase(s), 0 warning(s), 0 error(s) (`output/execution_log_c118.txt`, from the Engine_Run_Log record).
- Completed line: Cycle completed. Engine errors logged: 0; audit issues tracked: 0; rng draws: 38267
- Slowest: Phase11-MaintainLifeHistoryLog 44.0s · Phase10-ExecuteIntents 31.9s · Phase5-CitizenEvents 14.9s · Phase5-Advancement 13.1s · Phase5-HouseholdFormation 9.5s.
- Engine_Errors: 10 row(s), none for C118.
- Hand writes since C117 (Step 2.5): C117 close CLEAN.

## Scoreboard

married 0 · born 0 · promoted 0 · laidOff 0 · hired 0 · boughtHome 2 · soldHome 2 · forcedSale 0 · heritage 1.

## Findings

Each row is the record's own words; the id matches the desk signal's `finding C118-<i>`. The Call column is the session's.

| Id | Type | Sev | Where | Record | Call |
|---|---|---|---|---|---|
| C118-0 | stuck-initiative | medium | Dimond · INIT-012 | Initiative "Dimond Revitalization Initiative" in phase "announced" for 5 cycles | _call_ |
| C118-1 | math-imbalance | medium | Rockridge | Rockridge: decay [Sentiment -0.030, HousingPressure +0.500] — Sentiment now 0.05 (18 of 22, city median 0.1); HousingPressure now 4 (16 of 22, city median 0) — with no matching active initiative | _call_ |
| C118-2 | math-imbalance | high | Piedmont Ave | Piedmont Ave: decay [Sentiment -0.180, RetailVitality -1.41, HousingPressure +1.000] — Sentiment now 0.04 (20 of 22, city median 0.1); RetailVitality now 14.16 (6 of 22, city median 9.61); HousingPressure now 2.5 (15 of 22, city median 0) — with no matching active initiative | _call_ |
| C118-3 | math-imbalance | medium | Glenview | Glenview: decay [Sentiment -0.030, RetailVitality -1.01] — Sentiment now 0.09 (13 of 22, city median 0.1); RetailVitality now 5.2 (22 of 22, city median 9.61) — with no matching active initiative | _call_ |
| C118-4 | coverage-gap | medium | Citywide | Domain "faith" produced 5 events this cycle with zero Tribune coverage last cycle | _call_ |
| C118-5 | production-imbalance | medium | Downtown, Laurel, West Oakland, Fruitvale, Jack London, Rockridge, Adams Point, Grand Lake, Piedmont Ave, Chinatown, Brooklyn, Glenview, Dimond, Ivy Hill, San Antonio, KONO, Lake Merritt, Uptown, Baylight District, East Oakland | 20 neighborhoods report migration flow with zero economic events this cycle | _call_ |
| C118-6 | setback | medium | Downtown · INIT-008 | Initiative "Downtown Economic Revitalization" fell back: vote-scheduled → stalled | _call_ |
| C118-7 | setback | medium | Ivy Hill · INIT-013 | Initiative "Ivy Hill Community Revitalization" fell back: announced → stalled | _call_ |

## Improvements

- C118-8: Adams Point sentiment rose 0.17 (-0.06 → 0.11)

## Anomalies

- none.

## Baseline briefs

119 written; pass-through to the civic chain (`cron-civic-run` required input). Not hand-edited.

## Calls

Read against live after the fire (2026-11-29, engine-sheet). World event = the engine's output, it stands. Mechanism = the reading is made by how something is counted or written, not by the city.

- **C118-0 INIT-012 announced 5 cycles** — world event. Its NextActionCycle is still 117: city hall did not act on it (nor INIT-014) at the C117 Sunday run. The civic chain's to pick up.
- **C118-1 Rockridge, C118-2 Piedmont Ave, C118-3 Glenview decay** — world events. No initiative covers any of the three; that is the finding, as read.
- **C118-4 faith: 5 events, zero coverage** — mechanism. The Tribune ran a faith piece at C117 (Elliot Graye, "Three Rooms, One Week"); the coverage rater files a piece under its reporter's domain and his is COMMUNITY, so no `faith` row can exist on Edition_Coverage_Ratings. Not a gap in the paper. Routed: run-cycle alignment list (coverage domains vs the auditor's event domains).
- **C118-5 20 hoods with migration flow and zero economic events** — mechanism until shown otherwise: 20 of 22 hoods is the detector's definition of an economic event, not twenty quiet economies (6 Business-Gain rows and 16 promotion moments landed this fire). Routed: engine-debug, the detector.
- **C118-6 INIT-008, C118-7 INIT-013 fell back to stalled** — mechanism with a real cost. Both are unvoted proposals (Status proposed, Stage Proposed); the C117 Sunday apply wrote ImplementationPhase `stalled` on them, and Phase2-InitiativeEffects and the approval pass read that phase without asking whether the row ever passed, so Downtown and Ivy Hill and the seats were docked at this fire as if a passed project had stalled. The dock stands (engine output). Routed: civic.51.
- **C118-8 Adams Point sentiment +0.17** — world event.

Not in the audit, read on live:
- INIT-009 voted at this fire: Status passed, Stage Funded. Its ImplementationPhase still reads `vote-scheduled`. Routed: civic.51 (the read this fire owes).
- Five mints: Tommy Fry POP-01255, Bobby Hendricks POP-01256, Norman Kirkland POP-01257 (Downtown, builder 2026-11-29), Oscar Ruiz POP-01258, Ellis Shaw POP-01259. A mint's log row carries EventTag `Promotion` — 7 rows this fire are arrivals, not promotions; the scoreboard's `promoted 0` is right because it reads the citizen's own line. Gap log.
- Edition_Coverage_Ratings C117: 5 rows, all Processed TRUE (re-landed before the fire after the rater fix, `935adfe97`).
- LifeHistory_Log trimmed for the first time: C106 archived, 44.0 s (bench 83 s). Total 208 s, no checkpoint. World_Config tailReserveMs raised 60000 → 150000 before the fire (builder 2026-11-29: "1 - 150").
- The engine seeded its engine.356 / engine.360 World_Config keys itself (294 → 322 rows; ownerDrawShare 0.5).
- Scoreboard: married 0, born 0, hired 0, laid off 0 for the week.

