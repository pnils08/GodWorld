# Brief for agy — pipeline.121 tasks 7–15 diff review (research-build, 2026-11-29)

Your three reviews today (Carmen, the remaining media crons, the first pipeline.121 diff) were checked against the code and built. The plan says what was built, held and dropped, each with its reason: `docs/plans/2026-11-29-reporter-tools-and-filing-records.md` (Tasks 7–15, Reviews reconciled, Changelog). Read it first.

Review the diff: `git diff 4e18e9b1f..fd11e5062 -- scripts/`

Adversarial questions, against the code:
1. `cron-saturday-run.js` — `isCodeRenderedBrief` now ignores `fact-list`; `loadStagedSet` writes `kept-out-c<N>.json`; `stepDaily` posts `lateFilings` of the last Cycle. Can a late filing double-post, post a canon-violation, or be retracted by a later sweep?
2. `cron-desk-run.js` — the draft set aside before each write (renamed `.prior-<ms>.md`); `collectQuoteAsks` interviewing an official a seat reporter targeted; `undockedRecordLines` reading `.story`. Any reader that now finds the wrong draft, or an interview packet built from an office-record candidate that breaks downstream (W3, Rhea, INTAKE)?
3. `cron-desk-writer.js` — `SEAT_SHEET_TABS`, match-only people tabs, `OriginGame` dropped, own-row match, `newestWithin`. Any path where a seat run reads a tab it should not, or where the dropped column shifts a later index?
4. The slice builders (`buildSafetySlice`, `buildSchoolsSlice`, `buildOpinionSlice`, `buildTransitSlice`, `buildEconomicSlice`, `buildCivicDomainSlice`) — the round-robin and share changes. Any case that now drops something the old order kept, or exceeds a downstream cap?
5. `compactCycleOutput.js` part archives — can it delete a file that is not in a verified archive, or loop?
6. `preSaturdayCoverageSweep.js`, `deliver-articles.js`, `notebooklmDailyNews.js`, `cron-rhea-gate.js`, `sweepCanonIngest.js`, `gridironFeedQuestions.js`, `buildLivesSlice.js` `releaseUnfiled` — any regression the changes introduce.

File: `docs/for-claude-review/2026-11-29-agy-pipeline121-tasks7-15-review.md`. Verdict line plus numbered findings, each with file:line and input → wrong output. Read-only on code.
