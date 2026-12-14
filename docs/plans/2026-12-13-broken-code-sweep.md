---
title: Broken Code Sweep Plan
created: 2026-12-13
updated: 2026-12-13
type: plan
tags: [infrastructure, tests, code-health, draft]
sources:
  - output/research-build/2026-12-13-sweep/runSuites.js (the runner; skips any test whose code can reach a paid model client)
  - output/research-build/2026-12-13-sweep/main-suites.json (the first full run on main)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — row infrastructure.22"
  - "[[../reference/overnight_autonomy_session]] — the gate this sweep runs under"
---

# Broken Code Sweep Plan

**Builder's words (2026-12-13):** asked "Chase bugs and broken code all night?" → **"Yes and use as many agents as needed"**.

**Goal:** every test suite on main passes or is fixed, and every bug the sweep finds is fixed or filed — a code bug fixed, a stale test brought to what the code is meant to do, a question about the sim queued for the owner, never guessed.

**Rows:** infrastructure.22 · **Owner:** research-build · **Base:** main.

## Rules for the sweep

1. **Triage before touching.** Each failing suite gets one verdict, read at the line: CODE (the code is wrong), TEST (the test pins old behaviour the code deliberately changed — git log and the plan that changed it say so), ENV (the test leans on a file that is not in git, a path, a clock), or SIM (the right behaviour is a call about the sim) → morning list, untouched.
2. **A test is never weakened to pass.** No loosened assert, no skipped case, no fallback that hides a failure. A TEST verdict cites the commit and plan that changed the behaviour.
3. **Engine substrate** (`phase*/`, `utilities/`, `lib/`, `schemas/`) fixes follow the engine rules: sandbox proof on the exact candidate before PROD, one unproven change on the sandbox at a time (engine.398 holds it first). Node-only fixes (`scripts/`, tests) land on main after the suites pass.
4. **Agents** (builder: as many as needed): one bounded job each — one suite or one cluster — in its own worktree; rb verifies every diff at the line before it lands. Paid model calls stay off (the runner and every agent skip code that reaches a paid client).
5. **Found, not in scope:** a bug outside a failing suite is fixed here when it is code-only and small, else filed as its own row.

## Known at open (rb, 2026-12-12/13)

| # | Item | Where seen |
|---|---|---|
| K1 | wakeHealthPerception.test.js fails on main: "unexpected require in wakePerception: ./nextChapter" | rb sweep 2026-12-12 |
| K2 | testNeighborhoodLoop.js fails 2 on main (C2g3 suffixed reaction lines; C8f one-sided reaction) | rb sweep 2026-12-12 |
| K3 | maraM1 fails 8 on the base | pipeline.133 changelog 2026-12-11 |
| K4 | employerSuccess, loreWriter, notebooklmSourceInventory, personaProviderBrief, undockedMintAccount pass on main and fail in any other checkout — they read files not in git | rb sweep 2026-12-12 (e400 worktree) |
| K5 | The citizen card classes a `Setback` row (a ticket, a mail theft, a lost package) as an ordinary line: `kindOf` has no Setback branch and falls to `['p', 6]` | world-view/build.js:24-53 (read 2026-12-13) |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Full run on main (runner), triage list | rb | done 2026-12-13 — 357 pass, 4 fail (lib/mags.searchDisk, lib/wakePerception, scripts/testNeighborhoodLoop, scripts/wakeHealthPerception), 38 skipped because their code reaches a paid client (maraM1 among them: unverified, not run) |
| 2 | Agents fix by cluster in worktrees; rb verifies each diff | rb · agents | done 2026-12-13 — all five back, verified at the line, landed (below) |
| 3 | Engine-substrate fixes benched after engine.398 frees the sandbox | rb | first candidate LIVE 06:23 — stage 141 @276 (22 files at `e3c698c84`); second candidate LIVE 09:56 — stage 142 @277 (12 files at `92c206134`; bench: outcome tabs identical, 0 new Engine_Errors) |
| 4 | Re-run the full suite on main; close | rb | done 2026-12-13 — media-seen LIVE stage 147 @282 (re-based on stage 146, i22d bench); suite on main 351 pass, 0 fail, 51 guard-skipped (`main-suites-5.json`) |

