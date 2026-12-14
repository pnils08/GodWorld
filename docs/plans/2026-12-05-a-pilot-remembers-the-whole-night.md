---
title: A Pilot Remembers The Whole Night Plan
created: 2026-12-05
updated: 2026-12-05
type: plan
tags: [pipeline, undocked, citizen-memory, draft]
sources:
  - output/production_log_run_cycle_c118_gaps.md G-EC103 (the shared show reader cuts the night short)
  - docs/plans/2026-12-04-nia-covers-undocked-whole.md §Task 3 read (R3, R4, R5), §Reviews reconciled (agy F1, F6)
  - scripts/undockedShowRecord.js (the shared reader), scripts/undockedEpisodeAdapter.js:297-307 (deriveCombat)
  - output/spacemolt-show/staged/archive/*.json (106 nights, read 2026-12-05)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.132"
  - "[[2026-12-04-nia-covers-undocked-whole]] — pipeline.127; nightLogRecord, the log-as-record ruling"
---

# A Pilot Remembers The Whole Night Plan

**Builder's words (2026-12-05):** "map that shared reader job and suggest a build" (row pipeline.132: "A pilot remembers the whole night: the shared show reader cuts the log at 300, reads the first entry as the last, says fights with no outcome"). Standing rulings this plan builds on: "Give her the log as record" (2026-12-04, pipeline.127 — the pilot's log is the record of the night; a pilot is quoted only from an interview); pipeline.129 Task 4, "No, leave it out" (2026-12-05 — the client's "[Session Handoff]" plan note is not a log entry for the night).

**Goal:** the night a pilot carries (their page, their wakes, their interviews) holds the whole log they wrote that night, in the order they wrote it, and says the fights the game recorded with how they ended.

**Rows:** pipeline.132 · **Owner:** engine-sheet

## Faults, named by content (the brief's letters and the gap log's letters differ)

| Fault | At the line | Measured on the 106 nights on disk (2026-12-05) |
|---|---|---|
| **Cut log** — `captainsLog` cuts the kept text at `LOG_CAP` 300 | `undockedShowRecord.js:17`, `:159` | 56 nights have a log the reader quotes; **21 of 56 are cut** (C118: 3 of 7). Trevor Henderson's Wednesday (C118, archive `…12-03T02-30-32`) is one 482-char entry; the page and the wake stop at "my pulse laser only reaches…", before the drone and the lesson |
| **First entry read as the last** — `captainsLog` takes `own[own.length-1]` and calls it the sign-off; the archive lists `captains_log.entries` newest first | `:152-158`; order rule already in `nightLogRecord` `:171-177` | 46 nights have more than one entry: **all 46 strictly newest first** (no ties, no missing `created_at`). **10 nights** keep more than one entry after the handoff filter (C103 2, C104 3, C116 1, C117 1, C118 3); on all 10 the reader quotes the first-written entry. Trevor's Saturday (C118, `…12-06T02-30-26`) is quoted as "Undocked from Collective Resort Ridgecrest, bound for Hatysa…", his opening plan, not the night |
| **Route arrows lost** — the cleaner strips every `>` | `:158` (pipeline.127's cleaner keeps a mid-line `>`, `:183-186`, agy F6) | Trevor's Sunday page reads "jumped Sol Alpha Centauri Tau Ceti…" |
| **Fights with no outcome** — `nightClauses` says "got into N fights" and adds "(k won, d lost)" only when kills or deaths > 0 | `:120-122` | 7 nights have combat events, and **kills = deaths = 0 on all 7**, so the outcome branch has never fired. The cause is upstream: `deriveCombat` tests `event_type` before `summary` (`undockedEpisodeAdapter.js:301`), and `combat.battle_ended` matches none of `/death…/`, `/kill|victory|win/`, so every battle counts as `other`. `events` counts every combat-category entry: of the 27 entries, **17 are sensor sweeps** ("No anomalies detected"), 7 are battles, and 3 are one customs stop (inspection, hold started, hold ended). **5 of the 7 "fight" nights are sweeps only** (POP-00298's "12 fights" are 12 empty sweeps). The battles: POP-01224 C118 Wed, 2 at Nembus, both `outcome: won`, 0 kills (his log: "another pilot's combat drone killed both"), plus a customs inspection at Grumium, cargo clear; POP-00663 C116 Tue, 5 at Electra and Sol, 4 won (3 with a kill), 1 `draw` (stalemate). No `lost` outcome exists in the data |
| **Exact repeat entry** | — | 1 night (POP-00962 C104, `…08-27T01-30-07`) logs the same text twice (01:39:47 and 01:39:52); POP-00962 C103 (`…08-16`) has a near-repeat (a revised entry) |
| **Nia's working files rewritten daily** | `cron-desk-run.js:1410-1413` (`stageStem`), the drafts keep `.prior-<mtime>.md` copies (`:3445`) | `output/cron-compare/undocked_c118_nia-rook_packet-v2_{angle,arc,asks,packet}.json` and `_story.md` are one name per Cycle. **Not this row:** the stem belongs to the desk runner, which every reporter shares. That is a new row if the builder wants it |

Handoff filter check: 69 of 145 entries match `HANDOFF_RE`. All 69 carry "[Session Handoff]", so no real sign-off is dropped by the "next step" words. One more entry drops on a date (`NOT_QUOTED[2]`).

Weekday correction: the Timberline-mast night (archive `…11-30T02-30-22`) is **Sunday** night in the reader's own weekday (`nightDay`, `:28-33`, Central). The gap log and the brief call it Monday.

## Wiring map (every caller; `grep` over phase*, utilities, scripts, lib, dashboard, plus `world-view/`)

| Function | Caller (file:line) | Audience, what it gets today |
|---|---|---|
| `pageText` | `cron-undocked-run.js:334` (`pageNights`, step 8 at `:464`, after the 20:30 flight) | The pilot's page, one doc per night under customId `cp-POP-x-c<N>-UNDOCKED-<day>-<ref>`, `type: show`. It carries clauses plus `Captain's log: "<captainsLog>"` |
| `nightLine` (via `showBlock`, `:229-234`, `:241-274`) | `showBlockFor` `:278` ← `citizen-wake.js:408` (any wake of a pilot; fenced `:409`), `citizenVoice.js:229` (`showFor`) ← `:256` (interview own-wake, `wakeForInterview`) and `:325` (old voice path) | The pilot's wake and interview: the latest `DETAIL_NIGHTS` 3 nights (`:23`), each with clauses plus `Your captain's log that night: "<captainsLog>"`. The block goes into the prompt at `citizenWakePrompt.js:92` with no truncation; `memoryFence.wrap` and `sanitize` do not cut either |
| `captainsLog` | `pageText` `:211`, `nightLine` `:232` only | — |
| `nightFact` | `buildNiaSlice.js:285` (daily lane, split by `splitNightFact` `:254-256`), `:362` (weekly digest), `worldViewCheck.js:224`, `world-view/build.js:785` (outside the five dirs) | Nia (third person, no log); the world-view ship's line. The check and the build both call it live, so a wording change moves both together |
| `nightLogRecord` | `buildNiaSlice.js:285` | Nia's daily lane: the whole windowed log in written order, as record, in facts of 500 or less |
| `nightClauses` | `pageText`, `nightLine`, `nightFact` | All three audiences: one source for the fights wording |
| `loadNights` / `nightsFor` / `nightForFeedEvent` / `dayName` | `citizen-wake.js`, `citizenVoice.js:228`, `buildNiaSlice.js:54, 361, 425`, `worldViewCheck.js:213`, `world-view/build.js:784`, `wakePerception.js:1357-1359` (owed marks, `{pop, cycle}` only) | unchanged by this plan |

**Who reads a page show doc:** no reader puts one in a prompt today. `recentPage_` and `searchPage_` skip `type: show` by default (`citizenPage.js:264`), as do `personaProvider.js:599-603`, `wakePerception.js:553-558`, `discordLookups.js:500-502`, `citizenMemoryTool.js:19`, `workerWake.js:163` and the scanner (`scanCitizenPages.js:64`, TYPES reflection/tension). `readPage_` does not filter (`citizenPage.js:234-251`), but its one caller is the writing reporter's own page (`cron-desk-writer.js:1091, 1102, 1210`). So `pageText` is the stored record, and **the interview fix rides `showBlock` from disk**, not the page.

**Page size:** `appendReflection_` sends `String(text)` with no length check (`citizenPage.js:160-205`). There is no cap in our code, and the store's own limit is not in the code. The longest page a whole log would make: POP-00663 C116 (log 3,425 chars): 746 chars today, about 3.9k whole.

**Pages already written:** all 106 nights are `landed` in `output/spacemolt-show/paged.json`. `nightsToPage` sends only nights with no receipt (`cron-undocked-run.js:299-300`), and a resend under the same customId would append into the old doc (`citizenPage.js:77-80`). So old pages stay as written, by mechanism. That keeps CLAUDE.md rule 4: engine output stands, and nothing is hand-edited. Only nights flown after the deploy get the whole log on their page.

**Tests that pin current output** (tests are locked; new cases wait for the builder's unlock, as pipeline.127's did):
- `undockedShowRecord.test.js:72` (`captainsLog(N[1])` = "Tonight was steady. Sold the ore."): **holds**. The fixture (`:38`) has no `created_at`, so the index rule reads index 1 before index 0, and the handoff at index 0 drops.
- `:73-79` (single-entry filters): hold.
- `:82-97` (`nightLogRecord`): must hold byte-identical (Task 1).
- `:98-102` (`pageText`, `nightLine`): hold, because the fixture log is short and the never-moved line has no log.
- No test pins `LOG_CAP` or the "fights" text.
- `buildNiaSlice.test.js:96-114` pins `nightFact` and the log fact on fixtures with no combat: holds.
- `worldViewCheck.test.js` has no UNDOCKED case.
- `cron-undocked-run.test.js:85-159` uses archive-less nights: holds.

**Measured sizes, whole log** (kept entries, cleaned, written order): n = 56; median 316 chars, p90 about 475, max 3,425; 29 over 300, 2 over 500, 1 over 1,000. Wake show block (no board line) at each pilot's latest Cycle, 38 pilots:

| | today | whole logs on the 3 detailed nights |
|---|---|---|
| median | 1,000 | 1,013 |
| POP-01224 (Trevor, three C118 nights) | 2,379 | 2,935 |
| POP-00663 (the 9-entry C116 overtime night) | 1,845 | 4,971 |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **One reader for the night's own log.** New pure `nightOwnLog(night)` in `undockedShowRecord.js`. It returns the windowed entries in written order (the pipeline.127 sort, moved from `:171-177`), filtered by `NOT_QUOTED`, with an exact repeat said once. It cleans them through one cleaner: `sanitize`, the packet frame words, `*`/backtick/`#`, line-start quote marks and list dashes, a mid-line `>` kept (`:183-186`). `nightLogRecord` builds on it. **Proof:** run `nightLogRecord` on all 106 nights before and after; output is byte-identical on 105, and the C104 `…08-27` night says its repeat once. **Risk:** low. Nia's slice reads only this Cycle's unwritten events (`buildNiaSlice.js:412`), and C104 was filed long ago | es | built 12-06: `nightLogRecord` identical on 105 of 106 nights, the C104 repeat said once |
| 2 | **The pilot carries the whole night.** `captainsLog` reads `nightOwnLog` and stops cutting at 300 (`LOG_CAP` goes; no other reader names it). `pageText` and `nightLine` carry it per Q1. **Proof (offline, real nights):** (a) Trevor's Wednesday page and wake line end on "…killed both before I landed a finishing blow. Lesson: close to weapon reach before the fight starts. Credits still 500. Stopping here." (b) his Saturday line runs from "Undocked from Collective Resort Ridgecrest" through "Charted Aldhibah, Izar, Sabik and Tidewater…", with the handoff absent. (c) his Sunday line keeps "Sol > Alpha Centauri". (d) the cut count goes from 21 to 0. (e) the block-size table above is reproduced. (f) no POPID, date or episode id appears in any of the 106 page texts. **Risk:** the wake prompt grows by about 13 chars at the median and about 3.1k for POP-00663 (Q1 bounds it). Interviews: `showFor` reads the same block | es | built 12-06: page whole (`captainsLog(night, {whole:true})`), wake/interview trimmed past 1,500 to first + last entry; cut logs 21 -> 0; 0 id/date leaks in 106 pages; longest page 3,923, longest wake line 1,307; Trevor's Wednesday ends on the drone and the lesson, Saturday in written order with no handoff, Sunday keeps "Sol > Alpha Centauri" |
| 3 | **Fights as the game recorded them.** `nightClauses` reads the night's own combat entries (`facts.entries.value.combat`, type FACT). `combat.battle_ended` counts as a battle, with `data.outcome` (won / draw / lost), `data.kills` summed and `data.system_id` named. `combat.customs_inspection` counts as a customs stop with its `outcome`. A sensor sweep is not a fight (Q3). A night with no entries list keeps today's clause (none of the 7 lacks one). `combat_results` stays unread for wording. **Proof:** print the 7 combat nights' clauses before and after; POP-00298 C114 (Sunday) no longer "got into 12 fights". `nightFact` moves with it, and the world-view check still passes because both sides recompute (`world-view/build.js:785`, `worldViewCheck.js:224`). Nia's night fact gains the real battles. **Risk:** the wording is the builder's (Q3). The adapter's wrong count still feeds the show row (next row) | es | built 12-06 (`combatClauses`): 5 sweep-only nights say no fight; POP-00663 C116 "fought 5 battles at Electra and Sol: won 4 (3 kills), one a standoff"; Trevor's Wednesday "fought 2 battles at Nembus and won both, with no kills; was stopped for a customs inspection at Grumium and cleared" ("with no kills", not "of your own": the clauses serve the page, the wake and the third-person night fact); world-view check PASS C118 |
| 4 | **Suite cases, held for the test unlock** (`undockedShowRecord.test.js`). Cases: a newest-first three-entry night reads in written order and ends on the last entry; a 600-char log is not cut; a route arrow is kept; an exact repeat is said once; a sweep-only night names no fight; two won battles with 0 kills, and a draw, worded per Q3; `nightLogRecord` is unchanged on the pipeline.127 fixture | es | not started (needs the builder's unlock) |
| 5 | **Land and read.** Land outside the 20:30 flight and its page stage, the 21:30 night wake and Nia's 06:15/13:15/18:15. This is `scripts/` only: no clasp, no sandbox (not engine substrate). One external review first (codex-es: several functions, one file, three audiences). **Read:** the first night paged after the deploy (its doc in `paged.json`) carries the whole log; the next wake of a pilot whose latest night has more than one entry shows it in written order | es | not started |

**Not this row (pointers):**
- `deriveCombat` (`undockedEpisodeAdapter.js:297-307`) counts sweeps and customs as combat and never counts a battle's kills. It feeds `CombatEvents` on the show row (`undockedShowContract.js:65, 103, 119`), which the standings (`undockedStandings.js:97`), history (`undockedHistory.js:39-52`), Nia's feed fallback (`buildNiaSlice.js:263, 271, 321`) and `phase02-world-state/loadEventContentLedger.js:394` read. That is a new row: an adapter fix for new nights. Written archives stay as the engine wrote them.
- Nia's per-Cycle working files belong to the desk runner (`cron-desk-run.js:1410-1413`): a new row if wanted.
- The interview question never names the night (`cron-desk-run.js:557-560`). That is the angle stage's job (pipeline.127 R3); this row only makes the right night readable.
- The pilot's week off the show reaching reporters is pipeline.131.

## Acceptance

1. A pilot's page for a night flown after the deploy carries that night's whole log in written order, with no handoff, ids or dates. Proven by readback of the first new `landed` doc.
2. Trevor Henderson's (POP-01224) wake/interview block, rebuilt offline from disk for C118, tells Wednesday through the drone and the lesson, and Saturday from undock to the last chart. Proven by an offline `showBlockFor` run (Task 2).
3. No night says "fights" for sensor sweeps, and a battle night says how its battles ended per Q3. Proven by an offline print of the 7 combat nights.
4. `nightLogRecord` is byte-identical on 105 of 106 nights; the world-view check passes. Proven by an offline diff and `node scripts/worldViewCheck.js`.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| pipeline.127 Task 3 read (R3, R4, R5) | es | [[2026-12-04-nia-covers-undocked-whole]] §Task 3 read | read-only; the source of G-EC103 |
| G-EC103 | es | `output/production_log_run_cycle_c118_gaps.md` G-EC103 | read-only |
| Tasks 1–3 diff (`5a59b0fd1`) | agy | `output/antigravity/2026-12-06-review-p132-show-reader.md` (brief `docs/archive/for-claude-review/2026-12-06-es-brief-agy-p132-show-reader-diff.md`) | SHIP-WITH-FIXES, each read at the line. Folded: F1 the customs clause is person-invariant ("got stopped…"), so the pilot's own line reads right; F2 past 1,500 the night keeps first and last entry, each cut on a word to its share (the last up to half), a spaceless run cut hard — never over the bound; F3 kills stay with the battles that made them, an unnamed outcome said as named; F4 a list dash needs a space after it ("-50 credits" keeps its sign) and the handoff filter also reads the cleaned entry. F5 (no suite cases) held for the test unlock. F4 D (mixed time zones in one night) left: every real entry carries the same bare format |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | The archive lists `entries` newest first; read in written order | es (p127 agy F1), this read (46 of 46 strictly) | `undockedShowRecord.js:171-177`; G-EC103 (d) |
| A2 | The handoff note is not a log entry for the night | builder (p129 Task 4) | `undockedShowRecord.js:21`; commit `61aa5b30a` |
| A3 | A pilot is quoted only from an interview; the log is the record | builder 2026-12-04 | [[2026-12-04-nia-covers-undocked-whole]] Builder's words |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | Trevor's C118 interview answered about Wednesday from Sunday's mast because Wednesday's log was cut | es (p127 R3: "not provable") | none possible for C118 (the packet was rewritten); the Acceptance 2 read shows the cause is gone | p127 §Task 3 read R3 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Fight wording from the battle entries, not `combat_results` | this read | the outcome the game recorded; sweeps out | adopted into Task 3; wording held for builder (Q3) |
| N2 | Fix `deriveCombat` upstream | this read | the show row's `CombatEvents` true | parked (new row) |

## Open questions

- **Q1. How much of a night does a pilot remember in a wake or interview?** Blocks Task 2. Recommended: the page keeps the whole log always, because it is the record. The wake and interview get the whole log for each of the three detailed nights. A log over 1,500 chars (1 of 56 today, POP-00663's overtime night) keeps its first and last entries whole, with "…" between, so no night costs more than about 1.5k chars in a prompt.
- **Q2. Do past nights read whole in wakes from the deploy on?** Blocks Task 2. The wake reads the archives on disk each time, so Trevor's next wake would remember the drone, while his old page doc keeps the cut log. Recommended: yes. The archive is the night as the engine recorded it, and the page docs stay as written.
- **Q3. What do fights say?** Blocks Task 3. Recommended wording:
  - battles: "fought 2 battles at Nembus and won both, with no kill of your own"; "fought 5 battles at Electra and Sol: won 4 (3 kills), one a standoff"
  - a customs stop: "was stopped for a customs inspection at Grumium; the cargo was clear"
  - a sensor sweep: not said; it is a scan, not a fight
  - Trevor's case: say the game's "won" plus "no kill of your own", and let his log carry the drone.

## Changelog


- 2026-12-07 (engine-sheet) — Closed on the C119 read (`output/production_log_run_cycle_c119_gaps.md` §C119 reads): the first new landed doc read back from the store (cp-POP-00929-c119-UNDOCKED-sun-cgbkoa, 525 chars) carries the whole log in written order, no ids or dates, identical to the offline rebuild (Acceptance 1). Row done-pending-archive.
- 2026-12-06 (engine-sheet, S815) — agy SHIP-WITH-FIXES folded (F1–F4); the 106-night proof re-run unchanged; agy's failing inputs now read right. Next: the first night paged after this (Sun 12-06 20:30) carries the whole log (Task 5 read).
- 2026-12-06 (engine-sheet, S815) — Tasks 1–3 built and proven offline on all 106 nights (Task table). Review: agy (no codex lane running).
- 2026-12-06 (engine-sheet, S815) — Builder rulings: Q1+Q2 "Whole log, long ones trimmed" (the whole night in written order; over ~1,500 chars keeps first and last entries; past nights read whole from the change on; written pages stay as written); Q3 "Battles only, with outcome" (a customs stop said as one; sensor sweeps are not fights). Tasks 1–3 unblocked.
- 2026-12-05 (engine-sheet) — Created from G-EC103 and a read of the 106 nights on disk: 21 of 56 logs cut at 300; 10 nights read their first entry as the last; 5 of 7 "fight" nights are sensor sweeps; `deriveCombat` never counts a kill. Five tasks; Q1–Q3 for the builder.
