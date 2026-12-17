# Forced narrative vs feeding GodWorld — four-lane sweep, 2026-12-16

Ruling behind it (2026-12-16): displacement is common and a citizen may say it; "GodWorld has a displacement crisis" is a forced narrative; crons react to GodWorld.
Four read-only Sonnet agents (engine, newsroom, civic + wakes, C118–C120 evidence); top claims spot-checked against the code. Nothing changed.

## Ranked by reach

| # | Where | What forces it | Reach | Kind |
|---|---|---|---|---|
| 1 | Engine `generateCrisisSpikes.js` + `generateCitizensEvents.js:2827-2874` chaosReaction_ | 1–2 rolled "crisis spikes" a cycle (dice domain, hood weighted toward lower-income), and the reaction matches on the domain word alone, so any ECONOMIC/CIVIC roll gives lines like "heard the block was turning over faster", "money talk creep into every third conversation", "moving trucks" | citywide "heard" pool, hood "lived" pool; ×21 / ×11 in ledger cells | rolled, no record cause |
| 2 | Engine `neighborhoodTrajectoryEngine.js` `decay` | trajectory scored against the city mean: ~a third of hoods are "decay" by construction (9 of 22 at C120) in a boom; feeds NEIGHBORHOOD_COOLING hooks, ECL hood.trajectory ("third storefront paper over its windows"), "complained about the neighborhood", texture, settled-in verdict, income drift | 149 citizens + every reader of Neighborhood_Map | label outruns number |
| 3 | Engine `v3NeighborhoodWriter.js:459-465` + `applyMigrationDrift.js` | "Outflow accelerating / pressure" from a dice-and-median drift with no tie to real moves | 8 of 22 hoods, 137 citizens; desks, Okoro, Baylight | label outruns number |
| 4 | Initiative_Tracker `stalled` phase + engine seed `applyInitiativeImplementationEffects.js:960` "X is stalled — the city feels it through these neighborhoods" | the biggest source in output: ~74 city-hall mentions, ~49 civic-desk lines; desks re-read each other's "stalled" print | civic desk, Carmen/Luis/Angela/Trevor slices, all seats | record word, worded as city pain |
| 5 | Audit `detectMathImbalances.js:59-60` "decay" at mood −0.02 / retail −0.5 → Varek's journal (`civisJournal.js:387-388` "lead with the one that bothers you most", findings pre-judged "no program is aimed at it") → Jax | Varek C118–C120: "districts sliding", "smoke alarm in an empty building"; Jax "Five Neighborhoods Are Sliding" | Varek page, Reflection_Intake, Discord, Jax, notebook | pre-judged label + leading prompt |
| 6 | `lib/citizenDials.js:123` Friction → "a hard squeeze on the money" | every Friction row, ~55 of them not money (crowd after dark, mail truck, BART) | 21 citizen wakes/week | label outruns record |
| 7 | City hall packs: `buildCivicOfficeSlice.js:406` pulse = hood furthest under the mean (gap ≥ 0.08, even a positive hood); `cron-civic-run.js:226-241` "soured / slow / struggling"; any audit flag becomes a mayor/seat DECISION "sat in the same stage for N cycles" | 8 of 8 C120 packs; 5 hoods "slow" | ~28 datawakes + 16 Sunday packets + Mara → 14 seats | relative pick + labels |
| 8 | Engine ECL money-strain rows on WealthLevel ≤ 3 (econ.tight, economy.rehearsal) — the class engine.410 ruled out, missed | "rent was due on Tuesday", "past-due notice" | 162 citizens | rolled by wealth band, not own numbers (dump ~12-10, confirm live) |
| 9 | Engine ECL hood-only lines: West Oakland "Stabilization Fund line stretches around the block", "tenant organizer… renovated building"; "West Oakland feels quieter… storefronts less bustling" (WO reads growth); civicRole "said they would leave the block if they could afford to" | hood or role roll | hood residents, 55 CIV | authored hood condition |
| 10 | Reporter voice files / seat job lines | Jordan "laundromat… it's a coffee shop now… skeptical of 'development'"; Jax "the city's bullshit detector"; Trevor "what fails"; Farrah "accusatory"; business "who benefits"; Noah "the crises the weather sets off" | every seat wake | standing frame |
| 11 | Neighborhood texture (LLM) into every citizen answer | C119 Jack London "Rents are high, households stretching to stay" → three citizens said priced/squeezed out unasked; C120 texture clean | all wakes / interviews | carried frame (fixed at source 12-12) |
| 12 | Smaller | money shock "CRISIS" names (fixed-rate roll); forced-sale trigger reads a payment never charged; CAREER_STAGNATION "not advanced in 60 years" (156 hooks); MASS_EXODUS counts rows not households; Celeste pulse theme list rent-first; Mezran 6% "watch bar"; contamination gate lets "decay/crisis" through when the packet has the word; "the version of you that stayed" (92) | various | mixed |

## The other way
Mayor + council seat files: "There is no housing problem in this city." — also a city-level assertion.

## Model's own frame (in no input)
"exodus" (Okoro), "a queue nobody is working" (Varek), "families stretched thin" (Angela C120).

## Clean
pipeline.135 wake questions; C120 textures; Mags reflection; record-only newsroom slices; Rhea's prompt; crisis arcs (two real channels); rent/debt lines on own burden; relocation and population hooks; HOUSING_DEMAND_HIGH; unreachable OPP faction files.
