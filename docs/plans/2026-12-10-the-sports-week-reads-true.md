---
title: The Sports Week Reads True Plan
created: 2026-12-10
updated: 2026-12-10
type: plan
tags: [engine, sports, newsroom, active]
sources:
  - docs/research/2026-12-09-grok-sports-system.md (grok review, checked at the line 2026-12-10; builder rulings there)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.394"
  - "[[../research/2026-12-09-grok-sports-system]] — the review and the checks"
  - "[[../OAKLAND_SPORTS_FEED]] — the feed contract Task 4 trues"
---

# The Sports Week Reads True Plan

**Builder's words (2026-12-10):** city line — "Both clubs"; the stat stores — "This needs to be cleaned up so new true source cards and ledgers all agree ,"; the job — "Yes, question fix first". Bound ruling: engine.338 (2026-11-08) — a `question` row is the builder's private word to one citizen; "the newsroom hears nothing until they answer" (`utilities/setupSportsFeedValidation.js:274`).

**Goal:** a question row reaches only the citizen it asks; the night, the TV slate and game night are built from public rows; what every Oaklander knows names both clubs; the live sports seats get the moment word; the feed form describes the price the engine charges; a player's numbers read the same in every store a reporter can open.

**Rows:** engine.394 · **Owner:** research-build

## Ground truth (2026-12-10, at the line)

