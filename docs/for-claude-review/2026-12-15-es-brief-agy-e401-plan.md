# agy brief — break the plan: bonds go deeper (engine-sheet, 2026-12-15, engine.401)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-15-review-e401-plan.md`, committed alone. No sheet read or write, no cron, no fire.** Advice, not a gate. Attack the plan against the code; do not confirm it.

## What to read
`docs/plans/2026-12-10-relationship-bonds-fix-and-deepen.md` §"engine.401 design" (cuts A-E, "What cooled is", "The tension left behind", "Pair meets again", Acceptance). Your own §3 of `docs/for-claude-review/2026-12-10-agy-relationship-bonds-system-review.md` is the starting point; the plan departs from it in these places: your fixed thresholds (dating breakup at intensity <= 2.5, marriage bond <= 2.5 as a divorce trigger) became chances by how far a bond has fallen below its peak (engine.66e: romance moves by chance, no schedule); a bitter split leaves a `[Split]` tension that takes no weekly feud growth (truce precedent); your `bond.*` pool matrix became optional (bond-called moments already draw `$CONTACT` + `with:<kind>` lines, `generateCitizensEvents.js:3502-3516`).
Rulings already made (do not relitigate): breakups exist and a hot pair keeps a tension; a cooled marriage is one more divorce kind, never a major, never alone.
Out of bounds: money-strain, rent, hardship or displacement lines (your §3.3 matrix had a "kitchen-table money stress" row — the world has none).

## What to attack — file:line and the input that breaks it
1. "Cooled" = the absence fade (`bondEngine.js:~1003`). Does anything else lower a romantic bond? Is "peak = `bondMarriageAt` for a marriage, `bondRomanceAt` for dating" a sound stand-in with nothing stored — what about a marriage row at 8.4 that never moved, a dating bond that climbed to 9 and cooled to 6?
2. Can Cuts B/C fire on an artifact — a pair both off the active pool for reasons that are not neglect (new citizen, a week before the pool loads, `GC:` off-record partners)? Trace the active-pool builder.
3. The `[Split]` tension: every reader of tension status/notes (`updateExistingBonds_` tension block `:~1030`, confrontation triggers `:1662`, `resolveRivalry_`, wake phrases, the graph). Does a note-carried "no growth" survive the Phase 10 replace, the checkpoint, and `saveV3BondsToLedger_`? Does the J2 nudge (`compressLifeHistory.js:455-478`) heat it as planned?
4. Ex-spouses refused a new bond: the three doors (`bondExists_`, meeting key set, triangle) and `relationshipBondsSevered` — is a divorce row safe to ride there, or does `bondPersistence.js:191` / any reader treat severed as "cut off for good" (lines, hooks, wake wording)?
5. Divorce path (`householdFormationEngine.js:1134-1310`): where does a `relationalStrain` kind join `divorceCrisisKinds_` without letting it satisfy the major gate; does the new bitter-split write race the existing `resolved` write at `:1296/:1308` (the loop sets resolved first)?
6. Cut A: any place the dial multipliers could push a chance above 1 or below 0, or change the rng draw count when neutral (a neutral key must leave every draw as today).
7. Acceptance list: which item would still pass with the cut wrongly built?

## Form
A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then clean checks. Then one line: HOLD or PASS.
