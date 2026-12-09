---
title: UNDOCKED Two-a-Night Fixes Plan
created: 2026-12-05
updated: 2026-12-05
type: plan
tags: [pipeline, undocked, active]
sources:
  - output/production_log_run_cycle_c118_gaps.md §G-EC-p125b–f (filed from pipeline.125's review)
  - output/engine-sheet/2026-12-04-p125-review/review.md (F4, F7, F11, F12, F23)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.129"
  - "[[2026-12-04-undocked-spends-its-budget]] — pipeline.125, which turned on two a night"
---

# UNDOCKED Two-a-Night Fixes Plan

**Builder's words (2026-12-05):** "Yes , we are going to pick them up next session" (on opening a row for the five faults pipeline.125's review left out).

**Goal:** the five show faults that grow with two pilots a night are fixed, the three that bite first before or soon after the first two-a-night flight (the night after the C119 fire, Sun 2026-12-06).

**Rows:** pipeline.129 · **Owner:** engine-sheet

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | G-EC-p125d — the nightly cast never falls back to the August draw (`cron-undocked-run.js` `loadCast`). Two doors, both shut: a failed tab read (bounded retry, then throw) and a read with no rows for the target (throw by name). Ruled 12-05: no flight, flagged — the 21:47 canary reads no new sidecar as unhealthy | es | merged to main 12-05 16:56 (smoke + dry-run passed); first live flight 12-05 20:30 |
| 2 | G-EC-p125e — a returning pilot is briefed fresh. Changed from N4 (marker carries facts): `ensureBrief` builds the brief in memory and rewrites the file only when it differs, so no brief text changes (pilot briefs are hands-off) and age / employer-name drift is caught too | es | merged to main 12-05 16:56; first live flight 12-05 20:30 |
| 3 | G-EC-p125c — the board counts only aired rows (TargetCycle <= World_Config cycleCount), the engine's rule (`undockedStandings.js` `compute`). The gap entry understated it: the led-weeks replay also counts unaired cycles (live 12-05: CyclesLed sums to 16 over 16 TargetCycles incl. unaired 119; Kimball-Ostrow streak 3 includes C119). Ruled 12-05: aired board + this week so far beside it (sidecar fields per pilot: unaired nights / points / credits), read by the Nia slice, the show record and the Saturday audit (`undockedGroundTruth`, `undockedBoardCandidates`) | es | built, offline-proven (repro3 all pass on the live feed at C118; parity C110/114/117/118/119); agy folded. Live 12-05 17:37 (pipeline.130's first recount, aired through C118): led weeks sum to 15 over the aired cycles (16 before, with unaired C119), Kimball-Ostrow streak 2 (3 before); the week so far beside it: Henderson, Miller, Han 2 nights each. Read again after the 20:30 run |
| 4 | G-EC-p125b — a pilot's handoff saves before the runner cuts the night. Opus agent: cause = SIGKILL 15 s after SIGINT while a game command is in flight (jump 68 s p50 / 79 s max; 22 of 35 Haiku nights lost, all SIGKILL); fix = 100 s grace, one SIGINT per flight (`scripts/undockedStop.js`), cron timeout adds the grace, sidecar `handoffSaved`. Ruled 12-05: the note does not raise magnitude (main `61aa5b30a`). Follow-ups not built: the client abandoning its in-flight command on SIGINT (live client tree); TODO growth uncapped (~$0.002 a carried handoff) | es | merged to main 12-05 16:56. Smoke A: exit 0, window, shutdown 61 s, handoff saved, no kill; B: exit 0, pilot-stopped, 8 s, saved, one SIGINT. Suites on the test unlock 12-05 17:29: undockedStop 8/8, cron-undocked-run ok, cronSaturdayRun 217/0 |
| 5 | G-EC-p125f — a fire that lands mid-run does not orphan that run's nights (`cron-undocked-run.js` cycle read once). Opus agent, worktree branch `worktree-agent-ae2a008a64bd99acb` (`a0f19c169`, `0f8cf6964` on base `dd73df960` = Tasks 1–3): `gateAndPush` re-reads cycleCount once per pilot before the gate and pushes at max(start target, read + 1); flown Cycle unchanged everywhere else. Repro `output/engine-sheet/2026-12-05-p129/task5/repro.{js,out}` (fire between pilots: old orphans pilot 2, new airs it at c120, no duplicate row). Residual: a re-read inside the fire (Phase 2 tab read → Phase 10 counter write) still misses — recorded, left (builder) | es | merged to main 12-05 16:56 |
| 7 | G-EC46 — the handoff saves whatever the game command in flight is doing (Task 4's unbuilt follow-up). Client (`output/kimi/spacemolt-phase0/commander`, branch `p129-abort`): the turn's abort signal reaches the game request (`loop.ts:112` → `tools.ts` `executeTool` → `api.ts` `execute` / `doRequest` fetch, and the rate-limit sleep); an aborted request returns a tool result saying the night ended mid-command, not a reconnect-and-retry; the loop then stops and the client writes the handoff. The server may still finish the move; nothing is cancelled there. Proof: a client stopped mid-travel exits with the handoff written in seconds, no SIGKILL; bun tests + tsc; then one live night with `handoffSaved` true on every flight. Merge outside 20:15–21:45 | es | merged to client main `223d5c4` 2026-12-08 ~02:35 CST (branch `p129-abort`: `d14e7b8`, fold `11e5534`, R1 `223d5c4`; tsc baseline only, bun 26/26 incl. `src/api.abort.test.ts`). First live night Tue 12-08 20:30: both stops clean, no kill (the stop part proven); Wilton's handoff lost by another door — G-EC52, Task 8. `commander.ts` / `loop.ts` have not run with it (tsc over the whole graph clean; a bundle is spend-guarded). Rollback: client `git reset` to `0950366` |
| 8 | G-EC52 — the handoff names why there is no note, and a fast failure is retried. pi-ai `complete()` returns a provider error as a reply (stopReason error, no text); the old code made that null and logged every null as "session too short" (Tue 12-08 Wilton, 3 s, 20-minute flight; cause likely a provider error reply, not proven — the error was thrown away). Client: `generateSessionHandoff` returns text + reason; too short (message count), model error (its text), timed out, empty reply, call failed; two tries, retry decided before the 1 s pause, both inside the 20 s the runner's grace was sized for; a backstop timer; a reply that errored mid-stream is retried and its text kept only as a fallback of 40+ characters, with why it was cut; the request carries `UNDOCKED_REQUEST_TAG`. The "Handoff saved to captain's log" line is unchanged. | es | merged to client main `25883bc` 2026-12-08 22:1x CST (branch `p129-handoff`: `adfaac5`, fold `02c85e3`, final fold `6708cd2`); agy review and re-review both SHIP-WITH-FIXES, folded — **the final fold (20 s budget, backstop, 40-char floor, same-tick rule) is unreviewed**; tsc baseline only; bun 50/50 incl. `src/handoff.test.ts` 24. The captain's-log write's deadline: Task 9. The commander block has a source-text test only. First live night Wed 12-09 20:30 — a clean night proves no regression only; the retry is proven when a failure recurs. |
| 9 | The handoff's captain's-log write has a deadline (builder 12-08: "lets chase the captains log issue"). It was the one shutdown game call with no signal: a rate-limit wait (up to 300 s), the 5–160 s reconnect backoff or a hung request could outlast the runner's 100 s grace and SIGKILL the client (the TODO is written first). History to 12-08: 73 saved flights, every write in the same second as the TODO bar a clock tick, none failed — a door never used. The summary and the write share 21 s from the handoff's start (summary budget 19 s + its 1 s backstop by 20 s; the write gets what is left, floor 1 s) — the runner's 79 + 20 + 1 = 100 s sizing; at the deadline the write returns "interrupted", logged "no answer within N s; the TODO holds the note". A stop during a body read also says "interrupted" (was "http_error HTTP 200"). | es | merged to client main `5764760` 2026-12-08 ~23:2x CST (branch `p129-clog`: `677c80d`, fold `a40fd90`); agy SHIP-WITH-FIXES folded (F1 checked in Bun and not applied: the pending timer does not hold the process). Recorded: the 1 s floor is tight when the session must be renewed first — the write then fails "interrupted", the TODO holds the note. bun 57/57; the new stalled-body test fails on the old code. |
| 6 | One agy review of the diffs; merge outside 20:15–21:45 and outside Nia's packet → gate window | es | done: two agy reviews, smoke, dry-run (branch and main), merged 16:56. Left: the live read of tonight's flight and the Sun 12-06 night (Acceptance 2) |

## Acceptance

1. Each gap entry's failure is reproduced offline before its fix and gone after (named per task at build).
2. A two-a-night week runs with no August pilot, no stale brief, and one leader named by standings and the engine on every day.

### Acceptance 2 reads (the week airing c120)

| Night (CST) | Pilots (slot) | Cast source | Brief | Board | Handoff | Canary |
|---|---|---|---|---|---|---|
| Sun 12-06 | Rivera POP-00818 (cast-1), Diop POP-00929 (cast-2), both new | Undocked_Draw tab, TC 120 | new, BRIEF/7 | aired thru C119, leader Kimball-Ostrow; week: Rivera 10, Diop 5 | saved / saved | healthy 2/2 |
| Mon 12-07 | Osei POP-01110 (cast-3), Samson POP-00186 (cast-4), both new | Undocked_Draw tab, TC 120 | new, BRIEF/7 | same leader; week 4 pilots (Osei 10 + 990 credits, Samson 10) | saved / **lost** — travel in flight, SIGKILL at 100 s (G-EC46) | healthy 2/2 |
| Tue 12-08 | Wilton POP-00215 (cast-5), Wu POP-00823 (cast-6), both new | runner slots cast-5/6 (draw tab, TC 120) | new, BRIEF/7 | one leader, Kimball-Ostrow (38 rows) | **lost** / saved — Task 7's stop worked on both (window stop, exit 0, no kill, shutdown 2.9 s / 2.7 s; Wilton's in-flight mine returned a tool error at the stop); Wilton's summary call returned nothing in 3 s and the client logged it as "session too short" (G-EC52); no TODO.md in his session dir | healthy 2/2 (21:47) |

