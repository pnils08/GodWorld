---
title: ECL Is the Source With Weight Plan
created: 2026-12-10
updated: 2026-12-11
type: plan
tags: [engine, active]
sources:
  - phase02-world-state/loadEventContentLedger.js (loader, DSL, fail-closed rules)
  - phase05-citizens/generateCitizensEvents.js (pool injection, balancing, gates, draw)
  - phase07-evening-media/mediaFeedbackEngine.js (coded sports-week lines)
  - phase04-events/generationalEventsEngine.js, phase05-citizens/judicialLifecycle.js, utilities/careJusticeAccounting.js (care and custody states)
  - output/production_log_run_cycle_c119_gaps.md G-EC59, G-EC60
  - output/engine-sheet/2026-12-10-e390-u8/ (live ECL dump ecl-live.json, rate.js, keys2.js, lines.js)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.393"
  - "[[2026-12-09-unemployed-is-a-status]] — engine.390: the eight unemployed.<dial> pools (U17), the lifestate=unemployed term; ships as approved, not reshaped here"
  - "[[2026-12-09-work-lines-know-the-job]] — engine.380: R1 / R9, who may draw a coworker or workplace line"
---

# ECL Is the Source With Weight Plan

**Builder's words (2026-12-10):** "The ECL could be the source and needs weight". Asked which of three readings he meant, he picked all three:
(a) "Pools get a weight — Give each pool in the sheet's line library its own weight (a number on the sheet), so a pool like looking-for-work can be made to come up more or less often without splitting it into many pools."
(b) "Sports-week lines move to the sheet — Move the built-in sports-week lines ("discussed the game with coworkers", "wore team colors to work") into the sheet's library, where a line can say who it's for (working only), with a weight so they still come up."
(c) "Hospital/custody lines from the sheet — A citizen in hospital or custody draws from their own pool in the sheet's library (with weight), instead of ordinary walking-around or work lines."

**Goal:** a PoolKey on Event_Content_Ledger carries its own draw weight; the sports-week lines live on the tab with who-it's-for conditions; a citizen in care or custody draws from their own tab pools instead of the ordinary week — and with nothing set on the tab, every draw is unchanged.

**Rows:** engine.393 · **Owner:** engine-sheet

## Where it stands (read 2026-12-10, main @ b8d0d29ad; e390 worktree @ 63337451b)

**The tab and the loader**
- Live tab 1,316 rows: 1,277 `line`, 39 `fragment`, 180 PoolKeys, no other Kind; 9 columns A–I (`output/engine-sheet/2026-12-10-e390-u8/ecl-live.json`). Row weights in use: 0.35–1.6 and two at 60; none at 0.
- Header read by name (`loadEventContentLedger.js:271-282`); Weight blank → 1, non-numeric → 1 (`:315-317`). An unknown Kind is skipped and counted (`:299`), never drops another row. A Conditions term with an unknown field or enum value skips the row (`:203-248`, `:302-303`). `contentHash` folds only line and fragment rows (`:335`, `:343`, `:353`).
- Six Node scripts read the tab; two assume a fixed A:I shape — `scripts/repairContentLedgerCivicTags.js:50-53` throws on any header change, `scripts/draftContentRows.js:433,510-512` reads `A1:I` and appends 9 cells. `draftContentRows.js:156-170` and `scripts/occupationDialTags.js:217` act on `line`/`fragment` only; `scripts/contentTabReads.js:173-203` finds rows by Text + PoolKey; `scripts/deadBranchScan.js:281-284` reads Text of every Active row.

**How a pool's share is set today**
- Injection: every PoolKey's eligible rows enter the citizen's pool (`generateCitizensEvents.js:4425-4478`); prefixes `civicRole.` `lifeEvent.` `casino.` `scandal.` skipped (`:4427-4430`); `occupation.transit` held to one line's mass outside the balance (`:4471`, `transitCommuteMass_` `:116-125`). A row that drew 40× this Cycle stops entering later pools (`:4440`).
- Balance: `balanceContentLedgerPoolWeights_` (`:66-106`), called once per draw on the filtered pool (`:4712`), gives each eligible PoolKey `bucketMass = ledgerTotal / keys.length` (`:94`); a row's Weight sets its share inside its key and moves `ledgerTotal` for all keys. No PoolKey can be raised except by splitting it.
- Weight 0 does not mean off: the balance reads `Number(entry.weight || 1)` (`:73`, `:99`) and the draw `Number(e.weight || 1)` (`:1539`) — a 0 reads as 1.
- RNG: one stream for every citizen (`:794-800`). Any change to one citizen's pool moves every later citizen's draws.
- Measured by engine-sheet 2026-12-10 (kit `rate.js`, `keys2.js`; not re-run here): ECL = 51–55% of citizen life lines C117–C119; one PoolKey ≈ 3% of a citizen-week (`retirement.depth`); ~29–30 keys eligible per adult.
- engine.390 (U17, `docs/plans/2026-12-09-unemployed-is-a-status.md:58`): "About 1 week in 5" met by eight PoolKeys `unemployed.<dial>` (K 29 → 37 ≈ 6.5× one key), 18 lines approved word for word; `lifestate=unemployed` added to the DSL (e390 `loadEventContentLedger.js:89`) and `deriveLifeState_` (e390 `citizenContextBuilder.js:83-90`). The PROD loader skips those rows, so their live write follows the e390 push (kit `lines.js:22`).

