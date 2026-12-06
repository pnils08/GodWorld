# engine.323 triage — C113 duet handoff, engine side (read-only, 2026-12-06)

Row: `docs/engine/ROLLOUT_PLAN.md:153`. Pointer: `docs/plans/2026-10-29-claude-duet-c113-handoff-verified.md` T1-T5 (the row names no other items). Newest evidence read: `output/execution_log_c118.txt`, `c115-c117` logs, `output/production_log_run_cycle_c118_gaps.md` (no entry on these five), `output/simulation_ledger_snapshot.jsonl` (dumped after C118), `output/world_summary_c118.md`. Line numbers below are today's; the plan's T1/T4 line numbers have drifted.

## Verdict table

| Item | Verdict |
|---|---|
| T1 stale sentimentBoost comment + log label | STILL TRUE AND A CODE BUG (comment and label only, no behaviour) |
| T2 13 future-stamped watermarks | ALREADY FIXED (data repair on live, engine.349 `16ff76f21`; the 2 lines traced and aged out, `df70d96c9`) |
| T3 hospital admits 0 vs census 35 | STILL TRUE BUT BY DESIGN (two counts of different things; engine.254 R2-5 ruling) |
| T4 crime spikes compacted twice | STILL TRUE, harmless duplicate: a code nit, not intended by the F1 comment |
| T5 Urban-garden pay rule | STILL TRUE BUT BY DESIGN in code; the mapping of a title to a wage is NEEDS THE OWNER |

---

## T1 — sentimentBoost comment and log label

**Still true.** `phase02-world-state/applyInitiativeImplementationEffects.js`:
- Stale comment `:1068-1070`: "sentimentBoost now reaches finalCity.sentiment via the applyCityDynamics T3e fold." Same file says the opposite at the header `:7-9` ("diagnostic only since engine.214 ... applyCityDynamics_ no longer adds it") and at `:899-903`. `phase02-world-state/applyCityDynamics.js:30-33` and `:1803-1810` ("INITIATIVE IMPLEMENTATION SENTIMENT — RETIRED HERE (engine.214 D10)") confirm it is not applied.
- Log label `:1076-1079`: `'applyInitiativeImplementationEffects_ v1.0: N initiatives → sentiment ' + totalSentiment.toFixed(4)`. C118 log line 79: "10 initiatives → sentiment 0.0858"; C117 0.1108; C116 0.1130; C115 0.1168; C113 0.1155. Every Cycle prints a number as if it moved sentiment.
- Readers of `S.initiativeImplementationEffects.sentimentBoost`: none. `grep -rn sentimentBoost phase* utilities scripts lib dashboard` (non-test) hits only comments plus `applyEditionCoverageEffects.js:370` (its own field) and `applyCityDynamics.js:1818` (`S.editionSentimentBoost`, a different one).
- Git: `git log -- applyInitiativeImplementationEffects.js` top commits are civic.51 M16-M20; none touched `:1068-1077`. The comment is blamed to `df986b0d2a` (2026-07-11); the log line to `cd26f65de3`. Not fixed by any later commit.

**What is lost:** nothing in the world. A builder or engine reviewer reading the log or the comment is told the city sentiment moved by about +0.11 from initiatives when it did not (that is how the duet raised it). Misleading to the next engine edit.

**Smallest fix:** rewrite the comment at `:1068-1070` to "sentimentBoost is a diagnostic only (engine.214); the hood bus is the city path", and change the log text at `:1077` to `'sentiment (diagnostic, not applied) '`. Substrate file, so sandbox proof per TERMINAL.md; no behaviour change.

## T2 — 13 future-stamped watermarks

