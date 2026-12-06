# Adversarial Review — Engine Batch Candidate `c23e83805`

- **Reviewer lane:** `agy` (Antigravity)
- **Target commit:** `c23e838055280ea148a017e0abd886ea0dcdd257` (engine substrate; not on PROD)
- **Brief:** `docs/for-claude-review/2026-12-06-es-brief-agy-engine-batch-diff.md`
- **Verdicts:**
  - **Claim 1 (`culturalLedger.js`, `engine.362`):** **SHIP-WITH-FIXES**
  - **Claim 2 (`civicInitiativeEngine.js`, `engine.322`):** **SHIP**
  - **Claim 3 (`generateCitizensEvents.js`, `engine.214 8b`):** **SHIP**
  - **Claim 4 (`applyInitiativeImplementationEffects.js`, `engine.323 T1`):** **SHIP**

---

## Claim 1 — `phase07-evening-media/culturalLedger.js` (`engine.362`)

**Verdict: SHIP-WITH-FIXES**

### Findings

#### 1.1 `HolidayPriority` writes literal `"none"` when a holiday Cycle leaves `S.holidayPriority` unset or `"none"` (`phase07-evening-media/culturalLedger.js:436`, `:611-614`, `:779`)
- **Code:** `:436` sets `var holidayPriority = S.holidayPriority || "none";`. Inside `sightExisting_` (`:611-614`):
  ```js
  if (holiday !== "none") {
    put('holiday', iHoliday, holiday, 'Holiday');
    put('holidayPriority', iHolidayPriority, String(holidayPriority || ""), 'HolidayPriority');
  }
  ```
  (Same expression on `CREATE` at `:779`: `holiday !== "none" ? String(holidayPriority || "") : ""`.)
- **Failure (`input -> wrong output`):**
  - Input: `S.holiday = 'Thanksgiving'` (or `'FirstFriday'`) with `S.holidayPriority` omitted (`undefined`) or `'none'`.
  - Output: `holiday !== "none"` is true, `:436` defaulted `holidayPriority` to `"none"`, and `:613` queues `"none"` into `HolidayPriority` instead of `""` (unlike `holiday` itself at `:751`, which explicitly maps `"none"` to `""`).

#### 1.2 Deleting the `pending-create` v2.2 calendar branch breaks `scripts/sportsWeekCity.test.js:751-767` (and leaves stale header doc at `:25`)
- **Code:** `c23e83805` removed `iLastHoliday`, `iCalendarContext`, and the pending-create update lines at `:655-656`.
- **Failure (`input -> wrong output`):**
  - Input: running `scripts/sportsWeekCity.test.js`, lines `:751-767` build a v2.2 header `['FirstSeenHoliday', 'LastSeenHoliday', 'CalendarContext']` and invoke `registerCulturalEntity_` twice in one Cycle for `'Synthetic Newcomer'`.
  - Output: `r22[H22.indexOf('LastSeenHoliday')]` is `undefined` (not `'Thanksgiving'`), failing the assertion at `:764-765`. (`culturalLedger.js:25` also still documents *"v2.8 ... a same-Cycle repeat of a new entity writes LastSeenHoliday / CalendarContext by header name"*.)

### Verification Notes (Claim 1)
- **"First seen" readers (`scripts/buildCulturalCards.js:521, 572-582, 604-614`):** `FirstSeenCycle` and `FirstRefSource` are untouched. `buildCulturalCards.js` reads `SportsSeason` (`Season: ...`), which `engine.362` now refreshes alongside `Holiday` and `HolidayPriority` as intended.
- **`ctx.manualRun` (`phase05-citizens/processAdvancementIntake.js:215-238`, `phase07-evening-media/culturalLedger.js:236, 604, 789`):** `runAdvancementIntakeManual` is the sole `manualRun: true` path and only calls `processAdvancementIntake_` + `flushCulturalFame_`, never `registerCulturalEntity_`. (Note: any future `manualRun` caller invoking `registerCulturalEntity_` directly would queue `put` intents without Phase 10 flushing them, same as `LastSeenCycle`/`MediaCount`.)
- **Multiple sightings / `roster` -> `sighting` in one Cycle (`culturalLedger.js:595-616, 635-642, 676-700`):** First `roster` creates `reg` with `intents: {}` without calling `sightExisting_`; first `sighting` queues the cell intents; subsequent `sighting` mutates `r.intents[key].values[0][0]` in place cleanly.
- **Missing columns on header (`:602, 784`):** Both `put` (`if (colIdx < 0) return;`) and `CREATE` (`if (ci < 0) continue;`) skip absent calendar columns safely.

