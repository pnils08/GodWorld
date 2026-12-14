---
title: A Bet Is a Life Event Plan
created: 2026-12-01
updated: 2026-12-01
type: plan
tags: [engine, citizens, active]
sources:
  - phase05-citizens/casinoLedgerEngine.js (casinoLine_ :458, settle :840-880, place :960-1050)
  - utilities/citizenDialMap.js :130-138 (Casino-Win/Loss-S|M|L)
  - lib/wakePerception.js :1088-1170 (owed wakes, CASINO_PIN)
  - output/cron-compare/business_c118_business-desk_packet-v2_story.md §3 (Jemeal Brim denial)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.373"
  - "[[2026-11-16-every-saved-word-reaches-the-dials]] — engine.350 Task 8, bet size tags"
---

# A Bet Is a Life Event Plan

**Builder's words (2026-12-01):** "I dont think the citizens are aware when they are making bets, im assuming is coded that they play not a cron choice, if so life history moments should land for the bets and the outcomes so the cron is aware, unless there is a better mechanism" — then: "claim the row, the wins should hit a bump a loss a drag, and what brought it to my attention is in last nights articles a citizen denied that it played or won a bet even though media was interviewing them as the had won money"

**Goal:** a citizen's own life record says when they bet, on what, for how much, and how it came out — so their wake, and any reporter interviewing them, meets the same bet the Casino_Ledger holds.

**Rows:** engine.373 · **Owner:** research-build

## What runs today (read 2026-12-01)

- Placement is engine-rolled: `CASINO_PLACE_P` × drive/posture factor × composure gates (tilt), `ctx.rng`. Writes a Casino_Ledger row only. **No LifeHistory line.**
- Settlement writes `[Casino-Win-S|M|L] the window paid — the week changed color` / `[Casino-Loss-S|M|L] the slip came back empty` (or a `[Setback]` variant). No market, side, stake or payout in the line.
- `void-gate` (the show never aired): no line at all. C114–C115: 29 void vs 12 settled.
- Dials: wins bump (composure +2..+4, drive +1..+2), losses drag (composure −3..−5, drive −1 at L). Matches the ruling; keep.
- Owed wake: stake > $1,000 or net win > $500 pins the settled line (`CASINO_PIN` regex in wakePerception).

**The C118 case:** Jemeal Brim (POP-00226) lost $253 on an UNDOCKED mishap market (wager e11484894fb29e73, placed C117, settled C118). His LifeHistory holds only `Y3C14 — [Casino-Loss-L] the slip came back empty`. Jordan Velez's business piece named "Brim $253" from the ledger; in wake 2 Brim said "Oh, that wasn't me. I don't do casino bets". Builder recalled it as a win; the ledger says a loss.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Read: what the wake-2 interview packet shows the citizen of their own LifeHistory (does Brim's bet line reach him at all?). Name the read in a changelog line before any build | rb | done 2026-12-01 |
| 2 | Placement line `[Casino-Bet] …` naming the market, side and stake (D4). Dial: none — builder's named exception to engine.299 (12-01: 'doesn't need to bump a dial but don't mind if it does'); `Casino-Bet` sits in DIAL_MAP as an explicit `{}` with the ruling on it, so CONTENT_RULES never reads its text | rb | done 2026-12-02 |
| 3 | Settled lines name what it was on and the money (stake lost / payout); size tags `Casino-Win|Loss-S|M|L` and their dial moves unchanged; `[Setback]` variants keep their sentence and gain the bet and money after it | rb | done 2026-12-02 |
| 4 | Void line `[Casino-Void]` (show never aired / net-zero push / death void): the slip came back, nothing spent, naming what never happened. Dial: none — same named exception, explicit `{}` in DIAL_MAP. House-void keeps `[Casino] … window closed before …` (its −3 is unchanged) and gains the bet and money | rb | done 2026-12-02 |
| 5 | `CASINO_PIN` in lib/wakePerception.js matches by tag for `Casino-Win|Loss-*` (ECL text varies), text for bare `[Casino]` and `[Setback]` (old lines) | rb | done 2026-12-02 |
| 6 | Line wording to the builder before the build (sim judgment) | rb | done 2026-12-01 — approved |
| 6c | D1 points over/under with the house line; D2 off-season settle; D3 void reasons | rb | done 2026-12-02 |
| 6b | Text from the ECL (builder 12-01: "may be able to use the ECL to have variables in the events"): pools `casino.bet`, `casino.win`, `casino.loss`, `casino.void`, brace tokens per D5 (`$` slots never draw), picked by the wager's own hash, never `ctx.rng`; the approved sentences are the hardcoded fallback (empty tab = today's wording with the bet named). `source:casino` on the loader whitelist. Rows authored by an apply script, dry-run first; the live append on the builder's go | rb | done 2026-12-02 |
| 7 | Sandbox fire on the exact candidate; read back one placed, one won, one lost, one void line on the citizens' cells and their dial moves; then PROD | rb | done 2026-12-02 |

