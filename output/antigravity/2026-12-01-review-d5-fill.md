# Adversarial review — Task 11 District 5 fill draft (`2026-12-01`)

**Target:** `docs/plans/2026-11-10-role-citizens-wake-as-themselves.md` §"Task 11 — the District 5 fill, draft" (lines 128–169)  
**Brief:** `docs/for-claude-review/2026-12-01-es-brief-agy-d5-fill.md`  
**Verdict: BUILD-WITH-CHANGES**

The fill's shape is clean of puppeting and fits the worker mold, and Build Rules 1, 3, and 4 are structurally sound. Before writing code, seven concrete gaps in the draft must be fixed so Janae Rivers can actually pass the move gates, call workers as a councilmember rather than a Bay Tribune reporter, see move outcomes, and avoid losing moves to tool-budget exhaustion or post-loop rejection.

---

## 1. Can she do the job from this? (brief item 1)

### Finding 1.1 — `answer` has no `confrontationId` handed or auto-bound; every reply to Mara will fail the gate
- **Pointer:** `scripts/cron-civic-run.js:3141-3151`; plan line 149 & 154
- **Input:** Mara has an open confrontation for D5 (`CONF-118-civic-office-council-d5`). The pack shows *"the confrontation in her words"* (line 149), and Janae calls the `answer` move tool.
- **What breaks:** `validateDatawakeMoves` (`cron-civic-run.js:3147-3150`) requires exact `m.confrontationId === 'CONF-' + directive.cycle + '-' + office.agentDir`. Neither the block table (line 149) nor §4 (line 154) states that `confrontationId` is printed in the block or auto-bound by the `answer` tool. If the model must pass `confrontationId` without seeing it, every `answer` fails with `answer-not-bound-to-seat-directive`.
- **Fix:** Either auto-bind `confrontationId` from the single open confrontation inside the `answer` tool executor, or print the exact `CONF-<cycle>-civic-office-council-d5` id in the block.

### Finding 1.2 — `propose` does not state `reach` / `hoods` spelling; `renew` loses `BUDGET_BANDS` when the floor is open; `call-vote` cannot see deferred-domain status
- **Pointers:**
  - `scripts/cron-civic-run.js:3127-3135` (`reachHoods` / `hoodAuthorityReason`), `:2983-3025` (`callVoteEligibility`), `:3034-3058` (`renewEligibility`)
  - `scripts/civicInterventionValidation.js:73-94` (`renewRowIssue`)
  - `scripts/civicFloor.js:58-64` (`planFloor`)
  - `lib/civicMolds.js:57-65` (`moldLine`)
- **Input:**
  1. Floor open (`civicMotionsOn = 1`): Janae calls `propose` with `reach: "D5"` or `hoods: ["District 5"]`, or omits `reach`.
  2. Floor open: Janae calls `renew` on `INIT-002` (OARI, Standing / `dispatch-live`) with an amount outside `BUDGET_BANDS.safety` (`$2M–$30M`).
  3. Any `proposed` row on her board: Janae calls `call-vote` on a `health` row (banded, not deferred).
- **What breaks:**
  1. `moldLine` (`lib/civicMolds.js:57-65`) prints the mold keys (`school`, `clinic`, …) and costs, but never states the `reach` vocabulary (`"hood"` / `"district"`) or canonical hood name (`"East Oakland"`). Without `reach: enum['hood', 'district']` and canonical hood guidance in the `propose` tool schema (or defaulting `reach: 'district'` for a single-hood district), `validateDatawakeMoves:3127-3135` and `planFloor:59-64` reject the move.
  2. When the floor is open, the draft hides *"The menu when the floor is closed"* (line 148), which is the only place `BUDGET_BANDS` appear. `renewRowIssue` (`civicInterventionValidation.js:92-93`) enforces `budgetIssue(row.PolicyDomain, amount)`, so she files `renew` blind on the allowed dollar band.
  3. `callVoteEligibility` (`cron-civic-run.js:3022-3023`) rejects any domain whose petition counter does not report `domain-rules-deferred` or `support-band-unavailable`, but nothing in the pack or tools exposes whether a proposed row is eligible for `call-vote`.
- **Note on the ballot (`civicFloor.js`):** `ballotPrompt` (`civicFloor.js:79-91`) already supplies exact `id`s, `moldLine`, district numbers, `moneyLine`, and the JSON schema `parseBallots` (`:94-109`) checks. Swapping only the system turn at `civicFloor.js:214` leaves the ballot fully operable.

