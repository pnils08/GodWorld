---
title: Hood-identity remainder — point leftover copies at Neighborhood_Map B1
created: 2026-08-30
updated: 2026-09-05
type: plan
tags: [engine, neighborhoods, economy, crime, media, active]
sources:
  - docs/for-claude-review/2026-08-30-grok-hood-identity-remainder.md — research basis (this inbox sibling)
  - docs/engine/ROLLOUT_PLAN.md engine.134 — the row this executes
  - docs/plans/2026-08-29-employment-system-cascade.md — B1 profile + sportsZones already on the economy blob
  - docs/plans/2026-08-27-sports-coupling-restore.md T7 — HELD; this plan consumes S.sportsZones, does not unhold
  - OpenRouter Haiku cards 2026-08-30: mapToCanonicalNeighborhood_, buildEveningFood_, updateCrimeMetrics_, Business_Ledger
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.134"
  - "[[../research/2026-08-30-hood-identity-remainder]] — research (name after Claude moves the inbox copy)"
  - "[[../canon/INSTITUTIONS]]"
  - "[[../adr/0016]] — sheet is truth"
---

# Hood-identity remainder — point leftover copies at Neighborhood_Map B1

**Goal:** After engine.135, every remaining engine/media copy of "what this neighborhood is" iterates `S.neighborhoodState` (or the loaded ND set) and the live Business_Ledger, so a Glenview cafe can appear in economy, dinner, and crime the same way it already appears in seeds and pay. Done = 22 hoods in `S.neighborhoodEconomies`, crime updates, and evening-food names that exist on the ledger; athlete sightings follow `S.sportsZones` when that set is non-empty.

**Architecture:** No fifth table. B1 already lives on Neighborhood_Map and in `S.neighborhoodState`. (1) `mapToCanonicalNeighborhood_` uses commute's child-fold only, then identity. (2) `calculateNeighborhoodEconomies_` iterates `S.neighborhoodState` keys; `primary`/`sensitivity` derived from `employerCharacter` + `boomIndex`. Delete `NEIGHBORHOOD_ECONOMIES`. (3) Crime iterates the same 22 keys; missing profiles get a derived default from boomIndex, not 2026 strife literals; East Oakland / West Oakland / Temescal / Brooklyn character strings retuned to S374; Montclair stays a non-iterated ghost (no NM row). (4) `buildEveningFood_` draws restaurant names from Business_Ledger food-class rows the way famous/seeds already do; holiday bias picks a hood. (5) `buildEveningFamous_` OpeningDay/championship uses `S.sportsZones` if length>0, else today's Jack London/Downtown fallback until T7 lights. (6) `S.neighborhoodEmploymentWeights`: one consumer (`cascadeAudit` or delete the write).

**Terminal:** engine-sheet (every task). research-build: none. Grok: research+plan only.

**Pointers:**
- Prior work: engine.135 B1, grok fill S398, engine.134 count
- Related: engine.131 T7 (HELD), engine.136 (after C105, not this)
- Research basis: inbox `2026-08-30-grok-hood-identity-remainder.md`

**Sequencing lock:** nothing here benches against live until Mike's C105 on prod @10 is verified per the employment-cascade §Acceptance. Same lock 135 used against the 08-30 illness window.

**Acceptance criteria:**
1. `S.neighborhoodEconomies` has exactly the 22 `Neighborhood_Map` names (no Montclair, no City-wide). A BUSINESS_EXPANSION/CONTRACTION on a Brooklyn or Glenview row survives `mapToCanonicalNeighborhood_` (hood !== null).
2. `updateCrimeMetrics_Phase3_` writes a Crime_Metrics row for Brooklyn, Baylight District, Eastlake, Ivy Hill, and San Antonio. East Oakland character string is not `working class, underserved`. Montclair is not in the iteration set.
3. `S.eveningFood` restaurant names are a subset of live Business_Ledger.Name (food/cafe/restaurant/nightlife/F&B sectors). Dollar Pho / Value Eats / Budget Bites / Crisis Coffee Co. / Golden Dragon / Lucky Dim Sum do not appear.
4. When `S.sportsZones` is non-empty, OpeningDay/championship famous sightings pick from that set; Jack London is not hardcoded. When empty, today's fallback remains (T7 still dark).
5. `S.neighborhoodEmploymentWeights` is either read by `cascadeAudit` or the write is gone. Stub reverse matches. Unit tests green. Bench 0827, then live replay of any Crime_Metrics row-adds (ensure* appends need replay).

