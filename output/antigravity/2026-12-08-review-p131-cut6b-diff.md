# Adversarial Diff Review — pipeline.131 Cut 6 Second Batch (`p131-cut6`)

**Reviewer:** agy (Antigravity)  
**Target:** Branch `p131-cut6` in `/root/gw-p131-cut6`, commits `27beca4c0` (lifestyle), `d60013a0d` (liaison), `0b1673df0` (trends) compared against `/root/gw-p131-cut5` (`8c2917481`)  
**Brief:** `docs/for-claude-review/2026-12-08-rb-brief-agy-p131-cut6b-diff.md`  
**Verdict:** **SHIP-WITH-FIXES**

All three seats rebuild cleanly at C119 and `beatSlices.test.js`, `beatSliceKit.test.js`, and `cron-rhea-gate.test.js` pass. One real live bug sits in `buildTrendsSlice.js` (`add(rs[0].POPID, ...)` drops `Oakland Sports Tonight` from Celeste's source list at C119 because `rs[0]` is Tribune staff `POP-00016` Simon Leary), one logic bug sits in `buildTrendsSlice.js`'s `Movement` loop (offsetting `Adults`/`Seniors` moves rank high and print `0 people`), `buildNeighborhoodSlice.js` keys `MigrationIntent` hoods by exact string instead of `K.hoodKey(...)` and drops both map rows and `planning to leave` names silently when `Neighborhood_Map.jsonl` is absent or from another Cycle, and `d60013a0d`'s commit message and comments misattribute C119 Rockridge (`Rockridge` moved `+6 adults, +2 seniors` in `cut5` and was never skipped at C119).

---

## Findings (`file:line` + breaking input → wrong output)

### 1. [MEDIUM] Trends: `add(rs[0].POPID, ...)` tries only the first watcher per show, silently dropping `Oakland Sports Tonight` at C119 (`rs[0]` is `MED` staff)
- **Where:** `/root/gw-p131-cut6/scripts/buildTrendsSlice.js:152-159,185`
- **Code:**
  ```js
  for (const [t, rs] of titles) add(rs[0].POPID, 'the night before C' + cycle + ': ' + String(rs[0].EventText).trim());
  ```
- **Breaking input → wrong output (live C119 dump):** At C119, `Oakland Sports Tonight` has 5 distinct watchers in `output/beats/LifeHistory_Log.jsonl`: `POP-00016` Simon Leary (`MED (y/n): 'yes'`), `POP-00049` Pamela Amelia, `POP-00501` Denise Carter, `POP-00698` Marisio Curazo, and `POP-01246` Fatima McAllister (`MED: 'no'`). `add(rs[0].POPID, ...)` hits `K.isMediaStaff(profiles, 'POP-00016')` at `:154` and returns `undefined` without attempting `rs[1..4]`. As a result, Celeste's `people` count grows by **5** (`45 → 50`) rather than **6**, and **zero** watchers of `Oakland Sports Tonight` reach her list despite 4 eligible citizens. The same failure triggers whenever `rs[0]` is Celeste (`SEAT.popid`), already in `people` (e.g., from `Cultural_Ledger`), or absent from `profiles`.
- **Fix:** Have `add()` (`:152-159`) return `true` when pushed and `false` otherwise, then iterate `for (const r of rs) if (add(r.POPID, 'the night before C' + cycle + ': ' + String(r.EventText).trim())) break;`.

### 2. [MEDIUM] Trends: `Movement` sorts by `|dA| + |dS| + |dE|` while printing net `dA + dS + dE`, so offsetting bracket shifts print `<Hood> 0 people` as a top mover
- **Where:** `/root/gw-p131-cut6/scripts/buildTrendsSlice.js:139-147`
- **Code:**
  ```js
  const dE = K.num(r.Seniors) != null && K.num(p.Seniors) != null ? K.num(r.Seniors) - K.num(p.Seniors) : 0;   // Cut 6: seniors move too
  if (dA || dS || dE) moves.push({ hood: r.Neighborhood, dA: dA + dE, dS, total: Math.abs(dA) + Math.abs(dS) + Math.abs(dE) });
  ...
  m.hood + ' ' + ((m.dA + m.dS) > 0 ? '+' : '') + (m.dA + m.dS) + ' people'
  ```
- **Breaking input → wrong output:** `prev/Neighborhood_Demographics.jsonl` has `{ Neighborhood: 'Rockridge', Students: '250', Adults: '1519', Seniors: '460' }` and current `Neighborhood_Demographics.jsonl` has `{ Neighborhood: 'Rockridge', Students: '250', Adults: '1510', Seniors: '469' }` (`dA = -9`, `dE = +9`, `dS = 0`). `total` is `18`, placing Rockridge at the top of `moves`, and `:146` prints `Movement vs C118: Rockridge 0 people, ...` (no `+`, net zero reported as top movement).
- **Fix:** If `Movement` reports net headcount change, filter and rank on `dA + dS + dE` (`const net = dA + dS + dE; if (net) moves.push({ hood: r.Neighborhood, net, total: Math.abs(net) })`); otherwise print non-zero bracket deltas when `net === 0`.

### 3. [LOW] Liaison: `leaving` joins on exact trimmed `Neighborhood` instead of `K.hoodKey(...)`, and stale/missing `Neighborhood_Map.jsonl` silently drops `planning to leave` residents with no `note`
- **Where:** `/root/gw-p131-cut6/scripts/buildNeighborhoodSlice.js:99,102-120,147` (contrast `K.hoodKey(...)` at `:86` and `:131`)
- **Breaking input → wrong output:**
  1. **Casing/whitespace mismatch:** `simulation_ledger_snapshot.jsonl` has `{ POPID: 'POP-09999', Name: 'Test Resident', MigrationIntent: 'planning-to-leave', Status: 'Active', Neighborhood: 'Piedmont  Ave' }` while `Neighborhood_Map.jsonl` has `Neighborhood: 'Piedmont Ave'`. `leaving.set('Piedmont  Ave', ...)` (`:99-100`) misses `leaving.get('Piedmont Ave')` (`:117`), silently omitting `Test Resident`, even though `populationLine` (`:86`) matches the same hood via `K.hoodKey`.
  2. **Stale or missing `Neighborhood_Map.jsonl`:** Because `Neighborhood_Map` is omitted from `SEAT.tabs`, `loadBeatTabs` never validates `meta.json` for it. If `output/beats/Neighborhood_Map.jsonl` is missing or still holds `Cycle: "118"` rows when `cycle = 119`, `:105` / `:107` produces `[]`, silently dropping **all** 22 `Neighborhood_Map` facts **and** all 22 `planning to leave` resident names while leaving `note: null` (`:147`) — giving Maria and the packet no notice that `Neighborhood_Map` was absent or stale (contrast `buildTrendsSlice.js:61-63,246`).
  3. **Explicit `beats` without `Neighborhood_Map`:** At `:103`, `if (!Array.isArray(hoodMap))` reads `path.join(root, 'output', 'beats', 'Neighborhood_Map.jsonl')` from disk even if a caller/test passed an explicit `beats` object that intentionally omitted `Neighborhood_Map`.
- **Fix:** Key and look up `leaving` with `K.hoodKey(...)`; add a `note` when `Neighborhood_Map` yields no rows for `cycle`; and flush any `leaving` hood absent from `hoodMap` (or when `hoodMap` has no rows for `cycle`) as `<Hood> — planning to leave: ...` so ledger `MigrationIntent` names are not coupled solely to `Neighborhood_Map.jsonl` freshness.

### 4. [LOW] Trends: `life` lacks a `r.POPID` guard inside `byTitle` (`undefined` counted as 1 watcher)
- **Where:** `/root/gw-p131-cut6/scripts/buildTrendsSlice.js:170,181,183` (contrast `K.sharedCounts` at `beatSliceKit.js:333`)
- **Breaking input → wrong output:** A `LifeHistory_Log.jsonl` row `{ Cycle: '119', POPID: '', EventTag: 'source:prevEvening|evening:watched', EventText: 'stayed in and watched Art of the City last night' }` passes `:170` and `:174`, pushing `''` (or `undefined`) into `new Set(rs.map(r => r.POPID))` at `:181,183` and inflating `Art of the City` from `7` to `8`. Also `r.POPID` is not uppercased/trimmed here, unlike `:153` and `beatSliceKit.js:333`.
- **Fix:** Guard `if (!r.POPID) continue;` (or match `/^POP-\d+$/i`) and normalize `String(r.POPID).trim().toUpperCase()` when counting distinct citizens per title.

### 5. [LOW / Hygiene] Commit-message, comment, `peopleCap`-shift, and stale-header mismatches
- **Liaison C119 Rockridge claim (`d60013a0d` message, `scripts/buildNeighborhoodSlice.js:87`, `scripts/beatSlices.test.js:456`):** All three claim `a hood whose head-count held but whose unemployed or sick moved is no longer skipped (Rockridge at C119: '-3 sick')`. On the live C119 dump vs `prev/` (C118), Rockridge moved `+6 adults, +2 seniors, -3 sick` (`popMoved = true`), and **all 22 hoods** moved in `Students`/`Adults`/`Seniors`, so Rockridge was already printed in `cut5` (`58` facts). The code fix (`Unemployed` and `Sick` in `moved` at `:88`) and synthetic test pin (`beatSlices.test.js:457-467`) are real, only the C119 Rockridge example is inaccurate.
- **Liaison `d60013a0d` fact-count baseline:** Message says `Facts 58 -> 78 (+15 KB)`. `58` (`81,920` bytes) is the `cut5` baseline (`81,920 -> 97,184`, `+15,264` bytes); the immediately preceding commit on `p131-cut6` (`dd89a29d9` / `55b526b41`) already dropped the 2 texture-footer lines (`58 -> 56`), so `d60013a0d` itself added 22 rows (`56 -> 78`).
- **Silent `work` / `week` card loss past `prewrite.peopleCap` (`27beca4c0` and `0b1673df0`):**
  - In **Lifestyle** (`prewrite.peopleCap = 30`, `SEEDS.leadWithSeeds` prepends 8 seed citizens → 38 total), swapping 8 higher-ranked people near the front and updating `POP-00935` Emiko Zhang (`nightlife` → `nightOut`) shifted 8 already-present citizens (`POP-00820`, `POP-00824`, `POP-00843`, `POP-00868`, `POP-00910`, `POP-00922`, `POP-01154`, `POP-01181`) from indices `21..29` to `30..37`, so they lost their `work` and `week` cards in `cut6`.
  - In **Trends** (`prewrite.peopleCap = 40`, `SEEDS.leadWithSeeds` prepends 15 seed citizens → `45 → 50` total), inserting 5 show-watchers at indices `16..20` shifted 5 citizens (`POP-00170`, `POP-00125`, `POP-00167`, `POP-00169`, `POP-00123`) past index `39` (`40..44`), so they lost their `work` and `week` cards in `cut6`.
- **Stale file headers:**
  - `/root/gw-p131-cut6/scripts/buildLifestyleSlice.js:10-11` still lists only `evening:nightlife, cityEventAttend, crowd, safety, traffic` (omitting `nightOut, dinedOut, sawFamous, cityEvent, watchedSports, watched`).
  - `/root/gw-p131-cut6/scripts/buildNeighborhoodSlice.js:6-13` header omits `Neighborhood_Map` and `MigrationIntent`.
  - `/root/gw-p131-cut6/scripts/buildTrendsSlice.js:12-14` still lists `Story_Hook_Deck` (retired in `pipeline.111`, `hooks: []` at `:244`) and omits `Seniors` on the `Neighborhood_Demographics` line.
- **Missing test pins:** `scripts/beatSlices.test.js` adds a pin for Liaison `unemployed / sick movement alone`, but has no assertions yet for `EVENING_RANK` (`nightOut`/`dinedOut`/`sawFamous` above `crowd`/`safety`/`traffic`), `Neighborhood_Map` + `MigrationIntent`, Trends' watched-show parse (`watched`/`had ... on`), `Seniors` in `Movement`, or Trends' `prevRaw.vs === cycle - 1` adjacency guard.

---

## Attack-by-Attack Verification

### 1. C119 Rebuild Claims (`cut5` `8c2917481` vs `cut6` `0b1673df0`)
Executed `K.wire(SEAT).build(119, { root: '/root/GodWorld' })` in `/root/gw-p131-cut5` and `/root/gw-p131-cut6`:

| Builder | Version | Facts (`cut5 → cut6`) | Positional Same | People (`cut5 → cut6`) | JSON Bytes (`cut5 → cut6`) | Claim Match |
|---|---|---:|---:|---:|---:|---|
| `buildLifestyleSlice.js` | `LIFESTYLE-SLICE-3 → 4` | `20 → 20` | `true` | `38 → 38` (`8 out, 8 in`, `1` `why` changed, `8` shifted past cap `30`) | `48,742 → 51,487` (`+2,745`) | Exact on lines (`127` `source:prevEvening` rows, `120` distinct valid POPIDs, `114` non-MED eligible, `PEOPLE_CAP = 30`), facts identical, and `8` swapped (`8` named rooms in; `5` mood lines + `3` `cityEventAttend` lines out; `POP-00935` Emiko Zhang changed `why` from `nightlife` to `nightOut`). Side effect noted in Finding #5 (`8` shifted past `peopleCap = 30`). |
| `buildNeighborhoodSlice.js` | `HOOD-SLICE-7 → 9` | `58 → 78` (`56 → 78` vs `dd89a29d9`) | `false` (`24 out, 44 in`) | `52 → 52` (`0` changed) | `81,920 → 97,184` (`+15,264`) | `Facts 58 -> 78 (+15 KB)` matches `cut5 → cut6` (`2` texture footers removed in `55b526b41`, `22` `Neighborhood_Map` rows added in `d60013a0d`, `22` population lines updated with `unemployed` and `sick`). `MigrationIntent` count exact (`22`, Fruitvale `8`). **Mismatch:** C119 Rockridge moved `+6 adults, +2 seniors, -3 sick`, so it was not skipped in `cut5` (Finding #5). |
| `buildTrendsSlice.js` | `TRENDS-SLICE-7 → 8` | `25 → 26` (`1 out, 2 in`) | `false` | `45 → 50` (`0 out, 5 in`, `5` shifted past cap `40`) | `73,623 → 74,852` (`+1,229`) | Show parse exact (`34/34`: `Art of the City 7`, `Cultural Spotlight 7`, `Art House Pick 6`, `Gallery Hour 6`, `Oakland Sports Tonight 5`, `Crisis Desk 3`). `Movement` exact (`Piedmont Ave +20 -> +25`, `Temescal/West Oakland/Grand Lake +9 -> +10`, `Downtown +7 -> +8`). **Unmentioned bug:** `people` gained `5` instead of `6` because `Oakland Sports Tonight`'s `rs[0]` is MED staff (`POP-00016`, Finding #1). |

### 2. Liaison `MigrationIntent` (`planning-to-leave`) Residents
Checked all rows in `/root/GodWorld/output/simulation_ledger_snapshot.jsonl` (`MigrationIntent` values present: `'staying'`, `'considering'`, `'planning-to-leave'`):
- **Total `planning-to-leave` rows:** `22` (Downtown `3`, Fruitvale `8`, Jack London `4`, Lake Merritt `1`, Rockridge `1`, Uptown `5`).
- **Placeholders:** `0` placeholder strings (`TBD`/`Unknown`/`Citizen N`/`POP-`). One ordinary ledger citizen carries the surname `Walmart` (`POP-00334 Solis Walmart`, Active, Tier 4, Housing Authority Inspector, Downtown, BirthYear `1975`).
- **Minors:** `0`. All `22` have `BirthYear` between `1952` (`Yvette Hwang`) and `2004` (`Denise Simmons`, ~38 in sim year 2042).
- **Deceased:** `0` (`13` `Active`, `9` `Retired`; `Status` in the entire snapshot only takes `'Active' | 'Retired' | 'injured'`, and `:98` explicitly filters `!/deceased/i`).
- **Tribune staff (`MED`):** `0` of the `22` `planning-to-leave` rows have `MED (y/n) = 'yes'`. Note that `19` `MED` staffers in the snapshot currently hold `MigrationIntent: 'considering'` (e.g., `POP-00057` Rachel Torres, `POP-00153` Jordan Velez, `POP-00800` Rhea Morgan), and `:97-100` does not exclude `MED` if one later moves to `planning-to-leave`.
- **Snapshot vs `Neighborhood_Map` hood mismatch:** `0` mismatches at C119 (all `22` match `Neighborhood_Map.jsonl` C119 by exact trimmed string). Code fragility on `leaving.get(...)` vs `K.hoodKey(...)` documented in Finding #3.

### 3. Liaison `Neighborhood_Map` Fail-Soft Read + Missing Hoods at C119
- **`Neighborhood_Map.jsonl` at C119:** Contains `22` rows, all `Cycle === "119"`, covering the exact same `22` neighborhoods as `Neighborhood_Demographics.jsonl` (`0` missing in either direction; `0` missing vs `world_summary_c119.md:27-48`).
- **Different Cycle's file (no `meta.json` check):** `String(r.Cycle) === String(cycle)` (`:107`) prevents stale C118 rows from printing as C119 facts, and `try/catch` (`:104-105`) prevents a throw if the file is absent/malformed. However, if `Neighborhood_Map.jsonl` is absent or from another Cycle, `:107-120` silently drops both all `22` map facts and all `22` `planning to leave` names without setting `slice.prewrite.note` (Finding #3).

### 4. Trends Watched-Title Parse
- **Corpus scan (`output/beats/LifeHistory_Log.jsonl`):** Across all cycles in the dump (`55` `evening:watched` / `evening:watchedSports` rows: `34` at C119, `21` prior), **55 of 55** (`34 of 34` at C119) parse cleanly via `/watched (.+?) last night|had (.+?) on last night/`, with `0` unparsed rows and `0` non-evening rows matching that text pattern.
- **Engine template verification (`phase05-citizens/generateCitizensEvents.js:2142-2149`):** Only two templates emit these tags: `"stayed in and watched " + eTitles[eti] + " last night"` (`evening:watched`, `addLoc = false`) and `"had " + prev.sportsBroadcast + " on last night"` (`evening:watchedSports`, `addLoc = false`).
- **Show vs citizen/business name collisions:** Tested all `11` unique parsed titles in the dump and all static string literals in `/root/gw-p131-cut6/phase07-evening-media/buildEveningMedia.js` against `simulation_ledger_snapshot.jsonl`, `Business_Ledger.jsonl`, and `Cultural_Ledger.jsonl`: **0 collisions**.
- **Dynamic player-name show edge case:** `buildEveningMedia.js:378-388` appends one dynamic show per cycle built from `feedNames` (`"<Name>: In Focus"`, `"<Name> — Player Profile"`, etc. — e.g., `world_summary_c119.md:377` lists `Austin Reaves (SG): In Focus`, where `Austin Reaves` is `POP-01027`; `world_summary_c118.md` listed `Dillon Brooks (SF) — Player Profile`). `finalizeCycleState.js:452` caps carried `tv` at `3`, so on busy cycles like C118/C119 `nameShows` was past index 2 and did not enter `prev.tv`; on a quiet cycle with `< 3` earlier TV shows, a citizen's name will appear inside the parsed show title.
- **Multi-show watcher:** `POP-00948` watched both `Cultural Spotlight` and `Gallery Hour` at C119; `byTitle` counts distinct `POPID`s per title (`7` and `6`, `34` rows across `33` distinct citizens).

### 5. Lifestyle `EVENING_RANK` Readers
- Grepped `/root/gw-p131-cut6/{scripts,phase*,utilities,lib}` for `EVENING_RANK`, `LIFESTYLE-SLICE`, `nightOut`, `dinedOut`, `sawFamous`, `watchedSports`: `EVENING_RANK` is referenced **only** in `/root/gw-p131-cut6/scripts/buildLifestyleSlice.js:34,89`. No other builder or test reads `EVENING_RANK` (or `LIFESTYLE-SLICE-3`).
- Across all cycles in `LifeHistory_Log.jsonl`, `source:prevEvening` carries `11` `evening:<kind>` values (`nightOut`, `dinedOut`, `sawFamous`, `nightlife`, `cityEventAttend`, `cityEvent`, `crowd`, `watchedSports`, `watched`, `safety`, `traffic`), and `EVENING_RANK` ranks all `11`.

### 6. Rhea Gate Class 2 Check (`scripts/cron-rhea-gate.js:567-569` — count off from canon)
Checked every new/modified `FACT` across all three builders against `output/world_summary_c119.md` (`worldText` read by `cron-rhea-gate.js:740`) and the beat dumps:
- **Lifestyle:** `facts[]` is identical to `cut5` (`20/20`). No new counts.
- **Liaison:**
  - `Neighborhood_Demographics` `unemployed` (`1,419` across 22 hoods) and `sick` (`1,680` = `3.75%` of `44,781` hood population sum) align with `world_summary_c119.md:10,14` (`Illness 3.8% | Employment 95.6%`) and are distinct from hospital census (`69 in care`).
  - `Neighborhood_Map` values (`housing pressure 8.5` in West Oakland, `10` in Downtown/Fruitvale/Jack London/Uptown) match `world_summary_c119.md:52-65`.
  - `planning to leave:` names `8` residents in Fruitvale and `5` in Uptown, matching `world_summary_c119.md:116-117` (`MASS_EXODUS | 8 residents in Fruitvale...`, `5 residents in Uptown...`); Downtown (`3`), Jack London (`4`), Lake Merritt (`1`), and Rockridge (`1`) fall below the `MASS_EXODUS` ripple threshold and do not contradict `world_summary_c119.md`.
- **Trends:**
  - `Who watched what, the night before C119: Art of the City 7, Cultural Spotlight 7, Art House Pick 6, Gallery Hour 6, Oakland Sports Tonight 5, Crisis Desk 3 (citizens' own evening lines)`: Note that `Art of the City`, `Gallery Hour`, and `Crisis Desk` come from **C118**'s `## Evening Texture` (the night before C119) and do **not** appear in `output/world_summary_c119.md` (the only summary `cron-rhea-gate.js:740` loads). Qualifying the fact with `the night before C119` and `(citizens' own evening lines)` keeps it consistent with canon rather than reading as C119's slate or a citywide audience count.
  - `Movement vs C118`: adding `Seniors` matches `Neighborhood_Demographics` (and `buildNeighborhoodSlice.js` sums), and is unaffected at C119 by Finding #2 (`0 people` bug only fires when `dA + dS + dE === 0`).

---

## Checks Run (on `/root/gw-p131-cut6`, read-only)
- `node --check scripts/buildLifestyleSlice.js scripts/buildNeighborhoodSlice.js scripts/buildTrendsSlice.js scripts/beatSlices.test.js`: **PASS**
- `node /root/gw-p131-cut6/scripts/beatSlices.test.js`: **PASS** (`beatSlices tests: PASS`)
- `node /root/gw-p131-cut6/scripts/beatSliceKit.test.js`: **PASS** (`39 passed, 0 failed`)
- `node /root/gw-p131-cut6/scripts/cron-rhea-gate.test.js`: **PASS** (`cron-rhea-gate tests passed`)
- Live C119 rebuild comparison (`K.wire(SEAT).build(119, { root: '/root/GodWorld' })` in `/root/gw-p131-cut5` vs `/root/gw-p131-cut6` for Lifestyle, Liaison, Trends) + full `LifeHistory_Log.jsonl`, `Neighborhood_Map.jsonl`, `Neighborhood_Demographics.jsonl`, `Business_Ledger.jsonl`, `Cultural_Ledger.jsonl`, and `simulation_ledger_snapshot.jsonl` scans: **PASS** (findings above).
