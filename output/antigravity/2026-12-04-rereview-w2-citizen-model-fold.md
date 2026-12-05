# Re-Review: `infrastructure.21` Task 2 Fold + Held Task 3 Patch (`orkey.patch`)

**Verdict:** SHIP-WITH-FIXES
**Targets reviewed:**
- `docs/plans/2026-12-03-model-map.md` (§Task 2 design `:160-186`, §Task 3 design `:187-200`, §Needs proof `:225`, §Changelog `:258`)
- `output/research-build/2026-12-04-orkey/orkey.patch` (549 lines)
**Prior review:** `output/antigravity/2026-12-04-review-w2-citizen-model-design.md` (REWORK)
**Scope:** Read-only verification of every fold and the held Task 3 patch against the codebase. No source files edited.

---

## Summary

Task 2's design folds resolve all design-level blockers (`B1`–`B4`) and fixes (`F1`, `F2`, `F4`, `F5`, `F6`), with small implementation guards noted on `D4`, `D8`, and `D12`. Task 3's held patch (`orkey.patch`) covers the missed callers from `B5` (`undockedEpisode.js`, `orBatch.js`, all `openRouterToolLoop` callers, `mags-discord-bot.js`, `runEngineAgent.js`), **but carries two live misclassifications** (`citizenVoice.js` W3→W2 and `cron-civic-run.js` Mara W8→W5) plus `runEngineAgent.js` mixing guest `engine-wiring` Haiku 4.5 runs into `W9` and untouched `OPENROUTER_API_KEY` pre-flight guards.

---

## Disposition of Prior Findings (Fold Check)

| Prior Finding | Status | Evidence & Remaining Seam |
|---|---|---|
| **B1** (D4 + D1: no wall-clock deadline across tool turns; lost 429/5xx busy retries) | **Partly held** | `model-map.md:171` (D4) now puts `AbortSignal` per-request (`min(timeout, remaining)`), skips `search_my_memory` under 30 s (`lib/citizenPage.js:43`), restores `5s` + `15s` busy waits inside the deadline, and bounds the inter-model `5s` wait (`citizen-wake.js:181`) to `remaining`. **Still open at build time:** (1) any `5s`/`15s` busy sleep or in-flight `searchMyMemory` (`Promise.race`/signal) must abort immediately on `deadlineAt` without retrying a cut-off request (`citizenVoice.js:203`); (2) D4 still cites `cron-desk-writer.js:764` (`req.on('error')`) — the idle timer is `cron-desk-writer.js:765` (`req.setTimeout`). |
| **B2** (D8: `_journalist` hashed as citizen + `search_my_memory` throws) | **Held** | `model-map.md:175` (D8) keeps `formatInterview` `id: '_journalist'` (`citizen-exchange.js:330`) off `modelsFor` (uses reporter V4.1, no memory search), copies `opts.messages`, and fixes turn lengths (`200`/`220`). **Build detail:** do not pass `popId: '_journalist'` into `speak` unless `models` overrides it and `memory: false` is enforced (`citizen-exchange.js:329-332`). |
| **B3** (D11: `Reflection_Intake` has no metadata/model col) | **Held** | `model-map.md:178` (D11) drops `Reflection_Intake` (confirmed 11 positional cols `A–K`, `utilities/compressLifeHistory.js:128-133`), keeps `model` on page docs (including `canvassDoors.js:145/:177`), batch results, and `[tokens]`. |
| **B4** (D12: bot shared client, Anthropic mode, GLM reasoning, retry on `BOT_MODEL`) | **Partly held** | `model-map.md:179` (D12) gives each citizen channel its own OpenRouter client (`W2`), `modelsFor(popId)` + second-model fallback, reasoning room, and provider-scoped empty-final retry (`:621`). **Still open at build time:** (1) `mags-discord-bot.js:788-792` startup guard checks only `ANTHROPIC_API_KEY` when `BOT_PROVIDER=anthropic` — must also validate `keyFor('W2')` when `CITIZEN_VOICE_CHANNELS` is set; (2) Anthropic `/v1/messages` requires `{ thinking: { type: 'enabled', budget_tokens } }` with `max_tokens > budget_tokens` (raising `MAX_RESPONSE_TOKENS` `:94` past `1000` for reasoning room). |
| **B5** (Task 3 missed callers & cost page) | **Partly held** | See dedicated audit of `orkey.patch` below: `undockedEpisode.js`, `orBatch.js`, and all `openRouterToolLoop` callers are patched, and `costRoutes.js` key-grouping is deferred until key hashes exist (`:200`). Two misclassifications and pre-flight guards remain in `orkey.patch`. |
| **F1** (requiring `cron-desk-writer.js` parses parent `argv` / sync file I/O) | **Held** | `model-map.md:168, 181` (D1, Cut 1) extracts `callOpenRouterRaw` + `openRouterToolLoop` into `lib/openRouterLoop.js` (no `claudeDirect` for citizens; `cron-desk-writer.js` re-exports). **Build detail:** keep an opt-in `claudeDirect` / `callRaw` hook for `cron-desk-writer.js`'s own reporter seats so `GODWORLD_CLAUDE_DIRECT=1` keeps working for W3/W4. |
| **F2** (`speak` missing `CITIZEN_VOICE_MODEL`, stderr logging, `usage` return) | **Held** | `model-map.md:168` (D1) adds `models`, `log`, and `{ text, model, searches, finish, usage }` return feeding `usageTotals`/`lastCall` and exchange totals. |
| **F3** (`angleCapHit` `completion >= maxTokens`) | **Deferred (clean)** | `model-map.md:177, 258` logs it to the gap log; `REPORTER_WAKE` stays on `generate()` and non-reasoning models in W3 for now. |
| **F4** (`citizenVoice.js:146` `DEFAULT_MODEL` truthy; plain asks) | **Held** | `model-map.md:177` (D10) routes every citizen ask through `speak` and changes `--model` to `arg('model', null)` override only. |
| **F5** (`newsroomWakePackages.js` validator + 19 assertions) | **Held** | `model-map.md:176, 181` (D9, Cut 2) splits `MODEL_STAGES` (`angle`, `write`) from `WAKE_STAGES` (`seatSitsOut`) and lists the `15 + 4` suite assertions. |
| **F6** (Proof gaps: `nowrite.js` `/v1/messages`, `recordSaid`, exchange formats, slow door) | **Held** | `model-map.md:183` adds all 3 exchange formats, 3 parallel doors with slow `first` (>75 s), recorded page-doc proof, and a dedicated dry harness for Vinnie noting `nowrite.js:68`. |
| **N1** (line cites, `AUTO_MODEL`, turn lengths, P1 vs `runEngineAgent.js`) | **Held** | Citations trued (`:383`, `AUTO_MODEL`, `200`/`220`); 5-vs-3 citizen wakes explained from crontab (`:258`); `P1` counter-evidence added for Haiku 4.5 wiring cards (`:225`). |

