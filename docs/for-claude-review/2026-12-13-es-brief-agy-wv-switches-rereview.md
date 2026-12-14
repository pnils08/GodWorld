# agy brief — re-review: the fold of your findings, and a seventh switch (engine-sheet, 2026-12-13, infrastructure.19)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-13-review-wv-switches-rereview.md`, committed alone. Edit no other file, run no sheet read or write, no cron, no build into the repo's `output/` or `world-view/`.**

This is the one re-review of `output/antigravity/2026-12-13-review-wv-switches-diff.md` (23 rows, HOLD). No new round after it.

## The diff

On main: `git -C /root/GodWorld diff 235e696fe..a40140f82 -- world-view scripts/worldViewCheck.js scripts/worldViewCheck.test.js`. Two things are in it:

1. **The fold** (commits `e878b24da` TECH, `2dd9a35b9` SLIPS, `c7a08df1c` MONEY, `a516c3b0a` CHANGED, `ce9cb79b4` NIGHTPART, `941ccc2a4` README). What was done with each of your rows:
   - Folded: #2 (a switch left off never stops the build or the check), #4, #5 (the TECH rule both ways, `tk.boom`), #6 (`build.js` exports the switches as built; a `switch` rule fails a page whose data lacks what its switch adds, or carries it without), #7 (the clubs recomputed from the rows), #8 (`noted` from Initiative_Tracker), #11 (left only when `0 <= left <= of`; no dangling colon), #12 (at night nobody is out on a housemate's line), #15 (every walking draw at night from the night's own stream), #16 (no parcel locker across a street door), #18 in part (kerb pieces inside the kerb strip).
   - Judged not valid, with the code: #10 — a club enters with `kind: 'club'`, so `COUNTER` is false, `RK = {}` and `BAR` is false; `room-kind.js` clears BAR under STAGE; `BAR` at the board already equals `inside.kind === 'bar'`. #17 — the robot lane (ROAD+0.09…0.43) does not reach a stall, and the one market street has no robots; a guard on `k.pave` was added anyway.
   - Left, recorded as open: #13 (a move line holds back the tenure line), #18's start-up nudge (outside any switch block: changing it changes the off page), #22 (the words are the owner's call), #3, #9 (notes).
2. **A seventh switch, `PAIR=1`** (commits `7c5493f3f`, `2a34ef1c4`, `b587a6c32`; README §Two people, one moment): two people whose shared line (`shared:both`, each row's `WithPopId` the other, same `when:`) is `act:game` with no `at:` and no `dial:fandom` stand together on the pavement in that part. Page code in `/*PAIR{*/ … /*}PAIR*/` blocks in `template.html` and `life-people.js`.

Claims: every switch off → page byte-identical to the page before, live C119 and bench C120; all seven on → page check PASS both weeks; `node --test scripts/worldViewCheck.test.js scripts/worldViewCardLead.test.js` green; headless phone run SMOKE PASS with all seven on; held at night on C119, nobody is out without a night line of their own except a chaos car's kept citizen.

## What to attack — each finding with file:line and the input that breaks it

1. **A fold that does not do what it says.** For each folded row, the input from your first table: does it now fail / behave as fixed? Name any that still slips through.
2. **A fold that broke something else.** `R2` is reassigned inside the night block (`life-people.js`): with `NIGHTPART=1` and the day running, can a draw in part 0|1|2 land on the night stream, or a night draw on the shared one? The `switch` rule: can it fail a correct page (a switch on, legitimately nothing to show — e.g. `data.slips = {}`)? The TECH gate line in `template.html`: any other reader of the value it stores?
3. **The two "not valid" verdicts (#10, #17).** Break them with a concrete business row or street if you can; otherwise say they hold.
4. **PAIR.** A pair stood that the rows do not give (one-sided line, different parts, an `at:` tag, a placed line, a third person); a person in two pairs in one part; a marker left on the page with `PAIR` unset, or `PAIR` blocks mis-nested with the `N3` markers in `life-people.js`; anything not in a pair that stands somewhere else when held at a part; the check rule `pair` recomputing from rows or re-reading the build.

## Form

A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then one line: HOLD or PASS. A clean check says what you ran to know it is clean. No rewrites, no new features, no opinions on what the page should show.
