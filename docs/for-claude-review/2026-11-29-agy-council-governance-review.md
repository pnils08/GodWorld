---
title: agy review — Council, Districts, City Hall & Autonomous Governance Loop
created: 2026-11-29
updated: 2026-11-29
type: review
tags: [review, civic, engine]
sources:
  - builder request 2026-11-29 — deep review of council, districts, city hall, Initiative_Tracker, and civic crons + suggestions for autonomous data-driven governance
  - phase05-citizens/civicInitiativeEngine.js (v1.9)
  - phase02-world-state/applyInitiativeImplementationEffects.js
  - phase05-citizens/updateCivicApprovalRatings.js (v1.5/v1.8)
  - phase05-citizens/runCivicRoleEngine.js
  - phase05-citizens/runNeighborhoodEngine.js
  - lib/districtMap.js, lib/initiativePhaseContract.js
  - scripts/cron-civic-run.js, scripts/applyTrackerUpdates.js, scripts/civicBrief.js, scripts/civic47Ballots.js, scripts/buildCivicOfficeSlice.js, scripts/dumpBeatTabs.js
  - live C117 dumps: output/beats/{City_Treasury,Initiative_Tracker,Neighborhood_Map,Neighborhood_Demographics,Crime_Metrics,Reflection_Intake}.jsonl, output/cron-civic/{week_state,close,gate,city-hall-ledger}_c117.json, output/production_log_c117.md
  - docs/plans/2026-11-27-initiatives-propose-vote-pass-fail.md (civic.51)
  - docs/plans/2026-10-31-civic-autonomy.md (civic.47)
  - docs/plans/2026-11-14-city-workers-answer-the-seats.md (civic.49)
  - output/agent_engine-wiring_2026-11-29T07-05-09.md (Haiku wiring card)
pointers:
  - "[[../plans/2026-11-27-initiatives-propose-vote-pass-fail]] — civic.51 (active 3-stage pivot)"
  - "[[../plans/2026-10-31-civic-autonomy]] — civic.47 (needs-info)"
  - "[[../plans/2026-11-14-city-workers-answer-the-seats]] — civic.49 (needs-info)"
  - "[[../engine/ROLLOUT_PLAN]] — civic.47, civic.49, civic.51"
---

# agy review — Council, Districts, City Hall & Autonomous Governance Loop

**Target:** End-to-end civic governance loop — `phase05-citizens/civicInitiativeEngine.js`, `phase02-world-state/applyInitiativeImplementationEffects.js`, `phase05-citizens/updateCivicApprovalRatings.js`, `scripts/cron-civic-run.js`, `scripts/applyTrackerUpdates.js`, `scripts/civicBrief.js`, `scripts/civic47Ballots.js`, `scripts/buildCivicOfficeSlice.js`, and live C117 civic outputs.

**Result:** HOLD (structural loop breaks prevent Council from governing autonomously; concrete 3-phase design below aligns `civic.51`, `civic.47`, and `civic.49` into one executable loop).

---

## Executive Diagnosis

GodWorld currently runs **two disconnected brains** pretending to be one City Hall:
1. **Node LLM Crons (`scripts/cron-civic-run.js`)** wake 9 individual Council seats (`COUNCIL-D1`–`D9`, covering 22 neighborhoods in `lib/districtMap.js:23-47`) + Mayor (`MAYOR-01`) on Mon–Thu (`--stage=datawake`, 3 seats/day LRU + 4 city workers) and Sunday (`--stage=chain --apply` + hourly `--stage=tick --apply`).
2. **Apps Script Engine (`phase05-citizens/civicInitiativeEngine.js`, `updateCivicApprovalRatings.js`)** resolves all votes, vetoes, budgets, neighborhood effects, and approval changes **independently of what the LLM councilors decided**.

Within a Cycle (once a Cycle fire writes `world_summary_c{N}.md`, `engine_audit_c{N}.json`, and `output/beats/meta.json`), the cron chain already executes and writes back to `Initiative_Tracker`, `World_Config`, and `Reflection_Intake` without human intervention. However, **the governing loop itself is severed** at five load-bearing seams: voting, cross-district visibility/deliberation, treasury awareness, playable effect levers, and accountability.

---

