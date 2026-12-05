# Adversarial Review: Grok Desk-Scene Verified Fix Map

**Verdict:** REWORK
**Map reviewed:** `output/research-build/2026-12-05-grok-scene/fix-map.md` (and cards `group-a-work.md`, `group-b-community.md`, `group-c-culture.md`)
**Brief:** `docs/for-claude-review/2026-12-05-rb-brief-agy-grok-scene-fixmap.md`
**Scope:** Read-only audit against `scripts/`, `lib/`, `phase*/`, `docs/plans/`, `output/cron-compare/`, `output/beats/`, and git history. No code edited; no network or model calls.

---

## Blockers

### B1 — §2 rulings (`fix-map.md:44-47`): one ruling was reversed on 2026-12-04, one seat has no ruling, and one ruling is inverted
- **Severity:** blocker
- **Evidence:**
  - `fix-map.md:45` ("Nia's windowed captain's log withheld from the reporter (`buildNiaSlice.js:20-23`); her pack is the feed only (`:6-10`)"): `docs/plans/2026-12-04-nia-covers-undocked-whole.md:19,30` (`pipeline.127`) records the builder's 2026-12-04 ruling **reversing** this: **"Give her the log as record"** (`| 2 | The night as record: the pilot's log reaches Nia's night fact as record, not quote (undockedShowRecord.js nightFact :171-176; buildNiaSlice.js laneEntryFor) ... | es | not started — ruled 2026-12-04 |`).
  - `fix-map.md:44` ("Community programs on the faith / liaison / lives morning → 'his sheet tool' (builder 2026-11-23, `7109f6cf7`)"):
    - `7109f6cf7` (`scripts/buildFaithSlice.js:85-87`) covers **Faith** only (`"1 - keep it 2 go 3 go"`, `"programs are his sheet tool"`).
    - `d504b94cd` (`scripts/buildNeighborhoodSlice.js:67`) covers **Liaison / Maria** (`"go, do jordan and maria"`, `"Programs leave the morning (builder 2026-11-23); Community_Programs is her sheet tool"` — already noted as unchecked in `group-b-community.md:45`).
    - **Lives (`scripts/buildLivesSlice.js:1-60`)** was never part of `7109f6cf7` or `d504b94cd`, has no `Community_Programs` exclusion comment or builder ruling, and simply omits `Community_Programs` from `SEAT.tabs` (`buildLivesSlice.js:38`).
  - `fix-map.md:47` ("Seeds go to their own slice, not the trends audience (builder 11-27)"): commit `7fd9b881f` (2026-11-27) quotes the builder saying `"They go to their slice like I told you when we started"`, which is the ruling that `Story_Seed_Deck` rows belong on their beat slices (`scripts/seedRecord.js:3-6`) — where `seedRecord.js:32` already routes `celeste-tran`. What grok actually proposed in `docs/for-claude-review/2026-12-04-grok-trends-desk-scene.md:64` was: *"A seed that matches 'watched' or a tier should not put a colour week, a player, or the GM ahead of the audience"* (because `seedRecord.js:32` matches `"watched"` on sports seed `4be1c5fe`, putting 20 sports-week people ahead of `Undocked-Audience` at `seedRecord.js:82-96`).
  - `fix-map.md:46` ("Pulse slice 'words, never counts' (`buildPulseSlice.js:23`)"): grounded in `docs/plans/2026-10-03-citizen-pages-drive-canon.md:3,26` (`"builder go 2026-10-03 02:05 — six seams as written"`, *"never a published statistic... not '41% of pages mention rent'"*), though `buildPulseSlice.js:23,181-183` tightened that into `"words, never counts"` to prevent Celeste's stance line from printing counts.
- **Concrete failure scenario:**
  - **Input:** Implementers treat §2 as settled builder blocks and skip Nia's log, skip resolving `PRG-004` on Lives (`S3`), and leave sports-week `watched` seeds ahead of `Undocked-Audience` on `celeste-tran`.
  - **Wrong output:** `pipeline.127` Task 2 (explicitly ruled 2026-12-04) is treated as forbidden; Tamsin (`Lives`) stays blocked from naming `PRG-004` despite zero builder ruling; and `fix-map.md:47` argues against the opposite of what grok proposed on `trends`.

