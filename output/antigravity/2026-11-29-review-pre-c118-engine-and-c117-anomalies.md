# Pre-C118 Engine Review & C117 Live Log Anomaly Audit (2026-11-29)

**Verdict: SHIP-WITH-FIXES** (PROD `@229` stage 94 is safe to fire C118 as-is **only if** live `Event_Content_Ledger` has not been updated with `engine.372` DSL terms yet; otherwise bench & deploy `engine.372` as stage 95 before firing C118.)

## Scope & Verification

- **Live C117 execution log read in full (308 lines):** `Execution log LIVE 117.txt` (Drive ID `1JUSuzEytkLqJunQ5DJAym9jRDagDSvz-`, PROD `@208` stage 73, 132 phases, 210.1 s, 0 failed, 1 warning, 0 new `Engine_Errors`).
- **PROD parity verified locally:** `sha256sum -c output/engine-sheet/2026-11-29-c51/c51c-prod.sha256` against repo `HEAD` (`5d6518d6f`).
- **Syntax check verified locally:** `node --check` clean (`ALL_OK`) on `phase05-citizens/civicInitiativeEngine.js` and all 7 `engine.372` files.
- **Current tracker snapshot read:** `output/initiative_tracker.json` (synced `2026-11-29T21:17:03.798Z`), plus stage 94 bench receipts `output/engine-sheet/2026-11-29-c51/read3-both.out`, `fire3-both.out`, `push3.log`.
- **Wiring cards attached (generated 2026-11-29):**
  - `runCivicInitiativeEngine_` → `output/agent_engine-wiring_2026-11-29T20-04-11.md`
  - `S.sportsWeek`, `S.sportsSeasonByTeam`, `applySportsSeason_`, `clubStreakScopes_` → `output/agent_engine-wiring_2026-11-29T20-10-31.md`
- **No live Sheets/Drive writes, no code edits.**

---

## 1. Pre-C118 Blocking / Decision Findings

### F1 — PROD `@229` (stage 94) is 7 files behind repo `HEAD`: `engine.372` is NOT live
- **Where:** `output/engine-sheet/2026-11-29-c51/c51c-prod.sha256` vs. repo `HEAD` (`06ac69a40` / `5d6518d6f`):
  - `phase02-world-state/applySportsSeason.js`
  - `phase02-world-state/loadEventContentLedger.js`
  - `phase04-events/generateGameModeMicroEvents.js`
  - `phase05-citizens/applyGameNightMoments.js`
  - `phase05-citizens/generateCitizensEvents.js`
  - `phase05-citizens/generateMediaModeEvents.js`
  - `phase07-evening-media/buildEveningMedia.js`
- **Failure (`input → wrong output`):**
  1. If any live `Event_Content_Ledger` row has already been authored with the new `engine.372` DSL terms (`asstreak`, `oaksstreak`, `clubwon`, `asseason`, `oaksseason`, `asplayed`, `oaksplayed`), PROD `@229`'s `loadEventContentLedger.js:164-200, 254-255` does not recognize them in `CONTENT_LEDGER_DSL_FIELDS` and will **skip every such row fail-closed** (`[ContentLedger] N row(s) skipped fail-closed`).
  2. Until `engine.372` is benched and deployed, Oaks-only Cycles (like C117/C118) keep emitting A's baseball press-box/dugout lines (`generateMediaModeEvents.js:83, 287-293`), baseball wording for Oaks players/staff (`generateGameModeMicroEvents.js`, `applyGameNightMoments.js`), and fail to unlock basketball TV for Oaks feed rows (`buildEveningMedia.js:317-320`).
- **Action before C118:** Either bench + deploy `engine.372` (stage 95) before firing C118, or confirm live `Event_Content_Ledger` does not yet use the 7 new DSL terms (and keep row 244 `Active=no`) and let C118 run on `@229`.

---

## 2. Review of Latest LIVE Engine Cut (`fe999cc3e`, `civic.51` Stage 94 `@229`)

