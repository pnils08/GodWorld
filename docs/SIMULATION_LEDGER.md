# Simulation_Ledger — Citizen Architecture Guide

**Tab:** `Simulation_Ledger` on GodWorld spreadsheet
**Simulation_Ledger rows:** 940 / max POP-01055 (S360 live — row-32 canon-drift mint +9; audit prints current count) | **Columns:** 55 (A–BC; **Famous BC added S412** engine.118 — `C<cycle>` when the citizen assumed fame at UsageCount ≥ 25, blank otherwise; permanent, Tier-1 floor, out of decay; **SkillTags BB added S336** employment-living-system — pipe-separated category tags from the 15-field taxonomy holding BOTH truths (current job + trained field), backfilled on 740 Active adults, stamped at settlement/mint, consumed by runCareerEngine v2.7's rehire matcher; **since engine.144 loop 1 the settlement writes the FIELD the kid was aimed at; since engine.145 (S411) the three catalog-only categories (`Trades`, `The Vulnerable`, `2041-Specific`) resolve to a business field through `skillTagField_` — 53 blank adults filled from role 2026-09-02, 2 left blank (not jobs); engine.146 (S411, PROD @21) writes the two truths as two pipe-joined tokens (current, then trained) at both role-change intake sites — token 1 = current job's field, token 2 = trained field when different; 24 disagreeing rows trued the same day**; **LineageId BA** (heritage line linkage); StatusStartCycle AY + HealthCause AZ added S312 engine.52 — activated dormant health-lifecycle wiring in `generationalEventsEngine.js`, which reads both by header name; added to prod AND sandbox; MemoryRegisters added at AX S282 — seams plan B1+B3 substrate, DialState-pattern JSON `{"biases":[...],"unlived":[...]}`, written ONLY by the Phase-9 compressor fold; `.biases` LIVE-in-code S283 Task 6 (bias-intent drain — cap 5, asymmetric reinforce/challenge), `.unlived` LIVE-in-code S283 Task 8 (branch-event capture at fold — cap 3); SMPageId at AW S262; DialState at AV S256, engine.31) | **Sim Year:** 2041
**Age rule:** Age = sim year − BirthYear (`simYearOf_`; 2042 for C105–C156). Never hardcode a year.

This is the single source of truth for every simulated person in the main ledger. Other ledgers (Generic_Citizens, Cultural_Ledger, Business_Ledger, Faith_Organizations, Chicago_Citizens) hold additional populations — total world population is **1,200+** across all ledgers combined.

**Canonical column definitions:** `schemas/SCHEMA_HEADERS.md` under `## Simulation_Ledger` — auto-generated header list, refreshed via Apps Script `exportAndPushToGitHub`. Live sheet is **55 columns (A–BC)** as of S412 (BA LineageId, BB SkillTags S336, BC Famous S412 — see the header block above); the A–AZ table below covers the 52 columns as of S312, including AU (Gender, confirmed S146), AV (DialState, added S256 — engine.31 per-citizen 8-dial JSON machine state `{base, streak, mood, folded, chaosExposure?, maneuver?}` — `mood`+`folded` since engine.177 S438: mood persists and decays, `folded` is the watermark cycle of the last stamped LifeHistory entry folded; TraitProfile col R is the derived face), AW (SMPageId, added S262 — citizen-loop Phase 2 per-citizen Supermemory-page pointer; lazy-filled, blank until a citizen is first woken), AX (MemoryRegisters, added S282 — persistence-seams B1 bias ledger + B3 unlived register, one shared DialState-pattern JSON cell `{"biases":[...],"unlived":[...]}`; additive fields, defensive parse, never wiped; sole writer is the Phase-9 compressor fold — `.biases` drain LIVE-in-code S283 seams Task 6 (`utilities/compressLifeHistory.js` `foldBiasIntents_`, fed by `S.biasIntents` from the `generateCitizensEvents.js` bias-lite pool), `.unlived` capture LIVE-in-code S283 Task 8 (branch-tagged events leaving the raw-20 window at `foldAgedOutEntries_`, cap 3, actual-event-only per B3 derivation rule); both clasp-deploy pending), AY (StatusStartCycle, added S312 engine.52 — cycle a health status was entered; drives duration brackets/forced resolution in `processHealthLifecycle_` and the career income-hit timing) and AZ (HealthCause, added S312 engine.52 — filled by the Health_Cause_Queue operator loop, cited on Hospital_Ledger rows) — folded into §Column Reference's new `### Wake & Health (AU–AZ)` subsection at S321. SCHEMA_HEADERS reports 52 (regenerated S312). When the sheet drifts from this doc, SCHEMA_HEADERS is ground truth. *(Phase 41.6 backlink, S156.)*

**S256 engine.31/.32 live deploy notes:** LifeHistory (col O) **cleared** for all 904 citizens — full history (4051 entries) archived to `LifeHistory_Archive` (rows 567–4617, schema Timestamp/POPID/Name/EventTag/EventText/Neighborhood/Cycle). DialState seeded via dampened back-date fold (`scripts/backdateCitizenDials.js`). Col O now accumulates fresh entries per cycle; live fold-on-trim compressor (engine.32) folds + archives on overflow. Citizen-card milestones read archive + O (`scripts/buildCitizenCards.js`).

**Exits (engine.90, S428):** a citizen whose Status is `deceased` or `Traded` leaves this tab for `Citizen_Archive` — the row verbatim plus exit metadata — once the mover (`Phase11-CitizenArchive`, World_Config `citizenArchiveEnabled=1`) runs. POPIDs are minted from World_Config `popIdHighWater` (`utilities/popIdAllocator.js`), never from this tab's max alone, so an archived POPID is never reissued. A Traded citizen comes back by restore onto this tab under the same POPID (`ReturnedCycle` stamped). Plan: `docs/plans/2026-08-21-citizen-archive.md`.

