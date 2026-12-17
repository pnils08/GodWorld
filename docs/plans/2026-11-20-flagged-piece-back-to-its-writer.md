---
title: Flagged Piece Back To Its Writer Plan
created: 2026-11-20
updated: 2026-11-20
type: plan
tags: [pipeline, draft]
sources:
  - scripts/cron-desk-run.js runWrite (gate → staged / flagged, :3300–3360), runWake (:3638), the :3735 route
  - scripts/cron-rhea-gate.js (verdict: pass, flags, summary, review; contractScore: opened / closed / purposeMet / inTarget, short, score, max)
  - docs/plans/2026-10-11-media-extension.md §pipeline.77, §pipeline.79, §pipeline.83
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.114"
  - "[[2026-10-11-media-extension]] — pipeline.77 reward loop, pipeline.83 failure review"
---

# Flagged Piece Back To Its Writer Plan

**Builder's words (2026-11-19/20):** "All crons get failed articles returned to them already" · "there are tons of record and plans about grading and improving them . Why do you think they get graded ? Why do you think they get stages fk flag ? … didn't finish the build" · earlier the same night: "anything capped is garbage and serves no one".

**Goal:** a piece the gate flags goes back to the journalist who wrote it, with everything the gate found and its grade; he fixes that piece and it is gated again — the flagged stage is where that happens, not where the piece stops.

**Rows:** pipeline.114 · **Owner:** research-build

**Reverted 2026-11-20, before any live run.** The shell run's one finding was wrong: the quote the gate called fabricated is on Wilson Shepard's own page (`cp-POP-01022-c116-midday-tue`, "The rankings are a nice feather, but they don't win us a single possession."), and the fix cut it. The gate does not read a citizen's page, so a quote taken from one reads to it as invented — a send-back turns that wrong finding into an order. Nothing goes back until the gate's findings are right.

## Read (2026-11-20)

