# Calendar dates out of what Mara is handed and writes — Opus plan (read-only, 2026-12-01)

Saved by the lead from the planner's hand-back (the planner had no write tool); condensed, nothing dropped that a builder needs. Lines are against main at `178a54ad1`. Claims until checked at the build.

**Fix in one line:** each weekday statement is shown and cited as "weekday statement n of K, C<week> week"; the code maps that back to the dated file, so every stored key, label and promise id stays byte-identical.

## 1. Where a calendar date reaches her

| # | file:line | What she sees | Scope |
|---|---|---|---|
| F1 | `cron-civic-run.js:1445-1448` `renderWeekday` | heading `### <agentDir> — YYYY-MM-DD (holder)` | in |
| F2 | `cron-civic-run.js:1392,1395` `directiveMaterial` | takes the date off the file name for F1 | in (internal after the fix) |
| F3 | `cron-civic-run.js:1663` `promiseLines` | prints `p.source`; three open rows show `civic-office-council-d1_2026-11-05 statement` and the like | in |
| F4 | `cron-civic-run.js:1303` `PROMISE_TOOL` source description | told to cite `date:"YYYY-MM-DD"` | in |
| F5 | `maraPromises.js:90` | rejection `weekday source needs a date YYYY-MM-DD` | in |
| F6 | `maraPromises.js:92` | rejection that repeats the date she sent | in |
| F7 | `cron-civic-run.js:1446` | `JSON.stringify(m.payload)` prints a move's `requiresEvidence` pointers (`"prior/MV-116-civic-office-mayor-2026-11-16"`) — a read-gate pointer the code issues (`civicBrief.js:124-126`, `cron-civic-run.js:3116`, checked `civicBrief.js:191`), not the office's decision; `workerWake.js:116-118` already drops the bookkeeping key `source` the same way | in |
| F8 | `cron-civic-run.js:1361` → `cron-desk-writer.js:1028-1084` `toolSheetRead` | `Initiative_Tracker.LastUpdated` raw (`"11/29/2026"`; `civicFloor.js:278,285` write ISO stamps there) | in |
| F9 | `cron-civic-run.js:1664` answers; the answer `text` inside F1 | the mayor's own prose quotes `MV-114-civic-office-mayor-2026-11-02` | out (the office's words) |
| F10–F18 | prior directives, `renderSunday`, `memory_recall`, world summary, edition, audit highs, `canon_recall`, `citizen_lookup`, system prompt, other schemas, tool results | no date in what code formats | clean / out |

## 2. The identifier

On disk: one file per office per date (`:4106`, `:4379`; date = America/Chicago day `:4256`; a same-day rerun overwrites); weekday wake Mon–Thu (`:4257`); up to 2 per office per week observed. Across all 211 files the file name's date equals `j.date`, its office equals `j.agentDir`, and `cycle` never goes backwards in date order.

