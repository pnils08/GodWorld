# Adversarial Diff Review: `pipeline.122` Second Diff — Reporter Line, Seat Board, Blind Voice Read, Coverage Watch, Record Line

- **Date**: 2026-12-01
- **Lane**: `agy` (Antigravity)
- **Scope**: `git diff 1a5c0e255 HEAD -- scripts/cron-saturday-run.js scripts/cron-desk-run.js scripts/cronSaturdayRun.test.js .claude/agents` (commits `ca091e42e`, `245a65f41`, `b7a99cf99`, `a25346c55`, `fd6301b1a`, checked at `HEAD` `1ece58ec7`), plus fold verification of `output/antigravity/2026-11-30-review-p122-pulse-format.md`. Read-only on code.
- **Verdict**: **SHIP-WITH-FIXES**

---

## Findings

### F1 [MEDIUM] Blind `voiceReads` leaks job titles, beats, and peer names via `Essence`, skips identity stripping when dials are empty, and duplicates `Nia Rook` across two `cast` keys
- **Pointers**: `scripts/cron-saturday-run.js:1572-1583`; `scripts/reporterIdentity.js:75, 92`; `docs/media/voices/hal_richmond.md:7`, `elliot_marbury.md:7`, `selena_grant.md:7`, `talia_finch.md:7`, `ariana_reyes.md:7`, `carmen_delaine.md:7`, `noah_tan.md:7`, `trevor_shimizu.md:7`, `jordan_velez.md:7`
- **Failure (`input -> wrong output`)**:
  1. **Identity prefix kept when disposition is absent**: `voiceReads` (`cron-saturday-run.js:1580`) trims `who.block` with `const i = block.indexOf('Your temperament:'); if (i >= 0) block = block.slice(i);`. In `reporterIdentity.js:75, 92`, `sl.line` omits `'Your temperament:'` whenever `dials.disposition(c.cur)` returns `''`. For any reporter without active dials, `i === -1`, so `block` retains `wp.identityLine(c)` (`"You are the reporter, <age>, a <RoleType> living in <Neighborhood>, Oakland."`), leaking age, ledger role, and neighborhood in `REPORTER A..D`.
  2. **Explicit titles, beats, and peer names leak through `## Essence`**: Comment `1580` states *"the name, age and job title come off"*, yet `Essence` + `Traits` sit after `Your temperament:` and `scrubNames` (`1582`) only scrubs the reporter's own `namesOf(byline)`. Verified in `docs/media/voices/*.md`:
     - `hal_richmond.md:7`: `"thirty-one years on the masthead: sports reporter, senior columnist, Senior Historian"`, `"Origins of the Dynasty series"`;
     - `talia_finch.md:7`: `"Covers the Oaks the way Maria Keen covers Oakland"` (names peer reporter `Maria Keen`);
     - `elliot_marbury.md:7`: `"Journalist, Data Desk. ... not a footnote to Anthony"`, `"When Anthony writes architecture in prose..."`;
     - `selena_grant.md:7`: `"Five years on an NBA beat before the Tribune brought her to the Oaks..."`, `"like Anthony"`;
     - `carmen_delaine.md:7` (`"Oakland City Council"`), `noah_tan.md:7` (`"Atmospheric science major"`), `trevor_shimizu.md:7` (`"Civil engineering degree, covered Bay Bridge"`), `jordan_velez.md:7` (`"covers economics"`, `"port union workers"`).
     Even though `VOICE_READ_CHARGE` (`1549-1552`) asks the judge to ignore subject matter, labeling `REPORTER A..D` with explicit desk beats (`Oaks`, `Oakland City Council`, `Data Desk`, `Senior Historian`) lets the judge match beat/title clues directly to the article topic.
  3. **One citizen duplicated across two `cast` keys (`nia-rook` / `nia-rook-weekly`)**: `cast` (`1574-1583`) keys by `persona`. Because `nia-rook` has no `docs/media/voices/` file, her `block` is `''` today (`have` skips her at `1563`); if dials populate `'Your temperament: ...'`, both `nia-rook` (`undocked`) and `nia-rook-weekly` (`undocked-digest`) enter `cast` as separate keys with identical `block` and different `desk`, allowing `voiceLineup` to place Nia Rook twice in her own 4-way lineup.

