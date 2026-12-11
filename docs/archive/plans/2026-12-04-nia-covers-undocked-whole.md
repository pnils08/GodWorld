---
title: Nia Covers UNDOCKED Whole Plan
created: 2026-12-04
updated: 2026-12-04
type: plan
tags: [pipeline, undocked, media, nia-rook, draft]
sources:
  - docs/for-claude-review/2026-12-04-grok-undocked-desk-scene.md (C118: the route handed, the log withheld, the quote from the other night)
  - output/engine-sheet/2026-12-04-p125-review/review.md (§1 rows 17–18 Nia daily and weekly; F8)
  - scripts/buildNiaSlice.js:206-240 (laneEntryFor), scripts/undockedShowRecord.js:169-176 (nightFact: no captain's log)
  - .claude/agents/nia-rook/SEAT.md, docs/media/NIA_ROOK_UNDOCKED_BAG.md
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.127"
  - "[[2026-12-04-undocked-spends-its-budget]] — pipeline.125; the copy fixes and Nia's points history ride there"
---

# Nia Covers UNDOCKED Whole Plan

**Builder's words (2026-12-04):** asked "do we need to look at nia and how she is told to cover undocked?"; picked "New job, after tomorrow" and, on the pilot's log, "Give her the log as record" — she reads the night as the pilot logged it and can paint the scene; the pilot's words are quoted only from an interview.

**Goal:** Nia's UNDOCKED pieces tell the night that happened — the scene from the pilot's own log as record — and the show's nights reach the paper when more of them fly (two a night, pipeline.125).

**Rows:** pipeline.127 · **Owner:** engine-sheet

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Read Sat 2026-12-05 08:15–10:15: the weekly digest runs whole (F8, the C117 crash fix) | es | done 12-05: angle 08:15 (11 tool calls, $0.0017), report 09:15 (quotes 3/3: Henderson, Miller, Han), write 10:15 staged (gpt-6-luna, Rhea pass, grade 2/3 — "a narrative profile of three pilots rather than a standings-forward leaderboard digest"); no crash (`logs/undocked-weekly.log`) |
| 2 | The night as record: the night's own windowed log reaches Nia's daily lane as its own typed fact, beside `nightFact` (which stays: `worldViewCheck.js:224` compares against it). New pure `nightLogRecord(night)` in `undockedShowRecord.js`: every windowed entry the `NOT_QUOTED` filter keeps, oldest first, the client's markdown dropped, cut on sentence bounds into facts of at most 500 chars with their lead-in (`livedExperiencePacket.js:449` cuts at 500, no count cap). Lead-in: "<Name>'s own log, <Day> night — the night as they logged it; the scene is yours to paint, their words are quoted only from the interview:". `laneEntryFor` adds it after the night fact. Weekly digest unchanged (seven-plus nights). The gate needs no change: Rhea sees only the interview record (`cron-rhea-gate.js:537-551`) and flags words in a named citizen's mouth that it lacks (`:564-566`), so a quoted log line already fails. Seat files this row owns: Nia's bag line 50 ("Quotes: only words the record marks as the pilot's own" — the archive marks the log as the pilot's own, so it now reads: quotes only from the interview; the log is the record of the night) and a "What you have" line for the log; the slice's header comment ("no captains_log ever rides into prose") trued | es | built 12-05 (offline read on the seven C118 nights: Wednesday carries the drone, not the mast; every fact <= 500, nothing lost); agy next |
| 3 | Read grok's C118 scene research against the code | es | done 12-05 — §Task 3 read |
| 4 | Volume: 14 nights a week against 5 daily pieces + the digest — what reaches the paper (his call once the read is in) | builder | ruled 2026-12-10: "Keep it as is" — 5 daily pieces + the Saturday digest; the paper picks what prints |
| 2b | `nightFact` runs past 500 chars on 5 of 7 C118 nights (up to 665). Her free path cuts at 2000, so she lost nothing (corrected 12-05); kept as a guard for the 500-cut path. `splitNightFact` in `buildNiaSlice.js` splits the daily night fact on its own clause bounds, later parts naming the night; `nightFact` unchanged (the world-view check compares it) | es | built 12-05, same proof |
| 5 | Build Task 2; one agy review (done, folded); land outside her daily write (18:15–18:25) and the Saturday digest; read her first piece with a log fact | es | done 12-08: Mon 12-07 piece (C119 files, Rivera's Sun night) — 3 log facts in her packet (Rivera 2, Diop 1; handoff left out); every action claim traced to the log/archive; 2 quotes, both verbatim from the interview; Rhea pass 0 flags; staged; grade 2/3 ("reads like a dry flight log"). Acceptance 1 MET |

## Task 3 read (2026-12-05, engine-sheet, S815; every claim opened at the line)

| # | grok's claim | At the line | Disposition |
|---|---|---|---|
| R1 | The reporter fact leaves the night's log out on purpose | True: `nightFact` (`undockedShowRecord.js:176-180`) carries clauses only | Task 2 |
| R2 | Wednesday's windowed log is the grazers and the drone; the Timberline mast is Monday's, on Wednesday's archive under `unwindowed` | True (archive `undocked-pop01224-2026-12-03T02-30-32`); `captainsLog` reads `entries` only | Task 2 reads `entries` only too |
| R3 | — (found on the read) The pilot's own memory of a night cuts its log at 300 chars: Wednesday's ends at "my pulse laser only reaches…", before the drone (offset 342 of 482). Monday's mast sits early in its log. The interview question is the angle model's own words and never names the night (`cron-desk-run.js:557-560`, `citizenVoice.js:282-284`); the pilot reads up to three recent nights (`DETAIL_NIGHTS` 3) | The likely cause of the quote from the other night; not provable — the packet file is rewritten each day | Gap log G-EC103 (shared reader: pilot pages, wakes) |
| R4 | "five fights" never says won or lost | True: the parenthesis drops when kills and deaths are both 0 (`:121-122`) | Gap log G-EC103 (same shared reader) |
| R5 | One draft slot holds the cycle | Half: staged copies keep a numbered suffix (`…staged-0021` … `-0024`), so no staged piece is lost; the working packet, angle and story files are rewritten each day, so a past piece's interview cannot be re-read from them (its quote is on the pilot's page) | Gap log G-EC103 |
| R6 | No week-in-review key for C118 | Stale: `weekly-c118` written 12-05 10:15 | None |
| R7 | The board line names only the leader | True (`standingsNote`, `buildNiaSlice.js:95-104`); pipeline.129 added the week-so-far fact, not the pilot's own aired row | The builder's call (asked 12-05) |
| R8 | His week off the show is not in the facts | True | pipeline.131 (reporters get what the sheets hold); pointer only |