---

## 2. Each pack block's source at C118 (brief item 2)

### Finding 2.1 — `workerWake.pastDecisions` discards every move outcome and does not read ballots
- **Pointers:** `scripts/workerWake.js:66-103` (`loadMoves`, `pastDecisions`); `output/beats/Initiative_Tracker.jsonl`; `output/cron-civic/floor_c*.json`; plan line 150
- **Input:** Plan line 150 states: *"What you have done and said on the record | her moves by POPID with what came of each (`pastDecisions`), her ballots and each motion's outcome, her last statement (`lastReport`, accepting her template tag)."*
- **What breaks:**
  1. `workerWake.js:74` (`loadMoves`) filters `!seen.has(m.moveId) && seen.add(m.moveId)` and `m.status !== 'rejected'`, keeping **only the first line** per `moveId` and throwing away every subsequent outcome line (`applied`, `failed`, `rejected`, `floor`, `superseded`) appended by `applyTrackerUpdates.js:823-859` or `civicFloor.js:133, 256, 286`. Calling `pastDecisions` as-is never shows *"what came of each"*; the seat builder must fold last-line-wins like `loadMoveLedgerFolded` (`cron-civic-run.js:3276-3289`).
  2. `pastDecisions` has no code to read ballots or motion outcomes. On live at C118, `Initiative_Tracker.jsonl` has neither `Ballots` nor `Mold` columns and `output/cron-civic/` has zero `floor_c*.json` files. The block needs a new reader and a defined empty state when no ballots exist yet.

### Finding 2.2 — `City_Treasury` has no `District` column; M20 (2) writes `D5` as a `Note` prefix
- **Pointers:** `phase02-world-state/applyInitiativeImplementationEffects.js:1194, 1297`; `output/beats/City_Treasury.jsonl`; plan line 146
- **Input:** Filtering `City_Treasury` for *"EXPENSE lines for D5 (M20 (2))"*.
- **What breaks:** `City_Treasury` columns are `Cycle, Entry, Amount, Counterparty, BalanceAfter, Note` (`applyInitiativeImplementationEffects.js:1297`). There is no `District` column. M20 (2) (`:1194`) posts `treasury.post('EXPENSE', -draw.paid, input.id, key + ' ' + groups[key].join(', ') + ': the city carries ' + input.name + ' this Cycle')` — `Counterparty` is the initiative ID and `D5` is only a prefix in `Note`. A filter looking for a `District` column will always return zero rows even after M20 turns on. (On live at C118: `0` `EXPENSE` rows exist.)

### Finding 2.3 — Live C118 status of every other pack block
- **Verified present and populated at C118:**
  - `Civic_Office_Ledger` (`output/beats/Civic_Office_Ledger.jsonl` cur `Approval: 54` vs `output/beats/prev/Civic_Office_Ledger.jsonl` `Approval: 58`; thresholds `< 40` / `< 30` verified at `phase05-citizens/updateCivicApprovalRatings.js:1462-1463`).
  - `Neighborhood_Map` East Oakland (cur C118 vs prev C117). *Note:* dumping "every column" includes internal engine fields (`CoreSimRank`, `AttentionWeight`, `BoomExposure`, `BoomIndex`, `WealthMin`, `WealthMax`, `Scenes`).
  - `Neighborhood_Demographics` East Oakland (`LastUpdated: 118`, `Students: 490`, `Adults: 1570`, `Seniors: 334`, `Unemployed: 86`, `Sick: 112`, etc.).
  - `Initiative_Tracker` East Oakland (`INIT-002` Standing / `dispatch-live`; `INIT-007` stalled).
  - `lib/initiativePhaseContract.js` (`PROPOSAL_CATEGORIES` + `BUDGET_BANDS`).
- **Live-Sheet-only (not in `output/beats/` or `engine_audit_c118.json`):**
  - `Ripple_Ledger` (`approval-shift`, `CauseId: 'COUNCIL-D5'`, `CauseDetail`, written by `updateCivicApprovalRatings.js:1260-1271`): must be read via `sheets.getSheetAsObjects('Ripple_Ledger')`, not `output/beats/`.
