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
| 2 | Save then remove the 97 legacy rows (G7): export every live Storyline_Ledger row to `output/research-build/2026-12-13-storyline-slim/ledger-before.json` (committed), write the 32 engine-id rows back at rows 2–33 in their order and **clear A34:L to the old last row** (`updateRange` does not clear trailing cells, lib/sheets.js:262-272 — agy F3), read back byte for byte, then confirm the next append would land at row 34. Dry run first. Proof the registry cannot change: buildStorylineRegistry reads ledger rows only by an engine id — the stage regex `^([A-Z]+-\d+):(.+)$` (:975) and `ledgerById.get(e.id)` for registry ids (:1001) — which no `hood-citizen-kind` slug matches; then the first Sunday chain after the cut ships the same registry ids, status and coverage as the week before would predict. Not during the Sunday chain or Sat 16:00. **Many-row sheet write: waits on Mike's go.** | rb | done 2026-12-13 `f2dcf3545` — saved whole (`ledger-before.json`, 129 + header); legacy block was sheet rows 2–98 (one block above the 32), removed by one row delete (no tail left to clear); readback header + 32 engine rows byte for byte MATCH. C120 chain registry read PASS (`desk_signal_c120.json`: the 14 open stages C119 carried, all with coverage, the same 3 uncovered; no stage moved C119→C120, so no ENDED entry — C119's one, INIT-003 design-phase, closed at C119) |
| 3 | ~~Remove the lib/mags.js activeStorylines block~~ | rb | dropped — `loadCitizenKnowledge` has no caller anywhere (only exported, lib/mags.js:901; repo grep 2026-12-13), so the block never runs; the uncalled function is outside this row |
| 4 | Remove the dead storyline-* type entries and byline branches (G9), and `setupStorylineValidation_` (mediaRoomIntake.js:648, 0 callers); the bylineEngine self-tests that pin the storyline formats (utilities/bylineEngine.js:552-557, agy F1) go with them, citing this plan. Engine substrate: rides the next research-build engine candidate's bench (outcome tabs identical, 0 new Engine_Errors), after the media-seen PROD push; never its own PROD. | rb | done 2026-12-13 — rode the i22d bench (arm c vs b: clock / random ids only; Story_Seed_Deck and Story_Hook_Deck identical but ids); bylineEngine self-tests 131/0; agy SHIP; LIVE stage 147 @282 |
| 5 | Note to engine-sheet: engine.270's uncovered line and its coverage read are kept; the tab loses only legacy rows. | rb | done 2026-12-13 (cross-session message with the /dev/null note) |
| 6 | Dashboard storylines panel (G11) — retired: the Tracker tab (`/api/initiatives`) already shows every initiative with its stage and matched articles, so the panel added nothing; removed the Intel panel (IntelTab.jsx, App.jsx fetch), the `/api/storylines` route (server.js), DASHBOARD.md rows and the dashboard rule line; bundle rebuilt (no dashboard/src change since the 11-12 build besides this), pm2 restart 13:54 clean | rb | done 2026-12-13 |

Kept as is: G2–G6, G12 (the live part and its weekly record), the dashboard and queryLedger readers, the desk SKILL.md files, G10.

## Acceptance

1. Task 2: the tab holds the 32 engine-id rows, `ledger-before.json` holds all 129; the next Sunday chain's registry carries every open stage, ENDED entry and coverage the 32 rows imply (read from the shipped desk signal).
2. The next Saturday run after Task 2: Storyline_Ledger upserted, no error in `logs/saturday-run.log`.
3. Task 4: bench outcome tabs identical; `node utilities/bylineEngine.js` self-tests pass without the storyline cases.

## Reviews reconciled

| Review | Lane | File | Result |
|---|---|---|---|
| Plan review | agy | `output/antigravity/2026-12-13-review-p134-plan.md` | SHIP-WITH-FIXES; F1–F3 confirmed at the line and folded; clean checks confirmed |
| Diff review (Task 4 with the media-seen re-base) | agy | `output/antigravity/2026-12-13-review-i22d-diff.md` | SHIP; its map note (storyHook's table is hookToSignal, not domainSignals) confirmed |

### Agreed

- F1 — bylineEngine self-tests pin storyline formats (bylineEngine.js:552-557): Task 4 removes them with the code.
- F2 — the dashboard panel is dead three ways (dist bundle, row order, card fields): Task 6 held for Mike.
- F3 — `updateRange` leaves trailing rows (lib/sheets.js:262-272): Task 2 clears A34:L.
- Clean: the ledger is load-bearing (buildWorldSummary.js:885-1007); removing legacy rows changes no registry or Saturday output; the signal file has no code reader; `loadCitizenKnowledge` has no caller; `setupStorylineValidation_` has no caller (→ Task 4).

### Needs proof

- Live row counts (agy was read-only): Task 2's dry run re-reads the tab.

### New concepts

- held — buildDeskFolders.js:402, buildArchiveContext.js:171 read `activeStorylines` from summaries; legacy manual scripts the desk SKILL.md files still name; not touched (other pipelines' files).

## Changelog

- 2026-12-13 (research-build) — Plan written from a map of the loop and the C110–C119 shipped registries; the ledger is load-bearing for the ENDED entries and the uncovered line, so it stays, slimmed. Sent to agy.
- 2026-12-13 (research-build) — Wiring card on the tab: no engine phase touches it; readers buildWorldSummary, dashboard, post-cycle-review, queryLedger. Signal file kept (the week's audit record); dashboard panel's `active` filter matches no row (Task 6).
- 2026-12-13 (research-build) — agy SHIP-WITH-FIXES; F1–F3 and the clean checks verified at the line. Task 2 clears the tail; Task 3 dropped (function uncalled); Task 4 takes the self-tests and setupStorylineValidation_; Task 6 held for Mike.
- 2026-12-13 (research-build) — Task 2 approved and done: 97 legacy rows removed (saved first), 32 engine rows intact. Next: Task 4 rides the next engine bench (after the media-seen PROD push); Task 6 waits on Mike.
- 2026-12-13 (research-build) — Task 6: Mike's rule (repair if it adds value, retire if stale) → retired; the Tracker tab already carries initiatives with stage and articles. Bundle rebuilt, dashboard restarted.
- 2026-12-13 (research-build) — Task 4 LIVE stage 147 @282 (with infrastructure.22's media-seen line; bench arm c = b but clock / random ids). C120 registry read PASS. Left: Acceptance 2, the Saturday 12-19 upsert.
