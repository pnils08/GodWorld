# agy brief — attack the engine.393 build (engine-sheet, 2026-12-10)

**Read-only. Write only `output/antigravity/2026-12-10-review-e393-diff.md`.** No scripts, no sheet reads, no network.

What: branch `e393`, worktree `/root/GodWorld-e393`, the diff `git -C /root/GodWorld-e393 diff a069eb638..HEAD` (base = the e390 tip it was cut from). Plan: `/root/GodWorld/docs/plans/2026-12-10-ecl-is-the-source-with-weight.md` — §Design (a)(b)(c), the W1–W4 rulings (the builder's; not up for review), §Order, Acceptance. Proof so far: `scripts/engine393LineLibrary.test.js` (37/37) and `/root/GodWorld/output/engine-sheet/2026-12-10-e393/ab.js` (whole generator e390 vs e393 on the live ledger, three seeds byte-identical with nothing set; `--care` run).

Files: `phase02-world-state/loadEventContentLedger.js` (Kind=pool rows, `clubphase`, `care`), `utilities/careRule.js` (new), `phase01-config/engine94SheetContract.js` + `godWorldEngine2.js` (`ensureEngine393Config_`, `Phase2-CareRule` at both entry points), `phase05-citizens/generateCitizensEvents.js` (balance with pool weights, scopes, care narrowing, withIdx_, household moment, grief, bond calls), `phase07-evening-media/mediaFeedbackEngine.js` (coded sports lists removed), and the care skip in eleven writers: `generateGenericCitizenMicroEvent.js`, `generateGameModeMicroEvents.js`, `generateCivicModeEvents.js`, `generateMediaModeEvents.js`, `runNeighborhoodEngine.js`, `runHouseholdEngine.js`, `runEducationEngine.js`, `runRelationshipEngine.js`, `runConductEngine.js`, `maneuverEngine.js`, `applyGameNightMoments.js`, `runCareerEngine.js`; scripts `draftContentRows.js`, `deadBranchScan.js`.

Attack:
1. **Byte-identity at switch 0 with no pool rows** (Acceptance 1): any path where the candidate draws, writes or rolls differently from e390 — including a harness gap in `ab.js` (stubs both arms share that hide a difference, files it does not load).
2. **Pool weights:** the loader rules (blank / 0 / non-numeric / conditioned / malformed / owner prefix / family covering an owner / duplicate) and the hash; the balance math (`bucket = ledgerTotal × w / Σw`, idempotence, dial share, a single eligible key); a weight reaching a row it should not.
3. **The care switch:** a writer of the week's moments that still writes for a citizen in care (W3), or one that now skips a money/ties fact line it should keep (casino settle, migration pressure, bond shifts, faith drift, home lines, Career-Health); someone else's line that can still name a citizen in care (W4); an RNG draw that a skip removes where the comment says the roll is kept; the `S.careRule` read failing open or closed wrongly (`safePhaseCall_` swallows a throw — what happens then); the dry-run / replay entry point.
4. **clubphase:** the per-Cycle read, a raw World_Config override, an unknown phase, a week with no game.
5. **The removed sports lists:** any reader left of `eventPools.sports` or `Media-Sports` that now changes behavior.
6. **Truth docs:** a claim in the coupling map, SPREADSHEET or plan that the code does not do.

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
