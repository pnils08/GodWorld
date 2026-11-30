# agy brief — governance.63: the Task 3 fold and Task 4, the post-fire check (engine-sheet, 2026-11-29)

**Read-only. Write only `output/antigravity/2026-11-29-review-g63-task3-fold-task4.md`.** No step scripts, no sheet writes.

Commits `9243e24f1`, `1b6dee010` (your Task 3 read, each claim vetted at its line, then folded — `scripts/preflightInputCheck.js`, `scripts/preMortemScan.js`) and `deb06643e` (Task 4 — `scripts/runCycle.js` `postFireGate`, called at the end of Step 5.56). Plan: `docs/plans/2026-11-29-run-cycle-serves-the-crons.md` — the Vetting section lists what of yours was confirmed and where. This is the one re-review of the Task 3 fold and the first read of Task 4.

## The fold (re-review)

What I built from your findings — check each against the engine line it cites, and against what you meant:
- Time budget: gate armed (`wall`, `tail`, `save` all > 0), `tail < wall`, bench keys 0, due trim needs `tail ≥ 150000`. The life log read as `1:1` + one column (`String.fromCharCode(65 + ci)` — a Cycle column past Z).
- Whole-queue refusals as NOT READY: ClockMode, off-map hood (my `hoodSet` = map names + `ChildAreas` split on `,`, lower-cased — vs `loadCanonNeighborhoods_` / `resolveHoodOrChild_`), EmployerBizId (`BIZ_ID` set + the two sentinels; the engine's "not a BIZ- id" branch), with the `existing && carried` exemption. Is my "existing = hits > 0" and "hood check on hits === 0 only" the pre-pass's routing exactly?
- Carried row on an existing name or a same-batch mint → counted skipped-and-cleared, Notes not checked.
- `BUILD_WORDS` (top of the file). False stops on real cells: grep every engine writer's Notes text and the live-shaped strings (`Media usage C118 (byline-landed): a Bay Tribune civic desk piece, C117`, `Household intake C118 — "…"`, owner-door and GC-emergence Notes) — does `\bS\d{3}\b`, `agy`, `codex`, `kimi`, `Authored by`, `per user`, or a `<group>.<n>` token hit any of them or any plausible in-world text (a street address "S 880", a score, "civic.1")? What it still misses.
- Initiative_Tracker through `vm` on `civicInitiativeEngine.js`: does the file load clean in a bare context every time (top-level calls, globals it expects)? Cells arrive as formatted strings from `getSheetData`, the engine sees typed values — any cell where the verdict differs (a number cell formatted `118.0`, a date). Short rows (trailing blanks trimmed by the API) vs `row[ix.x]`.
- Coverage: the domain list regexed out of `applyEditionCoverageEffects.js` between `var DOMAIN_RULES = {` and `var DEFAULT_RULE` (`^\s{4}'([A-Z_]+)':`) — does it get every key; the rows the engine actually reads (`currentCycle` and `prevCycle`) vs my `prevCycle` only.
- cycleCount ≠ target − 1 → NOT READY; approval dials through `vm` on `updateCivicApprovalRatings.js` with `config = { key: value-as-string }` — vs how `ctx.config` is really built (`godWorldEngine2.js:1034`: types, trimmed keys, blank values).
- The weekly fold per franchise via the engine's `sportsWeeklyResult_` with a copy of `casinoTeamsMatch_`; rows passed are the target Cycle's — vs what `casinoParseSports_` is really handed. The second fold site `applySportsSeason.js:302` is not mirrored: what does it refuse that this misses.
- Pre-mortem Scan 1: `throw` counted only in `line.replace(/\/\/.*$/, '')`; an unreadable file is CRITICAL. A `//` inside a string or regex on a Math.random line; a URL.

## Task 4 (first read)

`postFireGate(d, cycle, buildWords)`; data: snapshot jsonl, `beats/LifeHistory_Log.jsonl`, `beats/Initiative_Tracker.jsonl`, live `Edition_Coverage_Ratings` and `Advancement_Intake1`.
1. Mints = C{N} log rows whose EventText starts `Added to Simulation_Ledger`. Every mint path's log text (`:1340`, the household door, the owner door, GC emergence, kid mints, births) — which mints write no such line, or no log line at all, and so are never checked. Is `beats/LifeHistory_Log.jsonl` the whole of C{N} or a window that can drop rows (`dumpBeatTabs.js` / `lib/wakePerception.js` window builder)?
2. A false FAIL: a citizen minted and then gone from the snapshot legitimately the same fire (died, left) — does the snapshot drop any Status?
3. Initiative staleness: `VoteCycle === N` and Status passed/failed and phase `vote-scheduled|vote-ready`. Other stale pairs the civic chain reads wrong (`buildCivicOfficeSlice.js:439-454`): a passed row with `NextActionCycle` in the past, a failed row still `active` stage, override votes, renewals.
4. Coverage: `Processed` — is it the cell `applyEditionCoverageEffects` writes, and can a row be legitimately unprocessed after a fire (blank Domain)?
5. Held rows by `IntakeStatus` starting `waiting`: other status words the door writes for a row it leaves (review, refused).
6. The step is now `async` with two live reads after the dumps: a read failure throws → step fails → re-run repeats both dumps. Quota at that moment (the dumps have just read ~25 tabs).
7. What a post-fire check should read and this does not, ranked — from your post-fire review's list (Engine_Errors rows for C{N}, the execution log's hold / refuse lines, Spot_Picks, bonds naming no one).

Each finding: file:line, the input, what breaks. Verdict per part: SHIP / SHIP-WITH-FIXES / HOLD.
