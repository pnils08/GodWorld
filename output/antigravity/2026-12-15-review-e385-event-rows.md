# Review: `engine.385` — event rows say what they are (`ce8868946`)

Diff reviewed: `git -C /root/GodWorld/.claude/worktrees/e385 show ce8868946` (branch `e385-event-rows`, 4 files changed).
Brief: `docs/for-claude-review/2026-12-15-es-brief-agy-e385-event-rows.md`

| # | severity | file:line | the input | what happens | the smallest fix |
| --- | --- | --- | --- | --- | --- |
| 1 | NOTE | `phase10-persistence/recordWorldEventsv3.test.js:76-80` (`scripts/buildCivicVoicePackets.js:250,555`) | Refactor formatting, extract a helper, or change the fallback order in `scripts/buildCivicVoicePackets.js:250,555` (`e.EventDescription`), or pass a V3 row with `EventDescription` and missing `Description`/`EventText` to `getRelevantEvents`. | Task 4's test (`src.match(/description: e\.EventDescription \|\| e\.Description \|\| e\.EventText \|\| ''/g)`) only checks literal source text via regex, never executing `getRelevantEvents` or `main` because `buildCivicVoicePackets.js:860` invokes `main()` unconditionally at module load. It fails on revert (0 vs 2), so it guards the patch against reversion, but would break on a harmless formatting/helper refactor and does not verify runtime output. | Export `getRelevantEvents` (behind `if (require.main === module)`) if you want a direct unit test, or verify a live/bench packet JSON in Task 5. |
| 2 | NOTE | `scripts/buildCivicVoicePackets.js:591-594,633-636,672-675,744-747,785-788,835-838` | Current-cycle V3 events read by `buildCivicVoicePackets.js` for `opp_faction`, `crc_faction`, `ind_swing`, `police_chief`, `baylight_authority`, and `district_attorney` `cityWide.events`. | Pre-existing: only `mayorPacket` (`:552-556`) and `getRelevantEvents` (`:245-251`, used for `domainEvents` on the three offices) include `description`. The six `cityWide.events` maps copy only `{ type, domain, severity, neighborhood }`, so faction packets (`opp_faction`, `crc_faction`, `ind_swing`, which have no `domainEvents`) still receive event types without sentences. (Also note `buildCivicVoicePackets.js` passes all `cycleEvents` — including `FAITH` and blank-hood `texture` rows — to `cityWide.events`; the district filter in `:219-225` is on `LifeHistory_Log`, not `WorldEvents_V3_Ledger`.) | Leave as-is for `engine.385` (matches plan Scope A4 / grok §Where it falls short #6), or add `description` to those six maps in a follow-up if factions should read world-event sentences. |
| 3 | NOTE | `scripts/transitCauses.test.js:34` (`phase02-world-state/updateTransitMetrics.js:1027,1039`) | Add a `WorldEvents_V3_Ledger` row with `EventType: 'texture'` into `scripts/transitCauses.test.js`'s `fakeSS({ v3 })` fixture. | `transitCauses.test.js:34` defines `V3_HEADER = ['Timestamp', 'Cycle', 'Description', 'Type', 'Domain', 'Severity', 'Neighborhood']` (`'Type'` rather than live `'EventType'`, `ensureWorldEventsV3Ledger.js:37`). `loadPreviousCycleEvents_` looks up `header.indexOf('EventType')` (`:1027`), gets `typeIdx = -1`, and skips the `texture` filter (`:1039`). `recordWorldEventsv3.test.js:59` uses the live `'EventType'` header and tests the filter. | Rename `'Type'` → `'EventType'` (and `'Description'` → `'EventDescription'`) in `scripts/transitCauses.test.js:34` if adding `texture` cases there. |

## Clean checks

1. **Producers (`S.worldEvents.push` across `phase*/`, Brief #1)**:
   - Every `S.worldEvents.push` site in `phase*/` emits a fixed type word (or finite faith enum) on `subdomain` / `subtype`:
     - `phase03-population/generateCrisisSpikes.js:379,398` → `subdomain: 'crisis-spike'`
     - `phase03-population/generateCrisisBuckets.js:172,175` → `subdomain: 'crisis-lifecycle'`
     - `phase03-population/generateCrisisBuckets.js:491,494` → `subdomain: 'neighborhood-crisis'`
     - `phase04-events/chaosCarsEngine.js:1228-1229` → `subdomain: 'port-' + (starting ? 'episode' : 'aftermath')`
     - `phase04-events/worldEventsEngine.js:350,353` → `subdomain: "texture"`
     - `phase04-events/faithEventsEngine.js:221,228` → `subtype: e.eventType` (`'holy_day'`, `'regular_service'`, `'community_program'`, `'outreach'`, `'crisis_response'`, `'interfaith_dialogue'` at `:266,280,295,310,326,372`)
     - `phase05-citizens/applyBusinessDynamics.js:894-895` → `subdomain: 'business-closure'`
   - (The remaining 3 `worldEvents.push` hits — `phase06-analysis/applyCivicLoadIndicator.js:40`, `phase09-digest/applyCycleWeight.js:59`, `phase09-digest/applyCompressionDigestSummary.js:87` — push onto local filtered arrays, not `S.worldEvents`.)
   - `phase03-population/generateCrisisBuckets.js:476` sets `subtype: chk.evidence[0]` only on `newArc` (pushed to `S.eventArcs` and `liveArcs` at `:487-488`); grep of `eventArcs`/`crisisArcs` across `phase*/` confirms no consumer pushes an arc object onto `S.worldEvents` (`pushCrisisLifecycleEvent_` at `:169-187` builds a fresh object with `subdomain: 'crisis-lifecycle'`).

2. **Readers of V3 `EventType` / `Neighborhood` and in-memory `S.worldEvents` (Brief #2)**:
   - **In-memory `S.worldEvents`**: `recordWorldEventsv3_` runs in Phase 10 (`godWorldEngine2.js:938,2672`) and never mutates `ev`; in-memory readers are unaffected.
   - **V3 `EventType` readers**: none key on old `deriveEventType` strings (`misc-event`, `civic-activity`, etc.):
     - `world-view/build.js:1150` and `scripts/worldViewCheck.js:1106` pass `r.EventType` as `nt.type` (`world-view/template.html:2888` formats via `words_(nt.type)`).
     - `scripts/engine-auditor/generateBaselineBriefs.js:136-146,168` copies `e.EventType` into `facts.eventType` and only formats `eventType.replace(/[-_]+/g, ' ')` when `EventDescription` is blank.
     - `scripts/queryLedger.js:486` passes `r.EventType || r.Type`; `scripts/buildCivicVoicePackets.js:246,553` passes `e.EventType || e.Domain`.
   - **Blank `Neighborhood` on `texture` rows**:
     - `world-view/build.js:1063,1150`: `noteTo(nt, '')` misses `hoods.find(...)` and places the notice in `data.notesElsewhere` with `hood: ''`; `:1149` (`ws(x.Neighborhood) === h.name`) does not match a street's `h.night`.
     - `scripts/worldViewCheck.js:1106,1121`: sets `future: !hoodNames.has('')` (`true`) and matches the row against `data.notesElsewhere`.
     - `scripts/engine-auditor/detectCascadeFailures.js:42-43`: skips blank `e.Neighborhood` (`if (!key) continue`).
     - `scripts/engine-auditor/generateBaselineBriefs.js:127,158,178`: `slicer.slice(null)` returns `null` (`lib/neighborhoodSlice.js:55`) and `slicer.describe(null, null)` returns `'no neighborhood attached'` (`lib/neighborhoodSlice.js:78`).
     - `scripts/queryLedger.js:480`: `.includes(nameLower)` skips blank hoods; `scripts/workerWake.js:258` prints a blank cell; `scripts/buildDeskPackets.js:457,564-566,658-687`, `scripts/engine-auditor/detectMathImbalances.js:299-310`, `scripts/engine-auditor/detectProductionImbalance.js:10-17`, and `scripts/engine-auditor/detectLedgerCompleteness.js:64` do not read `EventType` or `Neighborhood`.

3. **Transit (`phase02-world-state/updateTransitMetrics.js`, Brief #3)**:
   - `loadPreviousCycleEvents_` (`:1038-1039`) skips `Domain === 'FAITH'` and `EventType === 'texture'` before returning `events`, which feeds both `summarizePrevCycleEvents_` (`:1060-1068`: `byHood` station lift at `:737-749` and `countMajorEvents_` at `:1178-1193`). Nothing else in `updateTransitMetrics.js` reads `WorldEvents_V3_Ledger` or `prevCycleEvents`; `majorEvents` feeds `calculateRidershipModifier_`, `calculateTrafficModifier_`, `gridlockNow` (`:587`), and `gridlock` ripple `causeDetail` (`:628`).
   - First fire after deploy (Cycle `N`): Phase 2 reads Cycle `N-1` rows written pre-385. Pre-385 `FAITH` rows already carry `Domain === 'FAITH'` and are skipped immediately; pre-385 texture rows carry old `EventType` values (`misc-event`, `sports-news`, etc.) and rolled hoods, so they are still counted on fire 1 and dropped from fire 2 (Cycle `N+1`) onward.

4. **RNG stream (`phase10-persistence/recordWorldEventsv3.js:247-251`, Brief #4)**:
   - Old code (`ev.neighborhood || neighborhoods[Math.floor(rng() * neighborhoods.length)]`) drew `rng()` iff `!ev.neighborhood`.
   - New code checks `if (!neighborhood)`, calls `rng()` once into `rolledHood`, and assigns `''` when `ev.subdomain === 'texture'` else `rolledHood`. Draw count is identical across all four cases (hooded/hoodless × texture/non-texture).

5. **Tests run in `/root/GodWorld/.claude/worktrees/e385` (Brief #5)**:
   - `node /root/GodWorld/.claude/worktrees/e385/phase10-persistence/recordWorldEventsv3.test.js` → `recordWorldEventsv3.test: 11 passed, 0 failed` (7 assertions fail on the reverted code: `:46,:47,:48,:50,:71,:73,:79`; 4 are regression guards: `:49,:51,:52,:53`; stubs `SHEET_NAMES: undefined`, 4-hood `getCoreSimNeighborhoods_`, `safeRand_` counter).
   - `node /root/GodWorld/.claude/worktrees/e385/scripts/transitCauses.test.js` → `transitCauses: 194 passed, 0 failed`.
   - `node /root/GodWorld/.claude/worktrees/e385/scripts/worldViewCheck.test.js` → all tests passed (exit 0).
   - `node /root/GodWorld/.claude/worktrees/e385/scripts/engine-auditor/detectCascadeFailures.test.js` → `15 passed, 0 failed`.
   - `node /root/GodWorld/.claude/worktrees/e385/scripts/engine-auditor/detectMathImbalances.test.js` → `35 passed, 0 failed`.
   - `node /root/GodWorld/.claude/worktrees/e385/scripts/engine-auditor/detectProductionImbalance.test.js` → `11 passed, 0 failed`.
   - `node /root/GodWorld/.claude/worktrees/e385/scripts/engine-auditor/detectLedgerCompleteness.test.js` → `30 passed, 0 failed`.

PASS
