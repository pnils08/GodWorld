# Adversarial Review: `infrastructure.21` Task 2 (W2 Citizen Model Design) + Task 3 (Spend by Key)

**Verdict:** REWORK
**Plan reviewed:** `docs/plans/2026-12-03-model-map.md` (§Citizen group `:81-95`, §Task 2 design `:160-186`, §Task 3 design `:187-199`)
**Brief:** `docs/for-claude-review/2026-12-04-rb-brief-agy-w2-citizen-model-design.md`
**Scope:** Read-only design-against-code audit (nothing built yet). No source files edited.

---

## Blockers

### B1 — D4 + D1: `openRouterToolLoop` / `callOpenRouterRaw` has no wall-clock deadline across turns and drops `citizenVoice.generate`'s 429/5xx busy-retry loop
- **Severity:** blocker
- **Evidence:**
  - `docs/plans/2026-12-03-model-map.md:168, 171` (D1, D4) moves `citizen-wake.js:151-184` (`voiceOnce` / `generateVoice`) into `lib/citizenVoiceCall.js` `speak()` and promises: "`deadlineMs` sets one signal; each request gets what is left of it; past it no fallback starts. The door's 90 s (`canvassDoors.js:30`) covers primary, reasoning retry and second model together."
  - `scripts/cron-desk-writer.js:737-768` (`callOpenRouterRaw`) uses Node `https.request` with `req.setTimeout(timeoutMs, ...)` (an idle socket timer, not an `AbortSignal`), and performs **zero** HTTP 429/5xx retries.
  - `scripts/cron-desk-writer.js:1237-1244` (`openRouterToolLoop`) loops `for (let turn = 0; turn < maxCalls + 2; turn++)` and passes `{ timeoutMs: opts.timeoutMs }` **per HTTP turn** (`:1244`), with up to 5 turns when `MAX_CALLS = 3` (`lib/citizenMemoryTool.js:18`), plus uncancelled `await opts.exec(...)` Supermemory searches (`lib/citizenPage.js:43` `READ_LIMITS.budgetMs = 30000` each).
  - `scripts/citizen-wake.js:160-164, 178-183` runs up to 2 `openRouterToolLoop` calls per model (initial + `MANDATORY_REASONING` retry) and sleeps an unconditional `setTimeout(res, 5000)` (`:181`) before `second`.
  - `scripts/citizenVoice.js:186-208` (`generate`) currently implements `BUSY_WAITS_MS = [5000, 15000]` for 429/5xx and unreadable 5xx bodies under one shared `AbortSignal.timeout(timeoutMs)` (guarded by `scripts/citizenVoice.generate.test.js:16-53`).
- **Concrete failure scenario:**
  - **Input (slow door):** `canvassDoors.js:141` invokes `voiceOne(..., { timeoutMs: 90000 })` (`DOOR_TIMEOUT_MS`) for a resident whose POPID hashes to a mandatory-reasoning model (`z-ai/glm-5.3-flash`, `thinkingmachines/inkling-2-small`, or `minimax/minimax-m3.1-flash`) that calls `search_my_memory` 3 times.
  - **Wrong output:** Without `AbortSignal` / `deadlineAt` inside `openRouterToolLoop` and `callOpenRouterRaw`, passing `remainingMs` at loop entry still grants each of the 4–5 tool-loop turns and Supermemory reads a full socket window; and if `first` fails at `t = 87 s`, `citizen-wake.js:181`'s 5 s sleep pushes past 90 s before `second` even starts. If `canvassDoors.js:140` `DOOR_DEADLINE_MS` (150 s) wins `Promise.race`, the orphaned loop keeps hitting OpenRouter/Supermemory in the background.
  - **Input (provider flap):** An upstream provider returns HTTP 429 or 503 on `first` (the `2026-11-22` failure mode cited at `citizenVoice.js:185` that lost 4/4 interviews).
  - **Wrong output:** `callOpenRouterRaw` rejects on the first 429/503 instead of retrying `first` (`[5s, 15s]`), burning straight to `second` — and if `second` also hits a transient 429/503, the interview fails with zero busy retries.