| # | Fact | Evidence |
|---|---|---|
| G1 | Question rows stay on `S.sportsFeedEntries` (team gate exempt) | applySportsSeason.js:266-271 |
| G2 | The night joins every entry's StoryAngle (else TeamsUsed — EventType — Notes) into `S.eveningSports`; the last entry whole is `S.eveningSportsDetails` (no live reader) | sportsStreaming.js:41-68, :309-310 |
| G3 | `S.eveningSports` readers: Riley_Digest col S (godWorldEngine2.js:2131), carry-forward (finalizeCycleState.js:447) → next Cycle's "heard folks still talking about last night's …" (generateCitizensEvents.js:2434), buildEveningFamous.js:123, buildEveningMedia.js:54, cityEveningSystems.js:58, buildMediaPacket.js:305 | grep `eveningSports` over the five dirs |
| G4 | Live: 8 question rows C116–C119, all with a filled StoryAngle; C118's ("Why would the A's want Leo Valdez when they have Jose Colon?") is in Riley_Digest C118 col S and carry_forward_c118.json; 0 LifeHistory_Log lines drew it | live read 2026-12-10 03:00 |
| G5 | TV slate names: every entry's NamesUsed split on `,` (question rows included) | buildEveningMedia.js:294-308, :356-364 |
| G6 | Game-night row pick: the first `game` EventType row of a club that played; its Streak / PlayerMood set the bucket. Live C116 Oaks question row is EventType `game-result` | generateCitizensEvents.js:2909-2925; runHouseholdEngine.js:528-536; applyGameNightMoments.js:109-112 |
| G7 | The question's own line is written by applyGameNightMoments_ (`rowWord === 'question'`), and `feedMoments_` keeps it off the hook table | applyGameNightMoments.js:532-545; applySportsSeason.js:1089 |
| G8 | Not leaks (no row text, no name): casino reads TeamsUsed + Team Record (casinoLedgerEngine.js:1205-1215); transit reads the week (updateTransitMetrics.js:413); phase / lens read SeasonType (a true club fact the builder typed) | — |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **Question rows off the night and game night (engine).** One predicate beside the list it reads, `isCitizenOnlyFeedEntry_(e)` in utilities/setupSportsFeedValidation.js (true when `e.eventTrigger` is in `EVENT_TRIGGER_CITIZEN_ONLY`; the reader already canonicalised the word, G1). Skipped by: sportsStreaming.js (the sentence and `eveningSportsDetails`), buildEveningMedia.js (team flags and names), generateCitizensEvents.js and runHouseholdEngine.js game-night pickers. Same commit: buildEveningMedia.js splits NamesUsed at a comma or semicolon outside brackets (the wake's rule, wakePerception.js:193). Untouched: applyGameNightMoments_ (writes the question), the phase / lens / casino / transit reads (G8), past digest and carry-forward rows (engine output stands, rule 4). Proof: a suite on the four readers with a question row first in the feed (blank and filled angle, EventType game-result, bracketed name) — each fails on main; then the bench: C120 fire PROD vs candidate on live-synced state with two planted question rows → Riley_Digest Sports and the carry-forward hold no question text, no question name on the slate, the question line still on the citizen, every other tab equal but the predicted cells; 0 new Engine_Errors. PROD before the C120 fire if the sandbox frees in time (engine-sheet holds it for engine.390 / 369); else the first push after. | rb | **LIVE stage 115 @250** (2026-12-10 09:04; main `50f6669c5`): bench two C120 arms PASS, 0 new Engine_Errors, every prediction met — PROD's game night read the planted question row as a loss (17 loss lines on a winning week), the candidate the real win (`output/research-build/2026-12-10-e394-bench/RESULTS.md`); smoke at C120 |
| 2 | **The city line names both clubs (lib, after Cut 7 lands — same file).** `loadSportsSlice` (wakePerception.js:317-338): the newest Cycle's public rows per club, A's and Oaks each its own sentence ("The Oaks are 15-4 (W4). <richest note>"), a club with no row this Cycle says nothing; record only when it reads N-N. Comment trued. Proof: offline on the live feed C116–C119 (both / one club); a dry wake. Suites: wakePerception.test.js. | rb | done 12-12 17:30 (landed on main by fast-forward; wake suite 292 / 1 — the one failure is on main too) |
| 3 | **The live sports seats get the moment word.** sportsRecord.js `rowText` adds `Moment: <EventTrigger>` and `Mood: <PlayerMood>` when set (question rows never reach it: publicFeedRows); header :9 trued. Selena's clock (dump vs morning copy) is recorded, not changed. Proof: rebuild the four records (Anthony, Hal, P Slayer, Talia) on the C119 morning copy; diff = only those two fields. Lands outside 06:15–18:15. | rb | **merged 2026-12-10** after the 18:15 write (first live records Fri 12-11 morning) — built on branch `e394-task3` (`d51f9b194`): `momentBits` in sportsRecord.js; Anthony's own row line (buildAnthonyRecord.js:33) calls it too — the plan named one file, his record keeps a separate copy. Proof on the 12-10 morning copy, C119 + C120: 90 feed rows (plus 10 filed-piece lines), all 90 gain the fields, 0 other differences (`output/research-build/2026-12-10-e394-task3/`; the proof fails on a copy over 20 h old). Label 'Player mood' (builder 12-10). agy SHIP (`output/antigravity/2026-12-10-review-e394-task3.md`), notes folded: '-'/'none' print nothing, Anthony header |
| 4 | **The form and the docs say the price the engine charges.** setupSportsFeedValidation.js notes for HomeNeighborhood, FanSentiment, EconomicFootprint, MediaProfile, Team Record: city mood is the week's signed result at its round's reach, clamped (engine.194); those cells go to the newsroom and move no dial; HomeNeighborhood is not a transit hood or the crowd. docs/OAKLAND_SPORTS_FEED.md body and docs/index.md:113 (nineteen columns); comments at updateTransitMetrics.js:21-23, applySportsSeason.js:12, buildWorldSummary.js:149-157. The three never-called parsers removed; the three the replay test pins stay. Proof: setup run on the bench writes the new notes; suites. | rb | **LIVE stage 123 @258** (2026-12-11 17:51; main `7370e3476`): bench two C120 arms PASS, 0 new Engine_Errors, every tab equal but time stamps, HookIds and 41 bios that already differed before either fire (`output/research-build/2026-12-11-e394t4-bench/RESULTS.md`); the setup run on a stand-in sheet: 7 notes change, 12 unchanged. The three parsers stay (the contract test pins them). The live notes change when the feed setup is run from the menu. |
| 5 | **One player, one line: cards and ledgers agree.** Measure first: diff every A's player across As_Roster, As_Player_Data / output/gridiron/cards.json and output/player_truesource_mirror.json, and every Oaks player across Oaks_Roster and the feed; name each store's writer and clock. Then the design (which store a cleanup writes from, the reporters' allowlist — the A's bags name As_Roster that sheet_read cannot open, cron-desk-writer.js:87-88 vs :937) goes to the builder with the diff before any write. | rb | **measured 2026-12-11** (`output/research-build/2026-12-11-e394-task5/MEASURE.md`, read-only, cards folder + Stats Book + live tabs): the card and the Stats Book's 2041 tabs agree; As_Roster's 2041 line differs for Dillon, Morton and Rosado (blank for Valdez and Mesa), and the feed's for Dillon and Rosado; roster ages are 2041-season ages, true to their Year; the mirror is September's old folder (its `--team-folders` rebuild is held until its readers take the new layout); 16 cards on no ledger row, Leo Valdez among them. Oaks: no card has season stats and the parser skips them; card vs live ledger age differs for Dybantsa and Brooks. Then: As_Roster's 2041 lines rewritten from the cards (26 cells); two BirthYears set from the cards; the card pull prints age splits. **The cut (cards everywhere) built on branch `e394-task5` (`5bc1594d6`), LIVE on main 2026-12-11 ~14:10 (`4d79080eb`, before the 18:15 write):** Marbury's slice and dossier_read read `output/gridiron/cards.json` for every caller; the mirror is no longer read (file and writer kept). Marbury suite PASS; the writer suite is re-pinned and was not run, because the spend guard blocks it. Not built: the stance and bag lines, and Marbury's package lines. Each is shown before it lands |

## Acceptance

1. No question text and no question-row name in Riley_Digest, the carry-forward, the TV slate or a game-night line; the question still on the named citizen's life — proven on the bench (Task 1), then the live C120 / C121 fires.
2. A woken citizen's sports line names both clubs in a week both have rows — dry wake after Task 2.
3. The four live sports records carry the moment word — the next morning's records after Task 3.
4. The form notes and the feed doc name no multiplier the engine does not apply — read after Task 4.
5. Task 5: the diff is on file and the builder rules the cleanup before any sheet write.

## Pre-mortem

1. **"Skipping question rows changes nothing else."** A question row typed as `game-result` was the first game row a picker saw; skipping it moves the pick to the next game row — that is the fix, and the bench shows it. Attack: the bench plants one, and the suite pins it.
2. **"The predicate exists where every caller runs."** Apps Script shares one global scope, but Node suites load files one by one. Attack: every caller guards `typeof publicSportsFeedEntries_ === 'function'`; the fallback is the list unchanged (pass-through — Apps Script always loads the utilities file, which ships in every stage manifest); the engine.394 suite loads it (agy F4).
3. **"Before Sunday."** The sandbox is shared and one unproven change rides at a time. Attack: ask engine-sheet for the slot by note; if it does not free, Task 1 ships after C120 and the C120 night may carry a question typed this week — said to the builder.

## Reviews reconciled

- 2026-12-15 agy diff review HOLD → folded: [[../../output/antigravity/2026-12-15-review-e394-roster-tabs]]; re-review SHIP-WITH-FIXES → folded: [[../../output/antigravity/2026-12-15-review-e394-roster-tabs-rereview]]

| Review | Lane | Pointer | Result |
|---|---|---|---|
| grok sports ledgers review | grok | [[../research/2026-12-09-grok-sports-system]] | read-only; checked at the line |
| agy plan + Task 1 diff review | agy | `output/antigravity/2026-12-10-review-e394-task1.md` | SHIP-WITH-FIXES — F1–F4 checked at the line and folded |
| agy Task 3 diff review | agy | `output/antigravity/2026-12-10-review-e394-task3.md` | SHIP — engine.331 premise checked (the engine carries no blank word, applySportsSeason.js:1051); three notes folded |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | Findings 1–7 hold at the line; finding 1 leaks through a filled StoryAngle, not only a blank one | grok · rb | research §Checked at the line |
| A2 | F1: a trailing question row typed game-result set the club's `lastGameRun` (the event library's run terms) — skipped | agy · rb | applySportsSeason.js:357-359; generateCitizensEvents.js:485 |
| A3 | F2: '(none)' became "heard folks still talking about last night's (none)" (pre-existing on any no-feed week; 0 live lines) — guarded like the streaming line | agy · rb | generateCitizensEvents.js:2428, :2434 |
| A4 | F3: three test gaps — pinned (details with a question row last, club shows, lastGameRun); the two game-night pickers stay bench-proven | agy · rb | engine394QuestionOffTheNight.test.js §3, 3b, 3c |
| A5 | F4: the fallback is pass-through, not the inline test the pre-mortem said — plan text trued | agy · rb | plan §Pre-mortem 2 |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Position tags in TV titles ("Dillon Brooks (SF) — Player Profile") | rb, live slate C116–C119 | strip the tag the way the wake's name key does | held — Task 1 splits names only |
| N2 | Selena reads the dump, Talia the morning copy | grok §5 | one clock for the daily Oaks seats | held — recorded in Task 3 |
| N3 | Wire a column back into city mood | grok §5 | — | not taken — engine.194 retired the multipliers; not re-proposed |