## Findings (Verified in Code & Live C117 Dumps)

1. **Councilors and Mayor cannot cast binding votes (severed vote authority) — HIGH**
   - `scripts/cron-civic-run.js:2948`: `MOVE_TYPES = ['propose', 'work', 'answer', 'canvass', 'call-vote', 'renew', 'patrol']` — no `vote` move exists.
   - `scripts/civic47Ballots.js:7-88` (`extractSeatBallots`, `collectBallots`, `previewTally`, `extractMayorDecision`) and `scripts/cityHallLedger.js` (`setVote`) are completely unwired (imported only by `*.test.js`).
   - `scripts/applyTrackerUpdates.js:149-164`: `MayoralAction` is absent from `WRITEBACK_FIELDS`.
   - Live C117 (`output/cron-civic/city-hall-ledger_c117.json:132,137-222`): `"votes": []` and all 14 gavel dispositions have `mayoralAction: "none"`.
   - `phase05-citizens/civicInitiativeEngine.js:439-535,1136-1453`: `resolveCouncilVote_` resolves votes via faction lock (`LeadFaction` = all YES, `OppositionFaction` = all NO) + `ctx.rng` rolls for swing/IND seats. `getCouncilState_` (`:821-828`) never reads `District` or `Approval` from `Civic_Office_Ledger`.
   - **Failure mode:** Councilors debate and Mayor gavels on Sunday → engine ignores every statement and rolls faction+RNG dice on the next Cycle fire.

2. **Broken veto math & hardcoded placeholder in `checkMayoralVeto_` — MEDIUM**
   - `phase05-citizens/civicInitiativeEngine.js:2718,2765`: computes `var voteMargin = voteResult.yesVotes - voteResult.noVotes;` and checks `if (voteMargin >= 7)`. `resolveCouncilVote_` (`:1406-1417`) returns `voteCount` (string `'X-Y'`), never `yesVotes` or `noVotes` → `voteMargin` is always `NaN`.
   - `phase05-citizens/civicInitiativeEngine.js:2721,2755`: `var publicSupport = 50; // Default neutral` is never populated → `-0.30` branch is dead code.
   - **Failure mode:** An 8–1 or 9–0 unanimous council passage never reduces veto probability; public support never deters a veto.

3. **Council wakes in parallel silos with zero peer deliberation or staff queries — HIGH**
   - `scripts/buildCivicOfficeSlice.js:412-426`: `pack.role.civicPeers` contains only static metadata (`OfficeId, PopId, Holder, District, Faction, Approval`) for same-faction seats — zero visibility into peers' weekday moves, proposals, or stances.
   - `scripts/cron-civic-run.js:2004`: `runHearing` executes all 9 councilors in parallel (`Promise.all`) seeing only `mayor_open`; no councilor ever sees another councilor's hearing position. Only `runMayorGavel` (`:2355-2368`) reads the transcript.
   - `scripts/workerAsk.js` is wired to newsroom reporters (`cron-desk-writer.js`), not council wakes (`civic.49` unbuilt).
   - **Failure mode:** Council cannot caucus, spot duplicate filings, trade support, or query Police Chief / Project Directors before proposing or voting.

4. **Council is blind to `City_Treasury` despite the dump already existing on disk — HIGH**
   - `scripts/dumpBeatTabs.js:83`: `City_Treasury` is already dumped every Cycle to `output/beats/City_Treasury.jsonl` (`Cycle · Entry · Amount · Counterparty · BalanceAfter · Note`). Live C117 balance: **`$136,879,736`** (`+$5,000,000/cycle` weekly allocation + ~$107K–$194K/cycle court fines + tickets).
   - `scripts/civicBrief.js:80-87,137`: explicitly sets `resourceBalance: null, resourceBalanceAvailable: false`.
   - **Failure mode:** Councilors propose $2.5M–$15M initiatives without knowing whether the city has $136M or $0, or what competing proposals ask for.

