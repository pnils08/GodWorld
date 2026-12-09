# Adversarial Diff Review — pipeline.131 Cut 5 (`p131-cut5`)

- **Target**: `/root/gw-p131-cut5` branch `p131-cut5` (`main..p131-cut5`, commit `0bafd638b` on `55ea10cd4`)
- **Diff scope**: `scripts/beatSliceKit.js`, `scripts/beatSliceKit.test.js`, `scripts/buildArtsSlice.js`, `scripts/buildLivesSlice.js`, `scripts/buildSchoolsSlice.js`, `scripts/buildTrendsSlice.js`, `scripts/buildVoicesSlice.js`, `scripts/livedExperiencePacket.js`, `scripts/livedExperiencePacketV2.js`, `scripts/newsroomSourcing.js`
- **Verdict**: **HOLD**

Two contract breaks land on live C119 data: (1) `lifeIndex` admits raw engine bookkeeping and `CareerState` rows (`Simulation_Ledger`, `BIZ-00043`, `POP-01031`, `industry=tech|employer=small|...`) straight into `c.week` on `buildFoodSlice`, `buildTrendsSlice`, and citizen lookups; (2) Voices (`ines-sorensen`) leaks `week` (with `sharedBy` counts) into W3 `exposure.subjects` and `manifest.approvedSubjects` via `reporterPickCandidate` and `appendWorkerQuotes` (plus `officeRecords` fallback). Three secondary defects: `auditArticle` omits `w.sharedBy`/`w.place` and fires false `UNAPPROVED_NUMBER` cues across C119 seats; `cardForPop` omits `cycle` in two callers (`reporterPickCandidate`, `appendWorkerQuotes`); and V2 W3 duplicates every `week` array across both `exposure.subjects` and `manifest.approvedSubjects`.

---

## Findings

### 1. [HOLD — Attack 3] Voices (`ines-sorensen`) leaks `week` (with `sharedBy` counts) into W3 via off-slice paths

- **Location**: `scripts/livedExperiencePacket.js:769, 1120-1140`, `scripts/livedExperiencePacketV2.js:328-333, 776-780`; contrast `scripts/buildVoicesSlice.js:41, 206` and `scripts/newsroomSourcing.js:86, 104`
- **What breaks**:
  1. `buildVoicesSlice.js:41` sets `weekCard: false` and `writerSubjects: 'quoted'`, so the slice, `buildPool`, and W1 `exposure.candidates` carry no `week`.
  2. However, `ines-sorensen` is a `SEAT_FILE` seat with `"sourcing": "street"` (`scripts/newsroom-wake-packages.json`) and `ask_worker` (`scripts/cron-desk-run.js:1759`). If Ines picks any citizen not already in `w1.exposure.candidates` (e.g., via `citizen_lookup` on a citizen whose page was under 80 chars or otherwise absent from `eligible`), `collectQuoteAsks` (`scripts/cron-desk-run.js:531`) calls `reporterPickCandidate` (`scripts/livedExperiencePacket.js:769`), which calls `cardForPop(pop)` with no `weekCard: false` guard. At W3, `livedExperiencePacket.js:1120-1133` sees `!byPop.has(q.pop)` and calls `cardForPop(q.pop, cycle)` unconditionally, attaching `week` (including `sharedBy` counts, violating `docs/plans/2026-10-11-media-extension.md:166`) to `exposure.subjects` -> `manifest.approvedSubjects`.
  3. `livedExperiencePacketV2.js:776-780` (`appendWorkerQuotes`) likewise calls `v1.cardForPop(pop)` and pushes `...card` into `exposure.subjects` and `manifest.approvedSubjects` with no `writerSubjects === 'quoted'` check (`cron-desk-run.js:3378-3379` runs `appendWorkerQuotes` for any `SEAT_FILE` seat with worker answers).
  4. `livedExperiencePacketV2.js:332` (`officeRecords` fallback) also calls `v1.cardForPop(source.holderPopid, args.cycle)` with no `writerSubjects === 'quoted'` guard (not triggered today while Voices uses `sourcing: 'street'`).
  5. **Preventive nit** (`scripts/buildVoicesSlice.js:206`): `buildSlice` passes `null, null` (`idx`, `lx`) to `K.withWeekCards(K.withWorkCards(slice, SEAT, profiles, K.loadBizIndex(root)), SEAT, profiles, null, null)` instead of a real `lifeIndex` — repeating the Cut 2 N3 pattern where accidentally dropping `weekCard: false` silently produces zero weeks instead of failing loudly.
