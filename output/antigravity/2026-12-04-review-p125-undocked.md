# agy adversarial review — UNDOCKED whole-show deep review (pipeline.125)

**Target:** `output/engine-sheet/2026-12-04-p125-review/review.md`
**Brief:** `docs/for-claude-review/2026-12-04-es-brief-agy-p125-undocked-review.md`
**Plan:** `docs/plans/2026-12-04-undocked-spends-its-budget.md`
**Date:** 2026-12-04
**Verdict:** **SOUND-WITH-CORRECTIONS**

The core architecture, cost bracket, board-switch mechanics, spend-knob constraints, and most `file:line` pointers hold up against code and disk. Seven corrections are needed before the review goes to the builder or drives implementation (three factual errors on disk/code, two missed readers/consumers, one over-counted back-score scope, and three builder questions that code or copy-truth already settles).

---

## Findings

### C1 — §5 doubles C118 LifeHistory counts by summing C117 + C118
- **Where:** `output/engine-sheet/2026-12-04-p125-review/review.md:190`, `:192`; `output/beats/LifeHistory_Log.jsonl`
- **Input:** `output/beats/LifeHistory_Log.jsonl` on disk contains rows for both C117 (`65` `Undocked-Audience`, `1` `ecl:kind:pilot`) and C118 (`62` `Undocked-Audience`, `6` `ecl:kind:pilot`).
- **What breaks:** The review reports `C118: 7 pilot lines` (`:190`) and `C118: 127 Undocked-Audience lines` (`:192`) — the unfiltered two-cycle sum (`1+6`, `65+62`). Any sizing or audience-reach claim built on "127 audience lines a Cycle" overstates C118 volume by 2×.

### C2 — §3 Nia W2 interview model cites dead config instead of the live woke branch
- **Where:** `review.md:114`; `scripts/citizenVoice.js:120`, `:210`, `:358`
- **Input:** Nia Rook has a seat file (`.claude/agents/nia-rook/SEAT.md`), so her W2 interview enters the `woke` branch of `citizenVoice.js:358`.
- **What breaks:** `review.md:114` lists `meta-llama/llama-4-maverick, maxTokens 420` (the dead `report` slot in `newsroom-wake-packages.json`). `citizenVoice.js:358` hard-codes `DEFAULT_MODEL` (`deepseek/deepseek-v4-flash-0731`, `:120`) and `WAKE_QUESTION_TOKENS` (`340`, `:210`). Pricing or swapping W2 off Llama 4 Maverick ($0.35/$1.00) targets a model Nia never calls.

### C3 — §4 / F10 misses Rhea's gate as a second consumer of `undockedHistory.js`
- **Where:** `review.md:179`, `:232`; `scripts/cron-rhea-gate.js:135-137`, `:459-461`, `:468-471`; `scripts/undockedHistory.js:37-46`
- **Input:** A Nia piece (`profile.id` matching `/^nia-rook-undocked/`) citing prior-night points enters Rhea's gate.
- **What breaks:** `review.md` describes `undockedHistory.js` only as Nia's tool. `cron-rhea-gate.js:459-461` calls `undockedHistory.verifiedHistoryClaims(...)` to inject `VERIFIED PRIOR UNDOCKED FEED` into Rhea's prompt. Because `undockedHistory.js:37-46` omits `PointsDelta`, Rhea's gate also cannot verify prior-night points claims and will flag or miss them until `undockedHistory.js` includes points.

### C4 — §5 misses Celeste's Trends slice and understates Magnitude readers
- **Where:** `review.md:188-203`; `scripts/buildTrendsSlice.js:168-175`; `scripts/undockedStandings.js:86`, `:104`, `:209`; `scripts/cron-saturday-run.js:1256`; `scripts/buildNiaSlice.js:224`, `:242`
- **Input:** `LifeHistory_Log.jsonl` `Undocked-Audience` rows (62 in C118); `Undocked_Feed` `Magnitude` values.
- **What breaks:**
  1. `buildTrendsSlice.js:168-175` reads `Undocked-Audience` rows (counting citizens, neighborhoods, and `watch`/`argue`/`lottery`/`wager` kinds) and feeds audience citizens into Celeste's Trends slice — a live downstream effect of a night missing from §5.
  2. `review.md:200` says Magnitude 1–5 is "read by nothing in the engine except `S.undockedFeedEntries.magnitude` …; Nia no longer sees it (`buildNiaSlice.js:32-33`)". True for the engine and Nia's normal record-backed path, but `undockedStandings.js:86,104,209` still computes `BestMagnitude`, `cron-saturday-run.js:1256` passes `best magnitude` to the Saturday auditor, and `buildNiaSlice.js:224,242` still attaches `Magnitude` on the no-record fallback angle and `undockedEvent`.

