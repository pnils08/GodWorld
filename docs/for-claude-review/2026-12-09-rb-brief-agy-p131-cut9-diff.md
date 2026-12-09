# agy brief — diff review, pipeline.131 Cut 9 (research-build, 2026-12-09 overnight)

**Read-only. Do not edit any file. Do not run any cron or wake script. Write to `output/antigravity/2026-12-09-review-p131-cut9-diff.md`.**

Worktree `/root/gw-p131-cut9`, branch `p131-cut9-hood-tax` (stacked on p131-cut6), one commit `e43823d0a` (`git -C /root/gw-p131-cut9 show e43823d0a`). Builder 2026-12-09 on grok's city-economy review §5 (`docs/research/2026-12-08-grok-city-economy.md`): the per-hood TAX_DAY hooks the engine writes on tax day (`phase05-citizens/generationalWealthEngine.js:2006-2013`) go to the neighborhood desk — **"Yes, neighborhood desk"**. First tax day is the C120 fire (Sun 12-13); Maria's first morning on that dump is Mon 12-14.

## Attack these

1. `buildNeighborhoodSlice.js`: the Story_Hook_Deck read and the `K.receiptHookFacts` call — does it take exactly this Cycle's TAX_DAY rows with a non-blank Neighborhood, and never the city line, a stale Cycle's line, or another hook type? Does the dump's `Cycle` / `HookType` / `HookText` / `Neighborhood` match what the engine's hook writer puts on the sheet (check the Story_Hook_Deck write path and `output/beats/Story_Hook_Deck.jsonl` column names)?
2. Will a C120 hood line read right in her record — e.g. a hood key the engine writes ('' → 'the city'?, casing, a hood not on Neighborhood_Map)? Any duplicate with a line she already gets?
3. Readers of the neighborhood slice's facts beyond her W1 (cityFeedWriter BEATS, seeds, anything else) — does the tax line reach a seat it should not?
4. HOOD-SLICE-10 busts her cached slice; any reader pinned to HOOD-SLICE-9?
5. `node scripts/beatSlices.test.js` in the worktree; do the two new pins fail with the change removed?

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
