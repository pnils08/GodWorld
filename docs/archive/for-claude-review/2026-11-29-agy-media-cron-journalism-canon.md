# Adversarial Review: Media Cron Output & Setup — Journalism Quality and Canon Usage (C117)

- **Date**: 2026-11-29
- **Lane**: `agy` (Antigravity)
- **Canonical copy**: `output/antigravity/2026-11-29-review-media-cron-journalism-canon.md` (commit `c5b79f157`; copied here per builder request so it surfaces in `REVIEW INBOX:`)
- **Scope**: Cycle 117 media cron outputs (`output/cron-compare/`, `output/cron-compare/staged/`, `output/cron-compare/flagged/`, `output/cron-feedback.md`, `editions/cycle_pulse_c117.txt`) and the live 3-wake cron pipeline (`scripts/cron-desk-run.js`, `scripts/cron-desk-writer.js`, `scripts/cron-rhea-gate.js`, `scripts/cronFeedback.js`, `scripts/cron-saturday-run.js`, `scripts/newsroom-wake-packages.json`, `scripts/newsroomWakePackages.js`, `.claude/agents/*/SEAT.md`).
- **Verdict**: **SHIP-WITH-FIXES** *(the pipeline compiles coherent weekly editions and Mags's Saturday narration is strong, but 6 concrete setup/tool defects are actively degrading canon recall, stripping INTAKE provenance, letting contract-failing pieces into `bay-tribune` canon, and flattening reporter voice.)*

---

## Executive Snapshot (C117 Verified Numbers)

- **38** write-wake runs logged in `output/cron-compare/reward-loop-c117.jsonl`; **36** `.md` files staged in `output/cron-compare/staged/` (including 1 byte-for-byte duplicate pair); **3** flagged drafts (`business-desk` invented-voice, `freelance-firebrand` fabricated Elias Varek quote, `luis-navarro` `packet-narration` — all 3 passed on Saturday retry); **9** articles compiled into `editions/cycle_pulse_c117.txt`.
- **25** C117 tooltraces: **67** total W3 tool calls (`canon_recall: 27`, `citizen_lookup: 11`, `sheet_read: 10`, `ask_worker: 10`, `canon_search: 6`, `dossier_read: 3`), **4** calls hit `"tool budget exhausted"`, and **9 of 25** W3 runs made **0 tool calls**.
- **Doctrine boundary respected**: Per `scripts/cron-rhea-gate.js:155-156, 212, 259-261` (Mike-direct 2026-08-07 / 2026-10-18), Civis Systems ledger terms, engine numbers, and sports OVR/potential ratings are intentionally *not* contamination blockers. Findings below focus strictly on unintended structural, retrieval, gating, and craft failures.

---

## Part 1 — Canon Usage Findings

### F1 [HIGH] `TEST_SEAT` (`--seat-file`) strips `RECALL_BLOCK`, `RECALL_KICKOFF`, `seatToolsBlock`, and fourth-wall/craft rules in W3
- **Pointers**: `scripts/cron-desk-writer.js:1522-1523`, `1589-1602`, `1610-1623`, `1697-1718`.
- **Mechanism**: Every seat upgraded to `seatFile` (24 of 28 active packages in `scripts/newsroom-wake-packages.json`) enters the `TEST_SEAT` branch in W3. That branch replaces the system prompt with `whoBlock + TEST_SEAT_BOOT + "File one piece. End it with ## INTAKE..."` (`1522-1523`) and strips `reviewProfile`, `limits`, `signal.plan`, and `output.preflight` via `seatPacket()` (`1610-1622`). It bypasses `RECALL_BLOCK` (`1590`), `RECALL_KICKOFF` (`1717`), `seatToolsBlock` (`1589`), `rubricBlock` (`1601`), `firebrandHeat`/persona bags (`1547`), and the `composeUser` source-naming/fourth-wall prohibitions (`1703-1709`, e.g., *"never [as] the Packet, a tab or a file name"*). In addition, `forceFirstTool` is off in production (`1728`).
- **Input → Wrong output**:
  - **9 of 25** C117 tooltraced W3 runs made **0 tool calls** (`farrah-del-rio`, `freelance-firebrand`, `rachel-torres`, `mason-ortega`, `sharon-okafor`, `talia-finch`, `nia-rook`, `celeste-tran`) — never calling `canon_recall` during W3 composition.
  - Raw internal schema/packet phrasing leaks straight into published copy:
    - `output/cron-compare/staged/sports_c117_anthony-raines_packet-v2_anthropic-claude-sonnet-5-5.staged-0020.md:5` prints the underscored tab name `Oakland_Sports_Feed` in prose.
    - `output/cron-compare/staged/wire_c117_celeste-tran_packet-v2_x-ai-grok-4-3.staged.md:11` prints raw slice prose: `"47 citizen-days were shaped by game-night texture"`.
    - `output/cron-compare/staged/civic_c117_farrah-del-rio_packet-v2_anthropic-claude-sonnet-5-5.staged.md:17` breaks the fourth wall: `"If a cycle is a week, his window is four times what the tracker allows."`
    - `output/cron-compare/staged/sports_c117_hal-richmond_packet-v2_anthropic-claude-sonnet-5-5.staged.md:35` narrates the packet structure: `"The feed carried those lines as a summary and not as his own recorded words, and I print them as the feed carries them."`

### F2 [HIGH] `toolCanonRecall` drops `<3`-char tokens (initials), fails to deduplicate archive/supplemental copies, and hard-clips hits at 520 chars
- **Pointers**: `scripts/cron-desk-writer.js:1087-1088`, `1097`, `1112`.
- **Mechanism**:
  1. Line `1087`: `.filter(t => t.length >= 3 && !STOP.has(t))` drops 1–2 char initials/prefixes, reducing `"T. Jerome"` to `["jerome"]`.
  2. Line `1097`: `seen.has(x.documentId)` deduplicates only by `documentId`, not by normalized title/body hash, allowing duplicate archive + supplemental copies of the same piece to consume multiple result slots.
  3. Line `1112`: `text.slice(0, 520)` truncates every canon hit mid-sentence before quotes or key facts appear.
- **Input → Wrong output**:
  - `output/cron-compare/sports_c117_packet-v2_selena-grant.tooltrace.json:13-18`: `canon_recall("T. Jerome")` matched `"jerome"` in Tamsin Pruitt's C114 civic piece (`Jerome Lindqvist` and `Jerome Banks`). Selena never resolved Ty Jerome's first name and printed `"T. Jerome"` in `sports_c117_selena-grant...staged.md:9`.
  - `output/cron-compare/sports_c117_packet-v2_selena-grant.tooltrace.json:29-34`: `canon_recall("Wendell Carter Jr")` returned two copies of `# The Tip of the Spear` (`[C99 · supplemental]` and `[earlier · archive]`) about a different player (`99-Hustle rating`), wasting 2 of 6 slots.
  - `output/cron-compare/sports_c117_packet-v2_hal-richmond.tooltrace.json:30-35`: `canon_recall("Mark Aitken")` cut off Hal's own C100 Origins piece mid-word (`"He won the Nat"`), hiding Aitken's recorded words and directly driving Hal's `1/3` contract failure (`hal-richmond.rhea.json:83`).

### F3 [MEDIUM-HIGH] `toolSheetRead` without `match` returns the oldest 40 rows (Cycle 30), and `canon_search` returns raw JSONL ledger dumps
- **Pointers**: `scripts/cron-desk-writer.js:1021` vs `1025`; `scripts/cron-desk-writer.js:575` (`mags.searchDisk`).
- **Mechanism**: When `match` is provided, `toolSheetRead` slices from the tail (`rows.slice(-12)` at `1021`, commenting *"append-ordered tabs: the newest rows are the last ones"*). When `match` is omitted, line `1025` slices from the head (`data.slice(0, 40)`), returning ancient rows. Meanwhile `canon_search` ranks `output/simulation_ledger_snapshot.jsonl` ahead of articles and returns raw JSONL rows.
- **Input → Wrong output**:
  - `output/cron-compare/sports_c117_packet-v2_hal-richmond.tooltrace.json:38-43`: `sheet_read({ tab: "Oakland_Sports_Feed" })` burned 1 of Hal's 6 tool calls and 5,607 chars on **Cycle 30** rows (`David Sennet`, `Cy Newell`, `Allen Lopez` — 87 cycles stale).
  - `output/cron-compare/sports_c117_packet-v2_hal-richmond.tooltrace.json:4-10`: `canon_search("Mark Aitken")` burned Call #1 on a raw JSONL ledger row for a different citizen (`Martin Richards`, `POP-00031`). Together, those two wasted calls exhausted Hal's budget on Calls #7 and #8 (`55-68`), blocking his follow-up canon lookups.

### F4 [HIGH] `renderPacketIntake` strips/downgrades INTAKE `NAMES:`, corrupting canon indexing and `Citizen_Media_Usage` credits
- **Pointers**: `scripts/cron-desk-writer.js:486-521` (called at `1834`); `scripts/cron-rhea-gate.js:676, 704-715`; `scripts/cron-desk-run.js:3082-3119`; `scripts/cron-saturday-run.js:277-303, 550-611`.
- **Mechanism**: Post-write, `renderPacketIntake` overwrites the model's `## INTAKE` using only packet-tracked people. It downgrades `exposure.sources` from `'quoted-source'` to `'mentioned'` whenever `quotedIn(meta.quote)` fails an exact 6-word normalized substring match in the prose (`cron-desk-writer.js:508-519`), and emits **0 `NAMES:` lines** if no packet person's exact `name` matches `body` (`501`). `cron-rhea-gate.js:704-715` never checks `parsed.names.length === 0` or quoted citizens mislabeled `mentioned`.
- **Input → Wrong output**:
  - `output/cron-compare/staged/sports_c117_hal-richmond_packet-v2_anthropic-claude-sonnet-5-5.staged.md:49-51`: 885-word profile of Mark Aitken emits **0 `NAMES:` lines** (`hal-richmond.rhea.json:61`).
  - `output/cron-compare/staged/sports_c117_selena-grant_packet-v2_openai-gpt-5-6-luna.staged.md:19-20`: emits **0 `NAMES:` lines**.
  - `output/cron-compare/staged/civic_c117_rachel-torres_packet-v2_anthropic-claude-sonnet-5-5.staged.md:60-64`: Police Chief Rafael Montez, OARI Director Vanessa Tran-Muñoz, and IA lead Samantha Viteri are directly quoted (`lines 7, 15, 27, 33, 37, 45`), yet all three are emitted as `| mentioned` instead of `| quoted-source`.
  - `output/cron-compare/staged/sports_c117_anthony-raines_packet-v2_anthropic-claude-sonnet-5-5.staged-0020.md:23-25`: lists only `Daniel Yoon`, omitting Leo Valdez, Jose Colon, Henry Calzado, Vladimir Gonzalez, and Mark Aitken.
  - Downstream impact: `Citizen_Media_Usage` credits and Supermemory `popids` metadata silently drop those citizens or lose quote provenance.

### F5 [MEDIUM] 4 active sports seats remain un-upgraded (`seatFile: N`, `seatMemory: N`, `writerTools: N`), producing thin/filler copy
- **Pointers**: `scripts/newsroom-wake-packages.json` (`elliot-marbury`, `tanya-cruz`, `simon-leary`, `selena-grant`; `nia-rook` / `nia-rook-weekly` also lack `seatMemory`); `scripts/cron-desk-writer.js:789-795, 1068-1069`.
- **Mechanism**: Seats without `seatFile` or `writerTools` fall into `RECALL_ONLY` (`canon_recall` only, cap 4) with no `citizen_lookup`, `sheet_read`, `dossier_read`, `ask_worker`, or `memory_recall`.
- **Input → Wrong output**:
  - `output/cron-compare/staged/sports_c117_simon-leary_packet-v2_openai-gpt-5-6-luna.staged.md:1-23`: 442-word abstract essay with 1 quote and 0 reporting (`"The Oaks' present facts offer only that much, and no more... they do not explain why a role is being discussed"`), while logging `"why the role change was made"`, `"organizational intention"`, and `"historical comparison"` as missing in `output/cron-feedback.md:7-18`.
  - `editions/cycle_pulse_c117.txt:31-44`: `tanya-cruz` produced a 283-word stub recycling the exact same Mark Aitken `citizenVoice PRESS` quote Ines Sorensen also ran, while logging `"Packet player quotes"` and `"the rest of the feed notes (8 more sentences not carried)"` as missing (`output/cron-feedback.md:16-17`).

---

## Part 2 — Journalism Quality, Gating & Feedback Loop Findings

### F6 [HIGH] `ines-sorensen` has a direct contradiction between `SEAT.md` + `sourcing: "street"` and `reviewProfile.purpose`, causing 4/4 failing grades while `gate: "off"` stages all 4 into canon
- **Pointers**: `.claude/agents/ines-sorensen/SEAT.md:1-3` vs `scripts/newsroom-wake-packages.json:1477, 1481, 1507`; `scripts/cron-desk-run.js:3467-3511`; `scripts/cron-saturday-run.js:353-379, 409-428`.
- **Mechanism**: `SEAT.md:1-3` defines Ines as a street/radio reporter (`"goes to the person the day it happens... Whose words you carry, and how, is yours"`) and `newsroom-wake-packages.json:1481` sets `"sourcing": "street"` (running W2 `citizenVoice PRESS` interviews). Meanwhile `newsroom-wake-packages.json:1507` grades her against the legacy verbatim-pages-only contract (`"verbatim and attributed... the line first... nothing added"`). Because `"gate": "off"` (`1477`) skips Rhea and unconditionally sets `pass = true` (`cron-desk-run.js:3505-3510`), and `contractScore` never blocks staging, all 4 failing C117 drafts staged and were ingested into `bay-tribune` canon by `stepDaily`/`stepSweep`.
- **Input → Wrong output**:
  - `output/cron-compare/reward-loop-c117.jsonl`: Ines scored `2/3` (Nov 25), `1/3` (Nov 26), `2/3` (Nov 27), `1/3` (Nov 28) — `purposeMet: false` on 4 of 4 runs — and staged `disposition: "staged"` with `rheaPass: null` on all 4.
  - In `output/cron-compare/staged/culture_c117_ines-sorensen_packet-v2_anthropic-claude-sonnet-5-5.staged-1715.md:25-27`, Celo Patel's quote (`"So yeah, I hope he stays... He'd be a fool to leave it"`) is stale against the C117 Colorado signing, forcing Ines to patch around it in prose (`"I didn't tell Celo that the contract is already signed. He knew."`).

### F7 [MEDIUM-HIGH] `contractScore` is non-blocking, `reward-loop-c{N}.jsonl` is write-only dead telemetry, and `cronFeedback.js` drops multi-day failures
- **Pointers**: `scripts/cron-rhea-gate.js:887-916`; `scripts/cron-desk-run.js:1616-1620, 3493-3511, 3661-3705`; `scripts/cronFeedback.js:77-79, 98-107`; `scripts/cron-saturday-run.js:353-379, 409-428`.
- **Mechanism**:
  1. `contractScore` runs *after* `gatePass` is decided (`cron-rhea-gate.js:887-889`) and never blocks staging or triggers a bounded rewrite — so `1/3` drafts (`hal-richmond`, `ines-sorensen`) stage and are ingested into `bay-tribune` canon the same evening (`stepDaily` at 18:50 M–F).
  2. `reward-loop-c{N}.jsonl` is written at `cron-desk-run.js:3699-3705` and read by **zero** scripts in `scripts/`, `lib/`, or `.claude/`.
  3. `cronFeedback.js:77-79` reads `*.wake.json` instead, which is overwritten per persona per cycle.
- **Input → Wrong output**: `reward-loop-c117.jsonl` records **38** runs (including 4 failing Ines runs), but `output/cron-feedback.md:20` reports only `25 graded pieces` and silently loses 3 of Ines's 4 C117 failures.

### F8 [MEDIUM] Byte-identical duplicate staging (`tamsin-pruitt`), unretried W2 429 drop (`p-slayer`), and raw `## INTAKE` printed inside `editions/cycle_pulse_c117.txt`
- **Pointers**:
  - `output/cron-compare/staged/culture_c117_tamsin-pruitt_packet-v2_anthropic-claude-sonnet-5-5.staged-0019.md` (Nov 24) vs `staged-0018.md` (Nov 25): `diff -u` exits `0` (3,137 bytes, SHA-256 `ce184e04...`). `cron-saturday-run.js:238-239` deduplicates this on Saturday, but `staged/` and `reward-loop-c117.jsonl` still took two write wakes for identical copy.
  - `scripts/cron-desk-run.js:606-607, 3034, 3189`: `p-slayer` hit a transient Sheets 429 in W2 on 2026-11-25 (`fanout-2026-11-25.report.results.json:24-28`), never wrote `packet.json`, and failed W3 with `"no packet artifact"` (`fanout-2026-11-25.write.results.json:41-47`) without retry.
  - `editions/cycle_pulse_c117.txt:41-44, 80-86, 149-156` (and every compiled article): raw `## INTAKE` blocks (`CLAIM: ... | citizenVoice PRESS ...`) are printed inside the compiled edition file, whereas `stepDaily`/`stepSweep` strips them via `readerCopy()` (`cron-saturday-run.js:277-303`).

### F9 [MEDIUM] Editorial craft convergence on Sonnet seats & cross-desk quote collisions
- **Pointers**: `editions/cycle_pulse_c117.txt:7, 37, 161, 228, 258, 396, 456, 496`; `output/cron-compare/staged/culture_c117_ines-sorensen_packet-v2_anthropic-claude-sonnet-5-5.staged-1715.md:49`.
- **Observed C117 output**:
  - **Template convergence**: Across 4 different Sonnet reporters in the same edition, headlines lock into the same two-sentence aphoristic rhythm (*"Everyone Is Holding Something. No One Is Holding a Date."*, *"Three Neighborhoods Are Sliding. The City Has Two Speeches and No Owner."*, *"The Oaks' Comeback Has Arrived in West Oakland. Belonging Is Taking Longer."*) and closing subheads repeat the exact same first-person checklist pattern (`## What I'm asking for`, `## What I still need`, `## What I want on the record`). Because `TEST_SEAT` drops `SKILL` and craft guidance (`F1`), Sonnet defaults to its house rhythm.
  - **Quote collision**: Mark Aitken's exact `citizenVoice PRESS` quote (*"That door doesn't lock from my side. It just doesn't."*) ran verbatim in Tanya Cruz (`cycle_pulse_c117.txt:37`), Ines Sorensen (`staged-1715.md:49`), and Mags's lede (`cycle_pulse_c117.txt:7`) in the same cycle.

---

## Part 3 — Prioritized Recommendations (For Better Journalism & Canon Usage)

Ranked by impact-to-effort ratio (proposals only — no code modified by `agy`):

1. **Fix `toolSheetRead` tail-slicing & `toolCanonRecall` token/dedup/clipping** *(highest canon ROI, tiny diff)*:
   - In `scripts/cron-desk-writer.js:1025`, return `[data[0]].concat(data.slice(-39))` for append-ordered tabs when `match` is omitted (matching `1021`).
   - In `scripts/cron-desk-writer.js:1087`, preserve short initial tokens when paired with a surname (or match against `As_Player_Data`/roster aliases) so `"T. Jerome"` never collapses to `"jerome"` and pulls civic citizens.
   - In `scripts/cron-desk-writer.js:1097`, deduplicate `canon_recall` hits by normalized title/prefix in addition to `documentId`, and increase snippet length from `520` (`1112`) to ~900–1,000 chars (within the 5,000-char cap) so archive quotes aren't clipped mid-sentence.
   - In `canon_search` (`mags.searchDisk`), demote or exclude raw `simulation_ledger_snapshot.jsonl` rows when `citizen_lookup` is already in the toolset.

2. **Re-attach a lean Canon & Fourth-Wall Guard to `TEST_SEAT` W3 prompts** *(fixes `toolCalls: 0` + packet leaks + Sonnet template convergence)*:
   - Keep `SEAT.md` as the primary voice, but append a compact 5-line W3 addendum in `scripts/cron-desk-writer.js:1522-1523` covering: (a) call `canon_recall` on your primary subject/place if W1 didn't already pull prior coverage; (b) never print raw tab names (`Oakland_Sports_Feed`), packet labels (`citizen-days`, `game-night texture`), or meta-clocks (`"If a cycle is a week"`); (c) vary headline/subhead structure (no repeating `"What I'm asking for / What I still need"` closers).

3. **Fix `renderPacketIntake` so quoted citizens stay `quoted-source` and non-packet ledger subjects aren't dropped** *(fixes `0 NAMES:` & `Citizen_Media_Usage` loss)*:
   - In `scripts/cron-desk-writer.js:508-519`, relax `quotedIn()` from a brittle 6-word exact normalized match to a 3–4-word anchor or quotation-mark proximity check around the speaker's surname so real quotes (`Rafael Montez`, `Vanessa Tran-Muñoz`, `Samantha Viteri`) stay `quoted-source`.
   - Preserve verified ledger names from the model's `## INTAKE` (or `injectPrintedCitizens`) *before* Rhea's INTAKE report so profiles like Hal Richmond's Mark Aitken piece never stage with `0 NAMES:`.

4. **Resolve the `ines-sorensen` contract split & gate `score <= 1/3` before canon ingest**:
   - Align `scripts/newsroom-wake-packages.json:1507` (`ines-sorensen.reviewProfile.purpose`) with `.claude/agents/ines-sorensen/SEAT.md` (or vice versa — pick either verbatim-pages-only OR street interviews, not both).
   - Gate `contractScore.score <= 1` on `rewardLoop` seats with **1 bounded rewrite attempt** (feeding `contractScore.short` back into W3) — or hold `score <= 1` out of `stepDaily` canon ingest (`cron-saturday-run.js:409-428`) so failed drafts don't pollute `bay-tribune` the same evening.
   - Point `scripts/cronFeedback.js:77-79` at `reward-loop-c{N}.jsonl` (or aggregate per-run files) so multi-day seat failures are never overwritten.

5. **Finish the remaining 4 sports seats (`simon-leary`, `tanya-cruz`, `selena-grant`, `elliot-marbury`) + W2 429 retry + cross-desk quote claim**:
   - Upgrade `simon-leary`, `tanya-cruz`, `selena-grant`, and `elliot-marbury` to `seatFile` + `seatMemory` + `writerTools` (with `ask_worker(GRIDIRON)` / `dossier_read` / `sheet_read`) so Oaks/A's coverage stops starving on `RECALL_ONLY`.
   - Add 1–2 exponential backoff retries on Sheets 429 in W2 `runCitizenQuotePass` (`cron-desk-run.js:606-607`) so `p-slayer` isn't silently dropped for the week.
   - Track claimed `citizenVoice PRESS` quote IDs per cycle across desks (or flag reuse in W2) so the same Aitken quote doesn't run verbatim in 2–3 pieces in one edition.
   - Strip `## INTAKE` via `readerCopy()` when compiling reader-facing `editions/cycle_pulse_c{N}.txt` (`cron-saturday-run.js:1578-1602`), keeping provenance in the sidecars/JSON.