### B2 — S1 employer card (`fix-map.md:29`): `"card in a fact line"` drops silently on default `factCap=12`, bloats `voices` (532 people), misses 14 non-wired builders, miscounts `EmployerBizId` (655 vs 886), and version-bumping breaks `beatSlices.test.js:259`
- **Severity:** blocker
- **Evidence:**
  - **Default `factCap=12` drops appended fact lines:** `livedExperiencePacket.js:211` slices `creativeBrief.facts` to `prewrite.factCap || 12` (and `cron-desk-run.js:992,2269` uses the same `factCap || 12`). On disk in `output/cron-compare/*_slice_c118.json`, four wired slices with people leave `factCap` unset: `health_slice_c118.json` (35 facts, 17 people), `safety_slice_c118.json` (47 facts, 29 people), `transit_slice_c118.json` (28 facts, 39 people), and `oaks_beat_slice_c118.json` (15 facts, 5 people). `environment_slice_c118.json` sets `factCap: 12` (3 facts, 25 people).
  - **Bloat on large-roster wired slices:** `voices_slice_c118.json` has `532` facts and `532` citizens (`peopleCap: 532`, `factCap: 532` at `buildVoicesSlice.js:153`); `neighborhood_slice_c118.json` has `61` citizens (`peopleCap: 30`); `lifestyle_slice_c118.json` has `50` (`peopleCap: 30`); `trends_slice_c118.json` has `48` (`peopleCap: 40`); `food_slice_c118.json` has `48` (`peopleCap: 40`).
  - **14 builders bypass `wire()` (`beatSliceKit.js:310-324`):** All 24 entries in `cron-desk-run.js:61-86` (`BEAT_BUILDERS`) use `K.wire(SEAT)`, while 14 builders in `scripts/` do not: `buildNiaSlice.js` (`nia-rook`, `nia-rook-weekly`), `buildTanyaSlice.js`, `buildSimonSlice.js`, `buildEconomicSlice.js` (still read at `cron-desk-run.js:754`), `buildAnthonySlice.js`, `buildCivicDomainSlice.js`, `buildCivicOfficeSlice.js`, `buildEveningSlice.js`, `buildHalSlice.js`, `buildJaxSlice.js`, `buildPSlayerSlice.js`, `buildPulseSlice.js`, `buildSeasonFeelSlice.js`, and `sportsRecord.js` (called inside 4 wired `*Record` builders).
  - **Profile clip already exceeded:** `livedExperiencePacket.js:403,517` and `livedExperiencePacketV2.js:353` clip `profile` at 300 chars; C118 slices already hit `381` (`civic`), `327` (`food`), and `301` (`schools`) because `seedRecord.js:91`, `buildCivicSlice.js:88`, `buildFoodSlice.js:113`, and `buildSchoolsSlice.js:125` append `why` onto `profile`.
  - **Count error (`886` vs `655`):** Checking `output/simulation_ledger_snapshot.jsonl` (1,084 rows) against `output/beats/Business_Ledger.jsonl` (292 rows): `655` rows hold a resolving `BIZ-*` `EmployerBizId`, `231` hold `SELF_EMPLOYED`, `74` hold `UNTRACKED`, `124` are blank (`0` missing `BIZ-*`). `655 + 231 = 886`. `fix-map.md:29` cites `886/1,084` right before saying `SELF_EMPLOYED / UNTRACKED / blank print nothing`.
  - **Version-bump test break:** `beatSliceKit.js:337` checks `cached.version === seat.version` and `cached.seedsVersion === SEEDS.VERSION` (neither `cron-desk-run.js`, `livedExperiencePacket.js`, nor `worldViewCheck.js` checks `slice.version`). However, `scripts/beatSlices.test.js:259` hard-asserts `t.version === 'TRANSIT-SLICE-3'`, so bumping every `SEAT.version` breaks that test unless updated (whereas adding a shared `kitVersion` / `EMPLOYER_VERSION` check on `wire().load`, analogous to `SEEDS.VERSION`, avoids bumping 24 `SEAT.version` strings).
