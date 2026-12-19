# Review: engine.413 Leg 3 Part D — How a youth line earns its dial move

**Verdict: UNSOUND**

Target: `docs/plans/2026-12-17-events-fit-the-life.md` §"Leg 3" Part D (`:195–228`), `docs/SIM_DOCTRINE.md` §19 (`:206–229`), `phase05-citizens/runYouthEngine.js`, `lib/citizenDials.js`, `utilities/citizenDialMap.js`, `phase05-citizens/educationCareerEngine.js`.

---

## Findings

### 1. The basis table recreates the retired engine.350 fixed-push-by-kind mechanism one level down
`docs/plans/2026-12-17-events-fit-the-life.md:197–212` keeps the per-line sign (`YOUTH_SIGN_BY_TEXT`) and requires every sign to sit inside an 8-row basis table (7 `act:*` rows mapping one kind of act to one dial, 6 of them `up`-only, plus `outcome → composure up/down`). Because an abstract basis category forces one dial and direction regardless of the rest of the sentence, it reproduces the same wrong push "whatever it said" that engine.350 retired (`phase05-citizens/runYouthEngine.js:1097–1105`):

- `'joined the chess table at lunch and lost to the same kid four times, gladly'` (`runYouthEngine.js:196, 1138`, currently `sociability:up`) — contains `"lost to the same kid four times"`, which matches `outcome` ("lost" → "it did not [go their way]" → `composure:down`), forcing a composure hit even though the line states they lost `"gladly"` while playing with peers.
- `'lost the season and showed up to the banquet anyway'` (`runYouthEngine.js:278, 1177`, currently `composure:up`) — the only stated `outcome` in the line is `"lost the season"`, which under the `outcome` row forces `composure:down` ("it did not"), flipping the sign opposite to showing up at the banquet (`act: effort` → `drive:up`, `act: peers` → `sociability:up`).
- `'pulled an all-nighter for the midterm and swore it was the last one'` (`runYouthEngine.js:288, 1123`, currently `composure:down`) — states no `outcome` at all (midterm result unknown); the only stated act is `act: effort` ("worked at it"), which forces `drive:up` onto an exhausted all-nighter line.
- `'started the college list and crossed off half of it by dinner'` (`runYouthEngine.js:230, 1121`, currently `openness:down`) and `'came home for the weekend and noticed the house felt smaller'` (`runYouthEngine.js:311, 1185`, currently `family:down`) — neither `act: new` (`openness up`) nor `act: household` (`family up`) has a `down` side, so any line classified under those acts can only push `up` (or be dropped).
- `'practiced the walk to school with the safe corners marked in chalk'` (`runYouthEngine.js:219, 1217`), `'learned which porch lights on the block stay on and who answers them'` (`:220, 1218`), and `'walked the long, lit way home without being asked'` (`:282, 1219`, all `composure:up`) — none states an `outcome`; the table forces them onto `act: effort` (`drive:up`), `act: out` (`outabout:up`), or `act: new` (`openness:up`).
- `'stayed out until the exact minute of curfew, not one minute past'` (`runYouthEngine.js:250, 1159`, currently `outabout:up`) — `"stayed out"` maps to `act: out` (`outabout:up`), while `"until the exact minute of curfew, not one minute past"` literally matches `act: rule` ("kept a commitment or a rule" → `integrity:up`); picking either row flattens the other half of the sentence.

---

### 2. Classification of all 95 pool lines refutes the plan's "74 behaviour / 16 outcome-composure / 5 assumed" audit
`docs/plans/2026-12-17-events-fit-the-life.md:216` claims: *"74 already sit on a behaviour dial named by their act. 21 are signed composure: 16 rest on a stated outcome ... and stand; 5 rest on an assumed inner state and are listed for him."*

Auditing all 95 lines in `YOUTH_TEXTURE_POOLS` / `YOUTH_SIGN_BY_TEXT` (`phase05-citizens/runYouthEngine.js:166–314, 1107–1221`) directly against the basis table wording (`2026-12-17-events-fit-the-life.md:203–212`):

#### A. The 21 `composure` lines (plan: 16 outcome / 5 assumed → actual: 6 clear outcome, 10 non-outcome / opposite-outcome / ambiguous, plus 5 plan-listed assumed of which 2 actually state a landing)

