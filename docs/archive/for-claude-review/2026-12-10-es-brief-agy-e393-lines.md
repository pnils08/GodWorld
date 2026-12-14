# agy brief — attack the sports-week and care line drafts (engine.393 Task 5; engine-sheet, 2026-12-10)

**Read-only. Write only `output/antigravity/2026-12-10-review-e393-lines.md`.** No scripts, no sheet reads, no network.

What: 72 new Event_Content_Ledger rows, drafts for the builder word for word — 36 sports-week rows in three pools (`sports.week.game` / `.playoffs` / `.championship`) and 36 care rows in three pools (`care.hospital` / `.mending` / `.custody`). All in `output/engine-sheet/2026-12-10-e393/lines.js`; its header gives shape, conditions and why; `node lines.js` output is what es read (PASS through the e390 loader with the two new terms taken off). Live tab as read 2026-12-10: `output/engine-sheet/2026-12-10-e390-u8/ecl-live.json` (row 1 = header).

Plan: `docs/plans/2026-12-10-ecl-is-the-source-with-weight.md` — §Design (b) and (c), the W1–W4 rulings table (the builder's; not up for review), §Order. The two DSL terms `clubphase` and `care` do not exist in any loader yet (built in Task 3 after engine.390 merges); their meaning is the plan's.

Code (main, `/root/GodWorld`; the e390 loader at `/root/GodWorld-e390`): `phase05-citizens/generateCitizensEvents.js` — `balanceContentLedgerPoolWeights_` 66, the soft dial share 1759-1777, pool injection ~4425-4480 (40-draw cap 4440), dial-band multipliers ~4605-4630, `primaryFromTags` 1281, `gradedTagFor_` ~1455, club scopes 474-502 (`clubplayed`, `clubwon`); `phase02-world-state/applySportsSeason.js` 534-578 (phase words, `canonicalSportsPhase_`); care statuses `utilities/careJusticeAccounting.js:32-35`, `phase05-citizens/judicialLifecycle.js` (custody ~27, 90-99, 681-686), `phase04-events/generationalEventsEngine.js` (admission 700-709, lengths 106-130, 839-936), `phase04-events/chaosCarsEngine.js` (532-533, 808-813), `applyGameNightMoments.js:382`; `utilities/workLines.js` (R1 / R9).

Who draws these:
- Sports-week: adults (the generator draws no minor) in a week an Oakland club (A's baseball or Oaks basketball) played, at the phase the deeper club is in, never a GAME-clock player; behind a soft `fandom>=50` (none at 40, whole at 60). Snapshot: 819 of 962 such adults sit at fandom 50–59. A playoff or championship week may be either sport and either club; the row cannot tell which, nor the result.
- Care: everyone whose Status is in the group, for every week of the stay (up to ~5), and under W3 this pool is their whole week from the generator — nothing else from it. `hospital` = hospitalized, critical; `mending` = injured, serious-condition, recovering (not in a bed; includes GAME-clock players hurt in a game, retirees, the out-of-work); `custody` = detained (arrest by the judicial engine or a chaos police car; held 1–4 Cycles, no verdict yet).

Attack:
1. **True for every recipient.** A sports line false for one club's sport, for a mild fan, or that states a result; a care line false for one status in its group (a critical patient, an injured athlete, an ill retiree, someone detained one week), or that states a cause, prognosis, outcome, charge or verdict, a visitor (W4 defers visiting lines), a job (only rows with the R1/R9 terms may), or a named place. Real-world Oakland leakage.
2. **Repeats.** A draft that says what a live row already says, or what another draft says.
3. **Reach.** Any draft that reaches someone it should not: an out-of-work or self-employed adult drawing a coworker line; a workplace line reaching the out-of-work; a game-week row open in a playoff week. Any `care` term that could widen at switch 0.
4. **Tag and move.** Each row should write one graded step on its own dial (the kit prints the tag). Any path where a row is written bare, read by its words, or dropped (`S.engine299.noDial`). Any source tag that weights a care line by `outabout` or counts it as public activity.
5. **Count and rate.** The header amends the plan's "10·w rows" to 12 a pool from the 40-cap arithmetic. Check that arithmetic against the code; name a case where 12 rows fail.
6. **Pairs.** Each care pool carries an up and a down per dial for married and single (the kit checks it); any conditioned row that leaves a citizen with a lopsided pool.

Each finding: file:line or row number (#n), the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