Rotation (`pickPilot`: fewest flights this Cycle, then slot): Tue cast-5/6 (new), Wed Rivera + Diop return (first returning-pilot brief), Thu Osei + Samson (Samson with no TODO.md).

Nightly read from Wed 12-09 (Task 8): grep the episode log for `Handoff attempt 1 got no note`, `No handoff generated —` and `Handoff: partial note kept` — a kept partial still makes the sidecar read `handoffSaved: true`, so the table says "partial" when that line is there. Wilton (POP-00215) returns with no TODO.md, like Samson; neither gets a hand-written one. Spend: the sidecar's costUsd counts usage events and never included the handoff call; from Wed the handoff request carries the show's tag, so tag-side spend gains that call from night 4 on.

## Builder rulings

- 2026-12-08 — Samson's lost handoff (G-EC46), offered as "open the client fix as a new job, or leave it": "2 , then 1" — the fix is built. Carried as Task 7 here, not a new row: Task 4's goal (the handoff saves before the night is cut) is this row's and is not met while a long command can still lose it.

- 2026-12-05 — Mid-week board: "Aired + week so far" (the board ranks aired weeks only, one leader everywhere; each pilot carries the week's unaired points beside it).
- 2026-12-05 — Go-live for Tasks 1/2/4/5: "Unlock, smoke, merge" — on the builder's spend unlock (outside 20:15–21:45), the Task 4 smoke kit (A: jump in flight; B: idle stop then window) and one runner --dry-run from the branch, then merge `p129-merge` to main before Sun 12-06 night's flight.
- 2026-12-05 — The board's Sunday lag (agy F3): "Recount after the fire" (pipeline.130).
- 2026-12-05 — Task 5, a night that airs late (fire landed mid-run): counts in the week it airs for bets ("Yes, it's that week's"); keeps the week it was flown on its record ("Week it was flown"); the rest of the night: "Which ever fits a 'reality game show' … lottery chosen citizens to compete in a space exploration reality show" → the week's cast finishes the night (the episode was cast and begun under that lineup; today's behaviour, no change); the in-fire residual: "I'll go with what you recommended" → recorded, left (fires run by day; bites only on a fire during 20:30–~21:22).
- 2026-12-05 — A night with no readable cast (tab unreadable after retries, or no cast drawn for the target): "No flight, flagged".

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Task 7 fold re-review (`11e5534`) | agy | `output/antigravity/2026-12-08-rereview-p129-task7-fold.md` (brief `docs/for-claude-review/2026-12-08-es-brief-agy-p129-task7-fold-rereview.md`) | SHIP-WITH-FIXES: F1–F3 closed. R1 (the session-expired test never reached the branch's check) verified: a stop during the reply's read is caught by the fetch abort first, so that check is a backstop no test can reach; the test now stops server-side and asserts no renewal and the session kept (`223d5c4`), renamed to say so. Doc note folded: runner comments cite `commander.ts:512` |
| Task 7 client diff (branch `p129-abort` `d14e7b8`) | agy | `output/antigravity/2026-12-08-review-p129-task7.md` (brief `docs/for-claude-review/2026-12-08-es-brief-agy-p129-task7-client-abort.md`) | HOLD; all three verified at the code and folded in `11e5534`: F1 (session renewal and session-expired branch ignored the stop — up to 315 s backoff; a failed renewal threw) → signal through `ensureSession`, error returned; F3 (captain's-log reply error ignored, "saved" logged anyway; TODO written after the network call) → TODO first, "saved" only on success; F2 (no test on the abort paths) → `src/api.abort.test.ts` 6 cases, the F1 two fail on `d14e7b8`. Re-review below |
| Tasks 1/2/4/5 diff (branch `p129-merge`) | agy | `output/antigravity/2026-12-05-review-p129-tasks1245.md` (brief `docs/for-claude-review/2026-12-05-es-brief-agy-p129-tasks1245-diff.md`) | SHIP-WITH-FIXES; merge seams clean (0 drift vs both agent branches). F1 (log read before flush) verified, folded on the branch (did not reproduce 20/20; harmless wait). F2 (runner has no SIGTERM handler: stale lock, no sidecar, orphaned client) verified, pre-existing, mitigated by the new 120 s timeout margin — left. F3 (a night crossing K mid-run scores on the share scale until the next night's settle) verified, self-heals — left. F4 (repro does not run the runner's main) verified — the smoke kit is owed before merge |
| Tasks 1–3 diff | agy | `output/antigravity/2026-12-05-review-p129-tasks1-3.md` (brief `docs/for-claude-review/2026-12-05-es-brief-agy-p129-tasks1-3-diff.md`) | SHIP-WITH-FIXES. F1 (Saturday crossover candidates miss the week) verified, folded; F2 ("more points" for a newcomer) verified, folded; F4 (week Holder not backfilled) verified, folded; F3 (board lags a Sunday fire until the 20:30 recompute; the 07:30 / 12:30 Sunday wakes read the old cut) verified — builder 12-05: "Recount after the fire" → its own row, pipeline.130 (the run-cycle chain is not this row's file) |

## Changelog

- 2026-12-08 (engine-sheet, S820) — Task 9 merged to client main `5764760` on the builder's word ("lets chase the captains log issue"): the captain's-log write has a deadline inside the runner's grace; agy review folded; flies Wed 12-09 20:30 with Task 8.

- 2026-12-08 (engine-sheet, S820) — Task 8 (G-EC52) merged to the client main `25883bc` on the builder's word ("Let's fix the undocked gap g-ec52 now"): the handoff names its reason and retries a fast failure; final fold unreviewed; flies Wed 12-09 20:30.

- 2026-12-08 (engine-sheet, S820) — Night 3 of 7 read (Tue 12-08), Task 7's first live night: both stops clean, no kill; Wilton's handoff still lost — the summary call came back empty and the client calls that "session too short" (G-EC52). Wu's saved.

- 2026-12-08 (engine-sheet, S820) — Task 7 merged to the client main after agy's re-review (SHIP-WITH-FIXES, R1 folded); flies from Tue 12-08 20:30.

- 2026-12-08 (engine-sheet, S820) — Task 7 added on the builder's word: the client drops its in-flight game request on the stop so the handoff always saves (G-EC46).

- 2026-12-08 (engine-sheet, S820) — Night 2 of 7 read (Mon 12-07): clean bar Samson's handoff lost to a long travel (G-EC46); table in §Acceptance 2 reads.

- 2026-12-06 (engine-sheet, S818) — C119 fired 21:46Z clean; cast of six drawn for C120. Sun 20:30 two-a-night not yet read at close.
- 2026-12-07 (engine-sheet, S819) — First two-a-night read (Sun 12-06 20:30 run, airs c120), night 1 of 7 for Acceptance 2: cast from the Undocked_Draw tab (TargetCycle 120, 6 cast, 3 alt), no August fallback; `undockedPilotsPerNight 2, cast 6 allows 2`; both pilots new (Latasha Rivera POP-00818, Zaniya Diop POP-00929), minted, briefs generated on BRIEF/7 (the returning-pilot brief path not exercised yet); both sidecars stopReason window, exit 0, killedAfterGrace false, handoffSaved true (shutdown 21.8 s / 9.0 s); gate auto-approved 2, Undocked_Feed TargetCycle 120 (second push `1 already present`, no duplicate); standings aired through C119, leader Kimball-Ostrow (led 3, streak 3), the week beside it (Rivera 1 night 10 pts, Diop 1 night 5 pts); the engine reads the same Undocked_Standings tab (`generateCitizensEvents.js`), so one leader; 21:47 canary healthy, 2 of 2 landed. Left: the rest of the week (a returning pilot, through Sat 12-12), then close.

- 2026-12-05 (engine-sheet, S815) — First live flight read (20:30, Trevor Henderson, airs c119): cast from the Undocked_Draw tab (3 cast, 3 alt; 1 pilot at cast 3); the brief regenerated on the new marker (BRIEF/6 → /7); sidecar stopReason window, exit 0, shutdownMs 3,246, graceMs 100,000, killedAfterGrace false, handoffSaved true; gate auto-approved, 1 row pushed (7 for c119); 21:47 canary healthy, 1 of 1 landed. Board after it: aired through C118 (leader Kimball-Ostrow), the week beside it (Henderson 3 nights 44.62, Miller 2 30.05, Han 2 39.67); the recount cron silent since 17:42 (cycleCount = airedThrough). World_Config undockedCastN 6, so the C119 draw sets up Sunday's two a night. Left: Sun 12-06 night (Acceptance 2).
- 2026-12-05 (engine-sheet) — Tasks 1/2/4/5 merged to main 16:56 on the builder's spend unlock: smoke A + B pass, runner --dry-run exit 0 from the branch and from main (cast from the draw tab, 1 pilot at cast 3). Branch suites left unrun (test guard); run 17:29 on the builder's test unlock, all pass.
- 2026-12-05 (engine-sheet, S813) — Task 3 + readers built and proven offline; agy SHIP-WITH-FIXES, F1/F2/F4 folded, F3 to the builder. Tasks 4–5 handed to two Opus agents in worktrees (builder: "Use opus agents when helpful"). Tasks 1–2 built in the runner, offline proof held on the builder's spend/test unlock.
- 2026-12-05 (engine-sheet, S813) — agy F3 ruled: recount after the fire, opened as pipeline.130.
- 2026-12-05 (engine-sheet, S813) — Builder rulings on Tasks 1 and 3 recorded; Task 2 approach set (whole-text compare, no marker change); Tasks 1–3 in progress.
- 2026-12-05 (engine-sheet) — Opened on the builder's word from pipeline.125's deferred faults (gap log G-EC-p125b–f); 1–3 first.
