# City hall / council machinery: take-out list (read-only map, C118 state)

Facts only. No recommendations. Every row carries a file:line I opened; "NOT CONFIRMED" marks gaps.
Paths shortened: CR=scripts/cron-civic-run.js, AT=scripts/applyTrackerUpdates.js, GT=scripts/cron-civic-gate.js, BS=scripts/buildCivicOfficeSlice.js, CB=scripts/civicBrief.js, VTU=scripts/validateTrackerUpdates.js, CIE=phase05-citizens/civicInitiativeEngine.js, AIE=phase02-world-state/applyInitiativeImplementationEffects.js, UAR=phase05-citizens/updateCivicApprovalRatings.js, HFE=phase05-citizens/householdFormationEngine.js, RCE=phase05-citizens/runCareerEngine.js, GE=phase01-config/godWorldEngine2.js, OC=output/cron-civic.
Cron timezone: no TZ line in `crontab -l`. Central is inferred: the 05:45 datawake filed moves stamped 11:45Z (OC/moves/moves_c118.jsonl "at"), and the 21:00 Sunday retry logged 03:01Z (logs/civic-cron.log, apply block).
Models in the chain (paid calls): seats per scripts/civic-office-map.json (mayor kimi-k3.1-pro, D1/D3/D5/D9 deepseek-v4.1-flash, D2/D4 gpt-6-luna, D6/D7/D8 gemini-3.8-flash), directive gpt-6.1-sol (CR:995), clerk deepseek (CR:2597), gate sanity-read claude-haiku-5.5 first (GT:84-89).

## A. Scheduled wakes (crontab -l)
| Piece | What it does | Reads | Writes | Read next by | Evidence |
|---|---|---|---|---|---|
| Weekday datawake `45 5 * * 1-4` | Mon-Thu 05:45: wakes 3 least-recently-woken elected seats (mayor/council) plus 4 worker offices; each files one statement and at most one move | pack per seat (BS:1397), worker wake per worker (scripts/workerWake.js:608), civic-office-map, engine_audit, world_summary | OC/datawake/<dir>_<date>.json, OC/datawake_<date>.results.json, OC/moves/moves_c{N}.jsonl, citizen page (Supermemory), Reflection_Intake rows | Sunday close fold (CR:3306), directive (CR:1199), next day's pack | CR:3849-3894 (LIMIT 3 at :3854, WORKER_WAKES_A_DAY 4 at :2797), :4123-4130; crontab line |
| Sunday chain `30 14 * * 0` | Runs prep, mayor-open, hearing, gavel, projects, then close and directive, with --apply | engine outputs on disk | all Sunday files (D) | status line, tick | CR:4140-4208; crontab line |
| Sunday retry `0 21 * * 0` | Same chain, same guards; in C118 it was the second pass, 03:00Z, and its apply landed (the engine fired 00:35Z, after the 14:30 slot) | same | same | same | crontab line; logs/civic-cron.log:599-602, :1054 |
| Sunday status `0 15 * * 0` | Posts one Discord line: did the chain write | OC/close_c{N}.json | Discord webhook only | Mike | CR:4233-4255 |
| Hourly tick `17 * * * *` | Each hour: reads week state, may launch the chain, polls batches, runs deterministic close, applies, refreshes tracker copies from the live tab | OC/week_state, gate/clerk files, live Initiative_Tracker (Google Sheets) | week_state_c{N}.json, close_c{N}.json, applied tracker write, local tracker copies | chain, packs | CR:4632-4772; crontab line |
| Work-wake `18 20 * * 2,4` | Tue/Thu: working citizens (ME, EMS, players) reflect on work data | output/beats dumps | Reflection_Intake rows (daypart work) | pack "workingCity" block (BS:1094) | scripts/cron-work-wake.js:1-23; BS:1094-1131 |
| Engine fire | Not a cron line. Chain waits for its footprint: world_summary + engine_audit + beats meta stamped this cycle | - | - | tick/chain guard | CR:4370-4400, :4168-4172 |
| Desk readers (adjacent) | Media wakes read the Sunday decisions lane | OC/decisions_lane_c{N}.json | - | cron-desk-run | scripts/cron-desk-run.js:1376; scripts/buildCivicDomainSlice.js:531 |
| NOT on any cron line | `--stage=batch-submit`, prep, mayor-open, hearing, mayor-gavel, projects, close, directive, `--civic47-pilot` | - | - | - | crontab lines above; STAGES CR:4775-4783 (no `gate` entry; `decide`/`voices` are aliases) |

