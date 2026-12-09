---
title: Brief — agy adversarial review of pipeline.124 diff (citizen wakes: whole week + own-memory tool)
created: 2026-12-03
type: brief
tags: [citizens, review, active]
pointers:
  - "[[../plans/2026-12-03-citizen-wakes-whole-week-and-memory]] — the plan under review"
---

# Brief for agy-rb: pipeline.124 diff review (read-only)

The diff is held as a patch, not on the live files: `output/research-build/2026-12-03-wakes/pipeline124-wake.patch` (lib/wakePerception.js, scripts/citizen-wake.js, scripts/citizenVoice.js). The new module is on main: `lib/citizenMemoryTool.js`, tests `lib/citizenMemoryTool.test.js`. Read the plan's Tasks and Changelog, then the patch against the current files. Do not edit code. Write findings to `output/antigravity/2026-12-03-review-pipeline124-diff.md`, each with file:line evidence, a severity (blocker / fix / note) and a concrete failure scenario. Verdict line at the top: SHIP / SHIP-WITH-FIXES / REWORK.

Attack specifically:
1. Containment: can any path make `search_my_memory` read a page other than `cp-<woken POPID>`? (executor closure, `searchPage_` / `recentPage_` tag handling in lib/citizenPage.js)
2. Week: `weekLinesFrom` — the dedup of log lines against cell lines (trailing `[…]` marks, untagged lines, `C<n>` milestone stamps), the data-string filter, the 30 cap. Any real LifeHistory_Log row shape that doubles or drops a line?
3. `shownLifeOf` with owed pins: does an owed event's line still count as shown (`owedShownSet` reads `c.life` after the change)? Day moments dedup against the new block?
4. The `lifeLogRows` memo: a failed read cached? Interviews (citizenVoice) that wake several citizens in one process — stale or shared state?
5. Readback: this Cycle's page entries shown whole (≤8) — any doc type that should not ride (tension, show, office-position are filtered upstream; check filings/grades for reporters)?
6. Tool loop through `openRouterToolLoop` (scripts/cron-desk-writer.js ~:1220): requiring that module from citizen-wake — any top-level side effect? Temperature, reasoning, the 260-token cap; the retry in `generateVoice`; a reply that is the model narrating a search (seen once on trial, folded — check the fold holds when the model asks for two searches in one turn).
7. Anything written to the page, Reflection_Intake, or the state files that differs from before for a citizen whose week is empty.