## Acceptance

1. A Nia daily piece names what the pilot did on the night it covers, drawn from that night's log, and quotes the pilot only from the interview — read on her first piece after Task 2.
2. The Saturday digest runs whole (Task 1).

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Task 2 diff (`5ee1d1b62`) | agy | `output/antigravity/2026-12-05-review-p127-log-as-record.md` (brief `docs/archive/for-claude-review/2026-12-05-es-brief-agy-p127-log-as-record-diff.md`) | SHIP-WITH-FIXES, each finding read at the line. Folded: F1 one sort rule (all dated -> by parsed time, else index); F2+F3 `fitFact` cuts any long lane fact (night, career, the week line — 868 chars at nine pilots) at its last clause / comma / word bound, parts rejoin to the fact; F5 Nia's RULES.md line 5 (quote only the interview; the log is never quoted); F6 a mid-line `>` kept (route arrows), the packet frame words stripped. Left: F4 — the advisory lexical audit (`livedExperiencePacketV2.js` auditArticle, shared by every desk) counts approved facts as record, so it does not observe a quoted log line once anyone is quoted; the gate (Rhea) still catches it and the audit blocks nothing |

## Changelog

- 2026-12-10 (engine-sheet, S834) — Task 4 ruled by the builder: "Keep it as is" (5 daily + the digest, print picks as now). Every task closed; row done-pending-archive.
- 2026-12-08 (engine-sheet, S820) — Task 5 read: Acceptance 1 MET on her Mon 12-07 piece (log facts in, quotes from the interview only). Both acceptances met; Task 4 (volume) is the builder's call.

- 2026-12-05 (engine-sheet, S815) — Correction, read at the line: Nia's seats carry a seat file, so `FREE_ANGLE` is `free-rows` (`cron-desk-run.js:221-223`) and her W1 is `buildFreeAnglePacket` (`livedExperiencePacket.js:437`), where each lane fact rides `free.week` at a 2000-char cut per fact (`:386`, `cron-desk-run.js:2331`, `undockedRecordLines` :1321). The 500 cut (`:449`) is the non-free path. So Task 2b's "the night lost its ending" did not happen to her; `fitFact` / the 500 sentence cut stay (they rejoin whole and hold if her seat ever leaves the free path). The weekly digest (same free path) loses nothing. Gate claim re-checked: Rhea's page lines resolve only facts citing a `citizen_pages/index.jsonl cp-…` source (`cron-rhea-gate.js:408-431`); the local page index holds no show-night doc (0 of type show) and her tool facts cite `tool:…`, so a quoted log line still meets FABRICATED SPEECH. Her bag loads (`cron-desk-writer.js:175`). Next daily: Mon 12-07 06:15 (rota 1-5).
- 2026-12-05 (engine-sheet, S815) — agy SHIP-WITH-FIXES folded (F1, F2, F3, F5, F6; F4 left with reason). Offline: the seven C118 nights fit and rejoin whole; one 80-system clause continues into a second fact; a nine-pilot week line splits 433/479. Left: the first Nia daily with a log fact (Task 5 read).
- 2026-12-05 (engine-sheet, S815) — Task 2 built: `nightLogRecord` (every windowed entry in the order written — the archive lists them newest first — the handoff filter kept, sentence-cut into facts <= 500 with a lead-in naming it the record, fence tags stripped), wired into the daily lane after the night fact; Task 2b `splitNightFact`. Nia's bag: the pilot's log is the record of the night, quotes only from the interview. Offline on the seven C118 nights: all pass. Suite cases drafted but held: the test guard covers test-file writes (builder's unlock).
- 2026-12-05 (engine-sheet, S815) — Task 3 read against the code (R1–R8); Task 2 designed: the log as its own fact, sentence-cut at the 500-char packet cut, the gate unchanged (it already holds quotes to the interview), Nia's bag line 50 trued. Shared-reader faults (300-char log, fights wording, packet files rewritten daily) to gap log G-EC103.
- 2026-12-05 (engine-sheet, S815) — Task 1 read: the digest ran whole, staged; Acceptance 2 met. Tasks 2–3 next; Task 4 (volume) is the builder's once two-a-night flies.
- 2026-12-04 (engine-sheet) — Opened on the builder's word: Nia's coverage its own job after Sat 12-05's digest; the pilot's log goes to her as record. pipeline.125 keeps the copy fixes and pulls F10 (her history has no points — Rhea's check is points-blind too).
