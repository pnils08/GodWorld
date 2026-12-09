# engine.369 Cut 2 bench — PROD stage 105 + 9 files at 3bfc18863 on SANDBOX 1004 (2026-12-08, engine-sheet agent)

Bench only: nothing was written to live or pushed to PROD, and nothing is committed. Plan: `docs/plans/2026-12-08-retirement-is-a-whole-life-change.md`, Cut 2.

**Verdict: PASS on what fired.**
- Three Cycles, C120 → C122, ran with 0 new fault rows and 0 `engine.369` errors.
- The pension dials self-seeded to 0.4 / 0.6, and the Phase-11 archive step ran clean all three times; at C122 it archived one deceased citizen.
- **One retirement landed (C121, POP-00484 Tim Allenson).** Every cell the cut claims moved as specified. The pension equals round(67,112 × 0.40) = 26,845, and it held through C122.
- None of the 39 citizens who were Retired before C120 had a watched cell change.
- Each fire's commute line matched the offline prediction byte for byte.

**Exercised by only one case, or not at all:** see "Not exercised".

## Pointer (for DEPLOY.md, not edited)

SANDBOX 1004 web app **@301** = PROD stage 105 + the 9 GAS files at `3bfc18863` (branch `e369-cut2`). The base manifest is `output/engine-sheet/2026-12-08-e369-cut1-prod/stage105.sha256`, and the PROD pull equals it.

The nine files:
- `phase01-config/engine94SheetContract.js`
- `phase01-config/godWorldEngine2.js`
- `phase02-world-state/commuteFlowEngine.js`
- `phase04-events/generationalEventsEngine.js`
- `phase05-citizens/citizenContextBuilder.js`
- `phase05-citizens/educationCareerEngine.js`
- `phase05-citizens/generateCitizensEvents.js`
- `phase05-citizens/generationalWealthEngine.js`
- `utilities/archiveCitizenExits.js`

Checks on the staged tree:
- By sha256, exactly those 9 differ from stage105.
- The marker `engine.369 Cut 2` is in generationalEvents, generationalWealth, commuteFlow, archiveCitizenExits, generateCitizensEvents and citizenContextBuilder.
- `engine.369` is in engine94SheetContract and godWorldEngine2.
- **educationCareerEngine carries no `engine.369 Cut 2` string.** Its Cut-2 comment reads `// Cut 2:`, so the push checks the Cut-2 rule line itself (`if (status !== 'active' && iCareerStage >= 0 && … === 'retired') continue;`).
- The pull-back is byte-identical to `bench-pushed.sha256`. The version was cut at 09:08:40, and every fire went at least 308 s after it.

**The bench code stays at @301 (the candidate).** The bench data is synced back to live C119.

## First candidate (a different build), kept in `first-candidate/`

`c30fff6dd` was pushed as @300 (8 files; `first-candidate/bench-pushed.sha256`, `first-candidate/bench-push-c30fff6dd.sh`).
- C120 fired once from a fresh sync at 09:03: PASS, unbroken, ranMs 210,294, 0 new Engine_Errors.
- Dials seeded 0.4 / 0.6. 0 retirements, 0 changes on the 39 baseline Retired.
- The commute line matched the prediction (843/1085, 367 cross, 476 local, 242 unresolved).
- The coordinator then replaced the candidate. These numbers are **not** evidence for 3bfc18863.
- Snapshots, logs, `check-c120.out` and the raw fire JSON (`e369c2-c120-c120.json`) are in `first-candidate/`.

## Sequence (3bfc18863)

