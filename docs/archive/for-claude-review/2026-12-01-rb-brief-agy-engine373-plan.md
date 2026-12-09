---
title: Brief — agy adversarial review of engine.373 build design (a bet is a life event)
created: 2026-12-01
type: brief
tags: [engine, review, active]
pointers:
  - "[[../plans/2026-12-01-a-bet-is-a-life-event]] — the plan under review"
---

# Brief for agy-rb: engine.373 plan review (read-only)

Read `docs/plans/2026-12-01-a-bet-is-a-life-event.md` §Build design D1–D6, then check each against the code. Do not edit code. Write findings to `output/antigravity/2026-12-01-review-engine373-plan.md`, each with file:line evidence, a severity (blocker / fix / note), and a concrete failure scenario. Verdict line at the top: SHIP / SHIP-WITH-FIXES / REWORK.

Code to read:
- `phase05-citizens/casinoLedgerEngine.js` — `casinoResolveUndocked_` (~:244), `casinoResolve_`, settle loop (~:760-900), placement (~:920-1050), `casinoLine_` (~:458)
- `phase02-world-state/loadEventContentLedger.js` — source whitelist, `loadUndockedFeed_` (~:338)
- `phase05-citizens/generateCitizensEvents.js` — `primaryFromTags` (~:1290), pool skip (~:4152)
- `phase05-citizens/runCivicRoleEngine.js` — `eclPoolLines_` / `eclUrnPick_` (~:235-295)
- `utilities/citizenDialMap.js` — header rule (engine.299), DIAL_MAP casino keys (~:130), CONTENT_RULES (~:296), `nudgesForEvent_`
- `lib/wakePerception.js` — `CASINO_PIN` (~:1122), owed casino wakes (~:1150-1170)
- `phase02-world-state/applySportsSeason.js` — `S.sportsSeasonByTeam` shape

Attack specifically:
1. D1 house line: is "last three read nights, floor + 0.5" exploitable or degenerate given live PointsDelta (many 0 / 5 / 10 nights, recent decimals 7–31)? Does a null PointsDelta on a settle Cycle void correctly given the feed only loads TargetCycle == cycle rows?
2. D2 off-season: what key/value does `S.sportsSeasonByTeam` hold for the A's in the off-season, and does it exist at Phase 5 casino time? Any path where a live in-season slip voids wrongly?
3. D3: list every VOID_GATE return and confirm each maps to one reason in D3. Any missed?
4. D5: does a hash pick from the wager id leave every `ctx.rng` draw identical with an empty ECL tab? Any other rng consumer the new code adds?
5. D4/D6: any other reader (tests, scripts, dashboard) that matches the old casino sentences and breaks? Does `Casino-Bet`/`Casino-Void` as `{}` trip the engine.299 offender scan (`scripts/deadBranchScan.js`)?
6. Anything the design changes in money, the house float, or Dial_Moves that the plan says is unchanged.
