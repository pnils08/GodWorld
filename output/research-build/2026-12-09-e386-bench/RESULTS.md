# engine.386 bench A/B — SANDBOX 1004, 2026-12-09 (research-build)

Bench only. Baseline = a PROD pull (stage 108 @243), bench @306. Candidate = that pull + three GAS files from branch `e386-business-tax` at `b48da66e8` (`phase02-world-state/applyInitiativeImplementationEffects.js`, `phase05-citizens/applyBusinessDynamics.js`, `phase05-citizens/generationalWealthEngine.js`), bench @307; by sha256 exactly those three differ (`bench-pushed-candidate.sha256` vs `prod-pull.sha256`), pull-back byte-identical both arms. Each arm: sync from live C119, guard 0, clear the fire record, seed feeds, fire C120 then C121.

**Verdict: PASS.** `check-c120.out`, `check-c121.out` (`node compare.js 120|121`).

C120 (tax day), candidate against baseline:
- 285 of 292 firms paid; every firm's Annual_Revenue = baseline − its levy (round(1% of the stored C119 revenue)); 95,987,296 taken.
- BUSINESS-TAX row 95,987,296 (baseline 95,987,293), note "285 firms paid 1% of revenue, taken from their Annual_Revenue", posted before COURT and PROPERTY-TAX (baseline: after). WEEKLY-ALLOCATION 5,000,000, COURT 132,331, PROPERTY-TAX 256,043,893 identical. Closing balance 501,806,832 → 501,806,835.
- Identical between the arms: every other Business_Ledger cell (Growth_Rate, Employee_Count), Business_Archive, Neighborhood_Map (22), Simulation_Ledger (all but LastUpdated), Household_Ledger, LifeHistory_Log (6,890 rows from C119 on), Story_Seed_Deck, Dial_Moves, WorldEvents_V3_Ledger, the C120 hooks.
- Engine_Errors: candidate 0 new. Baseline +2, both engine.95 information rows (its C120 fire checkpointed at 225 s and resumed; the candidate's ran through in one piece) — not a code difference under test.

C121 (the week after):
- No BUSINESS-TAX row; no second levy — each firm's revenue gap is its C120 levy carried; Growth_Rate and Employee_Count identical on all 292.
- Simulation_Ledger differs in Income on 20 citizens, all named in a firm's Key_Personnel, all lower (e.g. Ellis Shaw 1,038,124 → 1,016,124; Desmond Achebe 85,096,779 → 84,152,855), NetWorth on 26, and LastUpdated; nothing else.
- Life lines differ on 7 rows, all the owners' "returned $… to the line this week" lines with the lower number (Keane, Dillon, Kelley, Varek ×2 …). Neighborhood_Map identical.
- Engine_Errors: candidate 0 new through C121.

Bench state after: synced back to live C119 by `reset.sh` (see `logs/sync-final.out`); bench code left at @307 (stage 108 + engine.386).
