# Adversarial Diff Review — pipeline.131 Cut 6 Desks (`p131-cut6`)

**Reviewer:** agy (Antigravity)  
**Target:** Branch `p131-cut6` in `/root/gw-p131-cut6`, commits `8c2917481..47af5da62` (8 desk commits stacked on `p131-cut5`)  
**Brief:** `docs/for-claude-review/2026-12-08-rb-brief-agy-p131-cut6-diff.md`  
**Plan:** `docs/plans/2026-12-06-reporters-get-what-the-sheets-hold.md` (Task 6)  
**Verdict:** **SHIP-WITH-FIXES**

All eight desk changes work cleanly on the live C119 dump (`prev/meta.json` cycle 118) and pass the beat-slice suites. Two real logic bugs sit in `buildSafetySlice.js` (unguarded `prevTabRows` adjacency/rebase check; unrounded vs rounded `ClearanceRate` comparison), one minor guard omission sits in `buildEnvironmentSlice.js`, `WEATHER_WORDS` still leaks one figurative `weather` simile at C119 (`Baylight treated the UNDOCKED board like weather...`), and three commit-message / comment counts drift from the actual C119 diff.

---

## Findings (file:line + breaking input → wrong output)

### 1. [MEDIUM] Safety (and Schools): `prevTabRows` has no adjacency / same-cycle guard, so non-adjacent or re-dumped `prev/` leaks unlabelled or self-referential `(was X)` deltas
- **Where:** `/root/gw-p131-cut6/scripts/buildSafetySlice.js:37-53,146` and `/root/gw-p131-cut6/scripts/buildSchoolsSlice.js:55-59,73-77,84,88`
- **Compare:** `/root/gw-p131-cut6/scripts/buildEconomySlice.js:63-64`, `/root/gw-p131-cut6/scripts/buildNeighborhoodSlice.js:80-81`, and `/root/gw-p131-cut6/scripts/buildTrendsSlice.js:59` all require `Number(prevRaw.vs) === Number(cycle) - 1`.
- **Breaking input → wrong output:**
  1. **Non-adjacent `prev/` (`cycle = 119`, `output/beats/prev/meta.json` has `cycle: 117`, Fruitvale `ResponseTimeAvg: 11.2`, current `9.7`):** `prevTabRows(root, 'Crime_Metrics')` returns `{ state: 'PRIOR_CYCLE_ON_DISK', vs: 117, rows }`. Line 46 prints `(+X vs C117)` on incidents, while lines 49, 50, 52 emit `, response 9.7 min (was 11.2), clearance 22% (was 18%), ..., violent index 31 (was 29)` with **no cycle tag** — reading as last cycle (C118) when the value came from C117.
  2. **Same-cycle `prev/` (`cycle = 119`, `prev/meta.json` has `cycle: 119` after a mid-cycle re-dump):** `buildSafetySlice.js:46` prints `Fruitvale: 6 incidents (+0 vs C119)` and `deltas` (`:146`) stamps `{ state: 'PRIOR_CYCLE_ON_DISK', vs: 119 }` (and if a cell changed before re-dump, `(was X)` compares C119 against itself). In `buildSchoolsSlice.js:59,84,88`, `was` labels `at C119` so non-adjacent cycles are at least named, but a same-cycle `prev/` still emits `Enrollment moved: ... vs C119`, `The school quality table is unchanged since C119`, and `(was X at C119)`.
- **Fix:** Gate `prev` on `Number(prevRaw.vs) === Number(cycle) - 1` (same pattern as `buildEconomySlice.js:64` and `buildNeighborhoodSlice.js:81`), or include `' at C' + prev.vs` on safety's `was` clauses if non-adjacent baselines are ever intended.

