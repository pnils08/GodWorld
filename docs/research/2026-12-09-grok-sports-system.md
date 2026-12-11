---
title: grok review — sports ledgers, from the sheet to the paper
created: 2026-12-09
updated: 2026-12-10
type: research
verdict: adopt
tags: [engine, sports, newsroom, research]
sources:
  - grok lane, commit 0c5febbe4 (read-only review of the live tree; moved here from docs/for-claude-review/ 2026-12-10)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.394"
  - "[[index]] — registered"
Ignited plans: engine.394 — [[../plans/2026-12-10-the-sports-week-reads-true]]
---

## Builder rulings (2026-12-10, verbatim, on research-build's three questions)

1. What the city knows about sports (the one line every wake carries) — **"Both clubs"**.
2. Which store is the record for a player's number (feed notes, As_Roster / Oaks_Roster, the cards / TrueSource mirror) — **"This needs to be cleaned up so new true source cards and ledgers all agree ,"**
3. A job for the fixes — **"Yes, question fix first"** (the question leak proven and live before the C120 fire, Sun 2026-12-13, if the sandbox allows).

Not put to the builder (research-build's reading, each on an existing ruling): finding 1 enforces engine.338 ("a question is private until he answers", 2026-11-08); finding 4 trues the form text to engine.194's game-week price (October) — no column is wired back; finding 7 is a comment.

## Checked at the line (research-build, 2026-12-10)

| # | grok claim | Verdict | Evidence |
|---|---|---|---|
| 1 | A question row reaches the night | **held, worse than stated** | `sportsStreaming.js:41-68` joins every entry's StoryAngle (else TeamsUsed — EventType — Notes); question rows stay on `S.sportsFeedEntries` (`applySportsSeason.js:266-271`). grok's input had a blank angle; live, all 8 question rows (C116–C119) carry a filled StoryAngle, so the angle itself leaks. Live: Riley_Digest C118 Sports cell holds "Why would the A's want Leo Valdez when they have Jose Colon?" and `output/carry_forward_c118.json` carries it (the C119 citizen pool `generateCitizensEvents.js:2434` could draw it; 0 LifeHistory_Log lines did). Not in any world summary, slice or edition. Second prev-evening reader grok missed: `generateGenericCitizenMicroEvent.js:310` (a fixed sentence, no row text). |
| 1b | (new) a question row can set a club's game-night tone | held | live C116 Oaks question row has EventType `game-result`; the game-night pickers take the first `game` row of a club that played (`generateCitizensEvents.js:2909`, `runHouseholdEngine.js:532`) and read its Streak / PlayerMood (`applyGameNightMoments.js:109-112`). WeekRecord blank on all 8, so no week folded from one. |
| 2 | The night splits a bracketed name | held | `buildEveningMedia.js:304` `split(',')` vs `lib/wakePerception.js:193` bracket-aware split. Live TV slate C116–C119: no question-row name drawn by chance; titles carry position tags ("Dillon Brooks (SF) — Player Profile"). |
| 3 | The city line is A's only | held | `lib/wakePerception.js:327-337` filter `/a's/i`; its comment ("Oaks rows carry no record") is false at C119 (Oaks 15-4, W4). |
| 4 | The form's column notes describe a retired price | held | `setupSportsFeedValidation.js:275-293` (HomeNeighborhood transit / crowd, FanSentiment ±, MediaProfile ×0.8/×1.5, EconomicFootprint) vs `feedTeamShare_` `applySportsSeason.js:1173-1179`; `updateTransitMetrics.js:21-23` header contradicts `:24-26` and `:413`. Nuance: `parseEconomicFootprint_`, `parseCommunityInvestment_`, `parseFranchiseStability_` have no caller at all, not even the test; the other three only in `sportsFeedParser.test.js`. `docs/index.md:113` says twenty columns. `world-view/build.js:699` still reads HomeNeighborhood; live hood cells include KONO and San Antonio (not map hoods). |
| 5 | The live sports record drops the moment word | held | `sportsRecord.js:20-27` `rowText` (no EventTrigger / PlayerMood); `buildOaksBeatSlice.js:53` prints the trigger from the Cycle dump; world summary sports section prints StoryAngle, no WeekRecord / EventTrigger. |
| 6 | Three stat stores, unsynced | held, plus one | `cron-desk-writer.js:961-977` card then mirror; `buildMarburySlice.js:5-9` mirror; `gridiron.js:153-157` Oaks_Roster. Plus: the Anthony / Marbury / Ariana bags say "use As_Roster line stats only" (`cron-desk-writer.js:87-88, :165, :171`) while `SHEET_READ_ALLOWLIST` (`:937-939`) has no As_Roster. |
| 7 | World-summary comment describes a removed bug | held | `buildWorldSummary.js:149-157` vs `applySportsSeason.js:76-104` (feed week → deepest phase) and `:145` (empty → off-season); file header `:12` says "unknown". |
| — | "What is aligned" | held on the points opened | question off the hook table (`feedMoments_` `:1089`); casino reads only TeamsUsed + Team Record off an entry (`casinoLedgerEngine.js:1205-1215`); transit reads the week, not HomeNeighborhood (`updateTransitMetrics.js:413`). |

# grok review — sports ledgers, from the sheet to the paper (2026-12-09)

Read-only. Live tree only (`phase*`, `utilities`, `scripts`, `lib`, `dashboard`). Legacy snapshots were not treated as running code. No sheet read, no cycle, no wiring card. The Cycle 119 examples are the local beat dump `output/beats/Oakland_Sports_Feed.jsonl` (`output/beats/meta.json` says cycle 119, 313 feed rows). Private `question` rows are already stripped from that dump, so it cannot show whether one is sitting on the sheet.

**Stance:** the feed is still the sports week, and the engine still prices a week from the games. What drifted is everything that tells a person what a column does, and everything that retells the week. The entry notes still describe a mood formula the engine retired. The night can publish a private question. The city-wide sentence still talks only about the A's. The seats that write every morning do not receive the moment word the engine just turned into a story. Do not invent a fourth stat store. Name which of the three existing ones a sentence is allowed to quote.

---

## How a sports week is kept

One tab is the week. `Oakland_Sports_Feed` is 19 columns (`schemas/SCHEMA_HEADERS.md`, the `Oakland_Sports_Feed` section). The builder types the row, or the dashboard submission writes it. The engine does not invent a game.

The other stores are not the week:

| Store | What it is | Who writes it | Who reads it |
|---|---|---|---|
| `Oakland_Sports_Feed` | The week's rows: phase, type, names, notes, record, streak, mood, trigger, the games (`WeekRecord`) | The builder, or `scripts/sportsFeedWriter.js` on a dashboard submission | Phase 2, Phase 5, Phase 7, the morning copy, the beat dump, the world summary |
| `As_Roster` / `Oaks_Roster` | Current line. A's is a season counting line (AB, AVG, HR, ERA, WAR). Oaks is a per-game line (MIN, PTS, REB, AST, FG%) | Dashboard roster actions only (`sportsFeedWriter.js`). A row typed on the feed does not touch these tabs | Dashboard, the writer’s own precondition, Gridiron’s Oaks record (`scripts/gridiron.js` `oaksRecord`). Not the engine. Not a reporter `sheet_read` |
| `As_Player_Data` and `output/gridiron/cards.json` | One card per A's player pulled from the sports folder on Drive: ratings, contract, last season | `scripts/gridironCards.js` at `/run-cycle` Step 1. Nothing else writes the tab | `dossier_read` for a seat whose package has `seatDossier`. No engine reader (`docs/engine/SHEETS_MANIFEST.md` §8) |
| `output/player_truesource_mirror.json` | The older season-by-season dossiers | The TrueSource ingest | Elliot Marbury’s slice (`scripts/buildMarburySlice.js`). Also the fallback inside `dossier_read` when the card file has no such player |

`Oaks_Player_Data` is not a tab. Oaks cards are not in the card file. Talia’s package has no `seatDossier`. An Oaks player asked of `dossier_read` falls through to the mirror and, if the mirror is baseball, comes back as no dossier.

A dashboard roster action is the one path that writes more than the feed. `sportsFeedWriter.js` can append the feed row and, for an injury, a return, a call-up, a trade, or a stat update, also write the roster tab, the citizen row, `LifeHistory_Log`, and a ripple. The Sunday fire then reads that same feed row again. An `injury` word stamps the citizen and files one hospital intake if the dashboard has not already (`phase05-citizens/applyGameNightMoments.js` `sportsInjure_`, around line 363). A `question` word writes the Notes cell onto that citizen’s life as a question and nowhere else in the newsroom hook table (`feedMoments_`). His answer is the cron half, into `Advancement_Intake1`. That half was not re-read here.

`NBA` and `Warriors` are retired labels. `normalizeOaklandFeedTeam_` (`phase02-world-state/applySportsSeason.js` around line 495) returns empty for them. They do not settle an Oaks wager and they do not set a phase.

---

## How the engine reads a week

Phase 2 `applySportsSeason_` reads the feed by header name.

1. A `World_Config` override (`sportsState_Oakland`) sets the season word and turns invented atmosphere on. It sets no games. `S.sportsWeek` stays empty.
2. Otherwise the current Cycle’s rows become `S.sportsFeedEntries`. The city’s phase word is the deepest phase either club recorded (`deepestSportsPhase_`). No row this Cycle means `off-season`. Old rows do not keep the city in season by themselves.
3. `S.sportsWeek[club]` is the folded `WeekRecord` (home and away, wins and losses), the last row’s raw phase as the lens, and the streak off the last game row. City mood from sports is `0.5 × signed result × round reach`, clamped to ±0.10, plus a fading aftermath in a week the club did not play (`feedTeamShare_`, around line 1173). The comment on that function says MediaProfile, FanSentiment, and Streak are not multipliers.
4. A moment is this Cycle’s `EventTrigger` on an A's or Oaks row, plus `hot-streak` / `cold-streak` when the week’s run clears the bar, plus `championship` on a game row whose phase is `championship`. A typed `hot-streak` or `cold-streak` makes nothing. `question` makes no moment (`feedMoments_`, around line 1083).

`sportsAtmosphereEnabled` stays false on a feed week. The generators that invent playoff prose stay gated on that flag. The generators that move a dial or a crowd read the week object, not the flag.

Phase 5 `applyGameNightMoments_` writes a life line for each citizen named on a public row, a line for staff of a club that played, and a line for fans. Injury, return, and retirement also move the citizen’s status. A question row writes only the question.

Phase 7 builds the night’s sports sentence by joining every current row’s StoryAngle, or its Notes when the angle is blank (`phase07-evening-media/sportsStreaming.js` around line 41). That string is `S.eveningSports`. It is saved on the carry-forward snapshot (`phase09-digest/finalizeCycleState.js` around line 447). Next Cycle, citizens can say they heard people talking about it (`phase05-citizens/generateCitizensEvents.js` around line 2434). The same entry list supplies TV titles. A name in NamesUsed can become "The {name} Interview" (`phase07-evening-media/buildEveningMedia.js` around line 294).

Transit and the evening crowd do not read `HomeNeighborhood`. A home game is `S.sportsWeek[club].h > 0`, and the hood is that club’s venue (`phase02-world-state/updateTransitMetrics.js` around line 413). The casino settles a sports slip on the first game of the folded week (`utilities/sportsWeekRecord.js` `sportsWeeklyResult_`, `franchiseWon: weekly.firstResult === 'W'`).

The world summary does not print `S.sportsSeason`. Its header reads the feed rows itself, per club (`scripts/buildWorldSummary.js` `realSeasonLabel_`). Its sports section prints StoryAngle, Notes, Stats, Team Record, Streak, PlayerMood, FanSentiment, and HomeNeighborhood for this Cycle and two back. It does not print `WeekRecord` or `EventTrigger` (`emitSports`, around line 428). Private rows are removed before that (`publicFeedRows` at the load).

---

## How the paper gets it

The morning run copies the live sheet to `output/sports/feed_live.json` and drops private rows (`scripts/sportsFeedLive.js`). A copy older than 20 hours sits the live seats out.

| Seat | What he is handed | Clock |
|---|---|---|
| Anthony Raines, Hal Richmond | Public A's rows, previous Cycle through next, via `sportsRecord.js` `rowText` | Morning copy |
| P Slayer | A's and Oaks, same `rowText` | Morning copy |
| Talia Finch | Oaks only, same `rowText` | Morning copy |
| Selena Grant | Oaks rows for six Cycles, including the trigger, franchise stability, and the stats cell (`scripts/buildOaksBeatSlice.js`) | The Cycle’s beat dump, not the morning copy |
| Elliot Marbury | One player’s seasons from `player_truesource_mirror.json`, plus a feed line when the name is on this Cycle | Beat dump |
| Any Oaklander, the shared sports line | The longest public A's note of the newest Cycle (`lib/wakePerception.js` `loadSportsSlice`, around line 315) | Live sheet, at wake |

Anthony, Hal, and P Slayer have `seatDossier: true` (`scripts/newsroom-wake-packages.json`). Their `dossier_read` opens the team card first and the TrueSource mirror only when the card file has no such player (`scripts/cron-desk-writer.js` `toolDossierRead`, around line 960). Marbury’s own slice never takes that branch. He is built from the mirror.

`sheet_read` allows `Oakland_Sports_Feed`. It does not allow `As_Roster` or `Oaks_Roster`. A reporter who wants the Oaks per-game line asks Gridiron (`oaksRecord` reads `Oaks_Roster` and the Oaks feed). Gridiron’s A's record is the card file, not `As_Roster`.

Published pieces go out through the ordinary desk gate. The feed itself is not an article. A beat dump and a world summary are rebuilt at the Cycle. A row typed on Tuesday reaches Anthony, Hal, P Slayer, and Talia the next morning. It reaches Selena and Marbury’s slice when the beats are dumped again.

---

## Cycle 119, from the beat dump

Fourteen public rows. Eight Oaks, six A's.

The Oaks are `early-season`, record `15-4`, streak `W4`. Two game rows carry `WeekRecord`: `H:W`, then `A:W`. Triggers on the Oaks rows include `clubhouse-tension`, `big-win`, `injury`, `comeback`, `injury-return`. One team-update row has a blank trigger. HomeNeighborhood on the home win is `KONO`. On the road wins it is `San Antonio`.

The A's are `off-season`. Every A's `Team Record` is `-`. No A's row has a `WeekRecord`. Triggers are `traded`, `signed`, `departed`, `off-season`.

That is the week the code below is measured against.

---

## Findings

### 1. A private question can become the night the city repeats

`phase07-evening-media/sportsStreaming.js:41-68` and the assignment at `:309`.

`readOaklandFeedEntries_` keeps a `question` row on `S.sportsFeedEntries`. `feedMoments_` keeps it off the hook table. The Node surfaces (`sportsFeedLive.js`, `dumpBeatTabs.js`, `buildWorldSummary.js`, reporter `sheet_read`) drop it with `lib/feedPrivacy.js`. The night builder does not.

Input: a current-Cycle row, `EventTrigger` `question`, StoryAngle blank, Notes `Are you staying?`, NamesUsed `Vinnie Keane`.

Output: `S.eveningSports` contains `Are you staying?`, joined with ` | ` to every other row’s angle. `finalizeCycleState.js:447` saves that string. Next Cycle, `generateCitizensEvents.js:2434-2435` can write `heard folks still talking about last night's … Are you staying?`

The same loop puts the name on television. `buildEveningMedia.js:294-308` splits every row’s NamesUsed, question rows included, on a comma, and `:356-364` can title a show `The Vinnie Keane Interview`. A filled StoryAngle keeps the question text off the sentence. It does not keep the name off the slate.

`S.eveningSportsDetails` (the last row, whole) is assigned at `sportsStreaming.js:310` and has no live reader. The leak is the joined string and the name list.

### 2. The night splits a name the wake already learned not to split

`buildEveningMedia.js:304` splits NamesUsed on every comma.

`lib/wakePerception.js:192-193` splits on a comma or semicolon only outside brackets, so `Elias Varek (Owner, Civis Systems)` is one person. That was the C117 gap G-EC43.

Input: NamesUsed `Elias Varek (Owner, Civis Systems)`.

Wake: one name. Night: `Elias Varek (Owner` and `Civis Systems)`, and either can become the featured show.

### 3. The city-wide sports sentence is still the A's, in a week the A's did not play

`lib/wakePerception.js:327-337`.

The filter is `/a's/i` on TeamsUsed. The comment says Oaks rows carry no record and would be conflated under "The A's are…".

Input, C119: eight Oaks rows, record `15-4`, streak `W4`, notes about Ty Jerome and two comeback wins. Six A's rows, record `-`, off-season trades and a signing. A's `Team Record` does not match `/\d+-\d+/`, so `validRec` is false.

Output: `The A's. ` plus the longest A's note. The Oaks’ 15-4 week is not in the sentence any citizen is handed as what the city knows.

### 4. The columns the entry form says move the city do not move the city

`feedTeamShare_` (`applySportsSeason.js:1173-1179`) returns `0.5 * signed * reach`, clamped to ±0.10, or 0 when the club played no accepted game. The function says MediaProfile, FanSentiment, and Streak are not multipliers.

These functions have no caller in the live tree. They survive in the replay comparison inside `scripts/sportsFeedParser.test.js` (the old price, pinned, not a fallback):

- `parseFanSentiment_` (`:1221`)
- `parseMediaProfile_` (`:1236`)
- `parseStreakBonus_` (`:1199`)
- `parseEconomicFootprint_` (`:1249`)
- `parseCommunityInvestment_` (`:1263`)
- `parseFranchiseStability_` (`:1277`)

The words the builder is shown still describe the old price.

`utilities/setupSportsFeedValidation.js:275-293` tells him HomeNeighborhood is a transit game day and the evening crowd, FanSentiment adds or subtracts up to 0.02, EconomicFootprint trims the crowd, and MediaProfile scales the sentiment by 0.8 or 1.5.

`docs/OAKLAND_SPORTS_FEED.md` says the same for Team Record (column H, "base of the team's city sports sentiment"), HomeNeighborhood (column L), FanSentiment (column N), EconomicFootprint (column P), and MediaProfile (column R). The index line for that doc still calls it a twenty-column contract. The doc body and the schema are nineteen.

`phase02-world-state/updateTransitMetrics.js:21-23` still says game-day hoods are HomeNeighborhood. Lines 24-26 and the code at `:413` say the opposite, and the code is the one that runs.

Input, C119 Oaks: FanSentiment `excited` on the wins, `uncertain` on the injuries, MediaProfile `regional` then `local`. Those cells change no term in `feedTeamShare_`. The A's rows have no `WeekRecord`, so their games share is 0 no matter what FanSentiment says (`excited` on the Valdez signing, `confident` on the budget).

HomeNeighborhood `KONO` and `San Antonio` do not place the crowd. `world-view/build.js:691-702` still reads the cell. A home week (`WeekRecord` starting `H:`) hangs pennants on that hood name. `KONO` is not one of the 22 map hoods, so the pennant looks up a street that is not a street.

### 5. The live sports record drops the moment the engine just published

`scripts/sportsRecord.js:20-27`. The header at `:9` says each row is handed whole, as the sheet holds it.

`rowText` keeps Cycle, SeasonType, TeamsUsed, EventType, NamesUsed, Notes or StoryAngle, Stats, Team Record, Streak, and WeekRecord. It does not keep EventTrigger, PlayerMood, FanSentiment, HomeNeighborhood, FranchiseStability, EconomicFootprint, CommunityInvestment, or MediaProfile.

Input, C119 Oaks game row: EventTrigger `big-win`, PlayerMood whatever was typed, FanSentiment `excited`, WeekRecord `H:W`, StoryAngle about Ty Jerome.

Anthony, Hal, P Slayer, and Talia receive the angle, the note, the record, the streak, and `Week: H:W`. They do not receive `big-win`, `comeback`, or `injury`. Those words are what `feedMoments_` put on the hook table.

Selena’s builder still prints the trigger (`buildOaksBeatSlice.js:53`). She reads `output/beats/Oakland_Sports_Feed.jsonl`, which is frozen at the Cycle. Talia reads the morning copy and does not get the trigger. Both are `requiredDaily: true`. The same club, two clocks, two missing halves.

The world summary sports section (`buildWorldSummary.js:447-465`) also omits WeekRecord and EventTrigger. A desk that still reads the summary cannot see `H:W` / `A:W` or `big-win`.

### 6. Three stat doors, and the seats do not share one

A number in a sports piece can come from three places that are not kept in step.

1. The feed’s Notes and Stats. This is what `rowText` quotes. C119 Oaks per-game numbers live in the Notes prose.
2. `Oaks_Roster` / `As_Roster`, written only when a dashboard action submits a stat change. No reporter `sheet_read` reaches them. Gridiron’s `oaksRecord` does. Gridiron’s A's record does not. It reads the card file.
3. The card file (`output/gridiron/cards.json`, also `As_Player_Data`) versus the TrueSource mirror. `dossier_read` prefers the card. Marbury’s slice prefers the mirror (`buildMarburySlice.js:5-9` and `:99`). Hal and P Slayer have `seatDossier`, so their tool and Marbury’s memo can print two lines for one player.

The C117 gap log already recorded one split: Rhea held a Benji Dillon line that did not match the card file or the mirror, and the gate’s "canonical" line was a third source (`output/production_log_run_cycle_c117_gaps.md`). The two readers are still wired that way. This review did not re-open the card file or the mirror, so it does not say which line is true now. It says a seat can still quote either without being told they differ.

`As_Player_Data` is pulled every Sunday and then read by nobody in the engine. A reporter `sheet_read` of it, when `seatDossier` is on, is capped and was already found to return a slice of the tab (agy, 2026-11-24). The useful door is `dossier_read`, and it is A's cards only.

### 7. The world-summary comment describes a bug that was removed

`scripts/buildWorldSummary.js:149-157` says `applySportsSeason.js:77` forces `S.sportsSeason` to `off-season` whenever the feed has rows, so the header must not print it.

Line 77 of `applySportsSeason.js` is a comment. When the feed has rows, `S.sportsSeason` is the deepest recorded phase (`:102`) and `sportsAtmosphereEnabled` is false (`:130`). Empty feed is the case that sets `off-season` (`:145`). The header’s own function, `realSeasonLabel_`, is the right idea for two clubs. The comment above it would send the next editor back to the sentinel engine.131 took out.

The file header of `applySportsSeason.js` (`:12`) still says no data yields `unknown`. The empty-feed branch yields `off-season`.

---

## What is aligned

The week object is the games. A bad `WeekRecord` drops that cell and logs the sheet row. It does not blank the city’s sports. Two game tokens in one Cycle fold in row order. The casino uses the first result of that fold. A club with no game this Cycle does not keep speaking its old hot streak. `question` stays off the hook table and off the Node copies that call `publicFeedRows`. Injury from the feed does not open a second hospital receipt when one is already filed this Cycle. Retired `NBA` / `Warriors` labels do not settle Oaks slips. The old scored slices for Anthony, Hal, and P Slayer are behind `!BEAT_BUILDERS[slug]`, and those slugs are in `BEAT_BUILDERS`, so those branches do not run.

---

## Changes worth making

These are proposals. Which numbers a club should live by, and whether fan mood should move the city again, stay the builder's.

1. **Keep a question off the night.** Before `sportsStreaming.js` builds the sentence and before `buildEveningMedia.js` collects names, skip a row whose trigger is `question`. Same rule as `lib/feedPrivacy.js`. A blank StoryAngle must not promote Notes. A name on a question row must not become a show title.
2. **Split names the way the wake does.** Use the bracket rule from `wakePerception.js:192-193` anywhere NamesUsed becomes a person, including the TV slate.
3. **Say the club that played.** When the newest Cycle has Oaks rows with a real record and the A's record is `-`, `loadSportsSlice` should say the Oaks, or say both. The A's-only sentence was written for rows that carried no record. C119 is not that week.
4. **Hand the live seats the moment.** Put EventTrigger and PlayerMood on `rowText`, or stop calling the line the whole row. Selena already prints the trigger and should read the same morning copy Talia reads, or one of the two daily Oaks seats should be the one that covers the club.
5. **Make the entry notes match the price.** Tell the dropdown and `docs/OAKLAND_SPORTS_FEED.md` that city mood is the week’s signed result at its reach, clamped, and that Team Record, FanSentiment, MediaProfile, Streak-as-a-bonus, EconomicFootprint, FranchiseStability, and CommunityInvestment do not enter it. HomeNeighborhood is not a transit hood and not the crowd. Either wire a column back, on the builder’s word, or take the promise off the form. Delete the six unused parsers only after the notes no longer cite them. The index line that says twenty columns should say nineteen.
6. **One quoted line per player.** Pick the store a sentence may cite: the feed note, the roster tab, or the card. The other two can exist. A seat that can see two of them should be told when they disagree, the way the C117 gate already caught. Marbury’s mirror and Anthony’s card are the pair that will split again. Oaks still have no card tab. Until they do, an Oaks number comes from the feed or from `Oaks_Roster`, and `dossier_read` should say so instead of "no dossier" when the player is on the Oaks roster.
7. **Correct the world-summary comment.** `S.sportsSeason` on a feed week is the deepest phase the rows recorded. The off-season sentinel is gone. Leave `realSeasonLabel_` as the header. It is per club, which the single phase word is not.

---

## Left unchecked

- No live sheet. A `question` row may or may not be on the tab tonight. The dump cannot say. The night path does not check.
- No wiring card. Call sites were read with search, not the engine-wiring agent.
- Casino slip placement, franchise-weight drift, and the cron that files a question’s answer into `Advancement_Intake1` were not walked line by line. The settlement rule cited above is `sportsWeeklyResult_`.
- `As_Roster` and `Oaks_Roster` row counts in `schemas/SCHEMA_HEADERS.md` (97 and 14) were not checked against the sheet.
- The card file and the TrueSource mirror were not diffed. Finding 6 says they can disagree because the readers differ. It does not say they disagree today.
- `brainSearch.js` reads `Oakland_Sports_Feed` without `publicFeedRows`. That is an operator search, not a desk. A name search there can surface a question. Not walked further.
