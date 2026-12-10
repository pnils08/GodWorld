---
title: engine.387 Task 9 — Mood Line Dial Mapping (agy draft)
created: 2026-12-09
type: review
lane: agy
status: draft-for-approval
sources:
  - docs/for-claude-review/2026-12-09-rb-brief-agy-e387-mood-dials.md
  - output/research-build/2026-12-09-e387-bench/ecl-rows.json
  - docs/plans/2026-12-09-the-night-tells-the-week.md
  - utilities/citizenDialMap.js
  - phase05-citizens/generateCitizensEvents.js
---

# engine.387 Task 9 — Evening Mood Line Dial Mapping

**Scope:** 61 evening mood rows in `output/research-build/2026-12-09-e387-bench/ecl-rows.json` (`.rows`), classified by what each line says the citizen did or felt, independent of the bench's placeholder `dial:` tags.

**Mechanical basis (verified in code):**
- Valid dial names (`utilities/citizenDialMap.js:349`, `GRADED_DIALS`): `drive`, `sociability`, `warmth`, `openness`, `composure`, `integrity`, `family`, `outabout`, `fandom`.
- Every `source:prevEvening` row routes to kind `PrevEvening` (`phase05-citizens/generateCitizensEvents.js:1315`), whose bare key resolves to `{}` (`utilities/citizenDialMap.js:224`).
- `gradedTagFor_` (`phase05-citizens/generateCitizensEvents.js:1454-1478`) reads the explicit `dial:<dial>:<up|down>` tag first and emits `PrevEvening-<Dial>-<Up|Down>-S` (`±1` via `BAND_DELTA.S`, `utilities/citizenDialMap.js:350`). If `dial:` is omitted, `gradedTagFor_` silently falls through to `DIAL_BY_FACT_TAG` (`:1368-1377`: `evening:vibe` → `warmth:up`, `evening:nightOut` / `evening:dinedOut` / `evening:cityEventAttend` → `outabout:up`, `evening:watched` → `outabout:down`, `evening:watchedSports` → `fandom:up`). Task 9's preflight (`docs/plans/2026-12-09-the-night-tells-the-week.md:268`) requires exactly one `dial:` tag per loaded row.
- Anti-drip principle (`utilities/citizenDialMap.js:4-8, 33-35`): a plain/ambient observation must not be forced into `+composure` or `+warmth`.