**Already fixed.**
- Guard: `utilities/compressLifeHistory.js:703-713` (engine.197): a line stamped after the current Cycle is counted, not folded, and does not move the watermark; a watermark already past the Cycle is counted at `:708`. Log text `:961`, printed only when a count is non-zero.
- Series: C112 "13 lines / 13 watermarks", C113 "6 / 13", C114 "2 / 13", C115 "2 / 13", C116 "2 / 13", **C117 "2 lines / 0 watermarks"**, **C118: no FUTURE-STAMPED clause** (log line 261; clause absent = both zero).
- The 13 watermarks (POP-01029..01041) were set to 133 by the July engine57 spouse backfill (`scripts/migrations/engine57_spouse_backfill.js`, Y3C29 typed at `CYCLE = 101`; fixed `113e78aab`). Repaired on the builder's go inside the engine.349 live deploy, commit `16ff76f21` ("the 13 stuck watermarks (POP-01029-01041) set from 133 to 107 ... only the mark changed, backup kept, 13 of 13 read back"). This is the "separate reviewed data correction" `:705-707` said it would need.
- The 2 lines: traced in `output/production_log_run_cycle_c117_gaps.md:283-285` (G-EC47, commit `df70d96c9`): POP-01030 / POP-01035 `Y3C29 — married to ...`, left by the ordinary 20-line trim at C117; marriages intact; closed.
- Today's data: `simulation_ledger_snapshot.jsonl` (post-C118): highest DialState `folded` is 118 (1049 of 1084 rows at 118, none above); highest LifeHistory stamp is Y3C14, which is the current Cycle (3446 lines at Y3C14, none later).

No residual. The only open thing in the family is the stamp-mapping assumption (Y3C14 = C118) which matches G-EC47's "0 stamps past Y3C13" at C117.

## T3 — hospital "admits 0" vs census "35 admissions"

**By design: two different counts.**
- `phase10-persistence/buildCyclePacket.js:861` `persistHospitalLedger_` counts only named, tracked citizens: `admits++` at `:983` for a new Hospital_Ledger row from a Phase-4 hospital event; `open` is rows with no discharge. Its log line (`:1094`) does not say "tracked". C118 log line 274: "open 0 | admits 0 | ...". Ledger today: 1049 active, 35 retired, 0 citizens in any state of `HOSPITAL_OPEN_STATES` (`:819`), so tracked admits and open are truly 0 (the same on every Cycle C112-C118).
- The census line is the city-scale model: `scripts/buildWorldSummary.js:222-244` reads the Care_Justice_Census city row; `output/world_summary_c118.md:10`: "Hospital 34 admissions, 68 in care at the close (0 tracked), 68 beds occupied". `(0 tracked)` is exactly the tracked half. `utilities/careJusticeAccounting.js:18,111,186` carry TotalIntakes = TrackedIntakes + OtherResidentIntakes.
- Stated intent: `docs/plans/2026-09-21-care-and-justice-system.md:241` ("Tracked citizens ... Other residents are numbers only: no POPID, no name"), `:1046` R2-5 "Scales (builder ruling 2026-09-30)": Tracked* columns are tracked scale, OtherResident* the hood layer's modelled numbers, totals bookkeeping sums never read against a capacity. `buildWorldSummary.js:222-230` documents the same (engine.298).
- engine.364 (`ec37df331`, LIVE stage 77) changed the model side only (carried remainder, StatusNow `discharged`/`deceased`, readers key on DischargeCycle). It did not change the tracked writer, and the ROLLOUT row `engine.364` itself expects "demand 34 vs admits 0" at the C119 read. So the duet's "or the ledger writer missing admits" is not so: no tracked citizen is in care.

Only soft point (not a bug): the log label at `buildCyclePacket.js:1094` says "admits" without "tracked", which invites the duet's confusion. Optional one-word label change.

## T4 — compactCrimeSpikes_ ran twice