| Line (`runYouthEngine.js`) | Current sign | Plan bucket | Actual basis check |
|---|---|---|---|
| `'got the letter about the honors section and read it twice in the hallway'` (`:228`) | `composure:up` | outcome | **Outcome** (got in) — stands. |
| `'got a solo in the spring concert and told exactly one person'` (`:241`) | `composure:up` | outcome | **Outcome** (got in) — stands (second clause implies selective sharing). |
| `'got the acceptance email at lunch and let the table read it first'` (`:267`) | `composure:up` | outcome | **Outcome** (got in) — stands (also `act: peers` / `household`). |
| `'lost the pickup game on the blacktop and argued the last call all the way home'` (`:179`) | `composure:down` | outcome | **Outcome** (lost) — stands. |
| `'iced a rolled ankle and watched film of a game they were not in'` (`:236`) | `composure:down` | outcome | **Outcome** (got hurt) — stands (also `act: effort`: watched film). |
| `'played pickup at the park with people twice their age and held their own'` (`:238`) | `composure:up` | outcome | **Outcome** (held their own) — stands (also `act: out`, `act: peers`). |
| `'sat the bench for the first half and played the second like it mattered'` (`:235`) | `composure:up` | outcome | **Ambiguous**: benched in 1st half (negative outcome) + effort in 2nd (`act: effort` → `drive:up`); no game result stated. |
| `'had a rough week and still showed up to the spelling bee'` (`:214`) | `composure:up` | outcome | **No positive outcome / wrong dial**: bee result unstated; `"still showed up"` is `act: effort` (`drive:up`). |
| `'learned that a bad day ends, mostly by waiting it out on the stoop'` (`:216`) | `composure:up` | outcome | **No outcome (assumed inner takeaway)**: internal lesson (`learned that a bad day ends`), no external landing. |
| `'lost the season and showed up to the banquet anyway'` (`:278`) | `composure:up` | outcome | **Opposite of stated outcome**: `"lost the season"` is `outcome → composure:down`; `"showed up"` is `act: effort` (`drive:up`) / `act: peers` (`sociability:up`). |
| `'sat with the bad news on the roof and came down with a plan'` (`:279`) | `composure:up` | outcome | **Opposite / assumed**: `"bad news"` points down if outcome; `"came down with a plan"` is internal resolve (or `drive:up`), not a good result. |
| `'pulled an all-nighter for the midterm and swore it was the last one'` (`:288`) | `composure:down` | outcome | **No outcome**: exam result unstated; `"pulled an all-nighter"` is `act: effort` (`drive:up`); `"swore..."` is an internal vow. |
| `'played an open mic to eleven people and one of them clapped early'` (`:299`) | `composure:down` | outcome | **No negative outcome (assumed awkwardness)**: an early clap is not lost/cut/hurt; act is `act: new` / `act: out` / `act: peers`. |
| `'practiced the walk to school with the safe corners marked in chalk'` (`:219`) | `composure:up` | outcome | **No outcome**: `"practiced"` is `act: effort` (`drive:up`) / `act: out` (`outabout:up`). |
| `'learned which porch lights on the block stay on and who answers them'` (`:220`) | `composure:up` | outcome | **No outcome**: no landing; fits `act: new` / `act: got help` (`warmth:up`) or no row. |
| `'walked the long, lit way home without being asked'` (`:282`) | `composure:up` | outcome | **No outcome**: walking home is `act: out` (`outabout:up`) / `act: effort` (`drive:up`). |
| `'kept the good-luck rock in a pocket through the whole hard stretch'` (`:215`) | `composure:down` | assumed | **Fits no row** (no act, no outcome). |
| `'rewrote a text three times before sending it'` (`:249`) | `composure:down` | assumed | **No outcome** (plan: assumed; could read as `act: effort`). |
| `'sat for the senior portrait and did not recognize the adult in it'` (`:265`) | `composure:down` | assumed | **Fits no row** (assumed inner reaction). |
| `'got the long-division thing, finally, and explained it to the cat'` (`:171`) | `composure:up` | assumed | Plan calls assumed, **but** `"got the long-division thing"` is a concrete landing (or `act: effort` → `drive:up`). |
| `'got picked first for once and pretended not to notice'` (`:180`) | `composure:up` | assumed | Plan calls assumed, **but** `"got picked first for once"` is an external `outcome` (`got in/picked` → `composure:up`). |

Net on the 21 composure lines: **9 of the 16** the plan marks as valid `outcome` lines do not have an `outcome` matching their sign (`:214, :216, :219, :220, :235, :278, :279, :282, :288, :299` — 9 clear failures plus `:235` ambiguous).

#### B. The 74 non-composure lines (plan claims all 74 "already sit on a behaviour dial named by their act")

