---
title: Who the Night Sees Plan
created: 2026-12-09
updated: 2026-12-09
type: plan
tags: [engine, fame, evening, draft]
sources:
  - docs/research/2026-12-09-grok-fame-system.md (grok review + builder rulings round 1, checked at the line)
  - builder rulings round 2, 2026-12-09 (research-build S828, four picks, quoted below)
  - phase07-evening-media/buildEveningFamous.js, culturalLedger.js, updateTrendTrajectory.js, updateMediaSpread.js; phase03-population/updateCityTier.js; phase05-citizens/updateCivicApprovalRatings.js; phase02-world-state/loadEventContentLedger.js
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.391"
  - "[[../research/2026-12-09-grok-fame-system]] — the review this builds from"
  - "[[2026-12-09-the-night-tells-the-week]] — engine.387, same night file (venue only; no overlap with who is drawn)"
---

# Who the Night Sees Plan

**Builder's words (2026-12-09, round 1, on grok's fame review):**
1. "Better known citizens should have more impact being seen, maybe a slight increase"
2. "Yes but maybe more the leaders on the standings"
3. "I think scandal can hit anyone but it should be weighted by dials not just random" · "We can keep the pillars out"
4. "Yeah the world should impact how many are seen . Team hot streaks, holidays , booming hoods ,"

**Builder's words (2026-12-09, round 2, picks on research-build's four questions):**
- Which facts carry a scandal: **"A lapse in their own week" + "Bad press" + "Fine, court or casino loss"** (all three).
- What a scandal does: **"Also a set dial hit"**: a life line + newsroom lead + −2 fame on a fame row + a fixed composure knock set on World_Config.
- Airing pilots: **"Only through the draw"**: airing pilots enter the night draw weighted by standing (leaders most likely); +1 only when drawn. This replaces the research doc's reading (2) "an airing pilot is a sighting".
- How often: **"About 1 a month"** citywide, then revised the same day: **"Let make it 2-3 a month"**.
- Defaults table: **"Numbers look good"**.
- Lines: grok's 24 (8 per kind, `docs/for-claude-review/2026-12-09-grok-e391-scandal-lines.md` §3) — **"Approve all 24 + load"** (24 rows onto Event_Content_Ledger, dry run then read back). The first line of each kind is also the hardcoded fallback.
- Weekly cap: **"Drop the cap"** (agy's uncapped recompute: C118 2.70/month, C119 2.45/month). Minors: **"Adults only (18+)"** (the fines' own test: a BirthYear on the row and under 18 → never eligible).
- A serious or grave offense that already raised `CITIZEN_TRANSGRESSION` the same week as a scandal: **"Both leads"** (the safety desk gets the offense, the scandal lead gets how the city took it).
- Scandal lead's desk (2026-12-10, after the build went live and no seat read the hook): **"Celeste Tran"** (social trends — what the city is talking about).
- A fame row that moves without a sighting keeps last week's trend and tier (G-EC58): **"Yes, new job"** — a separate ROLLOUT row, not this build.

**Standing rules carried (not reopened):** a sighting is +1, paper +5/+1/−2 on the six print types, ceiling 100, Famous at usage 25 with the 25 floor, the fade keys on `LastSeenCycle` (engine.312, builder 2026-10-23/25). Every rate is a World_Config dial (builder 2026-11-21). The office scandal roll (`updateCivicApprovalRatings.js`) stays as is. A scandal invents no charge, victim or crime; it rests on a fact already on the citizen's record this Cycle.

**Goal:** the night draws by fame and the world, airing pilots can be seen, any citizen with a fact on the record can draw a dial-weighted scandal (pillars out), and the fame helpers write from the flushed score. All of it proven on the sandbox and live.

**Rows:** engine.391 · **Owner:** research-build

## Design