**The sports-week lines (b) — they never reach a citizen**
- 13 coded lines in three lists, chosen by `cal.sportsSeason` inside `if (sportsBroadcast … 'Game')`: championship 5 (`mediaFeedbackEngine.js:560-567`, incl. "wore team colors to work for the big game"), playoffs 4 (`:568-574`, incl. "discussed playoff scenarios with coworkers"), any other phase 4 (`:575-581`, incl. "discussed the game with coworkers").
- They are filled only by `analyzeEntertainmentSignals_` (`:493`, step 2 of `runMediaFeedbackEngine_` `:162`), whose only caller is the Phase-8 wrapper (`phase08-v3-chicago/v3Integration.js:42-45`, run at `godWorldEngine2.js:904`). `ctx.mediaCalendarContext` is also set there (`mediaFeedbackEngine.js:127`).
- The one reader is `getMediaInfluencedEvent_` (`:1249`; sports branches `:1293-1301`, `:1337-1342`), called by the generator at Phase 5 (`generateCitizensEvents.js:4303-4310`, `godWorldEngine2.js:760`). At Phase 5 `S.mediaEffects` does not exist (`applySeasonWeights.js:310` says so; no Phase 1–5 writer by grep) and the reader falls back to `S.carriedMediaEffects` (`mediaFeedbackEngine.js:1252`), seeded with `sports: []` (`:1049`) and filled only by `generateMediaEventPools_` with an empty calendar (`:1053`), which has no sports branch (`:1057-1145`). `compactMediaEffects_` carries no pools (`finalizeCycleState.js:338-348`).
- The other entry point (`runCyclePhases_` `godWorldEngine2.js:2373`, dry-run and replay callers `:2236`, `:2346`, each building a fresh `ctx`) has the same order: Phase 5 `:2491`, Phase 8 `:2631`. No other engine caller of `generateCitizensEvents_` (grep of the five dirs: `scripts/testNeighborhoodLoop.js`, `scripts/coverageReport.js` only).
- So the sports pool is empty at every Phase-5 draw; G-EC60's "live on a playoff or championship week" does not hold. Moving them to the tab makes them appear for the first time. LifeHistory_Log window C118–C119: 0 of the coded media lines checked (six texts).
- The same dead-at-Phase-5 state holds for the celebrity, holiday, festival, Oakland-pride and arts lists (filled at Phase 8 or need the Phase-8 calendar). Out of scope (Open questions).
- Who may draw a work line is ruled: R1 (boss / coworker / shift / paycheck → employer class biz or untracked) and R9 (a workplace line → anyone who works, self-employed included) (`utilities/workLines.js:1-22`, `:70-86`). `lifestate=working` (any Occupation, not retired / student — `citizenContextBuilder.js:84-88`) is a wider set than `workLineFits_`: it includes the self-employed.
- Every live `sports.*` row's first tag is `source:sports` (ecl-live). That tag strips the line from GAME-clock players (`generateCitizensEvents.js:4567-4571`, engine.208 C5), weights it by the fandom dial (`:4618`) and counts as public activity in grief weighting (`:163-169`). The coded lines' sign is `dial:fandom:up` (`MEDIA_POOL_SIGN_` `:1448-1451`).
- This Cycle's phase is `S.sportsSeason` = deepest phase across the clubs (`applySportsSeason.js:101-102`, depths `:555-566`). No DSL term reads it: `asseason` is a flag (`generateCitizensEvents.js:500`), `nightclubphase` reads last night's snapshot (`loadEventContentLedger.js:177-192`). `clubplayed` (`:169`, `generateCitizensEvents.js:502`) is the Phase-5 stand-in for "a game was on".
- Words that reach `S.sportsSeason` from the feed: `canonicalSportsPhase_` (`applySportsSeason.js:568-578`) maps `world-series` / `finals` → `championship`, `postseason` → `post-season`, the round words (`wild-card`, `division-series`, `league-championship` …) → `playoffs` (`:534-548`). A World_Config override sets `S.sportsSeason` to its raw string, not canonicalized, and declares no games (`:30-42`).

**Care and custody (c)**
- The generator skips deceased / traded / pending only (`generateCitizensEvents.js:3693`). `deriveLifeState_` gives a care or custody row its ordinary life state (`citizenContextBuilder.js:60-99`; only a retiree-in-care is read as retired, `:81-84`); `isEventEligible_` lets work lines through on `working` (`:133`) and drops retirement lines for a retiree in care (`:139`, `statusNorm === "retired"`). The DSL has no status term (G-EC59).
- Statuses: hospital `hospitalized`, `critical` (bed states, `careJusticeAccounting.js:32`); also `serious-condition`, `injured`, `recovering` (open care, `:35`; same list `judicialLifecycle.js:319-322`); custody `detained` (`judicialLifecycle.js:685`, `chaosCarsEngine.js:808-813`). Writers: admission by health roll (`generationalEventsEngine.js:700-709`), heat wave (`:342-347`), chaos ambulance (`chaosCarsEngine.js:532-533`), game-night injury for GAME-clock players (`applyGameNightMoments.js:382`); arrest (`judicialLifecycle.js:681-686`; GAME clock never detained `:683`).
- Length: first Cycle no roll (`generationalEventsEngine.js:443`); per-Cycle odds `HEALTH_TRANSITIONS` (`:106-130`); forced resolution at hospitalized ≥5 (`:839`), critical ≥3 (`:864`), recovering ≥3 (`:888`), injured ≥5 (`:912`), serious-condition ≥5 (`:936`); states chain (hospitalized → recovering → Active, → critical → death or back). Live Hospital_Ledger stays 0–5 Cycles (`output/beats/Hospital_Ledger.jsonl`). Custody: decision 1 Cycle after arrest (`judicialLifecycle.js:90,99`), held 1 / 1–3 / 3–4 Cycles by gravity (`:27`), release restores PriorStatus (`:679`).
- Order in the Cycle: chaos (`godWorldEngine2.js:712`), generational (`:751`) and judicial (`:752`) run before the generator (`:760`) — the generator sees this Cycle's admissions and arrests.
- Live: snapshot 2026-12-06 Status Active 1045, Retired 39, injured 1; G-EC59 reads 1 `injured` at C119. Sweep of `scripts/` and `dashboard/`: no other Status value (`'Probation'` in `processAdvancementIntake.js:1902` is a job title, `'Custody'` in `lib/discordLookups.js:388` a census label); a dashboard may stamp one of the five health states on a player (`applyGameNightMoments.js:391`, `stampedByDashboard`).
- Two lines this generator writes outside the pool draw: the household shared moment, written to every present member of a household (filter drops only deceased / traded / pending / inactive, `generateCitizensEvents.js:3585-3649`), and mirrored shared moments (`:3429-3458`).
- Other people's lines reach an in-care citizen: `withIdx_.live` drops only deceased / traded / pending / inactive (`generateCitizensEvents.js:3200-3202`), so a care or custody citizen is a `$CONTACT` candidate, a bond-call partner (`:3403-3418`) and receives mirrored shared moments (`mirrorShared_` `:3429-3444`).
- Precedent for a narrowing gate: the UNDOCKED pilot gate (`:4541-4560`) keeps only show-tagged lines, narrow-only, and leaves the pool alone when none match. The draw takes 1–4 lines (`ATMOSPHERIC_MAX_EVENTS` `:876`, `:4669`) plus bond calls; within a Cycle a line never repeats (`cycleSeen`), and the last 5 texts are avoided while ≥6 fresh remain (`:4675-4699`, `MEM.maxRecent` `:896`).

