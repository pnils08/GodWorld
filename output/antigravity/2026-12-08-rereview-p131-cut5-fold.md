# Re-Review — pipeline.131 Cut 5 Fold (`p131-cut5`)

- **Target**: `/root/gw-p131-cut5` branch `p131-cut5`, fold commit `ea14d55c3` (`git diff 0bafd638b..ea14d55c3 -- scripts/`)
- **Prior review**: `output/antigravity/2026-12-08-review-p131-cut5-diff.md` (HOLD)
- **Harness inspected**: `output/research-build/2026-12-08-p131-cut5/harness-fold/` (`h5.js`, `report.txt`)
- **Verdict**: **SHIP-WITH-FIXES**

The HOLD blockers are closed: Voices (`ines-sorensen`) no longer leaks `week`/`work` onto W3 subjects on any path, raw `Simulation_Ledger` / `CareerState` / `(POP-...)` / `(BIZ-...)` tokens are gone from C119 `c.week`, `auditArticle` clears `w.sharedBy`/`w.place`/`w.with`, and V2 W3 no longer duplicates cards on `exposure.subjects`. Two bounded one-line fixes remain: (1) 7 live C119 `Media|*` bookkeeping rows (`UsageCount now`, `Tier 3 -> 4`, `media usage — permanent; Tier 1 floor`) slip past `K.BOOKKEEPING` (`scripts/beatSliceKit.js:315`) into 4 C119 slices; and (2) `scripts/cron-desk-writer.js:1907` calls `appendWorkerQuotes` without `cycle`.

---

## 1. Status of F1–F8 at the Line

