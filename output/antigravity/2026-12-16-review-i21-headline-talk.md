---
title: agy review — infrastructure.21 headline talk cut (commit 463f36f0a)
created: 2026-12-16
author: agy (Antigravity)
type: review
status: ready-for-claude
verdict: SHIP-WITH-FIXES
target: commit 463f36f0a (main)
brief: docs/for-claude-review/2026-12-16-rb-brief-agy-i21-headline-talk-diff.md
---

# agy review — infrastructure.21 headline talk cut (`463f36f0a`)

Target: `git -C /root/GodWorld show 463f36f0a` (`lib/headlineTalk.js`, `lib/headlineTalk.test.js`, `scripts/cron-desk-writer.js:1906-1909`, docs/changelogs). Read-only diff inspection + allowed local unit tests (`node lib/headlineTalk.test.js` PASS; `node scripts/cron-desk-writer.test.js` PASS across all 12 sub-suites).

## Verdict: `SHIP-WITH-FIXES`

All 28 active live seats (including Saturday/Sunday `ines-sorensen` and Saturday `nia-rook-weekly`) and both test shells run through `--packet-only` and hit `cutTalkAboveHeadline` before INTAKE normalization, gating, staging, Discord delivery, canon ingest, self-record, and `--sent-back` re-runs. Across all 574 `.md` files under `output/cron-compare/`, only the 4 Angela Reyes / Tamsin Pruitt C120 files are cut and 0 real openings are falsely stripped. Four concrete bugs/gaps should be fixed before relying on it broadly: BOM/fenced-block/double-space regex flaws, rule-only `cut: ""` invariant violation, `selectUsedToolLines` reading the uncut draft before line 1907, and missing writer-integration / exact-output test assertions.

---

## Findings

