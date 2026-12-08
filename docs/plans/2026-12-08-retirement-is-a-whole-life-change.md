---
title: Retirement Is A Whole Life Change Plan
created: 2026-12-08
updated: 2026-12-08
type: plan
tags: [engine, draft]
sources:
  - output/engine-sheet/2026-12-06-e369-retirement-paths/findings.md (the read-only map + the ten rulings, §Builder rulings)
  - output/engine-sheet/2026-12-08-e369-plan/counts.json (live Simulation_Ledger read 2026-12-08 03:55 CST, C119)
  - output/engine-sheet/2026-12-08-e369-plan/employer-key-readers.md (every reader of EmployerBizId, 2026-12-08)
  - output/research-build/2026-12-05-grok-scene/fix-map.md:198-204 (engine.377: what it built, what it held for this row)
  - phase04-events/generationalEventsEngine.js:642-668, 1393-1413 (the event and its die, today)
  - phase05-citizens/generationalWealthEngine.js:372-415, 606-632, 970-1000 (money loop gate, the Income-0 rule, job reference pay)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.369"
  - "[[2026-12-06-leadership-succession]] — engine.378, who leads after a leader retires (not this plan)"
---

# Retirement Is A Whole Life Change Plan

**Builder's words (2026-11-25):** "complete or recode the retirement path"; "read every path first; 22 Retired rows keep an employer". On the employer key: "employer key would have to switch to something else perhaps and its employer go into bio ? Probably another odd job needing to be looked into".

**Builder's rulings (2026-12-06, asked one by one; findings §Builder rulings):**

| # | Asked | His words |
|---|---|---|
| 1 | Employer at retirement | "Moved to a 'former employer' field" |
| 2 | An ordinary (Tier 3–4) retiree's income | "A pension from last pay" |
| 3 | A star (Tier 1–2) retiree's income | "This is wrong", then "There is code for this to read" — engine.338's post-career figure at the sports flip; no new ruling for Tier 1–2 rows it does not cover |
| 4 | Title | "Retired <old title>" |
| 5 | Bonds | "Yes, like any adult" |
| 6 | Coming back | "Yes, through the normal doors" |
| 7 | Who retires | "Odds from their life, as dials" |
| 8 | Retired rows with no retirement line | "One engine line at the next fire" |
| 9 | Money week to week | "Yes, the same money life" |
| 10 | Health | "All three admit them" |

**Goal:** a citizen the engine retires leaves their job, keeps a named former employer, carries the title "Retired <old title>", is paid a pension from their last pay, and from then on has the same money, bond and health life as any adult, can come back through the normal doors, and retires on odds read from their own life — every number a World_Config dial, every change engine-written at a fire.

**Rows:** engine.369 · **Owner:** engine-sheet

## Where the path stands today (code re-read 2026-12-08)

