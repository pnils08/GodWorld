# engine.404 bench — small visits to care (SANDBOX 1004, 2026-12-12 19:03–19:37, research-build)

Base PROD stage 129 (@264). Candidate = stage 129 + 15 engine files at `b994ebeea` (13 changed, 2 new); pushed trees byte-checked (`bench-pushed-base.sha256`, `bench-pushed-cand.sha256`). Kit: `run.sh`, `push.sh`, `fire.sh`, `plant.js`, `read.js`; log `logs/run.out`. Bench restored to stage 129, resynced, fire record cleared.

| Arm | Code | Setup | Verdict | New errors | Census rows (visit) | Visit city total / followed | Hospital city: admissions, in care, beds |
|---|---|---|---|---|---|---|---|
| a | base | C120 | PASS | 0 | 216 (0) | — | 308, 614, 613 |
| b | cand | dial 0, no lines, C120 | PASS | 0 | 264 (48) | 1 / 1 (the ambulance's small call) | 308, 614, 613 |
| c | cand | dial 0.001, 50 lines on the bench ECL, C120 | PASS | 0 | 264 (48) | 416 / 2 (1 walk-in, 1 small call) | 308, 614, 613 |
| d | cand | C121 on c's state | PASS | 0 | 264 (48) | 415 / 0 | 311, 619, 618 |

**Acceptance 1 (a vs b).** One named small ambulance call that Cycle (P1 case). Every cell difference across all 93 tabs, read: wall-clock stamps (Simulation_Ledger LastUpdated, Citizen_Archive LastUpdated, WorldEvents_Ledger Timestamp, Story_Hook_Deck HookId, Initiative_Tracker LastUpdated, Riley_Digest), and the expected ones — that person's page line `[Care-Visit]` for `[Health]`, TraitProfile, the LifeHistory_Log tag, the Chaos_Cars PrimaryMetric, the Dial_Moves "Why" word; World_Config +1 row (the dial), Carry_Forward_Store +1 (visit carry), Care_Justice_Census +48 visit rows. No outcome moved: same hospital, crime, ledger statuses and events.

**Acceptance 2 (c).** 416 visits (≈ 417 planned at 0.001), every hood its share. One named walk-in: Latasha Owusu (POP-00871, Lake Merritt), a cold, seen at Oakland Hospital — page line `[Care-Visit]` with an approved line, log row with kind and place (PlaceId BIZ-00015), Status Active, no Hospital_Ledger row. Hospital admissions, in care and beds equal to a.

**Acceptance 3 (d).** Second week reads c's carry: 415 visits, none followed this week (≈ 1 in 3 weeks has no named walk-in at this rate). Hospital numbers move as base weeks do.

**Acceptance 4 (readers on c's data, the real kit and Lives code):**
- Health desk: "Treated and sent home the same week, citywide this cycle: 416 — Downtown 26, Temescal 26, Jack London 24, … KONO 5" and "Latasha Owusu (Lake Merritt) — treated and sent home: a cold, seen at Oakland Hospital".
- Lives thread: "dragged through a foggy, runny-nosed morning, got sent home to rest, and spent the night propped high on soft pillows — seen at Oakland Hospital, home the same week".
- Hospital trail unchanged: 308 admissions, 614 in care, 613 beds.

Engine log lines were not parsed from Engine_Run_Log by `read.js` (record shape); the facts above are read from the tabs.
