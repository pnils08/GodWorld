---
title: grok review — world-view / city view
created: 2026-12-10
updated: 2026-12-10
type: research
verdict: watch
tags: [world-view, research]
sources:
  - grok lane, read-only review (moved here from docs/for-claude-review/ 2026-12-10)
  - research-build check at the line 2026-12-10 (Sonnet checker per claim; rb re-opened the corrections and the load-bearing lines)
pointers:
  - "[[index]] — registered"
---

## Builder ruling (2026-12-10)

Which line leads a citizen's card: **"Big life events first"** — a wedding, move, birth, injury, hospital stay or arrest leads; an ordinary day only when the week had none.

## Checked at the line (research-build, 2026-12-10)

Nothing under world-view/ or scripts/worldViewCheck.js changed since 12-08 on main. Tracked: world-view/README.md I3, I7, I9, I10, I13, M1, M2, N5, N6, T1; ROLLOUT infrastructure.19, engine.374. Not tracked anywhere: card rank, double body, Easter, search, hospital. rb re-opened: build.js:124-128, Hospital_Ledger dump.

| # | grok claim | Verdict | Evidence |
|---|---|---|---|
| 1 | Card keeps the lowest rank; Wedding / Bond / Daily-Family are the rank-6 default; rank-9 classes lose | **held, worse** — 712 of 1,034 cards lead at rank 6 by log order (stable sort, no coded rule) | build.js:125-127; `kindOf` run on C119 |
| 1d | Sports-Injured painted "the game" | held | build.js:23 |
| 1e | Isabel Lopes' wedding is her sixth line | held; four Wedding lines in the week | C119 dump |
| 1f | Harry Hayward has five Sports-Injured lines | **wrong** — 2; three are AJ Dybantsa's | C119 dump |
| 2 | A mover is drawn on two streets; the check stays green | held — three people this week | worldViewCheck.js:299, :316-318 |
| 2b | A link resolves to the last street written | held, narrower — notice links only; the hash takes the first match | template.html:1796 |
| 3 | Easter on all 22 streets, no Scenes weight, nothing drawn | held — the Scenes gate is deliberate (build.js:401) | Neighborhood_Map; build.js:416-417 |
| 4a | Hospital_Ledger unread, patients walk the street | held, misleading — Lived_Events `hospital` rows become a street notice | build.js:708-726 |
| 4b | Yu Zen, Deacon Seymour, Maurice Franklin still admitted | **wrong** — discharged C109 / C107 / C111, recovered; StatusNow `active` is the pre-engine.364 value | Hospital_Ledger dump; buildCyclePacket.js:821-823 |
| 4c-e | Only Harry is open; Oakland Hospital (City-wide) has no door; Judicial_Ledger empty, Care_Justice_Census 216 rows C119 | held | build.js:772-773 |
| 5 | 697 of 1,160 timed lines name no place; 174 "off this street" | held, mislabelled — 91 of the 174 are programs, 79 on the person's own street; every program is marked `el` and has no spot | build.js:248; template.html:1270-1293 |
| 5b-d | 0.14 / 0.3 set-off; "nobody crosses" comment stale; ties end across the road | held | life-people.js:317-319, :212; template.html:1228 |
| 6 | Search on name / role / street, 60 hits; pace / words / sound behind ⋯ | held; a person link already exists in the URL hash | template.html:1535, 1795-1825, 206-217 |
| — | 140 cap should name the dropped | **wrong** — already in notShown; max this week 130 | build.js:235 |
| — | "Read the exported station list" | not available — ensureTransitMetrics.js exports nothing | build.js:374, :753 |
| — | Aligned section (Dial_Moves 2,912 rows, Casino 78, seeds 53, ship Math.random) | held | checker counts |

**New (checker):** loose lines repeat on both of a mover's streets (build.js:126); Hospital_Ledger StatusNow still `active` on three closed pre-364 rows (a data fact; readers must trust DischargeCycle — buildHealthSlice.js:103-109 does).

# grok review — world-view / city view (2026-12-10)