**Config home**
- Dials are seeded by `ensure…Config_` (pattern `ensureEngine391Config_`, `phase01-config/engine94SheetContract.js:630-642`), called once in `runWorldCycleLocked_` (`godWorldEngine2.js:597-611`); readers throw on a missing key (ADR-0015; `utilities/utilityFunctions.js:85-99`). Precedent for a PoolKey setting on World_Config: `eclExclusivePools` (`generateCitizensEvents.js:4487`).

## Design

### (a) Pool weight

Files: `phase02-world-state/loadEventContentLedger.js`, `phase05-citizens/generateCitizensEvents.js`, `scripts/contentLedgerBalance.test.js`, `scripts/contentLedgerLoader.test.js`.

**Home — engineering result: a `pool` row on Event_Content_Ledger.** `Kind=pool`, `PoolKey=<key>`, `Weight=<number>`; other cells blank.

| | `Kind=pool` row on the tab (chosen) | World_Config key (`eclPoolWeights`, one string) |
|---|---|---|
| Where the builder sees it | beside the pool's lines, in the library he asked for | a cell on another tab, `key:w;key:w` |
| Schema | no new column; A:I scripts untouched | none |
| Sheet row before code push | PROD loader skips it and counts it (`:299`): no line dropped, `skipped` +1 | PROD ignores an unread key |
| Dial law | row Weight is already a content number on the tab; pool weight is the same kind of number | the law's own home; seeded by an ensure |
| Retune | edit a cell, next Cycle | edit a cell, next Cycle |

A column (`PoolWeight` on every row) is rejected: it repeats per row, can disagree inside one key, and breaks the A:I scripts.

**Loader** (`loadEventContentLedger.js`): `Kind=pool` accepted; Text may be blank; Weight must be a finite number > 0 (blank, 0, non-numeric: skip + count); a non-blank Conditions cell skips + counts (no conditional pool weights in this cut); two rows for the same PoolKey both skip + count (the key stays at 1). PoolKey exact, or a family `<prefix>.*` (syntax `^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*\.\*$`, else skip + count; e.g. `unemployed.*`); an exact row beats a family row; among families the longest prefix wins; two rows for the same exact key or the same family both skip + count — pool rows are buffered and folded into `poolWeights` and `contentHash` only after the duplicate check (agy RF2); a family that covers an owner prefix or `occupation.transit` (`occupation.*`, `civicRole.*`) skips + count (agy F6.4). Owner prefixes (`civicRole.` `lifeEvent.` `casino.` `scandal.`) and `occupation.transit` are refused (skip + count): their odds belong to their engines. Out: `S.contentLedger.poolWeights = { exact: {key: w}, family: [{prefix, w}] }`. `contentHash` folds pool rows only when one exists (no rows → hash unchanged).

**Generator**: at injection each pooled ECL entry carries `eclPoolWeight` (`:4472` region); a pool weight is a number > 0; 0, blank or non-numeric skips + counts (agy RF1, RF2: a zero inside the balance breaks four seams — `:85`, `:94`, `:1539`, `:4688` — and `Number('')` is 0). A pool is turned off as today, `Active=no` on its rows. In `balanceContentLedgerPoolWeights_`: if no key in the pool carries a weight ≠ 1, the code path is the current one, operation for operation (`ledgerTotal / keys.length`); otherwise `bucket_k = ledgerTotal × w_k / Σw` over the keys present. Meaning (engineering result): a weight is a share among library pools; the library's total against coded lines stays where it is. With K ≈ 30 eligible keys a pool at w=2 takes 2/31 of library mass (×1.94), w=3 takes 3/32 (×2.8); at ~3% a citizen-week per key that is ~6% and ~8–9%.
- The 40-draw row cap (`:4440`) ceilings a weighted-up pool with few rows, and citizens run in ledger order (`:3652`), so once a small heavy pool's rows cap out the later citizens draw none from it (agy F6.3; the cap is today's for every row). ~~Rule for drafting: a pool at w gets at least 10·w rows~~ — amended at Task 5 (2026-12-10): the cap needs rows ≥ draws/40; at ~3% a citizen-week per key, w=3 over ~650 fan-weighted adults is ~60 draws a championship week, so 2 rows hold the cap. The count is set by repeats across the city, not the cap: 12 a pool (kit header `output/engine-sheet/2026-12-10-e393/lines.js`). The bench reads draws per row for every weighted pool.
- A new eligible key at w moves every other key from 1/K to 1/(K + w); raising `unemployed.*` to w gives the eight 8w / (29 + 8w) for an out-of-work adult (agy F6.4).
- A new always-eligible PoolKey still moves K for everyone. Byte-identity holds for the code push with nothing on the tab, not for the sheet write.
- engine.390's eight pools: under a family row `unemployed.* w` each of the eight moves by w; folding them into one weighted pool is ruled U17 (engine.390) — no change here.

### (b) Sports-week lines to the tab

Files: `phase02-world-state/loadEventContentLedger.js` (`clubphase`), `phase05-citizens/generateCitizensEvents.js` (the scope; `MEDIA_POOL_SIGN_` keeps or drops its `Media-Sports` key `:1451`), `phase07-evening-media/mediaFeedbackEngine.js`, `scripts/occupationDialTags.test.js:90` (reads the tags out of `getMediaInfluencedEvent_`), the line kit.

