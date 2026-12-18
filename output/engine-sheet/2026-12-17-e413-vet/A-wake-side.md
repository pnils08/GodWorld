# Vet A — wake-side claims of agy's 2026-12-16 audit

Audit: `output/antigravity/2026-12-16-review-engine-feelings-vs-events.md` (rows: §1 P2, P3, P10; §2.1 all bullets; §3.1 all six rows; §6 wake-side clean list).
Code read at HEAD `93b817f2a` (main). Current line numbers throughout; the audit's numbers are stale for generateCitizensEvents.js (4141 -> 4144 / 5030) and wakePerception.js.
Facts only. Every claim treated as unproven.

## Method and limits

- Strings located by grep; gates found by reading the function and its callers (`grep -rn "fn(" lib scripts phase* utilities dashboard`).
- Data checks: `output/simulation_ledger_snapshot.jsonl` and `output/beats/Relationship_Bonds.jsonl` (dumped 2026-12-13, C120), re-checked against the live pull another vet lane wrote at 2026-12-17 20:13 (`live-Simulation_Ledger.json`, `live-Relationship_Bonds.json`). Every number below matched in both (1082 ledger rows, 880 bonds, same Status counts, same bias / unlived / drive counts).
- The spend-guard hook refused three of my commands that named wake files in a command line (`lib/wakePerception.js`, `scripts/workerWake.js`, `scripts/cron-work-wake.js`, `lib/citizenWakePrompt.js`). I did not route around it. Those files were read with the Read tool or plain grep; nothing in them was run. `loadVoiceTexture` output below is a hand replica (python regex parse of the IDENTITY.md), not a run of the function.
- Context: agy's own commit `d012acd1f` ("strip engine-fired feelings and fix unverified citizen claims") touched several of these strings and was reverted today by `d48637577`. The code read here is the post-revert state, so every string quoted is the pre-agy-edit text.
- Engine.390 (Unemployed is a status) is on PROD at stage 151 but its first catch-up is C122 (DEPLOY_HISTORY line 56: "First live fire C121; catch-up C122"). As of the C120 data: 0 citizens with Status Unemployed, 0 with an UnemployedSinceCycle marker, 0 `[Stumble]` lines anywhere.

## Verdict table

| # | Claim (audit location) | Verdict |
|---|---|---|
| 1 | `friction` -> "a hard squeeze on the money" fires on non-money causes (§1 P2, §2.1 a) | CONFIRMED |
| 2 | `stumble` -> "a stretch without work" fires on any work-setback reflection; employed CEO told it (§1 P2, §2.1 a) | WRONG |
| 3 | `strain` -> "the same strain again" fires on first-week overwork (§1 P2, §2.1 a) | CONFIRMED |
| 4 | biasReadback / S.biasIntents: 15% + coin flip writes biases with no bond check; "Opinions you carry" beside "History with X" (§1 P3, §3.1 row 1) | PARTLY |
| 5 | identityLine "out of work and looking" on hospitalized / critical / business owner (§1 P10, §2.1 b) | PARTLY |
| 6 | livedEventsFrom hardcodes "someone close to you" for any bond type on a death (§1 P10, §2.1 c) | CONFIRMED |
| 7 | same bullet: "People you have history with: <Deceased>, someone you butt heads with" (§2.1 c) | WRONG |
| 8 | stationLine regex tells ordinary Tier-3/4 owners, managers, coaches "People in this city know your name" (§1 P10, §2.1 d) | CONFIRMED |
| 9 | MILESTONE_TAGS omits Divorce -> "You're divorced" beside "Your life so far: married X" (§1 P10, §2.1 e) | CONFIRMED |
| 10 | POLES.drive[3] "working themselves thin" on a Retired citizen (Vinnie Keane, drive 100) (§1 P10, §2.1 f) | CONFIRMED (drive is 94, not 100) |
| 11 | POLES.composure[0] "sleeps badly" asserts sleep not tracked in ledger (§2.1 f) | PARTLY |
| 12 | citizen-wake rippleLine fabricates "they seemed preoccupied" on blank affect (§2.1 g) | CONFIRMED |
| 13 | provocationBank `leisure_spot` has no dayparts, fires 7:30 AM "After a day as a <Role>" (§2.1 h) | CONFIRMED |
| 14 | provocationBank `workOf` omits injured / recovering (§2.1 h) | CONFIRMED |
| 15 | hospitalized citizens still get the "where do you go to feel like yourself" question (§2.1 h) | ALREADY FIXED (work premise removed 12-14) |
| 16 | work-wake `proj-health-center` "A building site treats nobody" false once INIT-005 opens (§2.1 i) | CONFIRMED (already false since C109; pack is dead-letter) |
| 17 | work-wake `player-mark-aitken` "pending free agent" false if he trades (§2.1 i) | CONFIRMED (ledger already says Colorado Rockies) |
| 18 | work-wake voiceNotes Elena "quietly frustrated" / Varek "impatient", "who is slow" / Aitken "contract question sits under everything" (§3.1 row 3) | PARTLY |
| 19 | resonanceRecall unlived: "Sometimes you still think about ..." (§3.1 row 2) | CONFIRMED |
| 20 | nextChapter.js:81 "Someone asked you this week, and it has stayed with you" reaches [Question] wakes (§3.1 row 4) | WRONG |
| 21 | citizenDials TAG_WORDS setback / transgression / resisted / money reach all citizen wakes via thrown() (§3.1 row 5) | CONFIRMED |
| 22 | wake voice texture injects standing mood/plot lines from IDENTITY.md (Varek "blunt and impatient", Vinnie "Twilight, refused as a verdict") (§3.1 row 6) | PARTLY |
| 23 | §6 `scripts/workerWake.js` clean ("inherits identityLine only") | PARTLY |
| 24 | §6 `scripts/seatWake.js` clean ("inherits identityLine only; data blocks 1-8 clean") | PARTLY |
| 25 | §6 `lib/spotPick.js` clean | CONFIRMED |
| 26 | §6 `scripts/undockedShowRecord.js` clean | CONFIRMED |
| 27 | §6 `lib/citizenWakePrompt.js` WAKE_FRAME clean | CONFIRMED |
| 28 | §6 `lib/citizenWakePrompt.js` loadEditionSlice clean | WRONG |

