# Adversarial Diff Review — pipeline.131 Cut 2 (`p131-cut2`)

- **Target**: `/root/gw-p131-cut2` branch `p131-cut2` (`7c590b409..afb289b08`, commits `5b5c09a1f` Cut 2a + `afb289b08` Cut 2b)
- **Diff scope**: `scripts/beatSliceKit.js`, `scripts/buildVoicesSlice.js`, `scripts/cron-desk-run.js`, `scripts/livedExperiencePacket.js`, `scripts/livedExperiencePacketV2.js`, `scripts/newsroomSourcing.js`
- **Verdict**: **HOLD**

Cut 2b's headline safety hold (`Voices writerSubjects: 'quoted'` and `workCard: false`) is silently bypassed on the real production path, leaking all 534 page-owners into W3 and carding 323 of them. Three secondary defects drop `work` cards or duplicate subjects on `officeRecords` and `ask_worker`, serve stale same-day `lives` cache, and poison process-level empty ledger caches.

---

## Findings

### 1. [HOLD — Attack 6 & 4] `buildVoicesSlice.js` bypasses `wire(SEAT)`, dropping `writerSubjects: 'quoted'`, `workCard: false`, and `kitVersion`

- **Location**: `scripts/buildVoicesSlice.js:197-217`, `scripts/buildVoicesSlice.js:224, 229-230` (called by `scripts/newsroom-fanout.js:456, 470`, `scripts/cron-desk-run.js:85, 2011, 984-985`, `scripts/buildJaxRecordSlice.js:40`; config `scripts/newsroom-wake-packages.json:1481`; consumer `scripts/newsroomSourcing.js:86`, `scripts/livedExperiencePacket.js:541, 1099`)
- **What breaks**: `buildVoicesSlice.js:197` creates `const W = K.wire(SEAT);`, but its own `buildSlice` (`:198-204`), `loadSlice` (`:205-211`), `enrichAssignment` (`:212-217`), and `main` (`:224`) call `SEAT.build(...)` directly instead of `W.build` / `W.load`. Because `beatSliceKit.withWorkCards` (`scripts/beatSliceKit.js:294-306`) runs only inside `W.build` (`scripts/beatSliceKit.js:584-589`):
  1. `voices` slices produced by `buildVoicesSlice`, `loadSlice`, `loadVoicesSlice`, and `enrichAssignment` carry `kitVersion = undefined`, `workCard = undefined` (not `false`), and `writerSubjects = undefined` (not `'quoted'`).
  2. `loadSlice` (`scripts/buildVoicesSlice.js:207`) only checks `cached.version === SEAT.version && !cached.empty && cached.day === lives.localDay()`, never `cached.kitVersion === K.KIT_VERSION`, so a same-day pre-Cut-2 cache stays un-stamped too.
  3. Since `ines-sorensen` has `"sourcing": "street"` (`scripts/newsroom-wake-packages.json:1481`), `newsroomSourcing.withWork` (`scripts/newsroomSourcing.js:86`) checks `if (slice && slice.workCard === false)` -> `false`, so every Active-BIZ page-owner on her roster gets a `work` card anyway.
  4. `livedExperiencePacket.buildAnglePacket` (`:541`) omits `exposure.writerSubjects`, so `livedExperiencePacket.buildWritePacket` (`:1099`) computes `wide = true` and writes every page-owner into `exposure.subjects` and `manifest.approvedSubjects` instead of holding to quoted subjects and officials.
- **Concrete breaking input**: Running `buildVoicesSlice.buildVoicesSlice(119, { root: '/root/GodWorld' })` against the live C119 snapshot -> `newsroomSourcing.buildPool({ mode: 'street', ... })` -> `livedExperiencePacketV2.buildAnglePacket` -> `livedExperiencePacketV2.buildWritePacket` with 1 interview produces:
  - `vs.kitVersion === undefined`, `vs.workCard === undefined`, `vs.writerSubjects === undefined`
  - `pool.candidates`: `534`, `carded`: **`323`** (expected `0`)
  - `W1`: `exposure.candidates`: `534`, `carded`: **`323`**, `writerSubjects`: `undefined` (expected `'quoted'`)
  - `W3`: `exposure.subjects`: **`534`**, `manifest.approvedSubjects`: **`534`**, `carded`: **`323`** (expected `1` subject, `0` carded).

