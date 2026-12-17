# GodWorld Spreadsheet Environment

**Sheet ID:** `GODWORLD_SHEET_ID` in `/root/.config/godworld/.env` (relocated S156 Phase 40.3)
**Service account:** `maravance@godworld-486407.iam.gserviceaccount.com` (read/write; CAN add tabs via batchUpdate addSheet — verified S305 Intake creation; cannot create new spreadsheet files)
**Total tabs:** ~65 total (53 visible in SCHEMA_HEADERS + 6 hidden/archived + utility tabs) | **Active:** ~45 | **Hidden (S139):** 6 | **Utility:** ~8

**Canonical column map:** `schemas/SCHEMA_HEADERS.md` — auto-generated row/col counts and A/B/C header list for every visible tab (53 as of 2026-04-15 refresh). Refresh via Apps Script `exportAndPushToGitHub` in `utilities/exportSchemaHeaders.js`. Ground truth when this doc's tab descriptions drift. *(Phase 41.6 backlink, S156.)*

Last audited: Session 234 (2026-05-24, /doc-audit data group) — Simulation_Ledger row count bumped to 858 (S232 canon.3 T9 backfill +22; max POPID POP-00973). Other per-tab row counts still from S105 and increasingly drifted — SCHEMA_HEADERS is the authoritative source for any specific tab. SCHEMA_HEADERS itself last regenerated 2026-05-12 (S213). Active Tabs table below carries S187 row counts — engine-sheet refresh on next dedicated audit pass.

---

## Tab Status Key

- **ENGINE** — Read/written by the GAS 11-phase engine (`clasp push` deploys)
- **SCRIPT** — Read/written by Node.js scripts (`scripts/`, `lib/`)
- **DASHBOARD** — Read by the Express dashboard API
- **MIKE** — Manually maintained by Mike
- **DEAD** — Not read by any active code. Candidate for archival/deletion.
- **LEGACY** — Referenced in engine code but the reference is dead or bypassed

---

## Active Tabs — Engine Core

These are read/written during every cycle run.

Hospital income persistence (engine.218, landed 2026-09-14, codex-led) uses existing Simulation_Ledger cells; no tab or column is added. LifeHistory carries protected `[HospitalIncomeState]` metadata; LifeHistory_Log retains the narrative loss event. See [[SIMULATION_LEDGER]] §Hospital income persistence and [[plans/2026-08-29-employment-system-cascade]] D7 for the format, landing status and proof. The historical column counts below remain dated inventory; `schemas/SCHEMA_HEADERS.md` lists the current recorded headers.

