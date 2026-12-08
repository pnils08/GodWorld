# Adversarial Re-Review — pipeline.131 Cut 2 Fold (`p131-cut2`)

- **Target**: `/root/gw-p131-cut2` branch `p131-cut2` (`afb289b08..e3eaa6402`: fold `9c80efc3a`, Cut 3 test pins `68f768e54`, Cut 2 suites `e3eaa6402`)
- **Prior review**: `output/antigravity/2026-12-08-review-p131-cut2-diff.md` (**HOLD**)
- **Verdict**: **SHIP**

Every finding raised in the Cut 2 review (F1, F3, F4, F5, F6) is closed at the line and verified against `/root/GodWorld` C119 data and synthetic inputs. No remaining defect breaks Cut 2a, Cut 2b, or the Voices hold; test-coverage gaps and pre-existing harness/test issues are noted below.

---

## 1. Check of Fold Fixes (F1, F3, F4, F5, F6)

### F1 — Voices hold & stamps (`buildVoicesSlice.js:205, 209-210`) — **CLOSED**
- `buildSlice` (`scripts/buildVoicesSlice.js:205`) now ends with `return K.withWorkCards(slice, SEAT, profiles, null);` (stamping `kitVersion: 'KIT-1'`, `workCard: false`, `writerSubjects: 'quoted'`, adding `0` cards).
- `loadSlice` (`scripts/buildVoicesSlice.js:209-210`) now requires `cached.kitVersion === K.KIT_VERSION`. Tested on a temp root with a pre-Cut-2 same-day `voices_slice_c119.json` lacking `kitVersion`: cache was busted and rebuilt (`null` on empty store).
- **Re-run of F1 breaking input** (`buildVoicesSlice.buildVoicesSlice(119, { root: '/root/GodWorld' })` -> `newsroomSourcing.buildPool` (`street`) -> `livedExperiencePacketV2.buildAnglePacket` -> `livedExperiencePacketV2.buildWritePacket` with 1 interview):
  - Slice: `kitVersion: 'KIT-1'`, `workCard: false`, `writerSubjects: 'quoted'`, `citizens: 534`, `carded: 0`
  - Pool (`street`): `candidates: 534`, `carded: 0`
  - W1: `candidates: 534`, `carded: 0`, `writerSubjects: 'quoted'`
  - W3: `exposure.subjects: 1`, `manifest.approvedSubjects: 1`, `carded: 0`.
  (Previously: `534` W3 subjects, `323` carded.)

### F3 — Duplicate / uncarded `officeRecords` subjects (`livedExperiencePacketV2.js:328-332`) — **CLOSED**
- `packet.exposure.subjects.find(s => s.pop === source.holderPopid)`: marks existing subject `quotationEligible = true` in place instead of pushing a duplicate copy; pushes once with `...v1.personCard({ work: v1.workForPop(source.holderPopid) })` when absent.
- Verified with `POP-00034` (present in W1) + `POP-00501` (absent from W1): `manifest.approvedSubjects` contains `[ { id: 'POP-00034', q: true, card: true }, { id: 'POP-00501', q: true, card: true } ]` — no duplicates, both carded.

### F4 — `appendWorkerQuotes` & `candidateRows` fallbacks (`livedExperiencePacketV2.js:776-780`, `livedExperiencePacket.js:129-131`) — **CLOSED**
- `appendWorkerQuotes` (`scripts/livedExperiencePacketV2.js:776-780`) attaches `v1.personCard({ work: v1.workForPop(pop) })` when inserting new `exposure.subjects` and `manifest.approvedSubjects`. Verified with `POP-00502`: appended entry in `manifest.approvedSubjects` carries `work: "works at City of Oakland (Municipal Government, Downtown) — 1,201 on staff; the employer's average pay $88,000 a year"`.
- `candidateRows` (`scripts/livedExperiencePacket.js:129-131`) passes both `fromStory` (`story.citizens` / `story.popids`) and `neighborsFromLedger` through `carded(...)`, calling `personCard({ work: workForPop(c.pop) })`. Verified with `POP-00001` via both `story.citizens` and `story.popids` fallback branches (`work: "works at Oakland Athletics..."`).

### F5 — Lives day cache (`buildLivesSlice.js:517-518`) — **CLOSED**
- `loadSlice` (`scripts/buildLivesSlice.js:517-518`) now checks `cached.kitVersion === K.KIT_VERSION`. Verified against a temp root carrying an unstamped same-day `lives_slice_c119.json`: bypassed cache and attempted rebuild (threw `beat dump missing`, confirming cache invalidation).

