# agy brief — adversarial diff review: the Oakland week page and someone who left the ledger this cycle (engine-sheet, 2026-12-13, infrastructure.19)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-13-review-wv-gone-diff.md`, committed alone. Edit no other file, run no sheet read or write, no cron, no build into the repo's `output/` or `world-view/`.**

## The diff

Branch `wv-c120`, worktree `/root/GodWorld-wv120`, one commit `c77d4a7ef` on main: `git -C /root/GodWorld-wv120 diff main...wv-c120 -- world-view/build.js scripts/worldViewCheck.js scripts/worldViewCheck.test.js`. What it is for: `world-view/README.md` §Someone who left this week (in the worktree).

In short: the fire archives a traded-away player or someone who died in the same cycle their last lines are written (`Citizen_Archive`, `ExitCycle` = the cycle). The ledger snapshot no longer has them; the page drew them from their lines and its check failed on each. Now `build.js` (`goneNow`) and `worldViewCheck.js` (`gone`) read the archive snapshot row of an id that is off the ledger with `ExitCycle` = this cycle: name, sex, age band, role; the person carries `gone` = the row's `ArchiveReason`. Who is drawn and the page's words are meant to be unchanged.

## What to attack — each finding with file:line and the input that breaks it

1. **A row read that should not be.** Can `goneNow` / `gone` take a row it must not: `ExitCycle` written as `120.0`, blank, or text; an id that is on the ledger; an archive snapshot of another cycle; two archive rows for one id (a return and a second exit)? Do build and check decide the same set for every such input, or can they disagree?
2. **A rule made weaker for people still on the ledger.** Read every changed line of `worldViewCheck.js`: is there any page that passed before and fails now, or failed before and passes now, when nobody is gone? (Claim: live C119 page byte-identical before / after, check PASS.)
3. **A gone person elsewhere in `build.js`.** `nameOf` (ledger only) was left alone on purpose. Walk the other readers of a person — household `with` names, staff lists, ties, the lived-event notices, chaos-car targets, the club lockers, bets, "Last night" lines, city-hall seats — and name any that now says something untrue, throws, or disagrees with its check rule when the person is gone this cycle and (a) has lines this week, (b) has none.
4. **The tests.** Does each failing case in the new test fail for the reason its comment gives, or would it fail anyway for another rule? Name a case that is missing.
5. **The page's own words.** With this diff a gone person's page still reads "The ledger has no home for them." Confirm nothing else on their page changed wording, and list every field a gone person's page now shows that it did not before (the claim: the role line, the figure's sex and age band, "In the paper").

## Form

A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then one line: HOLD or PASS. A clean check says what you ran to know it is clean. No rewrites, no new features, no opinions on what the page should show.