### D1. One weighted draw (`buildEveningFamous.js:259-415`)
- The eligible set is today's: base actors, musicians and `athletePool`, plus each condition's category adds (holiday, First Friday, Creation Day, rung legends, culture, engagement, chaos journalists, sentiment, weather, econ, season). Deduped by name as now. The copies stop mattering, which they already don't (grok §1).
- **New:** airing pilots (`S.undockedPilots`, Phase 2) are added as `{ name, role: 'UNDOCKED pilot', homeNeighborhood, pop }`, with the name from `ctx.ledger` by POPID. Only active ledger citizens are added. `classifyRole('UNDOCKED pilot')` is `unknown`, so a pilot row minted by a sighting never joins the bucket pool on its own. A pilot is in the night again only by airing again or by reaching the fame bar.
- **Weight per person:**
  - `1 + famousFameTilt × FameScore/100`. The FameScore comes from the committed cultural row: by POPID through `culturalTargetIdxByPop_`, else by exact name, else 0. Every pool push site carries `pop` (agy F1): the bucket rows' `UniverseLinks` (`buildEveningFamous.js:80,90`), and the ledger POPID on legends, players and the fame-bar add (`:193`, `:216`, `:241`). A ledger name (First + Last) often differs from the cultural row's Name.
  - A pilot's weight is multiplied by `1 + famousPilotLeaderLean × (N − rank)/(N − 1)`, where rank is the pilot's place on the engine's own board. The engine cannot read `output/spacemolt-show/standings.json`, so the board in `S` is the standings. `loadUndockedFeed_` stores its full order as `S.undockedBoard.ranking`, built from the same comparator it uses for the leader, including the K-branch rise tiebreak. That tiebreak's `boardRise` is a local variable today (`loadEventContentLedger.js:464`, `:531-552`; agy F2). With N ≤ 1, the lone pilot takes the leader's weight `1 + famousPilotLeaderLean` (no 0/0).
- **Pick:** weighted, without replacement (a new `pickWeightedSet_` beside `pickRandomSet_` in `utilities/utilityFunctions.js`).
- **Neutral setting:** `famousFameTilt = 0`, `famousPilotWeight = 0` (pilots not added) and `famousCountMode = ladder` call `pickRandomSet_` exactly as today, so the sandbox has a byte-equal baseline.