### F6 — Empty process caches (`beatSliceKit.js:272`, `newsroomSourcing.js:91-95`) — **CLOSED**
- `loadBizIndex` (`scripts/beatSliceKit.js:272`) sets `_bizIndexByRoot.set(root, idx)` only `if (idx.size)`.
- `withWork` (`scripts/newsroomSourcing.js:91-95`) sets `_profilesByRoot.set(root, profiles)` only `if (profiles.size)`.
- Verified: calling `K.loadBizIndex(tmp)` before writing `<tmp>/output/beats/Business_Ledger.jsonl` returns `size: 0`, and calling it again after writing returns `size: 1`.

---

## 2. Check for Fold Regressions (F3 `'— civic office holder'`)

- **No breakage found.** Grep across `phase* utilities scripts lib dashboard` shows only two occurrences of `'civic office holder'`: `scripts/newsroomSourcing.js:236` (the fallback role when building `offices` `holders`) and `scripts/livedExperiencePacketV2.js:331` (the `else` branch for `officeRecords` not already in `subjects`).
- Checked downstream readers (`renderRecordsBrief` at `livedExperiencePacketV2.js:487-492`, `renderSourceBrief` at `livedExperiencePacketV2.js:583-588`, `auditArticle` at `livedExperiencePacketV2.js:813-820`, `cron-desk-writer.js:491-527`, `cron-rhea-gate.js:411`): none matches `'civic office holder'`.
- When an `offices` holder enters via `newsroomSourcing.offices` (`holders`), their existing entry already has `profile: '<Name> — civic office holder'`. When they enter via `slice.citizens` first (`unique(sliceNamed.concat(result.candidates))` at `newsroomSourcing.js:461`), keeping the first entry preserves their ledger `RoleType — Neighborhood` instead of replacing it with `'civic office holder'`.

---

## 3. Paths Not Covered by Suites / `harness-fold` & Residual Notes (Non-Blocking)

1. **`officeRecords`, `appendWorkerQuotes`, `candidateRows` fallbacks, and `loadSlice` cache-busting have no unit-test assertions in `e3eaa6402`**:
   - `livedExperiencePacketV2.test.js:953-962` tests only `auditArticle` on `subj.work`, not `officeRecords` (`:328-332`) or `appendWorkerQuotes` (`:776-780`).
   - `livedExperiencePacket.test.js:253-282` tests W1/W2/W3 card forwarding and narrow vs wide W3, not `candidateRows` fallbacks (`:129-131`).
   - Neither `buildLivesSlice.loadSlice` nor `buildVoicesSlice.loadSlice` cache invalidation is tested in `buildVoicesSlice.test.js` or `beatSlices.test.js`.
   - Note on `harness-fold`: `output/research-build/2026-12-08-p131-cut2/harness-fold/` contains `report.txt` (`FAILS 0`, reporting `office record POP-00511` and `worker answer POP-00001`, plus 4 empty `build*Record.js` seats at C119) and `sample-w1-candidates.json`, but no `harness.js` copy in that directory — so the exact assertions inside the `harness-fold` runner script are **unverified** directly (each path above was instead verified independently via targeted `node -e` checks).
2. **`livedExperiencePacket.workForPop` reads hardcoded `ROOT` (`scripts/livedExperiencePacket.js:87-94, 753-771`)**:
   - `ledgerRowForPop` and `workForPop` read `path.join(__dirname, '..')`, ignoring custom temp roots in isolated unit tests (does not break production, which runs on `ROOT`).
3. **`buildVoicesSlice.buildSlice` passes `null` as `idx` to `K.withWorkCards` (`scripts/buildVoicesSlice.js:205`)**:
   - Safe while `SEAT.workCard === false` returns early at `beatSliceKit.js:298`; would drop cards silently if `workCard: false` were ever removed from `SEAT`.
4. **Suite run status on `/root/gw-p131-cut2` (`HEAD` `e3eaa6402`)**:
   - **PASS**: `beatSliceKit.test.js` (`25 passed, 0 failed`), `beatSlices.test.js` (`PASS`), `livedExperiencePacket.test.js` (`PASS`), `livedExperiencePacketV2.test.js` (`PASS` + `canon_recall manifest tests: PASS`), `buildVoicesSlice.test.js` (`OK`), `livedPacketFreeAngle.test.js` (`ok`).
   - **Pre-existing failure (`main`)**: `newsroomSourcing.test.js` exits non-zero at `:205` (`0 !== 1`, pre-existing `offices` pin broken on `main` since `civic.52`); the new Cut 2 pool tests (`:37-59`) run before `:205` and pass, and the throw-order checks (`:225-234`, unreachable via the main script due to the `:205` exit) were executed directly via `node -e` and **PASS**.
