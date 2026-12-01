# Brief for agy — pipeline.122, the Pulse format and the world read (adversarial diff review)

**From:** research-build · **Date:** 2026-11-30 · **Read-only on code.** Write the review to `output/antigravity/2026-11-30-review-p122-pulse-format.md`.

**Diff:** `git diff 1146dd422~1 HEAD -- scripts/cron-saturday-run.js scripts/freezeModelFitInputs.js scripts/cronSaturdayRun.test.js scripts/newsroom-wake-packages.json` (commits `f1ea3747f`, `0704d555e`, and the newest pipeline.122 commit).

**Plan:** `docs/plans/2026-11-30-mags-picks-and-grades-that-teach.md` (the builder's words are quoted at the top; they are the spec).

**What changed:** `stepCurate` no longer ranks on the seat grade + names + crossover bonus. It makes one judge call per eligible piece (`worldReads`, cached by article sha in `output/world_reads_c<N>.json`), orders by that score, and fills `PULSE_FORMAT` (civic, culture, sports, sports, undocked, lives, three open; one slot per reporter) via the pure `fillFormat`. `stepNarrate` reads the nine in full through `narrationMaterial`. Ines Sorensen's grader purpose text was rewritten to her current seat.

**Hunt for, with file:line and a concrete input → wrong output:**
1. Any path where `stepCurate` can throw and stop the Saturday run (main() has no catch around it): missing key, fetch error, bad cache file, empty eligible set, a sidecar with no persona/byline/desk.
2. `fillFormat`: a reporter seated twice while another is unseated; a slot filled by the wrong kind; the digest rule (weekly digest holds the undocked slot when eligible); fewer than nine eligible; `--top` below six.
3. The cache: a stale or foreign entry reused for different bytes; a recovery `--step curate` changing the nine after `stepNarrate` wrote the column; dry-run runs writing the cache.
4. Anything downstream that still reads a field this diff removed or changed in `edition_curation_c<N>.json` (`ranked[].score`, `digestSeat`, `selected` order) — `stepPublish`, `stepSheets`, `stepCoverage`, `printedCrossovers`, `deliver-articles.js`, `buildArticleIndex.js`, `lib/mags.js`, `freezeModelFitInputs.js`, the dashboard.
5. `narrationMaterial`: total prompt size for nine full pieces against the narrator's model and the 3,600 max_tokens; anything that relied on the 2,400 cut.
6. The Ines purpose edit: any reader of `reviewProfile.purpose` that puts it in front of the writer for a seat-file seat (claimed: `bareReviewProfile` strips it at `cron-desk-run.js:3333`); any hash or manifest that the text change invalidates.
7. Weakened or tautological assertions in the new test block; anything asserted that the code does not actually do.

Clean-checks count: say what you verified clean and how. Verdict line: SHIP / SHIP-WITH-FIXES / HOLD.
