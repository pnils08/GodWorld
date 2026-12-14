# pipeline.133 bench — the hood table counts every resident

Run 2026-12-12 12:30–13:00 on SANDBOX 1004, live-synced at C119. Candidate `50dfb2b21` (branch `p133-one-city`) on a stage 126 base. Plan: [[../../../docs/plans/2026-12-12-the-hood-table-counts-every-resident]] Task 4.

| Arm | Code | Fire | Verdict | New Engine_Errors |
|---|---|---|---|---|
| a | stage 126 | C120, fresh sync | PASS | 0 |
| b | candidate | C120, fresh sync | PASS | 0 |
| c | candidate | C121, on b's state | PASS | 0 |

Bench restored to stage 126 (pull-back byte-identical), resynced to live, read-back verified.

## Against the plan's acceptance

| Check | Result |
|---|---|
| Table adds up to the city | b 414,939 = 414,939; c 417,204 = 417,204 |
| Engine's tie line | b `tie table 44936 → city 414939 (k 9.234)`; c `tie table 416360 → city 417204 (k 1.002)` |
| Each hood's share of the table held | largest gap a vs b 2.1e-6 of the table |
| Sick and unemployed rates held | largest gap 9.4e-5 (sick ÷ people), 6.2e-5 (unemployed ÷ adults) |
| Only the five head-counts move on the table | columns differing a vs b: Students, Adults, Seniors, Unemployed, Sick — nothing else |
| Crime_Metrics, Transit_Metrics, Simulation_Ledger, LifeHistory_Log, Chaos_Cars, Hospital_Ledger, Judicial_Ledger | identical a vs b (Simulation_Ledger but for LastUpdated) |
| Judicial census rows | all 528 identical a vs b once CoveredPopulation and MethodVersion are set aside |
| Named police draw | a `expected=0.35450` named 3; b `expected=0.35450` named 3, the same three people |
| Named ambulance draw | a `calls=34 expected=0.0688` → b `calls=307 expected=0.7557`; c `calls=311 expected=0.7588`. One person drawn in a and b (the same one, POP-01260), none in c |
| Citywide admissions | a 35 → b 308 (sick 15,439 × 0.02 = 309) → c 311 |
| In care steps once | b C120: open 69 + 308 in − 1 out + 238 corrections = 614 close; c C121: 614 → 619, corrections 0, 306 out |
| Census rows on the change Cycle | 168 hospital + 48 judicial, all `complete`, all `cj-3`; 0 hospital rows out of balance in b or c |
| Hospital talk-back | b reads C119 `ok … applied 0` (same as a); c `warming | C120 beds 613 middle null … applied 0` |
| Shift check | a 1 shift, b 1 shift (the same hood: Baylight unemployment, +13% in a, +12% in b), c 0 |
| Story hooks C120 | 74 in each arm; one differs, that Baylight line's 13 → 12 |
| Second fire steady | k 1.002; migration applied `1426 → table 1418` |

## Differences a vs b outside the plan's list

| Tab | Difference | Read |
|---|---|---|
| City_Treasury | property tax 258,130,318 vs 258,130,433 (+115) | the hood-by-hood scaling reads hood shares; whole-person rounding of the tied table |
| Cultural_Ledger | one row's random id | same row otherwise |
| World_Config | `lastRun` | clock |
| Carry_Forward_Store | UpdatedAt | clock |

The rng stream did not shift in this fire: the named ambulance pass drew the same number of people in both arms, so every later tab matched. A week where the two arms draw different counts will differ downstream for that reason alone (plan Acceptance 2).

Deaths: POP-00846 at C120 in both a and b; POP-00831 (born 1952) at C121 in c, no named ambulance call that Cycle.

## Each neighborhood (arm a = live code C120; arm b = full count C120; arm c = the week after)

