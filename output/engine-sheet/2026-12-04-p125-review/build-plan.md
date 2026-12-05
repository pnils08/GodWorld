---
title: UNDOCKED Spends Its Budget — Build Plan
created: 2026-12-04
updated: 2026-12-04
type: plan
tags: [pipeline, undocked, draft]
sources:
  - docs/plans/2026-12-04-undocked-spends-its-budget.md (§Builder rulings, §Builder rulings on the deep review, §Sequencing)
  - output/engine-sheet/2026-12-04-p125-review/review.md (F1–F26, §agy review folded)
  - output/antigravity/2026-12-04-review-p125-undocked.md
  - docs/plans/2026-12-03-model-map.md (infrastructure.21, Task 3 "Usage by class")
  - docs/reference/DEPLOY_HISTORY.md §PROD stage 95 (engine.372), stage 99 (engine.373)
pointers:
  - "[[../../../docs/engine/ROLLOUT_PLAN]] — pipeline.125"
  - "[[../../../docs/plans/2026-12-04-undocked-spends-its-budget]] — Task 4"
---

# UNDOCKED Spends Its Budget — Build Plan

*Written by an Opus Plan agent (read-only; text saved by es 2026-12-04). es checked X1 (`undockedShowContract.js:19`, `:40-45`), X2 (`undockedEpisodeAdapter.js:1008-1011`), X3 (`scripts/citizen-wake.js:58-60`) at the line — hold.*

**Builder's words (2026-12-04, verbatim from the plan):**
- "I think the show can run 7-8!dollars as its purpose is become the sims most revered reality show"
- "We can move to game points but this needs a deeper review to get this game show locked down so the sim knows how to absorb it"
- "A mix of longer nights , more pilots a night and the lottery being open to new and repeat guests ."
- Picked 2026-12-04 (budget plan §Builder rulings on the deep review): **lines follow the night**; **bigger cast, chance repeats**; **2 × 20 min now, then grow**; **keep weeks already awarded; ties broken by credits, then first to reach the score**; settle the straddling points slips "on the old scale (that week's slips decided as placed; the next week's line on the new scale)".

**Goal:** the four rulings land behind off-by-default switches, each proven off disk; a week of two-a-night flights is read against the bill inside $7–8 a month.

**Rows:** pipeline.125 · **Owner:** engine-sheet. The row names the Nia files it edits: `.claude/agents/nia-rook/SEAT.md`, `docs/media/NIA_ROOK_UNDOCKED_BAG.md` (TERMINAL.md §Jobs: files other pipelines run on change only inside a job that owns them).

## Corrections to the inputs (read at the line)

| # | Input claim | What the code says |
|---|---|---|
| X1 | "the night's episode id carries its flight time" (budget plan §Sequencing) | True on disk only (`staged/archive/undocked-pop01209-2026-11-29T02-30-33.json`; runner `undockedEpisode.js` ts). The tab's EpisodeId is `undocked-pop01224-Y3C14[-eK]` (`undockedShowContract.js:40-45`), and `validateFeed` rejects a real date on it (`:19`, `:110`). The engine and `undockedStandings.js` read only the tab, so "first to reach the score" = tab row order (P1). |
| X2 | "The 34-cell back-score write" | The share score must survive for the led-weeks replay and the straddle settle, and `applyPointsRescore` overwrites the archive fact (`undockedEpisodeAdapter.js:1010`). The back-score therefore writes **PointsDelta + PointsShare per changed row** (≈34 rows ≈ 68 cells) plus one header cell. The exact count comes from the dry diff. |
| X3 | Show reserve fix at `lib/wakePerception.js:1358` | `lib/` is engine substrate (TERMINAL.md §Jobs). `scripts/citizen-wake.js:60` already resolves `SHOW_RES` with an override, so the dial is read there and `lib/` stays untouched. The constant `:1358` becomes the fallback. |
| X4 | Client "never compiled" | Bun runs `src/commander.ts` directly (`undockedEpisode.js:208-210`, `package.json` scripts). Every flight since 2026-11-21 ran 19182e5 (commit date 2026-11-21 04:08). So "never compiled" means never type-checked (`node_modules/.bin/tsc` is present). |
| X5 | The provider's cost / cached-token pricing | pi-ai reads only `prompt_tokens`, `cached_tokens`, `completion_tokens`, `reasoning_tokens` (`pi-ai/dist/providers/openai-completions.js:106-128`). It sets `cacheWrite: 0`, prices with the **clone's** registry entry (`models.js:22-28`), and the Haiku 5.5 clone carries Haiku 4.5 prices of $1 / $5 / $0.10 per M (`models.generated.js:5865-5878`, clone rule `src/model.ts:74-94`). Never use `usage.cost`. Whether the raw response carries cost cannot be determined from installed code (P3). |

