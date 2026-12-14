# engine.393 bench predictions (written 2026-12-14 before any fire)

Plan `docs/plans/2026-12-10-ecl-is-the-source-with-weight.md` Task 7, Acceptance 3–5. Candidate = PROD stage 151 + the 19 Apps Script files `main..bddfffeac` (branch `e393`, worktree `/root/GodWorld-e393`; new file `utilities/careRule.js`; manifest `bench-pushed-cand.sha256`, 173 files). Base = stage 151 (`stage151.sha256`, 172 files).

Arms, each one C121 fire from a fresh live sync (live C120), feeds seeded by `seedSandboxFeeds.js` (A's spring-training game, Oaks early-season game → `S.sportsSeason` early-season, `clubphase` early-season, `clubplayed` true):

| Arm | Code | Bench-only plant after the sync |
|---|---|---|
| a | base | none |
| b | candidate | none (switch off: the ensure seeds `careLinePoolsOn` 0) |
| c | candidate | the 72 approved rows (builder 2026-12-10, word for word; `lines.js` reads them from `../2026-12-10-e393/lines.js`) + the three W1 pool rows (`sports.week.game` 1, `.playoffs` 2, `.championship` 3) on Event_Content_Ledger; World_Config `careLinePoolsOn` = 1 |

Not planted (plan §Open questions, the builder's call, unanswered): no care / custody Status, no playoff or championship feed row. So the care check covers whoever is in care at the fire — live C120 has two (POP-00174 hospitalized ENGINE, POP-01027 injured GAME) plus any C121 admission or arrest — and playoff / championship stay offline (`engine393LineLibrary`, `lines.js`).

## P-b: arm b against arm a (switch off, nothing on the tab)

1. Both fires PASS; Engine_Errors rows equal (no new error); ghost-skip counts equal.
2. World_Config: b = a + 1 row, `careLinePoolsOn` = 0 (the ensure's seed); besides that, at most the run's own time-stamp row differs.
3. Every other tab IDENTICAL or SAME-BUT-TIME, LifeHistory_Log included. Any other differing tab is traced to its first divergence; one that is not explained by 2 stops the bench.
4. 0 `sports.week.*` / `care.*` / pool rows anywhere in either arm; 0 of the 72 texts in either arm's C121 LifeHistory_Log.

(Byte identity of the generator is proven offline — `../2026-12-10-e393/ab.js`, main vs `bddfffeac`, seeds 393 / 7 / 2041 IDENTICAL; plan A3: two bench fires are not a controlled repeat, so a b ≠ a difference is traced, not presumed.)

## P-c: arm c (switch on, rows on the tab) — Acceptance 3–4

Offline band (`predict.js`: the merged e393 generator on live C120 ledger + live ECL + the plant, the seeded week, 12 seeds — `logs/predict.out`): `sports.week.game` 21 / 30 / 34 (min / median / max), max draws on one row 3–7, 0 on GAME clock, `care.hospital` 0–4, `care.mending` 0–4.

1. Fire PASS; Engine_Errors rows = arm b's.
2. Plant read back: ECL +75 rows exact, loader lines +72, skipped unchanged, 3 pool weights; World_Config `careLinePoolsOn` = 1.
3. `sports.week.game` C121 lines in **12–55** (the offline band widened for the bench's own Phase 1–4 state). `sports.week.playoffs` 0, `sports.week.championship` 0 (an early-season week).
4. 0 `sports.week.*` lines on a GAME-clock citizen.
5. Work rows: #3 (coworker, R1) only on a recipient Active with employer class biz / untracked (not SELF_EMPLOYED, not Unemployed / Retired); #9 (workplace, R9) only on Active with employer class biz / untracked / self. Neither on a minor.
6. Per-row draws ≤ 40 for every planted row.
7. Care (W2 / W3): for every citizen whose Status (post-fire ledger, and the pre-fire one read beside it) is in hospitalized / critical (hospital), injured / serious-condition / recovering (mending), detained (custody):
   - every C121 LifeHistory_Log row is either a `care.<own group>` line, or a fact line from this list: Phase-4 health / admission / release / death lines; judicial (arrest, detained, decision, release); the named player's game-night injury line; money and ties (casino settle, migration pressure, bond shift, faith drift, home bought / sold, Business-Gain / Loss, wealth); career fact lines; the media-seen line (infrastructure.22); retirement.
   - 0 rows from the moment writers (ambient / micro-events, neighborhood, household moment, relationship moments, conduct, maneuver, education, game-night fan / staff, career texture / overwork, civic / media-mode, the generator's ordinary pool).
   - Any row outside the list is reported with its tag; whether it is a moment or a fact line is the lead's call.
8. `care.*` lines only on those citizens, and each only from its own group: 0 elsewhere.
9. W4: 0 C121 rows of anyone else naming an in-care citizen (full name in the text, or their POPID in WithPopId / a tag); a `saw <name> … last night` sighting of the previous night is listed apart.
10. Ghost-skips: c's own count, reported (c is compared to b only for the planted effects).