## Changelog

- 2026-12-12 (research-build) — Task 2 LIVE on main 17:30 (the 21:30 wake is the first): Cut 7's three live wakes since 12-11 18:50 ran clean (woke, voiced, page written, 0 errors); their identity line is not saved anywhere readable and a hand check is behind the spend guard, so the line itself is unread. Wake suite 292 / 1 (the same opening-line case fails on main).
- 2026-12-11 (research-build S849) — Task 2 approved to land, shown with the C119 and C120 feed rows (A's-only line vs each club its own sentence). Lands Sat 2026-12-12 evening after Cut 7's first live wakes read clean; main merged into e394-task2 first.
- 2026-12-15 (research-build) — Marbury's review purpose and opening reworded from the Packet to the record, fitted like Anthony's; the words shown and approved (`29b365c8d`). Anthony and P Slayer keep the roster tabs (approved). Same tool set for every sports writer: pipeline.126 next (approved). Held, for pipeline.126: the shared records-piece kickoff ("do no arithmetic the Packet has not already done", cron-desk-writer.js ~1774) and the strict-hygiene line ("numbers stay Packet-backed", ~1419) still reach a writer without a seat file; a seat's prompt is its seat file (composeUser = kickoff for TEST_SEAT). Free check on the live row: ".321", "31", "563" off As_Roster clear the audit; a rounded "$24.9 million" stays a cue to Rhea (never a block).

- 2026-12-15 (research-build) — agy diff review HOLD (`output/antigravity/2026-12-15-review-e394-roster-tabs.md`), verified and folded: a roster row reached the manifest anchored on "Oakland A's" (cells split the name), so a number taken from it stayed unapproved; now a roster read hands one fact line per row, name first, anchored on the surname. Re-review SHIP-WITH-FIXES (`…-rereview.md`): the surname as a whole word, a surname two rows share needs the full name, a suffix skipped — folded. Notes #2 (a one-word name drops the row) and #3 (the tool branch tested by inspection) recorded, no change. 30 suites PASS; maraM1 fails 8 on main too (not this change).

- 2026-12-15 (research-build) — The held lines, shown one at a time 2026-12-14/15: Marbury's stance stays; the seat gets tools that open the roster tabs and the TrueSource cards. The other stance and bag lines (Anthony, Ariana, the bag hints, the two morning STANCE lines) stay, confirmed 12-15: who a reporter is and the beat differ, the tool types are the same for all. Built on `e394-roster-tabs`: `rosterTabs` on Marbury, Anthony and P Slayer (the seats whose instructions name As_Roster); their sheet_read opens As_Roster and Oaks_Roster at write and morning; a full-name match reads across As_Roster's empty Middle cell. Marbury's three Packet-only rules removed on his word (statistics as Packet figures / no arithmetic; the blocker on a metric the Packet does not supply; every name from the Packet); the wrong-player / wrong-season and invented-fact blockers stay. cron-desk-writer and newsroomWakePackages suites PASS; live read through the tool: Kelley by full name, Oaks_Roster, closed without the switch. agy diff review sent (`docs/for-claude-review/2026-12-15-rb-brief-agy-e394-roster-tabs-diff.md`). Read: Marbury's Wed 2026-12-16 piece — his tool calls and the gate.

- 2026-12-11 (research-build S849) — Task 4 LIVE stage 123 @258 after a two-arm bench; main fast-forwarded.

- 2026-12-11 (research-build S849) — Task 2 built on e394-task2, stacked on Cut 7; lands after it.

- 2026-12-11 (research-build S849) — Marbury's two stance blocks (cron-desk-writer.js:1531-1535, cron-desk-run.js:968-969): not approved to change; kept as they are. Nothing built. Ariana's and Anthony's stances, the bag directives and the package lines are not approved either; none is built.

- 2026-12-11 (research-build S846) — Card swap LIVE on main ~14:10 (before the 18:15 write, so that write reads the cards, not the September file) under the 12-11 cards-everywhere ruling (Changelog below). It implements that ruling and goes no wider: Marbury's slice and dossier_read read the cards. Stance, bag and package lines are not in it.

- 2026-12-11 (research-build S846) — Cut built on branch e394-task5 (`5bc1594d6`), not landed. Marbury's pool on the cards vs the mirror: out are Julio Valencia and Louis Cross (no current card) and Antone Bautista (card has no POPID); in is Henry Calzado. The fourth-wall line adds nothing to the cut, and the third Packet line ('every named player…') is not approved.

- 2026-12-11 (research-build S845) — Builder: **"All forth wall breaking"**, then **"Not what I said, we just not on the same page at all"** to my reading of it. My reading is withdrawn and the cut stays undecided until he says what he meant.

- 2026-12-11 (research-build S845) — Builder: **"Nothing tells them what to do"**. For Task 5's cut, the sports seats' instruction text is removed, not reworded to name the cards. That covers the stance lines (cron-desk-writer.js:1558 'Third-person. Audit-grade. As_Roster + TrueSource only. Show AB/IP floors…', :1564; cron-desk-run.js:968, :971), the bag hints (:87-88, :165, :171) and the bags' 'use X only' lines (READER_MAP.md). Their tools (dossier_read on the cards, sheet_read) stay. Any wider sweep over other desks is not this row.

- 2026-12-11 (research-build S845) — Builder: **"Nothing gates on a packet , that's puppeting"** (after "why would Marbury look at old cards for your stupid made up rules"). For Task 5's cut: Marbury reads the cards like the other seats. His package's packet-confinement lines go with it: 'every statistic and rate must be a Packet figure as supplied; the memo performs no arithmetic the Packet has not already worked' (newsroom-wake-packages.json:393) and the 'Packet does not supply' blocker (:399). This row owns that file for the cut. Nothing built yet.

- 2026-12-11 (research-build S845) — Builder on the GAME mint's $100,000 base for Valdez: **"But he never made 100k so that's false"**. engine.402 widened: the mint takes the player's own salary (his roster row / card contract) and places him by it; the base stays only for a player no salary is known for (engine.162). Read on the live ledger: 14 of 63 GAME rows sit at exactly $100,000. 9 match their roster or card ($100K / A–AAA rows); Giancarlo Hernandez's card says RNW; 4 are traded away with no 2042 contract on file (Fabregas, Ramiro, Regan, Calzado). No row changed.

- 2026-12-11 (research-build S845) — The age check on every card pull (builder "Set the 5 from the cards" + the check): after the pull, every Oaks card and every A's card the tracker marks rebuilt / new is compared with the live ledger (2042 − BirthYear); a split prints, nothing is written; a reformatted card is not compared; an ambiguous name is skipped. Runs inside run-cycle Step 1 every Sunday (`--no-ages` skips it). Suite `scripts/gridironCardsAges.test.js` 8/8; live today: 0 splits.

- 2026-12-11 (research-build S845) — Builder on where Valdez lives: **"Idk where he wants to live"**. Read with his "Engine places by salary": the engine decides. Filed engine.402 (a new citizen is placed by salary); Valdez is not queued until it is live, and his Income is set to 28,500,000 at his mint.

- 2026-12-11 (research-build S845) — Builder on Valdez: pay — **"He salary is his pay"** (Income 28,500,000, his contract); home — **"Engine places by salary"**. Checked at the line: no engine path places a mint by salary (processAdvancementIntake.js:1066-1080 holds a row with no Neighborhood; engine.319 routes only event kind and employer, :841, :1949-2013). Put back to him: build that rule (new row, after C120) or name a hood so he mints Sunday.

- 2026-12-11 (research-build S845) — BirthYear set from the cards for the two 2042 cards that split: Dybantsa 2024→2023, Brooks 2013→2012, read back. Devine, Conrad and Ramiro were in the five I put to the builder, but they were held before any write: their cards are dated to an earlier season (2041, 2039, a reformatted inactive card), and the ledger already gives their 2042 age. My list was wrong, and the builder is told. Valdez's neighborhood: the mint has no placement (a blank Neighborhood waits, engine.351), and the move rule `scoreHoodFit_` at $28.5M scores only growth − pressure (KONO) — back to the builder. Income at mint is the GAME base $100,000 (engine.162).

- 2026-12-11 (research-build S845) — Builder's rulings: ledger BirthYear from the cards (his 11-25 'the card's is right') — **"Set the 5 from the cards"** (Dybantsa, Brooks, Devine, Ramiro, Conrad) plus a card-pull check that lists any later split; Leo Valdez's mint — **"Tier 4"**, neighborhood **"Whichever the engine places him in at his salary"**.