## Scope: F1–F26

Rule: a fault is IN only if a ruling cannot land without it. Copy the rulings make false is IN.

| F | IN/OUT | Why (ruling) |
|---|---|---|
| F1 sidecar undercounts (U1 cache, U2 mid-turn, U3 fixed price) | IN — R3 | the meter "fix … then grow" |
| F2 two pipeline.113 facts wrong | OUT | corrected in the review; no code |
| F3 thinking unproven | OUT | the meter counts output whether or not the model reasons (`openai-completions.js:110` adds reasoning tokens); belongs to the "grow" row |
| F4 handoff lost on SIGKILL | OUT → gap log | not the meter (`undockedEpisode.js:239-243`); more nights magnify it — "grow" row |
| F5 pilot lines ignore the night | IN — R1 | the ruling itself |
| F6 pilot draws audience wager lines | IN — R1 | named in the ruling; fixed with a pilot-only pool |
| F7 standings.json vs engine board row sets | OUT → gap log | pre-existing; the new tiebreak is made identical in both readers |
| F8 weekly digest W1 crash | OUT | pipeline.121 fix proves at Sat 12-05 08:15 |
| F9 "earned" said of partial progress | IN — R4 | closes as nights move to the game basis (`undockedShowRecord.js:124-127` takes `earned`); verified, no new code |
| F10 `undocked_history` has no points (Nia + Rhea) | IN — R4 (es 2026-12-04) | a game-points board Nia cannot recall and Rhea cannot check is not absorbed; C5 adds PointsDelta to `undockedHistory.js:37-46` |
| F11 August manifest fallback | OUT → gap log | — |
| F12 a returning pilot's brief is from their first draw | OUT → gap log | chance of ≥1 past pilot rises to ≈21% at cast 6 (1 − Π(959−i)/(997−i), i=0..5); the C4 brief marker is where a later fix would go |
| F13 window change without a brief bump | IN — R3 | the window becomes a dial |
| F14 house line built from past totals | OUT → "grow" row | nights per pilot stay equal: 7×1/3 = 7×2/6 = 2.33 |
| F15 open points slips across the switch | IN — R4 | settle on the old scale |
| F16 ties at the top; CyclesLed replayed | IN — R4 | keep led weeks; credits then first-to-reach |
| F17 daily settle never converts share nights | IN — R4 | — |
| F18 back-score sheet write | IN — R4 | builder go with the dry diff (X2) |
| F19 brief and Nia state the share rule | IN — R4 copy | — |
| F20 game points front-loaded vs repeat guests | OUT → gap log for the builder | a judgment, not a bug |
| F21 more pilots with cast 3 = same three citizens | IN — R3 | the cast guard |
| F22 show wake reserve 3 | IN — R2 | the reserve follows the cast |
| F23 cycle read once per run | OUT → gap log | literal scope; exposure grows from ~25 to ~51 min |
| F24 Magnitude ignores points | OUT | unwired (agy C6) |
| F25 weekly credit label prints the desk key | OUT → gap log (agy B6) | not ruling-required; keeps E1 leg A byte-identical |
| F26 Nia seat says the city bets on credits | IN — copy | false since stage 99 |

## Dials (World_Config)

| Key | Default (= today) | Read by | Where it is seeded |
|---|---|---|---|
| `undockedCastN` | 3 | engine `undockedDrawCast_` (`casinoLedgerEngine.js:68`, `:750`, `:768`, `:779`); node C4 guard | engine ensure (E1) + node `--seed` (C1) |
| `undockedGamePointsFrom` (K = first TargetCycle scored in game points; 0 = off) | 0 | engine loader tiebreak, casino settle; node adapter, standings, brief | engine ensure + node seed |
| `undockedPilotLinesFromNight` | 0 | engine pilot pool (`generateCitizensEvents.js:4261-4270`) | engine ensure + node seed |
| `undockedPilotsPerNight` | 1 | cron C4 | node seed |
| `undockedWindowMinutes` | 20 | cron C4, brief | node seed |
| `undockedShowReserve` (0 = follow `undockedCastN`) | 0 | `scripts/citizen-wake.js:60` | node seed |

