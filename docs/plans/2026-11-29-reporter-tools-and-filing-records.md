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

**Builder's words (2026-11-29, Carmen review):** "1. your rec, it reporting i paid for. 2 - open them, 3 - give her them all and the workers, 4 - approved, 5 - live interview, its more entertaining that way, lets work" — tasks 7–11. Also: the C118 feed rows are fine (a staging sheet is his to make); Ines's gate stays off, unresolved; the shared quote is fine.

**Builder's words (2026-11-29):** "yes I would start to take these now and once we get these fixed we can complete the final seats after these fixes"

**Goal:** the six code defects agy found and research-build confirmed are fixed in the newsroom cron scripts, each proven on the C117 case that exposed it; the last four seats follow as their own job.

**Rows:** pipeline.121 · **Owner:** research-build

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Compiled edition carries prose only: `cron-saturday-run.js` edition body joins `readerCopy(e.text)`; per-article metadata still built from the whole text. Verified by assembling C117's body to the scratchpad (no publish replay) and by `cronSaturdayRun.test.js`. Forward-only: C117's published copies stay | rb | built `f1da19c0f`; proven by code read + test (edition body drops INTAKE/CLAIM/self-score, keeps bylines and separators) |
| 2 | `toolSheetRead` with no `match` returns the header plus the newest rows on append-ordered tabs, note says which rows; check the tab allow-list first. Test: Hal's C117 `Oakland_Sports_Feed` call returns C117 rows, not C30 | rb | built `f1da19c0f` + fold; replayed live: whole-feed read returns the newest rows, a `match: Aitken` read now keeps the C117 signing (it was cut) |
| 3 | `toolCanonRecall`: an initial + surname query requires the initial on the matched name ("T. Jerome" never matches Jerome Lindqvist); duplicate copies of one piece take one slot; the hit text reaches the quote (longer slice or window round the match, within the result cap). Test: Selena's and Hal's C117 traces | rb | built `c671f5a8b` + fold; replayed live: "T. Jerome" a stated miss, "Measure A Bond" still answers (initial needs its period); Hal's Aitken hit runs past the old cut but holds no quote of Aitken's; title-level duplicates not proven |
| 4 | INTAKE names: find why Rachel's quoted officials stage as `mentioned` and Hal's Aitken piece stages with no NAMES (the matcher reads as if it should pass — prove the cause before changing it). Any added name resolves against the ledger by name, never a model-supplied ID | rb | dropped (replayed: Rachel's piece predates the 11-25 matcher fix and passes today; Hal's and Selena's sidecars carry the ledger floor's names, which is what Saturday and Citizen_Media_Usage read) |
| 5 | W2 Sheets 429: retry the Sheets read with backoff, not the quote pass (a re-run interview writes a citizen's record twice). Test: injected 429 | rb | built `ce05177b9`; proven by code read only; worst case adds 75 s a read inside the 600 s quote-pass timeout |
| 6 | `cronFeedback.js` counts every graded run of the week (reads `reward-loop-c{N}.jsonl`), so a seat that fails four days shows four. Test: `cronFeedback.test.js` + C117 file | rb | built `0c7d4aa39` + fold; run on C117: 38 graded runs, Ines 4 of 4 listed with their grade line; test: four runs of one seat count four, fails on the pre-fix code |
| 7 | A list inside a reported piece reaches canon: Saturday's brief check no longer drops `fact-list` (W3 has logged it as a note since pipeline.62); a staged piece kept out is written to `kept-out-c<N>.json` and listed in the feedback | rb | built; C115–C117 replay: Carmen, Jordan, Luis, Marbury all load; tests (Saturday, feedback) |
| 8 | Seat sheets the seat files name open to seat runs: City_Treasury (newest-first), Simulation_Ledger / Household_Ledger / LifeHistory_Log by match only, OriginGame column never handed over | rb | built; replayed live; writer test |
| 9 | Carmen's packet carries every office (the shared 8-fact cap left 5 of 12); her seat file names all 16 askable workers and memory_recall | rb | built; civic slice test |
| 10 | Packet talk "in/from/on/per/by the Packet" caught (capital P, a following name excluded) | rb | built; contamination test; only Carmen C117 among staged C117/C118 pieces matches |
| 11 | A seat reporter's question to an official in her pool is a live interview (the office statement still rides as the record) | rb | built; replayed on Carmen's C117 angle: Webb, Okoro, Carter asked with her three questions; wake-package test |
| 12 | The pieces kept out reach canon: Marbury C115, Luis C116, Jordan C117, Carmen C117 posted once to bay-tribune with the sweep's own doc (articleDoc; one-off script in the session scratchpad). Their reporters' pages already held the filing and the grade (W3) | rb | done 2026-11-29: four 200s, Carmen's piece read back first on its query; no other piece kept out C113–C117 |
| 13 | Carmen's bug types across the media and worker crons: kept-out (none left C113–C117); tabs promised but refused (Carmen, Luis, Tamsin, Ines — task 8; workers: none, 17 jobs checked); office questions dropped (Luis, Rachel — task 11 covers them); packet talk in print (Luis C117 "evidenced in the packet", Maria C116 "the Packet doesn't" — check widened); shared caps (economic hooks: own then money, 6 — held, see changelog) | rb | built; contamination test |
| 14 | Lists cut in row/file order, not ranked (probe: every slice builder on C117, 45 cuts, six of this kind): Rachel's leaders (own beat first, cap 20: the three OARI leads and fire command back); Angela's district staff (each school and role takes a turn: 15 of 26 roles, was 12) and students (school lines first); Farrah's week (desk by desk: sports, Nia and Celeste back; lore drafts out; a bold first line read as a headline); Trevor's riders (disruption, crew, then one hood at a time); Jordan's hooks (own up to 4, money up to 2, an empty share goes to the other) | rb | built; replayed on C117; tests (economic, beat slices) |
| 15 | agy's remaining-crons review (builder 2026-11-29: "agree on all you points to complete these all, go on fixes and remove the duplicate"): Nia's weekly W1 record; Ines's Sunday filings ride Monday's daily; a stale draft set aside before each write; Tamsin's unfiled days released; compaction walks each file once and finishes stranded cycles into part archives; pre-Saturday sweep reads the angle (pass = no gap, no packet = W2 first), hyphen desks, status every run; daily news drops superseded drafts, detects signals before the strip, fingerprints exchanges, retries a refused audio create, a recovered show keeps its Cycle and format; delivery counts only what Discord took, 48 h look-back, hyphen desks, suffixed flags, temp dir removed; Rhea's leak scan reads the W3 state and the draft's desk; the scan reads past ***; Drive sweep re-ingests half-written and edited files, --limit forms, 60 s timeout; Central dates in the evening crons; lore cursor holds on an empty write; Gridiron sends resume at the failed part, give up after 3; UNDOCKED health window 6 h, fetch timeout; mission brief uses the sim year; digest keeps a seat's newest; fanout survives a pulse-less slice; flight --minutes forms; Moltbook tracks its newest 20 posts | rb | built; guards paused by the builder 2026-11-29: 18 suites pass (health-check test moved to the 6 h window), Nia weekly W1 replay 11 facts (was a crash), W3 leak packet re-scan of 68 staged + 6 flagged (staged unchanged; Jordan C117 flagged → clean), sweep dry run (Noah's pass out, P Slayer queued for W2 first), Drive sweep dry run (125 present, list carries driveModified), Ines Sundays C113–C115 posted to canon |

## Acceptance

1. C118's compiled edition has no `## INTAKE` / `CLAIM:` lines — proven at the Saturday fire, Sat 2026-12-05.
2. Each fix has a test from its C117 case — tasks 1, 2, 3, 6 done (2 and 6 shown failing on the pre-fix code); task 5 has no citizenVoice suite to hold one, code read stands.
3. Monday's write wake (Mon 2026-11-30) runs clean on the changed writer — read the fanout log and two tooltraces.
4. Reads owed: Ines Sun 2026-11-29 12:15 write (draft set aside, no repeat) and 12:45 delivery (the five lore pieces post once); compaction Sun 2026-11-29 22:30 (C100 archived, C103–C112 part archives, no FAILED); daily Mon 2026-11-30 18:50 (today's Ines Sunday piece rides as a C117 late filing); Nia weekly Sat 2026-12-05 08:15–10:15 (W1–W3 on her seat file).

## Reviews reconciled

| Review | Pointer | Disposition |
|---|---|---|
| agy media cron review | `output/antigravity/2026-11-29-review-media-cron-journalism-canon.md` | Confirmed against code 2026-11-29; F2, F3, F4, F7, F8 taken as tasks; F1 rules block, F6, F9 and F5 held (below) |
| agy Carmen review (HOLD) | `output/antigravity/2026-11-29-review-carmen-delaine.md` | Checked against code; F1–F5 built as tasks 7–11 on the builder's rulings; F3 found wider (Luis, Tamsin, Ines) |
| agy tasks 7-15 diff review (HOLD, 6) | `docs/archive/for-claude-review/2026-11-29-agy-pipeline121-tasks7-15-review.md` | All six checked against the code and fixed, one commit each (see changelog 04:3x); none wrong. No second review (house limit) |
| agy diff review (HOLD) | `docs/archive/for-claude-review/2026-11-29-agy-pipeline121-diff-review.md` | All six checked against code and the live sheets; #1–#5 fixed, #6 anchor fixed, #6 header-divergent dedupe held |

### Agreed

- F2 canon_recall initials / duplicates / clipping → task 3 (review §F2).
- F3 sheet_read oldest rows → task 2 (§F3). canon_search ranking ledger rows first: held to task 3's read of the trace.
- F4 INTAKE names → task 4, cause to be proven (§F4).
- F7 feedback undercount → task 6 (§F7.3). reward-loop file unread: true; task 6 gives it its reader.
- F8 edition INTAKE → task 1; W2 429 → task 5 (§F8). Byte-identical Tamsin pair: Saturday already dedups; not built.

- Diff review #1 Faith_Ledger and Care_Justice_Census are per-cycle (live: C78 and C110 at the top) → added to the newest-first list. #2 a failed judge's `{error}` row counted as a grade → skipped. #3 six hits plus labels ran past the 5000 cap → excerpt 760. #4 lower-case and double initials. #5 window day taken in Central time. #6 the excerpt anchors on the rarest term the piece carries.

### Needs proof

- F4 cause: the six-word matcher should pass Montez's quote (shared run of 15+ words); the staged list may come from a later re-render or a packet without the quote at write time.

### New concepts

- Diff review #6: two copies of one piece whose openings differ still take two slots — held; a title-level key would merge distinct pieces that share an edition title (three C100 Aitken hits).

- F1 lean rules block in the seat prompt — held, rejected: the builder removed scripted rules from seats (2026-11-22 seat packet; 2026-11-28 Hal "It's a journalist not your puppet"). Leaks are the gate's to catch. Tools stay offered; zero calls is the reporter's choice.
- F6 Ines: seat file vs grading purpose, and `gate: off` staging failed grades — held for the builder's ruling.
- F9 one reporter's interview quote run by three pieces in one edition — held for the builder's ruling. Headline sameness — craft, not built.
- F5 the four seats with no seat file (Tanya, Simon, Selena, Marbury) — next job after this one, on the builder's word above. agy's note that Marbury lacks tools is wrong: he has writerTools.

## Changelog

- 2026-11-29 04:3x (overnight tick) — agy's tasks 7-15 review folded: #1 an official interviewed live kept 'mentioned' because their office statement overwrote the live quote in the INTAKE check — each name keeps all its quotes; #2 Rachel's and Trevor's W1 packets cut at 12 people (no peopleCap; OARI residents and the six lived riders lost) — cap set to the list's size, to 30; #3 own-row match read EventText/Neighborhood on LifeHistory_Log and split married names — now the person's own ID/Name/First+Last columns, Household_Ledger by POPID; #4 late-filing key preflight, kept-out record rewritten only on change; #5 Farrah's week takes suffixed filings and headline-less pieces; #6 the daily show's flagged pattern anchored on the folder. Owed for the builder: the writer, Saturday, beat-slice and daily-news suites and a replay of #1 on a live-interviewed official (first live: Carmen's next wake after the fire).

- 2026-11-29 — Advisor fold before close: the sheet tool's own description now names the seat tabs (it listed only the old twelve); on the people tabs a name match finds the person's own row (First and Last sit in separate cells, so "Mark Aitken" never matched POP-00003) and keeps it ahead of rows that only mention them. Checked: W2 hands the interviews and the office statements together (3044), so a live interview does not drop the statement; the set-aside draft has no earlier reader (pipeline.114's rewrite is reverted); every file in fc50cfbb6 carries its change; C103–C112 leftovers are in their archives (crash leftovers, part archive right), C100 is a first archive. Unproven: Nia's weekly W2/W3 on her seat file (first live Sat 2026-12-05); a Drive re-ingest of an edited file replacing rather than appending (the store's upsert on a customId is the repo's standing assumption, not shown here). Known: kept-out-c116/c117 list Maria C116 and Carmen, Luis C117 under the widened packet-talk check — all three are in canon. Late filings (Ines's Sundays, the backfills) reach canon without the EIC audit or a usage credit.

- 2026-11-29 — Correction: task 15's commit fc50cfbb6 claimed Nia's weekly fix, but that edit had been refused by the spend guard with the replay in the same command; applied now with a test. Proven under the paused guards; Ines's Sunday pieces C113, C114, C115 posted (200s); C116 and C117 had none staged after their publish.

- 2026-11-29 — Task 15 built. Tamsin's duplicate: only one copy is in canon — the Saturday C117 sweep retracted the weekday id (GET 0019 404, 0018 200); nothing to delete. Held: uniqueDest's -HHMM stays UTC (a mixed suffix order across the change); Gridiron's question key stays Cycle+Notes (a new key re-asks every answered row); the daily show does not re-render for an undelivered ops report; a Drive file edited to fewer parts leaves its old tail chunks; the sweep still re-writes a flagged seat (Rhea gates the retry).

- 2026-11-29 — Builder "go" on the size-limit fixes. Correction to the report given him: Angela's cut was not a whole school — the district is one business (Oakland City Schools, 32 staff); the cut kept the first 15 rows. Probe script in the session scratchpad (cap_probe.js), read-only.

- 2026-11-29 — Builder: "yes add them to canon ... check these bug types carmen had on the rest of the media and worker crons". Four kept-out pieces posted; the sweep check found none other. Packet-talk check widened for two more staged leaks. Held: business-desk's hooks list (seat hooks first, money hooks after, one cap of 6) can starve the money hooks — not seen starving at C117; Citizen_Media_Usage credit for the four backfilled pieces was not written (a past cycle's sheet step re-runs the whole cycle).

- 2026-11-29 — Tasks 7–11 built on the builder's rulings (Carmen review). The four pieces dropped C115–C117 stay out of canon unless the builder asks for a backfill; the daily ingest covers the current cycle only.

- 2026-11-29 — agy diff review (HOLD, 6 findings) folded: five fixed, one part held; tests added for the failed-judge row, the lower-case initial and "A. J.". Writer and feedback suites pass. No re-review: review count is one.

- 2026-11-29 — Tests added on the builder's test unlock: writer suite (newest feed rows, match keeps the newest, entity tab from the top, T. Jerome, one slot per stored piece, Measure A Bond, excerpt at the quote), Saturday suite (edition body), feedback suite (four runs count four). All three suites pass; writer and feedback blocks fail on the pre-fix code.

- 2026-11-29 — Advisor fold: match reads keep their newest row (newestWithin); initials need the period; excerpts start on a word; feedback lines keep `graded: n/m` and say graded runs. Leo Valdez absent from the ledger, so task 4's drop stands. First live read: Ines 09:15 and 12:15 today.

- 2026-11-29 — Task 6: the feedback report counts the reward loop's per-run rows when present (wake files otherwise). C117: 25 to 38 graded; Ines 4 of 4 shown. All six tasks closed or dropped; acceptance reads owed Mon 11-30 and Sat 12-05.

- 2026-11-29 — Task 5: citizenVoice's read-once wrapper (11-25) now retries a quota-refused read at 25 s and 50 s, and the per-citizen Simulation_Ledger object read is read once and retried too. No quota error in any fanout since 11-25.

- 2026-11-29 — Task 3: initial must fit the printed name, one slot per stored piece, 800-char excerpt opening just before the query term. Replayed on the live archive. Task 4 dropped on replay evidence; held: a profile's subject credited `mentioned` (Hal's Aitken), a role call.

- 2026-11-29 — Task 1: edition body built by `editionBody()` through `readerCopy`. Task 2: `Oakland_Sports_Feed` and `Transit_Metrics` read newest rows first within the 6000-char budget. Both code-read; tests and replays wait on the guards.

- 2026-11-29 — Plan opened on the builder's go; agy review confirmed against code; advisor pass folded (forward-only edition fix, prove task 4's cause, retry the read not the pass).
- 2026-12-08 (research-build, S819) — Reads closed: Acceptance 1 met — `editions/cycle_pulse_c118.txt` holds 0 `## INTAKE` and 0 `CLAIM:` lines. Ines Sun 11-29 18:15 write: the earlier draft set aside (`logs/ines-weekend.log`), gate off for her seat, no repeat. Lore delivery: 7 lore pieces in `output/article-delivery-state.json`, each once. Compaction: 0 FAILED in every run from 11-29 on (the three FAILED lines, missing baylight-authority packets c110–c112, are the 11-15 / 11-22 runs). Not verifiable from the record: the Mon 11-30 daily's Ines Sunday piece as a C117 late filing (the delivery log carries no timestamps) — left unverified, C118 published whole since. Row → done-pending-archive.
