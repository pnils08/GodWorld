# engine.413 Leg 1 — LifeHistory / LifeHistory_Log writer inventory (2026-12-18)

Plan: `docs/plans/2026-12-17-events-fit-the-life.md` §Leg 1 Part A. Scope: every engine-side writer of a citizen's LifeHistory cell or a LifeHistory_Log row in `phase*/ utilities/ lib/`, plus cron-run `scripts/`. Each writer is placed in "stays", "stops", "cannot reach an under-5 row" (an existing gate), or "for the owner" (fits neither table; NOT gated). Line numbers are the working tree at the build commit.

Under 5 = BirthYear present and sim year − BirthYear < 5 (`utilities/ownEventsAge.js`). Every guard below reads `householdCarriesChildOn` first (seeded 0 = today's week).

## Stays — it happened to the child or the family (not gated)

| Writer | Where |
|---|---|
| Birth (the child's own line) | `phase04-events/generationalEventsEngine.js` `createChildRow_` (cell + log) |
| Death, a health hit, a hospital stay and its course | same file `checkDeath_`, `checkHealthEvent_`, `processHealthLifecycle_` |
| Intake / Advancement / family wiring / media, fame, tier, decay | `phase05-citizens/processAdvancementIntake.js` (`processMediaUsage_`, `processAdvancementRowsBody_`, `applyTierLadderState_`, `decayMediaAttention_`, `wireBusinessOwners_`, `formIntakeHouseholds_`, `wireFamilyMatch_`, `wireFamilyToDeceased_`, mint) |
| Intake edit (operator-authored record change, log row only) | `phase01-config/godWorldEngine2.js` `processIntake_` `IntakeEdit` appendRow — intake, so "stays" |
| Emergence | `phase05-citizens/checkForPromotions.js` `checkForPromotions_` |
| A small visit to care | `phase05-citizens/careVisitEngine.js` `runCareVisitPass_` |
| Street chaos (its own gates keep tickets etc. off children) | `phase04-events/chaosCarsEngine.js` `writeCitizenEvent_` |
| The family's move | `phase05-citizens/migrationTrackingEngine.js` relocation loop (`processRelocations_`) |
| The family line founded / risen | `phase05-citizens/generationalWealthEngine.js` `updateHeritage_` (cell only, no log — agy 25). Its storefront stake-holder pick (champion and challengers) skips an under-5 at switch on (agy diff review 6): founding a business is something the citizen did |

## Stops under 5 — gated behind the switch

| Writer | Guard |
|---|---|
| Relationship lines | `phase05-citizens/runRelationshipEngine.js` — loop eligibility, after the Status gate, before the row's drift draw |
| Hood lines and the hood pressure line | `phase05-citizens/runNeighborhoodEngine.js` — after the missing-neighborhood assignment (a child with no hood still gets one; agy diff review 4), before the drift draw (so before `emitPressureTag_`) |
| Micro events | `phase04-events/generateGenericCitizenMicroEvent.js` — top of the loop, before the row's draw |
| The twin of an adult's shared moment | `phase05-citizens/generateCitizensEvents.js` `mirrorShared_` — before the `childLine_` allowance |
| Household shared moment | same file, HH member build — the under-5 member is not a recipient and not counted toward "two present" |
| Household engine lines | `phase05-citizens/runHouseholdEngine.js` — loop eligibility, before the row's draw |
| Bond lines (all 14 callers, incl. `noteBondConnectionShift_`, and `householdFormationEngine.js` Divorce lines that route through it) | `phase05-citizens/bondEngine.js` `appendBondLifeLine_` — cell and log |
| Rent / hood pressure lines and their pressure state | `utilities/citizenDialMap.js` `emitPressureTag_` — causes `rent` and `hood` only (the table's scope; debt / overwork / unemployed callers are adult-gated, below) |
| The ten-week settled-in verdict | `phase05-citizens/migrationTrackingEngine.js` `processSettledInCheck_` |
| Game-night fan lines | `phase05-citizens/applyGameNightMoments.js` fan branch (staff and named sections untouched) |

## Cannot reach an under-5 row — an existing gate (not gated, nothing to do)

Age floors: `generateCitizensEvents.js` main loop (`isMinor` skip, `:3770`); `runYouthEngine.js` (`MIN_AGE` 5); `runEducationEngine.js` (age ≥ 15); `educationCareerEngine.js` missed-K8 (5–13), adulthood (= 18), `stampPromotion_` (employed caller); `maneuverEngine.js` (< 18 skip); `casinoLedgerEngine.js` (≥ 18); `crimeVictimEngine.js` (< 18 skip); `mayorVisitEngine.js` (< 18); `judicialLifecycle.js` (< 18); `runConductEngine.js` (`conductCohortRow_` < 18); `citizenScandal.js` (< 18); `runCareerEngine.js` (texture, overwork tag, unemployed catch-up, custody layoff, hire / unemployed pool: < 18 skips or employer + Income > 0); `generationalWealthEngine.js` money loop + debt pressure tag (`:441` < 18), mobility, private school, property tax, home lines, ownership, sale, owner move (all < 18 skips); `generationalEventsEngine.js` graduation (22), retirement, birth-parent line (the parent's row), retiree catch-up; `utilities/unemployment.js` Retired line (callers ≥ 18); `bondEngine.js` `:2951` / `:3163` (freshly minted adult spouse rows); `updateCivicApprovalRatings.js` challenger mint (new adult row).

Clock / flag gates (engine-born children are ENGINE, Tier 4, no UNI/MED/CIV, Income 0, no employer — `createChildRow_`): `generateGameModeMicroEvents.js` (GAME), `generateCivicModeEvents.js` (CIVIC), `generateMediaModeEvents.js` (MEDIA), `runAsUniversePipeline.js` (UNI + Retired), `runCivicRoleEngine.js` (CIV flag), `applyGameNightMoments.js` staff section (GAME). Reachable only by an intake row that authors such a child.

Not a new line: `utilities/compressLifeHistory.js` trim (rewrites the cell with a `[Compressed]` header); `utilities/archiveLifeHistory.js`, `phase10-persistence/persistenceExecutor.js` (pass-through / maintenance). `generateGenericCitizens.js` writes the Generic_Citizens pool tab, not the ledger.

Scripts: `citizen-wake.js` (MIN_WAKE_AGE 7), `cron-work-wake.js`, `citizen-exchange.js`, `cron-saturday-run.js` write Reflection_Intake only, never LifeHistory; the rest are readers or one-off migrations.

## For the owner — fits neither table, NOT gated

**Ruled 2026-12-18 (his call): all six stay ungated.** 5 and 6 cannot reach a child — a child is on the ENGINE clock with no CIV / MED / UNI flag. 1–4 are a memory of something that happened, which a child may carry.

1. **Game-night named section** (`applyGameNightMoments.js` named / trigger / Question lines, `sportsRetire_`, `sportsInjure_`, `sportsReturn_`): any living citizen the Oakland_Sports_Feed names (`byName` over every living row, no age test, `:486-490`). Reaches a child only if the feed names one or a feed name collides with a child's full name. Not checked for collisions.
2. **Fund grant Relief line** (`householdFormationEngine.js` `applyFundDisbursementBody_`, log row to the household head, `:1682`): the head can be an orphaned minor with no HouseholdId (`~:445`, `:512-520`). Live under-5 rows all carry a HouseholdId. It is a grant to the household (closer to "stays"), but the table does not name it.
3. **Media-room quote** (`phase07-evening-media/mediaRoomIntake.js` `processQuotedCitizens_`, Phase 11 log row): any existing citizen the paper quotes, by name match, no age gate. "Something the citizen said" — the table's media row names `processAdvancementIntake.js` paths only.
4. **Owner-keyed money lines** (`generationalWealthEngine.js` `applyOwnerDraw_` Business-Gain / Loss rows and cell; `applyBusinessDynamics.js` `noteVentureClosedOwners_` RoutineRetrenched cell line): resolved from Business_Ledger ownership, no age gate in code. No under-5 POPID is an owner live (snapshot); the owner door places adults only.

6. **Unemployment benefits ended** (`generationalWealthEngine.js` `endUnemploymentBenefits_`, `[Benefit-Ended]` cell + log): no age gate; needs `Income > 0` and an `UnemployedSinceCycle`, which engine-born children never carry — the same intake-only class as 5 (agy diff review 6).

5. **Mode and flag writers with no age floor** (`generateGameModeMicroEvents.js`, `generateCivicModeEvents.js`, `generateMediaModeEvents.js`, `runCivicRoleEngine.js`, `runAsUniversePipeline.js`, `applyGameNightMoments.js` staff section): kept off children only by ClockMode / UNI / CIV, which engine-born children never carry; an intake row that authors such a child would reach them.

Not fully traced (from the read): feed-name collisions with a child's full name; which `chaosCarsEngine.js` outcomes the `:107` minor gate covers.

## Recent log check

`output/beats/LifeHistory_Log.jsonl` (local dump, C119-C120) rows on the 13 under-5 POPIDs: ConnectionWithdrawn (bond), Relationship-Sociability (relationship engine), Holiday- / Background- (micro events), Neighborhood- (hood), Daily-Family-Up-M with "beside <parent>" (mirrorShared_ twin through the childLine_ allowance). Every tag maps to a gated "stops" writer; none from a writer outside the two tables.

Source: a Sonnet read of every writer (file:line per row), the "for the owner" rows re-opened by hand at the build.