1. **Current sign has NO basis row in the table (12 lines):**
   - **No `down` row exists for this dial (2 lines):**
     - `'started the college list and crossed off half of it by dinner'` (`:230`, `openness:down`) — `act: new` is `up`-only.
     - `'came home for the weekend and noticed the house felt smaller'` (`:311`, `family:down`) — `act: household` is `up`-only (and perception is internal).
   - **Current dial does not match the table's definition of the act (6 lines):**
     - `'kept a secret code with a best friend that lasted three whole days'` (`:198`, `warmth:up`) — `warmth` requires `gave / got help` (`helped someone, or was helped by a neighbor`), absent here; text fits `act: peers` (`sociability:up`) or `act: rule` (`integrity:up`).
     - `'picked up litter along the creek trail with the class and counted every piece'` (`:203`, `integrity:up`) — `act: rule` requires `kept a commitment or a rule, owned up`, absent here; text fits `act: peers` (`sociability:up`), `act: effort` (`drive:up`), or `act: out` (`outabout:up`).
     - `'helped run the block cleanup and argued for better trash cans'` (`:261`, `integrity:up`) — no rule/commitment kept or owned up; fits `act: gave help` (`warmth:up`) or `act: peers` (`sociability:up`).
     - `'texted the group when they got in, the way they had all agreed to'` (`:283`, `warmth:up`) — no help given/received; `"the way they had all agreed to"` is literally `act: rule` (`integrity:up`), and `"texted the group"` is `act: peers` (`sociability:up`).
     - `'helped hand out flyers for the block party and took the job very seriously'` (`:201`, `sociability:up`) — no friends/classmates mentioned (`act: peers`); text fits `act: gave help` (`warmth:up`) and `act: effort` (`drive:up`).
     - `'signed the first lease with a co-signer and a deep breath'` (`:310`, `drive:up`) — no `act: effort`; fits `act: new` (`openness:up`), `act: got help` (`warmth:up`), `act: rule` (`integrity:up`), or `outcome` (`composure:up`).
   - **Line fits no act row cleanly / weak or missing act (4 lines):**
     - `'brought home a spelling list and taped it to the fridge like a treaty'` (`:172`, `drive:up`) — no practice/study stated (`act: effort`).
     - `'wore the new cleats to school even though there was no practice'` (`:181`, `drive:up`) — explicitly `"no practice"`, so `act: effort` is absent.
     - `'sang the school-concert song in the shower until the house knew it too'` (`:186`, `openness:up`) — singing a known concert song is not `"tried something new, asked, made something"`.
     - `'stayed up past everyone talking about what comes after this'` (`:266`, `openness:up`) — talking about the future is not `tried/asked/made`; fits `act: peers` (`sociability:up`) or `act: household` (`family:up`) if anyone.