### F2 [MEDIUM] `scrubNames` matches substrings without word boundaries, mangling C117 prose (`Delaine` -> `the reporteraine`) and third-party names
- **Pointer**: `scripts/cron-saturday-run.js:1570-1571, 1591`
- **Code**: `namesOf(byline)` splits on whitespace and retains every token with `x.length > 2` (`Hal`, `Kai`, `Tan`, `Del`, `Rio`, `Nia`, `Jordan`, `Richmond`, `Elliot`, etc.); `scrubNames` runs `x.split(n).join('the reporter')` with no `\b` boundary check.
- **Failure (`input -> wrong output`)**: Verified on disk against `output/cron-compare/staged/civic_c117_farrah-del-rio_packet-v2_anthropic-claude-sonnet-5-5.staged.md` (byline `Farrah Del Rio`): `namesOf` emits `'Del'`, rewriting **`Delaine`** in the article text to **`the reporteraine`** before `orChat` (`1591`). Short/place tokens similarly corrupt ordinary words or other people/places in prose (`Hal` -> `Half`/`Hall`/`Halftime`; `Kai` -> `Kaiser`; `Tan` -> `Tanya`/`Tanner`/`Tank`; `Richmond`, `Jordan`, `Elliot`, `Anthony`), distorting the *"word choice"* signal `VOICE_READ_CHARGE` (`1550`) asks the judge to score.

### F3 [MEDIUM] `voiceReads` fires ~4 uncached Google Sheets reads per unique reporter (~80+ API calls/run) and opens a multi-hour sequential LLM timeout window
- **Pointers**: `scripts/cron-saturday-run.js:1067, 1572-1597, 1610-1619`; `scripts/reporterIdentity.js:68-83`; `lib/wakePerception.js:375-405, 642-661`; `lib/sheets.js:49-59`
- **Failure (`input -> wrong output`)**:
  1. **Sheets API rate-limit risk**: `voiceReads` awaits `reporterIdentity({ popid, ... })` sequentially for every unique `(persona, popid)` in `entries` (`1574-1583`). Each `reporterIdentity` call invokes `wp.buildPool` (`wakePerception.js:642, 660-661`: 3 `getRawSheetData` calls — `Simulation_Ledger`, `Lineage`, `Household_Ledger`) and `wp.loadFamily` (`wakePerception.js:377`: `Simulation_Ledger` + `Citizen_Archive` on misses). `lib/sheets.js:49-59` (`getSheetData`) does not cache responses across calls. For ~20 unique reporters, `voiceReads` executes **80+ sequential Google Sheets API read requests** right before `firstPrintNames` (`1678`), risking `429` quota errors caught silently at `1581` (`block = ''`), dropping reporters out of `cast` and skipping their voice reads.
  2. **Sequential timeout wall time**: `worldReads` (`1610-1611`) runs up to `2 * entries.length` sequential `orChat` calls, followed by `entries.length` sequential `orChat` calls in `voiceReads` (`1584-1597`), each with `AbortSignal.timeout(180000)` (`1067`). On 29 C117 pieces during a provider hang, `58 + 29 = 87` sequential `180 s` stalls sum to **~4.35 hours** worst-case wall time inside `stepCurate`.

