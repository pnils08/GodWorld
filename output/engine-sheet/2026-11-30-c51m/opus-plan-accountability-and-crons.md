# civic.51 M16 + M17 — accountability and the seat crons (Opus, read-only plan)

Written 2026-12-01 for engine-sheet. Read-only: no sheet write, no sandbox touch, no cron or model call. Every code claim carries file:line as read today; lines marked **(map claim, not opened)** come from `output/cityhall_takeout_map_c118.md` and were not re-read. Live numbers are from the live sheet (read-only `getSheetAsObjects`) and `output/execution_log_c113..c118.txt`. Short names: UAR = `phase05-citizens/updateCivicApprovalRatings.js`, CIE = `phase05-citizens/civicInitiativeEngine.js`, AIE = `phase02-world-state/applyInitiativeImplementationEffects.js`, CR = `scripts/cron-civic-run.js`, BS = `scripts/buildCivicOfficeSlice.js`, FL = `scripts/civicFloor.js`.

---

# Part A — accountability: a seat's approval follows what it did

## A1. How approval moves today (facts)

**Who is scored.** Only rows whose OfficeId starts `COUNCIL`, `MAYOR` or `BOARD-OUSD` (UAR:591). DA-01, PD-01, every STAFF / CHIEF / PROJ / worker row is skipped — their Approval cells are never written. Live tab: 39 office rows (beats dump, every row with a PopId) — 10 elected (MAYOR-01, COUNCIL-D1..D9), 29 not scored, all reading 65; no BOARD-OUSD row exists, so the new terms below never meet one (if board seats are ever seated, exclude them by prefix).

**Order in the fire.** Phase 5: `runCivicInitiativeEngine_` then `updateCivicApprovalRatings_` (`phase01-config/godWorldEngine2.js:735-736`, and `:2456-2457` for the second entry point). The initiatives step writes the tracker straight back with `setValues` (CIE:986), and the approval pass re-reads the tab (UAR:436-444). So the approval pass sees a motion's **same-fire** vote result (Status passed / failed, VoteCycle = this fire, CIE:192-200).

**Each fire, per scored seat, delta = initiative events + level move, then clamp [10, 95] (UAR:834).**

