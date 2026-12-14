# agy brief — re-review of the fold: who was seen (engine-sheet, 2026-12-13, infrastructure.19)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-13-review-i19-seen-rereview.md`, committed alone. Edit no other file, run no sheet read or write, no cron, no fire.** This is the one re-review; there is no third round.

## The fold

Branch `i19-seen`, worktree `/root/GodWorld-i19seen`, commit `f672681bb` on top of `948e360b7`: `git -C /root/GodWorld-i19seen diff 948e360b7 f672681bb`. Its message lists what was folded from your review (`output/antigravity/2026-12-13-review-i19-seen-diff.md`) and what was not, with the reason.

In short: (a) `previousEveningPool_` takes the citizen's own POPID (`selfPop`) and skips a sighting whose carried id is theirs; (b) the `seen:` tag is written only when the carried id is on the ledger this Cycle under exactly the name the sentence says (`nameByPop[fsPop] === fsn.name`); (c) a whitespace-only id is trimmed away on the sighting and the carry; (d) tests for a pilot, an A's legend, an id off the ledger, a row named otherwise, and the self case. Your #1 (a legend's Status) is not in this cut: it is who the night can see, on main before this branch, and goes to the gap log. Your #4 stays `POP-<digits>`.

## What to attack — each finding with file:line and the input that breaks it

1. **The self guard.** `phase05-citizens/generateCitizensEvents.js`: is `popIdNorm` at the call site the citizen whose pool is being built, in every caller of `previousEveningPool_` (count them)? Any path where `selfPop` is undefined, another citizen's, or differently cased from `fsPop`? Does the guard remove a line anyone drew on main other than a citizen's sighting of their own id?
2. **The name test.** `nameByPop` is built from the ledger rows in memory at the start of the generator: name a living citizen whose `First + ' ' + Last` there differs from the name `buildEveningFamous.js` put on their sighting the Cycle before (whitespace, a suffix, a rename or marriage between the two fires, a row with a blank First or Last, an archived citizen). For each: tag or no tag, and is "no tag" the worse outcome anywhere?
3. **Draw parity.** With the fold, is the rng stream, the pool order, or any other citizen's lines different from `948e360b7` for an input where nobody is their own sighting? (`fsPop` is computed before the hood test now.)
4. **The new tests.** Does each fail for the reason its comment gives when its guard is removed from the code? Is the 150-seed self case stable or one seed away from flaking (`others still do` / `without it they can`)?

## Form

A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then one line: HOLD or PASS. A clean check says what you ran to know it is clean.