| Step | Result | File |
|---|---|---|
| Push | @300 → **@301** at 09:08:40 | `bench-push.sh`, `logs/push.log` |
| Sync from live | 09:09, 91 tabs, 98,729 rows | `logs/sync-pre.out` |
| Prep | `fireGuardMinutes` 0 (cycleCount "119"); fire record C120 done (the @300 fire) → `clearfire cycle=120` ok; `clearcheckpoint` ok (0 triggers deleted); door record `null` | `logs/prep.log` |
| Contract (pre) | Simulation_Ledger FormerEmployerBizId at col index 55 (BD) of 56. Citizen_Archive header = ledger header + 7 metadata columns (**contract holds**, 63 cols); FormerEmployerBizId is the column before ArchiveReason. World_Config pension dials **absent** (to self-seed). | `snaps/pre120`, `snap.js` |
| Seed + snapshot + predict | C120 feeds (4 / 29 / 2 rows); whole ledger, World_Config, Household_Ledger, Engine_Errors, Engine_Run_Log, Citizen_Archive; LifeHistory_Log and Story_Hook_Deck tails | `logs/seed-c120.log`, `snaps/pre120`, `commutePredict-c120.json` |
| Fire C120 | 09:13. **Checkpointed on the clock** (forced false, 211 s elapsed, save 3,461 ms), then **resumed 249 s later** ("resume 144 s"). The resume's own result (read back through the checkpoint manifest): persist executed 777, errors `[]`, citizenArchive candidates 0, engineErrorCount 0. | `logs/run-c120.log`, `logs/resume-c120.out`, `check-c120.out` |
| C121, first attempt: **no fire sent** | `benchfire.js`'s pre-fire checkpoint read hung about 6 min, then answered HTTP 200 non-JSON, and the script HALTed **before** the fire GET. The sheet stayed at C120. A read at 09:29 answered JSON in 6.6 s: checkpoint `committed`, the C120 manifest. The C121 feeds had already been seeded, so they were **not seeded a second time**. | `logs/c121-halt/` |
| Fire C121 | 09:29, PASS, unbroken | `logs/run-c121.log`, `check-c121.out` |
| Fire C122 | 09:33, PASS, unbroken (the one fire after the retirement; stop rule met) | `logs/run-c122.log`, `check-c122.out` |
| Snapshots (trap 9) | taken after every fire, before any sync: `snaps/post120`, `post121`, `post122` (the tabs above) | `snaps/` (git-ignored) |
| Close | 09:38, synced back from live. Bench = live C119, `fireGuardMinutes` 60, `checkpointForce` 0, EE 10, Riley 119. World_Config has **no pension dials** again (live has none; they self-seed on the next fire). **Fire record reads C122 done over a C119 sheet**, so the next fire needs `clearfire cycle=122`. Checkpoint read: `null`. | `logs/sync-final.out` |

## Per fire

| | C120 | C121 | C122 |
|---|---|---|---|
| Result | PASS (checkpoint + resume) | PASS | PASS |
| Seconds | first leg ranMs 220,428 (checkpoint at 211 s) + resume 144 s | ranMs 194,180 | ranMs 236,166 |
| Checkpoint | yes, on the clock | no | no |
| New Engine_Errors | 2: the `Phase10-Checkpoint` and `Phase11-CheckpointResumed` lifecycle notes; nothing else | 0 | 0 |
| New EE rows naming `engine.369` (check a) | 0 | 0 | 0 |
| World_Config `pensionShare` / `pensionShareMediaCivic` | 0.4 / 0.6 (Engine_Run_Log: "engine.369 config ready: seeded 2 row(s)") | 0.4 / 0.6 ("seeded 0") | 0.4 / 0.6 ("seeded 0") |
| Phase 11 archive | did not throw. Run in the resume leg: "archiveCitizenExits_ engine.90 C120: no eligible rows"; resume result citizenArchive ok | ok; "C121: no eligible rows"; Phase11-CitizenArchive ok | ok; **archived POP-00918 (deceased)**, 1084 remain; the new Citizen_Archive row is 63 cols with FormerEmployerBizId `""` (EmployerBizId `UNTRACKED`) |
| Commute, fire line (Engine_Run_Log) | 843/1085, 367 cross, 476 local, 115 pairs, 242 unresolved (172 / 70 / 0 / 0) | same as C120 | 843/1085, **366 cross, 477 local**, 115 pairs, 242 unresolved (172 / 70 / 0 / 0) |
| Commute, candidate prediction on the pre-fire ledger | identical | identical | identical |
| Rule-home rows (prediction) | 39 (38 with an employer key; none Retired-by-stage-only) | 39 | 40 (Tim Allenson added) |
| Status changes | 0 | 2 (POP-00484 Active→Retired; POP-01223 injured→Active) | 0 (ledger 1085 → 1084, POP-00918 archived) |
| CAREER_STAGNATION hooks | 2 (Curtis Boone, Mireya Pinckney) | 3 (Theo Park, Simone Adesanya, Maya Torres-Dillon) | 6 (Keisha Ramos, Christopher Johnson, Andre Turner, Father Miguel, Shanice Sanchez, Noor Gutierrez) |
| Hooks naming a Retired citizen | 0 | 0 | 0 |
| "overheard coworkers" lines: anyone / Retired | 8 / 0 | 10 / 0 | 7 / 0 |

Notes on the commute rows:
- The stage-105 code gives the same commute line as the candidate on all three ledgers. No row in these fires sat in the Cut-2-only case (a retiree in care or custody), so the Cut-2 commute rule was not exercised.
- The C122 one-row move from cross to local predicts exactly. It is not Tim Allenson: his key was SELF_EMPLOYED, which counts at home under either code.

