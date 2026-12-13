# agy brief — plan review, engine.398 crime has victims (research-build, 2026-12-13)

**Read-only. Do not edit any file. Do not run any cron, wake, sandbox or sheet script. Write to `output/antigravity/2026-12-13-review-e398-plan.md`.**

Plan: `/root/GodWorld/docs/plans/2026-12-13-crime-has-victims.md` (Ground truth V1–V8, Design 1–8, the approved lines, Acceptance). Ground-truth map: `output/research-build/2026-12-13-e398-ground-truth.md`. Code is main (engine.400 is live: crime kinds on `S.crimeMetrics.byNeighborhood[h].kinds`).

Ruled, not to be argued: the rate (the named police-call size, per hood and kind); property = ticket-scale money, violent = treated and sent home with no hospital stay, disorder = a rough night; the 24 lines word for word.

## Attack only these

1. **Design 1 — own stream.** Will a pass on `ctx.rngFor` with the resident pick and `eclUrnPick_` on that stream leave every other draw of the week unchanged? Does `eclUrnPick_` persist urn state anywhere another pass reads (S.*, PropertiesService, the ECL tab)? Any hidden `ctx.rng` / `Math.random` on the path (cityChargeNetWorth_, story hook, queueAppendIntent_)?
2. **Design 2 — eligibility.** Read every exclusion against the code: careJusticeResidentIndex_, CARE_VISIT_CARE_STATES, age, `S.conductEvents`. Anything that can still pick someone the lines cannot be true of?
3. **Design 3 — work-fitting.** Are the three marked lines the only ones assuming a job? Will `workLinePool_`-style filtering work when the pool comes from the ECL urn rather than an array?
4. **Design 5–6 — writes.** Money edges (blank / unreadable NetWorth, DebtLevel cap, GAME clock); the `Crime-Hurt` tag through every place that lists tags (Care-Visit recipe, GT G45); `S.careVisitSources` from Phase 5 — does the visit pass accept a source that is not the ambulance, and does it then double-count or write a second line? Does a violent victim's visit change any census balance?
5. **Phase placement.** Both entry points (godWorldEngine2.js ~:780 and ~:2513): is "after conduct, immediately before CareVisits" reachable as one slot in both, and does anything between conduct and there move the kind counts?
6. Anything in the plan wrong at the line.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
