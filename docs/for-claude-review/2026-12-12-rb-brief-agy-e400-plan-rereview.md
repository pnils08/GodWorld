# agy brief — re-review of the fold, engine.400 crime record true-up (research-build, 2026-12-12)

**Read-only. Do not edit any file. Do not run any cron, wake, sandbox or sheet script. Write to `output/antigravity/2026-12-12-review-e400-plan-rereview.md`.**

Your HOLD (`output/antigravity/2026-12-12-review-e400-plan.md`) was checked claim by claim and folded. Re-read the plan `/root/GodWorld/docs/plans/2026-12-12-crime-record-true-up.md` (G12–G16, Design 1–7, Acceptance, Open questions). Code is now on `main` in `/root/GodWorld` (engine.399 landed; PROD stage 134).

Ruled since your review (owner, not to be argued): petty crimes dropped; three kinds — the week's total unchanged, split by the three levels' shares (C119: 47 / 35 / 52); fines by kind — disorder minor, property serious, violent grave.

## Attack only these

1. **Design 1's field list.** `crimeAddCitizenIncident_` must move every fixed field together. Is anything missing from the list: the arrest carry (`demand.arrestCarry`), `demand.city` totals (charges, judicialIntakes, reportedIncidents, reportedClearance), the reader context's `reportingGap` / `incidentTrend`, the category totals, `S.crimeMetricsRowCells`, anything the cop-car pass or story seeds already read and cannot un-read? Is "reported +1 when cleared, else re-derived from the rate" coherent with engine.399's arithmetic, or can it make reported > incidents or move ReportedClearance for the modelled arrests?
2. **Design 2's guards.** Is "no clearance draw for a citizen in custody / with an open case / arrested this Cycle / in a hospital state" readable in Conduct from what is in memory at that point (which fields, file:line)?
3. **Design 3 — the three-way split with a carried remainder.** Where does the remainder live between Cycles (a Crime_Metrics column, the census carry ring, PropertiesService)? Does a carried remainder survive a checkpoint resume and a bench resync? Does a split by levels that includes the quality-of-life level contradict anything the engine or a reader already says (G12)?
4. **Design 4 — fines by kind.** Check the claim "named defendants are fined on the same three levels at the same rates": what gravity mix do named arrests actually draw (the chaos outcome table and its weights, file:line), and is every violent chaos outcome grave? Does anything read the COURT line or the treasury balance in a way that a 2.6× court take would trip (budget gates, initiative funding, a desk's threshold)?
5. Anything in the fold that is wrong at the line.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