- **Empty or non-existent on live at C118 (define what she is shown):**
  - `Reflection_Intake` Civic rows for East Oakland in C116–C118: source exists (`buildCivicOfficeSlice.js:1036-1100`), `simulation_ledger_snapshot.jsonl` locates 17 East Oakland / Coliseum / Elmhurst residents, and **0** have Civic reflections in C116–C118 — she sees an empty state today (and must see an explicit unavailable line if the snapshot is unreadable).
  - `The floor` (`output/beats/Civic_Motion_Config.jsonl` absent; `civicMotionsOn` seeds `0` at C119): omitted while closed, replaced by the 8-category menu.
  - Motion rows on `Initiative_Tracker`, `City_Treasury` `EXPENSE` rows, and `floor_c*.json` ballots: none exist on live yet.
  - `lastReport`: returns `null` on her first `'seat/1'` wake (no prior `'seat/1'` record exists).

---

## 3. Puppet check (brief item 3)

- **Job sentence (line 137), task line (line 156), and block titles (lines 142–150):** Clean — no stance, no conclusion, no pulse, no words put in her mouth.
- **One minor press-voice leak in `scripts/workerAsk.js:39-40`:**
  - Quote (`workerAsk.js:39-40`): `"They answer from their own records, in their own words, and you may quote them."` (and Gridiron at `:32`: `"...when the press ask."`). Not puppeting her opinion, but press-framing in a councilmember's tool description.

---

## 4. The build rules (brief item 4)

### Finding 4.1 — Rule 1: `runDatawake` branches on `workerTemplateOn` in three places; missing `--no-write` or `--dry-run` breaks Rule 6
- **Pointer:** `scripts/cron-civic-run.js:3752, 3929, 3958, 3970`
- **Input:** Running `node scripts/cron-civic-run.js --stage=datawake --office=COUNCIL-D5 --no-write` (Build Rule 6) or `--dry-run` after adding a separate seat switch.
- **What breaks:** `runDatawake` checks `workerTemplateOn(office.officeId)` (`:3752`, which calls `workerWake.hasFill`) at **three** separate sites: `--dry-run` (`:3929`), `--no-write` (`:3958`), and the live loop (`:3970`). Updating only the live branch leaves `--no-write` throwing `--no-write is unavailable for an office with no worker fill` at `:3958` and `--dry-run` still building the old `buildPack` + `readPersonaDir` at `:3936-3937`. Otherwise, Rule 1 cleanly avoids double-waking (`workerRota:2802` keys on `hasFill`, so she stays off it; `datawakeRota:2821` keeps her on the elected rota; `autoPackages` skips her; `civicFloor` switches her; `voiceIdentity` stays untouched).

### Finding 4.2 — Rule 2: `openRouterToolLoop` drops a move tool on the 6th/7th call, and post-loop validation lets her announce rejected moves on the record
- **Pointers:** `scripts/cron-desk-writer.js:1234-1276`; `scripts/cron-civic-run.js:3797-3824`
- **Input:**
  1. Janae makes 6 read calls (`record_read`, `ask_worker`, etc.), then tries to call `propose` on turn 6; OR she calls `record_read` + `propose` in parallel when `calls === 5`.
  2. Janae calls `propose` (or `renew`) with a rejected field (e.g., bad band, duplicate title). The tool returns `"staged"`, she writes her public statement announcing the filing, and `validateDatawakeMoves` runs after the loop finishes.
- **What breaks:**
  1. `openRouterToolLoop` (`cron-desk-writer.js:1235, 1254-1256`) counts reads and moves against one shared `maxCalls = 6` budget. Once `calls === 6`, `toolsOn` is `false` and `tools` is omitted (`:1239`), so she cannot call any move tool; if she emits a late call, `:1271` replies `'No more reads this wake.'` (wrong for a move). On a parallel pair at `calls === 5`, the second call hits `:1256` (`'tool budget exhausted — compose from what you have.'`) and never executes `exec`.
  2. Deferring `validateDatawakeMoves` until after the loop (`runWorkerDatawake:3821`) means she cannot see a gate refusal or repair it, and her saved statement on her page and in Mara's directive claims she filed a move that was rejected.
- **Fix:** Validate each move tool call against `validateDatawakeMoves` (with the full seat context) **inside the tool executor** so refusals return immediately, and either raise `maxToolCalls` / reserve move calls from the read cap (or warn in the tool result when 1 call remains).