- **Engine pattern:** seed list in `phase01-config/engine94SheetContract.js`, format `[key, default, desc, min, max, int]` (`:15`); ensure function in the pattern of `:438-450`, called in the list at `godWorldEngine2.js:583-603`, read through `ctx.config` (`loadConfig_` `:1020-1036`); a malformed cell stops the fire (`inspectEngine94Config_` `:984-1024`).
- **Node pattern:** `sheets.getSheetAsObjects('World_Config')`, Key/Value (`cron-undocked-run.js:233-240`).
- Node keys are seeded by script so the builder can turn them before any fire. A bad node cell fails the cron loudly; it never stops the engine.

## Tasks

Live-tree rule: the cron runs from the working tree at 20:30. Every node change is built in a worktree and lands as one fast-forward between 09:00 and 19:00; `node scripts/cron-undocked-run.js --dry-run` runs right after the merge (it stops before the lock, `:353-366`). No file is half-edited across 20:15–21:45.

| # | Task | Owner | Status |
|---|------|-------|--------|
| C1 | Dials, no behaviour change: new `scripts/undockedDials.js` — `read()` returns the six keys; an absent key gives today's value plus a log line; a malformed key throws. `--seed [--apply]` appends missing rows (dry run, then read back). Proof: `--seed` dry run prints 6 rows, apply, read back 6; `cron-undocked-run.js --dry-run` unchanged | es | not started |
| C2 | Runner meter, backward compatible: `undockedEpisode.js` `parseLog` (`:104-118`) takes the max over `turn_end` **and** new `usage` events, adds `tokensCacheRead`. The sidecar (`:250-269`) prices by model from `scripts/undockedPrices.json` (in / out / cacheRead per M, dated source; unknown → `costUsd: null`, `cacheUnpriced: true`) and keeps `estCostUsd` = `costUsd` for the adapter (`undockedEpisodeAdapter.js:86`). New args `--commander <dir>` and `--out-dir <dir>`, defaults unchanged (`:39-40`). Proof: re-parse all 105 logs on disk with the old client → tokensIn/out equal their sidecars. Lands **before** C3 | es | not started |
| C3 | Client (commander repo `output/kimi/spacemolt-phase0/commander`, gitignored in GodWorld): `src/benchmark.ts:27-34` adds cacheRead and calls to the cumulative counts; `src/loop.ts:376-379` passes `result.usage.cacheRead` and emits `usage` after every call (an abort loses at most the call in flight); `loop.ts:358-364` `onPayload` sets `params.user` from env `UNDOCKED_REQUEST_TAG` when set (`openai-completions.js:69` passes params by reference) — infrastructure.21 Task 3's mechanism, not a second meter. Proof steps below | es | not started |
| C4 | Cron + copy (switch `undockedPilotsPerNight`=1, `undockedWindowMinutes`=20) — below | es | not started |
| C5 | Feed + game points node side (switch K=0) — below | es | not started |
| E1 | Engine cut, one sandbox proof (switches `undockedCastN`=3, K=0, `undockedPilotLinesFromNight`=0) — below | es | not started |
| S1 | Switch: lines follow the night | es + builder read | not started |
| S2 | Switch: cast 6 + two a night; the meter week | es | not started |
| S3 | Switch: board to game points at K; back-score | es + builder go | not started |
| R | One agy review of the built cuts (budget plan Task 4); PROD does not wait on it | agy | not started |

### C3 — how the client is proven before the cron runs it

