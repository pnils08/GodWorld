# agy re-review — the door-knock fold and its tests (pipeline.110 Task 11 cut 2; engine-sheet, 2026-12-03)

**Read-only. Write only `output/antigravity/2026-12-03-rereview-canvass-fold.md`.** No scripts that write, no model calls, no test runs.

This is the one re-review of your read `output/antigravity/2026-12-03-review-canvass-cut2-diff.md`. Diff: `output/engine-sheet/2026-12-03-t11-canvass/fold-and-tests.diff` (commits `e9b0245a5` fold, `a8bba6675` tests; the switch `seatWake.CANVASS_LIVE` still empty). How each finding was taken: `docs/plans/2026-11-10-role-citizens-wake-as-themselves.md` §Task 11, "agy's read of cut 2 folded". Builder ruling since: "everyone is fair game" — no one is held out of the draw for who they are (only the seat herself); hospital care and custody stay out as not at home.

Attack:
1. **#1 `namedDoors`.** One door per resident by POPID and by name; a repeated unknown name; the cap of three counting only kept doors. Any input that still voices one resident twice, or drops a distinct resident she named.
2. **#2 the time limit.** `citizenVoice.js` `generate`: one `AbortSignal.timeout` across attempts; the check before each attempt; `r.json().catch` throwing on an aborted signal. Prove no caller without `timeoutMs` changes in any branch (signal null). An abort thrown by `fetch` itself (not the body) — what message reaches the door's `fault`? `canvassDoors.knockDoors`'s `DOOR_DEADLINE_MS` race: the timer cleared on every path; a door still running after its deadline — can it write, or touch the read memo after `withReadMemo` has restored?
3. **#3 the all-faults rule** in `seatWake.canvassMove`: every door faulted → not filed, not locked, move spent. A mix of faulted and unreached-by-name doors (no `fault`); a named door list where every name was unknown (no `fault`, all `reached: false`) — is that a knock (locked) as intended?
4. **The tests.** Does each test prove its name? In particular: the deadline test (does the hanging door really hit the race, or pass another way?); the runner test's order check (page, queue, residents) — would it fail if `commitDoors` ran before the page; the inert check (`off` toolset equals the old toolset, or only "no canvass"?); anything asserted that the stub makes true by construction.
5. **The ruling.** With "everyone is fair game": anything in the draw that still holds someone out by who they are, beyond the seat, hospital care and custody.

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
