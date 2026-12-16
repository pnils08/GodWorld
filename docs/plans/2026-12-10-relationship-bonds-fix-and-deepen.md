---
title: Relationship Bonds Fix and Deepen Plan
created: 2026-12-10
updated: 2026-12-15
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

**Rows:** engine.397, engine.401 (§engine.401 design) · **Owner:** engine-sheet

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Check every agy claim at the line | es | done — §Reviews reconciled |
| 2 | Courtship: a friendship that turns romantic gets a courtship of the ruled length (dial on World_Config), `bondEngine.js:2493-2531`. J1 ruled: dial `bondRomanceCarry` 0.5 (1 = today) | es | built on e397 `e5dddaf63` — bench owed (Task 9) |
| 3 | Off-record courtship no longer fades for the partner's absence (`bondEngine.js` fade block ~:984): it loses 0.5 a week (`bondFadeOneAbsent`) against a 10% chance of +0.25 (`bondRomanceStepChanceApart`), so it can never reach 8. Engineering fix under builder ruling 12 (2026-10-19: GC courtship "System needs a boost if life") | es | built on e397 `e5dddaf63` + `7e369a290` (N6 ruled "Speed it up": `bondRomanceStepChanceOffRecord` 0.7, about three months; 0.1 = before) — bench owed |
| 4 | Wake-to-bond nudge (`compressLifeHistory.js:455-478`): active bonds only; no `lastUpdate` stamp on a ±0.25 nudge; on a feud the sign flips (J2 ruled) | es | built on e397 `e5dddaf63` — bench owed. A dormant bond still takes a nudge (a warm thought is how it climbs back to 3 and wakes); only a status the engine does not tick is skipped |
| 5 | Wake wording (`lib/wakePerception.js:376-431`): a phrase for every bond type; dating is not "partner in life"; the three shown are not only the three strongest. Wording ruled (J4). Node only: live on commit in the 24/7 wakes, so words approved first, then a dry run through the real wake script. Eight callers take the `{pairs}` return (citizen-wake, citizen-exchange ×2, citizenVoice ×2, personaProvider, discord-reflection, bondTargetMatch): changing which three are shown changes who a wake can name as a bond target | es | done `79bc54183` — live on main; wording only, which three are shown unchanged (changing it changes who a wake can name: a builder call, not taken). Read on live rows for seven citizens |
| 6 | A feud can end (`resolveRivalry_` has no caller; `pendingConfrontations` has no reader). J3 ruled: outcome weights on World_Config, neutral = no ending | es | built on e397 `0491a5bca` (J5, J6 ruled): `bondFeudEndChance` 0.25, shares 0.55 / 0.35 / 0.10; truce takes no weekly growth; a severed row rides aside and is written back — bench owed |
| 7 | Dead reads: `allianceBenefits` is computed after its one reader (`godWorldEngine2.js:736` vs `:770`); arcs carried from earlier Cycles are not loaded until Phase 8. Decide per item: move, read last Cycle's, or remove | es | built on e397 `0491a5bca` (J7 ruled): `Phase5-AllianceBenefits` before Phase5-Relationships at both entry points, `bondAllyBoostScale` 1 (0 = off). It also lifts the citizen-events draw (`generateCitizensEvents.js:3795`), the second reader. Carried arcs at Phase 5: not built (N1) — bench owed |
| 8 | Small drift: bond graph serves `dormant` as live (`buildCitizenBondGraph.js:8-22`); `mintCanonBonds.js:87` still refuses `retired`, `:70` retype list short; `generateBondSummary_` omits family; `diagnoseBondEngine` reads the wrong column and an undeclared name; Reflection_Intake row 1 has 8 headers for 11 written columns | es | built on e397 `e8b87ea9d` (graph, canon-bond script: Node, live at the merge; summary, diagnose: bench). Reflection_Intake header left: `lib/wakePerception.js:1508` pins the 8-cell row |
| 9 | Bench Tasks 2–4, 6–7 on SANDBOX, live-synced, PROD vs candidate; PROD. After Sun 2026-12-13 (engine.369 Task 3, engine.390 and engine.393 are queued on the sandbox first) | es | done — bench 19:05–19:40 PASS (a PROD / b neutral keys / c seeds, `output/engine-sheet/2026-12-14-e397-bench/RESULTS.md`); PROD stage 154 @289 20:01 |
| 10 | Deeper, each its own cut and ruling: breakups; a strained marriage counts toward divorce, a bitter split leaves a tension; the six unused dials in who meets, clicks, clashes, mentors; `bond.*` pools on Event_Content_Ledger (lines: grok drafts, agy checks, builder approves word for word); city-view tie words | es | moved to engine.401 (builder 2026-12-10: "open it as a new job") |

## Builder calls (ruled 2026-12-10, option labels verbatim)

