# agy brief — workerWake: an unreadable record said as unreadable (pipeline.110 Task 11, build rule 5; engine-sheet, 2026-12-01)

**Read-only. Write only `output/antigravity/2026-12-01-review-workerwake-unreadable.md`.** No scripts that write, no model calls, no test runs (a spend guard refuses them; they are owed to the builder's unlock).

Diff (uncommitted, working tree): `output/engine-sheet/2026-12-01-workerwake-unreadable.diff` — `scripts/workerWake.js` and `scripts/workerWake.test.js`. The fault it fixes is your finding 5.1 in `output/antigravity/2026-12-01-review-council-seat-reads.md`: `readJsonl` turned any read failure into `[]`, so a worker was told "Residents … (0): none" / "- nothing on record" / the patrol default when a record could not be read. The rule: an unreadable record is said as unreadable, never as empty; a file that has never been written (its writer makes it on first write) is a true "none yet".

Attack:
1. **Every changed read** — `readJsonl` (now throws unless `missingIsNone`), `loadMoves(root, unread)`, `pastDecisions(…, unread)`, `readPrev` (missingIsNone), the police chief's fill (patrol column "could not be read", previous Cycle note), `ledgerSnapshot` / `neighborhoodRead` (missing = unreadable), CLERK-01's statement files, `lastReport(…, unread)`, `buildWake`'s new notes and `unreadable` return. For each ENOENT judgment, check who writes the file and when (`dumpBeatTabs.js publishGeneration`, `dumpLedger.js`, `appendMoveLedger`, `civicActionSession.appendSession`, `runWorkerDatawake`) — is "missing = none yet" or "missing = unreadable" right.
2. **Any new throw that escapes** into a live wake and fails it where it used to run: every caller of the changed functions, in `workerWake.js`, `workerAsk.js`, `gridiron.js`, `cron-civic-run.js` (`runWorkerDatawake`, `runDatawake` dry-run, `voiceIdentity`), `cron-work-wake.js`, `toolExecutor`. Name any path where one unreadable file now kills a whole wake (or a reporter's `ask_worker`) instead of being said.
3. **Readable files unchanged** — any behavior change for a file that reads fine (output text, return shapes, `decisions` array, `last` object, dry-run's `w.last.date`).
4. **What the worker is now handed** — the new lines in plain words? Any server path, calendar date, or build word leaking into what is saved word for word?
5. **The five new tests** — do they test what they claim (EISDIR as the failure), and would they pass against this code? Any existing test the change breaks (read the existing assertions on "nothing on record", `lastReport`, `neighborhoodRead`, the chief's patrol column)?
6. **Left as is** (the directive file read, temperament, the memory section, sites already saying unavailable) — agree or not, with the line.

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
