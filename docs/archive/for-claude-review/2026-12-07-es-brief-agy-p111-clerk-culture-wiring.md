# agy brief — pipeline.111 Clerk + Culture director wiring (engine-sheet, 2026-12-07)

One review. Read-only, run nothing. Write to `output/antigravity/2026-12-07-review-p111-clerk-culture-wiring.md`.

**Diff:** `git show 1c79e671e -- scripts/civic-office-map.json .claude/agents/carmen-delaine/SEAT.md .claude/agents/luis-navarro/SEAT.md .claude/agents/kai-marston/SEAT.md .claude/agents/sharon-okafor/SEAT.md .claude/agents/celeste-tran/SEAT.md`

**The case:** two office entries appended to `offices` in `scripts/civic-office-map.json`: `CLERK-01` (POP-01253) and `CULTURE-DIR` (POP-01254), each `agentDir: null`, `faction: STAFF`, `district: citywide`, `answersOnly: true`, DeepSeek model — the same keys as `SUPT-SCHOOLS`, appended 2026-11-24 in af31102cf. Their fills and jobs already exist in `scripts/workerWake.js` (`FILLS` ~:528, ~:539; `JOBS` ~:590–591). No row was added to the Civic_Office_Ledger tab for either. Five seat files gain a phrase naming them in the ask_worker line.

Every reader of the office map, to attack:
- `scripts/workerAsk.js` `workers()` / `askWorkerTool` / `askWorker` — roster filter, name lookup (`beatSliceKit.loadProfiles`), the enum.
- `scripts/workerWake.js` `identity`, `buildWake`, the `CLERK-01` and `CULTURE-DIR` fills — any read of an office's own Civic_Office_Ledger row, `district`, `agentDir`, `dutyDays`, or a field these entries lack.
- `scripts/cron-civic-run.js` — `:196` council, `:442`, `:579`, `:706`, `:1018–1024`, `:2182`, `:3185` (worker rota, answersOnly filter), `:4167`, `:4462–4465`.
- `scripts/cron-work-wake.js:311` autoPackages; `scripts/officeWall.js:46, :330`; `scripts/civicSeat.js:28, :51`; `scripts/seatWake.js:94, :241`; `scripts/citizenVoice.js:341`; `scripts/buildCivicOfficeSlice.js:61, :414, :1045, :1124`; `scripts/buildCivicDomainSlice.js:~415`; `scripts/validateTrackerUpdates.js:256`; `scripts/cron-civic-gate.js:111`.

Attack these:
1. Does any reader do something with an office that has `agentDir: null` and no `dutyDays` that it did not already do for SUPT-SCHOOLS — e.g. count it as a council seat, give it a scheduled wake, give it a slice, add it to a faction tally, a gate model list, or a seat's "who holds office" set?
2. Does either fill (`CLERK-01`, `CULTURE-DIR`) read anything that fails, or reads empty, for these two people or this office shape (e.g. the Clerk's `Civic_Office_Ledger` block filters on Holder — will she be absent from "every office and who holds it")? Name what she would say about her own office.
3. Is `CLERK-01` an id another path already means something else by (the Sunday chain's clerk audit, `readPersonaDir('city-clerk')`, `.claude/agents/city-clerk`)?
4. Seat-file lines: does any parser read the ask_worker line text (`SEAT.md:12`) in a way the new phrase breaks?

Each finding: file:line, failure scenario, severity. Verdict line: `**Verdict:** SHIP / SHIP-WITH-FIXES / HOLD`.