- New DSL term `clubphase` (enum, the keys of `SPORTS_PHASE_DEPTH_` — the same list as `nightclubphase`), computed once a Cycle before the citizen loop (one `Logger.log` on an unknown phase, not one per citizen — agy F2.1) = `canonicalSportsPhase_(S.sportsSeason)` (`applySportsSeason.js:568-578`), so a raw override string reads canonical and an unknown one reads `off-season`. A playoff week reads `playoffs` or `post-season`, a title week `championship` (aliases `:534-548`). Rows then say what the coded `if` said: `clubplayed` plus `clubphase=championship`, `clubphase=playoffs|post-season`, or `clubphase!=championship|playoffs|post-season`.
- Three PoolKeys, at most one eligible a week: `sports.week.game`, `sports.week.playoffs`, `sports.week.championship`. Their pool weights carry the rate (Builder question 1). **The fan lean is not automatic:** `source:sports` multiplies a row's weight by the fandom dial (`:4617`) before `balanceContentLedgerPoolWeights_` (`:4712`), which shares each key's mass by row weight inside the key — a factor every row in the key carries cancels, so a fan and a non-fan draw the key alike (agy F6.1, read at the line; the live `sports.*` pools have the same flat odds today — G-EC61). A lean to fans needs a `fandom` term on the rows (a dial term is a soft share, `loadEventContentLedger.js` engine.349 Task 14) — part of Builder question 1. The Oaks or the A's play most weeks, so `sports.week.game` is one more eligible key for nearly every adult most weeks: K rises by 1 (~30 → 31) and every other pool, the eight `unemployed.*` included, loses ~3% of its share (U17's one in five reads ~one in 5.2).
- Who it is for (ruled, not asked): a coworker line `lifestate=working; employerclass=biz|untracked` (R1); a workplace line ("…to work") `lifestate=working; employerclass=biz|untracked|self` (R9). The rest have no work term. After engine.390 the titled blank-employer adults read `unemployed`, so `lifestate=working` no longer reaches them.
- First tag `source:sports` (engineering result): every live `sports.*` row carries it; it keeps the lines off GAME-clock players (ruled engine.208 C5) and keeps grief weighting as other sports lines; it does **not** lean them to fans (the balance cancels the dial — G-EC61); the lean, if ruled, is a `fandom` term on the rows (Builder question 1). Dial tag `dial:fandom:up` as `MEDIA_POOL_SIGN_` gave them. Text drafted for word-for-word approval (Task 5).
- The coded lists `mediaFeedbackEngine.js:560-581` and the two sports branches of `getMediaInfluencedEvent_` (`:1293-1301`, `:1337-1342`) are removed in the build. They are empty at every Phase-5 call, so no draw and no RNG roll changes. `coverageProfile.sportsHype` and `hopeFactor` (`:541-558`) stay — they feed Phase 8/9 and are not lines.

### (c) Care and custody pools

Files: `phase02-world-state/loadEventContentLedger.js` (`care`), `phase05-citizens/generateCitizensEvents.js` (scope, narrowing, `withIdx_`, the household moment), `phase01-config/engine94SheetContract.js` + `phase01-config/godWorldEngine2.js` (`ensureEngine393Config_`), a new suite, the line kit.

- New DSL term `care` (enum `none` plus the groups Builder question 2 rules — under (B) exactly `hospital` (hospitalized, critical), `mending` (injured, serious-condition, recovering), `custody` (detained); under (A) `hospital`, `custody`; under (C) `care`), from Status via `careGroupOf_`; never blank, so `care!=…` evaluates (`generateCitizensEvents.js:1735` fails a blank).
- World_Config `careLinePoolsOn` (0/1), seeded 0 by `ensureEngine393Config_` beside `ensureEngine391Config_` (`godWorldEngine2.js:611`); a value outside 0/1 or a blank cell stops the open; a dry-run read failure leaves the rule off and logs. At 0 the `care` scope reads `none` for everyone and nothing below runs: the code push is byte-identical, and care rows written to the tab draw for nobody until the switch.
- At 1, for a citizen whose `care` ≠ `none`: after the life-state gate (`:4513-4520`), before the pilot gate (`:4541`), the pool narrows to entries whose PoolKey starts `care.`. If none fit, per Builder question 3 (recommended: no line from this generator that week, counted in `S.engine393.careEmpty`). The pilot gate then finds no show tag and leaves the care pool alone (`:4555-4559`).
- Per Builder question 4 (recommended): a care / custody citizen leaves `withIdx_.live` (`:3201`) while the switch is on — no `$CONTACT`, no bond call, no mirrored moment. This changes other citizens' candidates, so it rides the switch.
- Pools `care.<group>` (optionally `care.<group>.<dial>` as the down / unemployed pattern); pool weights from (a) set the mix between them. The reserved grief response (`:4658-4661`) follows Builder question 3.
- The two writes outside the pool draw: per Builder question 3, the household shared moment (`:3585-3649`) skips a care / custody member when the switch is on (recommended with Q3 (A)), and mirrored moments stop with the `withIdx_` exclusion (Q4).
- **Scope follows Builder question 3, asked about the whole week.** agy F4.1 (`output/antigravity/2026-12-11-review-e393-plan.md` §4, samples read at the line: `generateGenericCitizenMicroEvent.js:522-525` skips only deceased / inactive / traded / pending; `runCareerEngine.js:1477-1479` lets injured / serious-condition / recovering through to workplace texture and overwork) lists 19 writers beyond the generator's pool that write to a care or custody row today — micro-events (generic, game-mode), civic- and media-mode events, neighborhood, household, education, relationship, conduct, career texture and overwork, maneuver, migration pressure, game-night staff / fans, bond shifts and faith drift, home lines, casino settlement. Under (A) each skips through one shared pure predicate `careGroupOf_(status, S.careRule)` (new, `utilities/`): `S.careRule` = { on, groups } is read once a Cycle from World_Config (`careLinePoolsOn` fail-loud, the Q2 groups) by the Phase-2 loader; a writer reads only `S.careRule`, and an unset `S.careRule` (a unit harness that never ran Phase 2) reads off — so the ~45 writer suites need no new config (agy RF6) and the groups the predicate skips are exactly the ruled Q2 groups, the same set `care` reads (agy RF4). `applyGameNightMoments_` guards only its staff / fan sections (`:609`), never the named player's injury lines; under (B) / (C) the table's per-writer column applies. Already skipping all six: civic role, scandal, as-universe, career dismissal / hire, wealth main loop, evening famous.
- Every `care.*` row carries a positive `care=<group>` condition — never `care!=…` or blank: at switch 0 `care` reads `none` for everyone, so a `care!=hospital` row would reach the whole city (agy F5.2).