### F4 [MEDIUM] `writeSeatBoard` misses `.wake.json` for all suffixed stems (11/26 C117 filings -> `calls ?`) and prints two indistinguishable `| Nia Rook |` rows
- **Pointers**: `scripts/cron-saturday-run.js:1644-1648, 1658, 1702`; `scripts/cron-desk-run.js:3734, 3908`
- **Failure (`input -> wrong output`)**:
  1. **Suffixed stems always miss `.wake.json`**: `cron-desk-run.js:3734, 3908` always writes `<base>.wake.json` without any `-HHMM` suffix even when a multi-run seat's staged sidecar gets suffixed (`<base>.staged-HHMM.json`, `stem = <base>-HHMM`). `writeSeatBoard` (`1702`) looks only for `r.stem + '.wake.json'`. Checked across C117 staged files on disk: **11 of 26** filings (`ines-sorensen` `-0021/-0023/-1715/-1815`, `tamsin-pruitt` `-0018/-0019/-0020/-0021`, `anthony-raines` `-0020`, `nia-rook` `-0022/-0023`) have no `<stem>.wake.json`, so `tools[r.stem]` is missing and `seatBoard` prints `calls ?`.
  2. **Duplicate `| Nia Rook |` row & split reporter line**: `seatBoard` (`1644-1645, 1658`) keys seats by `r.persona || r.byline || r.stem` (`nia-rook` vs `nia-rook-weekly`) and prints `seats[k].name` (`r.byline` = `'Nia Rook'`), producing two rows both labeled `| Nia Rook |` in `output/seat_board.md` with no daily/weekly qualifier. Correspondingly, `saturdayReadLine` (`cron-desk-run.js:1605, 2353`) matches strictly `r.persona === ACTIVE_WAKE_PACKAGE.persona`, so weekday `nia-rook` wakes never hear feedback from the `nia-rook-weekly` digest (and vice versa).

### F5 [LOW] Edge gaps in `firstPrintNames`, `.claude/agents/nia-rook/SEAT.md`, and `cronSaturdayRun.test.js`
1. **`firstPrintNames` matches `CitizenName` strings without `POPID` (`scripts/cron-saturday-run.js:1677-1683`)**: Malformed G-EC93 rows (`POP-XXXXX` in `UsageType`) are cleanly excluded by `USAGE_RANK[...]` (`1681`), so they do not pollute `seen`. However, `seen` hashes raw `String(r[iN] || '').trim()` (not `POPID`, case-sensitive), so two different citizens sharing a name mask each other's first print, while a casing mismatch treats a returning citizen as new; additionally, re-running `stepCurate` *after* `--step sheets --apply` finds C`<N>`'s newly appended rows in `Citizen_Media_Usage` and reports `0 never printed before`.
2. **`.claude/agents/nia-rook/SEAT.md:18, 20-23` tool mismatch**: The added paragraph (`18`) instructs Nia Rook: *"Search the person's name, the place, the program, and read what the paper and the city's record already hold on them"*, whereas Nia's `Your tools:` block (`20-23`, enforced in `cron-desk-run.js:1766-1771` and `cron-desk-writer.js:1195-1199`) provides only `undocked_history`, `citizen_lookup`, and `canon_recall` — neither `canon_search` nor `sheet_read` ("the city's record"). The other 21 edited `SEAT.md` files match their listed toolsets cleanly (`anthony-raines/SEAT.md:3` also preserves `"You do not interview citizens"`).
3. **Test coverage & tautology notes (`scripts/cronSaturdayRun.test.js:610-644`)**:
   - No test exercises `voiceReads` (end-to-end `'Your temperament:'` slicing, `Essence` scrubbing, `namesOf`/`scrubNames` boundary behavior), `firstPrintNames` (including G-EC93 `POP-XXXXX` rows in `UsageType`), or `writeSeatBoard` (including suffixed stems).
   - Line `641` (`!/should|must|next time|plan this/i.test(D.saturdayReadLine(cur, 'hal'))`) passes in part because the synthetic fixture's `best.read.how` is `'Says so.'` — `saturdayReadLine` itself wraps `how` verbatim without sanitization (`cron-desk-run.js:1615-1617`).
   - Line `640` verifies `coverageWatch` across a missing-record week *before* the first tracked week (`{ cycle: 117 }` -> `118`), rather than an interior gap (`C118` -> missing `C119` -> `C120`), though code line `1688` (`prev = null; continue`) handles interior gaps cleanly by inspection.

---

## Verified Clean (and How)