---

### 2. [Attack 7] `harness-2b` tested `wire(SEAT).build` directly on `buildVoicesSlice`, masking Finding #1 (plus other coverage gaps)

- **Location**: `/root/GodWorld/output/research-build/2026-12-08-p131-cut2/harness-2b/harness.js:9-10, 18, 29, 34, 40, 67, 117-127, 134, 141` and `report.txt:11, 21, 26, 28`
- **What breaks / falsified proof claims**:
  1. `harness.js:9-10` discovers builders via `/^build\w+Slice\.js$/` + `/\.wire\(/`, which matched `buildVoicesSlice.js` (line 197), and `:29` invokes `Kafter.wire(ma.SEAT).build(cycle, { root: ROOT })`. That tested a path `buildVoicesSlice` never calls at runtime, producing the false pass in `report.txt:21, 26` (`0 carded`, `writerSubjects=quoted`, `W3 subjects 1`).
  2. `harness.js` never tests any slice `load()` / `loadSlice()` cache path (neither `wire().load` nor `buildLivesSlice.loadSlice` / `buildVoicesSlice.loadSlice`), nor `livedExperiencePacketV2.buildWritePacket` with `officeRecords` or `appendWorkerQuotes`.
  3. `harness.js:34` skips the byte-identity assertion for `buildLivesSlice.js` (`report.txt:11` shows `DIFF` and `+-8700 B` on re-run because candidate selection is non-deterministic per build).
  4. `harness.js:9-10` skips all 4 `*Record.js` `wire()` builders (`buildAnthonyRecord.js`, `buildHalRecord.js`, `buildPSlayerRecord.js`, `buildTaliaRecord.js`) and all non-`wire()` slice builders (`buildSimonSlice.js`, `buildTanyaSlice.js`, etc.).
  5. `harness.js:71-88` exercises only `livedExperiencePacketV2` with `free: { rows: true }` (`buildFreeAnglePacket`), never assigned-story `buildAnglePacket`, `free: { week }`, or V1 `buildWritePacket` directly.
  6. `harness.js:40, 67` omits `.trim()` on `r.Status` while `workOf` (`scripts/beatSliceKit.js:276`) trims; and `:134, 141` checks `Retired` via `POP-00114`, which `reporterPickRefusal` (`scripts/livedExperiencePacket.js:733`) refuses before `workForPop` (`:750`) is reached — leaving `workForPop` on inactive/Retired rows inside `buildWritePacket` (`:1112`) untested by the harness.
  7. `strip()` (`:18`) strips `'work'`, `'writerSubjects'`, and `workCard === false` recursively anywhere in JSON, and `w3args` (`:85`) passes `sa.story`/`sa.approach` to both `Pb` and `Pa`.

---

### 3. [Attack 1] `livedExperiencePacketV2.buildWritePacket` pushes duplicate / uncarded `officeRecords` subjects

- **Location**: `scripts/livedExperiencePacketV2.js:314-329, 351-360`
- **What breaks**: For `offices` seats (`carmen-delaine`, `luis-navarro`), `v1.buildWritePacket` builds `packet.exposure.subjects` (carrying `work` cards from `W1` `candidates`). Afterward, `livedExperiencePacketV2.buildWritePacket` iterates `args.officeRecords` (`:314-329`) and executes:
  ```js
  packet.exposure.subjects.push({ pop: source.holderPopid, name: source.speakerName,
    profile: source.speakerName + ' — civic office holder',
    quotationEligible: true, src: source.filePath });
  ```
  1. When `source.holderPopid` was already in `W1` `candidates`, `:326` appends a duplicate subject for the same `pop` without `work` (and overwrites their ledger profile with `'civic office holder'`), producing duplicate entries in `manifest.approvedSubjects` (`:351-360`): one with `work`, one without.
  2. When `source.holderPopid` was absent from `W1` `candidates`, `:326` adds them without calling `workForPop`. On C119 live ledgers, 39 active civic office holders carry a resolving `EmployerBizId` (e.g., `POP-00034` Avery Santana -> `works at City of Oakland (Municipal Government, Downtown) — 1,201 on staff; the employer's average pay $88,000 a year`).
