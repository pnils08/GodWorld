# agy brief — diff review: home events on both records (engine-sheet, 2026-12-14, engine.384)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-14-review-e384-home-records.md`, committed alone. No sheet read or write, no cron, no fire.** Advice, not a gate.

## The diff
`git -C /root/GodWorld-e384 diff main a58f2c224 -- phase05-citizens scripts` (branch `e384-home-records`). Three rulings 2026-12-14 (the builder's — attack the code, not the rulings): (1) a home sale, a purchase and the ten-week settled-in verdict go on the LifeHistory_Log as well as the cell, same tag and text; (2) the forced sale keeps firing but its hook and coded fallback lines drop the hardship words (set approved word for word); (3) the settled-in verdict judges every move on the hood's trajectory, never HousingPressure.

## What to attack — each finding with file:line and the input that breaks it
1. `logHomeLine_` (generationalWealthEngine.js) and the four call sites: the right citizen, the right text (byte-identical to the cell after the tag — the wake's dedup in lib/wakePerception.js weekLinesFrom depends on it), the right hood; minors skipped exactly as the cell skips them; a member row with no POPID.
2. `processSettledInCheck_` (migrationTrackingEngine.js): the verdict rule now; the log row's tag / text split; anything still reading MigrationReason here.
3. Readers that change when Home / Home-Composure / LifeEvent-Home rows appear on the log: scripts/worldViewCheck.js ~:402 (suppresses Home items), generateCitizensEvents.js ~:681-707 (the anti-inert last-event clock), buildLivesSlice, engine auditor — anything double-counted or printed twice.
4. The hook text change: any reader keyed on 'had to sell' / 'stretched family' / 'payments outran'.
5. Tests: does each new assertion fail when its piece is removed.

## Form
A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then clean checks. Then one line: HOLD or PASS.
