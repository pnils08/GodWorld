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
| 2 | Placement line `[Casino-Bet] …` naming the market, side and stake. Dial: none — builder's named exception to engine.299 (12-01); `Casino-Bet` sits in DIAL_MAP as an explicit `{}` with the ruling on it, so CONTENT_RULES never reads its text | rb | not started |
| 3 | Settled lines name what it was on and the money (stake lost / payout); size tags `Casino-Win|Loss-S|M|L` and their dial moves unchanged; `[Setback]` variants keep their sentence and gain the bet and money after it | rb | not started |
| 4 | Void line `[Casino-Void]` (show never aired / net-zero push / death void): the slip came back, nothing spent, naming what never happened. Dial: none — same named exception, explicit `{}` in DIAL_MAP. House-void keeps `[Casino] … window closed before …` (its −3 is unchanged) and gains the bet and money | rb | not started |
| 5 | `CASINO_PIN` in lib/wakePerception.js matches by tag for `Casino-Win|Loss-*` (ECL text varies), text for bare `[Casino]` and `[Setback]` (old lines) | rb | not started |
| 6 | Line wording to the builder before the build (sim judgment) | rb | done 2026-12-01 — approved |
| 6b | Text from the ECL (builder 12-01: "may be able to use the ECL to have variables in the events"): pools `casino.bet`, `casino.win`, `casino.loss`, `casino.void`, slot tokens `$STAKE` `$PAYOUT` `$ON` filled by the casino engine; drawn by urn per Cycle; the approved sentences are the hardcoded fallback (empty tab = today's wording with the bet named). `source:casino` on the loader whitelist. Rows authored by an apply script, dry-run first; the live append on the builder's go | rb | not started |
| 7 | Sandbox fire on the exact candidate; read back one placed, one won, one lost, one void line on the citizens' cells and their dial moves; then PROD | rb | not started |

## Acceptance

1. A citizen who bets at fire N has a `[Casino-Bet]` line on their own cell naming the bet — proven by sandbox readback.
2. Settled and void lines name the bet and the money; dial moves per size unchanged — sandbox readback against Dial_Moves.
3. Owed-wake pins still match (new and old lines) — unit check plus one owed casino wake read after live.
4. No reporter interview after live meets a denial of a ledger bet the citizen made — read on the first live cycle's interviews naming a bettor.

## Changelog

- 2026-12-01 — Row claimed on the builder's word; read of current code and the Brim case recorded above. [research/build]
- 2026-12-01 — Task 1 read: the line reached him and said nothing. Jordan Velez's interview of Brim ran as an own-life wake (scripts/cron-desk-run.js :559 → scripts/citizenVoice.js wakeForInterview :200). His "Real things from your life recently" block is the ledger LifeHistory tail (lib/wakePerception.js lifeTailOf :616, no pins on an interview wake); recomputed from the C118 snapshot it is five Y3C14 lines, the last `[Casino-Loss-L] the slip came back empty`. Nothing in it says he bet, on what, or $253 — and C117 holds only `[Undocked-Audience] made a night of it for UNDOCKED` (placement writes no line). The question ("You staked $253 on an undocked wager…") ends "If the question assumes something that has not happened to you, say so plainly", so with no bet on his own record he denied it. The reporter's facts (Casino_Ledger row) never reach the citizen (own-life packet). Fix = Tasks 2–4: the line itself carries the bet. Also found: engine.299 (builder 2026-10-18) — every logged line moves a dial or is not written (utilities/citizenDialMap.js header); Task 2's "no dial" placement line and Task 4's void line conflict with it → builder's call with the wording (Task 6). Content-rule words to avoid on new lines: "the window paid", "slip came back empty", "window closed before", "lost money", "invest", "windfall", "reward". [research/build]
- 2026-12-01 — Builder ruling: "Placing the bet and the refund should be the exception here, the wording works and may be able to use the ECL to have variables in the events." Wording approved (placed / won / lost / never-aired, all five bet kinds named). Placement and void move no dial — a named exception to engine.299. Task 6b added: the lines draw from Event_Content_Ledger pools with the bet's own variables. [research/build]
- 2026-12-01 — Advisor read before the cut: ECL `$` tokens never draw through `eclPoolLines_` (use `{stake}` braces, filled after the pick; `casino.*` skipped by the generator like `lifeEvent.*`); a text draw must not touch `ctx.rng` (pick from the wager's own seed); `VOID_GATE` has several causes, so the void line must carry the reason; void-death gets no line; bet lines fall out of the five-line wake tail within a week (sports slips carry up to `CASINO_VOID_AFTER` = 3 Cycles in the off-season). Builder answers: "Say the reason but also credits is the wrong thing to wager on as the standings are not in order of credits" (the board ranks on points since research.31; `credits_sign` still pays on credits) — and "We need to set this to where when As and Oaks go into offseason any open bets settle, so a bet really should only be mentioned when it wins or loses tbh, that events should always be loaded in the same week, the citizen cycle events all should load and we should be offering them a tool for their memory as well." Open with him: placement line kept or dropped; the replacement for the credits market; whether the whole-week load and the memory tool (every wake, not only bettors) are a new row. [research/build]