5. **Empty petition bands + 3 competing state columns + unvoted `stalled` leak — HIGH**
   - `scripts/cron-civic-run.js:3411-3413`: `PETITION_SUPPORT_BANDS = {}` is empty, so `petitionGateSweep` (`:3415-3472`) never schedules a vote. Every proposal sits undated unless a seat spends its single weekly move on `call-vote`.
   - `Initiative_Tracker` carries `Status`, 20-label `ImplementationPhase` (`lib/initiativePhaseContract.js:17-38`), and `Stage` simultaneously. In C117 (`output/production_log_c117.md:36-39`), 14 staged decision files produced 0 phase moves while `INIT-012` and `INIT-014` were blocked by `sanity-read` (`output/cron-civic/gate_c117.json:6-15`) for emitting `stalled` with invented claims.
   - `phase02-world-state/applyInitiativeImplementationEffects.js:420-565` and `phase05-citizens/updateCivicApprovalRatings.js:1139`: an unvoted `Proposed` row carrying `ImplementationPhase='stalled'` (live C117: `INIT-008`, `INIT-013`) has no status gate before phase intensity (`-0.5` negative hood drag) and scores `-2` failing approval penalty.
   - **Failure mode:** Proposals rot undated; unvoted rows bleed negative effects into neighborhoods and approval ratings.

6. **Only 3 of 8 domains have playable engine levers (`Delivering` gate) — HIGH**
   - `lib/initiativePhaseContract.js:227-271` & `phase05-citizens/civicInitiativeEngine.js:3352-3360`: only `health` (`Sick` ↓), `transit` (`RidershipVolume` ↑), and `education` (`SchoolQualityIndex` ↑) have `playable: true`.
   - `economic`, `workforce`, `sports`, `safety`, and `environment` are `playable: false` (or absent); `housing` is banned (`lib/initiativePhaseContract.js:170-171`).
   - **Failure mode:** Councilors filing `economic`, `safety`, or `environment` initiatives (7 of 7 live C117 proposed rows!) can never reach `Delivering` or earn the `+3` completion bonus.