1. `git -C commander worktree add ../commander-p125 -b p125-meter 19182e5`. Symlink the cron tree's `node_modules` (pi-ai pinned 0.52.9 in `bun.lock:93`; `package.json` says `"latest"`, so never run a fresh install).
2. Baseline on 19182e5: `node_modules/.bin/tsc --noEmit -p .` and record the existing errors; after the edits, no new errors. Run `bun test src/` (`model.test.ts`, `paths.test.ts`).
3. Proof flight, daytime, finished by 19:00 (the runner lock `.runner.lock` is global, `undockedEpisode.js:195-200`): `node scripts/undockedEpisode.js --session verify-002 --mission-file <scratch brief> --minutes 3 --commander ../commander-p125 --out-dir <scratchpad>`. The sidecar stays out of `episodes/` (the 21:47 canary reads it, `undockedHealthcheck.js`). Pass: exit 0; one `usage` event per call; `totalTokensCacheRead` > 0 from the 2nd call; sidecar `tokensCacheRead` > 0; no `usage` event lost after the last `turn_end`.
4. Land: `git -C commander merge --ff-only p125-meter` between 09:00 and 19:00. That night's 20:30 flight is the first cron run.
5. Rollback: `git -C commander checkout 19182e5 -- src/`. The cron needs no change; C2 reads both event shapes.

### C4 — cron, wake, copy

| Part | Where | What |
|---|---|---|
| Pilots a night | `cron-undocked-run.js` `main` `:342-440` | Loop per pilot: resolve (`:384`, `pickPilot` recounts intake after each enqueue `:146-165`), before-read, flight, wait, adapter, enqueue/decide/push. The settle (`:375-380`) and guide refresh run once; standings and pages after the loop. A failed pilot is logged and the next flies; exit 1 at the end. |
| Cast guard (F21) | same | `n = dial > 1 && roster.cast.length >= 3 * dial ? dial : 1`, keyed on the cast **drawn for that TargetCycle** (`loadCast` `:100-121`), logged |
| Window (F13) | `windowMinutes` `:253-260`; brief `undockedMissionBrief.js:49`, `:54`, `:67`; `ensureBrief` `:187-208` | `--minutes` override, else the dial. `briefForPilot(pilot, {minutes, nights, board})`; first-line marker `UNDOCKED-BRIEF/7 m=<min> n=<nights> b=<share|game>`; a brief is regenerated when the marker differs |
| "about two nights" | `undockedMissionBrief.js:61` | nights = round(7 × pilots / cast), written as a word (2.33 → "two") |
| Show reserve (F22) | `scripts/citizen-wake.js:60` | `--show-reserve` override, else `undockedShowReserve` or `undockedCastN`; sheet unreadable → the lib constant plus a log line. The reserve comes first in the wake pick (`lib/wakePerception.js:1129-1133`), so at 6 it takes up to 6 of the week's 21 wakes before owed, spot and rotation — the builder's carried ruling |
| Atomic sidecar | `undockedStandings.js:203` | temp file + rename (pattern: `cron-undocked-run.js` `writeReceipts`). A two-pilot run ends ≈21:22–21:27 and the 21:30 wake reads `standings.json` (`undockedShowRecord.js:66`); a torn file throws there |
| Copy | `SEAT.md:6`, bag `:19`; `SEAT.md:8`, bag `:21` | "One citizen flies each night" → true for one or two pilots; "the city bets on them" → bets on the night's points (F26) |

Proof: `--dry-run` prints the pilot count and the reason; with the dials unset a live night runs exactly as today (same log-line shape); an existing brief regenerates once as `/7`. Readers: flight log, intake, feed tab, standings, pages, Nia's slice, wakes.

### C5 — feed and game points (node)