### 2. [MEDIUM] Safety: `clearance` compares unrounded `pv.clearance !== r.clearance` while printing `Math.round(... * 100) + '%'`
- **Where:** `/root/gw-p131-cut6/scripts/buildSafetySlice.js:50`
- **Code:** `(pv && pv.clearance != null && pv.clearance !== r.clearance ? ' (was ' + Math.round(pv.clearance * 100) + '%)' : '')`
- **Breaking input → wrong output:** `prev/Crime_Metrics.jsonl` has `ClearanceRate: "0.221"` and current `Crime_Metrics.jsonl` has `ClearanceRate: "0.224"`. `0.221 !== 0.224` is `true`, and both round to `22`, so `fmt()` emits `clearance 22% (was 22%)`.
- **Note:** All C118/C119 `Crime_Metrics.jsonl` `ClearanceRate` values sampled (`0.19`, `0.22`, `0.27`, etc.) are 2-decimal strings, so this did not fire at C119; any 3-decimal rate or float drift triggers it.
- **Fix:** Compare `Math.round(pv.clearance * 100) !== Math.round(r.clearance * 100)` before emitting `(was ...)`.

### 3. [LOW] Environment: `WEATHER_WORDS` still accepts non-weather `weather`/`heat` lines and drops real weather/season lines
- **Where:** `/root/gw-p131-cut6/scripts/buildEnvironmentSlice.js:31`
- **Breaking input → wrong output (verified on `/root/GodWorld/output/beats/LifeHistory_Log.jsonl` C118 and C119):**
  - **Non-weather still taken:**
    - `"Baylight treated the UNDOCKED board like weather — you checked it whether you meant to or not"` (1× C119, 2× C118) — matched by `\bweather\b` (figurative simile, not weather).
    - `"scraped the flat-top clean at 2 AM and felt the heat radiating through their boots"` (1× C118) — matched by `\bheat\b` (kitchen grill heat, not weather).
  - **Real weather/season lines missed:**
    - `"watched the evening cool from the doorway and did not step out"` (1× C119) — missed by both old and new regexes.
    - `"told their kid the water looked cold and put the swimsuits back in the closet"` (2× C118) — matched by old `\bcold\b`, dropped by new `WEATHER_WORDS`.
    - `"felt the season starting to turn"` (multiple in C119/C118) and `"felt renewed motivation to learn as the season shifted"` (1× C118) — missed while `seasonal change` is matched.

### 4. [LOW] Environment: `neighborhood_texture` reader loop lacks `!line.startsWith('#')` guard
- **Where:** `/root/gw-p131-cut6/scripts/buildEnvironmentSlice.js:96-97` (contrast `/root/gw-p131-cut6/scripts/buildNeighborhoodSlice.js:45-46`)
- **Breaking input → wrong output:** A `neighborhood_texture_c{N}.md` block containing a level-4+ heading with a weather word (e.g., `#### Rain note` under `### Downtown`) causes `buildEnvironmentSlice.js:97` to emit `{ text: 'Downtown: #### Rain note', ... }`, whereas `buildNeighborhoodSlice.js:46` filters `!line.startsWith('#')`. (Does not trigger on `neighborhood_texture_c119.md`, which only uses `### <Hood>`, `---`, and `_Generated by ..._`.)

