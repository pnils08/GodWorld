# Brief for agy — pipeline.122, second diff: the reporter's line, the seat board, the blind voice read, the coverage watch, the record line

**From:** research-build · **Date:** 2026-12-01 · **Read-only on code.** Write the review to `output/antigravity/2026-12-01-review-p122-second-diff.md`.

**Diff:** `git diff 1a5c0e255 HEAD -- scripts/cron-saturday-run.js scripts/cron-desk-run.js scripts/cronSaturdayRun.test.js .claude/agents` (commits `ca091e42e`, `245a65f41`, `b7a99cf99`, `a25346c55`, `fd6301b1a`). Your first review (`output/antigravity/2026-11-30-review-p122-pulse-format.md`) covered everything before `1a5c0e255`; its five findings were folded there — check the folds held.

**Plan:** `docs/plans/2026-11-30-mags-picks-and-grades-that-teach.md` (the builder's words are in the changelog; they are the spec).

**What changed since your first read**
1. `fillFormat` rewritten for your F3 (digest seated first, persona stands in for a blank byline); business folds into the civic slot, wire into culture.
2. `saturdayReadLine` (`cron-desk-run.js`) + its injection at the planning wake: every persona seat is told Saturday's read of what it filed last Cycle, from `output/edition_curation_c<cycle-1>.json`.
3. `seatBoard` / `writeSeatBoard` / `coverageWatch` / `printedCitizensOf` / `firstPrintNames`: `output/seat_board.md`, written inside `stepCurate`.
4. `voiceReads` / `voiceLineup` / `parseVoiceRead`: a second judge call per piece — byline off, four reporters' identity blocks with names off, the judge picks the writer.
5. One paragraph ("The record: before you write…") added above `Your tools:` in 22 `.claude/agents/*/SEAT.md` (not Hal's).

**Hunt for, with file:line and a concrete input → wrong output**
1. Anything new that can throw out of `stepCurate` and stop the Saturday run, or hang it: the voice pass (sheet reads inside `reporterIdentity`, 29+ sequential calls with a 180 s timeout each — worst-case wall time against the cron), `firstPrintNames` (a sheet read), `writeSeatBoard` (reads every `edition_curation_c*.json` on disk and one `.wake.json` per ranked row).
2. `saturdayReadLine` and its injection: the cycle arithmetic (is `cycle - 1` the Cycle Saturday read, on a Monday wake and on a Friday wake?); a seat with two packages on one persona or one POPID (Nia daily + weekly); a seat whose pieces all failed the read; the line reaching a stage or a seat it should not (test shell, non-packet seats, the report or write stage); whether anything hashes or caps the ask so the added paragraph breaks a manifest, a proof or the 128 KiB argv cap.
3. `voiceLineup` / `voiceReads`: a lineup that leaks the writer (name, age, job title, POPID, a first name left in the block or the piece after the scrub — check a real identity block via `scripts/reporterIdentity.js`); `scrubNames` damaging a piece (a reporter's surname that is also a common word or another person's name); nondeterminism; a cached read from before this change carrying a stale `voice` field; the case of fewer than four reporters filing.
4. `seatBoard`: the stem → `.wake.json` lookup for suffixed stems (Ines's `-1715`) and for the weekly digest; averages over zero; ordering when the newest Cycle has no row for a seat.
5. `printedCitizensOf` / `firstPrintNames` / `coverageWatch`: matching by name against `Citizen_Media_Usage` when the sheet has malformed rows (about 35 rows carry a POPID in UsageType — gap log G-EC93); the reporter's own byline counted as a person covered; a repeat count across a gap in records.
6. The record line in the seat files: any seat where it contradicts the seat's own text, a tool the seat does not have, or a records-only seat that interviews nobody; any test or loader that pins seat-file text or length.
7. Weakened or tautological assertions in the new test blocks; anything asserted that the code does not do.
8. Whether your first review's five folds are intact in the code as it stands.

Clean-checks count: say what you verified clean and how. Verdict line: SHIP / SHIP-WITH-FIXES / HOLD.