## Build design (builder 2026-12-01, second and third rulings)

Builder: "Points, we can set an over / under on points, you can code 'the house' to set the lines." / "Placing gets a line just meant it doesn't need to bump a dial but don't mind if it does." / Citizen wakes (whole week loaded, a memory tool) are the next job, not this one.

**D1 Points over/under replaces credits_sign for new slips** (agy F1, F2 folded). MarketId `points_ou`, Side `over:<line>` / `under:<line>`, event = the pilot-for-a-Cycle key (`c<N+1>:POP-…`), odds `CASINO_JUICE` both sides. Settles on the pilot's Cycle total (sum of every aired night's PointsDelta that TargetCycle); a pilot flies two or three nights a Cycle, so the line is a Cycle total too. The house line: the pilot's own mean Cycle total over their last three aired Cycles from C114 on (the progress-meter era; 0/5/10 unlock nights before it are excluded); a pilot with none gets the median of the per-pilot Cycle totals of the last fully aired Cycle (TargetCycle < N+1 with any rows, from C114 on); floor + 0.5. No such Cycle → mishap slip instead. Any null PointsDelta on the settle Cycle → void `points-unread`; a total exactly on the line (two-decimal points can land on .50) → void `even`. Loader: `S.undockedBoard.cycleTotals[pop] = { <TargetCycle>: total, … }` (+ `unread` flag), built in the same pass with no order assumption. Open `credits_sign` slips settle as today.

**D2 / D2b Sports bets follow the season** (builder 12-01; agy F3 folded). A team's phase this Cycle = `S.sportsSeasonByTeam["A's" | "Oaks"]`. In season = set and not `off-season`. Off-season = `off-season`, or absent while the other team is in season (builder 2026-08-27, applySportsSeason: the A's and the Oaks never run a season at the same time). Absent with neither in season = unknown: open slips carry (the three-Cycle stale void stays the backstop), no new slips. Placement: a sports slip goes on the in-season team (`sports:as` / `next-as`, `sports:oaks` / `next-oaks`), odds from that team's record this Cycle; none in season → no sports slip (the market-pick draw is skipped then — a stream change only when no team is in season, stated). Settle: a slip whose team is off-season voids now, reason `season-over`.

