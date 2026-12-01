# Adversarial Diff Review: `pipeline.122` — World Read & The Pulse Format

- **Date**: 2026-11-30
- **Lane**: `agy` (Antigravity)
- **Scope**: Commits `f1ea3747f`, `0704d555e`, `7e50252bb` (checked at `HEAD` `fe03e4f24`) across `scripts/cron-saturday-run.js`, `scripts/freezeModelFitInputs.js`, `scripts/cronSaturdayRun.test.js`, and `scripts/newsroom-wake-packages.json`, per brief `docs/for-claude-review/2026-11-30-rb-brief-agy-p122-pulse-format.md` and plan `docs/plans/2026-11-30-mags-picks-and-grades-that-teach.md`. Read-only on code.
- **Verdict**: **SHIP-WITH-FIXES**

---

## Findings

### F1 [MEDIUM] `worldReads` cache ignores `--read-model` overrides and skips `0..3` bounds checks
- **Pointer**: `scripts/cron-saturday-run.js:1503, 1517, 1535-1536, 1543, 1630`
- **Code**: `const hit = cache[e.articleSha256]; if (hit && Number.isInteger(hit.strength)) { out[e.stem] = hit; continue; }` (`1535-1536`). Although `1543` saves `model: WORLD_READ_MODEL` inside each entry and `1503` exposes `--read-model`, the cache lookup never checks `hit.model === WORLD_READ_MODEL` (nor `hit.strength >= 0 && hit.strength <= 3`, nor any prompt/charge version).
- **Failure (`input -> wrong output`)**:
  1. Run `node scripts/cron-saturday-run.js --cycle 118 --step curate` (default `AUDIT_MODEL` = `google/gemini-3.7-flash`), populating `output/world_reads_c118.json`. Re-run `--cycle 118 --step curate --read-model anthropic/claude-sonnet-5.5` to compare or override the read model: `worldReads` returns the cached Gemini scores on every `articleSha256` hit without calling `orChat`, and `stepCurate` writes `worldRead: { model: "anthropic/claude-sonnet-5.5", ... }` in `output/edition_curation_c118.json` (`1630`), falsely attributing Gemini's cached scores to the new model.
  2. Any hand-edited or legacy entry in `world_reads_c<N>.json` with `strength: 9` or `-1` satisfies `Number.isInteger(hit.strength)` (`1536`) even though `parseWorldRead` (`1517`) restricts `strength` to `0..3`, corrupting `worldReadScore`.

### F2 [MEDIUM] Recovery `--step curate` after a partial read failure mutates `edition_curation_c<N>.json` under an already-written `cycle_pulse_c<N>.md`
- **Pointer**: `scripts/cron-saturday-run.js:1528-1529, 1535-1546, 1602-1632`
- **Code**: Comment (`1528-1529`) claims *"a recovery re-run of this step reads the same answers back, so the nine cannot change under a column already written from them"*. In `stepCurate`, `worldReads` only caches successes (`1543`) and posts the Discord retry command `node scripts/cron-saturday-run.js --cycle <N> --step curate` whenever `readFailed.length > 0` (`1605-1611`), after which `stepNarrate` runs against the degraded curation.
- **Failure (`input -> wrong output`)**:
  1. In a live Saturday run where 1+ pieces fail `worldReads` (`readFailed` non-empty, ranking last with `score: null`), `stepCurate` succeeds and `stepNarrate` writes `output/cycle_pulse_c<N>.md` narrating that degraded nine. Running the Discord recovery command `--cycle <N> --step curate` retries the uncached failed stems, populates their real scores, and overwrites `output/edition_curation_c<N>.json` (`1632`) with a **different** `selected` 9 while `output/cycle_pulse_c<N>.md` continues narrating the old 9 (unless `--step narrate` is also re-run).
  2. Both `output/world_reads_c<N>.json` (`1546`) and `output/edition_curation_c<N>.json` (`1632`) are written unconditionally without checking `APPLY`, so a diagnostic dry-run with `--step curate --top 4` or `--read-model ...` overwrites the cycle's live curation and shared cache on disk.

