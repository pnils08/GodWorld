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
- **Live, C119 (2026-12-08):** 39 Retired rows of 1,085, all CareerStage `retired`. Employer key: 25 `BIZ-`, 9 SELF_EMPLOYED, 4 UNTRACKED, 1 blank. All 32 Tier 3–4 rows sit at Income 0 (their last pay is not on the sheet). Of the 7 Tier 1–2 rows, 6 keep pay (POP-00125, 00126, 00128, 00129, 00288, 00755) and POP-00114 sits at 0. Two of the six are working now, by their own titles: POP-00128 ("Retired former As / Bubic Burgers", BIZ-00104, his own business) and POP-00129 ("Retired former As, Youth Baseball Coach", BIZ-00103). 8 carry a `[Retirement]` line, 31 do not. 11 titles already begin Retired / Former / Ex-. No row has NetWorth 0. Two Active rows carry a `[Retirement]` line (POP-00188, POP-00510).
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
| The seven Tier 1–2 Retired rows' pay | no new ruling (ruling 3); the S398 exemption stands |
| A door for a retiree to found a business | none exists for any individual citizen today (`processAdvancementIntake.js:2660-2760` promotes generic citizens; `generationalWealthEngine.js:3252-3349` is heritage lines only). Ruling 6's "business" has no door to open; a new one is its own row, on the builder's word |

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