## B. What a seat is shown
Weekday pack = OFFICE/1 JSON (BS:1449-1518), written to OC/packs/<seat>_c{N}.json (BS:1529). The model sees it minus `_briefEvidence`, with `game` swapped for a compact view (CR:2870-2872, BS:1262-1278); `_briefEvidence` is only reachable by up to two `readRequests` rounds (CR:4017-4038, CB:165-184).
Real example read in full: OC/packs/COUNCIL-D2_c118.json (Leonard Tran, IND). Top-level sections:
| Piece | What it holds | Reads (source) | Writes | Next reader | Evidence |
|---|---|---|---|---|---|
| v, team, empty | version OFFICE/1, team civic-office, empty=false | - | pack file | seat | BS:1450-1452 |
| actor | POP-00502, Leonard Tran, COUNCIL-D2, faction IND, agentDir, dials.approval 64 | civic-office-map; engine_audit Civic_Office_Ledger snapshot | - | seat | BS:1453-1463, :292-306, :519 |
| task | one goal line: "what is happening in Chinatown" | pickTurn | - | seat | BS:1464-1467, :560 |
| pulse | the chosen hot spot: className district-heat, score 208.6, sentiment 0.06 vs city 0.141, crime 0.67 vs 0.645 | engine_audit hood scores | - | seat | BS:1468, :372 |
| prewrite | claim, four lineFacts, missing-data warnings | turn.prewrite | - | seat | BS:1469 |
| game | the move board (14 sub-keys, next rows) | various | - | seat, move validator | BS:1321-1395 |
| signal | kind district-heat, hoods list | districtMap + office map | - | seat | BS:1471-1475 |
| exposure | 4 named ledger citizens living in the pulse hood, businesses [], churches [], sources [] | simulation_ledger_snapshot.jsonl; world_summary | - | seat | BS:1476-1495, :251, :158 |
| known | 5 FACT lines (office approval, hood heat, crime, chaos car) | Civic_Office_Ledger, Neighborhood_Map, Crime_Metrics, world_summary | - | seat | BS:1496, :439 |
| role | officeRows (own approval 64), civicPeers (D4 Vega 55) | engine_audit snapshot | - | seat | BS:1497-1503, :412 |
| limits | static "only named subjects, no invented POPID/vote" text | static | - | seat | BS:1504-1513 |
| output | static: "statement + moves + numberMoved", dest "office wiki then next Sunday packet" | static | - | seat | BS:1514-1517 |
| brief | CIVIC-BRIEF/2: events (4), measuredState (4 hoods, value/previous/change), commitments (prior moves), opportunities (board), response (0 complaints), authorizedActions | world_summary, Oakland_Sports_Feed.jsonl, beats, move ledger | - | seat | BS:1519-1520; CB:61; pack file |
| _briefEvidence | full records behind each retrieval key (event 4, district D2, project 3, budget authority, prior 2) | same | - | seat only via readRequests | BS:1521; CB:165 |
`game` sub-keys: geographyIssue; lastMove (OC/moves ledgers, BS:970); board/boardIds/boardText (live tracker dump output/beats/Initiative_Tracker.jsonl, BS:794-932); categories with budget bands (BS:1209, lib/initiativePhaseContract.js:179); petitionPool (Reflection_Intake.jsonl + ledger snapshot, BS:1013); workingCity (Reflection_Intake work rows, BS:1094); patrol (OC/patrol_state.json, BS:1291); confrontations/confrontation (mara_directive_c*_AUTO.txt + moves, BS:1160-1197); conditions (civicPetitions counter, BS:1226); problemContinuity (civicProblemContinuity + prior packs, BS:1303).
| Other inputs | What it holds | Reads | Writes | Next reader | Evidence |
|---|---|---|---|---|---|
| Datawake prompt | pack view + prior wall positions (up to 6) + district block + lever + closed move menu with rules + "no figure unless above" | pack, officeWall (Supermemory page) | - | seat model | CR:2870-2911, :107-116 |
| Sunday packet (md) | per-office "Pending Decisions": roster+approvals (council), own approval, district/city pulse, "What you run", chaos cascade, last cycle's statements, Mara directive block, DECISION n topics | world_summary, engine_audit, baseline_briefs, tracker snapshot, office map, truesource, prior civic-voice JSON, prior-cycle AUTO directive | OC/packets/<dir>_pending_decisions_c{N}.md | mayor-open, hearing, gavel, projects | CR:537-861, :858-859 |
| Week-carry block | "This week on the wall": holder's last 6 CIVIC wall lines + pointer and one lever line from the weekday pack (path only, not contents) | Supermemory page, OC/packs | spliced into packet | hearing seat | CR:434-536 |
| Mayor agenda | mayor-open statements injected into every other packet | civic-voice/mayor_open_c{N}.json | packets | hearing seats | CR:1964-1971 |
| Hearing prompt | packet + wall + schema; trackerUpdates MUST be {} | packet | - | seat model | CR:2115-2132, :1632-1636 |
| Gavel prompt | mayor packet + wall + first statement of each arrived hearing seat | hearing_c{N}.json, civic-voice | - | mayor model | CR:2356-2372 |
| Project prompt | what city hall decided (statements touching the initiative) + own packet + Mara question | civic-voice, packets, directive | - | director model | CR:2507-2548 |
| Worker wake | identity from ledger + records of trade + memory + task last; tools | sheets, beats, Supermemory | - | worker model | scripts/workerWake.js:1-24, :608-646; tool bodies NOT CONFIRMED |
| Directive input | open promises, replies, last 3 directives, Sunday + weekday statements, each office's evidence, tracker, HIGH readings, world summary, edition | many (CR:1199-1252) | - | Mara model | CR:1436-1475 |
Persona files (.claude/agents/<dir>/IDENTITY, LENS, RULES) load via readPersonaDir (CR:1592-1607). Contents NOT CONFIRMED (not opened).