### 5. [LOW / Hygiene] Commit-message, code-comment, and header mismatches
- **`scripts/buildEconomySlice.js:87`:** Comment says `C119: 272 "down", 6 "up" while 6 headcounts fell and none rose`; actual C119 sector sums (and commit `6ac880846`) are `261` slowed (`down`), `30` quickened (`up`), `0` hired, `6` cut.
- **Commit `6214b9227` (environment):** Message claims `Noah's people 25 -> 22: 11 non-weather lines out, 9 real ones in` (`25 - 11 + 9 = 23 ≠ 22`); actual C119 `citizens` diff vs `cut5` is **14 people out, 11 people in** (`25 - 14 + 11 = 22`; there were 11 *unique* dropped `EventText` strings totaling 14 citizen rows in the top 25).
- **Commit `269fc1cf9` (faith):** Message says `Facts 39 -> 54` without noting that 6 faith-leader `citizens` (`POP-00760` Yael Bauer, `POP-00761` Idris Karim, `POP-00763` Kenji Tanaka, `POP-00764` Tao Lee, `POP-00765` Anand Krishnamurthy, `POP-00767` Miriam Goldstein) changed `why` and `profile` because `eventBy.get(org)` (`buildFaithSlice.js:101-108`) now picks up their newly surfaced `community_program` event from the 20→40 expansion.
- **Commit `47af5da62` (safety):** Message says `people 35 = 35` without noting 2 citizen objects changed (`POP-00169` Brie Harris and `POP-00170` Melton Neilon): dropping 5 `ticket` citizens and appending 5 OARI citizens at the end of `lived` shifted those two inside `peopleCap` (`Math.min(30, ...)` at `:145`), so they gained `work` and `week` while 2 citizens shifted past index 30.
- **Stale file headers after retiring hooks / prior edits:**
  - `/root/gw-p131-cut6/scripts/buildFaithSlice.js:14-19` still documents `Community_Programs` and `Story_Hook_Deck` as sources (`faithHooks` was deleted and neither tab is in `SEAT.tabs`).
  - `/root/gw-p131-cut6/scripts/buildSchoolsSlice.js:12-21` still documents `Story_Hook_Deck` (`schoolHooks` was deleted) and `Lead hood alternates top/bottom`.
  - `/root/gw-p131-cut6/scripts/buildNeighborhoodSlice.js:8-9,90` still says `two residents a hood` while `PER_HOOD = 1` at `:31` (other liaison items deferred to their own commit per `55b526b41`).

---

## Attack-by-Attack Verification

### 1. C119 Rebuild Claims (`cut5` `8c2917481` vs `cut6` `47af5da62`)
Executed `K.wire(SEAT).build(119, { root: '/root/GodWorld' })` in both `/root/gw-p131-cut5` and `/root/gw-p131-cut6`:

