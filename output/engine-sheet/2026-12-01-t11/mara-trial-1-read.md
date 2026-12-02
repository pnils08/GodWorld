# Mara trial directive 1 — read (pipeline.110 Task 11; engine-sheet, 2026-12-01)

Run: `node scripts/cron-civic-run.js --stage=directive --dry-commit --trial --cycle=118` (builder's spend unlock 2026-12-01), on main at `23f37266a`, gpt-6.1-sol, one attempt, $0.48 billed. Written under `output/engine-sheet/mara-trial/` only; `output/mara-directives/` and `output/cron-civic/` listed and hashed before and after — unchanged. Kept: `mara-trial-1-directive.txt`, `mara-trial-1-manifest.json`, `mara-trial-1.out`. Beside it: the live `output/mara-directives/mara_directive_c118_AUTO.txt` (written the old way, same Cycle).

| | Live C118 (old) | Trial (new) |
|---|---|---|
| Blocks | 12 + Not directing | 12 + Not directing |
| Acceptance line | every block | every block (optional now; she still wrote it) |
| "fil(e/ed/ing)" | 17 | 13 |
| "submission" | 4 | 3 |
| "publish…" | 8 | 9 |
| "clerk" | 7 | 5 |
| "receipt" | 2 | 1 |
| "audit" | 5 | 3 |
| "past due / overdue / deadline" | 3 | 2 |
| "handoff" | 2 | 3 |
| Tools | — | memory_recall (29,080 chars), sheet_read ×6, promise_record ×4 |

**The change did not move her.** The D5 block is the same question ("Supply the inspectable D5 intake-and-placement contribution and its submission or attempted-handoff record … or a receipt"). Ten of twelve blocks ask for a filing, a reference, a publication or a Clerk record.

**Where the paperwork still reaches her (from her own Why lines; what was handed is in code):**
- The seats' and directors' own Sunday statements (old packet, old personas): "you are filing the district contribution to Planning", "both review dates as filed", "published at the Authority document desk".
- The Mayor's close ("refers INIT-014 for Clerk verification", "leaves INIT-007's publisher unresolved").
- Her open promise record (P-36f7…, P-d944…, P-2569…, P-b6ca…, P-f608… — filing promises) and her last three directives.
- Her own memory (29,080 chars recalled).
- The tracker's next-step text and milestone notes, which she was **not** handed: "the live tracker still dates scope, outreach and Clerk-verified filing to Cycle 118", "its milestone notes … still withhold an outcome", "the live tracker schedules publication for Cycle 119". Source not proven — `sheet_read` ×6 or memory; the tool trace keeps no arguments (`staged.trace` holds tool name and result size only).

**Misaligned — made by this build:** "the supplied council-floor record says no motion was brought or voted" is used in the D2 block against INIT-009's recorded 5–4 vote. The line "The council floor is not open: no motion has been brought or voted." is true of motions and reads to her as "the council voted nothing". With the floor off it hands her a contradiction with the old path's votes.

**What it proves:** the trial path is safe; the new brief, optional Acceptance and trimmed tracker lines run clean (0 rejected blocks). **What it does not:** that Mara stops chasing paperwork. The feed is the world's own record — the Sunday session's statements, the promises already on file, her memory — and her own read of the sheet.
