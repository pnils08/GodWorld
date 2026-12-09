# agy brief — diff review, pipeline.131 Cut 6 last two commits (research-build, 2026-12-08 night)

**Read-only. Do not edit any file. Write to `output/antigravity/2026-12-08-review-p131-cut6d-diff.md`.**

Worktree `/root/gw-p131-cut6` (branch p131-cut6). Two commits after your cut6c review (`output/antigravity/2026-12-08-review-p131-cut6c-diff.md`), neither reviewed:

- `d412431eb` — the housing-pressure phrase (`K.pressureText`) on the economy hood line and the liaison map line. Builder's word on the reverted grok commit `d27ce7c38` (branch `grok-d27ce7c38-for-review`): "Put 1 back, fold 2, hold 3 and 4". Builder's rulings: `docs/research/2026-12-08-grok-housing-pressure.md`. Engine source for the claim: `phase05-citizens/neighborhoodTrajectoryEngine.js:29`.
- `fa37585ab` — the Cycle's Oaks / A's game-result rows (first sentence + the fans' mood) and the UNDOCKED audience night land as facts on Sharon Okafor's lifestyle record. Builder 2026-12-08: "Oaks, A's, Undocked events can land but covered as lifestyle angle".

`git -C /root/gw-p131-cut6 show <sha>`. Data: `output/beats/*.jsonl` (C119 dump), `output/cron-compare/*_slice_c119.json`.

## Attack these

1. `pressureText`: does the phrase ever print where the engine would not call the block growing (decay, steady, missing trajectory)? Does the wording claim a direction the number did not take this Cycle? Is "fold 2, hold 3 and 4" what landed — nothing of grok's 3 or 4 slipped in? List the C119 hoods that get it on each desk.
2. Main reverted grok's economy commit; this branch edits the same file. Run `git merge-tree --write-tree main p131-cut6` and read the merged `scripts/buildEconomySlice.js` — is the result what the commit message says, with no grok line back in by accident?
3. Game nights on lifestyle: which Oakland_Sports_Feed rows are taken (types, leagues, Cycle filter)? Any trade, feature, other-league or A's off-season row that leaks? Is "first sentence" cut safely (a score like "128 - 120." or "Dr." / "St." mid-sentence)? Does a missing or bad feed file fail soft?
4. UNDOCKED night: the counts (lines, distinct citizens, top-5 hoods) — distinct by POPID? Any count that a reader could take as attendance at a real event (the Rhea class-2 risk the plan's Cut 5 scoped wording guards)?
5. Sports staying off non-sports desks: does any of this reach a seat other than Sharon's (shared kit helper, seeds, the city feed's `slice.facts`)? `scripts/cityFeedWriter.js:252` reads every slice's facts — say whether the new facts reach the W8 city feed and whether that matters.
6. Suites: `scripts/beatSlices.test.js`, `scripts/buildEconomySlice.test.js`, kit tests — run them on the branch; any pin that would pass with the fix removed?

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