- J1 → "About a month (Recommended)" — offered as: a new romance keeps half of the closeness the friendship had above the dating line; closest friends roughly 2 to 4 weeks, ordinary friends 6 to 8; a one-week wedding only on the rare lucky week; the number on the settings sheet.
- J2 → "Anger heats, calm cools (Recommended)" — for rivalries, tensions and sports rivals the direction flips; friendships and family stay.
- J3 → "Yes, by the pair's dials (Recommended)" — after a confrontation composure and warmth weigh the outcome: most carry on, some truce, some cut off for good, rarely allies; a line on both lives, the newsroom can see it; chances on the settings sheet.
- J5 → "1 in 4 (Recommended)" — a typical feud lasts about four confrontations; of those that end about half truce, a third cut each other off, one in ten become allies; the numbers on the settings sheet.
- J6 → truce "Yes, in their hands (Recommended)" — after a truce nothing grows by itself; only crossed paths and the two citizens' own thoughts move it. Lines "Approve as written": 'called a truce with NAME — not friends, but done fighting'; 'cut ties with NAME for good'; 'ended up on the same side as NAME, after everything'.
- J7 → "Turn it on" — the lift allies, mentors and neighbor ties give to how often events find a citizen (up to double), strength on the settings sheet.
- J4 → "Approve as written" — sports rival 'a sports rival you trade barbs with'; tension 'someone things are tense with'; neighbor 'a neighbor you know'; mentor 'a mentor or protégé'; festival 'someone you met at a festival'; dating 'someone you're seeing'; married 'your spouse'.


| # | Call | Evidence |
|---|---|---|
| J1 | How long a courtship usually runs, and how rare the one-week wedding is | Recounted on the C119 dump: 421 active friendships, 219 at or past the marriage line (8). Of the 27 between an unmarried man and woman, 12 are at 8+: a flip there weds the next Cycle. Live: Ezekiel Campbell and Grace Yamamoto, "more than friends" C118, married C119. Flips below 8 grow 0 to 0.5 a week (7.16→7.41, 7.41→7.91, 6.6→6.6). Standing: engine.66e (builder) "romance moves by CHANCE, not schedule … no timeline everyone is forced to walk" (`bondEngine.js:836-841`) — so no minimum-time rule; the lever is where a new romance starts, a World_Config dial whose neutral value is today |
| J2 | A citizen's angry thought about a rival: does it heat the feud or cool it | Today it cools it (−0.25) and a calm thought heats it (+0.25), `compressLifeHistory.js:471` |
| J3 | Should a feud be able to end after a confrontation (truce, clean cut, rarely allies), weighted by the pair's dials | Recounted: 33 of 53 rivalries at 10 (41 at 8+), 4 of 6 sports rivals at 10; 54 of the 65 feud rows carry a confrontation note; the ending code exists and is never called. Builder 11-24: "lower it so we don't get eveyone hating each other but it's ok to have some rivalries" |
| J4 | The words a cron hears for a sports rival, a tension, a neighbor, a mentor, a festival acquaintance, someone they are dating | Today five types fall to "someone close to you" / "someone you know"; dating at 5+ reads "your partner in life" |

## Task 6 design (es 2026-12-10; nothing built)

Read: `checkConfrontationTriggers_` (`bondEngine.js:1662`) fires at 8+, takes 2 off, rests 6 Cycles (`CONFRONT_ADAPT`); a rivalry or a tension gains 1.5 in every week both lived (`bondWeeklyRival`). `resolveRivalry_` (`:2010`) as written cannot be called as is:
- **Truce** sets a tension at 3 — which gains 1.5 a shared week and is a rivalry again at 6, two weeks on. A truce needs its own rule: a bond carrying the truce note takes no weekly feud growth; it moves only by crossed paths (+0.1) and the two citizens' own thoughts (the J2 nudge), and settles to professional at 2 as any tension does.
- **Cut off** sets `severed` — which the loader skips next Cycle (`bondPersistence.js:191`), so the Phase 10 replace drops the row and the pair can meet again as strangers. "For good" needs the row kept: read every reader of `S.relationshipBonds` for a status check before the loader keeps severed rows.
- **Allies** sets an alliance at 6: works as written.
- The roll: after a confrontation, `rng() < bondFeudEndChance x pair factor` (composure + warmth of both, `bondDialPos_`), then the outcome by three shares. `bondFeudEndChance` 0 = no roll, no draw (today). A line on both lives (tag `Bond`), a FEUD_ENDED story hook.

## Acceptance