| Part | Where | What |
|---|---|---|
| Contract | `undockedShowContract.js` `projectFeed` `:78-103` | Flag `contract` when the staged `entries.mission` holds `event_type` `mission.completed` (3 archived nights: pop00127 12-04, pop00663 11-21, pop00597 10-16). `validateFeed` (`:104-117`) does not constrain Flags; FOURTH_WALL clear |
| PointsShare | `projectFeed`; `undockedShowGate.js` `TAB_HEADERS` `:239-243`; `FEED_HEADERS` `undockedShowContract.js:12-16` | The share value whenever a before-read exists. `ensureFeedHeader` widens the tab with the trailing header cell (precedent: PointsDelta, `:251-275`) |
| Adapter | `assemble` `:397-404`; cron passes `--game-points` when `cycle+1 >= K > 0` | K>0 and target ≥ K: `points_delta` = `derivePoints` (game), `points_share` = the progress fact. Otherwise as today, plus `points_share` |
| Daily settle (F17) | `planPointsRescore` `:919` | progress nights kept only for TargetCycle < K (unchanged until the back-score) |
| Back-score (F18) | new `--to-game` on `--rescore-points` (`:877-942`, `:971-1041`, `readAccounts` `:1048-1063`, 38 accounts ≈152 s) | Nights with TargetCycle < K and basis progress → `derivePoints`. Writes PointsDelta (game) + PointsShare (old) on the tab; the archive keeps `points_share` (no loss at `:1010`). Dry run by default prints every row: EpisodeId, old → new, PointsShare |
| Standings (F16) | `undockedStandings.js` `compute` `:116-133`; gate `:51` | Replay: c < 114 by credits (as today); 114 ≤ c < K by Σ(PointsShare ?? PointsDelta); c ≥ K by Σ PointsDelta, then credits, then first to reach (tab row index where the running total last rose), then POPID. Ranked board, when the latest cycle ≥ K: same order. **Identical rule to the engine loader (E1)** |
| Brief board text (F19) | `undockedMissionBrief.js:63` | `b=game` drops the "every step … its share" sentence |

Proof (all with K=0): a new night's intake and feed row carry PointsShare and Flags; `compute()` on the current tab equals today's `standings.json` (`CyclesLed` per pilot equal); the `--to-game` dry run prints the diff that goes to the builder. Readers: engine loader, casino, standings, Nia's slice (`buildNiaSlice.js:76-81`), Saturday audit (`cron-saturday-run.js:1250-1255`), show record.

### E1 — engine cut (sandbox first, DEPLOY.md §Groundhog)

| File | Function / line | Change | Switch |
|---|---|---|---|
| `phase01-config/engine94SheetContract.js` | new seed list + ensure (pattern `:433-450`) | 3 engine keys | — |
| `phase01-config/godWorldEngine2.js` | ensure list `:583-603` | one call | — |
| `phase02-world-state/loadEventContentLedger.js` | DSL `:71-157` (precedent: engine.372 `asstreak…clubplayed` `:143-156`) | `pilotpoints`, `pilotcredits`, `pilotcontracts` (num). Unknown field → row skipped (`:184-185`), so ECL rows are written only after PROD | rows unused until S1 |
| same | `loadUndockedFeed_` `:372-375`, `:411-429` | read `PointsShare` into `pointsShare`; fold per pilot over TargetCycle == cycle: `S.undockedPilotNight[pop] = {points: Σ, credits: Σ, contracts: count of 'contract' flags, nights}`; any blank → that field null (fails closed). Precedent: the casino's Cycle-total fold (`casinoLedgerEngine.js:617-618`, `:282-295`) | inert |
| same | leader loop `:432-444` | when K>0 and cycle ≥ K: points, credits, first to reach (row index), POPID | K |
| `phase05-citizens/generateCitizensEvents.js` | condScopes `:4126-4149` | three fields from `S.undockedPilotNight` (null for non-pilots) | inert |
| same | pilot pool `:4261-4270` | `undockedPilotLinesFromNight`=1 → keep only rows tagged `ecl:kind:pilot` (F6; the comment `:4242-4247` already holds that the pilot is "IN SPACE"). Fail-safe `:4269-4275` kept | 0 |
| `phase05-citizens/casinoLedgerEngine.js` | `UNDOCKED_CAST_N` `:68` → `ctx.config.undockedCastN` at `:750`, `:768`, `:779` | cast from the dial; `night_winner` odds already follow cast length (`:1251`) | 3 |
| same | points_ou settle `:282-295`; dispatch `casinoResolve_` `:361` (K via `feeds`); `cyclePlaced` parsed at `:908` | K>0 and `wager.cyclePlaced < K` → value = `pointsShare ?? pointsDelta`. Blank → void `points-unread` (existing convention) | K |
| `phase07-evening-media/mediaRoomIntake.js` | `describeUsageContext_` `:582` | `undocked-digest` gets the `undocked` label (F25) | **unswitched exception** |