### B2 — D8: `citizen-exchange.js` `formatInterview` uses synthetic `s.id = '_journalist'`, breaking `modelsFor` and `search_my_memory`
- **Severity:** blocker
- **Evidence:**
  - `docs/plans/2026-12-03-model-map.md:175` (D8) specifies: "each turn on the speaker's own model (`modelsFor(s.id)`), reasoning room on mandatory families, second model on a failure; the memory search on, bound to the speaker".
  - `scripts/citizen-exchange.js:329-332` (`formatInterview`, the #2 automatic fallback in the daily trigger router at `:454`) builds:
    `{ id: '_journalist', name: jName, system: jSystem, frame: jFrame, opener: '(Open the interview with your first question.)' }`
  - `lib/citizenModel.js:26` hashes `String(popId).toUpperCase() + '|' + model` without validating `POPID`.
  - `lib/citizenPage.js:55, 60-63` (`pageTagFor`) enforces `POPID_RE = /^POP-\d+$/i` and throws `Error('citizenPage: invalid POPID "_journalist"')`; `lib/citizenMemoryTool.js:46` catches it and returns `'Your memory is unavailable right now.'`.
- **Concrete failure scenario:**
  - **Input:** Daily `citizen-exchange.js` runs `formatInterview` (automatic whenever no ripple pair is open and an edition is ≤2 cycles old, `:449-454`).
  - **Wrong output:** On turns 1 and 3 (`s.id === '_journalist'`), D8 routes a Bay Tribune journalist through `modelsFor('_journalist')` (assigning a random citizen-pool model from a synthetic string hash, violating the builder's rule at `model-map.md:83` that reporters on the job wake on their seat model) AND exposes `search_my_memory` bound to `'_journalist'`. Every time the journalist tries to search memory, `pageTagFor('_journalist')` throws and returns `'Your memory is unavailable right now.'`, wasting tool turns and tokens.
  - **Note on `formatDebate`:** Official speakers in `formatDebate` (`citizen-exchange.js:369-370`) ARE real `POP-XXXXX` citizens in `pool`, so `modelsFor(s.id)` works there, though `formatInterview`'s `_journalist` must keep a reporter/default model and `memory: false` (and `citizen-exchange.js:19` already forbids writing journalist turns to any page).

### B3 — D11: `Reflection_Intake` has a strict 11-column positional schema (`A–K`) with no metadata or `model` column
- **Severity:** blocker
- **Evidence:**
  - `docs/plans/2026-12-03-model-map.md:178` (D11) requires: "The model rides every record: the interview's page doc and Reflection_Intake row (`recordSaid` metadata), the exchange's page docs, the batch's result line and `[tokens]` line".
  - `schemas/SCHEMA_HEADERS.md:1288-1305` defines `Reflection_Intake` with 11 columns (`A` Timestamp .. `K` Resolves; `I–K` unnamed headers).
  - `utilities/compressLifeHistory.js:128-133` documents positional columns `A–K` (`1–11`), and `scripts/citizenVoice.js:475-478` (`recordSaid`) + `scripts/citizen-wake.js:598-601` + `scripts/citizen-exchange.js:211-214` all call `sheets.appendRows('Reflection_Intake', [[ ...11 positional values... ]])` — `citizen-wake.js` does **not** put `lastVoiceModel` on `Reflection_Intake` (only on `page.appendReflection_` `extra` at `citizen-wake.js:546`).
  - `scripts/canvassDoors.js:145, 177` drops `r.model` before calling `v.recordSaid(...)` on `CANVASS` commit.
  - **Wiring card (`Reflection_Intake`, attached below):** confirms all engine readers/writers (`compressLifeHistory_`, `readPendingReflections_`, `updateCivicApprovalRatings_`) and all 6 script writers share the `A–K` positional schema; `Daypart` (col `D`) is matched literally by `canvassDoors.js:172` (`=== 'CANVASS'`) and `lib/jobStatementRows.js:185`.
- **Concrete failure scenario:**
  - **Input:** `recordSaid` runs on a live interview or door-knock and attempts to persist `model` onto the `Reflection_Intake` row without changing sheet columns.
  - **Wrong output:** There is no metadata field on `Reflection_Intake`. Appending a 12th column `L` changes the sheet's columns (unmapped in `SCHEMA_HEADERS.md` / `SHEETS_MANIFEST.md`); folding `model` into col `D` (`Daypart`) breaks `canvassDoors.js:172` deduplication (`CANVASS` rows re-written on reruns); folding into col `F` (`ReflectionExcerpt`) pollutes citizen prose stored in `LifeHistory`/logs. Also, without updating `canvassDoors.js:145, 177`, `CANVASS` page docs drop `model` too.

### B4 — D12: `mags-discord-bot.js` shares one module-load `claude` client across Mags (W8) and Vinnie (W2), lacks mandatory-reasoning config and fallback for `z-ai/glm-5.3-flash`, and hardcodes `BOT_MODEL` in the empty-final retry
- **Severity:** blocker
- **Evidence:**
  - `scripts/mags-discord-bot.js:115-117, 788`: `const claude` is constructed **once at module load** (`BOT_PROVIDER === 'anthropic'` -> Anthropic direct, else `OPENROUTER_API_KEY` + `baseURL: 'https://openrouter.ai/api'`).
  - `scripts/mags-discord-bot.js:123-128` (`requestShapeFor`): returns `{ thinking: null, forcedTool: false }` for every model other than `sonnet-5.5` or `haiku`.
  - `scripts/mags-discord-bot.js:573-578, 621-623`: uses `BOT_MODEL` and `requestShapeFor(BOT_MODEL)` in **both** the tool loop (`:573-574`) and the `again` retry (`:621-623`), with `MAX_RESPONSE_TOKENS = 1000` (`:94`) and no fallback to `modelsFor(popId)[1]`.
  - `lib/citizenModel.js` hash verified locally: `POP-00001` (Vinnie Keane) -> `['z-ai/glm-5.3-flash', 'tencent/hy4-flash']`. `lib/citizenMemoryTool.js:90-91` records `z-ai/glm-5.3-flash` as a **mandatory-reasoning** family.
- **Concrete failure scenario:**
  - **Input 1 (`BOT_PROVIDER=anthropic` + D12):** Builder moves Mags to Anthropic direct (`$100/month` credit, `model-map.md:21, 196`) while Vinnie uses `z-ai/glm-5.3-flash`.
  - **Wrong output 1:** `claude.messages.create({ model: 'z-ai/glm-5.3-flash' })` sends an OpenRouter model slug to `api.anthropic.com` and fails every message in `#vinnie`.
  - **Input 2 (`BOT_PROVIDER=openrouter` + Task 3):** Mags uses `OPENROUTER_KEY_W8` on the singleton `claude` client; Vinnie speaks in his channel (`W2`).
  - **Wrong output 2:** Vinnie's Discord traffic bills to Mags's `W8` key instead of `W2`.
  - **Input 3 (`z-ai/glm-5.3-flash` in `mags-discord-bot.js`):** Vinnie replies with `max_tokens: 1000`, `thinking: null`, and `tool_choice: { type: 'none' }` on round 3 (`:577`), or hits `:619` (`again` retry).
  - **Wrong output 3:** Reasoning tokens consume the 1000-token cap (the exact failure mode `:616` warns about — "only thinking / progress blocks" -> empty `text`), or `again` (`:621`) falls back to `BOT_MODEL` (Sonnet 5.5) if missed; and if `glm-5.3-flash` errors or rejects `tool_choice: { type: 'none' }`, `mags-discord-bot.js` has no fallback to `tencent/hy4-flash` (`modelsFor(popId)[1]`), replying `"my thoughts got tangled"` (`:917`).

### B5 — Task 3: `undockedEpisode.js`, `orBatch.js`, module-load SDK clients, `openRouterToolLoop` class spread, and `dashboard/costRoutes.js` `/activity` break key-split attribution
- **Severity:** blocker
- **Evidence:**
  - `scripts/undockedEpisode.js:70-81, 91, 210`: does **not** `require('lib/env')`; `loadKey()` manually scans `/root/.config/godworld/.env` and `.env` for literal `OPENROUTER_API_KEY=` and spawns `output/kimi/spacemolt-phase0/commander` with `env: { ...process.env, OPENROUTER_API_KEY: loadKey() }`. (`undockedEpisode.js` contains no `openrouter.ai` literal, so `grep -rn "openrouter.ai" scripts lib dashboard` misses it completely.)
  - `scripts/orBatch.js:37-41, 52, 100-120`: `apiKey()` hardcodes `process.env.OPENROUTER_API_KEY` with no `cls` parameter; `cron-civic-run.js:2520, 2599` (W5) submits and polls OpenRouter batches through it.
  - `scripts/mags-discord-bot.js:117` and `scripts/runEngineAgent.js:273`: construct `new Anthropic({ apiKey: process.env.OPENROUTER_API_KEY, baseURL: 'https://openrouter.ai/api' })` at **module load** (before per-call class routing can swap keys).
  - `docs/plans/2026-12-03-model-map.md:194` (T2) claims "`openRouterToolLoop` serves W1/W3/W4". In code, `openRouterToolLoop` / `callOpenRouterRaw` (`scripts/cron-desk-writer.js:737, 1221, 1284, 1310`) actually serves **6+** classes: W1 (`citizen-wake.js:155`), W2 (`lib/citizenVoiceCall.js`), W3 (`cron-desk-run.js:1771`), W4 (`cron-desk-writer.js:1798, 1310`), W5 (`cron-civic-run.js:4203, 4353`), W6 (`workerAsk.js:78`), W8 (`cron-civic-run.js:1896`, `cityFeedWriter.js:267, 273`), and W9 (`cron-desk-run.js:2826`, `gridiron.js:273`).
  - `dashboard/costRoutes.js:150`: `buildCostBody` fetches only `${OR}/activity` and `${OR}/credits` (whereas `model-map.md:189` notes `/activity` does not group by key unless filtered per key hash or paired with `/keys`).
- **Concrete failure scenario:**
  - **Input:** Builder provisions `OPENROUTER_KEY_W1`..`OPENROUTER_KEY_W9` and lands Task 3 as specified in T1–T4.
  - **Wrong output:** (a) Every UNDOCKED episode (`undockedEpisode.js`, W9) still reads `OPENROUTER_API_KEY=` from disk and bills to the untagged default key; (b) every W5 civic batch job (`orBatch.js` from `cron-civic-run.js`) bills to the default key (and if `submitBatch` and `getBatch` ever use mismatched keys, `getBatch` cannot read the batch); (c) `mags-discord-bot.js` bills Vinnie (W2) to W8; (d) `openRouterToolLoop` calls from `cron-civic-run.js`, `workerAsk.js`, `cityFeedWriter.js`, `gridiron.js`, `cron-desk-run.js:2826`, and `scoreDraft` (`cron-desk-writer.js:1310`) land on the default key if only W1/W3/W4 pass `cls`; and (e) `dashboard/costRoutes.js` still has no key-grouped data to render T4's "cost page then groups by key".

---

## Fixes Required

### F1 — D1: Lazily requiring `scripts/cron-desk-writer.js` executes top-level `process.argv` parsing and sync file I/O in-process (`canvassDoors.js`)
- **Severity:** fix
- **Evidence:**
  - `scripts/cron-desk-writer.js:57-65, 183-263, 295-340` runs at `require()` time: reads `process.argv` (`--desk`, `--persona`, `--provider`, `--model`, `--dry-run`, `--packet-only`, `--seat-file`, `--artifact-tag`), synchronously reads `scripts/desk-model-map.json` (`:185`), synchronously runs `fs.readFileSync(SEAT_FILE_PATH)` if `--seat-file` is in parent `process.argv` (`:260`), and validates `normalizeArtifactTag` (`:328`).
  - `scripts/cron-desk-writer.js:738`: `if (claudeDirect(payloadObj.model)) return callAnthropicDirect(payloadObj, opts);` redirects any `anthropic/*` model to `ANTHROPIC_API_KEY` whenever `GODWORLD_CLAUDE_DIRECT=1` is set in the environment.
  - `scripts/cron-desk-writer.js:1227`: `const toolset = opts.toolset || ...` falls back to `OPENROUTER_TOOLS` (newsroom tools) if `opts.toolset` is omitted.
- **Concrete failure scenario:**
  - **Input:** `canvassDoors.js` requires `citizenVoice.js` -> `lib/citizenVoiceCall.js` -> `scripts/cron-desk-writer.js` inside a parent process whose `argv` contains `--seat-file=...` or malformed `--artifact-tag`, or with `GODWORLD_CLAUDE_DIRECT=1` in env and an `anthropic/*` citizen model.
  - **Wrong output:** `require('./cron-desk-writer')` throws at load on parent `--seat-file` / `--artifact-tag`, or `callOpenRouterRaw` bypasses OpenRouter (`W2` key) onto `ANTHROPIC_API_KEY`. Extract `callOpenRouterRaw` + `openRouterToolLoop` into `lib/` instead of requiring a CLI script.

### F2 — D1: `speak()` omits `citizen-wake.js`'s `DRY && CITIZEN_VOICE_MODEL` override, stdout-safe logging, and `citizenVoice.js` / `citizen-exchange.js` token & `lastCall` accounting
- **Severity:** fix
- **Evidence:**
  - `scripts/citizen-wake.js:149`: `voiceModelsFor(popId)` uses module-level `DRY && process.env.CITIZEN_VOICE_MODEL` to force `[override, override]` on trial dry runs. `D1`'s `speak({ popId, system, user | messages, ... })` signature has no `models` / `model` parameter.
  - `scripts/citizen-wake.js:168, 180` logs via `logLine(...)` (file + stdout), whereas `scripts/citizenVoice.js:206, 214, 518-519, 569` prints logs to `console.error` (stderr) so stdout remains pure JSON for `cron-desk-run.js:406, 2403`.
  - `scripts/citizenVoice.js:171-172, 210-215, 518, 569` maintains `usageTotals` and `lastCall` (`--json` envelope); `scripts/citizen-exchange.js:82, 91-94, 466` maintains `usageTotals`.
- **Concrete failure scenario:**
  - **Input:** `node scripts/citizen-wake.js --dry-run` with `CITIZEN_VOICE_MODEL=...`, or `citizenVoice.js --pop=... --ask=... --json`, or `lib/citizenVoiceCall.js` logging via `console.log`.
  - **Wrong output:** `speak()` ignores `CITIZEN_VOICE_MODEL` (runs the POPID's hash instead of the trial candidate); `citizenVoice --json` emits `usage: null`; `console.log` inside `speak` breaks `parseBatchResults` (`cron-desk-run.js:406`) or `jsonStart` (`cron-desk-run.js:2403`).

### F3 — D3: `angleCapHit` (`cron-desk-run.js:1564`) still checks `completion >= maxTokens`, conflicting with D3's rule
- **Severity:** fix
- **Evidence:**
  - `docs/plans/2026-12-03-model-map.md:170` (D3): "A reply that stops at the cap is read off `finish_reason`, never off `completion_tokens` (they count the reasoning) — `citizenVoice.js:215` `lastCall`".
  - `scripts/cron-desk-run.js:1564-1567` (`angleCapHit`): `return usage.finish === 'length' || (usage.maxTokens > 0 && usage.completion >= usage.maxTokens);`.
- **Concrete failure scenario:**
  - **Input:** Any `citizenVoice --json` call (`REPORTER_WAKE` or citizen `--json`) returns `completion_tokens = 900` (e.g., 650 reasoning + 250 text) with `maxTokens = 800` (reply cap) and `finish = 'stop'`.
  - **Wrong output:** `angleCapHit` flags `CAP HIT` even though `finish_reason === 'stop'` and the reply was not truncated.

### F4 — D5/D6/D10: `citizenVoice.js:146` `MODEL` is always truthy (`DEFAULT_MODEL`), and non-`ownWake` non-`evidenceBound` calls (`!PACKET_ACTIVE` / standalone CLI) are unspecified
- **Severity:** fix
- **Evidence:**
  - `scripts/citizenVoice.js:145-146`: `const DEFAULT_MODEL = 'deepseek/deepseek-v4-flash-0731'; const MODEL = arg('model', DEFAULT_MODEL);`.
  - `scripts/citizenVoice.js:510` (`runBatch`): `model: entry.model || MODEL`.
  - `scripts/citizenVoice.js:559-563` (standalone `--pop --ask` without `--evidence-bound`).
  - `scripts/cron-desk-run.js:569, 575` (`!PACKET_ACTIVE` asks have no `evidenceBound` and no `ownWake`).
- **Concrete failure scenario:**
  - **Input:** D9 stops passing `entry.model` from `cron-desk-run.js:574`, or someone runs `node scripts/citizenVoice.js --pop=POP-00123 --ask="..."` without `--model` or `--evidence-bound`.
  - **Wrong output:** `MODEL` still evaluates to `'deepseek/deepseek-v4-flash-0731'` (not `null`), so `entry.model || MODEL` / standalone `voiceOne` silently keeps calling `0731` unless `citizenVoice.js` distinguishes `arg('model', null)` (explicit CLI override / `REPORTER_WAKE` per D10) from citizen-pool routing.

### F5 — D9: `newsroomWakePackages.js` validator + `routeFor` and 19 test assertions still require `models.report`
- **Severity:** fix
- **Evidence:**
  - `scripts/newsroomWakePackages.js:7, 41-46, 126-130`: `WAKE_STAGES = Object.freeze(['angle', 'report', 'write'])`; `validatePackage` loops `WAKE_STAGES` requiring `models.report` (`:41-46`); `routeFor` checks `WAKE_STAGES.includes(stage)` (`:127`).
  - `scripts/newsroomWakePackages.test.js` has **15** assertions reading `routeFor(..., 'report').model` (`:52, 82, 99, 129, 143, 156, 172, 239, 276, 303, 318, 339, 356, 386, 399`).
  - `scripts/cronDeskFanoutHandoff.test.js` has **4** assertions reading `stageRoute(..., 'report').model` (`:189, 206, 220, 243`).
  - Checked `dashboard/costRoutes.js:64-68`, `scripts/cityFeedWriter.js:280`, `scripts/cron-rhea-gate.js:361, 434`, `scripts/newsroom-fanout.js:245, 277`, `scripts/testReporterDay.sh:44, 53`, `.claude/agents/`: none read `models.report` (`cron-desk-run.js:574` is the only live reader).
- **Concrete failure scenario:**
  - **Input:** `models.report` is removed from `scripts/newsroom-wake-packages.json` without splitting `MODEL_STAGES = ['angle', 'write']` from `WAKE_STAGES` (needed by `cron-desk-run.js:3052` `seatSitsOut(..., 'report')`).
  - **Wrong output:** `loadPackages()` throws `invalid wake package ...: models.report requires an explicit OpenRouter model`, halting `cron-desk-run.js`, `newsroom-fanout.js`, `cron-rhea-gate.js`, and `cron-desk-writer.js:1350, 1408`.

### F6 — Proof design gaps (`docs/plans/2026-12-03-model-map.md:183`)
- **Severity:** fix
- **Evidence & missing coverage:**
  1. **`nowrite.js` blocks Vinnie's dry conversation:** `scripts/guard/nowrite.js:68` allows `POST /api/v1/chat/completions` on `openrouter.ai`, **not** `POST /api/v1/messages` (used by `mags-discord-bot.js:117`). Running Vinnie's dry test under `nowrite.js` will fail with `EACCES` unless `nowrite.js` or a standalone dry harness is used; and `mags-discord-bot.js` has no `--dry-run` flag today.
  2. **`citizenVoice.js --dry-run` does not call models, and `testReporterDay.sh` (`record: false`) skips `recordSaid`:** `citizenVoice.js:372-376` exits before calling the LLM when `dry` is true, so Tanya's C118 asks must run via test shell (`record: false`) with synthetic POPID swaps to hit all 6 pool models — and because `record: false`, D11's `recordSaid` write path (page doc `model` metadata) is **never exercised** by any Proof run.
  3. **Exchange proof misses `interview` and `debate`:** "a two-person exchange `--dry-run`" only runs `conversation`, leaving `formatInterview` (`_journalist`, B2) and `formatDebate` (3 speakers) untested.
  4. **Door timeout proof needs a slow-primary test, not just an immediate throw:** A forced immediate error on `first` only tests fallback wiring; to prove the 90 s limit (`canvassDoors.js:30`), Proof must simulate a slow `first` (e.g., 75 s or timeout) on a reasoning-mandatory model across 3 parallel doors (`canvassDoors.js:135`) so `second` does not exceed 90 s.

---

## Notes & Plan Fact-Check Corrections

### N1 — Plan claims that do not match the code
- **Stale line citation (`docs/plans/2026-12-03-model-map.md:70, 88, 146`):** Cites `citizenVoice.js:358` for hard-coded DeepSeek `0731`. `:358` is `const system = woke ? woke.system : ...`; the hard-coded `DEFAULT_MODEL` call is at `citizenVoice.js:383` (and `DEFAULT_MODEL` is `:145`). (Line 164 cites `:383` accurately.)
- **Stale `AUTO_MODEL` note (`model-map.md:95`):** Claims `cron-work-wake.js` `AUTO_MODEL` runs DeepSeek `0731`; Task 4 already moved `cron-work-wake.js:260` to `deepseek/deepseek-v4.1-flash-1017` (`:148`).
- **Inaccurate exchange turn length (`model-map.md:175`, D8):** Claims "Turn length 260 kept". `260` is only the unused fallback default at `citizen-exchange.js:87` (`maxTokens || 260`); every caller passes `200` (`:276` conversation, `:417` debate) or `220` (`:333` interview).
- **Citizen wake cron count (`model-map.md:87` vs `citizen-wake.js:94`):** Table lists 3 daily runs (`07:30, 12:30, 21:30`), whereas `citizen-wake.js:94` documents 5 distinct dayparts (`7:30/12:30/15:30/19:30/21:30`).
- **Call-site count & unplaced callers (`model-map.md:195`, T3):** Claims "25 across `scripts/`, `lib/`". Actual `grep -rn "openrouter.ai" scripts lib dashboard`:
  - **29** outbound OpenRouter API call sites in `scripts/` + `lib/` (**22** `fetch`/`https.request`/`postJson` + **7** Anthropic-SDK `baseURL: 'https://openrouter.ai/api'` clients; **27** excluding `_probe_voice_openrouter.js:26` and `_probe_classifier.js:90`):
    - `scripts/cron-saturday-run.js:1065` (`fetch`), `:1097` (Anthropic SDK)
    - `scripts/rheaTwoPass.js:347` (Anthropic SDK)
    - `scripts/cron-civic-gate.js:148` (`https.request`)
    - `scripts/mags-discord-bot.js:117` (Anthropic SDK, module load)
    - `scripts/cron-work-wake.js:443` (`fetch`)
    - `scripts/modelFitRun.js:110` (`postJson`)
    - `scripts/buildNeighborhoodTexture.js:277` (`fetch`)
    - `scripts/moltbook-heartbeat.js:335` (`https.request`)
    - `scripts/cron-civic-run.js:945` (`https.request`)
    - `scripts/civisJournal.js:339` (`fetch`), `:366` (Anthropic SDK)
    - `scripts/cron-civic-eval.js:121` (`https.request`)
    - `scripts/citizenVoice.js:193` (`fetch`)
    - `scripts/citizen-exchange.js:84` (`fetch`)
    - `scripts/discord-reflection.js:248` (Anthropic SDK)
    - `scripts/runEngineAgent.js:273` (Anthropic SDK, module load)
    - `scripts/cron-desk-writer.js:745` (`https.request`)
    - `scripts/photoQA.js:72` (Anthropic SDK)
    - `scripts/draftContentRows.js:333` (`fetch`)
    - `scripts/orBatch.js:52` (`https.request`)
    - `scripts/cron-rhea-gate.js:276` (`https.request`)
    - `lib/reflectionClassifier.js:154, 199, 288, 370` (4 `fetch` sites)
    - `lib/personaProvider.js:320` (`fetch`)
    - `scripts/_probe_voice_openrouter.js:26`, `scripts/_probe_classifier.js:90` (2 probe `fetch` sites)
  - Plus **1** hidden external-binary wrapper (`scripts/undockedEpisode.js:70-81, 210` -> `commander`), **1** guard (`scripts/guard/nowrite.js:68`), and **1** dashboard mgmt/models reader (`dashboard/costRoutes.js:12`, using `OPENROUTER_MGMT_KEY`).
  - **Callers W1–W9 cannot cleanly place (or split across classes):** `scripts/modelFitRun.js`, `scripts/cron-civic-eval.js`, `_probe_*`, `orBatch.js` CLI (eval/test/manual tools -> T4 test key if wired); `scripts/runEngineAgent.js` (W9 engine agents vs pre-approved `engine-wiring` review calls); `scripts/cron-civic-run.js` (W5 wakes/batches + W8 Mara directive); `scripts/cron-saturday-run.js` (W7 audit/world/voice reads + W8 narrator); `scripts/mags-discord-bot.js` (W8 Mags + W2 Vinnie); `scripts/citizenVoice.js` (W2 citizens + W3 4-seat `REPORTER_WAKE`); `scripts/gridiron.js` (W9 30-min feed + W3/W6 `ask_worker` `GRIDIRON` asks); `lib/personaProvider.js:320` (after-talk summarizer placed in W7).

### N2 — Verified clean seams (`openRouterToolLoop` `opts.messages`, exchange memory isolation, `evidenceGuard` vs D5/D6)
- `openRouterToolLoop` (`cron-desk-writer.js:1228`): adding `opts.messages` (shallow-copied so `:1253, 1266, 1273-1274` never mutate caller arrays) will not break any existing caller.
- Exchange memory isolation (`citizen-exchange.js:149-163`): `transcript` stores only final spoken `r.text`, and `messages` is rebuilt per turn from `transcript`, so Speaker A's `search_my_memory` tool results do not leak into Speaker B's context.
- D5 vs D6 live routing (`cron-desk-run.js:492, 557-576, 624-628`): 4 `records` seats (`anthony-raines`, `hal-richmond`, `elliot-marbury`, `selena-grant`) skip interviews (`:492`); 24 `SEAT_FILE` seats set `ownWake` -> D5 (`ownWakeClaims`); 2 non-`seatFile` seats (`tanya-cruz`, `simon-leary`) set `evidenceBound: true` with `ownWake: null` -> D6 (`validateInterviewOutput`, memory search off, `temperature: 0.25`). Keeping memory search off in D6 is necessary so private page memories do not bypass the no-exposure fence (`citizenVoice.js:358-359`) or break JSON-only envelope output (`newsroomInterviewContract.js:238-256`).
- `dashboard/costRoutes.js:64-68` safely iterates `Object.entries(v.models)`, so D9 removing `models.report` will not break the dashboard.

---

## Wiring Card (Sheet Tab in Scope: `Reflection_Intake`)

Generated via pre-approved `node scripts/runEngineAgent.js --agent engine-wiring --model anthropic/claude-haiku-4.5 --task "Target: Reflection_Intake"` (`output/agent_engine-wiring_2026-12-05T04-31-26.md`):

- **Engine readers/writers:** `utilities/compressLifeHistory.js` (`readPendingReflections_` `:421`, `accreteReflectionsIntoBase_` `:829`, queues `queueCellIntent_` on col `G` `Applied='yes'` executed in Phase 10); `phase05-citizens/updateCivicApprovalRatings.js:688` (read-only; `ENGINE_STUB_REVERSE.json` phantom-writer entry is stale).
- **Columns (`A–K`, 1-based, positional):** `A` Timestamp · `B` POPID · `C` Cycle · `D` Daypart · `E` Event · `F` Snippet · `G` Applied · `H` Affect · `I` BondTarget · `J` Tension · `K` Resolves (`utilities/compressLifeHistory.js:128-133`, `schemas/SCHEMA_HEADERS.md:1288-1305`).
- **External writers (Node, direct `appendRows`):** `scripts/citizen-wake.js:598`, `scripts/citizenVoice.js:475`, `scripts/citizen-exchange.js:211`, `scripts/cron-work-wake.js:507`, `scripts/discord-reflection.js:389`, `lib/personaProvider.js:206`.
- **External readers:** `canvassDoors.js:170` (checks `Daypart === 'CANVASS'`), `cron-saturday-run.js:656`, `cron-civic-run.js:96`, `seatWake.js:243`, `drainReflectionBacklog.js:43`, `buildCitizenWeekDigest.js:92`, `civicPetitions.js:260`, `discord-reflection.js:388`, `worldViewCheck.js:232`.
