---
name: run-cycle
description: Orchestrate a full engine cycle — pre-flight, pre-mortem, engine run, engine review, world summary.
version: "1.2"
updated: 2026-11-23
tags: [engine-sheet, active]
effort: high
disable-model-invocation: false
argument-hint: "[cycle-number]"
---

# /run-cycle — Engine Cycle Orchestrator

## Purpose

Runs the full engine cycle pipeline by calling individual skills in order. Each step produces output on disk that the next step reads.

## Enforced order (governance.59, builder 2026-11-09)

> "Hook every step of the run-cycle skill to where you can't advance until the step right before is completed"

Every step runs through the step runner. A step refuses to start until every step before it has passed its gate; the gate is the one written under that step below.

```bash
node scripts/runCycle.js status {XX}          # where the chain stands + the next step's command
node scripts/runCycle.js step <id> {XX}       # run one step (extra args pass to its script)
```

Order: `1 → 2 → 2.5 → 3 → 3.5 → 4 → 4.1 → 5.56 → 5 → 5.57 → 5.5 → 5.55 → 5.58 → 5.6 → 5.7 → 5.8 → 5.85 → 6 → 6.1`. Step 5.56 (the dumps) runs before Step 5: the world summary resolves names against the ledger snapshot, and built first it read last week's (C118: a player minted at the fire "does NOT resolve" on the desk signal). Step 5 runs right behind it — the civic chain starts when summary, audit and beat dump all carry C{XX} (§What Happens After). Step 5.57 is the Oakland week page. Record: `output/run-cycle/c{XX}.json`.

- Running a step's script by hand (`node scripts/buildWorldSummary.js {XX}`, …) is blocked by the PreToolUse hook `scripts/runCycleGuard.js` — Claude Code (`.claude/settings.json`) and codex (`~/.codex/hooks.json`) — while the C{XX} chain is not closed. A closed chain, and a cycle before C116, run anything.
- Steps 3.5 (execution log) and 5.6 (drafter) used to be non-blocking. They now stop the chain until they pass. Step 5.58 still has its two arms: "journal written" and "no journal this week" both pass.
- Step 3 is the builder's fire; the runner's Step 3 only confirms it on the live sheet. Step 4.1 checks the engine review file the session writes; Step 6.1 checks the judgment entries, the HIGH pointer and the reads this fire owes.

## The Chain

### Step 1: /pre-flight
Verify manual inputs are ready — sports feed entries, citizen `Intake` rows (what the fire will do with each pending row: household, single, headed for review), initiative tracker structure, coverage ratings. Business/storyline intake not wired. Pre-flight validates against the repo's engine code, not the deployed version — between a commit and its ship the two can disagree (C109: three duplicate WeekRecords passed here and were refused by PROD @132).

Runner: `node scripts/runCycle.js step 1 {XX}` (runs `gridironCards.js --write-tabs`, then `preflightInputCheck.js --cycle={XX}`).

Gridiron Analytics' Sunday pull (pipeline.111, builder 2026-11-24: "every Sunday before the cycle"): every team card in the sports folder → `output/gridiron/cards.json` and the `<Team>_Player_Data` tab, written whole and read back. A failed pull does not hold the fire; the step detail names it and last week's record stands.