Truth docs in the same commit: STUB_MAP (`/stub-engine`), `docs/engine/SHEETS_MANIFEST.md` §8 Undocked_Feed (`:87`), `schemas/SCHEMA_HEADERS.md` Undocked_Feed (`:1693`, 13 → 14 columns), `docs/SPREADSHEET.md:159`.

House line unchanged: the line at fire K−1 reads unconverted (share) history, the line at fire K reads back-scored (game) history — holds because S3 runs the back-score inside that window.

**Bench:** live-synced, `seedSandboxFeeds` (DEPLOY.md step 3b). Before standing up, confirm no other unproven engine change is in flight on the shared sandbox (TERMINAL.md §Jobs).

| Leg | Setup | Pass |
|---|---|---|
| A — off | candidate code; keys self-seed at defaults | LifeHistory_Log, Casino_Ledger and Undocked_Draw rows byte-identical to a stage-99 fire on the same sync; the only allowed difference is the F25 label line if a digest usage row is present (listed). A deliberately bad `undockedCastN` cell stops the fire by name |
| B — on | resync; bench writes: `undockedCastN` 6, `undockedPilotLinesFromNight` 1, K = bench Cycle N. Undocked_Feed TargetCycle N rows for 5 pilots: points>0 / credits>0 / contract flag / nothing 0-0 / blank PointsDelta, each with PointsShare. One open points_ou slip CyclePlaced N−1, line between the share and game sums. A seeded two-way tie. The authored ECL rows (apply script with the bench sheet id) | Undocked_Draw N+1 has cast-1..6 + alt-1..3. Each pilot's lines match their fold; 0 non-pilot-kind lines on pilots. The slip settles by share. `$LEADER` names the tiebreak winner. 0 new Engine_Errors |

PROD: `clasp push` under the standing go, then pull back byte-identical against the manifest (DEPLOY_HISTORY pattern).

Tests owed at the builder's unlock (test-guard hook): extend `scripts/casinoLedgerEngine.test.js` (cast from config; old-scale settle), `scripts/contentLedgerCompose.test.js` (3 fields; pilot-only pool), `phase01-config/godWorldEngine2.cycleCount.test.js` (ensure call), `scripts/undockedMissionBrief.test.js:48` ("about two nights" at 2.33), `scripts/undockedEpisode.test.js:82` (window default), commander `src/model.test.ts`.

### Switches (no code)

| # | Prerequisite | Steps | First effect |
|---|---|---|---|
| S1 | E1 on PROD; pilot-line texts approved 2026-12-04 ("Approve the set") | New `--conditions` mode on `undockedEclPoolApply.js` (rewrites the Conditions cell in place, dry run, read back; the `--retag` pattern `:111-132`); new rows via `--match`; then `undockedPilotLinesFromNight` = 1 | next fire's LifeHistory |
| S2 | C2–C4 live; E1 on PROD | Set `undockedPilotsPerNight` = 2 (guard holds while the cast is 3), then `undockedCastN` = 6. The next fire draws 6; the first night after it flies 2. Reserve follows (0 → 6). That week's 14 sidecars are the meter read | next fire's draw |
| S3 | C5 + E1 live; dry diff shown, go given | Set K = the TargetCycle two fires ahead. After fire K−1 and before fire K: `--rescore-points --to-game --apply`, read the tab back, recompute standings; same day commit `SEAT.md:7` / bag `:20` (F19) | nights flown after fire K−1 |

Pilot rows proposed for the S1 read (source rows `undockedEclPool.js:44-53`):
- Neutral, kept on `undockedpilot`: "sat the chair…", "came back down…", the warmth and drive pair.
- "sold the haul…" and "the belt paid…" → `pilotcredits>0`.
- "held when selling…" → `pilotcredits=0`.
- "did not take the cheap shot…" → hold (Active no); the record cannot show it.
- New, no numbers in the text (pool rule): points earned `pilotpoints>0`; contract closed `pilotcontracts>=1`; credits down `pilotcredits<0`; nothing `pilotpoints=0;pilotcredits<=0;pilotcontracts=0`.
- Every outcome has a row with no dial term.

