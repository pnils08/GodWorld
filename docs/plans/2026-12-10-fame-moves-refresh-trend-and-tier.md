---
title: Fame Moves Refresh Trend and Tier Plan
created: 2026-12-10
updated: 2026-12-10
type: plan
tags: [engine, fame, draft]
sources:
  - output/production_log_run_cycle_c119_gaps.md §G-EC58 (the finding, ruled 2026-12-10)
  - output/research-build/2026-12-10-e391-bench/RESULTS.md §Acceptance 6, accept6.js (11 / 13 unsighted moved rows kept last week's trend and tier)
  - docs/plans/2026-12-09-who-the-night-sees.md D4 (engine.391, PROD stage 113): helpers scoped to sighted rows
  - phase07-evening-media/culturalLedger.js, updateTrendTrajectory.js, updateMediaSpread.js; phase03-population/updateCityTier.js; phase10-persistence/recordMediaLedger.js; phase05-citizens/processAdvancementIntake.js; phase07-evening-media/citizenScandal.js, mediaRoomIntake.js; phase01-config/godWorldEngine2.js
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.392"
  - "[[2026-12-09-who-the-night-sees]] — engine.391, the build whose D4 this extends"
---

# Fame Moves Refresh Trend and Tier Plan

**Builder's words (2026-12-10):** asked "when a famous name's score drops without them being seen (the weekly fade, or now a scandal), their trend and tier don't update. One test citizen fell 16 → 13 after a scandal and still reads 'viral' / 'Iconic'. Should a drop refresh the trend and tier?", answered **"Yes, new job"** (gap log G-EC58: "any week a name's fame moves, trend and tier are recomputed").

**Goal:** every Cultural_Ledger row whose FameScore moves in a Cycle, sighted or not, carries TrendTrajectory and CityTier computed once from its flushed final score; a row that neither moved nor was sighted is not written. Proven on unit suites, the sandbox (PROD vs candidate, same Cycle) and the first live Cycle.

**Rows:** engine.392 · **Owner:** research-build

## Ground truth read at the line (2026-12-10)

| # | Fact | Evidence |
|---|---|---|
| G1 | One accumulator per Cultural_Ledger row per Cycle: `{ base, paper, decay, sightings, scandal, floor }`; `base` = the FameScore cell from the tab read once (`acc.data`) the first time any writer touches fame (Phase 5) | culturalLedger.js:158-183 |
| G2 | Final = clamp 0..100 of base + paper + decay + sightings + scandal, lifted to 25 when `floor` | culturalLedger.js:188-192, :126-128 |
| G3 | **Paper** (incl. hard light, −2): `culturalFameAddPaper_(ctx, popId, delta)` onto the POPID target row (highest-fame linked non-dynasty, non-institution row). Applies to any citizen with a target row, famous or not; the delta is `paperFameDelta_` (+5/+1/−2, print coverage types only; a named non-print Source scores 0). Phase 5. RESULTS.md arm (c) reads the planted hard light's 0 as "the −2 applies only to a famous name"; the code says otherwise — the plant's Source cell was `E391-BENCH NON-CANON` (mediaplant.js:11, col Q), a named non-print source, so `paperFameDelta_` returned 0 (:119) | culturalLedger.js:198-205, :117-124, :134-150; processAdvancementIntake.js:413-415, :556-561 |
| G4 | **Floor** (engine.118): `culturalFameMarkFloor_` touches the target row and sets `floor` (a row below 25 is lifted to it); a roster registration with no row creates one. Phase 5 | culturalLedger.js:211-220; processAdvancementIntake.js:1486-1499; registrar :739-740 |
| G5 | **Fade**: `decayCulturalFame_` loops every row with FameScore > 0 and a LastSeenCycle more than 10 Cycles old, `decay −= 1`. Phase7-Famous, before tonight's sightings | culturalLedger.js:352-373; buildEveningFamous.js:101 |
| G6 | **Sighting**: `registerCulturalEntity_` (cause ≠ `roster`) → `sightings += 1`, MediaCount / LastSeenCycle intents, and `helpExisting_` marks `e.help = { accum, source }`. Only caller with a sighting: buildEveningFamous.js:608 (source `'SystemEngine'`). Target row: exact Name, then POPID | culturalLedger.js:645-674, :680-687, :714-764; :547-562 |
| G7 | **Scandal**: `culturalFameAddScandal_` → `scandal += −2` on the POPID target row, or `pc.scandal` on a pending CREATE. Phase7-Scandal | culturalLedger.js:225-235; citizenScandal.js:143 |
| G8 | **Pending CREATE**: the append row carries literal `TrendTrajectory 'rising'`, `MediaSpread 1`, `CityTier 'Local'`; the flush finalises only its FameScore | culturalLedger.js:798-816, :280-295, :338-342 |
| G9 | **The gap**: the flush runs `culturalFameDerived_` only `if (e.help)`; an unsighted row whose final ≠ base gets its FameScore intent and nothing else | culturalLedger.js:261-266 (`if (e.help)`), :266-278 |
| G10 | `culturalFameDerived_` reads `e.help.accum.mediaCount` and `e.help.source` — it would throw on a row with no `e.help`. It writes a cell only when the computed value differs from the pre-Cycle cell; spread via `mediaSpreadAfter_(prev, source)`; FirstRefSource only for a named non-engine source; stores `e.derived = { final, trend, spread, tier }` | culturalLedger.js:307-326 |
| G11 | `acc.iMedia` (MediaCount column index) is set and read nowhere | culturalLedger.js:168; grep `iMedia` |
| G12 | MediaCount has one writer in the Cycle, the registrar's sighting (`sightExisting_`, and the CREATE row). "MediaCount moved" ≡ `e.help` | culturalLedger.js:645-657, :696-703, :809; grep `MediaCount` over phase* utilities lib |
| G13 | `mediaSpreadAfter_(cur, source)`: empty or `'SystemEngine'` source → `cur`; a named source → `cur + 1`. It is a per-sighting rule; the paper, fade, floor and scandal paths pass no source (`culturalFameAddPaper_(ctx, popId, delta)`, `culturalFameAddScandal_(ctx, popId, delta)`) | updateMediaSpread.js:47-52; culturalLedger.js:198, :225 |
| G14 | `trendTrajectoryFor_(prev, final, mediaCount, spread)` and `cityTierFor_(final, mediaCount, spread, trend)` are pure; no rng, no sheet | updateTrendTrajectory.js:10-38; updateCityTier.js:62-97 |
| G15 | Phase order, both entry points: Phase5-Advancement :771 / :2502 → Phase7-Famous :844 / :2573 → Phase7-Scandal :847 / :2576 → Phase7-FameFlush :850 / :2579 → Phase10-MediaLedger :954 / :2673 → Phase10-ExecuteIntents :975 / :2684. Every fame writer runs before the flush; the flush runs once (`acc.flushed`) | godWorldEngine2.js (runWorldCycleLocked_ :575, runCyclePhases_ :2373); culturalLedger.js:250-251 |
| G16 | `recordMediaLedger_` (before the executor) takes FameScore from `culturalFameFinal_(famRow)` and trend / spread / tier from `famRow.derived` when present, else the sheet (last Cycle's). Its names are `S.mediaIntake` = famousSightings + famousPeople + namedSpotlights | recordMediaLedger.js:85-108; buildMediaPacket.js:419-479 |
| G17 | Media_Ledger's second writer `logCulturalMention_` runs at Phase 11 (after the executor), reads the sheet by exact Name | mediaRoomIntake.js:701-727; SHEETS_MANIFEST.md §9 :204 |
| G18 | Manual operator path `runAdvancementIntakeManual`: `ctx.manualRun`, Phase 5 only (paper + floor + roster), then `flushCulturalFame_` writes direct (`culturalLedgerSheetDirect_`); `culturalFameDerived_` already takes `directSheet` | processAdvancementIntake.js:205-237; culturalLedger.js:255, :322-324, :330-334; SHEETS_MANIFEST.md:203 |
| G19 | dryRun / replay: the executor logs intents and executes none; the flush only queues | persistenceExecutor.js:89-95; writeIntents.js:91-106 |
| G20 | Bench C120 (b = PROD on the night): 57 rows; 3 sighted, 11 unsighted moved (all fade), 43 unsighted unmoved; (c): 13 unsighted moved (fade + scandal). Media_Ledger C120 rows = the 3 sighted names only. 0 dynasty / institution rows; 23 rows at FameScore ≤ 0 (the fade skips them) | e391 snaps b-pre/b-post, c-pre/c-post via tabdiff.js `load` |
| G21 | `scripts/engine391WhoTheNightSees.test.js` crashes on main at §1: its neutral baseline is `git show main:` (:21, :90), which since the merge `ca539ce6c` is the engine.391 code (needs World_Config keys → `engine391Num_` throws, utilityFunctions.js:88-90). Pinned to `ca539ce6c^1` in a scratch copy: 49 passed, 0 failed | run 2026-12-10 |

### Who moves FameScore, and what gets trend / tier today

| Path | Phase | Row reached | Trend / tier today |
|---|---|---|---|
| Sighting (+1) | 7 Famous | exact Name, else POPID target | yes (`e.help`) |
| Paper incl. hard light (+5/+1/−2) | 5 | POPID target | **no** unless also sighted |
| Famous floor (→ 25) | 5 | POPID target / personal same-name row | **no** unless also sighted |
| Fade (−1) | 7 Famous | every row > 0, quiet > 10 Cycles by the pre-Cycle LastSeenCycle | **no** unless also sighted tonight (the fade is decided before the sightings, buildEveningFamous.js:101) |
| Scandal (−2) | 7 Scandal | POPID target or pending CREATE | **no** unless also sighted |
| Pending CREATE | 5 / 7 | new row | literal `rising` / 1 / `Local` (G8) |
| Clamp 0 / 100 | flush | — | a clamped no-change is not a move |

### Writers and readers of the four columns

| Column | Writers | Readers |
|---|---|---|
| FameScore | `flushCulturalFame_` (culturalLedger.js:266-278, :283); CREATE row (:810); dynasty append (generationalWealthEngine.js:3485-3488). No script writes it | culturalLedger.js:134-150, :375-407 (status map → buildEveningFamous.js:235, generateCitizensEvents.js:4065-4068); buildEveningFamous.js:679-695 (night weight); recordMediaLedger.js:96, :106; mediaRoomIntake.js:718; citizenContextBuilder.js:740 (`getCulturalStatus_` :728, operator); scripts: buildTrendsSlice.js:74, buildArtsSlice.js, buildCulturalCards.js:576-611, buildCitizenCards.js:938, integrateCelebrities.js (operator, threshold :15), workerWake.js:541, worldViewCheck.js:659, dumpBeatTabs.js:73 (→ output/beats). Mentioned by name, not opened (the job does not change FameScore, so none is affected): the five `*EclPool.js` scripts, wdCardsDaemon.js, loadEventContentLedger.js:108 (comment), cron-desk-run.js:1763 (`sheet_read` tool, whole tab), cityFeedWriter.js:37 (tab list) |
| TrendTrajectory | `culturalFameDerived_` (:317); CREATE `'rising'` (:811); dynasty `'rising'` (generationalWealthEngine.js:3487) | recordMediaLedger.js:97, :107; mediaRoomIntake.js:719; citizenContextBuilder.js:741; buildTrendsSlice.js:76; buildArtsSlice.js:53; buildCulturalCards.js:576; buildCitizenCards.js:939; integrateCelebrities.js:142, :210; workerWake.js:541; worldViewCheck.js:659 |
| CityTier | `culturalFameDerived_` (:319); CREATE `'Local'` (:815); dynasty `''` (generationalWealthEngine.js:3487) | culturalLedger.js:386, :399 (status map; no phase reads `.cityTier`); recordMediaLedger.js:99, :107; mediaRoomIntake.js:721; citizenContextBuilder.js:744; buildCulturalCards.js:579, :611; integrateCelebrities.js:139, :203, :282; workerWake.js:541; worldViewCheck.js:659 |
| MediaSpread | `culturalFameDerived_` (:318); CREATE `1` (:813); dynasty `0` | recordMediaLedger.js:98, :107; mediaRoomIntake.js:720; buildCulturalCards.js:578 |

Media_Ledger: written by `recordMediaLedger_` (Phase 10) and `logCulturalMention_` (Phase 11); no cycle or newsroom code reads it (grep `Media_Ledger` over phase* utilities lib scripts dashboard: buildDeskPackets.js:405 is a header comment — its reads, :436-445, name no Media_Ledger; checkCycle81Data.js one-off; auditSheetHeaders.js header audit; the `MEDIA_LEDGER` / `CULTURAL_LEDGER` constants, utilities/sheetNames.js:39, :42, have no user outside that file). The newsroom and card readers print the word or tier (buildTrendsSlice.js:112, buildArtsSlice.js:53, buildCitizenCards.js:738, buildCulturalCards.js:497); the one reader that gates on a tier is the operator script integrateCelebrities.js (:15, :203, :282).

## Design

Doctrine: SIM_DOCTRINE §16 — a column that never moves is scenery. Trend and tier frozen on a row whose score moves is that case; after the cut they move with their own cause, the score. §1 — nothing here sets an outcome: no cap, no count, the same rule on every moved row.

### D1. The cut (`culturalLedger.js` only)
- **Flush gate** (:261-265): run the derived pass when `e.help || fin !== e.base`. Today it runs only on `e.help`. It stays in the same loop, after `fin` is computed and before the FameScore intent. Every fame writer has run by then (G15), and the flush runs once (G15).
- **`culturalFameDerived_` with no sighting** (:307-311): `mediaCount = e.help ? e.help.accum.mediaCount : the pre-Cycle MediaCount cell (src[acc.iMedia], 0 when the column is absent)` and `source = e.help ? e.help.source : ''`. The trend reads `(e.base, fin, mediaCount, spreadPrev)` and the tier reads `(fin, mediaCount, spreadPrev, trend)`. Nothing else changes.
- **Counter:** `out.derivedUnsighted` beside `out.derived` on `S.culturalFameFlush` (the flush log line, :296-297). The sandbox count is read from it.
- No new function. No rng. No new sheet read. Writes are cell intents on the cycle path and direct only on the manual path, which is already in §9. A sighted row is computed exactly as today.

### D2. MediaSpread on a non-sighting move: unchanged
The code's rule counts sighting sources (G13). The paper, fade, floor and scandal paths carry no source into the accumulator, so `mediaSpreadAfter_(prev, '')` returns `prev`, and the "only when different" guard (:318) writes no MediaSpread cell. FirstRefSource is untouched for the same reason (:320). A `SystemEngine` sighting adds none (engine.391 D4, unchanged). Whether a printed naming should count as a source is held (N3).

### D3. Untouched means untouched
A row that was not sighted and did not move gets no write, guaranteed three ways:
- A row absent from `acc.rows` is never visited.
- A touched row with `fin === e.base` and no `e.help` fails the gate. This covers net zero (paper +1 with fade −1), the floor already met, clamp at 100 (100 + 5; 99 + 5 → 100 is a move — agy F4) and clamp at 0 (a 0 row hit by scandal), and a roster-only call.
- Even a gated row writes only the cells whose value differs from the pre-Cycle cell (:317-319).

Proof: unit cases for each, with zero intents on the three columns. On the bench, every unsighted, unmoved row is byte-equal between PROD and the candidate.

### D4. Media_Ledger
- `recordMediaLedger_` needs no change. Once a moved row has `e.derived`, :107 copies its trend, spread and tier. A name in `S.mediaIntake` whose row moved unsighted (a named spotlight) now carries the fresh pair instead of last Cycle's. Sighted names are as today. A name whose row did not move reads the sheet, which still holds the correct, unchanged values.
- `logCulturalMention_` (Phase 11) reads the sheet after the executor, so it reads the refreshed cells.
- At bench C120 the Media_Ledger names were the 3 sighted ones (G20), so Media_Ledger is predicted identical there.

### D5. Interactions (all from the code; none needs a ruling)
- **engine.118 floor:** a row lifted below 25 → 25 moved, so it is refreshed (e.g. 20 → 25, delta +5 → `rising`; a lift of 15 or more, e.g. 8 → 25, reads `viral` and adds 6 tier points — the rule's own bands, updateTrendTrajectory.js:17, updateCityTier.js:84). A floor already met with nothing else is unmoved, so it is untouched.
- **Pending CREATEs:** not in `acc.rows` and not gated. They keep the literal starting values (G8), exactly as today. This is out of the ruling's "moves" and held as N2.
- **POPID vs exact name:** the accumulator keys by sheet row number. Each row is refreshed from its own `acc.data` cells and its own terms. This holds when a citizen's sighting lands on an exact-Name row and their paper lands on the POPID target row, which is a different row. `recordMediaLedger_` resolves in the registrar's order (:88-92) and reads the derived values of the row it resolved.
- **Dynasty rows** (none live, G20): appended with blank CityTier and MediaSpread 0. After 10 quiet Cycles the fade moves them, and they get their first computed tier. Correct by the rule.
- **Manual path** (`runAdvancementIntakeManual`): its paper and floor moves now get trend and tier written direct, beside the FameScore. This is needed, not optional. The next Cycle reads the already-moved score as its `base`, so without it a manual-run move would never refresh. The §9 row text changes from "a sighted row" to "a sighted or moved row".
- **dryRun / replay:** inherited. Intents are queued and logged, none executed (G19).

### D6. What the city sees
- Fading names stop reading their last sighting's word. At bench C120 (PROD night), 11 rows go to `cooling` or `established`: Marin Tao, 16 → 15 with MediaCount 25, reads `established` / `Global`, not `viral` / `Iconic`. 5 of the 11 also drop a tier.
- Celeste's and Kai's slices (`buildTrendsSlice.js:76`, `buildArtsSlice.js:53`) print the new word from the next dump.
- `integrateCelebrities.js` (operator, FameScore ≥ 65 and Iconic / National / Global — the code at :33; its :15 header says two) qualifies fewer faded names.

Illustrative, from the e391 snaps; the engine's own functions were loaded here, while the bench proof uses a transcribed copy:

| Row (arm b = PROD night) | Fame | MC / Spread | Now | After |
|---|---|---|---|---|
| Marin Tao | 16 → 15 | 25 / 12 | viral / Iconic | established / Global |
| Derek Obi | 3 → 2 | 6 / 6 | surging / National | cooling / Regional |
| Eric Taveras, Arturo Ramos, Mark Aitken | −1 | 3 / 3 | rising / Regional | cooling / Local |
| Marcus Webb, Jose Colon, John Ellis, Benji Dillon, Isley Kelley, Mike Paulson | −1 | ≤ 2 / ≤ 2 | stable or rising / Local | cooling / Local |

Arm (c), which carries the scandal: Marin Tao 16 → 13 reads `cooling` / `National`, giving 13 rows, 13 trend cells and 7 tier cells.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **Build D1** in a git worktree (not the shared tree): `phase07-evening-media/culturalLedger.js`, which takes the flush gate (:261-265), the no-sighting branch of `culturalFameDerived_` (:307-311) and `out.derivedUnsighted`. True the comments at :54-57, :261 and :302-306 from "sighted" to "sighted or moved" | rb | done 2026-12-10 `9f8f9df1d` |
| 2 | **Unit suites.** (a) `engine391WhoTheNightSees.test.js`: pin the §1 baseline to `ca539ce6c^1` (:21/:90). The suite is red on main today (G21), and the fix is proven 49/49. Extend §5, where row 30 → 28 by scandal, unsighted, gets one TrendTrajectory `cooling`, one CityTier `Local`, no MediaSpread and no FirstRefSource, with `e.derived` set. A 0 row hit by scandal queues nothing. Extend §6 so an unsighted moved row in `mediaIntake` carries its derived pair. (b) `sportsWeekCity.test.js`: make the `culturalFameDerived_` wrapper (:588-591) null-safe on `e.help`. In the whole-Cycle world (:833-868), r4 floor 20 → 25 gets `rising` and r5 1 → 0 gets `cooling`, each a single intent, with no tier cell where the tier is unchanged (`Local`). Add a net-zero row (paper +1, fade −1), a clamp-100 row and a floor-met row, each with zero intents on the three columns. Rewrite the roster-only check (:891-899): it reads the fake sheet, which intents never write, so it proves nothing; it should assert zero intents on the three columns. The manual path (:981-994) must write the cells that differ direct, with no intents: r2 40 → 43 `rising` / `Regional`, r3 99 → 100 tier `Regional` only (delta +1, trend stays `stable`), r4 20 → 25 `rising` with no tier write (stays `Local`), r5 1 → 0 `cooling`. The failure path (:950-959) names both the row-3 derived failure and the FameScore owed. (c) `tierLadderState.test.js`: its context now loads the three pure helpers, since `culturalFameDerived_` calls them before checking the column indexes (the engine's global scope always has them; agy F4). Run the full `scripts/*.test.js` | rb | done 2026-12-10 — `9f8f9df1d` + fold `4e9879c93`: engine391 53, sportsWeekCity 140, tierLadderState 52; full suite vs main no new failure (5 worktree-only env reds) |
| 3 | **Truth docs, same commit:** `docs/engine/SHEETS_MANIFEST.md` :53 (D4 sentence) and :203 (§9: "a sighted or moved row"); `docs/engine/ENGINE_COUPLING_MAP.md` :585, :779, :785, and :787 (drop the G-EC58 catch). No function is added, so run `/stub-engine` only as a check | rb | done 2026-12-10 in `9f8f9df1d` (stub maps unchanged) |
| 4 | **One agy review** (builder 2026-12-10: agy is the adversarial reviewer) of plan + diff; every finding checked at the line and folded here; at most one re-review | rb / agy | done 2026-12-10 — SHIP-WITH-FIXES, folded (§Reviews reconciled) |
| 5 | **Sandbox proof** on the shared SANDBOX 1004, with one unproven change in flight. engine-sheet's engine.390 re-bench (it "needs a merge with stage 113", `9c1c919f7`) is told first and sequenced. From one live sync, fire two arms at the next unfired Cycle C<N> with a resync between: (a) the code at the top of DEPLOY_HISTORY §PROD at that time, and (b) that code + Task 1. No plants: the change draws no rng, so the night, the scandals and every FameScore must match. Compare with `tabdiff.js` a-post vs b-post. A new `accept-g58.js`, modelled on `accept6.js`, transcribes the rules (not loaded). It takes the prediction set from arm (a)'s own pre/post: rows with LastSeenCycle ≠ N and FameScore post ≠ pre. Expected diff: only those rows' TrendTrajectory and CityTier, each equal to the transcribed rule from (pre score, post score, MediaCount, MediaSpread), plus Media_Ledger rows whose name resolves to one of them, plus the known noise (Story_Hook_Deck HookId, Riley_Digest inner timestamp, World_Config lastRun, time columns). MediaSpread, FirstRefSource, FameScore, MediaCount and LastSeenCycle are byte-equal. Every unsighted, unmoved row is byte-equal. The `derivedUnsighted` count in the log equals the prediction-set size. 0 new Engine_Errors | rb | done 2026-12-10 — @330 vs @331 at C120 PASS, 0 new errors: 12 unsighted moved rows (all fade) = the rule, 45 others byte-equal, every FameScore / spread / count equal; 4 live-drift input cells carried inert (`output/research-build/2026-12-10-e392-bench/RESULTS.md`) |
| 6 | **PROD `clasp push`** (standing go) with the smoke note; DEPLOY_HISTORY §PROD; the gap log's G-EC58 closed with the commit | rb | done 2026-12-10 — PROD stage 114 @249 (`53467fae3`), pull-back = the bench manifest; G-EC58 closed |
| 7 | **Live read**, first Cycle after the push: rerun `accept-g58.js` on live pre/post dumps. Every moved unsighted row equals the rule; unmoved rows are unchanged; 0 Engine_Errors | rb | C120 Sun 2026-12-13 |

## Acceptance

1. Every Cultural_Ledger row whose flushed FameScore differs from its pre-Cycle cell gets its TrendTrajectory and CityTier from the rule, applied to the final score, once, as cell intents: by the unit suites (Task 2) and the bench (Task 5).
2. A row moved with no sighting gets no MediaSpread or FirstRefSource write: by unit and bench.
3. A row that was neither sighted nor moved gets no write on the three columns. This includes net zero, clamp at 0 or 100, floor met and roster-only: by unit (zero intents) and bench (byte-equal).
4. Sighted rows, the night, the scandals and every FameScore are identical to PROD: by bench a vs b.
5. Media_Ledger copies of a moved row carry the flushed pair: by unit, and by the bench where a name is present.
6. The manual path writes trend and tier direct, with no intents: by unit.
7. 0 new Engine_Errors on the bench and the live Cycle; no rng draw added (code read, and the bench night is identical).

## Pre-mortem

- **The stale baseline hides a regression.** The engine.391 suite already crashes on main (G21), so "green" could be a suite that never ran. Task 2 pins the baseline first and records the pass count (49 before the new cases).
- **The test wrapper throws on an unsighted row.** `sportsWeekCity.test.js:590` dereferences `e.help.accum`. The flush would catch the throw, record it as a failure and then fail the whole flush in the fixture. Task 2 makes the wrapper null-safe.
- **The bench diff carries something besides trend and tier.** That would mean the gate or the no-sighting branch also touched spread or FirstRefSource, or a non-moved row. The prediction set comes from arm (a) itself, and the comparison is cell-by-cell.
- **The newsroom reads a wave of `cooling`.** This is the ruled behaviour. The first week after the push rewrites every fading row once; after that, a cell is written only when its value changes (:317-319). The slices and cards print the word (§Writers and readers); only the operator script integrateCelebrities.js gates on CityTier, and a faded name dropping out of it is the ruled effect.
- **The shared sandbox collides with engine.390.** Sequence it with engine-sheet before the first fire (Task 5).

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Plan-author read at the line | rb | this plan §Ground truth | read-only |
| Advisor (before writing) | rb | in-session 2026-12-10 | folded: second Media_Ledger writer, fade reaches dynasty rows, spread wording, suite red on main, transcribed proof, untouched cases |
| agy plan + diff review | agy | `output/antigravity/2026-12-10-review-e392-plan-diff.md` | SHIP-WITH-FIXES; engine change clean on attacks 1–4; F1 (no high-MediaCount unsighted case — mutation passed), F2 (no flush → media-log case), F3 (bench prediction set must be rows present before the fire; log the move causes), F4 (three prose slips) — each opened at the line and folded (tests `e392` fold commit, `accept-g58.js`, this plan) |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | Unsighted rows that move keep last week's trend and tier; PROD stage 112 behaved the same | rb (bench) · builder ruling | RESULTS.md §Acceptance 6; culturalLedger.js:261-266 |
| A2 | "MediaCount moved" is the same set as `e.help` | rb | G12 |
| A3 | `recordMediaLedger_` needs no edit | rb · advisor | recordMediaLedger.js:103-108 |
| A4 | The manual path must refresh too, or a manual-run move is never refreshed | rb | G18; processAdvancementIntake.js:233 |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | The candidate differs from PROD only in the predicted trend and tier cells (+ Media_Ledger copies) | rb | Task 5 bench a vs b | D1, D3 |
| P2 | Existing suites pass unchanged apart from the cases Task 2 adds and rewrites (tierLadderState untouched by the change) | rb | Task 2 full run | G21; tierLadderState.test.js:175-200 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | A row whose score does not move keeps its last word indefinitely. At bench C120, 26 of 43 unsighted, unmoved rows read something other than `stable` (rising 12, cooling 5, surging 4, viral 2, ascending 2, established 1); 23 rows sit at FameScore 0, where the fade stops | rb (snaps) | `stable` for a no-move week | held: the ruling is "any week a name's fame moves" |
| N2 | A pending CREATE starts at literal `rising` / spread 1 / `Local` whatever its final score (a floor CREATE at 25, a paper record of 40) | rb · culturalLedger.js:811-815 | the first trend and tier from the final score | held: a new row has no pre-Cycle score to move from; not in the ruling |
| N3 | A printed naming as a spread source: Citizen_Media_Usage carries a Reporter column, but the paper credit passes only POPID and delta | rb · advisor · culturalLedger.js:198 | spread from the paper | held, beside engine.391 N4 |
| N4 | `ascending` (2 rows) is a word `trendTrajectoryFor_` no longer produces | rb (snaps) | — | held: it is replaced when the row next moves or is sighted |

## Open questions

None. The code answers each of the six questions above; no sim judgment is owed to the builder.

## Changelog

- 2026-12-10 (research-build) — Task 5 bench PASS; merged `53467fae3`; PROD stage 114 @249. Task 7 at C120.

- 2026-12-10 (research-build) — Built on `e392` (`9f8f9df1d`, one engine file + suites). agy SHIP-WITH-FIXES folded: F1/F2 test cases (mutation of the MediaCount read now fails 2), F4.3 failure-path assertion, F3 in `accept-g58.js` (pre-fire rows only, move causes logged), F4.1–2 prose. Bench Task 5 running on the unchanged engine file.

- 2026-12-10 (research-build) — Row engine.392 filed (builder: "Yes, new job"). Plan drafted by an Opus planning agent; its claims G3 (the hard-light plant scored 0 for its non-print Source, `culturalLedger.js:116-123`) and G21 (engine391 suite red on main after the merge) checked at the line — both true; the suite pinned to `ca539ce6c^1` (49/49), RESULTS.md corrected. Review routed to agy.

- 2026-12-10 (research-build) — Created from G-EC58 ("Yes, new job"). Cut: one gate plus the no-sighting branch in culturalLedger.js. engine391 suite found red on main (stale `git show main:` baseline); the pin to `ca539ce6c^1` is proven 49/49.
- 2026-12-10 (research-build) — Advisor pass folded: fade-row cell, G3 plant Source explains RESULTS' 0, Media_Ledger readers and gating readers checked, mention-only FameScore readers listed, §16 doctrine line.