**Still true, harmless.**
- Call 1: `phase09-digest/finalizeCycleState.js:58` `var crimeCarry = compactCrimeSpikes_(S.crimeMetrics);` feeds `crimeSpikes: crimeCarry` (`:162`) and the wave carry. The engine.301 F1 comment at `:56-57` says "one compaction feeds both crime carries" (crimeSpikes and crimeWaveHoods), so it covers those two only.
- Call 2: `:754` inside `compactActivityObservations_(S)` (called at `:620`): `var crime = S.crimeSpikes || S.crimeEvents || (S.crimeMetrics && ... compactCrimeSpikes_(S.crimeMetrics) : [])`. Nothing sets `S.crimeSpikes` or `S.crimeEvents` (`grep "S.crimeSpikes ="` in phase* utilities lib: 0), so the fallback runs every Cycle. Git blame: `:754` is `8ea1624be3` (2026-09-15), before the F1 comment (`e3266c443f`, 2026-10-25), which never revisited it.
- Evidence it is still doubling: C114 lines 257-258 and 277-278, C116 270 / 291 (two "carrying" lines each); C112, C113 the same. C115, C117, C118 print none (the log prints only when spikes exist).
- Result is identical (pure function over the same input), only `crime` count in the PREV_ACTIVITY_OBS entry is used (`:755-760`, `.length`).

**What is lost:** nothing for citizens or readers; a doubled log line, and a second place that must agree with the first if `compactCrimeSpikes_` ever changes (the F1 intent).
**Smallest fix:** in `savePreviousCycleState_` pass `crimeCarry` into `compactActivityObservations_` (or set `S.crimeSpikes = crimeCarry` before `:620`) so `:754` stops recomputing. Not the F1 comment's intent either way; call it a nit, may close without a fix.

## T5 — "Urban garden worker" has no pay rule

**By design in code; the unplaced title is recurring, and what it should pay is the owner's.**
- Code: `phase05-citizens/checkForPromotions.js:376-398`: `jobReferencePay_` first; if it returns null, `lookupIncome_` (`utilities/citizenDerivation.js:148`, flat `FALLBACK_INCOME_ 60000` at `:81`), and the miss is logged at `:396` ("no pay rule places ..."). The comment at `:379-381` states it: "A stage that earns nothing here ... or a title no field places keeps lookupIncome_; the miss is named in the log and shows on the ledger as an arrival at exactly the fallback with an unplaced title — map the title to fix it."
- `jobReferencePay_` (`phase05-citizens/generationalWealthEngine.js:967`) places a title by exact catalog role, then `roleFieldOf_` (`educationCareerEngine.js:978`), then `roleSectorCategory_` regex hints (`generationalWealthEngine.js:870-885`), then SkillTags. "garden", "mentor" and "tester" match no hint and are not in the catalog (grep of those three files: 0).
- Intent record: `docs/plans/2026-08-10-economy-native-rebuild.md:134`: es deliberately did "no Tier/sector band when a job has no field — no Tier-only pay band exists, so that would be a new pay rule, not a fallback; such titles (QA tester, Youth mentor) keep 60000 until the title is mapped" and no Engine_Error; `:172-176` status repeats it; ROLLOUT_ARCHIVE `:1269` "as designed". The C113 engine review (`output/engine_review_c113.md:41`) calls it designed.
- Still firing: C113 "Urban garden worker" POP-01220; C115 "Youth mentor" POP-01233 (log 155); C117 "QA tester" POP-01252 (log 163). Snapshot: all three at Income 60000, mid-career, no employer. C118 log: none. The title pool that feeds it includes the title: `phase05-citizens/generateGenericCitizens.js:86`.
- Hence: the code does what it says; the duet's "gap" is the open map. What a title pays is a sim judgment (a wage band), not a code decision.

**Owner question (one sentence, two options):** For job titles no pay field places (Urban garden worker, Youth mentor, QA tester so far), should each be mapped into an existing field's pay band so the arrival is paid by the job and its years, or should they stay at the flat 60,000 until you name a band for each?

## Owner questions (verbatim)

1. T5: For job titles no pay field places (Urban garden worker, Youth mentor, QA tester so far), should each be mapped into an existing field's pay band so the arrival is paid by the job and its years, or should they stay at the flat 60,000 until you name a band for each?

No other item needs the owner. T1 and T4 are code edits (T1 worth doing, T4 optional); T2 and T3 close with no change.

## Builder ruling (2026-12-06)

T5, unplaced job titles (flat 60,000): "Map them" — each into an existing field's pay band; the proposed band per title goes to the builder before any change.