**What pre-flight reads of the fire's inputs (governance.63 Task 3)** — each by the engine's own rule, cited in the script:
- **Mint queue** (`Advancement_Intake1` against the ledger, the map and Business_Ledger): what the fire will do with each row — mint, update, hold (a new citizen missing BirthYear, Neighborhood or RoleType: a warning, the hold is the door's design), ambiguous, or a family / owner row colliding with a citizen (skipped, cleared). **NOT READY:** a cell the door refuses the whole queue for (a ClockMode outside the four, an off-map Neighborhood, an EmployerBizId not on Business_Ledger).
- **Build words in Notes** (the queue and pending `Intake` rows): NOT READY — the door writes Notes into the citizen's log line and LifeHistory cell. "builder" as a trade passes; "the builder", "(builder …", a terminal or helper name, a row id, a session id do not.
- **Time budget:** NOT READY when the checkpoint gate is not armed (`wallBudgetMs`, `tailReserveMs`, `checkpointSaveMs` all above 0), a bench key is set (`checkpointForce`, `checkpointFaultAt`), or a log trim is due with the reserve under 150000.
- **Initiative_Tracker:** the vote engine's own cell check is loaded and run; a row it cannot read sits out the fire (warning, named).
- **Settings a fire throws on:** `cycleCount` must be C{XX−1}; the approval dials are read through the engine's own loader. Either wrong is NOT READY.
- **Sports weeks, folded:** the engine's own weekly fold is run per franchise — two weekly rows where either is a no-games week is NOT READY (the C109 case).
- **Coverage rows** (last Cycle's and this one's): a Domain the rater may not write (its list, `FAITH` included, plus the engine's ruled domains), a Rating that is not a number or is outside -5..5 (warning, named).

**Gate:** READY → proceed. NOT READY → stop and fix. An input tab that could not be read is NOT READY (governance.63), not a warning — re-run. The step's detail carries every team's card line (`Oaks: no players in the folder, tab not written` included) and the count of cards the reader skipped.

### Step 2: /pre-mortem
Scan engine code for determinism violations, dependency chain breaks, sheet header misalignment, cascade risks.

Runner: `node scripts/runCycle.js step 2 {XX} [--since=<date>]` (runs `preMortemScan.js`, output to `output/pre_mortem_scan.txt`).

**Gate:** CLEAN → proceed. CRITICAL → stop and fix. A live tab list that could not be read is CRITICAL (governance.63): the required-tabs check did not run.

### Step 2.5: Hand writes since the last fire — capture BEFORE the fire (G-EC86)

Any sheet cell set by hand after C{XX−1} fired is part of C{XX−1}'s closing state. The only moment that state can be read is now: after the fire, live holds C{XX} values and the correction cannot be derived.

```bash
node scripts/runCycle.js step 2.5 {XX}                                  # engineAuditor --hand-write-check: exit 0 CLEAN · 1 unexplained cells · 2 no audit for the live cycle
node scripts/runCycle.js step 2.5 {XX} --rebase --why "<what wrote them, builder go, backup path>"
```

Diffs `output/engine_audit_c{XX-1}.json` `snapshots.*` against the live tabs (Neighborhood_Map, Crime_Metrics, Civic_Office_Ledger by key). Initiative_Tracker moves are the civic apply — a world event, counted and never rebased. `--rebase` folds the live values into the snapshot and appends a `snapshotNotes` entry; every cell it lists must be explained by a DEPLOY_HISTORY / ROLLOUT "written to live" line first. C108: 143 cells (engine.241 Civis recalibration). C109: 0.

**Gate:** exit 0; a rebase is committed before the fire. A fire before this step ran passes it as `fired-before-check` (engineAuditor exit 2, live already at C{XX}); the record says the C{XX−1} close was not checked (builder 2026-12-05).

### Step 3: Run Cycle
The builder fires `runWorldCycle()` on the live sheet. The engine runs in Google's cloud — nothing here triggers it, and the builder runs nothing else for this chain. Confirm the fire from the sheet, never from a message: `Neighborhood_Map` max Cycle = {XX}, `Engine_Errors` row count.

Runner: `node scripts/runCycle.js step 3 {XX}` — reads `Neighborhood_Map` max Cycle and the `Engine_Errors` row count.

**Gate:** live sheet reads cycle {XX}.

### Step 3.5: Execution log to disk (S456; the engine's own record since engine.358)

The engine writes its own run record to the `Engine_Run_Log` tab at the end of every fire (engine.358, builder 2026-11-23): the run's numbers, its phase timings and every Logger line, as JSON. The step reads the latest `done` record for C{XX} with real timings (a resumed fire's log joined after its checkpointed part) and writes `output/execution_log_c{XX}.txt` — the shape the gate, the review and the reads already parse — plus the record as `output/execution_log_c{XX}.json`. No such record (the fire died before writing, or a PROD older than engine.358) → the old way: the builder exports the log to Drive as `Execution log LIVE {XX}.txt` (or shares a link) and the step fetches it. The rendered log carries no `console.warn` lines (they never reach Logger), so it reports `warnings: 0`.

```bash
node scripts/runCycle.js step 3.5 {XX}                           # fetchExecutionLog --summary: the Engine_Run_Log record; a Drive search by name only when there is none
node scripts/runCycle.js step 3.5 {XX} --file <drive id or url>  # explicit file
```

Output: `output/execution_log_c{XX}.txt`. `--summary` prints phases / totalMs / failed phases / slowest five / warning and error counts. **Blocking since governance.59:** if there is no run record and the log is not on Drive yet, ask the builder to export it; the chain waits.

**Gate:** file on disk with `Execution started` … `Cycle completed`; `failedPhases: []`.

### Step 4: /engine-review
Read world state from sheets. Identify ailments, improvements, incoherence. Produce 7-field briefs per finding. Output: `output/engine_review_c{XX}.md`

**Who reads what (S456 — the chain ships to crons, there is no sift / edition step downstream):**
- `output/engine_audit_c{XX}.json` — `buildWorldSummary` (desk_signal civic lane = every pattern), `cron-civic-run`, `buildCivicOfficeSlice`, `buildJaxSlice`, `tierClassifier`.
- `output/baseline_briefs_c{XX}.json` — **required input** of `cron-civic-run.js` (`mustJson`). A brief that is not a world event reaches the Sunday chain.
- `output/engine_anomalies_c{XX}.json` — `draftEngineReview` (this step's §Anomalies). No cron reads it; `tierClassifier` does only in the legacy edition run.
- `output/carry_forward_c{XX}.json` — no reader by design: the disk copy of the engine's cross-cycle memory (engine.122, third layer), kept for a restore.
- `output/engine_review_c{XX}.md` — pointer only (`buildWorldState` links it; `rheaTwoPass` / `lintCivicPackets` read it). Write it for the next engine session and the civic chain's reader, not for a front page: what is real, what is mechanism, what is routed to engine-debug.

**Hand writes between fires (G-EC86):** done at Step 2.5, before the fire — if it was skipped, the values are gone and the affected briefs/anomalies have to be struck by hand. A fire before Step 2.5 ran no longer holds the week: the step passes as `fired-before-check` and the record says the prior close was not checked (builder 2026-12-05, governance.59 N2). The rule: any sheet cell the builder or this seat set by hand after C{XX−1} fired is part of C{XX−1}'s closing state. Correct the prior audit snapshot (`engine_audit_c{XX-1}.json` `snapshots.*`, add a `snapshotNotes` entry) **before** running the auditor, or the diff files the write as a world event (C107: nine approval-shift briefs and an "Ashford 45→67" anomaly that were the approval rebase). Re-run the auditor after the correction; the run is idempotent.

Runner: `node scripts/runCycle.js step 4 {XX}` runs `engineAuditor.js` (audit + briefs for C{XX}), then `scripts/draftEngineReview.js` (governance.62, builder 2026-11-23): `output/engine_review_c{XX}.md` drafted from the audit, anomalies, briefs, the execution log, Engine_Errors and the Step 2.5 record — every finding in the record's own words with its `finding C{XX}-<i>` id. The session writes only §Calls (per finding: world event, the engine's own fault, or route to engine-debug / a row) in place of the `CALLS-PENDING` line. `node scripts/runCycle.js step 4.1 {XX}` checks the review is newer than the audit and no longer carries that line. A re-draft never overwrites written calls (it goes to `engine_review_c{XX}.draft.md`).

**Gate:** audit stamps C{XX} and is written this run; `baseline_briefs_c{XX}.json` written this run with its `briefs` list at C{XX}; the runner does not read the briefs or anomalies for hand-write artifacts — that is Step 2.5's work, before the fire.

### Step 5.56: Ledger snapshot refresh (S329) — runs BEFORE Step 5

Runs right after Step 4.1 and before Step 5 (governance.63, C118): Step 5's name resolution reads this snapshot. The civic chain's hourly tick waits for the beat dump to stamp C{XX} and for Step 5's summary.

Refresh the disk snapshot that backs every search channel's "most authoritative" shelf (`lib/mags.searchDisk` rank-0 + MCP `search_everything`). Moved here from city-hall-prep Step 1.5 (S329): the refresh must ride the cycle path, not a downstream pipeline — the C101 run logged "refreshed" while the file sat 10 days stale, which is how Discord personas stopped seeing the Richards trade.

```bash
node scripts/runCycle.js step 5.56 {XX}    # dumpLedger.js {XX} --quiet, then dumpBeatTabs.js {XX} --quiet
```

**After the fire (governance.63 Task 4):** with the copies fresh, the step reads what the fire did with its inputs and puts it on its own line. **Fails the step:** a copy missing or empty; anyone with a life line at C{XX} who is on neither the ledger snapshot nor the archive (the dump read the ledger wrong). **Named, for the gap log:** arrivals, births, emergences counted; build words in a life line written at this fire (the builder's call — nothing here edits a life); an initiative or override voted at C{XX} whose phase still says the vote is ahead; a next action dated before C{XX}; coverage rows for C{XX−1} / C{XX} the fire did not take in; Engine_Errors rows for C{XX}; rows the mint door left waiting. Its three live reads wait out a quota refusal in place.

**Gate:** `output/simulation_ledger_snapshot.meta.json` read back shows `"cycle": {XX}` and current `generatedAt`. Never report this step done from the command exit alone.

**Beat-tab dump (pipeline.68 Task 1, S433):** the same seam carries the reporters' world. One free read of the beat tabs (Business_Ledger, Casino_Ledger, Transit_Metrics, Crime_Metrics, Neighborhood_Demographics, Hospital_Ledger, Health_Cause_Queue, Community_Programs, Faith_Organizations, Faith_Ledger, Cycle_Weather, Household_Ledger, Story_Seed_Deck, Story_Hook_Deck, Business_Archive, Chaos_Cars (governance.63: the week page reads the tab's rows, no longer the summary's table) — the list lives in `dumpBeatTabs.js`; count what `meta.json` reports, not this sentence) to `output/beats/*.jsonl`; the prior cycle rotates to `output/beats/prev/` so builders can compute what moved. Every `scripts/build*Slice.js` reads this instead of the crisis lane (Tasks 2–4 of the plan). Same monotonic-stamp rule as dumpLedger.

**Employment_Roster is not a tab read (builder 2026-11-18).** The `Employment_Roster` sheet tab is a frozen March copy; nothing reads or writes it. The dump builds `output/beats/Employment_Roster.jsonl` from the Simulation_Ledger read it already makes (`lib/employmentRoster.js`: an Active citizen whose `EmployerBizId` is a `BIZ-` id — no row for blank, SELF_EMPLOYED, UNTRACKED or Retired), so a hire or layoff the career engine made this Cycle is on the roster the same Sunday. A citizen's employer changes only by the career engine, the mint, or the Advancement_Intake door; `scripts/linkCitizensToEmployers.js` is read-only (preview) and never part of a cycle. Nothing to run or hand-feed for the roster.

**Gate:** `output/beats/meta.json` shows `"cycle": {XX}` (prev C{XX−1}) and one entry under `rows` per tab in `dumpBeatTabs.js` (the list is `BEAT_TABS` + `OPTIONAL_TABS` in the script — 34 entries with `Chaos_Cars` and the three derived files; the runner does not count them, the script aborts on a missing required tab). The runner asks both dumps' exit and that each meta was written by this run — an aborted re-run no longer passes on the earlier copy; a missing tab aborts the script (schema event, not a soft skip). `Employment_Roster` counts in `rows` as a derived file (with `LifeHistory_Log`, `Lived_Events`), not a tab. The runner also fails the step on a roster of zero workers, or a roster worker at a `BIZ_ID` the dumped `Business_Ledger` does not hold (`rosterGate` in `scripts/runCycle.js`) — the dump read the ledger wrong; fix before going on.

### Step 5: /build-world-summary
Read Riley_Digest (3 cycles), Sports Feed (3 cycles), civic production log (if exists), and engine review output. Produce factual world summary. Output: `output/world_summary_c{XX}.md`. Ingest to world-data Supermemory. The writer also emits `output/desk_signal_c{XX}.json` (engine.76 W5 half 1) — per-desk signal partition, pointers only, consumed by `/desk-slice` and the headless writer-wakes.

**Ingest (S432 — this is the cycle-time write, not post-publish's):** the summary and its `Snapshot:` line go into the `world-data` container here, tagged `wd-summary` / `wd-snapshot`. Before S432 the only ingest lived in `/post-publish` Step 2c (`--type edition` only), so cycles without an edition (C103–C106) never reached world-data and `search_world` answered from C102. Post-publish 2c stays as the re-ingest on publish; run both.

```bash
node scripts/runCycle.js step 5 {XX}    # buildWorldSummary.js {XX}, then the two world-data POSTs (wd-summary, wd-snapshot)
```

**Gate:** the writer exits 0, summary and desk signal are both written this run, the signal stamps C{XX}, the summary carries the C{XX} neighborhood snapshot + both POSTs return a doc id (recorded in the chain record). The 60-second timeout per POST is load-bearing: C110 (2026-10-04) the two POSTs hung 17:12→22:07 with no timeout, and every step behind them (5.55, 5.56) sat for five hours while the 17:17 tick launched the civic chain on a c109 beats dump.

### Step 5.57: The Oakland week page (builder 2026-11-14; its own step since governance.63, C118)

`node scripts/runCycle.js step 5.57 {XX}` — runs right behind Step 5, once its inputs are on disk (beats + ledger snapshot from 5.56; chaos cars from the dump's `Chaos_Cars` rows, or the summary's table when the dump has none). Nothing here can hold the chain: the step passes either way and its line reads `built + PASS C{XX} — publish it` or `NOT ready (…) — last week's page stays up`, naming the first check failures. The step also looks at the page file itself (written this run, whole); the build writes it beside the old page and renames it over. A chain that closed before this step existed (C116–C118) is refused it. A by-hand rebuild is the same two commands:

```bash
node world-view/build.js          # rebuilds world-view/oakland-week.html from output/beats (Step 5.56); world_summary_c{XX}.md only as the chaos fallback
node scripts/worldViewCheck.js    # must end: PASS world-view C{XX}
```

Before the publish, the phone run (world-view work list M4; not part of the step, it holds nothing): `node scripts/worldViewSmoke.js world-view/oakland-week.html` — headless Chrome at a phone's size; it must end `SMOKE PASS`. It ran 10 and 13 minutes on a busy machine (2026-12-13), past a foreground command's limit: run it in the background and give it 15 minutes or more. A `skipped (the week has no such row)` line is not a failure. `SMOKE FAIL … browser has been closed` is a run that was cut (a timeout killed it), not a page failure: run it again. Any other `SMOKE FAIL`: do not publish; last week's page stays up, one line in the gap log.

Then publish `world-view/oakland-week.html` to the link in `world-view/README.md` (Artifact tool, `url` = that link; the tool wants the artifact read once in the session before it will publish to it). Publish any time after Step 5.57 reads PASS and the phone run ends `SMOKE PASS` — the close need not have passed.

- The build log's `chaos cars:` line names the week's chaos vehicles and their streets. `no world summary for C{XX}` on that line means Step 5 did not land.
- Check fails or publish refused: leave last week's page up, say so in the close message, one line in the gap log. No retry loop.
- The page only reads. It shows the week as the engine left it; what citizens say on the days after is not on it until the next fire.

### Step 5.5: Neighborhood texture (citizen perception — research.19 T2)

Translate the cycle's per-hood engine signal into the lived particulars a resident would *notice* — the shared, frozen perception artifact the citizen-wake loop reads. **Wake-input only — never published, never canon.**

```bash
node scripts/runCycle.js step 5.5 {XX}    # buildNeighborhoodTexture.js {XX}
```

Reads the same Riley_Digest + Neighborhood_Map sources as Step 5 (structured, not the world_summary markdown) **plus the engine's own `Story_Seed_Deck` for the cycle (v1.1.0, S456, Mike-direct)** — each seed's human clause per hood, names scrubbed, phase words and scores translated, hooks deliberately excluded (desk guidance, not what a resident sees). Runs ONE batched DeepSeek generation (~21 short blocks), deterministic real-name blocklist sweep (fail-loud). Output: `output/neighborhood_texture_c{XX}.md`, frozen for the cycle. Hoods with no engine signal get a quiet-week line (no invented drama). `TEXTURE_DEBUG=1` prints every hood's source bundle to stderr. C107 before/after: 8 → 15 of 22 hoods with signal; citizens waking into the quiet line 360 → ~80. The cron `citizen-wake.js` reads each citizen's hood block via `loadNeighborhoodTexture` and injects it as `Around your neighborhood:`. Adds one cheap LLM gen/cycle; degrades gracefully (wake omits the line) if absent.

**Gate:** file written this run, exit 0, and the script's wording check clean. A system word or bare decimal in a hood's text (`possible metric/system-word leak`) stops the step once — re-run it, the text is regenerated whole. A second warned run passes as `warned` with the hoods named; put one line in the gap log.

### Step 5.55: Voice disposition cache refresh (engine.43 T2)

Refresh the live disposition cache the citizen-voice agents boot from — one file per voiced citizen, derived from post-cycle `DialState` via the same `citizenDials.disposition()` call the wake loop uses. **Wake/interview/Discord-input only — never supersedes IDENTITY.md ESTABLISHED CANON.**

```bash
node scripts/runCycle.js step 5.55 {XX}    # refreshVoiceDispositionCache.js --live {XX}
```

Output: `output/voice-disposition-cache/<POPID>.md` (phrase + `Refreshed: c{XX}` stamp). Agent-count-agnostic — picks up any `.claude/agents/citizen-voice-*/IDENTITY.md`. Voice agents fail open to their authored IDENTITY.md disposition if a cache file is missing.

**Gate:** All cache files' `Refreshed:` stamp shows c{XX}.

### Step 5.58: Civis Systems Journal (pipeline.68)

One first-person entry a Cycle from Elias Varek (POP-00789): the Step 4 audit's patterns translated into Civis terms, the beat dump's week-over-week movement, his own prior entries. He publishes; no sheet is read or written. One model run (Sonnet 5.5 first, DeepSeek behind the same gate, both on the OpenRouter key). The only external write is his own page.

**Run after both inputs carry C{XX}:** `output/engine_audit_c{XX}.json` (Step 4) and `output/beats/meta.json` (Step 5.56), with `output/beats/prev/meta.json` at the Cycle the audit names as `previousCycle`. The script checks all three and refuses on a mismatch.

```bash
node scripts/runCycle.js step 5.58 {XX}    # civisJournal.js --cycle {XX}; the runner reads the outcome table below
```

Never pass `--dry-run` here — a dry run calls the model and writes neither the page nor the artifact.

**Read the last stdout line and stderr, then the files. The exit code is not the gate** — `model-failure` and `assertion-failure` exit 0 and leave no journal files. A writer whose entry fails the gate is shown the entry and the failure and rewrites it, twice at most, before the fallback is tried; every entry the gate turned back is kept in `output/civis-journal-failed/civis_journal_c{XX}.failed.json` (pipeline.109).

| What it printed | Exit | Meaning | Do |
|---|---|---|---|
| `{"path":…,"record":…}` | 0 | entry written, page appended | check the files (gate, first arm) |
| `{"skipped":"already-recorded"}` | 0 | this Cycle's pair is already on disk; nothing written this run | check the files (gate, first arm) |
| `{"skipped":"model-failure"}` | 0 | neither route produced an entry | re-run once; a second skip = no journal this week |
| `{"skipped":"assertion-failure"}` | 0 | at least one entry was written and none passed the prose gate (stderr lists why) | re-run once **only** if stderr also shows `Civis Sonnet failed or returned invalid output` — his first writer never got a turn; otherwise no re-run, the week has no journal |
| `civisJournal failed: valid --cycle N required` | 1 | the command was mistyped | fix the command |
| `civisJournal failed:` … `cycle mismatch` / `demographics beat dump missing` / `ENOENT` | 1 | the audit or the beat dump is missing or on another Cycle, or `prev/` is not the prior Cycle | fix the step that owns the input (Step 4 or 5.56) and re-run |
| `civisJournal failed: audit has no patterns` | 1 | a quiet audit — nothing for him to read | not a fault; no journal this week |
| `civisJournal failed: audit target absent from current beat dump: <name>` | 1 | a pattern names a place or initiative the dump does not carry — a code/data defect; re-running the dump reads the same tabs | file the defect with the name; no journal this week |
| `civisJournal failed: page recall` / `Civis page append failed` | 1 | his page could not be read or written | re-run as is — the page write is keyed per Cycle and cannot double |
| `civisJournal failed: journal artifact collision` | 1 | a file pair for this Cycle carries another key | stop and read the two files before touching them |

**Gate — one of two, and say which:**
1. **Journal written:** both `output/civis-journal/civis_journal_c{XX}.json` and `output/civis-journal/civis_journal_c{XX}.md` exist, and the JSON reads `"cycle": {XX}`, `"replayKey": "POP-00789:C{XX}:journal"`, `"pageCustomId": "cp-POP-00789-c{XX}-journal"`.
2. **No journal this week:** the outcome is one of the table's no-journal rows, neither file exists, and the Step 6 gap log carries one line with the printed reason.

Anything else — files with the wrong keys, one file of the pair, a failure not on the table — is not a pass.

**Either arm passes the step.** The chain continues at Step 5.6 on either arm; anything else stops it. With no journal, the delivery run sends nothing for that Cycle (never an older entry). Do not loop on it and do not hand-write an entry.

Reader: `scripts/deliver-articles.js` (`journalFor`) — whichever delivery run sends a Pulse also sends the journal of that Pulse's Cycle, once. Plan: `docs/plans/2026-09-07-beat-slices-from-sheets-plan.md` §Design Revision 2. Step review: `output/antigravity/2026-10-01-review-run-cycle-civis-journal-step.md`.

### Step 5.6: Content-ledger drafter (engine.49 T4)

Draft condition-gated Event_Content_Ledger rows from what this cycle actually produced (Story_Seed_Deck seeds, Neighborhood_Map pressures, Cycle_Seeds weather/holiday). Cheap-helper LLM (OpenRouter deepseek default), never premium tokens.

```bash
node scripts/runCycle.js step 5.6 {XX}    # draftContentRows.js --cycle {XX} --apply
```

Validation is parity-by-execution — every candidate runs through the real `loadEventContentLedger_`, so a row the loader would skip is never written. Caps 10/3/2 + dedup + `auth:auto` provenance; rows land `Active=yes` (T4 auto-active — the fail-closed loader is the standing guard, `Active=no` in-sheet is Mike's kill switch). Script prints a draft report (written / invalid / dup / capped) and readback-verifies the append. If OpenRouter is unreachable it exits 1 with `ERR`. **Blocking since governance.59:** the chain waits; re-run the step once OpenRouter answers, and note the miss in the Step 6 gap log.

Plan: `docs/archive/plans/2026-07-06-content-ledger-auto-authoring.md` (engine.49).

**Gate:** Draft report printed; on `--apply`, script exits 0 with rows verified (0 written is a valid outcome on a quiet cycle).

### Step 5.7: Initiative packets refresh (G-PREP1)

Refresh the derived initiative JSON from the live sheet so downstream skills never read stale phases (C100: `initiative_tracker.json` carried past-cycle nextActionCycle values while the live sheet had moved on).

```bash
node scripts/runCycle.js step 5.7 {XX}    # buildInitiativePackets.js {XX}
```

**Gate:** `output/initiative_tracker.json` regenerated this run (mtime is this session).

### Step 5.8: Desk packets + base_context refresh (S311)

Rebuild `output/desk-packets/base_context.json` + `truesource_reference.json` + `citizen_archive.json` at cycle time. Before S311 this only fired at post-publish Step 5b, so every cycle-run left base_context stale (Discord bot's `lib/mags.js loadWorldState()` reported the prior cycle) until the next edition published. Same gap-shape G-PREP1 closed for initiative packets at Step 5.7. **S502 (research-build):** the script no longer generates the 9 per-desk packet JSONs (`{desk}_c{XX}.json`) — that fed the 6-desk-agent `/write-edition` pipeline, frozen since S313 and archived; confirmed no live reader anywhere. These three files are the only outputs anything still reads (buildWorldState.js's canon fold, the citizen-loop, the dashboard, cron-civic-run.js).

```bash
node scripts/runCycle.js step 5.8 {XX}    # buildDeskPackets.js {XX}
```

**Gate:** `jq '.baseContext.cycle' output/desk-packets/base_context.json` matches `{XX}` — the field is **nested**; top-level `.cycle` returns `null` and false-alarms (G-P-C99-1). Post-publish Step 5b stays — it re-refreshes after publication so edition-coverage data lands; the script is idempotent.

### Step 5.85: World-state fold (engine.76 W3)

Fold the cycle's cron-consumer inputs into the single artifact the 24/7 loops read — `output/world_state.json`. Deterministic assembler, no LLM: live Riley_Digest orientation + base_context canon (staleness-flagged) + Step 5.5 hood blocks + Step 5.55 dispositions + pointers to the deep artifacts. Consumers: mags-discord-bot / discord-reflection (`lib/mags.loadWorldState`), citizen-wake + citizen-exchange (`lib/wakePerception.loadNeighborhoodTexture`), cron-desk-writer fallback path. All consumers fail back to the pre-W3 per-file reads if the fold is absent or cycle-mismatched.

```bash
node scripts/runCycle.js step 5.85 {XX}    # buildWorldState.js {XX}
```

**Gate:** Script prints `wrote .../world_state.json` with cycle {XX} + hood/disposition counts, and `canon current` — not `canon STALE`, not `canon absent`. Size is the tell: the correct fold was 34.6KB at C107 and C108 (keys `canon, hoods, meta, orientation, pointers`); ~5KB means canon-less.

**Ordering, G-PF25 (S407) — this step was 5.57 and ran BEFORE Step 5.8.** It folds the `base_context.json` that 5.8 produces, so following the documented order exactly wrote a 5,465-byte `world_state.json` (correct: 55,684) carrying the note `canon absent: base_context.json unreadable — ENOENT`, and exited 0 while doing it. `world_state.json` is the one artifact every 24/7 loop reads, so all of them ran on a canon-less world for the rest of the cycle. Moved here, after 5.8. The script now also refuses to write on absent canon rather than exiting 0 — a missing fold makes consumers fall back correctly, a gutted one does not. Verified no reverse dependency: `buildDeskPackets` does not read `world_state.json`, and nothing between the old and new positions does either (only `lib/mags.js` and `lib/wakePerception.js` read it, both cron-side).

### Step 6: Gap Log Close (engine-sheet)

Run the mechanical baseline audit and append judgment-layer entries.

```bash
node scripts/runCycle.js step 6 {XX}    # engineCycleAudit.js {XX} --write
```

**Run-order dependency (G-EC1):** this step reads `engine_audit_c{XX}.json` from Step 4 — the script now aborts with a clear message (no gap log written) if the file is missing, instead of filing a false-HIGH `audit-input` finding. If it aborts, run Step 4 first.

Writes `output/production_log_run_cycle_c{XX}_gaps.md` (that is the script's actual filename — the older `production_log_c{XX}_run_cycle_gaps.md` spelling in this file was never what it wrote) with `[mechanical]`-tagged entries across 5 detector classes (`writeback-drift`, `math-anomaly`, `cross-cycle-debt`, `determinism-break`, `header-drift`). 4 V2-runtime classes (`phase-skip`, `cohort-collision`, `phase-ordering`, `silent-fail`) appended as stubs — they need an engine-run-log ingest path that doesn't exist yet.

`header-drift` (S202 build) is a structural class — runs against repo state vs `schemas/SCHEMA_HEADERS.md`, flags writers whose field-name lookups or `setValues()` ranges don't match live headers. Self-test: `node scripts/engineCycleAuditTest.js` (synthetic fixture validating the detector would have caught the S201 Story_Seed_Deck/Story_Hook_Deck drift). Plan: `docs/plans/2026-05-05-writer-header-alignment-detector.md`.

After the script runs, engine-sheet appends `[judgment]` entries below the `<!-- end mechanical pass -->` footer marker. The script preserves anything below that marker on re-run, so judgment entries survive a re-audit pass.

Coder-persona voice for judgment entries: terse, mechanical, commit-message style (no narrative prose). G-EC{N+} numbering continues from the mechanical pass.

If 0 mechanical entries observed: file states "0 mechanical gaps observed" with cycle headline metrics for context (vs being absent, which would be ambiguous). Engine-sheet judgment review still recommended.

**Gate:** File exists on disk. ROLLOUT pointer added under `Edition Post-Publish` for any HIGH-severity findings: `RUN-CYCLE C{XX} GAP LOG — S{N} (engine-sheet), N entries, severity`.

**Reads this fire owes (builder 2026-11-07):** `node scripts/docLoopStatus.js --due` prints every ROLLOUT §2 row naming this fire, both terminals (the PIN still names C{XX} as the next fire until session-end moves it). Read each on live; then flip its row or re-date it to the next fire. The row is the only record of the read.

### Step 6.1: Close

```bash
node scripts/runCycle.js step 6.1 {XX}
```

**Gate:** `[judgment]` entries below the end-of-mechanical-pass marker (or the file states "0 mechanical gaps observed"); the ROLLOUT `RUN-CYCLE C{XX} GAP LOG` pointer when HIGH > 0; `docLoopStatus.js --due` prints `DUE AT C{XX}: 0 read(s)`. Passing it closes the chain, and the hook lets step scripts run by hand again.

Plan: `docs/archive/plans/2026-05-03-run-cycle-gap-log-surface.md` (Phase 2 done S199; Phase 3 validation runs at next /run-cycle invocation).

## What Happens After — the crons (S456; no sift, no manual edition chain)

The civic.47 `Civic_Action_Ledger` beat export is conditional on an approved, installed sheet schema and an explicit pilot flag. The ordinary beat dump and current civic crons do not enable that flag. Before switching a schedule, verify the journal readback, the binding ballot reader, resource reservation recovery, the approved authority policy and the composed sandbox receipt; a local intent or dry run cannot stand in for those checks.

Nothing downstream is hand-run. The artifacts this chain leaves on disk are read by the scheduled jobs in `crontab -l`:

| Artifact | Cron consumers |
|---|---|
| `output/world_summary_c{XX}.md` | `cron-desk-run` (06:15 angle / 13:15 report / 18:15 write, Mon–Fri), `cron-desk-writer`, `cron-civic-run` (Mon–Thu datawake, Sunday chain), `cron-saturday-run`, `notebooklmDailyNews` (08:00), `newsroom-digest` (06:00), every `scripts/build*Slice.js`, `lib/mags.js` (Discord), `lib/getCurrentCycle.js` |
| `output/desk_signal_c{XX}.json` | `cron-desk-run`, `newsroom-fanout`, `cron-civic-run`, the desk slices (economic / safety / civic-domain / evening / Hal / Anthony / P Slayer / Jax), `stink-scanner` |
| `output/engine_audit_c{XX}.json`, `output/baseline_briefs_c{XX}.json` | `cron-civic-run` (briefs are a **required** input), `buildCivicOfficeSlice`, `buildJaxSlice`, `civisJournal` (Step 5.58) |
| `output/beats/*.jsonl` (+ `prev/`) | economic / faith / health / safety / schools / transit / environment slices |
| `output/civis-journal/civis_journal_c{XX}.md` + `.json` | `deliver-articles` — rides the Pulse of the same Cycle (Saturday 16:30; the weekday 18:45 run catches it if the Pulse is still inside its window) |
| `output/neighborhood_texture_c{XX}.md`, `output/world_state.json` | `citizen-wake` (07:30 / 12:30 / 21:30), `citizen-exchange` (17:00), `discord-reflection`, `lib/wakePerception`, `lib/mags` |
| `output/simulation_ledger_snapshot.jsonl` | `lib/mags.searchDisk`, MCP `search_everything`, `canon-name-check` |
| `output/initiative_tracker.json`, `output/desk-packets/*` | civic office datawakes, desk agents |
| `output/voice-disposition-cache/*.md` | no cron. The four citizen-voice agents read their file at boot when one is called for an interview; the wakes compute disposition live from the dials |
| `output/initiative-packets/*`, `output/desk-packets/truesource_reference.json` | no cron. The legacy city-hall and edition runs only (workspace builders, Rhea's two-pass) |

**City hall runs before the fire (civic.52, builder 2026-12-07: "City hall runs before the cycle").** From hall c120 (Sun 2026-12-20, before the C121 fire) the hall that read Cycle K runs at the end of week K: the Sun 14:30 slot (21:00 retry), or Step 1 of the C{K+1} chain, which starts it (`--pre-fire`) when it has not run and is NOT READY until it has written the tracker — re-run Step 1 about 10 minutes later. A hall stopped by its own checks passes as `no-hall` (the fire goes; that week has no hall). The hourly tick starts no hall, and no hall runs after the fire it should feed or on the day of its own fire. Desks in week C read hall C−1 — the one the fire ran. Plan: `docs/plans/2026-12-07-city-hall-before-the-fire.md`. The civic.42 paragraph below holds for halls before the cutover (c119 and older) only.

**The civic chain keys off the fire (civic.42).** Besides the Sunday slots (14:30, retry 21:00), the hourly tick starts the chain the first hour `world_summary_c{XX}.md` + `engine_audit_c{XX}.json` are both on disk **and `output/beats/meta.json` stamps C{XX}** (G-EC44, C113: the pair landed at 23:10, the beat dump at 00:30, and the 23:17 tick ran the hearing on the C112 dump and killed the directive — same shape as C110) and no prep record exists, so a fire at any hour gets its hearing before the 6h cutoff apply. **Run Step 5 in the same minute as Step 5.56** (5.56 first), before anything slow. A chain holds `output/cron-civic/chain_c{XX}.lock`; the tick yields and a second chain exits clean while it lives. Do not hand-run the chain after writing those two files — the tick will; check `logs/civic-cron.log` for `launched the chain`.

**The acceptance test is the next unattended cron run, not a hand-driven demo.** If a step above fails, the cron that reads its artifact runs on the prior cycle — say which one in SESSION_CONTEXT.

Texture gap closed S456: `buildNeighborhoodTexture` v1.1.0 reads `Story_Seed_Deck`, so an initiative under construction or a household moving in reaches the hood block. Still open on the citizen side: the seeds name the citizens involved (who moved, who is climbing), and the wake does not yet tell that citizen their own event — that is a `citizen-wake` change, not texture.

## Legacy Reference

The following scripts were part of the old inline pipeline. Not called by this skill but preserved for future use:

- `scripts/buildDeskFolders.js` — per-desk workspace folders
- `scripts/buildInitiativeWorkspaces.js` — per-initiative workspace folders
- `scripts/buildVoiceWorkspaces.js` — per-voice-agent workspace folders
- `scripts/buildDecisionQueue.js` — pending decisions for voice agents
- `scripts/checkSupplementalTriggers.js` — supplemental edition candidates

## Sheet Access

Service account via `lib/sheets.js`. Spreadsheet ID from `.env`.