- **Concrete breaking input**: Passing `officeRecords: [{ sourceKind: 'office-record', statementId: 'STMT-1', holderPopid: 'POP-00034', speakerName: 'Avery Santana', quote: 'Test quote.', filePath: 'output/civic-voice/mayor_c119.json' }]` to `livedExperiencePacketV2.buildWritePacket` with `POP-00034` in `W1` candidates yields two `POP-00034` objects in `manifest.approvedSubjects` (the second lacking `work`).

---

### 4. [Attack 1] `livedExperiencePacketV2.appendWorkerQuotes` and `livedExperiencePacket.candidateRows` fallback branches omit `work`

- **Location**: `scripts/livedExperiencePacketV2.js:756-781` (called by `scripts/cron-desk-run.js:3379`), and `scripts/livedExperiencePacket.js:110-127, 129, 798-806`
- **What breaks**:
  1. `appendWorkerQuotes` (`:772-775`) inserts an answered morning `ask_worker` citizen (`SEAT_FILE` wakes) into `next.exposure.subjects` and `next.manifest.approvedSubjects` when not already present, without calling `workForPop(pop)`. Any staff count or average pay cited for that worker will also miss `auditArticle`'s `approvedSubjects.map(row => row.work)` whitelist (`:818`).
  2. Direct callers of `livedExperiencePacket.candidateRows` (`:96-130`) that fall past `namedPools` (`:98-108`) to `fromStory` (`:110-127`, parsing `story.citizens` / `story.popids`) or `neighborsFromLedger` (`:129, 773-814`) emit candidate rows without calling `workForPop`. (`cron-desk-run.js:2053, 2327` avoids `candidateRows` by passing `candidates: sourcingPool.candidates`.)
- **Concrete breaking input**: `appendWorkerQuotes(w3, [{ popid: 'POP-00501', name: 'Denise Carter', title: 'City Council District 1', officeId: 'COUNCIL-D1', question: 'Q?', text: 'Worker answer.' }])` adds `{ id: 'POP-00501', name: 'Denise Carter', profile: 'Denise Carter — City Council District 1', src: ..., quotationEligible: true }` with `work === undefined`.

---

### 5. [Attack 4] `buildLivesSlice.loadSlice` bypasses `wire().load` cache bust on `kitVersion`

- **Location**: `scripts/buildLivesSlice.js:515-528` (called by `scripts/newsroom-fanout.js:455, 470`, `scripts/cron-desk-run.js:84, 2011`)
- **What breaks**: `buildLivesSlice` defines a day-aware `loadSlice` (`:515-521`) instead of using `W.load`. On cache hit (`:517`), it checks `cached && cached.version === SEAT.version && !cached.empty && cached.day === localDay()` without checking `cached.kitVersion === K.KIT_VERSION`. Because `SEAT.version` was not bumped in Cut 2, a same-day pre-Cut-2 `output/cron-compare/lives_slice_c{N}.json` is returned verbatim with no `work` cards until the next calendar day.
- **Concrete breaking input**: With today's pre-Cut-2 JSON in `<root>/output/cron-compare/lives_slice_c119.json` (`day: L.localDay()`, `version: L.SEAT.version`, no `kitVersion`), `L.loadSlice(119, root)` returns `kitVersion === undefined` and `citizens[0].work === undefined`.

