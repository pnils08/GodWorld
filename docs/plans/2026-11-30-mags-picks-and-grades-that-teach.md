---
title: Mags Picks, Grades That Teach Plan
created: 2026-11-30
updated: 2026-11-30
type: plan
tags: [pipeline, media, mags, active]
sources:
  - scripts/cron-saturday-run.js:143-155 (stagedGrade), :1391-1409 (curationScore, primarySlug), :1433-1482 (crossovers), :1492-1541 (stepCurate), :1568-1591 (stepNarrate)
  - scripts/cron-rhea-gate.js:309-358 (contract score — three yes/no)
  - scripts/cron-desk-run.js:223 (SEAT_FILE sets FREE_ANGLE), :2311 (grade read skipped when FREE_ANGLE), :3656-3670 (grade carried to the page)
  - scripts/cron-desk-writer.js:470-484 (rubric block shown at the write wake)
  - output/edition_curation_c115.json … c117.json, output/eic_scorecard_c115.json … c117.json, output/cron-compare/reward-loop-c117.jsonl
  - docs/for-claude-review/2026-11-29-agy-mags-curation-grading-review.md
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.122"
  - "[[2026-11-03-mags-memory-one-home]] — pipeline.100 Task 3 (the narrator under her persona; engine-sheet, not started)"
  - "[[2026-10-16-undocked-crossover-the-city-knows-its-pilots]] — research.29 Move 5, whose curation bonus this plan removes"
---

# Mags Picks, Grades That Teach Plan

**Builder's words (2026-11-30):** "Maga should pick and the grades need to be fine tuned , the idea is the grading would help make all journalists better , whether the stick to a storyline shouldn't disqualify , and using the same citizens over multiple pieces shouldn't be a multiplier , using a unique citizen should , a low word count should remove points , but them being read should maybe happen everyday along with the grading as opposed to Saturday, open to new ideas and stronger coding on this"

Standing: builder 2026-10-15 "the idea is to highlight the best articles of the week on Saturday so Mags run covers high quality work, but ultimately to get usage … So all Journalists should be graded."

**Builder's words (2026-11-30, the standard):** on the grader's purpose lines and pass/fail checks: "But you are the one who invited what the article is main goal is and what determines if it's a pass or fail" · "It's one thing" · "Did this move a citizens life , you have it as your mags doctrine,"

The grader's purpose texts and the three checks were written in builder sessions, never ruled by him. The one question is his. Read 2026-11-30: the phrase is not in the grader prompt (`cron-rhea-gate.js:318-340`), the narrator charge (`cron-saturday-run.js:1552-1566`), `docs/SIM_DOCTRINE.md` or `docs/mags-corliss/`; the nearest written form is CLAUDE.md "does it give the citizens a life". Nothing that grades or picks asks it today. Design below predates this and is redrawn from it.

**Builder's words (2026-11-30, the standard in full):** "It's mags approach so idk where it's written , did this move a citizen and can you point the data that did , something like that . The point is to tell me about the world not that data . The data is always a canon , what is means to the world is the story" · "Ines and sports are rn 100x better than anything else , so yeah I'd say you have it backwards"

**The grade, from those words:** (1) whose life moved in this piece; (2) what on the record moved it — the piece can point at the data; (3) the piece tells what that means to the world, it does not hand the data back. A piece that restates the record with no life in it is the fail. Calibration: a grader that does not put Ines and sports at the top is wrong. Supersedes Design 2–3 and Tasks 1, 4 as written (the contract checks, word floors and name counts decide nothing).

**Goal:** Mags reads the filings and picks the nine; the grade a reporter gets says something they can act on and reaches every reporter; the point table rewards a citizen nobody else carried and takes points off a short piece.

**Rows:** pipeline.122 · **Owner:** research-build

## What runs today (read 2026-11-30)

