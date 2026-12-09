# Adversarial Re-Review — pipeline.131 Cut 6 Folds (`dd89a29d9`, `1d07eafe8`)

**Reviewer:** agy (Antigravity)  
**Target:** Branch `p131-cut6` in `/root/gw-p131-cut6`, fold commits `dd89a29d9` and `1d07eafe8` (compared against `/root/GodWorld/output/antigravity/2026-12-08-review-p131-cut6-diff.md` and `2026-12-08-review-p131-cut6b-diff.md`)  
**Brief:** `docs/for-claude-review/2026-12-08-rb-brief-agy-p131-cut6-fold-rereview.md`  
**Verdict:** **SHIP-WITH-FIXES**

Every functional bug from both Cut 6 reviews is closed at the line and passes both synthetic breaking inputs and live C118/C119 verification. Neither fold broke C118/C119 weather matching, downstream `Movement` readers, or Liaison's `planning to leave` deduplication. Three small leftovers go to the builder: one remaining half of Review 2 F3 (`buildNeighborhoodSlice.js:156` still leaves `note: null` when `Neighborhood_Map.jsonl` is absent or stale, silently dropping all 22 map facts), one pre-existing `\bheat\b` grill-line edge at C118 (`buildEnvironmentSlice.js:32`), and minor plan/comment drift (`dd89a29d9` cites plan records not yet written into `docs/plans/2026-12-06-reporters-get-what-the-sheets-hold.md`).

---

## 1. Status of Every Finding from Both Reviews

### First Review (`2026-12-08-review-p131-cut6-diff.md`)

| Finding | Status | Line(s) & Verification |
|---|---|---|
| **R1-F1:** Safety & Schools non-adjacent / same-cycle `prev/` guard | **CLOSED** | `/root/gw-p131-cut6/scripts/buildSafetySlice.js:39-40` and `/root/gw-p131-cut6/scripts/buildSchoolsSlice.js:50-52` now gate `Number(prevRaw.vs) === Number(cycle) - 1`. Re-ran `cycle = 119` with `prev/meta.json` `cycle: 117` and `cycle: 119`: both emit no `(was ...)` / `(+X vs C...)` / `Enrollment moved` / `unchanged` facts and stamp `prewrite.deltas: { state: 'NO_PRIOR_CYCLE', vs: null }`. |
| **R1-F2:** Safety unrounded `ClearanceRate` comparison | **CLOSED** | `/root/gw-p131-cut6/scripts/buildSafetySlice.js:53` compares `Math.round(pv.clearance * 100) !== Math.round(r.clearance * 100)`. Re-ran `0.221 → 0.224` (prints `clearance 22%` with no `(was 22%)`) and `0.221 → 0.226` (prints `clearance 23% (was 22%)`). |
| **R1-F3:** Environment `WEATHER_WORDS` misses / non-weather hits | **PARTIAL (intentional scope)** | `/root/gw-p131-cut6/scripts/buildEnvironmentSlice.js:32` adds `(?<!like )weather`, `the evening cool`, and `looked cold`. Verified on all 6,889 rows of `LifeHistory_Log.jsonl`: drops `"Baylight treated the UNDOCKED board like weather..."` (2× C118, 1× C119), adds C119 `"watched the evening cool..."` (1×) and C118 `"told their kid the water looked cold..."` (2×). `"the season starting to turn"` was measured at C118/C119 and intentionally declined (`:30-31`: rides `"bought a new A's jersey and felt the season starting to turn"`). Pre-existing `\bheat\b` still matches C118 `"scraped the flat-top clean at 2 AM and felt the heat radiating through their boots"` (1× C118, 0× C119). |
| **R1-F4:** Environment texture `!line.startsWith('#')` guard | **CLOSED** | `/root/gw-p131-cut6/scripts/buildEnvironmentSlice.js:98` adds `!line.startsWith('#')`. Re-ran with `### Downtown\n#### Rain note\nClear streets at noon.`: skipped (`facts` keeps only `This cycle: Clear, 62°F`). |
| **R1-F5:** Comments, headers, commit miscounts in plan | **MOSTLY CLOSED** | Closed at `/root/gw-p131-cut6/scripts/buildEconomySlice.js:87-88` (`261` / `30`), `/root/gw-p131-cut6/scripts/buildFaithSlice.js:14-15`, `/root/gw-p131-cut6/scripts/buildSchoolsSlice.js:12,16`, `/root/gw-p131-cut6/scripts/buildNeighborhoodSlice.js:9,90`. **Leftover:** `dd89a29d9` says the commit-message miscounts were `"recorded in the plan"`, but `/root/gw-p131-cut6/docs/plans/2026-12-06-reporters-get-what-the-sheets-hold.md` has no Cut 6 changelog entry (`:227` ends at Cut 2); `/root/gw-p131-cut6/scripts/buildSchoolsSlice.js:13-14` still retains `"the lead hood first, then educators citywide when the lead hood has none"` right above `:16` `"no lead hood is picked"`. |

