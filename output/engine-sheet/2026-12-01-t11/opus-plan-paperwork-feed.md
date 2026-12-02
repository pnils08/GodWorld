# What feeds a seat paperwork — Opus plan (read-only, 2026-12-01)

Saved by the lead from the planner's hand-back (the planner had no write tool); text as returned, lightly formatted. Every line cited was opened by the planner except where marked **unchecked**. Claims until checked at the build.

## Correction to the trial read

The trial read blamed the directive's Acceptance field, but the seat-template wake never shows it: block 7 hands only Address and Why (`seatWake.js:295` → `askAndWhy`, `workerWake.js:97-99`) — checked by the lead. D5's Address alone asks for "the contribution you say you are filing, with its submission or attempted-handoff record". Dropping Acceptance by itself fixes nothing; the fix is what Mara is handed.

M19 also leaves the text on the rows: block 5 (`seatWake.js:257-270`) prints every column of a district row with no Status filter, and it is not in M19's list of readers to change (§A7); M20 keeps five rows standing (001, 002, 005, 006, 010), and nothing clears their NextScheduledAction. At C118 every row's NextScheduledAction is a filing step (INIT-007 "Confirm the publishing office…", INIT-015 "…obtain a Clerk-verified filing reference").

## (a)+(b) Sources and fixes

