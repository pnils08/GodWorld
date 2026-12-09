# agy brief — attack the diff: engine.369 Cut 1 (engine-sheet, 2026-12-08)

**Read-only. Write only `output/antigravity/2026-12-08-review-e369-cut1-diff.md`.** No scripts, no sheet reads, no tests, no network.

Diff: `git diff main..e369-cut1` (branch `e369-cut1`; engine files `phase02-world-state/commuteFlowEngine.js`, `phase05-citizens/educationCareerEngine.js`, `phase05-citizens/generateCitizensEvents.js`, `phase05-citizens/generationalWealthEngine.js` (comment only); tests `scripts/commuteFlowEngine.test.js`, `scripts/retiredCareerMobility.test.js`, `scripts/retiredNoCoworkers.test.js`). Plan: `docs/plans/2026-12-08-retirement-is-a-whole-life-change.md` Task 1. Bench: `output/engine-sheet/2026-12-08-e369-cut1-bench/RESULTS.md`, `commutePredict.js` / `.json`.

Attack:
1. Each engine edit: an input where it does the wrong thing (Status spellings and whitespace on the live sheet, a hospitalized or detained retiree, a blank Status, GAME-clock rows, a Retired row with SELF_EMPLOYED / UNTRACKED / blank key). Does the commute change alter any count another reader depends on (`S.commuteFlowStats`, `S.commuteInbound`, `applyCityDynamics.js`, `updateTransitMetrics.js`)?
2. The random stream: which later draws move because Retired rows no longer roll the stagnation hook, and does anything assert on them?
3. The three tests: trick tests, weakened asserts, a case that would pass on the old code. The brace-matching lift in `retiredNoCoworkers.test.js` — can it silently test the wrong text?
4. The proof: the bench commute line equals the offline prediction for the candidate (843 / 367 / 242) and not stage 104's (830 / 380 / 255). The stagnation skip and the coworker line are proven offline only. Is anything claimed that is not shown?

Each finding: file:line, input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD. Short.