### F3 [MEDIUM] `fillFormat` drops the standing `undocked-digest` seat when `--top <= 5`, collides poorly on blank `byline`, and empties `selected` on malformed `--top`
- **Pointer**: `scripts/cron-saturday-run.js:1558-1581, 1590, 1615, 1628`
- **Code**: `PULSE_FORMAT` orders 6 named slots (`civic`, `culture`, `sports`, `sports`, `undocked`, `lives`; `1558-1565`), and loop `1573-1577` stops as soon as `slots.length >= top`. Reporter uniqueness uses `const who = r => r.byline || r.stem;` (`1570`).
- **Failures (`input -> wrong output`)**:
  1. **`--top <= 5` drops standing seats**: In a normal week with `civic`, `culture`, and 2+ `sports` filings, passing `--top 4` fills `civic, culture, sports, sports` and exits `PULSE_FORMAT` at `slots.length >= top` (`1574`) before checking `undocked` or `lives` — returning `digestSeat: null` (`1628`) and dropping `undocked-digest` completely despite the standing-seat rule (`1554-1556`). Passing `--top 5` similarly drops `lives`.
  2. **Blank `byline` seats one reporter twice**: If two eligible filings from the same persona have `sidecar.byline` empty (`''` at `1615`), `who(r)` falls back to distinct `r.stem` strings (`1570`), bypassing `!reporters.has(who(r))` (`1572`) and seating the same writer twice ahead of unseated reporters in `ranked` (falling back to `r.byline || r.persona || r.stem` prevents this).
  3. **Invalid `--top`**: Passing `--top=abc` or trailing `--top` without a value yields `top = NaN` (`1590`); both `slots.length < top` loops evaluate `false`, returning `selected: []` and causing `stepNarrate` to throw `curated set resolved to zero articles` (`1683`).

### F4 [MEDIUM] `freezeModelFitInputs.js` switched `buildMagsPack` to `narrationMaterial`, breaking 2,400-char `--verify` parity against frozen C105/C108 packs
- **Pointer**: `scripts/freezeModelFitInputs.js:56, 60, 162-176`; `scripts/cron-saturday-run.js:1666-1673`
- **Code**: `buildMagsPack` replaced its `.slice(0, 2400)` prose cut with `narrationMaterial(curation.selected, byStem)` (`NARRATION_PIECE_CAP = 20000`).
- **Failure (`input -> wrong output`)**:
  - `output/model-fit/inputs/open-character-1_mags-narration-c108.json` (contains a `2,488`-char piece section: ~88-char header + `2,400`-char truncated prose) and `open-character-3_mags-narration-c105.json` (`2,492`, `2,494`, and `2,488`-char sections) were frozen on Sep 29 at the `2,400`-char cut. Rebuilding those packs via `narrationMaterial` (`20,000`-char cap) changes `fresh.user` for every article longer than 2,400 chars, violating `--verify` byte-identity (`frozen.user === fresh.user` at `167`).
  - Running `node scripts/freezeModelFitInputs.js --verify` currently exits `1` at `freezeModelFitInputs.js:61` (`Error: curated set resolved to zero articles for c108`) because C108 staged files are no longer in `output/cron-compare/staged/`. (`freezeModelFitInputs.js:42-51, 70` also still carries stale `Y2C` / `claude-sonnet-4-6` / `maxTokens: 2200` metadata relative to `cron-saturday-run.js:1050, 1645, 1689`.)

### F5 [LOW] Edge-case throws, unguarded `fetch`, duplicated stripping logic, and test gaps
1. **Uncaught `TypeError` on malformed scorecard (`scripts/cron-saturday-run.js:1588`)**: `for (const a of scorecard.articles)` throws an uncaught `TypeError` (stopping `main()` at `1928`) if `eic_scorecard_c<N>.json` parses as valid JSON without an iterable `articles` array (compare `( ... ).articles || []` at `buildArticleIndex.js:370`).
2. **Missing `OPENROUTER_API_KEY` retries `2N` times + `orChat` has no `fetch` timeout (`scripts/cron-saturday-run.js:1064-1071, 1538-1540`)**: Missing `OPENROUTER_API_KEY` throws at `1064`, which `worldReads` catches per attempt across `2 * eligible.length` iterations before falling back to `noReads`; conversely, `fetch(...)` at `1065-1071` has no `AbortSignal.timeout`, so a stalled OpenRouter socket inside the `worldReads` loop (`<= 2 * eligible.length` sequential calls) hangs the Saturday run indefinitely instead of triggering `worldReads`' fallback.
3. **`proseOf` vs `readerCopy` (`scripts/cron-saturday-run.js:1527` vs `lib/articleIntake.js:236-241`)**: `proseOf` only strips `## INTAKE[\s\S]*$`, whereas `readerCopy` also strips `<!-- SELF-SCORE ... -->`. Across all `.md` files currently in `output/cron-compare/staged/`, zero have `<!-- SELF-SCORE` before/without `## INTAKE` (checked on disk), so nothing leaks today; any future draft placing `<!-- SELF-SCORE -->` above or without `## INTAKE` would pass that metadata into `worldReads` (`1539`), `wordsOf` (`1613`), and `narrationMaterial` (`1672`).
4. **Test gaps in `scripts/cronSaturdayRun.test.js:570-602`**:
   - Line `594-595` (`'format: a named slot with nothing eligible becomes an open one'`) uses `fillFormat(..., 4)` with **no `sports` and no `undocked`**, letting the test reach `lives` + `open` at `top = 4` while masking F3's `--top <= 5` eviction of `undocked-digest` / `lives` in normal weeks.
   - `stepCurate` (`2025` export), `worldReads` cache hit/miss and `--read-model` behavior, `noReads` fallback ordering (`grade -> words -> stem`), `NARRATION_PIECE_CAP` truncation above `20,000` chars, and `parseWorldRead` out-of-range coercions (`reach: 5 -> 0`, `tells: "x" -> "world"`) have no unit tests.