Counts: CONFIRMED 16 (1, 3, 6, 8, 9, 10, 12, 13, 14, 16, 17, 19, 21, 25, 26, 27). WRONG 4 (2, 7, 20, 28). PARTLY 7 (4, 5, 11, 18, 22, 23, 24). ALREADY FIXED 1 (15). Total 28.

---

## 1-3. citizenDials TAG_WORDS friction / stumble / strain -> wakePerception.renderStanding (§1 P2, §2.1 first bullet)

Strings present: `lib/citizenDials.js:123` (`friction: 'a hard squeeze on the money', strain: 'the same strain again', stumble: 'a stretch without work'`), read by `thrown()` (`:148`), appended at `lib/wakePerception.js:1104-1105` as "What the last stretch threw at you: <words>.".
Callers of renderStanding: `lib/citizenWakePrompt.js:59`, `scripts/citizenVoice.js:365`, `scripts/citizen-exchange.js` (the `${standing}` in its system turn, line 142). So it reaches the daily wake, seat-file interviews and exchanges.

Gate on what is shown (applies to all three words): `renderStanding` calls `dials.thrown(entry.life)` (`wakePerception.js:1104`) and `entry.life` is the 5-line tail (`lifeTailOf`, `wakePerception.js:827`, `:851`): up to 3 newest salient lines, then the newest texture lines to fill 5 (`lifeTailPlain`, `:746-751`; Friction / Strain / Stumble are not in `SALIENT_TAG` at `:732`, so they ride in the 5-minus-salient texture slots, 2 to 5 of them). `thrown()` keeps lines within 2 cycles of the newest stamped line in that tail (`THROWN_LOOKBACK = 2`, relative to the tail, not to the current cycle), takes the bracket tag only (`citizenDials.js:157-163`), maps it through TAG_WORDS (a graded tag such as `Money-Composure-Down-S` reads as `money`), caps at 4 words, dedups by word. It never reads the line's text, so the pressure cause is lost.

### 1. friction — CONFIRMED
- Who writes `[Friction]` (all verified at the writer):
  - rent pressure: `migrationTrackingEngine.js:254` (gated on rent burden over `dialFrictionRentBurden`)
  - debt pressure: `generationalWealthEngine.js:570` (debt >= `maneuverRetreatDebt`)
  - hood pressure: `runNeighborhoodEngine.js:711` (hood crime index over the bar, engine.403)
  - chaos cars (`lifeHistoryTag: 'Friction'`): `chaosCarsConfig.js:182` pulled_over_warning (cop car), `:266` vital_document_delivered (mail truck), `:306` traffic_jam, `:340` signal_failure, `:343` door_fault_holds_the_line, `:344` platform_overcrowding, `:345` medical_hold_on_board (BART)
  - crime victim `disorder`: `crimeVictimEngine.js:40` (`disorder: 'Friction'`)
- No wealth or debt gate anywhere between those writers and `thrown()`.
- Data (C120): 45 `[Friction]` lines sit within 2 cycles of their citizen's newest stamped line in the full LifeHistory cell; 7 are rent/debt pool text, 38 are other causes. (Upper bound for what the wake shows: the wake sees only the 5-line tail.) Two instances match the audit's shape: POP-00335 Imie Calero (Income 166,600, DebtLevel 0) and POP-00483 Jace Robinson (Income 197,657, DebtLevel 0), both carrying the hood line "heard the rent talk on the block turn sharp". No one at $250k.
- Input -> output: yes, a debt-free high earner with any non-money Friction line in the tail is told "a hard squeeze on the money". For rent/debt-caused Friction the phrase is on topic.
- Introduced: `86ec799b6` 2026-09-08 "S438 [engine-sheet] engine.180 cut locally (builder go) — the cron reads the game: thrown()/stance()/postureChangedCycle() in lib/citizenDials, the standing line carries what the last stretch threw (words, never a digit) ...". Pressure tags themselves: `4ce18ac54` 2026-09-08 "engine.176 + engine.177 cut locally (builder go) — the dials get a feed and a negative pole".

### 2. stumble — WRONG
- The audit's route (a work-setback reflection classified `Stumble`, `lib/reflectionClassifier.js:66`) writes no `[Stumble]` line. A classified reflection goes to Reflection_Intake; the engine drain (`utilities/compressLifeHistory.js:850` -> `citizenMemory.js accreteReflectionsIntoBase_`) moves DialState base only and marks the intake row applied. grep of lib scripts phase* utilities for any writer of a `[Stumble]` line finds exactly one: `emitPressureTag_` with cause `unemployed` (`utilities/citizenDialMap.js:507` `PRESSURE_FIRST unemployed: 'Stumble'`), called only at `runCareerEngine.js:2264`.
- That caller loops the unemployed pool (`runCareerEngine.js:1931-1950`): Status Unemployed, no EmployerBizId, age 18-64, tagged, not laid off this cycle.
- Employed CEO / official told "a stretch without work": only if the citizen was Unemployed in the 2-cycle window ending at the newest stamped line of their tail and was hired since. In that case the phrase is literally what happened to them. It is not reachable by an employed citizen who never had the status.
- Current state: 0 `[Stumble]` lines in any LifeHistory cell (live pull 12-17); 0 Status Unemployed; engine.390 catch-up is C122, so the word is dormant until then.
- Introduced: TAG_WORDS `86ec799b6` (above); the Stumble tag for unemployment `4ce18ac54`.