### Second Review (`2026-12-08-review-p131-cut6b-diff.md`)

| Finding | Status | Line(s) & Verification |
|---|---|---|
| **R2-F1:** Trends `add(rs[0].POPID)` drops `Oakland Sports Tonight` | **CLOSED** | `/root/gw-p131-cut6/scripts/buildTrendsSlice.js:152-160,188` returns `true`/`false` from `add()` and iterates `for (const r of rs) if (add(...)) break;`. Re-ran live C119 `trends`: `Oakland Sports Tonight` skips `POP-00016` Simon Leary (`MED: 'yes'`) and adds `POP-00049` Pamela Amelia (`citizens` `50 → 51`; 6 of 6 watched titles now have a watcher). |
| **R2-F2:** Trends `Movement` ranks gross while printing net (`0 people`) | **CLOSED** | `/root/gw-p131-cut6/scripts/buildTrendsSlice.js:139-140` computes `const net = dA + dS + dE; if (net) moves.push({ ..., total: Math.abs(net) });`. Re-ran Rockridge `dA = -9, dE = +9, dS = 0` alongside Temescal `+5`: Rockridge is omitted and `Movement vs C118: Temescal +5 people` prints. |
| **R2-F3:** Liaison `leaving` `hoodKey` join + missing/stale `Neighborhood_Map` | **PARTIAL** | **Closed:** `/root/gw-p131-cut6/scripts/buildNeighborhoodSlice.js:102-103,120-129` joins `leaving` via `K.hoodKey(...)` (verified `'Piedmont  Ave'` joins `'Piedmont Ave'`) and emits `<Hood> — planning to leave: <names>` via `!v.printed` when a map row is absent or stale (verified on missing file, C118-only file, and partial map). **Open (LOW):** `:156` still hardcodes `note: null` when `Neighborhood_Map` has 0 rows for `cycle`, silently dropping all 22 map facts with no notice, and `:106` (`if (!Array.isArray(hoodMap))`) still reads disk when a caller passes an explicit `beats` without `Neighborhood_Map`. |
| **R2-F4:** Trends `byTitle` lacks `r.POPID` guard / normalization | **CLOSED** | `/root/gw-p131-cut6/scripts/buildTrendsSlice.js:175,182,185` filters `/^POP-\d+$/i.test(String(r.POPID || '').trim())` and normalizes `who` via `String(r.POPID).trim().toUpperCase()`. Re-ran with `POPID: ''`, `undefined`, `'BAD-1'`, `'  pop-90001  '`, `'POP-90001'`: prints `Art of the City 1` with `citizens: ['POP-90001']`. |
| **R2-F5:** Headers, Rockridge C119 attribution, `peopleCap` shift, test pins | **MOSTLY CLOSED** | Closed headers at `buildLifestyleSlice.js:11`, `buildNeighborhoodSlice.js:11-13`, `buildTrendsSlice.js:11-12,20-22`; `1d07eafe8` records `peopleCap` shifts and owed test pins. Minor leftover: `buildNeighborhoodSlice.js:89` and `beatSlices.test.js:456` still mention `(Rockridge, C119)` parenthetically; `docs/plans/2026-12-06-reporters-get-what-the-sheets-hold.md` does not yet carry the Cut 6 changelog line referenced by `1d07eafe8`. |