| Finding | Status | Fold location | Notes |
|---|---|---|---|
| **F1** Voices W3 card leak | **CLOSED** | `scripts/livedExperiencePacket.js:1118, 1141, 1144`, `scripts/livedExperiencePacketV2.js:333, 781-785`, `scripts/buildVoicesSlice.js:206` | `wide === false` strips `personCard(c)` on W3; `writerSubjects: 'quoted'` rides W3 `exposure`; `officeRecords` and `appendWorkerQuotes` skip `cardForPop`; `buildVoicesSlice.js:206` passes real `loadBizIndex` + `loadLifeIndex`. (`reporterPickCandidate` still returns a carded object, ignored by `buildReportPacket` `:976` and stripped at W3 `:1141`.) |
| **F2** `lifeIndex` bookkeeping & IDs | **PARTIAL** | `scripts/beatSliceKit.js:315-316, 341-342, 367` | Drops 77 C119 rows (`Advancement`: 71, `CareerState`: 3, `Media\|tier-climb`: 2, `Promotion`: 1) and strips `(POP\|BIZ\|PRG\|HH)-\d+`. **Residual**: 7 C119 `Media\|*` rows bypass `BOOKKEEPING` (see Finding #1 below). |
| **F3** `auditArticle` week fields | **CLOSED** | `scripts/livedExperiencePacketV2.js:829-830` | Joins `w.text`, `w.place`, `w.with`, `w.sharedBy`. Verified on C119 `buildArtsSlice` (`POP-00540`): `0` `UNAPPROVED_NUMBER` observations. |
| **F4** `cardForPop` cycle | **PARTIAL** | `scripts/livedExperiencePacket.js:760, 769`, `scripts/livedExperiencePacketV2.js:764, 781`, `scripts/cron-desk-run.js:531, 2467, 3379` | Picks and `cron-desk-run.js` `appendWorkerQuotes` pass `cycle`. **Missed caller**: `scripts/cron-desk-writer.js:1907` omits `cycle` (see Finding #2 below). `loadLifeIndex` (`beatSliceKit.js:385-396`) still does not check `meta.json`. |
| **F5** V2 W3 duplicate card | **CLOSED** | `scripts/livedExperiencePacketV2.js:389, 782` | `delete subj.work; delete subj.week;` after building `manifest.approvedSubjects`; `appendWorkerQuotes` omits `...card` on `exposure.subjects`. Celeste C119 W3: `70,407` B (`0` `exposure.subjects` with `work`/`week`, `40` `manifest.approvedSubjects` with `week`). |
| **F6** `lineAbout` on `spot:*` | **CLOSED** | `scripts/beatSliceKit.js:365` | `tagValue(tag, 'spot') ? 'the spot' : null`. All **43** non-bookkeeping C119 `spot:` rows (`quiet`: 8, `lift`: 31, `shed`: 4) now get `lineAbout: 'the spot'`. |
| **F7** Trends all-`'near'` crash | **CLOSED** | `scripts/buildTrendsSlice.js:193` | Null-guards `counts.get(...)`; synthetic `" near the lake"` row returns `empty: true` without throwing. |
| **F8** Harness (`h5.js`) | **CLOSED (with minor scan gap)** | `output/research-build/2026-12-08-p131-cut5/harness-fold/h5.js:22, 46-66` | Adds token scan, `auditArticle` check, `exposure.subjects` check, Voices off-slice interviewee + worker test, and C118/C119 pick check. Token regex at `:22` did not include `UsageCount` or `Tier \d+ -> \d+`, so `report.txt:33` logged `FAILS 0` while those 7 rows remained. |

---

## 2. Re-Run of F1 & F2 Breaking Inputs on `/root/gw-p131-cut5` (C119)

### F1 — Voices (`ines-sorensen`, `POP-00020` / `POP-00036` / `POP-00021`)
- `buildVoicesSlice(119)`: `weekCard === false`, `writerSubjects === 'quoted'`
- `W1` (`buildAnglePacket`): `exposure.writerSubjects === 'quoted'`, candidates with `week`/`work`: **0**
- `reporterPickCandidate({ pop: 'POP-00020', basis: 'test' }, 119)`: returns candidate with `week.length === 5`, `work === true` (not passed to W2 `known` week or W3)
- `W3` (`buildWritePacket` with `POP-00020` in `targets` + `interviews`, plus `POP-00036` `officeRecords` fallback):
  - `exposure.writerSubjects === 'quoted'`
  - `exposure.subjects`: **2** subjects, **0** with `week` or `work`
  - `manifest.approvedSubjects`: **2** subjects, **0** with `week` or `work`
- `appendWorkerQuotes(w3, [POP-00021], 119)`:
  - `exposure.subjects`: **3** subjects, **0** with `week` or `work`
  - `manifest.approvedSubjects`: **3** subjects, **0** with `week` or `work`

### F2 — Live C119 `LifeHistory_Log.jsonl` Counts
- Total C119 rows with non-empty `EventText` and `POPID`: **3,399**
- Dropped by `K.BOOKKEEPING`: **77** (`Advancement`: 71, `CareerState`: 3, `Media|tier-climb`: 2, `Promotion`: 1)
- Kept in `lifeIndex`: **3,322**
- `CareerState` rows: **3 / 3 dropped** (`POP-00671`: 5 lines, 0 `CareerState`; `POP-00731`: 3 lines, 0 `CareerState`; `POP-00801`: 3 lines, 0 `CareerState`)
- `POP-01260` (Tara Kowalski, `buildFoodSlice.js`): **1** `week` line (`"Became the owner of OakHouse — Rockridge"`); `Added to Simulation_Ledger ... (BIZ-00043)` dropped.
- `POP-00024` (Henry Rivas, `buildTrendsSlice.js`): **7** `week` lines; line 7 is `"the marriage to Aaliyah Yamamoto ended"` (`(POP-01031)` stripped).
- Full scan across all **3,322** kept C119 `lifeLines`: **0** `(POP|BIZ|PRG|HH)-\d+` IDs, **0** `Simulation_Ledger` / `key=value` / `Intake at Tier` / `Updated to Tier` strings; **7** residual `Media|*` bookkeeping rows remain (Finding #1).

---

## 3. Residual Findings

### 1. [SHIP-WITH-FIXES] `K.BOOKKEEPING` misses 7 live C119 `Media|*` engine-bookkeeping rows (`UsageCount`, `Tier 3 -> 4`, `media usage`)
- **Location**: `scripts/beatSliceKit.js:315`
- **What breaks**: `BOOKKEEPING` matches `Media usage C\d` and `Emerged/Added/Updated/Promoted/Intake at Tier`, missing three `Media|*` bookkeeping formats present in live C119 `LifeHistory_Log.jsonl`:
  - `Media|hard-light` (5 rows: `POP-00079`, `POP-00503`, `POP-00527`, `POP-00532`, `POP-01240`): `"Named in a hard light — UsageCount now <N> (a Bay Tribune <desk> piece, C118)"`
  - `Media|fame` (1 row: `POP-00153`): `"Assumed fame at 25 media usage — permanent; Tier 1 floor"`
  - `Media|tier-decay` (1 row: `POP-01036`): `"The spotlight moved on — Tier 3 -> 4 (attention faded)"`
- **Concrete breaking input (observed on live C119 slices)**:
  - `buildInvestigationsSlice.js` (`POP-00503` Rose Delgado): `c.week` contains `"Named in a hard light — UsageCount now 1 (a Bay Tribune culture desk piece, C118)"`
  - `buildJaxRecordSlice.js` (`POP-00503`, `POP-01036` Mei Wong): `c.week` contains `UsageCount now 1` and `"The spotlight moved on — Tier 3 -> 4 (attention faded)"`
  - `buildSchoolsSlice.js` (`POP-00532` Marcus Whitfield, `POP-01036`): `c.week` contains `UsageCount now 15` and `Tier 3 -> 4 (attention faded)`
  - `buildTrendsSlice.js` (`POP-01036`): `c.week` contains `Tier 3 -> 4 (attention faded)`

### 2. [SHIP-WITH-FIXES] `cron-desk-writer.js:1907` calls `appendWorkerQuotes` without `cycle`
- **Location**: `scripts/cron-desk-writer.js:1907` (`cycle` is in scope at `:1772`)
- **What breaks**: When a `SEAT_FILE` writer calls `ask_worker` during W3 compose (`TEST_SEAT` toolset at `:1804`), `cron-desk-writer.js:1907` calls `appendWorkerQuotes(packet, SEAT_ASK.answers)` with `cycle === undefined`, so `livedExperiencePacketV2.js:781` -> `v1.cardForPop(pop, undefined)` reads `output/beats/meta.json` instead of the packet's Cycle. (Voices is unaffected because `writerSubjects === 'quoted'` skips `cardForPop`; any other `SEAT_FILE` seat running an earlier Cycle against a newer `meta.json` gets the wrong Cycle's `week`.)
- **Concrete breaking input**: On `/root/gw-p131-cut5` with `meta.json` at `cycle: 119`, calling `appendWorkerQuotes(w3, [{ popid: 'POP-00020', name: 'Worker 20', title: 'Clerk', officeId: 'OFF-1', question: 'Q?', text: 'Reply.' }])` without `cycle` attaches C119's 5 lines (`"stayed after school with Celo Patel..."`), whereas passing `118` attaches C118's 3 lines (`"avoided the score all morning..."`).

---

## 4. Brief Questions 2–4

2. **Lives `BOOKKEEPING` refactor (`scripts/buildLivesSlice.js:73`)**: `K.BOOKKEEPING` (`scripts/beatSliceKit.js:315`) is character-for-character identical to the inline regex removed from `buildLivesSlice.js:73` (stateless `/i` flag). Nothing in `buildLivesSlice.js` behaves differently. (If `K.BOOKKEEPING` is extended for Finding #1 above, Lives will inherit that filter in `cameNext`, `threadFor`, `reached`, and `moments`; `buildLivesSlice.test.js` has no assertion expecting `UsageCount now` or `Tier 3 -> 4`.)
3. **Readers of `exposure.subjects[].work` / `.week` after V2 `buildWritePacket` (`scripts/livedExperiencePacketV2.js:389`)**: None found across `scripts/` and `lib/`:
   - `cron-desk-writer.js:1688-1700` (`seatPacket`): forwards JSON whole to the writer LLM; `manifest.approvedSubjects` retains `work` and `week`. No JS code in `cron-desk-writer.js` reads `exposure.subjects[].work` or `.week`.
   - `cron-desk-writer.js:491-493` (`renderPacketIntake`): reads only `s.name` from `exposure.subjects`.
   - `cron-rhea-gate.js:411`: reads `manifest.approvedSubjects` (`s.id`, `s.name`), never `exposure.subjects`.
   - `livedExperiencePacketV2.js:764-791` (`appendWorkerQuotes`): reads `exposure.writerSubjects` and `exposure.subjects[].pop`; writes cards only onto `manifest.approvedSubjects`.
   - `cron-civic-run.js:4519` / `buildCivicOfficeSlice.js:1514`: civic packets do not pass through `livedExperiencePacketV2.buildWritePacket`; `cron-civic-run.js` logs only `pack.exposure.subjects.length`.
   - V1 `livedExperiencePacket.js:1141` / `livedExperiencePacket.test.js:280`: untouched (deletion happens only in V2 `buildWritePacket`).
4. **Shape validation on `exposure.writerSubjects: 'quoted'`**: No validator refuses an extra key on `exposure`. Both `livedExperiencePacket.js:43-58` and `livedExperiencePacketV2.js:65-108` (`assertBase`) check only that the 7 top-level keys exist (plus `manifest` fields in V2 W3); `manifestId` (`livedExperiencePacketV2.js:229-236`) hashes `actor.id`, `known[].id`, and `exposure.sources[].id` only; `seatPacket` (`cron-desk-writer.js:1695`) deletes only `exposure.excludedLeads`.

---

## 5. Checks Run (read-only on `/root/gw-p131-cut5` and `/root/GodWorld`)

- `node --check` on all 7 modified scripts (`beatSliceKit.js`, `buildLivesSlice.js`, `buildTrendsSlice.js`, `buildVoicesSlice.js`, `cron-desk-run.js`, `livedExperiencePacket.js`, `livedExperiencePacketV2.js`): **OK**
- `node /root/gw-p131-cut5/scripts/beatSliceKit.test.js`: **PASS** (38 passed, 0 failed)
- `node /root/gw-p131-cut5/scripts/buildVoicesSlice.test.js`: **PASS**
- `node /root/gw-p131-cut5/scripts/beatSlices.test.js`: **PASS**
- `node /root/gw-p131-cut5/scripts/buildLivesSlice.test.js`: **PASS**
- `node /root/gw-p131-cut5/scripts/livedExperiencePacket.test.js`: **PASS**
- `node /root/gw-p131-cut5/scripts/livedExperiencePacketV2.test.js`: **PASS**
- `node /root/gw-p131-cut5/scripts/livedPacketFreeAngle.test.js`: **PASS**
- Read-only C119 slice/packet inspections over `/root/GodWorld/output/beats/`: verified F1–F7, Questions 1–4, and Residual Findings #1–#2 above.
- **Unverified**: live weekday cron (`cron-desk-run.js` / `cron-desk-writer.js` / `cron-rhea-gate.js` LLM runs).