**D3 Void carries its reason** (agy F4 folded). Every `VOID_GATE` return carries `reason`: `no-flight` (pilot had no aired rows that Cycle), `no-reading` (the value the slip pays on was blank), `even` (credits net zero; points exactly on the line), `no-winner` (night with no points or credits gained), `points-unread` (any night's points not read — `casinoNightWinner_` returns its reason instead of null), `season-over`, `stale` (past its Cycle, `casinoCycleGate_`, or the three-Cycle backstop), `unknown` (unknown market / family / side). `VOID_DEATH` writes no line. The line names the reason in plain words and says nothing was spent.

**D4 Lines** (agy F3.4, F6.3 folded). Every line written on placement or void sets `ctx.ledger.dirty`. `[Casino-Bet]` at placement; `[Casino-Win-S|M|L]`, `[Casino-Loss-S|M|L]`, `[Setback]` (sentence kept, bet and money after it), `[Casino]` house-void (sentence kept, bet and money after it), `[Casino-Void]` refund. `Casino-Bet` and `Casino-Void` → explicit `{}` in DIAL_MAP, the ruling named there and on the citizenDialMap header's engine.299 rule (so no text word-match ever moves a dial on them). The bet in words (`{on}`): sports `the A's` or `the Oaks` `to win their next game` / `to lose`; points `<pilot> to score over|under <line> points on UNDOCKED`; mishap `<pilot> to have a mishap on UNDOCKED` / `to get through UNDOCKED without one`; night `<pilot> to win UNDOCKED's night`; credits (old slips) `<pilot> to come out ahead|behind on credits on UNDOCKED`; pilot name from the ledger row, `a pilot` if not found; an unparsed slip `a bet`.

**D5 ECL text, no rng** (agy F6 folded). Local helper reading `S.contentLedger.lines` (no dependency on runCivicRoleEngine's `eclPoolLines_`, absent in the casino test harness), weight honoured as tickets, fallback `casino.win.L` → `casino.win` → hardcoded; authored rows avoid the LIFE verbs `deadBranchScan` flags. Pools `casino.bet`, `casino.win`, `casino.loss`, `casino.void` (+ `.S|M|L` on win/loss), brace tokens `{stake}` `{payout}` `{on}` `{why}` filled after the pick (the `$` slot form never draws through `eclPoolLines_`). The pick is indexed by the wager's own id hash, never `ctx.rng` — an empty tab is today's stream draw for draw. Hardcoded fallback = the approved sentences. `source:casino` on the loader whitelist with its `primaryFromTags` branch in the same commit; the generator skips `casino.*` like `lifeEvent.*`. Authored rows by an apply script (dry-run, then the live append on the builder's go).

**D6 Pin.** `CASINO_PIN` matches settled lines by tag (`Casino-Win-*`, `Casino-Loss-*`) and keeps the text match for bare `[Casino]` / `[Setback]` lines already written.

**Tests and mirror** (agy F5). `scripts/casinoLedgerEngine.test.js` and `scripts/sportsWeekRecord.test.js` sentence asserts move with D4 in the same commit; fixtures carry `sportsSeasonByTeam`. `scripts/casinoLedger.js` (the Node mirror) gains the reason, points and line helpers or is named as not mirroring them. Expected shift (agy F7): points slips settle where credits slips pushed at zero, so more settled bets, money and Dial_Moves rows per Cycle.

## Acceptance

1. A citizen who bets at fire N has a `[Casino-Bet]` line on their own cell naming the bet — proven by sandbox readback.
2. Settled and void lines name the bet and the money; dial moves per size unchanged — sandbox readback against Dial_Moves.
3. Owed-wake pins still match (new and old lines) — unit check plus one owed casino wake read after live.
4. No reporter interview after live meets a denial of a ledger bet the citizen made — read on the first live cycle's interviews naming a bettor.

## Changelog

- 2026-12-13 (engine-sheet, S861) — C120 read: the 'bet lines absent' note (C120 close) read LifeHistory_Log; the casino engine writes the line to the citizen's own ledger cell only (`casinoLedgerEngine.js:1072,1327` and the settle path), as Acceptance 1 states. Live cells at C120 (Y3C16): 30 `[Casino-Bet]`, 9 `[Casino-Loss-*]`, 5 `[Casino-Win-*]` = 30 placed, 14 settled on Casino_Ledger; C119 (Y3C15): 14 bet, 6 lost, 5 won, 52 void. Acceptance 1, 2, 4 met on live; 3 (one owed casino wake read) at C121.

- 2026-12-12 (engine-sheet) — Acceptance 4 read on C119's interviews: one bettor asked about a bet (Leighton, business desk); he owned it, stake and pick as the ledger has them. No denial. Detail in the C119 gap log.

- 2026-12-01 — Row claimed on the builder's word; read of current code and the Brim case recorded above. [research/build]
- 2026-12-01 — Task 1 read: the line reached him and said nothing. Jordan Velez's interview of Brim ran as an own-life wake (scripts/cron-desk-run.js :559 → scripts/citizenVoice.js wakeForInterview :200). His "Real things from your life recently" block is the ledger LifeHistory tail (lib/wakePerception.js lifeTailOf :616, no pins on an interview wake); recomputed from the C118 snapshot it is five Y3C14 lines, the last `[Casino-Loss-L] the slip came back empty`. Nothing in it says he bet, on what, or $253 — and C117 holds only `[Undocked-Audience] made a night of it for UNDOCKED` (placement writes no line). The question ("You staked $253 on an undocked wager…") ends "If the question assumes something that has not happened to you, say so plainly", so with no bet on his own record he denied it. The reporter's facts (Casino_Ledger row) never reach the citizen (own-life packet). Fix = Tasks 2–4: the line itself carries the bet. Also found: engine.299 (builder 2026-10-18) — every logged line moves a dial or is not written (utilities/citizenDialMap.js header); Task 2's "no dial" placement line and Task 4's void line conflict with it → builder's call with the wording (Task 6). Content-rule words to avoid on new lines: "the window paid", "slip came back empty", "window closed before", "lost money", "invest", "windfall", "reward". [research/build]
- 2026-12-01 — Builder ruling: "Placing the bet and the refund should be the exception here, the wording works and may be able to use the ECL to have variables in the events." Wording approved (placed / won / lost / never-aired, all five bet kinds named). Placement and void move no dial — a named exception to engine.299. Task 6b added: the lines draw from Event_Content_Ledger pools with the bet's own variables. [research/build]
- 2026-12-01 — Advisor read before the cut: ECL `$` tokens never draw through `eclPoolLines_` (use `{stake}` braces, filled after the pick; `casino.*` skipped by the generator like `lifeEvent.*`); a text draw must not touch `ctx.rng` (pick from the wager's own seed); `VOID_GATE` has several causes, so the void line must carry the reason; void-death gets no line; bet lines fall out of the five-line wake tail within a week (sports slips carry up to `CASINO_VOID_AFTER` = 3 Cycles in the off-season). Builder answers: "Say the reason but also credits is the wrong thing to wager on as the standings are not in order of credits" (the board ranks on points since research.31; `credits_sign` still pays on credits) — and "We need to set this to where when As and Oaks go into offseason any open bets settle, so a bet really should only be mentioned when it wins or loses tbh, that events should always be loaded in the same week, the citizen cycle events all should load and we should be offering them a tool for their memory as well." Open with him: placement line kept or dropped; the replacement for the credits market; whether the whole-week load and the memory tool (every wake, not only bettors) are a new row. [research/build]
- 2026-12-01 — Builder: points over/under with the house setting the line replaces the credits bet; placing writes a line, no dial needed; citizen wakes next. Build design D1–D6 written. [research/build]
- 2026-12-01 — Builder approved D2b: sports bets go to whichever team is in season (Oaks now, A's when baseball returns); open bets on a team entering its off-season refund that week. Found: 49 A's slips open in the A's off-season while the Oaks play with no market. [research/build]
- 2026-12-01 — agy plan review (`output/antigravity/2026-12-01-review-engine373-plan.md`, REWORK, 7 findings) checked against code and data: F1 confirmed on live Undocked_Feed (C115–C118 pilots fly 2–3 nights, Cycle totals 35–49 vs night median ~10–25); F2 order/tie confirmed; F3 confirmed (keys `A's`/`Oaks`; no World_Config override row live); F4 void list confirmed; F5 asserts confirmed; F6.3 confirmed (placement and gate-void never set `ctx.ledger.dirty`); F7 noted. All folded into D1–D5. [research/build]
- 2026-12-01 — Builder approved the 14 ECL casino lines ("yeah these work"); append after PROD carries source:casino. Stakes read on live for him: 292 slips, 210 distinct amounts, $23–$2,000, median $282 — sized by the bettor's pay and posture (casinoStake_), not a flat amount. [research/build]
- 2026-12-02 — Built (`f053a7ef4`, house-line fix `d3204dd12`), benched (control vs candidate from live C118: money identical, same bettors and stakes, lines on every bettor; exact candidate re-benched), LIVE stage 99 @234; 14 ECL rows live. Acceptance 1–3 met on the bench; 4 is the C119 read (ROLLOUT §2). [research/build]
- 2026-12-02 — Advisor read before done, each checked: stage 99 + the live ECL rows benched (variants draw, no generator leak, dice held); one points slip settled end to end (planted, won $183); real C116–C118 Oaks feed settles through `casinoParseSports_(…,'oaks')`; the newsroom's bet facts said 'lost on undocked (yes)' / 'sports (win)' — now the bettor's own words (three slice builders); dead-branch scan reads LifeHistory_Log and six emitters, the casino writes neither; pin test on new-form lines. Until the citizen-wakes job, a bet line is in a citizen's wake view only while it is among their last five lines. [research/build]
- 2026-12-02 — Brim (builder): "Let's it stand" — the published C118 dispute stays as canon (no edit to his line or the piece; his ledger slip is right). Input for the citizen-wakes job: a citizen's own-record tool that reads their Casino_Ledger slips would let a later follow-up meet the slip in his own record. [research/build]