## Results (2026-12-13)

| Item | Verdict | Landed |
|---|---|---|
| K1 wakePerception pair | TEST — pipeline.111 (c4260bb48) moved the prompt builder to lib/citizenWakePrompt.js; pipeline.131 Cut 7 (d2a237dc9) added a nextChapter require and `__dirname` use the vm sandbox did not stub. Asserts read the same strings where they live now | `13a62d3a6` — 300/0, 37/0 |
| K2 neighborhood loop | TEST ×2 — engine.356 A2 (30920d7bd) removed the 12% " near <place>" tail on purpose (C2g3 now pins its absence); the same commit moved the seeded stream so one fixture Cycle missed composure 95 (C8f: 8 Cycles, asserts unchanged) | `86dbcf74c` — 69/0 |
| mags search leak | TEST + ENV — no leak: the test's path parser kept a trailing colon (lib/mags.js:757 prints "— path: …"); its replay pinned the live corpus. Fixture city in a temp dir; live corpus kept as an invariant (644 paths, all canon); two mutation probes fail it | `86dbcf74c` lineage — main run: 644 paths all canon |
| K4 untracked files | narrowed — the repo's convention is full /root/GodWorld paths (the live system runs only there); a relative-require change to lib/wakePerception.js broke the vm stubs other suites key by full path and was put back. Kept: notebooklmSourceInventory compares to the checkout root; undockedMintAccount reads a fixture commander dir (UNDOCKED_COMMANDER_DIR). Held: loreWriter / personaProvider fixes (the spend guard refuses both suites, so they cannot be run) | kept parts landed; suites pass on main |
| K5 card tag classes | CODE — Setback, Career-Layoff, RoutineRetrenched, Casino-Loss-S/M/L → ['h', 6]; Stumble → ['h', 3]. Health / Care-Visit left (ruled everyday); a citizen's own Transgression colour → owner (morning list) | `b4a486ccc` — 6/6 |

**Runner and the guard.** The first run used a check that knew one paid provider; it ran 13 suites the guard refuses (other providers). A read-only audit traced all 13: none could reach a paid endpoint (11 never reach a request path; citizenVoice.generate and loreWriter.openrouter run under a replaced global fetch). The runner now asks the guard itself before each suite (`72e8e27fb`).

**Second full run on main:** 348 pass, 0 fail, 51 skipped (guard-refused; not run).

**Wider scans (no failing test behind them), 2026-12-13:**
- Syntax: `node --check` over 1,113 code files — 0 errors.
- Missing local requires: 15 hits, 14 are usage notes in comments or strings inside tests; 1 real — `scripts/canon_check.js` loaded `./lib/sheets` from scripts/ (broken since 1f2e40594); fixed `3d1462757`.
- Apps Script duplicate top-level functions (auditFunctionCollisions): 0 of 1,940.
- Coupling map: six sections named retired files; removed with their retiring commits (`2e60dbf6a`); couplingCheck 0 / 0 / 0.
- Cron logs (last week, rotated): operational only — Sheets read quota, a provider error, an old billing cap; no code fault.
- Engine_Errors (live, synced): old handled rows (C108–C116); nothing new in tonight's fires.
- deadBranchScan: 63 never-fire gates, nearly all sentiment thresholds below the city's live range (−0.18..0.40) — sim tuning, not code; 13 always-true are divide guards. Not touched.
- engine_audit_c119: stuck initiatives, hood decay, a coverage gap — the city's own ailments (initiatives are the repair mechanism); not code.

