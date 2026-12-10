---
title: Relationship Bonds Fix and Deepen Plan
created: 2026-12-10
updated: 2026-12-10
type: plan
tags: [engine, draft]
sources:
  - docs/for-claude-review/2026-12-10-agy-relationship-bonds-system-review.md (agy, HOLD; every claim checked at the line below)
  - phase05-citizens/bondEngine.js, bondPersistence.js, runRelationshipEngine.js
  - utilities/compressLifeHistory.js (nudgeBondIntensity_), lib/wakePerception.js (BOND_PHRASE, loadBonds)
  - scripts/buildCitizenBondGraph.js, scripts/mintCanonBonds.js
  - phase01-config/engine94SheetContract.js:859-880 (the bond dials)
  - output/beats/Relationship_Bonds.jsonl (C119, 848 rows)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.397"
  - "[[2026-11-21-a-moment-has-a-place]] — engine.356: shared moments, the bond dials, builder 11-24 'Marriage at 10 weeks is good'"
  - "engine.344 (research-build): the two bare-name rows and the two `ended` rows — not built here"
---

# Relationship Bonds Fix and Deepen Plan

**Builder's words (2026-12-10):** "world-view assign to es, and es will do agy relationship bond review and build" (relayed in rb's note; confirmed in session: picked "Relationship bonds").
On courtship length, asked whether a new romance should start at the dating level (about ten weeks to marriage): "10 cycles  is a bit long for and 1 cycle is acceptable but maybe shouldn’t be the norm ?"
Earlier (2026-11-24, engine.356): "Marriage at 10 weeks is good".

**Goal:** the bond system does what its own rules say — a romance has a courtship, an off-record courtship can mature, a wake's word about a person moves the bond the right way, a cron is told truly who each person is to it, a feud can end — and the deeper work (breakups, dials in who matches, bond lines on the line library) is cut into tasks that each wait on a ruling.

**Rows:** engine.397 · **Owner:** engine-sheet

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Check every agy claim at the line | es | done — §Reviews reconciled |
| 2 | Courtship: a friendship that turns romantic gets a courtship of the ruled length (dial on World_Config), `bondEngine.js:2493-2531`. Waits on J1 | es | not started |
| 3 | Off-record courtship no longer fades for the partner's absence (`bondEngine.js` fade block ~:984; the `GC:` partner is never in the active pool) | es | not started |
| 4 | Wake-to-bond nudge (`compressLifeHistory.js:455-478`): active bonds only; no `lastUpdate` stamp on a ±0.25 nudge; sign on a feud per J2 | es | not started |
| 5 | Wake wording (`lib/wakePerception.js:376-431`): a phrase for every bond type; dating is not "partner in life"; the three shown are not only the three strongest. Wording waits on J4. Node only, no engine push | es | not started |
| 6 | A feud can end (`resolveRivalry_` has no caller; `pendingConfrontations` has no reader). Waits on J3 | es | not started |
| 7 | Dead reads: `allianceBenefits` is computed after its one reader (`godWorldEngine2.js:736` vs `:770`); arcs carried from earlier Cycles are not loaded until Phase 8. Decide per item: move, read last Cycle's, or remove | es | not started |
| 8 | Small drift: bond graph serves `dormant` as live (`buildCitizenBondGraph.js:8-22`); `mintCanonBonds.js:87` still refuses `retired`, `:70` retype list short; `generateBondSummary_` omits family; `diagnoseBondEngine` reads the wrong column and an undeclared name; Reflection_Intake row 1 has 8 headers for 11 written columns | es | not started |
| 9 | Bench Tasks 2–4, 6–7 on SANDBOX, live-synced, PROD vs candidate; PROD. After Sun 2026-12-13 (engine.369 Task 3, engine.390 and engine.393 are queued on the sandbox first) | es | not started |
| 10 | Deeper, each its own cut and ruling: breakups; a strained marriage counts toward divorce, a bitter split leaves a tension; the six unused dials in who meets, clicks, clashes, mentors; `bond.*` pools on Event_Content_Ledger (lines: grok drafts, agy checks, builder approves word for word); city-view tie words | es | held — rulings first |

## Open builder calls