1. A friendship that turns romantic on the bench marries no sooner than the ruled courtship allows, except at the ruled rare rate — proven by a bench fire with planted close friendships.
2. The live off-record courtship (POP-01233) stops losing closeness in a week she lived — bench fire, row read.
3. An `ended` row is not nudged; a ±0.25 nudge appends no history row — bench fire with planted Reflection_Intake rows.
4. A cron's bond line names a sports rival, a tension and a dating partner by their own phrase — `loadBonds` run against live rows.
5. With the three switches neutral (`bondRomanceCarry` 1, `bondFeudEndChance` 0, `bondAllyBoostScale` 0), every other bond row is equal PROD vs candidate.
6. One bench arm starts with the six new World_Config keys absent: they seed and the same fire reads them (seeds run at `godWorldEngine2.js:601`, the config load at `:652`).
7. Feud endings forced (`bondFeudEndChance` 1 on the bench): each ending's line on both lives, a FEUD_ENDED row on Story_Hook_Deck; a second Cycle shows the severed row still on the tab and the pair with no new bond.
8. The ally lift at the seed: the count of citizens lifted and by how much, read off the bench run, beside the C119 estimate below.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Bond system end to end | agy | `docs/for-claude-review/2026-12-10-agy-relationship-bonds-system-review.md` | HOLD — P1 1–5 and P2 6, 8 true at the line; P2 7 overstated; §3 design held for rulings |
| engine.401 plan | agy | `output/antigravity/2026-12-15-review-e401-plan.md` | HOLD — 9 findings, all 9 checked at the line (§engine.401 plan review); folded into the design above |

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
| N3 | agy §3 premises not yet checked: the bond engine reads 3 of 9 dials; the line library exposes 4 dial fields and one bond flag; about 12 coded contact lines | read at Task 10 pickup |
| N4 | Task 8 items read but not traced: that a `lastUpdate` stamp appends a history row (`saveV3BondsToLedger_`); that retired citizens bonding is on PROD; the live Reflection_Intake header (the dump shows 8) and what owns it | read before each cut |
| N5 | Courtship "about a month" is an estimate from three live rows (a dating bond also loses 0.5 in a week only one of the two lived; the C114 flip is at 7.41 five Cycles on) | a multi-Cycle bench soak with planted flips, or the first live flips |
| N6 | An off-record courtship no longer bleeds but gains about 0.045 a week (10% x 0.25 + 2% x 1) — 5.5 to 8 is about a year; the live row sits at 3.5. Whether that is ruling 12's "boost" is a builder call | ruled 2026-12-10 "Speed it up" — built, Task 3 |
| N7 | The ally lift was approved as "relationship events"; its second reader lifts every citizen-event draw (`generateCitizensEvents.js:3795`). C119 estimate: 252 citizens lifted — 191 at x1.10 (one neighbor tie), 50 at about x1.2, 11 at about x1.3, max x1.33. The seed 1 stands until the builder confirms or sets it; not live | ruled 2026-12-10 "I'll let you decide" — es: seeded 0.5 (191 citizens at x1.05, 50 at about x1.1, 11 at about x1.15), because it reaches every citizen-event draw; the bench count goes to him |
| N2 | Why the `GC:` partner counts as absent (agy: never in the active pool) — the fall is on the row; the cause is read, not yet traced to the pool builder | wiring card for the active pool before the cut |

### New concepts

| # | Item | Status |
|---|---|---|
| C1 | Six unused dials in meeting, chemistry, clashes, mentorship (review §3.1) | engine.401 |
| C2 | Breakups; relational strain toward divorce; bitter split leaves a tension (§3.2) | engine.401 |
| C3 | `bond.*` pools, five more dials and four relational flags on the line library (§3.3) | engine.401 |
| C4 | Exchanges fire on a fresh confrontation or new courtship; city-view cues (§3.4) | engine.401 |

## engine.401 design (es 2026-12-15; nothing built; build waits on the C121 read of engine.397's bond lines)

**Premises checked at the line (Sonnet read, es spot-checked bondEngine `:1357`, `:2071-2072`, householdFormationEngine `:1230`, `:1296`, `:1308`):**
- N3: the bond engine reads 4 of 9 dials, not 3 — warmth, sociability, family, and composure (only in the engine.397 feud-end roll, `bondEngine.js:2072`). Idle: drive, openness, integrity, outabout, fandom. Meeting reads sociability only (`:1357`); compatibility reads warmth + hood, job family, age (`:1100-1118`); clashes (`checkConfrontationTriggers_` `:1662`) read no dials; divorce reads no dials.
- Divorce today: 3 crisis kinds in 13 cycles with at least 1 major (`householdFormationEngine.js:1230`); the bond goes `resolved` with `[Divorced C<n>]` (`:1296`, `:1308`); no tension left, no dial in the decision.
- Breakups: none for an unmarried romantic bond; it only fades to dormant at intensity 1 or below (`bondEngine.js:1017`).
- Line library: 4 dial fields (warmth, drive, fandom, outabout) + flags `rival`, `married` (`loadEventContentLedger.js:155-209`, `:98`). No `source:bond` on the whitelist (`:55-90`). Bond-called moments already draw any pool line with `$CONTACT` and a `with:<kind>` tag (`bondLineFor_` `generateCitizensEvents.js:3502-3516`), so dedicated `bond.*` pools are optional; `bond.*` would need an owned-prefix skip at `:4480-4486`. Coded bond lines to move: feud-end `bondEngine.js:2055-2057`; courtship `:2511-2512`, `:2611-2612`; meeting `:3022`; divorce `householdFormationEngine.js:1285-1286`.
- agy §3 corrections: its "contestRoll_ at :852" is `:866`; its "marriage bond <= 2.5" divorce trigger and "dating breakup at <= 2.5" are fixed lines, not chances — engine.66e (`bondEngine.js:836-841`, romance moves by chance, no schedule) forbids that shape.

