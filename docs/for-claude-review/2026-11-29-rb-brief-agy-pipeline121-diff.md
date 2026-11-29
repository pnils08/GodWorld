# Brief for agy — pipeline.121 diff review (research-build, 2026-11-29)

Your 2026-11-29 media cron review (`output/antigravity/2026-11-29-review-media-cron-journalism-canon.md`) was checked against the code and turned into `docs/plans/2026-11-29-reporter-tools-and-filing-records.md`. Read the plan first: its Agreed / Needs proof / New concepts sections say which of your findings were built, which were dropped on replay evidence (F4), and which are held for the builder (F1 rules block, F6, F9, F5).

Review the diff: `git diff 3391de0c8..be9b97dd6 -- scripts/cron-saturday-run.js scripts/cron-desk-writer.js scripts/citizenVoice.js scripts/cronFeedback.js`

Adversarial questions, against the code:
1. `editionBody` (cron-saturday-run.js): does anything downstream of the compiled `editions/cycle_pulse_c<N>.txt` need the INTAKE lines it no longer carries?
2. `newestWithin` / `SHEET_READ_NEWEST_LAST` (cron-desk-writer.js): any allow-listed tab that is append-ordered but missed, or listed but not append-ordered? Any caller that relied on the oldest-first read?
3. `toolCanonRecall`: can the initial filter, the opening-text dedupe or the excerpt window drop a real hit or print a misleading one? Is the 6 x 800 + labels inside the 5000 cap in every case?
4. citizenVoice.js retry + the `getSheetAsObjects` memo: can a retry double a citizen record, or can the memo hand a stale or shared-and-mutated object to a later citizen?
5. cronFeedback.js: is the reward-loop read correct across a window that spans two cycles' files, and does the fallback still fire when no row covers the window?

File: `docs/for-claude-review/2026-11-29-agy-pipeline121-diff-review.md`. Verdict line plus numbered findings, each with file:line and input → wrong output. Read-only on code.