---

## Verified Clean (and How)

1. **Ines `reviewProfile.purpose` edit (`scripts/newsroom-wake-packages.json:1507`)**:
   - **Writer isolation**: Verified `newsroom-wake-packages.json:1532` sets `"seatFile": ".claude/agents/ines-sorensen/SEAT.md"`. In `scripts/cron-desk-run.js`, `activateWakeContext` populates `SEAT_FILE` (`221`), which sets `bareWrite = true` (`3305`) and runs `bareReviewProfile(ACTIVE_WAKE_PACKAGE.reviewProfile)` (`3333, 4094-4097`), returning only `{ id, canonPolicy, canonBlockers }` and stripping `purpose` before `cron-desk-writer.js` sees it (`rubricBlock` at `470-484`). Meanwhile, `scripts/cron-rhea-gate.js:444, 456, 328` intentionally reads `wakePackage.reviewProfile.purpose` for the contract grader (`contractOnly`).
   - **Manifest/proof stability**: Verified `manifestId(packet)` (`scripts/livedExperiencePacketV2.js:229-236`) hashes only `{ actor.id, facts, quotes }` and `exactRheaProof` (`scripts/cron-desk-run.js:115-135`) checks `manifestId` and `draftSha256`, so changing `purpose` invalidates zero manifests or proofs. Ran `node /root/GodWorld/scripts/cron-desk-writer.test.js` -> all 8 suites passed.
2. **Downstream `edition_curation_c<N>.json` consumers**:
   - Checked every consumer across `scripts/`, `lib/`, and `dashboard/` via `grep -rn` and direct reads:
     - `scripts/cron-saturday-run.js`: `stepNarrate` (`1678-1689`) and `stepPublish` (`1718-1743`, `editionBody`) use `curation.selected` in its format print order; `printedCrossovers` (`1473-1479`) uses `Set` membership; `stepSheets` (`542-588`) and `stepCoverage` (`1828-1848`) read `edition_published_c<N>.json` and `editions/cycle_pulse_c<N>.txt` instead.
     - `scripts/deliver-articles.js` (`1-90` + repo grep): does not read `edition_curation`.
     - `scripts/buildArticleIndex.js:358-361`: reads only `j.selected || []` as a `Set`.
     - `lib/mags.js:874-878`: reads only `d.selected.length`, `d.ranked.length`, and `d.excludedCanonViolations` (ignores `ranked[].score` and `digestSeat`).
     - `dashboard/`: `grep -rn` found zero references to `edition_curation`, `ranked[`, or `digestSeat`.
3. **`narrationMaterial` prompt size vs narrator model & `maxTokens: 3600` (`scripts/cron-saturday-run.js:1050, 1666-1689`)**:
   - Measured all `26` C117 `.staged.md` files in `output/cron-compare/staged/`: max single `proseOf` length is `12,964` chars (< `NARRATION_PIECE_CAP = 20000`), and the 9 largest C117 prose bodies sum to `58,546` chars (~14.6k tokens; all 26 total `119,914` chars). Even worst-case `9 * 20,000` (`180k` chars) fits `anthropic/claude-sonnet-5.5`, and `3,600` is the completion `max_tokens` cap (thinking + ~1,500-token column), unaffected by prompt input length.
4. **`stepCurate` resilience & empty/incomplete sidecars (`scripts/cron-saturday-run.js:1532-1624`)**:
   - Verified missing `world_reads_c<N>.json` or corrupt JSON is absorbed by `readJsonSafe(p) || {}` (`1532`); `orChat` / `parseWorldRead` failures and `world_reads` write errors are caught (`1539-1547, 1602-1611`) with Discord error ping wrapped in `try/catch`; missing `sidecar.byline`/`desk`/`persona` default to `''` (`1615`); empty `eligible` writes `selected: []` cleanly without throwing in `stepCurate`.
   - At default `--top 9`, `fillFormat` (`1558-1581`) seats Tamsin (`LIVES_PERSONA`) strictly in `lives` (never `culture`, `1560`), seats `undocked-digest` ahead of daily `undocked` whenever eligible (`1563, 1575`), blocks Nia's daily `undocked` from `open` while other reporters with `byline` remain unseated (`1572, 1578`), and handles `< 9` eligible pieces cleanly.
5. **Syntax & unit tests run after `HEAD` (`fe03e4f24`)**:
   - `node --check` clean on `scripts/cron-saturday-run.js`, `scripts/freezeModelFitInputs.js`, and `scripts/cronSaturdayRun.test.js`.
   - `node /root/GodWorld/scripts/cronSaturdayRun.test.js` -> `184 passed, 0 failed`.
   - `node /root/GodWorld/scripts/cron-desk-writer.test.js` -> all 8 suites PASS.