| Builder | Version | Facts (`cut5 → cut6`) | Positional Same | People (`cut5 → cut6`) | Citizens Identical | Claim Match |
|---|---|---:|---:|---:|---|---|
| `buildTransitSlice.js` | `TRANSIT-SLICE-4 → 5` | `28 → 28` | 15 (13 gained `noted:`) | `30 → 30` | `true` | Exact (`8` stations + `5` corridors = `13` updated). |
| `buildEconomySlice.js` | `ECONOMY-SLICE-5 → 6` | `138 → 138` | 137 | `28 → 28` | `true` | Exact (only sector line changed; C119 sums `30` quickened, `261` slowed, `0` up, `6` down). |
| `buildEnvironmentSlice.js` | `ENVIRONMENT-SLICE-3 → 5` | `5 → 6` | 2 (position shift from inserted weather fact) | `25 → 22` | `false` (`14 out, 11 in`) | Fact added (`wind W 7 mph, humidity 47, visibility 10`); commit message undercounted citizen swap (`11 out, 9 in` vs actual `14 out, 11 in`). |
| `buildOpinionSlice.js` | `OPINION-SLICE-2 → 3` | `130 → 130` | 93 (`37` changed of `76` decision facts) | `25 → 25` | `true` | Exact (`23` decisions >200 chars, max `342`; `24` with `actionAsked`; `37` union). |
| `buildFaithSlice.js` | `FAITH-SLICE-4 → 5` | `39 → 54` | 23 (`39` identical by text set; `15` added) | `29 → 29` | `false` (`6` leaders' `why`/`profile` updated) | Facts exact (`+15`: `13` `community_program`, `1` `outreach`, `1` `regular_service`); 6 leaders' `why`/`profile` changed as a side effect. |
| `buildSchoolsSlice.js` | `SCHOOLS-SLICE-4 → 5` | `52 → 52` | 21 (`22` hoods + `9` schools = `31` changed) | `34 → 34` | `true` | Exact (`sqi` 22/22, `college` 22/22, `teacher` 22/22, `grad` 20/22 moved; 9 school rows gained `avgPayText`). |
| `buildNeighborhoodSlice.js` | `HOOD-SLICE-7 → 8` | `58 → 56` | 33 (`56` identical by text set; `2` removed) | `52 → 52` | `true` | Exact (`East Oakland: ---` and `East Oakland: _Generated by ..._` removed). |
| `buildSafetySlice.js` | `SAFETY-SLICE-6 → 7` | `58 → 58` | 36 (`22` hood rows changed) | `35 → 35` | `false` (`5 out, 5 in, 2 index-shifted`) | Facts exact (`58 = 58`); 5 ticket-stub lines swapped for 5 OARI lines, shifting `POP-00169`/`POP-00170` into `peopleCap = 30`. |

### 2. Faith — Do the 15 added events bring any `Community_Programs` program onto Elliot's morning?
- Checked all 34 active rows in `/root/GodWorld/output/beats/Community_Programs.jsonl` against the 15 added facts and against the full `s6` JSON of Elliot's C119 slice:
  - **Added 15 `Faith_Ledger` events:** **0** name any `Community_Programs` row and **0** carry a `PRG-` ID. All 15 are generic `Phase4-FaithEvents` descriptions (`food pantry serves neighbors in need`, `job training workshop begins new session`, `after-school tutoring program expands`, `seniors lunch program marks milestone`, `youth program graduation ceremony`, `prison ministry team visits facility`, `special sermon addresses community concerns`). (Even congregations that have a `Community_Programs` entry — e.g., `Masjid An-Nur Oakland` has `PRG-025` *Masjid An-Nur Oakland Emergency Assistance Fund*; `Temescal Islamic Center` has `PRG-026` *Temescal Islamic Center Food Pantry* — do not name those program titles in the 15 added `Faith_Ledger` events.)
  - **Other route check:** Four `Community_Programs` names (`Mark Aitken Youth Baseball League`, `Fruitvale Summer Speed Series`, `Darrin Davis Youth Community Events`, `Darrin Davis Youth Community Events — Fruitvale`) appear in `s6.citizens[].week` (`Beverly Peterson`, `Ramon Solano`, `Manjit Singh`), because those are literal `LifeHistory_Log.EventText` strings from `lifeLines` — already identical in `cut5`, not introduced by Cut 6. `buildFaithSlice.js` keeps `allowPrograms` unset (`false`), so `PRG-*` tags remain suppressed.

### 3. Opinion — Holding `quote` and printing `actionAsked`
- **Holding `quote` out of `facts[]` is right:**
  - In `/root/gw-p131-cut6/scripts/cron-rhea-gate.js:544-554,564-566`, Rhea's speech ground truth (`4. WHAT THE NAMED CITIZENS SAID`) comes only from `manifest.approvedQuotes` (populated via W2 `office-record` / interviews / `worker-answer`, see `newsroomSourcing.js:177-206` and `cron-rhea-gate.js:654-675`) and `pageLinesFromManifest` (`cron-rhea-gate.js:398-430`, which reads only `citizen_pages/index.jsonl` and `output/civis-journal/civis_journal_c*.md`, never `output/civic-voice/*.json` or `approvedFacts`).
  - Therefore, a quote printed only inside `buildOpinionSlice.js` `facts[]` would be flagged by Rhea as `(1) FABRICATED SPEECH` if quoted in the article body, and blocked by `cron-rhea-gate.js:676,711` (`intake-quoted-source`) if listed as `quoted-source` in `## INTAKE`.
- **`actionAsked` is safe to print as a fact:**
  - All 24 non-empty `actionAsked` strings in `output/civic-voice/*_c119.json` are third-person/imperative administrative requests (e.g., `"Schedule current cost, schedule, and local-trade oversight..."`, `"Produce the precise cleanup scope..."`), with no quotation marks or first-person speech. Appended via `' — and asked: ' + asked` inside `facts[]`, any figures in `actionAsked` (such as `$6M` in Terrence Mobley's statement) enter `approvedText` for `auditArticle` without masquerading as a direct quote.

### 4. Environment Weather Words
See Findings #3 and #4 above (tested across all of C118 and C119 `LifeHistory_Log.jsonl` and `neighborhood_texture_c{118,119}.md`). Note also that `neighborhood_texture_c118.md`'s `"a sense of activity in the air"` is cleanly dropped by the new pattern.

### 5. Safety — `prevTabRows` and Ticket Narrowing
- `prevTabRows` issue documented in Finding #1 and `ClearanceRate` rounding issue documented in Finding #2.
- **Ticket narrowing:** In C119 `LifeHistory_Log.jsonl`, 19 rows matched `\bticket\b`: 18 game-ticket lines (`framed an old ticket stub...` ×5, `traded an extra ticket...` ×8, `did not offer the extra ticket...` ×5) and 1 real citation line (`Street sweeper: parking ticket.`, past the 12-person cap). Across all rows of `LifeHistory_Log.jsonl` (C118–C119), the only rows dropped by `(?:parking|traffic|speeding) ticket` are those 3 game-ticket templates plus 1 dry-cleaning `"claim ticket"`.
- **Engine citation templates checked (`phase04-events/chaosCarsEngine.js:464-475,1144-1148` and `utilities/chaosCarsConfig.js:177-184,295-301`):**
  - `cop_car` `ticket` writes `"Cop car: ticket."` → still matched by `\bcop car\b` in `SAFETY_LINE` (`buildSafetySlice.js:121`).
  - `street_sweeper` `parking_ticket` writes `"Street sweeper: parking ticket."` → still matched by `(?:parking|traffic|speeding) ticket`.
  - The companion fine line written by `chaosCarsEngine.js:475` (`"[Money] the ticket cost $N..."`) does not match `SAFETY_LINE` on its own, though it is always paired in the same cycle with the `Cop car: ticket.` or `Street sweeper: parking ticket.` row.

### 6. Readers, Caches, and Tests
- Grepped `/root/gw-p131-cut6/scripts/` and `/root/gw-p131-cut6/lib/` for all old version strings (`TRANSIT-SLICE-4`, `ECONOMY-SLICE-5`, `ENVIRONMENT-SLICE-3`, `ENVIRONMENT-SLICE-4`, `OPINION-SLICE-2`, `FAITH-SLICE-4`, `SCHOOLS-SLICE-4`, `HOOD-SLICE-7`, `SAFETY-SLICE-6`) and old texts (`up, ... down`, `decided on ...` 200-char assumptions).
- **Result:** Only `scripts/beatSlices.test.js:259` pinned a version (`TRANSIT-SLICE-4`), and commit `73acbc24e` updated it to `TRANSIT-SLICE-5`. No other test, cache, or reader (including `cityFeedWriter.js` and `livedExperiencePacket*.js`) pins the old versions or old texts.
- **Test coverage note (for the test unlock):** `beatSlices.test.js` and `buildEconomySlice.test.js` do not yet have assertions exercising the new Cut 6 behaviors (`---` footer stop, school quality `was` deltas + pay, safety `was` + median pressure + `parking ticket` vs `ticket stub`, environment `**Weather:**` line + narrowed `WEATHER_WORDS`, economy `growth rate quickened/slowed; headcount up/down`, opinion whole `decision` + `actionAsked`).

---

## Checks Run (on `/root/gw-p131-cut6`)
- `node --check` on all 8 modified builders + `scripts/beatSlices.test.js`: **PASS** (`SYNTAX_OK`)
- `node /root/gw-p131-cut6/scripts/beatSlices.test.js`: **PASS**
- `node /root/gw-p131-cut6/scripts/beatSliceKit.test.js`: **PASS** (`39 passed, 0 failed`)
- `node /root/gw-p131-cut6/scripts/buildEconomySlice.test.js`: **PASS**
- `node /root/gw-p131-cut6/scripts/livedExperiencePacket.test.js`: **PASS**
- `node /root/gw-p131-cut6/scripts/livedExperiencePacketV2.test.js`: **PASS**
- `node /root/gw-p131-cut6/scripts/cron-rhea-gate.test.js`: **PASS**
- `node /root/gw-p131-cut6/scripts/newsroomSourcing.test.js`: **FAIL** at `:205` (`offices.officeRecords.length`: `0 !== 1` on `test_office_c999.json`) — pre-existing/unrelated to Cut 6 (`newsroomSourcing.js` was untouched in `8c2917481..47af5da62`).
