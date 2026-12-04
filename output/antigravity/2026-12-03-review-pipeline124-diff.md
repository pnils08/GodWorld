# Adversarial Review — `pipeline.124` Diff (`citizen wakes: whole week + own-memory tool`)

**Target:** `output/research-build/2026-12-03-wakes/pipeline124-wake.patch` (`lib/wakePerception.js`, `scripts/citizen-wake.js`, `scripts/citizenVoice.js`) + `lib/citizenMemoryTool.js` + `lib/citizenMemoryTool.test.js`  
**Plan:** `docs/plans/2026-12-03-citizen-wakes-whole-week-and-memory.md`  
**Brief:** `docs/for-claude-review/2026-12-03-rb-brief-agy-pipeline124-wake-diff.md`  
**Reviewer:** Antigravity (`agy` lane, read-only; no code or sheet edits, no live runs)  
**Verdict: SHIP-WITH-FIXES**

Containment holds (`search_my_memory` is locked in code to `cp-<woken POPID>`), owed pins stay shown and scored through `owedShownSet`, tagged `dayMoments` deduplicate cleanly against `c.life`, and a citizen with an empty week writes no altered state or intake schema. Four concrete bugs need fixing before landing: raw engine bookkeeping (`Advancement` / `Promotion` / `Media` / `[CareerState]`) entering `c.life` via `weekLinesFrom`, un-clearable `lifeLogMemo` state across `citizenVoice`/`canvassDoors`, missing `skipTypes` in `searchMyMemory`'s `recentPage_` call, and `openRouterToolLoop` turn-exhaustion / tool-counter desync edges.

---

## Findings

### Finding 1 (`fix`) — `weekLinesFrom` injects raw engine bookkeeping (`Advancement` / `Promotion` / `Media`) and `[CareerState]` data strings, and `slice(-WEEK_CAP)` drops cell lines first
- **Evidence:** `output/research-build/2026-12-03-wakes/pipeline124-wake.patch:20-44`; `lib/wakePerception.js:57`; live C118 snapshots (`output/beats/LifeHistory_Log.jsonl`, `output/simulation_ledger_snapshot.jsonl`)
- **Input:** C118 `LifeHistory_Log` (`3,490` C118 rows) + `Simulation_Ledger.LifeHistory` (`1,084` rows) passed to `weekLinesFrom`.
- **Failures:**
  1. **`DATA_STRING` skips cell lines and misses `[CareerState]`:** `weekLinesFrom` checks `DATA_STRING` (`/^[a-z_]+=[^\s|]*(\|[a-z_]+=[^\s|]*)+$/i`) only on `LifeHistory_Log` rows (`:37`), never on cell lines (`own` at `:26`). In C118's ledger snapshot, 3 citizens (`POP-00132`, `POP-00169`, `POP-00220`) carry `Y3C14 — [CareerState] industry=service|...|skill=general:0.21,operations:0.02|bizId=...|Updated:c118` in their cell (`Updated:c118` uses `:`, so `DATA_STRING` would miss it even if applied to `own`).
  2. **Log-only engine bookkeeping enters `c.life` raw:** Unlike `loadLifeArc` (`lib/wakePerception.js:57` `BOOKKEEPING_PREFIX`), `weekLinesFrom` has no bookkeeping filter. Across C118, all `115` log-only rows break down as `91` `Advancement` (`"Intake at Tier 1. Media usage C117 (byline-landed): ..."`), `7` `Promotion` (`"Added to Simulation_Ledger as Tier 4. City Clerk — ..."`), `9` `Media` (`"Named in a hard light — UsageCount now 3 ..."` and `"The spotlight moved on — Tier 3 -> 4 (attention faded)"`), `6` `Business-Gain`, and `2` `Business-Owner`. Notice `POP-00135` gets both the cell's `[Media-Sociability-Down-M] The spotlight moved on — back to Tier 4 life, quieter and no less lived` and the log's raw `[Media] The spotlight moved on — Tier 3 -> 4 (attention faded)` because the prose differs.
  3. **Cap slices from the front:** `out.slice(-WEEK_CAP)` (`:44`) puts cell lines first and log-only lines last, then drops from index 0. If a citizen has >30 combined lines in a Cycle, their real `Simulation_Ledger` life lines are evicted while trailing `Advancement` log rows stay.