2. **Lines that fit TWO or more rows with different dials (32 additional non-composure lines, plus multi-row lines above):**
   - `'turned the walk home from school into an expedition'` (`:169`, `openness:up`) → `act: out` (`outabout:up`) vs `act: new` (`openness:up`).
   - `'built a volcano for the science fair that erupted twice — once on purpose'` (`:174`, `drive:up`) → `act: effort` (`drive:up`) vs `act: new` (`made something` → `openness:up`).
   - `'ran the bases at the park until the streetlights came on'` (`:177`, `drive:up`) → `act: effort` (`drive:up`) vs `act: out` (`outabout:up`).
   - `'learned to ride without training wheels on the flat stretch by the lake'` (`:178`, `drive:up`) → `act: effort` (`drive:up`), `act: new` (`openness:up`), `act: out` (`outabout:up`), `outcome` (`composure:up`).
   - `'practiced free throws against the garage until the neighbor came out to rebound'` (`:182`, `drive:up`) → `act: effort` (`drive:up`) vs `act: got help` (`warmth:up`).
   - `'made up a dance to the song from the corner store speaker and taught it at recess'` (`:188`, `sociability:up`) → `act: new` (`openness:up`), `act: peers` (`sociability:up`), `act: gave help` (`warmth:up`).
   - `'took the library\'s craft hour seriously enough to bring their own scissors'` (`:189`, `drive:up`) → `act: effort` (`drive:up`), `act: new` (`openness:up`), `act: out` (`outabout:up`).
   - `'found the hidden chords on a borrowed ukulele and would not put it down'` (`:190`, `drive:up`) → `act: effort` (`drive:up`) vs `act: new` (`openness:up`).
   - `'built something out of nothing on the living-room floor and defended it fiercely'` (`:193`, `drive:up`) → `act: new` (`made something` → `openness:up`) vs `act: effort` (`drive:up`).
   - `'started a club at recess with two members and a constitution'` (`:194`, `sociability:up`) → `act: peers` (`sociability:up`) vs `act: new` (`openness:up`).
   - `'joined the chess table at lunch and lost to the same kid four times, gladly'` (`:196`, `sociability:up`) → `act: peers` (`sociability:up`) vs `outcome` (`composure:down`).
   - `'organized the block\'s kids into a parade nobody had scheduled'` (`:197`, `sociability:up`) → `act: peers` (`sociability:up`), `act: effort` (`drive:up`), `act: out` (`outabout:up`).
   - `'sat through a community meeting with the adults and drew the speakers'` (`:202`, `openness:up`) → `act: new` (`openness:up`), `act: out` (`outabout:up`), `act: effort` (`drive:up`).
   - `'made a sign for the neighborhood garden and spelled everything right'` (`:204`, `warmth:up`) → `act: new` (`openness:up`), `act: gave help` (`warmth:up`), `act: effort` (`drive:up`).
   - `'crammed for finals with the whole group at the library until closing'` (`:229`, `sociability:up`) → `act: effort` (`drive:up`), `act: peers` (`sociability:up`), `act: out` (`outabout:up`).
   - `'made the cut at tryouts and walked home without touching the ground'` (`:233`, `drive:up`) → `outcome` (`got in` → `composure:up`) vs `act: effort` (`drive:up`).
   - `'took the late bus home from an away game, still in uniform, still buzzing'` (`:237`, `drive:up`) → `act: out` (`outabout:up`), `act: effort` (`drive:up`), `act: peers` (`sociability:up`).
   - `'shot a short film on a phone with three friends and one very patient dog'` (`:244`, `sociability:up`) → `act: new` (`openness:up`) vs `act: peers` (`sociability:up`).
   - `'sold the first print at a street market and framed the five-dollar bill'` (`:245`, `drive:up`) → `outcome` (`composure:up`), `act: new` (`openness:up`), `act: out` (`outabout:up`), `act: effort` (`drive:up`).
   - `'joined the drama club for the wrong reasons and stayed for the right ones'` (`:246`, `openness:up`) → `act: new` (`openness:up`) vs `act: peers` (`sociability:up`).
   - `'stayed out until the exact minute of curfew, not one minute past'` (`:250`, `outabout:up`) → `act: out` (`outabout:up`) vs `act: rule` (`integrity:up`).
   - `'ran the robotics meeting because the senior was out and nobody else would'` (`:251`, `drive:up`) → `act: effort` (`drive:up`) vs `act: peers` (`sociability:up`).
   - `'learned to drive in the empty lot on Sunday with a parent gripping the door'` (`:252`, `family:up`) → `act: household` (`family:up`), `act: new` (`openness:up`), `act: effort` (`drive:up`).
   - `'took the first shift at the corner store and came home with sore feet and cash'` (`:253`, `drive:up`) → `act: effort` (`drive:up`) vs `outcome` (`composure:up` for cash / `down` for sore feet).
   - `'spent the whole weekend on a group project that was mostly group'` (`:254`, `sociability:up`) → `act: peers` (`sociability:up`) vs `act: effort` (`drive:up`).
   - `'spoke for two minutes at the council meeting and did not stop shaking until the bus'` (`:257`, `drive:up`) → `act: out` (`outabout:up`), `act: effort` (`drive:up`), `outcome` (`composure:down` if shaking = rattled).
   - `'wrote a letter to the Tribune about the bus route and got a reply'` (`:260`, `drive:up`) → `act: effort` (`drive:up`), `act: new` (`openness:up`), `outcome` (`got a reply` → `composure:up`).
   - `'picked up the first paycheck and stood in the bank line like an adult'` (`:264`, `drive:up`) → `act: out` (`outabout:up`), `act: effort` (`drive:up`), `outcome` (`composure:up`).
   - `'drove alone for the first time and took the long way home on purpose'` (`:268`, `outabout:up`) → `act: out` (`outabout:up`) vs `act: new` (`openness:up`).
   - `'ate at a friend\'s table for a week and nobody made it a thing'` (`:274`, `warmth:up`) → `act: got help` (`warmth:up`) vs `act: peers` (`sociability:up`).
   - `'switched majors on a Tuesday and told the family on Sunday'` (`:289`, `openness:up`) → `act: new` (`openness:up`) vs `act: household` (`family:up`).
   - `'got the lab slot and started showing up before the professor'` (`:290`, `drive:up`) → `outcome` (`got in` → `composure:up`) vs `act: effort` (`drive:up`).
   - `'ran the lake loop at dawn before the eight o\'clock lecture'` (`:295`, `drive:up`) → `act: effort` (`drive:up`) vs `act: out` (`outabout:up`).
   - `'joined three clubs at the fair and kept one'` (`:302`, `sociability:up`) → `act: peers` (`sociability:up`) vs `act: new` (`openness:up`).
   - `'worked the campus job and studied on the clock when it was slow'` (`:303`, `drive:up`) → `act: effort` (`drive:up`), while studying on paid time is a rule-bending act (`integrity:down` has no row).
   - `'canvassed the neighborhood for the student housing measure'` (`:306`, `sociability:up`) → `act: out` (`outabout:up`), `act: peers` (`sociability:up`), `act: effort` (`drive:up`).
   - `'sat on the first committee and learned what a quorum was the hard way'` (`:307`, `openness:up`) → `act: new` (`openness:up`), `act: peers` (`sociability:up`), `outcome` (`the hard way` → `composure:down`).