**Authoritative current-state pointer:** `docs/engine/LEDGER_AUDIT.md` — refreshed via `scripts/auditSimulationLedger.js` (engine-sheet's lane). Last refresh S234 (captures S232 canon.3 T9 backfill +22 rows + NEW pending-Status drift + lowercase 'active' regression). Headline counts in this doc are approximate; LEDGER_AUDIT is ground truth for tier/status/POPID-gap distributions.

Last audited: Session 250 (2026-06-01, real-time refresh via `auditSimulationLedger.js`) — total 903. Tier: T1 21 / T2 64 / T3 210 / T4 608 (T4 +45 vs S234 = the S243 youth seed). Status: 872 Active + 22 pending + 9 Retired (the S234 lowercase 'active' sentinel has since normalized to Active). Prior: S234 (858; S232 canon.3 T9 backfill POP-00958..00973 + 6 squatter realignments).

---

## Population Structure

The SL holds ALL simulated people, not just city citizens. ClockMode determines who they are and how the engine processes them.

| ClockMode | Count | Who they are | Engine processing | Roster Tab |
|-----------|-------|-------------|-------------------|------------|
| **ENGINE** | 509 | Oakland city citizens | Full lifecycle — career, household, education, neighborhood, relationships, civic, bonds | — |
| **GAME** | 91 | Oakland A's players and staff | Game-mode micro events only. No career/household/education engines. | `As_Roster` |
| **CIVIC** | 46 | Government officials, council | Civic-mode events. Council votes, initiative processing. | — |
| **MEDIA** | 29 | Bay Tribune journalists | Media-mode events. 7 role-specific pools (editor, columnist, reporter, etc.) | `Bay_Tribune_Oakland` |

**Simulation_Ledger total: 964 rows** (live, read-back verified 2026-08-21 S386 — max POPID POP-01079 after minting Pablo Almanzar POP-01078 + Dillon Brooks POP-01079, the two unresolved C104 sports-feed names). *Prior headline: ~837 rows (S185 post-trim; max POP-00951 after the S184 female-balance +150) — that figure sat unrevised across ~200 sessions, which is the exact drift `.claude/rules/engine.md` warns about: a truth doc reconciled later is a lying memory now.* ClockMode breakdown above is from S105 audit and confirmed drifted — re-run `scripts/auditSimulationLedger.js` for current sub-counts. **Full world population: 1,200+** across Simulation_Ledger + Generic_Citizens (286) + Cultural_Ledger (39) + Business_Ledger (53) + Faith_Organizations (17) + Chicago_Citizens (125). No LIFE-mode citizens remain on the live sheet.

### GAME Mode Breakdown

| Level | Count | Teams |
|-------|-------|-------|
| MLB | 31 | Oakland A's |
| AAA | 19 | Las Vegas Aviators |
| AA | 20 | Midland RockHounds |
| A | 21 | Stockton Ports |

### Tier System

| Tier | Count | Protection | Who |
|------|-------|-----------|-----|
| **T1** | 17 | Protected — never delete, never change attributes to fit narrative | Dynasty core (Keane, Aitken, Dillon, Davis, Horn, Kelley), Mags, key journalists, Lucia Polito |
| **T2** | 58 | Important — careful with changes | Named characters, faith leaders, celebrities, key civic officials |
| **T3** | 214 | Standard | Named citizens with specific roles, minor league players |
| **T4** | 386 | Generic — can be modified or replaced | Demographic voice citizens from S68 census |

### Status

| Status | Count |
|--------|-------|
| Active | 664 |
| Retired | 9 |
| Recovering | 2 |
| detained | — |

---

## How Citizens Enter the System

| Path | Who | Process |
|------|-----|---------|
| **Engine emergence** | T4 citizens | `generateGenericCitizens_()` creates new T4s in Generic_Citizens. At 3+ media mentions, they promote to SL. |
| **Edition intake** | Citizens named in published editions | `editionIntake.js` parses editions → writes to intake tabs. **CURRENTLY BROKEN** — writes to wrong tab names. |
| **Manual addition** | Named characters, athletes, faith leaders | Scripts like `integrateAthletes.js`, `integrateFaithLeaders.js`, `integrateCelebrities.js`, or direct API writes during maintenance. |
| **Mike** | Athletes from game sessions | Added to SL or As_Roster manually from MLB The Show / NBA 2K data. |

---

## Engine Processing by ClockMode

### ENGINE Mode (509 citizens)

Full lifecycle processing in Phase 5:

| Engine | What it does |
|--------|-------------|
| `runRelationshipEngine_()` | Alliance, rivalry, mentorship bonds |
| `runNeighborhoodEngine_()` | Neighborhood events, migration pressure |
| `runCareerEngine_()` | Career transitions, promotions, layoffs. Updates EmployerBizId. |
| `runEducationEngine_()` | Education level progression |
| `runHouseholdEngine_()` | Household formation, dissolution |
| `runCivicRoleEngine_()` | Civic engagement (for CIV-flagged only, but flags currently empty) |
| `runGenerationalEngine_()` | Generational wealth, inheritance |
| `runYouthEngine_()` | Youth-specific events (age-gated) |
| `generateCitizensEvents_()` | Rich life event pipeline |
| `checkForPromotions_()` | Career promotions |
| `processHouseholdFormation_()` | Marriage, household creation |
| `processGenerationalWealth_()` | Wealth accumulation |
| `processEducationCareer_()` | Education-career link |
| `processGentrification_()` | Displacement risk |
| `processMigrationTracking_()` | Migration intent and movement |

### GAME Mode (91 citizens)

Minimal processing — life events from games, not from lifecycle engines:

| Engine | What it does |
|--------|-------------|
| `generateGameModeMicroEvents_()` | 7 archetype-specific event pools based on TraitProfile. Birth, trade, injury, milestone events. |
| `buildEveningFamous_()` | Tier 1-2 players appear as celebrity sightings in evening content |

GAME citizens do NOT get career transitions, household formation, education, or neighborhood processing. Their sports data lives on `As_Roster`, not the SL.

### Source-built sports state intake (not deployed)

[[archive/plans/2026-08-02-sports-stat-event-intake]] adds a separately gated
Dashboard writer for four exact, existing-citizen actions: injury, return,
call-up, and trade-away. Every confirmation resolves one POPID and physical
roster row plus one `Simulation_Ledger` row, then applies the feed row and all
applicable effects in one Sheets batch:

- injury writes owner-compatible `injured` or `serious-condition`,
  `StatusStartCycle`, and reviewed `HealthCause`;
- return writes `Active` and clears `StatusStartCycle` and `HealthCause`;
- call-up writes exact confirmed roster Team/Position and citizen RoleType;
- trade-away writes exact destination state and `Status=Traded`, but does not
  delete or archive the citizen.

All four append one deterministic `[SportsRoster]` LifeHistory line, one
`LifeHistory_Log` row, and one citizen-scope `Ripple_Ledger` row. Feed Notes
never become LifeHistory prose. Exact source hashes and read-back fail closed;
an ambiguous result requires builder review. This is source state only: no
Dashboard deployment or live Sheet proving write has occurred.

### CIVIC Mode (46 citizens)

Council and government processing:

| Engine | What it does |
|--------|-------------|
| `generateCivicModeEvents_()` | Council hearings, committee actions, health events for recovering officials |
| `runCivicInitiativeEngine_()` | Initiative votes and implementation |

### MEDIA Mode (29 citizens)

Tribune journalist events:

| Engine | What it does |
|--------|-------------|
| `generateMediaModeEvents_()` | 7 role-specific pools: editor, columnist, reporter, podcast-host, photographer, analyst, media-staff. Base 20% chance, T1 +10%, T2 +5%, cap 45%. Context-aware (reads civic load, sentiment, crime, weather, sports season, cultural activity). |

---

## Column Wiring (S321 audit)

4-agent wiring audit, 2026-07-16 — every one of the 52 Simulation_Ledger columns classified CAUSAL (a cycle-path read changes an outcome), RECORD (written/displayed, no behavioral read), or DEAD (no cycle-path writer or reader). RECORD splits: **RECORD-by-design** (timestamps, display names, pointers — correct as-is, nothing to fix) vs. **RECORD-gap** (computed or written every cycle but nothing reads it — candidate to wire or kill).

| Verdict | Count | Columns |
|---|---|---|
| CAUSAL | 43 | A, E–M, O, R, S, T–Y, Z–AK, AL, AM, AN, AO, AP, AR, AS, AU, AV, AX, AY, AZ |
| RECORD-by-design | 8 | B, C, D, N, P, Q, AT, AW |
| DEAD | 1 | AQ |
| **Total** | **52** | |

**S321 gap closures (same session as the audit — all four gaps wired, cycle-proven 0716b):**
- **MaidenName (C)** — was `Middle ` (DEAD, 3 stray values preserved into CitizenBio). Repurposed S321 Mike-direct: GC-spouse promotion (`bondEngine.js` `setC('MaidenName', pick.last)`) keeps the spouse's birth surname so heritage survives marriage. RECORD-by-design until heritage scoring consumes it. Header renamed on sandbox AND live (S321 deploy window); SCHEMA_HEADERS regen'd from live same window.
- **CareerMobility (AJ)** — CAUSAL. First reader: `runCareerEngine.js` `maybeTransition_` — stagnant citizens roll shift/lateral at 1.25× (declining 1.4×), applied before the physics clamps. One-cycle lag by phase order.
- **The six migration columns (AL–AQ) stay (builder 2026-09-28, engine.34 D1 closed):** none models a citizen leaving Oakland; they are the within-city relocation system's own fields (engine.55/.249).
- **MigrationReason/Destination/MigratedCycle (AN–AP)** — CAUSAL. First reader: `processSettledInCheck_` (`migrationTrackingEngine.js`) — 10 cycles after a move, the verdict line ("the move worked" / "same problems, new address") is decided by reason-appropriate physics (cost moves judged on landing-hood housingPressure, opportunity moves on trajectory). Proven C119: Eric Taveras, exactly the predicted citizen.
- **ReturnedCycle (AQ)** — LIVE (corrected S502). Writer: Citizen Archive restore (`utilities/archiveCitizenExits.js` `restoreCitizenPlan_`, operator via `scripts/restoreCitizen.js`). Cycle-path reader: `undockedEligible_` (`casinoLedgerEngine.js`, called every fire from `generationalWealthEngine.js`) + `scripts/undockedDraw.js`. Not a kill candidate.

**Correction to the raw audit:** the A–O auditor block classified LifeHistory (O) as RECORD ("never parsed to gate behavior") — that's wrong. `educationCareerEngine.js` `settleAdulthood_` gates the fire-once 18th-birthday settlement on `indexOf('[Adulthood]')`; `generationalWealthEngine.js` `processMoneyLoop_` checks for `'crossed six figures'` as a once-only milestone; `deriveEducationLevels_` checks `indexOf('Graduation')`; `calculateCitizenIncomes_` extracts an income band via `extractIncomeBand_`. Reclassified CAUSAL here and in §Column Reference below.

**Scope note:** verdicts for Z–AK reflect engine.60/61 (commits a90ce599/6bbed839) — cycle-proven on sandbox 0716b, live push pending. Re-check SavingsRate/DebtLevel/CareerMobility against whatever actually ships if the sandbox iteration changes shape before deploy.

---

## Column Reference (A–AZ) — Full Data Flow

Every column is a data point in someone's life. This maps who writes each column, who reads it, what format it expects, and what valid values look like. Audit verdicts (S321) are appended per column — see §Column Wiring above for the summary and the gap/dead list.

### Identity (A–E)

**There is no `Name` column (G-PF22, S409).** The sheet carries `First` (B) and `Last` (D) separately; the `Name` field in `output/simulation_ledger_snapshot.jsonl` is synthesized by `scripts/dumpLedger.js` and exists only in the snapshot. A sheet query using `headers.indexOf('Name')` gets −1 and reads `undefined` for every row — it manufactures absence, reporting "not in ledger" for citizens who are present. Resolve by name through `lib/sheets.js` `matchCitizensByName(name, rows)` / `findCitizensByName(name)` (exact full-name first, substring fallback, returns every hit — homonyms are the caller's call), never by a hand-rolled join.

| Col | # | Header | Valid Values | Writers | Readers | S321 Verdict |
|-----|---|--------|-------------|---------|---------|--------------|
| A | 1 | POPID | `POP-00001` format. Unique. Never reuse. | processIntake_ (godWorldEngine2.js), integration scripts | Universal key — everything reads this | **CAUSAL** — `generateGameModeMicroEvents.js:502` `getCitizenDialBands_` lookup |
| B | 2 | First | Text | processIntake_ (godWorldEngine2.js), integration scripts | All event generators, buildDeskPackets, display | RECORD-by-design (display) |
| C | 3 | MaidenName | Birth surname (repurposed S321; was `Middle `) | bondEngine GC-spouse promotion (`setC('MaidenName', pick.last)`) | heritage scoring (future) | **RECORD-by-design** — keeps the birth-line after marriage; header renamed both sheets S321 |
| D | 4 | Last | Text | processIntake_ (godWorldEngine2.js), integration scripts | All event generators, buildDeskPackets, display | RECORD-by-design (display) |
| E | 5 | OriginGame | Text (source game/integration) | Integration scripts | — | **CAUSAL** — `generateGameModeMicroEvents.js:363` MLB check routes event pool |

### Classification (F–J)

| Col | # | Header | Valid Values | Writers | Readers | S321 Verdict |
|-----|---|--------|-------------|---------|---------|--------------|
| F | 6 | UNI (y/n) | Yes/yes/No/no/n | Integration scripts | **BUG:** Engine checks `=== "y"`, never matches actual values. See Flag State section. | **CAUSAL** — `generateGameModeMicroEvents.js:368` + `runEducationEngine.js:343` + `generationalEventsEngine.js:196` gate event pools |
| G | 7 | MED (y/n) | Yes/yes/No/no/n | Integration scripts | Same bug. | **CAUSAL** — routes media archetype, skips education |
| H | 8 | CIV (y/n) | Yes/yes/No/no/n | Integration scripts | Same bug. | **CAUSAL** — routes civic pools |
| I | 9 | ClockMode | ENGINE / GAME / CIVIC / MEDIA | Integration scripts, cleanup; `processAdvancementIntake` existing-row door (engine.338: an intake row that names a clock moves it; blank keeps), `sportsRetire_` (engine.333: → ENGINE at the flip) | Event generators (mode gates), lifecycle engines, buildDeskPackets | **CAUSAL** — `generateGameModeMicroEvents.js:482` mode routing, central lifecycle router |
| J | 10 | Tier | 1-4 (integer) | processIntake_ (godWorldEngine2.js), integration scripts | Event generators (T1 +10% chance), buildDeskPackets, prioritizeEvents | **CAUSAL** — `runEducationEngine.js:338` T3/T4-only education; event-frequency bias T1+10%/T2+5% |

### Core State (K–N)

| Col | # | Header | Valid Values | Writers | Readers | S321 Verdict |
|-----|---|--------|-------------|---------|---------|--------------|
| K | 11 | RoleType | Text. ENGINE: "Carpenter". GAME: "Shortstop, Oakland A's" | runCareerEngine (transitions), integration scripts | buildDeskPackets, civic engines, economicLookup, linkCitizensToEmployers | **CAUSAL** — `generateGameModeMicroEvents.js:364` pitcher-role event routing; media-role routing |
| L | 12 | Status | `Active` (canonical case — engine.283: the health-discharge and judicial-release writers write `Active`; exact-match readers `runCareerEngine`, `undockedEligible_` skip a lowercase cell) / Retired / health states lowercase (hospitalized, critical, recovering, injured, serious-condition) / detained / deceased | runCareerEngine, generationalEventsEngine (health; death → `deceased`; engine.377: the retirement event → `Retired`, and only an Active citizen rolls it — a Retired, detained or health row never does), judicialLifecycle (custody; an arrest receipt cut in Phase 4 for a citizen retired the same Cycle is trued to restore `Retired`), chaosCarsEngine, civic engines, integration scripts | All event generators (skip non-Active), buildDeskPackets | **CAUSAL** — universal skip gate (inactive/deceased/retired); `generationalWealthEngine.js:286` |
| M | 13 | BirthYear | 4-digit year. Age = sim year − BirthYear (`simYearOf_`). | Integration scripts, cleanup | educationCareerEngine, householdFormation, youthEngine (age gates), buildDeskPackets | **CAUSAL** — age linchpin: `educationCareerEngine.js:229` (settlement), `runYouthEngine.js:372` (youth gate), `generationalWealthEngine.js:318` (money-loop minor gate) |
| N | 14 | OrginCity | Text (legacy misspelled column name) | — | — | RECORD-by-design |

### Life Data (O–S)

| Col | # | Header | Valid Values | Writers | Readers | S321 Verdict |
|-----|---|--------|-------------|---------|---------|--------------|
| O | 15 | LifeHistory | Long text — accumulated life events. **Minors (age < 18 from BirthYear) receive youth-engine lines only since engine.144 loop 3/4 (S411, PROD @18/@19): the per-citizen adult decks step aside; the household shared moment still reaches them** | All event generators (append each cycle), compressLifeHistory; under 18 → `runYouthEngine_` only (+ the household moment) | buildDeskPackets, queryLedger, citizenContextBuilder, enrichCitizenProfiles | **CAUSAL** (S321 corrects the raw A–O auditor's RECORD call — see §Column Wiring) — `educationCareerEngine.js` `settleAdulthood_` gates the fire-once 18th-birthday settlement on `indexOf('[Adulthood]')`; `generationalWealthEngine.js` `processMoneyLoop_` checks `'crossed six figures'` once-only milestone; `deriveEducationLevels_` checks `indexOf('Graduation')`; `calculateCitizenIncomes_` extracts income band via `extractIncomeBand_` |
| P | 16 | SpouseId | 'POP-NNNNN First Last' (ID + name) | bondEngine `marryCitizens_` (both spouses); `wireFamilyMatch_` (family drip + engine.109 household intake) | spouse-drip tooling | **RECORD** (S321 regen caught live rename CreatedAt→SpouseId — the `marryCitizens_` 'prod no-ops until rollout rename' guard is now live-active; full verdict next audit) |
| Q | 17 | LastUpdated | In-world stamp `Y{year}C{cycle}` from `inWorldStamp_(ctx)` — never the wall clock (infrastructure.22, 2026-12-13; before it ~20 writers wrote `ctx.now`, a Sheets date). A cell no writer has touched since keeps its old date | `updateNamedCitizens_` (godWorldEngine2 — every ENGINE row each fire), runAsUniversePipeline (active GAME rows each fire), and every Phase-4/5 writer that touches the row (life lines, intake edit, promotion, conduct, career, money, fame/tier ladder) | Display only: queryLedger, lookupPOPIDs. Excluded from the wd-cards row hash (`volatileHeaders`) and from Citizen_Archive snapshot equality. Nothing compares it as a date or a Cycle | RECORD-by-design (timestamp) |
| R | 18 | TraitProfile | `Archetype:X\|Mods:a,b\|social:0.7\|...\|V:1.5\|Updated:cNN` | compressLifeHistory v1.5 (Phase 9), integrateAthletes | generateCitizensEvents v2.8 (archetype weights, tone, motifs), buildDeskPackets (voice cards) | **CAUSAL** — `generateCitizensEvents.js:509` (archetype weight definitions), `:2775` (applied to event pools 1.3-1.4x); `storyHook.js:1214` persona match; derived from DialState by `compressLifeHistory.js:426` |
| S | 19 | UsageCount | Integer | processIntake_ (godWorldEngine2.js), processAdvancementIntake | — | **CAUSAL** — `generateCitizensEvents.js:233` (public figure pool), `:2113` + `:2369` (UsageCount >= 8 gates). engine.88 (S339): journalists now accrue it from their OWN landed work — `cron-desk-run.js` appends a `byline-landed` Citizen_Media_Usage row at gate-pass, `ingestPublishedEntities.js` appends `byline-published` at edition publish; `processMediaUsage_` counts both into the author's row (tier bars 3/6/9, engine.69 decay) |

### Location & Household (T–Y)

| Col | # | Header | Valid Values | Writers | Readers | S321 Verdict |
|-----|---|--------|-------------|---------|---------|--------------|
| T | 20 | Neighborhood | Canonical Oakland neighborhood (see `lib/canonNeighborhoods.js`; 21-name map roster as of S256) | runNeighborhoodEngine, migrationTrackingEngine, processIntake_ (godWorldEngine2.js) | Everything location-aware: buildDeskPackets, aggregateNeighborhoodEconomics, civic engines, gentrification | **CAUSAL** — `loadNeighborhoodState.js:37` per-hood dynamics; neighborhood event pools; engine.61 `creditFactorFor_` (banking credit) |
| U | 21 | HouseholdId | `HH-XXXX-XXX` format (`HH-CCCC-Innn` = household intake, engine.109) | householdFormationEngine, seedHouseholds, bondEngine weddings, `formIntakeHouseholds_` | generationalWealthEngine, migrationTrackingEngine, queryFamily | **CAUSAL** — `generationalEventsEngine.js:343-366` birth physics requires household; household reconciliation grouping |
| V | 22 | MaritalStatus | `married` / `divorced` / `widowed` / `single` / `youth` (under 18) — five values only, never blank, never `partnered` (engine.302, builder 2026-10-19) | intake arrival (single, youth under 18 — never the profile's dice, engine.339) + `wireFamilyMatch_` / `formIntakeHouseholds_` (engine.109); newborn `createChildRow_` (youth); `youthComesOfAge_` (youth → single at 18); `widowSurvivingSpouse_` (death → widowed); `marryCitizens_` (married); `processDivorces_` (divorced — 3 crisis kinds in 13 Cycles, a major loss among them; SpouseId cleared); GC promotion `checkForPromotions` | bondEngine `bondCanCourt_` (single/divorced/widowed court), household engines, citizenContextBuilder, wakePerception, buildInitiativePackets | **CAUSAL** — birth eligibility (`checkBirth_`), courting/wedding gates; drift sentinels in `scripts/auditSimulationLedger.js` |
| W | 23 | NumChildren | Integer | householdFormationEngine, `formIntakeHouseholds_` (engine.109: the count of child rows, never the profile's dice); intake arrival writes 0 (engine.339) | — | **CAUSAL** — 3-child cap in `checkBirth_`; `runHouseholdEngine.js:523` family flavor |
| X | 24 | ParentIds | JSON array: `["POP-00005","POP-00594"]` | `wireFamilyMatch_` (drip + household intake, engine.109); manual/script | — | **CAUSAL** — `generationalWealthEngine.js:727` inheritance flow; `educationCareerEngine.js:536` 18th-birthday settlement parent-edu leg; `bondEngine.js:1722` family bonds |
| Y | 25 | ChildrenIds | JSON array: `["POP-00595","POP-00596"]` | `wireFamilyMatch_` + `formIntakeHouseholds_` (engine.109); manual/script | — | **CAUSAL** — `householdFormationEngine.js:297` family-tree reconcile branch logic; JSON array mirror of ParentIds |

### Hospital income persistence (engine.218)

Landed 2026-09-14 (codex-led, engine-sheet S459); bench and PROD status: [[plans/2026-08-29-employment-system-cascade]] D7. Hospital income protection uses existing LifeHistory (O), Income (AA), Status (L), and StatusStartCycle (AY); no column is added. The unstamped metadata line is `[HospitalIncomeState] statusStart=<current StatusStartCycle>|hit=<original IncomeHit admission key>`. `hit` retains the original `[IncomeHit A<n>]` key, not the loss-event Cycle.

`runCareerEngine_` writes the state with a loss and migrates an existing exact-current legacy marker. `runGenerationalEngine_` carries it across hospitalized↔critical transitions and removes it on recovery. StatusStartCycle remains the duration clock for the current health status. Both wealth floors honor a matching active loss; owner draws remain separate. `compressLifeHistory_` retains the latest metadata line outside the raw event window and excludes it from event folding. The narrative Career-Health loss remains a normal event in LifeHistory_Log.

### Economics (Z–AE)

| Col | # | Header | Valid Values | Writers | Readers | S321 Verdict |
|-----|---|--------|-------------|---------|---------|--------------|
| Z | 26 | WealthLevel | 0-12 integer | generationalWealthEngine, integrateAthletes, applyEconomicProfiles | seedHouseholds | **CAUSAL** — writer `deriveWealthLevel_` (`generationalWealthEngine.js:836`, S363 + engine.135 D1 bands to 12); `generateCitizensEvents.js:2447` + `:2057` gate micro-event pool by wealth bracket |
| AA | 27 | Income | Dollar amount (integer) | runCareerEngine (+6-12% promotion, -12-20% layoff), applyEconomicProfiles, integrateAthletes, applyGameNightMoments `sportsRetire_` (engine.338: a Tier 1–2 sports retirement sets Income to World_Config `postCareerIncomeTier1/2` — appearances, not a job; Tier 3–4 untouched) | aggregateNeighborhoodEconomics, buildDeskPackets, householdFormation, gentrification, migrationTracking | **CAUSAL** — scales accrual (income/52×rate×eduF×superF×yieldF); `migrationTrackingEngine.js:244` rent-burden gate |
| AB | 28 | InheritanceReceived | Boolean flag | generationalWealthEngine | — | **CAUSAL** — `deriveWealthLevel_` inheritance boost gate (`:605-606`) |
| AC | 29 | NetWorth | Dollar amount | generationalWealthEngine, casinoLedgerEngine, judicialLifecycle, chaosCarsEngine | — | **CAUSAL** — accrual state + casino settlement; WealthLevel is pure NetWorth bands. engine.254 Task 6b: when a custody case closes with a release, `judicialSettleLostPay_` takes one week's pay (Income ÷ 52) per Cycle held, once per case (every tier, non-GAME, was Active before the arrest) engine.271: three more charges, all by the shock rule (savings cover it, or zero and one debt level): a court fine when a case closes `diverted` / `held-served` (`judicialSettleFine_`, share of Income by ChargeGravity, capped below grave), a ticket fine (`chaosTicketFine_`, Phase 4), and on tax day the owner household's property tax split among its adults (`collectPropertyTax_`). Minors never pay; GAME clock pays no fine or ticket. |
| AD | 30 | SavingsRate | Percentage (decimal) | generationalWealthEngine, applyEconomicProfiles | — | **CAUSAL** — accrual multiplier (first reader: engine.60 S320) |
| AE | 31 | DebtLevel | 0-6 level (not dollars); a mint seed can sit at 7-10 (`deriveDebtLevel_`) and only falls or defaults | generationalWealthEngine, casinoLedgerEngine, judicialLifecycle (+1 when the custody lost-pay charge exceeds NetWorth, cap 6) | maneuverEngine (retreat at `maneuverRetreatDebt`), bondEngine (appeal), the debt pressure tag | **CAUSAL** — integer level. engine.276: `processMoneyLoop_` leans it one step a Cycle at a chance — up while NetWorth is under `debtLineMultiple` × the hood's MedianIncome, down while over — never writing above 6; a promotion takes a level off and a job loss (`S.jobLosses`) puts one on; at 6 or over each Cycle carries a 1-in-`debtDefaultCycles` chance of default (level 1, NetWorth 0, `DialState.debtDefault`). `processCasinoLedger_` same cap on a loss that zeros NetWorth. `docs/SIMULATION_LEDGER` previously said "Dollar amount" — that was stale (corrected 2026-08-31). |

### Education & Career (AF–AK)

| Col | # | Header | Valid Values | Writers | Readers | S321 Verdict |
|-----|---|--------|-------------|---------|---------|--------------|
| AF | 32 | EducationLevel | Adults (credential, identity once set): hs-dropout / hs-diploma / some-college / associates / trade-cert / bachelors / masters / doctorate. Minors (<18, restamped from age every cycle — S409 education loop): Pre-K / Elementary / Middle School / High School. Plural vocab ONLY — the engine no longer writes `bachelor` / `graduate` | educationCareerEngine (`deriveEducationLevels_` fill-only, `deriveMinorEducationStage_` minors, `settleAdulthood_` at 18), generationalEventsEngine (`[Graduation]` writes the next credential via `graduationCredential_`), processAdvancementIntake (mint) | buildDeskPackets, migrationTrackingEngine, generationalWealthEngine `EDU_SAVINGS_FACTOR`, bondEngine `bondFitnessOf_`, `settleAdulthood_` parent rank | **CAUSAL** — savings yield 1.0-1.2x; courtship +0.08/+0.15; migration displacement-risk gate; parent rank into the 18th-birthday draw. NOT a job gate and NOT an advancement input (engine.135 E1 removed that; the S321 note here was stale) |
| AG | 33 | SchoolQuality | Numeric rating | educationCareerEngine | — | **CAUSAL** — the child's own school score (engine.396): stamped each Cycle on every minor in a household, public or private alike: the hood's `SchoolQualityIndex` (Neighborhood_Demographics; +1 on an Established+ heritage line) — builder 2026-12-11 "Private doesn't mean a 10"; a missed K–8 (School_Roll) holds `schoolMissedK8Quality` to 18; sports-layer minors not stamped. Read by `settleAdulthood_`'s career-entry draw (at or over `settleSchoolTwoAt` +2, `settleSchoolOneAt` +1) and the 22–28 graduation (`graduationFourYearAt`) |
| AH | 34 | CareerStage | entry / mid / senior / retired | educationCareerEngine | queryFamily | **CAUSAL** — advancement state machine gates |
| AI | 35 | YearsInCareer | Integer | educationCareerEngine | — | **CAUSAL** — tenure gates (>=5 entry→mid, >=10 mid→senior) |
| AJ | 36 | CareerMobility | advancing / stagnant / declining | educationCareerEngine | runCareerEngine `maybeTransition_` (S321 wire) | **CAUSAL** — stagnant 1.25× / declining 1.4× on shift/lateral transition rolls |
| AK | 37 | LastPromotionCycle | Cycle number (integer) | runCareerEngine `applyEmployerSuccess_` (engine.135 E2 — written only on a real employer promotion); educationCareerEngine reads it | — | **CAUSAL** — cyclesSincePromotion gates the stagnation hook (>=40, tracked employees only, 0.5%/cycle) |

### Migration (AL–AQ)

engine.55 (S316): AN–AP went live with intra-city relocation — the intent
ladder resolves as moved-within (whole household units sort toward
economically-fitting neighborhoods, max 2 units/cycle). Nodes permanent:
Neighborhood only ever changes to another canonical Neighborhood_Map node.

| Col | # | Header | Valid Values | Writers | Readers | S321 Verdict |
|-----|---|--------|-------------|---------|---------|--------------|
| AL | 38 | DisplacementRisk | 0–10 risk score | migrationTrackingEngine | buildCivicVoicePackets, buildInitiativePackets, generateCitizensEvents | **CAUSAL** — `migrationTrackingEngine.js:395` >=8 planning-to-leave, `:397` >=5 considering |
| AM | 39 | MigrationIntent | staying / considering / planning-to-leave | migrationTrackingEngine | buildCivicVoicePackets, buildInitiativePackets | **CAUSAL** — `:609` relocation lane eligibility (planning-to-leave → pressure lane) |
| AN | 40 | MigrationReason | job / family / cost / crime / opportunity / displaced (+ 'arrived to challenge a failing office' on a challenger mint) | migrationTrackingEngine (relocation, engine.55); `mintChallengerOnLedger_` (updateCivicApprovalRatings.js) | `processSettledInCheck_` (S321 wire) | **CAUSAL** — picks the settled-in verdict physics (cost→pressure test, opportunity→trajectory test) |
| AO | 41 | MigrationDestination | Canonical neighborhood name (the hood moved INTO — equals Neighborhood after a within-city move) | migrationTrackingEngine (relocation, engine.55); cleared by `restoreCitizenPlan_` | `processSettledInCheck_` (S321 wire); `undockedEligible_` / `undockedDraw.js` (away only when ≠ Neighborhood, S502) | **CAUSAL** — verdict skipped if the citizen drifted off the recorded destination |
| AP | 42 | MigratedCycle | Cycle number of last intra-city move (or a challenger's arrival) | migrationTrackingEngine (relocation, engine.55); `mintChallengerOnLedger_` | `processSettledInCheck_` (S321 wire); `undockedEligible_` | **CAUSAL** — fires the once-only verdict at +10 cycles |
| AQ | 43 | ReturnedCycle | Cycle number — set when an archived citizen is restored | `restoreCitizenPlan_` (operator) | `undockedEligible_`, `undockedDraw.js` | LIVE (corrected S502) |

### Economic Links (AR–AT)

| Col | # | Header | Valid Values | Writers | Readers | S321 Verdict |
|-----|---|--------|-------------|---------|---------|--------------|
| AR | 44 | EconomicProfileKey | Role key → Economic_Parameters tab | applyEconomicProfiles, runCareerEngine field-change hires (engine.354: a keyed row takes `catalogRoleKey_` of the new title, else the title; an unkeyed row keeps none), `processAdvancementIntake` existing-row door (engine.338: on a RoleType change, `catalogRoleKey_` of the new title or blank; a GAME row takes none), `sportsRetire_` (engine.333: SPORTS_OVERRIDE cleared) | generationalWealthEngine, aggregateNeighborhoodEconomics, linkCitizensToEmployers | **CAUSAL** — seeded-vs-unseeded income model selection (`generationalWealthEngine.js:468`); career income scaling (`runCareerEngine.js:749`, `:895`); settlement + money-loop skip guard |
| AS | 45 | EmployerBizId | `BIZ-00001` format → Business_Ledger | runCareerEngine (clear on layoff, set on transition) — the only bulk writer, linkCitizensToEmployers, was made read-only 2026-11-18, `processAdvancementIntake` existing-row door (engine.338: a named `BIZ-` on Business_Ledger or SELF_EMPLOYED / UNTRACKED; a tracked re-home grows that business's Employee_Count by one in the same pass) | buildDeskPackets | **CAUSAL** — `runCareerEngine.js:923` (clear on layoff), `:951` (sector shift), `:974` (lateral transition); self-employment check `:899` |
| BD | 56 | FormerEmployerBizId | `BIZ-` id (or SELF_EMPLOYED / UNTRACKED) the citizen worked for before retiring | engine.369 (2026-12-08): set at the retirement event (`applyRetirementLife_`, `generationalEventsEngine.js`) as EmployerBizId blanks; read by cards ("Formerly …"), wake perception, world-view. Also on Citizen_Archive before ArchiveReason. |
| BE | 57 | UnemployedSinceCycle | the Cycle a citizen's Status became Unemployed; blank when not Unemployed | engine.390 (added empty 2026-12-09, builder "Yes, add both"): written by the layoff, the no-room arrivals and the one-fire catch-up; the benefit ends `unemploymentBenefitCycles` after it; cleared by a hire or a retirement. No writer until the engine.390 build ships. Also on Citizen_Archive before ArchiveReason. |
| BF | 58 | LastPay | the citizen's pay before the job ended | engine.390 (added empty 2026-12-09): base of the unemployment benefit and of a pension if they retire out of work, and of the wage at a rehire; cleared by a hire or a retirement. No writer until the engine.390 build ships. Also on Citizen_Archive before ArchiveReason. |
| AT | 46 | CitizenBio | 1-2 sentence stable narrative identity. Survives LifeHistory compaction. engine.333 (builder 2026-11-07): may lead with one engine-owned `Now: …` sentence — the newest life-altering moment — replaced, never accreted; the authored prose after it is untouched. The wake's own-record read-back reads the Bio line first (600-char cut), so the front is where a long bio's newest chapter is heard. | applyCitizenBios (one-time, 17 T2 citizens so far); mint from Advancement_Intake CitizenBio (processAdvancementIntake); **applyGameNightMoments_ `sportsRetire_`** (`Now: Former <role>; retired C<N>.` on a feed `retirement`) | buildCitizenCards → wd-citizens card → wakePerception own-record read-back; queryLedger; checkLetterEligibility | first engine writer 2026-11-07 (engine.333); other milestones' `Now:` sentence: follow-on row |

### Wake & Health (AU–AZ)

Added S321 to §Column Reference — previously described only in the header prose (see line 9 history). All 6 read/written on the wake side (citizen-loop, Phase 9 compressor, health lifecycle) rather than the main Phase-5 cycle loop, but 5 of 6 are still CAUSAL: they change what fires next.

| Col | # | Header | Valid Values | Writers | Readers | S321 Verdict |
|-----|---|--------|-------------|---------|---------|--------------|
| AU | 47 | Gender | Text (confirmed S146) | Integration scripts | generationalEventsEngine, bondEngine | **CAUSAL** — `generationalEventsEngine.js:513` single-motherhood birth path; bondEngine opposite-sex marriage gate |
| AV | 48 | DialState | JSON 9-dial machine state (engine.31, S256; dial 9 `fandom` since engine.208, 2026-10-03 — an 8-dial row reads fandom 50 until seeded, fandom mood fades 0.9/Cycle, the other eight 0.8); additive `fan: 'as'|'oaks'|'both'` since engine.208 — the team a fan follows, written by the seed / household inheritance, carried by both serializers; additive `maneuver: {p, g, a, c}` field since engine.157 (S416) — the cycle's posture memory, written by `runManeuverEngine_` on change, carried through the Phase 9 fold like `chaosExposure`; additive `pressure: {cause: {n, l}}` since engine.201 (S449) — per-cause pressure run written by `emitPressureTag_` (Phase 5), carried by `deserialize_` / `serializeDialState_`; additive `wear: {d, l}` since engine.272 — integrity points currently worn off by a standing hardship and the last Cycle a step ran, written by the Phase 9 fold (`applyIntegrityWear_`), absent when nothing is owed; additive `debtDefault: {l, n}` since engine.276 — the Cycle the citizen last defaulted and the lifetime count, written by `processMoneyLoop_` (Phase 5), read by `trackHomeOwnership_` (no home purchase for `debtDefaultMarkCycles`), carried by `deserialize_` and both serializers; additive `lifeEvent: {k, d, c}` since engine.286 Task 2 — a held medium pursuit event (k `promotion`, d +1 break / −1 setback, c the Cycle it landed), written and cleared by `applyPromotionDie_` (Phase5-Career), read there for the promotion-order lift and the own shot at the writer for `lifeEventLiftCycles`, carried by `deserialize_` and both serializers | Phase-5 dial engines | 9 Phase-5 engines via `getCitizenDialBands_` | **CAUSAL** — every phase-5 engine reads `getCitizenDialBands_` for frequency multipliers 0.5-1.5x: `runEducationEngine.js:409`, `runNeighborhoodEngine.js:438`, `runRelationshipEngine.js:477`, `runCareerEngine.js:838`, `runHouseholdEngine.js:505`, `runConductEngine.js:176`, `runYouthEngine.js:195`, `generationalEventsEngine.js:442`, `generateGameModeMicroEvents.js:515` |
| AW | 49 | SMPageId | Supermemory page pointer (S262) | Citizen-loop Phase 2 (lazy-filled) | Citizen-loop wake side only | RECORD-by-design — Supermemory page pointer, wake-side; explicit no-cycle-read contract `lib/citizenPage.js:19-20` |
| AX | 50 | MemoryRegisters | JSON `{"biases":[...],"unlived":[...]}` (S282) | Phase-9 compressor fold only (`foldBiasIntents_`, `foldAgedOutEntries_`) | compressLifeHistory, resonanceRecall | **CAUSAL** — `compressLifeHistory.js:583` (fold biases), `:1316` (foldBiasIntents_), `:1372` (foldAgedOutEntries_); `resonanceRecall.js:128` (unlived), `:161` (biases) |
| AY | 51 | StatusStartCycle | Cycle number (engine.52, S312) | processHealthLifecycle_ | processHealthLifecycle_ | **CAUSAL** — `generationalEventsEngine.js:362` (duration calc), `:663` (duration bracket) → transition odds |
| AZ | 52 | HealthCause | Text (Health_Cause_Queue operator loop, S312) | Health_Cause_Queue operator loop | processHealthLifecycle_ | **CAUSAL** — `processHealthLifecycle_` transition probabilities by cause |
| BA | 53 | LineageId | Text (`LIN-…`, lazy-created; heritage) | `generationalWealthEngine.js` heritage step (founding + inheritance) | heritage step, `heritageTierByPop_`, settlement | **CAUSAL** — line membership; +1/+2 on the 18th-birthday draw |
| BB | 54 | SkillTags | Text, pipe-separated (`current\|trained`, S336/engine.146) | settlement, E3 hire, role-change intake | E3 hiring, hood pay, graduation track (engine.149) | **CAUSAL** — the field a citizen stands in |
| BC | 55 | Famous | Text (`C<cycle>` when assumed, blank otherwise; engine.118 S412) | `applyTierLadderState_` at UsageCount ≥ 25 (the cell — canon on record) | ladder (Tier-1 floor), decay (row frozen), citation pass (hard light dims FameScore instead) | **CAUSAL** — permanence; only the shine moves after |

---

## Flag State — FIXED (S106)

The UNI, MED, and CIV columns contain "Yes"/"yes"/"No"/"no"/"n" values. The engine previously checked `=== "y"` which never matched. **Fixed S106:** 9 engine files updated to `.toLowerCase().startsWith("y")`. 3 files already had correct checks. Deployed to GAS.

**Flag values (live data):**
- UNI=Yes/yes: 116 citizens (A's players + staff)
- MED=Yes/yes: 41 citizens (Tribune journalists)
- CIV=Yes/yes: 72 citizens (civic officials)

**Skip gates now fire correctly.** GAME-mode players will be excluded from career, household, education, neighborhood, and relationship engines on the next cycle run.

---

## Key Families

| Family | Members | Household |
|--------|---------|-----------|
| **Corliss** | Mags (POP-00005), Robert (POP-00594), Sarah (POP-00595), Michael (POP-00596) | HH-0084-001 (Mags+Robert), HH-0084-396 (Sarah), HH-0084-397 (Michael) |
| **Keane** | Vinnie (POP-00001), Amara (POP-00002) | HH-KEANE |
| **Dillon** | Benji (POP-00018), Maya (POP-00742), Rick Jr. (POP-00743) | — |

---

## Oakland Neighborhoods (col T value space)

**Single source of truth: `lib/canonNeighborhoods.js`** (do not hand-copy the list here — this section drifted into a stale 4th roster before S256). Three layers:
- `CANON_12` — core sim neighborhoods (citizen-residence assignment draws from this).
- `MAP_NEIGHBORHOODS` — the Neighborhood_Map roster, **21 as of S256** (was MAP_17; +Lake Merritt, Uptown, KONO, Baylight District).
- `CHILDREN` — sub-areas that legitimately appear in data (Montclair, Dimond, etc.).
- `CANONICAL_HOODS` — lowercased union; the membership test auditSimulationLedger + preMortemScan use.

**S256 roster alignment:** citizen-residence (CANON_12) and the map writer (`phase08 v3NeighborhoodWriter.js` NMAP_NEIGHBORHOODS) had drifted apart — 205 citizens lived in untracked hoods. Added Lake Merritt (98)/Uptown (89)/KONO-profile (12)/Baylight District to the writer; **live Neighborhood_Map still has 17 rows until the phase08 change deploys at C97** (new rows populate the cycle after). 6 stray col-T values reassigned to canon (Coliseum District→Baylight District, East Oakland→San Antonio, Montclair→Dimond, Jingletown→Fruitvale, Downtown Oakland→Downtown) — 0 strays remain. 'East Oakland' + 'Jingletown' are deliberately NON-canon (broad-region tokens) per canonNeighborhoods.

---

## Related Docs

| Doc | What it covers |
|-----|---------------|
| `docs/engine/LEDGER_AUDIT.md` | Full audit history (S68-S72), decisions, census details |
| `docs/engine/LEDGER_REPAIR.md` | S92-S94 corruption recovery, 5-step plan, post-recovery fixes |
| `docs/SPREADSHEET.md` | All 65 sheet tabs including SL context |
| `docs/engine/ENGINE_MAP.md` | Every engine function in execution order |
| `scripts/queryFamily.js` | Quick family check at boot |
| `scripts/queryLedger.js` | 6 query types against SL + editions |
| `scripts/buildMaraReference.js` | Generates citizen roster from SL for Mara |