---

### 6. [Attack 3] Process-level caches in `loadBizIndex` and `withWork` pin empty maps after a fail-soft read

- **Location**: `scripts/beatSliceKit.js:262-274`, `scripts/newsroomSourcing.js:84-100`, `scripts/livedExperiencePacket.js:753-771`
- **What breaks**:
  - Throw order in `newsroomSourcing.test.js:202-211` **is preserved** (`buildPool` runs `dumpRows`, `workplace`, `offices`, and `street` before calling `withWork` at `:464`, and missing `simulation_ledger_snapshot.jsonl` / `Business_Ledger.jsonl` fails soft when read inside `withWork`, `beatSliceKit.loadBizIndex`, and `livedExperiencePacket.workForPop`).
  - However, `_bizIndexByRoot` (`beatSliceKit.js:262`) and `_profilesByRoot` (`newsroomSourcing.js:84`) cache the `Map` forever by `root` path — **including an empty `Map` on fail-soft error**. If a process (e.g., multi-step script or test harness) calls `loadBizIndex(root)` or `buildPool({ root })` before `output/beats/Business_Ledger.jsonl` or `output/simulation_ledger_snapshot.jsonl` is generated under `root`, subsequent calls in the same process keep getting `size === 0` and attach no `work` cards even after the files exist.
  - Note also on `newsroomSourcing.test.js:182` and `beatSlices.test.js` (8 failures): running both in `/root/gw-p131-cut2` and in baseline `/root/GodWorld` (`7c590b409`) shows identical pre-existing failures on `main`; `livedExperiencePacket.test.js`, `livedExperiencePacketV2.test.js`, `buildVoicesSlice.test.js`, `livedPacketFreeAngle.test.js`, and `beatSliceKit.test.js` pass.
- **Concrete breaking input**: Calling `K.loadBizIndex(tmp)` before writing `<tmp>/output/beats/Business_Ledger.jsonl`, then writing `Business_Ledger.jsonl` and calling `K.loadBizIndex(tmp)` again in the same Node process returns `size === 0` both times.

---

## Attack-by-Attack Verification Summary

1. **Drop point missed**: Found 3 missed/incomplete paths — `livedExperiencePacketV2.js:326` (`officeRecords`), `livedExperiencePacketV2.js:772-775` (`appendWorkerQuotes`), and `livedExperiencePacket.js:110-129` (`fromStory` / `neighborsFromLedger` when called directly without `sourcingPool`) — plus Voices (`buildVoicesSlice.js:198-217`).
   - Also noted on `cron-desk-run.js:995` (`buildLaneState` non-packet fallback): prints `bs.citizens.slice(0, bs.prewrite.peopleCap || 10)` (`10` default vs `12` in `withWorkCards`), and non-packet non-`BEAT_BUILDERS` lists (e.g., `:872` `ant.players`) do not print cards.
   - `scripts/buildCivicOfficeSlice.js` / `civic-voice` `pack.exposure.subjects` (seen in grep at `:1544, 1594` and `scripts/cron-civic-run.js:4519`): **unverified** as a separate worker-wake subsystem (only `cron-civic-run.js:4500-4545` was read at the line).
2. **Card rule (`workOf`)**: Verified on C119 snapshot (`1,085` citizens; `292` `Business_Ledger` rows):
   - Correctly admits Active-BIZ only (`630` Active-BIZ citizens; drops `39` `Retired` including `26` with a resolving `EmployerBizId`, `1` `'injured'`, `222` `SELF_EMPLOYED`, `70` `UNTRACKED`, `123` blank).
   - Handles `'Active'` whitespace/casing on `Status`, rounds float `Avg_Salary` via `Math.round`, and omits `staff` when `Employee_Count <= 0` (`8` zero-staff businesses in C119).
   - `workOf` (`beatSliceKit.js:275-281`) does **not** filter `MED (y/n)` / `ClockMode === 'MEDIA'` (`44` active `Bay Tribune BIZ-00018` staff in C119), and `newsroomSourcing.named` (`:106-136`) and `newsroomSourcing.street` life-lines (`:345-360`, unlike `offStreet` at `:374, 390, 426`) do not exclude `MED` either; if a slice or life-line names Tribune staff, `workOf` cards them. `EmployerBizId` lookup (`:277`) is exact-case (no `.toUpperCase()`), unlike POPIDs.