- Week = the record's own `cycle`. n = 1-based position among that office's records of that week, sorted by file date then file name.
- Heading: `### civic-office-council-d3 — weekday statement 2 of 2, C116 week (Holder)`. Unreadable slot: same heading, body `unreadable (<cause>)`.
- She cites `source:{kind:"weekday", office:"<seat id>", week:<Cycle>, n:<number>}`.
- A record whose `cycle` disagrees with its neighbours goes to the week its own `cycle` says (today's rule, `directiveMaterial:1395`, `resolveSource:94`).
- An unreadable file (bad JSON, no whole-number `cycle`) is placed in week W when its date is later than the newest readable record with cycle < W and earlier than the oldest readable record with cycle > W; it takes its slot by date and is shown unreadable with its cause (today: silently dropped, `:1394-1395`).
- An unreadable folder is said with its cause, never "(none on file)".

## 3. Functions to change

**`scripts/maraPromises.js`** (outside the civic gate guard):
1. `readJsonWhy(file)` → `{j}` or `{why}`; cause from `require('./workerWake').readFault` (`workerWake.js:47`, exported; no require cycle).
2. `weekdayIndex(root, week)`: list `output/cron-civic/datawake`, match `^(civic-[a-z0-9-]+)_(\d{4}-\d{2}-\d{2})\.json$`, sort by date then name, read each with `readJsonWhy`, apply §2; group by office, entries `{agentDir, date, file, j|null, why|null, n, of, week}`; return `{week, byOffice: Map, fault|null}`. Missing folder is not a fault; an unlistable folder is `fault: 'the weekday records could not be read (<cause>)'`.
3. `resolveSource` weekday branch (replaces 89-98): `week` and `n` whole numbers, n ≥ 1, else `'weekday source needs week (the Cycle number of the week) and n (its statement number in that week)'` (a legacy `date` input lands here; the date is not repeated back). `week !== ctx.cycle-1` → the existing text from 94. `idx = ctx.weekdayIndex || weekdayIndex(ctx.root, week)`. `idx.fault` → `'the weekday records could not be read: ' + fault`. No entry → `'no weekday statement '+n+' of the C'+week+' week on file for '+agentDir+' ('+list.length+' on file)'`. `entry.why` → `'… is unreadable: '+why`. Keep the `j.agentDir` check (93) and the field check (95). Return `key: ['weekday', e.date, agentDir, 'statement'].join('|')`, `label: agentDir+'_'+e.date+' statement'` — the same bytes as today.
4. `shownSource(p, root, cache)`: a label not matching `^(civic-[a-z0-9-]+)_(\d{4}-\d{2}-\d{2}) statement$` is returned unchanged (Sunday labels hold no date). A weekday label: read that file, `week = j.cycle`, look up its entry in `weekdayIndex(root, week)` (cached per week), return `<agentDir> weekday statement n of K, C<week> week`. File unreadable: `<agentDir> weekday statement (its record is unreadable: <cause>)`; no whole-number cycle: `… (its record carries no Cycle)`. Export with `weekdayIndex`.

**`scripts/cron-civic-run.js`** (no `reason =`, `why: '`, `rejected.push(`, `throw new Error(` added):
1. `directiveMaterial` (1388-1397): `out.weekdayIndex = promises.weekdayIndex(root, prevN)`; `out.weekday` = the index entries whose office is on the roster, ordered by office then n; `out.weekdayFault = idx.fault`.
2. `renderWeekday` (1445): the §2 heading and unreadable form; the payload printed with `requiresEvidence` removed, every other key whole.
3. Material line ~1688: with `material.weekdayFault`, print `(the weekday records could not be read: <fault>)` instead of `(none on file)`.
4. `promiseLines` (1663): `promises.shownSource(p, ROOT, cache)` in place of `p.source`.
5. `promiseCtx` (1646): add `weekdayIndex: material.weekdayIndex` (what she sees and what resolves come from one snapshot).
6. `PROMISE_TOOL` (1303): `, date:"YYYY-MM-DD" (weekday)` → `, week:<the week's Cycle> and n:<its number> (weekday — as each weekday statement is headed)`.
7. `maraToolExecutor` (1361): `dw.toolSheetRead(input, { dropCols: { Initiative_Tracker: ['LastUpdated'] } })`.
8. For tests: move the user-text assembly (1663-1706) into a pure exported `directiveUserText({cycle, roster, openPromises, root, material, evidenceFor, trackerLines, floorView, highs, summaryMd})` called from `runDirective`; export `maraToolset` (1366).

**`scripts/cron-desk-writer.js:1039-1042`**: the drop list = `SHEET_READ_DROP_COLS[tab]` plus `opts.dropCols[tab]`; with no `opts.dropCols` every other caller is unchanged.

## 4. Stays byte-identical

`promises.jsonl` never rewritten (`appendRows` 234-243 unchanged). Weekday key `weekday|<date>|<agentDir>|statement` and label `<agentDir>_<date> statement`; Sunday key and label (87); `promiseId = 'P-'+hash(agentDir|key|said)` (122); status `eventId` (217). Dedupe (`record.promises.has` 1326, `knownPromiseIds` 1761) still matches. Unchanged: `runEntryText`, `commitDirectiveWrites` (1473), `resumeDirectiveCommit` (1514), the staged-file shape, the manifest's `toolCalls`. Readers of `source` / labels across the five dirs: `cron-civic-run.js:1663` (fixed), `maraM1.test.js:102`, `cron-civic-gate.js:94` (model families only), `cron-civic-run.js:4855` (manifest `commit` only). Old labels reach her only through `shownSource`.

## 5. The other side

No code on the seat / worker side adds a date to her question (`seatWake.js:297-300`, `workerWake.js:97-114`, `buildCivicOfficeSlice.js:1195-1202`, prep `:831-838`, `maraProjectAsk :2632`, `buildInitiativePackets.js:154`; `confrontationId` is `CONF-<cycle>-<dir>`).

## 6. The promise's own Cycle (separate ruling)

`validatePromise` stamps `cycle: ctx.cycle` for both kinds (126); a weekday source requires `j.cycle === ctx.cycle-1` (94); a weekday promise never has an initiative (96, 123), so tracker and statement evidence and the VoteCycle ballot branch are unreachable for it; only `ProposedCycle` is compared (200-201, 212-213). A motion filed in the same weekday week has `ProposedCycle` N-1 (`civicFloor.js:65`) and is balloted only after the next fire. Planner's recommendation: leave the stored `cycle`; in `validateStatus` use `said = weekday label ? p.cycle - 1 : p.cycle` at those two comparisons. Cost: a motion filed earlier in the same week than the statement is also accepted. **Lead's call: not built** — that cost closes a promise on something done before it was said; agy read the present line as the right conservative one; she can still close on the office's word.

## 7. Tests (node:test, synthetic fixtures, `maraM1.test.js` style)

1. **No date anywhere.** Directive C1000, week C999: council-d4 with `2026-01-05` and `2026-01-08` (both cycle 999), the first carrying a `work` move with `requiresEvidence: ['prior/MV-998-…-2025-12-29']` and a `propose` move; a C998 record dated `2025-12-29`; a torn mayor file dated `2026-01-06`; a Sunday `council_d4_c1000.json`; a `promises.jsonl` with a dated weekday row. `directiveUserText` (with `directiveMaterial`) and `JSON.stringify(maraToolset())` hold no `\d{4}-\d{2}-\d{2}`, no `\d{1,2}/\d{1,2}/\d{4}`, and the schema no `YYYY` or `"date"`. Headings `weekday statement 1 of 2, C999 week` and `2 of 2`; the mayor's slot `unreadable (the file is damaged)`; payload fields shown except `requiresEvidence`. Separately pinned: a date inside the office's own answer `text` is still shown as written.
2. **An existing dated promise row still validates and closes.** A row in the live shape (`source: 'civic-office-council-d4_2026-01-05 statement'`, cycle 999, `initiativeId` null) plus its weekday file (cycle 998): loads open; citing `{week: 998, n: 1}` with the same words gives the identical `promiseId` and `source` and the executor does not stage it; an answer close works with `eventId` per 217; `appendRows` writes 1 and the earlier bytes are unchanged; `shownSource` gives `weekday statement 1 of 1, C998 week`.
3. `weekdayIndex`: shuffled listing; a record whose cycle disagrees; an unreadable file inside and outside the date span; an unreadable folder said as a fault.
4. `resolveSource`: the right file; key and label bytes kept; a legacy `date` input refused without being repeated; out-of-range n; an unreadable slot; the wrong week; every `why` free of dates.
5. `shownSource`: a Sunday label unchanged; a missing file `(its record is unreadable: the file is missing)`.
6. `sheet_read` through Mara's executor (stub `lib/sheets` via the require cache): `LastUpdated` gone for `11/29/2026` and ISO values, other columns intact; a plain `toolSheetRead` outside her path still includes it.

Existing tests to update: `maraM1.test.js:104,106,113,444` (`date:` → `week`/`n`), `:272` (the `renderWeekday` fixture).

## 8. Named, not designed

- Move ids carry the calendar date (`cron-civic-run.js:3479-3480` `MV-<cycle>-<dir>-<date>`); seats are handed them on the old pack path and the mayor has quoted them (F9); `sheet_read` leaks `LastUpdated` to seats and reporters too (`cron-desk-writer.js:1028`, `workerWake.js:824`).
- Unreadable Sunday files read as missing: a torn `civic-voice` file skipped silently (`cron-civic-run.js:1384-1385`); `readJson` (`maraPromises.js:38-40`) turns a damaged Sunday file into "no Sunday statement on file" (79-80); an answer's directive read fault comes back "no directive C<n>" (171-172).
- A weekday statement can never be evidence (158 requires an initiative, 163 refuses `null`), yet the schema at 1307 advertises statement evidence with "source {…as above}".
- The Sunday ballot rule may admit an earlier ballot: `VoteCycle` is the fire that held the vote (`civicInitiativeEngine.js:148-149`), the floor stamps cycle+1 (`civicFloor.js:235`), a Sunday-N promise is said after fire N, so `voted < p.cycle` accepts a VoteCycle-N vote cast before it (pinned at `maraM1.test.js:490`). Reasoned from code; no motion row exists to exercise it.
- A backfill (`--date` of an earlier day) shifts the shown n/K of a past week; keys unaffected.

## 9. Unchecked

Her page `cp-POP-00507` remotely; live sheet columns of every `sheet_read` tab and the raw form of `LastUpdated`; `canon_recall` excerpt text; the C118/C119 editions; side effects of requiring `cron-desk-writer` in a test; where her Reflection_Intake words go and whether they are shown back to her.
