# Handoff — research-build, 2026-12-07 (builder moving the project off Claude)

State of the job engine.377 ("a citizen wakes into one life"). Nothing here is on live. Everything is committed locally on main and unpushed.

## What is done (all written to the live sheet, read back)
See `output/research-build/2026-12-05-grok-scene/fix-map.md` §8: page-sweep fixes, canon-vs-row rulings (Mayor, Navarro, Seymour, Carmen Delaine, Theo Banks, Reaves, Stanley, Conrad), full card rebuild, Jerome Banks and Elise Santana queued on the intake door.

## What is built and NOT shipped (the one open engine change)
Four-plus-one engine files on main, commits 3d002a4cf (cherry-pick of the original d1d571925) and f422b218f (agy fold, corrected):
- `phase04-events/generationalEventsEngine.js` — a retirement event sets Status "Retired"; only an Active citizen rolls retirement.
- `phase05-citizens/judicialLifecycle.js` — an arrest receipt for a citizen retired the same Cycle carries priorStatus Retired.
- `phase05-citizens/generationalWealthEngine.js`, `updateCivicApprovalRatings.js`, `bondEngine.js` — the 15 faith titles ("<Title>, <house>") keep every role rule.
Proof so far: `output/research-build/2026-12-06-e377-engine/harness.js` 84/84, `judicialHarness.js` 4/4 (run `JL=<older file>` to see it fail on the pre-fold file). Manifest `e377-touched.sha256` (five files). agy review: `output/antigravity/2026-12-07-review-e377-engine-diff.md`; its one re-review was requested (brief `docs/for-claude-review/2026-12-07-rb-brief-agy-e377-fold-rereview.md`), file expected at `output/antigravity/2026-12-07-rereview-e377-fold.md`.

## agy re-review arrived: SHIP (`output/antigravity/2026-12-07-rereview-e377-fold.md`) — claims not yet verified by Claude
Notes it raised: (a) live patrol arrests set Status detained in Phase 4, so the judicial receipt fix is defensive-only today (reached only by a non-custody intake receipt); (b) the `status === "active"` gate starves 0 rows on the C118 snapshot; (c) 28 Retired rows will never get a [Retirement] line and nothing reads that line as a gate; (d) `harness.js` needs `E377_BASE=3d002a4cf~1` now that commits landed on main (default base fails its one intentional pre-fix assertion).

## Owed, in order
1. Verify the re-review's claims against the code (agy has substituted goals before).
2. Sandbox proof on the exact candidate: adapt `output/research-build/2026-12-01-e373/run.sh` + `bench-push.sh` (base = PROD stage 102, manifest `output/engine-sheet/2026-12-06-prod-push/stage102.sha256`; five changed files). Plant the 15 titles on the BENCH sheet only (none are on live); show one of the 23 already-Retired rows not re-rolling; fire until one retirement lands. DEPLOY.md §Verified bench run lists the traps (the shell-prefixed sheet id silently reads PRODUCTION).
3. PROD push only on the builder's word on the retirement half: a newly Retired Tier 3–4 citizen drops to Income 0 the same fire; no pension exists (engine.369's ten calls are ruled but unbuilt). The faith-title files can ship alone.
4. After PROD: write the 15 faith titles to the live ledger (list in fix-map §8, "Canon question 6"), read back.
5. Held for engine.369, recorded on fix-map §8: retired owner draw re-sets Income; same-Cycle retire + hospital admission keeps pay.

## Not decided (builder's)
~65 working citizens carry CareerStage "retired" from an old age rule; correcting them is a many-row sheet write, not done. The bio audit is dropped.

## Warnings
- agy is read-only on code under the current status in CLAUDE.md / AGENTS.md; giving it write scope is the builder's change to those control-plane files.
- A one-line judicial fix on the case copy was wrong (cases persist from the receipt in Phase 10); the receipt fix is the live one.
- Cancelling the Claude subscription may remove the $100/month API credits on the org the server's ANTHROPIC_API_KEY draws on; check which crons call Anthropic directly before cancelling.