**Found, filed, not changed:**
- Simulation_Ledger.LastUpdated mixes the wall clock (`ctx.now`: conduct, relationships, neighborhood, promotions, civic initiatives, intake — ~13 writers) with the in-world stamp (chaos cars, the visit pass, the victim pass). The sim's rule is its own clock; readers are display only (queryLedger, wd-cards volatile). A many-file engine tidy, not a sweep fix — a row if the owner wants it.
- ~~The card colours a `Media-*-Down-*` line pleasant~~ — fixed on the owner's word ("Run agent out the ordering slip"): no commit or comment showed intent (both family branches date from f85207713, the first build); a graded -Down- line in the Work… and Media… families now takes 'h' at the family's own rank (4 / 9), as PostCareer and QoL do — 113 rows in the C118–C119 log (Media 108, Education 3, Work 1, Community 1). worldViewCardLead 7/7.
- A citizen's own Transgression lines colour as ordinary on the card — owner 2026-12-13 "Yes": coloured hard, colour only at rank 6 (`0ffa8fbbb`, test fix-up `48cd0b7f5`).
- World_Config reads with no row and no seed (agent scan of phase01–10 + utilities vs the 12-13 live snapshot and all 33 seed lists): 17 keys, 0 that throw. Nine are the migration → economy feedback (`applyMigrationDrift.js:524-655`: on by default, max delta 3 / 2, scale 2 / 2, brief counts) — running every Cycle on coded values; already inventoried in engine.368's plan §2.6 (engine-sheet's row, no cut approved), so not touched here. Four are object-valued `manual*Inputs` / `cityCapacity` with no writer anywhere (never set); `rngSeed` / `rngState` / `sportsState_Oakland` are harness or override hooks, not dials. 45 seeded keys are absent from the snapshot and append at the next real fire (engine.369/387/391/396/404).
- Header-order scan (agent; every constant header list and literal row writer vs the 93 snapshot tabs): no positional mis-write in a normal fire today (~38 lists MATCH, ~10 are prefixes, ~20 write by name). Found:
  - `scripts/seedHouseholds.js` (the C84 one-time seed) would delete and rebuild Household_Ledger with an outgrown 14-column header — 977 live households wiped if re-run; `scripts/canon3_backfill_t9.js --apply` appends by an S232 list (C MaidenName / P SpouseId moved). Both now refuse (`76d3ab2b8`).
  - `mediaRoomIntake.js:765` `flagCitizenForTierReview_` (Phase 11, reachable on a profiled / featured usage) appends `[full name, …, 'pending', note]` to Advancement_Intake1, whose live layout is First / Middle / Last / RoleType / Tier / ClockMode / CIV / MED / UNI / Notes — the full name lands in First, 'pending' in CIV, the note in MED; the intake would hold it as incomplete or mint a duplicate named person. Owner 2026-12-13: "Just let them know they were maybe" → shown two lines → **"Yes on the 2 lines"**: the intake row stops; the citizen's own record gets "read their own profile in the Bay Tribune" (profiled) / "saw themselves featured in the Bay Tribune" (featured); no tier change, fame unchanged. Agent building on a branch; bench and PROD after C120.
  - `mediaRoomIntake.js:732` `logCulturalMention_` writes 7 calendar cells past Media_Ledger's last header (Y); 4 rows from C90 carry them; harmless, left.
  - Dead code with stale layouts: `householdFormationEngine.js:934` `formNewHouseholds_` (disabled, no caller), `ensureNeighborhoodDemographics.js:211` `updateSingleNeighborhoodDemographics_` (no caller; would blank the education columns), `undockedShowContract.js:12` `FEED_HEADERS` (export only). Left.
  - Old shifted rows from positional writers before engine.318 (5ed4ceba2): Citizen_Usage_Intake rows 853–877, Citizen_Media_Usage rows 526–560 (C90), Media_Ledger 4 rows. Engine output stands (Rule 4); not touched.
  - Reflection_Intake columns I–K (BondTarget, Tension, Resolves) carry data with no header; writers and readers agree by position (documented).
