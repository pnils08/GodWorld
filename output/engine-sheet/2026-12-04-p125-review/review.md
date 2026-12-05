# pipeline.125 Task 1a — UNDOCKED deep review: the show end to end, and how the sim absorbs a night

Read-only review, 2026-12-04 (Opus agent for engine-sheet). Every claim carries a file:line or an output path that was opened. "Measured" = read off a file on disk; "reconstructed" = derived on disk from measured inputs, not read from the game. No flights, no model calls, no sheet or network reads. Live sheet state is not read; tab contents are cited only through the run logs and `output/` copies.

Scope: `scripts/cron-undocked-run.js` and every hop it drives; the commander client (`output/kimi/spacemolt-phase0/commander/`, local commit `19182e5`); the engine readers (Phase 2 loader, Phase 5 life lines and casino); Nia's two seats; wakes, interviews, pages, Saturday audit, world view.

---

## 1. The path, end to end

One night today = one pilot, one 20-minute flight, run by crontab `30 20 * * *` (crontab line 49). Cycle N = `World_Config.cycleCount`; the night airs at N+1.

| # | Hop | Code | Reads | Writes |
|---|---|---|---|---|
| 1 | Draw (engine, fire N, Phase 5 wealth pass) | `phase05-citizens/casinoLedgerEngine.js:705-787`, called `phase05-citizens/generationalWealthEngine.js:165-166` | Simulation_Ledger (POPID, Status, BirthYear, Neighborhood, MigrationDestination/MigratedCycle/ReturnedCycle, First, Last, RoleType, EmployerBizId) via `ctx.ledger`; `ctx.rng` (`:756-766`) | Undocked_Draw rows TargetCycle=N+1, slots cast-1..3, alt-1..3 (`queueAppendIntent_` `:777`); `S.undockedNextCast` (`:780`). A cycle already drawn is read, not redrawn (`:723-739`) |
| 2 | Cast load (cron) | `scripts/cron-undocked-run.js:100-121` | Undocked_Draw rows TargetCycle=cycle+1 (`:104-105`); on any failure `output/spacemolt-show/draws/draw-<max>.json` (`:116-120`) | — |
| 3 | Points settle (last 7 days) | `cron-undocked-run.js:375-380` → `undockedEpisodeAdapter.js --rescore-points --recent 7 --apply`; `readAccounts` `:1048-1063`, `planPointsRescore` `:877-942`, `applyPointsRescore` `:971-1041` | game `get_achievements` per recent pilot; `staged/archive/*.json`; `intake/*.json`; `feed/c<N>.json`; Undocked_Feed tab | Undocked_Feed `PointsDelta` cells + the 3 disk copies. Log prints each pilot's share total and **measured game total** (e.g. `logs/undocked-run.log` 2026-11-30: "Daniela Kapoor 43.3 pts … (game total 25)") |
| 4 | Game guide refresh | `cron-undocked-run.js:323-340` | `https://spacemolt.com/skill.md` | `commander/prompt.md` (133,130 chars on disk) |
| 5 | Pilot pick | `cron-undocked-run.js:146-165`, `:212-231` | `intake/*.json` rows with Cycle = flown cycle, counted per POPID | — (fewest flights this cycle wins, slot order breaks ties) |
| 6 | Account | `cron-undocked-run.js:173-185` → `undockedMintAccount.js:87-138` | `commander/sessions/<session>/credentials.json` (`:40-42`); Clerk key (`:61-72`) | `credentials.json` via `mint-pilot.ts` only when absent |
| 7 | Brief | `cron-undocked-run.js:187-208` → `undockedMissionBrief.js:92-110` | tab row Name/BirthYear/Neighborhood/Role/Employer; `output/beats/Business_Ledger.jsonl` for the employer name (`cron-undocked-run.js:126-141`); first line of the brief on disk vs `BRIEF_VERSION` (`:193-196`) | `output/spacemolt-show/missions/<session>.txt` (only when missing or version differs) |
| 8 | Before-read of the meters | `cron-undocked-run.js:392-395` → `snapshotProgress` `undockedEpisodeAdapter.js:564-571` | `get_achievements` | `output/spacemolt-show/progress/<session>.json` |
| 9 | Flight | `cron-undocked-run.js:399-403` → `undockedEpisode.js:181-275` → `bun run src/commander.ts --benchmark` (`:208-210`) | brief, `prompt.md`, credentials, OPENROUTER key; model default `openrouter/anthropic/claude-haiku-5.5` (`:53`) | `episodes/<session>-<ts>.log` + `.json` sidecar (`:250-269`); game state server-side; on a clean stop, the pilot's handoff to the captain's log and `TODO.md` (`commander.ts:491-519`) |
| 10 | Wait | `cron-undocked-run.js:412-413` | — | — (300 s for arrival unlocks, `:210`) |
| 11 | Adapter | `cron-undocked-run.js:414-415` → `adaptEpisode` `undockedEpisodeAdapter.js:529-551`, `assemble` `:359-431` | sidecar window; `get_action_log` per category; captain's log; `get_achievements`; before-read (`beforeSnapshot` `:554-562`) | `staged/<episode>.json`: `facts.credits_delta`, `points_delta` (basis `progress` when a before-read exists `:399-400`, else unlock rule `:401-403`), systems, cargo, combat, mishaps, entries |
| 12 | Gate: enqueue | `cron-undocked-run.js:418-422` → `undockedShowGate.js:88-151`; feed projection `undockedShowContract.js:78-103` | staged file | `intake/<episode>.json` (Applied=no, Seq, CreditsDelta, Magnitude) |
| 13 | Gate: decide | `cron-undocked-run.js:423-425` → `autoDecide` `undockedShowGate.js:329-355` | intake rows of this cycle | intake Applied=yes + FeedEvent; `feed/c<cycle>.json` pack; staged → `staged/archive/` |
| 14 | Push | `cron-undocked-run.js:428-434` → `pushFeed` `undockedShowGate.js:279-315` | `feed/c<cycle>.json`; Undocked_Feed EpisodeIds | Undocked_Feed rows, TargetCycle = cycle+1 (`:301`) |
| 15 | Standings | `cron-undocked-run.js:437-440` → `undockedStandings.js:160-214` | every Undocked_Feed row (no TargetCycle filter, `:72-88`); Simulation_Ledger names when a Holder is blank (`:167-176`) | Undocked_Standings tab; `output/spacemolt-show/standings.json` |
| 16 | Pages | `cron-undocked-run.js:443-445` → `pageNights` `:283-317`; text `undockedShowRecord.js:162-167` | intake (Applied=yes) + archive (`loadNights` `:37-55`) | one Supermemory page doc per night on the pilot's citizen page (type `show`); `paged.json` (log 12-04: "104 on record") |
| 17 | Nia, daily (Mon–Fri) | `newsroom-fanout.js:536-550` → `buildNiaSlice.js` (`laneEntryFor` `:206-240`); seat `newsroom-wake-packages.json:1096-1166`; recap mark `cron-desk-run.js:3660-3667` | `feed/c<N>.json`, `standings.json` (`buildNiaSlice.js:64-82`), archive night facts (`undockedShowRecord.nightFact` `:171-175`), ledger snapshot, `beats/Oakland_Sports_Feed.jsonl`; tool `undocked_history` (feed packs only) | one staged piece covering every un-recapped night (`cron-desk-run.js:3665` marks all lane refs); `recaps.json` |
| 18 | Nia, weekly (Sat 08:15/09:15/10:15) | crontab 62-64; `buildNiaWeeklySlice` `buildNiaSlice.js:276-330`; `injectWeeklyPilotCredit` `cron-desk-run.js:3169-3184` | the week's feed pack, standings, night facts | staged digest; every pilot named in the body tagged `subject` on the intake → Saturday run → Citizen_Media_Usage → pilot's Advancement life line (`phase07-evening-media/mediaRoomIntake.js:577-584`) |
| 19 | Engine Phase 2 | `loadUndockedFeed_` `phase02-world-state/loadEventContentLedger.js:339-451`; wired `phase01-config/godWorldEngine2.js:684`, `:2405` | Undocked_Feed tab | `S.undockedFeedEntries` (TargetCycle == cycle, `:410-428`), `S.undockedPilots`, `S.undockedBoard` (totals over TargetCycle <= cycle, `:399-407`; leader `:432-444`) |
| 20 | Engine Phase 5 life lines | `generateCitizensEvents.js:4126-4129` (flags), `:4261-4277` (a pilot's pool is show-only), `:688-717`, `:4470-4495` ($PILOT/$PILOTROLE/$LEADER) | `S.undockedFeedEntries`, `S.undockedPilots`, `S.undockedBoard.leaderPopId`; ECL rows `source:undocked` (`scripts/undockedEclPool.js:44-60`) | LifeHistory_Log lines; dials via `utilities/citizenDialMap.js:87` (Reputation: integrity 3, sociability 2) and `:245` (Undocked-Audience: fandom 1) |
| 21 | Engine Phase 5 casino | `processCasinoLedger_` `casinoLedgerEngine.js:833-…`, called `generationalWealthEngine.js:168-169`; resolve `:256-343`; place `:1209-1256` | `S.undockedFeedEntries` (settle), `S.undockedBoard` (house line `:621-659`), `S.undockedNextCast` (`:791-801`) | Casino_Ledger; bettors' NetWorth / DebtLevel / LifeHistory; Household savings (header `:19-23`). Pilots (airing or upcoming) never bet on the show (`:441`, `:1187`) |
| 22 | Citizen wake | `scripts/citizen-wake.js:331-337`, `:394-395`; `lib/wakePerception.js:1355-1390` | intake/archive nights, `standings.json` (`undockedShowRecord.showBlockFor` `:223-229`) | one owed wake per pilot per flown Cycle, reserve 3 a Cycle (`wakePerception.js:1358`); show block in the wake prompt (`lib/citizenWakePrompt.js:91-92`). Live: `logs/citizen-wake.log` "owed spent: undocked:POP-00151:c118 (slot=show)" |
| 23 | Interview voice | `scripts/citizenVoice.js:203-204`, `:299-300` | same show block | the interviewed pilot speaks knowing their nights |
| 24 | Saturday audit | `scripts/cron-saturday-run.js:1245-1258` (`undockedGroundTruth`), `:1431-1435` | `standings.json` rows | the auditor's ground truth for UNDOCKED pieces |
| 25 | World view | `scripts/worldViewCheck.js:209-217` | `loadNights` | the 3D flight's pilot check |
| 26 | Canary | `scripts/undockedHealthcheck.js` (crontab 54, 21:47) | newest episode sidecar mtime (< 6 h, `:30`); Clerk key | `logs/undocked-health.log` |

---

## 2. The draw ("lottery")

| Question | Answer | Where |
|---|---|---|
| Who is eligible | POPID `POP-\d+`; Status exactly `Active`; BirthYear > 0 and <= sim year − 18; Neighborhood set; not away (a MigrationDestination other than the citizen's own hood needs ReturnedCycle >= MigratedCycle). Officeholders and past pilots are **not** excluded | `casinoLedgerEngine.js:682-703`, `UNDOCKED_MIN_AGE` `:70`, sim year `simYearOf_` `:743` |
| How many eligible today | 997 of 1,084 snapshot rows (rule above applied to `output/simulation_ledger_snapshot.jsonl`, dated 12-01, year 2042) | node count over the snapshot |
| How picked | pool sorted by POPID, partial Fisher–Yates with `ctx.rng`, first 6 = cast-1..3 + alt-1..3; seed string stamped on the row | `:748-766` |
| When | fire N draws N+1; re-fire reads, never redraws | `:723-739` |
| Can a past pilot be drawn again | Yes, by chance only. P(at least one past pilot among 3 cast) = 1 − (959/997)(958/996)(957/995) = **11.0%** a Cycle (38 past pilots, 997 eligible). Measured once: Soo Loo flew C108 (3 nights) and again C116 (2 nights) from the tab draw (`logs/undocked-run.log.2.gz` 11-18: "pilot Soo Loo (POP-00663), slot cast-3", cast "Undocked_Draw tab (TargetCycle=117 …)"); intake rows `output/spacemolt-show/intake/` |
| Does a returning pilot's game account carry | Yes. `credentialsExist` skips the mint (`cron-undocked-run.js:175`; `undockedMintAccount.js:93-96`). Soo Loo's credentials are dated 09-20 (`commander/sessions/undocked-pop00663/credentials.json`) and his 11-21 before-read still holds First Steps earned 09-21 (`progress/undocked-pop00663.json`). Board totals carry too (standings keyed by POPID, `undockedStandings.js:90-107`) |
| What does **not** carry | The pilot's own plan: the handoff is saved on 12 of 34 Haiku nights (§6 F4); Soo Loo's `TODO.md` is dated 09-26 though he flew 11-18 and 11-21. A returning pilot's brief text is the first draw's (age, job, employer) unless `BRIEF_VERSION` changed (`cron-undocked-run.js:193-196`) |
| Pilots a night | **One.** `main` resolves one pilot (`cron-undocked-run.js:384`) and runs once a night (crontab 49). Two locks forbid a second flight at the same time: orchestrator `.orchestrator.lock` (`:45`, `:365-369`) and runner `.runner.lock` (`undockedEpisode.js:41`, `:195-200`). No constant names the number |
| Cast per Cycle | 3 + 3 alternates: `UNDOCKED_CAST_N = 3`, `UNDOCKED_ALT_N = 3` (`casinoLedgerEngine.js:68-69`) — engine substrate |
| Nights per pilot | 7 nights / 3 cast ≈ 2.3 (rotation `pickPilot`); the brief says "about two nights" (`undockedMissionBrief.js:61`), Nia's seat "a run is about two nights" (`.claude/agents/nia-rook/SEAT.md:6`) |
| Fallback | Any Undocked_Draw read failure flies the newest local manifest — `draws/draw-1.json`, dated Aug 16 (`cron-undocked-run.js:113-120`) |

---

## 3. Night length and cost

### What bounds a night

| Bound | Value | Where | Binds today? |
|---|---|---|---|
| Wall-clock window | 20 min, `WINDOW_MINUTES` | `undockedMissionBrief.js:54`; cron default `cron-undocked-run.js:255-260`; runner `undockedEpisode.js:48`, kill `:239-243` | **Yes — 34 of 34 Haiku nights end `window`** (sidecars, Appendix A) |
| Idle stop | 15 turn_ends with no console call | `undockedEpisode.js:139`, `:158-179` | No (turn_end fires once per turn of up to 30 rounds: 0–3 a night on 33 Haiku nights, 40 on 11-18) |
| Rounds per turn | 30 LLM rounds, then a new turn | `commander/src/loop.ts:9`, `:137` | Shapes turns, not the night |
| Output per call | 4,096 tokens | `loop.ts:362` | No (mean ~122 out per logged call) |
| Context | compaction at 55% of 200k (clone base Haiku 4.5 window) | `loop.ts:17`, `:217-268`; `pi-ai/dist/models.generated.js:5879` | Not seen in the 12-04 log ("Context at" 0 hits) |
| Game pace | action commands cost one 10 s tick | `commander/src/commander.ts:189` | Caps actions, not queries |
| Cron timeout | (minutes·60 + 120) s per flight | `cron-undocked-run.js:403` | Follows the window |
| Run length | settle + guide + flight + 300 s + adapter/gate/push/standings/pages ≈ 25.5 min (12-04: 02:30:04 → 02:55:53) | `logs/undocked-run.log` | — |

### Model and thinking

- Model on every Haiku night: `openrouter/anthropic/claude-haiku-5.5`, cloned from `anthropic/claude-haiku-4.5` (12-04 log line 3: "Using openrouter/anthropic/claude-haiku-5.5 (based on anthropic/claude-haiku-4.5)"; clone rule `commander/src/model.ts:74-94`). The clone carries `reasoning: true` (`models.generated.js:5871`).
- Thinking is **requested**: `reasoningEffort: "medium"` (`loop.ts:363`) → `reasoning_effort` on the wire (`pi-ai/dist/providers/openai-completions.js:369-371`).
- Thinking is **unproven**: output per recorded call is 136 tokens on the 20 Haiku nights before the change (11-01 → 11-21) and 135 on the 13 after it (node over sidecars + logs; recorded call = tool call before the last turn_end). The "thinking off" line is `logDebug` (`loop.ts:393`), not printed without `--debug`, so its absence proves nothing. No reasoning text in the logs ("thinking" 0 hits, 12-04 log).

### The sidecar is not a measured cost (three undercounts)

| # | Undercount | Code | Evidence |
|---|---|---|---|
| U1 | Cached prompt tokens are subtracted before counting: `input = prompt_tokens − cached_tokens`; the client tracks only `usage.input` and `usage.output` | `openai-completions.js:107-110`; `loop.ts:378`; caching is on for every `openrouter` + `anthropic/` model (`openai-completions.js:391-418`) | The system prompt holds the whole game guide on every call (`commander.ts:146-160`, rebuilt each turn `:487`): 133,130 chars ≈ 33.3k tokens by the client's own 4 chars/token (`loop.ts:16`). Sidecar uncached input is 2,967 tokens per logged call (Haiku mean). The prior plan's "the guide does not ride every call" was read off this counter — it does ride; it is cached |
| U2 | Tokens are emitted only at `turn_end`; calls after the last turn_end are lost | `commander.ts:427`; `undockedEpisode.js:104-118` | 19 of 34 Haiku nights have calls after the last turn_end (12-04: 21 of 73; 12-03: 22 of 132; 11-16 Kimball-Ostrow: 39 of 39 → sidecar $0) |
| U3 | Price is a hardcoded Haiku formula whatever the model | `undockedEpisode.js:265` | older DeepSeek sidecars carry the formula of their day |

**Bracket from the only bill on disk.** `docs/plans/2026-12-03-model-map.md` (30 days 11-02 → 12-01): `anthropic/claude-haiku-5.5` $3.53, 3,875 requests, **all callers** (reflection classifier, persona provider, 9 newsroom entries share it). The same 30 nights' sidecars sum $0.6935 over 1,934 sidecar tool calls (node). So one pilot-night of 20 min costs between **2.3¢** (sidecar sum; 2.6¢ once the mid-turn calls of U2 are priced, §7) and **11.8¢** ($3.53 / 30, ceiling — reached only if every Haiku 5.5 request were UNDOCKED). Cache-read volume and price for Haiku 5.5 appear in no file on disk; it is an unmeasured term, not an estimate. Closing it: per-request `user` tag (model-map Task 3) or counting `usage.cacheRead` in the client.

### Per-flight table

All 105 sidecars on disk: Appendix A (generated by script from `output/spacemolt-show/episodes/*.json` + logs). Totals:

| Model | Sidecars | Tokens in (uncached) | Tokens out | Sum estCostUsd | Mean |
|---|---|---|---|---|---|
| deepseek/deepseek-chat | 70 | 22,358,613 | 202,238 | $3.1871 | $0.0455 |
| deepseek/deepseek-v4-flash-0731 | 1 | 50,436 | 31,734 | $0.0136 | — |
| anthropic/claude-haiku-5.5 | 34 | 6,705,376 | 276,498 | $0.8088 | $0.0238 |
| all | 105 | 29,114,425 | 510,470 | $4.0095 | $0.0382 |

Haiku-era means per 20-min night: 197,217 in (uncached), 8,132 out, 66.5 logged calls (3.32 a minute), est $0.0238. Since 11-22 (13 nights): $0.3041, mean $0.0234. Spread: $0 (11-16, U2) to $0.0925 (11-18 Soo Loo, 618 ticks, 571 calls).

### Nia's cost (measured parts)

| Stage | Model | Measured | Source |
|---|---|---|---|
| Write (W3), C118 piece 12-03 | openai/gpt-6-luna ($0.10 / $0.50) | 14,937 in / 2,472 out = **$0.0027** | `output/cron-compare/undocked_c118_packet-v2_cron.meta.json` |
| Contract score | google/gemini-3.7-flash | $0.0007 | `…_openai-gpt-6-luna.wake.json` `contractScore.costUsd` |
| Rhea gate | google/gemini-3.7-flash | $0.0147 | `…_openai-gpt-6-luna.rhea.json` `apiCostUsd` |
| Angle (W1) | openai/gpt-6-luna | not on disk | `…_angle.json` carries no usage |
| Interview (W2) | deepseek-v4-flash (the citizen woken as themselves; `citizenVoice.js:358`), 340 tokens — agy C2, 1 quote | not on disk | `…_asks.json` |

Measured: **$0.0181 per filed piece**. Five daily + one weekly a week (crontab 30-32, 62-64) = $0.109/week ≈ **1.55¢ a night**, plus the unmeasured angle and interview. One daily piece covers every un-recapped night (`cron-desk-run.js:3665`; `recaps.json` 11-27: 3 episodes in one piece), so more pilots a night do not add pieces.

---

## 4. The board: share points vs game points

### How each is computed

| | Share points (today) | Game points |
|---|---|---|
| Rule | Σ over every shown achievement of points × (frac_after − frac_before); frac = 1 when earned, else progress.current/target; a hidden unearned one counts only on unlock | Σ points of achievements unlocked with `earned_at` inside [window start, min(window end + 15 min, next night's start)) |
| Code | `progressPoints` `undockedEpisodeAdapter.js:822-837`; meters `accountFrom` `:785-815` | `derivePoints` `:274-295`; window `nightUntil` `:265-272` |
| When used | whenever a before-read ≤ 30 min old exists (`:399-400`, `:554-562`) — every night since 10-30 except the first-read failures | fallback when no before-read (`:401-403`); every pre-10-30 night |
| Re-scored by the daily settle | never — `planPointsRescore` keeps a `progress` night as is (`:917-919`) | yes, late unlocks land (`:877-942`) |
| On disk | 34 nights `basis: progress`, 70 nights unlock (node over `loadNights`) | — |
| Steps | continuous (0.01) | 5 / 10 / … (the 70 achievements, `undockedMissionBrief.js:65`) |

### Board, share vs game (measured)

Game totals are the game account's own summary total, printed by the nightly settle (`logs/undocked-run.log*`, "game total N"), latest read per pilot. Read before that night's flight, so the date's own night is not in it.

| Pilot | Nights | Share (board today) | Game (measured) | Read |
|---|---|---|---|---|
| Marguerite Kimball-Ostrow POP-01188 | 3 | 49.08 | 30 | 11-29 |
| Luis Taz POP-00298 | 3 | 45.19 | 30 | 11-15 |
| P Slayer POP-00008 | 2 | 43.86 | 30 | 11-22 |
| Daniela Kapoor POP-01209 | 3 | 43.30 | 25 | 12-04 |
| David Okonkwo POP-00957 | 2 | 42.45 | 30 | 12-04 |
| Lena Okafor POP-00530 | 3 | 40.57 | 30 | 11-16 |
| Manju Abebe POP-00918 | 2 | 39.25 | 25 | 11-27 |
| Elijah Brown POP-01195 | 2 | 38.35 | 25 | 11-20 |
| Ronald Silk POP-00647 | 2 | 38.15 | 25 | 11-14 |
| Soo Loo POP-00663 | 5 | 37.43 | 20 | 11-28 |
| Brooklyn Nguyen POP-00184 | 2 | 36.76 | 25 | 11-21 |
| Jett Walker POP-00230 | 2 | 35.15 | 25 | 12-04 |
| Trevor Henderson POP-01224 | 2 | 34.48 | 20 | 12-04 |
| Daphne Stafford POP-00816 | 2 | 32.93 | 20 | 11-07 |
| Mason Miller POP-00127 | 2 | 30.05 | 10 (+ 12-04 night unread; reconstructed 0) | 12-04 |
| Victor Han POP-00151 | 1 | 23.14 | 5 | 12-04 |
| 22 pre-progress pilots | 2–9 | 5–20 | = share (unlock rule already) | — |

Correction to pipeline.113's established fact: Manju Abebe is **25** in the game, not 15 — the 15 is her before-second-night read (`progress/undocked-pop00918.json`, taken 11-20); the 11-27 settle reads 25.

Shape of game points (from the before-reads' `earned_at` stamps, `output/spacemolt-show/progress/*.json`): a first night earns 15–20 (Maiden Jump 5, First Steps 5, Wanderer 10, sometimes First Contact 5); later nights 0–10. Taz and Okafor earned 0 on their second nights.

**Top of a game-points board today: a five-way tie at 30.** Tiebreak is CreditsTotal, then POPID (`undockedStandings.js:132-133`; engine `loadEventContentLedger.js:437-438`). Lena Okafor leads on 18 credits; then P Slayer, Luis Taz, David Okonkwo, Marguerite Kimball-Ostrow by POPID.

### Every reader, and what the switch changes

| Reader | Reads | Switch changes / breaks |
|---|---|---|
| Adapter, new nights | `points_delta` basis `progress` first (`undockedEpisodeAdapter.js:399-400`) | must flip to `derivePoints`; keep the progress `items` as night color if Nia's record should still say "8 of 10 systems toward Wanderer" |
| Daily settle | keeps `progress` nights (`:917-919`) | branch must flip, else the 34 share nights never convert |
| Back-score | `readAccounts(null)` = every pilot ever archived, 4 s per account (`:1048-1063`); writes tab + archive + intake + pack (`:971-1041`) | rewrites 34 Undocked_Feed `PointsDelta` cells — a many-row sheet write (needs the builder's go, `.claude/TERMINAL.md` §Jobs) |
| Undocked_Standings / `standings.json` | `PointsDelta` (`undockedStandings.js:83`, `:100`, `:120`) | ranks and `CyclesLed`/`CurrentStreak` replay from scratch (`:109-130`): Kimball-Ostrow's 3 led weeks re-awarded under the new numbers unless a cut like `POINTS_FROM_CYCLE` (`:49-51`, the "should not lose what he was awarded" precedent) is kept |
| Engine `S.undockedBoard` → `$LEADER` life lines | `points`, leader loop (`loadEventContentLedger.js:399-444`); `generateCitizensEvents.js:705-711` | the named leader changes (Okafor on credits); citizens' lines name a different leader the next fire |
| Casino `points_ou` | house line = floor(mean of own last 3 read Cycle totals, from C114) + 0.5, else last Cycle's median (`casinoLedgerEngine.js:621-659`); settles on Cycle sum (`:282-295`) | the first points slips are placed at the C119 fire (stage 99, `docs/reference/DEPLOY_HISTORY.md:22`; bench line 42.5) and settle at C120. A switch between placing and settling settles a share-scale line on game totals → **under** wins (see F15). Rewriting the tab history first moves `cycleTotals` with it |
| Casino `night_winner` | best single night of the Cycle by points, then credits, then POPID (`:192-225`) | more ties (5/10 steps, many 0 nights) → credits and POPID decide more slips |
| Mission brief | "Every step toward an achievement scores its share…" (`undockedMissionBrief.js:63`) | must be rewritten and `BRIEF_VERSION` bumped (`:49`) or briefs on disk keep the share rule (`cron-undocked-run.js:193-196`) |
| Nia's seat and bag | the share rule word for word (`.claude/agents/nia-rook/SEAT.md:7`; `docs/media/NIA_ROOK_UNDOCKED_BAG.md:20`) | must change in the row that owns those files |
| Nia slice | `PointsTotal` "achievement points" (`buildNiaSlice.js:76-81`) | numbers only |
| Show record / pages / wake & interview block | `points_delta.earned` else `items` (`undockedShowRecord.js:124-128`); board line `:210-217` | new nights say "earned X" only for real unlocks (fixes F9); the 104 page docs already written keep share wording (never edited, CLAUDE.md Rule 4) |
| Saturday audit | `PointsTotal` (`cron-saturday-run.js:1250-1255`) | numbers only |
| `undocked_history` (Nia's tool) | credits only (`undockedHistory.js:37-46`) | nothing — points still missing (F10) |
| Magnitude | does not read points (`undockedShowContract.js:63-76`) | nothing |
| Dials, ledger money, LifeHistory text | no reader of PointsDelta/CreditsDelta (grep `phase* utilities lib`: only the loader, casino) | nothing |
| Node casino mirror `scripts/casinoLedger.js:235-243` | `pointsDelta` | called only by tests (`casinoLedger.test.js`, `sportsWeekRecord.test.js`) — no live effect |

---

## 5. How the sim absorbs a night today

| Effect on a citizen | Code | Live evidence | State |
|---|---|---|---|
| Pilot's LifeHistory: show-only pool, generic `Reputation` pilot lines | `generateCitizensEvents.js:4261-4277`; rows `undockedEclPool.js:44-53` | `output/beats/LifeHistory_Log.jsonl` C118: 6 pilot li (C117: 1; agy C1) — was 7 pilot lines; C117 (`prev/`): 5 | live; **disconnected from the night** (F5, F6) |
| Pilot's dials from those lines | `citizenDialMap.js:87` | `beats/Dial_Moves.jsonl` C118: Okonkwo integrity +4.5, sociability +2.83 "(Reputation)" | live; moves on generic lines, not on the night |
| Audience lines for everyone else (watch / argue / lottery / wager, $PILOT / $LEADER) | `generateCitizensEvents.js:4126`, `:4470-4495`; dial `citizenDialMap.js:245` | C118: 62 `Undocked-Audience` (C117: 65; agy C1 — was 127, the two Cycles summed) lines; fandom moves "(Undocked-Audience)" | live; wager lines are not bets (0 Casino_Ledger rows behind them) |
| Bets: bettors' money and life lines | `casinoLedgerEngine.js:256-343`, `:1209-1256` | `beats/Casino_Ledger.jsonl`: undocked slips C107–C118 settled win/loss/void; 9 `credits_sign` + 3 mishap + 3 night_winner open from C118; 0 `points_ou` yet | live; pilots never bet on the show (`:441`, `:1187`) |
| Pilot's money, income, tier, fame, status | none — no ledger column reads CreditsDelta or PointsDelta | grep: only loader, casino, standings, Nia | **absent** (design question, §8) |
| Pilot's page (Supermemory, type show) | `cron-undocked-run.js:283-317` | log 12-04 "104 on record" | live |
| Pilot's sure wake + show block | `wakePerception.js:1355-1390`; `citizen-wake.js:394-395` | `logs/citizen-wake.log` "owed spent: undocked:POP-00151:c118 (slot=show)" | live; reserve 3 a Cycle |
| Pilot's interview knows the nights | `citizenVoice.js:203-204`, `:299-300` | — | live |
| Media usage → Advancement line | weekly `injectWeeklyPilotCredit` `cron-desk-run.js:3169-3184`; label `mediaRoomIntake.js:577-584` | Manju Abebe C118: "Media usage C117 (featured): a Bay Tribune undocked-digest desk piece, C116" | live; label fault F25; **C117 digest never filed** (F8) |
| Nia's own record | byline-landed → her Advancement line | Nia C117/C118 "an UNDOCKED show segment" | live |
| Magnitude 1–5 | `undockedShowContract.js:63-76` | feed packs | read by nothing in the engine except `S.undockedFeedEntries.magnitude` (loader `:423`); Nia no longer sees it (`buildNiaSlice.js:32-33`) |
| Pilot's game handoff / plan between nights | `commander.ts:491-519` | 12 of 34 Haiku nights saved it | **mostly dead** (F4) |
| Node casino mirror | `scripts/casinoLedger.js` | callers: tests only | dead for the sim |

### Also opened (status)

| File | Status |
|---|---|
| `scripts/undockedDraw.js` | August manual lottery (writes `draws/draw-<N>.json`); no caller in `scripts lib phase*` — superseded by the engine draw; its manifests survive only as the cron's fallback (F11) |
| `scripts/undockedEclPool.js`, `lifeEventEclPool.js`, `memoryEclPool.js`, `casinoEclPool.js`, `undockedEclPoolApply.js` | authoring tools: row lists appended to Event_Content_Ledger by hand (`undockedEclPoolApply.js --pool … --apply`); no cron runs them. The pilot rows (`undockedEclPool.js:44-53`) are where F5 lives |
| `scripts/livedExperiencePacketV2.js:272-283` | Nia's packet task text ("Cover this UNDOCKED episode and its show history"); no points logic |
| `scripts/livedExperiencePacket.js:389` | the W1 throw behind F8 |
| `scripts/dumpLedger.js` | refreshes `output/simulation_ledger_snapshot.jsonl`, which the brief's eligibility count here, Nia's slice and `undocked_history` read; no show logic |
| `scripts/undockedEpisodeAdapter.js` settle output | no "NOT PLACED" line in any `logs/undocked-run.log*`: every unlock fell inside a night, so each measured game total equals what a game-points board would sum |

---

## 6. Disconnects and faults found

Tag: **[pre]** pre-existing · **[gp]** caused by moving to game points · **[spend]** caused by the spend ruling's knobs.

| # | Tag | Fault | Where | Failure scenario |
|---|---|---|---|---|
| F1 | pre | Sidecar cost undercounts (U1 cache, U2 mid-turn, U3 fixed price) | §3 | Plan Acceptance 1 reads "off the sidecars" → a mix sized on 2.3¢ can really run anywhere up to the 11.8¢ ceiling per pilot-night |
| F2 | pre | Two pipeline.113 facts were wrong: the guide rides every call (cached); Manju is 25 in the game | §3 U1; §4 | builds on the old facts mis-price longer nights and mis-state the board gap |
| F3 | pre | Thinking requested, unproven (136 → 135 out per call) | `loop.ts:363`; §3 | money spent on "thinking" that may not happen; a model swap decision would rest on it |
| F4 | pre | Handoff lost on 22 of 34 nights: logs end at "Shutting down gracefully"; runner SIGKILLs 15 s after SIGINT | `undockedEpisode.js:42`, `:239-243`; Appendix A "Handoff saved" | the brief promises "you pick up where you left off" (`undockedMissionBrief.js:65`) — the ship carries, the pilot's plan does not; more nights per pilot magnify it |
| F5 | pre | Pilot life lines ignore the night: conditions are `undockedpilot` (+ dials) only | `undockedEclPool.js:44-53` | Okonkwo C118: "sold the haul", "the belt paid" — both his nights credits 0, sold {} (`staged/archive`, C117 nights) |
| F6 | pre | A pilot draws audience `wager` lines though barred from show bets | pool `generateCitizensEvents.js:4261-4270` takes every `source:undocked` row; bar `casinoLedgerEngine.js:441` | Kapoor C118: "folded a slip for David Okonkwo"; 0 Casino_Ledger rows for POP-01209 |
| F7 | pre | `standings.json` counts unaired rows; the engine board counts TargetCycle <= cycle | `undockedStandings.js:72-88` vs `loadEventContentLedger.js:399` | today three pilots show LastAiredCycle 119 at cycle 118; a mid-week night that tips the lead → Nia, wakes and the Saturday audit name one leader, `$LEADER` life lines and the house line another |
| F8 | pre | Weekly digest W1 crashed C117 ("free W1 Packet has nothing on the record") | `logs/undocked-weekly.log.1.gz`; fix `cron-desk-run.js:1324-1326` (pipeline.121) | that week's pilots got no featured credit; the fix is unproven until Sat 12-05 08:15 |
| F9 | pre | Show record says "earned Wanderer (8 points)" for partial progress | `undockedShowRecord.js:124-127` | 104 page docs and every wake/interview block tell a pilot they "earned" achievements they hold at 80% |
| F10 | pre | `undocked_history` has no points | `undockedHistory.js:37-46` | Nia cannot recall a prior night's points from her tool; only the slice's board line |
| F11 | pre | Cast fallback flies the August manifest on any tab read failure | `cron-undocked-run.js:113-120`; `draws/draw-1.json` (Aug 16) | one Sheets hiccup → an August pilot flies, credentials minted on demand |
| F12 | pre | Returning pilot's brief is the first draw's | `cron-undocked-run.js:193-196` | a re-drawn citizen with a new job is briefed with the old one; Soo Loo's was regenerated only because his Sept brief was unversioned |
| F13 | spend | Window change without a `BRIEF_VERSION` bump: briefs keep "About 20 minutes" | `undockedMissionBrief.js:49`, `:67`; Nia `SEAT.md:8`, bag `:21`, `:34` | a 40-min night told "20 minutes" by its own brief and by Nia |
| F14 | spend | House line is built from past Cycle totals | `casinoLedgerEngine.js:621-659` | longer nights or more nights per pilot raise Cycle totals → "over" wins until three Cycles of the new shape exist |
| F15 | gp | Open `points_ou` slips across the switch | `:282-295`; first slips placed C119 (DEPLOY_HISTORY stage 99) | line 42.5 on share scale vs game totals 5–30 a pilot-Cycle (§4 table) → every "under" wins at C120 |
| F16 | gp | Ties at the top; CyclesLed replayed | `undockedStandings.js:109-133` | five at 30; Okafor leads on 18 credits; Kimball-Ostrow's 3 led weeks re-computed |
| F17 | gp | Daily settle never converts share nights | `undockedEpisodeAdapter.js:917-919` | flip the adapter only → old 34 nights stay share, new nights game: a mixed board |
| F18 | gp | Back-score is a 34-cell tab write + 38 account reads (distinct archived sessions, ~152 s; agy C5) | `:971-1041`, `:1048-1063` | needs the builder's go for the many-row write |
| F19 | gp | Brief and Nia's copy state the share rule | `undockedMissionBrief.js:63`; `SEAT.md:7`; bag `:20` | pilots chase partial progress that no longer scores; Nia explains a rule the board no longer uses |
| F20 | gp | Game points are front-loaded | progress before-reads (`earned_at`) | a newcomer's first night (15–20) outscores a returning guest who already holds the cheap unlocks — collides with "repeat guests" |
| F21 | spend | More pilots a night with cast 3 = the same 3 fly every night | `pickPilot` `cron-undocked-run.js:146-165`; `UNDOCKED_CAST_N` `casinoLedgerEngine.js:68` | 3 a night × 7 = 21 flights = 7 each; no new citizens |
| F22 | spend | Show wake reserve is 3 a Cycle | `wakePerception.js:1358` | a cast of 6 → pilots beyond the 3rd wait for leftovers |
| F23 | spend | Cycle read once at run start | `cron-undocked-run.js:347` | a fire landing mid-run → rows pushed TargetCycle = old+1 after the engine read the tab: on the board, but never in `S.undockedFeedEntries` (no flags, no settled bets). The exposure grows from ~25 min to 2 h+ (mix C) |
| F24 | pre | Magnitude ignores points | `undockedShowContract.js:63-76` | a 0-point and a 20-point night carry the same magnitude |
| F25 | pre | Weekly credit label prints the raw desk key | `mediaRoomIntake.js:579-583` (labels only desk `undocked`) | "a Bay Tribune undocked-digest desk piece" in a pilot's life record |
| F26 | pre | Nia seat says the city bets on credits | `SEAT.md:8` | the credits slip became `points_ou` (stage 99) |

---

## 7. Spend options under the ruling

Budget: $7–8 a month ≈ 25¢ a night. Nia ≈ 1.55¢ measured (+ angle and interview, unmeasured) → **≈ 23.4¢ for flights**.

### Price of a pilot-minute (Haiku 5.5, $0.10 / $0.50 per M, model map)

Per recorded call (tokens ÷ calls before the last turn_end, 2,062 of 2,260 Haiku calls): 3,252 uncached in, 134 out → $0.000325 + $0.000067 = **$0.000392**. Times every logged call (66.5 a 20-min night, 3.32 a minute) = 2.61¢ a night, **0.130¢ a minute** — the floor corrected for U2, still without U1. Unmeasured cache term per call: ≈33.3k cached tokens × (Haiku 5.5 cache-read price, not on any file) — 2.21M tokens per 20-min night. Ceiling from the bill: 11.8¢ per 20 min = **0.59¢ a minute**. Busy-night variance: 11-18 cost 3.9× the mean at the same length.

### Knobs

| Knob | Change point | Engine substrate? | Also moves |
|---|---|---|---|
| Longer nights | `WINDOW_MINUTES` `undockedMissionBrief.js:54` (feeds cron `:255-260`, runner `:48`, brief text `:67`, cron timeout `:403`) | no | bump `BRIEF_VERSION` (`:49`) or F13; Nia `SEAT.md:8`, bag `:21`/`:34`; house line F14 |
| More pilots a night | loop `cron-undocked-run.js:384-435` per pilot (2c → push); rotation re-counts intake after each enqueue (`:146-165`, gate `:88-151`), so it holds. Locks (`:365-369`; runner `:195-200`) force **sequential** flights | no | run length; healthcheck reads newest sidecar (fine); F23 |
| Bigger cast (so more pilots = more citizens) | `UNDOCKED_CAST_N` `casinoLedgerEngine.js:68` | **yes** — sandbox proof on the exact candidate | wake reserve `wakePerception.js:1358` (F22); brief "about two nights" `:61`; Nia `SEAT.md:6`; night_winner odds follow cast length (`casinoLedgerEngine.js:1251`) |
| Open draw, new + repeat | today: uniform, past pilots included, 11.0% a Cycle by chance. A set repeat seat = a change in `undockedDrawCast_` `:705-787` | **yes** | account carries already; F12 brief refresh; F20 under game points |
| Where the numbers live | window, pilots a night, cast size are constants today; the cron already reads World_Config (`cron-undocked-run.js:233-240`) and the builder's standing rule puts dials on World_Config (memory `feedback_dials-on-world-config-use-all-the-data`) | the cast key is read by the engine | — |

### Priced mixes (flights only; add Nia ≈ 1.55¢)

| Mix | Shape | Pilot-min | Floor (0.130¢/min) | Ceiling (0.59¢/min) | Run length (sequential: window + 5.5 min each) | Flights per cast member a Cycle (cast 3 / cast 6) |
|---|---|---|---|---|---|---|
| today | 1 × 20 min | 20 | 2.6¢ | 11.8¢ | ~25 min | 2.3 / — |
| A | 2 × 20 min | 40 | 5.2¢ | 23.6¢ | ~51 min | 4.7 / 2.3 |
| B | 2 × 30 min | 60 | 7.8¢ | 35.4¢ | ~71 min | 4.7 / 2.3 |
| C | 3 × 30 min | 90 | 11.7¢ | 53.1¢ | ~107 min | 7 / 3.5 |
| D | 3 × 40 min | 120 | 15.6¢ | 70.8¢ | ~137 min | 7 / 3.5 |

Arithmetic: Mix B floor = 60 × 0.130 = 7.8¢; ceiling = 60 × 0.59 = 35.4¢. Mix A + Nia at the ceiling = 23.6 + 1.55 = 25.2¢.

Inside ~25¢ a night incl. Nia:
- **On the ceiling (sure):** Mix A only (25.2¢).
- **On the floor:** every mix; the most the floor allows is 23.4 / 0.130 ≈ 180 pilot-minutes a night.
- The truth sits between; the bill already shows Haiku 5.5 at $3.53/30 days for *all* callers, so today's real per-night flight cost is ≤ 11.8¢. Mix B or C is inside the budget only if the cache term is small — provable after one week of tagged calls or a client that counts `cacheRead` (U1) and emits tokens on abort (U2).

**Recommended, in order:**
1. **Mix A (2 × 20 min) now** — inside 25¢ even at the bill's ceiling (25.2¢ with Nia). Same window, so no brief or Nia-copy change for length; the cron loop is the only code.
2. **Fix the meter first or alongside** (U1: count `usage.cacheRead`; U2: emit tokens on abort) — client-side, no tokens spent — and read one week against the bill.
3. **Then Mix B (2 × 30 min) or C (3 × 30 min)** if the week's real cost per pilot-minute sits near the floor.

The draw changes (bigger cast, a repeat seat) cost no model tokens: they are engine code; their cost is sandbox proof and the knock-ons in §7 Knobs.

All three ruled elements in each mix: longer nights (window), more pilots (loop), open draw (needs either a bigger cast — engine — or a repeat seat — engine). With cast 3, Mixes C and D put the same three citizens in the chair every night (F21).

---

## 8. Questions only the builder can answer

1. **What should game points do to a pilot's life?** Today a night touches no money, job, standing or fame on the ledger; the pilot only draws generic "pilot" lines that can say they sold a haul they never sold. Should the night's real result (points, credits, a finished contract) decide which life lines a pilot gets — and should any of it reach their money or standing?
2. **The bets across the switch.** The first points over/under slips are placed this Sunday and settle the Sunday after. If the board moves to game points in between, refund those slips, or let them settle on the old scale?
3. **Who keeps the weeks they led?** Under game points, five pilots tie at 30 and Lena Okafor leads on 18 credits; Marguerite Kimball-Ostrow's three led weeks would be recounted. Keep the weeks already awarded (as Eric Taveras kept his when the board first changed), or recount history on the new numbers?
4. **Should a tie at the top be broken by credits?** Under game points, ties are common (scores move in 5s and 10s); credits — often 0 — then the citizen number decide the leader and the night's winning slip.
5. **Repeat guests: how chosen, how many?** Today any past pilot has about an 11% chance a week of landing in the cast by luck. A set repeat seat could go to the board's leader, a random past pilot, or someone else — and under game points a returning pilot scores less than a newcomer (the easy achievements are already theirs). Which?
6. **More pilots, or more citizens?** Two or three pilots a night with a cast of three puts the same three citizens in the chair every night. Grow the weekly cast (and the guaranteed wakes, now three a week) so more citizens fly?
7. **How long is a night?** Every night now runs the full 20 minutes; the pilot never stops early. Which length? (The brief's and Nia's "about two nights" is fixed to match whatever is picked — not a question; agy C6.)
8. ~~Should a big night look big?~~ Dropped (agy C6): the size score moves nothing in the engine or Nia's normal path; it is wired or retired with Q1.
9. ~~Nia's piece on the pilot's record~~ Dropped (agy C6): a bug, F25 — the label code already says "an UNDOCKED show segment" for `undocked`, it misses `undocked-digest`. Fixed in the build.

---

## Appendix A — every sidecar on disk

Generated by `node` over `output/spacemolt-show/episodes/*.json` and their `.log`. "Ticks" = the sidecar's `turns` (the client's event counter, `benchmark.ts`), not LLM turns. "Unrecorded calls" = tool calls logged after the last `turn_end` (U2). Tokens in exclude cached tokens (U1).

| # | Episode (sidecar) | Model | Start (UTC) | Cap min | Stop | Ticks | Tool calls (log) | Unrecorded calls after last turn_end | Tokens in (uncached) | Tokens out | estCostUsd | Tool errors | Handoff saved |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | undocked-pop00962-2026-08-16T07-26-33 | deepseek/deepseek-chat | 2026-08-16T07:26 | 10 | — | 78 | 43 | 0 | 887785 | 6228 | 0.126 | 15 | yes |
| 2 | undocked-pop00143-2026-08-16T07-44-12 | deepseek/deepseek-chat | 2026-08-16T07:44 | 10 | — | 43 | 32 | 0 | 328581 | 9837 | 0.0488 | 6 | yes |
| 3 | undocked-pop00688-2026-08-16T07-54-19 | deepseek/deepseek-chat | 2026-08-16T07:54 | 10 | — | 73 | 41 | 0 | 1145994 | 5065 | 0.1619 | 6 | yes |
| 4 | undocked-pop00143-2026-08-26T01-30-07 | deepseek/deepseek-chat | 2026-08-26T01:30 | 10 | — | 63 | 33 | 0 | 705780 | 6472 | 0.1006 | 18 | no |
| 5 | undocked-pop00962-2026-08-27T01-30-07 | deepseek/deepseek-chat | 2026-08-27T01:30 | 10 | — | 68 | 52 | 0 | 610924 | 12660 | 0.0891 | 8 | yes |
| 6 | undocked-pop00688-2026-08-28T01-30-08 | deepseek/deepseek-chat | 2026-08-28T01:30 | 10 | — | 41 | 30 | 0 | 368760 | 4156 | 0.0528 | 7 | yes |
| 7 | undocked-pop00143-2026-08-29T01-30-07 | deepseek/deepseek-chat | 2026-08-29T01:30 | 10 | — | 56 | 28 | 0 | 941279 | 4399 | 0.133 | 20 | yes |
| 8 | undocked-pop00962-2026-08-30T01-30-08 | deepseek/deepseek-chat | 2026-08-30T01:30 | 10 | — | 38 | 22 | 0 | 264839 | 2445 | 0.0378 | 13 | yes |
| 9 | undocked-pop00688-2026-08-31T01-30-08 | deepseek/deepseek-chat | 2026-08-31T01:30 | 10 | — | 62 | 37 | 0 | 105091 | 5118 | 0.0161 | 15 | yes |
| 10 | undocked-pop00143-2026-09-01T01-30-10 | deepseek/deepseek-chat | 2026-09-01T01:30 | 10 | — | 40 | 24 | 0 | 172699 | 3035 | 0.025 | 15 | yes |
| 11 | undocked-pop00962-2026-09-02T01-30-05 | deepseek/deepseek-chat | 2026-09-02T01:30 | 10 | — | 0 | 17 | 17 | 0 | 0 | 0 | 7 | no |
| 12 | undocked-pop00688-2026-09-03T01-30-07 | deepseek/deepseek-chat | 2026-09-03T01:30 | 10 | — | 54 | 19 | 0 | 622569 | 6460 | 0.089 | 4 | yes |
| 13 | undocked-pop00143-2026-09-04T01-30-08 | deepseek/deepseek-chat | 2026-09-04T01:30 | 10 | — | 33 | 19 | 0 | 363010 | 2977 | 0.0517 | 12 | no |
| 14 | undocked-pop00962-2026-09-05T01-30-07 | deepseek/deepseek-chat | 2026-09-05T01:30 | 10 | — | 41 | 27 | 1 | 99516 | 2695 | 0.0147 | 15 | no |
| 15 | undocked-pop00688-2026-09-06T01-30-09 | deepseek/deepseek-chat | 2026-09-06T01:30 | 10 | — | 47 | 34 | 0 | 84433 | 3075 | 0.0127 | 13 | no |
| 16 | undocked-pop00143-2026-09-07T01-30-04 | deepseek/deepseek-chat | 2026-09-07T01:30 | 10 | — | 33 | 17 | 0 | 377082 | 2167 | 0.0534 | 15 | yes |
| 17 | undocked-pop00143-2026-09-08T01-30-06 | deepseek/deepseek-chat | 2026-09-08T01:30 | 10 | — | 46 | 35 | 0 | 460799 | 4221 | 0.0657 | 9 | no |
| 18 | undocked-pop00962-2026-09-09T01-30-04 | deepseek/deepseek-chat | 2026-09-09T01:30 | 10 | — | 23 | 15 | 0 | 212209 | 1453 | 0.0301 | 6 | yes |
| 19 | undocked-pop00688-2026-09-10T01-30-07 | deepseek/deepseek-chat | 2026-09-10T01:30 | 10 | — | 30 | 21 | 0 | 471715 | 2032 | 0.0666 | 9 | no |
| 20 | undocked-pop00143-2026-09-11T01-30-07 | deepseek/deepseek-chat | 2026-09-11T01:30 | 10 | — | 62 | 49 | 0 | 59134 | 3099 | 0.0091 | 10 | yes |
| 21 | undocked-pop00962-2026-09-12T01-30-06 | deepseek/deepseek-chat | 2026-09-12T01:30 | 10 | — | 29 | 24 | 0 | 65166 | 1999 | 0.0097 | 3 | no |
| 22 | undocked-pop00688-2026-09-13T01-30-10 | deepseek/deepseek-chat | 2026-09-13T01:30 | 10 | — | 55 | 39 | 0 | 209249 | 3946 | 0.0304 | 11 | yes |
| 23 | undocked-pop00143-2026-09-14T01-30-06 | deepseek/deepseek-chat | 2026-09-14T01:30 | 10 | — | 31 | 15 | 0 | 39361 | 1752 | 0.006 | 10 | yes |
| 24 | undocked-pop00031-2026-09-15T01-30-11 | deepseek/deepseek-chat | 2026-09-15T01:30 | 10 | — | 22 | 15 | 0 | 121901 | 1236 | 0.0174 | 6 | yes |
| 25 | undocked-pop00731-2026-09-16T01-30-10 | deepseek/deepseek-chat | 2026-09-16T01:30 | 10 | — | 48 | 31 | 0 | 336465 | 2893 | 0.0479 | 10 | yes |
| 26 | undocked-pop00495-2026-09-17T01-30-09 | deepseek/deepseek-chat | 2026-09-17T01:30 | 10 | — | 32 | 25 | 0 | 205607 | 2279 | 0.0294 | 7 | yes |
| 27 | undocked-pop00031-2026-09-18T01-30-11 | deepseek/deepseek-chat | 2026-09-18T01:30 | 10 | — | 21 | 15 | 0 | 109077 | 1725 | 0.0158 | 5 | yes |
| 28 | undocked-pop00731-2026-09-19T01-30-08 | deepseek/deepseek-chat | 2026-09-19T01:30 | 10 | — | 24 | 17 | 0 | 34279 | 1153 | 0.0051 | 6 | yes |
| 29 | undocked-pop00495-2026-09-20T01-30-08 | deepseek/deepseek-chat | 2026-09-20T01:30 | 10 | — | 22 | 16 | 0 | 135732 | 1222 | 0.0193 | 3 | yes |
| 30 | undocked-pop00663-2026-09-21T01-34-00 | deepseek/deepseek-chat | 2026-09-21T01:34 | 10 | — | 40 | 36 | 0 | 353817 | 2235 | 0.0502 | 4 | yes |
| 31 | undocked-pop00300-2026-09-22T01-30-08 | deepseek/deepseek-chat | 2026-09-22T01:30 | 10 | — | 30 | 19 | 0 | 52699 | 1441 | 0.0078 | 10 | no |
| 32 | undocked-pop00842-2026-09-23T01-30-08 | deepseek/deepseek-chat | 2026-09-23T01:30 | 10 | — | 18 | 14 | 0 | 120976 | 771 | 0.0172 | 3 | yes |
| 33 | undocked-pop00663-2026-09-24T01-30-08 | deepseek/deepseek-chat | 2026-09-24T01:30 | 10 | — | 42 | 23 | 0 | 392382 | 3658 | 0.056 | 5 | yes |
| 34 | undocked-pop00300-2026-09-25T01-30-07 | deepseek/deepseek-chat | 2026-09-25T01:30 | 10 | — | 51 | 17 | 0 | 515105 | 5520 | 0.0737 | 2 | no |
| 35 | undocked-pop00842-2026-09-26T01-30-07 | deepseek/deepseek-chat | 2026-09-26T01:30 | 10 | — | 27 | 21 | 0 | 123052 | 1637 | 0.0177 | 5 | yes |
| 36 | undocked-pop00663-2026-09-27T01-30-04 | deepseek/deepseek-chat | 2026-09-27T01:30 | 10 | — | 57 | 30 | 0 | 161112 | 2030 | 0.0231 | 6 | yes |
| 37 | undocked-pop00300-2026-09-28T01-30-05 | deepseek/deepseek-chat | 2026-09-28T01:30 | 10 | — | 74 | 22 | 0 | 298622 | 7814 | 0.044 | 6 | yes |
| 38 | undocked-pop00121-2026-09-29T01-30-06 | deepseek/deepseek-chat | 2026-09-29T01:30 | 10 | — | 33 | 26 | 0 | 26793 | 1577 | 0.0042 | 7 | yes |
| 39 | undocked-pop00190-2026-09-30T01-30-05 | deepseek/deepseek-chat | 2026-09-30T01:30 | 10 | — | 26 | 19 | 0 | 37796 | 1127 | 0.0056 | 7 | yes |
| 40 | undocked-pop00141-2026-10-01T01-30-07 | deepseek/deepseek-chat | 2026-10-01T01:30 | 10 | — | 22 | 18 | 0 | 94799 | 1942 | 0.0138 | 2 | yes |
| 41 | undocked-pop00121-2026-10-02T01-30-05 | deepseek/deepseek-chat | 2026-10-02T01:30 | 10 | — | 22 | 16 | 0 | 157916 | 2482 | 0.0228 | 1 | yes |
| 42 | undocked-pop00190-2026-10-03T01-30-04 | deepseek/deepseek-chat | 2026-10-03T01:30 | 10 | — | 25 | 21 | 0 | 187585 | 2490 | 0.027 | 2 | yes |
| 43 | undocked-pop00141-2026-10-04T01-30-04 | deepseek/deepseek-chat | 2026-10-04T01:30 | 10 | — | 43 | 16 | 0 | 617035 | 3837 | 0.0875 | 1 | yes |
| 44 | undocked-pop00770-2026-10-05T01-30-06 | deepseek/deepseek-chat | 2026-10-05T01:30 | 10 | — | 19 | 14 | 0 | 207989 | 1210 | 0.0295 | 3 | yes |
| 45 | undocked-pop00235-2026-10-06T01-30-07 | deepseek/deepseek-chat | 2026-10-06T01:30 | 10 | — | 28 | 22 | 0 | 191844 | 2420 | 0.0275 | 5 | yes |
| 46 | undocked-pop00287-2026-10-07T01-30-07 | deepseek/deepseek-chat | 2026-10-07T01:30 | 10 | — | 28 | 21 | 0 | 339046 | 1612 | 0.0479 | 2 | yes |
| 47 | undocked-pop00770-2026-10-08T01-30-05 | deepseek/deepseek-chat | 2026-10-08T01:30 | 10 | — | 20 | 16 | 0 | 164388 | 1108 | 0.0233 | 2 | yes |
| 48 | undocked-pop00235-2026-10-09T01-30-04 | deepseek/deepseek-chat | 2026-10-09T01:30 | 10 | — | 15 | 13 | 0 | 73503 | 915 | 0.0105 | 1 | yes |
| 49 | undocked-pop00287-2026-10-10T01-30-04 | deepseek/deepseek-chat | 2026-10-10T01:30 | 10 | — | 154 | 2 | 0 | 2710628 | 7116 | 0.3815 | 0 | yes |
| 50 | undocked-pop00770-2026-10-11T01-30-04 | deepseek/deepseek-chat | 2026-10-11T01:30 | 10 | — | 20 | 16 | 0 | 24735 | 1108 | 0.0038 | 0 | yes |
| 51 | undocked-pop01053-2026-10-12T01-30-06 | deepseek/deepseek-chat | 2026-10-12T01:30 | 10 | — | 24 | 22 | 0 | 437157 | 2329 | 0.0619 | 1 | yes |
| 52 | undocked-pop00597-2026-10-13T01-30-05 | deepseek/deepseek-chat | 2026-10-13T01:30 | 10 | — | 39 | 37 | 0 | 653433 | 2899 | 0.0923 | 1 | yes |
| 53 | undocked-pop00926-2026-10-14T01-30-06 | deepseek/deepseek-chat | 2026-10-14T01:30 | 10 | — | 43 | 41 | 0 | 804505 | 3294 | 0.1136 | 1 | yes |
| 54 | undocked-pop01053-2026-10-15T01-30-04 | deepseek/deepseek-chat | 2026-10-15T01:30 | 10 | — | 23 | 23 | 0 | 392294 | 2136 | 0.0555 | 0 | yes |
| 55 | undocked-pop00597-2026-10-16T01-30-04 | deepseek/deepseek-chat | 2026-10-16T01:30 | 10 | — | 40 | 29 | 0 | 489223 | 3272 | 0.0694 | 9 | yes |
| 56 | undocked-pop00926-2026-10-17T01-30-04 | deepseek/deepseek-chat | 2026-10-17T01:30 | 10 | — | 0 | 22 | 22 | 0 | 0 | 0 | 2 | no |
| 57 | undocked-pop01053-2026-10-18T01-30-04 | deepseek/deepseek-chat | 2026-10-18T01:30 | 10 | — | 27 | 24 | 0 | 442631 | 1709 | 0.0624 | 3 | no |
| 58 | undocked-pop00597-2026-10-19T01-30-04 | deepseek/deepseek-chat | 2026-10-19T01:30 | 10 | — | 18 | 18 | 0 | 273314 | 1613 | 0.0387 | 0 | yes |
| 59 | undocked-pop00775-2026-10-20T01-30-06 | deepseek/deepseek-chat | 2026-10-20T01:30 | 10 | — | 37 | 28 | 0 | 51570 | 3471 | 0.0082 | 8 | yes |
| 60 | undocked-pop01077-2026-10-21T01-30-05 | deepseek/deepseek-chat | 2026-10-21T01:30 | 10 | — | 21 | 20 | 5 | 45071 | 1066 | 0.0066 | 2 | no |
| 61 | undocked-pop01203-2026-10-22T01-30-05 | deepseek/deepseek-chat | 2026-10-22T01:30 | 10 | — | 25 | 21 | 0 | 406784 | 2197 | 0.0576 | 3 | yes |
| 62 | undocked-pop00775-2026-10-23T01-30-04 | deepseek/deepseek-chat | 2026-10-23T01:30 | 10 | — | 24 | 17 | 0 | 30853 | 1724 | 0.0048 | 6 | yes |
| 63 | undocked-pop01077-2026-10-24T01-30-04 | deepseek/deepseek-chat | 2026-10-24T01:30 | 10 | — | 45 | 32 | 0 | 39157 | 3052 | 0.0063 | 13 | yes |
| 64 | undocked-pop01203-2026-10-25T01-30-03 | deepseek/deepseek-chat | 2026-10-25T01:30 | 10 | — | 30 | 36 | 7 | 547707 | 2525 | 0.0774 | 1 | no |
| 65 | undocked-pop00775-2026-10-26T01-30-05 | deepseek/deepseek-chat | 2026-10-26T01:30 | 10 | — | 39 | 30 | 0 | 641259 | 3037 | 0.0906 | 8 | yes |
| 66 | undocked-pop00836-2026-10-27T01-30-05 | deepseek/deepseek-chat | 2026-10-27T01:30 | 10 | — | 0 | 27 | 27 | 0 | 0 | 0 | 4 | no |
| 67 | undocked-pop00734-2026-10-28T01-30-06 | deepseek/deepseek-chat | 2026-10-28T01:30 | 10 | — | 28 | 22 | 0 | 464907 | 2311 | 0.0657 | 6 | yes |
| 68 | undocked-pop00816-2026-10-29T01-30-06 | deepseek/deepseek-chat | 2026-10-29T01:30 | 10 | — | 17 | 14 | 0 | 93573 | 1396 | 0.0135 | 2 | yes |
| 69 | undocked-pop00836-2026-10-30T01-30-05 | deepseek/deepseek-chat | 2026-10-30T01:30 | 10 | — | 11 | 2 | 0 | 23763 | 85 | 0.0034 | 2 | yes |
| 70 | undocked-pop00734-2026-10-31T01-30-31 | deepseek/deepseek-chat | 2026-10-31T01:30 | 20 | window | 95 | 39 | 0 | 130554 | 4273 | 0.0195 | 43 | yes |
| 71 | verify-002-2026-10-31T03-15-43 | deepseek/deepseek-v4-flash-0731 | 2026-10-31T03:15 | 20 | window | 73 | 64 | 0 | 50436 | 31734 | 0.0136 | 9 | no |
| 72 | undocked-pop00816-2026-11-01T01-30-25 | anthropic/claude-haiku-5.5 | 2026-11-01T01:30 | 20 | window | 48 | 47 | 0 | 205686 | 5799 | 0.0235 | 0 | yes |
| 73 | undocked-pop00298-2026-11-02T02-30-23 | anthropic/claude-haiku-5.5 | 2026-11-02T02:30 | 20 | window | 48 | 53 | 6 | 318908 | 5241 | 0.0345 | 1 | no |
| 74 | undocked-pop00530-2026-11-03T02-30-27 | anthropic/claude-haiku-5.5 | 2026-11-03T02:30 | 20 | window | 67 | 64 | 0 | 180865 | 9370 | 0.0228 | 2 | yes |
| 75 | undocked-pop00647-2026-11-04T02-30-29 | anthropic/claude-haiku-5.5 | 2026-11-04T02:30 | 20 | window | 47 | 46 | 0 | 231077 | 4992 | 0.0256 | 0 | yes |
| 76 | undocked-pop00298-2026-11-05T02-30-31 | anthropic/claude-haiku-5.5 | 2026-11-05T02:30 | 20 | window | 45 | 53 | 10 | 83632 | 6239 | 0.0115 | 2 | no |
| 77 | undocked-pop00530-2026-11-06T02-30-29 | anthropic/claude-haiku-5.5 | 2026-11-06T02:30 | 20 | window | 61 | 53 | 0 | 144671 | 9055 | 0.019 | 7 | no |
| 78 | undocked-pop00647-2026-11-07T02-30-24 | anthropic/claude-haiku-5.5 | 2026-11-07T02:30 | 20 | window | 43 | 42 | 0 | 324952 | 6118 | 0.0356 | 0 | yes |
| 79 | undocked-pop00298-2026-11-08T02-30-20 | anthropic/claude-haiku-5.5 | 2026-11-08T02:30 | 20 | window | 38 | 44 | 6 | 153424 | 6397 | 0.0185 | 0 | no |
| 80 | undocked-pop00530-2026-11-09T02-30-20 | anthropic/claude-haiku-5.5 | 2026-11-09T02:30 | 20 | window | 50 | 54 | 6 | 338822 | 9043 | 0.0384 | 2 | no |
| 81 | undocked-pop01195-2026-11-10T02-30-22 | anthropic/claude-haiku-5.5 | 2026-11-10T02:30 | 20 | window | 36 | 41 | 7 | 157164 | 5243 | 0.0183 | 2 | no |
| 82 | undocked-pop00184-2026-11-11T02-30-31 | anthropic/claude-haiku-5.5 | 2026-11-11T02:30 | 20 | window | 47 | 51 | 5 | 104438 | 5813 | 0.0134 | 1 | no |
| 83 | undocked-pop00008-2026-11-12T02-30-29 | anthropic/claude-haiku-5.5 | 2026-11-12T02:30 | 20 | window | 39 | 50 | 14 | 154020 | 4941 | 0.0179 | 3 | no |
| 84 | undocked-pop01195-2026-11-13T02-30-33 | anthropic/claude-haiku-5.5 | 2026-11-13T02:30 | 20 | window | 39 | 39 | 0 | 59003 | 4457 | 0.0081 | 0 | yes |
| 85 | undocked-pop00184-2026-11-14T02-30-38 | anthropic/claude-haiku-5.5 | 2026-11-14T02:30 | 20 | window | 45 | 44 | 0 | 222697 | 4755 | 0.0246 | 0 | yes |
| 86 | undocked-pop00008-2026-11-15T02-30-29 | anthropic/claude-haiku-5.5 | 2026-11-15T02:30 | 20 | window | 40 | 40 | 0 | 142420 | 4487 | 0.0165 | 0 | yes |
| 87 | undocked-pop01188-2026-11-16T02-30-31 | anthropic/claude-haiku-5.5 | 2026-11-16T02:30 | 20 | window | 0 | 39 | 39 | 0 | 0 | 0 | 0 | no |
| 88 | undocked-pop00918-2026-11-17T02-30-26 | anthropic/claude-haiku-5.5 | 2026-11-17T02:30 | 20 | window | 50 | 45 | 0 | 204384 | 6202 | 0.0235 | 4 | no |
| 89 | undocked-pop00663-2026-11-18T02-30-29 | anthropic/claude-haiku-5.5 | 2026-11-18T02:30 | 20 | window | 618 | 571 | 3 | 563757 | 72281 | 0.0925 | 11 | no |
| 90 | undocked-pop01188-2026-11-19T02-30-32 | anthropic/claude-haiku-5.5 | 2026-11-19T02:30 | 20 | window | 37 | 44 | 7 | 138611 | 3458 | 0.0156 | 0 | no |
| 91 | undocked-pop00918-2026-11-20T02-30-32 | anthropic/claude-haiku-5.5 | 2026-11-20T02:30 | 20 | window | 39 | 38 | 0 | 184428 | 4900 | 0.0209 | 0 | yes |
| 92 | undocked-pop00663-2026-11-21T02-30-33 | anthropic/claude-haiku-5.5 | 2026-11-21T02:30 | 20 | window | 45 | 40 | 0 | 204143 | 7198 | 0.024 | 5 | no |
| 93 | undocked-pop01188-2026-11-22T02-30-29 | anthropic/claude-haiku-5.5 | 2026-11-22T02:30 | 20 | window | 39 | 43 | 6 | 142083 | 3825 | 0.0161 | 2 | no |
| 94 | undocked-pop01209-2026-11-23T02-30-21 | anthropic/claude-haiku-5.5 | 2026-11-23T02:30 | 20 | window | 60 | 52 | 0 | 219443 | 6645 | 0.0253 | 7 | yes |
| 95 | undocked-pop00230-2026-11-24T02-30-26 | anthropic/claude-haiku-5.5 | 2026-11-24T02:30 | 20 | window | 44 | 40 | 0 | 244901 | 6494 | 0.0277 | 3 | yes |
| 96 | undocked-pop00957-2026-11-25T02-30-29 | anthropic/claude-haiku-5.5 | 2026-11-25T02:30 | 20 | window | 52 | 47 | 0 | 226097 | 8154 | 0.0267 | 4 | yes |
| 97 | undocked-pop01209-2026-11-26T02-30-34 | anthropic/claude-haiku-5.5 | 2026-11-26T02:30 | 20 | window | 49 | 59 | 11 | 129539 | 6039 | 0.016 | 3 | no |
| 98 | undocked-pop00230-2026-11-27T02-30-34 | anthropic/claude-haiku-5.5 | 2026-11-27T02:30 | 20 | window | 37 | 41 | 5 | 191124 | 4874 | 0.0215 | 1 | no |
| 99 | undocked-pop00957-2026-11-28T02-30-29 | anthropic/claude-haiku-5.5 | 2026-11-28T02:30 | 20 | window | 49 | 59 | 12 | 142967 | 4739 | 0.0167 | 2 | no |
| 100 | undocked-pop01209-2026-11-29T02-30-33 | anthropic/claude-haiku-5.5 | 2026-11-29T02:30 | 20 | window | 33 | 42 | 10 | 141158 | 4678 | 0.0165 | 5 | no |
| 101 | undocked-pop01224-2026-11-30T02-30-22 | anthropic/claude-haiku-5.5 | 2026-11-30T02:30 | 20 | window | 49 | 52 | 7 | 169644 | 6174 | 0.0201 | 4 | no |
| 102 | undocked-pop00127-2026-12-01T02-30-25 | anthropic/claude-haiku-5.5 | 2026-12-01T02:30 | 20 | window | 77 | 70 | 0 | 213890 | 8684 | 0.0257 | 6 | yes |
| 103 | undocked-pop00151-2026-12-02T02-30-29 | anthropic/claude-haiku-5.5 | 2026-12-02T02:30 | 20 | window | 53 | 52 | 1 | 143074 | 6394 | 0.0175 | 2 | no |
| 104 | undocked-pop01224-2026-12-03T02-30-32 | anthropic/claude-haiku-5.5 | 2026-12-03T02:30 | 20 | window | 126 | 132 | 22 | 512680 | 16310 | 0.0594 | 15 | no |
| 105 | undocked-pop00127-2026-12-04T02-30-33 | anthropic/claude-haiku-5.5 | 2026-12-04T02:30 | 20 | window | 56 | 73 | 21 | 111674 | 7499 | 0.0149 | 8 | no |

**Totals by model (all sidecars on disk; estCostUsd is the formula the runner carried when the sidecar was written; today's (`undockedEpisode.js:265`) prices Haiku whatever the model):**

| Model | Sidecars | Tokens in (uncached) | Tokens out | Sum estCostUsd | Mean estCostUsd | Tool calls (logs) |
|---|---|---|---|---|---|---|
| deepseek/deepseek-chat | 70 | 22358613 | 202238 | 3.1871 | 0.0455 | 1698 |
| deepseek/deepseek-v4-flash-0731 | 1 | 50436 | 31734 | 0.0136 | 0.0136 | 64 |
| anthropic/claude-haiku-5.5 | 34 | 6705376 | 276498 | 0.8088 | 0.0238 | 2260 |
| **all** | 105 | 29114425 | 510470 | 4.0095 | 0.0382 | 4022 |


---

## agy review folded (2026-12-04, es)

`output/antigravity/2026-12-04-review-p125-undocked.md` — SOUND-WITH-CORRECTIONS, 7 findings, each checked at the line by es; all real.

| # | Finding | es check | Taken |
|---|---|---|---|
| C1 | C118 LifeHistory counts were C117+C118 | `LifeHistory_Log.jsonl`: aud C117 65 / C118 62; pilot C117 1 / C118 6 | §5 rows corrected |
| C2 | W2 interview model is not Llama 4 Maverick | `cron-desk-run.js:556-560`: a seat-file reporter's W2 sets `ownWake`; `citizenVoice.js:271-272,358`: the interviewed citizen is woken and voiced on `DEFAULT_MODEL` (`:120`, deepseek v4 flash), 340 tokens (`:210`). agy's mechanism wording ("Nia's interview") loose; conclusion holds | §3 W2 row reads deepseek-v4-flash, 340 |
| C3 | Rhea's gate also reads `undockedHistory` | `cron-rhea-gate.js:459-461`, `:135-137` | F10 widened: points missing from history blinds Rhea too |
| C4 | Celeste's Trends slice reads audience rows; Magnitude has non-engine readers | `buildTrendsSlice.js:168-175` read | §5 adds Trends; Magnitude readers noted with Q1 |
| C5 | Back-score reads 38 accounts, not 18 | `undockedEpisodeAdapter.js:1048-1063`; 38 distinct sessions in `staged/archive` (104 files) | F18 corrected |
| C6 | Q7 second clause, Q8, Q9 are not builder calls | `mediaRoomIntake.js:577-584` (F25 is a string miss); copy-truth; Magnitude unread | §8 trimmed to Q1–Q7 (Q7 length only) |
| C7 | Caching inferred, not wire-measured; denominators | read; agy's reading right | U1 reads "inferred from code + uncached token count" |

Review closed (one review, no re-review needed — corrections are factual, no design change).