**Builder 2026-12-04: "Approve the set"** — the S1 wording read is done. Approved texts:
- `pilotpoints>0`: "came home with a new mark on the board and kept it to themselves for a day"
- `pilotcontracts>=1`: "closed out a contract out there and felt the work land like a real shift"
- `pilotcredits<0`: "spent more than the night paid and did the math twice on the way home"
- `pilotpoints=0;pilotcredits<=0;pilotcontracts=0`: "flew the whole night and came back with nothing to show but the hours"
- Kept as listed above; "did not take the cheap shot…" retired (Active no).
The ECL write itself runs at S1, after E1 is on PROD (approved set, dry run, read back).

**Builder 2026-12-04, after agy B4: "Approve the fix"** — supersedes the kept credit rows above:
- "sold the haul and then watched the tank price sit down on them" → `pilotcredits>0;pilotcontracts=0` (credits with no contract come from trading fills).
- "the belt paid and the chair still felt like a job" → reworded "the night paid and the chair still felt like a job", `pilotcredits>0`.
- "held when selling would have been easier and did not explain it to anyone" → retired (Active no).

## agy review folded (2026-12-04, es)

`output/antigravity/2026-12-04-review-p125-build-plan.md` — BUILD-WITH-CHANGES, 7 findings; each checked by es, all real. These override the cut text above where they differ.