### Finding 4.3 — Rule 3 (`moveId` suffix) and Rule 4 (`template` readers) verified clean
- **Rule 3 (`moveId`):** Verified across `cron-civic-run.js:3286, 3358, 3373, 3399`, `applyTrackerUpdates.js:758, 820-860`, `civicFloor.js:54, 67, 133, 256, 286`, `workerWake.js:74`, `validateTrackerUpdates.js:237`, `cron-civic-gate.js:276, 351`, and `civicActionSession.js:42`. Every reader treats `moveId` as an opaque key; adding a per-move suffix breaks nothing.
- **Rule 4 (`.template`):** `scripts/workerWake.js:586` (`lastReport`) is the **only** reader in the repo that checks `.template`. Extending `:586` to accept `'seat/1'` covers all `.template` consumers. Note: ensure the seat runner queues the `Reflection_Intake` job row with `queueJobStatement` and that `flushJobStatements()` (`cron-civic-run.js:4149`) runs after it.

---

## 5. `ask_worker` from a seat (brief item 5)

### Finding 5.1 — `scripts/workerAsk.js:58` hardcodes `", Bay Tribune"` and ignores any custom `askerLine`
- **Pointers:** `scripts/workerAsk.js:21-33, 39-40, 58`; `scripts/gridiron.js:244`; plan line 152
- **Input:** A seat calls `askWorker({ officeId: 'CHIEF-POLICE', question: '...', asker: { name: 'Councilmember Janae Rivers', beat: 'District 5' }, cycle: 118 })`.
- **What breaks:** Plan line 152 claims: *"asker line 'Councilmember Janae Rivers, District 5', not 'Bay Tribune' — `workerAsk.js` takes it from the caller."* That is **false**. `scripts/workerAsk.js:58` hardcodes:
  ```js
  const askerLine = String(asker && asker.name || 'A reporter') + ', Bay Tribune' + (asker && asker.beat ? ' (' + asker.beat + ')' : '');
  ```
  Every worker would be told `"Councilmember Janae Rivers, Bay Tribune (District 5) asks you:"`. (`scripts/gridiron.js:244` supports `asker.outlet`, defaulting to `', Bay Tribune'`, which `workerAsk.js:58` does not.)
- **Other `workerAsk.js` facts verified:**
  - Roster (`workerAsk.js:21-33`) exposes **15** workers (the 14 rota workers + `SUPT-SCHOOLS`, since `hasFill('SUPT-SCHOOLS')` is true) + `GRIDIRON` — not "14 workers + Gridiron" (plan line 152).
  - Cap is `ASKS_PER_WAKE = 2` (`:18, 83`).
  - Nothing is written to the worker's record (`:10, 68`), and the worker's answer does **not** land anywhere a reporter or Mara reads (`rec.toolTrace` at `cron-civic-run.js:3832` keeps only `tool`, `input`, `resultChars`, not the answer text; only what Janae puts in her own statement is public).

---

## 6. Her days (brief item 6)

### Finding 6.1 — "Her days" omits reporter interviews (`citizenVoice.js` / `cron-desk-run.js`)
- **Pointers:** `scripts/citizenVoice.js:200-233, 285-291`; `scripts/cron-desk-run.js:544, 612, 3682, 3805, 3892`; plan line 134
- **Input:** A reporter interviews Janae Rivers (`POP-00043`) during a `cron-desk-run.js` cycle.
- **What breaks:** Plan line 134 lists only her weekday job wake, the ballot, the daily citizen wake, the retired Thursday wake, and the Sunday hearing. It omits reporter interviews (`citizenVoice.js`), which wake `POP-00043` on demand — attaching `c.office` in `wakeForInterview` (`:205-206`) and explicitly injecting her office's last 6 `office-position` posts (`What your office (City Council District 5) last put on the record`) on the legacy `cron-desk-run.js` quote path (`:285-291`).

---

## 7. Summary of other factual misstatements (brief item 7)

| Plan line | Stated as fact | What the code holds |
|---|---|---|
| 146 | `City_Treasury EXPENSE lines for D5` | No `District` column; `D5` is a `Note` prefix (`applyInitiativeImplementationEffects.js:1194, 1297`) |
| 150 | `her moves by POPID with what came of each (pastDecisions)` | `workerWake.js:74` keeps only the first line per `moveId` and drops `rejected` — no outcomes shown |
| 152 | `the 14 workers + Gridiron` | `workerAsk.js:21-33` includes **15** workers (`SUPT-SCHOOLS` included) + `GRIDIRON` |
| 152 | `workerAsk.js takes [askerLine] from the caller` | `workerAsk.js:58` hardcodes `', Bay Tribune'` |