### C5 — F18 undercounts back-score account reads (18 claimed vs 38 actual)
- **Where:** `review.md:240`; `scripts/undockedEpisodeAdapter.js:1048-1063`; `output/spacemolt-show/staged/archive/`
- **Input:** Running `--rescore-points` with `recentDays = null` (no `--recent` flag) against the 104 archived nights on disk.
- **What breaks:** `review.md:240` says "34-cell tab write + 18 account reads". `readAccounts(nights, null)` (`:1048-1063`) iterates every distinct archived session on disk: **38** sessions (`16` with `basis: 'progress'`, `22` pre-progress; `18` is only the count of pilots in `logs/undocked-run.log*`). At 4 s per account (`:1060`), a full back-score makes 38 game-API account reads (~152 s), not 18.

### C6 — §8 sends three questions to the builder that code, copy-truth, or dead wiring already settle
- **Where:** `review.md:306-308`; `phase07-evening-media/mediaRoomIntake.js:577-584`; `scripts/undockedMissionBrief.js:61`; `.claude/agents/nia-rook/SEAT.md:6`
- **Input:** Presenting all nine questions in §8 to the builder as open design calls.
- **What breaks:**
  1. **Q9 (`review.md:308`) is already answered by code:** `mediaRoomIntake.js:577-584` explicitly translates `desk === 'undocked'` to `'an UNDOCKED show segment'` (which Nia's daily pieces already get, `review.md:199`). Printing `'a Bay Tribune undocked-digest desk piece'` is a string-match bug (`desk === 'undocked'` misses `'undocked-digest'`), which the review itself classifies as fault **F25** (`:247`). Fix it; do not ask the builder whether to keep a raw hyphenated desk key in citizen life records.
  2. **Q7 second clause (`review.md:306`)** ("should the show say 'about two nights' for a pilot's run if they fly more?") is a copy-truth bug, not a design question. If a chosen mix flies 4.7–7 nights per cast member, leaving "about two nights" in `undockedMissionBrief.js:61` and `SEAT.md:6` states a falsehood to the pilot and Nia. Keep only the night-length choice.
  3. **Q8 (`review.md:307`)** ("Should a big night look big?" via Magnitude 1–5) omits that Magnitude is unwired in the engine and absent from Nia's normal path (`review.md:200`). Asking the builder to tune an unread score without noting it has no sim/editorial effect misframes the choice — either propose retiring or wiring Magnitude alongside Q1, or drop Q8.

### C7 — §3 U1 caching is strongly inferred (not wire-measured), and U1/§7 call denominators differ slightly
- **Where:** `review.md:87`, `:91`, `:258`; `commander/src/commander.ts:146-160`, `:325-327`, `:487`; `pi-ai/dist/providers/openai-completions.js:107-110`, `:391-418`; `commander/src/loop.ts:378`
- **Input:** Sidecar `tokensIn` vs `prompt.md` size and logged `tool_call` / `tool_error` counts across the 34 Haiku nights.
- **What breaks:**
  1. That `prompt.md` (132,795 chars on disk now vs 133,130 cited) rides every call is **proven** from code (`commander.ts:325-327`, `:146-160`, `:487`). That it is **cached** is **strongly inferred**, not wire-measured: `openai-completions.js:391-418` sets `cache_control: { type: "ephemeral" }` for `openrouter` + `anthropic/*`, `:107-110` subtracts `cached_tokens`, and uncached `input` averages ~3.25k tokens/call vs ~33.2k tokens for `prompt.md`. State "inferred from code + uncached token count" rather than "proven".
  2. `review.md:87` computes `2,967` tokens/call by dividing pre-last-`turn_end` `tokensIn` (`6,705,376`) by all `2,260` `tool_call` events (including the 198 post-`turn_end` calls); `§7:258` uses the consistent pre-last-`turn_end` denominator (`2,062` → `3,252`). Both denominators exclude `tool_error` calls (`102` across the 34 nights; including them gives `2,153` recorded / `2,362` total calls, shifting the floor marginally).

---

## Attack-by-Attack Verification Summary

| # | Attack | Result | Verified details |
|---|---|---|---|
| 1 | **Cost (§3 U1–U3, 11.8¢ ceiling, floor math)** | **Holds with C2, C7** | Exact 30 Haiku 5.5 flights ran `2026-11-02 → 2026-12-01` (sidecar sum `$0.6935`, `1,934` sidecar tool calls). `$3.53` in `docs/plans/2026-12-03-model-map.md:39` covers all Haiku 5.5 OpenRouter callers for those 30 days, so `$3.53 / 30 = 11.8¢` is a valid upper bound on the **30-day mean** per 20-min night (not a per-night max; busy-night 3.9× variance noted at `:258`). Client genuinely drops `cacheRead`: `openai-completions.js:107-115` subtracts `cached_tokens` from `prompt_tokens` into `usage.cacheRead`, and `loop.ts:378` passes only `usage.input` and `usage.output` to `trackTokens`. Floor arithmetic (`3,252 in / 134 out` → `$0.000392/call` × `66.5` = `2.61¢/night` = `0.130¢/min`; Mix A–D rows) is arithmetically right. Nia write (`$0.0027`), contract score (`$0.0007`), and Rhea gate (`$0.0147`) match disk artifacts; W2 model is wrong (**C2**). |
| 2 | **Board switch (§4, F15–F20)** | **Holds with C3, C5** | Full repo grep (`phase* utilities scripts lib dashboard`) found no missed engine or sheet writer of `PointsDelta`/`Undocked_Standings`/`$LEADER`/`CyclesLed`; missed Rhea's read of `undockedHistory.js` (**C3**). Five-way tie at 30 (Kimball-Ostrow, Taz, P Slayer, Okonkwo, Okafor; Okafor leads on `18` credits, others `0`) is verified directly from `logs/undocked-run.log*` and `output/spacemolt-show/standings.json`. **F17** verified: `undockedEpisodeAdapter.js:918-919` preserves `basis === 'progress'` nights during `--rescore-points`, so flipping `:399-400` alone produces a mixed board. **F18** undercounts `readAccounts(null)` (**C5**). |
| 3 | **What the sim absorbs (§5)** | **Holds with C1, C4** | `scripts/casinoLedger.js` is test-only (verified by grep). `Casino_Ledger.jsonl` has 133 undocked rows, 15 open from C118 (`9 credits_sign`, `3 night_winner`, `3 mishap`, `0 points_ou`), and `0` of the 10 C118 `ecl:kind:wager` citizens placed a C118 bet. `C118` LifeHistory counts are doubled (**C1**); Celeste's Trends slice and Magnitude's non-engine readers were missed (**C4**). |
| 4 | **Spend knobs (§7, locks, F23, cast)** | **Holds** | Both `.orchestrator.lock` (`cron-undocked-run.js:365-369`) and `.runner.lock` (`undockedEpisode.js:195-200`) are single global PID locks, so flights are sequential-only as coded. **F23** is real: `cron-undocked-run.js:347-348` reads `cycle` once before the flight and pushes `TargetCycle = cycle + 1` at `:429` (`undockedShowGate.js:304`), so a Cycle fire landing mid-run leaves pushed rows orphaned from `S.undockedFeedEntries`. Bigger cast (`UNDOCKED_CAST_N = 3`, `casinoLedgerEngine.js:68`) is hardcoded in Apps Script engine substrate (`:750`, `:768`); `night_winner` odds follow `upcoming.length` (`:1251`). |
| 5 | **Builder questions (§8)** | **Needs trim (C6)** | Q1–Q6 and Q7 (length only) are genuine builder calls. Q9 is already answered by `mediaRoomIntake.js:577-584` (bug F25), Q7's "about two nights" clause is a copy-truth fix, and Q8 asks to tune an unwired score (**C6**). |
| 6 | **Spot-checked `file:line` pointers** | **Holds except C1–C6** | Verified accurate: `casinoLedgerEngine.js:621-659`, `:705-787`, `:1236-1252`; `undockedMissionBrief.js:49`, `:54`, `:61`, `:63`, `:67`; `undockedShowContract.js:63-76`; `undockedShowGate.js:279-315`; `cron-desk-run.js:3169-3184`; `DEPLOY_HISTORY.md:22` (stage 99 `points_ou` C119). |
