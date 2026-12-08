# engine.369 Cut 3 bench — PROD stage 106 + 5 files at bff9d1fc9 on SANDBOX 1004 (2026-12-08, engine-sheet agent)

Bench only. Nothing was written to live or pushed to PROD, and nothing is committed. Plan: `docs/plans/2026-12-08-retirement-is-a-whole-life-change.md`, Cut 3.

**Verdict: PASS on what fired, with (1) exercised and (2)–(5) not fired.**
- Three Cycles ran with **0 fault rows** and none naming engine.369, bondEngine, processGCCourtship_, chaos or generational. The only new rows are C122's checkpoint and resume lifecycle notes.
- **(1) is exercised and shows on the rows.** Retired citizens formed new bonds, revived dormant ones and deepened colleague bonds into friendships.
- **(2) the 58–68 wedding window, (3) the 65+ minted spouse, (4) hospital admission of a retiree and (5) a retiree in care did not fire.**
  - 8 weddings: all between on-ledger citizens aged 26–57, no spouse minted.
  - 0 new hospital intakes.
- Two citizens retired on the Cut-2 path, each pension exact. None of the 39 baseline retirees had a watched cell change.
- **One finding outside the cut:** a baseline retiree drew a work-world slip line from the conduct engine (f).

## Pointer (for DEPLOY.md, not edited)

SANDBOX 1004 web app **@302** = PROD stage 106 + 5 GAS files at `bff9d1fc9` (branch `e369-cut3`). Checks:
- The PROD pull equals `output/engine-sheet/2026-12-08-e369-cut2-prod/stage106.sha256`.
- By sha256, exactly these five differ: `phase04-events/chaosCarsEngine.js`, `phase04-events/generationalEventsEngine.js`, `phase05-citizens/bondEngine.js`, `phase05-citizens/citizenContextBuilder.js`, `phase05-citizens/generateCitizensEvents.js`.
- `engine.369` is in all five.
- The pull-back is byte-identical to `bench-pushed.sha256`.
- The version was cut at 10:21:00. The first fire went 313 s later.

**The bench code stays at @302 (the candidate).** The bench data is synced back to live C119.

## Sequence

| Step | Result | File |
|---|---|---|
| Sandbox free | no clasp / sync / fire / seed process; bench C119 = live; fire record C122 done | `state.js` |
| Push | @301 → **@302** at 10:21:00 | `bench-push.sh`, `logs/push.log` |
| Sync from live | 10:21, 91 tabs, 98,729 rows | `logs/sync-pre.out` |
| Prep | guard 0 (cycleCount "119"); **`clearfire cycle=122` → cleared {122, done}**; `clearcheckpoint` ok (0 triggers); door `null` | `logs/prep.log` |
| Seed + snapshot | C120 feeds 4 / 29 / 2. `pre120` holds Simulation_Ledger (whole), World_Config, Household_Ledger, Engine_Errors, Engine_Run_Log, Relationship_Bonds (848), Hospital_Ledger (5), Generic_Citizens (446), Citizen_Archive, plus the LifeHistory_Log and Story_Hook_Deck tails. Pension dials absent before the fire. | `logs/seed-c120.log`, `snaps/pre120` |
| Fire C120 | 10:26, PASS, unbroken | `logs/fire-c120.out`, `check-c120.out` |
| Fire C121 | 10:32 (seeded C121 first), PASS, unbroken | `logs/fire-c121.out`, `check-c121.out` |
| Fire C122 | 10:37 (seeded C122 first). **Checkpointed on the clock** (forced false, 201 s, save 3.5 s); `benchfire.js` HALT "bench advanced 0" is the checkpoint. Waited read-only: **resumed after 181 s** ("resume 116 s"). Resume result (checkpoint manifest): persist executed 799, errors `[]`, engineErrorCount 0, citizenArchive 1 archived, no phase not ok. | `logs/fire-c122.out`, `logs/resume-c122.out`, `logs/cpread-c122.json`, `check-c122.out` |
| Snapshots (trap 9) | `post120`, `post121`, `post122` (after the resume), taken before any sync. `post122-before-resume` is a mid-checkpoint read, kept for the record and not used. | `snaps/` |
| Close | 10:45, synced back from live. Bench C119 = live, guard 60, checkpointForce 0, EE 10, Riley 119, checkpoint `null`. **Fire record reads C122 done** (finishedMs 1796748242452), so the next fire needs `clearfire cycle=122`. Pension dials absent again; the next fire self-seeds them. | `logs/sync-final.out` |

## Readback

### a. Engine_Errors

