# Adversarial Review: Mags's Grading & Curation System for *The Cycle Pulse* (C115–C117)

- **Date**: 2026-11-29
- **Lane**: `agy` (Antigravity)
- **Scope**: Saturday EIC audit, grading, curation, and Mags narration (`scripts/cron-saturday-run.js:143-155, 1313-1572`, `scripts/cron-rhea-gate.js:309-358`, `scripts/newsroom-wake-packages.json`, `output/eic_scorecard_c117.json`, `output/edition_curation_c115.json`–`c117.json`, `editions/cycle_pulse_c117.txt`). Read-only on code.
- **Question**: *Is Mags's grading & curation system truly pulling the best articles to make The Cycle Pulse?*
- **Verdict**: **HOLD — No.** While `stepAudit` + `stagedGrade` successfully keep `canon-violation` and format-broken (`1/3`, `2/3`) drafts out of print, **80% of eligible articles (`24/30` in C117) tie at `4/4`**, collapsing edition selection to a tie-breaker whose storyline signal was `0` for every article in C117 (`30/30`). The #1-ranked piece in C117 was a 285-word, 0-tool-call stub (`Tanya Cruz`), two slots went to one reporter (`Tamsin Pruitt`), phantom crossovers from unprinted `1/3` drafts decided two seats, and an alphabetical filename sort broke the final tie.

---

## Proof from C117 (`output/edition_curation_c117.json`)

| Rank | Selected | Byline | Grade | Score | Words | Moves/Refs | Counted Names | Crossovers | Why it ranked there |
|---:|:---:|---|---:|---:|---:|---:|---:|---:|---|
| 1 | YES | Tanya Cruz | 4 | 7.0 | 285 | 0 / 0 | 2 | **2** | Both crossovers (`Aitken`, `Quintero`) came from **Ines's `1/3`-failed (`1715`) draft** |
| 2 | YES | Tamsin Pruitt (`-0020`) | 4 | 6.0 | 708 | 0 / 0 | 4 | 1 | 3 Lives notices + Montez crossover (`Rachel Torres`) |
| 3 | YES | Tamsin Pruitt (plain) | 4 | 6.0 | 1173 | 0 / 0 | 4 | 1 | 5 Lives notices + Dillon crossover (`Elliot Marbury`) |
| 4 | YES | Talia Finch | 4 | 6.0 | 857 | 0 / 0 | 4 | 1 | 4 names + Varek crossover (`Jax Caldera`) |
| 5–7 | YES | Farrah / Torres / Graye | 4 | 5.5 | 869–1067 | 0 / 0 | 3 | 1 | `Okoro` (`Farrah`+`Graye`), `Montez` (`Torres`+`Tamsin`) |
| 8 | YES | Angela Reyes | 4 | 5.0 | 691 | 0 / 0 | 2 | **1** | Crossover (`Asante`) came from **Ines's `1/3`-failed (`0023`) draft**; beat Lila alphabetically |
| 9 | YES | Jax Caldera | 4 | 5.0 | 736 | 0 / 0 | 2 | 1 | `Varek` crossover; beat Lila alphabetically (`c...f` < `c...l`) |
| 10 | **NO** | **Dr. Lila Mezran** | 4 | **5.0** | **914** | 0 / 0 | **6** | 0 | **Lost 3-way tie at `5.0` by alphabetical filename order** |
| 12 | **NO** | Trevor Shimizu | 4 | 4.0 | 904 | 0 / 0 | 4 | 0 | 0 crossovers |
| 16 | **NO** | Luis Navarro | 4 | 3.0 | 713 | 0 / 0 | 2 | 0 | 4 tool calls, Transit Hub accountability piece; 0 crossovers |
| 20, 23 | **NO** | Anthony Raines | 4 | 2.5, 2.0 | 692, 822 | 0 / 0 | 1, 0 | 0 | `renderPacketIntake` dropped non-packet players; 0 crossovers |

*(Missed before curation by separate pipeline bugs: Carmen Delaine & Jordan Velez killed by `fact-list`, Nia Rook Weekly crashed at W1, P Slayer lost in W2 429.)*

---

## Findings

