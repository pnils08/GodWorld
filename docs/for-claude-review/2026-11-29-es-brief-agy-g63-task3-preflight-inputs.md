# agy brief — governance.63 Task 3 (part): pre-flight reads the mint queue, its notes, the time budget (engine-sheet, 2026-11-29)

**Read-only. Write only `output/antigravity/2026-11-29-review-g63-task3-preflight-inputs.md`.** No step scripts, no sheet writes.

Commit `d03f559ec` — `scripts/preflightInputCheck.js` (the block before `// ── Step 5: Initiative Tracker ──`), `.claude/skills/run-cycle/SKILL.md`. Plan Task 3. Acts on your ready-to-fire findings. (Your Task 2 read is folded in `f43ff9b55`; the briefs shape was mine and blocking.)

What it does:
- Reads `Advancement_Intake1` and `Simulation_Ledger`. Per queued row (First or Last present): name key by a copy of `normalizeCitizenName_`; >1 ledger hits → ambiguous; 1 hit or a same-batch repeat → update; 0 hits → the hold rule (`BirthYear > 1900`, a Neighborhood, a RoleType unless a minor by `2040 + ceil(cycle/52) - 1`) → held (warning) or mint.
- A Notes cell matching `builder | research-build | engine-sheet | <group>.<n>` → NOT READY.
- `LifeHistory_Log` rows now + rows stamped the previous Cycle > 12000 and `World_Config.tailReserveMs` < 150000 → NOT READY.
- Proof: live run names Carmen Mesa (2 rows, needs BirthYear, Neighborhood, RoleType); planted note and planted 60000 reserve each stop it, exit 1.

Attack:
1. The mirror against `phase05-citizens/processAdvancementIntake.js` `processAdvancementRows_` (≈ lines 760–1100): rows the engine skips or routes before the hold rule that my loop counts wrongly — an `IntakeStatus` already set, the engine.319 clock refusal (a ClockMode outside the four refuses the WHOLE queue — is that knowable here and worth a NOT READY?), household / family / owner-door rows (`MatchPopId`, `MatchName`, `HouseholdKey`, `OwnerOfBizId`: a collision with an existing citizen is skipped and cleared, not an update), the preview pass at ≈:855, how `buildNameIndex_` builds its key (which ledger rows it includes — Status? the trailing args `null, 0`) vs my count over every ledger row, the ledger column names (`First`/`Last`).
2. Is the hold rule copied exactly — `rawRole` vs a derived role, the minor test, a BirthYear cell holding text.
3. Notes: every place Notes reaches a citizen's line or a log row (`:1058`, `:1340`, others — the household door, the owner door, GC emergence writing its own Notes). Words the pattern misses that C118's four rows or older rows carried (`Authored by`, `per user`, `sandbox`, `bench`, `S7xx` session ids, `codex`, `agy`, `Claude`, `Mike`). False stops: engine-written Notes that legitimately contain `engine.` or `civic.` (the media-usage writer, the owner door) — grep the writers of this tab.
4. Time budget: `utilities/archiveLifeHistory.js` — is the trigger `getLastRow() - 1 > 12000` on the active tab at the END of the fire, and does my "rows now + last fire's rows" estimate it; after C118's trim live still reads 29832 rows — what the retain rule leaves and whether the trim now runs every fire (then the estimate is moot and the reserve check is always armed — is that right?). Is 150000 the right floor given 44 s live / 83 s bench, and is `tailReserveMs` the only key the checkpoint gate reads for this (`checkpointGateDecision_`, `wallBudgetMs`, `checkpointSaveMs`).
5. Cost: two more whole-tab reads (`Simulation_Ledger`, `LifeHistory_Log` ≈ 30k rows) inside Step 1 — the quota retry, memory, time.
6. What Task 3 still does not read and should, from your earlier list, ranked: Initiative_Tracker against the vote stops, coverage Domain / range, World_Config keys the phases throw on.

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