- **Done by engine.377, live @239 (stage 104):** the event sets Status `Retired` from Active only (`generationalEventsEngine.js:645-661`), so a Retired row no longer draws the die a second time (findings C1, C2). Bench C120: POP-01200 retired → Status Retired, Income 60,000 → 0 (`output/engine-sheet/2026-12-08-stage104-bench/RESULTS.md`).
- **Phase order (`godWorldEngine2.js:744-770`):** Career → Generational (the event) → Bonds → HouseholdFormation → GenerationalWealth. The Income-0 rule (`generationalWealthEngine.js:625`) runs after the event in the same Cycle, so **last pay is still on the row when the event fires and is gone by the end of that Cycle.** The pension has to be set at the event.
- **Nothing else changed since the 12-06 map.** The event leaves RoleType, EmployerBizId, CareerStage and Income as they were; `:625` zeroes a Tier 3–4 Retired row's Income every fire and `:632` skips the rest of the income step; the money loop is Active-only (`:415`); the bond index is Active-only (`bondEngine.js:2356-2357`; name lookup skips retired `:494`); heat wave (`generationalEventsEngine.js:317`) and ambulance (`chaosCarsEngine.js:531`) admit only blank / active / recovering; the hire pool is Active-only and under 65 (`runCareerEngine.js:1799, 1810`).
- **Live, C119 (2026-12-08):** 39 Retired rows of 1,085. Employer key: 25 `BIZ-`, 9 SELF_EMPLOYED, 4 UNTRACKED, 1 blank. All 32 Tier 3–4 rows sit at Income 0 (their last pay is not on the sheet). 6 Tier 1–2 rows keep pay (POP-00125, 00126, 00128, 00129, 00288, 00755). 8 carry a `[Retirement]` line, 31 do not. 11 titles already begin Retired / Former / Ex-. No row has NetWorth 0. Two Active rows carry a `[Retirement]` line (POP-00188, POP-00510).
- **Parked for this row by engine.377** (fix-map `:204`; research-build confirmed 2026-12-08 it holds nothing else under this id, and that engine.377 is fully live with nothing in flight in these files): (a) a retired Tier 3–4 owner's Income re-set by `applyOwnerDraw_` after the zero, with a "books raised the draw" line every Cycle — Task 4, Open question 3; (b) a same-Cycle retirement + hospital admission keeps pay while hospitalized, because the zero tests Status `retired` only, and the career engine can still cut it — Task 2 sets the pension at the event, so the Status the row carries afterwards no longer decides pay; Task 2's bench case covers it; (c) a newly Retired row drops to Income 0 and leaves the bond index and money loop the same fire — Tasks 2, 4, 5; (d) the death / retirement same-pass cascade order (F5, a note) — read at Task 2.
- **A title prefix breaks the pay table.** `jobReferencePay_` matches the title exactly (`generationalWealthEngine.js:974`) and returns null for stage `retired` (`:972`). Anything that prices a retiree's old job must read the title without the "Retired " prefix and with a working stage.
- **An in-code precedent for the pension share:** `lib/economicLookup.js:87` prices a retired role at 0.55–0.65 of the job's income (used once, by `scripts/applyEconomicProfiles.js:174`; no engine reader).

## Not this row

| Item | Owner |
|---|---|
| The ~65 Active rows carrying CareerStage `retired`, and the employer book promoting them (findings G9, C3) | engine.377, research-build; waits on the builder |
| A `Now:` bio line at an engine retirement (G7) | engine.336 |
| Who leads after a leader retires (G8) | engine.378, [[2026-12-06-leadership-succession]] |
| The sports retirement (Status stays Active, "Former <role>", engine.338 figure) | ruled 2026-11-05 / 11-07; untouched |
| The six Tier 1–2 Retired rows' pay | no new ruling (ruling 3); the S398 exemption stands |

## Readers of the employer key

Every reader, with line numbers: `output/engine-sheet/2026-12-08-e369-plan/employer-key-readers.md` (agent sweep; six sites spot-checked by the session, the rest re-read at their cut). What it found:

- **A blank key does not make a retiree look hireable to the engine.** The hire pool tests Active before the blank cell (`runCareerEngine.js:1799, 1807`); every engine headcount is Active-only.
- **Two tools would miscount them:** `scripts/cascadeAudit.js:270-272` counts any blank employer as unemployed, no Status test; `scripts/linkCitizensToEmployers.js:154` (preview only) skips retirees by a title regex, not Status. Both get a Retired skip in Task 2.
- **A blank key does not take a retiree out of the commute.** Blank means "works from home" and the row is still counted (`commuteFlowEngine.js:157-170`). Task 1 needs a Status skip there; the key alone does not fix it.
- **The stagnation hook stops on a blank key, but the row is still stamped `stagnant`**, and the skipped roll shifts the shared random stream for the rest of that Cycle (`educationCareerEngine.js:626-627, 643`). Task 1 skips Retired before the stamp and states the shift in its bench result.
- **Displays that say "works at" lose the name:** citizen cards (`buildCitizenCards.js:662-669`), the world-view person panel (`world-view/build.js:107`, `template.html:2685`), the Jax / Nia slices and the ledger query. Task 2 gives each a "formerly at" read of the new field. The world-view staff panel drops the retiree, which is the ruling's intent.
- **The intake door can hand a Retired row an employer and leave it Retired** (`processAdvancementIntake.js:937-1061`; Status is written only at the mint, `:1175`). That is the return door of Task 6.
- **Adding the column has one hard contract:** the Citizen_Archive tab's header must equal the ledger's header plus its 7 meta columns or Phase 11 throws (`utilities/archiveCitizenExits.js:186-192`). Both tabs gain the column in one step. Nothing else registers columns; the engine reads the header row.
- research-build's reporter-packet files (`beatSliceKit.js`, `livedExperiencePacket.js`) read work for Active rows only and need no change; this plan does not touch them.

