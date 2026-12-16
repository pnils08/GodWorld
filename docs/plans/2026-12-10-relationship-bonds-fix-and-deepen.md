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
| A | The five idle dials in who meets, clicks, clashes, mentors: outabout joins sociability in meeting; openness + fandom in compatibility; drive / integrity / composure open tension, and a low composure lowers the bar to a confrontation; craft mentorship by shared employer and age gap. Each as a step multiplier like the 0.125-per-step pattern, key per dial, 0 = off | chance not schedule (66e); no new column; bench with every key neutral = PROD |
| B | Breakups: a dating bond that has already cooled can end, by a chance the pair's composure and integrity weigh. A line on both lives, a low ripple. A calm pair resolve; a hot pair leave a tension | cause precedes the event (doctrine 7): needs a cooled bond behind it, never a bare roll; a chance, never a fixed threshold |
| C | Strain toward divorce: a cooled marriage bond counts as one more crisis kind, never a major, so it cannot divorce a couple alone. A bitter divorce (composure + warmth of the two) leaves the ex-pair a tension instead of `resolved` | keeps the 3-kinds-and-1-major gate (engine.302 ruling 10); check the meeting pass cannot re-pair ex-spouses as strangers |
| D | Bond lines on the line library: `source:bond` whitelist entry + `primaryFromTags` branch in one commit; five dial fields and flags `dating`, `divorced`, `hasfriend`, `hasmentor`; move the coded lines above to pools; new pools only where moments are not enough | every line approved word for word (agy drafts, es checks); grok unavailable; no money-strain, rent or displacement lines |
| E | Exchanges fire on a fresh confrontation or courtship; city-view tie words | held: not read at the line, own plan later |

**What "cooled" is (read 12-15):** the only thing that lowers a romantic bond is the absence fade (`bondEngine.js:~1003`): a week only one of the pair lived costs `bondFadeOneAbsent` 0.5, neither `bondFadeBothAbsent` 0.7, each x (2 - warmth); an off-record courtship is held (engine.397). Married bonds are type `romantic` with a `Married C<n>` note and fade the same way. C120 dump (`Relationship_Bonds.jsonl`, 880 rows): 11 romantic, all active — 6 married (intensity 8-9, none below 8), 5 dating (3, 6, 7, 7, 9; one `GC:` off-record), 0 divorced; 8 tensions at 4-5. So nothing is cooled today: B and C fire on live only after a pair goes unseen for weeks, and rarely at first. That is the doctrine-11 meaning of cooled (a bond not maintained), not a defect. The chance is a function of how far below its peak the bond has fallen (peak = the closeness the row held at the flip or wedding; nothing to store: use `bondMarriageAt` for a marriage and `bondRomanceAt` for dating), times the dials; no fixed cut-off, zero at no cooling.

**The tension left behind:** it starts at 3 and carries a note, `[Split C<n>]`. Like the truce rule (Task 6 design), a bond with that note takes no automatic weekly feud growth (a plain tension gains 1.5 in a shared week and is a rivalry at 6, two weeks on); it moves only by crossed paths (+0.1) and the two citizens' own thoughts (J2: anger heats), and settles to professional at 2. So "flare later" means a thought or a meeting can heat it, not that every split becomes a feud in weeks.

**Pair meets again:** a `resolved` row is dropped by the loader (`bondPersistence.js:191`), so a clean breakup lets the two bond again as strangers (kept: people do). Ex-spouses do not: a divorce rides aside like a severed row (`relationshipBondsSevered` path), refused at the same doors (`bondExists_`, the meeting key set, the triangle). A split tension is an active row, so it already blocks a new bond.

**Mentorship (read 12-15):** today it is tier disparity of 2 or more with one shared domain, a 15% roll in the new-bond pass (`bondEngine.js:1627-1630`), not dial-driven. Cut A's craft mentorship adds a second lane beside it; the existing lane stays.

**Acceptance (engine.401):**
1. Every new key at neutral: all bond rows, lives and hooks equal PROD vs candidate (cut A-C), bench fire.
2. A: with the dials on, a planted high-outabout pair meets more often and an openness-matched pair clicks one step sooner than the neutral arm; counts printed per arm.
3. B: a planted dating bond at 3 with both partners absent for weeks, `bondBreakupChance` forced 1: it ends, both lives get a line, a calm pair is `resolved` and a hot pair holds a `[Split]` tension at 3; a planted bond at no cooling never ends at any setting.
4. C: a planted marriage cooled below its peak adds exactly one kind; a couple with it plus one non-major kind does not divorce; with it plus two kinds including a major, it does. A bitter pair leaves the `[Split]` tension; the ex pair is refused a new bond for 3 more Cycles.
5. The `[Split]` tension takes no weekly growth and is not a rivalry at 6 on its own.
6. D: a word list approved first; each moved line produces the same text it did (pool row equal to the coded line) or the approved new one; a `bond.*` pool is drawn only for a bond-called moment, never ordinary filler.
7. One arm with the new keys absent: they seed and the same fire reads them.

**Order:** A, then B + C together (both end a bond), then D. Each: wiring card, build in a worktree, test, agy diff review, bench on SANDBOX, PROD.

**Rulings (2026-12-15):** J8 → "Yes, calm part clean, hot leave tension (Recommended)" — a cooled dating bond can end by chance weighted by the pair's dials; both lives get a line; a hot pair keeps a tension; the same bitter-split tension on divorce. J9 → "Yes, one more reason, never alone (Recommended)" (2026-12-15) — a cooled marriage counts as one more divorce kind, never a major. J10 order (open, default stands): es default A, then B + C, then D (A is neutral-by-default and proves the dial plumbing); stands unless he says otherwise.

## Status log

### engine.401 — status (drained from ROLLOUT, 2026-12-15 / S274)

Bonds go deeper (builder 12-10): breakups, bitter divorce, all nine dials in who clicks and clashes, bond lines on the line library. Plan first

## Changelog

- 2026-12-15 (engine-sheet, S864) — engine.401 design written: N3 and the divorce / line-library premises checked at the line (§engine.401 design); five cuts A-E; J8, J9 ruled; build waits on the C121 read.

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