- **Concrete breaking input**: On C119 (`/root/GodWorld`), building `buildVoicesSlice(119)` -> `buildPool({ mode: 'street', ... })` -> `buildAnglePacket` -> `reporterPickCandidate({ pop: 'POP-00020', basis: 'test' })` -> `buildWritePacket` (with `POP-00020` interviewed) and `appendWorkerQuotes`:
  - `pick.week.length === 5`
  - `w3.manifest.approvedSubjects` for `POP-00020`: `weekLen === 5` (including `sharedBy`)
  - `appendWorkerQuotes` for `POP-00020`: `manifest.approvedSubjects` `weekLen === 5`

---

### 2. [HOLD — Attack 1] `lifeIndex` admits bookkeeping, raw `POPID`, `BIZ-ID`, `Simulation_Ledger`, and `CareerState` `key=value` tokens into `c.week`

- **Location**: `scripts/beatSliceKit.js:337` (contrast `scripts/buildLivesSlice.js:73` `BOOKKEEPING`)
- **What breaks**: `lifeIndex` (`scripts/beatSliceKit.js:337`) keeps every `LifeHistory_Log` row with `String(r.Cycle) === String(cycle) && String(r.EventText || '').trim() && r.POPID`. Unlike `buildLivesSlice.js:73`, it does not exclude `BOOKKEEPING` / `CareerState` rows (`Added to Simulation_Ledger`, `Updated to Tier`, `Intake at Tier ... Media usage C\d`, `^[a-z]+=[^|]*\|[a-z]+=`) and does not strip embedded IDs.
- **Concrete breaking input (observed on live C119 `output/beats/LifeHistory_Log.jsonl`)**:
  - `buildFoodSlice.js` (`POP-01260`, Tara Kowalski): `c.week` contains `{ text: "Added to Simulation_Ledger as Tier 4. Owner door — OakHouse (BIZ-00043), C119" }` (raw `Simulation_Ledger` and `BIZ-00043`; note `cron-rhea-gate.js:255` scans `\bsimulation\b` so `Simulation_Ledger` does not match `\b`, though `beatSliceKit.test.js:101` asserts `/simulation/i` absence).
  - `buildTrendsSlice.js` (`POP-00024`, Henry Rivas): `c.week` contains `{ text: "the marriage to Aaliyah Yamamoto (POP-01031) ended" }` (raw `POPID` in `w.text`).
  - `POP-00671`, `POP-00731`, `POP-00801` (`EventTag: "CareerState"`): `lifeLines` returns `{ text: "industry=tech|employer=small|level=1|careerMod=0.92" }` (raw pipe-delimited `key=value` engine state).
  - `Advancement` / `Media|tier-climb` rows (`"Intake at Tier ... Media usage C118..."`, `"Updated to Tier 2 — earned on 6 citations (was Tier 3)"`) also enter `c.week` and `sharedCounts` (reaching `citizens: 6, hoods: 5` on C119).

---

### 3. [SHIP-WITH-FIXES — Attack 2 / Acceptance 2] `auditArticle` ignores `w.sharedBy` (and `w.place`), emitting false `UNAPPROVED_NUMBER` observations

- **Location**: `scripts/livedExperiencePacketV2.js:823-824`
- **What breaks**: Line `823` puts all of `row.work` into `approvedText` so employer staff/pay numbers raise no `UNAPPROVED_NUMBER` observation. Line `824` maps `(row.week || []).map(w => (w && w.text) || String(w || ''))`, dropping `w.sharedBy` (`"one of N citizens on the record who drew this line this cycle, in M neighborhoods"`) and `w.place` (e.g., `"Firehouse 29"`). Any draft citing a subject's share count or numbered venue name from `c.week` triggers an `UNAPPROVED_NUMBER` cue to Rhea (observations never fail `auditArticle`, per `:899-900`, so drafts stay `ok: true` with spurious cues).
- **Concrete breaking input**: Verified on C119 across `buildArtsSlice.js`, `buildCivicSlice.js`, `buildEconomySlice.js`, `buildEnvironmentSlice.js`, `buildTrendsSlice.js`, etc. — e.g. `buildArtsSlice` `POP-00540` quoting `w.sharedBy` (`"one of 13 citizens on the record who drew this line this cycle, in 11 neighborhoods"`) yields `audit.observations = [{"code":"UNAPPROVED_NUMBER","values":["13","11"]}]`; synthetic `place: "Firehouse 29"` + `sharedBy: "... 17 ... 6 ..."` yields `[{"code":"UNAPPROVED_NUMBER","values":["29","17","6"]}]`.

