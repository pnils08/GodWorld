---
title: Reporter Tools and Filing Records Plan
created: 2026-11-29
updated: 2026-11-29
type: plan
tags: [pipeline, newsroom, active]
sources:
  - output/antigravity/2026-11-29-review-media-cron-journalism-canon.md (agy, commit c5b79f157)
  - scripts/cron-desk-writer.js, scripts/cron-saturday-run.js, scripts/cron-desk-run.js, scripts/cronFeedback.js
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.121"
---

# Reporter Tools and Filing Records Plan

**Builder's words (2026-11-29):** "yes I would start to take these now and once we get these fixed we can complete the final seats after these fixes"

**Goal:** the six code defects agy found and research-build confirmed are fixed in the newsroom cron scripts, each proven on the C117 case that exposed it; the last four seats follow as their own job.

**Rows:** pipeline.121 · **Owner:** research-build

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Compiled edition carries prose only: `cron-saturday-run.js` edition body joins `readerCopy(e.text)`; per-article metadata still built from the whole text. Verified by assembling C117's body to the scratchpad (no publish replay) and by `cronSaturdayRun.test.js`. Forward-only: C117's published copies stay | rb | done (code-read; test held on the test guard) |
| 2 | `toolSheetRead` with no `match` returns the header plus the newest rows on append-ordered tabs, note says which rows; check the tab allow-list first. Test: Hal's C117 `Oakland_Sports_Feed` call returns C117 rows, not C30 | rb | done (code-read; replay held on the spend guard) |
| 3 | `toolCanonRecall`: an initial + surname query requires the initial on the matched name ("T. Jerome" never matches Jerome Lindqvist); duplicate copies of one piece take one slot; the hit text reaches the quote (longer slice or window round the match, within the result cap). Test: Selena's and Hal's C117 traces | rb | done (replayed live: "T. Jerome" is a stated miss; Aitken hits open at the query) |
| 4 | INTAKE names: find why Rachel's quoted officials stage as `mentioned` and Hal's Aitken piece stages with no NAMES (the matcher reads as if it should pass — prove the cause before changing it). Any added name resolves against the ledger by name, never a model-supplied ID | rb | dropped (replayed: Rachel's piece predates the 11-25 matcher fix and passes today; Hal's and Selena's sidecars carry the ledger floor's names, which is what Saturday and Citizen_Media_Usage read) |
| 5 | W2 Sheets 429: retry the Sheets read with backoff, not the quote pass (a re-run interview writes a citizen's record twice). Test: injected 429 | rb | done (code-read; the 11-25 read-once fix already stopped the repeat, none since) |
| 6 | `cronFeedback.js` counts every graded run of the week (reads `reward-loop-c{N}.jsonl`), so a seat that fails four days shows four. Test: `cronFeedback.test.js` + C117 file | rb | done (run on C117: 38 graded, Ines four shortfalls each listed; suite held on the guard) |

## Acceptance

1. C118's compiled edition has no `## INTAKE` / `CLAIM:` lines — proven at the Saturday fire, Sat 2026-12-05.
2. Each of tasks 2–6 has a test written from its C117 case that failed before the fix and passes after.
3. Monday's write wake (Mon 2026-11-30) runs clean on the changed writer — read the fanout log and two tooltraces.

## Reviews reconciled

| Review | Pointer | Disposition |
|---|---|---|
| agy media cron review | `output/antigravity/2026-11-29-review-media-cron-journalism-canon.md` | Confirmed against code 2026-11-29; F2, F3, F4, F7, F8 taken as tasks; F1 rules block, F6, F9 and F5 held (below) |

### Agreed

- F2 canon_recall initials / duplicates / clipping → task 3 (review §F2).
- F3 sheet_read oldest rows → task 2 (§F3). canon_search ranking ledger rows first: held to task 3's read of the trace.
- F4 INTAKE names → task 4, cause to be proven (§F4).
- F7 feedback undercount → task 6 (§F7.3). reward-loop file unread: true; task 6 gives it its reader.
- F8 edition INTAKE → task 1; W2 429 → task 5 (§F8). Byte-identical Tamsin pair: Saturday already dedups; not built.

### Needs proof

- F4 cause: the six-word matcher should pass Montez's quote (shared run of 15+ words); the staged list may come from a later re-render or a packet without the quote at write time.

### New concepts

- F1 lean rules block in the seat prompt — held, rejected: the builder removed scripted rules from seats (2026-11-22 seat packet; 2026-11-28 Hal "It's a journalist not your puppet"). Leaks are the gate's to catch. Tools stay offered; zero calls is the reporter's choice.
- F6 Ines: seat file vs grading purpose, and `gate: off` staging failed grades — held for the builder's ruling.
- F9 one reporter's interview quote run by three pieces in one edition — held for the builder's ruling. Headline sameness — craft, not built.
- F5 the four seats with no seat file (Tanya, Simon, Selena, Marbury) — next job after this one, on the builder's word above. agy's note that Marbury lacks tools is wrong: he has writerTools.

## Changelog

- 2026-11-29 — Task 6: the feedback report counts the reward loop's per-run rows when present (wake files otherwise). C117: 25 to 38 graded; Ines 4 of 4 shown. All six tasks closed or dropped; acceptance reads owed Mon 11-30 and Sat 12-05.

- 2026-11-29 — Task 5: citizenVoice's read-once wrapper (11-25) now retries a quota-refused read at 25 s and 50 s, and the per-citizen Simulation_Ledger object read is read once and retried too. No quota error in any fanout since 11-25.

- 2026-11-29 — Task 3: initial must fit the printed name, one slot per stored piece, 800-char excerpt opening just before the query term. Replayed on the live archive. Task 4 dropped on replay evidence; held: a profile's subject credited `mentioned` (Hal's Aitken), a role call.

- 2026-11-29 — Task 1: edition body built by `editionBody()` through `readerCopy`. Task 2: `Oakland_Sports_Feed` and `Transit_Metrics` read newest rows first within the 6000-char budget. Both code-read; tests and replays wait on the guards.

- 2026-11-29 — Plan opened on the builder's go; agy review confirmed against code; advisor pass folded (forward-only edition fix, prove task 4's cause, retry the read not the pass).