| # | Call | Evidence |
|---|---|---|
| J1 | How long a courtship usually runs, and how rare the one-week wedding is | Today: a flip keeps the friendship's closeness; 219 live friendships sit at or past the marriage line (8), so those marry the week after. Flips below 8 grow about 0.25 a week (C118→C119: 7.16→7.41, 7.41→7.91, 6.6→6.6). From 5.5 that is about ten weeks |
| J2 | A citizen's angry thought about a rival: does it heat the feud or cool it | Today it cools it (−0.25) and a calm thought heats it (+0.25), `compressLifeHistory.js:471` |
| J3 | Should a feud be able to end after a confrontation (truce, clean cut, rarely allies), weighted by the pair's dials | 33 of 53 rivalries sit at 10; 54 of 65 carry a confrontation note; the ending code exists and is never called. Builder 11-24: "lower it so we don't get eveyone hating each other but it's ok to have some rivalries" |
| J4 | The words a cron hears for a sports rival, a tension, a neighbor, a mentor, a festival acquaintance, someone they are dating | Today five types fall to "someone close to you" / "someone you know"; dating at 5+ reads "your partner in life" |

## Acceptance

1. A friendship that turns romantic on the bench marries no sooner than the ruled courtship allows, except at the ruled rare rate — proven by a bench fire with planted close friendships.
2. The live off-record courtship (POP-01233) stops losing closeness in a week she lived — bench fire, row read.
3. A dormant bond is not nudged; a ±0.25 nudge appends no history row — bench fire with planted Reflection_Intake rows.
4. A cron's bond line names a sports rival, a tension and a dating partner by their own phrase — `loadBonds` run against live rows.
5. With nothing ruled changed, every other bond row is equal PROD vs candidate.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Bond system end to end | agy | `docs/for-claude-review/2026-12-10-agy-relationship-bonds-system-review.md` | HOLD — P1 1–5 and P2 6, 8 true at the line; P2 7 overstated; §3 design held for rulings |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | Flip keeps closeness; marriage the next Cycle at ≥8. Live: BOND-BC715A61 8.05, BOND-3209495C 8.88, both flipped C119 | agy · es | review §2 P1.1; `bondEngine.js:2493-2531` |
| A2 | The `GC:` courtship row fell 5.5 → 3.5 over C115–C119 | agy · es | review §2 P1.2; C119 dump row 4us7um5g |
| A3 | Nudge has no bond-type sign, no status check, stamps `lastUpdate` | agy · es | review §2 P1.3; `compressLifeHistory.js:455-478`, `:850-860` |
| A4 | Seven phrases for eleven types; fallback "someone close to you"; top three by closeness only | agy · es | review §2 P1.4; `wakePerception.js:376-386`, `:420`, `:424` |
| A5 | `resolveRivalry_` zero callers; `pendingConfrontations` read only for a count | agy · es | review §2 P1.5; grep over phase*, utilities, scripts, lib, dashboard |
| A6 | `allianceBenefits` written at Phase5-Bonds, read only at Phase5-Relationships, which runs first | agy · es | review §2 P2.6; `runRelationshipEngine.js:681`, `bondEngine.js:1772` |
| A7 | Loader skips only resolved / severed (2 `ended` rows load); graph's inactive list lacks dormant; mint script refuses retired; summary omits family; diagnose reads index 5 and `dirSheet`; intake dump has 8 headers | agy · es | review §2 P2.8; `bondPersistence.js:191`, `buildCitizenBondGraph.js:8-22`, `mintCanonBonds.js:70,87`, `bondEngine.js:1794-1800`, `:3297-3306` |

### Needs proof

| # | Item | Proof |
|---|---|---|
| N1 | agy P2.7 "every Phase 5 read of eventArcs sees []" — overstated: Phase 3 (`generateCrisisBuckets.js:450,493`) and Phase 4 (`generationalEventsEngine.js:1732-1791`) push this Cycle's new arcs before Phase 5. What Phase 5 misses is arcs carried from earlier Cycles (`v3preLoader.js:234`, Phase 8) | a bench fire logging `S.eventArcs.length` at Phase5-Bonds |
| N2 | Why the `GC:` partner counts as absent (agy: never in the active pool) — the fall is on the row; the cause is read, not yet traced to the pool builder | wiring card for the active pool before the cut |

### New concepts

| # | Item | Status |
|---|---|---|
| C1 | Six unused dials in meeting, chemistry, clashes, mentorship (review §3.1) | held — Task 10 |
| C2 | Breakups; relational strain toward divorce; bitter split leaves a tension (§3.2) | held — Task 10 |
| C3 | `bond.*` pools, five more dials and four relational flags on the line library (§3.3) | held — Task 10 |
| C4 | Exchanges fire on a fresh confrontation or new courtship; city-view cues (§3.4) | held — Task 10 |

## Changelog

- 2026-12-10 (engine-sheet, S836) — Opened. Row claimed on the builder's pick. Claims checked at the line: seven true, one overstated (N1). Four builder calls open (J1–J4). Nothing built.