- Dropped-write scan (agent; acorn AST over 169 engine files, each hit checked against the 93 snapshot headers): no unguarded write to a column missing live today. 14 functions wrote to present columns with no guard (a renamed column would vanish into `row[-1]`); each now refuses by name (`532a65348`): updateNamedCitizens_, runGenerationalEngine_ / applyMilestone_, runCivicInitiativeEngine_ (veto block) and manualRunVote, executeOwnerMove_, updateHeritage_, reconcileHouseholds_, runAsUniversePipeline_, the rehire matcher, and the conduct / education / household / neighborhood / relationship engines. Missing live, other classes (reported): Simulation_Ledger has no `Occupation` column, read by `ensureNeighborhoodDemographics.js:435` and `seedRelationBondsv1.js:105` (both dormant; which column should stand in is a sim call); `updateHouseholdWealth_` never runs (needs Household_Ledger.HouseholdWealth, not live — returns updated 0 every Cycle); CreatedAt / OriginVault writes skip quietly (optional columns, not live).
- `processAdvancementIntake.js:856` looked up 'Last Updated' (live: 'LastUpdated') — an intake edit or a minted citizen never got a stamp; fixed in the candidate (in-world stamp).
- `updateNamedCitizens_` skipped only 'Deceased' with a capital D; the ledger writes 'deceased', so every dead row was re-stamped each fire; fixed in the candidate.
- Swallowed-error audit (silent-failure agent, read-only; 234 catch sites, 78 missing-tab guards, 209 column-missing returns): 25 consequential silent failures. Worst: the Phase-10 state saves (finalizeCycleState.js ~:549, ~:741) log to Logger only, so a failed save is invisible and next week opens on a two-Cycle-old state; v3Integration.js ~:117 swallows the hook / texture / tracker / media modules; generationalEventsEngine.js ~:1289 / ~:1318 overwrite an unparsable ChildrenIds / Members cell with only the new entry (data loss); the aim guard's PropertiesService failure falls back to the live id unlogged (utilityFunctions.js ~:261, ~:290); five carry-forward seed loaders swallow a bad blob. A second engine candidate takes the ones that can change nothing today (logging; named throws only where the snapshot proves the tab exists; never overwrite a corrupt list) — agent building on top of the first candidate. The ~40 JSON-cell and missing-column return sites are a later pass.
- **The engine candidate** (`e3c698c84`, 22 files): Simulation_Ledger.LastUpdated stamped in-world by all 38 engine writers (agent map: every reader is display, excluded or dead; nothing parses it as a date) + the 14 guards + the two fixes above. Every stamp variable reused is declared earlier in its own function (checked). Suites: 348 pass, 1 fail (employerSuccess — the known checkout-only case), 51 guard-skipped. Benching.
- `runDryRunCycle` / `replayCycle` (godWorldEngine2.js ~:2204, :2309) run the phases without the `ensure*Config_` seeding that `runWorldCycleLocked_` does; a dry run or replay on a sheet still missing seeded keys hits by-name throws (caught per phase). Seeding there would make a dry run write the sheet — left; noted.

## Acceptance

1. The runner on main: every suite PASS, or each remaining failure carries a SIM verdict on the morning list or a filed row.
2. Every fix is a committed change with its verdict in the commit message; no assert loosened.

## Reviews reconciled

| Review | Lane | File | Result |
|---|---|---|---|
| Diff review, media-seen re-base + pipeline.134 Task 4 | agy | `output/antigravity/2026-12-13-review-i22d-diff.md` | SHIP; 2 NOTE checked at the line, not folded (no output change; the candidate was on the bench): unused `p` in `inferSeedFormat_`; a manual run with no LifeHistory_Log tab counts a line it did not log |

## Changelog

