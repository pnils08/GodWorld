# Adversarial review — `workerWake`: unreadable records said as unreadable (`2026-12-01`)

**Target:** `output/engine-sheet/2026-12-01-workerwake-unreadable.diff` (`scripts/workerWake.js`, `scripts/workerWake.test.js`)  
**Brief:** `docs/for-claude-review/2026-12-01-es-brief-agy-workerwake-unreadable.md`  
**Verdict: SHIP-WITH-FIXES**

Static read-only review (no tests or scripts executed, per brief). The ENOENT judgments are right against every writer, zero new throws escape into live wakes or `ask_worker`, readable-file behavior is preserved, and all existing and new tests trace cleanly. Two small defects remain in `readJsonl` and `readFault`, plus one unused observability field in `runWorkerDatawake`.

---

## Findings

### Finding 1 — `readJsonl` silently returns `[]` when a non-empty file has zero parseable JSON lines (corrupt/truncated file)
- **Pointer:** `scripts/workerWake.js:46-54` (diff lines 21–27)
- **Input:** `output/simulation_ledger_snapshot.jsonl` or `output/cron-civic/moves/moves_c115.jsonl` is overwritten with truncated or non-JSON bytes (e.g., `"{bad"` or an HTML error page — non-empty text, 0 valid JSON lines).
- **What breaks:** `fs.readFileSync` succeeds, every non-empty line hits `catch (e) { /* a torn line is skipped */ }`, and `readJsonl` returns `[]` with no throw. `neighborhoodRead` (`:752-757`) then tells the worker `Residents on the city's ledger who live there (0):\nnone`, and `loadMoves` (`:77-92`) tells the police chief `- nothing on record` and `balanced (default)` — the exact silent-empty failure this diff aims to close. (By contrast, `lastReport` and `CLERK-01` use `JSON.parse` on whole files and DO report truncated files as unreadable.)
- **Fix:** Track whether any non-empty line was seen; if `text.trim()` is non-empty and `out.length === 0`, throw `new Error('the file is damaged')`. (Tolerating a single torn trailing line beside valid rows, as tested at `workerWake.test.js:557`, still passes.)

### Finding 2 — `readFault(e)` leaks raw V8 `SyntaxError` jargon into the worker prompt on corrupt JSON
- **Pointer:** `scripts/workerWake.js:44` (diff line 18), called from `CLERK-01` (`:552`, diff line 124) and `lastReport` (`:622`, diff line 158)
- **Input:** A truncated JSON file in `output/cron-civic/datawake/` (`{"template":"worker/2","cyc`) or `output/civic-voice/` (`{"cycle":116,"spea`), as in new tests 4 and 5.
- **What breaks:** `JSON.parse` throws a `SyntaxError` with no `e.code`, so `readFault(e)` falls through to `String(e.message)` and hands the worker raw parser text such as `Unterminated string in JSON at position 28 (line 1 column 29)` or `Expected ',' or '}' after property value in JSON at position 18`. That contradicts the comment at diff line 17 (*"in plain words and without the server's paths: what the worker is handed is saved word for word"*). Similarly, `e.code` fallthrough emits POSIX errno names (`read error EISDIR`, `read error EIO`) rather than plain words, though no server path or calendar date leaks.
- **Fix:** Handle `e instanceof SyntaxError` in `readFault` (e.g., `'the file could not be read'`) so raw V8 parser positions never enter a worker's prompt.

### Finding 3 — `buildWake`'s new `unreadable` return field is never logged or saved by `runWorkerDatawake`
- **Pointer:** `scripts/workerWake.js:675` (diff line 185); `scripts/cron-civic-run.js:3780-3835`
- **Input:** A live worker wake runs when a move file or prior datawake record is unreadable.
- **What breaks:** Nothing crashes, and the worker sees the inline note in `w.user`, but `runWorkerDatawake` only logs/saves `w.memory.failed` (`cron-civic-run.js:3833-3834`) and ignores `w.unreadable`. The operator log and `datawake/<dir>_<date>.json` record carry no machine-readable marker that `decisions` or `lastReport` had unreadable files.
- **Fix:** Log and record `w.unreadable` in `runWorkerDatawake` (when non-empty), matching `w.memory.failed`.

---

## Verification checklist (brief items 1–6)