---

## Wiring cards (required)

Ran 2026-08-30, OpenRouter Haiku. Full text in `output/grok/wiring-*.md`.

- **mapToCanonicalNeighborhood_** — `economicRippleEngine.js:368`, one caller `:345` inside `detectCareerRipples_`. Pure. Phase6 both entry points, before Phase10. Not in STUB_REVERSE.
- **calculateNeighborhoodEconomies_** (same file `:804`) — writes `S.neighborhoodEconomies` (readers: applyCityDynamics, applyMigrationDrift, generateEconomicSummary, media briefing, buildCyclePacket). Iterates `NEIGHBORHOOD_ECONOMIES`. Leftover Jack London literals at `:831` and `:836`; `isSportsZone` at `:857` already uses `cal.sportsZones`.
- **buildEveningFood_** — Phase7-Food `:454`/`:2116`. WRITE `S.eveningFood`. No ledger read.
- **updateCrimeMetrics_Phase3_** — Phase3-Crime `:302`/`:1966`. Iterates `NEIGHBORHOOD_CRIME_PROFILES` keys. `S.crimeMetrics` has real readers. Crime_Metrics INTENT+DIRECT via ensure*.
- **buildEveningFamous_** — Phase7-Famous `:455`. Ledger venuesByHood already. Athletes `:486` Jack London/Downtown. Does not read `S.sportsZones`.
- **Business_Ledger** — 4 INTENT writers, 10 readers including `loadHoodBusinessPay_` / seed / famous. Fill already live; this plan only *reads* it.

---

## Tasks

### Task 1: Unit test first — fold + economy keys + food names

- **Files:**
  - `scripts/hoodIdentityRemainder.test.js` — create
- **Steps:**
  1. Fixture: 22 NM names + the four child-fold inputs + City-wide.
  2. Assert fold: Old Oakland→Downtown, Telegraph corridor→Temescal, Brooklyn Basin→Jack London, Coliseum→East Oakland, City-wide→null, Uptown→Uptown, KONO→KONO, Brooklyn→Brooklyn, Glenview→Glenview, Piedmont Ave→Piedmont Ave.
  3. Assert economy object keys === 22 NM names when given `S.neighborhoodState` with those keys.
  4. Assert a food picker given a BL slice returns only names from that slice; a pool containing Dollar Pho is rejected.
- **Verify:** `node scripts/hoodIdentityRemainder.test.js` → failing RED (functions not yet pointed).
- **Status:** [x] DONE S423 — `scripts/hoodIdentityRemainder.test.js`, 28/28 (Tasks 4–7; Tasks 2–3 cases wait on T7, see Open questions)

### Task 2: One fold — `mapToCanonicalNeighborhood_`

- **Files:**
  - `phase06-analysis/economicRippleEngine.js` — modify
- **Steps:**
  1. Replace the 11-name array + Uptown/KONO/Brooklyn Basin/Coliseum/Piedmont Avenue/City-wide aliases with: (a) `COMMUTE_CHILD_HOOD_FOLD` copy or a shared constant (do not require commuteFlowEngine — duplicate the four-entry object in this file with a comment pointing at `commuteFlowEngine.js:59`, or lift both to a tiny `lib/` only if engine-sheet already has that pattern; prefer the four-entry duplicate + comment over a new shared module this wave). (b) If name is a key of `S.neighborhoodState` or equals a Neighborhood_Map string passed in, return it. (c) City-wide / Chicago / Bridgeport → null.
  2. Delete `n.indexOf(canonical[i])` substring match (that is how "Piedmont Ave" never hit "Piedmont Avenue" and how accidental substrings happen).
  3. `detectCareerRipples_` stays `if (!hood) continue` — after this, Brooklyn/Glenview survive.
- **Verify:** Task 1 fold cases GREEN. `node --check phase06-analysis/economicRippleEngine.js`.
- **Status:** [x] DONE S423 (`4b164e75`) — child-fold + identity against `S.neighborhoodState`, no substring match; LIVE PROD @52

### Task 3: Economy blob from B1, delete `NEIGHBORHOOD_ECONOMIES`

- **Files:**
  - `phase06-analysis/economicRippleEngine.js` — modify
