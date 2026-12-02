# Mara trial 1 — where the paperwork comes from, what code can fix, what it cannot (Opus plan, read-only, 2026-12-02)

Saved by the lead from the planner's hand-back (no write tool); condensed. Lines are `scripts/cron-civic-run.js` at `178a54ad1` unless named. Claims until checked; **checked by the lead at the line: F-a's `recent(8)` (`:1341`, `maraMemory.js:54`), F-b (`DIRECTIVE_TOOL_CALLS = 8` `:998`, the 51-char budget string `cron-desk-writer.js:1256`, the trial's eleven calls and one staged promise), the prep's Mara section (`:831-837`) and "Where it stands" = MilestoneNotes (`:654`, `initiativeTrackerSnapshot.js:52`).**

## 0. Three facts that change how trial 1 reads

- **F-a. The live C118 answer was in her memory.** `memory_recall` reads `maraMemory.recent(8)` — her 8 newest page documents, no Cycle bound. The live C118 run entry (`cp-POP-00507-c118-directive-run`, committed 11-30) is the newest and holds every live C118 "Directed …: <Address>" line. The trial's Address lines repeat them (D8 word for word; D2, D4, D5, OARI, Transit, Baylight near-verbatim). Run entries C115–C118 plus seeds ≈ her 29,080-char recall. Inferred — the trace keeps no results. The trial also read `promises.jsonl` after the live C118 commit.
- **F-b. Three of her four `promise_record` calls never ran.** Budget 8; she made 1 recall + 6 sheet reads + 4 promise calls = 11. Calls past 8 get `'tool budget exhausted — compose from what you have.'` (51 chars — the three 51-char results). The one that ran recorded OARI's "File written next dates with the Clerk…". The manifest shows `promises.rejected: []`: a write cut by the budget is invisible. Live every week.
- **F-c. Her six `sheet_read` calls match the tracker by size** (inferred): one whole-tab read cut at the 6,000 cap, then rows INIT-005, 006, 009, 015, 003 (each within 12–24 chars of the dump) — every column, NextScheduledAction, MilestoneNotes and Notes among them (`cron-desk-writer.js:1043-1083`). Those five rows are the five blocks citing "the live tracker". "milestone notes" is in no earlier directive — a column name off the sheet.

## 1. Source trace (10 of 12 blocks are paperwork; D6 and D8 are not)

User material in order (`:1666-1706`): S1 open promises (`promiseLines :1663`), S2 replies, S3 last three directives (`:1395-1401`), S4 Sunday statements (`renderSunday`), S5 weekday statements (`renderWeekday`), S6 each office's evidence, S7 tracker lines, S8 floor, S9 high readings, S10 city summary, S11 edition. System: `docs/mara-vance/IN_WORLD_CHARACTER.md` + `DIRECTIVE_BRIEF`.

| Block | Fed by |
|---|---|
| Mayor | S4 `mayor_gavel_c118` [13] [6], council_d4/d9/d1/d3; S1 P-d944…, P-b87e…; S3; S2; memory |
| D1 | S1 P-25699…; S3; S4 council_d1 [1]; memory |
| D2 | sheet_read INIT-009 (Notes "Passed 5-4", MilestoneNotes, NextScheduledAction — nothing handed carries the 5–4); S4; S8 the closed-floor line; memory |
| D4 | S4 council_d4 [1] [2], gavel [11]; S3; memory |
| D5 | S4 council_d5 [1] "I am filing that this cycle", gavel [6]; S1 P-36f7…; S5; S2; S3 C117 Acceptance; memory |
| D9 | sheet_read INIT-015 (NextScheduledAction, NextActionCycle 118); S4; S1; S2; S3; memory |
| OARI | S4 oari [0] [1] + reply; S5 worker reports; S3; new promise P-f608…; memory |
| Health Center | sheet_read INIT-005; S4; S5; S3; memory |
| Transit | sheet_read INIT-003; S4; S5; S3; memory |
| Baylight | sheet_read INIT-006; S4; S5; S3; memory |

Ranking: S4 Sunday statements 10 (the gavel alone 9) · memory 10 · S3 last three directives 9 · sheet_read 5 · S5 weekday 5 · S1 promises 4 · S2 replies 3 · S8 1 · S6/S7/S9/S10 0. Nothing she wrote is outside the handed material and the tools' reach.

## 2. The world's own record (never edited, cleared or hidden), and what writes more of it at C119

Record: `civic-voice/*_c118`, weekday `datawake` records, answer moves, every `promises.jsonl` row, `mara_directive_c115–c118_AUTO.txt`, her page, the tracker's NextScheduledAction / MilestoneNotes / Notes cells.

Still producing paperwork text on Sunday 12-06:
1. **Prep "Where it stands" = the row's whole MilestoneNotes** (`:654`); every row is hot at C119 (the gavel stamped NextActionCycle 119 on all, `:636`). Not ruled — ruling 1 cut only the calendar line.
2. **Prep Mara section = the live C118 directive block whole, Acceptance included** (`:831-837`; project directors `maraProjectAsk :2632-2636`). Not ruled as built.
3. **Output contract asks the gavel and projects for MilestoneNotes and NextScheduledAction** (`:1866-1868`, gavel `:2600`, projects `:2776`). Ruled: NextScheduledAction stops with M19; the MilestoneNotes half is unruled.
4. The gavel (`:2573-2600`). 5. Project directors (`:2732-2733`, `:2654-2657`, `:2774`, `cron-work-wake.js:192-194`) — ruled to M17. 6. Personas (`readPersonaDir :1821-1836`; D7 IDENTITY "Wants audits on everything") — M17. 7. The old weekday pack's pulse = NextScheduledAction (`buildCivicOfficeSlice.js:589-590`) — ends per seat at its switch. 8. Workers — trimmed 12-01. 9. `promise_record` keeps minting promises from the Sunday words — the world's words.

## 3. Defects in what she is handed or can reach (code)

- **3.1 The trace keeps no arguments** (`:1754` maps to `{tool, resultChars}`; the loop keeps `input`, `cron-desk-writer.js:1260`). Keep `input`; mark calls past the budget `cut: true`; under `--trial` keep a 600-char `resultHead`. Pure exported `directiveTrace(trace, max, trial)`. No reader of `trace` beyond the manifest and staged file. Test: keeps input, marks 9+ cut, resultHead only in a trial.
- **3.2 Reads starve her promise writes, silently.** In `maraToolExecutor` (`:1313-1360`) count reads (memory_recall, canon_recall, citizen_lookup, sheet_read); past 8 return the plain fact "the 8 reads of this directive are spent"; raise `maxToolCalls` (`:1750`) by a write allowance (8 reads + 8 promise_record + 3 memory_note; the three-note cap `:1350` stays). The shared loop is not changed (other callers: `cityFeedWriter.js`, `cron-desk-run.js`, `cron-desk-writer.js:1795`, `gridiron.js`, `workerAsk.js`, `:4052/4194`). More turns = more spend. Test: nine reads then a promise call — the 9th read gets the spent line, the promise validates and stages.
- **3.3 A trial is not bounded to its Cycle.** With `--trial` at N: `memory_recall` drops results with `cycle ≥ N` (run entries carry `metadata.cycle`, `:1480`) and logs the count; the trial's promise record keeps rows with `cycle < N`. Live path unchanged. Test: an injected page with a C118 run entry is left out of a trial at 118 and kept live.
- **3.4 `sheet_read` returns the two chain-prose columns unlabelled.** The seat and worker rulings say "full record on request", so not dropped. Smallest change, in `maraToolExecutor` (not `toolSheetRead`): for `Initiative_Tracker`, one prefixed line saying what the two fields are (NextScheduledAction: the next step as the Sunday session's statements wrote it; no engine step reads its words — `civicInitiativeEngine.js:3550-3551` writes it only at mint. MilestoneNotes: notes from the Sunday session's statements and the engine's own lines). Builder's word (Q3).
- **3.5 The closed-floor line** — fixed and committed by the lead (`178a54ad1`) after the trial; the planner reviewed it as the right handling. Left over: the old path's vote facts (VoteCycle, Outcome, MayoralAction, the roll call in Notes) are in no handed line (Q4).
- **3.6 Her last three directives and memory re-feed her own questions** — her record, not hidden; old-way directives leave the last-three section at C122.
- **3.7 Open filing promises.** `promiseLines` shows nothing about the row now (the "told the row closed" half of ruling 4 is unbuilt): a pure `promiseLine(p, trackerRows)` appends "INIT-0xx now: Status <s>, phase <p>" (a missing row said as not on the tracker). Five of nine promises have no initiative (P-d944, P-25699, P-71776, P-6903, P-b6ca): tracker and statement evidence refuse them (`maraPromises.js:145, 158`), ballot/motion need the floor, so the only close is `answer` — the code forces her to put a filing promise back in front of the office to close it (Q5). `changed` is keyed to NextActionCycle, a clock no longer on her tracker lines (Q6).
- **3.8 Her character file** (`docs/mara-vance/IN_WORLD_CHARACTER.md:18, 28-32, 40-44`): a process and timeline planner ("good outcomes require good process", "Tracking approval pathways"); no mention of filings, the Clerk, dockets or receipts. Ruled to stay.

## 4. What cannot be fixed on her side

Her paperwork questions are the Sunday session's words, and the Sunday session is still built to produce them. C119 directive (12-06): the packets carry the old C118 directive with Acceptance and every row's MilestoneNotes; expect the same frame — it tests nothing on her side. C120: the packets carry her first new-way directive; the rest unchanged unless Q1/Q2 land. C122: the last-three section first holds only new-way directives. M19 has no date (`civicLegacyCloseStartCycle`, `trackerRowClosed` in no `.js`); M20 keeps five rows standing with their old prose unless F6 is ruled. Even then her memory search and the open promises carry the old frame until she closes them.

## 5. Order

Before the C119 directive (code): 3.1, 3.2 (spend), 3.3, 3.7's promise line, and whatever is ruled on Q1–Q6. After Sunday: read the live C119 directive; D5 trial 2 against it. Waits for M19 / the seat switch / M17: the chain's prose, F6, the prep's hot test on standing rows, the old weekday pulse, personas, project directors.

## 6. Questions for the builder (recommendation first)

1. Sunday packet "Where it stands" shows the stage line, not the row's whole MilestoneNotes, now, on its own switch — yes.
2. Sunday packet's Mara section (and the project directors' ask) hands only Address and Why — yes.
3. Mara's `sheet_read` of the tracker: one line saying what the two prose fields are — the line (not dropped).
4. Old rows' vote facts (VoteCycle, Outcome, MayoralAction) on her handed tracker lines — yes.
5. A promise with no initiative may close on a later statement from the same office, quoted — yes.
6. `changed` evidence keyed to NextActionCycle: drop it (she can close as changed on the office's word) — drop.
7. The chain stops MilestoneNotes prose with M19 too — yes.
8. A paid re-run of C118 — no; read the live C119 directive instead.

## Unchecked

What was in her 29,080-char recall; the six `sheet_read` arguments (size-matched only); the three cut promise calls; `loadConfrontations` (`buildCivicOfficeSlice.js:1183`); the G-PREP2 re-arm; who writes the tracker's Notes besides the engine's vote; whether the Mara-only project turn wrote MilestoneNotes at C118.