### 3. strain — CONFIRMED
- `utilities/citizenDialMap.js:507`: `PRESSURE_FIRST = { ..., overwork: 'Strain' }` with comment "engine.182: overwork is a slow burn, Strain from the first week". `emitPressureTag_` (`:600`) writes `[Strain]` on the first overwork breach; `thrown()` maps the tag to "the same strain again" with no check that an earlier Strain exists.
- Gate on overwork: `runCareerEngine.js` loop gates `:1558-1592` (ClockMode ENGINE, Tier 3 or 4, not UNI / MED / CIV, age >= 18, CareerStage and Status not retired, not traded / pending / detained / deceased, not out of work), the hospitalized / critical branch at `:1593-1617` (see its `continue`), `careSkip393` (`:1622`, `:1639`: injured / serious-condition / recovering write no Strain); odds `:1637` = `dialHigh_(drive, 2) * (1 - dialHigh_(composure, 1))` (the code comment: drive 0 at 70, half at 80, sure at 90; composure sure at 50 and under, half at 60, 0 at 70). 51 of the 56 Strain lines within 2 cycles of newest (C120) are overwork-pool text, 5 are ongoing rent/debt/hood.
- The word is accurate for ongoing Strain of any cause; wrong-sounding only for the first overwork week.
- Introduced: `0ad78634b` 2026-09-08 "S438 [engine-sheet] engine.182 cut locally (builder go: 'what does that trait do?') — ambition costs: overwork emits Strain every cycle drive +2 sits with composure <= 0 and never adapts ...".

---

## 4. biasReadback / S.biasIntents (§1 P3, §3.1 row 1) — PARTLY

Present: `lib/resonanceRecall.js:147` `biasPhrase` ("You've never trusted X" `:153`, "You don't much care for X", "You think highly of X", else "You've got a soft spot for X"); `:158` `biasReadback`; rendered at `lib/citizenWakePrompt.js:67-69` as "Opinions you carry: ...". Only `citizenWakePrompt.js` calls biasReadback (used by citizen-wake and seat-file interviews via citizenVoice; `citizen-exchange.js` does not include it).

What the code does that differs from the audit's sentence:
1. "15% chance + 50/50 coin flip ... writes MemoryRegisters.biases" — no. `generateCitizensEvents.js:4144` (`chanceHit(0.15)`) only adds two candidate lines to that citizen's event pool (`:4144-4158`, weights 1.0 / 0.95, sign `chanceHit(0.5)` at `:4147`). The intent is queued only when one of those lines is DRAWN as the citizen's event (`:5016-5031`, comment: "pooled-but-not-drawn leaves no trace"). The drawn line is also written to the citizen's LifeHistory ("heard X's name twice in one day and decided they didn't much care for them"), so an event stands under the opinion.
2. Target: `publicFigures` (`:836-850`) = ledger rows with UsageCount >= 8, cap 15, ledger order, not deceased / traded / pending. No Relationship_Bonds read in that block — the audit's no-bond-check point is right.
3. The phrase strength: `foldBiasIntents_` (`utilities/compressLifeHistory.js:1835`) starts a new target at s = +/-1 and adds 0.5 per same-sign draw. "Never trusted" needs s <= -2 (three same-sign draws); one draw reads "don't much care for" (negative) or "soft spot for" (positive).
4. The readback shows an opinion only when the target's name appears in the UNfenced perception text (`resonanceRecall.js:162,167`, `hay.indexOf`), which includes the citizen's `bondsLine` (`citizenWakePrompt.js:68`). So a bonded public figure is exactly the case where both lines appear; the code permits "People you have history with: X, a close friend" + an opinion line on X.
Data (C120, 12-13 dump and 12-17 live): 31 citizens / 32 bias records; s values {+1: 16, -1: 15, -1.5: 1}. Zero records at |s| >= 2, so "never trusted" and "think highly of" have no current holder. Zero of the 32 targets is a bond partner of the holder. The audit's contradiction is reachable by code; not present in the data now.
Introduced: pool and intent `8ebdf6ece` 2026-07-02 "S283 [engine-sheet] seams Task 6 (B1): bias intents + fold — opinions persist and evolve"; readback `33feb8699` 2026-07-02 "seams Task 7 (B1 read): bias readback in wake prompt — carried opinions surface when perception mentions the target"; the "Opinions you carry" line in its current file `c4260bb48` 2026-11-25 (pipeline.111, moved unchanged).

---

## 5. identityLine "out of work and looking" (§1 P10, §2.1 b) — PARTLY

- Present: `lib/wakePerception.js:337`. Condition `c.outOfWork && (!of || !of.title)`; `c.outOfWork = outOfWorkOf390(Status, UnemployedSinceCycle)` (`:306`, same rule as `utilities/unemployment.js:31 outOfWork_`): true when Status is Unemployed OR the UnemployedSinceCycle cell holds a whole number > 0.
- Hospitalized / critical: engine.390 deliberately lets a citizen in a hospital or custody keep that Status while the marker records out-of-work (`utilities/unemployment.js` header: "A citizen in hospital or custody keeps the hospital's / court's Status; UnemployedSinceCycle > 0 is what says they were out of work"; `runCareerEngine.js:1590` same). So a hospitalized citizen is told "out of work" only when the engine's own record says they were out of work — the audit's contradiction (hospitalized = not out of work) is not what the code does. A hospitalized citizen with no marker (POP-00174, hospitalized, SELF_EMPLOYED, no marker) gets the ordinary line.
- "and looking": the words are fixed text. The engine writes job-search texture ("another week of applications and no callback", `citizenDialMap.js:631`) only for the Status Unemployed pool (`runCareerEngine.js:1931-1950` builds the pool, `:2264` emits the tag), so for an out-of-work-in-care citizen the "looking" half has no record behind it.
- Business owner: `ownsSentence` is appended in the same branch (`:337` `${owns}`), so an out-of-work owner reads "out of work and looking ... You own X." Possible only for a citizen who is Unemployed AND listed as owner on Business_Ledger.
- Current data: 0 citizens match (no Unemployed, no marker); first rows appear at the C122 catch-up.
- Introduced: `7dfb54bd4` 2026-12-10 "engine.390 (branch): agy diff review SHIP-WITH-FIXES folded, each claim read at the code. [engine/sheet]".