| # | Severity | file:line | Breaking input | What happens | Smallest fix |
|---|---|---|---|---|---|
| 1 | FIX | `lib/headlineTalk.js:14,18` | `"\uFEFF# Real Headline\n\nOpening prose.\n\n# Section Two\n\nMore.\n"` (or `"\uFEFF## SPORTS\n\nOpening...\n\n# Headline\n"`) | `^# \S/m` skips `\uFEFF# Real Headline` because index 0 is `\uFEFF`, and matches `# Section Two`; `^#{1,6}\s/m` at `:18` also misses `\uFEFF# Real Headline` (`\uFEFF## SPORTS`). `cutTalkAboveHeadline` deletes the real headline and opening prose, returning `# Section Two\n\nMore.\n`. | Strip a leading `\uFEFF` (or preserve it outside the match, e.g. `const bom = s.startsWith('\uFEFF') ? '\uFEFF' : ''`) before running `^# \S/m` and `^#{1,6}\s/m`. |
| 2 | FIX | `lib/headlineTalk.js:14`; `scripts/cron-desk-writer.js:1822` | `"Real opening paragraph.\n\n\`\`\`bash\n# comment\necho hi\n\`\`\`\n"` or `"I'm out of tool budget.\n\n\`\`\`markdown\n# Headline\n\nBody.\n\`\`\`"` | `^# \S/m` matches inside fenced code blocks (` ``` ` / `~~~`). In the first case it deletes real opening prose and the opening fence; in the second (`cron-desk-writer.js:1822` skips unwrapping because of the leading talk), it strips the talk + opening ` ```markdown` and leaves a dangling closing ` ``` ` at EOF (which `cron-rhea-gate.js:240` `/^\s*```/` does not catch). | Scan line-by-line while tracking ` ``` ` / `~~~ ` fence state so lines inside fenced blocks never match `^# \S` or `^#{1,6}\s` (or unwrap ` ```markdown` after cutting talk above it). |
| 3 | FIX | `lib/headlineTalk.js:19-21`; `scripts/cron-desk-writer.js:1908` | `"---\n\n# Headline\n\nBody.\n"` | `above.trim()` is `"---"` (passes `:17`), `words` is `[]` (`0 <= 120`), and `:21` returns `{ text: "# Headline\n\nBody.\n", cut: "" }`. It mutates `text` by deleting the rule line while reporting `cut: ""`, so `cron-desk-writer.js:1908` (`if (drafted.cut)`) silently drops text without logging. | If `words.length === 0`, either return `{ text: s, cut: '' }` (leave rule-only untouched) or set `cut` from `above.trim()` so `text !== s` always implies `cut !== ''`. |
| 4 | FIX | `lib/headlineTalk.js:14` | `"Let me write now.\n\n#  Headline\n\nBody.\n"` (two spaces after `#`) or `"Player finished\n# 1 in the league.\n\nBody.\n"` | `/^# \S/m` requires a non-whitespace char immediately after one space, so `#  Headline` fails to match and leaves the planning talk uncut. Conversely, `# 1` at the start of a wrapped prose line matches `^# \S/m` and cuts `"Player finished"`. (Note also `:18` uses `^#{1,6}\s/m`, which matches `##\n` with `\n`.) | Match `/^# [ \t]*\S/m` (or `/^#[ \t]+\S/m` with horizontal whitespace) and guard `:18` with `/^#{1,6}[ \t]+\S/m`. |
| 5 | FIX | `scripts/cron-desk-writer.js:1890` vs `:1907` | Planning talk above `# Headline` containing a tool-call fact: `"I pulled C112 Chinatown 142 sick residents from canon_recall.\n\n# Headline\n\nBody without that figure.\n"` | `lep2.selectUsedToolLines(fs.readFileSync(savedFiles[0], 'utf8'), candidates, packet)` runs **before** `cutTalkAboveHeadline`. It matches the sentence inside the talk about to be deleted and calls `appendToolFacts` (`:1892`), persisting that unused fact into `packet.known`, `packet.manifest.approvedFacts`, `packet.manifest.toolFacts`, and `STATE_FILE` (`:1894`). If `packet.known` had no earlier non-runtime `FACT` and no citizen quote landed, `renderPacketIntake` (`:552-557`) can also emit that deleted fact as `CLAIM:`. | Run `cutTalkAboveHeadline` before line `1879` and pass `drafted.text` into `selectUsedToolLines` (and log/write once). |
| 6 | FIX | `scripts/cron-desk-writer.test.js`; `lib/headlineTalk.test.js:10-20,34-39` | Deleting `cron-desk-writer.js:1907-1908` (replacing `drafted.text` with `fs.readFileSync(savedFiles[0], 'utf8')`), or returning `cut: ''` for `MAX_WORDS + '---'` | `cron-desk-writer.test.js` has zero tests exercising `cutTalkAboveHeadline` wiring in `cron-desk-writer.js`. In `lib/headlineTalk.test.js`, lines `20`, `34-35`, and `38-39` never check `r.cut`, and lines `10-12`, `16-17` (`angela`, `tamsin`) only check `startsWith` / `includes` rather than exact `r.text` / `r.cut`, so truncating the middle or returning `cut: ''` passes. | Export or helper-wrap the pre-INTAKE normalization in `cron-desk-writer.js` and assert it in `cron-desk-writer.test.js`; assert exact `r.text` and `r.cut` in `lib/headlineTalk.test.js` plus BOM, fenced-block, rule-only, and double-space `#  ` cases. |
| 7 | NOTE | `lib/headlineTalk.js:12-22` | `"**CIVIC — Cycle 120**\n\n# Headline\n\nBody.\n"` or `"Short 50-word lede with no heading.\n\n# Part Two\n\nBody.\n"` | Because `cutTalkAboveHeadline` checks only absence of `^#{1,6}\s` and `<= 120` words (not `---` or talk phrasing), any short dateline, byline, bold kicker, epigraph, or heading-less lede above a `# ` section heading is cut. Verified safe on all 23 `.claude/agents/*/SEAT.md` files, all 28 `articleContract.opening` specs, and all 574 `.md` files in `output/cron-compare/` today, but remains fragile if any model shifts style. | Documented as an accepted boundary of the current heuristic; if a false positive ever appears, require either talk/chrome cues or `---` before `# ` when the `above` block looks like Markdown formatting (`**`, `*`, `>`). |
| 8 | NOTE | `scripts/cron-desk-writer.js:1873` vs `:1945`; `scripts/cron-desk-run.js:3906,4017`; `scripts/modelFitRun.js:165` | Any invocation of `cron-desk-writer.js` without `--packet-only` (`cron-desk-run.js --wake`, bare `main()`, `modelFitRun.js`) | `cutTalkAboveHeadline` sits inside `if (PACKET_ONLY && wrote)` (`:1873`). Non-`PACKET_ONLY` runs skip it. All 28 live scheduled seats use `--stage=write` -> `--packet-only`, so no live seat is missed. (Also, on the unused legacy `PROVIDER === 'anthropic'` branch `:1837-1869`, calling `write_file` in Phase 1 with a non-default filename puts that file at `savedFiles[0]` before Phase 2 Compose writes `savedFiles[1]`.) | No live seat impact; if non-packet runs should also strip talk, run `cutTalkAboveHeadline` on `savedFiles[savedFiles.length - 1]` before `:1945` as well. |