## Retirement: POP-00484 Tim Allenson (C121)

Life line: `Retirement :: stepped back from professional life` (it is also in the ledger LifeHistory cell).

| Cell | before (post120) | after (post121) | after C122 |
|---|---|---|---|
| Status | Active | **Retired** | Retired |
| Income | 67,112 | **26,845** | 26,845 |
| EmployerBizId | `SELF_EMPLOYED` | **`""`** | `""` |
| FormerEmployerBizId | `""` | **`SELF_EMPLOYED`** | `SELF_EMPLOYED` |
| RoleType | Yoga Studio Owner | **Retired Yoga Studio Owner** | same |
| CareerStage | **retired** (already, on an Active row) | retired | retired |
| Tier | 3 | 3 | 3 |
| ClockMode | ENGINE | ENGINE | ENGINE |
| EconomicProfileKey | Personal Trainer / Fitness Instructor | unchanged | unchanged |
| CareerMobility | stagnant | stagnant | stagnant |

- **Pension:** round(67,112 × 0.40) = 26,845, the ENGINE clock share. Post Income is 26,845: **MATCH**. Nothing else moved his Income that fire (no Career-pass or owner-draw change shows). At C122 the Income is unchanged.
- **Next fire (C122):** stage still retired, key still blank, CareerMobility unchanged. 0 CAREER_STAGNATION hooks and 0 "overheard coworkers" lines name him. His C122 lines are home and neighborhood lines (dinner in the same chair, the Temescal health-center renderings, coffee with Lo Thoop).
- **Household: NOT EXERCISED.** He has no HouseholdId (divorced, Temescal), so there is no HouseholdIncome or rent-stress / displacement / fund read. His DisplacementRisk was 1 before and after, and his NetWorth was 491,249 before.
- **Findings, recorded without judgement:**
  - (1) His FormerEmployerBizId is the sentinel `SELF_EMPLOYED`, not a BIZ- key. The code moves "the key as it stands".
  - (2) His CareerStage was already `retired` while he was Active before the event.

## The 39 rows Retired before C120

After **each** of C120, C121 and C122:
- **0** changed Income, EmployerBizId, RoleType, CareerStage or FormerEmployerBizId (cumulative since pre120: 0).
- All 39 are still Retired.
- The 32 Tier 3–4 rows at Income 0 (7 Tier 3, 25 Tier 4) are still 0, and Tier 1–2 Income is kept.
- 0 coworker lines and 0 stagnation hooks name them.

**Check (b): lines naming work, coworkers or a workplace** (regex `work|coworker|colleague|office|shift|job|workplace|boss|manager|payroll|accident at …`, over the Cycle's LifeHistory_Log lines and the lines stamped with this Cycle added to the ledger LifeHistory cell):

| Fire | Hits | Line |
|---|---|---|
| C120 | 0 | — |
| C121 | 0 | — |
| C122 | **1** | POP-00863, `Daily-Sociability-Down-S`: "took the job at the back of the fellowship hall, the one nobody talks during" |

The C122 hit is in both the log and the cell. It is recorded as a hit.

## Not exercised
- A MEDIA / CIVIC retiree (the 0.60 share), a Tier 1–2 or GAME / SPORTS_OVERRIDE retiree (pension untouched), and a BIZ- owner retiree (owner draw re-setting Income).
- A retiree whose RoleType already begins retired / former / ex-.
- A retiree in hospital or custody: no row sat with stage `retired` and Status not Active / not Retired. So the Cut-2 additions to the commute, career-mobility, coworkers, wealth-engine and life-state reads were not exercised.
- The household effects of a retirement: the one retiree has no household.
- The exit-check change (`employerBlankWithRole` skipped for a retiree). The one archived row was deceased, not a retiree.
- A missing pension dial throwing at the top of the generational phase. The dials were present on every fire.

## Side effects outside this dir
- `output/engine-sheet/2026-10-19-benchfires.jsonl` gained these records:
  - `e369c2-c120` (@300, PASS)
  - `e369c2b-c120` (HALT, "bench advanced 0", the checkpoint)
  - `e369c2b-c121` (HALT before the fire GET, non-JSON checkpoint read)
  - `e369c2b-c121` (PASS)
  - `e369c2b-c122` (PASS)
- `output/engine-sheet/benchfire-raw/e369c2b-c120-c120.json`, `e369c2b-c121-c121.json`, `e369c2b-c122-c122.json` and `e369c2-c120-c120.json` (the last is copied into `first-candidate/`).
- Scratchpad staging dirs `e369c2-*`, `e369c2-cand`, `e369c2b-cand`.