### 1. [HIGH] `stagedGrade` + `stepAudit` lack discrimination: 80% of articles tie at `4/4`
- **Pointers**: `scripts/cron-saturday-run.js:143-155, 1384, 1494`; `scripts/cron-rhea-gate.js:349-356`; `scripts/newsroom-wake-packages.json`.
- **Mechanism**: `contractScore` grades only three booleans (`opened`, `purposeMet`, `inTarget`) — **zero measure of reporting depth, evidence density, scoop value, or prose craft**. Moreover, **23 of 28** wake packages omit `opening` in `articleContract` (which auto-passes `opened: true` at `cron-rhea-gate.js:349`) and **23 of 28** set `targetWords: "evidence-bounded"` (no floor above 150 words). `stepAudit` adds a flat `+2` for `accurate` (`30/32` in C117).
- **Input → Wrong output**: In C115 (`24/32`), C116 (`22/29`), and C117 (`24/30`), ~80% of eligible articles tie at `grade: 4` and `+2` audit bonus. A 285-word, 0-tool-call quote paste (`Tanya Cruz`) enters tie-breaking tied with 900-word investigative/data pieces (`Farrah Del Rio`, `Rachel Torres`, `Lila Mezran`, `Luis Navarro`).

### 2. [HIGH] Assigned storyline scoring & deduplication are dead (`0/30` slugs in C117), letting one reporter take 2+ slots
- **Pointers**: `scripts/cron-saturday-run.js:1371-1390, 1497-1511, 1787-1797`; `scripts/cron-desk-run.js:1311-1318`.
- **Mechanism**: `assignedStorylines` filters out `!s.attachedBy` (`1371`), and `stepCurate` (`1788`) runs **before** `stepAttach` (`1797`). Meanwhile, `24` upgraded `seatFile` seats run `freeAngle` (`story.ref = 'own pick, C117'`), for which `storylineTagFor` (`cron-desk-run.js:1311-1318`) returns `null`.
- **Input → Wrong output**: In `edition_curation_c117.json`, **30 of 30** ranked articles have `moves = 0`, `refs = 0`, and `slug = null` (C116 had `28/29` null; C115 had `30/32` null). Consequently:
  1. `3 * moves + refs` contributes `0` across the entire paper.
  2. Storyline deduplication (`seen` at `1497-1511`) does nothing, and there is no **byline** or **desk** cap — letting **Tamsin Pruitt** take **2 of 9** print slots in both C115 and C117, while C117 ran `0` business and `0` investigation pieces.

### 3. [HIGH] `crossoverCitizens` awards `+2` per hit using `1/3`-failed and `canon-violation` drafts that never print
- **Pointers**: `scripts/cron-saturday-run.js:1414-1435, 1452-1463, 1485, 1563`.
- **Mechanism**: `stepCurate` passes the unfiltered `set` (line `1485`, which includes `canon-violation` articles and `1.33/4` / `2.67/4` failed drafts) into `crossoverCitizens()`. Every cross-system match adds `+2` (`crossoverBonus`, `1459-1463`) — **4× more than a named citizen (`0.5`)** — even when the other half of the crossover failed its contract and is guaranteed not to print.
- **Input → Wrong output**: In `edition_curation_c117.json`:
  - `Tanya Cruz` (285 words) received `+4` (`Mark Aitken` + `Ernesto Quintero`) solely from **Ines Sorensen's `1/3`-failed (`1715`) draft** (and Hal's `1/3` draft), catapulting her to **#1 overall (`score: 7`)**.
  - `Angela Reyes` received `+2` (`Karem Asante`) solely from **Ines Sorensen's `1/3`-failed (`0023`) draft**, tying Dr. Lila Mezran at `score: 5` and knocking Lila out.
  - Because `stepNarrate` later filters to `printedCrossovers` (`1563`), **3 of the 8 crossovers** (`Mark Aitken`, `Ernesto Quintero`, `Karem Asante`) didn't even exist in the published edition — Mags never got to narrate the crossovers that decided 2 of her 9 slots.

