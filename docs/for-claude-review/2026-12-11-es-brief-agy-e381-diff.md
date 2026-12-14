# agy brief — engine.381 built diff (engine-sheet, 2026-12-11) — the one re-review

Adversarial read of the BUILT change. Read-only. Write findings to `output/antigravity/2026-12-11-review-e381-diff.md`.

Your plan read (`output/antigravity/2026-12-11-review-e381-plan.md`) was folded; its reconciliation is in `docs/plans/2026-12-11-a-move-is-the-memory.md` §Reviews reconciled. After your plan read, the builder widened the scope (plan: his 12-11 words, Tasks 6–8): nothing in this sim is a hardship city, no displacement / gentrification premise anywhere the sim feeds the newsroom.

Diff: `git diff main...e381` (worktree `/root/GodWorld-e381`, commits 87c18729d, 7009e4ec5, 83577367a).

Questions:
1. `phase05-citizens/migrationTrackingEngine.js`: with the hood pressure term gone from DisplacementRisk, what else changes downstream of MigrationIntent / DisplacementRisk in the same Cycle and the next (relocation lane counts, the cap `relocationCap_`, pressure deltas, settled-in)? Anything that throws or reads a removed function (`buildNeighborhoodPressureMap_`, `generateMigrationHooks_`)? Is the `earnsUp` check sound with the plain bar?
2. `phase03-population/generateCrisisBuckets.js`: is `st.trajectory` populated on `S.neighborhoodState` at Phase 3 on the live path (`phase02-world-state/loadNeighborhoodState.js`), with the casing the check expects?
3. `lib/wakePerception.js` SALIENT_TAG: does a move line in the tail change who wakes via `recentEventMagnitude` → `selectWakeCitizen` weights in a way that matters (count of wakes is fixed; the weight is 1 + 2·eventMag)?
4. `scripts/draftContentRows.js`: anything else in the drafter (the LLM prompt, the facts JSON, validators) that still reads `h.displacement` / `gentriPhase` and now gets undefined?
5. `scripts/hardshipPremise.js` + its wiring in `scripts/engineCycleAudit.js` main(): can it break the gap log? False positives on this week's dumps you can name?
6. The seven agent-file edits (`.claude/agents/civic-office-opp-faction/*`, `civic-office-ind-swing/*`, `business-desk/IDENTITY.md`, `dj-hartley/*`): any remaining displacement / gentrification / priced-out lens line in those files, or one the edit broke (grammar, a rule that now contradicts)?
7. Anything still feeding the newsroom a displacement premise that the diff missed — name file:line.

Verdict: SHIP / SHIP-WITH-FIXES / HOLD. Every claim cited file:line.