| # | Source (file:line) | Hands / writes | Fix | Downstream, kept working |
|---|---|---|---|---|
| 1 | Mara's brief, `cron-civic-run.js:1081-1125` | the "past-due step" kind (`:1096`); Acceptance required (`:1110`, `:1054`) | drop the past-due kind; Acceptance optional (FIELDS = Address, Why) | `cron-civic-tick.test.js:967-971` asserts Acceptance required — flips; `maraM1.test.js` fixtures still parse |
| 2 | Mara's material, `:1403-1475` | tracker lines with NextScheduledAction + PAST DUE (`:1430-1434`); board clock (`:1036-1042`); Sunday trackerUpdates (`:1262`); motions filtered out of her view (`:1407`) | see (c) | `seatEvidence` / `trackerLines` read only here; pull into pure functions to test |
| 3 | Promise record, `maraPromises.js:15-24` | "changed" evidence keyed to NextScheduledAction; `resolved` not a closed status | add `resolved` (on M19's list, `:16`); "kept" evidence for a motion = a ballot cast, or Outcome; never edit `promises.jsonl` | `validateStatus` `:123-150`; every open promise at C118 is a filing promise (P-36f7…, P-d944…, P-25699…), only she closes them |
| 4 | Tracker writers: `outputContract` `:1641` (gavel `:2373`, projects `:2549`); `maraOnlyContract` `:2427`; `applyTrackerUpdates.js:239-260`; G-PREP2 re-arm `:350-353` | the chain's NextScheduledAction prose; G-PREP2 marks every touched row due again | NextScheduledAction not written to a non-motion row once M19's start dial is set (a warning, not a refusal); the contract drops the field (prompt change); G-PREP2 skips Standing rows | `cron-civic-gate.js:58` audits through `normalizeTrackerWrite` (`:56`); approval reads NextActionCycle, not the text (M19 §A4); promise "changed" falls back to NextActionCycle |
| 4b | MilestoneNotes | the engine appends and parses "(was …)" (`applyInitiativeImplementationEffects.js:577-626, :1116`; `civicInterventionValidation.js:67-72`; `householdFormationEngine.js:1505`; `civicInitiativeEngine.js:526`) | the column stays; whether the chain's prose line stops is his (F5) | renewal dry-close |
| 5 | Mint stamps, `createInitiative.js:176-178`, `civicInitiativeEngine.js:3550-3551` | "legislation-filed" | none while molds are on (the floor mint writes Notes only, `civicFloor.js:284`) | old propose path |
| 6 | Seat block 5, `seatWake.js:257-270` | every column of every district row, closed rows included | short version: the row without NextScheduledAction and MilestoneNotes; full behind `record_read` unchanged; closed rows (M19 `trackerRowClosed`) to the record only; Notes stays (roll call) | `seatWake.test.js`; inert untouched |
| 7 | Seat block 7, `seatWake.js:292-297` | Mara's Address + Why | fixed upstream (1-2) | — |
| 8 | Sunday prep packet: `runPrep` `:654-656` ("Where it stands" = MilestoneNotes via `initiativeTrackerSnapshot.js:52`; "On the calendar … due THIS cycle"); hot test `:636`; Mara section `:831-839`; Mayor's agenda `:1967-1973`; `hearingSeatPrompt` `:2117-2128` | the hearing's paperwork loop | cut "On the calendar"; "Where it stands" = the stage line (`stageState`, as `cron-work-wake.js:189`); Mara section Address/Why only; all behind M19's dial (off = byte-identical); prompt change | `buildCivicOfficeSlice` reads the cabinet's decisions (`:507-508`) |
| 9 | Old weekday pack, `buildCivicOfficeSlice.js:589-590` (pulse = NextScheduledAction), `:529-532` ("review"/"HCAI" +22), `:655`, `:831` | the old-path seats' week | while seats are on the old path: pulse from phase/stage; the text test leaves the score | `weekCarryBlock` pulse `:467` |
| 10 | Workers, `workerWake.js:228-236` (`k.initiative` every column; `k.tracker` incl. NextScheduledAction) | answers to seats through `workerAsk` | same short/full split as 6 | STAFF-MANAGER, DM-COMM, SUPT, project fills |
| 11 | Project directors: `cron-work-wake.js:189-195` ("Next on the books"); `runProjects` `:2506`, `:2547` ("You may invent … timelines") | prose back onto the rows | M17; interim drop "Next on the books" | — |
| 12 | Personas: council-seat `RULES.md:45`; D7 `IDENTITY:18,35`; D8 `:18`; D4; faction files | the old path only | M17; the seat template loads none | — |
| 13 | Not feeders (checked): `civicProblemContinuity.js` (counts; directive text for geography `:24-30`); `lastReport` (seat/1 only); the tool word "filed" (move ledger); "already-filed" (the builder's word) | — | leave | — |
| 14 | Self-carry: memory, the wall, Mara's last three directives (`:1224-1230`) | own record | keep; fades as weeks land | — |
| 15 | Reporters: `buildCivicDomainSlice.js:348-352`, `buildDeskPackets.js:268-269, 639`, `buildWorldSummary.js:1384` | the record as fact | leave; freezes once writers stop; closed rows leave through M19's predicate | — |

**Unchecked:** whether a seat/1 record's moves reach `renderWeekday` (`:1267`); other NextScheduledAction readers found by grep, not opened: `cityHallLedger`, `cascadeMayorDecisions`, `cron-civic-eval`, `newsroom-digest`, `modelFitScore`, `ingestCivicWiki`, `buildOpinionSlice`, `buildInvestigationsSlice`, `buildInitiativeCards`, `buildInitiativePackets`, `queryLedger`; whether Node can read M19's dial (M19's own claim).

## (c) What Mara asks about under motions

Sees today: Sunday and weekday statements; answers to her questions; her promises and last three directives; each office's evidence (outlier/decaying readings, complaint count, board clock); the tracker (phase / status / next step only); high readings, summary, edition. Cannot see: Ballots, Mold, Outcome, Stage, the treasury, this week's motion proposals (`:1407`).

- **A (recommended).** Hand her the floor, keep her own question kinds minus "past-due step": each motion's kind and hoods, the nine ballots, VoteCycle, Outcome, the week of its run; the standing things with running cost; the treasury line; each seat's floor record (motions brought, ballots cast, no-calls). Acceptance optional; no line tells her what to ask. The record then supports: a seat's ballot against its own district's reading; a district decaying with nothing brought; what a standing thing costs against its neighborhood; a promise to bring a motion.
- **B.** A, addressed only to the Mayor and the program directors.
- **C.** Acceptance optional and nothing else (cheapest; the trial shows not enough).
- **D.** Pause her council blocks until the M17 seats are live.

Her voice and character file stay unless he says otherwise (F4).

## (d) Sequencing

1. Code only, no live effect: rows 6 (and 10). Inert while `SEAT_LIVE` is empty. Land before D5 goes live.
2. Mara's form and material (1-3): a prompt change, his word; one paid `--directive --dry-commit` on C118 read against `mara_directive_c118_AUTO.txt`; before the first seat goes live — before the C119 directive (Sun 12-06) for a clean C120 week.
3. Writer and prep cuts (4, 8, 9) behind `civicLegacyCloseStartCycle`, on with M19's start; readers skip NextScheduledAction on Standing rows.
4. One seat at a time: a template seat still speaks Sunday from the old packet and persona; its Sunday words reach Mara through `renderSunday` — step 3's prep cut on before then.
5. Project voices and personas (11-12): M17.

## (e) Tests

`filterDirectiveBlocks` accepts a block with no Acceptance, still rejects on the Why Cycle check; no past-due line in the brief; pure `directiveTrackerLines` / `seatEvidence` (no NextScheduledAction, no PAST DUE; a motion prints kind, hoods, nine ballots, Outcome; proposals listed); `maraPromises` (`resolved` → dropped; a ballot as kept); `seatWake.test.js` (block 5 short without the two columns, full with all; closed row to record only; inert 8/8); `normalizeTrackerWrite` (dial on: not written, one warning, Standing not re-armed; dial off: suite unchanged); `runPrep` golden on C118 (off byte-identical; on: no "On the calendar", Mara section Address/Why); `workerWake.test.js` split. Proof (paid, his unlock): D5 trial 2 on the re-run directive; scan the statement for audit / filing / clerk / submission / publish / format / receipt — a reading, never a gate.

## (f) The builder's calls

- F1 Acceptance: optional (rec.), removed, or program directors only.
- F2 Drop the "past-due step" question kind (rec. yes).
- F3 What Mara is handed under motions: A (rec.), B, C, D.
- F4 Mara's character file ("process-oriented"): leave (rec.) or rewrite.
- F5 Stop the chain writing NextScheduledAction prose from M19's start (rec.); also its MilestoneNotes prose?
- F6 Standing rows' old NextScheduledAction: readers ignore it (rec.) or the engine clears it at stand-up behind a dial.
- F7 The seat wake hides the chain's prose columns from its short version, full behind `record_read` (rec. yes).
- F8 Prep "On the calendar" cut and the Mara section narrowed to Address/Why, under M19's dial (rec. yes).
- F9 Open filing promises: Mara closes them herself, handed "its row closed at C_" (rec.).
- F10 Project directors' "Next on the books" and "invent … timelines": interim cut, or wait for M17 (rec. wait).