---

## Audit of `output/research-build/2026-12-04-orkey/orkey.patch` vs B5

### Fix 1 — `scripts/citizenVoice.js:196` (`orkey.patch:155`): `REPORTER_WAKE ? 'W3' : 'W2'` never routes W3 mornings to `W3`
- **Severity:** fix (misbilling)
- **Evidence:**
  - `orkey.patch:155` (`scripts/citizenVoice.js:196`): `keyFor(REPORTER_WAKE ? 'W3' : 'W2')`, where `REPORTER_WAKE = !!SEAT_FILE_ARG` (`citizenVoice.js:136-137`).
  - `model-map.md:200` claims: "`citizenVoice` W2 (W3 under `--seat-file`)".
  - `scripts/cron-desk-run.js:2385-2388`:
    `const out = SEAT_FILE ? JSON.stringify(await seatMorningPlan(...)) : execFileSync('node', [..., 'scripts/citizenVoice.js', ..., ...(SEAT_FILE ? ['--seat-file=' + SEAT_FILE] : []) ...]);`
- **Failure scenario:**
  - **Input:** Any of the 4 non-seat-file reporters (`tanya-cruz`, `simon-leary`, `elliot-marbury`, `selena-grant`) runs W3 morning (`runAngle`).
  - **Wrong output:** `SEAT_FILE` is falsy whenever `cron-desk-run.js:2385` spawns `citizenVoice.js` (seat-file reporters run `seatMorningPlan` instead and never spawn `citizenVoice.js`). Thus `--seat-file` is **never** passed, `REPORTER_WAKE` is always `false`, and all 4 reporters' W3 morning calls bill to **`W2`**. `cron-desk-run.js:2385` needs an explicit `--cls=W3` flag (or `citizenVoice.js` `--cls` arg) until `pipeline.126` gives them seat files.

### Fix 2 — `scripts/cron-civic-run.js:1896, 1906` (`orkey.patch:237, 246`): Mara's directive (`W8`) is billed to `W5`
- **Severity:** fix (misbilling)
- **Evidence:**
  - `docs/plans/2026-12-03-model-map.md:76` classifies Mara's directive (`openai/gpt-6.1-sol`, $2.57/30d, + `google/gemini-3.8-flash` fallback) under **W8** ("Narrators and city voice").
  - `orkey.patch:246` (`scripts/cron-civic-run.js:1896`, `runDirective()`): passes `cls: 'W5'` to `dw.openRouterToolLoop`.
  - `orkey.patch:237` (`scripts/cron-civic-run.js:948`, `callOpenRouter`): hardcodes `keyFor('W5')`, which `runDirective()` (`:1906`) calls for `DIRECTIVE_FALLBACK` (`step.tools === false`).
- **Failure scenario:**
  - **Input:** Civic run executes `runDirective()` (`cron-civic-run.js:1888-1915`).
  - **Wrong output:** Both Mara's primary `gpt-6.1-sol` directive and its `gemini-3.8-flash` fallback bill to **`W5`** (Council) instead of **`W8`**, contradicting the class table (`:76`) and inflating W5's spend with Mara's `$2.57/mo` calls. Fix: pass `cls: 'W8'` at `:1896` and pass `cls` into `callOpenRouter` (`:948` / `:1906`).

