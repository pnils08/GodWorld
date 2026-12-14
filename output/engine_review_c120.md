# Engine Review — C120

Drafted by `scripts/draftEngineReview.js` from `output/engine_audit_c120.json` (9 patterns), `engine_anomalies_c120.json` (38), `baseline_briefs_c120.json` (95), the execution log and the run-cycle record. The session writes the calls (§Calls). Written for the next engine session and the civic chain's reader: what is real, what is mechanism, what goes to engine-debug.

## Fire

- 135 phases, 166.4 s, 0 failed phase(s), 0 warning(s), 0 error(s) (`output/execution_log_c120.txt`, from the Engine_Run_Log record).
- Completed line: Cycle completed. Engine errors logged: 0; audit issues tracked: 0; rng draws: 37347
- Slowest: Phase11-MaintainLifeHistoryLog 31.2s · Phase10-ExecuteIntents 20.9s · Phase5-CitizenEvents 17.3s · Phase5-Advancement 12.0s · Phase5-HouseholdFormation 8.9s.
- Engine_Errors: 10 row(s), none for C120.
- Hand writes since C119 (Step 2.5): C119 close CLEAN.

## Scoreboard

married 6 · born 0 · promoted 0 · laidOff 2 · hired 0 · boughtHome 2 · soldHome 0 · forcedSale 1 · heritage 1.

## Findings

Each row is the record's own words; the id matches the desk signal's `finding C120-<i>`. The Call column is the session's.

| Id | Type | Sev | Where | Record | Call |
|---|---|---|---|---|---|
| C120-0 | stuck-initiative | low | West Oakland, East Oakland, Fruitvale · INIT-007 | Initiative "Oakland Youth Apprenticeship Pipeline" in phase "stalled" for 3 cycles | _call_ |
| C120-1 | stuck-initiative | medium | Grand Lake · INIT-009 | Initiative "Commercial Stabilization for Grand Lake" in phase "vote-scheduled" for 4 cycles | _call_ |
| C120-2 | stuck-initiative | low | Ivy Hill · INIT-011 | Initiative "Ivy Hill Revitalization Initiative" in phase "legislation-filed" for 3 cycles | _call_ |
| C120-3 | stuck-initiative | high | Dimond · INIT-012 | Initiative "Dimond Revitalization Initiative" in phase "announced" for 6 cycles | _call_ |
| C120-4 | stuck-initiative | medium | Ivy Hill · INIT-014 | Initiative "Ivy Hill Community Support Initiative" in phase "vote-scheduled" for 4 cycles | _call_ |
| C120-5 | stuck-initiative | medium | Laurel · INIT-015 | Initiative "Laurel Neighborhood Patch and Clean-Up" in phase "announced" for 4 cycles | _call_ |
| C120-6 | math-imbalance | medium | Laurel | Laurel: decay [Sentiment -0.270, RetailVitality -1.84] — Sentiment now -0.2 (21 of 22, city median 0.04); RetailVitality now 5.6 (22 of 22, city median 9.675) — with no matching active initiative | _call_ |
| C120-7 | math-imbalance | low | West Oakland · INIT-001 | West Oakland: decay [Sentiment -0.080, RetailVitality -1.67] — Sentiment now 0.32 (1 of 22, city median 0.04); RetailVitality now 14.03 (6 of 22, city median 9.675) — despite 1 active mitigator(s) [INIT-001] | _call_ |
| C120-8 | coverage-gap | medium | Citywide | Domain "faith" produced 5 events this cycle with zero Tribune coverage last cycle | _call_ |

## Anomalies

