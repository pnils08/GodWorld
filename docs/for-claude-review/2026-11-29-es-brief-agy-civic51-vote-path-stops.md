# agy brief — civic.51 fold of your Task 0 review: adversarial diff read (engine-sheet, 2026-11-29)

**Read-only. Write only `output/antigravity/2026-11-29-rereview-civic51-vote-path-stops.md`.**

Commit `f22a449b3` — `phase05-citizens/civicInitiativeEngine.js`, `scripts/applyTrackerUpdates.js`. It folds your F1, F2, F3, F5 (`output/antigravity/2026-11-29-review-civic51-vote-at-its-date.md`). Builder 2026-11-29: "stop letting the engine run with broken logic ... the engine should crash on shit like that." The base it lands on is PROD stage 92 (`9bdb1a971`). The C118 live fire is today and this is meant to be on it.

What changed:
- `civicTrackerUnreadable_` + `civicCycleCell_` (new, above `runCivicInitiativeEngine_`): before any row is touched, throw on a Status outside the twelve, a VoteCycle not blank / `-` / whole number, a Type outside the seven on a row with an open Status, a vetoed row without an override date.
- Status and Type trimmed (main loop, override loop). `voteCycle` read through `civicCycleCell_`.
- Overdue: proposed / active / pending-vote with 0 < VoteCycle < cycle → VoteCycle rewritten to the fire, note added, vote held. Ladder: `voteCycle > cycle` only. Override loop: a date behind the fire is held.
- `resolveCouncilVote_` returns `yesVotes` / `noVotes`; `checkMayoralVeto_` throws without them.
- `applyTrackerUpdates.js` G-PREP1: an emitted VoteCycle must be digits and > cycle, else warned and not written (falls to the cycle+1 stamp).

Attack — the live fire is the stake; a wrong throw takes every initiative out of C118:
1. Can the validation throw on a cell that is legitimate today? The live tracker (`output/engine-sheet/2026-11-29-c51/before-full.json`, 14 rows): every Status, VoteCycle, Type, OverrideVoteCycle as `getValues()` returns it (numbers vs strings, a Date-formatted cell, `VoteRequirement` is not checked). Any Status value any writer can produce that is not in `CIVIC_TRACKER_STATUS_` — search every writer of Initiative_Tracker Status (engine files, `scripts/`, `lib/`, seeds, `manualRunVote`).
2. Any Type a writer mints that is not in `CIVIC_TRACKER_TYPE_` on an open-status row.
3. The overdue block: any row it now votes that must not be voted (a `delayed` retry, the `visioning-complete` reschedule, a staged row, a row whose date the Sunday fold legitimately leaves behind). Rewriting VoteCycle — which readers of VoteCycle change (`getInitiativeSummaryForMedia_`, the stage model's `voteCycle`, treasury, `cron-civic-run.js`)?
4. The override loop change (`> cycle` continue): a vetoed row at the fire it was vetoed, a vetoed row whose override already ran.
5. `checkMayoralVeto_` throw: every caller and every result shape that reaches it (`manualRunVote`, the renewal vote at `:681`-ish, a school-board result). The margin term now applies: does the clamp or any reader assume the old probability?
6. `applyTrackerUpdates.js`: a legitimate emitted VoteCycle now refused (a number type, `cycle+1` as a string with spaces, the call-vote / petition staging path); callers that read `updates.VoteCycle` (the Status edge `stampsVote`).
7. Anything half-done: a throw after a partial in-memory mutation, a second raw read of the same cell left untrimmed, a test that now asserts the old behaviour.

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