Bench receipts (`read3-both.out`, `fire3-both.out`) confirm `INIT-009` (`proposed`, `VoteCycle: 118`) votes at C118, overdue votes (`VoteCycle: 117`) are held, and unreadable cells (`VoteCycle: "C118"`) log to `Engine_Errors` and skip only that row. Live `output/initiative_tracker.json` shows only `INIT-009` has `voteCycle: 118` (`status: proposed`); all other open rows are undated (`null`).

Two non-blocking code gaps remain in `phase05-citizens/civicInitiativeEngine.js`:

### F2 — `RenewalVoteCycle` is not checked by `civicTrackerUnreadable_`
- **Where:** `phase05-citizens/civicInitiativeEngine.js:138-162` and `:760`
- **Failure (`input → wrong output`):** `civicTrackerUnreadable_` validates `Status`, `VoteCycle`, `Type`, and `OverrideVoteCycle`, but not `RenewalVoteCycle`. At `:760`, `var rVoteCycle = Number(rRow[iRenewVote]) || 0;` silently coerces a malformed value like `"C118"` to `0` and skips the renewal vote with no `Engine_Errors` entry.
- **Fix:** Validate `RenewalVoteCycle` via `civicCycleCell_` inside `civicTrackerUnreadable_` (when `ix.renewVote >= 0`) and read it with `civicCycleCell_(rRow[iRenewVote]).n` at `:760`.

### F3 — `checkMayoralVeto_` still throws after row/summary mutation if counts are missing
- **Where:** `phase05-citizens/civicInitiativeEngine.js:550-595` and `:2827-2829`
- **Failure (`input → wrong output`):** `fe999cc3e` removed the pre-write counts guard at `:545`, but `checkMayoralVeto_` still throws at `:2829` if `yesVotes`/`noVotes` are non-numeric. Currently unreachable because `resolveCouncilVote_` (`:1514-1515`) always returns numeric `yesVotes` and `noVotes`, but any future caller returning a partial vote object will mutate `rows[r]` and `S.votesThisCycle` (`:550-583`) before `:594` throws and aborts the phase.

---

## 3. C117 Live Execution Log (`Execution log LIVE 117.txt`) — Anomaly Disposition

### A. Fixed & LIVE on PROD `@229` (Stages 74–94 — verify on C118 readback)
| C117 Log / Gap Ref | Anomaly in C117 | Status on PROD `@229` |
|---|---|---|
| Log :126, :267 | `persistHospitalLedger_` logged `open 0 \| admits 0` while `careJusticeDemand` logged `sick=1717 hosp=34` | **FIXED LIVE** (`engine.364`, stage 77 `@212`) |
| Log :104-126 | Small hoods zeroed on arrest/incident rounding | **FIXED LIVE** (`engine.365`, stage 78 `@213`) |
| G-EC48, G-EC52 | Blank `Name`/`Neighborhood` & bare `C117` stamps on `LifeHistory_Log`; newborn missing own log row | **FIXED LIVE** (`engine.359` stage 75 `@210`, `engine.361` stage 76 `@211`) |
| G-EC40, G-EC49 | `applyOwnerDraw_` `0.5` share hardcoded (`POP-01249`) | **FIXED LIVE** (`engine.360`, stage 75 `@210` → `World_Config.ownerDrawShare`) |
| G-EC42b | No persisted engine run record for Step 3.5 | **FIXED LIVE** (`engine.358`, stage 74 `@209`) |
| G-EC81 | West Oakland `campus` texture emitted college lines | **FIXED LIVE** (`engine.371`, stage 91 `@226`) |
| G-EC83 | Vote-at-its-date missed `proposed` rows; `checkMayoralVeto_` margin `NaN`; `program` skipped post-vote steps | **FIXED LIVE** (`civic.51`, stages 92–94 `@227–@229`) |
| Log :254 / G-EC47 | `FUTURE-STAMPED 2 lines` (`Y3C29` on `POP-01030`/`01035`) | **CLOSED** (legacy C101 backfill trimmed naturally at C117; 0 remaining) |
| G-EC39, G-EC43 | Auditor `"none"` recurring / stall-as-improvement / double overshoot; sports `NamesUsed` comma split | **FIXED** (`engine.357` `92424fe53`, `pipeline.116` `8a692b4de`) |

