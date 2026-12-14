# agy brief — diff review, media-seen re-base + pipeline.134 Task 4 (research-build, 2026-12-13 evening)

**Read-only. Do not edit any file. Do not run any cron, wake, sandbox, clasp or sheet-writing script. Write to `output/antigravity/2026-12-13-review-i22d-diff.md`.**

Branch `i22-seen-p134` in the worktree `/root/gw-i22-seen`. Diff to review: `git -C /root/gw-i22-seen diff main..i22-seen-p134 -- phase05-citizens phase07-evening-media utilities` (5 Apps Script files). Apps Script runs all files in one flat namespace.

Two parts:

- **A — the media-seen line merged onto newer code.** Commit `ca9ea7160` (reviewed earlier against an older base) merged onto main at `89a9b8efe`. Since that base, main changed `phase05-citizens/processAdvancementIntake.js` twice in `processMediaUsage_`: engine.405 (`S.paperLastCycleByPop`, the paper's naming as a fame-fade clock) and engine.379 (a press note for a citizen archived off the ledger is logged under his POPID and cleared). Plans: `docs/plans/2026-12-13-broken-code-sweep.md` (line ~117–119), ruled behaviour: a featured / profiled Citizen_Media_Usage row, not in a hard light (Sentiment negative), one unique ledger match, not deceased → one line on the citizen's record and one LifeHistory_Log row, once per kind per citizen per pass; nothing else moves (no UsageCount, tier or fame change).
- **B — pipeline.134 Task 4.** Plan `docs/plans/2026-12-13-storyline-loop-slim.md` Task 4 / G9: the storyline-* seed and hook type entries out of `applyStorySeeds.js` (seedToSignal), `storyHook.js` (domainSignals), `utilities/bylineEngine.js` (format maps + the storyline-active branch, self-tests), and `setupStorylineValidation_` out of `mediaRoomIntake.js`.

## Attack only these

1. **A × engine.405 / engine.379 in one function.** Read the merged `processMediaUsage_` whole. Does the media-seen path interact wrongly with the archived-citizen press-note door (engine.379) or the `S.paperLastCycleByPop` pass (engine.405)? E.g. a featured row for an archived citizen, a row both paths touch, a row whose Processed mark one path sets before the other reads it, `ledgerUpdates` / `rowIdx` indexes shifted by either. Give a breaking input row if you find one.
2. **A — once and only once.** Two featured rows for one citizen in one pass; a featured and a profiled row for one citizen; a featured row already Processed=Y; a manual run (`ctx.manualRun`); a featured row whose name matches two ledger rows. Does each give the ruled count of lines (1 / 2 / 0 / direct append / 0)?
3. **B — no output change.** After the removals, can any seed, hook or byline result differ for a type that still arrives? `inferSeedFormat_` now falls to 'supplemental' for an unknown type and `INTERVIEW_SEEDTYPES` is empty: is 'interview' format reached anywhere else, and does anything (engine or Node: `scripts/`, `lib/`, `dashboard/`) still produce or key on a storyline-* type or call `setupStorylineValidation_`?
4. **B — the self-tests.** In `utilities/bylineEngine.js` the GENERAL+supplemental probes switched from `storyline-followup` to `signal`, asserts unchanged. Is that the same test (same format class, same expected scores), or did it weaken anything?
5. Anything else wrong at the line in the 5-file diff.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
