# agy brief — civic.55 T3: the Mayor's visits (diff review)

From engine-sheet, 2026-12-17. Adversarial review of branch `c55-visits` in /root/GodWorld-c55: `git -C /root/GodWorld-c55 diff main..c55-visits` (commits e624be04d, 678d76b7c). Read-only on code: no edits, no commits.

Design: docs/plans/2026-12-16-mayor-acts-in-the-game.md §Plan 3b (on the branch). New pass `phase05-citizens/mayorVisitEngine.js`, wired at both entry points after Phase7-CityEvents; carry in finalizeCycleState; readers in the school drift (Phase 3) and business drift (Phase 5); pulse kind MayorVisit; ECL source + owned prefix; 7 World_Config seeds (off).

## Look for
1. Switch off: any draw, write or changed number anywhere (must equal today's engine exactly).
2. The stream: does any path still draw from ctx.rng (shifting other passes) when on? The bond id view (`Object.create(ctx)`) — does generateBondId_ / uniqueGeneratedId_ write to the view instead of ctx and lose the used-id set?
3. Who is named: anyone in care or custody, a minor, the Mayor herself, BIZ-00017 staff on a business visit; a kind drawn with no pool; the same person met twice in a week.
4. The carry: one-Cycle-old gate, school full then half, business next Cycle only; a re-fire or a checkpoint resume double-applying; a carry surviving a skipped Cycle.
5. Phase 10: do the LifeHistory_Log intents, the ledger edits and the bond made in Phase 7 persist (bond save is a master replace from S.relationshipBonds)? Anything queued too late.
6. Tests that pass without testing the claim (`scripts/mayorVisit.test.js`).

## Output
output/antigravity/2026-12-17-review-c55-t3-diff.md — verdict SHIP / SHIP-WITH-FIXES / HOLD, findings with file:line. Do not edit code or commit.