---

### 4. [SHIP-WITH-FIXES — Attack 4] `cardForPop` without `cycle` reads `output/beats/meta.json` instead of the packet's Cycle

- **Location**: `scripts/livedExperiencePacket.js:94, 769` (`reporterPickCandidate`), `scripts/livedExperiencePacketV2.js:776` (`appendWorkerQuotes`); also `scripts/beatSliceKit.js:380-391` (`loadLifeIndex`)
- **What breaks**:
  1. `reporterPickCandidate` (`livedExperiencePacket.js:769`) calls `cardForPop(pop)` with no `cycle` (its caller `cron-desk-run.js:531` holds `angleArt.cycle`).
  2. `appendWorkerQuotes` (`livedExperiencePacketV2.js:776`) calls `v1.cardForPop(pop)` with no `cycle` (its caller `cron-desk-run.js:3379` holds `cycle`).
  3. When `cycle` is omitted, `cardForPop` (`livedExperiencePacket.js:94`) reads `output/beats/meta.json`. If a C118 report/write run executes after the C119 beat dump lands on disk, `reporterPickCandidate` and `appendWorkerQuotes` inject C119 `week` lines into a C118 packet whose W1 `candidates` carry C118 lines.
  4. `loadLifeIndex` (`beatSliceKit.js:380-391`) filters `LifeHistory_Log` by `Cycle == cycle` but never checks `meta.json`. On seats with `tabs: []` (where `loadBeatTabs` is not called), a dump from another Cycle silently returns `[]` instead of failing loud or matching dump cycle; if `LifeHistory_Log` holds a 2-cycle window (`C118 + C119`) on a C119 dump while building C118, `Business_Ledger` and `Community_Programs` come from C119.
- **Concrete breaking input**: With `output/beats/meta.json` at `cycle: 119` (live `/root/GodWorld`), calling `reporterPickCandidate({ pop: 'POP-00020', basis: 'test' })` during a C118 W2 run returns `week[0].text = "stayed after school with Celo Patel to finish the project due in the morning"` (C119), whereas `POP-00020`'s C118 line is `"avoided the score all morning and got told anyway, twice"`.

---

### 5. [Attack 5 — Size & Cost] V2 W3 serializes `week` twice (`exposure.subjects` AND `manifest.approvedSubjects`)