- **Fix:** Drop structural tags (`CareerState`, `HospitalIncomeState`, `Compressed`) from `own`, skip raw engine bookkeeping lines (`/^Intake at Tier\b|^Added to Simulation_Ledger\b|^Updated to Tier\b|\bUsageCount now\b|\bTier \d+ -> \d+\b/i`, or filter `Advancement` usage rows) in `weekLinesFrom`, and cap log-only additions after preserving cell lines (or cap before merging).

---

### Finding 2 (`fix`) — `lifeLogMemo` leaks across `withReadMemo`/`clearRunCache`, and `loadLifeArc` still reads `LifeHistory_Log` separately
- **Evidence:** `output/research-build/2026-12-03-wakes/pipeline124-wake.patch:10-14`; `lib/wakePerception.js:60`; `scripts/citizenVoice.js:46-92, 547`; `scripts/canvassDoors.js:132-134`
- **Input:** Long-lived importing caller (`canvassDoors.knockDoors` in `cron-civic-run.js` or multi-cycle test harness) calling `withReadMemo(() => { clearRunCache(); ... })`, or `citizen-wake.js` running `loadLifeArc` + `loadWeek` + `loadDayMoments`.
- **Failures:**
  1. Failed reads are safe (`lifeLogMemo = null` on `.catch`), **but** successful reads stay cached in `lib/wakePerception.js:10` (`lifeLogMemo`) forever for the process lifetime — `citizenVoice.clearRunCache()` (`citizenVoice.js:547`) and `withReadMemo` exit (`citizenVoice.js:89-92`) never clear it. In `canvassDoors.js:132-134`, a second door-knock round (or test after a mock) silently reads stale `LifeHistory_Log` rows from the first call.
  2. In `citizen-wake.js:353`, `loadLifeArc` (`lib/wakePerception.js:60`) still calls `sheets.getRawSheetData('LifeHistory_Log')` directly instead of `lifeLogRows()`, so `citizen-wake.js` still performs **two** `LifeHistory_Log` sheet reads per wake rather than one.
- **Fix:** Export `clearLifeLogMemo()` from `lib/wakePerception.js`, invoke it from `citizenVoice.clearRunCache()`, and switch `loadLifeArc` (`lib/wakePerception.js:60`) to `lifeLogRows()`.

---

### Finding 3 (`fix`) — `searchMyMemory` omits `skipTypes` on `recentPage_`, letting `tension`/`show`/`office-position` docs crowd out newest reflections
- **Evidence:** `lib/citizenMemoryTool.js:19, 45, 49, 61`; `lib/citizenPage.js:264, 314-320`
- **Input:** A woken civic officeholder with ≥6 `office-position` docs (`cascade`/`datawake`), or a pilot with `show` + `tension` docs as their 6 newest Supermemory entries, calls `search_my_memory`.
- **Failure:** `searchMyMemory` (`citizenMemoryTool.js:45`) calls `pg.recentPage_(popId, NEWEST_N + 3)` (`limit = 6`) **without** `{ skipTypes: SKIP_TYPES }` (`['tension', 'show', 'office-position']`). `recentPage_` (`citizenPage.js:317-320`) slices the newest 6 docs *before* `citizenMemoryTool.js:61` filters `SKIP_TYPES`, so all 6 slots are consumed by skipped docs (wasting 6 doc `GET`s) and `Your newest entries:` returns empty.
- **Fix:** Pass `{ skipTypes: SKIP_TYPES }` to both `pg.searchPage_(popId, q, SEARCH_N, { skipTypes: SKIP_TYPES })` and `pg.recentPage_(popId, NEWEST_N, { skipTypes: SKIP_TYPES })`.

---