| What | Code / record |
|---|---|
| The live write path | crontab 18:15 `cron-desk-run.js --stage=write --fanout` → `runFanoutStage` → `runWrite`. The gate runs once (`cron-rhea-gate.js`, Rhea verdict + contract score); pass → `staged/`, fail → `flagged/` with `<stem>.flags.json`. Nothing reads a flagged piece back to its writer (grep 2026-11-20: no reader of `flagged/` outside delivery, the daily router's count, the digest, the reconciler) |
| What a flagged piece does today | posted to Discord 18:45 marked GATE-FLAGGED with at most five findings (`deliver-articles.js`); counted (daily router, newsroom digest, cron feedback); its grade goes onto the journalist's page for his next, different piece (pipeline.77 mechanism 3); read by hand in the Saturday failure review (pipeline.83: whose failure — auditor / packet / reporter / quote-source) |
| Why grading exists | builder 2026-10-15: best of the week printed Saturday, print earns usage toward tiers, "identifies which cron is carrying out the task best". Scoreboard `output/cron-compare/reward-loop-c<N>.jsonl` (C114 40 rows, C115 38, C116 27) |
| How they improve today | pipeline.77 (builder 2026-10-14): the rubric the writer sees is the rubric that judges (1); the grade rides his page into the next wake (3). Group avg 2.86 → 3.80 → 4.00 C111–C113. Two drafts per piece dropped (builder 2026-10-29: "Why would I need two drafts of an article") |
| What this is not | the repair pass removed 2026-10-25 ("gate the facts, not the color"): a code rewrite that wrote the reporters strict to the Packet. Here the journalist fixes his own piece against the gate's findings; the gate still judges facts against the ledger and the citizens' own words, never color |
| Cost (pipeline.77 costing, 2026-10-29) | a draft ~$0.045, gate + contract judge ~$0.0125 — one return ≈ $0.06 a flagged piece; C116 write run flagged 1 of 7 |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | `runWrite`: on a gate fail, the same writer seat (same package, model, state) is called again with its own draft, every flag the gate returned (all of them, no cut), the Rhea summary, and the contract score with what fell short — told: this is your piece, the desk sent it back, fix what is named | rb | built 2026-11-20 — `lib/sentBack.js` (findings, note, the writer's block), `cron-desk-writer.js --sent-back`, `runWrite` gates through `gateDraft()` and loops before the route |
| 2 | The fix is gated again by the same gate. Pass → `staged/` as today, its sidecar carrying both verdicts (first draft, fix). Fail → back again while each fix clears findings the one before carried; a fix that clears none stops the return and the piece stays in `flagged/` with every round on file — the stop is progress, not a count | rb | built 2026-11-20 — `goesBack`: a fix with as many findings as the piece before ends it; a fail with nothing named (no verdict) does not go back; a writer error or an unchanged fix keeps the piece as filed. Each round kept as `<stem>.sent-back-<n>.md` + `.json` |
| 3 | The scoreboard row (`reward-loop-c<N>.jsonl`) carries each round: first-draft grade and gate result, each fix's, findings cleared — so improvement shows per journalist and model, on the same piece | rb | built 2026-11-20 — `sentBack` on the scoreboard row (round, findings, score, gate result), the `.wake.json` record, the staged sidecar, the flags file |
| 4 | Delivery and counts read the final state: a piece that passed on its fix posts as published-track with "fixed after the desk sent it back"; a piece still flagged posts every finding, not five | rb | built 2026-11-20 — every finding; findings past Discord's 2,000 characters ride at the top of the attached piece; "sent back to the writer N times; fixed and passed / still flagged" |
| 5 | `runWake` (:3638) and the :3735 route: read whether any cron still runs them; if one does, the same return; if none, say so here | rb | read 2026-11-20: neither runs from a cron (the `--wake` crontab line is commented "old"; the live write is `--stage=write --fanout`) — the return is in `runWrite` only |
| 6 | Tests on the return and the stop; one shell run on a C116 flagged piece (no publish); then live on the next 18:15 write run | rb | tests 2026-11-20: `lib/sentBack.test.js` 26, `scripts/deliver-articles.test.js`; `node scripts/run-tests.js` 349/349. Shell run 2026-11-20 (builder: "Yes"), `output/test-shell/20261120-004035-tamsin-pruitt-sentback/`, Tamsin's C116 piece flagged 11-19: the real gate on it through the new `gateDraft` — flagged, 1 high finding (a quote put on Wilson Shepard not in his record), 3/3; sent back with that finding (`--sent-back`, the writer's own seat: Sonnet 5.5, 6 tool calls) — the quote is gone, the rest kept, 1,451 → 1,282 words; gated again — pass, 0 findings, 3/3, staged in the shell. Cost: writer 59,905 in / 4,818 out ≈ $0.17, two gates $0.031. The loop's own control flow (the `while`) did not run in the shell — a re-gate keeps the writer out by design; live: Fri 2026-11-20 18:15 |
| 7 | **The gate finds a citizen's real page quote (first, before the send-back returns).** Read 2026-12-10: of 5 speech findings on file, 4 were the citizen's own written words — Varek's journal (C117, fixed pipeline.111), Wilson Shepard (C116, Tamsin; her seat's gate is off since), Daniela Kapoor (C118, Jax), Delia Vargas-Ruiz (C119, Jax). Cause for Jax: his record's page facts name the page by the store's doc id (buildJaxRecordSlice.js:44), the gate's loader resolved only `cp-…` custom ids — 96 page facts on his C119 manifest, 0 shown. `cron-rhea-gate.js`: `pageLinesFromManifest` resolves doc id, custom id, bare custom id; shows only the pages of owners the draft names; `clearOwnPageSpeech` — a speech finding whose every quoted span is word for word on the named citizen's shown page is cleared on the record (severity `cleared`, page id), the model's pass recomputed. Proof: suites; the real gate replayed on the C119 and C118 Jax drafts (0 speech findings), two controls that must still flag (one word changed; the line on another citizen). | rb | **done** 2026-12-10, merged to main (`e3f41246f`), live from the Fri 12-11 18:15 write. Added on the replay: shown the page, the model passed Delia's quote with its words changed 3 runs of 3 — word for word is now a machine check (`alteredPageQuotes`: high `page-quote-altered`; a grammar word dropped or swapped is a low `page-quote-loose`; owner named in the paragraph or the one before; bar 75%). A cleared finding leaves `flags` (kept as `clearedFlags`). Replay on the real gate: Jax C119 7/7 pass, C118 5/5 pass; changed-words control held 4/4 by the machine check; other-citizen control held 3/3 (the model). 98 saved C116–C119 drafts: 0 findings as the gate sees them. Shell `output/test-shell/20261210-p114-gate-replay/`. Read owed: Jax's next gated piece — page lines above the two journal lines, no false hold. |

## Acceptance

1. A flagged piece on a live write run goes back to its writer with every finding, and the fix is gated — proven by the run log and the piece's sidecar.
2. The scoreboard shows the first-draft and fixed grades for that piece.
3. A fix that clears no finding ends the return; nothing loops.

## Builder's call

- Ruled 2026-12-10: **"Flagged only"** — only gate-flagged pieces go back; a below-full grade rides the writer's page as today.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|

### Needs proof

| # | Item | Held by | Proof |
|---|---|---|---|

### New concepts

| # | Item | Held by | Sources |
|---|---|---|---|

## Changelog