- **Location**: `scripts/livedExperiencePacket.js:1138-1140`, `scripts/livedExperiencePacketV2.js:355-364, 777-780`, `scripts/cron-desk-writer.js:491-493`
- **What breaks**: `prompt(packet)` (`livedExperiencePacketV2.js:905`) sends `JSON.stringify(packet)` whole to the W3 writer LLM. `v1.buildWritePacket` puts `...personCard(c)` (with `week`) on `packet.exposure.subjects`, and V2 `buildWritePacket` (`:363`) copies `week` onto `packet.manifest.approvedSubjects` while leaving `packet.exposure.subjects` intact (`appendWorkerQuotes` `:777-780` also pushes `...card` to both). Downstream, `cron-desk-writer.js:491-493` (`renderPacketIntake`) reads only `s.name` from `exposure.subjects`, while `auditArticle`, `renderRecordsBrief`, and `renderSourceBrief` read `manifest.approvedSubjects`.
- **Measured on C119 (`celeste-tran`)**: W3 packet is `100,410` bytes (`exposure.subjects`: `39,696` B with `24,917` B of `week`; `manifest.approvedSubjects`: `39,656` B with `24,917` B of `week`). Half of the W3 size increase (`24,917` B on Celeste) is pure duplicate serialization inside the same W3 prompt. (Nothing in `c.week` is duplicated into `known`: the 14 `known` overlaps on Celeste are `buildTrendsSlice`'s own `facts`.)
- **Minor disk-only note**: `records`-mode seats (`buildMarburySlice`, `buildOaksBeatSlice`, `buildOaksGroundSlice`) still receive `c.week` in `wire().build` (`+148 B` to `+7,219 B` on slice JSON/MD and `angle.json`), even though `newsroomSourcing.buildPool` (`:456`) returns `candidates: []` so those `week` lines never reach W1 or W3 model prompts.

---

### 6. [Attack 1 — Minor] `lineAbout` marks only `spot:quiet`, omitting `spot:lift` and `spot:shed`

- **Location**: `scripts/beatSliceKit.js:360`; `phase05-citizens/generateCitizensEvents.js:298-315` (`citizenSpotLines_`)
- **What breaks**: `beatSliceKit.js:360` sets `field` via `tagValue(tag, 'spot') === 'quiet' ? 'the spot' : null`. `citizenSpotLines_` emits `'spot:' + ev` for `quiet`, `shed`, `recovery`, `lift`, and chaos tags. On C119 `LifeHistory_Log.jsonl`, all `spot:` tags present are `spot:quiet` (8 rows), `spot:lift` (31 rows, e.g. `"felt a lift at Nino's after the win"`), and `spot:shed` (4 rows, `"heard Oakland Casino Town let some staff go"`). Those 35 `spot:lift`/`spot:shed` field sentences get no `lineAbout: 'the spot'`.

---

### 7. [Attack 6 — Minor] `buildTrendsSlice.js` crashes on a `" near …"`-only `EventText`; no reader pins old row count

- **Location**: `scripts/buildTrendsSlice.js:185-201`
- **What breaks**: `buildTrendsSlice.js:187` strips `near ...` into `t` without skipping `if (!t) continue`, whereas `K.sharedCounts` (`scripts/beatSliceKit.js:322-323`) skips `if (!k) continue`. An `EventText` like `" near the lake"` inserts `""` into `shared`, `counts.get("")` is `undefined`, and `sharers(rs)` (`:193`) throws `TypeError: Cannot read properties of undefined (reading 'citizens')`.
- **Readers check**: Grepped `scripts/` and `lib/` for `trends_slice`, `buildTrendsSlice`, `shared line, counted`, `SHARED_MIN`, `SHARED_TOP`, and `celeste-tran`. No reader or test pins the old `rs.length` row count. Note that on C119 no top-12 shared sentence was drawn twice by one citizen (`changed/new: 0` in `report.txt:26`), so G12's distinct-citizen fix is proven only on `beatSliceKit.test.js` synthetic data, not exercised on C119.

---

### 8. [Attack 7] Harness audit (`output/research-build/2026-12-08-p131-cut5/harness/h5.js` + `report.txt`)

- **Location**: `output/research-build/2026-12-08-p131-cut5/harness/h5.js:6-45`, `report.txt:1-31`
- **Coverage gaps against its claims**:
  1. **Never runs `auditArticle`**: Line 35's comment claims `+ audit over a week number`, but `auditArticle` is never called — missing Finding #3 (`UNAPPROVED_NUMBER` observations on `w.sharedBy`).
  2. **Never tests Voices or off-slice paths in W1/W3**: Line 37 runs only `carmen-delaine`, `celeste-tran`, `elliot-graye` with `targets: []` and `interviews: []` (`:41`). It never runs `ines-sorensen` through `buildPool`/`W1`/`W3`, never tests `reporterPickCandidate`, W3 `interviews` fallback, `officeRecords`, `appendWorkerQuotes`, or `candidateRows` no-pool fallback — missing Findings #1 and #4.
  3. **Never checks `w` text for POPIDs, `BIZ-ID`s, `Simulation_Ledger`, or `key=value` tokens**: Line 22 checks only `w.place` in `progNames` and `w.sharedBy` format, so `report.txt:30` reports `FAILS 0` while `buildFoodSlice` (`POP-01260`) and `buildTrendsSlice` (`POP-00024`) carried Finding #2 tokens in C119.
  4. **Skips slice/pool/packet comparisons**:
     - Line 10 skips non-`.wire(` builders (`buildTanyaSlice`, `buildSimonSlice`, `buildEveningSlice`, `buildCivicDomainSlice`, etc.), and 4 sports `*Record.js` builders returned `empty` (`report.txt:1,8,19,22`).
     - Line 14 calls `buildVoicesSlice` directly rather than `loadVoicesSlice` (never testing `KIT-2` cache busting on Voices, nor `wire().load` or `formatMarkdown` anywhere).
     - Line 19 exempts `buildLivesSlice.js` (pre-existing non-determinism, `DIFF` in `report.txt:13`) and `buildTrendsSlice.js` without verifying non-shared-fact fields.
     - Line 39 exempts `celeste-tran` from the pool diff (`if(slug!=='celeste-tran')`), though verified offline that `celeste-tran`'s pool minus `week` equals `main` (`45 === 45`).
     - `W1` and `W3` packets minus `week` are never diffed against `main` (only `slice` and 2 of 3 `pool`s are diffed).
     - Line 22's `progNames.includes(w.place)` check would false-positive on `BIZ-00098` (`"Oakland Youth Apprenticeship Pipeline"`, which shares its name with `PRG-008`) if any citizen had `PlaceId: BIZ-00098` without `allowPrograms`.

---

## Attack Checklist Summary

| Attack | Result | Notes |
|---|---|---|
| 1. `week` content & `allowPrograms` | **FAIL (HOLD)** | `allowPrograms` gate itself holds (`Arts`, `Lives`, `Schools` only; `elliot-graye`, `maria-keen`, and off-slice paths pass `false`, 0 `PRG-` places leaked). **Fails** on raw `Simulation_Ledger`, `BIZ-00043`, `POP-01031`, and `CareerState` `key=value` strings entering `c.week` (Finding #2); minor `spot:lift`/`spot:shed` omission (Finding #6). |
| 2. Count wording & Rhea class 2 | **PASS (with audit cue)** | `sharedCounts` counts distinct `POPID`s (`beatSliceKit.js:326`), printed at `N >= 2` (`:366`) in `"one of N citizens on the record who drew this line this cycle, in M neighborhoods"`, never into `known`/`approvedFacts` (`W2` `buildReportPacket` omits `candidate.week`; Rhea receives only `approvedQuotes` + page lines). **Defect**: `auditArticle` misses `w.sharedBy` numbers (Finding #3). |
| 3. Voices (`ines-sorensen`) | **FAIL (HOLD)** | Clean on slice, pool, and W1 (`weekCard: false`), and `writerSubjects: 'quoted'` narrows W3 subjects, **but** leaks `week` (with `sharedBy` counts) onto W3 subjects via `reporterPickCandidate` + `buildWritePacket` and `appendWorkerQuotes` (Finding #1). |
| 4. Cycle isolation | **PARTIAL FAIL** | `lifeIndex` filters `Cycle == cycle` (`beatSliceKit.js:337`), **but** `reporterPickCandidate` and `appendWorkerQuotes` omit `cycle` so `cardForPop` reads `output/beats/meta.json` (Finding #4). |
| 5. Size & cost | **WARN** | V2 W3 sends every `week` twice (`exposure.subjects` + `manifest.approvedSubjects`), accounting for ~50% (`24,917` B on `celeste-tran`) of W3 growth (Finding #5). |
| 6. Trends G12 | **PASS (minor edge)** | Distinct-citizen count (`sharedCounts`); no reader pins `rs.length`; C119 top-12 unchanged (`changed/new: 0`). Empty stripped key edge case in `buildTrendsSlice.js:187` (Finding #7). |
| 7. Harness (`h5.js`) | **INCOMPLETE PROOF** | Skips `auditArticle`, Voices W1/W3, all off-slice `cardForPop` paths, W1/W3 diffs vs `main`, cache busting, `formatMarkdown`, and `w.text` token scans (Finding #8). |

---

## Checks Run (read-only on `/root/gw-p131-cut5` and `/root/GodWorld`)

- `node /root/gw-p131-cut5/scripts/beatSliceKit.test.js`: **PASS** (35 passed, 0 failed)
- `node /root/gw-p131-cut5/scripts/buildVoicesSlice.test.js`: **PASS**
- `node /root/gw-p131-cut5/scripts/beatSlices.test.js`: **PASS**
- `node /root/gw-p131-cut5/scripts/livedExperiencePacket.test.js`: **PASS**
- `node /root/gw-p131-cut5/scripts/livedExperiencePacketV2.test.js`: **PASS**
- `node /root/gw-p131-cut5/scripts/buildLivesSlice.test.js`: **PASS**
- `node /root/gw-p131-cut5/scripts/newsroomSourcing.test.js`: **FAIL** at `:205` (`0 !== 1`, `officeRecords.length`) — **pre-existing on `main`** (same failure observed on `/root/GodWorld/scripts/newsroomSourcing.test.js:205`).
- Read-only C119 inspections over `/root/GodWorld/output/beats/` (`LifeHistory_Log.jsonl` 3,399 C119 rows, `Community_Programs.jsonl`, `meta.json` cycle 119): verified Findings #1–#6 above.
- **Unverified**: live weekday cron (`06:15`–`18:15`), `cron-rhea-gate.js` LLM invocation (not run — no model calls), and `buildAnthonyRecord`/`buildHalRecord`/`buildPSlayerRecord`/`buildTaliaRecord` (empty on offline C119 without live morning sports feed).
