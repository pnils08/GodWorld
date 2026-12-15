# agy brief — diff review: relationship bonds fix pack (engine-sheet, 2026-12-14, engine.397)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-14-review-e397-bonds.md`, committed alone. Edit no other file, run no sheet read or write, no cron, no fire.** The one external review; at most one re-review of the fold. Advice, not a gate.

## The diff

Worktree `/root/GodWorld-e397` at `e88450916` (branch `refs/heads/e397` — the bare name `e397` is ambiguous, use the sha): `git -C /root/GodWorld-e397 diff main e88450916 -- phase01-config phase05-citizens utilities scripts`. Engine files: `phase01-config/engine94SheetContract.js` (seven World_Config keys), `phase01-config/godWorldEngine2.js` (Phase5-AllianceBenefits moved before its readers, both entry points), `phase05-citizens/bondEngine.js`, `phase05-citizens/bondPersistence.js`, `utilities/compressLifeHistory.js`. Node side: `scripts/buildCitizenBondGraph.js`, `scripts/mintCanonBonds.js`. Plan: `docs/plans/2026-12-10-relationship-bonds-fix-and-deepen.md` (Tasks 2–8, rulings J1–J7). Bench: `output/engine-sheet/2026-12-14-e397-bench/RESULTS.md`.

## What to attack — each finding with file:line and the input that breaks it

1. **Feud ending** (`bondEngine.js` ~2055–2140): the chance × the pair's composure and warmth; the three shares; a severed row riding aside and written back (`bondPersistence.js`) — can a severed pair re-bond, can a severed row be lost or duplicated on write, does a truce tension really take no weekly growth.
2. **Romance carry** (`bondEngine.js` ~2590–2610) and the off-record step (`bondRomanceStepChanceOffRecord`, the cap line ~886 `Math.max(stepP, Math.min(0.5, …))`): can a pair still wed the week after it turns romantic; can a chance exceed 1.
3. **The wake nudge** (`compressLifeHistory.js` ~455–478): active bonds only, sign flips on a feud, no LastUpdate stamp — what else read LastUpdate (fade clocks, the Bond_Ledger write) and now sees an older value.
4. **Ally lift** (`applyAllianceBenefits_`, readers `runRelationshipEngine.js:494`, `generateCitizensEvents.js:3832`): the throw on a missing key — what runs if World_Config lacks it on a path that skips the contract.
5. **The dice**: draws added only when a key is non-zero (bondFeudEndChance 0, bondAllyBoostScale 0 = no extra draw) — check.
6. **Tests**: `scripts/engine397Bonds.test.js` — does each case fail when its change is removed.

## Form

A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then a clean-checks list. Then one line: HOLD or PASS.