## C. What a seat can do (datawake closed set)
Move gate: CR:3078-3210. One consequential move per wake, any number of answers (CR:3178-3182). Ledger: append-only OC/moves/moves_c{N}.jsonl (CR:3216-3240). Tally over moves_c114-c118 (my fold of the files): answer pending 39, answer rejected 1, canvass pending 7, work applied 24, work failed 4, work pending 1, propose applied 1, call-vote applied 1, call-vote rejected 1, patrol applied 1, renew 0.
| Piece | What it does | Reads | Writes | Read next by | Evidence |
|---|---|---|---|---|---|
| statement (free text) | The seat's words; not number-gated except numberMoved | pack | datawake JSON; wall (Supermemory); Reflection_Intake via job queue | Sunday directive, desks | CR:4041-4060, :4112, :91-104 |
| work | Names an initiative on own board; folds to LastWorkCycle + LastWorkSeat on that tracker row | board ids | decisions_c{N}.json, then tracker (AT) | engine stage machine (LastWorkCycle); LastWorkSeat read only by scripts/buildInvestigationsSlice.js:50 | CR:3131-3134, :3314-3348; AT:149-164 |
| propose | Files a new initiative (title, category, reach, hoods, budget); becomes a tracker row, Status proposed, Stage Proposed, LeadFaction = proposer's faction, blank VoteCycle | pack categories | OC candidates file, then appended tracker row | vote only via call-vote/petition (below) | CR:3115-3130, :3350-3373; AT:729-806; scripts/createInitiative.js:169-183 |
| answer | Replies to an open Mara directive item; bound to seat and directive id | pack confrontations | ledger (stays pending) | Mara directive prompt, pack answeredIds. No sheet write | CR:3135-3145, :1237-1245; BS:1160-1190 |
| canvass | Names a hood in own district plus a note | pack | ledger (stays pending) | pack lastMove display (BS:955-960); civicProblemContinuity marks it "landed" (scripts/civicProblemContinuity.js:12). No fold, no sheet write | CR:3146-3148; fold handles only work/propose/call-vote/renew/patrol (CR:3314-3315) |
| call-vote | Mayor or district seat asks for a vote on a petition-pending row whose domain has no petition rule; fold stamps Status pending-vote, phase vote-scheduled, VoteCycle cycle+1 | tracker dump | decisions file, tracker | engine vote trigger | CR:2979-3021, :3486-3554 |
| renew | Asks council to re-fund a running/dry program; fold stages RenewalVoteCycle/Amount | tracker dump | decisions file, tracker | engine renewal vote (CIE:764-862) | CR:3030-3054, :3594-3634 |
| patrol | Police chief only: balanced/suppress_hotspots/community_presence; latest of week stands | - | manifest, then World_Config patrolStrategy + OC/patrol_state.json | updateCrimeMetrics derivePatrolStrategy_; pack patrol block | CR:3154-3156, :3569-3592; AT:106-131, :846-861; phase03-population/updateCrimeMetrics.js:815-817 |
| Sunday statement trackerUpdates (gavel, projects) | Mayor gavel and project directors may carry flat trackerUpdates (phase, notes, next action); hearing seats must send {} | packet | civic-voice JSON | assembleDecisions, gate, AT | CR:1613-1643, :2370-2371 |
| maraAnswer (projects) | Director's reply field to Mara | directive | civic-voice JSON | directive material | CR:2409-2456, :1237-1245 |
| readRequests | Up to 2 evidence-read rounds before final answer | _briefEvidence | evidenceReads in datawake JSON | move gate (requiresEvidence) | CR:4017-4038, :4068 |
| Civic47 pilot actions | Session/action ledger path; flag `--civic47-pilot` | - | - | - | CR:3852, :4103; flag on no cron line; bodies NOT CONFIRMED |