Read-only. The page is `world-view/` (`build.js` plus `template.html` and the life modules). Counts below are from the C119 beat dump and the ledger snapshot on disk. No sheet read, no cycle, no browser, no `worldViewCheck.js` run, no wiring card.

**Verdict: SHIP-WITH-FIXES.** The flight builds, the rooms open, and the check is written to keep names and lines word-for-word. The week you see from the air is a different week from the one on the lines. A wedding, a move, an injury, and Easter can all be true in the dump and invisible, or painted as an ordinary dusk, on the street.

The open work list in `world-view/README.md` (I7 through T1) is still the right list. This review is what that list is doing to a real week, plus the bugs the list does not name.

---

## What the page does

`world-view/build.js` reads one dumped week and writes one self-contained page. A person is placed on each neighborhood that appears on their life lines (`build.js:49-58`). The flying card keeps one line: the lowest rank from `kindOf`, and the first line when ranks tie (`build.js:125-127`). The street is one dusk scene (`template.html:5`). Weather tints the sky. It does not move the clock. A person's timed lines become a walk only when the place is on that same street, and only on some of the times they set off (`life-people.js:317-319`, chance 0.14, or 0.3 when the spot is far).

C119, counted here: 3,396 life lines, 1,031 people on a street, 1,160 lines with a morning / afternoon / evening tag. Of those, 289 name a place on that street or a household, 174 name a place that is not on that street, 697 name no place. West Oakland is the fullest street at 130 people. The cap of 140 (`build.js:230-235`) drops nobody this week. It will drop people with no mark on the card once a street passes it.

---

## Findings

### 1. The flying card throws away the week

`world-view/build.js:14-26` and `:125-127`.

Rank 0 wins. The default rank is 6. The explicit class for Advancement, Media, Undocked-Audience, Reputation, and Business-Gain is rank 9 (`:22`). A named class loses to every ordinary dial line. C119 has 71 Advancement lines and 51 Undocked-Audience lines. Any other line on that person hides them on the card.

`Wedding` matches none of the classes, so it is rank 6, color "an ordinary week". `Bond` (42 lines) and `Daily-Family` / `Neighborhood-Family` do not match `Household|Relationship|Alliance`, so they are not the pink "family and ties" color. The legend in `template.html:229-236` promises a color for a turning point, a move, a tie, a hard week, and the game. Most of the tags the engine actually writes (`Neighborhood-Sociability-Up-M`, `Daily-Family-Up-M`, `Bond`, `Wedding`) land on the cream default.

`Sports-Injured` matches `/^Sports/` and is painted "the game", the same green as `Sports-Win` (`:23`). A hard week is only a tag that starts with Strain, Friction, Rivalry, BoundaryCompromised, or Recovering, or that contains `-Down-` (`:20`, `:24`). An injury does not.

Input: Isabel Lopes, POP-00325, Fruitvale, C119. Her lines in log order, all rank 6: dropped their kid at a youth event; spent the afternoon with Luis Navarro; crossed the street rather than pass Milo Lanning (`-Down-`, so the hard color, same rank); ran drills; had dinner with Shawn Neighbor; `Wedding` — "married Shawn Neighbor; a household begins in Fruitvale"; a promotion correction that also contains `-Down-`.

Output: the card leads with the kid drop-off, in the ordinary color. The wedding is the sixth line. It is still in the person page's list. It is not what the flight shows. The same shape hits Shawn Neighbor, Ezekiel Campbell, and Grace Yamamoto (the other three `Wedding` lines this cycle).

Input: Harry Hayward, POP-01223. Five `Sports-Injured` lines, including "spent the evening with ice", plus a `Sports-Win`.

Output: rank 5 beats the ordinary lines, so the injury can lead. The color is still the game.

### 2. A person who moved this week stands on both streets at once

`world-view/build.js:49-58`. There is no later pass that keeps one body. `scripts/worldViewCheck.js:292-323` requires a line whose neighborhood is that street. It adds the id to a set (`:299`) and does not fail a second street.

