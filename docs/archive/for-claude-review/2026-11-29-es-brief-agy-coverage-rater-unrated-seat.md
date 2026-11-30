# agy brief — coverage rater: a seat with no domain is left unrated (engine-sheet, 2026-11-29)

**Read-only. Write only `output/antigravity/2026-11-29-review-coverage-rater-unrated-seat.md`.**

Commit `16d94e18e` — `scripts/rateEditionCoverage.js`, one file.

What happened: Saturday 2026-11-28, `cron-saturday-run.js` step 4b ran the rater on `editions/cycle_pulse_c117.txt`. It exited 2 on `Farrah Del Rio -> OPINION` (`scripts/persona-map.json`, seated 11-24 at `548fc13b2`) before reading an article, so no desk got a C117 row on `Edition_Coverage_Ratings`. C118 pre-flight caught it ("coverage missing for C117").

What changed:
- A roster reporter whose `beatDomain` is no `DOMAIN_TRACKER_COLUMNS` entry and has no alias goes on `unratedReporters`; the run prints `UNRATED SEAT(S)` and goes on (was `process.exit(2)`).
- In the article loop, a piece with no section match whose byline is on that list is counted `unrated`, named, and skipped (`continue`) — never filed under COMMUNITY or another desk.
- The "0 resolved" gate counts `default + unrated` against `articles.length`.

Applied after the commit, on the builder's word ("land them"): 5 rows for C117 written to live and read back (SPORTS 4, COMMUNITY -1, SAFETY -4, EDUCATION -2, CIVIC -1, Processed FALSE). The C118 fire reads them.

Attack:
1. Any path where an unrated reporter's piece still gets a rating or a row — a section-header edition (section resolves first), a shared byline, the substring match in `unratedBeatFor_` (a roster name that is a substring of another reporter's byline; a piece that quotes "As Farrah Del Rio reported" — does `art.reporter` ever carry body text?).
2. The `continue`: anything after the domain block in the loop that every article must reach (counters, `ArticleCount`, the dedupe / append guard, a per-reporter tally the sheet write reads).
3. The gate: an edition where every piece is unrated or default now exits 2 — correct? An edition with one rated piece and eight unrated writes one row: is that a signal the engine should take (`phase02-world-state/applyEditionCoverageEffects.js`)?
4. The five C117 rows against the edition: does each rating match what the rater's own rules give for those nine pieces (the first piece is headed `THE WEEK'S REPORTING` — is that Tanya Cruz's article or Mags' narration being rated as SPORTS r5)? COMMUNITY reads rating -1 with tone `positive` — is the tone / rating pair coherent by the code, and what does the engine do with it?
5. Who else reads `persona-map.json` `beatDomain` and would still stop or misfile on `OPINION` (`cron-desk-run.js`, `preSaturdayCoverageSweep.js`, the grader, any slice builder)?
6. A second Saturday run for C117 (or a re-run of 4b): does the rater dedupe, or append five more rows?

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