## D. Sunday chain stages in order (CR:4191, :4205-4207)
| Piece | What it does | Reads | Writes | Read next by | Evidence |
|---|---|---|---|---|---|
| 0 guards | Exit clean if close applied, if gate passed and awaiting verdicts, if engine inputs missing, if a chain lock held | OC/close, week_state, lock | chain lock | - | CR:4152-4179 |
| 1 prep | Deterministic: routes topics to offices, writes one packet per office (all 9 districts always), halts on roster mismatch or routing leak | world_summary, engine_audit, baseline_briefs, tracker snapshot, office map, prior-cycle AUTO directive | packets, OC/prep_c{N}.json, production_log section | mayor-open | CR:537-925 |
| 2 mayor-open | Mayor states the agenda (no trackerUpdates); agenda injected into every packet | packet | civic-voice/mayor_open_c{N}.json, OC/mayor_open_c | hearing | CR:1930-1980 |
| 3 hearing | 9 districts + Okoro answer in parallel on their packets; failures become pending, not halts | packets | civic-voice/<slug>_c{N}.json, city-hall-ledger_c{N}.json, hearing_c{N}.json, voices_c{N}.json (copy) | gavel, close | CR:1983-2067 |
| 3a batch submit/collect | Optional OpenRouter batch for seats on a batch-eligible model; BATCH_PROFILES key is google/gemini-3.7-flash, but no office-map seat uses that model (gemini-3.8-flash), so nothing is eligible; no cron calls batch-submit | packets | OC/batch_c{N}_hearing.json (none exists for c118) | tick polls | CR:2084-2095, :2139-2210; scripts/civic-office-map.json |
| 4 mayor-gavel | Mayor reacts to the hearing transcript and may stamp tracker updates | hearing_c, packet | civic-voice/mayor_gavel_c{N}.json, ledger gavel, OC/mayor_gavel_c | projects, close | CR:2343-2398 |
| 5 projects | Five directors (Baylight, Stabilization, OARI, Health, Transit) speak only if a statement touched their initiative or Mara asked | civic-voice, directive | civic-voice/<slug>_c{N}.json, OC/projects_c{N}.json | close | CR:2466-2566, :1876-1883 |
| 6 job-statement flush | Lands queued statements as Reflection_Intake rows | spool OC/job-statements | Reflection_Intake (Sheets) | dial fold | CR:4205, :91-104; lib/jobStatementRows.js:1-45 |
| 7 close: clerk | city-clerk persona audits arrived voices; only overall=fail blocks | civic-voice, move ledger candidates | output/city-civic-database/clerk_audit_c{N}.json | apply decision | CR:2597-2639 |
| 7 close: deterministic half | assemble per-initiative decisions, trim " / " notes to primary voice, fold moves, petition sweep, call-vote sweep, renew sweep, patrol sweep, AT dry run | civic-voice, move ledger, beats tracker | decisions_c{N}.json per initiative, _candidates file, fold_c{N}.json | gate, AT | CR:4521-4577 (assembleDecisions body NOT CONFIRMED) |
| 7 close: gate + apply | gate runs (E); decideApply; maybeApply runs AT --apply (with --exclude) | gate record | tracker, World_Config, ledger outcomes; production_log, gap log, decisions_lane, close_c{N}.json | tick, desks | CR:2661-2771, :4492-4515, :4610-4625 |
| 8 directive | After close: Mara-persona model writes weekly questions to offices | close_c, statements, promise record, summary | mara_directive_c{N}_AUTO.txt, staged, commit receipt; Supermemory memory and page notes; promises.jsonl; job statement | next week's prep, packs, projects | CR:1348-1570, :1291-1330, :1478 |
| tick extras | launch chain if none started (max 3), batch-collect, close-det, apply, resume partial directive, tracker refresh | week_state | week_state_c{N}.json | - | CR:4345-4352, :4632-4772 |
| week_state | Cache of stage status derived from files | OC/* | OC/week_state_c{N}.json | tick | CR:4268-4486 |
| chain_halt | Written when prep/mayor/hearing halts; close still runs | - | OC/chain_halt_c{N}.json | no reader found (I) | CR:4201-4204 |

## E. Checks that block or filter
| Piece | What it checks and does | Reads | Writes | Next | Evidence |
|---|---|---|---|---|---|
| Prep roster halt | District/faction in office map must match truesource, else HALT | truesource, map | - | stops stages | CR:575-585 |
| Voice schema + phase vocab | Voice JSON needs decision/quote/fullStatement/trackerUpdates; phase must be one of 20 | model output | retry once, then pending | seat | CR:1644-1674, :1582-1588 |
| Hearing no-phase check | Hearing/open turns may not set ImplementationPhase | voice JSON | repair prompt | seat | CR:1688-1707 |
| Number grounding (Sunday) | Digit tokens in tracker-fact fields (MilestoneNotes, NextScheduledAction) must appear in the packet; speech not gated | packet | repair prompt | seat | CR:1726-1745; body of ungroundedNumbers NOT CONFIRMED (CR:3663) |
| Datawake number gate | Only numberMoved is grounded | pack | retry | seat | CR:4052-4060 |
| Move gate | Unknown type, off-board initiative, out-of-district hood, 2nd consequential move, bad category/budget band all rejected, logged to ledger | pack, tracker dump, ledger | rejected lines in ledger | next pack | CR:3078-3210; scripts/civicInterventionValidation.js:11-73 (bodies NOT CONFIRMED) |
| Clerk | 3 checks: self-contradiction, contract phases, in-world voice; deferred if unreachable | voices | clerk_audit | decideApply | CR:2609-2635 |
| Validator (gate 1) | Zero HARD violations: missing initiative attribution, nested-fields schema, unresolvable phase, candidate title/hoods/office/hood-authority | decisions, candidates | blocks | gate | GT:239-244; VTU:76-130, :212-275 |
| Strict phase vocab (gate 2) | Literal 20-value phase set | voice JSON | blocks | gate | GT:250-268 |
| Diff-size (gate 4) | More initiatives touched than tracker has rows (C118: max 14) blocks | tracker snapshot | blocks | gate | GT:211-212, :278-280 |
| Sanity read (gate 5) | Haiku reads normalized write-set vs prior row for contradictions/fabrication. pass, fail, fail-scoped (names rows), deferred. Different family from every writer | tracker via Sheets | gate_c{N}.json; staged copies; Discord ping | decideApply | GT:84-128, :293-388, :401-408 |
| decideApply | Block on det fail, clerk fail, sanity fail; wait for both verdicts or 6h after engine fire | gate, clerk | - | apply | CR:4492-4515, :4273 |
| Writer normalization | Phase canonicalized; phase NOT written on Stage Funded/Standing/Delivering rows or Proposed rows (except vote staging); NextActionCycle forced forward; MilestoneNotes appended, cap 200; Status only proposed to pending-vote with VoteCycle | tracker row | updates | tracker | AT:183-361 |
| Pre-write validator in AT | Same validator, exit 1 on HARD violations | decisions | - | - | AT:557-570 |
| Directive filter | One block per roster office, required Agent/Address/Why/Acceptance, Not directing section | model text | directive file | next prep | CR:1048-1078 |
| Friction rule | Directive model family must differ from mayor's; gate family must differ from all writers | map | - | - | CR:1371-1380; GT:96-128 |
| Engine unreadable-cell skip | A row with unreadable Status/Type/VoteCycle is skipped and logged, others run | tracker | Engine_Errors | - | CIE:321-354 |

## F. What gets written (chain side, Node)
| Piece | What it writes | Reads | Evidence |
|---|---|---|---|
| Initiative_Tracker (AT) | ImplementationPhase, MilestoneNotes, NextScheduledAction, NextActionCycle, VoteCycle, LastWorkCycle, LastWorkSeat, Status, RenewalVoteCycle, RenewalAmount, RenewalOutcome, RenewalCreditCycle. Plus LastUpdated, written outside the allowlist | decisions files | AT:149-164, :689-693, :702-706 |
| Initiative_Tracker append | New rows from propose moves via createInitiative; retry key office+cycle+name | candidates file | AT:729-806 |
| World_Config | civicVoiceSentiment + civicVoiceSentimentCycle (phase-weighted score of initiatives the cascade touched); patrolStrategy + patrolStrategyCycle | decisions, tracker phases | AT:58-131, :885-974 |
| Move ledger status lines | applied/failed for work, propose, call-vote, renew, patrol; superseded patrol; answers and canvass never get one | fold manifest | AT:811-869 |
| Reflection_Intake | One row per speaker per sitting (mayor, council, workers, Mara) classified by the live classifier; only bad events move a dial | job-statement spool | CR:91-104; lib/jobStatementRows.js:1-45 |
| Citizen page (Supermemory, not a sheet) | Seat/worker statements; Mara notes | - | scripts/officeWall.js:146-176; CR:1291-1330 |
| Local files | civic-voice, packets, packs, datawake, moves, fold, gate, clerk, close, week_state, directive, production_log, gap log, decisions_lane, civic_sentiment_c{N}.json | - | see D |
| Tracker local copies | Re-read from the live tab every tick; body NOT CONFIRMED (scripts/initiativeTrackerSnapshot.js) | live tab | CR:4755-4772 |

## G. Engine: how a council vote is decided (Phase5-Initiatives)
Wiring check: the prior wiring card (output/agent_engine-wiring_2026-11-29T07-05-09.md) says resolveCouncilVote_ is "NOT WIRED". Code: runCivicInitiativeEngine_ is called at GE:734 and GE:2455; it calls resolveCouncilVote_ at CIE:546 and :796. Card line numbers are stale (card :1136 vs actual :1251; checkMayoralVeto_ card :2698 vs :2815; Phase-2 effects card :290 vs GE:673/:2394). Card says 28 tracker columns; dump has 48 (output/beats/Initiative_Tracker.jsonl). Card says no direct engine writes; CIE:866 writes the whole tracker with setValues.
| Piece | What it does | Reads | Writes | Next | Evidence |
|---|---|---|---|---|---|
| Vote trigger | Row votes when VoteCycle equals the fire cycle and Status is active or pending-vote. A proposed row dated this fire becomes pending-vote; a date behind the fire is rewritten to this fire (overdue vote held now); delayed rows retry | tracker row | row | resolver | CIE:486-512, :405-414 |
| Which body | Education rows go to the school board (4 of 7, no veto); others to the 9-seat council | row PolicyDomain | - | resolver | CIE:183-196, :89-105 |
| Council state | Faction counts and availability from Civic_Office_Ledger (Faction, Status, VotingPower); mayor tracked for veto, not a voter; hospitalized/injured/deceased/resigned/retired = unavailable; vacant counted | Civic_Office_Ledger | - | resolver | CIE:900-1042 |
| Inputs to a vote | LeadFaction (default OPP), OppositionFaction (default CRC), VoteRequirement (default 5-4, first number), Projection words, SwingVoter, SwingVoter2 + Lean, city sentiment, hood demographics | tracker row, S.cityDynamics, Neighborhood_Demographics | - | resolver | CIE:1268-1286, :1274-1275, :198-206 |
| Quorum | Fewer available seats than votes needed = DELAYED | council state | row Status delayed | next fire | CIE:1295-1316 |
| Fixed blocks | Every available lead-faction member counts YES, every available opposition member NO. No roll | council state | - | tally | CIE:1322-1357 |
| Random rolls | Named primary swing: 0.5 base by projection words (0.70 likely pass, 0.60 lean pass, 0.30 likely fail, 0.40 lean fail, 0.45 needs) + 0.1*sentiment (-0.05 if 6+ needed), plus demographics, clamp 0.15-0.85, `rng() < p`. Secondary swing by lean (0.65/0.75/0.35/0.25) + 0.05*sentiment. Unnamed IND and any third faction: 0.5 + 0.15*sentiment + demographics. Each seat counts once | rng, sentiment | tally | outcome | CIE:1386-1511, :1601-1668 |
| Demographic term | Domain-keyed bump up to +/-0.15 from senior/student/unemployment/sickness ratios of affected hoods | Neighborhood_Demographics | - | probabilities | CIE:1685-1790 |
| Outcome | PASSED if yes >= votesNeeded; Notes lists every member's vote. Seat statements/hearing/gavel are not inputs: resolveCouncilVote_ takes no statement or message argument | - | Status passed/failed, Outcome, Notes, Consequences | veto roll | CIE:1514-1569, :559-570 |
| Mayoral veto | On a council pass: base 0.10; +0.40 if mayor faction differs from LeadFaction; +0.20 if mayor approval < 40; +0.15 controversial projection; +0.10 if BudgetTotal > $50M; -0.20 same faction; -0.15 if margin >= 7; clamp 0.05-0.75; `rng()`. Veto sets override vote cycle+2. Constant publicSupport=50 never changes | mayor row, tracker | Status vetoed, MayoralAction, VetoReason, OverrideVoteCycle | override loop | CIE:2815-2955, :604-628 |
| Sign | No veto: MayoralAction signed, Stage Proposed to Funded | - | row | stage machine | CIE:629-640 |
| Override | Needs 6 yes; lead yes, opposition no, IND (unless lead/opposition) at 0.55 | council state | override-passed/failed | stage / dead | CIE:2959-3010, :668-751 |
| Fail | Status failed is terminal; engine skips failed/resolved rows afterward | - | - | - | CIE:378-381 |
| Pass or fail effects | Pass: city sentiment +0.05 and a positive hood ripple; fail: -0.05 and a negative ripple (ripple body, CIE:1974+, NOT CONFIRMED) | result | S.cityDynamics, S.initiativeRipples | Phase 2 buses | CIE:1909-1932, :644 |
| Renewal vote | Same resolver at the row's own VoteRequirement on staged RenewalVoteCycle; money credited next fire | tracker | RenewalOutcome, Notes | AIE | CIE:764-862 |
| Stage machine | Proposed to Funded on pass; Funded to Standing after a work move landed (needs LastWorkCycle >= stage change) with engine writing phase operational (build domains construction-active); Standing to Delivering by metric streak; untended or unfunded clocks stall; one work move revives a stalled row | tracker row, World_Config dials | Stage, LastStageChangeCycle, phase, StageHold | AIE, UAR | CIE:3472-3482, :3835-3900, :4085-4160, :4185-4260, :4341-4360 |
| Row creation (engine) | createInitiative_ appends a row | spec | tracker append intent | - | CIE:3226-3306 |
| Grants/visioning | Other Types resolve by other paths | row | row | - | CIE:526-529, :1821, :1880 |
C118 record: INIT-009 had LeadFaction IND, blank opposition, requirement and swing cells (tracker dump). Roll call in Notes: Tran yes, Vega yes, Crane no, Ashford no, Chen no, Carter yes, Delgado no, Rivers yes, Mobley yes = 5-4, signed C118. Hearing decisions recorded 03:01Z, after the 00:35Z fire (OC/week_state_c118.json engineFiredAt): Crane "Vote YES on roll call with Chen-Vega audit milestones intact"; Ashford "Vote YES on the INIT-009 roll call conditioned strictly on Clerk certification..."; Chen "Vote YES on the full-council roll call with Chen-Vega milestone and audit conditions...".

## H. Engine: what a row does after it is on the tracker
| Piece | What it does | Reads | Writes | Next | Evidence |
|---|---|---|---|---|---|
| Phase intensity table | 20 phases to intensity (announced 0 ... disbursement-active/dispatch-live 1.0, operational 0.9, stalled -0.5, blocked -0.7, suspended -0.6, defunded -1.0); mirror in lib | ImplementationPhase | - | effects | AIE:145-176; lib/initiativePhaseContract.js:17-38 |
| Hood effects | For every row with a phase and hoods (no Status test on this path), domain effects x intensity added to each affected hood (sentiment, retail, traffic, nightlife, publicSpaces, communityEngagement, schoolQuality); Standing/Delivering rows scaled by an untended factor | tracker | S.initiativeNeighborhoodEffects; Ripple_Ledger via recordRipple_ | applyCityDynamics fold (phase02-world-state/applyCityDynamics.js:1479-1510); phase05-citizens/applyBusinessDynamics.js:626; runCivicRoleEngine.js:224; phase03-population/updateNeighborhoodDemographics.js:711 | AIE:372-410, :565-613, :694-760, :857-860 |
| Health relief | health domain in treating phases lowers expected sick in its hoods | tracker | S.initiativeHealthRelief | updateNeighborhoodDemographics.js:240-244 | AIE:600-640, :820 |
| Treasury | General fund opens at config opening or $100M, +weekly allocation until taxes land; a newly voted program is charged once (BudgetTotal), opens underfunded if short; renewals charged | City_Treasury, tracker | City_Treasury append intents; BudgetRemaining cell intents | AIE next fire | AIE:297-330, :432-450, :470-490, :826 |
| Fund disbursement | disbursement-active Standing/Delivering funds with money left pay stressed households in their hoods; whole tranche leaves BudgetRemaining; zero = complete | tracker slice, Household_Ledger | Household_Ledger savings + grant receipt columns (direct column writes), head NetWorth, LifeHistory_Log "Relief" row, tracker cells | citizens | AIE:631, :821; HFE:1487-1600 (setValues :1597-1600) |
| Build/run spend | construction and running phases burn BudgetRemaining weekly; exhausted = complete | tracker | tracker cell intents | - | AIE:646-690 |
| Civic hiring slots | OpenTrackedSlots on linked rows publish to the career engine, which fills them and decrements the slot | tracker BizID | tracker slot cell intent | citizens hired | CIE:3756-3795; RCE:1830-1868, :2094 |
| OARI hoods | care-justice demand reads the OARI row's hoods | tracker cache | - | careJustice | phase04-events/careJusticeService.js:80-128 |
| Approval | Per seat, per owned/nearby initiative: finished +3/+1, advanced +2/+1 (ladders), failed -2/-1, silence -3/-2 with diminishing stack, sitting 0; plus a district/city level term. Sponsor owns its own row | tracker, Civic_Office_Ledger, edition coverage | Civic_Office_Ledger Approval (cell intents); S.approvalNeighborhoodEffects | next fire hood fold | UAR:725-748, :1197-1295, :1046-1056, :1084-1088 |
| Low approval | Under 40 a challenger is named; under 30 the named challenger takes the seat that cycle; nobody named = holder stays | Civic_Office_Ledger | seat, ledger, bond | council state next fire | UAR:1296-1305 |
| Civic voice sentiment | World_Config civicVoiceSentiment (accepted if stamped this or last cycle) compounds with civic media in edition coverage | World_Config | S.civicVoiceSentiment | applyEditionCoverageEffects.js:326-335 | AIE:59-104 |
| Patrol strategy | World_Config patrolStrategy sets crime displacement/clearance multipliers | World_Config | crime state | - | updateCrimeMetrics.js:815-840 |
| Mayor approval reads | Mayor approval also read by business dynamics; effect NOT CONFIRMED | Civic_Office_Ledger | - | - | applyBusinessDynamics.js:308-311, :621 |
| Entry points | Both engine entry points call Phase2-InitiativeEffects, Phase5-Initiatives, ApprovalRatings, Career, Household(Formation), then ExecuteIntents | - | - | - | GE:673, :734-735, :742-744, :767, :967; :2394, :2455-2456, :2463-2465, :2488, :2666 |

## I. Written and never read, or read and never written
Search scope for "no reader found": .claude, scripts, lib, utilities, phase*, dashboard (js and md); output/ and docs/ not searched.
| Item | Finding | Evidence |
|---|---|---|
| city-hall-ledger_c{N}.json | Written by hearing and gavel; only cityHallLedger.loadOrCreate (the same writer) reads it. No reader found | CR:1997-2050, :2390-2392; grep: only scripts/cityHallLedger.js |
| ledger `votes` array | Always []; setVote has no caller outside its test | scripts/cityHallLedger.js:95-101; OC/city-hall-ledger_c118.json votes [] |
| civic_sentiment_c{N}.json | Written on apply. No reader in code; engine comment says it can never read it; text mentions in .claude/skills/city-hall/SKILL.md (NOT OPENED) | AT:964-966; AIE:34-49 |
| chain_halt_c{N}.json | Written, no reader found | CR:4201-4204 |
| OC/staged/c{N}/ | Written by gate on block; only a Discord message points to it | GT:189-203, :401-408; CR:4240 |
| voices_c{N}.json | Byte-copy of hearing_c; read only as a fallback for it | CR:2051-2056, :2582, :4433 |
| decide_c in RUN_MANIFESTS | Listed, no writer in the chain | GT:91-94 |
| canvass moves | Stay pending forever; shown back in pack, marked "landed" in problemContinuity; no tracker or engine effect | CR:3314-3315; scripts/civicProblemContinuity.js:12 |
| answer moves | 39 pending in c114-c118, none ever marked applied; feed Mara's next directive and pack | ledger tally; CR:1237-1245 |
| LastWorkSeat | Written by fold and AT; readers: scripts/buildInvestigationsSlice.js:50 only | grep |
| Civic_Action_Ledger.jsonl | Pack brief reads it; file absent (ENOENT recorded in every pack); only the civic47 pilot tab list names it | OC/packs/COUNCIL-D2_c118.json actionReconciliationReason; scripts/dumpBeatTabs.js:98 |
| PETITION_SUPPORT_BANDS | Empty: no petition has ever been gated by count; health is the only domain with a rule | CR:3411-3413; scripts/civicPetitions.js:223-224 |
| Batch hearing path | Code present, no eligible seat, no cron | see D3a |
| Civic47 pilot modules | civicActionSession, civicDutyQueue, civic47PilotPolicy, civic47Journal, civic47OutcomeFeed: flag on no cron line | CR:68-71, :3852 |
| Hearing seat tracker text | Hearing seats must send trackerUpdates {}; C118: all 37 hearing statements {} | CR:1632-1636; hearing_c118.json |
| Gavel phase stamps on non-legacy rows | Refused by AT for Proposed or Stage-owned rows (INIT-008, INIT-009, INIT-013 in C118) | AT:205-219; logs/civic-cron.log C118 apply |
| Wiring card | Stale/incorrect in four ways (G header) | see G |

## Real C118 run, as recorded
Engine fired 00:35Z (week_state engineFiredAt). Two chain passes.
First pass (~01:25Z), launched by the hourly tick ("[tick] no chain has started for c118 - launched the chain (pid 2284375, launch 1/3)", logs/civic-cron.log:106): hearing pending council_d3, council_d5; "clerk=fail gate(det)=PASS sanity=fail-scoped applied=false pending=2"; sanity-read named INIT-006, INIT-009, INIT-012, INIT-014, INIT-015; "--apply requested but clerk verdict FAIL - NOT applying" (logs/civic-cron.log). The clerk's reasons for that first fail are not in the log; clerk_audit_c118.json on disk is the second pass.
Second pass (03:00Z): "completeness: 16 voice JSON(s) arrived", "clerk: pass", sanity-read FAIL-SCOPED INIT-012, INIT-014, INIT-015, "tracker write applied (close, via verdicts, excluded INIT-012,INIT-014,INIT-015)".
Gate record (OC/gate_c118.json): deterministicPass true, validator 0 violations, 14 initiatives touched, max 14. Blocked, quoted:
- INIT-012: "The write records the initiative as "stalled" in MilestoneNotes, but ImplementationPhase is not updated and remains "announced"..."
- INIT-014: "The write states "Council review is held", but the NextScheduledAction says "before rescheduling Council review"..."
- INIT-015: "The write introduces a "$6M authorization" figure that appears nowhere in the prior row or earlier notes..."
Hearing (OC/hearing_c118.json): 10 seats (D1-D9, Okoro), 37 statements, all trackerUpdates {}. Examples of first decisions: D1 "Support Council charter-renewal consideration only after C114 closeout is verified..."; D2 "Conduct and publish the evidence-file review without declaring a construction milestone passed..."; D6 "Vote YES on roll call with Chen-Vega audit milestones intact"; D9 "Hold INIT-015 in announced status this cycle; do not claim a Clerk-verified filing, do not treat the $6 million as authorized..."
Gavel (output/civic-voice/mayor_gavel_c118.json): 16 statements, 14 with trackerUpdates. Phase stamps: INIT-003 stalled, INIT-007 stalled, INIT-008 stalled, INIT-009 vote-scheduled, INIT-012 stalled, INIT-013 stalled, INIT-014 stalled, INIT-015 announced. Others notes only. Summary line: "...no Baylight milestone pass, and no invented Grand Lake vote or Ivy Hill filing."
Projects (OC/projects_c118.json): 5 ran (stabilization 2, oari 3, health_center 2, transit_hub 2, baylight 2 statements), all triggered by statements plus "mara-directive".
Moves folded at this close = week filed under C117 (fold_c118.json moveCycle 117; OC/moves/moves_c117.jsonl, 14 moves): work INIT-014 (mayor, failed: "write failed: row not processed", row excluded by sanity-read), work INIT-007 x3 (D1, D5, D1), work INIT-005 (D7), work INIT-002 (D5): 5 applied; answers x6 (mayor, D5, D8, D3, D4, D9) stay pending; canvass x2 (D2 Chinatown "Listen to residents about neighborhood conditions, the persistently low sentiment reading...", D8 Adams Point) stay pending; candidates []: no proposals.
Reached the tracker (log, apply block): 11 rows written. INIT-006, INIT-005, INIT-008, INIT-009, INIT-010, INIT-011, INIT-013, INIT-002, INIT-001, INIT-003, INIT-007: one appended MilestoneNotes line each ("C118: ..."), NextActionCycle 118 to 119 on the rows shown in the log, NextScheduledAction reworded on most; LastWorkCycle to 118 on INIT-005, INIT-002, INIT-007 (LastWorkSeat changed on INIT-005 to civic-office-council-d7); ImplementationPhase written only on INIT-003 ("design-phase" to "stalled"). Refused with warnings: INIT-008 stalled ("a Proposed row's phase moves only with its vote"), INIT-009 vote-scheduled ("Stage Funded rows are phased by the engine"), INIT-013 stalled. World_Config: civicVoiceSentiment=0.162, civicVoiceSentimentCycle=118 ("29 statements" over 14 initiatives). Move ledger: "5 applied / 1 failed". decisions_lane: 64 entries (arrived voices: gavel 16 + hearing 37 + projects 11).
Not written: INIT-012, INIT-014, INIT-015 (tracker LastUpdated 11/19, 11/19, 11/22 in the 11:17 dump).
Weekday after the close (moves_c118.jsonl, filed 11:45Z Monday): mayor work INIT-015 {"initiativeId":"INIT-015","requiresEvidence":["project/INIT-015"]} pending; mayor answer to CONF-118 ("The complaint display covers C116-C118 and contains five complaints plus two constructive-participation entries; it is not a representative poll...") pending; D2 answer ("The supplied board and initiative record list Commercial Stabilization for Grand Lake as funded, status passed... Please provide the authoritative Grand Lake decision record...") pending; D6 answer ("Available departmental data indicates health cases on Piedmont Avenue stand at 90 residents sick...") pending. Workers (Baylight Authority, District Attorney, EMS, ME): statements only, moves []. No rejected moves in c118 (datawake JSON movesRejected empty).
Directive (OC/directive_c118.json, week_state): done 03:17Z. D2's pack carries CONF-118: "The live Initiative Tracker records INIT-009 as passed 5-4 and signed in Cycle 118, but retains vote-scheduled language... Its roll-call notes record NO votes for Elliott Crane, Warren Ashford and Nina Chen, whose Cycle 118 statements claim YES votes."

## Things I could not confirm
1. Crontab timezone (no TZ line; Central inferred from stamps).
2. Why the first C118 clerk verdict was FAIL (overwritten; log omits).
3. Persona files .claude/agents/*/IDENTITY|LENS|RULES, and the civic-office-council-seat shared files: not opened.
4. Bodies not opened: scripts/assembleDecisions.js, initiativeTrackerSnapshot.js (what the hourly refresh writes), civicPetitions.js, civicInterventionValidation.js, maraDirective.js, maraPromises.js, maraMemory.js, civicSeat.js, civicBrief makeBrief internals, workerWake FILLS/tools, ungroundedNumbers (CR:3663).
5. Effect of mayor approval inside applyBusinessDynamics (only the read was seen).
6. Phase 9 carry-forward (previousCycleState) writers/readers beyond what the approval and effects files state.
7. Whether lib/mags.js reads clerk_audit/candidates files (grep hit, not opened); whether .claude/skills/city-hall/SKILL.md is invoked by anything (hit only).
8. Whether the two engine entry points differ in behavior (only the call lines read).
9. Civic_Office_Ledger writers other than approval (updateCivicLedgerFactions.js, runCivicRoleEngine.js, generationalWealthEngine.js, generateCivicModeEvents.js): listed from grep only.
10. output/ and docs/ were not searched for "no reader found" items.