- 2026-12-13 (research-build) — Opened on the builder's word; runner written (skips paid-client code); first full run on main.
- 2026-12-13 (research-build) — Full run on main: 357 pass, 4 fail, 38 skipped (paid-client reach). Five agents dispatched, one cluster each, own worktrees.
- 2026-12-13 (research-build) — All five clusters verified and landed; runner now defers to the guard (13 suites had run past it; audit: no paid call possible); second run 348/0, 51 guard-skipped. Open: conduct's wall-clock LastUpdated, the Media -Down- colour, the Transgression colour (owner).
- 2026-12-13 (research-build) — Wider scans: syntax 0, one broken require fixed, collisions 0, coupling map cleaned, logs and errors clean of code faults; LastUpdated mixed clocks filed.
- 2026-12-13 (research-build) — Card colour ordering slip fixed on the owner's word (113 graded -Down- rows now hard at their family's rank).
- 2026-12-13 (research-build) — Config-fallback scan: 17 keys with no row (9 migration feedback → engine.368's existing inventory, not touched), dry-run seeding gap noted.
- 2026-12-13 (research-build) — Header-order scan: no live mis-write; two dangerous one-off scripts now refuse; the media tier-review flag's wrong layout goes to the owner.
- 2026-12-13 (research-build) — Dropped-write guards and the LastUpdated in-world change combined into one engine candidate with two small fixes; on the sandbox.
- 2026-12-13 (research-build) — Swallowed-error audit: 25 findings; second engine candidate (no-behaviour-change fixes) building.
- 2026-12-13 (research-build) — First engine candidate bench PASS (LastUpdated the only changed column, 1,078 in-world) and LIVE stage 141 @276.
- 2026-12-13 (research-build) — Second engine candidate (swallowed-error pass) bench PASS and LIVE stage 142 @277.
- 2026-12-13 (research-build) — Owner: own-crime card colour "Yes" (landed); media profile → the two lines "Yes" (building).
- 2026-12-13 (research-build) — Media-profile line built on a branch (e9c7df182: Phase-11 direct write, hand-typed rows only). Owner "Yes": the paper's own featured people get it too → reworked to one door, where paper fame is scored (Citizen_Media_Usage, through ctx.ledger), exactly once per usage row. Bench + PROD after C120.
- 2026-12-13 (research-build) — Media-seen line reworked to one door (Phase 5 processMediaUsage_, ba7d65987 / 6bdcedc7a; fame unchanged against main). Owner: "Agree" — a hard-light feature gets no media-seen line; "you should get the line the week you are covered or featured" — pilots get it every week named (profiled / featured only; no words for mentioned / quoted). Final change building; bench + PROD after C120.
- 2026-12-13 (research-build) — Media-seen candidate (ca9ea7160, 2 files) bench PASS: 5 featured citizens got the approved line, fame identical. PROD after the live C120 (prod-push.sh ready, dry run clean).
- 2026-12-13 (research-build) — Task 4: full suite on main after stages 141–142 — 349 pass, 0 fail, 51 guard-skipped. Left: the media-seen PROD push after the live C120, then close.
- 2026-12-13 (research-build) — /dev/null was a regular file 06:23–13:11 (a world-view build renamed over it; git gc read its junk). Device restored, build.js guarded (`3f458f75e`); suite re-run after: 349 / 0 / 51 (main-suites-4.json), fsck clean.
- 2026-12-13 (research-build) — Media-seen re-based: engine-sheet's stages 143–146 changed `processAdvancementIntake.js`; merged clean, re-benched with pipeline.134 Task 4 (i22d: three C121 fires on a six-row bench plant; arm a re-fired as a2 — it had trusted carry-forward props left by the previous bench). a2 vs b: only the three lines (Amara Osei featured, Harry Hayward profiled, Austin Reaves featured once for two rows) and their dial folds. LIVE stage 147 @282.
- 2026-12-13 (research-build) — Three suites that broke on main after C120, each TEST/ENV: workLines (infrastructure.19 added an argument after the one it reads, `b3e07c821`), hoodTableCity (the dump is the city-sized table since C120; control rebuilt on the pre-133 shape, `484682c65`), articleContamination (the E102 athlete was archived at C120; fixture snapshot, `d340b30ea`). Suite 351 / 0 / 51. Closed.
