# pipeline.110 Task 11 — the District 5 seat build spec, cut 1 (engine-sheet, 2026-12-01)

One spec, as the plan stands after two agy reads and the builder's three calls (`docs/plans/2026-11-10-role-citizens-wake-as-themselves.md` §Task 11). Where the plan's earlier text disagrees, this file holds. **Canvass is not in cut 1** (its design waits on the builder's word and an agy read).

## Acceptance (the first test written, the last one passing)

**Inert until switched.** With the seat list empty: the 14 workers, the nine seats and the Mayor on the old path, the reporters (`cron-desk-writer.js` tool loop, `workerAsk.js`), the Thursday work wake, the Sunday hearing and the floor behave exactly as before — same prompts, same tools, same gate verdicts, same records. A test proves it for: `validateDatawakeMoves` on a seat's legacy moves, `openRouterToolLoop` defaults, `askWorker`'s asker line for a reporter, `autoPackages` for COUNCIL-D5, `civicFloor` system turn, `runDatawake --dry-run` rota.

With COUNCIL-D5 in the list: she wakes once on her weekday turn on the seat template; never on `workerRota`; not in `autoPackages`; the floor opens her with the seat system turn; the Sunday hearing unchanged (`voiceIdentity` untouched).

## The switch

`scripts/seatWake.js` exports `SEAT_LIVE` (a Set, **empty** in cut 1 — COUNCIL-D5 goes in only on the builder's word) and `isSeatLive(officeId)`. `workerWake.FILLS` / `hasFill` are not touched for seats. Readers changed on purpose:
- `cron-civic-run.js runDatawake`: all three branches (`--dry-run` ~:3929, `--no-write` ~:3958, live ~:3970) send a live seat to `runSeatDatawake`; `datawakeRota` keeps her (elected rota); `workerRota` never takes her.
- `cron-work-wake.js autoPackages` (~:318): skips a live seat.
- `civicFloor.js` (~:214): a live seat's system turn = `seatWake.identity(...)`; others unchanged.
- `voiceIdentity` (Sunday): unchanged.

## The wake (`seatWake.buildWake({ officeId, cycle, officeMap, date, deps })`) — every read through `deps`

System turn: `workerWake.whoTheyAre` line (sheet + office sheet + temperament) · blank · the job sentence + `RECORD_DUTY` · memory gathered from her page (`gatherMemory`). No persona file, no faction or tone line.

Job sentence (COUNCIL-D<n>, district hoods from `lib/districtMap.js`): "You hold District 5 on the city council — East Oakland. Your job is your district: what its people need, how it is doing, and what the city builds and runs there. You bring motions for your district to the council floor and you cast a ballot on every motion put to it; you answer for your district and your record when the Mayor, the council or the press ask. Your approval is your district's judgment of you."

User turn, in this order, each block the tab's own rows titled by what they are (nothing picked, ranked or worded); each block also in `records` for `record_read`:
1. **Your approval** — Civic_Office_Ledger row `Approval`; last Cycle's from `output/beats/prev/Civic_Office_Ledger.jsonl` (when its Cycle is cycle−1); the engine's own line for this Cycle from the live **Ripple_Ledger** (`CauseType` `approval-shift`, `CauseId` = office id, `Cycle` = cycle; `CauseDetail` whole); "A challenger is named below 40; below 30 the challenger takes the seat." (mirror `CHALLENGER_NAMED_BELOW_` / `SEAT_LOST_BELOW_`, `phase05-citizens/updateCivicApprovalRatings.js:1462-1463`, with a test that reads the engine file and fails when they part).
2. **<hood>, Cycle N** — Neighborhood_Map row, every column, last Cycle's value beside each (beats/prev), for each hood of her district.
3. **Its people** — Neighborhood_Demographics row per hood.
4. **What <hood>'s residents put on the record** — every Reflection_Intake row (any tag) by a resident located in her hoods off `output/simulation_ledger_snapshot.jsonl` (child areas folded), office holders and job dayparts out (`lib/jobStatementRows.isJobDaypart`), last 3 Cycles, newest first; "none in Cycles X–N" when none; unreadable said as unreadable.
5. **What the city runs in your district** — Initiative_Tracker rows whose AffectedNeighborhoods name a hood of hers (every column the row has); City_Treasury `EXPENSE` rows whose `Note` begins `D<n> ` (M20 (2); none on live yet — say none).
6. **The council floor** — only when `lib/civicMolds.loadMoldsFromBeats(ROOT)` is on: motion rows waiting a vote; each kind with `moldLine`; the city's balance (`treasuryLine`). When off: the eight categories with their bands (`lib/initiativePhaseContract.js` PROPOSAL_CATEGORIES / BUDGET_BANDS).
7. **Mara's question to you** — only when a confrontation is open to her: its text.
8. **What you have done and said on the record** — her moves by POPID folded last-line-wins (as `loadMoveLedgerFolded`, `cron-civic-run.js:3276`), each with its status; her ballots from the tracker's `Ballots` cell (with each motion's Status); her last statement (`lastReport` accepting `seat/1`); "none yet" where none.
9. Task, last: "Cycle N, a working day in your seat. Your reply goes on the record as your statement, exactly as you give it."

## Tools (described; nothing says when to use one)

Reads: `record_read` (her blocks, every Cycle), `neighborhood_read`, `sheet_read`, `citizen_lookup`, `canon_recall`, `memory_recall` — the worker's, reused. `ask_worker` — `workerAsk.js`, with the asker's whole line passed by the caller ("Councilmember Janae Rivers, District 5"; a reporter's line unchanged — default stays ", Bay Tribune"); the description follows the asker (no "you may quote them" for a seat); her record keeps each answer whole.

Moves (each a tool; validated **when called** with the seat's full gate context — exactly what `runDatawake:4088-4105` builds: board ids, child map, molds off the dump, geography issue, confrontations + answered ids + evidence flag, tracker beat rows, the week's folded ledger, petition loader; the verdict — `filed` or the gate's reason — returned at once; accepted moves staged and written after the loop as `runDatawake` writes them):
- `propose` — schema enums from her own turf: `reach` hood | district, `hoods` her hoods; `category` the kinds when the floor is open, else the eight categories; `budget` only when the floor is closed. A propose whose title she already filed this Cycle-week is refused at the gate (a new check in `validateDatawakeMoves`, **seat-template path only** so the legacy path's verdicts are unchanged).
- `answer` — offered only while a question is open to her; binds `confrontationId` itself; she gives `text`.
- `work`, `renew`, `call-vote` — offered only when the gate would take at least one row; the enum lists only those row ids; `renew` shows each row's band.
- No `canvass` in cut 1.

Allowance: reads capped at 6 by the executor ("your reads for this wake are spent"); moves on their own allowance of 3; the loop's `maxToolCalls` raised for the seat call only so a move is never cut by reads; a late tool call is answered "No more tool calls this wake." (seat call only). `openRouterToolLoop`'s defaults unchanged for every other caller.

## The record (`runSeatDatawake`)

As `runWorkerDatawake` (model chain, finish verdict, figures-not-handed logged, `--no-write` prints and saves nothing) plus: `template: 'seat/1'`; `moves` = accepted moves; `movesRejected`; the move ledger written with **one id per move** (`MV-<cycle>-<dir>-<date>` + `:<n>` for the 2nd+, answer ids as today); the whole statement to her page (as the worker's, `maxChars` 12000) and `queueJobStatement(popid, cycle, 'CIVIC', …, 'seat <dir>')` so M16's working-day term reads her; `rec.toolTrace` keeps `ask_worker` answers whole; `rec.unreadable` as the worker's. `workerWake.lastReport` accepts `seat/1`.

## Rules for the builder of this cut

- Build in an isolated worktree; land on main only after the lead's review. Live crons run straight from `/root/GodWorld` (hourly tick, 20:18 work wake, 05:45 datawake).
- **No model call and no entry-point run** of any cron script. Tests only, with injected `deps` (`node --test`). The lead runs the no-write wake later, on the builder's word.
- Tests: the inert acceptance above; each block from fixture rows; each move tool's enum and its at-call verdict; the duplicate propose; one id per move; the record shape; `lastReport` with `seat/1`; the floor system turn; `autoPackages` skip.
- Existing suites that must stay green: `scripts/workerWake.test.js`, `cron-work-wake.test.js`, `civicFloor.test.js`, `cron-civic-*.test.js`, `civicReviewFixes.test.js`, `maraM1.test.js`, `civic47*.test.js`, `lib/jobStatementRows.test.js`.