| | C120 | C121 | C122 |
|---|---|---|---|
| new rows | 0 | 0 | 2: `Phase10-Checkpoint` ("checkpointed at the commit boundary — gen c122-1796748035354, 201 s elapsed …") and `Phase11-CheckpointResumed` ("resume 116 s") |
| naming engine.369 / bondEngine / processGCCourtship_ / chaos / generational | 0 | 0 | 0 |
| pension dials | 0.4 / 0.6 (self-seeded) | 0.4 / 0.6 | 0.4 / 0.6 |
| phases not ok | 0 of 132 | 0 of 132 | 0 (first leg 127 + resume) |

### b. Relationship_Bonds, item (1)

| | C120 | C121 | C122 |
|---|---|---|---|
| bond rows | 848 → 876 | 876 → 907 | 907 → 976 |
| **ACTIVE bonds with a Retired citizen on either side** | **30 → 33** | **33 → 34** | **34 → 36** |
| new bonds | 28 | 31 | 69 |
| **new bonds involving a Retired POPID** | 0 | 0 | **2** |
| existing retiree bonds that changed type / status | **3** (dormant → active) | **2** (professional → friendship) | **1** (professional → friendship) |
| existing retiree bonds whose Intensity moved | 38 | 35 | 36 |

New bonds with a retiree (C122):
- `srjsn03a` neighbor, active: **POP-00349 (Retired, 75) × POP-00443 (Retired, 73)**. Origin neighborhood, "Neighbors across the Laurel–Fruitvale line."
- `2rjl82ef` neighbor, active: **POP-00360 (Retired, 72) × POP-00319 (Active, 42)**. Origin neighborhood, "Neighbors in Temescal."

Existing retiree bonds that changed:
- C120 `BOND-1DAFBAEF` POP-00863 (Retired, 78) × POP-00228, friendship: dormant → active (intensity 0 → 5.41).
- C120 `BOND-9A37196C` POP-00336 (Retired, 74) × POP-00299, professional: dormant → active (0 → 5.43).
- C120 `BOND-9EDA25BB` POP-00473 (Retired, 76) × POP-00636, friendship: dormant → active (0 → 5.40).
- C121 `BOND-9A37196C` POP-00336 × POP-00299: professional → **friendship**, "[Deepened into friendship C121]".
- C121 `BOND-BFEC34C4` POP-00336 × POP-00263: professional → **friendship**. The life lines read "Joel Henry / Omar Amici became a real friend, not just a colleague".
- C122 `qnjjztr6` POP-00209 × POP-00321 (Retired): professional → **friendship**, "[Deepened into friendship C122]".

Why these rows discriminate:
- The deepening requires both citizens in `activeCitizens` (`bondEngine.js:815`, `:1029`).
- That map is built through the name lookup in `ensureBondEngineData_`. At stage 106 the lookup skipped `retired` (diff at `:490`).
- New retiree bonds come from the index that `buildBondLedgerIndex_` now opens to `retired` (diff at `:2372`).

No stage-106 bond snapshot exists to compare against. The Cut-2 run did not snapshot bonds.

### c. Weddings, items (2) and (3): NOT FIRED

There were 8 weddings, all between on-ledger citizens, with **no spouse minted**.

| Cycle | Couple (ages) |
|---|---|
| C120 | POP-00121 Otis Redd (44) × POP-00842 Wanjiru Liu (26) |
| C120 | POP-00264 Bodhi Davis (54) × POP-00317 Lila Bennington (53) |
| C120 | POP-00481 Kelvon Ochoa (57) × POP-00927 Farah Vasquez (54) |
| C122 | POP-00447 Tyler Filet (56) × POP-00906 Idalia Okonkwo (44) |

- The oldest party is 57, inside the old 58 cap, so the 58–68 widening was not exercised.
- None of the 8 had Status, RoleType, CareerStage, Income or EmployerBizId changed by the wedding: **0 defects**.
- Ledger mints this run were not spouses:
  - C121 POP-01261 Terrell Ortiz, 35, an owner mint (Active, "Owner, Foothill Kitchen", BIZ-00132).
  - C122 POP-01262 Lucia Vienta, a birth.
  - C122 POP-01263 Itzel Hong, 57, a Generic_Citizens emergence (Active, Data entry specialist, Income 80,200).
- Courtship moved on Generic_Citizens: C121 Dante Martinez (42) → Courting; C122 Devon Brown (39) → Courting.