1. **Every changed read & ENOENT judgment (brief item 1):**
   - `readPrev` (`missingIsNone: true`): **verified right** against `scripts/dumpBeatTabs.js:166-183` (`publishGeneration` creates an empty `prev/` on first publish and copies live files into `prev/` on each advance).
   - `loadMoves` (`ENOENT` on `output/cron-civic/moves/` folder = none yet; any listed file failing = unreadable): **verified right** against `scripts/cron-civic-run.js:3225` (`appendMoveLedger`) and `scripts/civicActionSession.js:57` (`appendSession`), which create the folder on first write.
   - `lastReport` (`ENOENT` on `output/cron-civic/datawake/` folder = none yet; any listed file failing = unreadable): **verified right** against `scripts/cron-civic-run.js:3965` (`fs.mkdirSync(DATAWAKE_DIR, { recursive: true })`).
   - `ledgerSnapshot` (`ENOENT` throws): **verified right** against `scripts/dumpLedger.js:33-45` (rewritten whole every Cycle).
   - `CLERK-01` (`ENOENT` on `output/civic-voice/` = unavailable): **verified right** (`output/civic-voice/` is tracked in git).
   - `CHIEF-POLICE` fill (patrol column `'could not be read'`, previous Cycle note): **verified** — avoids falling back to `'balanced (default)'` when `movesUnread.length > 0`, and preserves the readable `Citywide by Cycle` table with notes underneath.
2. **Escaping throws (brief item 2):**
   - Verified every non-test caller of `workerWake`: `scripts/cron-civic-run.js` (`runWorkerDatawake:3780`, `--dry-run:3930`, `voiceIdentity:1802`), `scripts/workerAsk.js:59`, `scripts/gridiron.js:245`, `scripts/cron-work-wake.js:318, 421`, and `toolExecutor:865`.
   - `buildWake` passes `unreadable.decisions` / `unreadable.lastReport` into `pastDecisions` / `lastReport`; `CHIEF-POLICE` passes `movesUnread` and wraps `readPrev` in `try/catch`; `CLERK-01` wraps `readdirSync` and `JSON.parse(readFileSync)` in `try/catch`; `neighborhoodRead` wraps `ledgerSnapshot` in `try/catch`. No non-test script calls `loadMoves`, `pastDecisions`, `lastReport`, or `ledgerSnapshot` directly. **Zero new throws escape into any live wake or `ask_worker` call.**
3. **Readable files unchanged (brief item 3):**
   - When all files are readable (or legitimately absent on `missingIsNone` / missing folder), `decisions`, `last`, `w.user`, `w.records`, `neighborhoodRead`, and `w.last.date` (used by `--dry-run:3933`) are byte-identical. Only the additive `unreadable: { decisions: [], lastReport: [] }` key is added to `buildWake`'s return object.
4. **Worker-facing text (brief item 4):**
   - No server paths and no calendar dates leak (confirmed in `lastReport:158` comment and test 4's `!/2026-/` check). Only the `SyntaxError` / `EISDIR` wording noted in Finding 2 needs smoothing. (Minor grammar note: if two newer datawake files are unreadable, `buildWake:181` prints singular `"a later weekly record"` with two semicoloned reasons.)
5. **The five new tests & existing tests (brief item 5):**
   - All five new tests (`workerWake.test.js:543-640`, diff lines 224–321) trace cleanly against the new code and use `EISDIR` (`unreadableAt`) / truncated JSON / missing paths as claimed. (Coverage note: Test 4 does not exercise an unreadable `datawake/` folder path, only a corrupt file inside it.)
   - Traced all existing tests in `scripts/workerWake.test.js:1-541` (`pastDecisions`, `buildWake` chief/asked/stale, `neighborhood_read`, `lastReport`, `end_turn`): **none are broken** by this diff.
6. **Left as is (brief item 6):**
   - Directive file read (`workerWake.js:105-109`): **agree** — the worker's own answer still stands without falsely claiming nothing on record.
   - Temperament (`workerWake.js:136`): **agree** — pure compute over `c.cur`, not a file read.
   - Sites already saying unavailable (`neighborhoodRead:738-750`, `sheetRead:793`, `memoryRecall:800, 806`): **agree**.
   - Memory section (`gatherMemory:153-163` + `buildWake:670`): **note asymmetry** — `memory.failed` is logged/saved on `rec.memory`, whereas `buildWake:670` does not tell the worker in `system` that memory was unreadable (unlike `memoryRecall:800`). Acceptable to keep out of scope for this diff, worth tracking.