### Finding 4 (`fix`) — `openRouterToolLoop` turn budget, unknown-tool counter desync, and top-level CLI side effects on `require('./cron-desk-writer')`
- **Evidence:** `output/research-build/2026-12-03-wakes/pipeline124-wake.patch:135-147`; `scripts/cron-desk-writer.js:57-65, 183-339, 1236-1278`; `lib/citizenMemoryTool.js:74-85`
- **Failures:**
  1. **Tight late-tool turn ceiling (`cron-desk-writer.js:1236, 1271-1278`):** With `maxCalls = 3`, `turn < maxCalls + 2` allows only turns `0..4`. If the model makes 3 sequential searches (`turn = 0, 1, 2`), then emits late `tool_calls` on `turn = 3` (`answerLateToolCalls` replies `'No more searching this time.'`) and asks once more on `turn = 4` (or emits a multi-call turn), the loop exits at `:1278` with `{ text: '', finishReason: 'tool-turns-exhausted' }`, failing `voiceOnce`.
  2. **Unknown tool name desyncs `calls` vs `used`:** If a model calls a hallucinated tool name (e.g. `search_memory`), `executor` (`citizenMemoryTool.js:78`) returns `'unknown tool ...'` without incrementing `used`, **but** `openRouterToolLoop` (`cron-desk-writer.js:1261`) increments `calls++` and logs it in `trace`. On the 2nd real `search_my_memory` call (`calls = 3`, `used = 2`), `openRouterToolLoop` turns off `tools` while `executor` never appended `LAST_LINE` (`"That's all you can call up right now."`).
  3. **In-turn partial budget split (`cron-desk-writer.js:1256-1258`):** When `calls = 2` and a model asks for 2 searches in one turn, `tc[0]` gets `LAST_LINE` (`used = 3`) and `tc[1]` gets `'tool budget exhausted — compose from what you have.'` (`:1258`). The trace filter (`pipeline124-wake.patch:143`) cleanly excludes `tc[1]`, though the model receives inconsistent refusal wording in the same turn.
  4. **Top-level CLI parsing at `require('./cron-desk-writer')` (`pipeline124-wake.patch:137`):** Importing `cron-desk-writer.js` pulls in `@anthropic-ai/sdk`, `lib/mags`, `canon-name-check`, `priorArcRequirement`, reads `desk-model-map.json` / `persona-map.json`, and parses `process.argv` (`--seat-file`, `--artifact-tag`, `--model`, `--dry-run`) at load time (`cron-desk-writer.js:57-65, 183-339`). Safe under `citizen-wake.js`'s current flags, but passing `--seat-file` or a non-lowercase `--artifact-tag` would throw on import.
- **Fix:** Increase `turn` headroom (`maxCalls + 4`, or move `openRouterToolLoop` + `callOpenRouterRaw` into a small `lib/` helper with no desk CLI side effects), and have `LAST_LINE` / refusal handling stay uniform when a multi-call turn crosses `maxCalls`.

---

### Finding 5 (`note`) — Untagged `dayMoments` edge case, `loadOwnPageReadback` `skipTypes`, and silent 260-token mid-sentence truncation
- **Evidence:** `output/research-build/2026-12-03-wakes/pipeline124-wake.patch:40, 82-91, 144`; `lib/wakePerception.js:105, 489, 494`; `output/research-build/2026-12-03-wakes/rerun_POP-00041_1.txt:115`; `output/research-build/2026-12-03-wakes/dry_POP-01028_deepseek-deepseek-v4-flash-0731.txt:104`
- **Details:**
  1. **Untagged `when:<part>` log line (`weekLinesFrom:40` vs `dayMomentsFrom:105`):** If a `LifeHistory_Log` row ever carried an empty primary tag (`|when:morning`), `weekLinesFrom:40` emits `Y3C14 — <text>` (no `[tag]`), which `dayMomentsFrom:105` would not match (`endsWith('] ' + text)` only, no `endsWith(' — ' + text)`).
  2. **`loadOwnPageReadback` candidate slots (`wakePerception.js:489`):** Still passes `{ skipTypes: ['show'] }` instead of `['tension', 'show', 'office-position']`, so `tension` and `office-position` docs occupy `PAGE_CANDIDATE_N = 15` slots before `.filter()` at `:494`. (Filings and grades — `kind: 'filed' | 'graded'` — are intentionally kept via `pageLabels.recordLine` at `:495-496`.)
  3. **260-token truncation (`citizen-wake.js:119, 144`):** `voiceOnce` keeps `VOICE_TOKENS = 260`, `temperature: 0.85`, `reasoning: { enabled: false }`. Both `rerun_POP-00041_1.txt:115` and `dry_POP-01028_deepseek-deepseek-v4-flash-0731.txt:104` cut off mid-sentence at 260 tokens; `voiceOnce` does not log `r.finishReason` when `r.text` is non-empty, hiding `length` truncations in live logs.