| # | Finding | es check | Taken |
|---|---|---|---|
| B1 | Straddle settle falls back to game PointsDelta when PointsShare is blank | `cron-undocked-run.js:390-395`: a failed before-read is non-fatal, so a K night can carry no share | E1: a slip with CyclePlaced < K settles on `pointsShare` only for TargetCycle ≥ K rows; blank → void `points-unread`. `pointsShare ?? pointsDelta` only for TargetCycle < K |
| B2 | One running accumulator; standings flips a week before the engine | `undockedStandings.js:110-113` one `runningPts`; no TargetCycle filter (F7) | C5: two accumulators (share for 114 ≤ c < K; game Σ PointsDelta over all c' ≤ c for c ≥ K). Ranked board flips on the same rule as the engine: the cycle read from World_Config ≥ K, not the latest TargetCycle on the tab |
| B3 | `costUsd: null` when only the cache price is unknown nulls live Haiku cost | plan C2 text; `undockedEpisodeAdapter.js:86` reads `estCostUsd` | C2: `costUsd` null only when in/out price unknown; cache price unknown → in/out cost as today + `cacheUnpriced: true` |
| B4 | Credit lines and "held when selling" state what the night may not have done | staged archive: 27 credit nights; credits come from `trading.exchange_fill` and `mission.completed` (pop00127 12-04: 1,000 of 1,016 from one mission); mining earns nothing until sold | Builder re-read of the set (wording changes); see §Switches |
| B5 | Guard drops dial 3 at cast 6 to 1; `citizen-wake.js:60` is top-level sync | arithmetic; `citizen-wake.js:58-60` | C4: `n = max(1, min(dial, floor(cast/3)))`; the reserve dial read inside `main()` (async), `SHOW_RES` resolved there |
| B6 | C4/C5 are not byte-identical at defaults; F25 not ruling-required | plan text | C4 at defaults regenerates briefs once (/7) and edits Nia copy — stated as intended additive changes. C5 at K=0 widens Undocked_Feed to 14 columns and writes PointsShare + contract flags — additive, stated. **F25 → OUT** (gap log): E1 leg A must be byte-identical with no exception |
| B7 | C3 "exit 0" ambiguous; row index must be the same in both readers | `undockedEpisode.js:239-245`; feed/c*.json 0 out-of-order rows today | C3: pass = the runner process exits 0 (sidecar `exitCode` may be null on SIGKILL). "First to reach" = the physical tab row index where the pilot's running game total last strictly rose; 0-point pilots last; same in `undockedStandings.js` and the engine loader |

## Acceptance

1. **R1 lines follow the night** — first Cycle after S1, `output/beats/LifeHistory_Log.jsonl` (tags `ecl:kind:*`) joined to `output/spacemolt-show/feed/c<N>.json`: 0 pilot lines whose condition contradicts the pilot's fold; 0 non-`ecl:kind:pilot` undocked lines on pilots; no new writer of a pilot's money or standing (grep `phase* utilities lib`: PointsDelta and CreditsDelta read only by the loader, casino and standings).
2. **R2 cast ~6, chance repeats** — `logs/undocked-run.log` "Undocked_Draw tab (TargetCycle=…, 6 cast, 3 alt)"; 6 distinct POPIDs in that week's intake; `logs/citizen-wake.log` "…/6 reserved wakes used"; no repeat seat in code (draw stays uniform, `casinoLedgerEngine.js:748-766`).
3. **R3 two a night, meter** — the week's sidecars: 2 per day after S2; `tokensCacheRead` > 0 on every Haiku night; 0 calls after the last usage event; `costUsd` priced. Weekly sum + Nia (1.55¢ × 7) ≤ $1.87 (= $8 × 7/30). Checked against the activity feed: Haiku 5.5, 7 days ≥ the sidecar sum. If the whole-model total (all callers) is also ≤ $1.87, acceptance holds without isolation (P6).
4. **R4 board** — after S3, off disk: `standings.json` PointsTotal = each pilot's "game total N" in the settle log; `CyclesLed` per pilot unchanged against the pre-switch file for all c < K; tie order = credits, then first to reach; `Casino_Ledger.jsonl` points_ou slips with CyclePlaced K−1 resolved against Σ PointsShare from the feed pack, slips placed at K carry game-scale lines; the `--to-game` dry run after apply: 0 stale.
5. Copy: `grep` finds no share-rule sentence in `undockedMissionBrief.js`, `SEAT.md` or the bag after S3; none says "One citizen flies each night" after C4; the brief marker matches the dials.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Whole-show deep review | es (Opus agent) | `output/engine-sheet/2026-12-04-p125-review/review.md` | read-only; 26 faults |
| Deep-review adversarial | agy | `output/antigravity/2026-12-04-review-p125-undocked.md` | SOUND-WITH-CORRECTIONS, folded |
| Build-plan advisor read | advisor | in-session 2026-12-04 | folded: X1–X5, guard on the drawn cast, client proof traps, scope literal |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | Several nights fold into one Cycle total | code | `casinoLedgerEngine.js:617-618`, `:282-295` |
| A2 | Conditions reuse engine.372's mechanism (DSL field + sheet Conditions) | code | `loadEventContentLedger.js:143-156`; DEPLOY_HISTORY stage 95 |
| A3 | Flights are sequential only | agy | `cron-undocked-run.js:365-369`; `undockedEpisode.js:195-200` |
| A4 | Rhea's gate also reads `undockedHistory` (F10 widened) | agy C3 | `cron-rhea-gate.js:459-461` |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | Tab row order = flight order on every row | es | read-only script: tab EpisodeId order vs intake FeedEvent → staged timestamp; any row out of order → add a `NightSeq` column (gate push) | X1 |
| P2 | The activity feed splits spend by request `user` | rb (model-map Task 3) | one week after C3 with `UNDOCKED_REQUEST_TAG` set | `2026-12-03-model-map.md` Task 3 |
| P3 | The provider response carries cost | — | one raw response logged under `--debug` (`loop.ts:363` `logLLMPayload` path) | X5 |
| P4 | Haiku 5.5 cache-read price | — | the price list read (`dashboard/costRoutes.js:93-101` reads only in/out) | review §3 |
| P5 | A two-pilot run ends before 21:30 | es | `logs/undocked-run.log` start → done on the S2 week | C4 |
| P6 | The whole-model ceiling fits $1.87/week | es | activity, 7 days, after S2 | Acceptance 3 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | PointsShare column | es | old-scale settle + led-weeks replay without a frozen table | adopted C5/E1 |
| N2 | `onPayload` request tag | es | Task 3's tag for the show, no second meter | adopted C3 |
| N3 | Contract in Flags | es | no schema change | adopted C5 |
| N4 | Brief marker includes pilot facts (F12) | es | returning pilot briefed fresh | held (gap log) |
| N5 | Show-only OpenRouter key | advisor | bill isolation | held — asked only if P2 and P6 both fail (`loadKey` shares the env key, `undockedEpisode.js:70-81`) |

## Open questions

- None for the builder. Touchpoints: the S1 read + ECL write go; the S3 back-score go (dry diff, asked once).

## Changelog

- 2026-12-04 (engine-sheet) — Created: 5 node cuts, 1 engine cut, 3 switches; F-scope 14 IN / 12 OUT; episode-id and 34-cell claims corrected from code.