- [high] POPID POP-00154 income Δ -74% (280000 → 73758); peer move share 7% — triage `suppress-until-verified` (medium). _call_
- [medium] POPID POP-00223 income Δ -66% (153737 → 51900); peer move share 7% — triage `suppress-until-verified` (medium). _call_
- [medium] POPID POP-00252 income Δ -51% (123500 → 61000); peer move share 4% — triage `route-to-engine-debug` (high). _call_
- [medium] POPID POP-00256 income Δ -51% (103493 → 50400); peer move share 7% — triage `suppress-until-verified` (medium). _call_
- [medium] POPID POP-00267 income Δ -53% (96200 → 45500); peer move share 8% — triage `suppress-until-verified` (medium). _call_
- [medium] POPID POP-00273 income Δ -51% (123500 → 61000); peer move share 4% — triage `route-to-engine-debug` (high). _call_
- [medium] POPID POP-00341 income Δ -60% (74544 → 29818); peer move share 3% — triage `route-to-engine-debug` (high). _call_
- [medium] POPID POP-00512 income Δ -51% (200000 → 98600); peer move share 4% — triage `route-to-engine-debug` (high). _call_
- [medium] POPID POP-00546 income Δ -52% (152420 → 73758); peer move share 8% — triage `suppress-until-verified` (medium). _call_
- [medium] POPID POP-00640 income Δ -59% (126776 → 52000); peer move share 0% — triage `route-to-engine-debug` (high). _call_
- [medium] POPID POP-00643 income Δ -51% (123500 → 61000); peer move share 4% — triage `route-to-engine-debug` (high). _call_
- [medium] POPID POP-00646 income Δ -57% (114400 → 49000); peer move share 7% — triage `suppress-until-verified` (medium). _call_
- [medium] POPID POP-00648 income Δ -54% (212824 → 98000); peer move share 4% — triage `route-to-engine-debug` (high). _call_
- [medium] POPID POP-00651 income Δ -64% (127400 → 46500); peer move share 8% — triage `suppress-until-verified` (medium). _call_
- [medium] POPID POP-00724 income Δ -53% (142973 → 66868); peer move share 7% — triage `suppress-until-verified` (medium). _call_
- [high] POPID POP-00732 income Δ -70% (193607 → 58000); peer move share 6% — triage `suppress-until-verified` (medium). _call_
- [high] POPID POP-00773 income Δ 232% (39172 → 130000); peer move share 6% — triage `suppress-until-verified` (medium). _call_
- [medium] POPID POP-00786 income Δ -56% (102000 → 45000); peer move share 7% — triage `suppress-until-verified` (medium). _call_
- [medium] POPID POP-00802 income Δ 116% (30923 → 66868); peer move share 4% — triage `route-to-engine-debug` (high). _call_
- [medium] POPID POP-00809 income Δ 115% (31139 → 66868); peer move share 7% — triage `suppress-until-verified` (medium). _call_
- [medium] POPID POP-00851 income Δ -63% (299000 → 110000); peer move share 3% — triage `route-to-engine-debug` (high). _call_
- [medium] POPID POP-01122 income Δ -52% (94500 → 45000); peer move share 6% — triage `suppress-until-verified` (medium). _call_
- [medium] POPID POP-01151 income Δ 107% (103932 → 215000); peer move share 0% — triage `route-to-engine-debug` (high). _call_
- [high] POPID POP-01171 income Δ 371% (127400 → 600000); peer move share 0% — triage `route-to-engine-debug` (high). _call_
- [high] POPID POP-01172 income Δ 253% (127400 → 450000); peer move share 4% — triage `route-to-engine-debug` (high). _call_
- [high] POPID POP-01173 income Δ 332% (127400 → 550000); peer move share 7% — triage `suppress-until-verified` (medium). _call_
- [medium] POPID POP-01174 income Δ 184% (105600 → 300000); peer move share 2% — triage `route-to-engine-debug` (high). _call_
- [medium] POPID POP-01175 income Δ 138% (105200 → 250000); peer move share 0% — triage `route-to-engine-debug` (high). _call_
- [medium] POPID POP-01176 income Δ 186% (98000 → 280000); peer move share 6% — triage `suppress-until-verified` (medium). _call_
- [high] POPID POP-01177 income Δ 257% (98000 → 350000); peer move share 3% — triage `route-to-engine-debug` (high). _call_
- [medium] POPID POP-01178 income Δ 161% (115100 → 300000); peer move share 8% — triage `suppress-until-verified` (medium). _call_
- [high] POPID POP-01179 income Δ 308% (98000 → 400000); peer move share 0% — triage `route-to-engine-debug` (high). _call_
- [high] POPID POP-01180 income Δ 278% (105700 → 400000); peer move share 0% — triage `route-to-engine-debug` (high). _call_
- [medium] POPID POP-01182 income Δ 175% (127400 → 350000); peer move share 6% — triage `suppress-until-verified` (medium). _call_
- [medium] POPID POP-01183 income Δ 118% (96200 → 210000); peer move share 8% — triage `suppress-until-verified` (medium). _call_
- [high] POPID POP-01259 income Δ 981% (95896 → 1036968); peer move share 4% — triage `route-to-engine-debug` (high). _call_
- [high] POPID POP-01260 income Δ 1120% (78000 → 951571); peer move share 8% — triage `suppress-until-verified` (medium). _call_
- [medium] Rockridge migration flow shifted 0 → 5 — triage `suppress-until-verified` (medium). _call_