Input: Habiba Morales, POP-00896. Home on the ledger is Piedmont Ave. Three C119 lines are stamped Temescal (coffee at Shafter Street Coffee, the OARI van, rent math). One line is stamped Piedmont Ave: "moved from Temescal to Piedmont Ave". Naoko Morales, POP-00852, is the same move, one line on each street. Janelle Rossi, POP-01139, has a civic line stamped East Oakland and "moved from East Oakland to Jack London".

Output: each of them is drawn on both streets for the whole flight, with a different headline on each. A link or a search hit resolves to whichever street was written last (`template.html:1796`). The other body is still walking.

Three people this week. The code does it for every line whose neighborhood differs, so a week with more moves multiplies it. This is the "one body" hole the work list calls T1. The check will stay green while it happens.

### 3. Easter is on every street's row, and the page says nothing

`world-view/build.js:412-417`.

A holiday is drawn only when that street's `Scenes` cell has `HolidayName:number` greater than 0. First Friday is not held to that. `FirstFriday` true with no scene weight still sets a night at weight 0, and the top line says "in the city" (`template.html:1439`).

Input: C119 `Neighborhood_Map.Holiday` is `Easter` on all 22 streets. `FirstFriday` is false. No street's `Scenes` contains `Easter`. The life lines know it (`holiday:Easter` on Habiba's rent line). The weather row is clear, 63 degrees.

Output: `h.night` is unset. No banner, no lights, and the top line does not say Easter. The street stays the one dusk scene.

### 4. People the hospital still has are on the pavement

`build.js` never reads `Hospital_Ledger`. The tab is in the dump. C119 holds five rows.

Input: Yu Zen, POP-00194, Rockridge, admitted cycle 105, status still active, cause a workplace accident. This week's lines: took Dax Monroe to the game; could not switch off at the table; "enjoyed a calm, uneventful day". Deacon Seymour, POP-00528, admitted cycle 105, still active, and this week "grabbed coffee from the cart outside the hospital" and met Fernando Lima for coffee. Maurice Franklin, POP-00801, admitted cycle 106, still active, with ordinary civic and personal lines. Harry Hayward, admitted cycle 119, status injured, and also on a street. All five hospital ids have life lines this week, so all five are placed.

Output: they walk with everyone else. Oakland Hospital's neighborhood is `City-wide`, so it is in `data.unplacedBiz` and has no door (`build.js:772-773`). There is nowhere to put an admission even if the page read the row.

The life lines and the hospital rows disagree. The page cannot settle that. It currently shows only the life lines. A hospital read should put the admission on the card beside the line, not delete the line.

`Judicial_Ledger` is in the dump and empty this week. `Care_Justice_Census` has 216 rows stamped 119 (tracked versus other residents, by neighborhood). Neither is read. That is work-list N5, and the hospital rows above are why it is no longer abstract.

### 5. The day is on the card, and rarely on the street

`build.js:36-47` keeps a line off the day when it has no `when:` tag. `template.html:1270-1293` turns a day entry into a spot only when the business or the home is on this street. Anything else is `el` and stays on the card. `life-people.js:317` rolls a 0.14 chance on setting off before it walks the route, then loops the same spots because the page has no clock (`world-view/README.md` already says the order is the order of the walk).

Input: the 1,160 timed lines above. 697 have no place id. 174 name a place off this street.