---

## Claim 2 — `phase05-citizens/civicInitiativeEngine.js` (`engine.322`)

**Verdict: SHIP** (note missing unit test coverage for the two new columns)

### Verification Notes (Claim 2)
- **Downstream readers of blank `NextScheduledAction` / `NextActionCycle` on a moved `Funded` or `Standing` row (all safe):**
  - `applyEngineClockHold_` (`phase05-citizens/civicInitiativeEngine.js:645, 757, 3638-3702`): Both call sites guard `!isStagedRow`, so staged rows never enter it; even `engineClockHold_` treats `parseInt('', 10)` (`NaN`) as `expired = false, heldHere = false` (`action: 'none'`, or `'clear'` if removing an old `[ENGINE-CLOCK]` tag).
  - Legacy visioning reschedule (`:688-717`): Guarded by `!isStagedRow`, never reached by staged rows.
  - `phase05-citizens/updateCivicApprovalRatings.js:650-657, 1389-1399`: `classifyInitiativeMotion_` checks `if (staged) return 'sitting';` at `:1392` ahead of the blank `nextActionCycle` silence check at `:1394`, so blanking `NextActionCycle` never scores `silence`.
  - `scripts/applyTrackerUpdates.js:269-272, 289, 347-353`: Any Sunday write on a blanked row (`Object.keys(updates).length > 0`) stamps `NextActionCycle = cycle + 1` via `G-PREP2` (`!Number.isFinite(parseInt('', 10))`) unless an explicit forward cycle is supplied.
  - `scripts/buildCivicOfficeSlice.js:799-817, 831, 883-893`: Any row with non-blank `Stage` resolves through `C.stageRequirement` before `:831`; `nextActionCycleOf` returns `null` for `''`, so `trackerClock` returns `null` (no past-due warning).
  - `scripts/runCycle.js:79-81` (`postFireGate`), `scripts/preflightInputCheck.js:539-546`, `scripts/buildWorldSummary.js:1387-1401`, and `scripts/buildInitiativeCards.js:441-447`: All treat blank `NextScheduledAction` / `NextActionCycle` as unset/omitted, suppressing the stale pre-move lines and `next action C<N>` vote-lane entries.
  - `scripts/cron-civic-gate.js:58`, `scripts/validateTrackerUpdates.js:57`, `scripts/maraPromises.js:16-30`: Only validate seat-emitted updates or track promise fields already migrated off `NextScheduledAction` / `NextActionCycle`.
- **Moves that must NOT blank & call-site ordering (`:622, 887, 962, 4553-4618`):**
  - Blanking is scoped exclusively to `applyCivicStageMove_` (`:4588-4589` — `Proposed -> Funded` and `Funded -> Standing`), leaving `applyCivicRevival_`, `applyCivicBuildOpen_`, `applyCivicDeliveryStep_`, and `applyCivicStallEntry_` untouched.
  - All three `applyCivicStageStep_` sites run during Phase 5 before the post-fire Sunday civic chain writes new next actions via `applyTrackerUpdates.js`, and repeated calls within one fire no-op cleanly (`stage === 'Proposed'` clears once; `Funded -> Standing` requires `lastStageChangeCycle < cycle` at `:4462`).
  - Both `:887` (`rows[r] = row` after `:824 updated = true`) and `:962` (`:1001-1002 rows[r] = row; updated = true`) persist via the sheet block write at `:1118-1120`.
- **Test coverage gap (non-blocking):** `lib/initiativePhaseContract.test.js:179-181, 813-815` omits `NextScheduledAction` / `NextActionCycle` from `hdr`/`sIx` (`ix.nextAction === undefined`, `undefined >= 0` is `false`), so existing tests stay green but do not yet assert the `:4588-4589` blanking behavior.

