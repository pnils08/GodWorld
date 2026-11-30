# Diff Review: pipeline.121 Tasks 7–15 (`4e18e9b1f..fd11e5062`)

- **Date**: 2026-11-29
- **Lane**: `agy` (Antigravity)
- **Brief**: `docs/for-claude-review/2026-11-29-rb-brief-agy-pipeline121-tasks7-15-diff.md`
- **Plan**: `docs/plans/2026-11-29-reporter-tools-and-filing-records.md`
- **Diff reviewed**: `git diff 4e18e9b1f..fd11e5062 -- scripts/` (read-only on code)
- **Verdict**: **HOLD** *(three high-signal defects in the diff: `renderPacketIntake` overwrites an interviewed official's live quote with their canned `office-record` statement, downgrading them to `mentioned`; `buildSafetySlice` and `buildTransitSlice` omit `peopleCap`, causing `buildFreeAnglePacket` to cut off every `lived` transit rider and OARI citizen at default `12`; and `toolSheetRead` `own(r)` matches `EventText`/`Neighborhood` on `LifeHistory_Log` while `Household_Ledger` accepts name queries it can never match.)*

---

## Findings

### 1. [HIGH] `renderPacketIntake` overwrites a live-interviewed official's quote with their `office-record`, downgrading them to `mentioned`
- **Pointers**: `scripts/cron-desk-run.js:522-526, 3036-3039`; `scripts/livedExperiencePacketV2.js:304-343`; `scripts/cron-desk-writer.js:493-521`.
- **Mechanism**: Under Task 11, an official in `officeRecords` whom the reporter also targeted in W1 is interviewed live in W2 (`pass.quotes`), and `cron-desk-run.js:3036` concatenates `pass.quotes.concat(officeRecords.map(...))`. `livedExperiencePacketV2.js:339-343` puts both entries into `packet.exposure.sources` (and `:326` pushes a duplicate entry into `packet.exposure.subjects`). Then `renderPacketIntake` (`cron-desk-writer.js:493-495`) builds `people = new Map()` keyed by `s.name`, so the second entry (`office-record`) overwrites the live interview `quote` in `people`.
- **Input → Wrong output**: Carmen asks Marcus Webb (`POP-00790`) a live W2 question and quotes his live answer (not his canned office statement) in her W3 draft. `renderPacketIntake` runs `quotedIn(meta.quote)` only against Webb's overwritten `office-record` statement, finds no match, and emits `NAMES: Marcus Webb | mentioned` instead of `quoted-source`, dropping his `quoted` `Citizen_Media_Usage` credit.

### 2. [HIGH] `buildSafetySlice` and `buildTransitSlice` omit `peopleCap`, so `buildFreeAnglePacket` silently cuts their balanced citizen lists at `12`
- **Pointers**: `scripts/buildSafetySlice.js:121-129, 136-140`; `scripts/buildTransitSlice.js:193-216`; `scripts/livedExperiencePacket.js:392`; verified on `output/cron-compare/safety_slice_c117.json` (`21` citizens, `peopleCap: undefined`) and `output/cron-compare/transit_slice_c117.json` (`22` citizens, `peopleCap: undefined`).
- **Mechanism**: Task 14 expanded `buildSafetySlice` leaders to `20` (`16` at C117) and balanced `buildTransitSlice`'s `8` `lived` riders, but neither builder passes `peopleCap` to `K.makeSlice` (unlike `buildSchoolsSlice` `30` and `buildOpinionSlice` `25`). `buildFreeAnglePacket` (`livedExperiencePacket.js:392`) slices `candidates` at `(slice.prewrite.peopleCap) || 12`.
- **Input → Wrong output**:
  - On `transit_slice_c117.json` (`16` roster workers at `0..15`, all `6` `lived` disruption/crew riders at `16..21`), `buildFreeAnglePacket` cuts at `12`, dropping **all 6 `lived` transit riders** (`Alisha Peña`, `John Ellis`, `Babe Bono`, `Julio Valencia`, `Stephan Kollars`, `Leonard Briggs`) and 4 BART workers from Trevor's W1 packet.
  - On `safety_slice_c117.json` (`16` leaders + OARI residents), cutting at `12` drops the remaining 4 leaders and **every OARI citizen** from Rachel's W1 packet.

### 3. [HIGH] `toolSheetRead` `own(r)` on `LifeHistory_Log` matches `EventText` & `Neighborhood` (`r.slice(0, 6)`), and `Household_Ledger` has no names
- **Pointers**: `scripts/cron-desk-writer.js:780, 1044-1053`; `output/beats/LifeHistory_Log.jsonl` (`Timestamp | POPID | Name | EventTag | EventText | Neighborhood | Cycle`); `output/beats/Household_Ledger.jsonl`.
- **Input → Wrong output**:
  - `LifeHistory_Log` has `EventText` at col 4 and `Neighborhood` at col 5 inside `r.slice(0, 6)`. `sheet_read({ tab: "LifeHistory_Log", match: "Mark Aitken" })` treats any unrelated citizen whose `EventText` mentions `"Mark Aitken"` as `own(r) === true` (and `"Jack London"` marks every resident of that neighborhood as `own`).
  - `Household_Ledger` stores only `POPID`s (`HeadOfHousehold`, `Members`), never names, despite `OPENROUTER_TOOLS` (`780`) advertising `"by match (a name or POPID) Simulation_Ledger, Household_Ledger, LifeHistory_Log"` — `match: "Mark Aitken"` always returns 0 rows.
  - `Simulation_Ledger` `own(r)` joins `First + MaidenName + Last` (`r.slice(0, 6)`), missing `"First Last"` when `MaidenName` is non-empty.

### 4. [MEDIUM] `stepDaily` (`cron-saturday-run.js`) skips the `SUPERMEMORY_CC_API_KEY` guard when only `lateFilings` are due
- **Pointers**: `scripts/cron-saturday-run.js:424-444, 213-267`.
- **Input → Wrong output**: Line `429` checks `if (pending.length && !API_KEY && APPLY)` without `|| late.length`. When the new cycle has `0` pending articles and `late` has `>= 1` (e.g., Monday with Ines's Sunday piece), a missing `SUPERMEMORY_CC_API_KEY` skips the clear preflight error and fails inside `postDocument` with `HTTP 401`. *(Note: `lateFilings(prev, state)` also calls `loadStagedSet(prev)`, touching `kept-out-c<prev>.json` mtime each weekday so last cycle's kept-out items stay inside `cronFeedback.js`'s 7-day window for an extra week.)*

### 5. [MEDIUM] `buildOpinionSlice.publishedThisCycle` misses `.staged-HHMM.md` filings and counts headline-less pieces against `PAGES_CAP`
- **Pointers**: `scripts/buildOpinionSlice.js:105-120`.
- **Input → Wrong output**:
  1. `_c<cycle>_.*\.staged\.md$` (`:105`) excludes `.staged-HHMM.md` multi-day filings (`ines-sorensen`, `tamsin-pruitt`, `anthony-raines`, `nia-rook`), keeping them out of Farrah's slice.
  2. Round-robin fills `picked` up to `PAGES_CAP` (`20`) before `if (!head) continue;` (`:120`), so any piece opening without `# ` or `**...**` (`Tanya Cruz` C117) wastes a slot and is silently dropped.

### 6. [LOW-MEDIUM] `notebooklmDailyNews.js` `(?!history\/)` lookahead is bypassed on full paths
- **Pointers**: `scripts/notebooklmDailyNews.js:279-284`.
- **Input → Wrong output**: `walkFiles` emits full paths (`/root/.../flagged/history/foo.md`). The regex `/(?:^|\/)(?!history\/)(?!.*\.flags\.json$)(?!.*\.superseded-)[^/]*\.md$/` matches at the final `/` before `foo.md`, so `(?!history\/)` never fires (`flagged/history/foo.md` tests `true`); only `(?!.*\.superseded-)` currently filters `reconcileRheaDisposition` archives.

---

## Adversarial Questions Verified Clean

- **Q1 (`isCodeRenderedBrief`, `kept-out-c<N>.json`, `lateFilings` double-post/retraction)**: `isCodeRenderedBrief` ignores only `fact-list`; `lateFilings` keys `state.ingested` by `article-c<prev>-<stem>` (`cycle: String(prev)`), preventing weekday double-posts and surviving `stepSweep(cycle)` (`retractionIds` scopes to `cycle`). *(Per plan changelog, late filings intentionally skip `stepAudit` and Saturday retraction.)*
- **Q2 (`.prior-<ms>.md` + `undockedRecordLines`)**: `.prior-*.md` sits in `output/cron-compare/` root (no downstream reader in `staged/`/`flagged/`/`deliver-articles`/`notebooklmDailyNews`/`preSaturdayCoverageSweep`/`cron-saturday-run` matches it; `--regate` skips the rename; `compactCycleOutput` archives it by `_c<N>_`). `undockedRecordLines` reads `e.story` cleanly for `undocked-digest`.
- **Q3 (`OriginGame` drop)**: `SHEET_READ_DROP_COLS` filters the same index from header and rows; `Simulation_Ledger` `r.slice(0, 6)` still covers `POPID..MED` with no index-shift bug.
- **Q4 (`buildEconomicSlice`, `buildSchoolsSlice`, `buildCivicDomainSlice`)**: `hooksForBusiness` share reallocation (`4 own + 2 money`) is exact across all counts; `buildSchoolsSlice` sets `peopleCap: 30` and handles `POP_ID`/`POPID`; `buildCivicDomainSlice` keeps all 12 offices (`moved.slice(0, 8).concat(realOffices)`).
- **Q5 (`compactCycleOutput.js`)**: `[...new Set(files)]` eliminates double-walking `cron-civic/packets` and `cron-civic/packs`; `tar tzf` count verification runs before any `unlinkSync`; `.part2/.part3/...` picks the first unused archive name without overwriting or looping.
- **Q6 (`preSaturdayCoverageSweep`, `deliver-articles`, `cron-rhea-gate`, `sweepCanonIngest`, `gridironFeedQuestions`, `buildLivesSlice.releaseUnfiled`)**: all verified clean on their changes (per-seat `saveAttempted`, `needsReport` W2→W3 chaining, `deliver-articles` return guard + `48h` lookback + temp cleanup, `cron-rhea-gate` W3 state + desk fallback, `sweepCanonIngest` `parts`/`driveModified` + `--limit` + 60s timeout, `gridironFeedQuestions` `partsSent` resume + `sendTries <= 3` + 30s timeout, `buildLivesSlice.releaseUnfiled` oldest-first sha1 dedup).