---

## Brief Attack Checklist (Items 1, 3, 7 Verified Clean)

1. **Containment (`search_my_memory`, brief #1) — Clean:** `executor(popId)` (`lib/citizenMemoryTool.js:74-85`) closes over the woken `popId`; `TOOL` (`:24-28`) exposes only `{ query }`; `pageTagFor` (`lib/citizenPage.js:60-64`) enforces `/^POP-\d+$/i` → `cp-<POPID>`; both `searchPage_` (`:269`) and `recentPage_` (`:310`) scope via `containerTags: [tag]`; `scrubPageResult_` (`:219-230`) scrubs Mags's (`POP-00005`) `NIGHTLY` docs.
2. **Week (`weekLinesFrom`, brief #2) — See Finding 1 & Finding 5(1):** Trailing `[…]` marks (`[rivalry active]`, `[<type> arc]`) and both `Y<y>C<c>` / `C<n>` stamps dedup and collect cleanly; `Advancement` / `Promotion` / `Media` raw bookkeeping and `[CareerState]` cell strings leak in and `slice(-WEEK_CAP)` evicts cell lines first.
3. **Owed pins & `dayMoments` (`shownLifeOf`, brief #3) — Clean:** `shownLifeOf` (`pipeline124-wake.patch:52-60`) retains all `tailBlock` lines (including owed pins from `lifeTailOf` at `citizen-wake.js:330`) with no 5-line slice, so `owedShownSet(mineOwed, c.life, lived)` (`:333`) still finds pinned lines. `dayMoments` runs after `shownLifeOf` in both `citizen-wake.js:355` and `citizenVoice.js:234` and dedups all tagged `c.life` lines.
4. **`lifeLogRows` memo (brief #4) — See Finding 2:** Failed reads are **not** cached (`.catch` clears `lifeLogMemo = null` and rethrows), but successful reads never clear across `citizenVoice.clearRunCache()` / `withReadMemo` boundaries, and `loadLifeArc` still reads `LifeHistory_Log` separately.
5. **Readback (`loadOwnPageReadback`, brief #5) — See Finding 3 & Finding 5(2):** Filings and grades (`kind: 'filed' | 'graded'`) intentionally ride via `pageLabels.recordLine` (`wakePerception.js:495-496`), while `tension`/`show`/`office-position` are filtered (`:494`). `WEEK_PAGE_CAP = 8` puts this Cycle's entries oldest-first ahead of 3 resonance picks from older entries.
6. **Tool loop (`openRouterToolLoop`, brief #6) — See Finding 4 & Finding 5(3):** `temperature: 0.85`, `reasoning: { enabled: false }`, `260`-token cap, and `generateVoice` 5s retry all wire as intended; see Finding 4 for `turn < maxCalls + 2`, wrong-tool counter desync, and top-level `cron-desk-writer.js` require.
7. **Empty-week citizen writes (brief #7) — Clean:** For a citizen with `week.lines = []` (and no page write this Cycle), `c.life`, `c.dayMoments`, `pageMemory`, `citizen-wake-offered.jsonl`, `citizen-wake-owed.jsonl`, `citizen-wake-state.json`, `Reflection_Intake` row shape, and `cp-<POPID>` doc metadata are unchanged (beyond `search_my_memory` being available during generation and two extra lines in `citizen-wake.log`).