## 6-7. livedEventsFrom / renderLivedLine (§1 P10, §2.1 c)

### 6. death line — CONFIRMED
- `lib/wakePerception.js:1170 livedEventsFrom`, bonds loop `:1227-1235`: takes every `Relationship_Bonds` row with Status active that names the deceased, no BondType filter and no intensity floor, sorts by intensity, `add(x.p, 'bond')` (`:1234`). `renderLivedLine` (`:1244`) maps `rel: 'bond'` to the fixed phrase `'someone close to you'` (`:1251`), and the no-name fallback also says "someone close to you died" (`:1252`). Candidate order is spouse, household, parent (deceased's ChildrenIds), child (ParentIds), then bonds; any one of them gets the line when drawn.
- Bond state on death: nothing closes bonds on death. `grep` of phase* for bond closure at death finds none; bondEngine skips deceased only when building its name lookup (`bondEngine.js:482`). Data: 13 active bonds whose partner is off the ledger (friendship 8, neighbor 2, professional 2, romantic 1; intensities 2.5-9.15). Zero of them is rivalry or tension. Whether those 13 partners are dead or traded is not in the dump. Active rivalry (55) and tension (8) bonds exist, so the path exists; no current instance.
- Same code tells a neighbor-type or professional-type partner "someone close to you died".
- Introduced: `4681760d1` 2026-10-14 "pipeline.73 step 1: the lived wake slot — news-grade life events wake their citizen the week they happen".

### 7. "People you have history with: <Deceased>, someone you butt heads with" — WRONG
- `loadBonds` (`wakePerception.js:440`) resolves a partner's name only from live Simulation_Ledger rows (`nameOf`, `:459-464`) and `continue`s on an unresolved POPID ("anti-confabulation: never invent a name", `:474`). Dead citizens leave the ledger in Phase 11 of the death cycle (`phase01-config/godWorldEngine2.js:1002` and `:2721`, `archiveCitizenExits_` in `utilities/archiveCitizenExits.js:181`, gated by World_Config `citizenArchiveEnabled`); live World_Config reads `citizenArchiveEnabled = 1` (read 2026-12-17), the C120 and live ledgers hold 0 rows with Status deceased, and the one Death row in the window (POP-00846) is not on the ledger. So the deceased is not named in the history line at wake time. (Possible only if the flag were 0 or in the gap between a death and the Phase-11 move.)
- The livedEventsFrom half takes the name from Citizen_Archive (`src.archive`, `:1199`), so that line does name the dead.

## 8. stationLine (§1 P10, §2.1 d) — CONFIRMED

- `lib/wakePerception.js:251-260`; regex at `:256`: `\b(Mayor|Council|Chief|Director|Deputy Mayor|District Attorney|Founder|Owner|General Manager|Manager|Coach|A's|Oaks)\b` tested on `c.occ` (RoleType). `known = holdsOffice || tier 1-2 || feedNamed || regex`; known -> "People in this city know your name and what you do; that is part of your day, not a thing you perform. You are not a writer." Callers: `citizenWakePrompt.js:98`, `citizen-exchange.js:142`, `citizenVoice.js:398`.
- The regex is tested on `c.occ`, which is the ledger's RoleType (`wakePerception.js:788`, no `Occupation` column exists). Data (C120 ledger, live pull matches): 193 RoleTypes match; by tier 1: 19, 2: 21, 3: 45, 4: 108. Tier-4 examples that match on a generic token only: POP-00169 Brie Harris "Flower Shop Owner", POP-00339 Kaila Nguyen "Pupuseria Owner", POP-00532 Marcus Whitfield and POP-00631 Derry Webb "Youth Basketball Coach". POP-00617 Eleanor Rivera "BART Station Manager" matches at Tier 3 (audit called it Tier-4). The audit's literal "Taqueria Owner" is an EconomicProfileKey, not a RoleType (5 Tier-4 citizens carry it, e.g. POP-00339, POP-00625; their RoleTypes "Pupuseria Owner" / "Restaurant Owner" match the same `Owner` token); "Youth Soccer Coach" is neither a RoleType nor an EconomicProfileKey on the ledger (a "Youth Baseball Coach" Retired Tier-2 POP-00129 and the basketball coaches exist).
- Introduced: `0421689d4` 2026-11-10 "pipeline.110: role citizens wake as themselves (builder 11-10: 'Make them be the citizen they wake as ...')" — commit body: "stationLine replaces 'ordinary person' for citizens of station in the daily wake and interviews". The office-holder branch carries the code comment "builder 2026-11-14: 'Yes this approved'"; no ruling text found on the regex words.

## 9. MILESTONE_TAGS / loadLifeArc (§1 P10, §2.1 e) — CONFIRMED

- `lib/wakePerception.js:57` `MILESTONE_TAGS = /^(Wedding|Birth|Retirement|Graduation|Stabilized|Health)$/i` (comment: "Death omitted: incoherent for a living reflector"; Divorce is not mentioned); `loadLifeArc` (`:59`) returns the text of the highest-cycle LifeHistory_Log row with a milestone tag; rendered `citizenWakePrompt.js:71` "Your life so far: <text>.".
- Divorce is written to LifeHistory_Log with tag `Divorce` (`householdFormationEngine.js:1288-1289`, via `bondEngine.js:2264 appendBondLifeLine_`; two such rows at C119 in the dump), and `loadFamily` says "You're divorced" (`wakePerception.js:562`). Wedding text is "married <name>; a household begins in <hood>" (`bondEngine.js:2782`).
- So a divorced citizen whose newest milestone-tag row is the Wedding gets both. 118 ledger citizens are MaritalStatus divorced. Whether any current one has no later Birth / Retirement / Graduation / Stabilized / Health row cannot be read from the 2-cycle dump (the Wedding rows of the two C119 divorcees have aged out of their cells).
- Introduced: `20f566dcc` 2026-07-06 "S300 [engine-sheet] engine.48 T5+T9 — wakePerception extraction + citizenVoice offload CLI" (moved from citizen-wake).

## 10-11. POLES drive[3] / composure[0] (§1 P10, §2.1 f)

### 10. drive >= 80 "can't switch off, working themselves thin" on Retired — CONFIRMED
- `lib/citizenDials.js:22`; `phraseFor` / `disposition` (`:70`, `:92`) look at dial value only; rendered "Your temperament: ..." (`citizenWakePrompt.js:98`; also workerWake / seatWake via whoTheyAre, see 23-24). No Status gate.
- POP-00001 Vinnie Keane, Status Retired: base drive 94.6, mood -0.6 -> current 94 (audit says 100; the band is the same). Counts (C120 live): drive >= 80 on 92 Active, 3 Retired, 0 hospitalized / injured.
- Introduced: `0ad78634b` 2026-09-08 engine.182 ("builder go: 'what does that trait do?'" ... "top-drive / bottom-composure words read as a cost").

### 11. composure < 20 "frayed, feels everything hard and sleeps badly" — PARTLY
- Phrase present `citizenDials.js:26`, same commit `0ad78634b`. Simulation_Ledger has no sleep column (header list read). The phrase is a fixed temperament descriptor, like every POLES entry; it is not derived from a sleep record.
- Zero citizens are under composure 20 (C120 live: all 1082 rows, `comp20: 0` in every Status group), so the phrase reaches no prompt today.
- Related fact: the engine itself writes a sleep line, `[Money-Composure-Down-M] the debts crossed a line this week — sleep comes harder now` (`generationalWealthEngine.js:523`, gated debt >= 5), so a sleep claim is already in the engine's life lines for that cause; no sleep value is stored.

## 12. citizen-wake rippleLine (§2.1 g) — CONFIRMED

- Read side `scripts/citizen-wake.js:421-430`: `seemed = String(e.affect||'').toLowerCase()`, then `; they seemed ${seemed || 'preoccupied'}.` for any value other than 'flat' (`:428`), so a blank affect renders "they seemed preoccupied" and any recorded affect word renders as "they seemed <that word>".
- Write side `:626`: `affect: cls.affect || ''`, inside the `for (const bp of bondHits)` loop at `:625`, which sits OUTSIDE the `if (cls.event || cls.affect)` intake guard (`:608`; the else branch at `:615` logs "classifier off-vocab/err, intake skipped"). `cls.affect` is null on a classifier error or an off-vocab reply (`lib/reflectionClassifier.js:112` "off-vocab (affect=null) — that null is the classifier-drift tripwire", `:303`, `:306`). So the ripple is written with a blank affect whenever the reflection names a bonded citizen and the classifier returns no affect.
- Current state file `logs/citizen-ripple-state.json` (12-17): 5 entries, 0 blank (Content 2, Anxious 2, Sad 1). So the fabricated word has no live instance at the moment.
- Introduced: "they seemed" `d1611b001` 2026-07-11 "engine.48 T1-T4: citizen-loop deepening — selection, voiced slot, edition flywheel, ripple register (S312)"; the flat branch added by `b426c40c8` 2026-11-17 engine.347 Task 4.

## 13-15. provocationBank leisure_spot / workOf (§2.1 h)

Context: both were rewritten 2026-12-14 (`900e1f41d` pipeline.135 Tasks 2-4 "DRAFT words"; `14b190aeb` "agy diff review ... #3 no working-day question in a hospital bed or critical / serious condition"). The audit is dated 12-16.

### 13. leisure_spot has no dayparts — CONFIRMED
- `lib/provocationBank.js:280`: `{ id: 'leisure_spot', tier: 3, route: 'culture', latches: always, fill: ... }` — no `dayparts` key (compare `leisure_night` `dayparts: ['evening','night']`, `block_notice` `['morning','midday','afternoon']`). `tierPool_` (`:349`, the check at `:353`) only excludes a type when it has `dayparts` and the current one is absent.
- It is tier 3 = the floor pool, drawn only when the life pool (tiers 1-2) has no candidate (`selectProvocation` `:376`, `POOLS` `:366`). Citizen wakes run at 07:30 morning, 12:30 midday, 21:30 night (crontab). Fill when `workOf` returns a non-office title: "After a day as a <title>, where in <nh> do you go to feel like yourself? ..." — so at a morning wake the sentence says "after a day as". The wake log lines `provocation=leisure_spot ... wake=<x>` (rotated `logs/citizen-wake.log.1-4.gz`, 2026-11-16 to 2026-12-12) show 17 draws: morning 4, midday 4, evening 4, night 5 (e.g. POP-01020 morning 2026-12-01, POP-00532 morning 2026-11-25); the live log (2026-12-13 to 12-17) has 0.
- Introduced: "After a day as" `1a2264920` 2026-06-26 "S273 [engine/sheet] research.19 T5 — varied-provocation question bank + 5 distinct dayparts"; the current workOf-conditioned wording `900e1f41d`.

### 14. workOf omits injured / recovering — CONFIRMED
- `provocationBank.js:121-130`: excludes resident / retired / former / student titles, Status retired, `outOfWork`, age < 14, and (`:128`) `/^(hospitalized|critical|serious-condition)$/`. Status injured and recovering are not in it, so an injured or recovering citizen with a RoleType gets the "After a day as a <role>" form when leisure_spot is drawn. (Care groups in the engine: injured, serious-condition, recovering; 1 injured citizen on the C120 ledger, POP-01027.)

### 15. hospitalized still get the question — ALREADY FIXED
- Since `14b190aeb` (2026-12-14) a hospitalized / critical / serious-condition citizen's `workOf` is null, so leisure_spot uses the second branch: "When the day is your own, where in <nh> do you go to feel like yourself? Go there in your mind for a minute." No work premise. The question is still asked (floor pool only), which is the behaviour the audit describes; the premise the audit's contradiction needs was removed two days before the audit.

## 16-18. work-wake-packages.json (§2.1 i, §3.1 row 3)

How the file is used: `scripts/cron-work-wake.js` (cron `18 20 * * 2,4`), registry packs use `promptContract.roleLine` + `voiceNotes` verbatim (`buildWorkPrompts`, `:442-443`); auto packs add the dial disposition (`voiceNotesFor`, `:295`), registry packs do not. `selectDue` (`:416`, filter at `:431`) drops any pack whose `office` has a worker fill (`workerWake.hasFill`; `LIVE = new Set(Object.keys(FILLS))`, `workerWake.js:675`), done 2026-11-15 `a67df2cfb`.

### 16. proj-health-center (line 75) — CONFIRMED (text false since C109; dead-letter)
- `scripts/work-wake-packages.json:75` voiceNotes "A building site treats nobody, and you say so."; roleLine line 74 "the build: contractors, permits, the gap between a funded clinic and an open door."
- INIT-005 Temescal Community Health Center on the tracker (dump C120): ImplementationPhase `operational`, MilestoneNotes "C109: opened — construction complete, open to the public." So the "building site" premise has been false since C109.
- Reachability: office `PROJ-HEALTHCTR` has a worker fill (`workerWake.js:455`), so `selectDue` skips this pack; `logs/work-wake-state.json` last wake for POP-00792 (Bobby Chen-Ramirez, Health Center Project Director) is cycle 115 (`wokenCycle` key `POP-00792:thu`) (a Thursday pack wake, after the C109 opening, before the 11-15 switch to workers). Reachable only by a forced `--pack`.

### 17. player-mark-aitken "pending free agent" (line 251) — CONFIRMED
- Ledger POP-00003 Mark Aitken: RoleType "First Baseman, Colorado Rockies", Status Active, ClockMode GAME; LifeHistory carries `Y3C13 [Sports-Moved] packed a bag with the news still settling`. The pack's roleLine still reads "first baseman for the Oakland A's — an icon here, and a pending free agent."
- Pack is `active: true` with office ATHLETE-AS (`work-wake-packages.json:210`; ATHLETE-AS has no worker fill in `workerWake.js` FILLS, so `selectDue` does not drop it). `logs/work-wake-state.json` `wokenCycle`: `POP-00003:tue` 117, `POP-00003:thu` 117. `logs/cron-work-wake.log:18` (Tue 2026-12-15 20:18 run) and `:205-206` (Thu 2026-12-17 20:18 run, cycle 120): "player-mark-aitken: no pack data this cycle — skipped". A citizen reflection in `logs/citizen-wake.log:121` reads "Mark Aitken gone to Colorado for $21 million".
- Introduced: `8eb58b9a6` 2026-09-19 "kimi: civic.34 work-wake packs — cron work-day reflections for working citizens ..." (both strings).

### 18. personality words in registry voiceNotes (lines 100, 252, 276) — PARTLY
- Strings present: Elena Soria Dominguez, POP-00791 (`proj-transit-hub`, Transit Hub Planning Lead) "Planner's precision, quietly frustrated" (`:100`, introduced `1ddcf92fa` 2026-09-20 civic.38 Task 9); Aitken "The contract question sits under everything" (`:252`); Varek "Forward-leaning, blunt, impatient, a builder who closes" and "who is slow" (`:276`, introduced `0421689d4` 2026-11-10 pipeline.110).
- Reach: Elena's pack never wakes (PROJ-TRANSITHUB has a worker fill; last pack wake cycle 115). Varek's (office FOUNDER-CIVIS, no fill) woke at C120 (`logs/cron-work-wake.log:222` "woke POP-00789 Elias Varek — FOUNDER-CIVIS | nodes=own-company cycle=120", Thu 2026-12-17 20:18 run; `wokenCycle` `POP-00789:tue` 120 and `:thu` 120). Aitken's: eligible but skipped on both most recent runs (no data, see 17).
- Dial check, live ledger: Varek disposition = "can't switch off, working themselves thin; magnetic, center of every room; curious, open to new things; often out in the neighborhood; slightly on edge" — no warmth or composure phrase that contradicts "blunt". Registry packs carry no `dispositionOf` call; auto packs do (`cron-work-wake.js:302-303`).

## 19. unlived "Sometimes you still think about ..." (§3.1 row 2) — CONFIRMED

- `lib/resonanceRecall.js:120-139`: `UNLIVED_PHRASE` (relocation / incomefitmove "the version of you that stayed", divorce "the life that marriage might have been", retirement "your working years", careershift "the work you left behind", businessclose "the business that didn't make it"; unmapped tag "a path not taken") and `unlivedCandidates` (`:129`) -> "Sometimes you still think about <phrase> — back when <u.txt>".
- `u.txt` is the actual recorded event text (capture in `compressLifeHistory.js` `foldAgedOutEntries_`, header comment: "paths not taken, persisted as the ACTUAL recorded event"). The prefix is the engine's assertion that the citizen still thinks about it; no record of that thought exists.
- Reach: callers `scripts/citizen-wake.js:441` and `scripts/citizenVoice.js:320` pass them as `extraCandidates` into `selectMemories` (`wakePerception.js:635`), where they compete with the citizen's own page reflections for the block "What's been on your mind lately, from your own private reflections" (`citizenWakePrompt.js:80`), fenced.
- Data: 92 citizens hold unlived entries (Relocation 73, Retirement 20, Divorce 2). Example: POP-00001 "Retirement | retired from the A's, announced C115 ...".
- Introduced: `06fcb97a7` 2026-07-01 "S282 [engine-sheet] seams Task 4 (B4xB2xB3): resolved tensions + unlived entries join recall candidates".

## 20. nextChapter.js:81 (§3.1 row 4) — WRONG

- String present at `lib/nextChapter.js:81` inside `questionFrame` (`:78`). `grep -rn questionFrame` over the repo (excluding worktrees and output): the definition, the export (`:195`) and `scripts/nextChapter.test.js:53,60,61`. No production caller.
- The [Question] wake path: `citizen-wake.js:381-388` takes the question text off the citizen's life line (`nextChapter.questionFromLines`) and passes it as `questionText` to `buildVoicePrompts`, which sets the user turn to `${WAKE_FRAME}. ${questionText}` (`citizenWakePrompt.js:118-121`, comment "builder 2026-11-21: 'The question is to wake them to that question' — no job pick, no MOVE line"). The "Someone asked you this week, and it has stayed with you" frame never reaches a prompt.
- Introduced: `506ca6b28` 2026-11-08 "engine.338 Task 3: the wake's choice — the builder asks, the citizen decides, the door applies. lib/nextChapter.js (pure) ...".

## 21. TAG_WORDS setback / transgression / resisted / money (§3.1 row 5) — CONFIRMED

- `lib/citizenDials.js:124-128`: `setback: 'a real setback'`, `transgression: 'a line you crossed'`, `resisted: 'a temptation you turned down'`, `money: 'a money week that mattered'`. Reach and gates as in 1-3 (renderStanding callers; tail; 2-cycle window; tag only). `SALIENT_TAG` (`wakePerception.js:732`) contains Setback, `Transgression-(Petty|Serious|Grave)` and Resisted, so those three hold tail slots; Money is not in it, so `[Money...]` rides as texture like Friction / Strain. `thrown()` reads `Money-Composure-Down-S` etc. as `money` (graded-suffix strip, `citizenDials.js:157-160`). Writers: Setback from chaos cars (`chaosCarsConfig.js:181` ticket, `:267` lost_package, `:305` parking_ticket) and crime victim property (`crimeVictimEngine.js:40`); Money from `generationalWealthEngine.js:506,510,517,523` ("an unplanned $N week — savings took the hit", "the bad week cost more than the savings could hold — borrowed to cover it", "a windfall landed — $N, banked", "the debts crossed a line this week — sleep comes harder now") and `judicialLifecycle.js:444,490`; Transgression / Resisted from `runConductEngine.js` (header lines 12-18).
- Introduced: `86ec799b6` 2026-09-08 (same as 1).

## 22. voice texture from IDENTITY.md (§3.1 row 6) — PARTLY

- `scripts/cron-work-wake.js:281-293 agentIdentityNotes` reads an office agent's IDENTITY.md: the first non-header paragraph of "## Who You Are", "How you decide: <Decision signature>", the first paragraph of "## Voice" (unless it starts "Past commitment"), capped 700 chars (auto office packs only; registry packs and players have none). `lib/wakePerception.js:697-717 loadVoiceTexture` reads ONLY `.claude/agents/citizen-voice-*/IDENTITY.md` (4 agents: benji-dillon, deacon-seymour, elias-varek, vinnie-keane), the bolded leads of "## Your Voice" plus the Tone range line, capped 300 chars; rendered "How you talk: ..." (`citizenWakePrompt.js:87`) and, for work wakes, `cron-work-wake.js:300`.
- Hand replica of the Varek and Vinnie outputs (python parse of the files): Varek "... Blunt, impatient, out in front. Tone: visionary-but-concrete -> systems-fluent -> blunt and impatient -> frontier-pusher ..."; Vinnie "... Useful over adored; Twilight, refused as a verdict. Tone: plain-spoken-grounded -> ...". So both quotes in the audit reach a prompt for those two citizens.
- Differences from the audit's wording: it is authored voice for four named citizens, labelled as speech habits (code comments `wakePerception.js:694-696` "cadence, verbal habits, motifs ONLY" and `:708` "habits, not biography"), not a general injection from `.claude/agents/*`; the cron-work-wake read covers office agents. The mood / plot classification is the audit's.
- Introduced: `045fc4434` 2026-07-11 "engine.48 T10-T13: anti-flattening — card anchor, speech texture, salient tail, spousal bonds (S312)"; cron-work-wake use `0421689d4` 2026-11-10.

## 23-28. §6 wake-side "clean" list

### 23. scripts/workerWake.js — PARTLY
- Strings the file builds for the worker: the per-office JOBS sentences (`:611-629`, e.g. "You run the city's fire service. Your job is to answer for its record ..."), RECORD_DUTY (`:633`), report / answer tasks (`reportTask` `:641`, `ON_RECORD` imported by seatWake), memory lines "(Cycle N) <their own entry>", data-block titles, tool descriptions. None says how the worker feels; role facts come from the office map; the rest reads records. Clean holds for these.
- "Inherits identityLine only" is incomplete: `whoTheyAre` (`:140-150`) returns `identityLine(...) + ' Your temperament: ' + disp + '.'` (`:149`). Every worker therefore gets the POLES temperament phrases (rows 10-11 reach workers).
- Also: JOBS text for STAFF-BAYLIGHT says "the boom in the neighborhoods around it" (`:617`) — a city-state statement, not a citizen claim.

### 24. scripts/seatWake.js — PARTLY
- `jobSentence` (`:119-127`): "You hold District N ... Your approval is your district's judgment of you ... Spend your week on what will benefit your district ... Keep any initiative in your name moving; one that sits too long without progress stalls." (comment: words approved as drafted, builder 2026-12-14). Block texts are record rows; "None is in your name yet" (`:379`) is derived from the initiative list. No feeling strings found in the long-string scan of `:215-591`.
- Same inheritance note as 23: `systemTurn` (`seatWake.js:133`) opens with `who.line` from `W.whoTheyAre` (`:139`, `:188`), which carries the temperament line.

### 25. lib/spotPick.js — CONFIRMED (clean holds)
- Only citizen-facing string: `askBlock` (`:72-78`) "Places in <hood>: <name> (<sector>); ... If one of these is your regular place — where you actually go — say so ... If none of them is, leave that line out." List = Business_Ledger food / retail rows in the citizen's hood. Conditional, no feeling, no claim about the citizen.

### 26. scripts/undockedShowRecord.js — CONFIRMED (clean holds)
- `showBlock` (`:309`) returns '' when the citizen has no recorded nights. Otherwise "You have flown on UNDOCKED, the show the city watches." plus one line per night from the log's own fields ("<Day> night, you <clauses>.", e.g. "got stopped for a customs inspection", "never got the ship moving") and their captain's log quoted. Everything is gated on a night record; "the show the city watches" is a statement about the show.

### 27. lib/citizenWakePrompt.js WAKE_FRAME — CONFIRMED
- `:16-22`: "It is early morning / the middle of the day / mid-afternoon / evening / late night" — time of day from the wake argument.

### 28. lib/citizenWakePrompt.js loadEditionSlice — WRONG
- `:24-50` reads `editions/cycle_pulse_edition_<N>.txt` only (`/^cycle_pulse_edition_(\d+)\.txt$/`, `:28`), picks the highest N <= cycle. Since c103 the editions are written as `editions/cycle_pulse_c<N>.txt` (`scripts/cron-saturday-run.js:2136`; `scripts/rheaTwoPass.js:68-70` "Both naming eras live in editions/"). `ls editions`: edition_ files stop at 102; 17 cycle_pulse_c files (c103-c119) exist and are never matched, and c119 has no NAMES INDEX.
- Result for any wake at cycle >= 102: the slice is built from edition 102; the line is rendered "In the paper: <line>" (`citizenWakePrompt.js:75`). If the POPID is in that edition's NAMES INDEX (20 rows, 19 still on the ledger) the line is "The Tribune wrote about you this week: <edition-102 row>." Otherwise, if the neighborhood name appears in edition 102's body (14 of the 22 ledger neighborhoods; 876 of 1082 citizens live in those) the line is "The Tribune ran a piece touching <hood> this week." The "this week" is asserted for a paper about 18 cycles old; no check that the edition number is the current cycle.
- Callers: `scripts/citizen-wake.js:413`, `scripts/citizenVoice.js:309`.
- Introduced: `d1611b001` 2026-07-11 "engine.48 T1-T4 ... edition flywheel" (in citizen-wake.js; moved here by `c4260bb48` 2026-11-25). At July the edition_ naming was the only one.
- Scope note: the audit's "clean" is limited to WAKE_FRAME and loadEditionSlice. The same file's `buildVoicePrompts` (`:52-127`) is where the strings audited in rows 4, 9, 10, 21 are assembled ("Opinions you carry", "Your life so far", "Your temperament", "Lately you've been", "People you have history with"), outside that scoped claim.

---

## Appendix: one-line origin commits (git log -S, oldest)

| String | Commit | Date |
|---|---|---|
| TAG_WORDS (all 4 + friction/strain/stumble) | `86ec799b6` S438 engine.180 | 2026-09-08 |
| `unemployed: 'Stumble'` pressure first | `4ce18ac54` S438 engine.176+177 | 2026-09-08 |
| `overwork: 'Strain'` first, POLES drive[3] / composure[0] | `0ad78634b` S438 engine.182 | 2026-09-08 |
| "out of work and looking" | `7dfb54bd4` engine.390 (branch) | 2026-12-10 |
| `bond: 'someone close to you'` (renderLivedLine) | `4681760d1` pipeline.73 step 1 | 2026-10-14 |
| stationLine regex | `0421689d4` pipeline.110 | 2026-11-10 |
| MILESTONE_TAGS | `20f566dcc` S300 engine.48 T5+T9 | 2026-07-06 |
| "they seemed ... preoccupied" | `d1611b001` engine.48 T1-T4 | 2026-07-11 |
| "After a day as" / leisure_spot | `1a2264920` research.19 T5 | 2026-06-26 |
| workOf, current leisure_spot words | `900e1f41d` pipeline.135 Tasks 2-4 | 2026-12-14 |
| hospital gate in workOf | `14b190aeb` pipeline.135 agy fold | 2026-12-14 |
| work-wake pack strings (Aitken, proj-transit-hub, proj-health-center) | `8eb58b9a6` / `1ddcf92fa` kimi civic.34 / civic.38 | 2026-09-19 / 09-20 |
| Varek voiceNotes | `0421689d4` pipeline.110 | 2026-11-10 |
| bias pool / intents | `8ebdf6ece` seams Task 6 | 2026-07-02 |
| bias readback | `33feb8699` seams Task 7 | 2026-07-02 |
| unlived phrases | `06fcb97a7` seams Task 4 | 2026-07-01 |
| "Someone asked you this week" | `506ca6b28` engine.338 Task 3 | 2026-11-08 |
| voice texture | `045fc4434` engine.48 T10-T13 | 2026-07-11 |
| loadEditionSlice (origin) | `d1611b001` engine.48 T1-T4 | 2026-07-11 |

Several strings were also edited by agy's `d012acd1f` and restored by revert `d48637577` (both 2026-12-17); `git log -S` returns those two as the newest touches.