- **Steps:**
  1. `calculateNeighborhoodEconomies_`: `for (nh in S.neighborhoodState)` instead of `for (nh in NEIGHBORHOOD_ECONOMIES)`. Skip if `!S.neighborhoodState[nh]`.
  2. Derive `sectors` from `employerCharacter` (B1 labels already on the sheet: residential, professional, medical, campus, stadium, institutional, nightlife, retail, transit-retail, family-retail, arts, mixed, schools-retail, village-retail, construction, service-labor, clinic). Map to the existing short lists (`['retail','food']` etc.) in one `employerCharacter → primary[]` table in this file — that table is a sector vocabulary adapter, not a hood list.
  3. `sensitivity = clamp(1 + 0.3 * boomIndex, 0.7, 1.3)` (new-build more sensitive; Temescal −0.7 quieter). Replaces the hardcoded 0.8–1.3 per 11 hoods.
  4. Replace `:831` First Friday (`nh === 'Temescal' || nh === 'Jack London'`) with: First Friday bonus if `employerCharacter` is `arts` or `nightlife`.
  5. Replace `:836` championship `nh === 'Jack London'` with the existing `isSportsZone` test (already at `:857`). Do not unhold T7; if `sportsZones` is empty the bonus is zero, which is correct while T7 is dark.
  6. Delete `var NEIGHBORHOOD_ECONOMIES = { ... }`.
  7. `HOLIDAY_ECONOMIC_ZONES`: add Baylight District next to Jack London on sports-adjacent holidays only if T7 is still dark *and* the holiday is OpeningDay — actually no: leave holiday zones as hood names that exist in NM; add `'Baylight District'` to OpeningDay/Pride only as a *second* zone, do not remove Jack London (T7's decline story needs Jack London still able to receive a holiday). Prefer: holiday zones stay, but any zone not in `S.neighborhoodState` is skipped at apply time.
- **Verify:** Task 1 economy-keys GREEN. 11-hood object grep in this file → 0.
- **Status:** [x] DONE S423 (`4b164e75`) — iterates `S.neighborhoodState`, sectors from an employerCharacter adapter, sensitivity from boomIndex, First Friday by label, post-season on the T7 zone set; `NEIGHBORHOOD_ECONOMIES` deleted; LIVE PROD @52

### Task 4: Crime iterates 22 NM keys; retune strife literals

- **Files:**
  - `utilities/ensureCrimeMetrics.js` — modify `NEIGHBORHOOD_CRIME_PROFILES`
  - `phase03-population/updateCrimeMetrics.js` — modify iteration
- **Steps:**
  1. Iteration source: `Object.keys(S.neighborhoodState || {})` if non-empty, else `Object.keys(NEIGHBORHOOD_CRIME_PROFILES)` (boot/ensure path without ctx.summary). Never iterate Montclair as a live place: drop `'Montclair'` from the profile object (ghost Crime_Metrics row stays on the sheet until a hand delete — log it in the plan Status as a live-replay sheet write, do not add a delete path to ensure*).
  2. Add missing profile entries for Brooklyn, Baylight District, Eastlake, Ivy Hill, San Antonio. Mods from boom/prosperity register, not 2026 underserved: Brooklyn ~ Rockridge-quiet new-build (property 0.7 / violent 0.5 / base 3); Baylight ~ Jack London entertainment (1.1 / 0.9 / 7); Eastlake ~ Adams Point (0.8 / 0.6 / 4); Ivy Hill ~ Glenview (0.65 / 0.45 / 3); San Antonio ~ Fruitvale-without-the-strife-label (1.0 / 0.8 / 6). Character strings from INSTITUTIONS short form (quiet new waterfront; sports mecca new-build; lake money thinning; smallest D4 village; working core).
  3. Retune existing character strings only (mods: change East Oakland violent 1.4 → 1.0 and baseIncidents 11 → 7; West Oakland violent 1.3 → 0.9, drop gentrifying). Characters: East Oakland `frontier, Baylight money arriving`; West Oakland `boom campus, Civis`; Temescal `boom left behind, clinic corridor`; Brooklyn if present in the old table was not — skip. Do not retune `NEIGHBORHOOD_PROFILES` studentMod/adultMod (age-only, engine.135).
  4. Retune `NEIGHBORHOOD_PROFILES` **character** strings only: Temescal `boom left behind`; Brooklyn `new-build waterfront`; West Oakland `boom campus`. Leave the numeric mods.
- **Verify:** A unit fixture of 22 NM keys produces 22 crime outputs; Montclair absent. Grep `underserved` / `gentrifying` in `utilities/ensureCrimeMetrics.js` → 0. `node --check` both files.
- **Status:** [x] DONE S423 — 22 authored profiles (characters from INSTITUTIONS §Neighborhoods), Montclair dropped, `crimeIterationHoods_` (S.canonHoods.list) + `crimeProfileFor_` (boom-derived default) at all three sites; NEIGHBORHOOD_PROFILES characters retuned (Temescal/Brooklyn/West Oakland)

### Task 5: Evening food from Business_Ledger

- **Files:**
  - `phase07-evening-media/buildEveningFood.js` — modify
- **Steps:**
  1. Copy the fail-soft hood-keyed BL read from `buildEveningFamous.js:445-469` (BIZ_ID, Name, Neighborhood, plus Sector). Filter Sector matching `/restaurant|cafe|dining|food|nightlife|beverage/i`.
  2. Replace UPSCALE/CASUAL/NIGHTLIFE_FOOD/BUDGET_SPOTS/CHAOS_FOOD and the holiday-named pools with: pick N names from that index. Holiday/First Friday/OpeningDay bias = overweight a hood (Chinatown on LunarNewYear, Fruitvale on Cinco/Dia, `S.sportsZones[0]` or Jack London fallback on OpeningDay, Uptown/KONO/Temescal/Jack London on First Friday — those four already exist as `artsNeighborhoods` in famous).
  3. Delete Dollar Pho, Value Eats, Budget Bites, Crisis Coffee Co., Golden Dragon, Lucky Dim Sum, and any other name not on the live ledger. If a live shop already shares a pool name (Harborline Grill, Fruitvale Diner, Art Walk Cafe, Marigold Cafe, Green & Gold Tavern, KONO Kitchen, OakHouse, West Side Cafe, Dockhouse BBQ, Midnight Bistro, Miso Metro), it survives *because it is on the ledger*, not because it is in the pool file.
  4. Empty hood food pool → skip that hood, do not invent.
- **Verify:** Task 1 food-picker GREEN. Grep `Dollar Pho|Value Eats|Budget Bites|Crisis Coffee|Lucky Dim Sum` in this file → 0. `node --check`.
- **Status:** [x] DONE S423 — v2.5: Business_Ledger index by Sector (restaurant/nightlife/fast), weighted draw without replacement by hood lean, arts hoods from employerCharacter, sports zone from S.sportsZones (Jack London while T7 dark). Ledger cell fix: BIZ-00101 (talent agency) Sector `Nightlife & Entertainment` → `Services`, read back

### Task 6: Famous sightings consume `S.sportsZones`

- **Files:**
  - `phase07-evening-media/buildEveningFamous.js` — modify
- **Steps:**
  1. At the OpeningDay/championship athlete branch (`:484-486`): if `Array.isArray(S.sportsZones) && S.sportsZones.length`, pick `S.sportsZones[floor(rng * length)]`. Else keep Jack London 0.6 / Downtown 0.4 (T7 still dark — fail-soft).
  2. Do not edit engine.131 files. Do not clasp T7.
- **Verify:** Fixture with sportsZones `['Baylight District']` → neighborhood Baylight. Fixture with `[]` → Jack London or Downtown. `node --check`.
- **Status:** [x] DONE S423 — `pickAthleteSightingHood_(S, rng)`; fixture-proven both ways (bench cannot light it)

### Task 7: Orphan `S.neighborhoodEmploymentWeights`

- **Files:**
  - `scripts/cascadeAudit.js` — modify **or** `phase03-population/updateNeighborhoodDemographics.js` — delete the write
- **Steps:**
  1. Prefer consume: cascadeAudit's unemployment-spread lane already reads ND + NM. If the S. blob is a same-cycle convenience, have cascadeAudit read it when present as a cross-check against the sheet. If that is a stretch, delete `:290` assignment and the comment "audit + story consumers".
  2. Do not leave an unused S. field. Stub regen in Task 8 will show readers: [] or the new reader.
- **Verify:** `node scripts/ctxMap.js neighborhoodEmploymentWeights` → CONNECTED or field gone. Not ORPHANED WRITE.
- **Status:** [x] DONE S423 — both orphan writes deleted (`neighborhoodEmploymentWeights` AND `neighborhoodIllnessWeights`, ctxMap ORPHANED WRITE on each); `employmentEnvelope.test.js` B4 re-pointed, 18/18

### Task 8: Stub regen + collision note

- **Files:**
  - `docs/engine/ENGINE_STUB_MAP.md` / `ENGINE_STUB_REVERSE.json` — regenerate via existing `/stub-engine` path (`scripts/stubEngine.js`)
- **Steps:**
  1. Regen in the same commit as Tasks 2–7.
  2. Confirm `mapToCanonicalNeighborhood_` appears or stays unrecorded (helpers often do — if still unrecorded, that is acceptable; do not force a stub of every inner function).
  3. Record in the commit message: `updateCrimeMetrics_` name collision (Phase3 vs utilities) is pre-existing, not introduced here.
- **Verify:** stub generated date = commit day; `neighborhoodEconomies` writers still Phase6; `NEIGHBORHOOD_ECONOMIES` gone from engine JS.
- **Status:** [x] DONE S423 — regen in the same commit; 0 collisions / 1279 functions; `updateCrimeMetrics_` collision note is pre-existing

### Task 9: Bench, then live sheet replay for crime appends

- **Files:**
  - none in repo except DEPLOY/plan Status log
- **Steps:**
  1. SANDBOX 0827 only. Groundhog 2–3 cycles. Confirm 22 economy keys in a dumped `S.neighborhoodEconomies` or cycle packet; 5 new Crime_Metrics hoods appended; eveningFood names ⊆ BL; no Engine_Errors.
  2. Live: Crime_Metrics row-adds are sheet writes (ensure* append). Replay after bench proof. Economy/food/famous are code-only (clasp). Sequencing: after C105 verify.
  3. Montclair Crime_Metrics ghost: log as a one-row hand delete, separate replay, not this task's auto path.
- **Verify:** bench HTTP 200, 0 new Engine_Errors; live read-back of Crime_Metrics includes the five hoods.
- **Status:** [x] DONE S423 — bench @47 C109 (18 → 23 Crime_Metrics rows, Montclair frozen at 108, food names all on the ledger, 0 errors) + C110 (22 → 110, Montclair 108, 0 errors); LIVE PROD @51, pull-back 0 differing. No Crime_Metrics replay needed: `batchUpdateCrimeMetrics_` appends missing hoods on every fire, so live gains the five at C106 by the engine's own path. Montclair ghost row: hand delete, builder's call (Open questions)

---

## Open questions

- [ ] **Montclair Crime_Metrics row** — civic.20 kept the profile because four derived artifacts still name it; NM has no row. This plan stops iterating it. Hand-delete of the ghost row needs Mike (irreversible-ish sheet row). Does not block Tasks 1–8.
- [ ] **Shared fold constant** — Task 2 prefers a four-line duplicate over a new lib module. If engine-sheet already has `lib/canonNeighborhoods.js` as the child-fold home, use that instead of duplicating. Check at task time; do not invent a new lib file if the existing one already folds.

No question blocks the plan from starting after C105.

---

## Proposed ROLLOUT change (Claude files)

Do not invent an id. **Repoint engine.134** from "plan TBD / city-health blast radius" to this plan, state `ready` (or `blocked` on C105 if Claude wants the sequencing lock in the tracker). One line, pointer only.

Leave engine.131 T7 and engine.136 untouched.

---

## Status log

### engine.239 — status (drained from ROLLOUT, 2026-09-20 / S477)

**Hoods read their own canon (SIM_DOCTRINE §17).** (a) `v3NeighborhoodWriter` hood-name-keyed retail/crime/mood table (2020s Oakland: West Oakland retail 22/22, Temescal 2nd) → `hoodProfileFromCanon_` from EmployerCharacter label + income + BoomIndex + employer depth; life-line gates city-relative (`536684df`). (b) ten hoods had no `S.neighborhoodDynamics` track (city scalar, lockstep) → adopt a cluster via canon Adjacent (`2cd142a9`). (c) child-area employers fold to parent; newly tracked hood carries last cycle's Sentiment; Phase2 NeighborhoodState before CityDynamics (`a1f973a3`). Auditor incoherence reads direction (`289e897d`, Node, live on next audit). Bench: C108 control (PROD @100) vs treatment on live-synced C107, 0 errors; West Oakland retail 3.42 → 7.92, Temescal 8.07 → 4.92.

### engine.249 — status (drained from ROLLOUT, 2026-09-20 / S477)

**Superseded in part 2026-12-12 (pipeline.133, PROD stage 127):** the premise below that the table tracks about 11% of the city no longer holds — the table is tied to the city figure every Cycle ([[2026-12-12-the-hood-table-counts-every-resident]]); the size-weighted migration split it ruled stays.

**Hood demographics take the whole city's migration in 22 equal shares (RULED builder 2026-09-20: items 1–3 approved).** `updateNeighborhoodDemographics.js:161-164` lands `migration / liveHoodCount` absolute heads on every hood of a table that is ~11% of the city: table +3.2%/cycle vs city +0.32%; Lake Merritt / Uptown / KONO / Baylight +13–16% a cycle; the same false hook every cycle ("Lake Merritt seeing N% population growth", C105–C108: 18/17/15/13%); hoods the map reads as outflow (Laurel −2, KONO −1) still grow; every arrival split 15/70/15 flattens hood age mixes. Every engine reader uses RATIOS of this table, never its headcount. **Build:** (1) scale the applied migration by table-sum ÷ `World_Population.totalPopulation`, recomputed each cycle; (2) split by hood size × the hood's own `Neighborhood_Map.MigrationFlow`, so a negative-flow hood loses people in a growth week; (3) arrivals take the hood's own age mix. One function; predictions before the bench fire. **STILL OPEN — the four small hoods (Lake Merritt 532 with 102 tracked citizens, Uptown, KONO, Baylight) sit upside down against the rest, and that problem is NOT dropped. What the builder rejected is this seat's offer to fix it by a one-time rebase — rewriting the world's numbers so the code reads better is the opposite of the doctrine (SIM_DOCTRINE §1, §8, §16). Do not re-propose a rebase in any wrapper. The answer has to come through the sim: causes that move people over cycles (§16 drift over static backfill), designed with the builder**

### engine.249 — items 1, 3 + size half of 2 built, bench-proven 2026-09-27 (S499, engine-sheet)

`c15e4d3e`: applied migration = city migration × table ÷ city (recomputed per cycle, loud if
`S.worldPopulation.totalPopulation` is missing); each hood's share ∝ its own size × calendar inflowMod;
arrivals and leavers in the hood's own age mix. **Predicted before the fire:** table ≈ +0.4%, every hood
near that rate, none above ~1.5% (bench table 89,907 = 19.1% of city 470,107; migration ~1,860).
**Bench SANDBOX 0908 @126 C139:** table 89,907 → 90,252 (**+0.38%**); every hood **+0.36% to +0.41%**
(Baylight 0.41, Lake Merritt 0.40, KONO 0.40 … Jack London 0.36) — was +3–16% for the small hoods;
0 new Engine_Errors. **Still open:** the flow-signed half of item 2 — a negative-`MigrationFlow` hood
losing people in a growth week needs an intra-city churn rate (how many people move between hoods per
flow unit): a builder call. The four small hoods stay upside down against the rest until a sim cause
moves people — no rebase (standing ruling).

## Changelog

- 2026-09-05 (engine-sheet, S423, latest) — **Tasks 2–3 shipped with engine.131 T7 — LIVE PROD @52.** The builder ruled the T7 split option 2, which unblocked the file. Bench @48 C111/C112 (proof table in the sports plan §T7 shipped): economy blob 22 keys, business fold survives Brooklyn/Glenview rows, 0 errors both fires. Every task on this plan is now live; the row closes pending the C106 live smoke.
- 2026-09-05 (engine-sheet, S423, later) — **Bench-proven C109–C110 on SANDBOX 0831 @47, LIVE at PROD @51.** Predicted before the fire and observed exactly: Crime_Metrics 18 → 23 (five appends at 109), Montclair frozen at 108, 22 rows → 110 on the second fire; every served restaurant and fast-food name a Business_Ledger row across both cycles; Engine_Errors 0 → 0 → 0. Deploy record: [[../reference/DEPLOY_HISTORY]] §PROD @51. Live self-heals the five rows at C106 (engine append path) — the plan's "replay" note was wrong on inspection.
- 2026-09-05 (engine-sheet, S423) — **Tasks 1, 4, 5, 6, 7, 8 shipped; 2–3 HELD behind engine.131 T7.** Measure-twice first: the four wiring cards still held (NEIGHBORHOOD_ECONOMIES at :105/:804, 18 crime profiles incl. Montclair, Dollar Pho at food:124, Jack London at famous:486, both weight blobs ORPHANED WRITE). Live read: Crime_Metrics 18 rows = Montclair ghost + five canon hoods missing (Brooklyn, Baylight District, Eastlake, Ivy Hill, San Antonio); Business_Ledger 52 food/nightlife/fast rows across all 22 hoods. **The collision:** `git show e9ce67a5` (T7, ships dark) lands hunks in `mapToCanonicalNeighborhood_` and `calculateNeighborhoodEconomies_` — exactly Tasks 2–3 — and DEPLOY staging overwrites that file with live base, so a second variant of the file would not survive a push. Tasks 2–3 wait for the T7 ruling and ride with it. Sequencing lock cleared (C105 fired 08-31 clean). Crime iterates `S.canonHoods.list` (the Phase-1 SET, ADR-0016) rather than `S.neighborhoodState` keys — the state loader filters to the max Cycle, the set does not. Characters authored from INSTITUTIONS §Neighborhoods per the builder's pointer. Food v2.4's pool ×3 concat + name-dedupe had cancelled every lean it applied; v2.5 draws weighted without replacement. Tests 28/28 new + 101/101 approval + 18/18 envelope; suite 200/201 (djDirect pre-existing).
- 2026-08-30 (grok) — Initial plan from remainder research + four Haiku wiring cards. Inbox copy for Claude.

### engine.249 — builder ruling 2026-09-27 on the flow-signed half (item 2)

Verbatim: "Right now the citizens are moving on a rebase with their pay so it's less about limiting moves and more
that moving is based on a citizens level. The system is using the financial gates but tiers and fame should play
into eventually." **Read:** there is no intra-city churn *rate* to author. Movement between hoods comes from
citizens moving on their own level — today the financial gates (pay/net worth), later tier and fame too. So the
hood table's flow-signed share should derive from the tracked citizens' own relocations (the relocation/migration
engine's moves, weighted by the level that gates them), not from a dial on the hood table. Next build: wire
demographics' inter-hood movement to the citizens' actual moves; tiers/fame as gate inputs are a later extension.

### engine.249 — flow-from-moves sized before building (engine-sheet S502, 2026-09-28)
Measured on the bench (SANDBOX 0908, live-synced C109, fires C110–C118, 108 tracked relocations, 1,044 tracked
citizens, hood table 44,591 → **42.7 table people per tracked citizen** — the natural scale if each tracked mover
stands for the same share of the table). Net weekly tracked flow × 42.7 ÷ hood size: **West Oakland +14.9%/week**
(net +8 tracked/week — the G-EC72 funnel), Rockridge −3.4%, Uptown −6.6% (small hood), Downtown −2.0%, the rest
within ±2%. Wired at that scale, one boom week compounds into a runaway on the table and its growth hooks.
**Held for the builder, two calls:** (1) the scale — full representation (42.7), or damped (e.g. the table follows the
tracked moves at a fraction, or only the net *direction* signs each hood's share of the city's migration, which
keeps the engine.249 size split and adds no new magnitude); (2) whether the West Oakland funnel (G-EC72) is ridden or
damped first, since it is most of the flow. Recommendation: sign-only — each hood's share of city migration is scaled
by the sign and relative size of its tracked net flow, so a hood the citizens are leaving loses people in a growth
week (the ruling's point) without a new magnitude to tune.

### engine.249 — builder took sign-only 2026-09-28 ("I'll take your advice"); built S502
`relocationTransfer249_` (updateNeighborhoodDemographics.js): last Cycle's per-hood net tracked movers
(`S.relocationNetFlow` in processRelocations_, carried on PREV_RELOC_FLOW_JSON because Phase 3 runs before Phase 5)
point a between-hood transfer. Each hood's transfer is capped at 2 × its own share of the city's migration ×
|f|/max|f|; the smaller of the losing and gaining sides sets the total, so the table total is untouched. Applied
after the base migration in the hood's own age mix, no calendar modifier. Test `scripts/relocationTransfer249.test.js`.

