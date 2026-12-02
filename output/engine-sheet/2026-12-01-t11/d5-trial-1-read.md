# D5 trial wake 1 — read (pipeline.110 Task 11; engine-sheet, 2026-12-01)

Run: `node scripts/cron-civic-run.js --stage=datawake --office=COUNCIL-D5 --no-write --seat-template` (builder's go 2026-12-01: "yes"), C118, deepseek-v4.1-flash, nothing saved. Raw: `d5-trial-1.out`. Old-path wake beside it: `output/cron-civic/datawake/civic-office-council-d5_2026-11-26.json`.

| | Old path, Thu 11-26 | Seat template, trial 1 |
|---|---|---|
| Handed | persona files + old pack + a code-picked pulse | sheet line, job sentence, memory (8), 8 records, task |
| Tools used | none (one `work` move on INIT-002) | memory_recall; record_read (Mara's question); ask_worker City Manager; ask_worker Deputy Mayor (Econ) |
| Moves | work INIT-002 | none |
| Figures not handed or read | — | none |
| Subject | D3/OARI record, "dates on paper", D5 audit, Baylight review | Mara's question on INIT-007: the placement "contribution", its filing and receipt |

**What held:** she read before speaking, asked two workers and used what they answered; every figure she gave is on her record or in their answers (86 applied / 31 placed / 40 intake / 15 screened out from her own page; Coliseum Way Builders and Hegenberger Concrete & Steel hiring, from the Deputy Mayor); she refused to claim a filing that does not exist; nothing told her what to say.

**Correction (2026-12-01, the planner's read, checked by es at `seatWake.js:292-297`):** her wake shows only the Address and Why of Mara's block (`askAndWhy`), not Acceptance; D5's Address alone asks for the filing and its handoff record.

**Misaligned — the job:** the whole wake went to paperwork — a "publishing office", a "format", a "dated submission reference". Its source is not the seat template: Mara's C118 directive to D5 (`output/mara-directives/mara_directive_c118_AUTO.txt:34-40`, Acceptance: "The district extract with actual participating organizations, reporting periods, intake and placement figures, and a dated submission reference…") and INIT-007's own NextScheduledAction ("Confirm the publishing office; publish the gap analysis and adjustment plan with district reviews, owners, dates and next checkpoint"). That is the filing loop the builder named old code (2026-11-30: "There is no active mechanism to track "filed" paperwork, that's the old code"). Same on the old path (11-26: "filing written next dates on the D5 audit").

**Misaligned — the answer:** her reply is addressed to Mara but went into her statement; she did not call `answer`, so Mara's record shows the question unanswered. The tool was offered (her pack held the question). The tool's description does not say that only it puts a reply on Mara's record.

**Speech, not gated (recorded):** "What I am doing about it, this cycle, in writing" lists acts no move filed; the City Manager's answer says he "asked the City Clerk to confirm that in writing" — an act on no record (a worker answer is kept nowhere).
