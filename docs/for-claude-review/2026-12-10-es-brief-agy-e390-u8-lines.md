# agy brief — attack the looking-for-work lines (engine.390 U8; engine-sheet, 2026-12-10)

**Read-only. Write only `output/antigravity/2026-12-10-review-e390-u8-lines.md`.** No scripts, no sheet reads, no network.

What: 16 new Event_Content_Ledger rows for citizens whose Status is Unemployed, and one condition edit on an existing live row. All in `output/engine-sheet/2026-12-10-e390-u8/lines.js` (the header comment gives the shape and why). The live tab as read today: `ecl-live.json` beside it (row 1 = header; sheet row n = array index n-1). The measurement scripts beside it: `reach.js` (which live rows an out-of-work adult can draw), `keys2.js` (pool keys eligible), `rate.js` (the retirees' one-pool draw rate on live C116–C119: 0–2 a Cycle across ~40 retirees).

Code (worktree `/root/GodWorld-e390`, branch `e390`): the loader `phase02-world-state/loadEventContentLedger.js` (`lifestate` gains `unemployed`, line 89); `phase05-citizens/citizenContextBuilder.js` `deriveLifeState_` (who reads `unemployed`, ~77-100) and `eventClassFromTags_` / `isEventEligible_`; `phase05-citizens/generateCitizensEvents.js` — pool injection ~4318-4470, `balanceContentLedgerPoolWeights_` 66, `primaryFromTags` 1281, `gradedTagFor_` 1455, the write decision 4929; `utilities/citizenDialMap.js` (`Unemployed` / `Benefit-Ended` held at `{}` 153-154; `PRESSURE_TEXT.unemployed` 616, the coded lines these citizens already get). Plan: `docs/plans/2026-12-09-unemployed-is-a-status.md` (rulings U1–U16 are the builder's, not up for review; U3: no work lines while Unemployed).

Who draws these: the 57 made Unemployed at the catch-up (53 migration-wave arrivals and others who came with a title and no opening — **no job in this city on record**), anyone laid off from now on, newcomers and 18-year-olds with no open seat, and a citizen in hospital or custody whose row carries the out-of-work marker. Some will be months past the benefit (Income 0). Ages 18 up (a laid-off 65–67 stays Unemployed until the retirement roll at 68).

Attack:
1. **True for every recipient.** A line that is false for any of the groups above (never held a job here; benefit over; in hospital or custody; a 60-year-old; no kids; single). A line that names a place, an institution or a thing this city may not have. A line that leaks real-world Oakland.
2. **Repeats.** A draft that says what an existing live row (`ecl-live.json`) or one of the three coded pressure lines already says.
3. **Reach.** Can any of the 16 reach a working, retired or student citizen? Can any other live row about being at work still reach an out-of-work citizen? `reach.js` varied hood, occupation, season, family shape and age — name a scope it did not vary that lets one through, with the row.
4. **The written tag and move.** Each row should be written as one graded step on its own dial (`lines.js` prints the tag and move it computed by the generator's own functions). Any path where a row is written bare, read by its words, or dropped (`S.engine299.noDial`).
5. **The rate.** `lines.js` claims a PoolKey's share is fixed by the balancing (Weight cannot raise it), so eight keys draw about eight times one key. Check against `balanceContentLedgerPoolWeights_` and the cap at 40 draws a row.
6. **The fix row** (sheet row 255, `family.parenting` burp cloth): right row, right condition, anything it now drops that it should keep.

Each finding: file:line or row, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