- 2026-12-11 (research-build S849) — First live write with the send-back (Fri 12-11 18:15, closed 18:22): 8/8 staged, 0 flagged, graded 8 avg 3.0/3 — no piece went back, so no round to read. Jax next writes Wed 12-16; the read moves there (`output/research-build/2026-12-11-p114-read/read.js <since>`).
- 2026-12-10 (research-build) — Builder: **"I think we stop flagging quotes as there isn't enough evidence that's a failure to be failing them and teaching the what they did correctly was wrong"**. Merged: the gate's model no longer gates quotes — one line in each prompt, and any quote finding it still returns is set aside off the findings list (`quoteFindingsNotGated`). Code still gates a shown page line quoted with its words changed and the INTAKE quoted-source backing. Replay: Jax C119 / C118 pass, 0 quote findings returned; changed-words control held by code; Delia's line put on Daniela Kapoor is no longer held as a quote (held 1 run of 2 as a role contradiction) — the known cost of the ruling. A quote made from nothing has no gate until code can check it.
- 2026-12-10 (research-build) — **The send-back re-landed, merged to main (`fe7fa5c57`), live from the Fri 12-11 18:15 write.** Re-read as a fresh diff on today's write step (Tasks 1–6 as built 11-20, with these changes): the note reaches the seat prompt (24 of 28 live seats; the first build handed it only to the desk prompt); "fix what the desk named and nothing else" (shell 1: quote restored, two unflagged paragraphs dropped; shell 2: 17 of 19 paragraphs word for word, the changes the three restored words and Delia's INTAKE role mentioned → quoted-source — she is in the W2 quotes, backed); each round records failing findings and paragraphs kept; the stop rule counts failing findings, not notes; a wall finding carries the sentence it hit. Shell (`output/test-shell/20261210-p114-sendback-*`): held → sent back → fix PASS → staged; writer-failed and unchanged-fix both leave the piece as filed, flagged, rounds on the flags file. ≈ $0.22 and 30 s a round on Jax's seat. 15 suites that load the write script pass.
- 2026-12-10 (research-build) — Every held piece on file read (9): the model wrong on 5 (four page / journal quotes; Marbury C116 — his Benji Dillon line 10-8, 4.43, 150.1 IP is the True Source card's, the gate's "canonical" 9-8, 4.61, 140.2 is the C116 Oakland_Sports_Feed row's own Stats cell, carried by world_summary_c116.md :240 — the feed row and the card disagree; the builder names the cards the clean store), half right on 1 (Talia C118: she wrote Adash Stanley 20, the gate said 22, the ledger's BirthYear 2021 makes 21), code checks right on 3 (packet-narration ×2, an INSTITUTIONAL citizen quoted). Builder: **"Agree"** — a piece goes back only when everything failing it is a code check (`SEND_BACK_MODEL_FINDINGS = false`, lib/sentBack.js); on sending back everything: "Yes but if it can't cover the quotes we need to stop gating on it"; the stat stores: "The clean store is already created" (Drive folder `13Ft4uQxLKiTeymKIKpfeIktfnKmyG0sB` = TrueSource_Cards: As, Oaks, Oakland_Stats_Book; already read by scripts/gridironCards.js and scripts/ingestPlayerTrueSource.js → output/gridiron/cards.json, output/player_truesource_mirror.json) — engine.394 Task 5 measures the other stores against it; the gate judging a stat against a card over a feed row is that task's design. Reads owed: the first live round (kept count; a grok / luna seat); Jax's next gated piece.
- 2026-12-10 (research-build) — Task 7 merged (`e3f41246f`) on the builder's spend unlock: suites pass, replays and controls as in the task cell. The clear path (`clearOwnPageSpeech`) fired 0 times live — with the page shown the model stopped flagging — so it is unit-proven only. Next: the send-back re-lands as a fresh diff on today's `runWrite` ("Flagged only").
- 2026-12-10 (research-build) — Task 7 built on p114-gate-page: 4 of the 5 speech findings on file were the citizen's own page or journal words; Jax's page facts never resolved at the gate (doc id vs custom id). Not yet run — spend guard. After it: the send-back re-lands as a fresh diff on today's `runWrite`, not a revert of the revert.
- 2026-12-10 (research-build) — Builder's call ruled: "Flagged only". Next: the gate finds a citizen's real page quote (Jax / Delia C119), then the send-back returns.
- 2026-11-20 (research-build) — Reverted (the build commit): the gate flagged a real quote from Wilson Shepard's page and the fix cut it. Builder: "never checked if it was wrong". Next: the gate reads the citizen's page.
- 2026-11-20 (research-build) — Shell run on Tamsin's flagged C116 piece: sent back with its one finding, the fix passed the gate 0 findings, 3/3; ≈ $0.20. A round on a Sonnet seat is ~$0.18, not the ~$0.06 average.
- 2026-11-20 (research-build) — Tasks 1–5 built, flagged pieces only (the builder's call still open); tests 349/349; live from Fri 18:15. A write run takes ~7 min, Discord 18:45: a few rounds still land.
- 2026-11-20 (research-build) — Plan written from the builder's words and the pipeline.77 / .79 / .83 records; nothing built. Sent for one review before the build.
- 2026-12-14 (research-build S861) — First send-back round: 18:15 write, Carmen Delaine's civic piece held on the displacement-frame blocker (eviction), sent back once, 21 of 22 paragraphs kept, staged without the word (contract 3/3, rheaPass null in the round record). Acceptance with the Rhea gate flagging a piece still unproven. Read Wed 12-16: Jax.
