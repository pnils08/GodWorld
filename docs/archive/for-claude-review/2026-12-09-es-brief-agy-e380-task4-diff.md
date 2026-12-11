# agy brief — attack the diff: engine.380 Task 4, who a work line fits (engine-sheet, 2026-12-09)

**Read-only. Write only `output/antigravity/2026-12-09-review-e380-task4-diff.md`.** No scripts, no sheet reads, no tests, no network.

Diff: `git diff 1e71ac064..e380 -- phase* utilities scripts` in /root/GodWorld-e380 (Task 4 = commits 9167b2bcc, ea2242514, 32527240e, c9a5f014f; 9cfa4358a is a merge of main, engine.387 — only its conflict resolution in `generateCitizensEvents.js` CONTENT_ENTITY_SLOTS / employerNameOf_ is in scope). Plan: `docs/plans/2026-12-09-work-lines-know-the-job.md` (rulings R1–R9 table; Task 4).

What it does: `utilities/workLines.js` (new) — `employerClassOf_` (moved from the generator), `isWorkLifeLine_` (boss / coworker / colleague / shift / paycheck regex), `isWorkplaceLine_` (expense report / reimbursement / office supplies / sick day / employer's accounts / "at work"), `workLineFits_` (R1 + R2a), `worksAtAll_` (R9), `hasJobOfRecord_` (R4), `workLinePool_` (cuts a pool before the caller's one roll), `employerNameById_`, `employerOfRecordLabel_` (R8). Callers: `runCareerEngine.js` (texture pool; CareerState log row's employer), `runConductEngine.js` (four pools), `runYouthEngine.js` (pickYouthEvent_ gets hasJob), `educationCareerEngine.js` ([Adulthood] line), `applyGameNightMoments.js` (fan week pool), `generateCitizensEvents.js` (evening noCoworkers; by-title flavours), `loadEventContentLedger.js` + generator scope (new `clock` enum term).

Claims: (1) the RNG draw count is unchanged on every path — only citizens a line does not fit draw a different line; (2) a citizen the rulings keep (ledger / off-ledger job, the titled blank-employer adult) draws exactly as before; (3) no live content row uses `clock` yet, so the loader change moves nothing today.

Attack:
1. The regexes: a line in any of the touched pools (or the live content lines they can reach) that is cut and should not be, or kept and should not be — "shift" as a non-work word, "at work" inside a longer phrase, a business name containing a matched word.
2. `workLineFits_` order of checks: a Retired row with a BIZ employer, a GAME / CIVIC / MEDIA row, an `injured` / `hospitalized` row, a row with a lower-case `self_employed`, a blank Status, a BirthYear that is blank or a string.
3. The callers: any pool cut AFTER its roll, a second roll introduced, a caller that passes the wrong column (RoleType vs TierRole in the career engine), the youth `hasJob` for generic (non-ledger) youth, the career log row `employer=` breaking any reader of LifeHistory_Log rows.
4. The [Adulthood] line: the name lookup source (Phase-1 cache) vs the settlement pool's own Business_Ledger read — a business in one and not the other.
5. The `clock` term: case handling end to end (loader values lower-case as written; scope lower-cased), a blank ClockMode, a GAME row outside the generator's ENGINE-only paths.
6. Tests (`scripts/workLines.test.js`, the engine.380 blocks of `scripts/employerCondition.test.js`, the harness edits that load `utilities/workLines.js`): anything that passes without the change, asserts source text where behaviour was cheap to run, or hides a failure.

Each finding: file:line, input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD. Short.
