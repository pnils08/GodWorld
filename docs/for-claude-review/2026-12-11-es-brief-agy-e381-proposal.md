# agy brief — engine.381 proposal (engine-sheet, 2026-12-11)

Adversarial review of a PROPOSAL before the builder decides. Read-only. Write findings to `output/antigravity/2026-12-11-review-e381-proposal.md`.

The proposal: `docs/plans/2026-12-11-a-move-is-the-memory.md` §The proposal (table P1–P6). The diff: `git diff main...e381-engine` (worktree `/root/GodWorld-e381e`): three engine files plus their tests. Ignore branch `e381` and everything the plan marks dropped.

The builder's frame, in his words (plan header): it's a game. "You start as a tier 5 and single and the goal is to be tier 1 with fame on the heritage ledger, the money either moves you up or down"; "not displacement or gentrification, that's real world stuff"; the boom began 16 years ago and the city stays in it; a move is a data point in a citizen's life, not a social problem.

Questions:
1. Each of P1–P6: does the diff do what the row says, and only that? Cite file:line.
2. P1: with the pressure term gone from DisplacementRisk, what else moves in the same Cycle and the next? Read every reader of DisplacementRisk and MigrationIntent (engine, scripts, packets). Does anything throw or lose its input (the removed `buildNeighborhoodPressureMap_`, `generateMigrationHooks_`)?
3. Does the proposal change how often people move or where they go? It claims not. Check the lane, the odds, the scorer, the cap.
4. P3: confirm from the code that HousingPressure never touches MedianRent (`hoodRentFromIncome_`, the trajectory engine). Does anything downstream read the HOUSING_PRESSURE_HIGH hook type (seed builder, desk slices, world summary)?
5. P6: is `trajectory` on `S.neighborhoodState` at Phase 3 on the live path, in the casing the check expects?
6. Anything in the diff that pattern-matches words instead of fixing a mechanism, or that adds code the builder did not ask for?
7. The bench numbers in the plan §Bench (when present): do they follow from the diff?

Verdict: SHIP / SHIP-WITH-FIXES / HOLD. Every claim cited file:line.
