# agy brief — diff review: savings count toward buying a home (engine-sheet, 2026-12-14, engine.408)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-14-review-e408-savings-carry.md`, committed alone. Edit no other file, run no sheet read or write, no cron, no fire.** The one external review; at most one re-review of the fold.

## The diff

Branch `e408-savings-carry`, worktree `/root/GodWorld-e408`: `git -C /root/GodWorld-e408 diff main e408-savings-carry -- phase05-citizens scripts`. Plan: `docs/plans/2026-12-14-savings-count-toward-a-home.md` on main.

The rule (ruled: savings count, still the weekly chance): in `trackHomeOwnership_`, a renting household that fails `homeCarries_` (income) passes the carry when its members' combined NetWorth ≥ the price; every other gate and the 1%-a-week roll unchanged; counted as `results.savingsCarried`.

## What to attack — each finding with file:line and the input that breaks it

1. **A wrong buy or a wrong refusal.** Inputs where a household now buys that should not (a debt-marked member, a NetWorth string with `$`/commas, a negative NetWorth member, the purchase's down payment / mortgage writes when income is near 0 — what MonthlyRent / carry does an owner with 0 income get, and does `homeDieOwned_` then read it as at risk next Cycle and force a sale?), or one that still cannot buy though its savings cover the price.
2. **After the purchase.** With income far below the mortgage, walk the owned-side path the next Cycles: `homeDieOwned_` (savings ≥ 0.8 × price → not at risk), the money loop's rent / burden read on MonthlyRent = the mortgage, migration's rent-burden Friction (`migrationTrackingEngine.js:240-262`, savings buffer), household stress. Does a savings-carried buyer draw rent-strain lines or a forced sale it would not draw as a renter?
3. **The dice.** More households reach the roll and the home die: does anything outside `trackHomeOwnership_` change (a shared rng stream read by later phases)? Is that a concern beyond the expected few extra buys?
4. **The tests.** `scripts/homeSale.test.js` engine.408 cases and the gate-order assert in `scripts/householdReconcile.test.js`: does each fail for the reason it states with its guard removed?

## Form

A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then one line: HOLD or PASS.