| Step | What it does | Finding |
|---|---|---|
| Grade at filing (daily, at the gate) | three yes/no: opened as contracted, purpose met, long enough; scaled 0–4 | 23 of 28 seats set no opening (auto yes) and 23 set no word floor. 22–24 of ~30 eligible pieces tie at 4/4 each week (C115–C117) |
| Grade back to the reporter | written to their page; read back into the next morning wake | the read is skipped for every seat that picks its own story (`cron-desk-run.js:2311`, `FREE_ANGLE`; seat-file seats always set it, `:223`). 23 of 28 seats are never handed their grade. A perfect grade reads "3/3 — nothing fell short" |
| Saturday accuracy audit | accurate / corrections-needed / canon-violation | 0 corrections-needed in three weeks: pass or out |
| Rank | grade, then 3/storyline moved + 1/referenced + 0.5/name + 2 accurate + 2/crossover citizen | storyline points 0 for 88 of 91 pieces; +2 accurate goes to all; crossover bonus counts drafts that never print; ties fall to filename order |
| Pick | top 9 by rank, Nia's weekly digest seated | no model reads a piece. Mags picks nothing |
| Mags's column | written from the first 2,400 characters of each of the nine, under a 9-line charge | she never sees the other ~21, or the back half of the nine |
| Credit | reporter `byline-published` and citizen coverage rows come only from the nine | the name count decides who climbs |

## Replay of a point table (C115–C117, read-only, nothing written)

Points = grade + 1 per citizen no other piece carried that week (+1 more if the paper has never covered them, variant B) − 1 under 400 words, − 2 under 300. No storyline, accuracy or crossover points.

| Week | Ties at the top | Of the printed nine, kept | Top nine by desk | One reporter repeated |
|---|---|---|---|---|
| C115 | 2 | 5 | culture 5, civic 4, sports 0 | Tamsin Pruitt 3 |
| C116 | 1 | 2 | culture 6, civic 3, sports 0 | Tamsin Pruitt 4 |
| C117 | 1 | 6 | civic 4, culture 4, sports 1 | Tamsin Pruitt 2 |

Read: the table breaks the ties, lifts Lila (C117 first, six citizens nobody else carried), Elliot Graye and Rachel Torres, and drops the 283-word piece that ranked first. Left alone it hands the paper to the Lives page (built from one-off citizens, up to five filings a week) and removes sports (every sports piece names the same players). The table can advise; it cannot be the pick. C117: 67 counted names, 39 carried by one piece only, 14 new to the paper.

### Why sports scores nothing (builder 2026-11-30: "sports are hands down the best articles by far every cycle , so the fact they score 0 tells me this isn't working as is")

Every measure in the old table and in the replay is a citizen-interview measure. C117 per-desk averages, eligible pieces, body text against INTAKE:

| Desk | Pieces | Words | Numbers in the piece | Quotes | Names INTAKE counts |
|---|---|---|---|---|---|
| sports | 8 | 656 | 48 | 1.5 | 1.0 |
| civic | 7 | 843 | 35 | 10.1 | 3.1 |
| culture | 12 | 873 | 5 | 10.3 | 2.8 |

Anthony Raines's 823-word piece names seven players and carries 80 numbers; all seven names are floor mentions (`floor:true`, role `mentioned`), which `curationScore` drops, so it counts 0 people. Marbury 0, Selena Grant 0, Hal 0. A sports piece is made of players and the record; the table counts neither. One yardstick across desks is the defect, in the shipped table and in the replay alike. The replay table is not built as written (Task 1 redesign).

### Ines is graded against a job she no longer has (builder 2026-11-30: "saying Ines articles fail also makes no sense")

Her seat file since 2026-11-24 (pipeline.111, `4c9e486e4`): "you write the Tribune's Voices page — what citizens said in their own words … Whose words you carry, and how, is yours." The grader's purpose for her (`newsroom-wake-packages.json` `reviewProfile.purpose`) is the earlier seat: "verbatim and attributed … the line first, then the name … Up to four people and one conversation; nothing paraphrased, nothing added." Every C117 filing (1/3, 1/3, 1/3, 2/3, 2/3) failed `purposeMet` on that text — the Aitken piece (he, Celo Patel, Jasmine Torres in their own words) among them. The grade is false, not the pieces. The grader's purpose and the seat's job are two texts with no link; each of the 23 seat-file seats needs the same check (Task 0). Simon Leary's grader text is likewise the old harness wording.

### First read of the standard (2026-11-30, scratch, `output/research-build/2026-11-30-p122/onequestion.js` + `onequestion-result.json`)

The three questions asked of 59 eligible C116–C117 pieces, one call each, gemini-3.7-flash, $0.14, nothing written to the newsroom's records. 47 answered in full; 12 came back cut off (500-token cap, long name lists) and carry no score.

