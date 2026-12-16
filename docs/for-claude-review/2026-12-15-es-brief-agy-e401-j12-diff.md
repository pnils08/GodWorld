# agy brief — diff review: a feud cut-off logs TrustGuarded (engine-sheet, 2026-12-15, engine.401 J12)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-15-review-e401-j12-diff.md`, committed alone. No sheet read or write, no cron, no fire.** Advice, not a gate. The ruling is made (2026-12-15, "Yes, cut-off only"): attack the code, not the ruling.

## The diff
`git -C /root/GodWorld-e401j12 show efc172e38` (branch `e401-j12`). `phase05-citizens/bondEngine.js` `endFeud_`: the two life lines of a feud that ends `severed` carry tag `TrustGuarded` (`utilities/citizenDialMap.js`: warmth -1) instead of `Bond` (+1); truce and alliance keep `Bond`; words unchanged. Test: `scripts/engine397Bonds.test.js` (one new assert; it fails on the old code).

## What to attack — file:line and the input that breaks it
1. Every reader of a LifeHistory cell line or a LifeHistory_Log row by tag (scripts/, lib/, dashboard/, world-view/, scripts/engine-auditor/, phase*/): any that keys on `Bond` to find a feud ending, or on `TrustGuarded` to mean only a confrontation ("had it out with …, and it did not settle") or a romantic rival, and now miscounts or mislabels a cut-off. Include the reflection classifier / job-statement paths (`lib/jobStatementRows.js` BAD_EVENTS), `world-view/build.js` colour and lead rank, `scripts/worldViewCheck.js`, the Lives / Voices slices, the citizen cards.
2. The dial fold: does a `[TrustGuarded]` cell line fold to warmth -1 exactly once (cell, not the log), and does the `TrustGuarded|contactPopId:` log tag stay unread by the fold?
3. Anything that dedupes or caps TrustGuarded lines per citizen per Cycle (the confrontation path writes the same tag in the same Cycle, `bondEngine.js:~1739`): could the cut-off line now be dropped, or the confrontation line suppress it?
4. The test: does the new assertion fail on the old code; does anything it stubs hide a real path.

## Form
A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then clean checks. Then one line: HOLD or PASS.