### d. Hospital, item (4): NOT FIRED
- Hospital_Ledger stayed at 5 rows. **0 intakes** in three Cycles, so no heat-wave or ambulance admission of anyone, retired or not.
- The only movement: C121 discharge of POP-01223 Harry Hayward (PriorStatus Active → Active).

### e. Retired rows (39 baseline + 2 who retired in the run)

**0 watched-cell changes on the 39 baseline Retired rows**, in any fire. Watched cells: Status, RoleType, CareerStage, Income, EmployerBizId, FormerEmployerBizId, MaritalStatus, StatusStartCycle, SpouseId, HouseholdId.

Both changes come from the Cut-2 retirement event:

| Retiree | Change | Income | Other cells | Line |
|---|---|---|---|---|
| C121 **POP-00484 Tim Allenson** (the same retirement as the Cut-2 run) | Active → Retired | 67,112 → **26,845** = round(×0.40) | Employer `SELF_EMPLOYED` → `""`; Former → `SELF_EMPLOYED`; RoleType → "Retired Yoga Studio Owner"; CareerStage already `retired` | "stepped back from professional life" |
| C122 **POP-00355 Sammie Soft** (Tier 4, ENGINE) | Active → Retired | 61,095 → **24,438** = round(×0.40) | Employer `BIZ-00028` → `""`; Former → `BIZ-00028`; RoleType → "Retired Community Organizer"; CareerStage already `retired` before the event | "transitioned into retirement" |

Tim Allenson's cells held through C122.

### f. Workplace / coworker / shift / commute lines on a Retired citizen

| Cycle | Line | Note |
|---|---|---|
| C120 | — | 0 lines |
| C121 | POP-00846 (Retired) `Personal-Integrity-Down-S`: "signed up for the shift and sent word the night before that they could not come" | |
| C121 | POP-00336 (Retired) `Bond` ×2: "… became a real friend, not just a colleague" | the item-(1) deepenings |
| C122 | POP-00177 (Retired) `PostCareer-Outabout-Up-S`: "took the long morning walk that used to be a commute" | |
| C122 | POP-00321 (Retired) `Bond`: "Tiu Xiong became a real friend, not just a colleague" | item (1) |
| C122 | **POP-00831 (Retired, 90, Coffee Roaster) `BoundaryCompromised`: "let a coworker take the blame for a small mistake"** | **FINDING** |

About the C122 finding:
- The line is from `runConductEngine.js:157` (`slipPool`), which is not in this cut.
- The conduct cohort keeps Retired citizens on purpose (`runConductEngine.js:186`, "Retired and legacy blank statuses still live here").
- The slip pool also holds "called in sick" and "rounded an expense report up".
- Recorded, not explained away.

No workplace-accident line reached a Retired citizen. Item (5) did not fire, because no retiree was in care.

### g. Cycle wall time vs the Cut-2 run (both on SANDBOX 1004, from live C119, three Cycles)

| | Cut 2 (@301) | Cut 3 (@302) |
|---|---|---|
| C120 | 220.4 s first leg (checkpointed) + 144 s resume | **279.0 s**, unbroken |
| C121 | 194.2 s | 231.0 s |
| C122 | 236.2 s | 209.3 s first leg (checkpointed) + 116 s resume |

Phase5-Bonds took 5.0 / 2.9 / 4.0 s across C120–C122. Bench speed varies run to run (DEPLOY.md trap 9), so no difference is attributed to the cut.

## Per item: exercised or not

| Item | Status | Rows |
|---|---|---|
| (1) Retired citizens in the bond index and name lookup | **EXERCISED** | 2 new retiree bonds (C122, one Retired × Retired); 3 dormant retiree bonds revived (C120); 3 retiree professional bonds deepened into friendship (C121 ×2, C122). Romance, courtship and marriage of a retiree did not occur. |
| (2) Wedding window 24–68 | **NOT FIRED** | no wedding party over 57 |
| (3) 65+ minted spouse arrives Retired | **NOT FIRED** | no spouse minted; the ≥ 65 dial read before the POPID draw did not run |
| (4) Heat wave / ambulance admits a retiree | **NOT FIRED** | 0 hospital intakes |
| (5) A retiree in care reads as retired by CareerStage | **NOT FIRED** | no retiree in care |

## Side effects outside this dir
- `output/engine-sheet/2026-10-19-benchfires.jsonl` gained `e369c3-c120` PASS, `e369c3-c121` PASS and `e369c3-c122` HALT (the checkpoint).
- `output/engine-sheet/benchfire-raw/e369c3-c12{0,1,2}-*.json`.
- Scratchpad staging dir `e369c3-*` and `bondEngine-c3.js`.