| Tab | Rows | Read By | Write By | Purpose |
|-----|------|---------|----------|---------|
| **World_Config** | 11 | ENGINE | ENGINE | Engine configuration parameters |
| **Simulation_Calendar** | 1 | ENGINE | ENGINE | Current sim date, season, holiday |
| **Dashboard** | 50 | ENGINE, DASHBOARD | ENGINE | 7 cards, 28 data points for dashboard |
| **World_Population** | 1 | ENGINE | ENGINE | Birth/death/migration totals |
| **World_Drift_Report** | 1 | ENGINE | ENGINE | Demographic drift metrics |
| **Cycle_Weather** | 12 | ENGINE, SCRIPT, DASHBOARD | ENGINE | Weather by cycle |
| **Neighborhood_Weather** | 0 | SCRIPT | ENGINE | Weather by neighborhood by cycle (engine.374; created by the first fire that writes it) |
| **Simulation_Ledger** | 922 | ENGINE, SCRIPT, DASHBOARD | ENGINE | **The citizens.** 50 columns (A-AX; MemoryRegisters at AX S282, SMPageId AW S262, DialState AV S256, Gender AU). All ClockModes. Max POPID POP-01037 (S282 live). |
| **LifeHistory_Log** | 3,223 | ENGINE, SCRIPT, DASHBOARD | ENGINE | Citizen life events. 9 columns (PlaceId, WithPopId added 2026-11-25, engine.356). |
| **Generic_Citizens** | 277 | ENGINE, SCRIPT | ENGINE | Emergence pipeline — Tier 4 citizen generation |
| **Household_Ledger** | 529 | ENGINE | ENGINE | Household groupings, rent, ownership |
| **Undocked_Draw** | 6/cycle | ENGINE, SCRIPT | ENGINE | engine.175 (S438): next cycle's UNDOCKED cast — fire N appends `cast-1..3` + `alt-1..3` for TargetCycle N+1 (`TargetCycle, DrawCycle, Seed, Slot, POPID, Name, BirthYear, Neighborhood, Role, Employer`). Append-only; a cycle with rows is read, never redrawn. The tab is the switch: missing = no draw, show market closed. Orchestrator reads it for `TargetCycle = cycleCount+1` (contract: spacemolt plan (a′)). **LIVE tab created 2026-09-08 19:08 (S438b) after kimi's live mint proof (Desai POP-00946) — 82 tabs; empty until engine.175 reaches PROD with the dials wave, then the first live fire draws cycle N+1's cast and opens the show market.** |
| **Casino_Ledger** | 2 + slips | ENGINE | ENGINE | 4b wager tab — ARMED on live 2026-09-01 (S410, builder sign-off): 15 headers + `HOUSE` float row 250000. Bench C106 proof: 9 open sports slips, 0 errors. |
| **Family_Relationships** | 2 | ENGINE | ENGINE | Parent-child links (mostly in SL ParentIds/ChildrenIds) |
| **Relationship_Bonds** | 211 | ENGINE | ENGINE | Active alliance/rivalry/mentorship bonds |
| **Relationship_Bond_Ledger** | 2,424 | ENGINE | ENGINE | Full bond history |
| **Neighborhood_Map** | 22 | ENGINE, SCRIPT | ENGINE, SCRIPT | 22 neighborhoods, 34 cols (S423 engine.148 P2: cols AF–AH `WeatherZone` (zone label → `applyWeatherModel` zone table), `Adjacent` (comma list, mirrored into `S.neighborhoodAdjacency` → crime spillover), `AttentionWeight` (0–2, spotlight bonus + event priority) — authored from `scripts/fixtures/hood-geography.json`, live 2026-09-05; the loader throws on a blank) (S423 engine.99 #9: col AE `ChildAreas` — authored spoken sub-places that fold to the row's hood, e.g. Montclair → Piedmont Ave; seeded into `S.canonHoods.children`, resolved by `resolveHoodOrChild_`) (S398 engine.135 B1: cols Y–AD `IncomeTier, BoomExposure, BoomIndex, EmployerCharacter, WealthMin, WealthMax` authored from INSTITUTIONS §Neighborhoods, `MedianIncome` re-based; live 2026-08-30) (S315: trajectory block replaced gentrification block; S352 engine.99: East Oakland row added + CoreSimRank col X — ADR-0016 truth source for the hood set AND the core-sim subset/draw order; loader: phase01-config/canonNeighborhoodLoader.js, detector: scripts/auditHoodDrift.js) (S414 engine.160: `MedianRent` is a RENDERING of `hoodRentShare` × `MedianIncome` / 12 — Phase 2 derives it, `neighborhoodTrajectoryEngine` writes the cell only when it disagrees; edit `MedianIncome` or the share, never the rent cell) |
| **Event_Content_Ledger** | 253 | ENGINE, SCRIPT | HAND, SCRIPT | Sheet-resident event content (S289 Design A + engine.49 auto-author): `line` pool rows + `fragment` slot fillers + `pool` weight rows (engine.393: a PoolKey's draw weight, Text blank), 9 cols A–I (Kind/PoolKey/Slot/Text/Weight/Conditions/Tags/Grain/Active). Read by `loadEventContentLedger_` Phase 2 → `S.contentLedger`; empty/missing tab = no-op fallback to hardcoded pools. Written by hand + post-cycle `scripts/draftContentRows.js` (`auth:auto` provenance; Active kill switch). DSL + source whitelist live in the loader — see `loadEventContentLedger.js` |
| **Neighborhood_Demographics** | 22 | ENGINE, SCRIPT, DASHBOARD | ENGINE | Per-neighborhood population/income/age; 22 hoods = the Neighborhood_Map set (East Oakland row added S398, live 2026-08-30); Unemployed/Sick are envelopes of the World_Population dials (engine.133/135) |
| **Crime_Metrics** | 17 | ENGINE, SCRIPT, DASHBOARD | ENGINE | QoL index, patrol, hotspots per neighborhood |
| **Transit_Metrics** | 180 | ENGINE, SCRIPT, DASHBOARD | ENGINE | Ridership, delays, construction |
| **Domain_Tracker** | 46 | ENGINE, SCRIPT, DASHBOARD | ENGINE | Domain activity and cooldowns |
| **Edition_Coverage_Ratings** | 9 | ENGINE | SCRIPT | Per-domain media ratings (-5 to +5). Cols: Cycle, Domain, Rating, ArticleCount, Reporter, Tone, Processed. Written by rateEditionCoverage.js post-publish, read by applyEditionCoverageEffects_ Phase 2 (S137b) |
| **Civic_Office_Ledger** | 999* | ENGINE, SCRIPT, DASHBOARD | ENGINE | Council members, civic officials, factions |
| **Initiative_Tracker** | 994* | ENGINE, SCRIPT, DASHBOARD | ENGINE | 5 civic initiatives with votes, status, timeline |
| **City_Treasury** | 1 | ENGINE | ENGINE | engine.262 (S502) general-fund ledger, Baylight apart — OPENING / PREFUNDED / REVENUE / APPROPRIATION / RENEWAL rows, BalanceAfter |
| **Judicial_Ledger** | 0+ | ENGINE | ENGINE | engine.254 Task 6 (2026-09-30, PROD @128) — one row per court case: 21 columns (CaseId J-C<cycle>-<POPID> … PriorStatus, SourceEventId, Counterparty); written direct by `persistJudicialLedger_` at Phase10-CyclePacket, read by `runJudicialLifecycle_` (Phase5-Judicial); one open row per POPID |
| **Hospital_Ledger** (L–P) | — | ENGINE | ENGINE | engine.254 Task 6 appended IntakeType, SourceSystem, SourceEventId, TransferFromId, PriorStatus (cols 12–16; grid resized 11→16); Task 8 stamps L–O on every new row (an intake from its receipt; a repair row `unclassified` / `reconcile`) |
| **Care_Justice_Census** | 216/Cycle | ENGINE | — (Task 10) | engine.254 Task 8 — the weekly count of who is in care and in custody, derived from Hospital_Ledger and Judicial_Ledger by Cycle stamp: 22 columns, 9 typed rows per scope (hospital 6 types + `all`, judicial `arrest` + `all`) for the 22 table hoods, `unallocated` (tracked citizens outside them) and `city` (the covered sum). Tracked citizens counted from the ledgers; other residents are the hood table's modelled numbers, each staying exactly `careJusticeOtherHospitalStayCycles` / `careJusticeOtherCustodyStayCycles`. Written direct by `persistCareJusticeCensus_` at Phase10-CareJusticeCensus; a missed Cycle is written `unavailable` by the next one |
| **Civic_Sweep_Report** | 8 | ENGINE | ENGINE | Civic sweep results |
| **WorldEvents_Ledger** | 239 | ENGINE, SCRIPT | ENGINE | Legacy world events |
| **WorldEvents_V3_Ledger** | 183 | ENGINE, SCRIPT | ENGINE | V3 world events |
| **Event_Arc_Ledger** | 653 | SCRIPT, DASHBOARD | — (frozen) | **FROZEN S313 (Mike-direct)** — arc loop retired (loader + lifecycle + writer disabled; stories are seeded, never re-ingested). Historical data C70–C101; cols T–AF were the deleted v1 arc engine's, never written since. |
| **Cultural_Ledger** | 33 | ENGINE, SCRIPT, DASHBOARD | ENGINE | Cultural figures, fame scores |
| **Texture_Trigger_Log** | 295 | ENGINE | ENGINE | Neighborhood texture triggers |
| **Story_Seed_Deck** | 1,346 | ENGINE, SCRIPT | ENGINE | Story seeds for media |
| **Story_Hook_Deck** | 288 | ENGINE, SCRIPT, DASHBOARD | ENGINE | Story hooks for desks |
| **Cycle_Seeds** | 10 | ENGINE | ENGINE | RNG seeds per cycle |
| **Cycle_Packet** | 46 | ENGINE, SCRIPT | ENGINE | Serialized cycle output (JSON blobs) |
| **Media_Briefing** | 18 | ENGINE, SCRIPT | ENGINE | Media room briefing packet |
| **Media_Ledger** | 39 | ENGINE, DASHBOARD | ENGINE | Media event records |
| **Riley_Digest** | 85 | ENGINE | ENGINE | Compressed cycle digest for pattern detection |
| **Engine_Errors** | 25 | ENGINE, SCRIPT | ENGINE | Unified diagnostic ledger (S216 engine.15 P3 expanded 5→10 cols: +Class/Source/Severity/Resolved/Hash). Captures runtime errors (godWorldEngine2), test fails (`lib/diagnosticLedger` opt-in), audit findings (`engineAuditor --ledger`). |

*Civic_Office_Ledger and Initiative_Tracker show ~1000 rows due to Google Sheets grid allocation, actual data is much smaller.

### `World_Config` grief calibration (engine.94)

These six required key→value rows calibrate the bounded `MemoryRegisters.grief` consumer. They are loaded through `loadConfig_`; missing, nonnumeric, or out-of-range values fail loud. Structural behavior—C+1 start, inclusive expiry, source cap 3, deduplication, non-stacking, maximum one grief response per Cycle, and existing-tag dial routing—remains in code.

| Key | Approved value | Purpose |
|---|---:|---|
| `griefDurationCycles` | 3 | ordinary grief duration in Cycles |
| `griefHolidayDurationCycles` | 5 | stress-holiday grief duration in Cycles |
| `griefParticipationMultiplier` | 0.80 | active-grief atmospheric participation multiplier |
| `griefPublicActivityMultiplier` | 0.75 | public and out-and-about pool multiplier |
| `griefSupportMultiplier` | 1.25 | living-support pool multiplier |
| `griefResponseChance` | 0.35 | maximum-one reserved response probability |

`phase01-config/engine94SheetContract.js` code-carries the approved starting calibration and seeds only missing rows before cache creation or any Cycle mutation. Existing valid operator-tuned values are preserved. `scripts/applyGriefWorldConfig.js` remains an explicit audit/rehearsal tool; the production Sheet does not depend on replaying sandbox writes.

### `World_Config` citizen-floor dials (engine.148)

Six rows, self-armed by `ensureEngine148Config_` at boot (same contract as engine.94/161; missing → seeded, malformed → throw). Builder tunes by cell, live next cycle.

| Key | Default | Range | What it moves |
|---|---|---|---|
| `hoodCitizenFloor` | 12 | 0–500 int | Active Simulation_Ledger citizens a hood should hold. Under it the hood is *under-floor*: the generic feeder draws it heavier (×(1+2·deficit)), the surfacing quota and the migration wave point at it. 0 switches the floor off. |
| `hoodFloorPromotePerCycle` | 6 | 0–100 int | **Migration wave** (builder-ruled 2026-09-05): Active Generic_Citizens rows promoted straight to the ledger from under-floor hoods each cycle, most-deficient hood first, no EmergenceCount gate. `checkForPromotions_` → `selectFloorWaveRows_`. 0 disables. |
| `hoodFloorSurfaceQuota` | 20 | 0–500 int | Unnamed ENGINE citizen events per cycle whose Generic_Citizens crossing is forced and drawn from under-floor hoods (deficit-weighted) — the earned road (engine.58, 3 ticks = a row) pointed at the empty hoods. `generateCitizensEvents_` → `pickUnderFloorGc_`. |
| `gcSurfaceChance` | 0.06 | 0–1 | The engine.58 lottery dial (was the `GC_SURFACE_CHANCE` code literal): per unnamed ENGINE citizen event, chance the week crosses a Generic_Citizens name. |
| `gcPoolFloorFemale` | 120 | 0–500 int | Active female Generic_Citizens rows aged 18+ the feeder keeps the waiting room at (builder-ruled 2026-09-05: the sim runs male-heavy, the room skews female; engine.304: adults only). The feeder grows a side only while it is under its floor, at the full `gcPoolMaxPerCycle` cap. |
| `gcPoolFloorMale` | 40 | 0–500 int | Same for the male side. |
| `gcPoolFloorYouth` | 40 | 0–500 int | engine.304 (builder 2026-10-19: kids into the background) — Active Generic_Citizens rows under 18. Youth slots alternate sex and alternate with adult slots while both are short; a minor is a student. |
| `gcPoolMaxPerCycle` | 12 | 0–100 int | engine.304 (builder 2026-10-19: add more women) — rows the feeder may mint a cycle while a floor or a hood line is short (was the 8 literal). |

Headcount per hood is counted once per cycle on first read (`getHoodHeadcount_`, child spellings fold via `ChildAreas`); `hoodFloorDeficit_` = (floor − count) / floor. The wave draws the sex the Active ledger is short of first (`waveSexPreference_`), and a row minted into the room this cycle waits one cycle before a wave can take it.

### `World_Config` post-career income (engine.338)

Seeded at open by `ensureEngine338Config_` (`engine94SheetContract.js`, same self-arm contract as engine.276); read fail-loud by `postCareerIncome_` in `applyGameNightMoments.js` at the sports retirement flip (`sportsRetire_`). The phase checks both keys and the Tier / Income columns before it writes its first line whenever a club retirement row is on the feed, so a missing key refuses the whole phase for that Cycle — no row moves, no line lands — and the Engine_Errors row names the feed row's citizens.

| Key | Default | Range | Meaning |
|---|---|---|---|
| `postCareerIncomeTier1` | 250000 | 0–10,000,000 | Income a Tier 1 player takes at the sports retirement flip — appearances, events, the name; not a job. The playing salary ends here. Builder's figure 2026-11-07 (anchor: Mason Miller 130,000 post-career). |
| `postCareerIncomeTier2` | 120000 | 0–10,000,000 | Same for Tier 2 (anchors: the three MUBA rows authored at 70–145,000). Tier 3–4 keep their pay — the hiring pools re-price them when a job lands. |

### `World_Config` UNDOCKED switches (pipeline.125)

Seeded at open by `ensurePipeline125Config_` (`engine94SheetContract.js`, same self-arm contract), each at the value the code carried, so a fire with the three at their seeds runs as the fire before them. A malformed cell stops the fire at open by name; a missing key stops its reader by name (ADR-0015 §4). The node-side keys (`undockedPilotsPerNight`, `undockedWindowMinutes`, `undockedShowReserve`) are the node cuts' (build plan C1) and never stop the engine.

| Key | Default | Range | Read by | Meaning |
|---|---|---|---|---|
| `undockedCastN` | 3 | 1–12 int | `undockedDrawCast_` | Cast drawn for the next Cycle (alternates stay 3). The draw is uniform; a past pilot returns only by it. |
| `undockedGamePointsFrom` | 0 | 0–100000 int | `loadUndockedFeed_`, casino `points_ou` settle | K = the first TargetCycle scored in game points; 0 = off. From Cycle K the board breaks a points tie by credits, then first to reach the score, then POPID. A points over/under placed before K settles on the share scale (`PointsShare`). |
| `undockedPilotLinesFromNight` | 0 | 0–1 int | `generateCitizensEvents_` pilot pool | 1 = a pilot airing this Cycle draws only `ecl:kind:pilot` rows (which can read `pilotpoints` / `pilotcredits` / `pilotcontracts`); 0 = any `source:undocked` row, as before. |

### `World_Config` care line pools (engine.393)

Seeded at open by `ensureEngine393Config_` (`engine94SheetContract.js`, same self-arm contract); read once a Cycle by `loadCareRule_` (`utilities/careRule.js`, `Phase2-CareRule`). A value outside 0/1 or a blank cell stops a live fire at open (`ensureEngine393Config_`); a missing key on a dry run or replay logs to Engine_Errors and the rule stays off.

| Key | Default | Range | Read by | Meaning |
|---|---|---|---|---|
| `careLinePoolsOn` | 0 | 0–1 int | `loadCareRule_` → `S.careRule`; `careGroupOf_` in the generator and the week's moment writers | 1 = a citizen in hospital (hospitalized, critical), mending (injured, serious-condition, recovering) or custody (detained) draws only their own `care.<group>` Event_Content_Ledger lines, the other moment writers skip them, and nobody else's line names them; 0 = off, every citizen reads `care=none`. Set to 1 only after the care rows are on the tab. |

### Approval ceiling state and calibration (engine.94)

The sustained-high-approval ceiling uses eight required `World_Config` rows. Missing, nonnumeric, or out-of-range values fail loud; code owns streak/lifecycle invariants while Sheet values own calibration.

| Key | Approved value | Purpose |
|---|---:|---|
| `approvalCeilingThreshold` | 80 | approval at or above this value advances the streak |
| `approvalCeilingMinStreakCycles` | 3 | minimum consecutive high-approval Cycles before rolls begin |
| `approvalCeilingBaseChance` | 0.05 | scandal probability at the minimum streak |
| `approvalCeilingChanceStep` | 0.05 | probability added per further high-approval Cycle |
| `approvalCeilingMaxChance` | 0.30 | maximum scandal probability per Cycle |
| `approvalCeilingScandalDurationCycles` | 3 | inclusive owned-scandal duration |
| `approvalCeilingApprovalDrop` | 12 | immediate approval-point correction on trigger |
| `approvalCeilingElectionPenalty` | 25 | incumbent-score penalty while `Status=scandal` |

`Civic_Office_Ledger` carries three engine-owned columns appended after `Approval`: `HighApprovalStreak` (integer), `AutoScandalUntilCycle` (inclusive Cycle), and `AutoScandalSource` (`approval-ceiling` or blank). The source field distinguishes bounded engine-created scandals from manual/civic status; the engine never auto-clears a scandal it does not own. Election turnover clears all three fields so a challenger cannot inherit an incumbent's state.

`phase01-config/engine94SheetContract.js` seeds missing rows and appends missing state headers before cache creation, ledger loading, time advance, or any other Cycle mutation. It is idempotent, preserves valid operator tuning, and aborts before writes on malformed config or schema conflicts. `scripts/applyApprovalCeilingConfig.js` remains an explicit audit/rehearsal tool rather than a production deployment prerequisite. Regenerate `schemas/SCHEMA_HEADERS.md` from live after the first production Cycle self-arms the columns.

---

## Active Tabs — Intake & Media Pipeline

Read/written by Node.js scripts during edition production.

| Tab | Rows | Read By | Write By | Purpose |
|-----|------|---------|----------|---------|
| **Intake** | 1 | ENGINE | MIKE, ENGINE | Lean engine.51 citizen front door (First/Last/Age/Neighborhood/RoleType/Category/Family/Notes/IntakeStatus) — created on prod S305; processed by `processIntake_` Phase 5, fed by `mediaRoomIntake.js` |
| **Media_Intake** | 222 | SCRIPT | SCRIPT | Citizen intake from editions |
| ~~Storyline_Intake~~ | — | — | — | **DELETED 2026-10-02 (engine.268, builder-approved).** 363 rows exported to `output/archive/storyline_tabs_retired_c109.json` |
| **Citizen_Usage_Intake** | 852 | SCRIPT | SCRIPT | Citizen usage tracking with POPID |
| **Citizen_Media_Usage** | 500 | ENGINE, SCRIPT | ENGINE, SCRIPT | Citizen media appearances (cleaned S99) |
| ~~Storyline_Tracker~~ | — | — | — | **DELETED 2026-10-02 (engine.268, builder-approved).** Superseded by Storyline_Ledger; 240 rows exported to `output/archive/storyline_tabs_retired_c109.json` |
| **Storyline_Ledger** | 23 | SCRIPT (buildWorldSummary desk_signal, buildDeskPackets, curation) | SCRIPT (cron-saturday-run.js step 6b) | Storylines keyed to engine events (crisis arcs, initiative stages); Status engine-owned; every registry entry has a row (engine.270). 97 legacy rows C103–C108 kept as record |
| **Employment_Roster** | 658 | SCRIPT | SCRIPT | Citizen-employer linkage |
| **Health_Cause_Queue** | 3 | ENGINE | ENGINE | Phase 11 health cause assignments |

---

## Active Tabs — Sports Feeds

**`Undocked_Feed`** (S376) — approved UNDOCKED episodes. Engine cannot read repo
disk, so this is the transport for the show feed. Pushed post-approval by
`undockedShowGate.js --push`, read Phase-2 by `loadUndockedFeed_`. Sits with the
sports feeds because it is the same shape: `Oakland_Sports_Feed` is feed instance
1, this is instance 2. 14 columns from pipeline.125 (`PointsShare` trailing, the
night's share-scale points beside game-scale `PointsDelta`; a 13-column tab reads
as before).

Game data from Mike's MLB The Show / NBA 2K sessions.

| Tab | Rows | Read By | Write By | Purpose |
|-----|------|---------|----------|---------|
| **Oakland_Sports_Feed** | 134 | ENGINE, SCRIPT | MIKE | A's/NBA game results, transactions, player features. 20 columns — engine reads SeasonType, TeamsUsed, Team Record, Streak, EventTrigger, HomeNeighborhood, FanSentiment, PlayerMood, FranchiseStability, EconomicFootprint, CommunityInvestment, MediaProfile. Last row per cycle = season-state (S137b) |
| **Chicago_Feed** | 53 | ENGINE | MIKE | Chicago city events |
| **Chicago_Sports_Feed** | 72 | LEGACY | MIKE | Bulls game results — engine no longer reads (phased out S136, after C91) |

---

## Active Tabs — Reference & Roster

Maintained for reference by scripts and Mara audits.

| Tab | Rows | Read By | Write By | Purpose |
|-----|------|---------|----------|---------|
| **As_Roster** | 89 | SCRIPT | MIKE | A's player roster — POPID, position, team, tier. NEW S105. |
| **Bay_Tribune_Oakland** | 29 | SCRIPT | MIKE | Tribune journalist roster. NEW S105. |
| **Chicago_Citizens** | 123 | SCRIPT | ENGINE | Bulls players + Chicago city citizens |
| **Business_Ledger** | 175 | ENGINE, SCRIPT, DASHBOARD | SCRIPT | 175 businesses (BIZ-00001–00179 with gaps); every Neighborhood_Map hood ≥ 6 rows since S398 (engine.135 Phase C, 72-row fill BIZ-00108–00179 + 32 storefront rows re-based to the plan §Pay scale); `Avg_Salary` is the tracked-employer Income floor's input (D3) |
| **Business_Archive** | 0 (lazy) | ENGINE | ENGINE | engine.96 Task 7 (S413): the closure ledger — a closed business's full `Business_Ledger` row + `ArchiveReason`, `ExitCycle`, `SourceEventId`, `ClosedCycle`, moved by `Phase11-BusinessArchive` once its stated headcount is 0 and no tracked worker remains (copy → read-back by BIZ_ID → remove). Tab created by a Phase-10 ensure intent at the first closure; BIZ-IDs never reissued (`bizIdHighWater`). Mirrors the Citizen_Archive pattern (engine.90) |
| **Citizen_Archive** | 0 | SCRIPT (`dumpLedger.js` second snapshot, resolver), ENGINE (restore) | ENGINE (`Phase11-CitizenArchive`, flag `citizenArchiveEnabled`) | engine.90 (S428): cold full-row home for citizens who left `Simulation_Ledger` — the 55-column row verbatim at exit + `ArchiveReason`, `ExitCycle`, `SourceEventId`, `LastActiveStatus`, `ReturnEligible`, `SchemaVersion`, `ArchiveNote` (62 cols). Copy → read-back by POPID+ExitCycle → remove; never on the event loop; POPIDs never reissued (`popIdHighWater`). Ensured on the bench S428; live tab + seed via `scripts/ensureCitizenArchive.js --live` on the builder's go, which sets `citizenArchiveTabLive=1`. Plan: `docs/plans/2026-08-21-citizen-archive.md` |
| **Faith_Organizations** | 16 | SCRIPT, DASHBOARD | SCRIPT | 16 faith orgs with leaders |
| **Economic_Parameters** | 198 | ENGINE (engine.51 intake salary pools, `godWorldEngine2.js` L1242+, S305) | SCRIPT | 198 role economic profiles (local copy at `data/economic_parameters.json`). Was "no readers" pre-S305; nearly retired S311 on that stale verdict — final pre-delete grep reversed it. |
| **Event_Wiring_Ledger** | 39 | MIKE (grid-health view) | SCRIPT (regen on matrix change) | Rendered view of the engine.67 generator conditioning matrix — one row per event generator, gate status per citizen dimension (Age/Status/Wealth/Household/Heritage). Source of truth: `docs/plans/2026-07-18-event-pools-design.md`; regenerate tab same-commit when matrix changes. NEW S325. |

---

## Hidden Tabs — Backed Up and Archived (S139)

These tabs were backed up to `output/dead-tab-backups/` as CSV and hidden on the spreadsheet. No active engine code reads or writes them.

| Tab | Rows | Why Hidden |
|-----|------|------------|
| **Press_Drafts** | 164 | Writer deleted S98. No active code. |
| **MLB_Game_Intake** | 76 | Mike confirmed dead S105. |
| **NBA_Game_Intake** | 41 | Same as MLB_Game_Intake. |
| **Sports_Calendar** | 12 | Killed S64. |
| **Arc_Ledger** | 37 | Superseded by Event_Arc_Ledger. |
| **LifeHistory_Archive** | 565 | Offload storage for LifeHistory. No active reader. |

## Active But Orphaned Tabs — Engine Writes, Nothing Reads

| Tab | Rows | Status | What's Needed |
|-----|------|--------|---------------|
| **Youth_Events** | 24 | `runYouthEngine_()` (Phase 5) writes via `youthActivities.js`. Active but sparse — only 21 citizens aged 5-22 in ledger, only 1 actual child (age 11). | Needs children in the ledger. See rollout — engine.4 blocked on engine.5 (household structure + 120 youth ingest). |

**Faith_Ledger orphan status closed S229:** previously listed here as "needs a consumer". Consumer shipped S180 — `scripts/buildFaithDigest.js` reads Faith_Ledger for culture-desk briefing rendering (`scripts/buildDeskFolders.js` L204/L275/L485) + `scripts/buildFaithCards.js` reads for recent-events history. Faith_Ledger now sits in the consumer chain; row moved out of orphaned table during engine.4 audit cleanup.

---

## Utility Tabs — GAS Infrastructure

Not simulation data. Google Apps Script infrastructure and debugging.

| Tab | Rows | Purpose |
|-----|------|---------|
| **/commands** | 35 | GAS command definitions |
| **GitHub_token** | 29 | Token storage for GAS GitHub integration |
| **ToDo** | ERROR | Broken — can't read |
| **GitHub_Templates** | ERROR | Broken — can't read |
| **Engine_Index** | ERROR | Old engine index — broken |
| **Engine_Index2** | 134 | Engine debugging/indexing |
| **Ledger_Index** | ~~45~~ | **DELETED S311** (engine.44 C4, Mike-confirmed) — old manual tab tracker, zero code refs; snapshot at `docs/archive/tab-snapshots/S311-retired-tabs.json`. Narrative_Bridge deleted same pass (header-only, never listed here). |

---

## Ghost References — Engine Code Points to Tabs That Don't Exist

infrastructure.6 Track B close (2026-08-16, `c3fe1780` + `86f43999`). Each row carries a disposition. One row stays open.

**Correction:** `Chicago_Feed` is **not** a ghost. A Track B pass flagged it and that change was reverted in `c3fe1780`. The engine writes the tab every cycle (`v3ChicagoWriter.js` `ensureSheet_`); `cycleExportAutomation.js`, `cycleRollback.js`, and `auditSheetHeaders.js` all reference it. Leave it off this table.

| Ghost Tab | Where Referenced | Disposition (2026-08-16) |
|-----------|-----------------|---------------|
| **Intake** | `editionIntake.js` (old) | **CLOSED S106 / S305.** Old writer rerouted to `Citizen_Usage_Intake`. Tab created on prod S305 for the engine.51 `processIntake_` front door. |
| **Advancement_Intake** | `processAdvancementIntake.js`, `mediaRoomIntake.js` fallbacks | **CLOSED `c3fe1780` — fallbacks dropped.** Bare `Advancement_Intake` does not exist; each site already guarded (return / lazy-create / `if (advSheet)`). No behavior change. **`Advancement_Intake1` is live** (`schemas/SCHEMA_HEADERS.md`) and is not a ghost. `sheetNames.js` `ADVANCEMENT_INTAKE` constant removed. |
| **Business_Intake** | `editionIntake.js` (old) | **CLOSED S106.** Wrote to `Storyline_Intake` (tab and script deleted engine.268). |
| **Sports_Feed** | `diagnoseDashboardData.js` (old), `sheetNames.js` | **CLOSED `c3fe1780`.** Diagnostic read repointed to `Oakland_Sports_Feed`. `SPORTS_FEED` constant removed. Zero consumers of the ghost name. |
| **Citizens** | `buildDeskPackets.js` (historical) | **CLOSED — stale doc-only.** Zero live `getSheetByName('Citizens')` in `phase*/`, `utilities/`, `lib/`. Simulation_Ledger is the citizen tab. |
| **Citizen_Directory** | `bondEngine.js` (historical), `sheetNames.js` | **CLOSED.** Tab never existed. Constant absent from `sheetNames.js`. Live lookup is Simulation_Ledger. |
| **City_Dynamics** | `civicInitiativeEngine.js` `manualRunVote` | **CLOSED `c3fe1780` — ghost-read removed.** Tab never existed; sentiment already defaulted to 0. |
| **Simulation_Config** | `civicInitiativeEngine.js` `manualRunVote` | **CLOSED `c3fe1780` — repointed to `World_Config`.** Fixes a silently-zero `cycleCount` read (operator-fired, not cycle-path). |
| **Game_Intake** | `chicagoSatellite.js` `getBullsSentimentImpact_` | **CLOSED `c3fe1780` — full delete.** Mike-direct: Chicago dormant. Function + caller removed together (caller-only leftover would throw). Zero live `Game_Intake` reads remain. |
| **Health_Cause_Intake** | ~~`healthCauseIntake.js`~~ | **CLOSED 2026-09-09 — no-create, file deleted whole (builder-direct).** The Media-Room-assigns-causes loop was dead code: no live caller, and the engine has written `Hospital_Ledger.Cause` at admission since engine.102 W4. `phase11-media-intake/healthCauseIntake.js` deleted; allowlist entry removed from `scripts/tabReferenceIntegrity.test.js`. The 2026-08-16 Mike-ruled CREATE predates engine.102 W4. `Health_Cause_Queue` remains live. |
| **MediaRoom_Paste** | `parseMediaRoomMarkdown.js`, `mediaRoomIntake.js` | **CLOSED — kept + allowlisted.** Auto-created on operator run (`insertSheet`). Same class as `Election_Log`. |
| **Raw_Continuity_Paste** | `continuityNotesParser.js` | **CLOSED — file deleted whole.** Tab never existed. Zero live callers. |
| **Story_Hook_Archive** | `hookLifecycleEngine.js` (historical) | **CLOSED — stale doc-only.** Zero live code refs. `hookLifecycleEngine` itself is gone. |
| **Election_Log** | (history; writer `runCivicElectionsv1.js` deleted 2026-10-08, engine.94 B.3 v3) | **CLOSED — history tab.** Read by `getCivicContextForPacket_` and the civic slice; nothing writes it. Seats turn over by approval. |
| **Continuity_Intake** | `continuityNotesParser.js` | **CLOSED — file deleted whole.** Tab never existed. Zero live callers. |

---

## Maintenance Notes

- **Row counts from S105 audit.** Re-run after cycle runs to check growth.
- **Civic_Office_Ledger and Initiative_Tracker** show ~1000 rows in the grid but actual data is much smaller. Google Sheets allocates rows in advance.
- **Ghost-tab sweep (infrastructure.6 Track B, 2026-08-16).** Dispositions above — all closed; the last open row (`Health_Cause_Intake`) closed no-create 2026-09-09 (builder-direct) when its dead intake file was retired. Regression guard: `scripts/tabReferenceIntegrity.test.js` (`86f43999`).
- To archive a dead tab: copy data to a local CSV (`scripts/backupSpreadsheet.js`), then delete or hide the tab. Don't delete without a backup.
