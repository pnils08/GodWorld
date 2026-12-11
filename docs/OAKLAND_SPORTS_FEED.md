---
title: Oakland Sports Feed
created: 2026-07-28
updated: 2026-11-07
type: reference
tags: [sports, engine, citizens, active]
sources:
  - Mike-direct 2026-07-28 — roster sport-stat columns hold the current player stat lines for handy reference
  - schemas/SCHEMA_HEADERS.md §Oakland_Sports_Feed, §As_Roster, §Oaks_Roster
  - phase02-world-state/applySportsSeason.js
  - phase05-citizens/applyGameNightMoments.js
  - phase05-citizens/generateCitizensEvents.js
  - phase07-evening-media/sportsStreaming.js and storyHook.js
  - scripts/buildDeskPackets.js, buildWorldSummary.js, and preflightInputCheck.js
  - lib/wakePerception.js
  - phase10-persistence/compileHandoff.js
  - scripts/sportsFeedContract.js, sportsFeedWriter.js, and sportsPreviewToken.js
  - dashboard/sportsRoutes.js
pointers:
  - "[[research/2026-07-27-oakland-sports-feed-entry-dashboard]] — entry-UI research and proposed Sports Engine boundary"
  - "[[engine/ROLLOUT_PLAN]] — engine.89 workspace-plan discovery pointer"
  - "[[archive/plans/2026-07-30-oakland-sports-workspace]] — approved engine.89 implementation plan"
  - "[[plans/2026-07-05-game-night-connection-design]] — downstream game-night design history"
  - "[[engine/archive/ENGINE_REPAIR]] §engine.40 — sports-stat intake"
  - "[[engine/archive/ENGINE_REPAIR]] §engine.77 — sports-event state and LifeHistory intake"
  - "[[SPREADSHEET]] — wider Google Sheets environment"
---

# Oakland Sports Feed

`Oakland_Sports_Feed` is the builder-authored sports signal ledger. It supplies
structured facts and story framing for Oakland sports activity. Engine Phases
and newsroom scripts read it; it is not itself a published Article, and it does
not replace `As_Roster`, `Oaks_Roster`, or `Simulation_Ledger` as the authority
for citizen identity and roster state.

This reference documents verified current behavior. Dashboard Waves A–C are
implemented in the source tree. Private Tailscale HTTPS is deployed and direct
public access to port `3001` is blocked; the sports-write runtime restart,
authenticated sports read/preview proof, and one real append proof remain
separately gated. The write feature is disabled by default.

## Authority and safety

- The column contract is the `Oakland_Sports_Feed` section of
  [schemas/SCHEMA_HEADERS.md](../schemas/SCHEMA_HEADERS.md).
- Rows are manually authored world inputs. Never invent names, POPIDs, teams,
  results, records, statistics, quotes, neighborhoods, or events.
- `As_Roster` and `Oaks_Roster` are the roster ledgers. A feed row does not
  currently mutate either roster.
- Published Bay Tribune material remains the paper-of-record for narrative
  appearances.
- A current-Cycle feed entry may affect citizens and the city during the engine
  run. Treat it as canon-bearing input even before publication.

## Team contract

| Internal ID | Dashboard label | New feed value | Compatibility reads |
|---|---|---|---|
| `as` | The A's | `A's` | — |
| `oaks` | The Oaks | `Oaks` | `NBA`, `Warriors` — **retired**, read-only history (see below) |

New drafts accept only the internal IDs and project only `A's` or `Oaks`.
`NBA` and `Warriors` are **retired pre-Oaks labels** (C84–C92, the build-up
before the Oaks story arc; Bulls/Chicago is canon only, not active). The Node
contract still reads them without throwing, tagged `legacy: true` with a
warning, so history projections and the dashboard keep working; the Phase 2
engine reader returns `''` for them and ignores the row, and **neither casino
path matches them to the Oaks** — a real-NBA game-result can never settle an
Oaks wager. Nothing rewrites the cells. The Phase 2 reader also preserves its
historical free-text matching and NFL active-sport compatibility; neither is a
third new-write team. Unknown nonblank values are logged and skipped, while
blank values remain silent.

## Current flow

```text
Manual Sheet entry
       │
       ▼
Oakland_Sports_Feed
       ├── Phase 2: sports context, team state, sentiment, neighborhood effects
       ├── Phase 5: named-player moments and watching-citizen game-night events
       ├── Phase 7: evening sports text and story hooks
       ├── Node: world summary, desk packets, citizen wake, review/handoff
       └── Dashboard: exact-Cycle read, inherited state, preview, gated append
```

