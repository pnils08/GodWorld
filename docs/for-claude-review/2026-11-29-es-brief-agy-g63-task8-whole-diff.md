# agy brief — governance.63 Task 8: the whole diff, one read (engine-sheet, 2026-11-29)

**Read-only. Write only `output/antigravity/2026-11-29-review-g63-task8-whole-diff.md`.** No step scripts, no sheet writes, no dump.

Range: `git diff e6025b555..HEAD -- scripts/runCycle.js scripts/preflightInputCheck.js scripts/preMortemScan.js scripts/engine-auditor scripts/rateEditionCoverage.js scripts/persona-map.json scripts/dumpBeatTabs.js world-view/build.js .claude/skills/run-cycle/SKILL.md`. Plan: `docs/plans/2026-11-29-run-cycle-serves-the-crons.md` (tasks table, §Vetting — every earlier claim of yours and what was done with it).

New since your Task 5 read:
- `48e542b94` — faith is its own coverage row (builder: "Faith now"): `FAITH` on the rater's list, the faith seat's `coverageDomain: FAITH` in persona-map (beatDomain untouched), the detector's faith → community map removed, pre-flight accepts every domain the rater may write.
- `c0c57523a` — your Task 5 findings folded: business asked as ECONOMIC, detectorNotes for a blind list / an unmeasured domain, the removal comment corrected.
- `81cf08649` — Task 6: reader search, nothing cut, SKILL reader lines trued.
- `5991005ce` — Task 7: Chaos_Cars in the beat dump; the week page reads the tab, summary scrape as fallback.

Attack:
1. FAITH end to end: every reader of `Edition_Coverage_Ratings.Domain` and of the rater's output (`applyEditionCoverageEffects.js` DEFAULT_RULE path and its domainBalance / trigger writes, `v3DomainWriter`, Domain_Tracker, `generateBaselineBriefs.js:84-91`, the dashboard, grading, `buildWorldSummary`) — does an unknown-to-the-engine `FAITH` row break, get dropped, or write a cell / header somewhere. Every reader of `persona-map.json` — does a new `coverageDomain` key trip a schema or an iteration. Section-header editions: does a faith piece under a `CULTURE & COMMUNITY` header still land COMMUNITY (section wins over byline) so the FAITH row never appears.
2. The SKILL against the code, step by step: order line, each gate text, the reader table — any sentence the runner does not do.
3. Interactions between the tasks: pre-flight's and the post-fire check's coverage rules after FAITH; `postFireGate` on a C119 dump that now has `Chaos_Cars` in `meta.rows` (rosterGate, the tab-count wording); `chaosRowsFromDump` vs `worldViewCheck.js`'s own chaos comparison against the summary (same rows, same order? a row the summary prints differently).
4. Anything in the range that fails open, swallows an error, or was weakened to pass (asserts, tests).

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
