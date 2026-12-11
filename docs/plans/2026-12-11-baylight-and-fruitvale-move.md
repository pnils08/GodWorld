---
title: Baylight and Fruitvale Move Plan
created: 2026-12-11
updated: 2026-12-11
type: plan
tags: [civic, engine, draft]
sources:
  - output/beats/Initiative_Tracker.jsonl, City_Treasury.jsonl, Oakland_Sports_Feed.jsonl (C119 dump)
  - phase02-world-state/applyInitiativeImplementationEffects.js (spend gates :806-845, planInitiativeSpend_ :1213, T7 :662-680)
  - lib/initiativePhaseContract.js LEGACY_STAGE_CONVERSION (:358-367)
  - docs/plans/2026-11-27-initiatives-propose-vote-pass-fail.md §M19, §M20
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — civic.53 (this plan), civic.54 (the clerk's filings, his call first)"
  - "[[2026-11-27-initiatives-propose-vote-pass-fail]] — M20: a pass leaves a thing; Baylight closes when the first franchise plays there"
  - "[[../../world-view/README]] — work list I10, the stadiums rise"
---

# Baylight and Fruitvale Move Plan

**Builder's words (2026-12-11),** to two questions put to him — (1) should the clerk's folder become real, filings an initiative needs to move a stage, or stay color as ruled 11-29; (2) should Baylight and Fruitvale get a stage so they draw their money week by week: "1. Yes they are looking for the paperwork I guess , 2. Yes As New stadium supposed to be ready for opening day. We I'm Spring , these needs to start moving along"

**Builder's words (2026-12-11, later), to four questions put to him:** on what done means for the hub — "I'm pretty sure we already use it as a transit stop and it's in the world -view , why wound it take 10 cycles? I thought this was changed to 3 phase rollouts , and it's been on the tracker for almost 50 cycles"; on the Mayor's signature — "Record it as signed"; on whether a build needs the seats' work to keep pace — "Again I thought this was changes to a 3 phase rollout"; on the clerk — "A: stays color".

**What that overrules here:** the build clock (`civicBuildCycles_*`), the tend pace and the Proposed / Funded / Standing / Delivering stage machine are the old set-up. This plan's Task 3 as first written (stage the two rows on that machine, a 10- and 12-Cycle draw) is dropped and not to be re-offered. Checked the same hour: the three-stage model (propose, vote, pass / fail) runs only rows of `Type = motion`; the fourteen old rows, these two among them, still run on the old machine — civic.51 plan Tasks 3–7 read `not started`, the M19 ride-out is a report, and M20's standing switch `civicStandStartCycle` is 0 on live. The hub is already in the world: `Transit_Metrics` carries a Fruitvale station every Cycle (C119: 3,126 riders) and the business ledger carries Fruitvale Transit Hub Authority (BIZ-00096, 18 staff).

**Builder's words (2026-12-11, third):** "Baylight is built also and has residents , like I said I changed it to a 3 phase system , why would I leave old initiatives on old code and ask council to do seperate jobs"

**What that sets:** one system. Every row on the tracker runs propose / vote / pass-fail; no old row stays on the old machine and the seats get one job, not two. The gap is the build's, not a choice of his: the three-stage code took only `Type = motion` rows and the fourteen older rows were never carried over. Live C119: Baylight District reads 526 residents on the hood table, 12 tracked citizens, 12 ledger businesses, while INIT-006 still reads `construction-active` with nothing drawn. The fourteen: five passed and running (001, 002, 005, 006, 010), three passed and not on the machine (003, 007, 009), six proposed and never voted (008, 011–015).

**Goal:** Baylight and the Fruitvale Transit Hub spend their money and move toward done by the engine's own clock, the A's stadium ready for opening day, and the page reads how far each is built from that record.

**Rows:** civic.53 · **Owner:** engine-sheet

## What the code and the live week say (read 2026-12-11)

- Baylight (INIT-006): passed C83 6-3, signed; phase `construction-active`; Stage blank; $2.1B total, $2.1B left, never drawn; last worked C115. Fruitvale Transit Hub Phase II (INIT-003): passed (C86), MayoralAction `none`; phase `stalled`; Stage blank; $230M / $230M, never drawn.
- A row spends only when voted and signed, Stage `Standing` or `Delivering`, and in a build or run phase (`applyInitiativeImplementationEffects.js:806-845`). A build's week is `total × capitalShare ÷ buildCycles × tend` (`planInitiativeSpend_`); `buildCycles` is `civicBuildCycles_<domain>` on World_Config, 0–52, build domains only (`civicInitiativeEngine.js:4430`).
- Both were left with no Stage on purpose at the C108 conversion: Baylight because the feed owns its phase — the Phase-2 correction (T7) turns it `operational` when a franchise's home is Baylight in the feed, and T7 yields on any row with a Stage (civic wake plan ruling 24); Fruitvale by the C111 canon repair (authorized at C86, kept off the stage machine so a rerun cannot send it back to petition).
- Baylight is outside the city treasury: the opening line reads "Baylight apart — its own tax-increment district" and every treasury path skips it (`isBaylightInitiative_`, `:318-323`, `:562`, `:604`).
- M20 (ruled 2026-12-01): Baylight "is being built and adds bumps while in that but once done it's a entire hood"; done = the first franchise plays there. The M19 report listed INIT-003 among nine rows that left nothing and may close; this ruling moves it instead.
- The feed's clock: last season spring training C82–C84, Opening Day C88 ("As win Opening Day vs Angels 8-1"). A's rows read off-season C111–C119. A year on from C88 is C140. C117 front-office row: the A's "open next season at Civis Systems Field"; C102: the Oaks stadium "ready after allstar weekend".
- The page draws both stadiums part-built at a fixed share (`world-view/places.js`); no record gives a share (work list I10).

## Task 1 reads (2026-12-11 04:45, code and live World_Config)

- **The opening rule is already in the engine.** `deriveBaylightOpenings_` (`applySportsSeason.js:676-720`): a team has opened in Baylight at its first feed row after C104 whose SeasonType is `early-season` for the A's, `mid-season` for the Oaks (`BAYLIGHT_OPENINGS_`, in code, not on World_Config). That fire T7 writes Baylight `operational` and sports effects move from Jack London / Downtown to Baylight District. So "ready for opening day" and "after allstar weekend" are both the feed's own rows; calls 1 and 2 are answered unless he wants a different rule. Neither has opened: the A's read off-season through C119, the Oaks early-season.
- **Live dials:** `civicBuildCycles_sports` 12, `civicBuildCycles_transit` 10, `civicCapitalShare` 0.6, `civicOperatingWeeks` 52, tend grace 6 Cycles then −0.15 a Cycle to a floor of 0.3. At full pace Baylight would draw $105M a Cycle for 12 Cycles ($1.26B, the capital share), Fruitvale $13.8M for 10 ($138M); the rest is held as operating money. Baylight was last worked C115, so its pace is already past grace.
- **A build's draw is a cell on the tracker row, not a treasury line** (`:844-848`): money left and the receipt Cycle. No City_Treasury row is posted, so Baylight stays apart from the general fund as built (call 4 answered by the code).
- **Built share falls out of the row:** (total − left) ÷ (total × capital share), 0 to 1. No new column is needed for the page.
- **The collision:** T7 yields on any row with a Stage (`:681`), so a staged Baylight no longer opens off the feed. The cut must let the feed's opening finish a staged Baylight, or the stage machine's own gate (Standing → Delivering) must read the same signal. Not yet read: `civicStageStep_` Standing → Delivering for a sports row, the `silence` charge on these two rows today, and what the transit slice does with a staged hub.

## Task 3 read — what M19 / M20 as built do to INIT-006 and INIT-003 (2026-12-11, code + live sheet)

Live rows read off the sheet, not the dump: INIT-003 passed, MayoralAction `none`, phase `stalled`, Stage blank, PriorPhase blank, $230M / $230M, LastWorkCycle 119 (D3), BizID BIZ-00096. INIT-006 passed, signed, `construction-active`, Stage blank, $2.1B / $2.1B, LastWorkCycle 115, no BizID.

**Headline: switching M20 on (`civicStandStartCycle` > 0) changes nothing for either row.** Every M20 reader gates on `civicStandingRow_` (`engine94SheetContract.js:725`: Stage `Standing` / `Delivering` + passed) — Phase 2 `:704`, `:775`; Phase 4 `careJusticeService.js:128`; stall clock `civicInitiativeEngine.js:4934`; approval `updateCivicApprovalRatings.js:653`. Both rows carry a blank Stage. M20 (3) stand-up and the standing branch run only inside the `Type = motion` branch (`civicInitiativeEngine.js:260-285`, `applyInitiativeImplementationEffects.js:448-566`); these rows are `visioning` and `vote`. M19 is a report, not code. So with the switch on, C120 reads as C119 did for both:

- INIT-003: `stalled` → intensity −0.50 on Fruitvale (C119 log line 77); approval "chose fail (−2)" on the Mayor and D3 every Cycle (C119: the Mayor 66 → 55 = four −2 rows + level −3, this row one of the four; D3 57 → 52, this row one of two). No money moves (spend gates need a Stage).
- INIT-006: `construction-active` → +0.80 on Jack London, Downtown; the station serving it ×1.05 and freeway traffic +6 (`updateTransitMetrics.js:1128-1136`); "sitting (0, capped)" on D2 and the Mayor; nothing drawn; T7 still turns it `operational` the fire the feed opens a team in Baylight (unstaged, so T7 does not yield).

**What the old pieces would do if a cut let the stand rule reach them** (these shape the carry-over cut; giving the rows a Stage on the old machine is dropped, not re-offered):

1. **The Stage cell is shared.** A non-motion row with Stage `Standing` is read by the old machine, not by M20's standing branch: tend decay (`:713-730`, grace 6, −0.15 a Cycle, floor 0.3), the build clock (`civicBuildCycles_<domain>` in `planInitiativeSpend_`), the Phase-5 stage step (Standing → Delivering on a baseline; for INIT-003 benched at civic.47 B2), the opening true-down. M20 only overrides the failing phase word on top of that. The motion branch's standing (stand row channels × built share × upkeep share, no tend) is separate code. So "stand" for an old row today = the old machine with the stall stamp off — the set-up he ruled old (12-11). The carry has to put the old rows on the motion branch's terms, not on Stage alone. Not designed yet.
2. **Signing the hub costs the city money.** `MayoralAction = signed` makes INIT-003 a voted program (`treasuryIsVotedProgram_`, `:1596`); it was never appropriated or PREFUNDED (the PREFUNDED pass ran once, at the C110 opening, `:319-327`; the City_Treasury dump holds PREFUNDED for 001, 002, 005 only). The next fire charges it once, `engine.262` (`:569-590`). Phase 2 (`godWorldEngine2.js:679`) runs before the tax post (Phase 5, `:774`), so at C120 it meets about $149.6M ($144.6M at C119 + the last $5M allocation) against $230M: opens underfunded at about $149.6M, the city balance to 0, BudgetRemaining capped there, then that fire's tax lands. Signed after C120: paid in full out of the post-tax balance. The rule already in code for a program voted before the books opened is "recorded, not charged" (PREFUNDED). The signature is not written until he rules which.
3. **The hub read as standing:** `stalled` with PriorPhase blank reads `operational` (`civicStandPhase_`). Spend (`planInitiativeSpend_`, transit build cycles 10 > 0 → operating share 0.4): the first fire trues the row down to $92M less one week — a debit of about $139.8M on the row (no treasury line: the capital counted as spent on the hub already standing) — then $1,769,231 a Cycle for 52 Cycles; after that the city pays it, one EXPENSE line on D3 (`civicUpkeepDraw_`). Effects: Fruitvale goes from the −0.50 drag to +0.90 (transit domain), the station takes the open lift (riders ×1.20, on-time +0.02, scaled by tend), the −2 a Cycle on the Mayor and D3 stops. Hiring: Stage `Standing` + BizID + blank OpenTrackedSlots → `civicOpenSlots` 2 on BIZ-00096 (`civicInitiativeEngine.js:3990`). Rider count after the lift not projected.
4. **Baylight read as standing:** `construction-active` stays; build draw $105M × tend a Cycle off the row (no treasury line — apart from the city as built). Two defects for the cut, code calls: (a) T7 yields on any row with a Stage (`:681`), so a staged Baylight never opens off the feed; (b) `civicUpkeepDraw_` has no Baylight skip (`:1178`), so an `operational` standing Baylight past its own money would bill the general fund about $16.15M a Cycle (2.1B × 0.4 ÷ 52) against "Baylight apart". M20's ruling closes Baylight the fire the first franchise plays there; for an old row no close path exists (M19 unbuilt).

Not read: the Phase-5 stage step (`applyCivicStageStep_`, `:4604`) line by line for a non-motion Standing row with phase `stalled` under the switch.

## Why civic still reads broken (read 2026-12-11 from the civic.51 plan and live config)

Three pieces of the three-stage set-up are unfinished; each is recorded in `2026-11-27-initiatives-propose-vote-pass-fail.md`:

1. **The seats still run the old job.** The seat contract (`.claude/agents/civic-office-council-seat/RULES.md`, `LENS.md`) is the Sunday hearing, vote math, the Mayor's gavel and phases; the rewrite to the mold set-up (M17, ROLLOUT civic.50) is a draft, nothing built — builder 12-01: "Correct the council crons will all need a rewrite". The floor is open (`civicMotionsOn` 1) and no seat has a way in its pack to use it as its one job.
2. **A pass leaves nothing standing.** The standing piece (M20) is on PROD since stage 98 with `civicStandStartCycle` 0. Five items were listed to do before it is armed (§"Before the stand switch is armed"), none built.
3. **The fourteen old rows were never carried over** (M19: a report, not built). They keep the old phase words; `stalled` is stamped by `civicInitiativeEngine.js:4944` (12 untended Cycles) and by the Mayor's close on unstaged rows, and read by every pack, the transit notes and the hood effects (−0.5).

Order of work under civic.53: 3 and 2 together (the old rows become the first standing things, the stall stamp and its readers come out), then 1 with civic.50.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | (first half done, §Task 1 reads) Reads before a cut: wiring cards for `applyInitiativeImplementationEffects_` and `civicStageStep_`; what T7 loses when INIT-006 carries a Stage and what replaces it; the live `civicBuildCycles_sports` and `civicBuildCycles_transit` (both are build domains, `civicInitiativeEngine.js:4426`; the dial tops out at 52 Cycles); where a Baylight draw posts with the treasury skipping it; the tend rule on a row no seat has worked since C115; what the approval charge on an unstaged row (`silence`) does to these two today | es | in progress |
| 2 | Put the open calls below to the builder with the numbers from Task 1 | es | not started |
| 3 | Carry the two rows into the three-stage set-up (they passed: C83, C86): read what M19 and M20, as built, do to INIT-006 and INIT-003 when switched on — money, phase word, what stands — and bring him the result with numbers before any cut. The Mayor's signature on INIT-003 recorded at the C86 vote (his word) | es | read done (§Task 3 read); to the builder; the signature waits on his money call |
| 4 | Bench on SANDBOX, live-synced, PROD vs candidate; PROD | es | not started |
| 5 | The page reads the built share for both stadiums and the hub (work list I10) | es | not started |

## Open calls (the builder's)

1. Opening day: the feed decides when the season opens. Is the stadium done on the Cycle the feed's first home game lands, whenever that is, or on a set Cycle (a year on from C88 is C140)?
2. The Oaks building: same rule, on its own date ("after allstar weekend")?
3. Fruitvale: what is done for the hub — it opens as a place on the map — and by when? The Mayor has not signed it; a draw needs a signed row.
4. Baylight's money stays apart from the city's general fund, as today?
5. Does the build need the seats' work to keep pace (tend), or does it run on its clock once moving?

**Parked (2026-12-11):** whether recording the hub's C86 signature charges the city its $230M (now, or after the C120 tax day) or counts as funded before the books opened (PREFUNDED). Asked with the three choices; builder: "Idk". Parked, not re-asked in the same form; the signature stays unwritten and nothing in the cut writes it until he rules.

## Acceptance

1. Each fire after PROD, both rows' money left drops by the week's draw and the row carries the Cycle — proven by a live readback.
2. The A's stadium reads done by the feed's opening day — proven on the bench with a planted season-open row.
3. The page's stadiums and the hub stand at the share the row gives — page check on the Cycle's dump.

## Changelog

- 2026-12-11 (engine-sheet) — Next step offered (design all fourteen rows onto the motion footing, numbers to him first): builder "Idk" — parked; nothing designed or built. Pick up only on his word.
- 2026-12-11 (engine-sheet) — The hub's signature money put to the builder (paid already / city pays now / after tax day): "Idk" — parked; signature unwritten.
- 2026-12-11 (engine-sheet) — Task 3 read: the stand switch alone changes nothing for either row (blank Stage; stand-up is motion-only; M19 unbuilt). Found: the Stage cell is shared with the old machine; signing the hub triggers a one-time $230M charge (underfunded at C120); a standing Baylight would never open off the feed and could bill the general fund. To the builder.
- 2026-12-11 (engine-sheet) — Builder: one system — no old row stays on old code. Scope is all fourteen rows, not two; Baylight is built and lived in.
- 2026-12-11 (engine-sheet) — Builder: three-stage rollout is the set-up, the hub is already a transit stop, sign it, clerk stays color. The old-machine staging (Task 3 as written) dropped; Task 3 is now the read of M19 / M20 against these two rows. civic.54 closed.
- 2026-12-11 (engine-sheet) — Task 1 first half: the feed already opens each stadium (A's early-season, Oaks mid-season); live build dials read; a draw posts no treasury line; share needs no column; T7 yields on a staged row. Calls 1, 2, 4 answered by the code.
- 2026-12-11 (engine-sheet) — Opened on the builder's word. Live rows, spend gates, the conversion table, T7 and the feed's clock read; nothing built. Five calls open. The clerk's filings are civic.54, his call first.