3. **Fail-soft**: Throw order at `newsroomSourcing.test.js:202-211` is preserved; missing/corrupt snapshot or `Business_Ledger.jsonl` fails soft cleanly in `beatSliceKit.loadBizIndex`, `newsroomSourcing.withWork`, and `livedExperiencePacket.workForPop` (subject to the sticky empty cache in Finding #6). `beatSliceKit.loadProfiles` (`:189-196`) wraps the whole line loop in one `try/catch`, so a single malformed line aborts reading later rows rather than skipping the bad line.
4. **Cache**: Two bypasses found — `buildVoicesSlice.loadSlice` (`:205-211`) and `buildLivesSlice.loadSlice` (`:515-521`). Non-`wire()` slice builders (`buildEconomicSlice`, `buildEveningSlice`, `buildCivicDomainSlice`, `buildSimonSlice`, `buildAnthonySlice`, `buildHalSlice`, `buildPSlayerSlice`, `buildTanyaSlice`, `buildJaxSlice`, `buildNiaSlice`) also do not check `kitVersion`, though `cron-desk-run.js` `PACKET_ACTIVE` attaches `work` in `newsroomSourcing.buildPool`.
5. **Widening (2b)**: Checked `cron-desk-writer.js:487-527` (`renderPacketIntake`), `cron-desk-writer.js:1688-1700` (`seatPacket`), `cron-rhea-gate.js:408-450` (`pageLinesFromManifest`, `loadReviewContext`), `livedExperiencePacketV2.js:351-360, 483, 580, 813-847`.
   - `quotationEligible` remains `true` only for usable quotes (`v1.buildWritePacket:1120`, `v2.buildWritePacket:356`), except the uncarded `officeRecords` push (`v2.buildWritePacket:326`) sets `quotationEligible: true` (recomputed at `:356` from `approvedQuotes`, which includes `officeRecords` as quotes).
   - `renderPacketIntake` only emits `NAMES:` when `body.includes(name)` and keeps unquoted subjects as `subject`. `cron-rhea-gate.js:411` uses `approvedSubjects` only as an `id -> name` fallback for citizen pages. `renderRecordsBrief` and `renderSourceBrief` look up `approvedSubjects` only by `quote.speakerId` and do not render `subject.work` (neither is called by `cron-desk-writer.js`). `auditArticle` (`:818`) widens `allowedNumbers` and `approvedRecordNorm` across all widened `approvedSubjects` (`work`, `profile`, `week`). (`cron-desk-writer.js:1692` deletes `packet.limits` in `seatPacket` for `TEST_SEAT` — pre-existing, amplified now that 23–40 subjects reach `exposure.subjects` + `manifest.approvedSubjects`.)
6. **Voices hold**: Broken via `buildVoicesSlice.js:198-217` (Finding #1). Checked `scripts/cron-saturday-run.js` (`grep` returned 0 hits for `ines-sorensen`/`buildVoicesSlice`); checked `scripts/buildJaxRecordSlice.js:40` (calls `buildVoicesSlice` and builds its own `K.wire(SEAT)` slice, unaffected).
7. **Byte-identity proof (`harness-2b`)**: Passes `FAILS 0` on its own run, but hides Finding #1 because `harness.js:29` invokes `Kafter.wire(ma.SEAT).build(...)` instead of `buildVoicesSlice`'s exported functions, and skips cache, `*Record`, `officeRecords`, `appendWorkerQuotes`, `buildLivesSlice` byte-identity, and non-`free.rows` packet paths (Finding #2).