Summary vs. plan count: Instead of **74 clean behaviour / 16 clean outcome / 5 assumed**, only **~30** of the 74 non-composure lines unambiguously map to one behaviour row matching their current sign, **12** non-composure lines have no basis row for their current sign, **32+** fit two or more rows with different dials, and **9 of the 16** "outcome" composure lines do not rest on a matching stated outcome.

---

### 3. "Composure is the only inner-state dial" is false in `lib/citizenDials.js`, and `outcome → composure` is itself an assumed feeling
`docs/plans/2026-12-17-events-fit-the-life.md:214` justifies restricting `composure` to outcomes by claiming *"the wake words every other dial as a way of behaving ... composure is worded as an inner state."*

1. **Other dials ARE worded as inner states in `POLES` and `LEANS` (`lib/citizenDials.js:21–31, 56–66`):**
   - `openness` POLES: `'prefers the familiar'`, `'curious, open to new things'`, `'restless for the new, adventurous'`; LEANS: `'somewhat fond of routine'`, `'somewhat curious'`. Every non-extreme phrase is an inner preference or curiosity, not a behavior.
   - `drive` POLES/LEANS: `'drifting, no urgency'`, `'driven, hard to sit still'`, `'somewhat ambitious'` — internal urgency and ambition.
   - `warmth` POLES/LEANS: `'cold, hard to reach'`, `'reserved, guarded'`, `'warm, tender with people'`, `'openly affectionate, big-hearted'`, `'slightly guarded'`, `'somewhat warm'` — affective temperament.
   - `family` POLES/LEANS: `'devoted, family is everything'`, `'somewhat family-minded'` — inner devotion/orientation.
   - `integrity` POLES/LEANS: `'willing to cut any corner'`, `'principled, plays it straight'`, `'incorruptible, rigid about right'`, `'fairly principled'` — internal willingness and moral stance.
   - `outabout` LEANS: `'somewhat inclined to stay in'`, `'somewhat inclined to go out'` — internal inclination.
   - `fandom` POLES/LEANS: `'lives and dies with them'`, `'loosely interested in the teams'`, `'casually interested in the teams'` — internal interest/investment.
   - All of these print directly into every wake via `dials.disposition(c.cur)` (`lib/citizenWakePrompt.js:78, 123`, `scripts/citizenVoice.js:360`, `scripts/citizen-exchange.js:129`, `scripts/workerWake.js:147`, `scripts/reporterIdentity.js:72`, `scripts/cron-work-wake.js:278`), `dialTrajectory` → `dials.phraseFor(d, c)` (`lib/wakePerception.js:179`, `lib/citizenWakePrompt.js:95, 98`), and `self_disposition` (`lib/provocationBank.js:271–272`).

2. **`outcome → composure up/down` is itself an assumed feeling:**
   Under `docs/SIM_DOCTRINE.md:222`, *"A sign picked to match an assumed feeling is the feeling in number form."* Yet `outcome → composure up (it went their way) / down (it did not)` automatically moves `composure` (`'frayed, feels everything hard and sleeps badly'` / `'quick to rattle'` / `'steady, hard to shake'`) whenever a child wins, loses, or gets hurt (`2026-12-17-events-fit-the-life.md:212`). A child who loses a pickup game or gets cut and handles it calmly is pushed toward `'quick to rattle'` before the cron ever wakes to react — the exact overstepping §19 forbids (and why `utilities/citizenDialMap.js:459–467` separated `composure-as-affect-only` in reflections from objective events).

---

### 4. Downs collapse for minors 5–17, turning 6 dials into one-way upward ratchets under `HARDEN_STREAK = 3`
Today, `YOUTH_SIGN_BY_TEXT` has **10 down lines of 95** (`6/81` in the `child` + `teen` pools that the texture pass actually draws: `2/38` child, `4/43` teen, plus `4/14` in `college`, which is skipped at `runYouthEngine.js:554`).

Under the basis table (`2026-12-17-events-fit-the-life.md:203–212`):
- **Only 2 of 8 rows allow `down`:** `act: effort` (`drive:down`) and `outcome` (`composure:down`). The other 6 behaviour dials (`outabout`, `openness`, `sociability`, `warmth`, `family`, `integrity`) have **no `down` basis at all**.
- **Existing downs destroyed:**
  - `openness:down` (1: college list) and `family:down` (1: house felt smaller) are illegal under the table (`-2`).
  - The 3 plan-flagged assumed downs (`good-luck rock`, `rewrote a text`, `senior portrait`) are dropped (`-3`).
  - The 2 no-outcome `composure:down` college lines (`pulled an all-nighter`, `played an open mic`) fail the `outcome` rule (`-2`).
  - That leaves **3 down lines out of 88** across the whole file (`read the syllabus twice...`, `lost the pickup game...`, `iced a rolled ankle...`), and **only 2 down lines for minors 5–17**:
    - `child` (5–12): **1 down line** (`lost the pickup game`, `sports`) out of ~37 lines (`2.7%`).
    - `teen` (13–17): **1 down line** (`iced a rolled ankle`, `sports`) out of ~40 existing lines, or **1 out of ~58** (`1.7%`) once the 18 approved `up` lines from Pool A (6) and Pool B (12) are loaded.
