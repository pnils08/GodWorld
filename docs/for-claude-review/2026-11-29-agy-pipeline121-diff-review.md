# Diff Review: pipeline.121 (`3391de0c8..be9b97dd6`)

- **Date**: 2026-11-29
- **Lane**: `agy` (Antigravity)
- **Brief**: `docs/for-claude-review/2026-11-29-rb-brief-agy-pipeline121-diff.md`
- **Plan**: `docs/plans/2026-11-29-reporter-tools-and-filing-records.md`
- **Diff reviewed**: `git diff 3391de0c8..be9b97dd6 -- scripts/cron-saturday-run.js scripts/cron-desk-writer.js scripts/citizenVoice.js scripts/cronFeedback.js`
- **Verdict**: **HOLD** *(two high-signal gaps to settle before Monday/Saturday live runs: two append-ordered tabs missed from `SHEET_READ_NEWEST_LAST`, and error `contractScore` objects corrupting `cronFeedback.js` + suppressing fallback; plus `toolCanonRecall` 5000-cap overrun on Hit #6 and case-sensitive/double-initial regex edge cases.)*

---

## Findings

### 1. [HIGH] `SHEET_READ_NEWEST_LAST` misses two append-ordered per-cycle tabs (`Faith_Ledger`, `Care_Justice_Census`)
- **Pointers**: `scripts/cron-desk-writer.js:931-935, 1044-1051`; verified against `output/beats/Faith_Ledger.jsonl` (255 rows, Cycle 78 → 117, `Timestamp`/`Cycle` in Col A/B), `output/beats/Care_Justice_Census.jsonl` (1,728 rows, Cycle 110 → 117, `Cycle` in Col A), and `phase10-persistence/buildCyclePacket.js:1106-1135`.
- **Input → Wrong output**:
  - `toolSheetRead({ tab: "Faith_Ledger" })` (no `match`) falls through to `data.slice(0, 40)` (`1051`), returning **Cycle 78** rows instead of Cycle 117.
  - `toolSheetRead({ tab: "Care_Justice_Census" })` (no `match`) falls through to `data.slice(0, 40)`, returning **Cycle 110** rows (first 40 of 1,728) instead of Cycle 117.
- **Verified clean on Q2**: `Oakland_Sports_Feed` (292 rows, C30→C117) and `Transit_Metrics` (720 rows, C78→C117) are both append-ordered; `Crime_Metrics` (22 hoods) and `Cultural_Ledger` (entity-per-row updated in place) are entity tabs. No caller in `scripts/` relies on oldest-first reads from `toolSheetRead`. `newestWithin` (`1007-1015`) always keeps at least the newest single row before `cap(..., 6000)`.

### 2. [HIGH] `cronFeedback.js` accepts error `contractScore` objects (`{ error: '...' }`), printing `graded: undefined/undefined` and suppressing the `wakes` fallback
- **Pointers**: `scripts/cronFeedback.js:109-114`; `scripts/cron-desk-run.js:3701`.
- **Input → Wrong output**: When the contract judge fails, `cron-desk-run.js:3701` appends `contractScore: { error: contractScore.error }` to `reward-loop-c<N>.jsonl`. Because `cronFeedback.js:109` checks only `!row.contractScore` (truthy on `{ error }`) instead of `Number.isInteger(row.contractScore.score)`, an error row is pushed into `runs` with `gradeRecord.line = "graded: undefined/undefined"`, inflates `feedback.graded`, and makes `runs.length > 0` so the fallback to `wakes` (`114`) does not fire even if no real scores exist in the window.

### 3. [MEDIUM] `toolCanonRecall` `6 × 800 + labels` exceeds the 5,000-char `cap()` and truncates Hit #6
- **Pointers**: `scripts/cron-desk-writer.js:1146, 1150-1157`.
- **Input → Wrong output**: Line `1146` comments *"800 x 6 sits inside the 5000 cap"*, omitting the `[C<N> · daily · <Byline>] ` prefix (up to ~38 chars), `'… '` + `' …'` (4 chars), and `'\n'` (1 char). Six daily hits with normal bylines (e.g. `[C116 · daily · Sgt. Rachel Torres] ` = 37 + 804 = 841 chars × 6 + 5 newlines = **5,051 chars**) exceed `cap(out.join('\n'), 5000)` (`1157`), clipping the tail of Hit #6. Reducing the excerpt slice to `750` (or sizing the cap to `5200`) keeps all 6 hits intact.

### 4. [MEDIUM] `toolCanonRecall` `initialed` regex is case-sensitive and drops double-initial names (`"A. J. Dybantsa"` vs `"AJ Dybantsa"`)
- **Pointers**: `scripts/cron-desk-writer.js:1117-1118, 1139`.
- **Input → Wrong output**:
  1. Lowercase query `"t. jerome"` produces `initialed = []` because `([A-Z])` is case-sensitive, silently bypassing the initial filter and matching `Jerome Lindqvist` / `Jerome Banks`.
  2. Query `"A. J. Dybantsa"` matches `J. Dybantsa` → `\bJ[A-Za-z'’-]*\.?\s+Dybantsa\b`, which **drops** real hits that print `"AJ Dybantsa"` (no word boundary before `J` and no space between `A` and `J`).

### 5. [LOW-MEDIUM] `cronFeedback.js` compares UTC `cutoffDay` against Central `row.date` (`centralDate()`)
- **Pointers**: `scripts/cronFeedback.js:101, 109`; `scripts/cron-desk-run.js:37, 3700`.
- **Input → Wrong output**: `reward-loop-c<N>.jsonl` stamps `row.date` in Central time (`centralDate()`), while `cronFeedback.js:101` derives `cutoffDay` in UTC (`new Date(cutoff).toISOString().slice(0, 10)`). Between 18:00 and 23:59 Central (the 18:15 write-wake window), UTC is already tomorrow, making `cutoffDay` one day ahead and silently dropping the oldest day of the 7-day window.
- **Verified clean on Q5**: Across a window spanning two cycles (`reward-loop-c117.jsonl` + `reward-loop-c118.jsonl`), `recent(compare, /^reward-loop-c\d+\.jsonl$/, cutoff)` reads both files and filters per-row by `row.date >= cutoffDay`; when `runs.length === 0` (once Finding 2 is fixed), it cleanly falls back to `wakes`.

### 6. [LOW] `toolCanonRecall` opening-200-char dedupe misses header-divergent copies, and `anchor` picks longest term over rarest
- **Pointers**: `scripts/cron-desk-writer.js:1142-1144, 1147-1150`.
- **Input → Wrong output**:
  - Two copies of the same article whose prefixes differ (`"# The Tip of the Spear his ceiling..."` vs `"Title: The Tip of the Spear By Anthony Raines..."`) produce distinct 200-char `sig` strings and still take 2 slots.
  - For multi-term queries like `"Oakland Oaks Austin Reaves"`, `anchor` sorts by character length (`"oakland"` = 7 > `"reaves"` = 6) and opens the 800-char window around the first `"oakland"` at the top of the piece rather than `"reaves"`.

---

## Brief Questions Verified Clean

- **Q1 (`editionBody`, `scripts/cron-saturday-run.js:1572-1581`)**: **Clean.** `cron-saturday-run.js:1619` calls `scripts/ingestEdition.js` without `--require-intake`; `ingestEdition.js:526-530` detects `frameMode` (`THE WEEK'S REPORTING`) and logs `[FRAME] no INTAKE block by design (INTAKE lives on the swept articles)`. `stepSweep` and `stepSheets` read INTAKE from staged sidecars, not `cycle_pulse_c<N>.txt`. All other readers (`scripts/rheaTwoPass.js:78`, `scripts/cron-civic-run.js:1248`, `scripts/deliver-articles.js:12`, NotebookLM, Drive) consume reader prose only.
- **Q4 (`scripts/citizenVoice.js:46-80` retry + `getSheetAsObjects` memo)**: **Clean.**
  - *No doubling on retry*: Only the Sheets read retries before any LLM call or `Reflection_Intake` / Supermemory write; rejected promises delete their cache entry (`63, 77`).
  - *No shared-object mutation or staleness*: The sole `getSheetAsObjects` caller in a `citizenVoice.js` run is `coResidents` (`lib/wakePerception.js:891-899`) → `createSlicer` (`lib/neighborhoodSlice.js:31-72`), which reads `ledger`/`neighborhoodMap` without mutating them (constructs new resident objects and sorts a `.slice()` copy at `56-57`). `citizenVoice.js` writes only to `Reflection_Intake`, never to `Simulation_Ledger` or `Neighborhood_Map`.
  - *(Note: `lib/sheets.js:67` calls local `getSheetData` directly rather than `sheets.getRawSheetData`, so `Simulation_Ledger` is read twice per `--batch` run — once into `memo`, once into `objMemo` — bounded and safe.)*