---

## Attack checklist verification

1. **Cutting real prose**
   - Checked all 23 `.claude/agents/*/SEAT.md` files and all 28 packages in `scripts/newsroom-wake-packages.json` (`reviewProfile.articleContract.opening`). Only 5 seats set `articleContract.opening` (`elliot-marbury`, `hal-richmond`, `tanya-cruz`, `simon-leary`, `selena-grant`); `cron-desk-writer.js:492` (`rubricBlock`) prints `Open on: <opening>` and `cron-rhea-gate.js:334` grades `opened` on the first paragraph. Zero seats are instructed to emit a dateline, byline, kicker, deck, epigraph, pull quote, or bold label above `# `.
   - Checked all 574 `.md` files under `output/cron-compare/`: 4 have non-blank text above `^# \S` (Angela Reyes C120 draft + staged, Tamsin Pruitt C120 draft + staged), 50 have no `^# \S` (including plain prose, `## H2`, `**BOLD**` titles, and `<｜DSML｜ calls>`), and all 50 are left unchanged. (The structural risk for `<= 120`-word bold kickers or ledes above a `# ` subhead is noted in Finding #7.)

2. **Where it runs**
   - `cron-desk-writer.js:1907-1910` runs before `renderPacketIntake` and overwrites `savedFiles[0]` (`draftPath`).
   - Verified downstream readers all read `draftPath` or `staged/*.staged.md` / `flagged/*.md` copied from `draftPath` after `:1910`:
     - `articleContamination.scanFile` (`scripts/cron-desk-run.js:3511`)
     - `cron-rhea-gate.js` (`scripts/cron-desk-run.js:3568,3589`) and `exactRheaProof` (`:3582`)
     - Send-back loop (`scripts/cron-desk-run.js:3615-3645`: `keptFile` at `:3619`, `sentBack.noteOf` at `:3620`, `--sent-back` re-run at `:3628` passing the same `writerArgs` with `--packet-only`, so `:1907` runs on the fix too)
     - Staged copy & sidecar (`scripts/cron-desk-run.js:3653,3684-3711`)
     - Wire pulse (`scripts/cron-desk-run.js:3720-3722`) and self-record (`scripts/cron-desk-run.js:3761-3766`)
     - Discord delivery (`scripts/deliver-articles.js:153`)
     - Canon ingest & Pulse publish (`scripts/cron-saturday-run.js:233,317,376,427`)
     - Yesterday's continuity feed (`scripts/cron-desk-run.js:2906`)
   - **One pre-cut read found:** `lep2.selectUsedToolLines` at `scripts/cron-desk-writer.js:1890` reads `savedFiles[0]` before `:1907` (Finding #5).

3. **Paths it misses**
   - All 28 entries in `scripts/newsroom-wake-packages.json` have `active: true` and `packetContract: "v2"`. `scripts/cron-desk-run.js:248,3438` sets `PACKET_ACTIVE = true` and passes `--packet-only` for every `--stage=write` call: Mon–Fri grid seats, Saturday/Sunday `ines-sorensen`, Saturday `nia-rook-weekly`, and both test shells (`scripts/testReporterWrite.sh:63`, `scripts/testReporterDay.sh:110`). **Zero live seats skip this block.**
   - Non-`PACKET_ONLY` paths (`cron-desk-run.js --wake` at `:3906`, bare `main()` at `:4017`, `scripts/modelFitRun.js:165`, direct `cron-desk-writer.js` without `--packet-only`) skip it (Finding #8).

4. **The regexes**
   - CRLF (`\r\n`): `^# \S/m` and `RULE_LINE` handle `\r\n` cleanly.
   - BOM (`\uFEFF`): breaks when `\uFEFF` precedes `# Headline` or `## Section` and a later `# ` exists (Finding #1).
   - Fenced blocks: `^# \S/m` matches inside ` ``` ` fences (Finding #2).
   - Hashtags & spacing: `#Oakland` is ignored; `# 1` at line start matches `^# \S/m`, while `#  Headline` (two spaces) fails to match (Finding #4).
   - Rule-only / emoji talk: `"---\n\n# Headline\n"` cuts `---` while returning `cut: ""` (Finding #3).

5. **Tests that would pass on a broken implementation**
   - `scripts/cron-desk-writer.test.js` has no coverage of `:1907-1909`; `lib/headlineTalk.test.js` leaves `.cut` unchecked on `:20`, `:34-35`, `:38-39`, and `tamsin` (`:14-17`), and checks only `startsWith`/`includes` on `angela` and `tamsin` (Finding #6).
