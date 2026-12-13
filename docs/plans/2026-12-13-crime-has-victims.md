---
title: Crime Has Victims Plan
created: 2026-12-13
updated: 2026-12-13
type: plan
tags: [engine, crime, citizens, draft]
sources:
  - output/research-build/2026-12-13-e398-ground-truth.md (G1–G66; Opus agent, load-bearing rows re-read by rb)
  - docs/plans/2026-12-10-crime-readers-know-the-data-set.md (G15, G16, Q1 — where the row came from)
  - docs/research/2026-12-09-grok-crime-system.md §Builder ruling (2026-12-10)
  - phase04-events/chaosCarsEngine.js:987-1035 (the named police-call pass — the shape a victim draw copies)
  - phase03-population/updateCrimeMetrics.js (engine.400 kinds, branch e400)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — row engine.398"
  - "[[2026-12-12-crime-record-true-up]] — engine.400, the kinds this row reads"
---

# Crime Has Victims Plan

**Builder's words (2026-12-10):** "as crime numbers rise the threat of crime effecting tier 1-4 increases" · on the open question, threat = the police calls or a victim path: **"Add a victim path"**.

**Goal:** a followed citizen can be the victim of one of the week's crimes in their own neighborhood — more often where and when there is more crime — and it lands on their life by the crime's kind.

**Rows:** engine.398 · **Owner:** research-build · **Base:** main (engine.400 is on PROD, stage 138).

## Ground truth (rb re-read the load-bearing rows; full map in the ground-truth file)