The feed has two different time views:

- **Current-Cycle event view:** Phase 5, evening media, and most newsroom
  surfaces select rows whose `Cycle` equals the engine Cycle.
- **Through-Cycle team-state view:** Phase 2 scans rows through the current
  Cycle and keeps the latest non-empty, non-dash state values for each exact
  team key. Within one Cycle, later informative records can override earlier
  records; a no-information record cannot replace an informative one.

Phase 2 only lets a team's accumulated state affect a Cycle when that team also
has a current-Cycle row. Old team state does not speak by itself.

## Nineteen-column contract

`VideoGameDate` and `VideoGame` were deleted on 2026-09-19 (Mike's go; plan §0 "no new column" ruling). Their 139 historical cells are archived in `output/engine-sheet/oakland_sports_feed_dead_columns_2026-09-19.json`. Every reader finds columns by header name, so letters below describe today's sheet, not a contract.

| Col | Header | What the engine does with it (audited 2026-09-19) | Entry guidance |
|---|---|---|---|
| A | `Cycle` | Only rows for the Cycle being run are read; only teams with a row that Cycle count | Required |
| B | `SeasonType` | City phase = the deepest phase across both teams; within a team the Cycle's LAST row wins; `world-series`/`finals` alias `championship` (final round on, not won). Round words (engine.208, 2026-10-03): `wild-card`, `division-series`, `league-championship` (A's), `play-in`, `first-round`, `conference-semis`, `conference-finals` (Oaks) — pick the round once a series is set; each counts as `playoffs` for the city and is the fans' lens (`S.sportsWeek[f].lens`): a held round week is a run, a won `championship` row is the title. A no-game row still sets the phase today (fifth-block Q1 fix pending) | Required; dropdown |
| C | `EventType` | `game-result` (and anything containing `game`) drives game-night moments and casino settlement; `season-state` pairs with a `none` week; every other type is newsroom context | Required; dropdown lists the kinds actually authored (injury, trade-recap, team-update, re-signing, rumor, draft, breaking-news, awards, community-outreach). Ledger roster changes go through the dashboard |
| D | `TeamsUsed` | Groups state per franchise; `NBA`/`Warriors` are retired and ignored | Required: A's or Oaks |
| E | `NamesUsed` | On game rows, a name matching an Active citizen's `First Last` (any case) gets one game-night moment; split on `, | ; /`. On a `question` row (K) every living citizen named is asked — on a club or not (engine.338) | Use ledger names |
| F | `Notes` | Newsroom only (handoff, desk packets, slices) — except on a `question` row (K), where this cell IS the question: written word for word to each named citizen as a `[Question]` life line (engine.338); blank asks nothing | Your voice; facts in the structured columns |
| G | `Stats` | Newsroom only; does not touch roster stat columns | Use dashboard stat capture to change roster stats |
| H | `Team Record` | Base of the team's city sports sentiment (win % term) | `W-L`; series records like `3-1` parse; required on `game-result` in the dashboard |
| I | `StoryAngle` | Leads the sports media line and desk slices | Your headline instinct |
| J | `PlayerMood` | engine.331: on a game row each named player's game-night line ends with a clause for this mood (every dropdown word has its own three). On a game row with no `Streak` it sets the night for fans and households (`confident`/`dominant`/`locked-in`/`electric` win, `frustrated`/`uncertain` loss, the rest neutral). Also the citizen wake text and the newsroom. Makes no trigger | Dropdown; an off-list mood adds nothing |
| K | `EventTrigger` | engine.331: a MOMENT on this row, this Cycle only — every A's / Oaks row's word counts, and a blank, `-` or `none` row is no moment (nothing carries). 39 dropdown words, each a sports story hook: in-season good and bad nights, and off-season / front-office moves for both clubs. `awards`, `draft`, `spring-training`, `blockbuster-trade`, `call-up` read as `award`, `draft-night`, `camp-opens`, `traded`, `debut`. The engine adds its own: `hot-streak` / `cold-streak` when the week is hot / cold (row M), `championship` when a game row of the week has SeasonType `championship`. Typed `hot-streak` / `cold-streak` and off-list words make nothing (one log line each per Cycle). `S.sportsFeedEntries[i].eventTrigger` carries the canonical word. **`question` (engine.338, builder 2026-11-07/08)** is the one dropdown word that is not a story: the builder's question to the citizen(s) in NamesUsed (E), the Notes cell (F) verbatim. Exempt from the team gate (TeamsUsed may be blank — a MUBA legend is asked like an A's player); the row writes no game-night texture, only the `[Question]` line under a bare `Question` log tag; no dial (only the answer moves him); no story hook and no sports seed (`feedMoments_` drops it — the Tribune hears the answer). His next owed wake carries the question and his answer routes to Advancement_Intake1 (the cron half, engine.338 Task 3) | Use the dropdown |
| L | `HomeNeighborhood` | That hood counts as a game day for transit (this Cycle's rows) and gets the team's game-day crowd in the evening crowd map (a blank row keeps the last hood for the crowd) | One of the 22 map hoods — the dropdown reads Neighborhood_Map. Plan ruling: comes off the tab once Task 3 moves transit to the stadium zone |
| M | `Streak` | The week's run = the Streak on its last accepted game row. A run at World_Config `sportsStreakHeadline` (5) that the week's result agrees with makes the team hot or cold (engine.331, one decision): the business headline, the `hot-streak` / `cold-streak` hook, and the streak / skid lines for players, fans and households on game night. A row's W or L sets that night win or loss; casino settlement when there is no `WeekRecord` | `W<n>` / `L<n>`, on the game row |
| N | `FanSentiment` | City sports sentiment: electric/euphoric +0.02, high/confident/excited +0.01, uncertain/anxious −0.005, low/apathetic/disappointed −0.01, frustrated/angry/hostile −0.02, neutral/moderate 0 | Dropdown |
| O | `FranchiseStability` | Parsed, result unread (retail term nothing consumes) — newsroom only | Dropdown; wiring is Tasks 3–4 |
| P | `EconomicFootprint` | ±a little game-day crowd in the team's hood (traffic term); its retail term is unread | Dropdown |
| Q | `CommunityInvestment` | Parsed, result unread (community term nothing consumes) — newsroom only | Dropdown; wiring is Tasks 3–4 |
| R | `MediaProfile` | Scales team sentiment: local ×0.8, regional ×1.0, national/international ×1.5 | Dropdown |
| S | `WeekRecord` | The franchise's games this Cycle in order; the casino settles on the first game; handoff `Week:` line | `H:W H:L A:W`; `none` with `season-state`; one per franchise per Cycle |

### EventTrigger audit (2026-09-19)

Authored C100–C108, per team per Cycle: 18 triggers; 4 made a story hook
(`debut` ×2, `home-opener`, `cold-streak`). The rest (`playoffs`, `pre-season`,
`awards`, `community outreach`, `breaking-news`, `all-star`, `summer league`)
made no hook and blocked the inferred one — at C108 the A's `playoffs`
suppresses the `championship` hook the phase would infer. All-time authored:
hot-streak 46, breaking-news 16, playoffs 9, home-opener 8, playoff-push 8,
pre-season 7, awards 7, cold-streak 5, draft 4, community outreach 4, and
twelve one-to-two-use words. Which of these words should become hooks is a sim
call for Mike (plan Task 1 item 3d). **Ruled 2026-11-05 (engine.331):** the list,
aliases and `breaking-news` (stays an EventType) are in row K and
[[plans/2026-11-05-sports-feed-triggers]].

The FanSentiment–MediaProfile dropdowns carry exactly the words the engine parses (engine.202 cut 3);
the sheet still allows other text, which the engine treats as neutral. Re-run
**Setup Sports Feed Validation** from the GodWorld menu to apply the current
dropdowns and notes — the setup reads columns by header name.

The current preflight requires `Cycle`, `SeasonType`, `EventType`, and
`TeamsUsed` on every current-Cycle row. It recommends `NamesUsed`,
`Team Record`, `FanSentiment`, and `PlayerMood`. It checks presence, not the
complete format or roster contract.

### Weekly contract (LIVE 2026-09-18)

`WeekRecord` is the last column (S since the 2026-09-19 dead-column deletion;
appended at U on 2026-09-18). Live since PROD @98 after a bench proof on
SANDBOX 0908 C115.
A bad cell is rejected alone, never the Cycle: the row still counts, its week
is dropped, and one `Engine_Errors` row names the sheet row. A second week for
the same franchise and Cycle is refused by the dashboard and ignored by the
engine (the first stands). The later `HomeNeighborhood` removal waits on
Task 3 (transit reads the stadium zone instead); tracked in Task 1 of
[[plans/2026-09-11-sports-as-a-lived-system]].

## Phase 2 behavior

[phase02-world-state/applySportsSeason.js](../phase02-world-state/applySportsSeason.js)
has two related jobs.

### Current-Cycle context

It maps the active columns into in-memory sports entries. Feed-driven mode
derives a canonical phase for each team and publishes the deepest phase as
`sportsSeason`; an empty current-Cycle feed yields `off-season`. The old
blanket off-season sentinel was removed by engine.131.

The feed still sets `sportsAtmosphereEnabled=false`. A `World_Config`
override enables the dedicated atmosphere branches. Engine.210 runs the
sports read before seasonal weights and lets recorded feed phases affect
event weights while retaining those atmosphere guards. Its sandbox proof
and the deferred population/economy effects are recorded in the owning plan.

### Team state and effects

For each normalized A's/Oaks team key—and any historical NFL compatibility
row—the reducer keeps the latest non-empty, non-dash record, streak, fan sentiment,
franchise stability, economic footprint, community investment, media profile,
and related values through the Cycle. `NBA` and `Warriors` rows are retired
history and contribute nothing to team state.

The engine.203 D1/D4 correction is present in repository commit `6b4a8701`;
deployment was not reverified for this reference update.
Record assignment uses the same `parseWinPercentage_` as sentiment: filler `0-0`
or an unparseable value cannot erase a played record. A team with only `0-0`
keeps it and contributes zero base sentiment; a played `0-3` remains informative.
Blank and literal `-` fields preserve earlier values.

The reducer uses `canonicalSportsPhase_` for SeasonType for the sentiment line
(engine.331: it no longer carries a trigger or a mood). Existing aliases apply, including `summer league` to `preseason`;
unknown or blank phases fail closed to `off-season`.

### How the feed moves city mood (PROD `ae9278aa`, LIVE 2026-10-11 — engine.194 + engine.203d)

What the engine reads, per franchise (A's, Oaks) per Cycle:

1. **Were there games?** Only the `WeekRecord` marks count: each `H:W` / `H:L` / `A:W` / `A:L` is one game
   (wins + losses = games that week). A row with no mark — `season-state`, `editorial-note`, a championship
   write-up row — is not a game.
2. **A week with games:** mood share = 0.5 × (the week's result against the franchise's own recent
   expectation) × the round's reach (`SPORTS_REACH_`: preseason 0.15 … division series 0.60 … championship
   1.00), capped at ±0.10. `Team Record`, `Streak`, `FanSentiment` and `MediaProfile` no longer move the
   number — they stay story and trigger inputs.
3. **A week without games:** the franchise speaks the aftermath of its last game week, read from the
   `SeasonType` on that franchise's **last row** of that Cycle:
   - `championship` and at least one win → **title**: the last week's share × `sportsFadeRate` (0.85) each
     quiet Cycle;
   - `championship` with no win, any playoff round (`playoffs`, `wild-card`, `division-series`,
     `league-championship`, `finals` …), or a losing week → **elimination**: −|share| held one Cycle, then fading;
   - anything else → a plain fade.
   Below 0.01 the aftermath is zero. The C110 title (+0.10) reads +0.085 at C111, +0.072 at C112, and is spent
   at C125 unless the A's play first — the next game week replaces it.

**What a played week fires (engine.387, PROD stage 110, 2026-12-09).** A club played = its marks give `g > 0`
(`S.sportsWeek[club].g`, `applySportsSeason.js`) — the same test game night uses. A played week fires, once each: the
sports texture (`textureTriggers.js`), story hook (`storyHook.js`), story seed (`applyStorySeeds.js`), the TV broadcast
suffix (`buildEveningMedia.js`), the game-night / sports-fever vibe (`buildNightLife.js`), the fast-food pick
(`buildEveningFood.js`), and the city-event sports pools (`buildCityEvents.js`); the night's club facts ride the snapshot
to next Cycle's ECL lines (`clubNight`, `nightClubPhase`). The phase every one of them reads is taken from the club's own
game rows — the deepest `SeasonType` among rows with a mark (`gamePhase`, `applySportsSeason.js:371`; `playedClubPhase_`,
`utilities/sportsWeekRecord.js:350`); `post-season` reads as `playoffs`; the season word on a non-game row (`season-state`,
`editorial-note`) no longer sets it. A week no club played fires none of these. A `game-result` row with no `WeekRecord`
mark counts as no game; pre-flight warns on it (`scripts/preflightInputCheck.js` `unmarkedGameRows`). The Maker override
(`sportsAtmosphereEnabled`) keeps the declared season word.

Known holes (the engine should read the feed as the operator fills it — fixes not yet built):
- **Row order:** title vs elimination comes from the franchise's *last* row in its last game week. A
  championship write-up row entered *before* the game rows would read as an elimination.
- **Gap week between rounds:** a playoff game week followed by a Cycle with no game rows reads as an
  elimination, even when that Cycle's rows still say `playoffs`. The engine cannot tell a rest week from
  being knocked out.

Current effects include:

- record, streak, fan sentiment, season, and media-profile adjustments to
  `sportsSentimentBoost`;
- folding that boost into final city sentiment;
- sports moments: each A's / Oaks row's own canonical trigger this Cycle, plus the engine's
  hot-/cold-streak (the streak headline's decision) and the clinch-row championship (engine.331);
- computed neighborhood traffic, retail, nightlife, and community values;
  the evening consumer uses only traffic to adjust crowd counts, while the
  retail/nightlife/community values still lack consumers;
- attributed `Ripple_Ledger` rows with cause `Oakland_Sports_Feed`.

The exact sentiment calculation is engine logic, not an entry target. The
operator supplies facts and state; the engine calculates the consequence.

## Phase 5 citizen behavior

### Named players

[phase05-citizens/applyGameNightMoments.js](../phase05-citizens/applyGameNightMoments.js)
uses current-Cycle entries whose `EventType` contains `game`. It splits
`NamesUsed` on commas, pipes, semicolons, or slashes, then matches the
lowercased exact `First Last` against active `Simulation_Ledger` citizens.

A resolved named player can receive:

- a `LifeHistory` game-night moment;
- a `LifeHistory_Log` row;
- `Ripple_Ledger` attribution with cause
  `Oakland_Sports_Feed.gameNight`.

The moment is bucketed from the row's `Streak` and the week's hot/cold (engine.331):
a W row is a win-streak night in a hot week, else a win; an L row a skid night in a cold
week, else a loss; a row with no Streak takes its tone from `PlayerMood`. The row's mood
then closes the line with a clause. Fans and households read the same bucket. An
unmatched or inactive name does not receive this moment.

### Watching citizens

[phase05-citizens/generateCitizensEvents.js](../phase05-citizens/generateCitizensEvents.js)
uses a current-Cycle game entry to build a city game-night event pool. Eligible
citizens may draw a watching/attending/reaction event weighted by sports
sentiment. Selected citizens receive a citizen event, LifeHistory text, and
Ripple attribution.

This is probabilistic. A valid game row makes the pool eligible; it does not
guarantee a moment for every citizen.

## Media and supporting consumers

**Row delivery log (2026-09-19).** Every weekday angle wake (06:15) logs which
sports writers have received each of the Cycle's feed rows — matched against
each writer's slice and packet, plus the world summary and sports desk packet.
Lines tagged `[sports-rows]` in `logs/newsroom-fanout.log`; full report in
`output/cron-compare/sports_row_delivery_c{N}.json`. Cumulative through the
week (each sports seat's files appear on its grid day), so Thursday's run is
the verdict. A `STRANDED` row reached no writer (it may still be in the world
summary). Built by `feedRowDelivery` in `scripts/sportsSubstrate.js`.

| Consumer | Current use | Important limitation |
|---|---|---|
| `phase07-evening-media/sportsStreaming.js` | Builds evening sports text, preferring `StoryAngle` and then team/event/notes | Uses current-Cycle entries and last-entry details |
| `phase07-evening-media/storyHook.js` | Converts sports moments into story hooks, one per team per word | Every word Phase 2 emits has a hook (pinned by `sportsFeedContract.test.js`) |
| `scripts/buildWorldSummary.js` | Emits current and two prior Cycles with story, record, streak, mood, sentiment, and neighborhood context | Reads the live Sheet when run |
| `scripts/buildDeskPackets.js` | Builds exact-Cycle A's/Oaks sports digests for newsroom packets | Historical Oakland rows are no longer substituted when the Cycle is empty |
| `lib/wakePerception.js` | Gives citizens a latest-Cycle A's perception slice | A's-only; does not provide Oaks parity |
| `phase10-persistence/compileHandoff.js` | Adds exact-Cycle A's/Oaks feed data to handoff text | Reads all twenty feed columns; roster canon-reference parity remains separate work |
| `scripts/preflightInputCheck.js` | Checks current-Cycle required/recommended presence | Does not validate full enums, formats, or roster identity |
| `dashboard/sportsRoutes.js` | Projects live feed and roster reads, local Notebook artifacts, deterministic previews, and the feature-gated verified append route | Append stays disabled until HTTPS/private-bind/security configuration, review, deployment approval, and live proof |

## Roster relationship

### `As_Roster`

`As_Roster` has 26 columns:

- identity and roster fields: POPID, First, Middle, Last, Tier, Position, Team, Salary;
- current batting-stat fields: AB, AVG, H, HR, RBI, SB, SO;
- current pitching-stat fields: IP, ERA, W-L, SV, SO, BB;
- current summary stat: WAR;
- reference fields: Awards, Current MLB rating, Year, Age.

The dashboard stat-intake allowlist may update pitching SO at column T and BB
at column U. SV at column S and WAR at column V are projected for reference but
remain read-only.

It is also read by several canon/reviewer and reference-building scripts.

### `Oaks_Roster`

`Oaks_Roster` has 18 columns (the builder's layout, read 2026-11-07; no Middle):

- identity and roster fields: POPID, First, Last, Tier, Position, Team, Salary;
- current per-game basketball line: MIN, PTS, REB, AST, STL, BLK, TO, FG%, FGA,
  3P%, 3PA (H–R). The dashboard stat-intake allowlist covers all eleven.

The dashboard reads identity cells by header on both tabs and stat cells by
column; a tab whose headers differ from the contract (`ROSTER_SCHEMAS`,
`scripts/sportsWorkspaceProjection.js`) stops the sports workspace rather than
read or write the wrong column (pipeline.102).

It is not currently wired into all of the canon/reviewer paths that use
`As_Roster`.

### Current tie-in

The feed engine does not perform a live lookup against either roster. The
relationship is conventional:

- `TeamsUsed` identifies the team;
- `NamesUsed` carries display names;
- an exact active `Simulation_Ledger` name match enables named-player moments.

Therefore a roster picker is a safety improvement only when the server validates
the selection, preserves the POPID in the staged submission, and writes the
compatible exact name. A feed-only entry still does not trade, sign, injure,
release, or call up a player. The source-built mutation path accepts only one
exact roster/ledger participant and one of four bounded actions: `injury`,
`return`, `call-up`, or `trade-away`.

The sport-specific roster columns are Mike's handy current-stat-line snapshot.
`As_Roster` and `Oaks_Roster` are authoritative for current-season values.
Feed `Stats` describe the event for downstream story context; they are never a
hidden structured payload. A `stat-capture` confirmation updates only reviewed,
allowlisted roster cells and appends one compatible feed row in the same batch.
Season history remains a separate TrueSource concern.

## Current entry checklist

The private dashboard workspace is deployed and live-read proved. Sports writes
remain disabled, so continue to use the Sheet directly for entries:

1. Enter the exact Cycle.
2. Enter `SeasonType`, `EventType`, and canonical `TeamsUsed` on every row.
3. Use exact roster-backed `First Last` values in `NamesUsed`.
4. Preserve factual detail in `Notes`, verified event values in `Stats`, and
   the intended framing in `StoryAngle`; update current player lines separately.
5. Add only the event controls and team-state values supported by what happened.
6. Remember that a later non-empty team-state value in the same Cycle overrides
   an earlier one.
7. Treat roster/status changes as one separately confirmed engine.77 operation;
   until the Dashboard source is deployed and live-proved, perform it only
   through the existing operator-controlled Sheet workflow.
8. Run the documented current-Cycle preflight before an engine Cycle.

## Workspace implementation (Waves A–C)

The source tree now contains a dashboard **Cycle Sports Workspace**, not a
replacement Sheet schema:

- choose Cycle and team once;
- select an event template;
- pick players from `As_Roster` or `Oaks_Roster`;
- see each selected player's current stat line without retyping it;
- enter the good story detail in a short event card;
- edit team state separately, with inherited values visible;
- preview newsroom, city, neighborhood, named-player, and watching-citizen
  effects;
- inspect the exact twenty-column compatibility row;
- keep Notebook Daily items permanently `NOT CANON` and attach provenance only;
- review current-season stat diffs without collapsing the A's duplicate `SO`
  headers;
- preview exact roster/citizen state, deterministic LifeHistory/log text, and
  citizen Ripple attribution for the four engine.77 actions;
- confirm one atomic feed/stat or feed/state/life/Ripple batch only through the
  separately gated browser flow;
- perform no NotebookLM, Drive, memory, publication, deployment, or service
  write.

The implemented server routes are `GET /api/sports/overview`,
`GET /api/sports/workspace`, `GET /api/sports/notebook`, and
`POST /api/sports/preview`, plus disabled-by-default
`POST /api/sports/entries`. Responses share contract version 1, provenance,
warnings, safe errors, and a 60-second live-Sheet cache with explicit stale
failover. The local Notebook adapter reads only complete
`output/notebooklm/daily/c<Cycle>/<pack-hash>/` artifacts.

The extended writer signs 15-minute previews with a stable server secret and
server-generated idempotency key. It binds the actor, projected feed row,
selected physical roster and citizen rows, exact source headers, and CSRF nonce.
One process-global lock revalidates those sources, rejects any formula-backed
update target, and sends one `spreadsheets.batchUpdate` request. Immediately
before that batch, the writer re-resolves the `LifeHistory_Log` and
`Ripple_Ledger` append targets. One moved target causes one fresh
formula-visible preflight and one re-check; a second move returns
`409 sports_source_changed` before any batch. The writer never retries after
`batchUpdate`, because an ambiguous result may already have applied. Numeric
stat fields use numeric `userEnteredValue`; W-L and narrative/state cells remain
explicit strings.
Exact read-back covers the feed, roster, citizen, `LifeHistory_Log`, and
`Ripple_Ledger` surfaces applicable to the action. The metadata-only audit
stores the actual resolved ranges plus hashed before/after values for every
target cell; it does not duplicate Notes, Stats, HealthCause, or LifeHistory
prose. A structured Google 4xx rejection is a proven no-op and does not latch
the writer. A timeout, lost response, or read-back mismatch remains ambiguous
and disables later writes in that process for builder review.

`trade-away` writes `Status=Traded` but deletes or archives no row; engine.90
owns any later departure archive. `season-close` remains fail-closed until an
updated authoritative TrueSource establishes the complete row/header payload.

The route refuses writes unless its feature flag is enabled, dashboard
authentication and the separate sports-write capability are both configured,
and the dashboard is loopback-bound behind the exact configured HTTPS origin
with a Secure cookie. Dashboard authentication plus the capability are the
authorization controls; HTTPS, same-origin, Secure-cookie, and loopback checks
are proxy/transport attestations. Sports request bodies are capped at 64 KiB
before JSON parsing and feed fields at 50,000 characters. Tailscale Serve now
provides private HTTPS at `https://godworld.tail6d8700.ts.net`, and UFW blocks
direct public access to `3001/tcp`. The Dashboard has not been restarted with
the loopback/Secure-cookie sports-write configuration, so the source still
cannot report itself ready for live appends. Authenticated sports read/preview
proof and a builder-supplied proving event remain separate approval gates.
Engine.77 remains disabled for unattended use; an attended engine.77
confirmation must not overlap a Cycle because the Cycle's whole-ledger Phase 10
commit can overwrite a mid-Cycle citizen change. Engine.40 stat capture does
not mutate `Simulation_Ledger` and is assessed separately.

## Remaining gaps

The A's/Oaks active contract, packet exact-Cycle behavior, and handoff field
coverage are repaired. Remaining gaps are:

- engine.203d aftermath reads the last row's SeasonType (row order) and treats a no-game playoff week as
  elimination — see §How the feed moves city mood, Known holes;
- the Sheet setup utility does not cover columns P–T;
- the preflight and dropdown utility do not share one validator;
- A's roster context has wider reviewer coverage than Oaks roster context;
- the independent review remediation needs re-review; unattended engine.77
  remains disabled until a genuine cross-runtime exclusion mechanism is
  separately designed and approved;
- loopback/Secure-cookie sports-write configuration, authenticated preview
  proof, and separately approved stat/engine.77 proving writes remain open;
- TrueSource season close remains open until the authoritative source update
  defines its complete payload contract;
- private remote-browser transport is deployed; secure sports-write environment
  configuration, restart, and review remain.

Do not repair the world by changing historical feed values. Align the active
parsers, validators, and consumers through an approved implementation plan.

## Changelog

- 2026-12-09 (research-build) — engine.387: §Were there games? gains what a played week (`g > 0`) fires — texture, hook, story seed, broadcast suffix, game-night vibe, fast-food pick, city-event sports pools — at the phase of the club's own game rows' SeasonType (post-season reads as playoffs); a game-result row with no WeekRecord mark counts as no game, pre-flight warns (`unmarkedGameRows`).
- 2026-11-07 (engine-sheet) — pipeline.102: §Roster relationship trued to the live tabs — As_Roster 26 columns (Middle restored by the builder), Oaks_Roster 18 (his per-game line, no Middle); the dashboard reads identity by header and stats by column.
- 2026-11-06 (engine-sheet) — engine.331: rows J, K, M rewritten — moments are this Cycle's rows (no carry), 39 trigger words + aliases, hot/cold is the streak headline's decision at 5 for hooks and game night, a cold game-night set, every mood closes the players' night line, mood triggers gone.
- 2026-10-11 (engine-sheet) — §How the feed moves city mood: what counts as a game, game-week pricing (engine.194), the season aftermath (engine.203d), and the two known holes (row order, gap week). Removed the stale "203d unbuilt" and old phase-multiplier lines — PROD `ae9278aa` no longer uses them.
- 2026-09-20 (engine-sheet) — `Team Record` (column H) is now Plain text on every data row; 14 cells Sheets had stored as dates (`4-1`, `7-2`, `10-3` …) were restored to text. Until PROD @105 the engine read a date-stored record as unreadable and fell back to the cycle's first text record (engine.247). The engine now converts a date back to `M-d`, and pre-flight warns on any date-stored record and runs the engine's own WeekRecord validator (a `WeekRecord` with games on a non-`game-result` row fails pre-flight).
- 2026-09-16 (codex) — Corrected the retired off-season sentinel claim and distinguished computed neighborhood values from consumed effects; documented the interim WeekRecord draft guard and pending schema migration.

- 2026-09-16 (codex) — Updated the D3 pointer to tracker-safe engine.203d; decay is ruled and remains unbuilt after engine.210.

- 2026-09-12 (codex) — Documented locally built engine.203 D1/D4: shared SeasonType parsing and informative-record preservation; genuine 0-0 and historical carry-forward retained; review and deployment pending.
- 2026-07-28 — Created from the schema and end-to-end consumer trace; documented
  the roster relationship, current operator contract, known drift, and adopted
  entry-workspace direction; clarified roster stat columns as current snapshots
  separate from event `Stats`.
- 2026-07-29 — Added the `engine.89` rollout discovery pointer.
- 2026-07-30 — Linked the A's/Oaks live-workspace implementation plan,
  including the non-canon Notebook inbox and gated append/read-back boundary.
- 2026-07-30 — Documented source-built Waves A–B: shared A's/Oaks contract,
  exact-Cycle projections, live-read/local-artifact endpoints, roster UI,
  non-canon Notebook inbox, and deterministic no-write Ripple Preview; retained
  restart, live proof, and Wave C append as separate gates.
- 2026-08-02 — Documented the source-built engine.40/engine.77 extension:
  duplicate-header-safe current-season stat writes, four bounded roster actions,
  one atomic multi-ledger batch with exact read-back, engine.90 exclusion, and
  the deferred TrueSource season-close gate. No deployment or live write.
- 2026-07-31 — Documented the pre-landing Task 4 compatibility correction:
  Phase 2 retains historical free-text/NFL reads, logs unknown nonblank team
  values, and keeps the new draft/write contract restricted to A's and Oaks.
- 2026-07-31 — Documented source-built Wave C: remote-browser security gates,
  signed restart-stable previews, one-row append/exact read-back, persistent
  idempotency audit, and the confirmation/receipt UI; retained proxy,
  deployment, and live proof as separate approvals.
- 2026-08-02 — Documented the independent-review remediation source: exact feed
  headers, formula-safe typed stat writes, structured no-op error
  classification, bounded bodies/fields, first/last+POPID roster joins, and
  hashed cell pre-images. Re-review, deployment, and live proof remain open.
- 2026-08-02 — Documented the bounded pre-batch append-target retry: one moved
  target receives one fresh preflight/re-check, a second move fails before the
  batch, and no post-batch result is retried. Recorded the split Cycle boundary:
  engine.77 attended/non-overlapping only; engine.40 assessed separately.
- 2026-08-03 (Codex) — Recorded private Tailscale HTTPS deployment and removal
  of public `3001` access. The sports-write runtime restart, authenticated
  sports proof, and every live write remain separately gated.
- 2026-08-03 (Codex) — Reconciled the live 22-column A's roster contract:
  pitching SO/BB map to T/U, while SV/WAR at S/V remain read-only.
- 2026-08-03 (Codex) — Restarted the dashboard and proved authenticated private
  overview plus both team workspaces against live Sheets. All 90 A's POPIDs
  resolve, no A's middle-name cells are populated, and the write route remains
  disabled with a verified 403.
