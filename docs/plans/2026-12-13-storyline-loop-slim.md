---
title: Storyline Loop Slim Plan
created: 2026-12-13
updated: 2026-12-13
type: plan
tags: [newsroom, storylines, draft]
sources:
  - scripts/buildWorldSummary.js:885-1005 (buildStorylineRegistry), :1473-1477 (storylines by desk), :1583 (Storyline_Ledger read)
  - scripts/cron-saturday-run.js:676-775 (aggregate + merge), :1000-1031 (stepSignals: signal file + ledger upsert)
  - scripts/cron-desk-run.js:1168-1176, :1285-1320 (running stories, storylineTagFor)
  - scripts/beatSliceKit.js:664-700 (uncovered line, engine.270)
  - lib/mags.js:282-310 (activeStorylines block)
  - phase07-evening-media/applyStorySeeds.js:320-322, storyHook.js:160-162, utilities/bylineEngine.js:126-150 (storyline-* types)
  - output/desk_signal_c110..c119.json storylineRegistry (read 2026-12-13); live Storyline_Ledger (read 2026-12-13)
  - /tmp scratchpad storyline-map.md (subagent map, 2026-12-13; claims checked at the line where used below)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.134"
  - "[[2026-12-05-uncovered-storyline-reaches-its-beat]] — engine.270 (engine-sheet), the uncovered line this keeps"
  - "[[2026-09-28-storylines-keyed-to-engine-events]] — the engine-ID re-key the live part runs on"
---

# Storyline Loop Slim Plan

**Approved 2026-12-13:** the storyline ledger and its data are not carried where they serve no purpose; the part that is live is kept; agy reviews the plan.

**Goal:** the storyline loop carries only what a reader uses today — the civic running-stories list, the "ended this week" entries and the uncovered line — and nothing that has no reader.

**Rows:** pipeline.134 · **Owner:** research-build

## Ground truth (read 2026-12-13)