| # | Fact | Source |
|---|---|---|
| V1 | No path makes a followed citizen the victim of a counted crime. The police car's "helped by police" (0.25 of named calls) is tagged Recovering (composure +2); none of its five live lines names a crime. `role: 'victim'` has no reader. Mail theft is a victim line but crime-blind (~0.09 a week) | GT G9–G13, G21–G26; citizenDialMap.js:150 |
| V2 | The named police-call pass: per hood, Binomial(the week's incidents, trackedShare × careJusticeExposureDial); dial live = 1; the person picked uniformly from the hood's followed residents (deceased / inactive / traded / pending / detained excluded) | chaosCarsEngine.js:987-1033; careJusticeService.js:158-187 |
| V3 | The same draw for victims, C119: **0.364 a week citywide** (property 0.131, violent 0.084, disorder 0.149) — about 19 a year; equal to the engine's own logged expectation for named police calls that week (`expected=0.3640886624713781`). Observed named calls C110–C119: 4 against 4.64 expected | GT G55–G59; execution_log_c119.txt:132 |
| V4 | Per followed person the weekly chance is the hood's incidents ÷ its share of the city: Uptown 1 in ~1,960 weeks, Eastlake 1 in ~4,230. More crime in a hood → proportionally more victims there | GT G58 |
| V5 | Building blocks exist: money out of NetWorth (`cityChargeNetWorth_`: savings, else NetWorth 0 and DebtLevel +1); an injury to the hospital (receipt intakeType injury, Status injured); dial tags (Setback −5, Friction −2, Care-Visit −2…); story hooks / ripples; line pools on the Event_Content_Ledger | GT G41–G53 |
| V6 | An injured admission can, rarely, go injured → hospitalized (0.05) → critical → deceased (0.40–0.60) through the health lifecycle | generationalEventsEngine.js:106-125 |
| V7 | With engine.400 each hood's week carries whole kind counts (`S.crimeMetrics.byNeighborhood[h].kinds`) and a clearance rate | updateCrimeMetrics.js [e400] |
| V8 | A new draw on the shared dice shifts every later draw; conduct's clearance uses its own seeded stream (`ctx.rngFor(salt)`), care visits sit last in Phase 5 | GT G64 |

## Design (engineering calls; the owner's calls are under Open questions)

1. **One victim pass, after the week is whole.** In Phase 5 after conduct (a followed citizen's own crime is in the count) and **immediately before Phase5-CareVisits** (so a violent victim's clinic visit is counted, Design 6), in both entry points. Per hood and per kind: Binomial(that kind's incidents this week — `S.crimeMetrics.byNeighborhood[h].kinds[k]`, trackedShare × careJusticeExposureDial) on its own seeded stream (`ctx.rngFor('crime-victim:C<cycle>:<hood>:<kind>')`); the resident pick and the line pick (`eclUrnPick_` takes the rng it is handed — runCivicRoleEngine.js:263, :283) use the same stream. No draw from `ctx.rng`: a week with no victim is the week it was. A week with a victim changes what later passes react to — the visit pass skips a walk-in pick that lands on someone already seen (careVisitEngine.js:159), the contract seeds pick from the week's citizen events (buildContractSeeds.js:330-340, :437) — the world answering a real event, not the pass's dice (agy F2).
2. **Who can be a victim** — the police car's eligibility (careJusticeResidentIndex_: not deceased / inactive / traded / pending / detained), and also: not in a health state (`CARE_VISIT_CARE_STATES`; someone in hospital is not on the station stairs), age 18 or over (the approved lines are adult lines — a bank, a car, a shed; the police car's ticket and arrest gate minors the same way), not the citizen who committed a crime this week (`S.conductEvents` gains `popId` — today it carries only the name, agy F3), not someone already a victim this Cycle (one victim event a person a week, across kinds). Unknown BirthYear is eligible, as the police car treats it (chaosCarsEngine.js:106-107). A draw that lands on no eligible resident in the hood is dropped and logged.
3. **Lines fit the person — on the line, in the ECL (owner 2026-12-13: "ECL may be better for it?").** The three lines that assume a job carry ECL Conditions on their rows, the way the library already aims lines (7 rows use `lifestate=working`): property 1 ("came out of work") and violent 4 ("closing up work") `lifestate=working`; disorder 5 ("waited inside with coworkers") `employerclass=biz|untracked` (a workplace with coworkers, R1). The pass checks a row's Conditions with the library's own checker: `evalContentConditions_` is lifted out of `generateCitizensEvents.js` (where it is a nested function, :1729) into a shared utility both call, unchanged — the generator draws exactly as before. The pass builds the citizen's scopes for the terms its rows use (lifestate and age through `deriveLifeState_`, employerclass through `employerClassOf_`, clock); a missing value fails a term (the checker's rule: missing data narrows). `eclPoolLines_` skips conditioned rows and `eclUrnPick_` fetches its pool internally with no filter (runCivicRoleEngine.js:243, :263-294; agy F4), so the pass keeps its own per-Cycle urn per pool (`S.crimeVictimDraws`, no repeat until the urn empties, weights as tickets — the eclUrnPick_ rule) over the rows whose Conditions the citizen meets, drawn on the pass's stream; a citizen no row fits draws nothing from that pool and the victim is skipped and logged.
4. **A victim adds nothing to the counts** — the crime is already one of the week's incidents.
5. **What each kind writes (Q2):**
   - property: the life line, tag `Setback`; the money at the ticket scale (`cityFine_(Income, 'ticket')`) out through `cityChargeNetWorth_` and the approved money line (`replacing what was taken cost $N` / `… — borrowed to cover it`). No money and no money line when the amount is 0 (no income), the citizen runs on the GAME clock (the ticket's own rule), or `cityChargeNetWorth_` returns null (unreadable NetWorth; a blank NetWorth stays blank) — chaosCarsEngine.js:533-534's guard. No treasury row.
   - violent: the life line, a new DIAL_MAP key `Crime-Hurt` = composure −6, outabout −1 (the ladder's step above Setback, the same size as a hospital stay without the stay's name); a SAFETY story hook `CITIZEN_CRIME_VICTIM` (severity 5); no Status, no receipt, no Hospital_Ledger row.
   - disorder: the life line, tag `Friction`; nothing else.
   Every victim also gets one LifeHistory_Log row, EventTag `<tag>|crime_victim|<kind>` (the provenance form the chaos rows use).
6. **The clinic visit is counted.** Every violent line names a clinic, urgent care, a nurse or medics; the violent victim is pushed to `S.careVisitSources` (source `crime-victim`), the door the ambulance's small calls use, so the visit pass counts them among the week's treated-and-sent-home visits and writes no second line. The visit pass today writes `source: 'ambulance'` and counts every source as an ambulance call (careVisitEngine.js:104-117, :201; agy F5): it keeps the entry's own source and reports each source's count.
7. **Tags.** `Crime-Hurt` registered per the Care-Visit recipe (DIAL_MAP, compressLifeHistory, the readers that list tags, TAG_REGISTRY). Setback and Friction are existing keys. The citizen card (`world-view/build.js` `kindOf`) classes a row by its tag; an unlisted tag falls to an ordinary line (:52; agy F6) — a `|crime_victim|` row is a hard line: violent with the hospital-adjacent rank (−5, as a small ambulance call), property and disorder at Friction's (3).
8. **The lines** load to the Event_Content_Ledger as three pools `crime.victim.property / violent / disorder` (the approved 24, word for word, the three work lines with their Conditions), tagged `source:crimeVictim` — a new entry in `CONTENT_LEDGER_SOURCE_WHITELIST` (loadEventContentLedger.js:47-76; a row with an unlisted source is dropped at load, :336) and its branch in `primaryFromTags` (generateCitizensEvents.js:1344-1350). The general generator skips `crime.victim.` pools as it skips `careVisit.` (generateCitizensEvents.js:4425; agy F1) — else Phase5-CitizenEvents, which runs before the pass, hands the lines out as ordinary days. Loader: a pool module beside casinoEclPool.js, applied with `undockedEclPoolApply.js --pool crimeVictim` after PROD carries the source. A kind with no pool draws no victim (care-visit precedent).

## Open questions (one at a time, a picture each)

- ~~Q1~~ **Ruled 2026-12-13: "Looks right"** — the named police-call size (V3): per hood and kind, Binomial(incidents, trackedShare × careJusticeExposureDial); C119 ≈ 0.36 a week citywide, ~19 a year (property ~7, violent ~4, disorder ~8).
- ~~Q2~~ **Ruled 2026-12-13: "Approved"** as shown —
  - property: something stolen; money out at the ticket scale (`cityFine_(Income, 'ticket')` = min(Income × fineRateTicket, fineCapTicket); followed incomes p10 $58k / median $94.5k / p90 $166k → $290 / $473 / $500) via `cityChargeNetWorth_` (savings, else borrowed); tag Setback (composure −5, the ticket's); no hook. No treasury row (a thief is not the city).
  - violent: hurt, treated and sent home the same week — **no hospital stay, no Status change** (so no lifecycle death path, V6); a bigger composure knock (a new DIAL_MAP key, Design 4); a SAFETY story hook.
  - disorder: a rough night on the block; tag Friction (composure −2, the warning's); no money, no hook.
- ~~Q3~~ **Ruled 2026-12-13: "Approve"** — the 24 lines below word for word (agy draft `output/antigravity/2026-12-13-draft-e398-victim-lines.md`), and the money line `[Money] replacing what was taken cost $N` / `… — borrowed to cover it`. rb's flag shown with them: violent 2, 5, 6, 8 go past "a cut lip at most" (hip, ribs, ankle brace, jaw), all home the same day.

## The approved lines (2026-12-13, word for word)

#### crime.victim.property

| # | Text |
|---|---|
| 1 | came out of work to a cut lock on the rack and walked home carrying their bike helmet |
| 2 | had their phone lifted near the train doors and borrowed a clerk's line at the station to call home |
| 3 | watched a neighbor's porch recording of their package being taken and locked the side gate twice before bed |
| 4 | came back to a broken car window and an empty trunk, then called a glass shop from the curb |
| 5 | turned back to their patio table to find their coat stolen and shivered all the way through the ride home |
| 6 | had a satchel snatched off their shoulder near the crosswalk and stood under a streetlight giving an officer the details |
| 7 | found the shed door open and their lawn gear gone, then spent the afternoon fitting a heavier bolt |
| 8 | felt a tug at their coat on the bus stairs and called their bank from the stop to freeze their cards |

#### crime.victim.violent

| # | Text |
|---|---|
| 1 | got shoved against a storefront in a scuffle and spent the evening icing a sore wrist after a clinic check |
| 2 | got knocked down on the station stairs in a confrontation and rested a bruised hip at home after urgent care |
| 3 | took a stray elbow outside a late show, had a cut lip checked, and still felt shaken at breakfast |
| 4 | got pushed into a supply counter closing up work and took an ice pack home after the nurse cleared them |
| 5 | took a hard shove near their front gate, got their bruised ribs checked at a clinic, and went straight home |
| 6 | twisted an ankle pulling back from a lunge at the corner and came home from urgent care in a brace |
| 7 | got slammed against a bus rail in an altercation, had a sore shoulder wrapped, and asked a friend for a ride |
| 8 | stumbled against a parked fender in a late-night tussle, had medics check a bruised jaw, and went home shaken |

#### crime.victim.disorder

| # | Text |
|---|---|
| 1 | stood inside behind the chain while someone shouted on the landing and waited an hour after it cleared to sleep |
| 2 | listened to a loud fight break out below their window and made tea long after the voices finally moved on |
| 3 | heard glass shatter two doors down at midnight and stepped out at dawn to sweep stray shards off the sidewalk |
| 4 | sat up while a restless crowd lingered on the corner for hours and only closed the blinds once the street emptied |
| 5 | locked the work door early when a shouting match hit the curb and waited inside with coworkers until it cleared |
| 6 | crossed to the far side of the bus shelter when a rowdy group blocked the bench and caught the next ride |
| 7 | waited inside the cafe while a loud argument flared on the sidewalk and walked home by a quieter street |
| 8 | heard someone pound on the lobby door before dawn and sat at the kitchen table with the radio low until light |

#### money line

`[Money] replacing what was taken cost $N` · `[Money] replacing what was taken cost $N — borrowed to cover it`

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Ground truth | rb | done 2026-12-13 — Opus agent map, load-bearing rows re-read |
| 2 | Q1, Q2 with the owner | rb · owner | done 2026-12-13 — Q1 "Looks right", Q2 "Approved" |
| 3 | Lines: agy drafts, owner approves word for word | rb · agy · owner | done 2026-12-13 — 24 lines + money line approved |
| 4 | agy plan review, fold | rb · agy | done 2026-12-13 — HOLD, six findings held and folded |
| 5 | Build on a branch from main (after engine.400 is live); node suites; agy diff review | rb | done 2026-12-13 — Opus build on e398, rb review (readers: Lives, wake, safety desk added), agy SHIP |
| 6 | Sandbox: base vs candidate — the rest of the week identical (own stream); a planted arm with the dial raised on the bench so victims of each kind appear | rb | done 2026-12-13 — PASS ×3; b = a; c: 14 victims, every check held (the one FAIL was the readout's own NetWorth check, which ignored the week's other money; both property victims verified by hand) |
| 7 | PROD; read the next live Cycles | rb | LIVE stage 140 @275 (03:41) + 24 lines on the live ECL; read C120 |

## Acceptance

1. With the pass on and no victim drawn, every tab is identical to base on the bench; the generator draws none of the 24 lines.
2. A bench arm with the exposure dial raised shows victims of each kind, each in their own hood, never the week's offender, each with its line, tag and consequence.
3. Over the week's hoods, victims track incidents × trackedShare (node, many Cycles).

## Pre-mortem

1. **Hardship made common.** Guard: the rate is the police-call rate (~19 a year among 1,084 people); the consequence is the owner's call (Q2).
2. **A death from a crime nobody chose.** The injury path carries the health lifecycle's rare death (V6). Shown to the owner in Q2.
3. **The police calls double up.** A citizen can be helped by police and be a victim in one week; both are independent draws, each rare.

## Reviews reconciled

| Review | Lane | File | Result |
|---|---|---|---|
| agy diff review | agy | `output/antigravity/2026-12-13-review-e398-diff.md` | SHIP — no blocking finding; notes: scopes cover only the terms the 24 rows use (fails closed); the safety desk did not list victims → added (`f6c178f71`) |
| agy plan review | agy | `output/antigravity/2026-12-13-review-e398-plan.md` | HOLD — F1–F6 opened at the line, all held, folded (Design 1, 2, 3, 5, 6, 7, 8, Acceptance 1): generator skip + source whitelist; "nothing moves" true only with no victim; conductEvents gain popId; own urn over conditioned rows (F4's regex finding superseded by ECL Conditions); visit pass keeps the source; the card classes crime_victim rows. Non-blocking folded: null money guard, one victim a person a week, unknown age eligible |

## Changelog

- 2026-12-13 (research-build) — Drafted from the Opus ground-truth map (G1–G66) while the engine.400 bench ran; Q1 to the owner.
- 2026-12-13 (research-build) — Q1 ruled ("Looks right"); Q2 shown.
- 2026-12-13 (research-build) — Q2 ruled ("Approved": property at the ticket scale, violent treated and sent home with no hospital stay, disorder a rough night). Lines to agy.
- 2026-12-13 (research-build) — Q3 ruled: the 24 lines and the money line approved word for word. engine.400 live (stage 138); base is main.
- 2026-12-13 (research-build) — Advisor folded before the external review: eligibility (adult, not in care, not this week's offender), work-fitting lines, no $0 money line and no GAME-clock money, the violent victim's clinic visit counted through S.careVisitSources, the line pick on the pass's own stream, Crime-Hurt sized from the ladder.
- 2026-12-13 (research-build) — Owner: "ECL may be better for it?" — line fit moved from code marks to ECL Conditions on the rows; the library's condition checker lifted to a shared utility. Who / when / money / the clinic count stay in the pass (the ECL generator draws at its own rate and moves no money).
- 2026-12-13 (research-build) — agy plan review HOLD folded (F1–F6 and three edges). Build next on branch e398.
- 2026-12-13 (research-build) — agy diff SHIP; bench PASS ×3; PROD stage 140 @275; main ff `d6d972f0d`; 24 lines on the live ECL. Read C120.