**Summary:**
- **10 dialed kinds** covering **52 rows** (29 up, 23 down).
- **9 rows flagged** where no dial fits honestly (pure passive/ambient observations; bench forced all 9 upward).
- **16 diffs from bench** (7 dial reassignments, 9 flagged no-dial). All 5 worked rows from the plan (#6, #13, #32, #40, #47) match.

---

## 1. Kinds and Dial Rules

| # | Kind | Proposed tag | Rows | Why (from the lines' words) |
|---|---|---|---|---|
| K1 | **Socialized out** | `dial:sociability:up` | 6 | Active human exchange while out — "clinked glasses with total strangers", "laughing on the sidewalk", "decent crowd… stay two rounds", "bumped into two different acquaintances", "traded stories with the bartender", "swapped neighborhood gossip". |
| K2 | **Flat social crowd** | `dial:sociability:down` | 1 | Went out looking for company and hit a dull room — "got a Tuesday-grade crowd that only wanted to talk work", cooling social appetite without stress or anger. |
| K3 | **Pulled out / stayed out longer** | `dial:outabout:up` | 7 | Left the house or stayed out past plan despite hesitation — "got talked into staying out past midnight", "did not get home until the kitchens closed", "so friends would stop nagging about coming out", "stayed until the chairs got stacked", "got pulled out to watch the game", "talked into one late dessert", "cabin fever beat staying dry at home". |
| K4 | **Stayed in / avoided the crowd** | `dial:outabout:down` | 11 | Chose home, turned back, or deliberately skipped crowded corridors — "in pajamas", "texted a friend to just put $SHOW on", "wrapped up on the couch", "watched old creature features", "blocked out $HOTSPOT on purpose", "skipped the gallery crush", "stayed in reading", "turned off the porch light early", "cancelled a walk", "turned back to somebody's kitchen table", "folding laundry". |
| K5 | **Friction, waits, or mishaps** | `dial:composure:down` | 9 | Everyday hassle or spoiled plan — "three times too long waiting", "could not get a cab", "waited forty minutes", "inch the car… behind a crowd", "could not get $RESTAURANT without a wait", "gave up on hearing anyone", "circle $NIGHTSPOTHOOD twice for parking", "stacking chairs twenty minutes early", "stepped in a curb puddle". |
| K6 | **Unease on a tense night** | `dial:composure:down` | 2 | Vigilance and nervous tension — "kept checking the block messages after deciding not to go near $HOTSPOT", "felt the whole room at $NIGHTSPOT go stiff every time the door swung open loud". |
| K7 | **Unhurried, settled evening** | `dial:composure:up` | 3 | Calm, unhurried pace and physical ease — "tucked into a back booth… while the chill sat on the windows", "nursed one slow pour… never checked the clock once", "unhurried dinner… without checking a watch". |
| K8 | **Neighborly warmth & civic joy** | `dial:warmth:up` | 5 | Affection for neighbors and shared neighborhood spirit — "hear half of $HOMEHOOD yelling at midnight", "ran through three bowls of candy… on the porch", "laughed at how seriously the grown-ups took their masks", "trading stories with neighbors who have lived on the block thirty years", "older folks… arguing fondly". |
| K9 | **Engaged with arts & local culture** | `dial:openness:up` | 3 | Active engagement with art, music, or ideas — "argued about a painting for an hour", "followed a chalk trail… for a late set", "bought a small print off a folding table". |
| K10 | **Invested in the game** | `dial:fandom:up` | 5 | Emotional or attentive investment in the game/broadcast — "lost half a voice yelling at the screen", "how loud every porch cheered during $BROADCAST", "sound up high enough to follow from the hallway", "go dead quiet on a free throw before erupting", "mute the group chat… without spoilers". |
| — | **Flagged: passive / ambient observation** | *(none — flagged)* | 9 | Pure sensory or scene notes with no stated feeling, interaction, or stay/go decision (see §3). |

---

## 2. Full 61-Row Table

Columns: **#** (1-based index in `ecl-rows.json`), **PoolKey**, **Text (first 50 chars)**, **Kind**, **Proposed**, **Bench diff**.

| # | PoolKey | Text (first 50 chars) | Kind | Proposed | Bench diff |
|---|---|---|---|---|---|
| 1 | `evening.mood.celebratory` | `stepped out onto the porch just to hear half of $H` | K8 Neighborly warmth | `dial:warmth:up` | — |
| 2 | `evening.mood.celebratory` | `spent three times too long waiting for a glass at ` | K5 Friction / waits | `dial:composure:down` | — |
| 3 | `evening.mood.celebratory` | `got talked into staying out past midnight and fina` | K3 Pulled / stayed out | `dial:outabout:up` | **DIFF** (bench: `dial:sociability:up`) |
| 4 | `evening.mood.celebratory` | `watched the countdown on $SHOW in pajamas while fi` | K4 Stayed in / avoided | `dial:outabout:down` | — |
| 5 | `evening.mood.celebratory` | `could not get a cab out of $HOTSPOT after the midn` | K5 Friction / waits | `dial:composure:down` | — |
| 6 | `evening.mood.celebratory` | `clinked glasses with total strangers outside $NIGH` | K1 Socialized out | `dial:sociability:up` | — |
| 7 | `evening.mood.lively` | `gave up trying to get a stool at $NIGHTSPOT and en` | K1 Socialized out | `dial:sociability:up` | — |
| 8 | `evening.mood.lively` | `meant to grab one quiet drink and did not get home` | K3 Pulled / stayed out | `dial:outabout:up` | — |
| 9 | `evening.mood.lively` | `could hear music and patio chatter two blocks down` | Flagged (ambient) | *(none)* | **DIFF** (bench: `dial:warmth:up`) |
| 10 | `evening.mood.lively` | `waited forty minutes for a table near $HOTSPOT bec` | K5 Friction / waits | `dial:composure:down` | — |
| 11 | `evening.mood.lively` | `texted a friend to just put $SHOW on because there` | K4 Stayed in / avoided | `dial:outabout:down` | — |
| 12 | `evening.mood.cozy` | `tucked into a back booth at $NIGHTSPOT while the c` | K7 Unhurried / settled | `dial:composure:up` | **DIFF** (bench: `dial:warmth:up`) |
| 13 | `evening.mood.cozy` | `stayed wrapped up on the couch with $SHOW and a mu` | K4 Stayed in / avoided | `dial:outabout:down` | — |
| 14 | `evening.mood.cozy` | `nursed one slow pour at $RESTAURANT and never chec` | K7 Unhurried / settled | `dial:composure:up` | — |
| 15 | `evening.mood.cozy` | `walked past $NIGHTSPOT and almost went in just bec` | Flagged (ambient) | *(none)* | **DIFF** (bench: `dial:warmth:up`) |
| 16 | `evening.mood.festive-spooky` | `ran through three bowls of candy before eight o'cl` | K8 Neighborly warmth | `dial:warmth:up` | — |
| 17 | `evening.mood.festive-spooky` | `spotted two people wearing the exact same homemade` | Flagged (ambient) | *(none)* | **DIFF** (bench: `dial:sociability:up`) |
| 18 | `evening.mood.festive-spooky` | `only put on an old jacket and a hat so friends wou` | K3 Pulled / stayed out | `dial:outabout:up` | **DIFF** (bench: `dial:sociability:up`) |
| 19 | `evening.mood.festive-spooky` | `had to inch the car down $HOMEHOOD behind a crowd ` | K5 Friction / waits | `dial:composure:down` | — |
| 20 | `evening.mood.festive-spooky` | `watched old creature features after $SHOW went off` | K4 Stayed in / avoided | `dial:outabout:down` | — |
| 21 | `evening.mood.festive-spooky` | `walked past $CITYEVENT in $CITYEVENTHOOD and laugh` | K8 Neighborly warmth | `dial:warmth:up` | — |
| 22 | `evening.mood.art-scene` | `went for free sparkling water at a $HOMEHOOD galle` | K9 Arts & culture | `dial:openness:up` | — |
| 23 | `evening.mood.art-scene` | `blocked out $HOTSPOT on purpose because First Frid` | K4 Stayed in / avoided | `dial:outabout:down` | **DIFF** (bench: `dial:composure:down`) |
| 24 | `evening.mood.art-scene` | `followed a chalk trail from $CITYEVENT straight ov` | K9 Arts & culture | `dial:openness:up` | — |
| 25 | `evening.mood.art-scene` | `bought a small print off a folding table in $CITYE` | K9 Arts & culture | `dial:openness:up` | — |
| 26 | `evening.mood.art-scene` | `skipped the gallery crush and caught $SHOW at home` | K4 Stayed in / avoided | `dial:outabout:down` | — |
| 27 | `evening.mood.community-pride` | `sat at a long folding table outside $CITYEVENT tra` | K8 Neighborly warmth | `dial:warmth:up` | — |
| 28 | `evening.mood.community-pride` | `heard the older folks in $HOMEHOOD arguing fondly ` | K8 Neighborly warmth | `dial:warmth:up` | — |
| 29 | `evening.mood.community-pride` | `only meant to stop by $CITYEVENT for ten minutes a` | K3 Pulled / stayed out | `dial:outabout:up` | **DIFF** (bench: `dial:sociability:up`) |
| 30 | `evening.mood.community-pride` | `could not get $RESTAURANT without a wait because e` | K5 Friction / waits | `dial:composure:down` | — |
| 31 | `evening.mood.community-pride` | `stayed in reading old neighborhood photos while $S` | K4 Stayed in / avoided | `dial:outabout:down` | — |
| 32 | `evening.mood.sports-fever` | `lost half a voice yelling at the screen inside $NI` | K10 Invested in game | `dial:fandom:up` | — |
| 33 | `evening.mood.sports-fever` | `could tell how tense the block was just from how l` | K10 Invested in game | `dial:fandom:up` | — |
| 34 | `evening.mood.sports-fever` | `tried to eat dinner at $RESTAURANT and gave up on ` | K5 Friction / waits | `dial:composure:down` | — |
| 35 | `evening.mood.sports-fever` | `had $BROADCAST on in the kitchen with the sound up` | K10 Invested in game | `dial:fandom:up` | — |
| 36 | `evening.mood.game-night` | `watched the whole room at $NIGHTSPOT go dead quiet` | K10 Invested in game | `dial:fandom:up` | — |
| 37 | `evening.mood.game-night` | `got pulled out to watch the game at $NIGHTSPOT and` | K3 Pulled / stayed out | `dial:outabout:up` | **DIFF** (bench: `dial:sociability:up`) |
| 38 | `evening.mood.game-night` | `had to mute the group chat until getting home to w` | K10 Invested in game | `dial:fandom:up` | — |
| 39 | `evening.mood.active` | `caught a decent crowd at $NIGHTSPOT — lively enoug` | K1 Socialized out | `dial:sociability:up` | — |
| 40 | `evening.mood.active` | `had to circle $NIGHTSPOTHOOD twice for parking bef` | K5 Friction / waits | `dial:composure:down` | — |
| 41 | `evening.mood.active` | `got talked into one late dessert near $RESTAURANT ` | K3 Pulled / stayed out | `dial:outabout:up` | — |
| 42 | `evening.mood.active` | `leaned out the window watching couples and dog wal` | Flagged (ambient) | *(none)* | **DIFF** (bench: `dial:warmth:up`) |
| 43 | `evening.mood.active` | `bumped into two different acquaintances on the wal` | K1 Socialized out | `dial:sociability:up` | — |
| 44 | `evening.mood.quiet` | `had the corner stools at $NIGHTSPOT practically wi` | K1 Socialized out | `dial:sociability:up` | — |
| 45 | `evening.mood.quiet` | `turned off the porch light early and actually fini` | K4 Stayed in / avoided | `dial:outabout:down` | **DIFF** (bench: `dial:composure:up`) |
| 46 | `evening.mood.quiet` | `walked right into $RESTAURANT with zero wait and f` | Flagged (ambient) | *(none)* | **DIFF** (bench: `dial:outabout:up`) |
| 47 | `evening.mood.quiet` | `got talked into coming out only to find $NIGHTSPOT` | K5 Friction / waits | `dial:composure:down` | — |
| 48 | `evening.mood.quiet` | `heard a single late bus pass in $HOMEHOOD and noth` | Flagged (ambient) | *(none)* | **DIFF** (bench: `dial:composure:up`) |
| 49 | `evening.mood.weather-muted` | `watched people sprint from awnings to $NIGHTSPOT w` | Flagged (ambient) | *(none)* | **DIFF** (bench: `dial:warmth:up`) |
| 50 | `evening.mood.weather-muted` | `cancelled a walk across town the second the wind r` | K4 Stayed in / avoided | `dial:outabout:down` | — |
| 51 | `evening.mood.weather-muted` | `ended up at $RESTAURANT anyway because cabin fever` | K3 Pulled / stayed out | `dial:outabout:up` | — |
| 52 | `evening.mood.weather-muted` | `stepped in a curb puddle outside $NIGHTSPOT ten pa` | K5 Friction / waits | `dial:composure:down` | — |
| 53 | `evening.mood.weather-muted` | `watched the patio chairs stacked against the glass` | Flagged (ambient) | *(none)* | **DIFF** (bench: `dial:warmth:up`) |
| 54 | `evening.mood.tense` | `kept checking the block messages after deciding no` | K6 Unease / vigilance | `dial:composure:down` | — |
| 55 | `evening.mood.tense` | `got halfway down the block with friends and turned` | K4 Stayed in / avoided | `dial:outabout:down` | — |
| 56 | `evening.mood.tense` | `felt the whole room at $NIGHTSPOT go stiff every t` | K6 Unease / vigilance | `dial:composure:down` | — |
| 57 | `evening.mood.steady` | `had an unhurried dinner at $RESTAURANT and made it` | K7 Unhurried / settled | `dial:composure:up` | — |
| 58 | `evening.mood.steady` | `stopped into $NIGHTSPOT for one glass, swapped nei` | K1 Socialized out | `dial:sociability:up` | — |
| 59 | `evening.mood.steady` | `let $SHOW run in the background while folding laun` | K4 Stayed in / avoided | `dial:outabout:down` | — |
| 60 | `evening.mood.steady` | `went looking for excitement at $NIGHTSPOT and got ` | K2 Flat social crowd | `dial:sociability:down` | — |
| 61 | `evening.mood.steady` | `sat out on the steps in $HOMEHOOD watching folks w` | Flagged (ambient) | *(none)* | **DIFF** (bench: `dial:warmth:up`) |

---

## 3. Notes on the 7 Dial Reassignments

- **#3, #18, #29, #37 (`sociability:up` → `outabout:up`):** None of these four lines describes conversation or bonding; all four are the "dragged out" (`outabout<=50`) voice describing leaving the house or staying out longer than planned ("stayed out past midnight", "so friends would stop nagging about coming out", "stayed until the chairs got stacked", "got pulled out… watching the bartender's reactions"). Grouping all 7 "dragged out" rows under K3 (`dial:outabout:up`) removes the bench's arbitrary 4/3 split with #8, #41, and #51.
- **#12 (`warmth:up` → `composure:up`):** "tucked into a back booth at $NIGHTSPOT while the chill sat on the windows" names no other person and expresses physical shelter/calm, not interpersonal tenderness (`utilities/citizenDialMap.js:165`).
- **#23 (`composure:down` → `outabout:down`):** "blocked out $HOTSPOT on purpose because First Friday sidewalks move at half speed" is a deliberate crowd-avoidance decision — the exact `"avoided … crowds"` → `outabout:down` pattern documented at `phase05-citizens/generateCitizensEvents.js:1374`.
- **#45 (`composure:up` → `outabout:down`):** "turned off the porch light early and actually finished two chapters before $SHOW came on" is a stayed-home `$SHOW` row (`outabout<=45`), matching the other 7 stayed-home `$SHOW` lines in K4 and avoiding unnecessary `+composure` drip.

---

## 4. Flagged Lines Where No Dial Fits Honestly (9 rows)

These 9 rows are passive ambient observations — the citizen sees or hears the evening without expressing a feeling, interacting with anyone, or making a stay-in/go-out choice. The bench forced all 9 upward (6 `warmth:up`, 1 `composure:up`, 1 `sociability:up`, 1 `outabout:up`), recreating the upward ambient drip retired in `utilities/citizenDialMap.js:4-8, 33-35`.

**Because `gradedTagFor_` (`phase05-citizens/generateCitizensEvents.js:1460-1462`) falls through to `DIAL_BY_FACT_TAG` if `dial:` is omitted — and Task 9's preflight requires exactly one `dial:` tag — these rows cannot simply be loaded tagless.** Decision for research-build / builder: hold them out of the Task 9 load (loading 52 cleanly dialed rows), or only include the 4 venue-presence lines under the mechanical fallback noted below.

### Pure home / street observations (5 rows — no honest dial at all)
1. **#9 (`evening.mood.lively`)** — *"could hear music and patio chatter two blocks down $HOMEHOOD until late last night"*
   - Bench: `dial:warmth:up`. Hearing distant patio noise expresses neither warmth nor annoyance.
2. **#15 (`evening.mood.cozy`)** — *"walked past $NIGHTSPOT and almost went in just because the warm light looked so good from the curb last night"*
   - Bench: `dial:warmth:up`. Confuses literal "warm light" with interpersonal warmth; they did not go in.
3. **#42 (`evening.mood.active`)** — *"leaned out the window watching couples and dog walkers still crossing $HOMEHOOD late last night"*
   - Bench: `dial:warmth:up`. Neutral people-watching from a window; no stated feeling or interaction.
4. **#48 (`evening.mood.quiet`)** — *"heard a single late bus pass in $HOMEHOOD and nothing else for twenty minutes after last night"*
   - Bench: `dial:composure:up`. Pure stillness — assigning `+composure` is literally the retired quiet-day drip.
5. **#61 (`evening.mood.steady`)** — *"sat out on the steps in $HOMEHOOD watching folks walk dogs at an ordinary pace last night"*
   - Bench: `dial:warmth:up`. Explicitly "an ordinary pace" — a plain evening with no dial movement.

### Passive venue observations (4 rows — no feeling/interaction, though physically out)
If the builder wants to keep these 4 active in the Task 9 load, `dial:outabout:up` is the least-false mechanical fallback (they were physically out at `$NIGHTSPOT` / `$RESTAURANT`), whereas the bench's `warmth:up` / `sociability:up` tags have no textual basis:
6. **#17 (`evening.mood.festive-spooky`)** — *"spotted two people wearing the exact same homemade costume at $NIGHTSPOT last night"*
   - Bench: `dial:sociability:up`. Visual observation only; no interaction with either person.
7. **#46 (`evening.mood.quiet`)** — *"walked right into $RESTAURANT with zero wait and felt almost guilty having the dining room so empty last night"*
   - Bench: `dial:outabout:up`. "almost guilty" is mild awkward color, not an integrity or composure hit; only the act of dining out touches `outabout`.
8. **#49 (`evening.mood.weather-muted`)** — *"watched people sprint from awnings to $NIGHTSPOT with wet collars and half-folded umbrellas last night"*
   - Bench: `dial:warmth:up`. Pure weather-scene visual; zero warmth in the text.
9. **#53 (`evening.mood.weather-muted`)** — *"watched the patio chairs stacked against the glass at $RESTAURANT while four tables inside stayed full last night"*
   - Bench: `dial:warmth:up`. Pure weather-scene visual; zero warmth in the text.
