# agy brief — plan review, pipeline.134 storyline loop slim (research-build, 2026-12-13)

**Read-only. Do not edit any file. Do not run any cron, wake, sandbox or sheet-writing script. Do not run scripts/buildWorldSummary.js (a guard holds it to the cycle chain). Write to `output/antigravity/2026-12-13-review-p134-plan.md`.**

Plan: `/root/GodWorld/docs/plans/2026-12-13-storyline-loop-slim.md` (Ground truth G1–G12, Tasks 1–6, Acceptance). Code is main.

Approved, not to be argued: whatever in the storyline loop serves no purpose goes; whatever is live stays.

## Attack only these

1. **G3/G4 — is the ledger really load-bearing?** scripts/buildWorldSummary.js:885-1005 (`buildStorylineRegistry`): list every way a Storyline_Ledger row changes the registry (closed-stage entries :971-998, `coverage` :999-1004, `hasLedgerRow`). Is any of it already supplied elsewhere — e.g. the civic lane's movement seed against `engine_audit_c<N-1>.json` (:1363-1380)?
2. **Task 2 — removing the 97 legacy rows changes nothing.** The plan claims ledger rows are read only by engine id (`^([A-Z]+-\d+):(.+)$` at :975, `ledgerById.get(e.id)` at :1001). Check every reader of the tab for a path where a `hood-citizen-kind` slug row still matters: buildWorldSummary.js:1583 → :1477; scripts/cron-saturday-run.js `mergeStorylineLedger` (:745-830, row indexes `sheetRow`), `stepSignals` (:1000-1031), `stepAttach` (:899-990); dashboard/server.js:2314-2335; scripts/post-cycle-review.js:88-105; scripts/queryLedger.js:657; scripts/cron-desk-run.js `storylineTagFor` (:1312-1320) and `resolveStoryline`. Could rewriting the tab between runs break the next Saturday upsert (row positions, header row, a blank row)?
3. **G6 — the signal file kept.** Is `output/storyline_signal_c<N>.json` read by anything the plan missed (scripts, skills under .claude/skills, agents under .claude/agents, dashboard)?
4. **G8 / Task 3 — lib/mags.js:282-310.** Is the `activeStorylines` block dead in every caller of `loadCitizenKnowledge`? Does any `_summary_c*.json` writer still emit `activeStorylines`?
5. **G9 / Task 4 — engine types.** applyStorySeeds.js:316-324, storyHook.js:155-165, utilities/bylineEngine.js:120-155, utilities/priorityEngine.js (storyline mentions): any producer of `storyline-followup|active|question` seeds or `storyline-dormant|priority|mystery|density` hooks left anywhere (engine or Node)? Would removing the map entries change any output when no such type arrives?
6. **G11 / Task 6 — dashboard.** dashboard/src/App.jsx:174 asks `status=active`; server.js filters on equality. Confirm no row can ever carry `active`; is `open` the right word, and does anything else call `/api/storylines`?
7. Anything in the plan wrong at the line, or anything dead in the loop the plan missed.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