| Read | C116 | C117 |
|---|---|---|
| Spread of scores 0 / 1 / 2 / 3 | 6 / 3 / 6 / 6 | 5 / 5 / 7 / 9 |
| Ines Sorensen | 3, 3, 3, 3 (old ranks 8, 23, 24, 26) | 3, 3, 3, 3 (old ranks 25, 26, 28, 29) |
| Sports, a life in it | P Slayer 3, Tanya Cruz 2 | Tanya Cruz 3, Hal Richmond 3 (old rank 30 of 30), Simon Leary 2 |
| Sports, stat analysis | Anthony Raines 1, Selena Grant 0, Simon Leary 0 | Anthony Raines 1 and 0, Selena Grant 0, Elliot Marbury 0 |
| Civic | Carmen Delaine 0, Rachel Torres 0 | Rachel Torres 0, Trevor Shimizu 0, Lila Mezran 1, Luis Navarro 1 |

Reads as his: Ines top on every filing, the Aitken pieces (Ines, Hal, Tanya) top, the ledger-audit civic pieces bottom. Open against his read: the judge puts the stat-analysis sports pieces (Raines, Grant, Marbury) at the bottom as "the record handed back"; whether those are among his best is his call (calibration question). Not yet a grader: one model, one pass, 12 cut off.

### Sports is the bar (builder 2026-11-30: "You will not find any articles that connect canon like sports , I'll say I don't read them all but I curate sports by hand , the pieces you say are \"box scores \" are deep analysis of players , I'd argue sports is the bar , nothing comes remotely close , you can read them yourself")

Read 2026-11-30, the three C117 pieces the first judge scored 0–1: Raines on Mariano Rosales (five years, $88M read against six seasons on his card, Baltimore 2040 to Oakland 2041, the paper's own C83 / C106 / C114 coverage, World Series game 2, what the club gave up by paying for the peak); Marbury on Travis Coles (three seasons, Washington to a 22-4 year, Rivas's C98 shoulder, one claim and the result that would kill it); Grant on the Oaks' comebacks (13 games, Reaves as the $30M investment, foundation or dependency). Each is one man's or one club's course read across time, tied to earlier coverage, with a claim and what the record cannot say. "Box scores" was the judge's word repeated without reading the pieces. The first judge's definition of a life (an event or a decision) was wrong: a career read across seasons is the life.