**Cuts (each its own commit, each dial on World_Config neutral at today's value, each ruled before built):**

| Cut | What | Rules it must keep |
|---|---|---|
| A | The five idle dials in who meets, clicks, clashes, mentors: outabout joins sociability in meeting (citizen A's own, read after the existing draw order); openness + fandom in compatibility; drive / integrity open tension; low composure lowers the confrontation bar. A craft-mentorship lane for a shared employer (`EmployerBizId`, added to `ctx._bondNameLookup` — it is not loaded today) and an age gap, placed ahead of the neighbor / friendship / professional lanes that take 20-30% of coworker pairs first. Each dial a step multiplier at the existing 0.125-per-step scale, key per dial, 0 = off | chance not schedule (66e); no new column; every multiplier clamped >= 0 and every final chance clamped to [0, 1]; a neutral key tests `dial > 0` before any `rng()`, so no draw is added (acceptance 1) |
| B | Breakups: a dating bond that has cooled below its stamped peak (Task B0) can end, by a chance that grows with how far it fell, weighted by the pair's composure and integrity. Both lives get a line, tagged `ConnectionWithdrawn` (calm) or `TrustGuarded` (hot), never bare `Bond` (maps warmth +1, `utilities/citizenDialMap.js:283`). A calm pair `resolve`; a hot pair leave a `[Split C<n>]` tension. `GC:` off-camera courtships are not in B (the record waits; they keep their own lottery, and a breakup would orphan the `Courting` status). Zero chance in a Cycle where Phase5-CitizenEvents did not complete | cause precedes the event (doctrine 7): needs a cooled bond behind it; a chance by cooling depth, never a fixed cut-off; a bond that has not cooled never ends at any setting |
| C | Strain toward divorce: a marriage bond that fell more than `bondStrainDrop` below its stamped peak counts as one more crisis kind (a state, like the other kinds — the rule is "never by a die"), computed in `processDivorces_` (`divorceCrisisKinds_` has no ctx), never in `DIVORCE_MAJOR_KINDS`; zero in a Cycle where Phase5-CitizenEvents did not complete. The bond match takes `active` and `dormant` rows (the cleanup at `householdFormationEngine.js:1293`, `:1305` skips dormant today and leaves the row untouched after a divorce). A divorce takes one branch: bitter (composure + warmth of the two, a chance, 0 draws when its key is neutral) leaves the `[Split]` tension, else the row rides aside `severed` at intensity 0 | keeps the 3-kinds-and-1-major gate (engine.302 ruling 10); `bondPairDivorced_` (`bondEngine.js:2551`) also writes `severed`, not `resolved`; the desk packet filter excludes `resolved` / `severed` |
| D | Bond lines on the line library: `source:bond` whitelist entry + `primaryFromTags` branch in one commit; five dial fields and flags `dating`, `divorced`, `hasfriend`, `hasmentor`; the coded lines move to pools only after a seam is designed (the bond engine does not read the library today); `bond.*` rows go to a `bondPool` handed to `bondLineFor_` (`generateCitizensEvents.js:4777`) — an owned-prefix skip at `:4480-4486` alone would keep them out of the only pool that function searches | every line approved word for word (agy drafts, es checks); grok unavailable; no money-strain, rent or displacement lines |
| E | Exchanges fire on a fresh confrontation or courtship; city-view tie words | held: not read at the line, own plan later |

**What "cooled" is (read 12-15; agy review folded):** a romantic bond loses closeness in two ways: the absence fade (`bondEngine.js:1003-1005`: a week one of the pair lived costs `bondFadeOneAbsent` 0.5, neither `bondFadeBothAbsent` 0.7, each x (2 - warmth); an off-record courtship is held in a week she lived) and an angry wake (`compressLifeHistory.js:491`, -0.25 each, -0.5 a Cycle cap). Married bonds are type `romantic` with a `Married C<n>` note, fade the same way, and still take courtship steps toward 10 (`bondEngine.js:852-895`). C120 dump (880 rows): 11 romantic, all active — 6 married (8-9), 5 dating (9.7, 7.41, 7.12, 6.86 and one `GC:` off-record at 3.01, which is cooled: it was 5.5 at C115), 0 divorced, 8 tensions at 4-5.

**Task B0 — cooled must be measured from a peak, and must be neglect.** A fixed stand-in (`bondRomanceAt` / `bondMarriageAt`) fails both ways: a flip carried to 7.75 or a dating bond grown to 9.7 reads as zero cooling, a marriage at 8.05 that misses one week reads as cooled, and a World_Config change would retroactively cool untouched rows. So `updateExistingBonds_` stamps `[Peak n]` into the romantic row's Notes (no schema change, no `lastUpdate`): raised whenever intensity passes the stored peak; a row with no stamp takes its intensity at first read. Cooling = peak - intensity. And the fade must not count absences that are not neglect:
- A citizen in care or custody is out of `ctx._bondActivePool` (`bondEngine.js:558-559`, engine.393 W3, live since 12-14), so a hospitalised partner's bond takes the absence fade (-0.5 to -0.7 a week). B0 holds the romantic fade for a pair with either side in care (`careGroupOf_ !== 'none'`) — a fix to live behaviour, shown before it lands.
- `GC:` courtships stay out of B and C. A week the on-record partner misses the participation roll (`generateCitizensEvents.js:3774`, 0.72 base) takes the both-absent fade on a `GC:` row; that is the existing lottery, not a breakup cause.
- If Phase5-CitizenEvents threw (`safePhaseCall_` catches, `godWorldEngine2.js:766`) the pool is whatever Phase5-Relationships pushed, and most bonds take the both-absent fade in one Cycle. B and C read `ctx.summary.phaseTimings` for an `ok` Phase5-CitizenEvents this Cycle and are zero without it. (The fade itself is unchanged by this; noted for the gap log.)
Measured by a multi-Cycle soak (acceptance 8) before any seed value is chosen, so B and C stay rare at ordinary participation.

**The tension left behind:** it starts at 3 and carries a note, `[Split C<n>]`. A bond with that note takes no automatic weekly feud growth: `bondUnderTruce_` (`bondEngine.js:2059`, which matches only `[Uneasy truce C<n>]`) widens to a `bondNoGrowth_` that also matches `[Split C<n>]`, and it guards both the weekly growth (`:812`) and the gloomy-city heat (`:921`, `sentiment <= -0.3`, +0.3). It moves only by crossed paths (+0.1) and the two citizens' own thoughts (J2: anger heats; `compressLifeHistory.js:484` flips the sign for a tension — checked). It does not settle into `professional` at 2 (`:1034-1036`): `bondAge` reads the original `cycleCreated`, so an old bond settles the first week it drops to 2, and "someone you know through work" is wrong for exes (and `bondPairDivorced_` would kill a later romantic one); at 1 it goes dormant like any bond. So "flare later" means a thought or a meeting can heat it, never that every split becomes a feud on its own.

**Pair meets again:** a `resolved` row is dropped by the loader (`bondPersistence.js:191`), so a clean breakup lets the two bond again as strangers (kept: people do). A divorce does not: a clean one rides aside as `severed` at intensity 0 (`processDivorces_` `:1296`, `:1308`, `bondPairDivorced_` `:2551`), refused at the same doors (`bondExists_`, the meeting key set, the triangle — all three checked in the engine.397 pass). Intensity 0 matters: `scripts/buildDeskPackets.js:478-482` passes any row not `dissolved` / `broken` at intensity 3 or more, and today a divorce's `resolved` row (intensity 8 for the one Cycle it sits on the tab) reaches the desks as an active bond; the filter also excludes `resolved` and `severed`. A split tension is an active row, so it already blocks a new bond.

**Mentorship (read 12-15):** today it is tier disparity of 2 or more with one shared domain, a 15% roll in the new-bond pass (`bondEngine.js:1627-1630`), not dial-driven. Cut A's craft mentorship adds a second lane beside it; the existing lane stays.

**Acceptance (engine.401):**
1. Every new key at neutral: all bond rows, lives, hooks and the rng draw count equal PROD vs candidate (A-C), bench fire — including a divorce on the bench, so a clean divorce's `severed` / intensity 0 / desk-filter change is the only designed difference and is listed.
2. A, one assertion per sub-feature: outabout (meeting rate), openness and fandom (compat one step), drive and integrity (each opens a tension), composure (confrontation bar), craft mentorship (shared employer, age gap, lane order); each fails when its dial is inverted; no multiplier below 0 and no chance outside [0, 1] at the extremes of the contract range.
3. B0: a planted bond at 9.7 cooling to 6 reads 3.7 below peak; a flipped 7.75 reads from 7.75; changing `bondMarriageAt` / `bondRomanceAt` moves no row's cooling; a pair with one partner in care does not fade; a `GC:` row is never ended; a Cycle with a failed Phase5-CitizenEvents (forced throw on the bench) ends nothing and strains nothing.
4. B at two cooling depths with the chance below 1: the deeper cooling ends more often over N seeded Cycles; a bond at no cooling never ends at any setting (this fails a fixed cut-off); a calm pair `resolved`, a hot pair a `[Split]` tension at 3; both lives carry the line with the ruled tag.
5. C: a planted marriage cooled past `bondStrainDrop` adds exactly one kind; a couple with it plus one non-major kind does not divorce; with it plus two kinds including a major, it does; a `dormant` marriage bond is found for both the strain read and the divorce cleanup; a bitter pair leave `[Split]`, a clean pair `severed` at 0; the ex pair is refused a new bond three Cycles on, clean and bitter.
6. The `[Split]` tension: no weekly growth, no gloomy-city heat (`sentiment` -0.5), not a rivalry at 6 on its own, no settling to `professional` at 2, heated by an angry wake and cooled by a calm one.
7. D: a word list approved first; each moved line produces the same text it did or the approved new one; all five new dial fields and four flags tested in `condScopes` and `primaryFromTags`; a `bond.*` row is drawn by a bond-called moment and never as ordinary filler; the whitelist entry and its `primaryFromTags` branch ship in one commit.
8. A multi-Cycle soak at ordinary participation (seeded, PROD vs candidate), counting bonds that cool past the strain drop and breakups per Cycle, before the chance seeds are set.
9. One arm with the new keys absent: they seed and the same fire reads them; the Cut C keys fail loud on a bad value like the rest of `loadBondDials_`.

**Plan review (agy 2026-12-15, HOLD; es checked every finding and every clean check at the line):**

| # | Finding | Checked | Folded as |
|---|---|---|---|
| 1 | Peak stand-in wrong; the fade is not the only reducer | true: `compressLifeHistory.js:491` nudges a romantic bond down; `bondEngine.js:852` takes married bonds to 10; the C120 3.01 dating row IS cooled (my "nothing cooled" was wrong) | Task B0: stamped `[Peak n]`, cooling = peak - intensity; "cooled" paragraph corrected |
| 2 | Cooling can be an artifact: care/custody, `GC:` participation, a thrown Phase5-CitizenEvents | (a) true: `bondEngine.js:558-559` drops care/custody from the pool the fade reads (live since 12-14); (b) true as stated, but it is the existing `GC:` lottery, so `GC:` leaves B and C rather than the fade being rewritten; (c) true: `safePhaseCall_` catches, the pool is then Phase5-Relationships' push | B0: care hold (live fix, shown first), `GC:` out of B and C, B and C zero without an `ok` Phase5-CitizenEvents |
| 3 | Divorce seam: no ctx in `divorceCrisisKinds_`; dormant bonds skipped; resolve-then-bitter race; "chance" vs deterministic strain | true: `householdFormationEngine.js:1152` signature; `:1293`, `:1305` test `status !== 'active'`; `:1296`, `:1308` write `resolved` first. Item 4 is a plan wording gap, not a conflict: the kinds are states ("never by a die", `:1119`) and only the bitter-vs-clean outcome is a chance | Cut C rewritten: strain computed in `processDivorces_`, active + dormant, one branch, 0 draws neutral; strain is a state, the outcome a chance |
| 4 | `bond.*` skip makes the rows undrawable by `bondLineFor_` | true: `bondLineFor_` searches only `pool` (`generateCitizensEvents.js:3502`, called `:4777`), built at `:4478-4535` after the prefix skips | Cut D: a separate `bondPool` |
| 5 | `[Split]` tension: truce guard, settling trap, wake top-3, raw "tension" in the city view | true: `bondUnderTruce_` regex `:2059`; `:812` / `:921` guards; `:1034` settles on `bondAge > 3` from `cycleCreated`; `wakePerception.js:481` top three by intensity; `world-view/template.html:300` has no tension case | note guard + no settling in the tension paragraph; wake top-3 and city-view words are Cut E / open call J11 |
| 6 | Divorce rows: intensity left at 8, desk filter, `bondPairDivorced_` writes `resolved` | true: `buildDeskPackets.js:478-482`; `bondEngine.js:2551`; `resolveRivalry_` zeroes at `:2134`, divorce does not. `world-view/build.js:298` prints the status change for any status pair, resolved included today: NOTE | "Pair meets again": severed at 0, desk filter, `bondPairDivorced_` severed |
| 7 | Cut A bounds, neutral rng draw, `EmployerBizId` not in `_bondNameLookup`, lane order | true: `bondEngine.js:1357` factor, `:1703` bar, no `EmployerBizId` in the file, `:1629` after three lanes | Cut A row + acceptance 1, 2 |
| 8 | Acceptance gaps | true, each named gap would pass a wrong build | Acceptance rewritten (9 items) |
| 9 | `[Bond]` tag maps warmth +1 | true: `citizenDialMap.js:283`. The same tag is on the engine.397 feud-end lines (`bondEngine.js:2093-2094`): a cut-off-for-good line nudges both citizens' warmth up — a tag misalignment already live, tag not wording; open call J12 | Cut B tags; J12 |

Clean checks, vetted: checkpoint and replace survival of `[Split]` / `severed`: confirmed — the replace writes `bond.notes`, `status` and the kept severed rows (`bondPersistence.js:312-332`), and the checkpoint payload carries `ctx.summary` (`cycleCheckpoint.js:365`); not a fresh bench, the engine.397 bench read severed rows across two Cycles; J2 nudge flips the sign on `tension` and touches active and dormant rows: confirmed `compressLifeHistory.js:480-491`; `severed` doors: confirmed `bondEngine.js:1981` and the engine.397 pass; major-gate isolation: confirmed `householdFormationEngine.js:1136`, `:1230`; `bondLineFor_` already draws `$CONTACT` + `with:` lines: confirmed `:3502-3518`.

**Rulings (2026-12-15, later):** J10 → "order stands" (A, then B0 + B + C, then D). J11 → "Yes" — a `[Split]` tension is a bond a wake can name: `loadBonds` (`lib/wakePerception.js:481`) keeps the three closest and adds the citizen's `[Split]` tension beside them when it is not among them; built with Cut B (no `[Split]` row exists before it), the eight `{pairs}` callers read at the cut. J12 → "Yes, cut-off only (Recommended)" — the feud cut-off line logs `TrustGuarded` (warmth -1, the hard-week colour) instead of `Bond` (+1); truce and allies keep `Bond`; words unchanged. Built ahead of the cuts on branch `e401-j12` `efc172e38` (engine397Bonds 68/68; the new assert fails on the old code); agy diff PASS (`output/antigravity/2026-12-15-review-e401-j12-diff.md`: note 1 true — the unit test does not stub the log write, the bench reads the log tag; note 2 wrong — the truce assert already pins `[Bond]`; note 3 true, no change — two feuds in a week, two lines, warmth -2); bench READ PASS (`output/engine-sheet/2026-12-15-e401j12-bench/RESULTS.md`); LIVE PROD stage 160 @295. Read C121: every live cut-off line tagged TrustGuarded, truce / allies Bond.

**Cut A wiring read (es 2026-12-16; three engine-wiring cards, Sonnet; nothing built):**
- `citizenData` in `detectNewBonds_` is `ctx._bondNameLookup` (alias `bondEngine.js:1324`), built in `ensureBondEngineData_` `:452-514` from Simulation_Ledger: Name, Neighborhood, TierRole, UNI, MED, CIV, Occupation, Status, then BirthYear and WealthLevel in a second pass (`:521-537`). No `EmployerBizId` anywhere in the file: the craft lane adds it at `:492-501`.
- The compatibility score has three readers, not one: like-at-all `< 3` (`:1379`), the friction lane `< 6` (`:1380`, read by the tension, neighbor, same-trade and far-pair lanes), and the romance gate `romCompat >= 6` (`:2597`, recomputed at `:2591` for an existing friendship, spouse quality added at `:2593`). Openness / fandom points in `bondCompatibility_` move all three; Cut A states which, and acceptance 2 tests it.
- Only a rivalry or sports rival confronts (`:1698`, bar `:1703`); a tension becomes a rivalry at a literal 6 in `updateExistingBonds_` (`:1030-1037`), no truce guard there (the weekly growth at `:812` and the city heat at `:921` are the guards). A composure term on "the confrontation bar" reaches rivalries only.
- Every lane draws `rng()` last; the meeting draw (`:1358`) draws for every pool citizen, so an outabout factor multiplies into it with no new draw. A partner is any pool citizen (`:1359`): a coworker meeting is rare, which bounds the craft lane's reach.
- Live spread (snapshot 12-13, 1,082 rows): nobody at 30 or below on any dial; at 70+ drive 183, sociability 192, family 164, composure 55, openness 36, warmth 16, fandom 11, integrity 4, outabout 4. Mean position (-2..+2): sociability +0.51, drive +0.44, family +0.37, fandom +0.25, warmth +0.20, openness +0.17, composure +0.17, outabout +0.10, integrity +0.02 — outabout and integrity barely separate citizens. New bonds C118-C120: 49 / 63 / 32 a week, tensions 0 / 4 / 4; running: 55 rivalries, 8 tensions, 1 mentorship.
- Timing: "build waits on the C121 read" was this plan's own line (`3b558a66d`), not a ruling. Cut A builds and benches once ruled, every key neutral; it goes live and is switched on only after the C121 read of engine.397, so that read is not muddied.

**Order:** A, then B0 + B + C together (both end a bond), then D. Each: wiring card, build in a worktree, test, agy diff review, bench on SANDBOX, PROD.

**Rulings (2026-12-15):** J8 → "Yes, calm part clean, hot leave tension (Recommended)" — a cooled dating bond can end by chance weighted by the pair's dials; both lives get a line; a hot pair keeps a tension; the same bitter-split tension on divorce. J9 → "Yes, one more reason, never alone (Recommended)" (2026-12-15) — a cooled marriage counts as one more divorce kind, never a major. J10 order (open, default stands): es default A, then B + C, then D (A is neutral-by-default and proves the dial plumbing); stands unless he says otherwise.

## Status log

### engine.401 — status (drained from ROLLOUT, 2026-12-15 / S274)

Bonds go deeper (builder 12-10): breakups, bitter divorce, all nine dials in who clicks and clashes, bond lines on the line library. Plan first

## Changelog

- 2026-12-16 (engine-sheet, S865) — Cut A wiring read (three cards) and the live dial spread written above §Order; the 12-10 answer 'open it as a new job' opened the work and ruled no Cut A mechanic, so Cut A's world call goes to the builder first. The wait on C121 was this plan's line, not his: build and bench once ruled; live and on after the C121 read.
- 2026-12-15 (engine-sheet, S864, late) — J12 LIVE: bench READ PASS (8 cut-offs, 16 lines, a Bond / b TrustGuarded; Dial_Moves +0.45 -> -0.5 warmth; every other tab difference an id or a time stamp), landed `b8f19a1d2`, PROD stage 160 @295 23:52. The first bench run stopped at the sync (live's tab is `Initiative_tracker`, the bench's `Initiative_Tracker`); `syncSandboxFromLive.js` fixed `3ef5ecbb0`.
- 2026-12-15 (engine-sheet, S864, later) — J10 order stands; J11 yes (a `[Split]` tension is nameable in a wake, with Cut B); J12 yes, cut-off only: built `efc172e38` on `e401-j12`, bench on SANDBOX 1004 (`output/engine-sheet/2026-12-15-e401j12-bench/`), PROD before C121.
- 2026-12-15 (engine-sheet, S864, later) — agy plan review HOLD: nine findings, each checked at the line and folded (§engine.401 design "Plan review"): B0 added (peak stamp, care hold, `GC:` out, failed-phase gate), Cut C rewritten for the divorce seam, tension guards and no settling, divorce rows severed at 0 + desk filter, Cut A clamps and employer load, Cut D `bondPool`, acceptance rewritten. My "nothing is cooled today" was wrong: the 3.01 `GC:` row is cooled. Open: J10 (default), J11, J12.
- 2026-12-15 (engine-sheet, S864) — engine.401 design written: N3 and the divorce / line-library premises checked at the line (§engine.401 design); five cuts A-E; J8, J9 ruled; agy plan review (HOLD, 9 findings) checked and folded; build waits on the C121 read.

- 2026-12-14 (engine-sheet, later) — agy diff review (HOLD) checked at the line and folded: #1 a severed pair could take a new bond from the demotion grudge before the key set exists; #2 an all-severed tab skipped its save; #3 a gloomy city heated a truce (a shared arc still does: crossed paths). Notes #4 (a friendship at 8.5+ can still wed the week after it turns, ~1 in 5, the ruled carry), #5, #6: no change. 67/67. Bench PASS (identical lives and bonds). PROD stage 155 @290.

- 2026-12-14 (engine-sheet) — Merged main (stage 153; stub maps regenerated). Bench a / b / c C121 PASS, READ PASS (b neutral = a but the designed bond rows; c: romance at 7.75, 3 feuds ended with lines on both lives, ally lift 268 citizens ×1.05–1.16). householdReconcile's source check follows the cap line. PROD stage 154 @289. agy diff review sent. Read C121.

- 2026-12-11 (engine-sheet) — The paid dry run of the wake wording offered: builder "No I'm not spending any more money to tests things". Dropped, not re-offered; Task 5 stands on the live-row read already done. e397 caught up with main (stub maps regenerated); engine397Bonds 64/64, engine302Marital 115/115.
- 2026-12-10 (engine-sheet, S836) — Builder, verbatim: "1. I'll let you decide 2. Speed it up 3, open it as a new job". Ally lift seeded 0.5; off-record step chance 0.7 (`7e369a290`, engine397Bonds 64/64); the deeper work is engine.401.
- 2026-12-10 (engine-sheet, S836) — Advisor read before close. Checked: a severed pair is refused at all three doors (`bondExists_`, the meeting key set, the triangle); `purgeInactiveBonds_` has no caller; the checkpoint carries the queued replace, not the bond array; a hook of this shape reaches Story_Hook_Deck (ROMANCE_BEGUN rows, Culture Desk); seeds run before the config load. Open: N5–N7. Stub map regenerated on e397. Said to the builder: a scratchpad script read the bond line on live sheets twice before the spend guard named the file (read-only, no model call); the dry run through the real wake script is owed under his unlock (dropped 12-11, his word).
- 2026-12-10 (engine-sheet, S836) — Builder ruled J5–J7 (labels verbatim above). Tasks 6-7 built on e397 `0491a5bca`: engine397Bonds 62/62, the 86 suites loading the changed files as main. Left: Task 9 bench after Sun 2026-12-13 (behind e369 Task 3, e390, e393), then PROD.
- 2026-12-10 (engine-sheet, S836) — Built: Tasks 2-4 and 8 on e397 (engine397Bonds 37/37; the 75 suites loading these files as main); Task 5 live on main. Task 6 designed: truce and cut-off cannot run as `resolveRivalry_` wrote them. Open: J5 numbers, J6 lines, J7 alliance boost.
- 2026-12-10 (engine-sheet, S836) — Builder ruled J1–J4 (labels verbatim above). Queue note: e390 and e393 (own branches, ahead on the sandbox) also edit bondEngine.js, wakePerception.js and godWorldEngine2.js — e397 lands after them, merged with main in its worktree.
- 2026-12-10 (engine-sheet, S836, later) — Advisor read: counts recounted from the C119 dump (J1, J3 evidence corrected); engine.66e found — no timer, the lever is where a romance starts; Task 3 rests on ruling 12; Task 5's callers listed; N3, N4 added. Cuts go in a worktree; every ruled change is a dial neutral at today's value.
- 2026-12-10 (engine-sheet, S836) — Opened. Row claimed on the builder's pick. Claims checked at the line: seven true, one overstated (N1). Four builder calls open (J1–J4). Nothing built.