### Fix 3 — `scripts/runEngineAgent.js:273` (`orkey.patch:504`): Guest-lane `--agent engine-wiring` Haiku 4.5 calls bill to `W9`
- **Severity:** fix (attribution contamination)
- **Evidence:**
  - `orkey.patch:504`: `new Anthropic({ apiKey: require('../lib/orKey').keyFor('W9'), baseURL: 'https://openrouter.ai/api' })`.
  - `docs/plans/2026-12-03-model-map.md:225` (`Needs proof P1` counter-evidence): notes `AGENTS.md:24` pre-approves guest lanes to run `runEngineAgent.js --agent engine-wiring --model anthropic/claude-haiku-4.5` (53 of 63 wiring cards on disk) and flags that part/most of the `$19.09 / 644` Haiku 4.5 spend may come from those review cards rather than the sim.
- **Failure scenario:**
  - **Input:** A codex/agy review lane runs `node scripts/runEngineAgent.js --agent engine-wiring --model anthropic/claude-haiku-4.5 ...` without `GODWORLD_OR_CLASS=TEST`.
  - **Wrong output:** Review-lane Haiku 4.5 spend lands on **`W9`** ("builders and feeds"), recreating the exact attribution ambiguity `P1` is trying to settle. Route `AGENT === 'engine-wiring'` (or non-sim audit agents, or an `--cls` flag defaulting `engine-wiring` to `'TEST'`) off `W9`.

### Fix 4 — Untouched `if (!process.env.OPENROUTER_API_KEY)` pre-flight checks in 10+ patched scripts
- **Severity:** fix (latent break if `OPENROUTER_API_KEY` is ever unset/rotated)
- **Evidence:**
  - `orkey.patch` replaces the `Authorization` / `apiKey` expression with `keyFor(...)`, but leaves pre-flight `process.env.OPENROUTER_API_KEY` checks untouched in:
    - `scripts/civisJournal.js:338, 363` (`orkey.patch:185, 195`)
    - `scripts/cron-saturday-run.js:1064, 1096, 1628, 1647` (`orkey.patch:347, 359`)
    - `scripts/discord-reflection.js:247` (`orkey.patch:385`)
    - `scripts/photoQA.js:71` (`orkey.patch:476`)
    - `scripts/rheaTwoPass.js:346` (`orkey.patch:489`)
    - `scripts/mags-discord-bot.js:788`
    - `scripts/cron-desk-writer.js:1380`
    - `scripts/draftContentRows.js:309`
    - `scripts/moltbook-heartbeat.js:361`
    - `scripts/modelFitRun.js:104`
    - `scripts/undockedEpisode.js:91` (`preflight` checks `!loadKey()` without checking `OPENROUTER_KEY_W9`)
- **Failure scenario:**
  - **Input:** Builder provisions `OPENROUTER_KEY_W1..W9` and unsets `OPENROUTER_API_KEY` (to verify nothing silently falls back to the untagged key).
  - **Wrong output:** All listed scripts throw or exit `1` before sending a request (or `cron-saturday-run.js:1647` skips `voiceReads`) even when `OPENROUTER_KEY_W4` / `W7` / `W8` / `W9` / `TEST` is set. Checking `keyFor('<CLS>')` in those guards prevents it.

### Notes on `orkey.patch`
- **`scripts/orBatch.js:38` (`orkey.patch:465`):** Hardcodes `keyFor('W5')` inside `apiKey()`, assuming `cron-civic-run.js` is its only caller (`:100-120` `submitBatch`/`getBatch` and `:142-183` CLI `submit|status|fetch`). Fine today while `GODWORLD_OR_CLASS=TEST` covers CLI trials; passing `opts.cls` from `submitBatch`/`getBatch` is cleaner if another class ever uses batch.
- **`scripts/gridiron.js:273` (`orkey.patch:413`):** Hardcodes `cls: 'W9'`, so `workerAsk.js:63` delegating `GRIDIRON` asks from reporters bills to `W9` instead of `W6` (both are cheap/minor; matches the map's W9 entry for Gridiron).
- **`scripts/undockedEpisode.js:518-533` (`orkey.patch:516-534`):** `loadKey` reads only `/root/.config/godworld/.env` and `.env` directly (ignoring `process.env` and `GODWORLD_ENV_FILE`), so `OPENROUTER_KEY_TEST` set only in `process.env` under `GODWORLD_OR_CLASS=TEST` will fall back to `.env`'s `OPENROUTER_API_KEY` unless `process.env[name]` is checked first.
- **`scripts/mags-discord-bot.js:117` (`orkey.patch:426`):** Still shares `W8` across Mags and Vinnie until Task 2 Cut 3 (explicitly documented in `model-map.md:194` T2).
- **Dashboard (`dashboard/costRoutes.js:150`):** Still queries `/activity` only; grouping by key stays owed until keys/hashes are provisioned (`model-map.md:200`).