- **Hardening interaction (`utilities/citizenMemory.js:41–42, 138–165, 217–232`):**
  Every youth line lands as `-S` (`+/-1` mood), `settleCycle_` decays mood by `0.8`/Cycle (taking 3–4 quiet Cycles to fade out below `0.5 * room`), and on the **3rd** same-direction Cycle (`HARDEN_STREAK = 3`), `0.4` of mood bakes permanently into `base`. Because Leg 2 (`youthTextureOnlyOn = 1`) already cut minors 5–17 off all 6 adult pools and rent/hood `Friction`/`Strain` (`citizenDialMap.js:606`), `runYouthEngine.js` is their sole weekly dial writer (`YOUTH_TEXTURE_BASE = 0.65`, up to `0.95`). With **0 downward pushes** possible on `openness`, `sociability`, `warmth`, `family`, `integrity`, and `outabout`, and only 1 down line each in child/teen `sports`, children growing from age 5 to 17 harden strictly upward across 6 of 8 youth-reachable dials — reproducing the engine.176 "saint-maker" upward drift in minors.

---

### 5. Admission silencing drops lines silently, desyncs `S.youthTexture`/`S.youthEvents`, and starves `settleYouthCounts_` at age 18
When `youthWrittenTag_` (`runYouthEngine.js:1222–1228`) has no sign for a line, it returns `''` and `recordYouthLifeHistory_` (`:1250–1258`) skips writing to both `LifeHistory` and `LifeHistory_Log`.

1. **Silenced lines:**
   - **Existing pool:** the 5 plan-listed assumed lines (`:171, :180, :215, :249, :265`), plus up to 9 other no-outcome composure lines if enforced consistently, plus the 2 illegal-down lines (`:230, :311`) and 4 no-act lines (`:172, :181, :186, :266`) unless re-signed onto different dials.
   - **Approved new lines:** `A5` (`2026-12-17-events-fit-the-life.md:226`) and **4 of 12** Pool B teen civic lines (`B1`, `B6`, `B7`, `B11`, plus borderline `B8` — detailed in Finding 6) state passive hearing/noticing/lingering with no qualifying act or outcome.
2. **Downstream readers affected:**
   - **`educationCareerEngine.js` `settleYouthCounts_` (`:1218–1224`) & `settleField_` (`:1256–1263`):** reads `LifeHistory` for `[Education]`, `[Team]`, `[Cultural]`, `[Civic]`, `[Community]` (each mapped via `SETTLE_YOUTH_FIELD` at `:1145–1148`, capped at `SETTLE_SOURCE_WEIGHT = 3`).
     - Silencing `got the long-division thing...` (`child.academic` → `Education`) removes 1/6 (16.7%) of child `[Education]` writes; silencing `rewrote a text...` (`teen.clubs` → `Community`) removes 1/6 (16.7%) of teen `[Community]` writes (`Faith & Community`).
     - More severely, if Pool B teen civic lines (`civic_participation` → `Civic` → `Government & Civic`) are loaded and `B1`, `B6`, `B7`, `B11` (and/or `B8`) have no basis, **4–5 of 12 (33–42%) of teen civic draws** are dropped after `selectYouthEventType_` has already spent the minor's Cycle roll — cutting `[Civic]` accumulation toward the 18 field draw.
   - **Broken accounting in `runYouthEngine.js`:**
     - `S.youthTexture.generated` (`:594`) records `textureLines.length` *before* `recordYouthLifeHistory_` (`:593`) drops `!dialTag` lines, and the texture loop (`:566–591`) neither filters out plain lines nor re-rolls — so every silenced line wastes that minor's weekly texture draw while reporting `generated` as if written.
     - `events.push(event)` (`:514`), `S.youthEvents` (`:603–608`), and Phase 6 `getYouthStorySignals_` (`:1295–1358`) all count dropped event-layer lines even when `recordYouthLifeHistory_` (`:616, :1251`) never logs them.
     - `scripts/educationTextureSign.test.js:105` (`ok(tag, 'unsigned ' + type + ' line: ' + t)`) currently asserts every pool line has a non-empty tag and will fail on any silenced pool line unless changed.

---