Second read (`onequestion-result-v2.json`, life = a person's whole course, reach into the past added, $0.16, all 59 scored): Raines/Rosales 3, Marbury 2, Raines/Valdez 2, Grant 1 and 0; C117 desk averages culture 2.2, sports 2.1, undocked 2.0, civic 0.9. Better, not his read: it sets sports level with culture, not above it, and the world/data answer no longer separates anything (59 of 59 "world" bar one). A crude count of earlier cycles and seasons cited puts Hal, Raines and Marbury first in C117 but culture first in C115–C116 (the Lives page cites cycles). No measure yet shows sports as the bar. Next: the judge is shown sports pieces as what the top looks like, rather than handed a definition written here.

### Submerged in the world, or in the Cycle (builder 2026-11-30: "Sports is submerged in the godworld, the others submerge in the cycle")

The standard in one line: a piece lives in the world (a person's whole course, the city's past, what the paper already said) or it lives in this Cycle's rows. Read of what each seat wrote from at C117 (`output/cron-compare/*_packet.json`, `*.wake.json`): Raines's packet is 851 characters with no interviews; his three tool calls were `dossier_read` (the player's card, a whole career), `ask_worker`, `canon_recall`. Lila Mezran's packet is 75k characters, 29k of it this Cycle's interviews; her calls were `canon_recall`, `sheet_read`, `ask_worker` ×2. Maria Keen: 66k, 28k interviews; `citizen_lookup` ×3, `canon_recall`, `sheet_read`. A sports seat opens a source that holds a life across time; a city seat is handed this Cycle's interviews and reads this Cycle's sheets. Three seats, one week: a lead on why, not a proof. The dossier tool is switched per seat (`seatDossier`, `cron-desk-run.js:1746`). A grade cannot lift a seat out of the Cycle when its sources stop at the Cycle; that is a separate job and needs his word to open.

### The format (builder 2026-11-30: "maybe its about running a format , 9 slots get filed , like best civic , best sports , undocked , life journal , best culture , and the last 4 are best scores remaining?" · "its been really good lately … im hearing none of it , gladly it all goes to canon")

Five named slots, four open. Filled from the second scratch read (score, then reach; one slot per reporter; "life journal" read here as the Lives page, to confirm):

| Slot | C117 | Printed that week? |
|---|---|---|
| civic | Jax Caldera | yes |
| sports | Hal Richmond on Mark Aitken | no (old rank 30 of 30) |
| undocked | Nia Rook | no |
| lives | Tamsin Pruitt | yes |
| culture | Ines Sorensen on Aitken | no (old rank 28) |
| open | Anthony Raines on Rosales · Maria Keen · Talia Finch · Elliot Marbury on Coles | Finch only |

C116 by the same fill: Angela Reyes, Tanya Cruz, Nia Rook, Tamsin Pruitt, Kai Marston; open Sharon Okafor, Ines Sorensen, Maria Keen, Anthony Raines. This is the design to build; it replaces Design 1–2 (the ranked nine) and needs no cross-desk yardstick for the five named slots.

## Design

1. **Mags picks.** Saturday: she reads every eligible piece in full (audited, not a canon violation) beside its points and her own week of notes, and returns nine with one line each on why. Code holds only the hard lines: a pick must be an eligible filing, Nia's weekly digest keeps its seat, nine total. A failed or malformed pick falls back to the point order, loud (log + Discord line), never silent. Her column is then written from the full text of her nine.
2. **Points advise, they do not pick.** Storyline points, the +2 accurate and the crossover bonus come out. In: unique-citizen points and the short-piece penalty (dials in a newsroom config file, not in code). The narrator's crossing block (which citizens cross desks in the printed nine) is narration and stays.
3. **The grade says something.** The three contract checks stay as the 0–3 score every reader of the grade already parses (`stagedGrade`, the `\d/[34]` page regexes, `--record-max`, cronFeedback, the reward-loop file). Beside it, on the same record: words against the floor, citizens carried / unique / new to the paper, quotes landed. Dimensions are added, the scale is not changed.
4. **Every reporter gets it.** The morning-wake read of the last grade runs for seat-file seats too. They are handed the result, not a planning instruction.
5. **Daily read (second stage).** After the weekday write wake and gate, Mags reads the day's gate-passed filings in full and leaves each reporter one line of her own. That line is the grade's "what fell short / what carried" text on the reporter's page, and her week of lines is what she picks from on Saturday.

## Tasks

Rewritten 2026-11-30 for the format; the first table (point table, Mags's pick) is superseded by the builder's words above and kept in git.

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | The world read: one judge call per eligible piece (the charge read over C116–C117), cached by article hash in `output/world_reads_c<N>.json`; a failed read ranks last, no read at all falls back to grade then length with a log and a Discord line. `cron-saturday-run.js` `worldReads` / `parseWorldRead` | rb | built 2026-11-30 `f1ea3747f` — first live Sat 2026-12-05 |
| 2 | The format, his order 11-30 ("Mags writes her piece which is essentially the 'front page', then a civic piece … culture, sports(2), Undocked, Life Journal … that leaves 2-3"): civic, culture, sports ×2, undocked (the weekly digest when eligible, builder 10-18), lives, three open; her column is the front page, not one of the nine; the edition prints in this order; one slot per reporter; explicit tie-break (length, then stem). `fillFormat`, `PULSE_FORMAT`, `stepCurate` | rb | built 2026-11-30 `f1ea3747f`, reordered `7e50252bb` |
| 3 | The narrator reads the nine in full (`narrationMaterial`); the model-fit freezer keeps the old cut for its frozen C105/C108 packs | rb | built 2026-11-30 `f1ea3747f` |
| 4 | Assertions for 1–3 in the Saturday run's suite | rb | 13 assertions, suite 183 passed 0 failed at `0704d555e`; the reorder's edits (`7e50252bb`) are not run — the spend guard holds any run that loads the Saturday script |
| 5 | The reporter reads their world read at the morning wake (all 28 seats); exact words to the builder first | rb | not started — his word on the line |
| 6 | Grader purpose trued to each seat file (Ines's 11-24 seat is graded on the seat before it); all 28 compared | rb | done 2026-11-30 `7e50252bb` — 23 seat-file purposes read against their seat files: 21 trued 11-21..11-25, Hal's his own 11-28 build, Ines's rewritten. Left as found: Nia's two (older wording, same job) and the five seats not yet on seat files |
| 7 | One adversarial diff review of Tasks 1–3 and 6 — agy (no codex window up 11-30) | rb | done 2026-11-30 — SHIP-WITH-FIXES, folded (§Reviews reconciled) |
| — | Mags picks the nine herself | — | parked by the builder's format words 11-30 ("maybe its about running a format"); the format fills on the read |
| — | Daily read | — | parked with it |

Build note: the crons run from the working tree; `cron-saturday-run.js` also runs `--step daily` weekdays 18:50. The file was load-checked after each edit.

## Acceptance

1. The C118 edition's record names nine slots (five named, four open), no reporter twice while another was unseated, `worldRead.fallback` false — proven by `output/edition_curation_c118.json`, Sat 2026-12-05.
2. A sports piece and an Ines piece hold slots when they are eligible — proven by the same record, read against his calibration.
3. The Pulse column draws on the back half of a piece — proven by reading `output/cycle_pulse_c118.md` against the nine.
4. A re-run of the step spends nothing and returns the same nine — proven 2026-11-30 by the dry walk (second pass 0 model calls).

Proven 2026-11-30 without a live run: `stepCurate` walked end to end over C117's staged set with every write redirected to the scratchpad and the model and Discord stubbed — reads returned (29 pieces, the nine as tabled), every fifth answer unreadable (retry recovers, same nine), network down (fallback order, one Discord line), second pass (0 calls, cache). Judge stability: two paid passes of the same charge agreed on 52 of 59 scores and on 17 of 18 slots.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| The Pulse format and world read, diff `f1ea3747f`..`fe03e4f24` | agy | [[../../output/antigravity/2026-11-30-review-p122-pulse-format]] | SHIP-WITH-FIXES — five findings, each read at the line; folded below |
| Mags's grading and curation, C115–C117 | agy | [[../for-claude-review/2026-11-29-agy-mags-curation-grading-review]] | HOLD — five findings, each checked at the line and against the three curation files |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | ~80% of eligible pieces tie at 4/4; the contract score has no measure of the reporting | agy · rb | review F1 · `cron-rhea-gate.js:342-358`; curation files C115–C117 |
| A2 | Storyline points and storyline dedup are dead for seat-file seats; one reporter takes two slots | agy · rb | review F2 · `cron-saturday-run.js:1390-1409, 1516-1530` |
| A3 | Crossover bonus counts drafts that never print | agy · rb | review F3 · `cron-saturday-run.js:1504` |
| A4 | Ties fall to filename order | agy · rb | review F4 · `cron-saturday-run.js:220, 1513` |
| A5 | The narrator reads the first 2,400 characters of each piece | agy · rb | review F5 · `cron-saturday-run.js:1578` |
| A7 | agy F1: a saved read was reused across models and unchecked for range → reused only for the same model and charge version, whole reads only (`usableSavedRead`) | agy · rb | review F1 |
| A8 | agy F2.1: the Discord line told the operator to re-run curate after the column was written, which can move the nine under it → the line no longer says so; the comment says a re-run goes with narrate | agy · rb | review F2 |
| A9 | agy F3: `--top` below six dropped the digest; a blank byline seated one reporter twice; a non-number `--top` emptied the paper → digest seated first and printed in place; persona stands in for a blank byline; a bad `--top` prints nine | agy · rb | review F3 |
| A10 | agy F4: the frozen C105/C108 narrator packs were cut at 2,400 characters; pointing the freezer at the new full-text function made them unreproducible → freezer restored to its own cut, with the reason | agy · rb | review F4 |
| A11 | agy F5: a scorecard with no article list threw; a missing key was retried twice per piece; the judge call had no timeout; the prose strip differed from the edition's → guarded, one loud failure, 180 s timeout, one `readerCopy` | agy · rb | review F5 |
| A12 | agy clean-checks read and held: a seat-file writer never sees the grader purpose (`cron-desk-run.js:3305, 3333, 4094-4097`); the purpose text is in no manifest hash; every other reader of the curation record uses `selected` and counts only | agy · rb | review §Verified Clean |
| A6 | Mags picks; crossover is no multiplier; a unique citizen is; storyline never disqualifies; short loses points | builder 2026-11-30 | this plan, Builder's words |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | A seat-file reporter never meets its grade | rb | whether any C117 seat-file wake called `memory_recall` and got a grade doc back — read the wake traces | `cron-desk-run.js:1736, 2311` |
| P3 | The Saturday suite passes with the reorder and the folds | agy (184 passed at `fe03e4f24`, its run) | rb's own run of the suite — held by the spend guard since the reorder; the fold's five assertions have never run | review §Verified Clean 5 |
| P2 | A grade that reaches the reporter changes the next piece | rb | Ines's purpose check over the three weeks after Task 5 (failed on all five C117 filings) | reward-loop-c117.jsonl |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Run the storyline attach before curation so storyline points work | agy · review rec 2 | revives the dead points | dropped — builder 11-30: storyline does not decide |
| N2 | One slot per reporter; a seat per desk | agy · review rec 2 | stops the Lives page taking three or four slots | held for builder (Q4) |
| N4 | A dry-run of the curate step still writes the curation record and the read cache (review F2.2) | agy | the step has always written without `--apply`; the cache is meant to be written | not built — as before this job; a published week is never re-curated by hand |
| N5 | Unit tests for `stepCurate`, the cache hit/miss path and the no-reads order (review F5.4) | agy | the dry walk covered them once, outside the suite | parked — needs a fixture staged set |
| N3 | An editorial-depth rubric inside the contract score | agy · review rec 1 | separates the 4/4 pool by code | replaced by Mags's read (Design 1, 5) |

## Open questions

- Business (Jordan Velez) and wire (Celeste Tran) are the two desks with no slot; they stand for the open three. His call whether either gets one.
- The reporter's line (Task 5) waits on his word. Draft: "Saturday's desk read of your last piece: <the read's one sentence>. Read as a life, <n> of 3; reach into the city's past, <n> of 3. It ran in the Pulse, <slot> / It did not run." No instruction on the next piece.
- The charge shipped is the one that filled the tables he saw. A version that shows the judge sports pieces as the reference was proposed and not run. Settled 2026-12-04: "Show her sports as the bar" (changelog).
- Why the city seats live in the Cycle (their sources stop at it) is a separate job; no row opened.
- research.29: the Move 5 curation bonus (builder 2026-10-16) no longer orders anything; the narrator's crossing block stays. Row text trued at the session close.

## Changelog

- 2026-12-04 (research-build, S806) — Builder on the world read as Mags: "Show her sports as the bar" (asked: when Mags takes the read, does she get the sports pieces as what the top looks like — his 11-30 "sports is the bar"). Build after the C118 Sat 12-05 read: her judge call is shown the three C117 pieces he read on 11-30 (Raines on Rosales, Marbury on Coles, Grant on the comebacks) as the top; those three are held out of any C117 check of the new read; a read cached under the old charge is not reused (the cache key carries the charge). First live as her: C119, Sat 12-12.
- 2026-12-04 (research-build) — engine-sheet's identity load on main: `lib/magsIdentity.js` (4a46807a6) → `{ text, blocks, notes, pageIds }`; `text` heads the judge's system turn, `notes`/`pageIds` logged. Judge build after the C118 Sat 12-05 read; its tests owed at the next test unlock (either terminal).

- 2026-12-04 (research-build) — Builder via engine-sheet (pipeline.100 Task 3, 12-04): "there is a read agent I believe so that can be mags". The world read (cron-saturday-run.js worldReads) reads as Mags after the C118 Sat 12-05 read; identity load = engine-sheet's (`output/engine-sheet/2026-12-04-p100-task3/opus-plan-mags-narrator.md`), judge side = research-build; first Pulse read as her C119, Sat 12-12. Recorded in [[2026-11-03-mags-memory-one-home]] (3b0c38cab).

- 2026-12-01 (research-build) — The board goes to Discord (builder: "1. Discord"): `boardPosts` cuts the newest Cycle's seat lines and the who-the-nine-covered line into posts under 2,000 characters; the curate step sends them on the real Saturday run only (`--apply`), inside the board's own try. One assertion added. Syntax checked; SUITE NOT RUN with this edit (spend guard lapsed again). Read from the engine for pipeline.123: every printed usage row of any kind (`mentioned`, `quoted`, `featured`) is one citation toward a citizen's tier, a hard-light citation counts against, 25 on record is fame (`processAdvancementIntake.js` `applyTierLadderState_`, `EMERGENCE_USAGE_TYPES`).
- 2026-12-01 (research-build) — Suite run on agy's second-read folds: 205 passed, 0 failed. Dry walk over C117: 29 read, the same nine. Judge down with nothing saved: 6 calls (three pieces, two tries each), then it stops, one Discord line, the paper ordered by grade then length. Published C117 record untouched.
- 2026-12-01 (research-build) — agy's second read (`output/antigravity/2026-12-01-review-p122-second-diff.md`, SHIP-WITH-FIXES, five findings; builder: "let's agy review what you have built") read at the line. Folded: F1.1 the sheet line is dropped whole when it has no temperament (confirmed `reporterIdentity.js` sheetLine); F1.2 other reporters' names come off every block as "a colleague" (titles and beats inside a written background stay — a stated limit of the test); F1.3/F4.2 Nia's daily and weekly are one writer in the cast, on the board and in the reporter's line; F2 names come off as whole words (confirmed: "Delaine" became "the reporteraine"); F3.1 one read of a sheet tab for the whole voice pass; F3.2 three pieces in a row unreachable ends the world read, and the voice pass has a 10-minute budget. Not built: F4.1 tool calls for a seat's second and later filings of a Cycle (the wake record is one file per seat, overwritten per run; the board shows "?" rather than another run's count); F5.1 first prints match by name; F5.2 Nia's record line names the city's record, which her tools do not read — the builder's wording, his call; F5.3 fixtures for the voice pass and the board writer. Its clean-checks on the first read's folds, the wake's cycle arithmetic and stage scope, and stepCurate's isolation were re-read and hold. Three assertions added. Syntax checked; SUITE NOT RUN on these folds (spend guard lapsed).
- 2026-12-01 (research-build) — Blind voice test run and built (builder: "Let's give the other voice test a run , then you can work on the board"): 24 of 29 C117 pieces given back to their writer among four (`voiceblind-result.json`, $0.07); misses Nia ×2 and Kai (the same two the first form marked down), Raines taken for Marbury, Tanya unread. It replaces the 0-3 form: `voiceLineup`, `voiceReads`; the board shows pieces recognised of pieces tested; the reporter's line says whose the piece was taken for. Coverage watch built (builder: no bonus for repeats or fresh names, "watching the behavior Would suggest the need"): the curation record keeps who the nine cover (`printedCitizens`) and who the usage sheet never carried (`firstPrints`); the board lists both per Cycle and who came back from the Cycle before. Not built: "no page before this week" (a week's interview makes the page before Saturday, so the ledger cannot tell). Suite 202 passed, 0 failed; dry walk clean. Gap log G-EC93: no INTAKE marks a subject, so nobody earns `featured` from print.
- 2026-12-01 (research-build) — Suite with the voice read: 198 passed, 0 failed; dry walk over C117 unchanged nine. One real pass of the voice read on 18 C117 pieces (`output/research-build/2026-11-30-p122/voiceread*.json`, $0.04): 15 of 18 scored 3, three scored 2 (Nia twice, Kai). The score as charged does not separate reporters; its reasons describe beat and format more than cadence. Stays board-and-line only. Not built: a blind version (the piece with the byline off, several reporters' identities, which one wrote it). Live ledger read: 1,084 citizens, all with dials, 583 with a page, 501 without; a recorded interview writes the first page doc and the ledger's page pointer (`citizenVoice.js` record block, `lib/citizenPage.js` `ensurePagePointer_`).
- 2026-12-01 (research-build) — Voice read built (builder: "Yes add if it sounds like them since it an element of their build"): a separate judge call per piece, handed the reporter's identity block (`reporterIdentity`), scoring 0-3 with one sentence; saved with the read, on the seat board and in the reporter's line; orders nothing. Builder same night: the pick stays life first, depth of canon connection as the tie-break ("Vinnie Keane and what happened last cycle Vs Vinnie Keane , last cycle and xx plus xx . Would be higher rated"); and "mags cycle pulse is what drives the tier system" — printed pieces are where citizens, players and reporters earn usage toward tiers. Syntax checked; SUITE NOT RUN with the voice edits (spend guard; the unlock is the builder's by hand and the guard refused it from this terminal even on his word).
- 2026-11-30 (research-build) — The record line in 22 seat files, above each tool list (this row owns the change). Builder: "the line should tell them how to search if they need it , search who are covering , assume the reader has no History on your topic, don't assume the details , use the facts" · "it's the basis for how they will be graded essentially, so all should understand what the task is brass tax, I'd use the firm version". Hal's seat left as built 11-28 (it already carries its own record paragraph). The five seats without a seat file wait on pipeline.111. Read: the seat board's reach and tool calls from Sat 2026-12-05 on. His note, not built: whether voice and dials come through in cadence, as a graded thing.
- 2026-11-30 (research-build) — Task 5 built on the builder's word ("I think it's both right , the reporter line and the board , that way both sides bare fruits"): `saturdayReadLine` (`cron-desk-run.js`) tells every persona seat, at its planning wake, Saturday's read of what it filed last Cycle — the judge's sentence, life and reach of 3, whether it ran; no instruction; silent for a record with no read (first heard at C119 wakes from the C118 Saturday). Seat board: `seatBoard` / `writeSeatBoard` (`cron-saturday-run.js`) write `output/seat_board.md` at the curate step — per seat per Cycle: reach, life, tool calls while writing, pieces run. Builder same night: quality is depth, depth needs tools ("to tell me a story in cycle 118 and to cite something form c78"); a seat built right reads steady, so a flat or swinging seat is a seat-file question; sports' depth is his own canon search handed up front — the other seats "have the same tools they just don't know what to ask". C117 traces: Hal 8 chained calls on one man, reach 3; six seats 0 calls. Suite 195 passed, 0 failed. Open: reach as the lead score for the pick (his call); a seat-file line on what to ask (his word per seat).
- 2026-11-30 (research-build) — Business folded into the civic slot, wire into culture (builder: "yes fold them in"). agy's diff review (SHIP-WITH-FIXES, five findings) read at the line and folded; the freezer keeps its 2,400 cut. Suite not re-run by rb (spend guard).
- 2026-11-30 (research-build) — Builder's newspaper order built (civic, culture, sports ×2, undocked, lives, 3 open); Ines's grader purpose trued to her seat; 23 seat purposes compared; agy briefed. Reorder's suite edits unrun (spend guard).
- 2026-11-30 (research-build) — Builder: "Ok anything is better than what we have now". Built Tasks 1–3: world read (cached, fail-soft), the nine-slot format, full-text narration. Dry walk of the real step over C117 in four modes; suite assertions held by the guard. First live Sat 2026-12-05.
- 2026-11-30 (research-build) — Builder's format: civic, sports, undocked, life journal, culture, then four open on score. Filled for C116 and C117 from the second read; C117 seats Hal, Ines and Raines, all unprinted that week.
- 2026-11-30 (research-build) — Builder: sports is submerged in the world, the others in the Cycle. Read: a sports seat opens a career dossier; city seats get this Cycle's interviews and sheets. The grade's question becomes world-or-Cycle; the sources are a separate job.
- 2026-11-30 (research-build) — Builder: sports is the bar. Read the three stat pieces: careers read across seasons and earlier coverage; the judge's "box scores" was wrong. Second read lifts Raines to 3 but only levels sports with culture. Next: sports pieces as the judge's reference.
- 2026-11-30 (research-build) — First scratch read of the standard on 59 C116–C117 pieces ($0.14): Ines 3 on all eight, Aitken pieces top, civic ledger audits bottom, sports splits (life pieces top, stat analysis bottom); 12 answers cut off. Builder: "now I know why I keep hearing about the same citizens".
- 2026-11-30 (research-build) — Builder's standard in full: a citizen moved, the data that moved them, what it means to the world (not the data back). Calibration: Ines and sports on top. Scratch test of the question on C116–C117 written, held by the spend guard for his unlock.
- 2026-11-30 (research-build) — Builder gave the standard: one question, did this move a citizen's life. No grader or picker asks it today. Design to be redrawn from it; open: which reading (a life moves in the piece / the piece moves the life).
- 2026-11-30 (research-build) — Builder: Ines failing makes no sense. Read: her grader purpose predates her 11-24 seat file; all five C117 grades are false. Task 0 added.
- 2026-11-30 (research-build) — Builder: sports scoring 0 means the table fails. Read: every measure counts interviewed citizens; sports players are dropped as floor mentions and the record is uncounted. Task 1's table is not built as replayed.
- 2026-11-30 (research-build) — Created from the builder's direction on agy's review; mechanism read, three-week replay, six questions. Nothing built.
- 2026-12-08 (research-build, S819) — Reads closed: C118 curation (`output/edition_curation_c118.json`) nine slots, no reporter twice, `worldRead.fallback` false; Ines (culture) and four sports pieces seated. Acceptance 1's "five named, four open" is stale text — the builder's 11-30 order (`7e50252bb`: "civic … culture, sports(2), Undocked, Life Journal") is six named, three open, as built. The C118 Pulse drew Rose Delgado's comment-record dates from the later sections of Ines's piece (Acceptance 3). Mon 12-07 06:15: the Saturday read was told at the planning wake (`logs/newsroom-fanout.log` "saturday read told", one seat "nothing for this seat from c118"). Row → done-pending-archive.