Output: the walk the builder asked for (door, work, the line's place, the person named) is a small share of the week, and a flight can cross a street without seeing one of them. Rooms already switch on the part of day. The street does not. That is work-list I7, and it is the reason a second pass of a street shows the same dusk.

The tie code still says nobody crosses (`template.html:1228-1231`) and gathers a knot onto one side. Crossings exist (`template.html:1290`, `life-people.js` `canCross`). `life-people.js:212` ends a conversation when the two are on opposite sides. A friend across the road is still not someone they walk over to. The comment and the crossing code describe two different streets.

### 6. Find, and the link, stop at the name

`template.html:1795` indexes name, role, and street. Not the lines, not what they said, not the business they run, not the id. `listPeople` (`:1813-1825`) shows 60 hits and stops. A person recorded but not placed is a disabled row, which is right, and only when the query already matches.

`fromHash` (`:2749-2751`) does open `#who-<name>-<id>`. The people list never offers that link. A name that two bodies share (finding 2, or two citizens) opens the first match.

Pace, the words, and sound sit behind the `⋯` menu (`template.html:206-217`). The thing that makes a street worth a second minute is the least visible control.

---

## Making it easier to use

These are page changes. They do not need a new engine row.

- Lead the card with the line a person would tell. A wedding, a move, a death, a retirement, an injury, an arrest, and a line the bond called for outrank a dial line. Same rank must not mean "whichever row was written first". The rest of the week stays on the person page, where it already is.
- One body. After a move, the new street. Earlier lines of that week travel with them, marked as the street they happened on. The check should fail a second body.
- Say the calendar's holiday on the top line even when `Scenes` has no weight for it, the way a First Friday with weight 0 already says "in the city". Dress is still the builder's. Silence is the bug.
- Search the lines and the id. Show the rest of the hits past 60. Put "link to this person" on the card, using the hash that already works.
- A filter on the people list for the legend: a hard week, a move, the game, a tie. Today the colors do not mean those things (finding 1). The filter is worth it after the colors do.
- Homes is a hidden button until a street has a block. The residential street is where owners live, and nothing in the flight points at it.

---

## What would make someone stay

The pull is the next part of someone's day, not a score. A point total, a streak of the viewer, or a second life to steer would fight the page. The work list already has the pieces. They are the engagement.

- **Morning, afternoon, evening on the street (I7).** Rooms already do this. The street is one dusk, including on a clear 63-degree Easter week. Light, who is out, and which shops are open should follow the part of day the lines already carry. That is the reason to watch a street instead of scrubbing past it. One pass becomes three, and they are different.
- **One body on the week's path (T1).** He already asked for the citizen to appear only where that body is. The camera follow in `WV_DEBUG.follow` is a test hook, not a mode. Once there is one body, "watch this person" is a camera on that path: door, work, the place the line names, including a place on the next street. A place on another street is already flagged `el`. The page refuses to walk it.
- **Open on the line the card currently hides.** Ten seconds on the wedding, the move, the injury, the chaos car, then the street they stand on. The flight today opens on whoever the layout seeded near the gate.
- **The ship can stay a surprise.** `template.html:608-613` uses `Math.random` for whether it passes and which way. The pilot is the show's record. Chance is the right tool for an egg. It is the wrong tool for who is on the pavement. `sound.js:18-19` is chance on purpose for texture. The `Math.random` fallbacks in `life-traffic.js:27`, `life-rail.js:21`, and `life-water.js:934` only run when the page's seeded `rng` is missing. On the built page they do not run.

What not to add: a needs meter, a viewer level, or a mode that plays a citizen as a character you control. The plan file for "a moment has a place" already records a follow-one-life redesign as rejected. T1 is the version he asked for. This review does not reopen the other one.

---

## Fixes in the page's own code

| What | Where | Change |
|---|---|---|
| Card rank | `build.js:14-26`, `:125-127` | Wedding, Bond, Family, injury, and the rank-9 classes get a rank that can win. Tie broken by a fixed order, not log order. |
| Two streets | `build.js:49-58`, `worldViewCheck.js:299` | One street per id. Check fails the second. |
| Holiday silence | `build.js:412-417` | `Holiday` other than `none` is announced at weight 0 when `Scenes` lacks it. |
| Hospital on the card | new read next to the lived-event block, `build.js:708` | Admission status, cause, admit cycle, beside the person. Do not drop their lines. |
| Stale "nobody crosses" | `template.html:1228` | The knot may use a crossing. `life-people.js:212` should not end a tie only because they started on opposite sides. |
| Search | `template.html:1795`, `:1816` | Index lines, said, business, id. Page the hits. |
| Day roll | `life-people.js:317` | Someone with a route sets off toward the next place of the day as the usual walk, not a 0.14 aside. The shop browse stays the aside. |

Smaller, still real:

- The 140 cap should name the dropped people in the build log the way `notShown` already does for the others. This week it drops nobody.
- Reflections in the dump stop at cycle 118 (229 that week, 0 stamped 119). The card is quoting last week. That matches the README (the page rebuilds at the fire, not each morning). Worth a line on the card when the quote's cycle is not the page's cycle, if that line is not already obvious. `saidOne` stores `c` (`build.js:84`).
- `new Function` on `utilities/ensureTransitMetrics.js` (`build.js:374` and `:753`) is how the station list is pulled out of an engine file. A syntax change there removes the rail and warns. Reading the exported list would fail the same way, louder.

---

## Already in the sim, not on the page

The engine is ahead of the picture. None of these need a new producer. They need a reader, and a ruling on what the street does with them.

- **Dial moves.** `Dial_Moves` has 2,912 rows this cycle, 1,025 people. The page reads `DialState.base.sociability` only, and only to decide who dances (`build.js:154-156`, bar 60). A person whose composure fell does not look any different, and the card does not say the dial moved. Work-list N6.
- **Bets.** `Casino_Ledger` has 78 rows placed or settled in 119. A sports win and a sports loss with a stake. Game night hangs pennants (`build.js:702`). It does not show that anyone had money on the game.
- **Story seeds.** 53 seeds stamped 119: civic 26, culture 23, business 3, sports 1. Each names a neighborhood and often a citizen. The page does not read `Story_Seed_Deck`. A seed is a desk's assignment, not a street fact, so this one should stay off the pavement unless he wants the flight to open on the same places the newsroom was pointed at.
- **Offices.** `Civic_Office_Ledger` is a full tab with no cycle column. City hall is a place type (`build.js:358`). The mayor and the council are not marked on it.
- **The citizen's own spot.** The ledger snapshot's fields include employer, dials, and status. They do not include a spot id. Work-list I3 stays waiting. There is nothing for the page to mark a regular with.
- **Weather by neighborhood** is a separate ready row (engine.374). The page has one city weather row, correctly. Per-street sky waits on that row, not on a guess in `build.js`.
- **Places the line already names.** 174 timed lines point at a business, a home, or a program that is not on the street the person is drawn on. The id is the engine's. The page stores `el` and does not walk it. That is the missed walk, not a missing column.
- **Staff versus the room.** The business panel lists everyone with `EmployerBizId`, including a status that is not Active (`build.js:225`). The room draws only people with a line. That split is deliberate (README R1). The panel can still read as "these people are at work" on a street where the room is empty.
- **Trains.** Ridership is a notice, and the gap between trains shortens on a busy week. How full a car looks does not change (README item 6, still open). The number is already on the notice.

---

## Ideas, his to take or leave

- The flight opens on a street's one sharp fact, then flies. C119's sharp facts are four weddings, three moves, Harry's injury, four people still carried as hospital admissions, and Easter with no dress. Today it opens on the seeded crowd.
- A household door gets the wedding line the week the household begins. The home panel already lists who lives there. The week it started is a `since` cycle, not the sentence.
- Once Oakland Hospital has a street, the admission is a room, same as a clinic. Until then it is a notice on the person's card and on the street they are drawn on, with the contradiction visible.
- Game night at the ground shows who in the dump had a stake, as names on the notice, not as extra bodies.
- Council on the city-hall panel: the office, the holder, the status. Vote math stays in the paper.
- The back-row works and the campus lofts (I9) made West Oakland read as a boom. The other employer labels still draw as the default street. Nightlife, noise, and retail are numbers behind the top line and do not change the picture (README item 1, still open). One label at a time, the way campus was done, is the way that stays honest.
- The stadiums are still a fixed share built (I10). A week where the feed says the ground is further along should move that share. The feed is already on the notice.
- Page weight and a link straight into a room (M1, M2) are still open. The 3D-missing line exists (`template.html:252` and `:266`). The scripts are still two CDNs with no timeout of their own, so a hung load is a blank page until the browser gives up.
- Sound inside a room (I13) is the one that makes "go inside" feel like a place. The street currently keeps playing.

---

## What was not checked

The page was not opened. `worldViewCheck.js` was read, not run. The C119 counts are a local read of `output/beats/` and `output/simulation_ledger_snapshot.jsonl`. A published copy can be older than this dump. The three double-placed people, the four weddings, the hospital rows, and the Easter cells are in this dump. Whether the last published page was built from it was not checked.