---

## 2. Regression Checks (Did the Folds Break Anything?)

### Weather words (`(?<!like )weather`, `the evening cool`, `looked cold`)
Scanned all 6,889 rows of `/root/GodWorld/output/beats/LifeHistory_Log.jsonl` (C118: 3,490 rows; C119: 3,399 rows), `seasonFeel.parseSeasonFeel` on `world_summary_c{118,119}.md`, and `neighborhood_texture_c{118,119}.md`:
- **C118/C119 weather lines lost:** **0**. Across all 6,889 rows, the only lines dropped vs pre-fold `WEATHER_WORDS` are 3 rows of `"Baylight treated the UNDOCKED board like weather — you checked it whether you meant to or not"` (2× C118, 1× C119). `seasonFeel` (`0` hits C118, `2` hits C119) and `neighborhood_texture` (`0` hits C118/C119) had `diff = 0`.
- **C118/C119 non-weather lines gained:** **0**. The only lines added across all 6,889 rows are `"told their kid the water looked cold and put the swimsuits back in the closet"` (2× C118) and `"watched the evening cool from the doorway and did not step out"` (1× C119). Live C119 `buildEnvironmentSlice.js` produces `factsCount: 6`, `citizensCount: 22` (all 22 verified weather or `source:season` lines).
- **Watch note (untriggered at C118/C119):** `"looked cold"` could match a future non-weather phrase like `"looked cold across the table"`; none exists in C118–C119.

### Trends `Movement` (`net = dA + dS + dE`)
Grepped `/root/gw-p131-cut6/scripts/` and `/root/gw-p131-cut6/lib/` for `Movement vs`, `buildTrendsSlice`, and `trends_slice`:
- **No reader expects gross-only movement.** Only `buildTrendsSlice.js:145` emits `'Movement vs C' + prev.vs + ': ...'` and only `scripts/beatSlices.test.js:614,624` asserts on it. `extra.moves` (`buildTrendsSlice.js:250`) is only a count (`moves.length`) and has no reader in `scripts/` or `lib/`.

---

## 3. Could a Hood with Leaving Names Print Twice?

Checked `/root/gw-p131-cut6/scripts/buildNeighborhoodSlice.js:98-129` and all 22 hoods across `/root/GodWorld/output/simulation_ledger_snapshot.jsonl`, `output/beats/Neighborhood_Map.jsonl`, and `output/beats/Neighborhood_Demographics.jsonl`:
- **On valid data (one map row per hood per cycle, matching via `K.hoodKey`):** **No.** At `:120`, `const lv = leaving.get(K.hoodKey(m.Neighborhood)); if (lv) lv.printed = true;` marks `lv` unconditionally, and because `gone.length >= 1` guarantees `bits.length >= 1`, `:123` always emits the combined map+names fact and `:127` (`!v.printed`) skips `lv`.
- **Two structural edge cases (neither occurs at C119 — all 22 snapshot hoods match all 22 C119 `Neighborhood_Map` rows 1:1 by `K.hoodKey`):**
  1. **Duplicate `Neighborhood_Map` rows for the same hood and cycle:** If `hoodMap` contains two rows for the same hood in `cycle`, `:110-124` emits *both* map rows, each with `planning to leave: ...` (twice inside the map loop, though still not once-with-map + once-alone).
  2. **Punctuation/name divergence beyond case/whitespace:** If `Neighborhood_Map.Neighborhood` and `profiles.Neighborhood` ever differ beyond `K.hoodKey` normalization (e.g., `'Jack London'` vs `'Jack London Square'`), `:120` misses and the map row prints without names while `:127-129` prints the names alone.

