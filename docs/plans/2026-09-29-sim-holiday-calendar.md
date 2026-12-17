---
title: Sim holiday calendar — seasons and cycles, world-born holidays
created: 2026-09-29
updated: 2026-10-02
type: plan
tags: [engine, calendar, draft]
sources:
  - Builder direction 2026-09-29 (engine-sheet session, after the tax-day ruling)
  - phase02-world-state/getSimHoliday.js — the cycle-of-year holiday table
  - phase01-config/advanceSimulationCalendar.js — Creation Day at cycle-of-year 48
pointers:
  - "[[plans/2026-09-21-care-and-justice-system]] — tax day (engine.271) sits on this calendar"
  - "[[SIM_DOCTRINE]] — canon beats real-world priors"
  - "[[index]] — registered same commit"
---

# Sim holiday calendar

**Goal:** the sim's calendar runs on seasons and cycles, not a 12-month year, and its holidays are a small set of basic shared ones plus holidays born in the world itself — so stories stay in the sim.

**ROLLOUT:** engine.273.

## Builder direction (2026-09-29)

- **Seasons and cycles, not months.** The sim does not run on a 12-month year; aligning months to it can collide with when the builder plays the sports entries. Major holidays align cycle-to-week.
- **Nothing sports-driven is hardcoded as a holiday.** "Opening Day" cannot be engine code — the two teams are not run by the engine.
- **Real-world storylines as little as possible.** Drop the real-world political and heritage observances (the table carries e.g. MLK Day, Black History Month, Presidents Day, Pride Month, Memorial Day, Cinco de Mayo). Keep basic shared ones: New Year, Valentine's, Easter, Halloween, Thanksgiving, Christmas, New Year's Eve.
- **Add world-born holidays that celebrate the world and its accomplishments.** Creation Day already is one (cycle-of-year 48, the world's founding anniversary — `advanceSimulationCalendar.js:164`). Candidates from the builder: the week the world began running on its own, the week the court system opened, the week at Cycle 79.
- **Tax day** (engine.271) is a cycle with no holiday and low engine activity.
- **The contamination test (clarified 2026-09-29).** Loosely mentioning a month is not contamination. Contamination is a month or holiday that *directs* something (an engine branch, a cron, an agent or skill instruction), or any use of a holiday the world doesn't honor. Scope covers engine, crons, agents and skills under that test.
- **Keep list extended (2026-09-29):** Mother's Day, Father's Day, First Friday are kept. St Patrick's, Earth Day, Summer Festival drop. Faith: Easter (and Christmas) are on the keep list; the rest of the automatic real-world holy-day calendar needs decisions, under the rule *more sim storylines, less real-world influence*.

**Canon guard (engine-sheet):** a world-born holiday is named and told in-world only. The builder, the assistant, crons and the build are never named or implied in a holiday's name, text or story — they are marked by what the world gained that week (e.g. "the week the court opened"), per the never-reveal-the-builder rule and canon-leak-guard.

## Tasks

### Task 1 — inventory (codex, read-only)

- **Files:** every file in `phase*/`, `utilities/`, `lib/`, `scripts/`, `.claude/agents/`, `.claude/skills/`, `docs/media/` that names a holiday, a month, or a real-world observance.
- **Steps:** list the calendar source (`getSimHoliday.js`, `advanceSimulationCalendar.js`, `Simulation_Calendar` tab) and every hardcoded holiday or month read elsewhere, with file:line, what reads it, and what it changes (engine effects, story seeds, desk prompts). Classify each holiday: keep (basic shared) · drop (real-world political/heritage) · sports-driven (remove from engine) · world-born (keep/extend). Flag every month-name dependency.
- **Output:** [[research/2026-09-29-codex-holiday-calendar-inventory]] (filed from the review inbox 2026-09-30, engine-sheet, when Task 2 was handed over).
- **Status:** [x] inventory landed 2026-09-29; verified by research-build (outcome below).

#### Task 1 outcome — research-build ruling (2026-09-29)

**Verdict:** adopt the inventory as the Task 2 source map, plus the additions below. Scope is engine hardcoding (`phase*/`, `utilities/`, `lib/`, and scripts that read `Simulation_Calendar` fields as contracts). The inventory's §Media / agent instructions is out of scope, except edition validators: the `validateEdition.js` month guard must survive.

**Verified against code:**
- Holiday table: 34 flags, positions and line numbers exact (`getSimHoliday.js:21-109`).
- Calendar writer fields and sheet row 2 (`advanceSimulationCalendar.js:180-220`).
- Creation Day fires twice at position 48: holiday flag plus `S.isCreationDay`.
- Sports boundary is feed-only (`applySportsSeason.js:3-20`).
- Five helpers have zero callers: `getMonthFromCycle_`, `getSimMonthFromCycle_`, `getHolidayPriority_`, `isCreationDay_`, `getCreationDayAnniversary_`.
- 5/5 sampled consumer citations are exact.
- Codex's `S.seasonalStorySeeds` correction holds.

**Missed engine readers (add to Task 2 scope):**
1. `phase06-analysis/filterNoiseEvents.js:50-54,102-135`
   - `OpeningDay` hardcode (`:126`) keeps sports events through the noise filter.
   - Priority and holiday neighbourhood keep events through the filter.
   - First Friday and Creation Day have their own branches.
2. `phase08-v3-chicago/applyCycleRecovery.js:38-41,70-80,131-140`
   - `bigCelebrations` name list (oaklandpride, artsoulfestival, newyearseve, independence) and `oakland` priority raise the recovery thresholds.
   - Three of the four names are in the drop bin.
3. `phase02-world-state/updateTransitMetrics.js:123-124`: any holiday other than none sets transit `dayType='holiday'`. This branch does not check names, but its fire rate changes as the table shrinks.
4. `phase05-citizens/generateCivicModeEvents.js:428`, `generateMediaModeEvents.js:379`: priority major/oakland adds +0.02 to the event chance. These depend on the priority metadata.

- Pass-through only: `generateCrisisBuckets.js:345-346,490`, `lib/mags.js:99`, `finalizeWorldPopulation.js:213`, `utilities/cycleModes.js:248,324,375`.
- Stale, not in scope: `utilities/godWorldDashboard.js:190` reads a World_Population `isFirstFriday` column that `finalizeWorldPopulation.js:195` says was removed.

**Mechanism guidance for Task 2 (engine-sheet's call):**
- Month-keyed tables are timing curves, not holidays: weather climate, academic calendar, economy/media month gates, generational month gates, faith `HOLY_DAYS`. Rekey them to cycle-of-year or season ranges rather than deleting them. What leaves is the English month name as output.
- Keep one priority table. The live table is `getSimHoliday.js:137-191`; `:351-375` is dead.
- `OpeningDay`: every branch, now including `filterNoiseEvents`, either reads the sports feed (`S.sportsFeedEntries`) or is deleted. No fixed cycle.

**Builder calls — resolved 2026-09-29:**
- Mother's Day, Father's Day and First Friday are kept. St Patrick's, Earth Day and Summer Festival are dropped.
- First Friday moves from "first cycle of each old month" to a cycle cadence (engine-sheet sets the cadence).
- Faith: Easter and Christmas stay. For the rest of `HOLY_DAYS`, Task 2 brings the list to the builder for decisions, under *more sim storylines, less real-world influence*.
- Dropped holidays' content pools are **deleted**, not left dormant. The inventory notes that a reused pool could still expose dormant text.

#### Task 1 review — the contamination test applied beyond the engine (research-build, 2026-09-29)

The test: a month or holiday that *directs* a cron, agent or skill, or any use of a holiday the world doesn't honor. Loose mentions pass.

**Directive contamination found (fix in Task 2's build, engine-sheet executes):**
1. `.claude/agents/culture-desk/IDENTITY.md:28` and `LENS.md:184`: the desk's editorial-stance example is "a Fourth of July that feels different". Swap it for an honored or world-born moment.
2. "Summer Festival" is the model holiday label in `letters-desk/RULES.md:53`, `sports-desk/RULES.md:43` and `culture-desk/RULES.md:42`. It is now dropped, so swap the example for an honored holiday.
3. `.claude/skills/write-supplemental/SKILL.md:58`: "If Rosh Hashanah is happening across three neighborhoods, a culture piece acknowledges it" directs a real-world observance. Swap it for a sim storyline; this follows the faith ruling.
4. `scripts/buildInitiativePackets.js:103`: "5 deliverables due September 15" is a hard calendar deadline in a packet that `run-cycle/SKILL.md:150` still builds. Convert it to a cycle or drop the date.
5. The engine's month reaches agents through `scripts/buildWorldSummary.js:198` ("Month N"), the month name in `buildDeskPackets.js:511-558`, and the workspace headers in `buildVoiceWorkspaces.js:406` and `buildInitiativeWorkspaces.js:72` (both legacy per `city-hall/SKILL.md:365-368`). These carry whatever the engine emits: they drop the month when `monthName`/`simMonth` leave output, and season stays.

**Checked and passing (loose or guard):**
- Martin Luther King Jr. Way is a street (`freelance-firebrand`).
- The mayor's "Oakland pride" is a word, not the holiday.
- The script hits for "independence rule" and "quiet pride" are not holidays.
- The April, "January Tuesday" and October voice examples are loose mentions.
- First Friday appears across the culture desk and skills; it is now honored.
- `dispatch/SKILL.md:228` "First Friday in October" is loose.
- Forbidden-date examples and `validateEdition.js` month checks are guards, so keep them.
- Codex's script coverage held: the six extra script files a sweep flagged are all false positives.

#### Task 1 review — kimi (2026-09-29)

**Verdict: agree.** Restored by research-build from kimi's report; its first write was overwritten by a concurrent research-build edit.
1. The 4 missed readers are verified and exact:
   - `filterNoiseEvents.js`: `:126` OpeningDay keep; `:130-135` priority/neighbourhood keep; `:102-117` First Friday / Creation Day branches.
   - `applyCycleRecovery.js`: `:70` bigCelebrations (3 of 4 names in the drop bin); `:77-81` oakland-priority threshold raise.
   - `updateTransitMetrics.js:123-124`: any holiday other than none sets `dayType='holiday'`.
   - `generateCivicModeEvents.js:428` and `generateMediaModeEvents.js:379`: +0.02 chance.
2. The 5 zero-caller helpers are confirmed, with no callers in `phase*/ utilities/ lib/ scripts/`.
3. The sweep found 4 additions of the same kind in `utilities/`, none contradicting the ruling:
   - `ensureTransitMetrics.js:510-511`: consumes the holiday `dayType` (transit ×0.4).
   - `neighborhoodPulseMap.js:51`: the FirstFriday tag pulses attractiveness/vitality.
   - `bylineEngine.js:140,632`: firstfriday seed type sets the dispatch format.
   - `loadEventContentLedger.js:44-45`: holiday/firstFriday/creationDay source tags (pass-through).
   - False positives cleared: `initiativePhaseContract.js:722` ("observation holiday" is a grace-period metaphor) and `restoreCarryForward103.js` (fixture data).

### Task 2 — design (engine-sheet, after the inventory)

- The new cycle-of-year table, world-born holidays with in-world names (builder confirms names and weeks), tax-day week, and the removal list. Advisor + outside review before build.

#### Task 2 design (engine-sheet, 2026-09-30 — wave 1 LIVE PROD @128, wave 2 LIVE PROD @129 = `28a77d0c`, first live fire C110 2026-10-04; wave 3 offered to research-build)

**Read-before (2026-09-30, code).** `getSimHoliday_` (`getSimHoliday.js:15-112`) and `getSimHolidayDetails_` (`:129-191`) are the only live sources; `isFirstFridayCycle_` (`:208`) has one caller (`advanceSimulationCalendar.js:151`), which also carries its own fallback list (`:154-156`). Zero callers: `isCreationDay_` `:224`, `getCreationDayAnniversary_` `:242`, `getMonthFromCycle_` `:297`, `getSimMonthFromCycle_` `:324`, `getHolidayPriority_` `:351` (grep over `phase* utilities lib scripts dashboard`). Reach of the names the build touches: `OpeningDay` 45 files; the Christmas flag literal `'Holiday'` 91 hits in 63 files; `S.monthName` is written (`advanceSimulationCalendar.js:212`) and read by nothing — the English month reaches output through `buildCyclePacket.js:102` (`getMonthName_Packet_` `:1140`), `buildDeskPackets.js:513-529`, and `buildWorldSummary.js` ("Month N" in the calendar line). Absolute Cycle → year position is `((c − 1) % 52) + 1` (`advanceSimulationCalendar.js:55`): C79 → position 27, C110 → 6.

**The table (engine, one source).** `getSimHoliday.js` holds one `SIM_HOLIDAYS` object keyed by year position → `{ name, label, priority, neighborhood, type }`; `getSimHoliday_` and `getSimHolidayDetails_` read it; the metadata map at `:137-181` and the dead helpers above are deleted.

| Pos | Flag | Label (output) | Priority | Hood | Basis |
|---:|---|---|---|---|---|
| 1 | `NewYear` | New Year | major | Downtown | keep list |
| 7 | `Valentine` | Valentine's | minor | — | keep list |
| 15 | `Easter` | Easter | major | — | keep list |
| 19 | `MothersDay` | Mother's Day | minor | — | keep list (2026-09-29) |
| 25 | `FathersDay` | Father's Day | minor | — | keep list (2026-09-29) |
| 44 | `Halloween` | Halloween | major | Temescal | keep list |
| 47 | `Thanksgiving` | Thanksgiving | major | — | keep list |
| 48 | `CreationDay` | Creation Day | major | Oakland | world-born, standing (priority unchanged) |
| 51 | `Holiday` | Christmas | major | — | keep list — flag value unchanged (91 reads), label carries the name |
| 52 | `NewYearsEve` | New Year's Eve | major | Downtown | keep list |
| 12, 26, 33, 38 | `SpringEquinox`, `SummerSolstice`, `BackToSchool`, `FallEquinox` | as today | minor | as today | **held pending builder confirm** (not on the keep list, never named as a drop — kimi F18) |
| 50 | `Hanukkah` | Hanukkah | cultural | — | **held with the faith list** (part of the real-world holy-day calendar the builder reserved — kimi F19) |
| *builder* | world-born | *builder names* | oakland | *builder* | reserved, below |

Everything else in today's table leaves it: the real-world political and heritage observances, St Patrick's, Earth Day, Summer Festival, `OpeningDay` (sports-driven — the teams are not engine-run), The three season markers, `BackToSchool` and `Hanukkah` stay until the builder confirms (morning list 2026-09-30). 34 flagged weeks become 15 in wave 1 (10 kept + 5 held), then 10 plus the world-born ones once confirmed.

**Priority `oakland` becomes the world-born tier.** Today it holds only dropped names (`OpeningDay`, `OaklandPride`, `ArtSoulFestival`, `SummerFestival`, `EarthDay`); every new world-born holiday takes it. Creation Day stays `major` — moving it would change what its week does, which nobody ruled. The readers that key on priority (`generateCivicModeEvents.js:428`, `generateMediaModeEvents.js:379` +0.02; `applyCycleRecovery.js:77-81` threshold raise; `filterNoiseEvents.js:130-135` keep) keep working on the key without a rename — the tier means "the city's own days."

**World-born holidays — reserved, builder names them.** From the builder's candidates: *the week at Cycle 79* → position 27 (C79 = Y2C27); *the week the court system opened* and *the week the world began running on its own* → positions set from the in-world Cycle each happened, which the builder confirms. Names are in-world only, marked by what the world gained that week, never by who built it (canon guard above). Until named, no slot is emitted — the table ships with the ten above.

**First Friday cadence (engine-sheet's call, ruled 2026-09-29).** Every fourth week from position 2: 2, 6, 10, … 50 — 13 a year, `position % 4 === 2`. Three copies of the old list exist (`getSimHoliday.js:209`, `advanceSimulationCalendar.js:156`, `scripts/buildDeskPackets.js:536` — kimi F14): the engine keeps one (`isFirstFridayCycle_`), the writer's fallback goes, and the desk-packet builder (Node, cannot call the GAS global) uses the same formula and reads Creation Day from the calendar row's holiday flag, not `=== 48` (`:538`) — with a test asserting engine and script agree on all 52 positions. Otherwise desk context would follow the old cadence on 16 positions while the engine follows the new. The cadence touches no keep-list position, so a First Friday never shares a week with a kept holiday.

**Creation Day, one form.** `S.isCreationDay = (S.holiday === 'CreationDay')` in the writer; the separate `cycleOfYear === 48` test goes. Behaviour-preserving, full stop: the two are co-extensive while the table keeps 48, and only five readers check both, each as an OR guarding one effect (`applySeasonWeights.js:333`, `calendarChaosWeights.js:122`, `calendarStorySeeds.js:112`, `storyHook.js:605`, `applyCityDynamics.js:399`) — no reader double-applies (kimi F12). The OR guards stay as they are.

**Months: English names leave output; the month index stays as a rhythm key.** Deliberate departure from §Task 1 outcome's "rekey to cycle-of-year or season ranges": re-keying changes no value, only churn, so the index stays and is re-derived from year position as today. `S.simMonth` / `S.month` (1–12, derived from year position) keep driving the timing curves — climate, academic calendar, economy and media gates, generational month gates, faith — whose values do not change in this build; re-keying them to year-position ranges is identical behaviour for churn. What goes: `S.monthName` (no reader); the English month in `Cycle_Packet` (`buildCyclePacket.js:102`, `getMonthName_Packet_`), desk base context (`buildDeskPackets.js:513-551` and its `--month` override), and the world-summary calendar line — each replaced with season + `Y<n>C<m>`; month prose inside engine content pools ("October spirit" `generateGenericCitizenMicroEvent.js:230`, "January" `generateCitizensEvents.js:1910`, "June wedding" `generationalEventsEngine.js`, "June gloom" `applyWeatherModel.js:122`, "October Dark" `buildEveningMedia.js:156`, election "November" `runCivicElectionsv1.js:23,63`) rewritten to season or cycle wording. `Simulation_Calendar` column B stays numeric (sheet contract, rhythm key). The named sites are examples; **the rule is enumerable**: every English-month string literal in `phase*/ utilities/ lib/` outside tests — 47 raw hits in 22 files at 2026-09-30 (kimi reproduced; 17 of them sit in structures wave 1 deletes) (`grep -rnE "['\"\`][^'\"\`]*\b(January|…|December)\b" phase* utilities lib --include=*.js`, comments and `*.test.js` excluded) — is rewritten to season/cycle wording, classified a guard or parser, or classified a **false positive** ("March participants" is the verb, `textureTriggers.js:278`, and dies with its dropped branch) in the build notes, one line each. The reporter style samples in `utilities/rosterLookup.js:116,164,187,221,242` ("October 23rd. Morning. Coliseum…") are directive — they teach desk voice month-dated openers — and are rewritten, never classed as guards. The election "November" at `runCivicElectionsv1.js:23,63` is comment text (the window itself is cycle-keyed, `:62-64`): comment hygiene in the same pass. The engine.222 month gates (`economicRippleEngine`, `mediaFeedbackEngine`) emit no month words (grep 0) and stay timing curves. Guards stay untouched: `validateEdition.js` month checks, `editionParser`, `canon-name-check`, forbidden-date examples in agent rules. **The label reaches output:** `Cycle_Packet`, desk base context and the world-summary calendar line print the holiday's `label` ("Christmas"), never the flag (`Holiday`), which today reaches the newsroom as `holiday=Holiday`.

**Readers (the sweep).** Every branch, list entry and content pool keyed only on a dropped flag is deleted (builder: pools are deleted, not left dormant); every `OpeningDay` branch is deleted (sports effects come from the sports feed, `applySportsSeason.js:3-20`). `filterNoiseEvents.js:120-127` keeps sports events by the feed's own phase only in `championship`/`playoffs`/`post-season` (`applySportsSeason.js:97,378-388`); with the `OpeningDay` keep (`:126`) gone, an opening-week game loses calendar protection and counts toward domain caps like any regular-season event (kimi F21) — a stated consequence, no feed route added; orphan aliases the source never emits (`LunarNewYear`, `BlackFriday`, `ValentinesDay`, `WinterSolstice`) are deleted; `applyCycleRecovery.js:70` `bigCelebrations` keeps `newyearseve` only. The inventory's reader table (`docs/research/2026-09-29-codex-holiday-calendar-inventory.md` §Engine consumers, plus the four readers in §Task 1 outcome and kimi's four in `utilities/`) is the checklist; each file is a line in the build notes.

**Build in three waves, each its own commit and proof.**
1. **Source** — the table, the First Friday cadence, Creation Day's one form, `S.monthName` and the packet/desk/summary month names, dead helpers. This is the only wave that changes behaviour (dropped holidays stop firing). Bench: the sandbox sits at C110 = position 6 (old `BlackHistoryMonth`, a First Friday under both cadences); two forward fires cover it — C111 = position 7 (`Valentine`, kept: flag + label emitted) and C112 = position 8 (`PresidentsDay`, dropped: `none`, no First Friday). Assert flag, label, `S.isFirstFriday`, and the `Cycle_Packet` / desk calendar lines (season + `Y<n>C<m>`, no month name); 0 new `Engine_Errors`. Resync from live first if a live fire has landed.
2. **Reader sweep** — every dropped-name hit is classified in the build notes. **Default: flag-gated** (reachable only through a guard keyed on a name the new source never emits — dead after wave 1, deletion neutral); the pools and venue lists at `buildCityEvents.js:300-379`, `buildEveningMedia.js:124-131`, `storyHook.js:434-439`, `runCivicRoleEngine.js:219-220` and `buildNightLife.js:183` are all flag-gated (kimi F1–F5, verified: e.g. `buildCityEvents.js:505-528` draws each pool under `if (holiday === ...)`). **Always-reachable is the exception, proven per line:** the one confirmed is month-keyed, not flag-keyed — `runYouthEngine.js:63`, `ACADEMIC_CALENDAR[2]` emits `'black history month'` as a school-wide event every year off `S.simMonth`; the entry is deleted (the month keeps `'winter formal dances'`). `applyCycleRecovery.js` carries three more dead lists beyond `bigCelebrations`: `culturalFestivals` (`:82`, all four dropped — branch deleted), the `stpatricksday` half of `:88`, and the `openingday` threshold (`:131` area). Flag-gated deletions are neutral; the proof is structural — the reviewer checks each deleted line's guard against the new table — plus every touched file's existing suite green. There is no whole-engine Node harness to replay 52 positions (checked: none in `scripts/`), so none is claimed. Always-reachable deletions (today: `runYouthEngine.js:63`) and the month-prose rewrites are the named **non-neutral** list: they change pool lengths and so rng outcomes, ruled by the builder (pools deleted, not dormant), and ship in a separate commit from the neutral deletions so each proof stays clean.
   **Wave 1 build scope (engine-sheet, 2026-09-30).** Files: `phase02-world-state/getSimHoliday.js` (the `SIM_HOLIDAYS` table — 10 kept + 5 held rows, metadata for each copied unchanged from today's map, plus `label`; `getSimHoliday_`/`getSimHolidayDetails_` read it, details carry `label`; `isFirstFridayCycle_` = `position % 4 === 2`; the five zero-caller helpers and the `:137-181` map deleted; a `typeof module` export guard so Node scripts load the same table and formula — one source, no copied list); `phase01-config/advanceSimulationCalendar.js` (fallback FF list `:154-156` gone; `isCreationDay` from the flag; `monthNames`/`S.monthName` gone; `S.holidayLabel` published); `phase10-persistence/buildCyclePacket.js` (`:102` month line and `getMonthName_Packet_` `:1140` gone; the holiday line prints the label); `scripts/buildDeskPackets.js` (`:513-551` month names and `--month` override gone; FF and Creation Day from the exported table and the calendar row's flag; the holiday printed as its label); `scripts/buildWorldSummary.js` (`:198` calendar line: `Y<n>C<m>`, season, holiday label — no Month/Day); `scripts/buildVoiceWorkspaces.js:406`, `scripts/buildInitiativeWorkspaces.js:72` (drop `baseContext.month`). New test file `scripts/simHolidayCalendar.test.js` (named here): all 52 positions against the table; 13 First Fridays at `% 4 === 2`, none on a kept holiday; `Holiday` → label `Christmas`; desk-packet derivation equals the engine's for all 52; the deleted helpers absent; no English month name in `Cycle_Packet` calendar lines or desk base context. Month prose in content pools and the reader sweep are wave 2, not here.
   **Wave 1 built and BENCH-PROVEN (2026-09-30).** Commit `df3173cd` (codex build; engine-sheet review fixes: held labels spaced, a pre-wave-1 flag prints as written with a warning, `routePatternSeeds` holiday regex takes spaced labels, `economicInputs` harness loads the table). Tests: `simHolidayCalendar` 8, `economicInputs` 21, `buildWorldSummary` 247, 38 more suites loading touched files green; collisions 0. SANDBOX 0908 @152, C113–C116 (four Cycles from three GETs — the C113 GET answered HTTP 404 and ran twice), `Engine_Errors` 5→5, 130 phases ok on the JSON responses: position 9 `none`; position 10 First Friday (`FIRST FRIDAY` block in the packet), no holiday; position 11 `none` (was `StPatricksDay` — the dropped path); position 12 `Holiday: Spring Equinox [minor]` (held, labelled). No English month in any `Cycle_Packet` calendar block from C113 on (C112's read `Month: 2 (February)`). Sheet at C116 — never replay.
   **Diff review (agy 2026-09-30, `docs/research/2026-09-30-agy-holiday-wave1-diff.md`): core SHIP; three missed readers fixed in the follow-up commit** — `scripts/buildDeskFolders.js:253` still printed `baseContext.month` (now `cycleRef`); `scripts/buildSeasonFeelSlice.js:50` matched only `holiday=Holiday` and would have missed Christmas once the summary prints the label (now `Holiday|Christmas`, test pinned); `phase10-persistence/compileHandoff.js:684` parsed the removed `Month:` packet line (off-cycle menu script; line removed). **Deferred to wave 2, named:** `simHolidayCalendar.test.js` test 8 checks the packet by source text, not by running `buildCyclePacket_` — the bench packets C113–C116 proved the runtime output; wave 2 replaces it with a VM run.
   **Wave 2 build scope (engine-sheet, 2026-09-30).** Dropped flags (delete every branch, list entry, map key and content pool keyed only on them): `MLKDay`, `BlackHistoryMonth`, `PresidentsDay`, `StPatricksDay`, `EarthDay`, `OpeningDay`, `CincoDeMayo`, `MemorialDay`, `OaklandPride`, `PrideMonth`, `Juneteenth`, `Independence`, `SummerFestival`, `ArtSoulFestival`, `LaborDay`, `PatriotDay`, `IndigenousPeoplesDay`, `DiaDeMuertos`, `VeteransDay`; orphan aliases `LunarNewYear`, `BlackFriday`, `ValentinesDay`, `WinterSolstice`. **Not touched:** the ten kept flags and the five held (`SpringEquinox`, `SummerSolstice`, `BackToSchool`, `FallEquinox`, `Hanukkah`) and every `cultural`-priority branch (Hanukkah still carries it). Scope `phase*/ utilities/ lib/` (engine) — the inventory's reader table, the §Task 1 outcome readers and kimi's four `utilities/` additions are the checklist. **Commit A (neutral):** flag-gated deletions only; every touched file's suite green; a grep afterwards shows zero hits for each dropped name in engine code. **Commit B (non-neutral, separate):** `runYouthEngine.js:63` drops `'black history month'` from `ACADEMIC_CALENDAR[2]`; `applyCycleRecovery.js` `bigCelebrations` → `['newyearseve']`, `culturalFestivals` branch deleted, the `stpatricksday` half of `:88` pruned, the `openingday` threshold deleted; English-month prose in engine content rewritten to season or cycle wording (`generateGenericCitizenMicroEvent.js:230`, `generateCitizensEvents.js:1910`, `generationalEventsEngine.js` "June wedding", `applyWeatherModel.js:122` "June gloom", `buildEveningMedia.js:156` "October Dark", `utilities/rosterLookup.js:116,164,187,221,242` style samples) and comment hygiene at `runCivicElectionsv1.js:23,63`; `simHolidayCalendar.test.js` test 8 replaced by a VM run of `buildCyclePacket_`'s calendar lines. Guards and parsers (`validateEdition`, `editionParser`, `canon-name-check`, forbidden-date examples) untouched. The builder's classification notes, one line per touched file (flag-gated / always-reachable / month prose / false positive), land in `docs/for-claude-review/2026-09-30-codex-wave2-notes.md`.
   **Wave 2 A committed + BENCH-PROVEN (2026-09-30).** `c3c38aa0` (notes `docs/research/2026-09-30-codex-wave2-notes.md`; one precedence slip fixed on review, `buildEveningFamous.js:468`). SANDBOX @154, C123 (position 19, `Holiday: Mother's Day [minor]`) and C124 (position 20, none): 131 phases ok, `Engine_Errors` 5→5. Sheet at C124 — never replay.
   **Wave 2 B committed + BENCH-PROVEN (2026-09-30).** `cbc9e638`. SANDBOX @155, C125 (position 21, was `MemorialDay` → none) and C126 (position 22, was `OaklandPride` → none, First Friday present): 131 phases ok, `Engine_Errors` 5→5. Sheet at C126 — never replay. agy diff review of A+B: SHIP (`docs/research/2026-09-30-agy-wave2-diff.md`). LIVE PROD @129.
3. **Directive fixes outside the engine** (research-build's five, §Task 1 review): culture-desk "Fourth of July" example → an honored or world-born moment; "Summer Festival" example label in letters-, sports-, culture-desk `RULES.md` → an honored holiday; `write-supplemental/SKILL.md:58` Rosh Hashanah → a sim storyline; `buildInitiativePackets.js:103` "September 15" → a cycle; the month carriers drop with wave 1. Agent/skill files are coordinated with research-build before edit (`TERMINAL.md` §Authority).
   **Wave 3 DONE (research-build, 2026-09-30, `9d90b140`).** Culture-desk IDENTITY/LENS example → Creation Day; the dropped "Summer Festival" label → "Creation Day" in culture/sports/letters RULES; `write-supplemental` Rosh Hashanah → First Friday; `buildInitiativePackets.js:103` drops "September 15" ("on the schedule"). Text swaps only, no runtime path changed.

**The month index — builder confirm (kimi F17).** Keeping `S.simMonth` as the internal rhythm key is behaviour-preserving, but the builder's direction was "seasons and cycles, not months"; this design ships the ruled part (no English month in output) and puts the skeleton question on the morning list. Re-keying later changes no value.

**Faith (`HOLY_DAYS`, `ensureFaithLedger.js:304-380`) — to the builder, unchanged until ruled.** The table keys 13 traditions by month index to real-world observances. Easter and Christmas entries stay (ruled). Every other entry is the builder's call under *more sim storylines, less real-world influence*; the build does not touch the table until the list comes back (§6 morning list).

**Tax day** is engine.271's placement, on a holiday-free, non-First-Friday position; this table reserves nothing for it.

**Consequences, stated.** The `cultural` priority tier goes extinct once `Hanukkah` is ruled out: no kept holiday carries it, so ~15 branches in 14 files keyed on `holidayPriority === 'cultural'` (e.g. `applySeasonWeights.js:116`, `applyCityDynamics.js:360`, `filterNoiseEvents.js:130-135`) go permanently quiet — left in place, dead, until a world-born holiday is given that tier or the sweep deletes them (kimi F20). Opening-week sports events become compressible by the noise filter (above). Holiday-driven boosts fire in 15 weeks a year in wave 1 and 10 once the held five are confirmed, instead of 34: transit `dayType='holiday'` (`updateTransitMetrics.js:123`), city dynamics, event counts, story seeds and cycle weight all go quiet in the 24 weeks that lose a flag. That is the ruling working — ordinary weeks are ordinary — and the world-born holidays add their weeks back as the builder names them.

**Not in this design.** Re-keying timing curves off the month index; the sports clock (independent, feed-driven); historical records (`docs/media/*` indexes and archives are history, never rewritten); tax day (engine.271).

### Builder direction, 2026-09-30 evening

- "I'd have to be able to review what this list all consists of … it's a sim game and don't want to get overly invested in every little 'holiday'." The held markers, Hanukkah, the faith list and world-born names go to the builder as **one short reviewable list with a recommended default for each**, not separate questions.

**Builder ruling, 2026-09-30 20:18.** "The 5 on hold I can see marking a season change since we have weather aligned, school likely has some sim value … otherwise this seems all good." → **kept:** `SpringEquinox`, `SummerSolstice`, `FallEquinox` (season-change markers), `BackToSchool`; **dropped:** `Hanukkah`; **faith `HOLY_DAYS`:** Easter and Christmas only, every other real-world observance removed; **world-born:** Cycle-79 week (position 27) accepted in principle, name still the builder's. Wave 4 (engine-sheet): table edit + Hanukkah branch deletion + faith table trim — `88d56aa9`, bench @157 C128 ok, LIVE PROD @131.

**Builder direction, 2026-09-30 20:54.** (1) **World-born holiday:** the week the world's first CLI-run edition came out — Edition 78 (2026-02-06 in build history, written by five parallel desk agents; Cycle 78 = position 26) and Edition 79, the first full six-desk edition (Cycle 79 = position 27, free). "Like a rebirth or something like that." Proposed: **Rebirth Day**, position 27, priority `oakland`, citywide — name to confirm. Told in-world by what the world gained (its voice found), never by who built it. (2) **Months are fine as loose talk:** "I'm ok with the calendar and citizens discussing a day or a week or a month … I just don't want overly focused calendar events in the media stories and my sports won't always align, so if a reflection says 'that one October the A's were on fire' it's ok to remember it in that context even if that's not truly the time it was happening — that's kind of the point." The month index stays as the engine's rhythm key (no skeleton change); the line is *calendar-driven* stories, not month words. Edition-side month guards (`validateEdition.js`) are research-build's — flagged to them.

**Builder direction, 2026-10-01 22:45 (the position-27 holiday).** Verbatim: "Open to some ideas, this is the day the Claude CLI took over and the project took on a new life." The out-of-world meaning stays out of the world (canon guard: told by what the world gained, never by who built it). Names put to the builder: **Rebirth Day** (his own word), **Second Dawn** (pairs with Creation Day — the world began, then it woke), **Voice Day** (what the world gained that week: the paper's full six desks, the city hearing itself), **The Turning**. **Ruled 2026-10-01 22:56: Second Dawn.** Position 27, priority `oakland`, citywide, told in-world as the week the city found its voice. Ready to build.

#### Second Dawn cut (engine-sheet, 2026-10-02 — LIVE PROD `bce69997`, first live Second Dawn C131)

**The row.** `27: { name: 'SecondDawn', label: 'Second Dawn', priority: 'oakland', neighborhood: null, type: 'godworld' }`. Citywide is `null`, as on every other citywide holiday (the packet line prints no `@`); `type` has no reader and pairs with Creation Day. `27 % 4 === 3` — never a First Friday. First live Second Dawn: C131 (`((131 − 1) % 52) + 1 = 27`), 21 weekly fires after C110.

**The blast radius is the tier, not the row.** No holiday has carried `oakland` since wave 2, so every `holidayPriority === 'oakland'` branch has been dead; this row wakes all of them for one week a year. Default: wake as written (the tier means "the city's own days", §Task 2 design). Walked, one line each:

| Site | What fires at position 27 | Call |
|---|---|---|
| `advanceSimulationCalendar.js:268` | `weatherMood.holidayEnergy` 0.5 | wake |
| `godWorldEngine2.js:1264` | migration +0–35 (one extra rng draw that week) | wake |
| `applyWeatherModel.js:867` | `socialInclination` +0.15 | wake |
| `applySeasonWeights.js:120` | community ×1.4, event ×1.3, cultural ×1.2 | wake |
| `calendarChaosWeights.js:139` | COMMUNITY ×1.3, CELEBRITY ×1.1 | wake |
| `applyCityDynamics.js:362`, `:833` | communityEngagement ×1.2, culturalActivity ×1.1; evening base +0.18 arts / +0.12 | wake |
| `buildCityEvents.js:582`, `buildEveningFamous.js:412` | event count floor 4; famous floor 3 | wake |
| `generateGenericCitizenMicroEvent.js:422`, `generateGameModeMicroEvents.js:498`, `runAsUniversePipeline.js:484`, `generateMediaModeEvents.js:379`, `generateCivicModeEvents.js:428`, `generateCitizensEvents.js:2194`, `runRelationshipEngine.js:371`, `runCivicRoleEngine.js:278` | event chance +0.008 to +0.02 | wake |
| `applyNamedCitizenSpotlight.js:304`, `:441` | spotlight +2 once; threshold −1 | wake |
| `bondPersistence.js:598` | a count of bonds formed on the day (summary only) | wake |
| `bondEngine.js:1118`, `:1168` | new-bond cap 2 → 4; the festival-bond branch needs a hood carrying the holiday's Scenes tag — none here | cap wakes; festival bonds never fire |
| `runNeighborhoodEngine.js:452` | neighborhood drift chance +0.012 | wake |
| `applyCivicLoadIndicator.js:281` | civic load +1 | wake |
| `buildEveningFood.js:113` | three restaurant picks | wake |
| `applyCycleRecovery.js:77` | recovery thresholds +2 / +2 / +3 | wake |
| `v3DomainWriter.js:260`, `applyDomainCooldowns.js:74` | FESTIVAL presence +1; COMMUNITY and CULTURE cooldowns released | wake |
| `applyMigrationDrift.js:286` | drift +0–5, factor `oakland-holiday-inflow` | wake |
| `prioritizeEvents.js:217` | non-micro events +2 | wake |
| `economicRippleEngine.js:455`, `:665`, `:792` | `FESTIVAL_TOURISM` ripple (impact 12 × 1.3, two Cycles, citywide — no Scenes tag for this holiday, so no invented hood); mood +2 | wake; **the ripple's ledger text printed the flag** (`SecondDawn celebration tourism` → `Ripple_Ledger` cause detail) → label |
| `domainTracker.js:187` | FESTIVAL +2 | wake |
| `mediaFeedbackEngine.js:593`, `:619`, `:708`, `:791`, `:1139`, `:1363` | buzz +2, a four-line celebrity pool (generic wording) and narrative `festival_celebration` — both yield to a playoff or championship week — intensity +0.2, city sentiment +0.1, `festival` topic true | wake; sentiment and economic-mood size read on the bench fire |
| `applyCycleWeight.js:320`, `:416` | score +3, +2 with three or more events | wake; **the reason printed the flag** (`Oakland holiday (SecondDawn)` → `World_Population.cycleWeightReason` and the media packet's `WeightReason:`) → label, and the same for the `major` and `cultural` reasons (`Major holiday (Holiday)` is live today for Christmas) |
| `filterNoiseEvents.js:130` | hood keep — needs a holiday hood, `null` here | never fires |
| `filterNoiseEvents.js:159` | caps: sports 8, culture 7, community 7 | **sports cap deleted** — Opening Day's, dropped in wave 2 and missed because it is tier-keyed; the stranded `// Opening Day sports events` comment at `:124` goes too |
| `textureTriggers.js:250` | `FESTIVAL / oakland_pride / "Oakland pride and celebration visible everywhere"` | **reworded** to `city_celebration` / "The city marking one of its own days, visible everywhere" — the old text reads as the dropped Pride festival; the key has no reader |
| `buildMediaPacket.js:360` | `OAKLAND CELEBRATION - local pride angle recommended` | **reworded** to `OAKLAND CELEBRATION - the city marking one of its own days`, same reason |

**The flag in prose, every holiday (found on the walk, fixed in the same build).** Wave 1 moved `Cycle_Packet`, desk context and the world summary to the label; these still concatenated the flag into text that reaches a sheet or a packet, for every holiday (`Holiday`, `NewYearsEve`, `MothersDay` live today): `buildMediaPacket.js:77` (`Holiday: <flag> (priority: …)`), `economicRippleEngine.js:431` (`<flag> shopping surge`), `generateMediaModeEvents.js:280-281` and `generateCivicModeEvents.js:317-318` (citizen life lines: "covered the <flag> celebrations", "attended a <flag> civic observance"), `bondEngine.js:1180`, `:1263` (bond notes: "Met during <flag> celebrations."). Codex's review added three on the cycle path — `storyHook.js:383` (`<flag> observance citywide` → `Story_Hook_Deck`), `applyCivicLoadIndicator.js:263` (`<flag> public load` → the packet's civic-load factors), `buildEveningMedia.js:182` (`<flag> programming` → the EveningMedia cell) — and the off-cycle `compileHandoff.js:689`, which now looks the label up in the table. All read `S.holidayLabel`, the flag as fallback for a caller that set none (the calendar writer always sets it); `holiday:<flag>` tags, the `<flag>-travel` migration factor key, log lines and the replay diagnostic are machine text and stay. Text only — no draw, count or key changes. Not engine: `lib/mags.js:99` prints a workspace file's holiday field on the Node side.

**Name-keyed maps.** Every pool lookup is guarded (`pool[holiday] &&`), so an unknown name draws nothing and throws nothing. `applyCompressionDigestSummary.js:184` would abbreviate to `SECO` → `"SecondDawn": "DAWN"`. `scripts/validateEdition.js` forbids `CreationDay` in edition prose → `SecondDawn` joins it. `citizenDialMap` / `compressLifeHistory` key on event tags, not holiday names; no new tag is added.

**The telling — thin on purpose.** The tier's own text says "celebration"; nothing says *voice*. Minimum that carries the ruling ("the week the city found its voice") into what the newsroom reads, and nothing from build history: one story hook (`storyHook.js`, lands in `Story_Hook_Deck`) and one texture trigger (`textureTriggers.js`, lands in `Texture_Trigger_Log`). The first build also added story seeds and a media-packet hint; the bench showed neither reaches anyone and they were cut (§Bench result). No citizen event pools, city-event pools or venue lists — Creation Day depth (27 files) is the builder's to ask for; a citizen's own `LifeHistory` will not name the day until then. Morning list carries the lines as written.

**Tests.** `simHolidayCalendar.test.js` 9 → 12: the row; 27 in the no-First-Friday set; a C131 run of the calendar writer and `buildCyclePacket_` (`Holiday: Second Dawn [oakland]`, no `@`, no flag), desk context and world-summary line; the cycle-weight reason at runtime; a source rule over every engine file (`phase*/`, `utilities/`) that no line builds prose from the bare flag, with the machine-text exceptions listed and the pre-fix line shapes proven caught. The new seeds, hook, trigger and hint are proven by the bench fire at position 27, not by a unit test. Suites that load a touched file: 0 failed; collisions 0.

**Outside review (codex, 2026-10-02, `docs/research/2026-10-02-codex-engine273-second-dawn-diff.md`): HOLD, three findings, all verified and folded** — (1) three more flag-in-prose sites on the cycle path plus the handoff tool; (2) eight tier branches missing from the table above (my grep was cut at 40 lines) and the playoff precedence on two media branches; (3) the source rule checked six named files — now every engine file. No finding against the row, the two deletions, the unknown-name guards, the `null` hood or the new text.

**Bench.** SANDBOX resynced from live C109, run forward on PROD's code (@172) to C130, then the build deployed and C131 (position 27) and C132 (position 28, `none` again) fired.

**Bench result (2026-10-02, SANDBOX @173 = `1a338f2a`).** C110–C130 on @172: 21 Cycles ok, `Engine_Errors` 4 throughout (C119 answered HTTP 404 and ran once). C131 on @173: ok, 128 s, errors 4 → 4; C132: ok, 139 s, `Holiday: none`.
- `Cycle_Packet` C131 calendar block: `Holiday: Second Dawn [oakland]`, no hood, no First Friday.
- A scan of all 86 tabs for the flag: `SecondDawn` sits only in machine cells — `Holiday` columns (`Relationship_Bonds` 7, `Relationship_Bond_Ledger` 25, `WorldEvents_Ledger` 11, `Domain_Tracker`, `Cycle_Seeds`), `holiday:SecondDawn` event tags (2,492 `LifeHistory_Log` rows), calendar-context JSON in `Riley_Digest`. No prose cell carries it.
- The label landed in: `Ripple_Ledger` and the seed deck's `Why` (`Second Dawn celebration tourism`, strength 7.8, carried to C133), `Story_Hook_Deck` (the hook), `Texture_Trigger_Log` (`city_celebration`, `second_dawn_voices`), two citizen life lines (`[Media] covered the Second Dawn celebrations across the city`).
- Size of the tier week against its neighbours (`Riley_Digest`): city sentiment 0.16 (C130) → 0.22 → 0.10 (C132), inside the run's own range (−0.13 to 0.22 over C125–C132); migration drift +11 (range −12 to +17); events 2,658 (C130: 2,657). An ordinary week with a lift, not a spike.
- **Two outputs reach no one.** The story seeds (`applyStorySeeds` bank, `calendarStorySeeds`) go to `S.storySeeds`, whose deck write was retired at S296 — the text is read by nothing; the entries only add domain counts (Easter's seed text at C119 is in no tab either). `S.mediaPacket` has no reader at all. So the Second Dawn seeds and the packet hint were text nobody reads plus a small unruled domain bump: **cut** (`holidaySeeds.SecondDawn`, the `calendarStorySeeds` block, the `SECOND DAWN` hint). What stays at position 27 is a strict subset of what C131 ran: the row, the tier, the hook, the trigger. The trimmed build (@174 = `bce69997`) fired C133 on the bench before PROD — ok, 186 s, errors 4 → 4. C133 is position 29, so it proves the trimmed files load and run; position 27 itself was proven on @173.
- **The cycle-weight reason did not show at C131, by design of the line:** `applyCycleWeight` joins the first five reasons (`reasons.slice(0, 5)`), and the holiday reason is pushed after events, weather, sentiment, civic load, shock, recovery, patterns, hooks, domains, arcs, economy and media — on a week with five earlier reasons it falls off (Father's Day at C129 shows none either). The runtime test proves the reason text; the tier's score (+3) applies regardless.
- **Three label lines ran on no bench week** (they need a major holiday or a holiday with a media entry): the major-holiday hook, the high-strain civic-load factor, the evening special programming. A VM run in the calendar suite proves each (`Christmas observance citywide`, `New Year's Eve public load`, `Christmas programming`); first live execution is C111 (Valentine: the EveningMedia cell reads `Valentine's programming`, was `Valentine programming`).
- **PROD:** engine files = `bce69997` 2026-10-02 03:54, isolated stage, pre-flight delta exactly the 14 changed files, pull-back 167/167 identical, 0 test files. Bench resynced from live C109 afterwards.
- **What the newsroom actually gets:** the label on the calendar lines (`Cycle_Packet`, desk context, world summary), one hook line, one texture line, the tourism ripple. Nothing tells a desk what the day *is* beyond that hook — the carrier for a world-born holiday's meaning is a newsroom-side question (research-build), noted on the morning list.

### Builder's words (2026-10-07) — overnight §6 01:40 / 03:58 closed

Asked as one list with defaults: (5a) the court week — C110, year position 6, name "Open Court Week"; (5b) the week the world runs on its own — not yet happened; (5c) Second Dawn's depth — kept thin; (5d) a one-sentence meaning for Creation Day and Second Dawn carried to the desks.

**Verbatim:** "5a, approved default, 5b - hold it, 5c - this is the really more aligned with the cli workflows started and media started to quote citizens, not the birth of crons , but the claude cli takeover, so youre feel it probably correct. 5d i agree on this, creation day is somewhat obvious but it also marks when the engine went online with civis systems began to track the city"

**Reading:** (5a) `OpenCourtWeek` / label "Open Court Week", position 6, priority `oakland`, citywide, low-key; position 6 is a First Friday (`% 4 === 2`) — the table test's "no First Friday on a kept holiday" is resolved in the build (engineering). (5b) reserved until the week it happens; named then. (5c) Second Dawn stays thin. Its in-world meaning: the week the city found its voice — the paper began carrying citizens' own words (out-of-world origin stays out of the world). (5d) yes — one sentence each, drafted by es, builder approves; Creation Day = the week Civis Systems came online and began tracking the city. The carrier into desk context is research-build's (03:58).

**Meaning sentences (2026-10-07), drafted by es:** Creation Day — "Creation Day marks the week Civis Systems came online and began tracking the city — the week Oakland started keeping its own record." Second Dawn — "Second Dawn marks the week the city found its voice — when the Tribune began carrying its citizens' own words, and Oakland started hearing itself." **Builder:** "the holiday lines look good, we would just ultimatley brainstorm them to be more media and sim aligned" — approved as the working lines; a later brainstorm reshapes them toward what the media and the sim use.

## Status log

### engine.273 — status (drained from ROLLOUT, 2026-12-16 / S869)

Holidays LIVE; first Second Dawn C131. Open Court Week LIVE PROD `ae9278aa` (position 6, citywide, First Friday week; first live C162; unit-proven). Meaning sentences approved as working lines (desk carrier = pipeline.86); running-on-its-own week held until it happens

## Changelog

- 2026-10-11 overnight (engine-sheet) — Open Court Week built: `6: OpenCourtWeek / Open Court Week / oakland / citywide / godworld`; position 6 is a First Friday and shares the week (the season markers at 26/38 are the precedent — engineering resolution of the table test, per the 2026-10-07 reading); digest tag `COURT`; `validateEdition` flags the bare `OpenCourtWeek` token. First live Open Court Week C162. simHolidayCalendar 14/14.

- 2026-10-08 (engine-sheet) — `runCivicElectionsv1.js` deleted under engine.94 B.3 v3 (no scheduled election); the comment-hygiene items this plan names at `:23,:63` are moot.

- 2026-10-07 (engine-sheet, S536) — Builder: Open Court Week at position 6 approved; running-on-its-own week held; Second Dawn stays thin; meaning sentences yes (verbatim under §Builder's words 2026-10-07). ROLLOUT engine.273 → section 3.

- 2026-09-29 (engine-sheet) — Plan filed from builder direction; Task 1 dispatched to codex.
- 2026-09-29 (research-build) — Task 1 verified and ruled (§Task 1 outcome): 4 missed engine readers added, scope set to engine hardcoding, 3 builder calls raised.
- 2026-09-29 (kimi) — Adversarial review of the ruling (§Task 1 review — kimi): agree; all sampled claims verified, 4 small same-class additions in `utilities/`.
- 2026-09-29 (research-build) — builder calls resolved (Mother's/Father's Day + First Friday kept; faith list to builder in Task 2); contamination test applied to agents/skills/crons: 4 directive fixes + month-carrier note.
- 2026-09-30 (engine-sheet) — Task 2 design written: 10-flag table + reserved world-born slots, First Friday every 4th week from 2, Creation Day one form, English month names out of output, three-wave build (source → behaviour-neutral reader sweep → directive fixes); faith list and world-born names to the builder.
- 2026-09-30 (engine-sheet) — kimi review folded (`docs/research/2026-09-30-kimi-holiday-task2-design.md`): wave-2 default flag-gated (5 named pools were flag-gated), `runYouthEngine.js:63` the one always-reachable string, third First Friday copy in `buildDeskPackets.js`, month count 47, false-positive class, Creation Day premise corrected, season markers + BackToSchool + Hanukkah held, `cultural` tier extinction and opening-week filter stated, month-index skeleton to the builder.
- 2026-10-01 (engine-sheet) — Builder direction on the position-27 holiday recorded (the week the project took on a new life); four names put to him, ruling pending.
- 2026-10-01 (engine-sheet) — Builder ruled the position-27 holiday: **Second Dawn**. Ready to build.
- 2026-10-02 (engine-sheet) — Second Dawn cut written and built (§Second Dawn cut): the row wakes the `oakland` tier; Opening Day's sports cap and two Pride-reading texts removed from the tier; the holiday flag out of prose at six sites; thin telling (hint, trigger, seeds, hook). Outside review and bench at position 27 pending.
- 2026-10-02 (engine-sheet) — Codex diff review folded (HOLD, three findings). Bench C131 at position 27 clean; the read showed story seeds and the media packet reach no one, so the Second Dawn seeds and packet hint were cut. LIVE PROD `bce69997`; first live Second Dawn C131.
- 2026-10-25 (research-build) — pipeline.86 built: Creation Day + Second Dawn print their approved meaning on the world-summary calendar line; every seat packet carries a Calendar known-fact (none did before). Detail: ROLLOUT pipeline.86, media-extension plan §Status log pipeline.86.
- 2026-10-25 (research-build) — **pipeline.86 Calendar fact under suspicion, unchanged:** Ines's planner failed 3/3 on the first W1 packet carrying it (4/4 before). rb pulled it 12:30, reverted 12:38 on the builder's word (no change on a guess); row stays done-pending-archive. Detail media-extension §Status log pipeline.87.
- 2026-11-29 (engine-sheet) — Read, nothing changed: `Neighborhood_Map.Scenes` (authored 2026-09-05, before the drop) still carries eight dropped names on nine rows (LunarNewYear, CincoDeMayo, DiaDeMuertos, Juneteenth, OaklandPride, ArtSoulFestival, OpeningDay, Independence). Every reader looks a tag up by the firing holiday; none fires, so they are inert. Wave 2 swept code only. Strip or keep is the builder's.
- 2026-11-29 (engine-sheet) — Builder ruling on the eight dropped-holiday Scenes tags: "If they don't fire anything now just leave it, I just don't want to build a sim that makes citizens isolate to groups to create diversion". Tags stay, inert. Nothing revives them without his word.