### D2. The world sets the count (`:404-411`)
- `famousCountMode = world`:
  - Expected = `famousCountBase`, plus `famousCountHotStreak` for each club whose `S.sportsWeek[club].hotCold === 'hot'` (engine.206/331's 5-game bar).
  - Plus `famousCountHoliday` when `holidayPriority` is `major` or `oakland`. Plus `famousCountFirstFriday`. Plus `famousCountChampionship` on the championship rung.
  - Plus `famousCountBoomHood` × the number of booming hoods. A booming hood is the engine's own NEIGHBORHOOD_BOOM bar: trajectory `growth` and momentum ≥ 8 (`neighborhoodTrajectoryEngine.js`, `S.neighborhoodTrajectory`, Phase 5, set before Phase 7 at both entry points).
  - Plus `famousCountChaos` when the week has world events. Plus `famousCountWeather` at weather impact ≥ 1.4.
  - The count is the whole part of the expected value, plus 1 on `rng() <` the remainder, clamped to `[famousCountMin, famousCountMax]`.
- `ladder` is today's code, unchanged.
- Readers of `S.famousSightings` / `S.famousPeople` (`applyStorySeeds.js:1440`, `finalizeCycleState.js:436`, `buildMediaPacket.js:306,384,427`, `mediaFeedbackEngine.js:597`, `godWorldEngine2.js:2115`) all take a short list, checked 2026-12-09.

### D3. Scandal (new `phase07-evening-media/citizenScandal.js`, phase `Phase7-Scandal`)
- **Where it runs:** after `Phase7-Famous` and before `Phase7-FameFlush`, at both entry points (`godWorldEngine2.js:842-846` and `:2568-2572`). It runs there so its −2 reaches the accumulator before the flush, and it reads every Phase 5 fact.
- **Eligible:** a living ledger citizen (Status Active or Retired — the builder's "anyone"; the night's sighting buckets admit the same pair) not on `scandalExemptPops` (World_Config, the five pillars POP-00001/00003/00018/00019/00021, verified against the snapshot 2026-12-09) with at least one fact this Cycle. Facts come from this Cycle's lines in the citizen's `LifeHistory` cell on `ctx.ledger`:
  - **lapse:** a graded tag `*-Integrity-Down-*`. About 55 people a week (C118: 56, C119: 52).
  - **lapse** also includes `BoundaryCompromised` (an ordinary non-criminal slip, integrity −1, `runConductEngine.js:262`, `citizenDialMap.js:266`). It lowers integrity, which is the builder's "lapse in their own week" (agy F3).
  - **setback:** recorded by the writer, not matched from text. A blanket `Setback` match would catch mail-truck victims (`lost_package`, `mail_theft_reported`, `chaosCarsConfig.js:264-265`; agy F3). Each writer calls one helper, `noteScandalFact_(S, pop, 'setback', text)`, which fills `S.scandalFacts`:
    - the ticket fine, `chaosTicketFine_` (`chaosCarsEngine.js:50`, the ticket and parking_ticket outcomes);
    - the casino setback branch (`casinoLedgerEngine.js:1118-1123`);
    - the court fine (`judicialLifecycle.js:444`, `:490`, written as `[Money]`);
    - a citizen `Transgression-*` line (`runConductEngine.js:274-282`; chaos-car charges map through `chaosCarsEngine.js:43`).

    All of these run in Phase 4 or 5, before Phase 7. Last two weeks' cells: 1–2 Setback and 5 Money lines a week.
  - **bad press:** recorded by `processMediaUsage_` (`processAdvancementIntake.js`, the hard-light branch) through `noteScandalFact_` with the hard-light line's own words (`named in a hard light (<the piece>)`, `describeUsageContext_`).
  - All recorded facts land on `S.scandalFacts[POPID] = [{kind, text}]` (`noteScandalFact_`, `citizenScandal.js`).
- **Chance:** `scandalBaseChance × weight(fact) × integrityMult × outaboutMult`, where:
  - `weight(fact)` is the heaviest of `scandalWeightLapse` / `scandalWeightSetback` / `scandalWeightBadPress`.
  - Each dial multiplier is a straight line on the signed position (`getCitizenDialBands_(...).pos`, −2..+2), as in the office roll (`updateCivicApprovalRatings.js:996-1003`): `scandalIntegrityLow` at −2, `scandalIntegrityHigh` at +2, `scandalOutaboutLow`/`High` the same way.
  - One roll per eligible citizen, ledger order, no weekly cap (builder: "Drop the cap"); under 18 never eligible ("Adults only (18+)"). At `scandalBaseChance = 0` the step returns before any `rng()` draw, so the neutral fire's random stream stays the same as PROD's.
  - A line counts as this Cycle's by its in-world stamp, read with the stamp-to-Cycle reader the pressure code already uses (`pressureAbsCycle_`, `citizenDialMap.js`). The build confirms that reader on Phase-5 graded, Setback and Transgression lines, using a fixture copied from C119 cells.
- **A hit:**
  - **Life line:** on the cell and on `LifeHistory_Log` (the `appendBondLifeLine_` pattern, `bondEngine.js:2177`), tag `Scandal-Composure-Down-<scandalComposureBand>`. That is the set dial hit: graded form, `BAND_DELTA` S1/M2/L4, `citizenDialMap.js:350-351`. The text is drawn from the Event_Content_Ledger (grok 2026-12-09, builder asked whether the ECL gives variety). It uses the shared urn `eclUrnPick_(rng, S, 'scandal.<kind>', 'down', '', draws, [fallback], 'hardcoded.scandal.<kind>')` (`runCivicRoleEngine.js:259-294`), with one pool per kind: `scandal.lapse.down`, `scandal.setback.down`, `scandal.badpress.down`. The pools carry no band, because the band is config. Lines are slot-free and unconditioned, since the picker drops both (`:241-243`); the chance already carries the dials. One line per kind is hardcoded as the fallback (an empty urn with no fallback throws, `:280-292`). In the same change: the generator skips `scandal.` (`generateCitizensEvents.js:4427-4429`, beside `civicRole.` / `lifeEvent.` / `casino.`), so no citizen without a fact draws one, and `source:scandal` joins `CONTENT_LEDGER_SOURCE_WHITELIST` (`loadEventContentLedger.js:47-69`).
  - **Newsroom lead:** `S.storyHooks` gets `CITIZEN_SCANDAL` (severity `scandalHookSeverity`, POPID, hood, fact kind, the scandal sentence and the fact line's own text — grok §4: the fact is why, the sentence is what the city saw).
  - **Fame:** when the citizen has a cultural row (`culturalTargetIdxByPop_`), a new `scandal` term of `scandalFameHit` (−2) goes on the accumulator. `culturalFameFinal_` sums it and the flush note names it. A row being created this Cycle (`acc.pending` by `pc.pop`) takes it too: `pc.scandal`, summed in `culturalFamePendingFinal_` (agy F5). With no row, nothing is minted.
  - **Record:** `S.citizenScandals = [{pop, fact, chance}]` and one log line.
- **Line pool draft (needs the builder's OK on the words):**
  - lapse: "found out the whole block had heard about it before they'd told anyone"
  - setback: "heard their own name in a conversation at the counter and walked back out"
  - bad press: "had three people bring up the Tribune piece before lunch"
- **Calibration (C118/C119 lines + snapshot dials, 2026-12-09):** with the weights 1/3/3 and dial multipliers ×3/×0.3 (integrity) and ×0.75/×1.5 (outabout), the weighted sum is about 57–64 a week. `scandalBaseChance = 0.01` gives about 0.6 a week, which is 2–3 a month (builder: "2-3 a month"). A low-integrity citizen with a setback runs about 9%. A high-integrity lapse runs about 0.3%.

### D4. Helpers from the flushed score (`culturalLedger.js:619-629`, the three helper files, `recordMediaLedger.js`)
- `helpExisting_` stops writing the sheet. It records the row instead.
- After the flush, each sighted row gets trend, spread and tier computed once from the final score and written as cell intents. They come off the `SHEETS_MANIFEST.md` §9 carve-out table.
- Trend reads the pre-Cycle score and MediaCount from the accumulator's `data`, not a re-read of the sheet.
- Spread does not rise for a `SystemEngine` sighting (one source). A named source still adds 1.
- The dead 120 / 200 fame bands come out of `updateCityTier.js:43-44` (ceiling 100).
- The after-flush pass stores `{ final, trend, spread, tier }` on the accumulator row. `recordMediaLedger_` (Phase 10, before the executor, `godWorldEngine2.js:950` vs `:971`) reads all four from `ctx._culturalFame`, not from the sheet, which would still hold last Cycle's values (agy F4). It finds the row the registrar found: the POPID target first, then exact name.
- `scripts/sportsWeekCity.test.js:578-637` asserts that the helpers run inside `registerCulturalEntity_`. It is rewritten to assert one after-flush pass per sighted row.
- grok §4 (the status map fails soft while the score fails closed) is held: New concepts N1.

### World_Config keys (`ensureEngine391Config_`, `engine94SheetContract.js`)

| Key | Default | Neutral | What it does at the default |
|---|---|---|---|
| famousFameTilt | 1 | 0 | fame 60 is drawn 1.6× as often as fame 0 |
| famousPilotWeight | 1 | 0 | airing pilots join the draw at weight 1 |
| famousPilotLeaderLean | 1 | — | the board leader 2×, last place 1× |
| famousCountMode | world | ladder | |
| famousCountBase | 1.5 | — | a quiet off-season week with 6 booming hoods: expected 2.1, so 2 most weeks, 3 one week in ten |
| famousCountHotStreak | 1 | — | per club on a hot streak |
| famousCountHoliday | 1 | — | major or Oakland holiday |
| famousCountFirstFriday | 1 | — | |
| famousCountChampionship | 2 | — | |
| famousCountBoomHood | 0.1 | — | per booming hood (6 at C119) |
| famousCountChaos | 0.5 | — | |
| famousCountWeather | 0.5 | — | |
| famousCountMin / Max | 1 / 5 | — | a week with no booming hoods and nothing on: 1 or 2 |
| scandalBaseChance | 0.01 | 0 | 2–3 scandals a month |
| scandalWeightLapse / Setback / BadPress | 1 / 3 / 3 | — | |
| scandalIntegrityLow / High | 3 / 0.3 | — | integrity 10 triples the chance; 90 cuts it to under a third |
| scandalOutaboutLow / High | 0.75 / 1.5 | — | out more, talked about more |
| scandalComposureBand | M | — | composure −2 |
| scandalFameHit | −2 | — | |
| scandalHookSeverity | 5 | — | |
| scandalExemptPops | the five pillars | — | |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **Builder sign-off on the defaults table and the lines** — defaults "Numbers look good"; grok's 24 lines "Approve all 24 + load"; double lead "Both leads" (all 2026-12-09) | rb / grok | done |
| 2a | **Load the 24 scandal lines** onto Event_Content_Ledger: script `output/research-build/<date>-e391-ecl/apply.js` (dry by default, `--apply`, read back), rows `line \| scandal.<kind>.down \|  \| <text> \| 1 \|  \| source:scandal \|  \| yes`. Lands after the whitelist and generator skip are LIVE (a row loaded first would be dropped at load or drawn by the generator) | rb | done 2026-12-10 — `output/research-build/2026-12-10-e391-ecl/apply.js`; bench in Task 4 arm (c), then live after @248 read back: rows 1294–1317 exact, loader skipped 1 → 1, three pools of 8 |
| 2 | **Built 2026-12-09 on branch `e391` (`3abfdd559`, `2c7571160`), worktree `/root/GodWorld-e391`.** New suite `engine391WhoTheNightSees` 46/46 (neutral = main's night seed for seed incl. rng count); the five fact writers driven in their own suites (chaosCarsEngine, casinoLedgerEngine, cityRevenue, conductEngine, engine304FamilyLottery); eveningSameHouse, sportsWeekCity, sportsPlayedPhase updated for the keys / derived pass; lapse reader on the live snapshot C118 58/56, C119 52/52. Build D1–D4 in worktree `/root/GodWorld-e391` (branch `e391`).** Files: `buildEveningFamous.js`, `utilities/utilityFunctions.js`, new `citizenScandal.js`, `culturalLedger.js`, the three helpers, `recordMediaLedger.js`, `processAdvancementIntake.js` (the bad-press fact), `godWorldEngine2.js` (two `Phase7-Scandal` calls), `engine94SheetContract.js` (keys; `e369-task3` also edits this file, so the merge is one hunk). Unit suites: weighted pick (neutral = `pickRandomSet_` sequence), count ladder vs world, scandal eligibility/pillars/age/chance, accumulator `scandal` term, helpers once after flush | rb | done (bench owed) |
| 3 | **One agy review** of plan + diff (builder 2026-12-09: agy is the adversarial reviewer). Every claim, including clean ones, checked at the line and folded here; at most one re-review of the fold | rb / agy | done — plan review and built-diff review, both SHIP-WITH-FIXES, folded (§Reviews reconciled) |
| 4 | **Sandbox proof** (shared SANDBOX 1004; engine-sheet's engine.369 Task 3 re-bench goes first; tell engine-sheet; one unproven change in flight). From one live sync, three fires at the same Cycle with a resync between: (a) PROD code; (b) the candidate at neutral settings — `ensureEngine391Config_` seeds the defaults on the first open, so plant `famousFameTilt 0`, `famousPilotWeight 0`, `famousCountMode ladder`, `scandalBaseChance 0` on the bench World_Config before the fire — which must equal (a) on `S.famousSightings`, every FameScore and every life line, with helper cells differing only as D4 computes them; (c) the candidate at the defaults with the bench-only `scandalBaseChance = 1`, which must give a scandal to every eligible citizen (the count read from the roll log), no pillar, no minor, each with its line, a `Dial_Moves` composure move (the graded M band, −2 before the dial-speed scale — read the actual number, do not assume it), the hook and −2 on any fame row, plus a count inside `[min,max]` and a pilot in the eligible log. 0 new Engine_Errors | rb | done 2026-12-10 — (a) @326, (b)/(c) @327, all PASS, 0 new errors; (b) = (a) but the predicted D4 cells; (c) 52 scandals = the recounted 51 lapse + the planted bad press, P1 proven; setback / under-18 / pilot-drawn empty on the bench (unit-proven) — `output/research-build/2026-12-10-e391-bench/RESULTS.md` |
| 5 | **PROD `clasp push`** with the smoke note, DEPLOY_HISTORY, `/stub-engine`, `SHEETS_MANIFEST.md` (helpers off §9), `ENGINE_COUPLING_MAP.md`, `README.md:20` fame line | rb | done 2026-12-10 — PROD stage 113 @248 (`ca539ce6c`), pull-back = the bench manifest; stub maps regenerated; coupling map's three helper sections trued; SHEETS_MANIFEST and README landed with the build |
| 5b | **The lead reaches a desk** (builder 2026-12-10: "Celeste Tran"): `scripts/buildTrendsSlice.js` reads this Cycle's CITIZEN_SCANDAL hooks fail-soft; each a fact, the citizen a person by unique name. Built `b30a75fac`; C119 record byte-identical; agy SHIP, F1 folded (scandal citizens added before the ambient lists fill the 40-person cap; C119 had 35 before the block) | rb | done 2026-12-10; first read Mon 12-14 (Task 6) |
| 6 | **Live reads.** First Cycle after the push: the count against D2's inputs, weights logged, helper cells equal to the flushed score; scandals tallied over four Cycles against 2–3. Also first-live reads of what the bench could not exercise: a setback fact (ticket / court fine / Transgression / Setback-sized casino loss), the pillar exemption with a pillar holding a fact, the under-18 gate, a pilot drawn, and the dial weighting at the real defaults; and a scandal lead on Celeste Tran's record (Mon 12-14 dump onward) | rb | C120 Sun 2026-12-13 (first) |

## Acceptance

1. At neutral settings, the night is today's night: bench fire (b) equals (a). Proven by Task 4.
2. At the defaults, a higher-fame entry is drawn more often. Proven by a unit test over 10,000 seeded draws: the observed ratio is within 5% of the weight ratio.
3. The count follows D2's inputs and stays within min/max. Proven by unit tests plus the bench log of the inputs.
4. An airing pilot can be drawn, leaders weighted higher. A pilot not airing is not added. Proven by unit tests and the bench eligible log.
5. A scandal lands only on an adult citizen with a fact this Cycle, never a pillar. It writes a line, a composure move (the M band), the hook and −2 fame on a row, and mints no cultural row. Proven by bench fire (c) readback.
6. Trend, spread and tier are written once, after the flush, from the final score. `SystemEngine` adds no spread. Proven by bench readback against hand computation.
7. 2–3 scandals a month live. Proven by the Task 6 four-Cycle tally (C<N>..C<N+3>).

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| grok fame system review | grok | [[../research/2026-12-09-grok-fame-system]] | read-only; adopted with rulings |
| agy plan review | agy | `output/antigravity/2026-12-09-review-e391-plan.md` | SHIP-WITH-FIXES; F1–F5 verified at the line, folded |
| agy built-diff review | agy | `output/antigravity/2026-12-09-review-e391-diff.md` | SHIP-WITH-FIXES; F1/F3/F4 verified and folded (`e391` fold commit), F2 held (N4); doctrine report on the cap (N5) |
| agy Celeste scandal-lead diff | agy | `output/antigravity/2026-12-10-review-e391-celeste-diff.md` | SHIP; F1 (cap starvation) verified at the line and folded; attacks 1–5 clean, each opened (HookText path citizenScandal → storyHook.js:1434 → v3StoryHookWriter.js:72-80; names = First + Last on all 1,085 rows) |
| grok scandal lines + ECL home | grok | `docs/for-claude-review/2026-12-09-grok-e391-scandal-lines.md` | drafts fail on scale/scene; ECL yes with generator skip + whitelist; 24 lines drafted (to the builder) |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | The draw is uniform after dedupe; copies change nothing | grok · rb (checked) | grok §1; `buildEveningFamous.js:392-415` |
| A2 | Keep +1 sighting, paper rates, ceiling, fade | grok · builder 2026-10-23 | grok §What to build |
| A3 | Scandal rests on a fact already recorded; no invented charge | grok · builder round 2 | grok §Scandal |
| A4 | Helpers read a provisional score and write direct; dead 120/200 bands; SystemEngine inflates spread; media ledger copies last Cycle's score by first name | grok · rb (checked) | grok §3 |
| A5 | Pool entries carry no `pop`; weight lookup misses ledger-name ≠ cultural-name rows | agy F1 · rb (checked `buildEveningFamous.js:90,193,216,241`) | review §F1 |
| A6 | `boardRise` is local, so rank must come from the loader; N=1 divides by zero | agy F2 · rb (checked `loadEventContentLedger.js:464,531-552`) | review §F2 |
| A7 | `Setback` catches mail-theft victims; court fines are `[Money]`; `BoundaryCompromised` is a lapse | agy F3 · rb (checked `chaosCarsConfig.js:264-265`, `judicialLifecycle.js:444,490`, `runConductEngine.js:262`) | review §F3 |
| A8 | Media ledger reads trend/spread/tier before the executor lands them | agy F4 · rb (checked `godWorldEngine2.js:950,971`) | review §F4 |
| A9 | Pending-create rows miss the scandal term | agy F5 · rb (checked `culturalLedger.js:289-295`) | review §F5 |
| A11 | ECL pool per kind on `eclUrnPick_`, unbanded; generator skip `scandal.`; `source:scandal` whitelisted; one hardcoded fallback per kind; hook carries the sentence | grok · rb (checked `generateCitizensEvents.js:4427-4429`, `loadEventContentLedger.js:47-69`, `runCivicRoleEngine.js:241-243`) | grok §2, §4 |
| A12 | One lookup order everywhere: the draw weight and the media log resolve a name as the registrar's sighting does (exact Name, then POPID target) | agy diff F1 · rb (checked `culturalLedger.js:547-561`) | diff review §F1 |
| A13 | min > max stops the fire; the two-sighting test pins final score and count | agy diff F3/F4 · rb | diff review §F3, §F4 |
| A10 | Neutral draws no extra rng; facts are stamped and written before Phase 7; the scandal tag folds the same Cycle in Phase 9; readers are unaffected; calibration at 0.004 ≈ 1/month (so 0.01 ≈ 2.5/month) | agy (clean checks) · rb (spot-checked pressureAbsCycle_ and the fold path) | review §1,4,5,6,9 |

### Needs proof

| # | Claim | Proof |
|---|---|---|
| P1 | The Phase-7 scandal line folds into composure the same Cycle (agy: Phase 9 reads `ctx.ledger.rows` in memory, `compressLifeHistory.js:503`) | bench fire (c) `Dial_Moves` row |

### New concepts

| # | Item | Status | Source |
|---|---|---|---|
| N1 | Status map / sighting buckets fail soft while the score fails closed | held: no reported failure; a throw there would also stop recognition lines | grok §4 |
| N2 | Sighting location weights (home 0.5, stadium 0.6/0.4) as World_Config | held: not ruled | grok §What to build |
| N3 | A TV/movie title credits a citizen only when a row names them | held: no row names a cast today | grok §Television |
| N4 | A named source sighting a row after the engine the same Cycle keeps the engine's 'SystemEngine' source on the derived pass (spread, FirstRefSource) | held: no caller registers a sighting with a named source today (`buildEveningFamous.js` is the only sighting caller) | agy diff §F2 |
| N5 | `scandalMaxPerCycle` was a cap on a world output (SIM DOCTRINE #1); uncapped 0.01 = C118 2.70/month, C119 2.45/month | ruled: "Drop the cap" (2026-12-09) — removed | agy diff §9 |
| N6 | 16–17-year-olds can carry a lapse or a Transgression (conduct engine age gate 16); fines skip under-18 | ruled: "Adults only (18+)" (2026-12-09) — built | rb 2026-12-09 snapshot count |

## Changelog

- 2026-12-09 (research-build) — Plan written at pickup from the grok review and two rounds of builder rulings; D1–D4, keys, calibration on C118/C119.
- 2026-12-09 (research-build) — Builder revised the scandal rate to "2-3 a month": scandalBaseChance 0.004 → 0.01 (≈0.6 a week on C118/C119).
- 2026-12-09 (research-build) — Builder approved the defaults table; scandal lines and an ECL pool home sent to grok-rb.
- 2026-12-09 (research-build) — agy plan review SHIP-WITH-FIXES folded: pop on every pool entry, board ranking from the loader + N≤1 guard, setback facts recorded by their writers (court fines and BoundaryCompromised in, mail-theft victims out), media ledger reads the flushed helpers, scandal term on pending creates.
- 2026-12-09 (research-build) — grok scandal-lines read folded: ECL home (pools, generator skip, whitelist, fallback), hook carries the sentence. 24 rewritten lines and the double-lead question to the builder.
- 2026-12-09 (research-build) — Builder: grok's 24 lines approved and to be loaded; both leads kept. Task 1 done; Task 2a (sheet load after PROD) added.
- 2026-12-09 (research-build) — Built on `e391` (`3abfdd559`, `2c7571160`): facts on `S.scandalFacts` via `noteScandalFact_` at five writers (not `S.hardLightPops`); retirees eligible; fame lookup `nightFameIndex_`; bench neutral keys must be planted. Advisor-checked; agy diff review next.
- 2026-12-09 (research-build) — agy diff review SHIP-WITH-FIXES: F1/F3/F4 folded on `e391`, F2 held (N4); the cap (N5) and minors (N6) to the builder. Full suite: no new failure from the change (5 worktree-only env failures, none load a changed file).
- 2026-12-09 (research-build) — Builder: "Drop the cap", "Adults only (18+)"; both built on `e391`. Next: sandbox proof after engine-sheet's engine.369 re-bench.
- 2026-12-10 (research-build) — No seat read CITIZEN_SCANDAL (found after PROD: hooks routed by desk rotation to seats whose builders read no hooks). Builder: "Celeste Tran" — Task 5b. G-EC58 ruled "Yes, new job" (row filed when the ROLLOUT gate clears).
- 2026-12-10 (research-build) — PROD stage 113 @248; 24 scandal lines on live ECL. Task 6 reads from C120.
- 2026-12-10 (research-build) — Task 4 sandbox proof PASS (RESULTS.md in the bench folder). Prediction corrected there: a hard light on a not-yet-famous name lowers UsageCount, not FameScore. Next: PROD, then Task 2a (loader `output/research-build/2026-12-10-e391-ecl/apply.js`, run on the bench in arm c).