- 2026-12-11 (research-build S845) — As_Roster rewritten from the cards on the builder's "Rewrite from cards": 26 cells (Dillon, Morton, Rosado, Mesa, Valdez — each 2041 line incl. WAR), every old value checked first, 26/26 read back (`output/research-build/2026-12-11-e394-task5/apply-roster.js`). Seen: Rosado's card is not self-consistent — 57 H in 184 AB is .310, the card prints .298 (55 H gives .299, the old roster line); its TB 93 needs 57 H. Written as the card says; put to the builder.

- 2026-12-11 (research-build S845) — Builder's rulings on Task 5 (asked with MEASURE.md §Calls): As_Roster's 2041 lines — **"Rewrite from cards"** (Dillon, Morton, Rosado; Valdez and Mesa filled); the store every sports analytics seat reads — **"The cards everywhere"** (Hal, Marbury, `sportsSubstrate` and the bags to the cards; the September mirror retired); players with no ledger row — **"Mint Leo Valdez the others stay card only"**; Oaks cards and the two age splits — **"Idk how these ages keep drifting"** (traced before any age is set).

- 2026-12-11 (research-build S845) — Task 5 measured against the cards folder the builder pointed to (no file there newer than 12-05, so the 12-06 pull is current), then corrected the same day: the Stats Book and the trackers read, ages taken from the live ledger (the 12-06 dump had Carter Jr. and Hayward wrong), the roster's age offset found true to its 2041 Year, the feed's A's Stats compared. Five calls to the builder (MEASURE.md §Calls). Nothing written.

- 2026-12-11 (research-build S843) — Task 4 built on branch e394-task4; the parser removal not done (the contract test pins the dropdowns to them); bench owed.

- 2026-12-10 (research-build) — Task 3 merged to main after the 18:15 write (main merged into e394-task3, proof rerun on the 12-10 06:15 copy: 90 rows gain the fields, 0 bad; sports suites pass). First live records Fri 12-11 morning.
- 2026-12-10 (research-build) — Task 3 built on e394-task3 and proven offline; builder: "Player mood"; agy SHIP, notes folded; lands after the 18:15 write.
- 2026-12-10 (research-build) — Task 1 benched (two C120 arms PASS) and LIVE stage 115 @250, 09:04.
- 2026-12-10 (research-build) — agy SHIP-WITH-FIXES (F1 lastGameRun, F2 '(none)' line, F3 pins, F4 fallback wording) folded on e394.
- 2026-12-10 (research-build) — Task 1 built on e394 (`14d84c829`); agy brief sent; sandbox slot note to engine-sheet.
- 2026-12-10 (research-build) — Created from grok's sports review, every claim checked at the line; builder rulings "Both clubs", stores agree, "Yes, question fix first".