### 6. Audit of the 18 approved new lines (`2026-12-17-events-fit-the-life.md:224–227`)
*(Note: Pool B words read from `output/antigravity/2026-12-18-youth-lines-draft.md:24–35` with `B8`/`B9` rewordings from the plan `:227`. The plan says `"Signs from the table above, not the draft"` without listing Pool B's new basis assignments.)*

#### Pool A — coming of age 13–15 (6 lines; `A3` and `A7` cut, `A1` door line held, `A5` listed)
1. **A2** `'rode the bus across town alone and knew which transfer corner to wait on without asking'` (`13+`, plan: `act: out` → `outabout:up`) — **Right basis for first clause, §19 violation in second:** `"rode the bus across town alone"` is `act: out`, **but** `"knew which transfer corner to wait on without asking"` states an internal mental state (`knew`) rather than a pure occurrence.
2. **A4** `'stayed at the table when the adults started talking seriously and nobody asked them to leave'` (`15+`, plan: `act: household` → `family:up`) — **Wrong/weak basis + implied fact:** `"nobody asked them to leave"` is passive acceptance (`outcome` / done-to-them), not an act `"with or for the family"`; also implies adults in the household without a household gate.
3. **A6** `'cooked dinner for the whole household on a weeknight and timed every dish right'` (`13+`, plan: `act: household` → `family:up`) — **Four readings + implied fact:** fits `act: household` (`family:up`), `act: effort` (`drive:up`), `act: new` (`made something` → `openness:up`), and `outcome` (`timed every dish right` → `composure:up`); assumes multi-member household.
4. **A8** `'stood their ground in the checkout line when a grown-up tried to step ahead of them'` (`14+`, plan: `outcome` → `composure:up`) — **Two readings / unstated result:** matches `"held their own"` (`outcome`), **but** no resolution is stated (whether the grown-up backed down is omitted), and standing in a checkout line also reads as `act: out`.
5. **A9** `'guided a younger kid across the busy avenue'` (`13+`, plan: `act: gave help` → `warmth:up`) — **Right basis** (`act: gave help`; secondary `act: out`).
6. **A10** `'pointed a lost new student toward the right hallway'` (`15+`, plan: `act: gave help` → `warmth:up`) — **Right basis** (`act: gave help`; assumes high-school enrollment, unchecked in `getNamedYouth_`).

#### Pool B — teen civic (`$INITIATIVE`) (12 lines; draft signs vs. basis table)
1. **B1** `'heard $INITIATIVE come up over dinner and listened while the adults argued over what it would actually fix'` (draft: `openness:up`) — **Draft sign WRONG / no basis (silenced) + implied fact:** listening is not `tried/asked/made` (`act: new`), so `openness:up` fails; at most passive `act: household` (`family:up`) or **no qualifying act**; assumes adult household members.
2. **B2** `'stopped at the corner bulletin board to read the city notice for $INITIATIVE from top to bottom'` (draft: `openness:up`) — **Two readings / draft sign mismatch:** reading a posted notice is not `tried/asked/made` (`act: new`); fits `act: out` (`outabout:up`) or `act: effort` (`read ... from top to bottom` → `drive:up`).
3. **B3** `'argued with friends on the corner about whether $INITIATIVE would make any real difference nearby'` (draft: `sociability:up`) — **Two readings:** `act: peers` (`sociability:up`) and `act: out` (`on the corner` → `outabout:up`).
4. **B4** `'asked an older neighbor what $INITIATIVE was supposed to change on their block'` (draft: `warmth:up`) — **Draft sign WRONG:** `"asked"` is explicitly listed under `act: new` (`openness:up`); no help was given or received (`warmth:up`).
5. **B5** `'sent a short letter to the Tribune about seeing $INITIATIVE listed for their neighborhood and waited to see if it ran'` (draft: `drive:up`) — **Two readings:** `act: effort` (`drive:up`) vs `act: new` (`made something` → `openness:up`).
6. **B6** `'overheard neighbors on the bus debating $INITIATIVE and leaned in when they mentioned their neighborhood'` (draft: `openness:up`) — **Draft sign WRONG / no basis (silenced):** passive overhearing; no `act: new` (`tried/asked/made`), no `act: peers` (strangers), at most `act: out` (`on the bus` → `outabout:up`) or no qualifying act; `"leaned in"` implies interest.
7. **B7** `'signed the visitor sheet at a neighborhood table for $INITIATIVE and lingered near the back to hear the questions'` (draft: `sociability:up`) — **Draft sign WRONG / two readings:** no friends/classmates (`act: peers`); fits `act: out` (`outabout:up`) or no act (passive listening).
8. **B8** `'jotted $INITIATIVE down on a scrap of paper after seeing it taped in a shop window'` (`2026-12-17-events-fit-the-life.md:227`; draft was `drive:up`) — **Draft sign WRONG / weak basis:** jotting a note is not `worked at it / practiced / finished`; at best `act: out` (by a shop window → `outabout:up`) or no qualifying act.
9. **B9** `'sat in the back row of the council chamber for the vote on $INITIATIVE and wrote down who stood up to speak'` (`2026-12-17-events-fit-the-life.md:227`; draft was `outabout:up`) — **Two readings:** `act: out` (`outabout:up`) vs `act: effort` / `act: new` (`wrote down...`).
10. **B10** `'stayed up late with the household waiting for the council vote on $INITIATIVE to finally settle'` (draft: `family:up`) — **Fits `act: household` + implied fact:** assumes multi-member household (`with the household`).
11. **B11** `'walked into the kitchen to find the household already hashing out what the council vote on $INITIATIVE meant'` (draft: `openness:up`) — **Draft sign WRONG / no basis (silenced) + implied fact:** teen only walked into the kitchen and observed others talking; no `act: new`, no `outcome`, no act for/with family; assumes multi-member household.
12. **B12** `'checked the morning Tribune for how the council voted on $INITIATIVE and traded guesses with a friend on what came next'` (draft: `composure:up`) — **Draft sign WRONG:** no outcome is stated (whether the vote went their way is omitted), so `composure:up` violates the table; `"traded guesses with a friend"` is `act: peers` (`sociability:up`).

---

### 7. Scope leaks: program templates bypass the table, and adult engines / `Event_Content_Ledger` contradict it
1. **Unchecked program templates inside `runYouthEngine.js`:**
   - The 6 texture templates (`tTemplates` at `:577–583`) and 4 event templates (`programTemplates` at `:856–861`) carry inline `sign` fields and are **not** in `YOUTH_SIGN_BY_TEXT` (`scripts/educationTextureSign.test.js:132–134` tests them only via regex for `sign` syntax).
   - Two of the 10 already violate the basis table:
     - `:583` `'got pulled aside at ' + tProg + ' and told to keep going'` → `sign: 'drive:up'` (done to them by a mentor = `act: got help` → `warmth:up`, not the youth's `act: effort`).
     - `:857` `'joined the ' + programName + ' season'` → `sign: 'sociability:up'` (mentions no peers; `act: effort` → `drive:up` or `act: new` → `openness:up`).
   - One also violates §19: `:581` `'trained weekends at ' + tProg + ' and felt it on Monday'` states a physical/internal feeling.

2. **Live conflict on ages 18–22 (`college` vs. adult decks) and age-18 semantic cliff:**
   - `runYouthEngine.js` runs its event pass (`generateYouthEventForCitizen_`) on ages 5–22 (`YOUTH_EVENT_LIMITS.MAX_AGE = 22` at `:44`), drawing `college` lines (18–22) through `YOUTH_SIGN_BY_TEXT`.
   - Meanwhile, citizens 18+ simultaneously draw from adult engines and `Event_Content_Ledger` that **do not follow the basis table**:
     - `runCareerEngine.js:908, 918, 930–934, 938–944, 995, 997, 1015`: moves `composure:up/down` on feelings, weather, commutes, and atmosphere (`"felt slightly more confident in their role": "dial:composure:up"`, `"caught the bus home after a long day": "dial:composure:down"`) and `drive:down` on seasonal/weather slowdowns (`:920, :929`).
     - `runEducationEngine.js:142, 146, 149–150, 165`: moves `composure:up/down` without outcomes (`"reflected inward due to tense atmosphere": "dial:composure:down"`) and `outabout:down` (`"stayed inside and browsed educational media": "dial:outabout:down"`).
     - `runHouseholdEngine.js:147, 153, 160–161, 186`: moves `composure:up/down` on ambient sounds/feelings (`"heard an ambulance pass in the night": "composure:down"`), `family:down` (`:147`), and `outabout:down` (`:186`).
     - `runRelationshipEngine.js:89, 101, 107`: moves `sociability:down`, `warmth:down`, `outabout:down`.
     - `scripts/occupationDialTags.js:101, 118–119, 147` and `scripts/downLinesEclPool.js:55–147`: `Event_Content_Ledger` rows move `composure:down` without outcomes and emit `down` lines across all 7 behaviour dials.
   - **What breaks if only `runYouthEngine.js` follows the table:**
     1. **Same-cycle contradiction on 18–22-year-olds:** `runYouthEngine` forbids `family:down` (`:311`), non-outcome `composure:down` (`:288, :299`), and `sociability:down` on college citizens while `runCareerEngine`, `runEducationEngine`, `runHouseholdEngine`, `runRelationshipEngine`, and `Event_Content_Ledger` apply all of them to the same citizens in the same Phase 5 cycle.
     2. **Age-18 calibration cliff:** from 5–17 (`youthTextureOnlyOn = 1`), 6 of 8 youth-reachable dials can only move upward and `composure` can only move on outcomes; on turning 18, every citizen abruptly enters decks where all 7 dials move down and ordinary stress/commutes/atmosphere move `composure` at the same `+/-1` `-S` weight in `utilities/citizenDialMap.js` (`foldNewEntries_`).