### Order

1. Build on a base that includes e390 (both touch the `lifestate` enum, `deriveLifeState_` and `workLines.js`): worktree `/root/GodWorld-e393`, branch `e393`, cut from main after engine.390 merges.
2. Bench after engine.390 is on PROD (one unproven change across both terminals).
3. PROD push: code only — no pool rows, no `clubphase` / `care` rows, `careLinePoolsOn` 0. Rows written before this push would be skipped by the PROD loader (unknown Kind `:299`, unknown term `:302-303`) and would move engine.390's R8 skip count.
4. Live sheet, each by a kit script (dry run → apply → read back, `skipped` unchanged): sports-week rows → care rows → pool-weight rows with the builder's values → `careLinePoolsOn` 1 last, so no live Cycle draws a care pool at the default weight (agy F5.2).

## Builder questions

Four calls are his (asked with this plan, plain words):

1. **How often, and for whom, by the kind of week** (was Q4): (i) a week an Oakland club played, (ii) a playoff week, (iii) a championship week. Options: same for all three / rising with the stakes. **Recommend rising: about 1 week in 33 for a fan in a game week, 1 in 17 in a playoff week, 1 in 11 in a championship week** (pool weights 1 / 2 / 3). Fans: (i) everyone alike; (ii) fans more — each line carries a fan condition that fades in from a fan score of about 40 and is whole by 60, so the least interested draw none; (iii) only the work-talk lines for everyone, the rest fans-leaning. **Recommend (ii).** (Today's sports lines do not lean at all — the balance cancels the fan dial, G-EC61.)
2. **Who counts as in care** (was Q6): in a hospital bed (hospitalized, critical); under care but not in a bed (injured, serious condition, recovering); in custody (detained). (A) bed and custody only; (B) all three groups, each its own pool; (C) one shared pool. **Recommend (B).** Players hurt in a game follow the same rule.
3. **Any ordinary lines in care or custody** (was Q7) — across the whole week, every engine that writes a citizen's line (the generator's pool, the household moment, and the writers P3 lists), not the generator alone: (A) only their own pool — nothing if none fits; (B) their pool plus home, family, faith and inner-life lines; (C) the ordinary week minus going out and work. **Recommend (A)** — the admission or arrest is on their record that week. Cost told plainly: (A) touches about 20 writers through one shared check; (B) and (C) touch the same writers, each keeping some lines. Under every option: money and ties still move (a bet settles, rent pressure, a bond's shift) and their fact lines still write — only the week's moments stop; an UNDOCKED pilot in care does not fly that week (recommended) — or flies; a child in care keeps the youth week this cut (the generator never draws for a minor). Consequence: an out-of-work citizen in hospital stops drawing looking-for-work lines while there.
4. **Others' lines naming them** (was Q8): can a friend's or family member's line name someone in care or custody as company? Under Q3 (A) the copy onto their own record stops either way; this asks only whether the friend's line may name them. (A) no while in care, visiting lines drafted later for the care pools; (B) yes, as now. **Recommend (A).**

**Ruled 2026-12-11 (builder, AskUserQuestion, all four as recommended):**

| # | Asked | His answer | Read as |
|---|---|---|---|
| W1 | Q1 sports week: how often, for whom | "Rising, fans more (Recommended)" | pool weights `sports.week.game` 1, `.playoffs` 2, `.championship` 3; each row a soft `fandom>=50` term (none at 40, whole at 60); coworker / workplace rows by R1 / R9 |
| W2 | Q2 who counts as in care | "Three groups (Recommended)" | `care` = `hospital` (hospitalized, critical), `mending` (injured, serious-condition, recovering), `custody` (detained); GAME-clock players by the same rule |
| W3 | Q3 ordinary moments in care | "Only their own lines (Recommended)" | (A) across every writer in (c) through `careGroupOf_`; money and ties still move with their fact lines; an UNDOCKED pilot in care does not fly; minors keep the youth week this cut |
| W4 | Q4 others' lines naming them | "No, not while in care (Recommended)" | out of `withIdx_.live` while the switch is on; visiting lines drafted later for the care pools |

Settled without asking (engineering result or already ruled), told to him as facts:
- Pool weights at ship: none (was Q1) — nothing set draws as today (Acceptance 1); the first weights are the sports-week and care pools after his calls.
- The eight looking-for-work pools stay (was Q2) — ruled U17 (engine.390).
- The sports-week lines go to the tab (was Q3) — his pick (b). Told as a fact: they have never appeared, so this adds lines; it fixes no leak.
- The words, and how many (was Q5, Q9) — at drafting (Task 5): the 13 as the base plus new ones, about 10 a care pool, every line put to him word for word; lines a week stay 1–4.

**(b) needs the push before any sports-week row** (agy F5.1, retracting this plan's earlier "game week needs no code"): the game-week rows say `clubphase!=championship|playoffs|post-season` so only one sports-week pool is open a week, and PROD does not know `clubphase`; written without it they would need a second edit, and before engine.390 ships `lifestate=working` still reaches the titled blank-employer adults.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Reads for this plan (this file, §Where it stands) | es | done (this file) |
| 2 | Builder rulings 1–4 | builder | done 2026-12-11 — W1–W4 (§Builder questions) |
| 3 | Build on `e393` (worktree, cut after engine.390 merges): loader `Kind=pool`, `clubphase`, `care`; generator pool weights, care narrowing, `withIdx_` exclusion behind `careLinePoolsOn`; `careGroupOf_` + `S.careRule` (read once a Cycle in Phase 2) and the writers Builder question 3 rules; `ensureEngine393Config_`; the 8 generator harnesses given `careLinePoolsOn` and `canonicalSportsPhase_` (agy F2.1/F2.2: `contentLedgerCompose`, `griefPeriod`, `codedPoolDownSide`, `unlivedEcho`, `citizensEventsFame.t3`, `engine299Graded`, `gameNightFans`, `testNeighborhoodLoop`, `coverageReport`); `scripts/draftContentRows.js:368` `loaderAccepts` and `repairContentLedgerCivicTags.js` accept `Kind=pool`; `deadBranchScan.js:289` exempts `care.*` (agy F1.2); coded sports lists and branches removed; truth docs in the same commit (loader header, `docs/SPREADSHEET.md:48`, `docs/engine/ENGINE_COUPLING_MAP.md`, stub map) | es | built 2026-12-10 on `e393` (worktree `/root/GodWorld-e393`, cut from e390 `a069eb638` on the builder's go 'You can start that now'): Cut A `997aca819`, Cut B `03f8ca96c`, scripts + docs `ec364e68c` `7b6d9b044`. The 8 harnesses needed no config (careGroupOf_ / canonicalSportsPhase_ read off when absent). `draftContentRows` 59/59 and `repairContentLedgerCivicTags` 14/14 on e390 and e393 (builder's spend unlock 2026-12-10); a direct `loaderAccepts` call on a pool row is blocked by the run-cycle chain guard (C119 chain open) — its condition is the loader's `poolWeightCount === 1` with 0 skipped, proven in engine393LineLibrary |
| 4 | Offline proof: **build** a Node A/B harness (none exists — agy F1.3: every generator suite loads one file on 3–40 synthetic rows) and a fixture (ledger snapshot + `ecl-live.json`), loading the full Apps Script surface the generator reads; it runs `generateCitizensEvents_` from main and from `e393` on one fixture (live ledger snapshot + live ECL dump, one seed) — LifeHistory output and RNG call count identical with nothing set; unit tests for the balance math, weight 0 / blank rejected, family rows, malformed / duplicate pool rows, `clubphase`, `care`, the narrowing and its empty case; suites on the e393 tip | es | done 2026-12-10: `scripts/engine393LineLibrary.test.js` 37/37 (`8afa5023b`); A/B harness `output/engine-sheet/2026-12-10-e393/ab.js` — e390 vs e393 whole generator on the live snapshot (1,085 citizens) + live ECL dump, real dials: seeds 393 / 7 / 2041 IDENTICAL (every cell, RNG calls 12127 / 11970 / 12024, 1814 / 1755 / 1768 new lines); `--care` (switch on, the 72 rows on the fixture, three plants): the 4 in care drew only their own group's lines, RNG count unchanged, 0 lines naming them; the live tab loads to the PROD loader's count, skip and hash; 39 writer suites same exits as e390 |
| 5 | Line drafts for word-for-word approval (engine.390 U8 pattern): sports-week (13 base) and care pools (≥10 each), kit `output/engine-sheet/<date>-e393/lines.js` validating through the e393 loader; agy line review | es | drafted 2026-12-10: 72 rows (12 a pool), kit `output/engine-sheet/2026-12-10-e393/lines.js` PASS through the e390 loader with `clubphase` / `care` off (no loader has them; re-run through e393 at Task 3); done 2026-12-10 — builder approved all 72 word for word ("Approve as drafted"); #25 "Fan version (Recommended)": 'kept the championship coverage on in every room'. agy HOLD folded, re-review SHIP |
| 6 | Codex diff review (multi-file engine code); findings checked at the code | es / codex | done 2026-12-10 by agy (no codex window): HOLD → folded → re-review HOLD → fixed in place (`dc2c38b80` and the commit after) |
| 7 | Bench on live-synced SANDBOX after engine.390 PROD; predictions written before the fire (Acceptance 3–5); rows planted after the sync | es | done 2026-12-14 — PASS (`output/engine-sheet/2026-12-14-e393-bench/RESULTS.md`) |
| 8 | PROD push, code only, switch 0; DEPLOY_HISTORY §PROD | es | done — LIVE PROD stage 152 @287 (13:11) |
| 9 | Live sheet write in §Order step 4, each read back | es | done — his go 12-14 (no forced housing-distress lines: none are). Rows 1636–1710 (72 lines + pool weights 1/2/3) read back 75/75, skipped 1→1; careLinePoolsOn 1 at World_Config row 413 ('Care lines switch approved'), read back exact |
| 10 | First live read C<N> after the write | es | not started |

## Acceptance

1. Nothing set (no pool rows, no `clubphase` / `care` rows, `careLinePoolsOn` 0): the Task 4 A/B harness gives identical LifeHistory output and RNG call count; loader `skipped` and `contentHash` equal the PROD loader's on the live dump — proven offline (a second bench fire of a Cycle is not a controlled repeat, `docs/reference/DEPLOY.md:281`).
2. Pool rows: `bucket_k = ledgerTotal × w_k / Σw`; library total against coded lines unchanged; weight 0 / blank rejected; malformed, conditioned, duplicate and owner-prefix pool rows skipped and counted — unit tests.
3. Sports-week: lines only in a week with `clubplayed` and the matching `clubphase`; coworker rows only on `lifestate=working` with employer class biz / untracked; 0 to GAME-clock citizens — bench fire on the seeded game week (bench feed = an even week in each club's last live phase, `DEPLOY.md:224`; if that phase is playoffs / championship the game-week pool reads 0 and the prediction says so — agy RF3) shows `sports.week.game` draws inside a band written before the fire; playoff / championship pinned offline.
4. Care (switch 1): 0 lines from any writer the Q3 ruling closes (the generator's pool, household and mirrored moments, and each writer in (c)), joined across every LifeHistory_Log tag, for any citizen whose Status is in the ruled groups; `care.*` lines only on those citizens; 0 `$CONTACT` / mirrored lines naming them (per Q8) — bench readback joined to Status, plus the offline suite (live carries ~1 in-care row).
5. First live fire after the write: checks 3–4 on LifeHistory_Log; weighted pools' per-row draws under the 40 cap.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Plan draft reads (this file) | es | §Where it stands | read-only |
| Plan review | agy | [[../../output/antigravity/2026-12-11-review-e393-plan]] · brief `docs/archive/for-claude-review/2026-12-11-es-brief-agy-e393-plan.md` | HOLD — checked at the line (F6.1 `:4617` vs `:4712`; F4.1 two writers; F1.2 `draftContentRows.js:368`) and folded: weight 0 keeps the library total, family rules, the cap, the fan lean (G-EC61), (b) needs the push, the whole-week writer list into Q3, the harnesses and scripts, the A/B harness built, switch last. Re-review next |
| Re-review of the fold | agy | [[../../output/antigravity/2026-12-11-rereview-e393-plan]] | HOLD — seven fold breaks, fixed in place (no third round): pool weight > 0 only (RF1), blank weight and duplicate-row hash order (RF2), the stale fan-lean sentence and Q1's fan options (RF3), the predicate reads the ruled Q2 groups from one per-Cycle `S.careRule` (RF4, RF6), minors left to the youth engine and said so (RF5), Q3 carries the pilot, minors, and money/tie facts; Q4 decoupled (RF7). The four calls go to the builder |
| Line review (Task 5) | agy | [[../../output/antigravity/2026-12-10-review-e393-lines]] · brief `docs/archive/for-claude-review/2026-12-10-es-brief-agy-e393-lines.md` | HOLD — checked at the line and folded: F1.1–F1.3 hospital lines rewritten true for a critical patient (#37, #41, #43, #45–#48); F1.4 mending routine lines not rehab exercises (#51, #52); F1.5 custody pacing not push-ups (#65); F1.6 'home' → 'family' (#39, #40, #63, #64; family exists off the ledger, the ledger is the tracked share); F1.7 mild-fan lines (#24, #31, #33, #35); F2.1–F2.3 repeats (#12, #15, #28, #56, #64, #71); F4.1 kit now binds `nudgesForEvent_` / `gradedTag_` (still PASS). **Rejected F5.1** (recent-text guard collapses week 2): rests on `S.citizenEventMemory` carrying across Cycles; it is seeded fresh each run (`generateCitizensEvents.js:893-899`, no other file touches it — P2), so within a week a 12-row pool keeps ≥ 9 unseen at the 4th draw (`:4688`), and `cycleSeen` is hard either way. F5.2 (mass admissions > 160 in one group hit the cap): noted, no change; the bench reads per-row draws. Rate: agy puts a championship week at ~40–55 draws (participation 0.735) — 12 rows hold. Re-review next |
| Re-review of the line fold | agy | [[../../output/antigravity/2026-12-10-rereview-e393-lines]] | SHIP — the 23 rewrites pass; F5.1 rejection accepted (only the generator touches `S.citizenEventMemory`); kit fix verified. Lines to the builder word for word |
| Diff review (Task 6) | agy | [[../../output/antigravity/2026-12-10-review-e393-diff]] · brief `docs/archive/for-claude-review/2026-12-10-es-brief-agy-e393-diff.md` | HOLD — all six checked at the line and folded on `e393`: F1 a bad `careLinePoolsOn` now stops the open (`ensureEngine393Config_` throws on invalid, as 209/290); `loadCareRule_` trims; a dry-run throw leaves the rule off and logs (P7 answered: off, not a throw that stops the run). F2 the bond formation pool leaves out a citizen in care. F3 maneuver keeps posture + memory for the money/home rolls; only the line waits. F4 `ab.js` now loads `citizenContextBuilder.js` and `mediaFeedbackEngine.js` in both arms — three seeds IDENTICAL again (RNG 13334 / 13025 / 12687). F5 a blank / 0 pool weight stays as written through the repair script and `loaderAccepts`. F6 docs trued. The `draftContentRows` suite waits on the C119 chain (run-cycle guard). Re-review next |
| Re-review of the diff fold | agy | [[../../output/antigravity/2026-12-10-rereview-e393-diff]] | HOLD — F2, F4, F5 closed; two fold breaks fixed in place (cap reached, no third round): F3 maneuver in care now writes no DialState memory as well as no line, so the line comes the first week out; F1 the `plan.invalid` check was dead (inspectEngine94Config_ throws itself) and a cell of spaces read as 0 — `ensureEngine393Config_` now checks its own cell (shared reader untouched). Left as recorded: `ab.js` carries no `carriedMediaEffects` (the reader returns early in both arms; identity holds at the code, agy-verified) |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | The coded sports-week lines are empty at every Phase-5 draw; G-EC60's "live on a playoff week" does not hold | es (code read) | `mediaFeedbackEngine.js:162,1049,1053,1252`; `v3Integration.js:42-45`; `godWorldEngine2.js:760,904` and `:2491,2631` |
| A2 | Weight 0 reads as 1 today; a zero pool weight must drop rows, not set mass | es (code read) | `generateCitizensEvents.js:70,1539` |
| A3 | Byte-identity is provable offline, not by two bench fires | es | `docs/reference/DEPLOY.md:281` |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | The coded sports lines have never drawn in any Cycle (current code proven by es and agy; history pre-engine.220 unscanned) | es | full LifeHistory_Log scan for the 13 texts (only C118–C119 checked) | `output/beats/LifeHistory_Log.jsonl` |
| P2 | (answered 2026-12-10, es: `S.citizenEventMemory` is seeded fresh in the generator each run, `generateCitizensEvents.js:893-899`, and no Phase 1–10 writer persists it — grep of `phase10*`, `phase01*`, `utilities/`, `lib/`: 0) The last-5 memory does not carry across Cycles, so a care pool repeats week to week: a 5-week stay at up to 4 lines a week draws up to ~20 from 12 rows; within one week never a repeat (`cycleSeen`) | es | — | `generateCitizensEvents.js:893-925` |
| P3 | (answered by agy F4.1, two writers read at the line by es; the rest settled at the cut that touches each) The relationship engine, night draws, civic-role engine and household / bond / game-night fan engines write ordinary lines for in-care citizens | es | read each engine's citizen filter (care-status grep: 0 hits in `runRelationshipEngine.js`, `buildEveningFamous.js`, `buildNightLife.js`, `runCivicRoleEngine.js`) | grep 2026-12-10 |
| P4 | The ECL Node scripts and the engine.390 kit tolerate a `Kind=pool` row with blank Text | es | run each against a dump with one pool row | §Where it stands, tab bullet |
| P5 | 51–55% ECL share, ~3% per key, ~29–30 keys per adult | es (kit) | re-run `rate.js` / `keys2.js` on the bench before the fire | `output/engine-sheet/2026-12-10-e390-u8/` |
| P6 | In-care / detained citizens per Cycle on live C110–C119 | es | read Hospital_Ledger and Judicial_Ledger whole | — |
| P7 | The dry-run / replay path (`runCyclePhases_`, callers `godWorldEngine2.js:2236`, `:2346`) runs no ensure; it reads keys a prior `runWorldCycle` seeded, so a dry run before the first fire on a sheet would throw on `careLinePoolsOn` (fail-loud, as every ensure-seeded key) | es | run a dry run on the bench after the push | `godWorldEngine2.js:2373` |
| P8 | (answered: none exists — agy F1.3; Task 4 builds it) A Node harness can run the whole generator twice (main file, e393 file) on a live-sized fixture with one seed — Acceptance 1 rests on it | es | open the whole-generator suites (`scripts/contentLedgerCompose.test.js`, `griefPeriod.test.js`, `testNeighborhoodLoop.js`) and size one fixture | grep 2026-12-10 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Family pool rows (`unemployed.*`) | es | one weight for a pool family without folding it | adopted into Task 3 |
| N2 | Visiting lines in the care pools (a named visitor) | es | care weeks with the people who visit | held for builder (Q4) |
| N3 | Conditional pool weights (a weight with Conditions) | es | a pool louder for some citizens | parked (first need) |

## Open questions

- May the bench plant a care or custody Status, or a playoff feed row, on the sandbox to exercise (b)/(c) in a fire — or do offline suites carry those? — blocks Task 7; for the builder.
- (folded into Q3) An UNDOCKED pilot in hospital the same Cycle.
- (folded into Q3) Minors: the generator skips every minor before the pool (`generateCitizensEvents.js:3726-3727`), so a care pool cannot reach one; this cut leaves the youth engine's week for a minor in care unchanged and `careGroupOf_` is not applied in `runYouthEngine_` (agy RF5).
- The celebrity, holiday, festival, Oakland-pride and arts media lists are empty at Phase 5 for the same reason as (b) — new gap row; not this job.
- G-EC60 text ("live on a playoff week") needs a correction in the C119 gap log at session end — not edited by this plan.

## Changelog

- 2026-12-14 (engine-sheet, late) — Builder: "Care lines switch approved". careLinePoolsOn 1 written to live World_Config row 413 (`output/engine-sheet/2026-12-14-e393-live/switch-live.js`), read back exact; the contract finds it present at C121 and seeds nothing. Task 9 done; Task 10 = the C121 read.

- 2026-12-14 (engine-sheet, 20:41) — His go on the live write ('As long as none of this is forced housing distress lines'); every one of the 72 read: game-week and hospital / mending / custody lines, no rent, money, housing or move words. Care-pool weights: none written — a citizen in care draws only their own group's pool, and inside it each dial pool sits level (the default); no ruling needed. Live rows 1636–1710 written by `output/engine-sheet/2026-12-14-e393-live/lines-live.js` (main's loader = PROD 155), read back 75/75, skipped 1 → 1. The switch (`switch-live.js`) was refused by the session's permission check — not routed around; without it C121 seeds careLinePoolsOn 0 and no care row draws.

- 2026-12-14 (engine-sheet, S861) — main (stage 151) merged into `e393` (`57c9fbb4c`); owner prefixes kept in step (`bddfffeac`). Bench PASS: switch off equal to PROD; switch on 25 sports-week draws, care lines only to those in care. **LIVE: PROD stage 152 @287**, switch 0. Task 9 open: the 72 rows are approved, the sports weights ruled (W1); no care-pool weight is ruled; the line kit needs the grid step (the live tab's grid may be full).
- 2026-12-10 (engine-sheet, S832) — agy diff re-review HOLD: two fold breaks (maneuver memory in care, the blank switch cell) fixed in place; review cap reached. Task 6 done. Next: Task 7 bench after the unemployed-status job is on PROD.
- 2026-12-10 (engine-sheet, S832) — agy diff review HOLD (F1–F6) checked at the line and folded on `e393`; A/B identical with the life-state gate and media reader loaded. agy re-review next.
- 2026-12-10 (engine-sheet, S832) — Tasks 3 and 4 done on `e393` (cut from e390 on the builder's go). Byte-identical to e390 with nothing set (A/B, three seeds); care switch proven offline. Next: agy diff review (Task 6; no codex window this session), then the bench after the unemployed-status job is on PROD.
- 2026-12-10 (engine-sheet, S832) — Task 5 done: builder approved the 72 lines as drafted, #25 the fan version. Next: Task 3 build on `e393`, cut after engine.390 merges.
- 2026-12-10 (engine-sheet, S832) — Task 5 drafted: 36 sports-week rows (12 a pool, club-neutral, no result, soft fandom>=50, R1/R9 on work rows) and 36 care rows (12 a group, up/down pairs, no cause / outcome / visitor / place); 10·w row rule amended from the cap arithmetic; agy line review out.
- 2026-12-11 (engine-sheet, S830, overnight) — W1–W4 ruled, all as recommended. Next: Task 3 build on `e393`, cut after engine.390 merges to main.
- 2026-12-11 (engine-sheet, S830, overnight) — agy re-review HOLD fixed in place (weight > 0, S.careRule, minors, Q1/Q3/Q4 wording); the four calls to the builder next.
- 2026-12-11 (engine-sheet, S830, overnight) — agy HOLD folded (see Reviews reconciled); Q3 now carries the ~20-writer cost; Q1 the fan lean.
- 2026-12-11 (engine-sheet, S830) — Read in full by es; three claims checked at the line (sports lists, weight 0, ensure site). Questions cut to his four (weights at ship, the eight pools, (b) go, words and count settled); (b)'s game-week pool needs no code; Q3 covers every writer. agy review next.
- 2026-12-10 (engine-sheet) — Created: three parts designed from reads; the coded sports lines found never to reach a citizen; Q1–Q9 drafted.