| Neighborhood | People, live code | People, full count | Sick, live code | Sick, full count | People, week after | Sick, week after |
|---|---|---|---|---|---|---|
| Downtown | 2837 | 26196 | 69 | 637 | 26339 | 642 |
| Temescal | 2776 | 25633 | 74 | 683 | 25773 | 681 |
| Jack London | 2636 | 24341 | 64 | 591 | 24475 | 588 |
| Adams Point | 2449 | 22614 | 79 | 729 | 22737 | 727 |
| West Oakland | 2404 | 22198 | 81 | 748 | 22238 | 749 |
| East Oakland | 2398 | 22143 | 111 | 1025 | 22264 | 1022 |
| Grand Lake | 2377 | 21949 | 95 | 877 | 22068 | 876 |
| Fruitvale | 2367 | 21857 | 104 | 960 | 21963 | 956 |
| Eastlake | 2304 | 21275 | 82 | 757 | 21392 | 756 |
| Piedmont Ave | 2286 | 21109 | 90 | 831 | 21369 | 838 |
| San Antonio | 2266 | 20924 | 101 | 933 | 21039 | 932 |
| Glenview | 2246 | 20740 | 82 | 757 | 20852 | 756 |
| Laurel | 2244 | 20721 | 99 | 914 | 20821 | 918 |
| Rockridge | 2238 | 20666 | 94 | 868 | 20755 | 868 |
| Chinatown | 2237 | 20657 | 126 | 1163 | 20744 | 1170 |
| Dimond | 2211 | 20416 | 86 | 794 | 20527 | 792 |
| Brooklyn | 2183 | 20158 | 63 | 582 | 20268 | 580 |
| Ivy Hill | 2136 | 19724 | 109 | 1007 | 19830 | 1006 |
| Uptown | 641 | 5919 | 20 | 185 | 5951 | 182 |
| Lake Merritt | 618 | 5707 | 16 | 148 | 5752 | 151 |
| KONO | 554 | 5116 | 15 | 139 | 5144 | 141 |
| Baylight District | 528 | 4876 | 12 | 111 | 4903 | 114 |
| **City** | 44936 | 414939 | 1672 | 15439 | 417204 | 15445 |

## Reader side on the bench's own tabs (offline, 13:40)

The branch's slice builders (merged tip `fdc779732`) run on a scratch root built from the bench tabs: arm b's C120 tabs over the real C119 dump as `prev/`; arm c's C121 over arm b's C120; arm a's C120 over C119 as the control.

| Root | `demographicsBasisChange` | Health slice | Neighborhood slice | Schools slice |
|---|---|---|---|---|
| a over C119 (control) | not changed (cj-2 / cj-2) | sick line carries "vs C119"; citywide "35 admissions; 69 in care at the open, 69 at the close … 35 left care" | each hood line carries "moved vs C119" | "was … at C119" on the school numbers; "Enrollment moved" line present |
| b over C119 (change week) | changed (cj-3 / cj-2) | "Sick residents by neighborhood: Chinatown 1163 … — 15,439 across 22 neighborhoods", no "vs"; citywide "308 admissions; 614 in care at the close, 613 beds occupied" — no opening, no exits; hood lines "1,163 sick residents → 23 admissions → 46 in care at the close" — no opening, no exits | "Downtown this cycle: 2,299 students, 21,681 adults, 2,216 seniors, 508 unemployed, 637 sick" — no "moved vs" | school numbers keep "was … at C119"; student counts print uncompared; no "Enrollment moved" line |
| c over b (week after) | not changed (cj-3 / cj-3) | "Chinatown 1170 (+7 vs C120) …"; "311 admissions; 614 in care at the open, 619 at the close, 618 beds occupied; 306 left care" | comparisons back | comparisons back |

Not covered here: `civisJournal.js` (its suite is behind the spend guard), the workers' packs (`workerWake.js`, same guard), `lib/discordLookups.js` (unit suite only, 72/0).

## Two reads behind the numbers

- **Property tax +115 (4.5e-7 of the total).** The city total is each hood's collected tax × that hood's multiplier (`generationalWealthEngine.js:2380-2384`, `cityHoodMultipliers_`); the tied table moves a hood's share by at most 2.1e-6 through whole-person rounding. The multiplier function itself was not opened line by line — the size matches, the cause is INFERRED.
- **The `[Health]` tag on a minor ambulance line.** A natural-death roll is ×1.5 while a citizen's life text carries `[Health]` (`generationalEventsEngine.js:1497`); three such tags stop further health rolls (`:1577`). Named calls go from about 4 to about 40 a year, so about 40 ledger citizens a year carry the tag for a time. At the code's base odds (0.0001 a Cycle under 65, 0.001 at 65+) the ×1.5 adds well under one death a year (INFERRED from the rates, not measured) — it does not move the yearly picture shown for the ruling.