1. *Initiative events* (UAR:723-782), over every non-motion tracker row that touches the seat (mayor: every row; sponsor: its own row; else rows whose AffectedNeighborhoods hit the seat's district hoods, UAR:730-744). Classified by `classifyInitiativeMotion_` (UAR:1202-1238):
   - `advanced` (phase changed since last fire): ladder owned +2, +1, +1 / nearby +1, +1 (UAR:1251-1255).
   - `completed` (first fire at Delivering, StageHold): owner +3, others +1, opposed 0 (UAR:1262-1266).
   - `failed` (phase contains stalled / blocked / suspended / defunded, UAR:1142-1149): owner −2, opposed +1, others −1 (UAR:1277-1281). **Not laddered — it stacks**: C118 the mayor took −2 × 3 (Youth Apprenticeship, Downtown Economic Revitalization, Ivy Hill Community Revitalization) = −6.
   - `silence` (no stage, NextActionCycle blank or overdue): ladder owned −3, −2, −1 / nearby −2, −1 (UAR:1252). A staged row is never `silence` (UAR:1231).
   - `sitting`: 0.
   - Owner = mayor, sponsor (ProposingOffice), or lead faction (UAR:752).
   - **Motion rows are skipped here** (`Type === 'motion'`, UAR:486).
2. *Level move* (engine.213, UAR:803-829). target = `approvalLevelBase` 50 + mood × `approvalStateGainCity` 8 + district composite × `approvalStateGainDistrict` 5 + press step × `approvalStateGainPress` 3, clamped [10, 95]; move = `round((target − current) × approvalLevelInertia 0.2)`.
   - mood: council = 0.5 × city + 0.5 × own district (`approvalStateCouncilCityShare` 0.5); mayor = city only. Each is the mean of the hoods' **smoothed** Sentiment (EMA weight `approvalMoodSmoothing` 0.3, UAR:231-245) ÷ `approvalStateCitySentimentUnit` 0.25, clamped ±2 (UAR:247-259).
   - district composite: per hood, each of trajectoryMomentum ×1.5, crimeIndex ×1 (sign −), sentiment ×1, retailVitality ×0.25, as (value − city mean) / city sd, each clamped ±2, weighted mean (UAR:150-209), then the mean over the district's hoods (UAR:212-221). Council only.
   - press: half CIVIC desk rating + half all-desk mean; |score| ≥ `approvalMediaStep1` 1 → ±1, ≥ `approvalMediaStep2` 3 → ±2 (UAR:275-295).
   - Dials live on World_Config (read 2026-12-01): approvalLevelBase 50, approvalLevelInertia 0.2, approvalStateGainDistrict 5, approvalStateGainCity 8, approvalStateGainPress 3, approvalStateCouncilCityShare 0.5, approvalMoodSmoothing 0.3, approvalStateCitySentimentUnit 0.25, approvalMediaStep1 1, approvalMediaStep2 3. All are `required()` — a missing key throws (UAR:122-128).
3. *Scandal ceiling* (UAR:845-879): at ≥ `approvalCeilingThreshold` 80 for `approvalCeilingMinStreakCycles` 3 fires, a roll at 0.05 + 0.05/fire (max 0.30), × the holder's integrity multiplier (0.5–1.5, UAR:839-844); a hit drops 12 and sets Status scandal for 3 fires.
4. *Ripple back to the district*: each point of change adds 0.003 Sentiment and 0.0015 communityEngagement to every hood of the seat's district (citywide seats: every hood), carried to the next fire (UAR:1084-1094; folded by `applyCityDynamics.js:1489-1493`).

**What reads a district's own neighborhood numbers.** `loadNeighborhoodState_` reads the Neighborhood_Map row written at the **previous** fire (`phase02-world-state/loadNeighborhoodState.js:6-10, 54-58`). Approval reads `S.neighborhoodState` (UAR:168, 233) — a one-fire lag behind the sheet, two fires behind a mold's landing (below, A5).

**Mayor vs district seat.** The mayor is affected by every row (UAR:734), reads city mood only and no district composite (UAR:803-805). Staff offices: not scored at all (UAR:591).

**There is no "unvoted row" penalty for motions.** The only silence charge is the legacy `silence` class above; motion rows never reach it (UAR:486).

### Live numbers — C113 to C118 (execution logs, the engine's own lines)

| Seat | C112→C118 | Level move per fire | Initiative events seen |
|---|---|---|---|
| Mayor Santana | 72→69→73→72→79→77→**66** | −5 at C118 (target 51) | silence −3 (C113); completed +3 (C114); 2× completed +3 (C116); 3× chose fail −2 (C118) |
| D1 Carter | 65→63→64→63→64→63→59 | −1 / −1 / −1 / −1 / −1 / −2 | advanced +2 most fires; silence −3, chose fail −2 |
| D2 Tran | 69→68→69→…→70→69→64 | −1 / −2 / … / −2 / −3 | advanced +1/+2, chose fail −2 |
| D4 Vega | 59→58→57→56→57→58→53 | −1 each, −3 at C118 (target **45**) | chose fail −2 |
| D5 Rivers | 64→60→…→58→54 | −1 / … / −2 | silence −3, chose fail −2 |
| D6 Crane | 62→61→60→…→59 | −1 / −1 / −1 | none |
| D7 Ashford | 65→63→62→61→60→58 | −1 / −2 / −1 / −1 / −1 / −2 | completed-opposed 0 |
| D8 Chen | 65→64→63→62→61→59 | −1 / −2 / −2 / −1 / −2 | advanced +1 |
| D9 Mobley | 65→64→63→62→61→59 | −1 / −1 / −1 / −1 / −2 | none |

- Typical level move: −1 to −3 a fire. C118 targets: Vega 45, Rivers 49, Chen 49, Delgado 51, Ashford 51, Mayor 51, Mobley 52, Carter 54, Tran 54, Crane 55. Live approvals now 53–64 (council), mayor 66.
- Typical event: ±2 to ±3, one fire. Biggest single fire: mayor −11 (C118: −6 stacked fails, −5 level, press −1).
- 0 threshold triggers in all six fires ("0 threshold triggers" log lines).
- **Rounding dead band.** `round(gap × 0.2)` is 0 while |gap| < 2.5 (UAR:824). A seat within 2 points of its target does not move on the level term. Any change to the target smaller than ~2.5 is invisible in a given week; over many weeks of a wandering target it averages out to its continuous size.
- **Steady-term arithmetic** (the key sizing fact): with inertia 0.2, a steady per-fire term P shifts where a seat rests by ≈ 5 × P − 2 (equilibrium where 0.2 × gap = P; the rounding dead band absorbs ~2): steady −1 → 3 lower, −2 → 8, −3 → 13, −4 → 18. Simulated with the rounding, live targets:

| Seat (target, now) | steady −2 | steady −3 | steady −4 |
|---|---|---|---|
| Vega (45, 53) | rests 37, under 40 at fire 7 | rests 32, under 40 at fire 4 | rests 27, under 40 fire 3, under 30 fire 9 |
| Rivers (49, 54) | rests 41 | rests 36, under 40 fire 6 | rests 31, under 40 fire 4 |
| Crane (55, 59) | rests 47 | rests 42 | rests 37, under 40 fire 8 |

  A steady +2 lifts the resting level ≈ +8–10 (from 52: rests 60).

## A2. What a low approval costs today (facts)

- **Under 40**: a challenger is named on the office row (`[CAMPAIGN …]` in Notes), picked from the ledger by dials and civic-adjacent role, else Generic_Citizens, else an out-of-town mint (UAR:887-894, 1807-1830); a story hook `CIVIC_CHALLENGER_CAMPAIGN`. Never stands down (UAR:924-927).
- **Under 30 with a challenger named**: the challenger takes the seat **that fire**; the holder is demoted, a TENSION bond is made, the ledger turns over, the successor starts at 50 (UAR:955-999, 555-571). Under 30 with nobody named: the holder keeps the seat (UAR:906-910).
- Both thresholds are hard-coded constants `CHALLENGER_NAMED_BELOW_ = 40`, `SEAT_LOST_BELOW_ = 30` (UAR:1301-1302), not dials. Read every fire — no schedule, no term, no election.
- **No election exists**: "runCivicElectionsv1.js deleted" (UAR:55); TermEnd / NextElection cells are read by nothing in engine or scripts (grep: only `buildCyclePacket.js:1428` reads Election_Log for the packet; `approvalCeilingElectionPenalty` is validated at UAR:97 and used nowhere).
- Other readers of Approval: the mayor's approval < 40 adds +0.20 to the old veto roll (CIE:2958-2984); mayor approval ≥ `bizSuccessApprovalHigh` 85 counts as a golden era in business dynamics (`applyBusinessDynamics.js:309-328, 482`); a district seat under 55 gets an `approval-pressure` pulse candidate in its weekday pack (BS:598-610) and an `approval N` fact (BS:628-636); the Sunday packet prints every seat's approval and change ("Your approval stands at 58 — down 2", `packets/civic-office-council-d7_pending_decisions_c118.md:4-15`); the world summary's Approval Ratings table (parsed at CR:609-611); the newsroom civic slices read Civic_Office_Ledger (`buildCivicDomainSlice.js:262`).
- **Does a low approval actually cost a seat today?** Mechanically yes (40 / 30, same fire). In practice no: current targets sit 45–55, the level term pulls every seat toward them, and the only drains that ever pushed seats down (legacy `silence`, stacked `failed`) belong to the 14 legacy rows. Motion rows add nothing. Once motions replace the legacy rows, approval is the city's mood and the press only — a seat that never shows loses nothing.
- **A seat is never told why** its number moved. The reasons exist each fire on `S.approvalChanges[].reasons` and are written to Ripple_Ledger as `causeType 'approval-shift'`, `causeDetail` = the reasons joined (UAR:1098-1110). No pack or packet reads them: the world-summary table carries number and Δ only (CR:279-280).

## A3. The motion record available to a rule (facts)

- **Tracker row**, written by the floor (FL:266, 271-274): InitiativeID, Name, `Type = motion`, Status `pending-vote`, VoteCycle (next fire), AffectedNeighborhoods (hoods inside the proposer's district only, FL:58-64), Proposer, **ProposingOffice**, **ProposedCycle**, **Mold**, **Ballots** (JSON, every one of the nine named; a seat without a recorded vote is `NO-CALL`, FL:111-115), Notes.
- **Engine count** `civicMotionStep_` (CIE:155-204): on VoteCycle ≤ fire, YES+NO < votesNeeded and not all nine cast → not held, one note (CIE:182-191); else passed (YES ≥ `civicMotionVotesNeeded` 5) or failed; VoteCycle rewritten to the fire that held it; roll call to Notes; at `cycle − VoteCycle ≥ run` → `resolved` (CIE:166-174). `civicCountBallots_` returns yes / no / abstain / **noCall** (CIE:216-238).
- **Landing** `planMotionEffect_` (AIE:1254-1279): active on fires age 1..run after the vote; fade = 1 − (age−1)/run × 0.8; strength = (pass 1 | fail `civicMoldFailFactor`) × fade; `funded` = paid / cost off the row's money cells. Charge on a pass.
- **Mold numbers** seeded (not yet on live World_Config — no `civicMold_` row read back): event $1M run 3 sentiment 0.06; school $20M run 12 sentiment 0.04 schoolQuality 0.05; housing $40M run 12 sentiment 0.08; shopping $15M run 10 sentiment 0.04; building $80M run 15 sentiment 0.03; park $10M run 12 sentiment 0.05 (`phase01-config/engine94SheetContract.js:537-542`). M13 will change these.
- **Show-up records.**
  - *Ballot*: the Ballots cell (`NO-CALL` per seat) — on the sheet, engine-readable at the fire that holds the vote.
  - *Proposal*: motion rows' ProposingOffice + ProposedCycle — on the sheet. A proposal the floor refused never becomes a row (FL:54-64, refusals told on the move ledger only).
  - *Wake / speaking in the job*: **Reflection_Intake** rows (Timestamp, POPID, Cycle, Daypart, Tag, ReflectionExcerpt, Applied, Affect — live header) with Daypart `CIVIC`, one per speaker per sitting (`lib/jobStatementRows.js:19-24`), queued by every seat weekday wake (CR:150), every Sunday cascade line (CR:125) and every worker wake (CR:3860). Live: 82 CIVIC/directive rows; C118 rows for POP-00034 (mayor), POP-00502 (D2), POP-00044 (D6), the workers (POP-00141, 00142, 00041, 00143). **Caveat**: a row is queued only when the holder's page write succeeded (`recorded === true`, CR:125, 150, 3860) — a wake whose page write failed leaves no row.
  - The move ledger is **not** attendance: D6 woke 2026-11-24 (`datawake_2026-11-24.results.json`, ok) and has no line in `moves_c117.jsonl`. Wake results files (`output/cron-civic/datawake_<date>.results.json`) and the move ledger are disk-only; the engine cannot read them.
  - *Who is scheduled*: weekday rota = 3 elected seats a day by least-recent wake (CR:2816-2853, default `--limit 3`, CR:3872) + `WORKER_WAKES_A_DAY` 4 workers (CR:2798), Mon–Thu (CR:3736-3739). 12 elected slots a week for 10 seats — every elected seat is reached weekly unless its call fails (week of C117: all ten woke, D1 and D5 twice). Workers: 17 fills in the worker-wake module's FILLS table (`:154-596`), of which SUPT-SCHOOLS is `answersOnly` and SUPT-SCHOOLS / CLERK-01 / CULTURE-DIR have no Civic_Office_Ledger row; 14 ledger rows have a waking person on a 16-slot week (10 by OfficeId — DA-01, STAFF-DM-ECON, STAFF-DM-COMM, STAFF-MANAGER, STAFF-BAYLIGHT, CHIEF-POLICE, CHIEF-FIRE, EMS-DIR, MED-EXAM, EMERG-DIR — and 4 by PopId: STAFF-OARI POP-01021, STAFF-HEALTHCTR POP-00792, STAFF-STABFUND POP-00790, STAFF-TRANSITHUB POP-00791, whose wakes run as PROJ-*). **15 ledger rows have no fill and never wake** (PD-01, STAFF-COS, -COMMS, -LEGAL, DCOP-OPS/-COMM, IAD-LEAD, ADA-MAJOR/-SAFETY, DPD-DEPUTY, COURT-LIAISON, CPRB-CHAIR, OMBUDSMAN, REENTRY-DIR, PLANNING-DIR — the planning director speaks only as the directive) — no record can exist for them. Reflection_Intake CIVIC speakers by Cycle (live): C117 weekday (Mon–Thu Central) 24 POPIDs — all nine seats, the mayor, 14 workers; C117 Sunday 15; C118 weekday so far 7. Rows from C116 are still on the tab, so a week's rows survive the next fire.

## A4. The rule set — recommendations

All terms live in one new block inside `updateCivicApprovalRatings_`, after the initiative loop (UAR:782) and before the level block (UAR:784), so they sum into `delta` and are clamped, logged in `reasons`, rippled and carried exactly as the existing events. A new reader collects motion rows where UAR:486 now `continue`s (that skip stays for the legacy scorer). Every size is a World_Config dial seeded **0 = off** in the engine's seed table beside the motion rows (`engine94SheetContract.js:537-547`, same `[key, default, description, min, max, integer]` shape), read by a new `getApprovalMotionConfig_` that accepts 0 (min 0) and throws only on a missing or malformed key, as `getApprovalStateConfig_` does (UAR:118-145). With every dial 0 the block adds 0 and logs nothing: deployable before the owner turns it on.

### (1) The bump and the drag — one rule, on the seat whose district the motion lands on

- **Recommendation.** A seat earns the landing of a motion **that lands on its own district and that it proposed or voted YES on**:
  - at the fire the vote is held (VoteCycle = cycle, Status just set): proposer **+`approvalMotionPassed`** (rec 2) on a pass, **−`approvalMotionFailed`** (rec 1) on a fail;
  - on each landing fire (age 1..run) whose |strength| ≥ `approvalMotionLandingFloor` (rec 0.5): **+`approvalMotionLanding`** (rec 1) for a pass, **−`approvalMotionLanding`** for a fail. With the fade 1 → 0.2 and fail factor 0.6 this gives: event (run 3) pass +1 +1 = 2 landing points, fail −1 once; school / park / housing (run 12) pass 8 fires × +1, fail 3 fires × −1; building (run 15) pass 10, fail 4. (Fail factor taken as 0.6, the bench's value — `civicMoldFailFactor` on World_Config.) Lasting kinds pay longer — the owner's ruling 1 ("a new school … would have a longer lasting mood") carried into approval with no per-kind table.
  - a part-funded pass (`funded` < 1) lands its point only while funded × fade ≥ the floor — a motion the city could not pay for does not buy its proposer credit.
- **The YES-voter half cannot fire today.** The floor refuses any hood outside the proposer's district (FL:58-64; the move gate too, CR:3065-3077), so a passed motion lands only on its proposer's district; no other seat's district is ever lifted. The voter clause becomes live only if the mayor proposes (Part B, B6). Recorded as his call (C4).
- **Code points.** UAR: new motion-row reader (at :486, collect instead of skip; Ballots via the same parse as `civicCountBallots_`, CIE:216); new block after :782; a pure `motionApprovalTerms_(motions, officeId, districtHoods, cycle, cfg)` returning `{delta, reasons[]}`. It needs the mold's run, fail factor and the fade — reuse `planMotionEffect_` (AIE:1254, a pure function already loaded in the same Apps Script project; the Node suites load both files) with `cfg = civicMolds_(ctx)` (CIE:160).
- **Pure test.** `scripts/civicMotionApproval.test.js`: proposer D2, event pass voted at C119 → C119 +2, C120 +1, C121 +1 (fade 0.733), C122 0; fail → C119 −1, C120 −1 (0.6), C121 0 (0.44); school pass → 8 landing points C120..C127; part-funded 0.4 → no landing point; a D7 YES on a D2 motion → 0; all dials 0 → delta 0, no reason line.
- **Sandbox proof.** Live-synced bench, the M9 four motions seeded with dials on (2 / 1 / 1 / 0.5) and a control run with dials 0, same seed. Read per fire: Civic_Office_Ledger Approval of the proposers' seats vs control, the execution-log reason line, and every non-proposer seat equal to control at the first fire (later fires diverge by the ripple, as M9 saw).

### (2) Not showing — three records, one ladder

- **Recommendation.** Per seat per fire, sum these and cap the sum at `approvalAbsenceCap` (rec 4) — the old silence ladder's idea (UAR:1252): a wide absence cannot decide a seat in one fire, only a repeated one can:
  - **No ballot**: each motion **dated for this fire** (VoteCycle = cycle before the count, whether the vote is held or not) whose Ballots cell shows the seat `NO-CALL` → **−`approvalNoBallot`** (rec 2). Charged at the dated fire, not only a held one — otherwise five no-shows that stop a vote (the bench's INIT-903) cost nobody. The count rewrites VoteCycle only when held (CIE:195), so a not-held row still carries its date; a held one carries this fire. ABSTAIN is a vote and costs nothing.
  - **Nothing brought in N fires**: no motion row with ProposingOffice = the seat and ProposedCycle within the last `approvalIdleCycles` fires (rec 4; 0 = off) → **−`approvalIdle`** (rec 1) each fire while idle. Grace: a seat holding a motion still on the floor or landing is not idle. Counts only from `approvalIdleFromCycle` (a dial set to the Cycle the floor opens; 0 = never), so a seat is not charged for weeks it could not propose.
  - **No weekday wake**: no Reflection_Intake row with POPID = the holder, Daypart `CIVIC`, Cycle = cycle − 1 **and a Timestamp on Mon–Thu Central** → **−`approvalNoShow`** (rec 2). The Sunday cascade writes CIVIC rows too (CR:125) and the hearing seats all nine, so without the day split a weekday no-show would never be charged; the split is the one used for the counts in A3. Read in-engine from the sheet (Reflection_Intake is already read by engine code, e.g. `utilities/compressLifeHistory.js`). Caveat: a wake whose page write failed leaves no row (A3) — charged as a no-show (rule 4: a bug is an event).
- **Mayor.** Same no-show term (her POPID POP-00034 is on Reflection_Intake every week). No ballot term (she does not vote). Idle term only if she may propose (B6).
- **Worker offices.** Not in this loop: widening UAR:591 would also give them the city level term (their 65 would start sliding with city mood), the scandal ceiling, challenger naming and seat loss (UAR:845-999) — and a challenger for a City Manager picked by `pickCampaignChallenger_(ctx, 'citywide' …)` is not something any ruling asked for. **Recommendation:** a separate show-up-only pass for rows whose office has a worker fill and is on the rota (the 14 above), gated by `approvalWorkersOn` (0): −`approvalNoShow` on a week with no Reflection_Intake row, +`approvalWorkerShow` (rec 1) on a week with one, level pulled back toward 65 by the same inertia (so a reliable worker rests near 65 + 3, a dead one near 65 − 8); **no** challenger, no seat loss, no scandal, and **no ripple** — the worker rows are `citywide`, and the approval ripple (UAR:1079-1094) would put 0.003 a point on all 22 hoods, so the worker pass writes its own cells and never joins `changes`. Offices with no fill (15) are left alone — they cannot show. What a low worker approval costs is his call (C5). The list of offices on the rota lives in Node (`workerWake.FILLS`); the engine cannot read it, so the pass takes a World_Config list `approvalWorkerOffices` (comma list, seeded empty) — written once by hand at deploy, not every week.
- **Code points.** UAR new block (council + mayor); a second small loop over Civic_Office_Ledger for workers after UAR:1042; one Reflection_Intake read at the top of the function (POPID → set of Cycles with a CIVIC row).
- **Pure test.** NO-CALL on one motion → −2; on two motions → −4; on three plus a week unseen → −4 (the cap); ABSTAIN → 0; idle 4 fires → −1, 3 fires → 0, idle but a motion still landing → 0; no CIVIC row C−1 → −2, a row on C−2 only → −2, a `directive` row → does not count; worker gate 0 → no write; worker gate 1, no row → −2, never a campaign note.
- **Sandbox proof.** Bench with a motion whose Ballots carry one NO-CALL, one seat with no Reflection_Intake row for the week (pick a seat the bench's week did not wake, or a bench copy with that seat's rows removed — on the bench sheet only), idle dial 1 with a seat that has no motion row; read Approval vs control and the reason lines; confirm no seat outside the case moves at the first fire and no campaign note on a worker row.

### (3) Sizing — neither noise nor a cliff

Recommended numbers and what they do, against the live table above (all his to set; seeded 0):

| Dial | Rec | Why this size |
|---|---|---|
| approvalMotionPassed | 2 | the size of an old `advanced` (+2), one fire |
| approvalMotionFailed | 1 | half the old owner `failed` (−2): a failed vote is a decided thing, not a stall |
| approvalMotionLanding | 1 | a school passed: +1 for 8 fires ≈ a steady +1 → rests ~+3 while it lands, then decays back at 0.2 a fire; an event: +2 over two fires, gone in ~3 |
| approvalMotionLandingFloor | 0.5 | ties the run of points to the kind's own run and fade |
| approvalNoBallot | 2 | a single missed ballot ≈ one bad week's level move (−1..−3) |
| approvalIdle / approvalIdleCycles | 1 / 4 | a month with nothing brought costs 1 a fire after that: rests ~5 lower — visible, not fatal |
| approvalNoShow | 2 | a whole week absent ≈ a missed ballot |
| approvalAbsenceCap | 4 | a fire can never cost more than an old C118 mayor fire on absence alone |

What the combination does (steady-state arithmetic, A1): a seat that misses everything — no wake, no ballot, nothing brought — loses 4 a fire after the level term: Vega (target 45) is under 40 in 3 fires and under 30 in 9; Rivers (49) under 40 in 4, rests ~31; Crane (55) under 40 in 8, rests ~37. A seat that misses one ballot in a month barely moves. A seat that shows every week and lands one lasting motion rests ~5 above its target. That is the "happy medium": a cron that stops running loses its seat inside two to three months of fires; one bad week does not.

The rounding dead band (A1) does not swallow these: they are integers added outside the rounded level move (UAR:824-825).

### (4) Dials

As above: eleven keys `approvalMotionPassed`, `approvalMotionFailed`, `approvalMotionLanding`, `approvalMotionLandingFloor`, `approvalNoBallot`, `approvalIdle`, `approvalIdleCycles`, `approvalNoShow`, `approvalAbsenceCap`, `approvalWorkersOn`, `approvalWorkerShow`, plus `approvalWorkerOffices` (text). Seeded 0 / empty in `engine94SheetContract.js` next to `:537-547` (that file's seeder writes a missing key with its default; confirm at the build that min 0 passes its own range check — the civic.51 rows already seed `civicMotionsOn` 0). The 40 / 30 thresholds (UAR:1301-1302) stay constants unless he asks (C2).

### (5) No double counting — how much of a mold already reaches the proposer through district sentiment

Path, read at the line: a mold lands on the per-hood bus in Phase 2 of the first fire after the vote (AIE:1254-1279, plan §M4) → folded into the hood's sentiment that fire (`applyCityDynamics.js:1512-1522`, with a 30% carry of the hood's previous sentiment, `:1408-1411` region "nhMom = 0.3") → written to Neighborhood_Map at that fire's close → read by `loadNeighborhoodState_` at the **next** fire (loadNeighborhoodState.js:6-10) → approval at that fire: mood term through the 0.3 EMA (UAR:231-245) and the relative composite (sentiment weight 1 of 3.75).

Arithmetic, per unit of Sentiment δ on one hood in a district of k hoods (live sentiment mean 0.141, sd 0.106):
- mood term: δ × 0.3 (EMA, first fire) / k / 0.25 × 0.5 × 8 = **4.8 δ / k** target points at the first read, rising toward 16 δ / k if the δ held steady;
- relative term: (δ / 0.106) × (1 / 3.75) / k × 5 = **12.6 δ / k** target points while the δ is on the sheet;
- city share: (δ / 22) / 0.25 × 0.5 × 8 = 0.73 δ — negligible;
- approval moves 0.2 of the target change a fire, rounded.

Simulated over each kind's run with its fade (no rounding, so this is the average effect; the 30% carry would raise it by up to ×1.43):

| Case | Peak extra approval (unrounded) |
|---|---|
| event pass on Rockridge (+0.06, D7, k = 3) | **0.16** point |
| school pass on Laurel (+0.04, D9, k = 2) | **0.33** |
| housing pass on one of D2's 4 hoods (+0.08) | **0.34** |
| housing pass on D5 East Oakland (k = 1) or reach = district | **1.27** |
| event fail on Rockridge (−0.036) | **−0.09** |

Every case sits under the 2.5-point rounding dead band: in a given week the sentiment path moves the proposer's integer approval by **0**, and over the run by a fraction of a point on average. **So today, effectively none of a mold reaches its proposer's approval.** The explicit terms in (1) are not a double count. Two guards so it stays true: (a) the explicit terms are paid only to the proposer (and to a YES voter whose district is landed on), never to every seat in the district; (b) re-run this arithmetic after M11 (retail read per hood adds the retail weight 0.25 to the relative term) and after M13 (bigger molds) — if the sentiment path for any kind passes ~2 points over its run, cut `approvalMotionLanding` for that size rather than subtract inside the level term.

**Observed already (M9 bench, `snap-control-N.json` vs `snap-motions-N.json`, offices line).** C119–C122, every seat equal between the two runs except D1 at C122 (52 vs 51, a seat no motion touched — the runs' random draws part from C121, as M9 recorded). D7 (Rockridge event pass), D9 (Laurel school pass), D4 (Glenview park fail): **identical** at every fire. That confirms the arithmetic: today a mold moves its proposer's approval by 0. Not checked: whether any mold channel moves trajectoryMomentum (weight 1.5 in the composite) — no mold names it, and the bench shows no effect. The same bench shows a hazard outside this plan: with the legacy rows, the mayor went 66 → 56 → 48 → 41 → **35** in four fires (control and motions alike) — under 40 at C122, which names a challenger. Re-prove (5) after M11 / M13 with the same pair.

### (6) The seat must see why (closes the loop)

Without it a seat cannot "try to improve its approval". **Recommendation:** the weekday pack and the ballot question show the seat's own last-fire reasons in words. Source: the Ripple_Ledger `approval-shift` row the engine already writes each fire (UAR:1098-1110, `causeDetail`), or a new Civic_Office_Ledger `ApprovalWhy` cell queued beside the Approval cell (UAR:1051) — the cell is simpler for the Node side (one row read, no ripple scan). Code: UAR:1048-1055 (one more `queueCellIntent_`), BS `pickTurn` facts (BS:628-636), FL `ballotPrompt` (FL:79-90). Test: the cell text equals the joined reasons, clipped; a seat whose approval did not change gets no write.

---

# Part B — the seat crons rewritten for this council

## B1. What a seat is told today (facts)

**Schedule** (`crontab -l`): weekday datawake `45 5 * * 1-4` (3 elected seats + 4 workers a day, A3); Sunday chain `30 14 * * 0` and retry `0 21 * * 0` (`--stage=chain --apply`); status `0 15 * * 0`; hourly tick `17 * * * *` (runs the floor when open); work-wake `18 20 * * 2,4` (citizens, not offices). Office map (`scripts/civic-office-map.json`): every office `dutyDays: sun-thu`; models — mayor kimi-k3.1-pro; D1/D3/D5/D9 deepseek-v4.1-flash; D2/D4 gpt-6-luna; D6/D7/D8 gemini-3.8-flash; staff deepseek.

**System prompt of a district seat** = shared `civic-office-council-seat/LENS.md` + `RULES.md` + the seat's own `IDENTITY.md` (CR:1593-1608; the d1..d9 dirs hold only IDENTITY.md). The faction dirs (`civic-office-crc-faction`, `-opp-faction`, `-ind-swing`) are **not loaded by any cron**: `personaDirFor` falls back to them only when a seat dir has no IDENTITY / RULES (`scripts/civicSeat.js:61-74`), and all nine have IDENTITY. Their DEIR / City Auditor / HCAI lines (crc-faction LENS.md:25-57, 80-147) reach no seat today.

**Weekday user prompt** (`datawakeUserPrompt`, CR:2871-2916): the holder's wall (last 6 positions), district block, "this week's pulse" lever, the pack as JSON (BS), optional evidence-read rounds ("requiresEvidence"), the JSON contract, and the closed move set `propose | work | answer | canvass | call-vote | renew | (patrol)`, one consequential move + directive answers (CR:2898-2910). With the floor open, a district seat's pack lists the kinds in place of categories and the prompt says "put the kind's name in propose.category … no budget. The nine seats vote on it and the city acts on the count" (CR:2904-2906). The pack's `task` is the seat's lowest hood ("what is happening in Chinatown"); `known` facts include the approval number; `petitionPool` shows residents' complaints read from Reflection_Intake (BS:1038-1098).

**Sunday** (CR:4159-4214): prep → mayor-open → hearing → mayor-gavel → projects → close (clerk, fold, sweeps, gate, apply) → directive. The hearing prompt (CR `hearingSeatPrompt`) is the seat's "pending decisions" packet + wall + "Do NOT emit trackerUpdates.ImplementationPhase. That is the Mayor's gavel after you speak." + the statement contract.

**The ballot** (FL:79-90; asked text: `floor-e2e-ballot-prompt.txt`): the seat's persona files as system, then the floor (each motion, proposer's words, "What it does: event — $1M from the treasury, runs 3 Cycles. If it passes … If it fails …"), the seat's own hoods' numbers, "Vote as yourself", JSON `{ballots:[{id, vote, why}]}`. No treasury balance, no approval, no other context.

## B2. Where the paperwork comes from (quotes)

The three NO ballots (`run-floor-e2e.out`): D6 "without a clear cost-recovery plan or lasting fiscal return"; D7 "lacks any cost-recovery framework or audit controls"; D8 "requires complete operational documentation, traffic impact assessments, and clear accounting schedules". D4's YES carried it too: "despite the limited fiscal detail provided".

**In the files the ballot loads (persona only):**
- shared `RULES.md:45` — "CRC tone: fiscal accountability, oversight, process." — the only fiscal or process line D6 gets: D6's `IDENTITY.md` Voice reads "Founding CRC member. Will cross faction lines when persuaded." plus his vote history — nothing about cost. D6's "cost-recovery plan" is RULES.md:45 plus the model's own picture of a city council.
- `civic-office-council-d7/IDENTITY.md:18` "Fiscal conservative. Wants audits on everything."; `:35` "Demands data before action. Questions the cost. Wants the audit before the check clears. … When he loses a vote, he pivots to oversight. Speaks in budgets, not feelings."; `:37` "Opens with cost or process concern. … Closes with accountability demands."; `:39` "… → process-demanding".
- `civic-office-council-d8/IDENTITY.md:18` "Process-focused. Questions timelines, wants documentation, demands environmental review compliance. … she cares about procedure. Procedural, not political. Her critiques are about process, not ideology."
- `civic-office-council-d2/IDENTITY.md:18` "Cautious on new social programs until he sees data"; `:37-39` "Data-first … explains the evidence that moved him".
- `civic-office-council-d4/IDENTITY.md:18` "Controls floor procedure … he decides what comes to the floor and when" (false under motions — every proposal goes to the floor); "programs he considers fiscally unproven".
- shared `LENS.md:5-9` "Sunday is expression. Mon–Thu is absorb. You arrive at the hearing … the Mayor's agenda … The stamp is her gavel after you." (hearing / gavel frame). `LENS.md:16` "the board as the brief shows it, public responses, and staff reports".
- shared `RULES.md:7-38` — file paths, statement IDs, `ImplementationPhase`, `MayoralAction`, `trackerOwner` (engine words in a seat's system prompt).
- mayor `IDENTITY.md:60-61` describes Ashford "Wants audits on everything" and Chen "Questions your timelines" — her picture of them repeats it. Mayor `LENS.md` "You read political reality, not simulation telemetry" and "Engine metrics / Simulation scoring" — the word "simulation" inside a seat's system prompt.

**Fed every week by the Sunday packet and the wall (stronger than the persona files):** the D7 C118 packet (`packets/civic-office-council-d7_pending_decisions_c118.md`):
- `:23` "What you did last cycle": "withheld certification … pending the mandatory filing of the Q3 clinical intake audit with HCAI and the Council Clerk" (HCAI is a real-world agency name);
- `:29-36` "This week on the wall": six of his own prior lines — "Vote Certification and Audit Triggers", "structural code inspections and exact expenditure accounting", "every required filing is on the Clerk's docket" (CR `weekCarryBlock`, CR:434-536 map claim);
- `:40-42` "Where it stands" (MilestoneNotes) and "On the calendar: File the Q3 intake audit with HCAI and the Council Clerk … — due THIS cycle" (the legacy row's NextScheduledAction, CR:653-655);
- `:51-66` the Mayor's agenda: "Place the limited crosswalk on the hearing record … case-level table … before claiming completion", "Clerk-certified", "Clerk-verified filing", "committee referral and hearing on the C113-filed Ivy Hill ordinance".
- The planning director's weekly directive requires an `Acceptance` field "what a full answer would show" per office (CR:1045-1053, 1109) — a paperwork demand by format.
So the paperwork is a closed loop: the legacy tracker's NextScheduledAction and MilestoneNotes → the packet → the seat's statement → its wall → next week's packet and the mayor's agenda. A persona rewrite alone is re-fed by these. The ballot is the one place that loads persona only — which is why the persona lines alone produced the three NOs.

## B3. What the seats produced in the last two Cycles (facts)

- Weekday, C117 week (`moves_c117.jsonl` folded): work 5 (D1 ×2 INIT-007, D5 ×2, D7 INIT-005), answers 6, canvass 2, **propose 0**, call-vote 0; D6 woke and filed no move. C118 week so far (Mon 11-30): mayor work INIT-015 + answer, D2 answer, D6 answer — no proposal. C116 week: work 6, answers 9, canvass 2, propose 0.
- Sunday hearings, opened (`hearing_c117.json`, `hearing_c118.json`, statements scanned for audit / filing / docket / certif / clerk / documentation / review / compliance / milestone / record / report / timeline / schedule / verif): **C117 — 36 statements from 8 seats + Okoro (D9 missing), 35 carry paperwork words; C118 — 37 statements from 9 seats + Okoro, 35 carry them.** Every seat, every party — not only the CRC. First decisions read like D1 "Support Council charter-renewal consideration only after C114 closeout is verified", D4 "Support completing the committee referral and hearing on INIT-011", D9 "do not claim a Clerk-verified filing", D7 "Withhold operational oversight certification until verified Q3 clinical intake audit filings".
- Weekday wakes, opened (`output/cron-civic/datawake/civic-office-council-d*_2026-11-23..26, 11-30.json`): 12 district wakes, 5 with paperwork words (D5 ×2, D7, D8, D9); the rest read their hoods' numbers ("San Antonio moved this week — sentiment from -0.03 to 0.02 …"). The weekday wake is closer to the target already; the Sunday hearing is where the paperwork lives.
- Gavel / close C118 (map claims): gavel 16 statements, 8 phase stamps (6 `stalled`); close applied 11 rows of MilestoneNotes / NextScheduledAction text; 3 rows excluded by the sanity read for invented filings / authorizations.
- Since the motion menu has never been live, no seat has yet proposed under a kind outside the bench.

## B4. The rewrite — per file (DRAFTS, in-world text; nothing here is live)

Rule for every draft below: no file names, no engine words ("mold", "tracker", "phase", "simulation"); the kinds are called **kinds**; numbers only as the prompt hands them. Persona changes to named characters are judgments about the sim — his approval (C7).

### `civic-office-council-seat/LENS.md` — replace whole

> **DRAFT**
>
> # Council seat — where you sit
>
> You hold one of nine seats on the Oakland council. Your district is yours: the people who live there, how they feel, how their streets, shops and schools are doing. The council is how this city decides what to build, open and pay for — and it decides by vote.
>
> Your week:
> - Read your district. How each of your neighborhoods is doing, how that changed since last week, and what your residents have been saying.
> - Bring something to the floor when your district needs it, wants it, or would simply enjoy it — a school, homes, shops, a new building, a park, a night out. Each kind tells you what it costs the city and what it does to the neighborhoods it lands on, if it passes and if it fails, and for how long.
> - Vote on what is on the floor, as yourself.
> - The next week, see what your motions did — to your neighborhoods, and to how your district rates you.
>
> A motion here is its kind, its cost, the neighborhoods it lands on, and its vote. Nothing else stands between a vote and the city: there are no filings, dockets, certifications, reviews, studies or reports to wait for, and none will come. Do not ask for one, and do not hold your vote for one.
>
> Your district rates you every week. It follows how your neighborhoods are doing and how the city feels. [ON WITH M16:] It rises when what you brought lands well, and falls when what you brought fails, and when you do not show — no vote cast, nothing brought for weeks. [/ON] A seat that falls under forty draws a named challenger; under thirty, the challenger takes the seat.
>
> Use only what you are shown this week: your neighborhoods' numbers, your residents' words, the city's balance, the motions on the floor. If something you would want to know is not there, decide without it and say so.

Kept from today: "your turf is your own district only"; "positive city life is a valid reason to act; no action with a reason is also a choice"; "do not turn a count or gap into a crisis premise". Cut: Sunday-is-expression / Mon–Thu-is-absorb, the hearing, the Mayor's agenda, the gavel, "staff reports", "the board as the brief shows it".

### `civic-office-council-seat/RULES.md` — replace whole

> **DRAFT**
>
> # Council seat — rules
>
> You are one district, not a caucus.
>
> **Your politics.** Your party is how you reason, not a script.
> - OPP — Oakland Progressive Party: neighborhoods and families first; spend where it lifts the people with the least.
> - CRC — Civic Reform Coalition: the city's money is its residents' money; a motion should be worth what it costs, and the city's balance should hold.
> - IND — independent, case by case. Vega and Tran are separate people; never "the independents decided".
> You may agree with a colleague. You never speak their words or a party line.
>
> **How you vote.** Judge a motion on what is in front of you: what the kind costs, what it does and for how long, the neighborhoods it lands on, the city's balance, and your own district. YES, NO or ABSTAIN — and one sentence saying which of those decided it. A NO for cost is a fair NO; a NO asking for a document is not a reason, because there is none to ask for.
>
> **Hard rules.**
> 1. Mayor Avery Santana — she/her.
> 2. No invented residents, shops, votes, sums or numbers. What you were shown is the limit.
> 3. Time is counted in Cycles.
> 4. Fresh words each week — never last week's line again.
> 5. Every tally names all nine seats.
> 6. You may bring nothing and vote ABSTAIN; say why.

Cut: the output paths and statement IDs, the Sunday JSON (it is in the prompt that asks for it), `ImplementationPhase` / `MayoralAction` / `trackerOwner`, "CRC tone: fiscal accountability, oversight, process", the "Weekday datawake" and "Source fidelity" sections (folded into hard rule 2). If the Sunday statement stays (B5), its JSON shape moves into the hearing prompt, where it already partly is (CR `outputContract`).

### Seat IDENTITY files — cut and replace the lines that ask for paperwork

> **DRAFT D7 (Ashford), `## Voice` and below**: "Fiscal conservative. Every dollar out of the city's balance should buy more than it costs. The most vocal CRC member." — Decision signature: "Weighs a motion's cost against what it does and how long it lasts. A short, pricey thing has to earn it; a lasting one he will pay for. Not obstructionist. When he loses a vote he watches what the motion does to its neighborhoods and says so the next week." — Voice: "Opens with the cost and the balance. Speaks in dollars and results. Acknowledges when the majority gets it right." — Tone range: "measured-skeptical → numbers-sharp → grudgingly-respectful → concerned-fiscal → results-demanding". Cut: "Wants audits on everything", "Demands data before action", "the audit before the check clears", "pivots to oversight", "process concern", "accountability demands", "process-demanding".
>
> **DRAFT D8 (Chen)**: "Careful and exact. Wants to know which neighborhoods a motion lands on, how long it runs, what it does to traffic and street life, and whether it fits what is already landing there. Less ideological than Ashford — she votes on fit and follow-through." Cut: "Questions timelines, wants documentation, demands environmental review compliance … procedure … process".
>
> **DRAFT D6 (Crane)**, widens the one-line Voice: "Founding CRC member, the coalition's dealmaker. Will cross the aisle for a motion that clearly pays off for the neighborhood it lands on. Speaks plainly about cost and payoff." (Keep his vote history; the C80/C82/C83 "remote" and "absent" lines describe an old recovery — check his ledger status before keeping "remote".)
>
> **D2 (Tran)**: "until he sees data" → "until the numbers in front of him show the need". **D4 (Vega)**: cut "Controls floor procedure … he decides what comes to the floor and when" and "procedural-authoritative"; keep "Council President" as standing, "votes with whoever made the better case this cycle". D1, D3, D5, D9: no paperwork lines found; D3 and D9 have one-line voices (his to fill or leave).

### Mayor's files

Cut from `civic-office-mayor/LENS.md` the "simulation telemetry" / "Engine metrics / Simulation scoring" lines (in-world rule) and the gavel / agenda framing once B6 is ruled; IDENTITY:60-61 descriptions of Ashford and Chen follow their rewrites ("weighs cost against payoff", "votes on fit"). Full mayor rewrite waits on B6.

### Weekday wake prompt — `datawakeUserPrompt` (CR:2871-2916), district seat, floor open

Order: what happened to you → your district → what your people said → the floor → the move.

> **DRAFT** (bracketed = filled by code)
>
> [district block, as today]
>
> **What your motions did.** [per motion of this seat: "Lantern Night (a night out, Downtown) — passed 6-3 at Cycle 119; week 2 of 3 on Downtown." / "failed 4-5 at Cycle 119; its failed line lands on Glenview this week." / "on the floor, vote at Cycle 121, 5 ballots in." — or "You have brought nothing to the floor since Cycle [N]."]
>
> **How your district rates you.** [N], [up/down d] since last week — [the reasons in words: "your neighborhoods' mood fell", "your Lantern Night landed on Downtown", "you did not vote on one motion"].
>
> **Your district this week.** [each hood: mood, shops, night life, crime, trend, change since last week]
> **What your residents said.** [the complaint pool, as today]
> **The city's balance.** [$ from City_Treasury, M15]
> **On the floor now.** [the council motions list, as today]
>
> You may bring one motion to the floor this week, or nothing. The kinds: [kind lines]. Name it, say in your own words what it is for, pick its kind, and land it on one or more of your neighborhoods or your whole district. The nine seats vote on it next week; five YES pass it.
>
> JSON only: {"office":"…","holder":"…","statement":"","moves":[]} — moves: at most one {"type":"propose","title":"","purpose":"","category":"<kind>","reach":"hood|district","hoods":[""]}, plus [while legacy programs live: {"type":"work","initiativeId":"…"} for a program on your board]. statement: what you chose this week and why, in your own words.
>
> No number unless it appears above.

Cut for a district seat with the floor open: `canvass`, and — only once no legacy row the seat can act on is left (B5) — `call-vote` and `renew`; while legacy rows live they stay, with `work`, on the legacy board only; the evidence-read rounds and `requiresEvidence`, the "pulse … lever" line (the subject picker), the directive `answer` (if B5's directive call goes off). Code: CR:2871-2916 (a branch on `game.categories.motions`), `validateDatawakeMoves` closed set for that seat (CR:3082-3216 — reject the cut types with a reason), BS pack: a `motionsMine` block (from the tracker rows: ProposingOffice = this seat), `approvalWhy` (A4 (6)), treasury balance. Test: `cron-civic-datawake-prompt.test.js` — prompt for a district seat with the floor open carries the five blocks in order and none of call-vote / renew / canvass / requiresEvidence; the closed floor keeps today's text byte-for-byte.

### Ballot question — `ballotPrompt` (FL:79-90)

> **DRAFT**
>
> The council floor. [n] motion(s) up for a vote; five YES of nine pass one. A passed motion is paid from the city's balance and lands on its neighborhoods as written; a failed one lands its failed line and costs nothing.
>
> The city's balance: [$]. [After these, if all pass: $.]
>
> You are [holder], District [n]. How your district rates you: [N]. Vote as yourself.
>
> Your district this Cycle: [as today]
>
> On the floor: [as today, plus for each the proposer's neighborhoods' current numbers]
>
> Judge each on what it costs, what it does and for how long, where it lands, the balance, and your district. That is everything there is: no plans, studies, documents or reviews exist beyond what is written here. A seat that does not answer is recorded as not voting.
>
> JSON only: {"ballots":[{"id":"…","vote":"YES|NO|ABSTAIN","why":"<one sentence: which of those decided it>"}]}

Test: FL `civicFloor.test.js` — the prompt carries the balance line and the "everything there is" line; no persona change needed for the test. **Proof** (off live): re-run `floor-e2e.sh` on the bench with the rewritten shared files + D6/D7/D8 drafts and the new ballot text, same planted Lantern Night; read the nine `why` lines — pass = no ask for a plan, audit, document, assessment or schedule; a NO is allowed and must name cost, payoff, balance or fit. Run it twice (two models per family) to see it hold.

### The feeders that re-teach paperwork every week (cut / keep / add)

A persona rewrite alone is undone by these (B2). Each is a separate cut, all in CR:

| Feeder | Today | Cut | Keep | Add |
|---|---|---|---|---|
| "Where it stands" / "On the calendar" (CR:653-655) | legacy row's MilestoneNotes and NextScheduledAction, "due THIS cycle" | the "On the calendar" line for every row (it is the legacy clock the owner ruled not his, plan changelog 2026-11-29) | "Where it stands" for a legacy program, clipped to its last line | for a motion: its kind, neighborhoods, result, week k of n |
| "What you did last cycle" (CR:826) | the seat's own last Sunday statement | — | it (continuity is the seat's own) | its motions' outcomes in place of its words when it has any |
| Wall carry (`positionWallInject`, CR:107-116; `weekCarryBlock`) | last 6 positions, "continuity only" | positions older than the floor's opening cycle (one-time) | the carry itself — the seat's own voice is what makes it itself; `wallInj` stays in the weekday draft above | — |
| Mayor's agenda (`AGENDA_MARK`, CR:1913) | her open statements injected into every packet | the injection into district packets once B6 is ruled (her week becomes her own motion) | her statement as press material | — |
| Planning director's directive (CR:1045-1109) | weekly questions with an `Acceptance` field | the `Acceptance` field for district seats (C8) | her questions to the offices that run programs | — |
| Evidence-read rounds (CR:2888) | "readRequests … requiresEvidence" | for district seats with the floor open | for workers / the mayor if wanted | — |

**Off-live proof for the weekday wake.** The seat wake has no `--no-write` mode (CR:3955-3957: "a seat's wake has no such mode yet (civic.49 Task 9)"). Build it first (same shape as the worker's, CR:3840-3847: call the model, print statement and moves, save nothing), then run each of the nine on the bench's packs with the drafts: pass = a statement grounded in its hoods' numbers, a `propose` under a kind or a reasoned no-move, and no request for a filing, audit, certification, review or record. Without that mode the only proof is a live wake — not acceptable for a changed prompt (2026-11-10 ruling recorded in the plan).

**One more engine detail for A4 (1).** At the last landing fire (age = run) the count has already set Status `resolved` in Phase 5 before approval reads the tab (CIE:166-174). The motion reader must take resolved rows too and use Outcome (PASSED / FAILED, CIE:194) for the sign — or the last landing point is lost. With the 0.5 floor this only matters for a two-fire kind.

## B5. Moves and stages that become dead weight once motions run (facts; nothing to delete without his word)

| Piece | What it does today | Who reads it | Dead when |
|---|---|---|---|
| `work` move | fold → LastWorkCycle / LastWorkSeat on the row (map: AT); the engine stands a Funded row up and revives a `stalled` one off LastWorkCycle (plan: CIE:3864-3877, "Funded — one work move stands it up") | engine stage machine; LastWorkSeat: `buildInvestigationsSlice.js:50` (map claim) | **not while legacy rows live**: INIT-009 is Funded and lands nothing until a work move. A motion takes no work move (BS:900) |
| `call-vote` | `callVoteSweep` (CR:3510 per plan) dates a petition-pending legacy row's vote | engine vote trigger | when the 6 undated legacy proposed rows are re-filed as motions or closed (his call 6, plan §connected flow) |
| `renew` | `renewSweep` stages RenewalVoteCycle → the old dice renewal vote (map: CIE:764-862) | engine renewal path | when no legacy program is funded |
| `canvass` | nothing on any sheet; shown back in the pack, marked landed by `civicProblemContinuity.js:12` (map claim) | pack | already no effect |
| petition sweep | `PETITION_SUPPORT_BANDS` empty — never gated a row (CR:3411-3413 per map) | — | already dead as a gate. **But** the same module's Reflection_Intake read is the pack's complaint pool (BS:1038-1098, `civicPetitions.js:108-138`) — the "what constituents asked for" feeder. Keep that read |
| clerk | audits the Sunday voices; FAIL blocks the whole apply (`decideApply`, CR:4492-4498 per plan) | the close | not for motions (the floor never rides the close, FL header :10-12). Still gates every legacy tracker write |
| directive (planning director) | weekly questions with an `Acceptance` field (CR:1045-1109); answer moves; next prep reads the AUTO file; Reflection_Intake `directive` row; Supermemory notes; promises (map) | prep, packs, seats' answers | the main remaining paperwork feeder (B2). Reaches all offices, not only seats. Mara Vance is a canon character — his call (C8) |
| Sunday hearing / mayor-open / gavel | speech + the packet loop of B2; gavel stamps phases on legacy rows (AT refuses Proposed / staged ones) | `decisions_lane_c<N>.json` → desk wakes (`cron-desk-run.js:1376`, map claim); civic-voice files → newsroom slices; Reflection_Intake rows → dials | **not dead**: the newsroom's civic source. Recommendation: keep a Sunday statement but re-aim the packet at the week's floor and each seat's motions' results, and drop "On the calendar" / "Where it stands" for motion rows (they have none) |
| `city-hall-ledger_c<N>.json`, `chain_halt`, `civic_sentiment_c<N>.json`, batch hearing path | written, no reader found (map §I) | — | already dead weight; out of this job |

## B6. The mayor and the staff offices — one recommendation each

**The mayor (left to the builder's design, ruling 6, 2026-12-01).** Recommendation: **the mayor brings motions; she does not vote and has no veto.** One motion a week like a seat, on any neighborhoods in the city (named hoods, not "all"); the nine vote it like any other. Her approval follows her motions where they land (A4 (1) with her as proposer) plus the city's mood (today's level term) plus the no-show term. This (a) gives the mayor a lever and a record, (b) makes the YES-voter clause live — a seat whose district a mayoral motion lands on earns its landing if it voted YES, (c) keeps "the vote is the vote" (no veto, no second dice). Build: FL:55 accepts MAYOR-01 as proposer with a city-wide turf check; `validateDatawakeMoves` (CR:3123) lets the mayor file a kind; the move gate's mayor hood rule exists (CR:3065-3077, citywide seats any hood). **One fix it needs**: a motion's cost is charged once per row whatever its reach (AIE:1254-1279) — a mayoral motion on twelve hoods would cost what one hood costs. Charge cost × the number of districts it touches (or cap her reach at one district a motion). Proof: bench, a planted mayoral event on hoods in D2 and D7, the nine ballot it, the landing reaches both districts, the treasury charge is ×2, D2's and D7's YES seats get the landing point.

**Staff offices.** Recommendation: **they are the council's eyes, not its hands.** They keep their weekly report (worker wake) and answer when called on; they do not propose or vote. In the council's week their report is what a seat can consult — the ballot / wake prompt may carry one line from the worker whose field matches the kind (housing → Deputy Mayor (Community), shopping → Deputy Mayor (Economic), school → Superintendent, event → Culture director / Police chief) — a later row, not this job. Their accountability is the show-up-only pass (A4 (2)).

---

# The owner's calls (one recommendation each, with the numbers he needs)

| # | Call | Recommendation | Numbers |
|---|---|---|---|
| C1 | How hard approval moves on a motion | pass +2 at the vote, +1 per landing fire with strength ≥ 0.5; fail −1 and −1 per landing fire ≥ 0.5 | school pass ≈ +10 over 9 fires, event pass +4 over 3; school fail −4, event fail −2. Typical weekly move today −1..−3 |
| C2 | How hard approval falls for not showing | missed ballot −2 (charged at the dated fire, held or not), no weekday wake −2, a month with nothing brought −1 a fire, capped −4 a fire | a seat that stops entirely: under 40 in 3–8 fires, under 30 in ~9 (Vega) — never for Crane/Rivers (rest ~31–37). The 40 / 30 lines stay as they are (not dials today) |
| C2b | The mayor's slide on the legacy rows | separate from this plan: on the M9 bench the mayor fell 66 → 35 in four fires from stacked legacy `failed` charges (UAR:1277-1281, not laddered) — a challenger would be named at the second fire after C120. His call whether to ladder `failed` like `silence` before the floor opens | live C118 already −11 in one fire |
| C3 | Can a seat lose its seat mid-run | yes, as today — the existing 40 / 30 rule, read every fire, no election | 0 seats have crossed 40 in C113–C118 |
| C4 | A YES vote that lands on your own district | credit it the same as the proposer's landing — live only once the mayor can propose (C6) | today it can never fire: proposals are district-bound (FL:58-64) |
| C5 | Worker approval | a show-up-only pass for the 14 rota offices: −2 a missed week, +1 a shown week, pulled back to 65; no challenger, no seat loss; what a low worker number costs is his | 17 staff offices have no wake and are left out |
| C6 | The mayor | brings motions, no vote, no veto; cost charged per district touched | today she cannot propose a motion (FL:55) |
| C7 | The persona rewrites | the drafts in B4: Ashford weighs cost vs payoff, Chen weighs fit, Crane gets a voice; no seat asks for a document | three NO ballots on the bench quoted the lines being cut |
| C8 | The planning director's weekly directive | stop it asking district seats for written "acceptance" items once the floor is on; keep her questions to the offices that run programs | it is the largest remaining paperwork feeder |
| C9 | The Sunday hearing | keep it as the newsroom's source, re-aimed at the floor and the motions' results | the desks read its lane file |
| C10 | When to switch on | dials seeded 0, deploy, prove on the bench (A4 proofs + B4 floor re-run), then turn on with the floor | — |

Not built, not run, nothing written to any sheet.