1. **First-review folds intact (`1a5c0e255` through `HEAD` `1ece58ec7`)**:
   - **F1**: `WORLD_READ_VERSION = 1` and `usableSavedRead(hit, model)` (`scripts/cron-saturday-run.js:1530-1535, 1605, 1608, 1615`) validate `v`, `model`, integer `strength` (`0..3`), and integer `reach` (`0..3`); verified pre-blind `v: 1` cache entries lacking `voiceRight` run `voiceReads` (`1586`) cleanly.
   - **F2**: Discord warning (`1775`) no longer tells the operator to re-run `--step curate` alone under a written column (`'The paper prints from this order.'`), matching comment `1539-1540`.
   - **F3**: `fillFormat` (`1710-1746`) seats `undocked-digest` first (`1729-1733`), restores format print order (`1744`), folds `business -> civic` (`1711`) and `wire -> culture` (`1712`), uses `r.byline || r.persona || r.stem` (`1723`), and `stepCurate` (`1755`) defaults non-integer/`< 1` `--top` to `9`.
   - **F4**: `scripts/freezeModelFitInputs.js:56-67` keeps its `.slice(0, 2400)` cut untouched.
   - **F5**: `1752` guards `scorecard.articles` with `Array.isArray(...)`, `1605` fails once on missing `OPENROUTER_API_KEY`, `1067` adds `AbortSignal.timeout(180000)`, and `1537` delegates `proseOf` to `readerCopy`.
2. **`stepCurate` exception isolation (`scripts/cron-saturday-run.js:1619, 1798-1809`)**:
   - `voiceReads` (`1619`), `printedCitizensOf`/`firstPrintNames` (`1798-1802`), and `writeSeatBoard` (`1807-1808`) are all wrapped in `try/catch` blocks so none can throw out of `stepCurate`.
3. **`saturdayReadLine` timing, scope, and `argv` cap (`scripts/cron-desk-run.js:35, 1603-1623, 2350-2357, 2381-2385`)**:
   - With `world_summary_c118.md` live and `output/edition_curation_c117.json` dated Sat `Nov 28 16:02`, both Monday and Friday media wakes run on `c118` and read `c117` via `Number(cycle) - 1`; `'current'` produces `cNaN` -> `null` -> `''`.
   - Line `2351` gates injection strictly on `PACKET_ACTIVE && !TEST_SHELL && ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.persona` inside `runAngle` only: excluded from test shells, non-packet wakes, `inputPacket` (manifest hashes and proofs unaffected), `runReport`, and `runWrite`.
   - Prompts above `ASK_ARGV_MAX` (`100 * 1024`, line `35`) switch cleanly to `--stdin` (`2381-2384`, `citizenVoice.js:487`), while seat-file wakes call `seatMorningPlan` in-process (`2383`). Seats with only unread filings receive `''` (`1605-1606`).
4. **`seatBoard`, `printedCitizensOf`, and `coverageWatch` (`scripts/cron-saturday-run.js:1636-1696`)**:
   - `seatBoard` skips zero-read cycles (`1639-1640`), never divides by zero (`c.n >= 1`, `c.voiceN ? ... : '?'`, `c.callsN ? ... : '?'`), and sorts seats absent from the newest Cycle below `0.0` (`reachOf = -1`, rendering `'—'`).
   - Verified across all C117 `.staged*.json` files on disk: `0` files contain a reporter's `byline` or `bylinePopid` inside `intake.names` (so `printedCitizensOf` never counts a reporter as a covered citizen).
   - `firstPrintNames` (`1681`) ignores `UsageType` values outside `USAGE_RANK` (`featured`, `quoted`, `mentioned`), making G-EC93 `POP-XXXXX` `UsageType` rows and `byline-*` rows harmless; `coverageWatch` (`1688`) resets `prev = null` on gaps instead of fabricating repeat comparisons.
5. **Loaders & automated checks (`HEAD` `1ece58ec7`)**:
   - Checked `scripts/newsroomWakePackages.test.js` and `scripts/cron-desk-writer.test.js`: no test or loader pins `SEAT.md` text or byte length.
   - `node --check` clean on `scripts/cron-saturday-run.js`, `scripts/cron-desk-run.js`, and `scripts/cronSaturdayRun.test.js`.
   - `node /root/GodWorld/scripts/cronSaturdayRun.test.js` -> `202 passed, 0 failed`.
   - `node /root/GodWorld/scripts/newsroomWakePackages.test.js` -> `PASS`.