Each cut is one sandbox fire on the exact candidate, on live-synced sandbox state, before PROD. Cuts 1 and 2 may stack on one live fire once each is sandbox-proven. Cut 3 goes alone, after Cut 2's first live fire reads clean (agy §7). Cuts 4–7 follow, one at a time.

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **Defects with one answer (no ruling).** Retired rows are skipped by `detectCareerMobility_` before the stagnant stamp and the hook (C4, `educationCareerEngine.js:608-643`); count at home in the commute matrix, never across town to the job they left (C5, `commuteFlowEngine.js:157-170`); the "overheard coworkers" line stops reaching a retiree (C6, `generateCitizensEvents.js:2172`); the wealth-engine comment says what the code tests (C7, `:615-616`). Proof, part by part — see §Cut 1 proof. | es | done — LIVE PROD stage 105 @240, 2026-12-08 08:18 (merge of `e369-cut1`; engine files `ca56aff33`); read C120 Sun 2026-12-13 |
| 2 | **The event carries the whole change (rulings 1, 2, 4).** See §Task 2 in detail. | es | done — LIVE PROD stage 106 @241, 2026-12-08 09:48 (merge of `e369-cut2`; engine files `3bfc18863`); column on live 08:33; bench @301 C120–C122. Not exercised anywhere: a pension household weighed for rent stress / displacement / fund relief (the bench retiree had no household — code read only); an owner's draw over a pension; world-view with a filled former cell. Card text checked by `buildCard` (BIZ → name, SELF_EMPLOYED, UNTRACKED silent). Read C120 Sun 2026-12-13 |
| 3 | **The retirees already here (ruling 8, Open questions 1–2, 7, 9).** One fire brings each existing Retired row onto the path, engine-written. Ruled: one retirement line for each of the 31 rows with none. On his word: the former-employer move, the title, a pension priced from the old title's going rate (prefix stripped case-insensitively, a working stage passed; 0 where the table cannot place the title — at least POP-00733 "Retired", POP-00308, POP-00730). The once-only test reads the line this task writes, whichever tag it carries. The dial fold for the line is named in `utilities/citizenDialMap.js` (the `Retirement` fold, or an explicit no-move entry for a quiet tag — never left to fall through to the free-text rules at `:325`, where "teacher" reads as a new job). Verified: bench fire — 31 lines, one per row, none on a row that had one; second bench fire writes 0; DialState before / after on the 31; owed-wake queue read after the fire. | es | built on `e369-task3` (`de4b84975`, agy SHIP after the fold); bench @304 C120–C122 PASS: ran at C121 only, 204/205 cells = prediction, the one off is ruling 16. **re-benched on stage 112 @325 (`968f16029`) 2026-12-09: PASS** — counts 41 / 24 / 36 / 28 / 33 / 3 = prediction, 200/200 cells, the three ruled pensions held, 0 pass rows overwritten later in the Cycle, 0 work lines on the 35 blanked rows (`output/engine-sheet/2026-12-09-e369-task3-rebench/RESULTS.md`). PROD after the C120 live read (Sun 2026-12-13), before the C121 fire; read C121 |
| 4 | **The same money life (ruling 9).** A Retired adult enters `processMoneyLoop_` (`generationalWealthEngine.js:415`): saving from the pension, debt lean, shocks, windfalls, default — a small pension can reach default, as it can for any adult. Verified: bench fire — Retired rows' NetWorth moves. The new rows draw from the shared random stream, so every Active row after the first retiree in ledger order, and the home-ownership, heritage and education passes after the loop, roll differently from the same seed without the cut; the result compares rates (saving, shock, windfall, default per 1,000 adults), not row-for-row lines. | es | not started |
| 5 | **Bonds and health (rulings 5, 10).** Retired rows enter the bond index and the name lookup (`bondEngine.js:494, 2356`): neighbor, housemate, community and rivalry bonds open. Courtship and marriage stay shut to anyone over 58 for every citizen (`generationalEventsEngine.js:80`, builder 2026-10-19 "Expand to 58") — Open question 10. Heat wave and ambulance admit a Retired row (`generationalEventsEngine.js:317`, `chaosCarsEngine.js:531`); discharge returns it to Retired (PriorStatus carried: heat wave `:357-358`; ambulance through `buildCyclePacket.js:962`'s `from` fallback — both re-read at the cut). The ambulance's "workplace accident" outcome (`utilities/chaosCarsConfig.js:210`) is not drawn for a row with no employer. Verified: bench fire — a Retired row in the bond index; PriorStatus `Retired` through an admission and back; 0 workplace accidents on a row with a blank key. | es | done — LIVE PROD stage 107 @242, 2026-12-08 12:13 (merge of `e369-cut3`; engine files `bff9d1fc9`); bench @302 C120–C122: retiree bonds 30 → 36. Offline only: a 59–68 wedding, the 65+ mint, a retiree admission and discharge |
| 6 | **Coming back (ruling 6).** Doors that exist: the hire pool (`runCareerEngine.js:1799-1812`), the intake existing-row door (`processAdvancementIntake.js:937-1061`), the second intake path (`godWorldEngine2.js:1738-1766`), office candidates (`updateCivicApprovalRatings.js:1705-1774`: the Status test at `:1716` admits a Retired row; the seat write `turnoverLedger_` `:1534-1557` calls the helper; it refuses anyone over 70, `:1729`, for every citizen — unchanged). On a return, in one helper every door calls: Status → Active; CareerStage off `retired` (derived from years, as the mint does); a leading Retired / Former / Ex- off the title, case-insensitive (a bare "Retired" takes the door's role); the new employer written, `FormerEmployerBizId` kept; EconomicProfileKey follows the job (`roleTagFor_`); Income priced as a wage by `jobReferencePay_` on every path, including the same-field hire that today scales the row's current Income (`runCareerEngine.js:1982`), so a pension is never the base of a wage; a life line says so. A retiree in the hire pool who is not matched draws no "unemployed" pressure tag (`:2118-2120`). `lib/nextChapter.js:121-122` reads the former field before its default club. How often is a dial (Open question 5). Verified: bench fire with the dial forced — one return through each door, each cell above read back. | es | not started |
| 7 | **Who retires (ruling 7).** `checkRetirement_` (`generationalEventsEngine.js:1393-1413`) reads its odds from World_Config: the age floor and base rates it has today, plus job (field), savings (NetWorth against pension need) and health (hospital history) weights. Numbers proposed in the cut for the builder's approval; today's values are the starting row for each. Verified: bench — odds printed per eligible row, a table of who is more and less likely and why. | es | not started |
| 8 | Review: agy on this plan before Task 1; codex on each engine diff. Findings checked against the code and folded. | es | agy plan review folded 12-08 (HOLD → folded; one re-review owed) |

### Cut 1 proof (2026-12-08)

Bench record: `output/engine-sheet/2026-12-08-e369-cut1-bench/RESULTS.md`. SANDBOX 1004 @299 = stage 104 + the four engine files; two C120 fires, 0 engine faults.

| Part | Proven by | Result |
|---|---|---|
| Commute | the sandbox fire against a figure predicted before it (`commutePredict.js`: both codes run offline on the bench's own ledger) | run-log line 843 / 1,085 resolved, 367 cross-hood, 242 unresolved = the candidate's prediction exactly; stage 104 predicts 830 / 380 / 255 |
| Stagnation skip | offline test only, `scripts/retiredCareerMobility.test.js` 6/6 (the roll forced) | the fire showed 0 hooks and 0 changed cells on the 39 Retired rows, which the old code would also most likely show (a 0.5% roll; the cell already read `stagnant`) |
| Coworker line | offline test only, `scripts/retiredNoCoworkers.test.js` 5/5 (the real pool lifted from the source) | the fire showed 0 on Retired rows, 8 on Active; the old code expects about 0.3 a fire |
| No faults | both fires | first fire took the on-clock checkpoint at 184 s and resumed clean (2 Engine_Errors notes, no fault); second ran unbroken in 197 s, 0 new Engine_Errors |

Not measured: how many settlement or other outcomes differ from stage 104 on the same seed. The two bench C120 fires of stage 104 (12-08 02:07) and of the candidate differ — 0 Status changes and 0 mints against 2 and 2, 3,434 life lines against 3,416 — and three things changed between them (the cut, including 13 fewer inbound commuters reaching the hood dynamics in Phase 2; a checkpointed run; the carry-over values recovered from the sheet on a repeat fire). No difference is pinned on one cause. Read at live C120 (Sun 2026-12-13): the run-log commute line against `commutePredict.js` run on the live ledger before the fire; Status changes and mints present.

### Task 2 in detail

**As built (branch `e369-cut2`, 2026-12-08), where it differs from the text below:** the share is by clock — `pensionShare` 0.40, `pensionShareMediaCivic` 0.60 for a MEDIA / CIVIC row (ruling 4, confirmed); the sports exemption is `GAME` clock or `SPORTS_OVERRIDE` (live: all 58 SPORTS_OVERRIDE rows are GAME, 0 off it); N7 and N8 are in this cut (the three Cut 1 skips read stage-`retired`-and-not-Active and trim Status). **The event loop admits ENGINE and CIVIC clocks only** (`generationalEventsEngine.js:513`): a MEDIA citizen never reaches the retirement roll, so the 60% share reaches a CIVIC non-office-holder and no one else; live today the 39 Active citizens aged 68+ are all ENGINE (32 Tier 4, 5 Tier 3, 2 Tier 2). Put to the builder 12-08. The forced-retirement cases (a)–(e) run offline through `runGenerationalEngine_` with a rigged die (`scripts/retirementEventPath.test.js` 10/10); the bench reads whoever the die retires.

At the event (`generationalEventsEngine.js:645-661`), for a row going Active → Retired, in this order:

1. **Pension.** Tier 3–4: Income ← round(last pay × World_Config `pensionShare`), to the dollar. Last pay 0 or blank → 0. Tier 1–2 untouched. No owner rule is added: an owner whose business pays a draw has Income set by `applyOwnerDraw_` later that Cycle, exactly as it re-sets a retired owner's Income today (0 live rows); a heritage owner (gain goes to NetWorth, `generationalWealthEngine.js:1182-1198`) or an owner of a business with no revenue on the books (`:1169`) gets no draw and so keeps the pension. Open question 3 decides whether that changes.
2. **Employer.** `FormerEmployerBizId` ← the key as it stands (a `BIZ-` id, SELF_EMPLOYED or UNTRACKED); `EmployerBizId` ← blank. Displays say "formerly at <name>" for a `BIZ-` id, "formerly self-employed" for SELF_EMPLOYED, nothing for UNTRACKED (the card's sentinel rule, `buildCitizenCards.js:664`).
3. **Title.** RoleType ← "Retired <title>" unless it already begins retired / former / ex-, any case.
4. **CareerStage ← `retired`**, the value all 39 live Retired rows carry. Without it a hospitalized retiree (Status `hospitalized`, so the Status skip at `runCareerEngine.js:1477` no longer sees them) takes the "extended stay cut into earnings" pay cut on a pension (`:1478-1496`); the stage skip at `:1463` is what protects them.

In the wealth engine: `:625` stops zeroing a Retired row's Income (deceased still 0); **`:632` keeps skipping Retired**, so a pension of 0 is never re-priced as a wage by the fallback at `:661-680`. A same-Cycle retirement + hospital admission reaches `:661` with Status `hospitalized`: a pension above 0 passes ("nonzero keeps"), and a pension of 0 is protected by the stage (`jobReferencePay_` returns null for `retired`; the legacy band fallback after it is skipped for a row whose stage is `retired` and whose Status is not Active — the Status half keeps the ~65 Active rows carrying a stale `retired` stage, research-build's, on today's behaviour).

Also in this cut, because the pension is real income from the first Cycle:

- **Rent stress and displacement see the pension at once.** A household whose only income was a retiree's 0 was skipped (`householdFormationEngine.js:1615`, `migrationTrackingEngine.js:258`); with a pension it is weighed like any household, and a small pension against a high rent files stress and displacement risk. That is ruling 9 arriving with ruling 2; the bench result counts the households it newly weighs. The community fund opens to them the same way: its Active test is the household's Status on Household_Ledger, not the member's (`householdFormationEngine.js:1433, 1495-1530`), and a household at income 0 was refused at `:1437`; with a pension it can be granted relief. The bench result counts those too.
- **Same pass, retirement then death** (`:669`, no guard): left as it is. Both events stand, as they can today at stage 104; the death cascade (bonds, grief, inheritance, and for Tier 1–2 the stronger power-vacuum arc, `:1714-1729`) is not touched. The wealth engine zeroes the deceased row's pension (`:625`). Bench case (e) reads the row and its archive note.
- **The exit check** `citizenExitDefects_` (`utilities/archiveCitizenExits.js:120`) stops flagging "role with no employer" on a row whose CareerStage is `retired` — otherwise every retiree who later dies is archived with a defect note. (Not keyed on the former-employer field: a retiree who came back, lost the job and died would be hidden by it.)
- **Readers** from §Readers: `cascadeAudit.js`, `linkCitizensToEmployers.js` (Retired skips); cards, world-view, slices, ledger query, wake pool ("formerly at", from the new field by header name). In world-view the former employer is its own field, never `emp`: `scripts/worldViewCheck.js:356-358` fails the build if `emp` does not resolve through `EmployerBizId`.
- **The column.** `FormerEmployerBizId` appended as the ledger's last column; the same column inserted in Citizen_Archive before `ArchiveReason` (existing archive rows get a blank cell); both by one script with a rollback. Then `scripts/regenSchemaHeaders.js`, `scripts/mapSimulationLedgerCols.js`, and `scripts/auditPhase5Headers.contract.test.js` re-run. `scripts/syncSandboxFromLive.js:117-135` clears and rewrites every tab from live, so a sandbox-only column is wiped by each resync: the add script is re-run after every resync until live carries the column (Open question 8 asks for the live add early — an empty column no code reads yet).
- **Not changed:** a row hand-set to Retired on the sheet is not put through the event (the event is Active → Retired only); once `:625` stops zeroing, such a row keeps whatever Income it was given. Hand edits to the ledger are retired by rule; Task 3's pass is what brings a stray row onto the path.

Verified: bench fire with a forced retirement of (a) a tracked Tier 4 renter living alone, (b) a SELF_EMPLOYED row, (c) a row with Income 0, (d) a row also admitted to hospital that Cycle, (e) a row that also dies that Cycle — for each: the five cells, Income after GenerationalWealth, the archive note, the card and world-view text, `worldViewCheck` green; plus the count of households newly weighed for rent stress, displacement and fund relief; plus a resync and re-add round trip.

### Task 3 in detail

**Live, C119 (read 2026-12-09, `output/engine-sheet/2026-12-08-e369-task3/retiredPrice.js`, `lhtag.js`):** 41 Retired rows — the 39 plus POP-00188 Simone Cleng and POP-00196 Inga Creator, Status set by research-build 12-08 (`docs/for-claude-review/2026-12-08-rb-note-es-stale-retired-settled.md`). 0 GAME clock or SPORTS_OVERRIDE; 7 Tier 1–2; `FormerEmployerBizId` blank on all 41. **The LifeHistory cell is not the record of a line:** POP-00196's C108 `Retirement` row is on LifeHistory_Log and gone from her cell (folded). By cell or log, 10 carry a retirement line and 31 carry none — the same 31 the plan named. **The log is not the record either:** it held 31,217 rows on C119, so the Phase-11 trim (`utilities/archiveLifeHistory.js`, past 12,000 rows) moves every Cycle older than 12 to LifeHistory_Archive at each fire; the archive holds the only retirement line of six more (POP-00114, 00288, 00310, 00349, 00472, 00594). By cell, log or archive: 16 carry one, **25 carry none** (agy diff review §1).

**The pass (one fire).** In the generational phase, before the event loop, at the Cycle World_Config `retireeCatchUpCycle` names (seeded **121** by `ensureEngine369Config_`, `engine94SheetContract.js:413` — the plan text said 0, the code seeds 121. **A PROD push after the C121 fire means the pass never runs**: the push must land between the C120 read and the C121 fire, or the seed moves to the next Cycle first). Every row with Status Retired at that fire:
1. **Line** — when none of the cell, LifeHistory_Log and LifeHistory_Archive holds a bare `Retirement` line or this pass's line: one `[Retired] Retired from <old title>, some time back.` (old title = RoleType with a leading Retired / Former / Ex- off; empty → `Retired some time back.`). Tag `Retired` is a named `{}` exception in `utilities/citizenDialMap.js` (ruling 13); the owed-wake reader keys on the bare `Retirement` tag only (`OWED_MILESTONES`), so the line wakes no one. LifeHistory_Log and LifeHistory_Archive are read once each (POPID through EventTag), at this fire only; a missing archive reads as empty and the log line says so (`archiveRead`).
2. **Employer** — a non-blank key moves to `FormerEmployerBizId` and blanks, except the rows in World_Config `retireeKeepsJob` (seeded `POP-00128,POP-00129,POP-00755`, rulings 9 and 15).
3. **Title** — "Retired <title>" unless it already begins Retired / Former / Ex-; not on a `retireeKeepsJob` row.
4. **Pension** — Tier 3–4, not GAME / SPORTS_OVERRIDE: a row whose employer moves in step 2 with Income above 0 → round(Income × `pensionShareFor_(clock)`) (POP-00188, POP-00196, ruling 12); a row at Income 0 → round(`jobReferencePay_(old title, SkillTags, 'senior', POPID, payProfileFromRow_)` × share) — the row's own years, credential, drive and tier, the price the wealth engine gives a working row; the SkillTags fallback prices the three titles the table cannot place (ruling 14). Tier 1–2 and any other row: Income untouched.
5. CareerStage `retired` (all 41 carry it today).

**Repeat-safe:** a re-fire of the same Cycle finds the line in the cell, the employer already blank (so no second share of a share), and Income above 0 (so no re-price). A second Cycle does not run the pass.

**What it leaves:** a spouse minted Retired by Cut 3 before this fire is in the pass: one quiet line (true — they arrived retired), nothing else moves (no employer, Income above 0). The 60 rows research-build moved to stage `senior` are Active and outside it.

**Verified:** bench fire at the pinned Cycle — 25 lines on the C119 prediction (re-predicted on the bench state the Cycle before), one each, none on the 16; 34 pensions written (32 at Income 0 + 188, 196), each equal to the read-only price; employer moved on every row but the 3 kept and POP-00730 (blank); the 3 kept rows unchanged; DialState of the 31 unchanged by the line; no owed wake for the 31. Second fire at the next Cycle: 0 cells moved by the pass.

## Acceptance

1. A citizen retired by the engine at a fire ends that Cycle with Status Retired, CareerStage `retired`, a blank employer key, the old employer in `FormerEmployerBizId`, the title "Retired <old title>", and Income = round(last pay × `pensionShare`), unchanged by the wealth engine and by a hospital stay — proven by the Task 2 bench cases, then the first live retirement.
2. No engine count, hire, audit, exit check or build check treats a retiree's blank employer key as unemployment or a defect — proven by the reader table, each row re-run on the bench state.
3. Each of the 31 rows without a retirement line carries exactly one after the fire that ships Task 3, and none is written twice — proven by two bench fires and the live read.
4. A Retired row's NetWorth moves week to week, it can bond, and heat wave and ambulance can admit it and return it to Retired — proven on the bench and read at the first two live fires.
5. A Retired citizen returns through a door with Status Active, a working stage, a wage priced as a wage, and a line that says so — proven on the bench with the dial forced; live is organic.
6. No number in this plan lives in code: `pensionShare`, the return odds and every retirement-odds weight are World_Config rows.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| The read-only map | es (Opus agent) | `output/engine-sheet/2026-12-06-e369-retirement-paths/findings.md` | read-only |
| Employer-key readers | es (Sonnet agent) | `output/engine-sheet/2026-12-08-e369-plan/employer-key-readers.md` | read-only |
| What engine.377 finished and holds | rb | cross-lane message 2026-12-08 04:00 CST; fix-map `:198-204` | read-only |
| Plan review | agy | [[../../output/antigravity/2026-12-08-review-e369-plan]] · brief `docs/archive/for-claude-review/2026-12-08-es-brief-agy-e369-plan.md` | HOLD — every claim checked against the code 12-08; folded below |
| Re-review of the fold | agy | [[../../output/antigravity/2026-12-08-rereview-e369-plan]] | HOLD on Tasks 2 and 6, Task 1 clean — all seven findings checked and folded (fund, owner rule, exit check, death cascade, band fallback, office door, Former/Ex- titles); N4, N6 conceded by agy. No third round |

| Cut 1 diff review | agy | [[../../output/antigravity/2026-12-08-review-e369-cut1-diff]] | SHIP-WITH-FIXES — checked claim by claim 12-08: tests fixed on the branch; the `.trim()` declined with evidence; the rest recorded (A20–A22, N7, N8) |
| Task 3 diff review | agy | [[../../output/antigravity/2026-12-08-review-e369-task3-diff]] | SHIP-WITH-FIXES — checked 12-08: §1 true and wider (the archive, six more rows); folded `de4b84975`. §2 (catch-up lines in the C121 story seeds) not true: the lines are write intents run at Phase 10, after Phase 7 reads the log — bench readback confirms. §3 tests added (43/43) |
| Cut 2 diff review | agy | [[../../output/antigravity/2026-12-08-review-e369-cut2-diff]] | SHIP-WITH-FIXES — each claim read at the code 12-08; engine fixes folded on the branch (`3bfc18863`) before the sandbox run; the rest recorded (A23–A27, N9–N12) |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | The event already sets Status Retired and no longer re-fires on a Retired row | es · rb · code | `generationalEventsEngine.js:642-661`; fix-map `:198` |
| A2 | Last pay is on the row at the event and zeroed later the same Cycle | es · code | `godWorldEngine2.js:748, 770`; `generationalWealthEngine.js:625` |
| A3 | The ten rulings | builder | findings §Builder rulings |
| A4 | The event must set CareerStage `retired`, or a hospitalized retiree's pension takes the hospital pay cut. Confirmed `runCareerEngine.js:1463, 1477-1496` | agy · es | agy §1.1 → Task 2 step 4 |
| A5 | `:632` must keep its Retired skip when `:625` stops zeroing, or a 0 pension is re-priced as a wage. Confirmed `generationalWealthEngine.js:632, 661-680` | agy · es | agy §1.2 → Task 2 |
| A6 | The owner draw overwrites a pension the same Cycle for an owner whose business pays one, as it overwrites the zero today; heritage and no-revenue owners get no draw. Confirmed `generationalWealthEngine.js:1169, 1182-1198` | agy · es | agy §1.3, re-review §3.1 → Task 2 step 1, Open question 3 |
| A7 | Rent stress and displacement weigh a pension household from Task 2, not Task 4. Confirmed `householdFormationEngine.js:1615`, `migrationTrackingEngine.js:258` | agy · es | agy §1.4 → Task 2 |
| A8 | Retirement then death in one pass: both stand (`generationalEventsEngine.js:669`, no guard). Suppressing the second cascade would drop the stronger death arc, so nothing is changed | agy · es | agy §1.5, re-review §3.3 → Task 2 |
| A9 | The coworker line is at `:2172`, not `:2157` | agy · es | agy §1.7 D → Task 1 |
| A10 | The exit check flags a retiree's blank key as a defect; the sweep had it under "no change". Confirmed `archiveCitizenExits.js:120` | agy · es | agy §4.1 → Task 2 |
| A11 | world-view's former employer must be its own field. Confirmed `worldViewCheck.js:356-358` | agy · es | agy §3.3, §4.2 → Task 2 |
| A12 | A sandbox-only column is wiped by a resync. Confirmed `syncSandboxFromLive.js:117-135` | agy · es | agy §3.2 → Task 2, Open question 8 |
| A13 | The live counts: 39 = 32 Tier 3–4 + 7 Tier 1–2 (the plan had left out POP-00114); POP-00128 and POP-00129 are working now. Confirmed in `counts.json` | agy · es | agy §5.1 → §Where the path stands, Open question 9 |
| A14 | The pay table cannot price every old title (bare "Retired"; a faith title needs the prefix stripped before the anchored rule at `generationalWealthEngine.js:865`). Confirmed for the anchor and for POP-00733; the other two titles are P1 | agy · es | agy §5.2 → Task 3 |
| A15 | Owed wakes are capped at 6 a Cycle over a 2-Cycle window. Confirmed `lib/wakePerception.js:1162-1163`: 31 retirement tags would take up to 12 slots from hospital and court wakes and let the rest lapse | agy · es | agy §5.3 → Open question 7 |
| A16 | Weddings stop at 58 for everyone. Confirmed `generationalEventsEngine.js:80` | agy · es | agy §6.2 → Task 5, Open question 10 |
| A17 | A return must reset CareerStage and the profile key, and price a wage as a wage. Confirmed `jobReferencePay_` null on stage `retired` (`:972`) and the cross-field branch (`runCareerEngine.js:1986`) | agy · es | agy §6.4 → Task 6 |
| A18 | Cut 3 does not stack with Cuts 1–2 | agy · es | agy §7 → Tasks preamble |
| A19 | The money loop's new rows shift the shared stream for the passes after it; compare rates, not rows | agy · es | agy §6.1 → Task 4 |
| A20 | Cut 1's tests could pass on a stage-keyed skip, and the lifted pool was unpinned. Fixed on the branch: an Active row staged `retired` is still read, a Retired row staged `senior` is skipped (8/8); the lift is pinned at both ends (5/5) | agy · es | agy diff §3 |
| A21 | A retiree at home now counts as a daytime presence in their own hood: `S.commuteInbound` includes the diagonal and `applyCityDynamics.js:1565-1571` reads it for the daytime retail / traffic lift. On the bench ledger: 13 fewer in the old employers' hoods, 26 more in home hoods (13 moved, 13 that were unresolved). The same holds for anyone with no workplace today, and is what a blank key gives after Task 2 | agy · es | agy diff §1.4; `commuteFlowEngine.js:199-208` |
| A22 | The skipped hook rolls shift every later draw that Cycle (settlement, migration, textures, evening, media). No suite asserts on them; none measured on the bench | agy · es | agy diff §2 |
| A23 | A missing dial threw inside the loop after Status was already Retired; the phase wrapper (`godWorldEngine2.js:159-170`) logs and the Cycle commits — Retired at full pay, never re-rolled. Fixed: both dials are read at the top of the phase, before any row moves; a spaces-only cell is missing, not 0 | agy · es | agy cut 2 §1.1–1.2; `retirementEventPath.test.js` |
| A24 | Status is read trimmed in the wealth and career-mobility passes, like the other two guards; whitespace-only reads Active in all four | agy · es | agy cut 2 §3 |
| A25 | `deriveLifeState_` called a retiree in hospital, recovering or in custody "working" (workplace-accident outcome, occupation lines). Fixed: a non-Active Status with a "Retired …" title reads retired; an Active citizen whose title says Retired is read as before | agy · es | agy cut 2 §2.2; `citizenContextBuilder.js:78` |
| A26 | "Retired Imam, …" fell out of engine.377's anchored faith rule into the sports word `center`. Fixed in that one rule (optional "Retired " prefix); no other title's field changes | agy · es | agy cut 2 §2.3 |
| A27 | Test case (d) returned early when no admission landed and never read PriorStatus or the two-Cycle pay cut. Fixed: asserts the admission, PriorStatus Retired, three Cycles in care, plus a pension-0 unpriced variant | agy · es | agy cut 2 §4 |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | How many of the 32 zero-income retirees' old titles the pay table can price (agy names POP-00308 and POP-00730 as failing; only POP-00733 is certain from the title alone) | es · agy | bench read: `jobReferencePay_` on each title, prefix stripped, a working stage passed; list the nulls | `generationalWealthEngine.js:970-1000`; agy §5.2 |
| P2 | A quiet tag for the 31 lines falls through to the free-text dial rules | agy | code read of the fold path for an unlisted tag at Task 3 (`utilities/citizenDialMap.js:303-332`); the rule at `:325` and its "teacher" match are confirmed | agy §5.3 |
| P3 | A new retirement line on an old retiree folds the dials once (family +4, drive −4) | es · agy | bench read of DialState before/after | `utilities/citizenDialMap.js:108, 444-448` |
| P4 | The same-field hire prices off the row's current Income | agy | code read of `runCareerEngine.js:1980-1984` at Task 6 | agy §6.4.1 |
| P5 | An unmatched retiree in the hire pool draws the "unemployed" tag. Partly right: `:2118-2119` skips a row with Income above 0 and no layoff, so a pensioner is mostly skipped; a 0-pension retiree is not | agy · es | covered by Task 6's explicit skip | agy §4.2.3 |
| P6 | The ambulance carries PriorStatus through `buildCyclePacket.js:962`'s fallback | agy | code read at Task 5; bench round trip | agy §6.3 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Pension set once at the event and kept on Income, instead of a stored last-pay column | es | no second new column; the wealth engine just stops zeroing | adopted into Task 2 |
| N2 | Process Retired rows in a separate trailing pass of the money loop so Active rows' rolls do not shift | agy §6.1 | row-for-row comparability on the bench | held: it would give retirees a different place in the stream for no gain in the world; rates are compared instead |
| N3 | A hand-set Retired row keeps its full pay once the zeroing stops | agy §1.6 | a stray-row hazard | noted in Task 2 "Not changed"; hand ledger edits are retired by rule |
| N4 | A sitting Mayor titled "Retired Mayor" would still read as Mayor (`civicInitiativeEngine.js:1432`) | agy §2 | — | not reachable: the die skips office holders (`generationalEventsEngine.js:645`, CIV); no change |
| N5 | The community fund admits low-pension households from Task 2 (`householdFormationEngine.js:1437`) | agy §1.4, re-review §2 | relief reaches retiree households with the pension | adopted into Task 2. The first fold ruled this wrong; agy contested and the code agrees with agy — `:1433` tests the household's Status, and the rows are Household_Ledger's (`:1495-1530`) |
| N7 | A hospitalized or detained retiree falls through all three Cut 1 skips (their Status is the hospital's or the court's, not `retired`): stamped `stagnant`, commutes to the old job, can overhear coworkers | agy re-review §3.5, diff §1.2 | — | done in Cut 2: four guards read stage-`retired`-and-not-Active. One of the ~65 Active rows carrying a stale `retired` stage is treated as a retiree **while it is in hospital or custody** (home in the commute, no stagnation stamp, no coworker line, no band fill at Income 0), and as before once Active again — research-build told 12-08 |
| N9 | A retiring owner whose business shows no profit is set to a draw of 0 that same Cycle, and one in profit gets a "books raised the draw" line measured from the pension | agy cut 2 §2.1 | `applyOwnerDraw_` writes over the pension (`generationalWealthEngine.js:1216-1234`) | left: ruling 3 is "keeps drawing from the business", and a draw of 0 is that business's draw. The line's wording is the open part. Live: of the 39 Active citizens 68+, one is named in a Key_Personnel cell (POP-00757, BIZ-00061; owner or not, unread) |
| N10 | A citizen laid off by the Career pass and retired by the die the same Cycle keeps a blank former-employer cell and a pension off the cut pay | agy cut 2 §1.3 | two independent rolls in one Cycle | left as the Cycle's truth: they retired out of a layoff |
| N11 | Business_Ledger Employee_Count is not lowered when an employee retires; the owner-draw payroll still counts the seat | agy cut 2 §1.3 | no decrement at the event (`runCareerEngine.js:2184` counts Active only, so no false shortfall) | held to Task 6, which already owns the count on the way back in |
| N12 | Node readers: a card prints a raw id when the former employer has left Business_Ledger; the slices carry the id unnamed; `cascadeAudit` and the link preview miss a retiree in care | agy cut 2 §5 | display only | left; none throws on a sheet without the column |
| N13 | Cut 3 as built, recorded not fixed: (a) the lottery mint's retired branch (`processGCMarriageLottery_`, dormant) has no test; (b) a minted retiree carries no `[Retirement]` line and no former employer — Task 3's quiet-line pass is pinned to the 39 rows Retired before Cut 3, never "every Retired row with no line"; (c) the mint's NetWorth fallback (`deriveNetWorth_` stage retired) and DebtLevel are derived from the pension, unreviewed — the courtship mint prices NetWorth from the partner first; (d) agy's two open test gaps: no picker → outcome roll test on a recovering retiree, no discharge-back-to-Retired or second-hit test (its code read found those paths clean) | es · agy | `output/antigravity/2026-12-08-rereview-e369-cut3-fold.md`; read-only pricing of the 14 live GC rows aged 65–68: all 14 price (19,240–40,960), 0 blank occupations — `output/engine-sheet/2026-12-08-e369-cut3/mintPrice.json` |
| N8 | `.trim()` on Status in the commute and career-mobility reads | agy diff §1.1 | a Status cell with stray whitespace would dodge the skip | declined for Cut 1 (0 of 1,085 live cells); **done in Cut 2** with N7 |
| N6 | Positional column reads in the card builder (`buildCitizenCards.js:984`) | agy §3.3 | — | `:984` is a comment listing positions; an appended column moves none. The card's new read is by header name |

## Builder rulings (2026-12-08, his answers to §Open questions, numbered as asked)

| # | Asked | His words | Read as |
|---|---|---|---|
| 1 | The 39 already retired get the same change at one fire | "Yes -" | Task 3 does the former-employer move, the title and the pension |
| 2 | Their pension base (last pay is gone) | "Pension" | priced from the old title's going rate; an unpriceable title stays 0 |
| 3 | An owner who retires | "keeps drawing from the business" | no owner rule; the owner draw stands (Task 2 as written) |
| 4 | `pensionShare` | "40% - sports already have a money system, media and civic 60%?" | 0.40 for ENGINE-clock citizens; 0.60 for MEDIA and CIVIC clock (put back to him as a read, his "?" stands until he confirms); GAME clock untouched (engine.338) |
| 5 | How often a retiree comes back | "If retired and under 65 ," | a Retired citizen under 65 can come back; 65 and over does not. No new odds: under 65 they stand in the normal doors like any adult without a job (the hire pool's own 18–64 gate, `runCareerEngine.js:1810`) |
| 6 | Casino and UNDOCKED | "Yes" | Retired rows are eligible at both draws (`casinoLedgerEngine.js:456, 709`) — Task 4 |
| 7 | The line for the 31 | "Fix quietly" | written under a quiet tag: no owed wake, an explicit no-move dial entry |
| 8 | The new column on the live sheet | "Yes," | `FormerEmployerBizId` added to the live ledger and Citizen_Archive now |
| 9 | Bubic and Rushing left as they are | "Yes ," "These are unique cases where they retire from sports but would still be young enough" | Task 3 skips a Retired row that holds a current job by its own title (these two); their employer key stays |
| 10 | Marriage age | "Let's raise marriage to 65" | `AGE_RANGES.WEDDING.max` 58 → 65 (`generationalEventsEngine.js:80`), every wedding path — Task 5 |
| 11 | A brand-new spouse aged 65–68 (reachable now the window is 68): working or retired | "I'd have them be retired, unless the citizen is on ledger already and working" | Cut 3: both GC mints write Status Retired, "Retired <occupation>", stage retired, pension = the occupation's going rate × `pensionShare`; an on-ledger citizen is never touched by the mint |

| 12 | Simone Cleng and Inga Creator (Retired 12-08 by research-build, full pay) join Task 3 | "Yes, include them (Recommended)" (2026-12-09) | pension 40% of last pay, employer to former, title; each has a line, so none written |
| 13 | The line for the 31: wording and dials | "'Retired from <old job>, some time back' — no mood change (Recommended)" (2026-12-09) | `[Retired]` tag, `{}` in the dial map as a named exception |
| 14 | Three titles the table cannot place (POP-00308, POP-00730, POP-00733) | "Price all three from their skills (Recommended)" (2026-12-09) | the SkillTags fallback in `jobReferencePay_`: 28,360 / 56,080 / 36,360 at C119 |
| 15 | Bishop Vermeer, Retired and still the cathedral's LeaderPOPID | "Leave him like Bubic and Rushing (Recommended)" (2026-12-09) | `retireeKeepsJob` with POP-00128, POP-00129; who follows him is engine.378 |

| 16 | Cathy Skeet (POP-00308): the engine prices "Elder Tech Liaison" as a tech job (the word "tech", `sectorCategory_`) — 74,360, not the 28,360 from her skills shown for ruling 14 (the read that priced it left `runCareerEngine.js` out) | "$74,360, how the engine prices her title (Recommended)" (2026-12-09) | no change to the build; the tech rule is G-EC54 |
| 17 | POP-00594 Robert Corliss and POP-00310 Arnie Carter: the people-title table prices "Engineer" and "Legal" — catch-up pensions 80,800 and 46,120 (skills: 36,800, 29,040) | "Keep the engine's numbers (Recommended)" (2026-12-09) | no change to the build; the table's loose words are engine.389; the business-list fall-through is engine.388, after C121 |

He also asked the retirement and death ages; answered from `generationalEventsEngine.js:83-84, 1393-1429`: retirement rolls from 68 (2% a week, 5% from 70, half for Tier 4, doubled in December, ×1.5 in January; one a week, two in Dec/Jan; Active, not an office holder); death has no floor — 0.01% a week under 65, 0.1% from 65, 0.5% from 75, 1% from 80, 2% from 85, 5% from 90, raised by a health line, winter and a stress holiday.

Confirmed by him the same morning: #4 "confirmed" (0.40 ENGINE clock, 0.60 MEDIA and CIVIC, GAME untouched); #5 "ok" and "ok on coming back under 65"; marriage: "marriage a little higher" than 65, then the number the same morning: "68" — `AGE_RANGES.WEDDING.max` 58 → 68 (Task 5). MEDIA clock and retirement, his words: "Rn they never do cause I'd need a succession plan for how someone new steps into a media roll. Now that we have molds in place we eventually have to create how a new citizen steps into the media roll. As I run cycles week by week there is time to think about this" — the event loop stays ENGINE and CIVIC; `pensionShareMediaCivic` reaches a CIVIC non-office-holder only until he designs media succession (not this row).

**What the ages do to rulings 5 and 10** (put to him 12-08): the engine retires nobody before 68, so "comes back if under 65" reaches only the seven Retired rows under 65 today (four former players 38–43, POP-00729 56, POP-00594 58, POP-00114 64) until ruling 7's dials let someone retire earlier; and marriage to 65 still leaves every engine-retired citizen (68+) outside courtship.

## Open questions

Answered 2026-12-08 — see §Builder rulings above. The questions stay below as asked.

1. **Do the people already retired get the same change at one fire** — employer moved to the former-employer field, title "Retired …", a pension — written by the engine? Ruling 8 covers their missing line only. Blocks the larger half of Task 3.
2. **Their last pay is gone** (32 sit at 0). The only source in the code is the going rate for their old job title at a senior level; a few titles cannot be priced at all (one is just "Retired"). Use the going rate and leave the unpriceable ones at 0, or leave all at 0? Blocks Task 3's pension.
3. **An owner who retires** (named in a business's Key_Personnel): keeps drawing from the business until someone takes it over (engine.378), with no pension on top — or pension only? 0 live rows today; until ruled, Task 2 leaves an owner's pay with the draw.
4. **`pensionShare`**: proposed 0.60 of last pay — the one figure already in the code for a retired role (0.55–0.65, `lib/economicLookup.js:87`). His number.
5. **How often a retiree comes back**: no figure exists. The cut proposes a low weekly chance on World_Config; his number before Task 6 ships.
6. **Casino and UNDOCKED**: both draw Active rows only, so a retiree never bets. Not asked on 12-06. Under "the same money life", do retirees bet?
7. **The line for the 31**: it must not read as if they retired this week. Proposed: "[Retirement] Retired from <old title>, some time back." His wording. And: a retirement line normally wakes the citizen to speak about it (a paid call each). Only 6 such wakes run a week, for two weeks; 31 at once would take those places from people just out of hospital or court, and the rest would lapse unheard. Write the 31 quietly (recommended), or let them queue?
8. **The new column on the live sheet**: one empty column, `FormerEmployerBizId`, on the ledger and the citizen archive — added early, before any code reads it, so the sandbox keeps it through resyncs. A schema change; needs his go.
9. **Two retired players are working now**: Kris Bubic runs Bubic Burgers and Dalton Rushing coaches at the youth academy, both marked Retired with their current employer. Under question 1 they would lose that employer to the former-employer field. Leave these two as they are (recommended — they are retired from baseball, not from work), or is their Status wrong?
10. **Marriage stops at 58 for everyone** (his 10-19 ruling). Retirees are 68 and over, so "bonds like any adult" gives them friends, neighbours and rivals but no courtship. Leave the age as it is?

For his eye, not a question: the moment a retiree has a pension, their household is weighed for rent like any other — a small pension against a high rent can bring rent stress, displacement risk, and community-fund relief. Today those households are skipped because their income reads 0. This arrives with Task 2.

## Changelog

- 2026-12-13 (engine-sheet, S861) — **Task 3 LIVE: PROD stage 148 @283** (22:07) = stage 147 + the 3 files at `4c64f968b` (main merged twice: stage 146 `5dc1a9aa5`, stage 147 `b544289cf`). Bench a / b C121 + b2 C122 PASS, 0 new errors; counts 43 / 25 / 36 / 28 / 33 / 3 = the live C120 prediction; 134 cells. The pass runs at the C121 live fire, Sun 2026-12-20. `output/engine-sheet/2026-12-13-e369-task3-s146/RESULTS.md`.

- 2026-12-10 (engine-sheet, S828) — re-bench on stage 113 PASS: @329 = stage 113 + 3 files at `d7b465f73`; C121 counts = prediction, 200/200 cells, ruled pensions held, 0 new Engine_Errors. PROD candidate; ships after the C120 read, before C121. `output/engine-sheet/2026-12-10-e369-task3-s113/RESULTS.md`.

- 2026-12-10 (engine-sheet, S828) — engine.391 merged to main (`ca539ce6c`), PROD next as stage 113; it also edits `engine94SheetContract.js`. Task 3's PROD candidate is stage 113 + the 3 files: merge main into `e369-task3`, re-bench on the stage-113 manifest before the C121 fire.

- 2026-12-09 (engine-sheet, S828) — Task 3 re-benched on stage 112: SANDBOX 1004 @325 = stage 112 + 3 files at `968f16029`; C120 no run, C121 one run (checkpointed and resumed, engine.95), C122 no run; counts = prediction, 200/200 cells, POP-00308 74,360 / 00594 80,800 / 00310 46,120 held; no pension overwritten by the stage-109 owner draw; engine.380 rule: 0 hits on blanked rows (one minor's volunteer shift, one TV title — not pass rows). Engine_Errors +2, both engine.95 checkpoint markers. Bench data synced back to live C119; code left at the candidate. PROD after the C120 read.

- 2026-12-09 (engine-sheet, S827, night) — main (stage 112) merged into `e369-task3` (`968f16029`; only the generated stub maps conflicted, main's kept); the three Task 3 files auto-merged; retireeCatchUp, retirementLife, retirementEventPath, retiredCareerMobility, payFloorHold, engine302Marital, engine339Births, hospitalIncomePersistence, workLines, employerCondition green. Owed before PROD: the re-bench on stage 112 with the same kit (`output/engine-sheet/2026-12-08-e369-task3-bench/`: base manifest → `output/engine-sheet/2026-12-09-e380-prod/stage112.sha256`, candidate `968f16029`, predictor `predictFull.js`, fires C120 / C121 / C122) — the C121 prediction must hold with POP-00308 at the engine's price (ruling 16).
- 2026-12-09 (engine-sheet, S827, evening) — PROD moved past Task 3's proof: stage 110 (engine.387) and 111 (engine.380) are live. Task 3's `engine94SheetContract.js` was also changed by engine.387, so the @304 bench (stage 107) is not the exact candidate any more: merge main into `e369-task3`, re-bench on a stage-112 base (push script bases on `output/engine-sheet/2026-12-09-e380-prod/stage112.sha256`), then PROD after the C120 read.
- 2026-12-09 (engine-sheet) — Task 3 benched: SANDBOX 1004 @304 (PROD stage 107 + 3 files at `de4b84975`), C120 no run, C121 one run (41 / 24 lines / 36 / 28 / 33 pensions / 3 kept on the bench state, = prediction but POP-00308), C122 no run; 0 new Engine_Errors; no catch-up text in Story_Seed_Deck; no dial moved by the line. Ruling 16 (Cathy Skeet keeps the engine's 74,360); G-EC54 filed. agy re-review of the fold SHIP. Results `output/engine-sheet/2026-12-08-e369-task3-bench/RESULTS.md`.

- 2026-12-08 (engine-sheet) — Task 3 built on `e369-task3` (worktree `/root/GodWorld-e369t3`), agy diff review folded (`de4b84975`): the pass reads LifeHistory_Archive too; 25 lines, not 31. Sandbox run in progress.

- 2026-12-09 (engine-sheet) — Task 3 detailed: live read (41 Retired; the cell drops folded lines, so the once-only test reads the log too); builder rulings 12–15; the pass pinned to one Cycle by World_Config.

- 2026-12-08 (engine-sheet) — Created from the 12-06 map and the ten rulings; code re-read at stage 104; live counts at C119; seven cuts, defects first.
- 2026-12-08 (engine-sheet) — agy plan review HOLD folded: every claim checked (19 agreed, 6 to prove at their cut, 2 wrong, 1 unreachable). Task 2 rewritten in detail; Cut 3 unstacked; Open questions 8–10 added.
- 2026-12-08 (engine-sheet) — agy re-review folded (7 findings, all confirmed in code; my community-fund ruling was wrong). Cut 1 built on branch `e369-cut1`, commute suite 16/16, 38 engine-loading suites green on the branch.
- 2026-12-08 (engine-sheet) — Builder: marriage to 68; MEDIA stays off the retirement roll until he designs media succession (his words in §Builder rulings).
- 2026-12-08 (engine-sheet) — Cut 2 LIVE: PROD stage 106 @241 at 09:48 after bench @301 C120–C122 (POP-00484 retired C121: 67,112 → 26,845, held at C122; the 39 unmoved). POP-00863's job line → gap log G-EC49. Owed: schema docs regen.
- 2026-12-08 (engine-sheet) — agy Cut 2 diff review SHIP-WITH-FIXES folded on the branch (`3bfc18863`): dials read before any row moves, trims, life state, faith rule, case (d); rows A23–A27, N9–N12. The bench restarted on that commit.
- 2026-12-08 (engine-sheet) — Cut 2 built on `e369-cut2` (`c30fff6dd`), advisor fold in (N7, N8, sports test, event-path test 10/10, unit 36/36); found: MEDIA clock never reaches the retirement roll. Bench + agy diff review running.
- 2026-12-08 (engine-sheet) — `FormerEmployerBizId` added empty, 08:33 CST: live + bench ledger col BD (56), Citizen_Archive col BD before ArchiveReason (63); archive contract holds, 0 data cells written, 60 archive rows keep their reason. Script + rollback `output/engine-sheet/2026-12-08-e369-plan/addFormerEmployerColumn.js`.
- 2026-12-08 (engine-sheet) — Builder answered all ten asks (table §Builder rulings 2026-12-08): pension 40% (60% media/civic, to confirm), owners keep the draw, return under 65, retirees bet, quiet line, column yes, marriage to 65.
- 2026-12-08 (engine-sheet) — Cut 1 LIVE: PROD stage 105 @240 at 08:18, staged tree = the bench manifest, pull-back identical; suites green on main (employerSuccess 88/88).
- 2026-12-08 (engine-sheet) — agy Cut 1 diff review SHIP-WITH-FIXES: test fixes made on the branch; the trim declined (0 live cells need it; candidate bytes unchanged); rows A20–A22, N7, N8.
- 2026-12-08 (engine-sheet) — Cut 1 on the sandbox @299: commute proven by exact prediction (367 cross-hood, not 380); stagnation skip and coworker line by offline tests only. Detail in §Cut 1 proof.
- 2026-12-08 (engine-sheet) — Cut 3 built on `e369-cut3`: agy diff review HOLD (4 findings) folded, re-review of the fold SHIP; ruling 11 built after it — agy did not read the retired-mint code (review budget spent; advisor read it). Rows N13.
- 2026-12-08 (engine-sheet) — Cut 3 LIVE: PROD stage 107 @242 at 12:13, staged tree = the bench manifest (@302), pull-back identical. Bench proved retiree bonds only; the rest is offline tests (DEPLOY_HISTORY stage 107).