| # | Piece | Reader today | Evidence |
|---|---|---|---|
| G1 | Engine (Apps Script) storyline code | none — retired engine.141/142 (S419), engine.266/268 | godWorldEngine2.js:893-910, storyHook.js:1382-1387: comments only; Storyline_Tracker / Storyline_Intake deleted on live |
| G2 | Registry (buildStorylineRegistry) → desk_signal `storylines` / `storylineRegistry` | civic running stories (cron-desk-run.js:1172), uncovered line (beatSliceKit.js:668-700), sidecar tag (cron-desk-run.js:1312) | C110–C119: 8–20 entries a week, all civic, initiative stages + 2 crisis arcs |
| G3 | Ledger open stage rows → "ENDED this week; now X" entries | the same three readers | buildWorldSummary.js:971-998; C110–C119 shipped registries carry 1–6 ENDED entries a week (C117: 6). Tracker alone cannot say a stage ended — only the ledger holds last week's open stage |
| G4 | Ledger FirstCycle / Articles → `coverage` | uncovered line (engine.270) | buildWorldSummary.js:999-1004; first carried C119: 14 entries with coverage, 3 uncovered (INIT-011, -012, -015) |
| G5 | Saturday stepSignals → Storyline_Ledger upsert | G3, G4 next week; dashboard/server.js:2314-2330; queryLedger.js:657; post-cycle-review.js:92 | cron-saturday-run.js:1027-1031; C119: 8 rows touched |
| G6 | `output/storyline_signal_c<N>.json` | no code reader; it is the week's audit record of the Saturday storyline step (`.claude/TERMINAL.md` §Fact sources names it) | written cron-saturday-run.js:1010-1011; the ledger keeps only running totals, so the per-week verbs live only here — **kept** |
| G7 | 97 legacy `hood-citizen-kind` rows on the tab (FirstCycle 103–108, all open, untouched since C108) | **none** that uses them: stepSignals skips non-engine ids (:1006), the registry keys on engine ids, post-cycle-review counts them as "retired-format" | live tab 129 rows: 97 legacy, 30 initiative-stage, 2 crisis |
| G8 | lib/mags.js activeStorylines block | **none effective** — reads 30 `output/desk-packets/*_summary_c*.json` (newest C109) on every call; 0 carry a high-priority storyline | lib/mags.js:282-310 inside loadCitizenKnowledge; checked all 30 files 2026-12-13 |
| G9 | storyline-* seed types (applyStorySeeds.js:320-322), hook types (storyHook.js:160-162), byline branches (bylineEngine.js:126-150) | **none** — no producer; last storyline-* hook C104; C118–C119 seed deck 0 | engine substrate |
| G11 | Dashboard storylines panel (dashboard/src/App.jsx:174 → server.js:2314) | none effective — the panel asks `status=active`; the ledger writes only `open` / `closed` (cron-saturday-run.js statusFor), so the filter (server.js:2334) returns 0 rows every time | read 2026-12-13 |
| G12 | post-cycle-review.js:92, queryLedger.js:657 | manual scripts; no cron or skill caller found (wiring card 2026-12-13) | kept |
| G10 | `meta.storylines` on canon records (cron-saturday-run.js:312, ingestEdition.js:337) | no reader found | Supermemory ingest path — not touched by this plan |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | ~~Stop writing the signal file~~ | rb | dropped — it is the week's audit record (G6) |
| 2 | Save then remove the 97 legacy rows (G7): export every live Storyline_Ledger row to `output/research-build/2026-12-13-storyline-slim/ledger-before.json` (committed), write the tab back with the 32 engine-id rows in their order, read back byte for byte. Dry run first. Proof the registry cannot change: buildStorylineRegistry reads ledger rows only by an engine id — the stage regex `^([A-Z]+-\d+):(.+)$` (:975) and `ledgerById.get(e.id)` for registry ids (:1001) — which no `hood-citizen-kind` slug matches; then the first Sunday chain after the cut ships the same registry ids, status and coverage as the week before would predict. Not during the Sunday chain or Sat 16:00. **Many-row sheet write: waits on Mike's go.** | rb | not started |
| 3 | Remove the lib/mags.js activeStorylines block (G8). lib/ is not pushed to Apps Script (.claspignore `lib/**`): Node proof — loadCitizenKnowledge output identical before/after on today's files; suites pass; the Mags bot picks it up on its next pm2 restart. | rb | not started |
| 4 | Remove the dead storyline-* type entries and byline branches (G9). Engine substrate: rides the next research-build engine candidate's bench (outcome tabs identical, 0 new Engine_Errors), after the media-seen PROD push; never its own PROD. | rb | not started |
| 5 | Note to engine-sheet: engine.270's uncovered line and its coverage read are kept; the tab loses only legacy rows. | rb | not started |
| 6 | Dashboard panel asks for `open` (G11): dashboard/src/App.jsx:174 `status=active` → `status=open`; proof: /api/storylines?status=open returns the open engine-id rows after Task 2. Code-only, one word. | rb | not started |

Kept as is: G2–G6, G12 (the live part and its weekly record), the dashboard and queryLedger readers, the desk SKILL.md files, G10.

## Acceptance

1. Task 2: the tab holds the 32 engine-id rows, `ledger-before.json` holds all 129; the next Sunday chain's registry carries every open stage, ENDED entry and coverage the 32 rows imply (read from the shipped desk signal).
2. The next Saturday run after Task 2: Storyline_Ledger upserted, no error in `logs/saturday-run.log`.
3. Mags's knowledge block unchanged (Task 3 before/after).
4. Task 4: bench outcome tabs identical.

## Reviews reconciled

| Review | Lane | File | Result |
|---|---|---|---|

## Changelog

- 2026-12-13 (research-build) — Plan written from a map of the loop and the C110–C119 shipped registries; the ledger is load-bearing for the ENDED entries and the uncovered line, so it stays, slimmed. Sent to agy.
- 2026-12-13 (research-build) — Wiring card on the tab: no engine phase touches it; readers buildWorldSummary, dashboard, post-cycle-review, queryLedger. Signal file kept (the week's audit record); dashboard panel's `active` filter matches no row (Task 6).