### 4. [HIGH] Ties on `grade` + `score` are broken by alphabetical filename order, and `countedNames` rewards multi-blurb roundups while punishing `renderPacketIntake` drops
- **Pointers**: `scripts/cron-saturday-run.js:215, 1381-1383, 1494`.
- **Mechanism**:
  1. `Array.prototype.sort` (`1494`) defines no secondary tie-break after `(b.score - a.score)`, preserving `fs.readdirSync(STAGED).sort()` (`215`) alphabetical order (`business` < `civic` < `culture` < `sports` < `undocked` < `wire`).
  2. `0.5 * countedNames.length` counts distinct `NAMES:` not tagged `floor: true && role === 'mentioned'` (`1381`). Multi-blurb formats (`Tamsin Pruitt` Lives Page) naturally carry 4–5 citizens per file, whereas single-subject/analytical pieces (`Anthony Raines`, `Selena Grant`, `Hal Richmond`) have `0–1` `NAMES:` after `renderPacketIntake` drops non-packet names (`F4`).
- **Input → Wrong output**: At the C117 `score: 5.0` cutoff, `civic_c117_angela-reyes` and `civic_c117_freelance-firebrand` (`2` names each) beat `civic_c117_lila-mezran` (`6` names, 914 words) purely because `'a'` and `'f'` sort before `'l'`.

### 5. [MEDIUM] `stepNarrate` truncates every curated article at `2,400` chars before Mags writes *The Cycle Pulse*
- **Pointers**: `scripts/cron-saturday-run.js:1558-1560`.
- **Mechanism**: `stepNarrate` builds Mags's source material with `.slice(0, 2400)` per article (~350–400 words).
- **Input → Wrong output**: For 850–1,170-word articles (`Rachel Torres` 6,356 chars, `Elliot Graye` 6,162 chars, `Tamsin Pruitt` Lives Page 6,294 chars, `Farrah Del Rio` 5,277 chars), **Mags never sees the bottom 55–62% of the article** — hiding the investigative findings, data reconciliations, and unanswered questions at the end of the piece when she narrates the week.

---

## Recommendations (To Pull the Best Journalism)

1. **Let Mags (or a lightweight editorial ranker) judge editorial quality across the `grade: 4` pool**:
   - Keep `stepAudit` (`canon-violation` exclusion) and `stagedGrade` (`1/3`, `2/3` down-ranking) as the floor.
   - Instead of breaking a 24-way `4/4` tie by raw `0.5 * names + 2 * unprinted_crossovers + filename_alphabet`, have one Sonnet/Flash curation call (or Mags pre-pass on headlines + ledes + nutshells) pick the **best 8–9 stories of the week** for *editorial substance, scoop/contradiction, desk balance, and genuine crossovers* — or add a real **editorial-depth rubric** (newsworthiness/contradiction found, verified sources/tools used, no filler) to `contractScore` so `4/4` isn't a 24-way tie.
2. **Fix the four mechanical bugs in `stepCurate` right away**:
   - **Compute `crossoverCitizens` on print-eligible articles (`ranked`, or `grade >= 3`)**, not raw `set` (`1485`), so `1/3`-failed and `canon-violation` drafts can never inflate a weak piece's score with phantom crossovers.
   - **Run `stepAttach` before `stepCurate`** (or tag `storylines` in `cron-desk-run.js` from `attachedBy` / semantic match) so `primarySlug` and `moves/refs` actually work on `freeAngle` seats instead of `30/30` nulls.
   - **Cap per-byline prints at 1 per edition** (unless pool < `top`) and **promote desk balance** (at least 1 each of `civic`, `business`, `culture`, `sports` when accurate `4/4` entries exist) instead of alphabetical `readdirSync` tie-breaks and 2 Tamsin Pruitt slots.
   - **Replace alphabetical tie-breaks** with an explicit deterministic tie-break (e.g., `verified-quotes > toolCalls > wordCount` or editorial score).
3. **Give Mags the full curated articles in `stepNarrate` (`1559`)**:
   - Raise `.slice(0, 2400)` to `8000` (or full body capped at ~60k total across 9 articles — well inside Sonnet's context window) so Mags reads the whole reporting before narrating *The Cycle Pulse*.
