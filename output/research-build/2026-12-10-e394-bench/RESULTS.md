# engine.394 Task 1 bench — RESULTS (2026-12-10, research-build)

SANDBOX 1004, two C120 fires, each from a fresh live sync (C119) + the feed seed + the three plants (`plantfeed.js`): arm (a) PROD stage 114 (`bench-pushed-base.sha256`), arm (b) + the six e394 files at `ade27402b` (`bench-pushed-cand.sha256`). Pre snapshots identical in all 92 tabs. Both fires PASS, 0 new Engine_Errors (10 → 10). Final sync back to live C119, fire record C120 cleared. `read.js` → all checks pass:

| # | Prediction | (a) PROD | (b) candidate | Verdict |
|---|---|---|---|---|
| P1 | Riley_Digest C120 Sports | "E394Q1ANGLE Does Ty Jerome start… \| E394PUB … \| Oaks — game-result — E394Q2NOTE …" | "E394PUB Reaves scores 31… \| (the live rumor) \| (the seeded A's row)" | as predicted |
| P2 | carry-forward PREV_EVENING C120 | question text present | none | as predicted |
| P3 | TV slate | (this draw named Ty Jerome from the public rumor) | "The Elias Varek (Owner, Civis Systems) Interview" — one person; no Shepard / Abraham | as predicted |
| P4 | Question lines | Wilson Shepard, Elliot Abraham | the same two, same text | as predicted |
| P5 | game night | 17 `Sports-Fandom-Down-S … streak:L1` lines + Household-GameNight-Loss — a loss night off the question row on a winning week | 15 `Sports-Fandom-Up-S … streak:W5` + Household-GameNight-Win | as predicted — the live defect shown |
| P6 | other tabs | `tabdiff.js a-post b-post`: 61 identical + 2 time-only; every Phase 2–4 output equal (Chaos_Cars, Crime_Metrics, Transit_Metrics, Cycle_Weather, Care_Justice_Census, Hospital_Ledger, Judicial_Ledger, City_Treasury, Engine_Errors, Oakland_Sports_Feed); 29 tabs differ from Phase 5 on — the game-night pool changes the rng stream (the engine.387 class attribution) | as predicted |
| P7 | Engine_Errors | 10 → 10 | 10 → 10 | PASS |
| P8 | verdict | PASS 178 s | PASS 178 s | PASS |

PROD: main fast-forwarded to `50f6669c5` (e394 + main merged in its worktree); stage 115 @250 pushed 09:04 CST, pull-back byte-identical to `bench-pushed-cand.sha256` (manifest `../2026-12-10-e394-prod/stage115.sha256`).