7. **Live C117 empirical mismatch: crons propose where no gap exists and miss the city's worst gaps — HIGH**
   - Verified from `output/beats/{Initiative_Tracker,Neighborhood_Map,Neighborhood_Demographics}.jsonl` at C117:
     - **Actual C117 worst gaps:**
       - *Health (`Sick`):* Chinatown **133** (D2), East Oakland **113** (D5), Ivy Hill **109** (D4), Fruitvale **108** (D3), San Antonio **104** (D3), Laurel **101** (D9) → **0 proposed health initiatives**.
       - *Schools (`SchoolQualityIndex`):* Temescal **6.21** (D7), East Oakland **6.57** (D5), San Antonio **6.60** (D3), Ivy Hill **6.66** (D4) → **0 proposed education initiatives**.
       - *Crime (`CrimeIndex`):* East Oakland **0.75** (D5), Temescal **0.75** (D7), Glenview **0.72** (D4), Dimond/Ivy Hill/Fruitvale **0.69**.
       - *Retail (`RetailVitality`):* Dimond **4.38** (D4), Ivy Hill **5.05** (D4), Glenview **6.21** (D4), San Antonio **6.32** (D3).
       - *Housing Pressure (`HousingPressure`):* Downtown **10** (D2), Jack London **10** (D2), Fruitvale **10** (D3), Uptown **10** (D9).
     - **What crons actually proposed (all 7 live `proposed` rows at C117):**
       - `INIT-008` (D2, `economic`, $15M, **Downtown** — where `RetailVitality=17.94`, #2 healthiest retail in Oakland! Sitting `stalled`, no `VoteCycle`).
       - `INIT-009` (D2, `economic`, $2.5M, **Grand Lake** — D8 turf, `RetailVitality=13.65`, above median! `VoteCycle=118`).
       - `INIT-011` (D4, `economic`, $2.5M, Ivy Hill — real retail gap `5.05`, unplayable domain, no `VoteCycle`).
       - `INIT-012` (D4, `economic`, $2.5M, Dimond — real retail gap `4.38`, unplayable domain, no `VoteCycle`).
       - `INIT-013` (D4, `safety`, $2.0M, Ivy Hill — `stalled` while `proposed`, no `VoteCycle`).
       - `INIT-014` (D4, `safety`, $2.5M, Ivy Hill — **duplicate** of `INIT-013` by same sponsor in same hood, `VoteCycle=118`).
       - `INIT-015` (D9, `environment`, $6.0M, Laurel — `environment` not in catalog, no `VoteCycle`).

8. **Feedback & mechanical leaks — MEDIUM**
   - **Citizen complaints never reach approval:** Zero readers of citizen complaints exist in `phase*/`.
   - **Smart `NO` votes penalized:** `phase05-citizens/civicInitiativeEngine.js:1792-1837` applies `cityDynamics.sentiment -= 0.05` + negative neighborhood ripple on every failed council vote, even when Council rightly rejects an unfunded or data-less vanity proposal.
   - **Challenger inherits ousted faction:** `phase05-citizens/updateCivicApprovalRatings.js:550-566` seats a replacement challenger when approval drops `< 30` without updating `Faction` on `Civic_Office_Ledger` (and `updateCivicLedgerFactions.js:25,89-97` is manual-only with a hardcoded 6-citizen map).
   - **`canvass` is a Sheets dead end:** `scripts/cron-civic-run.js:3146-3148` accepts `canvass` into `moves_c{N}.jsonl`, but nothing folds it into any Sheet or engine state.
   - **Dormant batch & work-wake overlap:** `BATCH_PROFILES` (`cron-civic-run.js:2084-2093`) lists `google/gemini-3.7-flash` while `civic-office-map.json:172-206` uses `google/gemini-3.8-flash` (batch never triggers); `cron-work-wake.js:318,421` skips all 8 non-athlete entries in `work-wake-packages.json` because `workerWake.js:596` keeps all built fills `LIVE`.
   - **`Type='program'` skips veto/reporting:** `civicInitiativeEngine.js:435-451,479,498` routes `program` into `resolveCouncilVote_` but omits it from `votesThisCycle` and `checkMayoralVeto_`, leaving `MayoralAction` unset.

---

## Concrete Design Proposal: Autonomous Data-Driven Council

Goal: Deliver `civic.51`'s clean 3-stage contract while reusing existing tested modules (`civic47Ballots.js`, `output/beats/City_Treasury.jsonl`, `civicBrief.js`, `workerAsk.js`) so Council diagnoses real city gaps, deliberates together, casts binding votes, and moves the sim without human intervention.

### Phase 1 — Clean 3-Cycle Lifecycle + City Gap Board + Binding Ballots (Core `civic.51` + `civic.47 B3`)

#### 1.1 Expose `City_Treasury` & Build a Deterministic "City Gap Board" in `scripts/civicBrief.js`
Zero new Sheet API calls — read directly from `output/beats/{City_Treasury,Neighborhood_Map,Neighborhood_Demographics,Crime_Metrics,Reflection_Intake}.jsonl`:
- **Treasury block** (replaces `resourceBalance: null` at `civicBrief.js:84,137`):
  ```json
  {
    "resourceBalanceAvailable": true,
    "balance": 136879736,
    "lastCycleInflow": 5125905,
    "pendingProposalsTotalAsk": 33000000,
    "asOfCycle": 117,
    "sourceRef": "output/beats/City_Treasury.jsonl"
  }
  ```
- **City Gap Board** (shared by all 9 seats + Mayor, ~10 compact lines in `brief.sections.cityGaps`):
  - Top 5 citywide outliers per core domain (ranked by z-score / distance from 22-hood median):
    - `health`: highest `Sick` hoods (`Neighborhood_Demographics`)
    - `safety`: highest `CrimeIndex` + `ResponseTimeAvg` / `Hotspot` (`Neighborhood_Map` + `Crime_Metrics`)
    - `education`: lowest `SchoolQualityIndex` (`Neighborhood_Demographics`)
    - `economic`: lowest `RetailVitality` (`Neighborhood_Map`)
    - `housing`: highest `HousingPressure` (`Neighborhood_Map`)
  - **District Pressure Summary:** per-district count of negative civic `Reflection_Intake` entries (`Anxious`, `Frustrated`, `Angry`, `Resentful`, `Irritable` over `C{N-2}..C{N}`).
  - **Peer Activity Summary:** compact list of every `propose` and `work` move filed by all 10 elected seats in `output/cron-civic/moves/moves_c{N}.jsonl` (stops duplicate filings like `INIT-013`/`INIT-014` and lets seats see what colleagues are pushing).

#### 1.2 Enforce Mandatory Proposal Evidence & Auto-Scheduling (Cycle N → Cycle N+1)
- Every `propose` move must supply:
  1. `title`, `category`, `hoods` (canonical, inside sponsor's district unless Mayor), `budget` (must be `<= City_Treasury.balance` and within `BUDGET_BANDS[category]`).
  2. `evidenceRef` — at least one grounded metric key from the brief (e.g. `Chinatown Sick=133`, `East Oakland CrimeIndex=0.75`) or an open `eventId` / citizen complaint cluster.
- **Duplicate guard:** Reject a `propose` if an active or `proposed` row by the same sponsor already targets the same `(category, hood)` pair.
- **Auto-docket:** Remove `call-vote` and `PETITION_SUPPORT_BANDS` gating. When `applyTrackerUpdates.js --apply` mints a Cycle N proposal into `Initiative_Tracker`, it stamps `Status = 'pending-vote'`, `Stage = 'Proposed'`, `VoteCycle = N + 1`, `ImplementationPhase = 'vote-scheduled'`.
- **Strip model phase control:** City Hall models never write `Status`, `ImplementationPhase`, or `VoteCycle` (`MilestoneNotes` remains open as canon color).

#### 1.3 Upgrade Sunday Hearing to a 2-Pass Deliberation + Binding Roll Call
Keep the existing Sunday chain (`cron-civic-run.js`) — replace single-shot blind `runHearing` with two cheap parallel passes when `docket.length > 0`:
- **Pass 1 — Floor Pitch & Caucus (parallel, 9 councilors):**
  - Each seat sees `mayor_open`, the **City Gap Board**, **Treasury balance**, and every docket item with its sponsor's `evidenceRef` and cost.
  - Output: terse floor statement + stance (`support` / `oppose` / `conditional`) + optional 1-line coalition ask/objection.
- **Pass 2 — Binding Roll Call (parallel, 9 councilors):**
  - Each seat receives a compact Pass 1 Floor Summary (1 line per seat per docket item) + remaining treasury.
  - Output: typed `ballots: [{ initiativeId, sessionId, vote: 'YES'|'NO'|'ABSTAIN', rationale }]`, validated via existing **`scripts/civic47Ballots.js`** (`extractSeatBallots`, `collectBallots`, `previewTally`).
- **Mayor Executive Step (`runMayorGavel`):**
  - Sees Pass 2's `previewTally` for each docket item. For any item with `passed-preview`, outputs `executiveDecisions: [{ initiativeId, decision: 'sign'|'veto', rationale }]`, validated via **`civic47Ballots.js:extractMayorDecision`**.
- **Sheet Writeback (`applyTrackerUpdates.js --apply`):**
  - Adds two allowlisted columns to `Initiative_Tracker` (or a dedicated `Civic_Ballots` tab — single-column `RecordedBallotsJson` + `RecordedMayorAction` on `Initiative_Tracker` is lowest friction):
    - `RecordedBallotsJson`: `{"cycle":118,"sessionId":"...","ballots":{"COUNCIL-D1":"YES",...}}`
    - `RecordedMayorAction`: `sign` | `veto`
- **Engine Vote Consumption (`phase05-citizens/civicInitiativeEngine.js`):**
  - In `resolveCouncilVote_` (`:1136`): if `RecordedBallotsJson` matches `cycle`, tally the recorded `YES`/`NO`/`ABSTAIN` per seat (each seat counted once). Only use the faction+RNG roll for seats missing due to technical nondelivery/absence — **never** overwrite a recorded ballot.
  - In `checkMayoralVeto_` (`:2698`): if `RecordedMayorAction` is `sign` or `veto` for `cycle`, honor it directly (and fix `voteMargin` `NaN` at `:2718` for any fallback path).
  - **Fail = Dead:** Failed votes set `Status = 'failed'`, `Stage = 'Closed'`, `ImplementationPhase = 'failed'` (new zero-drag terminal state, no `stalled` leak).
  - **Pass = Engine-Owned 4-State Post-Pass Lifecycle:** `funded` → `building` (`construction-active`) → `deployed` (`operational`) → `stalled` (only if untended/underfunded).

### Phase 2 — City Workers Answer the Seats (`civic.49`)
- Wire the proven `ask_worker` round (already tested in `docs/plans/2026-11-14-city-workers-answer-the-seats.md` Runs 3–4 at ~$0.002/exchange) into `cron-civic-run.js:runDatawake` for Mayor + 9 Councilors:
  - First roster: Police Chief (`Crime_Metrics` + `patrolStrategy`) and the 5 Project Directors (`Initiative_Tracker` + budgets).
  - Eliminates hallucinated claims that currently trigger `sanity-read` blocks (`INIT-012`, `INIT-014` in C117).

### Phase 3 — Close the Missing Levers & Fix Governing Incentives
1. **Add 3 measurable engine levers** so Council can solve every gap on the City Gap Board:
   - **`safety`:** `S.initiativeSafetyRelief` → lowers target hoods' `crimeIndex` / `IncidentCount` in `updateCrimeMetrics_` (calibrated margin `0.10–0.12`).
   - **`economic`:** `S.initiativeBizRelief` → buffers closure risk & lifts `retailVitality` in `applyBusinessDynamics_` for target hoods.
   - **`housing` (`engine.251`):** tenant/rent-burden relief lowering `housingPressure` / rent-burdened household stress in target hoods.
2. **Fix approval & failure incentives:**
   - Stop applying `-0.05` citywide sentiment penalty (`civicInitiativeEngine.js:1792-1837`) when Council votes `NO` on a proposal with weak/no district gap; reserve negative ripples for **stalled funded initiatives** or **ignored sustained district gaps**.
   - Feed the deterministic **District Pressure Score** into `updateCivicApprovalRatings.js` so solving a real district gap visibly lifts approval and ignoring one drags toward `< 40` / `< 30`.
   - Fix challenger `Faction` assignment on seat turnover (`updateCivicApprovalRatings.js:550-566` — default to `IND` or derive from dials instead of inheriting the ousted member's faction).
   - Retire `canvass` or wire it to pull fresh constituent reflections from that hood into next week's brief; remove the `Type='program'` veto-skip gap; update `BATCH_PROFILES` to `google/gemini-3.8-flash` if batching is desired.

---

## Wiring Card Reference

Generated via pre-approved Haiku wiring agent (`node scripts/runEngineAgent.js --agent engine-wiring --model anthropic/claude-haiku-4.5 --task "Target: resolveCouncilVote_, checkMayoralVeto_, Initiative_Tracker"`):
- Full report: `output/agent_engine-wiring_2026-11-29T07-05-09.md`
- Key verified callers/writers of `Initiative_Tracker`:
  - `phase02-world-state/applyInitiativeImplementationEffects.js` (Phase 2 — reads + queues cell intents)
  - `phase05-citizens/civicInitiativeEngine.js` (Phase 5 — `resolveCouncilVote_` at `:450,:681`, `checkMayoralVeto_` at `:499`; **note:** contrary to the wiring card's "NO DIRECT writes" summary, code verification confirms `civicInitiativeEngine.js:751` performs a direct `sheet.getRange(...).setValues(...)` full-grid writeback plus self-arm header writes at `:3386,:3433,:3451,:3493,:3552`)
  - `phase05-citizens/householdFormationEngine.js:1503` (Phase 5 — fund disbursement intents)
  - `phase05-citizens/runCareerEngine.js:1869` (Phase 5 — civic hiring intents)
  - `phase05-citizens/updateCivicApprovalRatings.js:436` (Phase 5 — reads tracker, queues `Civic_Office_Ledger` intents)
  - `scripts/applyTrackerUpdates.js:135,699,784` (Node Sunday writeback allowlist)

---

## Disposition

*(To be filled by the Claude lane that acts on this review.)*

**Reconciled in:** *(pending — candidate plans: `docs/plans/2026-11-27-initiatives-propose-vote-pass-fail.md` (`civic.51`), `docs/plans/2026-10-31-civic-autonomy.md` (`civic.47`), `docs/plans/2026-11-14-city-workers-answer-the-seats.md` (`civic.49`))*

---

## Changelog

- 2026-11-29 (agy) — Initial deep review and autonomous governance design filed to Claude inbox.