## Tasks

Each cut is one sandbox fire on the exact candidate, on live-synced sandbox state, before PROD. Cuts 1–3 may stack on one live fire once each is sandbox-proven; cuts 4–7 follow, one at a time.

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **Defects with one answer (no ruling).** Retired rows leave `detectCareerMobility_`'s stagnant write and stagnation hook (C4, `educationCareerEngine.js:607-642`); leave the commute matrix (C5, `commuteFlowEngine.js:159-166`); the "overheard coworkers" line stops reaching a retiree (C6, `generateCitizensEvents.js:2157`); the wealth-engine comment says what the code tests (C7, `:615-616`). Verified: bench fire, 0 stagnation hooks and 0 commute rows for a Retired POPID, 0 coworker lines on Retired rows. | es | not started |
| 2 | **The event carries the whole change (rulings 1, 2, 4).** New Simulation_Ledger column `FormerEmployerBizId`, appended last, with the same column added to Citizen_Archive before its meta columns in the same step (sandbox first; the live add is a one-header write on each tab, by a script with a rollback, after the builder's go — a schema change). At the event (`generationalEventsEngine.js:645-661`), in this order: pension = last pay × World_Config `pensionShare` → Income (Tier 3–4; Tier 1–2 untouched); `FormerEmployerBizId` ← the employer key; `EmployerBizId` ← blank; RoleType ← "Retired <title>" unless it already begins Retired / Former / Ex-. `generationalWealthEngine.js:625` stops zeroing a Retired row (deceased still 0). Every reader in §Readers marked "needs the former field" or "needs a Retired skip" changes in this cut. Verified: bench fire with a forced retirement — the four cells, Income = round(last pay × share), still that figure after GenerationalWealth, no hire-pool entry, card and world-view show "formerly at". | es | not started |
| 3 | **The retirees already here (ruling 8, and Open questions 1–2).** One fire brings each existing Retired row onto the path, engine-written: one `[Retirement]` line for a row with none; and, on the builder's word, the former-employer move, the title, and a pension priced from the old title's going rate. A marker makes it run once per row. Verified: bench fire — 31 lines, one per row, none on a row that had one; second bench fire writes 0. | es | not started; pension + employer + title wait on Open questions 1–2 |
| 4 | **The same money life (ruling 9).** A Retired adult enters `processMoneyLoop_` (`:415`): saving from the pension, debt lean, shocks, windfalls, default. Rent stress stops skipping a pension household. The owner-draw step and the pension do not both set one row's Income (findings D4; Open question 3). Verified: bench fire — Retired rows' NetWorth moves; the Active rows' money lines are unchanged in count against the same seed without the cut, apart from draws the new rows consume (stated in the result). | es | not started |
| 5 | **Bonds and health (rulings 5, 10).** Retired rows enter the bond index and the name lookup (`bondEngine.js:494, 2356`); heat wave and ambulance admit a Retired row and return it to Retired at discharge (`generationalEventsEngine.js:317`, `chaosCarsEngine.js:531`). Verified: bench fire — a Retired row in the bond index, PriorStatus `Retired` carried through an admission and restored. | es | not started |
| 6 | **Coming back (ruling 6).** A Retired citizen can be hired, start a business or take a seat; when it happens Status → Active, the "Retired " prefix comes off, the new employer is written, `FormerEmployerBizId` stays, the pension ends where the door re-prices Income, and a life line says so. How often is a dial (Open question 5). Doors: hire pool (`runCareerEngine.js:1799-1810`), intake existing-row door (`processAdvancementIntake.js:937-1060`), office candidates (`updateCivicApprovalRatings.js:1705, 1845`), business founding (read at the cut). Verified: bench fire with the dial forced — one return through each door. | es | not started |
| 7 | **Who retires (ruling 7).** `checkRetirement_` (`generationalEventsEngine.js:1393-1413`) reads its odds from World_Config: the age floor and base rates it has today, plus job (field), savings (NetWorth against pension need) and health (hospital history) weights. Numbers proposed in the cut for the builder's approval; today's values are the starting row for each. Verified: bench — odds printed per eligible row, a table of who is more and less likely and why. | es | not started |
| 8 | Review: agy on this plan before Task 1; codex on each engine diff. Findings checked against the code and folded. | es | not started |

## Acceptance

1. A citizen retired by the engine at a fire ends that Cycle with Status Retired, a blank employer key, the old employer in `FormerEmployerBizId`, the title "Retired <old title>", and Income = round(last pay × `pensionShare`), unchanged by the wealth engine — proven by a sandbox fire with a forced retirement, then the first live retirement.
2. No engine count, hire, audit or check treats a retiree's blank employer key as unemployment — proven by the reader table, each row re-run on the bench state.
3. Each of the 31 rows without a retirement line carries exactly one after the fire that ships Task 3, and none is written twice — proven by two bench fires and the live read.
4. A Retired row's NetWorth moves week to week, it can bond, and heat wave and ambulance can admit it — proven on the bench and read at the first two live fires.
5. A Retired citizen returns through a normal door with Status Active and a line that says so — proven on the bench with the dial forced; live is organic.
6. No number in this plan lives in code: `pensionShare`, the return odds and every retirement-odds weight are World_Config rows.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| The read-only map | es (Opus agent) | `output/engine-sheet/2026-12-06-e369-retirement-paths/findings.md` | read-only |
| Employer-key readers | es (Sonnet agent) | `output/engine-sheet/2026-12-08-e369-plan/employer-key-readers.md` | read-only |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | The event already sets Status Retired and no longer re-fires on a Retired row | es · rb · code | `generationalEventsEngine.js:642-661`; fix-map `:198` |
| A2 | Last pay is on the row at the event and zeroed later the same Cycle | es · code | `godWorldEngine2.js:748, 770`; `generationalWealthEngine.js:625` |
| A3 | The ten rulings | builder | findings §Builder rulings |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | The old title's going rate can be priced for every one of the 32 zero-income retirees | es | bench read: `jobReferencePay_` on each title, prefix stripped, stage senior; count the nulls | `generationalWealthEngine.js:970-1000` |
| P2 | Whether 31 new lines put 31 paid citizen wakes in one window. Confirmed in code: a LifeHistory_Log row tagged `Retirement` owes a wake (`lib/wakePerception.js:1195` `OWED_MILESTONES`). Not yet read: the wake queue's per-run cap | es | code read of the queue cap before Task 3; Task 3 can log the 31 under a different tag so none is owed | findings §2C |
| P3 | A new `[Retirement]` line on an old retiree folds the dials once (family +4, drive −4) | es | `utilities/citizenDialMap.js:108, 444-448`; bench read of DialState before/after | findings §2C |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Pension set once at the event and kept on Income, instead of a stored last-pay column | es | no second new column; the wealth engine just stops zeroing | adopted into Task 2 |

## Open questions

For the builder. Each has a default the plan takes if he says nothing against it only where marked.

1. **Do the 39 people already retired get the same change at one fire** — employer moved to the former-employer field, title "Retired …", a pension — written by the engine? Ruling 8 covers their missing line only. Blocks the larger half of Task 3.
2. **Their last pay is gone** (32 sit at 0). The only source in the code is the going rate for their old job title at a senior level. Use that as the base for their pension, or leave them at 0? Blocks Task 3's pension.
3. **An owner who retires** (named in a business's Key_Personnel): keeps drawing from the business until someone takes it over (engine.378), with no pension on top — or pension only? 0 live rows today; blocks one branch of Task 4.
4. **`pensionShare`**: proposed 0.60 of last pay — the one figure already in the code for a retired role (0.55–0.65, `lib/economicLookup.js:87`). His number.
5. **How often a retiree comes back**: no figure exists. The cut proposes a low weekly chance on World_Config; his number before Task 6 ships.
6. **Casino and UNDOCKED**: both draw Active rows only, so a retiree never bets. Not asked on 12-06. Under "the same money life", do retirees bet?
7. **The line for the 31**: it must not read as if they retired this week. Proposed: "[Retirement] Retired from <old title>, some time back." His wording. And: a retirement line normally wakes the citizen to speak about it (a paid call each) — do these 31 wake, or is the line written quietly?

## Changelog

- 2026-12-08 (engine-sheet) — Created from the 12-06 map and the ten rulings; code re-read at stage 104; live counts at C119; seven cuts, defects first.
