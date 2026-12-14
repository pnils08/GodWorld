# agy brief — re-review of the fold: married citizens share one household (engine-sheet, 2026-12-13, engine.406)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-13-rereview-e406-spouse-household.md`, committed alone. Edit no other file, run no sheet read or write, no cron, no fire.** This is the one re-review; there is no third round.

Your review: `output/antigravity/2026-12-13-review-e406-spouse-household.md` (HOLD). The fold: `git -C /root/GodWorld-e406 diff 120dd0eda 9a67671b2 -- phase05-citizens scripts`. Disposition: #1–#5 folded, #6 not taken (live Income / NetWorth cells are numeric; reasons in `docs/plans/2026-12-13-married-citizens-share-one-household.md` §Reviews reconciled, N2).

Check only:
1. Does each fold close its finding for the input you gave — re-run your Node reproductions against `9a67671b2`.
2. Did the fold open anything new: the same-pass join (`formedRows`, the sheet writes to Members / HouseholdIncome / HouseholdSavings on a row this pass appended — the right row number on the live sheet?), the second spouse's children (dedupe, a child of both, type), the name-pass skip (a married row whose SpouseId names someone archived or off-ledger is now placed by neither pass — is that a regression against today?).
3. Do the new cases S5–S10 fail when their guard is removed?

## Form

Table: # · severity (HOLD / FIX / NOTE) · file:line · input · what happens · smallest fix. Then one line: HOLD or PASS.