---

## Claim 3 — `phase05-citizens/generateCitizensEvents.js` (`engine.214 8b`)

**Verdict: SHIP** (note absent unit tests for `pickVenue_`/`hoodHasSpotFor_` closure filtering)

### Verification Notes (Claim 3)
- **All fitting spots shut in a hood (`:1788-1816, 1835-1841, 4210, 4494, 4571`):**
  - ECL `$VENUE` lines with `act:meal`, `act:drink`, or `act:errand`: `hoodHasSpotFor_` (`:1839`) skips shut spots (`!spotShut_(spots[hi]) && spotFitsAct_(spots[hi], act)`), so `:4210` drops the row before pooling — avoiding act mismatches (e.g., bar lines falling back to coffee-shop texture).
  - Template lines (`:1181, 4571`) and ECL `$VENUE` lines without a place-taking `act:` (`:1836` returns `true`): `pickVenue_` strips shut spots (`:1794-1801`), sees `spots.length === 0`, and falls back cleanly to `hoodTexturePool_` (`:1813-1815`), setting `lastPlace_ = null` (`:1789`) so `placeTags_` (`:1934-1937`) adds no stale `place:<BIZ_ID>` tag. (Only if `hoodTexturePool_` itself returned `""` would `:4494`/`4571` fall back to `mem.lastVenue`.)
- **`citizenSpotFor_` when the citizen's picked spot is shut (`:1808, 282-291, 3704-3710`):**
  - Inside `pickVenue_`, `spots` is already filtered to open spots before `citizenSpotFor_(spots, popId, spotPickOf_(popId))` (`:1808`), so a picked spot with `forced_temporary_closure` is absent from `spots`, causing `citizenSpotFor_` (`:284-290`) to fall back to the next highest-rank open fitting spot (consuming `roll()` identically at `:1809`).
  - At `:3705-3707`, `ownSpot` reads unfiltered `S.hoodSpots[citizenHood]` directly, which intentionally keeps `citizenSpotLines_` (`:242`) emitting `"heard <Name> was temporarily shut pending an inspection"` and keeps `spotPicks.honored++` accurate.
- **Wake-side `lib/spotPick.js:46-55, 166-175`:** Reads `output/beats/Business_Ledger.jsonl`, which does not carry transient Phase-5 `chaos` (`forced_temporary_closure`), so wakes can still offer/save a regular spot that happens to be inspection-shut that Cycle (the engine simply substitutes another visit spot in `pickVenue_` until the closure clears).
- **Determinism when no spot is shut (`:1794-1801`):** `openSpots` stays `null`, keeping the exact original `S.hoodSpots[hk]` array reference with zero extra `roll()` calls.
- **Test coverage gap (non-blocking):** `scripts/testNeighborhoodLoop.js:750-850` covers `citizenSpotLines_` (`forced_temporary_closure`) and `citizenSpotFor_`, but does not yet test `pickVenue_` or `hoodHasSpotFor_` skipping a shut spot.

---

## Claim 4 — `phase02-world-state/applyInitiativeImplementationEffects.js` (`engine.323 T1`)

**Verdict: SHIP**

### Verification Notes (Claim 4)
- Diff at `phase02-world-state/applyInitiativeImplementationEffects.js:1066-1080` modifies only a comment and the `Logger.log` label (`'sentiment ' + totalSentiment.toFixed(4) + ' (diagnostic, not applied), '`).
- Verified zero callers or tests parse `'applyInitiativeImplementationEffects_ v1.0:'`, and verified `phase02-world-state/applyCityDynamics.js:31, 1805-1810` confirms `S.initiativeImplementationEffects.sentimentBoost` is no longer added to city sentiment.

---

## Scope Check Beyond the Four Claims

- Checked full `git show c23e83805`: only the four files named in the brief (`applyInitiativeImplementationEffects.js`, `civicInitiativeEngine.js`, `generateCitizensEvents.js`, `culturalLedger.js`) were modified, with no extraneous code changes outside Claims 1–4.