## Baseline briefs

95 written; pass-through to the civic chain (`cron-civic-run` required input). Not hand-edited.

## Calls

Session calls (engine-sheet, 2026-12-13):

- C120-0 to C120-5 (six initiatives sitting in stalled / announced / legislation-filed / vote-scheduled; INIT-012 Dimond six Cycles in announced): world event — the council's pace. City hall c119 ran after the C119 fire and has not moved these since (pre-flight: 9 rows with a NextActionCycle already past). The civic chain carries them. No engine fault read.
- C120-6 (Laurel: Sentiment 21 of 22, RetailVitality last of 22, no matching initiative; INIT-015 Laurel Patch and Clean-Up is the announced one, C120-5): world event — the hood's own drift; brief passes through as written.
- C120-7 (West Oakland easing from the top: Sentiment still 1 of 22): world event; INIT-001 is active there.
- C120-8 (faith: 5 events, no Tribune coverage last Cycle): world event for the newsroom; not an engine fault. Second Cycle in a row (C119-9).
- Income anomalies, 37 citizens — three groups, read against the pre-fire copy of the live ledger (the engine.379 bench's sync, 17:47 CST) and the C116–C119 audits:
  - At the fire, engine's own rule (3): POP-00341 Emilia Wurford 74,544 → 29,818, her life line "transitioned into retirement" (predicted on the 12-09 bench); POP-01259 Ellis Shaw 95,896 → 1,036,968 and POP-01260 Tara Kowalski 78,000 → 951,571, the owner draw summed over every business (engine.370; Shaw read as predicted, about $1.04M). World events.
  - On the sheet before the fire (26): the Income the audit calls new was already on the live ledger at 17:47, before the 18:28 fire; the C116–C119 audits and a 12-09 live copy carry the old figure. Among them the twelve hospital physicians and chiefs (POP-01171 … POP-01183, 210,000–600,000), Lila Mezran 280,000 → 73,758, three at 61,000, three at 66,868. Ruled 2026-12-13: a ledger true-up made during the week. In the world: companies aligned their pay scales on tax day (C120, the first property-tax day). World event.
  - Both (8): POP-00223, -00256, -00267, -00512, -00640, -00646, -00648, -00651 — trued up before the fire and moved again at it (e.g. Rafael Brannie 153,737 → 44,000, → 51,900 at the fire). Same event; the fire's own step on these eight is not attributed in this session (gap log).
  - No written record of the true-up (DEPLOY_HISTORY / ROLLOUT) was found; the gap log carries that.
- Rockridge migration 0 → 5: suppress-until-verified, as triaged; one Cycle's flow.
- Fire: 135 phases, 166.4 s, unbroken, 0 errors. Carmen Mesa's two press notes and Leo Valdez's mint are read at Step 5.56 and in the gap log (engine.379, engine.402).