---

## 4. Remaining Findings for the Builder (`file:line` + breaking input)

1. **[LOW] Liaison: `note: null` when `Neighborhood_Map.jsonl` is absent or stale for `cycle` (remaining half of R2-F3)**
   - **Where:** `/root/gw-p131-cut6/scripts/buildNeighborhoodSlice.js:105-111,156`
   - **Breaking input → wrong output:** `output/beats/Neighborhood_Map.jsonl` is absent or holds only `Cycle: "118"` rows when `cycle = 119`. The `planning to leave` names are now preserved by `:127-129`, **but** all 22 `Neighborhood_Map` facts disappear silently while `prewrite.note` at `:156` remains `null` (contrast `buildTrendsSlice.js:59-61,249`). Also at `:106`, `if (!Array.isArray(hoodMap))` still falls back to disk if a caller passes an explicit `beats` object without `Neighborhood_Map`.

2. **[LOW / Pre-existing] Environment: `\bheat\b` still matches C118 grill-heat line**
   - **Where:** `/root/gw-p131-cut6/scripts/buildEnvironmentSlice.js:32`
   - **Breaking input → wrong output:** C118 `LifeHistory_Log.jsonl` `"scraped the flat-top clean at 2 AM and felt the heat radiating through their boots"` still matches `\bheat\b` (1× C118, 0× C119).

3. **[LOW / Hygiene] Plan changelog and comment leftovers**
   - `/root/gw-p131-cut6/docs/plans/2026-12-06-reporters-get-what-the-sheets-hold.md:227`: missing the Cut 6 changelog entry cited by `dd89a29d9` (`"recorded in the plan"`) and `1d07eafe8` (`"with the trade in the plan"`).
   - `/root/gw-p131-cut6/scripts/buildSchoolsSlice.js:13-14`: stale `"the lead hood first, then educators citywide when the lead hood has none"` immediately precedes `:16` `"no lead hood is picked"`.
   - `/root/gw-p131-cut6/scripts/buildNeighborhoodSlice.js:89` and `/root/gw-p131-cut6/scripts/beatSlices.test.js:456`: still cite `(Rockridge, C119)` parenthetically.
   - **Owed test pins** (already recorded in `1d07eafe8`): `beatSlices.test.js` still needs pins for `EVENING_RANK`, `Trends` watched-show parse (`Oakland Sports Tonight` skipping MED staff + bad POPID), `Trends` `Movement` net-zero / `Seniors`, `Liaison` `leaving` without a map, `Safety` `prevRaw.vs` / rounded clearance, and `Environment` `(?<!like )weather` / `!line.startsWith('#')`.

---

## Checks Run (on `/root/gw-p131-cut6`, read-only)

- `node --check` on all 8 modified builders (`buildSafetySlice.js`, `buildSchoolsSlice.js`, `buildEnvironmentSlice.js`, `buildEconomySlice.js`, `buildFaithSlice.js`, `buildNeighborhoodSlice.js`, `buildLifestyleSlice.js`, `buildTrendsSlice.js`): **PASS**
- `node /root/gw-p131-cut6/scripts/beatSlices.test.js`: **PASS**
- `node /root/gw-p131-cut6/scripts/beatSliceKit.test.js`: **PASS** (`39 passed, 0 failed`)
- `node /root/gw-p131-cut6/scripts/buildEconomySlice.test.js`: **PASS**
- `node /root/gw-p131-cut6/scripts/livedExperiencePacket.test.js`: **PASS**
- `node /root/gw-p131-cut6/scripts/livedExperiencePacketV2.test.js`: **PASS**
- `node /root/gw-p131-cut6/scripts/cron-rhea-gate.test.js`: **PASS**
- Synthetic breaking-input runs (via ephemeral temp roots, cleaned up) + live C118/C119 scans on `/root/GodWorld/output/`: **PASS** (results above).