### B. Verified Expected / By Design (Not Bugs)
- **Log :217 (`INIT-001: 0 grant(s) $0 of tranche $400000, remaining 20200000`):** Verified in `phase05-citizens/householdFormationEngine.js:1573-1589` — `// the whole tranche leaves the fund` is intentional (`engine.259`); 95 unflagged, 0 eligible households this cycle.
- **Log :248 (`Warning priorityEngine clamp: raw=13.00 final=10.00 domain=HEALTH severity=MED`):** Verified in `utilities/priorityEngine.js:276-299` — intentional order-preserving hard-cap transparency log (HEALTH 10 × coverage 1.3 = 13.00 → 10.00).
- **Log :292 (`routeCitizenUsageToIntake_: Routed 94 citizens (new: 0, existing: 93)`):** Verified in `phase07-evening-media/mediaRoomIntake.js:544-546` — `results.routed` includes `markOnly` (1 GC/family-skipped row marked `Y`).

### C. Still Unaddressed Before / Watching in C118
1. **Unidentified `Event_Content_Ledger` fail-closed row (Log :95):**
   - **Where:** `phase02-world-state/loadEventContentLedger.js:251-298, 312-315`
   - **Failure (`input → wrong output`):** `[ContentLedger] 1 row(s) skipped fail-closed; 1050 lines / 30 fragments loaded.` The loader logs the count but not the row index or reason, so the bad row on `Event_Content_Ledger` stays silently dropped every Cycle until inspected.
2. **Tail reserve overrun (`88.7 s` vs `60 s` `tailReserveMs`, Log :285-305, G-EC45 / G-EC50):**
   - `Phase10-ExecuteIntents` ran `58.8 s` (~23 s creating `Dial_Moves` + `Dial_Pulse` for the first time + ~11 s Sheets timeout retry at `:285`) and `MaintainLifeHistoryLog` ran `23.8 s`. Per builder ruling ("Watch C118 first", `engine.95`), verify C118 tail timing in `Engine_Run_Log` now that both tabs exist.
3. **Code-side neighborhood texture & `$CONTACT` meeting slotter lines never draw (G-EC73):**
   - `phase05-citizens/generateCitizensEvents.js:3329-3336` pushes `CITIZEN_EVENT_TEXTURE_*` and 5 template/slotter lines, yet 0 `source:template` / `source:slotter` lines landed in 5,176 C116–C117 rows. Still untraced.
4. **22 `Retired` citizens still carry `EmployerBizId` (G-EC75 → `engine.369`, `ready`):**
   - Coworker index excludes retired rows, but `commuteFlowEngine.js`, `updateTransitMetrics.js`, `generationalWealthEngine.js`, `applyBusinessDynamics.js:920`, and `applyGameNightMoments.js:449` still read `EmployerBizId`.
5. **Rival bond +1.5 gain gated by `bondPool=900` vs `activeCitizens=936` (Log :176, G-EC74):**
   - Bonds with one member outside `S.cycleActiveCitizens` (capped at 900) miss the +1.5 step even when both members had a log line. Watch C118 run record.
6. **Unplaced pay rule `"QA tester"` on `POP-01252` (Log :173):**
   - `checkForPromotions_ engine.293: no pay rule places "QA tester" (POP-01252) — kept 60000`. Queued under `engine.104` (`ready`, mint job titles outside `Economic_Parameters`).
7. **Minor feed name typo `TyJerome` alongside `Ty Jerome` (Log :132):**
   - `applyGameNightMoments_: unresolved feed names, cycle 117: TyJerome, Ty Jerome`. Unresolved is expected for real NBA players on the Oaks, but `TyJerome` is missing a space in `Oakland_Sports_Feed`.
8. **Standing mechanical backlog (queued, `ready`):**
   - 24 header-drift flags (`G-EC3–16`, `G-EC22–31`) → `engine.362`; 4 V2-runtime checks (`G-EC32, 34–36`) → `engine.363`.
