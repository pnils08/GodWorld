# Adversarial Review: Remaining Media Crons & Cross-Cron Interactions (C117)

- **Date**: 2026-11-29
- **Lane**: `agy` (Antigravity)
- **Scope**: Remaining scheduled media crons (`crontab -l`) and supporting paths not covered by `pipeline.121` — `cron-desk-run.js` (Nia weekly / Tamsin / Ines / UTC suffixes), `preSaturdayCoverageSweep.js`, `compactCycleOutput.js`, `notebooklmDailyNews.js`, `deliver-articles.js`, `cron-rhea-gate.js` + `articleContamination.js`, `sweepCanonIngest.js`, `cron-lore-run.js` + `loreTargetSelect.js`, `gridironFeedQuestions.js` + `gridiron.js`, `newsroom-digest.js`, `newsroom-fanout.js`, `undockedHealthcheck.js` + `cron-undocked-run.js`, and `moltbook-heartbeat.js` — checked against C117 rotated logs (`logs/*.1.gz`–`.4.gz`). Read-only on code.
- **Verdict**: **HOLD** *(four live silent failures/crashes observed directly in C117/C112 logs: `undocked-digest` / `nia-rook-weekly` 100% dead on Saturday; `compactCycleOutput.js` crashing mid-unlink and stranding `c107`–`c112`; `preSaturdayCoverageSweep.js` misreading W1 `_story.md` and silently rewriting Rhea-`flagged/` drafts into `staged/`; and Tamsin re-staging/re-delivering yesterday's file after an empty OpenRouter write.)*

---

## Priority 1 — Live Failures & Data/Canon Corruption (Verified in Logs)

### 1. [CRITICAL] `undocked-digest` (`nia-rook-weekly`) is 100% broken at Wake 1 ANGLE on Saturdays
- **Pointers**: `scripts/newsroom-wake-packages.json:1237`; `scripts/cron-desk-run.js:221-223, 1321-1330, 1348-1352, 1899-1914, 2294-2305, 2421-2435`; `scripts/livedExperiencePacket.js:372-389`; `scripts/buildNiaSlice.js:276-332`.
- **Mechanism**: Adding `seatFile` to `nia-rook-weekly` sets `FREE_ANGLE = 'free-rows'`. At `cron-desk-run.js:2303`, only `desk === 'undocked'` passes `{ week: undockedRecordLines(lane) }` — `desk === 'undocked-digest'` is excluded, and `weeklySlice` has no `prewrite` field, so `buildFreeAnglePacket` sees `known.length === 0` and throws `Fatal: free W1 Packet has nothing on the record to show the seat` (`livedExperiencePacket.js:389`). *(Note: simply matching `'undocked-digest'` at `:2303` is insufficient because `undockedRecordLines` reads `e.handle`, whereas `loadLane` at `:1351` returns `[weekly]` which carries `.story`, not `.handle`; also `cron-desk-run.js:2421-2435` overwrites `weeklySlice.story` with `ownPlan`.)*
- **Input → Wrong output (verified in `logs/undocked-weekly.log.1.gz`, Sat Nov 28)**: `08:15` ANGLE crashed with `Fatal: free W1 Packet has nothing on the record to show the seat`; `09:15` REPORT and `10:15` WRITE aborted with `no angle artifact`. C117 produced zero weekly UNDOCKED digest and zero weekly pilot `Citizen_Media_Usage` credits.

### 2. [HIGH] `compactCycleOutput.js` double-walks nested `cron-civic/*` dirs, crashes mid-unlink, and strands half-compacted cycles forever
- **Pointers**: `scripts/compactCycleOutput.js:32-49, 73-89, 149-157, 187`.
- **Mechanism**: `SOURCE_GLOBS` lists `'cron-civic'` alongside its own subdirectories `'cron-civic/packets'` and `'cron-civic/packs'`. Because `walk()` recurses into subdirectories (`:84`), every file under `packets/` and `packs/` appears twice in `groups[cycle]`. `compactCycle()` tars and verifies the duplicate list (`579` entries), then loops `for (const abs of files)` (`:149`), unlinking the file on visit 1 and throwing `ENOENT` at `fs.statSync(abs)` (`:150`) on visit 2. Subsequent runs hit `already = fs.existsSync(archivePath(n))` (`:187`) and skip the cycle permanently.
- **Input → Wrong output (verified in `logs/cycle-compaction.log.1.gz`, `.2.gz`, `.4.gz` & `output/archive/cycle-output/c112.tar.gz`)**: Cycles `c107`–`c112` all failed at `civic-office-baylight-authority_pending_decisions_c<N>.md`. `c112.tar.gz` contains **579** entries with **25** duplicates, while files later in the walk (e.g. `output/exchanges/`, `output/notebooklm/daily/c112/`, `output/slices/c112/`) remain un-deleted on disk and permanently skipped.

### 3. [HIGH] `preSaturdayCoverageSweep.js` scans W1 `_story.md` instead of W2 `_packet.json`, misses hyphenated desks, and rewrites Rhea-`flagged/` drafts into `staged/`
- **Pointers**: `scripts/preSaturdayCoverageSweep.js:70-101, 153, 166, 183-186, 201-216, 218-226`.
- **Input → Wrong output (verified in `logs/pre-saturday-sweep.log.1.gz` & `output/pre-saturday-sweep-status.json`, Sat Nov 28)**:
  1. `loadReportComplete` (`:72`) matches `_story.md` (created at W1 ANGLE), not `_packet.json` (created at W2 REPORT). Thus `civic_c117_noah-tan` (which intentionally exited W1 with `pass: true`) triggered `--stage=write` and was falsely flagged `stillUncovered`, and `sports_c117_p-slayer` (whose W2 had failed on Sheets 429) had `--stage=write` run without `--stage=report`, crashing with `Fatal: no packet artifact` and burning its retry.
  2. `isCovered` (`:91-101`) checks only `staged/`, ignoring `flagged/`. After `reconcileRheaDisposition` filed `business-desk` and `freelance-firebrand` into `flagged/`, the sweep immediately treated both plus `luis-navarro` as "uncovered", ran fresh W3 writes, and staged all three without `/sift` review. (Prefix `startsWith` also blinds multi-run seats `tamsin-pruitt`/`ines-sorensen`/`nia-rook` once their first cycle filing stages.)
  3. `:72` `^([a-z]+)_c` rejects hyphens (`undocked-digest`), `:183-186` returns early without refreshing `pre-saturday-sweep-status.json`, and `:216` saves `attempted` only after the whole loop.

### 4. [HIGH] Tamsin/multi-run stale `draftPath` re-stages yesterday's article on empty W3 output + W1 burns `lives_covered.json` early
- **Pointers**: `scripts/cron-desk-run.js:3236-3237, 3403-3405`; `scripts/cron-desk-writer.js:1809-1810, 1855-1856`; `scripts/buildLivesSlice.js:462-465`.
- **Mechanism**: `cron-desk-run.js:3236-3237` reuses a cycle-only `draftPath` without unlinking any prior day's file before spawning `cron-desk-writer.js`. When the writer exits `0` with `no section produced` (`OpenRouter returned empty`), `fs.existsSync(draftPath)` (`:3405`) succeeds on yesterday's file. Meanwhile `buildLivesSlice.js:462-465` records covered citizens in `lives_covered.json` during W1 (`06:15`), before W3 (`18:15`) writes.
- **Input → Wrong output (verified in `logs/newsroom-fanout.log.1.gz:2795, 3551-3575`, `output/article-delivery-state.json:450, 454`)**: On Wed Nov 25, Tamsin's W3 writer returned empty, yet `cron-desk-run.js` re-staged Tue Nov 24's identical `Manjit Singh` draft (`sha256 ce184e04...`) as `staged-0018.md`, delivered it to Discord a second time, and `canon-daily` upserted it to Supermemory under a second `customId`; meanwhile the 9 citizens from Nov 25's W1 (`Terrence Wussin`, `Sarah Corliss`, etc.) stayed permanently burned in `lives_covered.json`.

---

## Priority 2 — Canon Leaks, Gate Gaps & Silent Drops

### 5. [HIGH] `notebooklmDailyNews.js` leaks `flagged/history/` superseded drafts & strips router signals before `detectMaterialSignals`
- **Pointers**: `scripts/notebooklmDailyNews.js:191, 279-303, 445-488, 710, 995, 1129, 1164, 1218-1236, 1335-1359, 1456-1462`; `scripts/reconcileRheaDisposition.js:283-284`.
- **Input → Wrong output**:
  1. `collectNewsroomArtifacts` (`:279-283`) recursively walks `flagged/` matching `/(?:^|\/)(?!.*\.flags\.json$).*\.md$/`. When `reconcileRheaDisposition.js:283` archives superseded drafts to `flagged/history/*.superseded-failure.<stamp>.md`, `walkFiles` ingests them as live `FLAGGED` articles while `:300` ignores `.flags.superseded-failure.*.json`.
  2. `:1129` runs `stripDailyNoise()` (which deletes `## Civic Decisions` and `## Engine Review Findings`) *before* passing `worldSummary` to `detectMaterialSignals(worldSummary)` at `:1164`, so `CIVIC_DECISIONS` and `ENGINE_HIGH_SEVERITY` signals in `notebooklmDailyRouter.js:333-336` never trigger.
  3. `buildSourcePack` (`:457-488`) omits `exchangeSources` and `dailyConfig.worldSummary` from the pack hash, and `isCompletedManifest` (`:445-454`) ignores `opsReportDelivered`, causing no-op skips when only exchanges or ops-report state changed; `:191` ignores any aired manifest `<12h` old; `:710` lacks `cycleFromName` on `exchangeSources`; `:1456-1462` has no retry on `audio create`; `--resume-latest-audio` (`:1335-1359`) drops `audioPresentation` and passes current `cycle` to `deliver()`.

### 6. [HIGH] `deliver-articles.js` delivers briefs rejected by canon compile, drops failed Discord posts silently, & drops `undocked-digest` metadata
- **Pointers**: `scripts/deliver-articles.js:38, 48-51, 65-74, 91-95, 100, 104-129, 141-143, 151-155`; `scripts/notebooklmPush.js:313-356`.
- **Input → Wrong output**:
  1. `post()` (`:91-95`) writes `state.delivered[key]` only if `ok` is truthy, but callers (`:126-128, 141-143, 151-154`) unconditionally increment `posted++` and log `delivered: <name>`. On Discord 429/failure, stdout claims delivery and exits `0`, and `--hours=8` permanently skips the item 24h later.
  2. `:104-129` delivers every `.staged*.md` including `isCodeRenderedBrief` briefs skipped by `cron-saturday-run.js` (e.g. `business_c117_business-desk` posted Sat `16:30`).
  3. `:141` posts `editions/cycle_pulse_c*.txt` without `readerCopy()`, `:48-51` fails on hyphenated desks (`undocked-digest` → `? desk | C?`), `:65-73` reads an overwritten `<base>.flags.json` on suffixed flagged files, `:38` ignores `--hours 24` (requires `=`), `:100` leaks `/tmp/articles-*` dirs, and the 8h window leaves gaps after Sat `16:30` (`lore_c117_keisha-ramos-deep-dive-y3c13.staged.md` at Sat `19:22` is absent from `article-delivery-state.json` and misses Sun `12:45`) and Sun `12:45`.

### 7. [MEDIUM-HIGH] `cron-rhea-gate.js` re-scans contamination against W2 `packet.json` instead of W3 `.state.json`, & `articleContamination.js` stops at `***`
- **Pointers**: `scripts/cron-rhea-gate.js:825-830`; `scripts/articleContamination.js:90-97`.
- **Input → Wrong output**:
  1. `cron-rhea-gate.js:825-829` loads `worldLeakPacket` from `PACKET_FILE` (`--packet`, W2 `packet.json`) instead of `ARTICLE_PACKET_FILE` (`--article-packet`, W3 `.state.json`). W2 `packet.json` lacks `known`, `manifest.approvedFacts`, `workerAnswers`, and Ines's `cp-POP-...` page citations, so phrases grounded in W3 can fail `cron-rhea-gate.js:830` even after passing `cron-desk-run.js:3423`. Line `:830` also hardcodes a regex `/civic|firebrand|delaine|navarro|reyes|torres/i` that omits `lila-mezran`, `noah-tan`, and `trevor-shimizu`.
  2. `articleContamination.proseOnly` (`:93`) splits on `/^\*{3,}\s*$/m`, silently skipping contamination checks on any article text after a `***` Markdown rule.

### 8. [MEDIUM-HIGH] `sweepCanonIngest.js` permanently orphans partial multi-chunk files & ignores edited Drive docs (`+ /v3/documents` deprecation)
- **Pointers**: `scripts/sweepCanonIngest.js:41-42, 66-84, 144, 155-163`; `scripts/cron-saturday-run.js:316-333, 383, 395-396` vs `1770`; `logs/canon-daily.log.1.gz`.
- **Input → Wrong output**:
  1. `sweepCanonIngest.js:144` checks only `!existing.has(customIdFor(f.id, 1))`. If a >40k-char file writes chunk 1 and fails on chunk 2+, the next weekly run marks it `present` and never ingests chunks `2..N`. Updates to existing Drive docs (`modifiedTime` fetched at `:105`) are also ignored forever.
  2. `:41-42` breaks on `--limit=5` or bare `--limit` (`NaN` disables the cap); `:66-84` has no socket timeout or retry.
  3. Live `logs/canon-daily.log.1.gz` recorded `HTTP 402: Text tokens limit reached` on Tue Nov 24 plus deprecation notice `POST /v3/documents is deprecated. Use POST /ns/{namespace}/document.` — and `cron-saturday-run.js:395` vs `:1770` has an unresolved docstring contradiction on whether `/v3/documents` no-ops or appends `"old\n\n---\n\nnew"` on existing `customId`s.

---

## Priority 3 — Other Media Cron Bugs (UTC Drift, Cursors, Canary, Heartbeat)

### 9. [MEDIUM] Systematic UTC vs Central date bugs across media crons running at 18:00–23:59 CST
- **Pointers & Input → Wrong output**:
  - `scripts/gridiron.js:245` & `scripts/workerAsk.js:60`: `new Date().toISOString().slice(0, 10)` passes tomorrow's UTC date to `workerWake.buildWake` during `18:15` W3 and `18:00–23:59` `gridiron-feed` runs.
  - `scripts/citizen-wake.js:185`: `21:30 CST` `--wake=night` stamps tomorrow's UTC date on move-ledger lines.
  - `scripts/cron-civic-run.js:3851` vs `scripts/cron-desk-run.js:1382`: `runDatawake` defaults `--date` to UTC while `loadLane` reads `centralDate()` — a post-18:00 CST manual datawake is invisible to `06:15` W1.
  - `scripts/newsroom-digest.js:57, 119` & `scripts/gradeEdition.js:748, 812`: use UTC date instead of `centralDate()`.
  - `scripts/cron-desk-run.js:1489`: `uniqueDest()` formats `-HHMM` in UTC (`-0018` for `18:18` CST).
  - `scripts/buildLivesSlice.js:117-119`: `localDay()` omits `{ timeZone: 'America/Chicago' }`.

### 10. [MEDIUM] `cron-lore-run.js` advances cursor on empty `loreWriter.js` exit `0` + `loreTargetSelect.js` ignores quarantine
- **Pointers**: `scripts/cron-lore-run.js:48-62, 126-128`; `scripts/loreWriter.js:515, 671-673`; `scripts/loreTargetSelect.js:29-63`.
- **Input → Wrong output**: If `loreWriter.js` exhausts `MAX_ITERATIONS` without writing a file and exits `0`, `if (ok) saveCursor(...)` (`:126`) advances `lore-target-cursor.json` past that citizen, skipping them for a full rotation. `listQuarantineFiles()` (`:48-62`) skips depth ≥2 subdirs; `loreTargetSelect.js` reads static `simulation_ledger_snapshot.jsonl`, ignores `output/lore-quarantine/`, and matches names as unordered word bags (`:60`).

### 11. [MEDIUM] `gridironFeedQuestions.js` content-only dedup, partial Discord chunk duplicates, & unbounded send retries
- **Pointers**: `scripts/gridironFeedQuestions.js:30, 35, 50-56, 63-65, 70-95`; `scripts/gridiron.js:217-222`.
- **Input → Wrong output**: `keyOf` (`:35`) hashes only `Cycle + Notes`, dropping repeat or analyst-redirected questions (`NamesUsed`); `send()` (`:50-56`) leaves `rec.sent = false` on chunk 2+ failure and re-sends from chunk 1 every 30 min indefinitely (never incrementing `rec.tries` on `:76-78`); reads static `simulation_ledger_snapshot.jsonl` (`:63-65`); ignores `--dry-run` (`:30`, expects `--dry`); lacks `require.main` guard (`:95`).

### 12. [MEDIUM] `undockedHealthcheck.js` 28h canary blind spot, `cron-undocked-run.js` `--minutes`, `newsroom-digest.js` collisions, `newsroom-fanout.js` `--force`, & Ines Sunday orphan
- **Pointers & Input → Wrong output**:
  - `scripts/undockedHealthcheck.js:28, 65-67, 81-89`: 28h threshold > 25h cron delta (`20:30` night N-1 flight → `21:47` night N check), so a night-N flight crash passes `healthy` (`exit 0`) for 24h; `fetch` has no timeout.
  - `scripts/cron-undocked-run.js:198-203, 254-257`: `--minutes=10` silently runs 20 min; bare `--minutes` produces `NaN` timeout and `got "undefined"`; `undockedMissionBrief.js:93` defaults year to hardcoded `2042`.
  - `scripts/newsroom-digest.js:27-54, 83, 110-115`: keys `desks` by `(desk, cycle, who)` without date (overwriting multi-day/retried seats in unsorted `readdirSync` order), reports crashed writes as `pending`, prints stale `Gate BLOCK` after a passed `close_c<N>`, hides `w.statement` behind scalar `w.numberMoved`, and silently outputs empty on invalid `--hours`.
  - `scripts/newsroom-fanout.js:152-164, 488, 504-505, 618/653/689, 869`: `assignedStoryRefs` reads today's `fanout-*.json` on `--force` rebuild; `enrichBeatSeats` crashes on null `next.pulse.className` and drops the seat; `buildBylineRoster()` has no timeout/fallback; `packageShortfalls` flags normal sit-outs as `0/1`; 3 dead `!BEAT_BUILDERS[...]` branches remain.
  - **Ines Sunday orphan**: `crontab` runs Ines Sun `06:15`/`09:15`/`12:15` CST before C118 rollover, staging under `c117` after Sat `16:00` compile while `canon-daily` runs Mon–Fri only — leaving Sunday's piece out of Supermemory and EIC audit.

### 13. [LOW-MEDIUM] `moltbook-heartbeat.js` unbounded `myPosts`, silent `/home` 503 degradation, & wrong key preflight
- **Pointers**: `scripts/moltbook-heartbeat.js:89-94, 388-391, 418-438, 472-494, 743-761, 811`; `logs/moltbook-error.log.4.gz`.
- **Input → Wrong output**: `state.myPosts` is uncapped (`41` posts, `1,430` comments in `moltbook-out.log.1.gz`), previously blowing DeepInfra's 32K context limit (`58,386` tokens in `moltbook-error.log.4.gz`), while `repliedTo` capped at `200` reverts old replies to `[NEW]`; `/home` 503 returns `{ followers: 0, karma: 0, replies: [] }` and logs `unread: undefined` instead of aborting; preflight checks `ANTHROPIC_API_KEY` even when `PROVIDER === 'openrouter'`; `seenPosts` is write-only; `catch` at `:811` stamps `lastRun` via `saveState`.