- **Concrete failure scenario:**
  - **Input:** `wire().build` appends 17–39 employer fact lines to `health`/`safety`/`transit` without raising `factCap` (or prepends them on `environment` with `factCap: 12` and 25 people), and adds ~400+ employer fact lines on `voices` (`532` citizens).
  - **Wrong output:** Appended employer cards are silently truncated by `.slice(0, prewrite.factCap || 12)` in `livedExperiencePacket.js:211` (and `cron-desk-run.js:2269`) on `health`/`safety`/`transit`/`oaks_beat`; prepended cards evict all 3 weather facts on `environment`; `voices` W1/W3 packets nearly double in size (`~950` facts) for citizens never interviewed. Adding employer cards only for the first `peopleCap` people (and raising `factCap` when set, or keeping employer metadata on a dedicated `candidate`/subject field rendered in `W1`/`W3` instead of `facts`) avoids both truncation and bloat.

---

## Fixes

### F1 — §0 premise (`fix-map.md:21`): false for 6 pre-Nov-25 C117 seat-file runs and all non-seat desks (`tanya-cruz`, `simon-leary`); `pipeline.124` timing note slightly off
- **Severity:** fix
- **Evidence:**
  - `cron-desk-run.js:221-222,557-562`: `ownWake` is set ONLY `if (SEAT_FILE)`. When `ACTIVE_WAKE_PACKAGE.seatFile` is absent, `cron-desk-run.js:562` sends `askText = livedPacket.prompt(inputPacket)` and `citizenVoice.js:297,359-371` runs with `ownWakeRun = false`, sending `inputPacket` (including `packet.known`) in `user`.
  - Inspecting all 44 C117/C118 `*_asks.json` and `*_packet.json` files in `output/cron-compare/`:
    - **C118 seat-file runs (21/21, Nov 30 – Dec 5):** Every ask carries `ownWake` (`ownWake === total`), and every landed quote has `claims.basis: "own-wake"`. (Commit `c4260bb48` landed `2026-11-25 02:49:57 -0600`.)
    - **C117 seat-file runs before Nov 25 (6 runs):** `business_c117_business-desk` (Nov 23), `civic_c117_lila-mezran` (Nov 23), `civic_c117_trevor-shimizu` (Nov 23), `civic_c117_angela-reyes` (Nov 24), `civic_c117_luis-navarro` (Nov 24), and `civic_c117_rachel-torres` (Nov 24) all have `ownWake=0` in `*_asks.json` and `lived-context` / `direct-reaction` in `*_packet.json` (`packet.known` WAS sent). (Grok's C117 citations for `kai-marston`, `mason-ortega`, and `undocked` all ran Nov 27–Dec 3, post-`c4260bb48`.)
    - **Non-seat desks (`tanya-cruz`, `simon-leary`, `elliot-marbury`, `selena-grant` in `scripts/newsroom-wake-packages.json`):** `tanya-cruz` and `simon-leary` ran `ownWake=0` in both C117 and C118 (`sports_c117_tanya-cruz`, `sports_c117_simon-leary`, `sports_c118_tanya-cruz`, `sports_c118_simon-leary`).
    - **Door-knock (`scripts/canvassDoors.js:142`):** Passes `ownWake` -> uses `wakeForInterview`, never `packet.known`.
    - **`--test-assignment` (`cron-desk-run.js:4135-4150`, `scripts/testReporterDay.sh:109-112`):** Calls `activateWakeContext` (`:221`), so `SEAT_FILE` is set from `ACTIVE_WAKE_PACKAGE.seatFile` even under `GODWORLD_TEST_PROMPT=bare`; `packet.known` is sent only when testing a non-seat package.
    - **Hypothetical `sourcing: 'street'` without `seatFile`:** Today all 9 `sourcing: 'street'` packages have a `seatFile` (so `ownWake` wins); without a `seatFile`, `packet.known` (the `life-line`/`page-line`/`exchange-line` at `livedExperiencePacket.js:919-924`) would reach the citizen.
    - **`pipeline.124` (`1650b3fac`, Dec 4 15:29:49):** `fix-map.md:21` says `"after the C118 runs"`, but two C118 runs (`culture_c118_ines-sorensen` and `undocked-digest_c118_nia-rook-weekly`, both Dec 5 09:15) ran *after* `1650b3fac`.
- **Concrete failure scenario:**
  - **Input:** A non-seat desk (`tanya-cruz`, `simon-leary`, or a future desk without `SEAT.md`) runs W2 (`cron-desk-run.js:557-562`), or someone audits pre-Nov-25 C117 packets assuming `ownWake`.
  - **Wrong output:** `packet.known` (populated at `livedExperiencePacket.js:926-934`, truncated to `8` facts + `profile` + `calendarFact`) IS what the citizen sees, bringing `S1` (missing employer on `profile`), `S3` (dropped `PlaceId`/`life.find` truncation), and `S7` (`calendarContext` dropping `First Friday: true` at `livedExperiencePacket.js:909`) back to life on the citizen side for non-seat desks.

### F2 — S2 & S3 (`fix-map.md:30-31`): bare share counts risk venue-headcount conflation in Rhea; `"simulation"` labels trip `FOURTH_WALL_TOKENS`; `PRG-*` names in `BIZ:` INTAKE risk minting fake businesses
- **Severity:** fix
- **Evidence:**
  - **Share-count conflation (`cron-rhea-gate.js:567-569`):** `auditArticle` (`livedExperiencePacketV2.js:817-821`) admits any share-count number placed in `approvedFacts`, and `buildTrendsSlice.js:194` avoids misreading by writing `'<N> citizens in <M> neighborhoods, C<cycle>: ...'`. If `S2` only appends a bare count (`×29`, `×80`), a writer can read it as 29 people in one congregation/room (`a count off from canon` under Rhea class 2).
  - **Field-sentence label leaks (`cron-rhea-gate.js:208-210`, `livedExperiencePacketV2.js:845-861`, `cron-desk-writer.js:1787`):** While Rhea retired general engine-word blocking (`cron-rhea-gate.js:211-214,261`), `FOURTH_WALL_TOKENS = ['simulation', 'simulated']` (`:208-209`) remains a **HIGH-severity fourth-wall flag**, `articleContamination.js:46-51` hard-fails on `in/from/on/by the Packet`, and `auditArticle` (`livedExperiencePacketV2.js:845-861`) flags `ENGINE_METADATA_LEAK` on `row \d+` etc. Any `S2` label using `"simulation"` (e.g., `"simulation field sentence"`) or raw tag tokens (`source:nbhdState|spot:quiet`) risks a Rhea fourth-wall block or writer verbatim-leak warning (`cron-desk-run.js:3495`).
  - **`EBMUD` (`BIZ-00019`) & `Community_Programs` (`PRG-*`) canon-door hazard (`articleContamination.js:31`, `ingestPublishedEntities.js:767-821`):**
    - `BIZ-00019` is `EBMUD` (`Business_Ledger.jsonl`). `articleContamination.js:31,211,233` blocks `\bEBMUD\b` as `real-oakland-leak` unless `EBMUD` appears in `JSON.stringify(writePacket)` — so if `S3` resolves `BIZ-00019` on a slice citizen who is later dropped by `peopleCap`, or only in slice markdown outside `writePacket`, `EBMUD` would fail contamination if echoed via `canon_search`/notes.
    - `world_summary_c118.md` contains neither `Ivy Hill Cafe` (`BIZ-00151`) nor `Fruitvale Summer Speed Series` (`PRG-004`) nor `Darrin Davis Youth Community Events` (`PRG-033/034`). Because Rhea does not receive `manifest.approvedFacts` (`cron-rhea-gate.js:537-541`) and `canon-name-check.js` scans only citizen ledgers, Rhea treats surfaced `PRG-*` venues as allotted texture (`:511`) expected to mint on INTAKE. At the canon door, `ingestPublishedEntities.js:767-821` reads **`Business_Ledger` only**, never `Community_Programs`, and `lib/articleIntake.js:59` accepts only `BIZ-\d{4,5}` or `-`.
- **Concrete failure scenario:**
  - **Input:** `S3` surfaces `PRG-004` (`Fruitvale Summer Speed Series`) or `PRG-034` (`Darrin Davis Youth Community Events — Fruitvale`); the writer emits `BIZ: Fruitvale Summer Speed Series | mentioned` (or `BUSINESSES NAMED: - NEW | Fruitvale Summer Speed Series | ...`).
  - **Wrong output:** `ingestPublishedEntities.js:810-820` finds no match in `Business_Ledger` and queues an existing `Community_Programs` program to be minted as a brand-new `Business_Ledger` row (`BIZ-00293`) with synthetic `Employee_Count: 6, Avg_Salary: 45000, Annual_Revenue: 500000` (`:923,950`).

### F3 — S4 `seedRecord.js` (`fix-map.md:32`): tightening `market` can zero out `mason-ortega` (C115, C118); `sharon-okafor` `spotted at` false hits missed; `Businesses` list is hood sample, not event actors
- **Severity:** fix
- **Evidence:** Directly counting `Story_Seed_Deck.jsonl` matches via `seedRecord.seedsForSeat` across C115–C118:
  - **`trevor-shimizu` (`seedRecord.js:24`, `traffic`):**
    - Current matches: **C115 = 5**, **C116 = 4**, **C117 = 5**, **C118 = 5**.
    - False hits on disk: `"foot traffic down"` (`06df47ce` C115; `71ad314b`, `223b0847` C118) and `"Edition coverage lifted the city: traffic ±0.0x..."` (`311e71c3` C115; `41d43e84` C116; `528a0b45` C117; `633fd806` C118).
    - Excluding `foot traffic` and coverage-tally `traffic [+-]`: **C115 = 3**, **C116 = 3**, **C117 = 4**, **C118 = 2** (keeping `838d69b3` `"Gridlock day — traffic index 85..."`, `19bd3864` Transit Hub, etc.). Dropping `traffic` blindly without keeping `traffic index` risks losing future non-gridlock traffic-index seeds.
  - **`mason-ortega` (`seedRecord.js:30`, `market`):**
    - Current matches: **C115 = 1** (`71c871d1` `"Rico Valez spotted at Vernon Street Market"`), **C116 = 2** (both `"food pantry serves neighbors in need"`), **C117 = 3** (`2f396a37` food pantry, `e7054318` `"Rockridge Garden Market (Rockridge)"`, `55a9367b` Tap Room), **C118 = 2** (`d3f37ee4` `"Lake Merritt First Friday Art Market (Lake Merritt)"`, `bab67ef3` `"Anthony Raines spotted at Ivy Hill Market"`).
    - Note `Business_Ledger.jsonl` classifies both `BIZ-00109 Vernon Street Market` and `BIZ-00150 Ivy Hill Market` as `Sector: "Retail"` (not food/restaurant; `Ivy Hill Market` has `Employee_Count: 0`).
    - If `market` is removed from `:30`: **C115 drops `1 → 0`**, **C117 drops `3 → 2`**, **C118 drops `2 → 0`**. If tightened only to exclude `Art Market|Garden Market` (while keeping `spotted at ... Market`), C115 stays `1`, C117 drops `3 → 2`, C118 drops `2 → 1` (`bab67ef3`). Also note **`maria-keen` (`seedRecord.js:33`)** has `market` too (`71c871d1` C115, `e7054318` C117, `d3f37ee4` & `bab67ef3` C118).
  - **`sharon-okafor` (`seedRecord.js:31`, `nightlife` & `spotted at`):**
    - Current matches: **C115 = 3**, **C116 = 7**, **C117 = 4**, **C118 = 5**.
    - Removing coverage-tally `nightlife [+-]` (`311e71c3`, `41d43e84`, `528a0b45`, `633fd806`): **C115 = 2**, **C116 = 6**, **C117 = 3**, **C118 = 4**.
    - `fix-map.md:32` omits `group-c-culture.md:44` (`spotted at` matching `Ivy Hill Market` and `Dillon Clinic` in C118, `Presti Accounting` / `OARI` in C115, `Parkridge Cleaners` / `Marine Systems` / `Jade Thread Tailors` in C116). Tightening `spotted at` away from non-nightlife venues drops **C115 `2 → 0`**, **C116 `6 → 3`**, **C117 `3 → 1` (or `2` w/ Tap Room)**, **C118 `4 → 2`** (`Kelley Family Block Party` + `Dario's Bar`).
  - **Seed `Businesses` card & roster join (`fix-map.md:32` citing `seedRecord.js:64-66,80-95`):**
    - `seedRecord.js:17-18` warns: *"never the business list — that is the hood's businesses, not the event"*. In C118 `Story_Seed_Deck.jsonl`, `19bd3864` (`Fruitvale Transit Hub Phase II`) carries `Businesses: "BIZ-00271 Masa & Vine; BIZ-00292 Gurdwara Singh Sabha Fruitvale"`, and `49d7a071` carries `Da Dough; Temescal Community Health Center`.
- **Concrete failure scenario:**
  - **Input:** Implement `fix-map.md:32` by deleting `market` on `mason-ortega` and adding `Business_Ledger` + `Employment_Roster` joins for every `r.Businesses` entry on `seedRecord.js:64-66,80-95`.
  - **Wrong output:** Mason loses his only C115 seed (`1 → 0`) and all C118 seeds (`2 → 0`), while `19bd3864` (`Fruitvale Transit Hub Phase II`) attaches a restaurant and a gurdwara's staff as transit-hub participants.

### F4 — §4 (`fix-map.md:55`): three items filed as `"new engine data or numbers"` are already stored or deterministically derivable
- **Severity:** fix
- **Evidence:**
  - **`hospital intake cause (IntakeType blank)`:** `output/beats/Care_Justice_Census.jsonl` already stores 6 typed `IntakeType` rows per neighborhood per cycle (`injury`, `illness`, `heat`, `mental-health-crisis`, `substance-treatment`, `unclassified`) alongside `all`; `beatSliceKit.js:526` discards them (`IntakeType === 'all'`), which `group-a-work.md:44` already filed as **(a) / S6**. Meanwhile `output/beats/Hospital_Ledger.jsonl` has a populated `Cause` column (`"a workplace accident"` on `H-C105-POP-00194`) which `buildHealthSlice.js:114` already reads, even though `Hospital_Ledger.IntakeType` is `""`.
  - **`the month on an output file`:** `phase01-config/advanceSimulationCalendar.js:55-99` computes `simMonth` deterministically from `cycle` alone (`cycleOfYear = ((cycle - 1) % 52) + 1`; C14–C17 = April, so C118 = 14 → April), requiring zero new engine state (parallel to `simYearFromCycle` in `lib/citizenDerivation.js`).
  - **Weather city fields:** `output/world_summary_c118.md:3` already stores `NW 8 mph`, `humidity 53`, `visibility 10`, which `buildEnvironmentSlice.js:41-43` ignores (`group-c-culture.md:94` filed as **(a, tiny)**).
- **Concrete failure scenario:**
  - **Input:** An engineer skips `Care_Justice_Census` typed intake rows and skips adding month/extra weather lines to `calendarContext`/`buildEnvironmentSlice.js` because §4 labels them engine-blocked `(c)`.
  - **Wrong output:** Already-stored data (`Care_Justice_Census` breakdown, `world_summary` wind/humidity/visibility) and deterministic cycle-calendar math (`advanceSimulationCalendar.js:55-99`) wait indefinitely on an unnecessary engine change.

### F5 — Dropped findings from `group-a`, `group-b`, and `group-c` missing from `fix-map.md`
- **Severity:** fix
- **Evidence:** Comparing the three cards against `fix-map.md:27-40`:
  1. **`group-a-work.md:89` (Cross-desk seam 5):** Shared own-week helper for roster people on `transit`, `safety`, `health` (following `buildEconomySlice.js:150` / `buildFoodSlice.js:98-101`) — completely absent from `fix-map.md`.
  2. **`group-a-work.md:36` (Food):** `BIZ-00100 Oakland Casino Town` (`Sector: "Nightlife & Entertainment"`) rides `buildFoodSlice.js:36` (`FOOD_SECTOR` matches `nightlife`) — unrecorded in `fix-map.md`.
  3. **`group-c-culture.md:35,41` (Lifestyle):** `output/carry_forward_c117.json` and `carry_forward_c118.json` (`PREV_EVENING_JSON`) hold `crowdHotspots`, `eveningSafety`, `eveningTraffic`, `foodTrend`, `topCrowds`, `fastFood`, `nightSpots`, `famousSeen` (with `bizId`) unread by `buildLifestyleSlice.js`; also 3 C118 Oaks game results in `Oakland_Sports_Feed.jsonl` (`group-c-culture.md:41`). Both missing from `fix-map.md`.
  4. **`group-c-culture.md:55-56,78,79` (Trends & shared):** Watcher lines (`evening:watched` 16 / `watchedSports` 5 + stale header `buildTrendsSlice.js:22-23`), `Seniors`/`Sick`/`Unemployed` omitted from hood moves (`trends:137,143`), **`S6` shared name-in-line → ledger resolver** (deduping against the 6 duplicate names in 1,084 rows; `lifestyle:71-72` & `trends`), and duplicated `add()` closures (`arts:36-42`, `lifestyle:75-81`, `trends:149-156`). All missing from `fix-map.md`.
  5. **`group-b-community.md:11-12,18` (Faith):** `MembersList` POPIDs (`buildFaithSlice.js:102`), `Faith_Organizations` → `Business_Ledger` join (`BIZ-00082`, `K.bizCard`), and `Interfaith Council` (2 events, 0 org rows) missing from `fix-map.md:40`.
  6. **`group-b-community.md:32,34` (Education):** Hood enrollment/SQI on person's card (`buildSchoolsSlice.js:121-130`) and superintendent `workerWake.js:292-295` missing prior baseline (`output/beats/prev/`) — missing from `fix-map.md`.
  7. **`group-b-community.md:41,44` (Liaison):** `MigrationIntent` (`planning-to-leave`) in `simulation_ledger_snapshot.jsonl` and sick/unemployed + Rockridge skip (`buildNeighborhoodSlice.js:79-82`) missing from `fix-map.md:40`.
  8. **`group-b-community.md:55` (Lives):** Household rent/income/solo unread (`buildLivesSlice.js:300-313,440-445`) missing from `fix-map.md`.
  9. **`group-b-community.md:67-68` (Opinion):** Mayor's two passes (16 gavel / 16 open) (`buildOpinionSlice.js:78`) and official's week using their decision rather than `Civic` pool line (`:88-96`) missing from `fix-map.md:40`.
  10. **`group-b-community.md:74` (S3 blind spot on seeds):** `seedRecord.js:84-92` sets `why = evs[i]` directly from `Story_Seed_Deck.CitizenEvents` without touching `LifeHistory_Log`, so `S3` must join back by `popid + text` to resolve `PlaceId`/`WithPopId`/share count for seed-led citizens.
- **Concrete failure scenario:**
  - **Input:** An implementation pass executes `fix-map.md` §1 and line 40 as the complete vetted backlog from the 15 grok notes.
  - **Wrong output:** Ten vetted `(a)`/`(b)` fixes (including `carry_forward` evening fields, roster own-week lines on `transit`/`safety`/`health`, `trends` watcher/Seniors-Sick-Unemployed, `S6` name resolver, and `seedRecord.CitizenEvents` join for `S3`) are silently dropped.

---

## Notes

### N1 — `schoolHooks` and `faithHooks` dead code confirmed (`fix-map.md:40`)
- **Severity:** note
- **Evidence:** `buildSchoolsSlice.js:45` defines `schoolHooks` and passes `hooks: []` at `:168-171`; `buildFaithSlice.js:72` defines `faithHooks` and passes `hooks: []` at `:133`. Removing or explicitly commenting them as retired is safe.

### N2 — `EBMUD` (`BIZ-00019`) and `world_summary_c118.md` header checks
- **Severity:** note
- **Evidence:** Verified `BIZ-00019` (`EBMUD`) is the sole `Business_Ledger.jsonl` match for `articleContamination.js:26-33` (`REAL_OAKLAND`), and `articleContamination.js:31` guards it with `groundedBy: /\bEBMUD\b/i` against `JSON.stringify(writePacket)`. As long as any `S3` place name lands inside `writePacket` (not only slice markdown or a dropped candidate), `EBMUD` stays grounded.
