---
title: Every Sports Writer a Seat Plan
created: 2026-12-15
updated: 2026-12-15
type: plan
tags: [newsroom, sports, seats, active]
sources:
  - docs/plans/2026-11-21-reporters-wake-as-themselves.md :45 (the sports mold), :64-76 (the general mold), :112-113 (Tasks 34-35), :207 (the 11-29 deletion)
  - commit 56a174e54 (the four seats mapped to the built molds, 2026-11-29); commit 035b58567 (the drafts deleted)
  - docs/plans/2026-12-03-model-map.md :148, :255, :357 (the four plan their morning as their citizen self; "the research step", 12-04)
  - docs/plans/2026-12-10-the-sports-week-reads-true.md Changelog 2026-12-15 (same tool types for every sports writer)
  - .claude/agents/{anthony-raines,p-slayer,hal-richmond,talia-finch}/SEAT.md (the built molds)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.126"
---

# Every Sports Writer a Seat Plan

**Rulings:** 2026-11-29 — the hand-written drafts for the four were deleted as not built from the molds; the four are built from the molds already built: Selena = Anthony's mold (the Oaks), Marbury = Anthony's mold (the A's), Tanya = Talia's mold (the A's), Simon = Hal's long-form mold with his interviews kept (commit 56a174e54). 2026-12-04 — the four get the research step (a seat morning). 2026-12-14 — media off Sonnet: only Mags, Carmen, Anthony, Hal stay on Sonnet, so the 11-29 "Sonnet" for Marbury is superseded; each seat keeps its current models. 2026-12-15 — every sports writer gets the same tool types (archive, past stories, citizen lookup, city sheets, player cards, both roster tabs, own memory, ask a city worker); who they are and the beat differ. pipeline.126 approved as the next job.

**Goal:** Selena Grant, Elliot Marbury, Tanya Cruz and Simon Leary each wake from one SEAT.md built from their mold, with the full sports tool set; the four built sports seats carry the same tool set.

**Rows:** pipeline.126 · **Owner:** research-build

## What is true today (read 2026-12-15)

| # | Fact | Evidence |
|---|---|---|
| F1 | The four have IDENTITY / LENS / RULES / SKILL files and no SEAT.md; no seatFile, seatMemory, seatDossier in their packages. | .claude/agents/<slug>/; newsroom-wake-packages.json selena 1154-1212, marbury 324-379, tanya 448-498, simon 499-551 |
| F2 | Without a seat file the morning is citizenVoice.js as the citizen self, and the writer prompt is the shared kickoff (records: "do no arithmetic the Packet has not already done"; hygiene: "numbers stay Packet-backed"). With one, the prompt is the seat file and the Packet. | cron-desk-run.js:2418, :1776; cron-desk-writer.js:1585, :1691, :1765 |
| F3 | writerTools is granted only to WRITER_TOOLS_SEATS (marbury, hal, anthony, p-slayer, talia); OWN_TOOL_SEATS is hardcoded the same. Selena, Tanya, Simon are outside both. | newsroomWakePackages.js:19, :90; cron-desk-writer.js:1158 |
| F4 | Tools today: Anthony, P Slayer all eight; Hal no roster tabs; Talia no cards, no roster tabs; Marbury no memory, no ask_worker; Selena, Tanya, Simon past stories only. | packages; SEAT.md tool lists |
| F5 | Memory needs only seatMemory: all four have a POPID in persona-map.json (Selena POP-00591, Marbury POP-00166, Tanya POP-00014, Simon POP-00016). | cron-desk-writer.js:1122; scripts/persona-map.json |
| F6 | Record builders: Selena buildOaksBeatSlice, Marbury buildMarburySlice (old scored slices); Tanya, Simon loadTanyaSlice / loadSimonSlice on the old path. The mold's record is makeSportsRecord, whose SPORTS_NAMES already lists all four. | newsroom-fanout.js:452, :457; cron-desk-run.js:1950, :1979; sportsRecord.js:55, :105 |
| F7 | Tanya and Simon are `sourcing: named` and take the evidence-bound interview branch (D6); a seat file moves them to the own-life interview. | model-map plan :255; cron-desk-run.js:585 |

## Tasks

Each seat follows the sports mold (reporters-wake plan :45) in order: read what the seat gets now → SEAT.md written from its mold seat, every word shown to him before it lands → the record from makeSportsRecord → package (seatFile, seatMemory, seatDossier, rosterTabs, writerTools; models unchanged) → BEAT_BUILDERS entry, old branches guarded → test day under the no-write guard → agy after each step. The six old files are archived at the seat's first live read. Voice Essence stays.

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Shared wiring: Selena, Tanya, Simon into WRITER_TOOLS_SEATS and OWN_TOOL_SEATS; suites. | rb | Selena done with Task 2 (2026-12-16); Tanya, Simon at their tasks |
| 2 | Selena (Tue) from Anthony's mold, on the Oaks: Oaks_Roster where Anthony has As_Player_Data; record on makeSportsRecord with the Oaks. | rb | on main 2026-12-16 (`4af575f01`); first live Tue 2026-12-22, read at Task 7 |
| 3 | Marbury (Wed) from Anthony's mold, on the A's: cards, his own pick; the shared Packet lines (F2) stop reaching him with the seat file. | rb | not started |
| 4 | Tanya (Wed) from Talia's mold, on the A's: people and picks; mornings per pipeline.119. | rb | not started |
| 5 | Simon (Thu) from Hal's long-form mold, his interviews kept, the A's and the Oaks. | rb | on main 2026-12-19; first live Thu 2026-12-24, read at Task 7 |
| 6 | Same tools on the built seats: Hal rosterTabs; Talia seatDossier + rosterTabs; the tool lines of the four built SEAT.md files name the roster tabs (each line shown before it lands). | rb | not started |
| 7 | Proof: each seat's test day (no write), then its first live piece read against its last piece before the seat; zero tool calls is a finding. | rb | not started |

## Acceptance

1. Each of the four wakes from its SEAT.md with the eight tool types — proven by its test day trace and its first live piece.
2. No SEAT.md word lands that he has not seen — proven by the Changelog (each text shown, then approved).
3. The eight built sports seats carry the same tool flags — proven by a package read and the validator suite.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Inventory of the molds, the four seats and the wiring | rb (Sonnet subagent, key claims checked at the lines) | this plan §What is true today | read-only |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | Built from the molds, not hand-written | ruling 2026-11-29 | reporters-wake plan :207 |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | OWN_TOOL_SEATS matters for a TEST_SEAT writer | subagent | a seat test day with and without the three in the list | cron-desk-writer.js:1158, :1334 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | The shared records-piece Packet lines (F2) for writers without a seat | engine.394 | none left among sports writers once the four are seats; other desks keep them | held — not this row |

## Open questions

- None open. Each SEAT.md text goes to him word for word at its task.

## Changelog

- 2026-12-15 (research-build) — Created on his yes to pipeline.126 next, from the molds, the 11-29 mapping and the 12-15 same-tools ruling; models stay as set 12-14.
- 2026-12-16 (research-build) — Task 2 on main (`4af575f01`, fast-forward from p126-selena-seat). agy SHIP-WITH-FIXES (output/antigravity/2026-12-15-review-p126-selena-seat.md) folded: pinned test lists carry her; the delivery log reads selena_record_slice; buildSelenaRecord.test.js (20: Oaks rows C-1..C+1, colleagues and her own filed pieces, sits out on empty / missing / stale feed, Tuesday grid, builder maps, OWN_TOOL_SEATS, delivery path; each check broken by hand and failing). Her morning Llama 4 Maverick → Haiku 5.5 on OpenRouter (builder 2026-12-16: "Yes it should move to haiku"); write stays GPT 5.6 Luna. agy re-review SHIP (output/antigravity/2026-12-16-review-p126-selena-fold.md), six suites exit 0 on its run (spend guard blocks two of them here). Left: a people:true flip is unseen by the test (needs a ledger fixture). No test day (no paid test runs); her first live Tuesday is the read.
- 2026-12-19 (research-build) — Task 5 on main: Simon's SEAT.md as the builder read it ("simom is good to go"); both clubs (the draft he approved), his interviews kept. Record buildSimonRecord.js (both clubs, colleagues' pieces, the feed's people), package SIMON-LEP2-2 (seat file, memory, cards, roster tabs, 6 look-ups; models unchanged), both builder maps, tool lists, delivery log. Suites PASS: buildSimonRecord (20), buildSelenaRecord, buildSimonSlice, beatSlices. Not run (spend guard): newsroomWakePackages, cron-desk-writer; their pins are updated.
- 2026-12-19 (research-build) — Task 5 proof, on his unlock: newsroomWakePackages and cron-desk-writer suites PASS. Two practice mornings, no write (output/test-shell/20261219-0207*-simon-leary-morning*): with his C120 column on file he passed; with it hidden he picked Trevor Henderson, the Oaks' third center, with three people to interview, $0.002. Finding: 0 look-ups in both mornings. His plan says "three straight good games" and lists four. agy re-review SHIP-WITH-FIXES, his seat clean (output/antigravity/2026-12-19-review-i21-grades-fold-2.md). Read Thursday's look-ups and that kind of count.
