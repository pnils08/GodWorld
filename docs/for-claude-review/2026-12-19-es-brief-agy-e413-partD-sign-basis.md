# agy brief — attack a design: how a youth line earns its dial move (engine-sheet, 2026-12-19, engine.413 Leg 3 Part D)

**Read-only: no code edits, no commits, no sheet writes. Your only write is `output/antigravity/2026-12-19-review-e413-partD-sign-basis.md`.** Do not re-sign lines, do not reword lines, do not propose removals. Attack the design.

Read: `docs/SIM_DOCTRINE.md` §19 (SCENE-EVENT-VOICE, the line test); `docs/plans/2026-12-17-events-fit-the-life.md` §"Leg 3" Part D and the approved-lines list under it; `phase05-citizens/runYouthEngine.js` (`YOUTH_TEXTURE_POOLS`, `YOUTH_SIGN_BY_TEXT`, `youthWrittenTag_`, the engine.350 comment above `YOUTH_BARE_KINDS`); `lib/citizenDials.js` POLES / LEANS; `utilities/citizenDialMap.js`.

The design keeps the per-line sign (engine.350, the builder's ruling) and adds a basis each sign must rest on — an act (effort, out, new, peers, help, household, rule → one behaviour dial each) or an outcome (→ composure up / down) — enforced by a test. Composure is claimed to be the only dial worded to the wake as an inner state, so only a stated result may move it.

## Look for
1. **Is it the retired mechanism in a new wrapper?** engine.350 removed a push fixed by kind. Show a line where the basis table forces the same wrong push "whatever it said".
2. **Classify all 95 pool lines** by the table from their own words. Report: lines whose current sign has no basis row; lines that fit two rows with different dials; lines that fit none. Check the plan's count (74 behaviour / 16 outcome-composure / 5 assumed) against yours, line by line where you differ.
3. **Composure as "the outcome dial only".** Check every dial's POLES and LEANS text and every place a wake prints them: is any other dial worded as an inner state? Is an outcome → composure move itself an assumed feeling (a kid who loses a game and is fine)?
4. **Downs.** Today 10 of 95 are down. Under the table, which acts can push down, and does the up:down balance of a child's week change (the dial hardens after three same-way Cycles)?
5. **Admission.** A true occurrence with no basis is not written (engine.299). Which approved or existing lines does that silence, and does any reader count on them (the field draw at 18 counts tag kinds — `educationCareerEngine.js` `settleYouthCounts_`)?
6. **The approved new lines** (plan list): for each, the basis the plan gives — right, wrong, or two readings. Any line that still states a feeling, a thought or an implied fact about the citizen.
7. **Scope leaks.** Program-template lines carry their own sign (`tTemplates`, `programTemplates`); adult decks and the Event_Content_Ledger sign their lines elsewhere. What breaks if only the youth engine follows the table?

## Output
Verdict SOUND / SOUND-WITH-CHANGES / UNSOUND; findings numbered, each with file:line or the exact line text and the concrete case. Facts and risks only.
