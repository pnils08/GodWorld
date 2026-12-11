# Antigravity Adversarial Review — `pipeline.131` Cut 7 (`p131-cut7`, `3ef1f1413`)

**Date:** 2026-12-08  
**Target:** Branch `p131-cut7` (`/root/gw-p131-cut7`), commit `3ef1f1413` (`lib/wakePerception.js`, `lib/wakePerception.test.js`)  
**Plan:** `docs/plans/2026-12-06-reporters-get-what-the-sheets-hold.md` Task 7, Acceptance 6  
**Verdict:** **SHIP-WITH-FIXES**

---

## Findings

### F1. `loadBizNames` caches a partial map if any line after line 1 fails `JSON.parse` (Medium — code bug)
- **Where:** `lib/wakePerception.js:806-816`
- **Mechanism:** `try { ... for (const line of ...) { const b = JSON.parse(line); ... out.set(id, n); } } catch (_) {}` wraps the entire loop, and `if (out.size) _bizNames = out;` runs after `catch`.
- **Failure (input → wrong output):** If `output/beats/Business_Ledger.jsonl` has valid rows on lines `1..49` and one malformed/truncated JSON line at line `50`, lines `1..49` populate `out`, line `50` throws `SyntaxError`, `catch` exits the loop leaving lines `51..292` unread, and `out.size` (`49 > 0`) caches that truncated map into `_bizNames` for the lifetime of the process — silently dropping `employerName` for every business from row `51` onward. Compare `scripts/workerWake.js:56` and `scripts/canvassDoors.js:47`, which wrap `JSON.parse` per line.
- **Writer / atomicity context:** `scripts/dumpBeatTabs.js:166-183` (`publishGeneration`) writes `output/beats.next/` whole and swaps directories via `renameSync(outDir, old)` → `renameSync(next, outDir)`, invoked from `scripts/runCycle.js:241-246` (Step `5.56`, Sunday cycle run — `Business_Ledger.jsonl` mtime `Dec 6 19:49`). Crons (`citizen-wake.js` at `07:30`/`12:30`/`21:30` daily; `citizen-exchange.js` at `17:00` daily; `cron-desk-run.js` at `06:15`/`13:15`/`18:15` weekdays and `06:15–12:15` weekends; `cron-work-wake.js` at `20:18` Tue/Thu) will not observe a half-written file from `dumpBeatTabs` (only a sub-millisecond `ENOENT` window between the two `renameSync` calls, which fails soft without caching empty). Still, any externally corrupted line triggers the partial-cache bug.
- **Fix:** Move `try { ... } catch (_) {}` inside the `for` loop around `JSON.parse(line)`.

### F2. `Status === 'ACTIVE'` alone admits 35 `retired` rows (including `"a Retired Teacher at Oakland City Schools"`) (Medium — data/gate interaction)
- **Where:** `lib/wakePerception.js:773-775`
- **Mechanism:** `buildPool` checks only `String(r[iStatus] || '').trim().toUpperCase() === 'ACTIVE'` and ignores `CareerStage` and `RoleType`.
- **Failure (input → wrong output):** On `output/simulation_ledger_snapshot.jsonl` (`Dec 6 19:49`), **35** rows have `Status: "Active"` with a resolving `EmployerBizId` while `CareerStage` or `RoleType` says retired:
  - `POP-00623` (Winston Clarke): `Status: "Active"`, `CareerStage: "retired"`, `RoleType: "Retired Teacher"`, `EmployerBizId: "BIZ-00016"` → `identityLine` produces `"You are Winston Clarke, ..., a Retired Teacher at Oakland City Schools, living in ..."`.
  - **33** more `Status: "Active"`, `CareerStage: "retired"` rows with resolving `BIZ-*` (including 5 `Senior Pastor / Faith Leader` rows `POP-00756`, `POP-00757`, `POP-00759`, `POP-00767`, `POP-00768`, and `POP-00299` Joel Henry `RoleType: "Plumber"` → `BIZ-00018` `Bay Tribune`).
  - `POP-00127` (Mason Miller): `Status: "Active"`, `CareerStage: "mid-career"`, `RoleType: "Sports Analyst A's / Retired HOF A's Closer"`, `EmployerBizId: "BIZ-00005"` → `"at Oakland Athletics"`.
  - (Additionally, 3 `Active` rows carry `Former` in `RoleType` with a resolving `BIZ-*`: `POP-00001` Vinnie Keane at `Oakland Athletics`, `POP-00036` Marcus Osei `"Former Deputy Mayor (Econ Dev)"` at `City of Oakland` — note `POP-00036` is not on `output/beats/Civic_Office_Ledger.jsonl`, so `identityLine` hits the non-office branch — and `POP-00198` Rick Walker `"K-8 Teacher,Former Line cook"` at `Oakland City Schools`.)
- **Why `engine.369 Cut 2` did not prevent this:** `d59adbf2c` moves `EmployerBizId` to `FormerEmployerBizId` and sets `Status` at future retirement events; it did not clear/migrate the existing 34 `Status: "Active"`, `CareerStage: "retired"` rows (and `FormerEmployerBizId` is absent from the `Dec 6` snapshot).
- **Note:** Whether to filter `CareerStage === 'retired'` / `/\bRetired\b/` in `buildPool` or clean the ledger rows in `engine.377` is a builder call; flagging so `POP-00623` `"a Retired Teacher at Oakland City Schools"` is not a surprise.

### F3. No unit test covers `buildPool` or `loadBizNames` (Low — test gap)
- **Where:** `lib/wakePerception.test.js:417-445, 848-854`
- **Mechanism:** The +7 lines at `:848-854` only call `identityLine` directly on synthetic objects. `Test P` (`:417-445`) passes a ledger without `Status` or `EmployerBizId`, and no test exercises `loadBizNames` or `buildPool`'s `Status`/`EmployerBizId` lookup.
- **Failure (input → wrong output):** Deleting or inverting `active && id ? bizNames.get(id) : null` at `lib/wakePerception.js:774` leaves `lib/wakePerception.test.js` (and all 5 companion suites) passing on all Cut 7 assertions.
- **Fix:** Add `buildPool` cases for `Active` + resolving `BIZ`, `Retired` / `injured` + resolving `BIZ` (must omit `employerName`), and `loadBizNames` with a malformed line beside valid rows.

---

## Attack-Point Checks (1–7)

### 1. Every caller of `identityLine` / `buildPool`

| Caller | Status | How `c` reaches `identityLine` |
|---|---|---|
| `scripts/citizen-wake.js` | **carries** | `buildPool` (`:294`) → `c = picked.c` (`:375`) → mutates `c.office` (`:380`), `c.life`, `c.dayMoments` → `buildVoicePrompts(c, ...)` (`:461`) → `lib/citizenWakePrompt.js:98` `identityLine(c)`. Note: `:42,112` `require('/root/GodWorld/lib/...')` by absolute path, so worktree runs load `main` until merged. |
| `scripts/citizenVoice.js` — interview own-wake | **carries** | `buildPool` (`:494,535,556`) → `voiceOne` (`:292`) → `wakeForInterview(c, ...)` (`:246-285`, mutates `c.office`, `c.life`, `c.dayMoments`) → `P.buildVoicePrompts(c, ...)` (`:283`) → `lib/citizenWakePrompt.js:98` `identityLine(c)`. Note: `:127,247-248` also `require('/root/GodWorld/lib/...')`. |
| `scripts/citizenVoice.js` — door-knock | **carries** | Invoked via `canvassDoors.js:141-142` with `interviewMode: true, ownWake: { question, door }`, so `ownWakeRun === true` (`:297`) → `wakeForInterview` → `lib/citizenWakePrompt.js:98` `identityLine(c)`. |
| `scripts/citizenVoice.js:355` — non-own-wake / `REPORTER_WAKE` / plain CLI | **never calls** | Uses its own inline template string (`You are ${c.name}, ... a ${c.occ || 'resident'} living in ${c.nh}, Oakland.`) without `identityLine` or `employerName`. (For `SEAT_FILE` morning calls, `cron-desk-run.js:2386` now calls `seatMorningPlan` → `reporterIdentity`, while non-seat-file paths at `:544,3684,3698,3807,3894` still hit this branch.) |
| `scripts/citizen-exchange.js` | **carries** | `buildPool` (`:448,459`) → `assembleParticipant` (`:112`) mutates `c.office` (`:115`) → `identityLine(c)` (`:138`). Note: `:42` `require('/root/GodWorld/lib/wakePerception')`. |
| `scripts/workerWake.js` | **carries** | `whoTheyAre` (`:134-144`): `wp.buildPool` (`:136`) → `wp.identityLine({ ...c, office: offices.byPop[c.popId] })` (`:143`). Spreads `...c`, keeping `employerName`; office holders hit `identityLine`'s office branch (`:315`), so only non-office workers (none today) print the workplace. |
| `scripts/reporterIdentity.js` | **carries** | `sheetLine` (`:62-77`): `wp.buildPool` (`:69`) → `wp.identityLine(c)` (`:75`). Also called by `lib/magsIdentity.js:69` for `POP-00005`. |
| `scripts/canvassDoors.js` (`:67`, `:134`) | **never calls** (passes **carries**) | Never calls `identityLine` itself; binds `wp.buildPool` (`:67`), builds `pool` (`:134`), and passes it to `citizenVoice.voiceOne` (`:141-142`) with `ownWake`, carrying `employerName` into `wakeForInterview` → `identityLine(c)`. (`scripts/canvassDoors.test.js:67` mocks `buildPool` without `employerName` and stubs `voiceOne`.) |

### 2. `Status` counts on `output/simulation_ledger_snapshot.jsonl` (1,085 rows)
- `Active`: **1,045** (630 have a resolving `EmployerBizId` and non-empty `RoleType`; 0 Active rows with resolving `EmployerBizId` have blank `RoleType`).
- `Retired`: **39** (38 with `EmployerBizId` set: 25 resolving `BIZ-*`, 9 `SELF_EMPLOYED`, 4 `UNTRACKED`; 1 blank: `POP-00730` Clarence Moody `"Retired Machinist"`).
- `injured`: **1** — `POP-01223` Harry Hayward (`CareerStage: "entry-level"`, `RoleType: "Oakland Oaks - Power Forward"`, `EmployerBizId: "BIZ-00074"` → `Oakland Oaks`).
- Working citizen on a non-`Active` status: **1** (`POP-01223` Harry Hayward, `Status: "injured"`). Excluded by `Status.trim().toUpperCase() === 'ACTIVE'`. (Count reported; no ruling made.)

### 3. `loadBizNames`
- Partial-map caching bug is **real** (see **F1**).
- `output/beats/Business_Ledger.jsonl` is written atomically via `publishGeneration` directory swap in `scripts/dumpBeatTabs.js:166-183` during `scripts/runCycle.js:241-246` (Sunday cycle run, not a recurring cron).

### 4. `Business_Ledger.jsonl` names (292 rows) after `"a <job> at "`
- Trailing comma or period: **0** rows.
- `Self-Employed` / `Untracked` / empty placeholder rows with a `BIZ_ID`: **0** rows.
- Business `Name` equal to `RoleType`: **0** rows.
- Possessive personal-name establishments: `BIZ-00075` (`Romano's`), `BIZ-00077` (`Nino's`), `BIZ-00232` (`Marguerite's`) — no bare `First Last` person name; all three read grammatically after `"at "`.
- Leading articles (`BIZ-00158` `The Northgate Bar`, `BIZ-00197` `The Hold`, `BIZ-00238` `The Pergola Cafe`) and quotes (`BIZ-00063` `Civis Systems Field "The Town"`) read cleanly after `"at "`.
- **Redundant employer already in `RoleType` (non-blocking phrasing quirk):** **64** Active citizens already carry their employer name inside `RoleType`, yielding doubled strings such as:
  - `POP-00133` Ariana Reyes: `"a Data Analyst (Gridiron Analytics) at Gridiron Analytics,"`
  - `POP-00773` Jada Rayes (and `POP-00774`–`POP-00780`): `"an Editor-in-Chief, OakTown Echo at OakTown Echo,"`
  - `POP-01022` Wilson Shepard, `POP-01046` Elliot Abraham, `POP-01224` Trevor Henderson: `"... Oakland Oaks at Oakland Oaks,"`
  - `POP-00317` Lila Bennington: `"an Oakland City Schools Elementary Teacher at Oakland City Schools,"`
  - `POP-00573` Calvin Mwangi: `"an AC Transit Bus Driver at AC Transit,"`

### 5. Retirees and leavers on the snapshot
- `Status` `Active` with `CareerStage` matching `/retir/i` and resolving `EmployerBizId`: **34**.
- `Status` `Active` with `RoleType` matching `/retir/i` and resolving `EmployerBizId`: **2** (`POP-00623` Winston Clarke, also counted in the 34 above; `POP-00127` Mason Miller).
- Union (`Status` `Active`, `CareerStage` or `RoleType` matching `/retir/i`, resolving `EmployerBizId`): **35** (see **F2**).
- `Status` not `Active` with `EmployerBizId` non-empty: **39** of 40 (`38` `Retired` + `1` `injured`), of which **26** resolve on `Business_Ledger.jsonl` (`25` `Retired` + `1` `injured`). All **39** are excluded by `Status.trim().toUpperCase() === 'ACTIVE'`.

### 6. Reporters (`MED (y/n) = yes` & `scripts/cron-rhea-gate.js`)
- `MED (y/n) = yes` rows: **47** total.
- **44** change (all `Active`, non-empty `RoleType`, resolving `EmployerBizId`):
  - **34** → `BIZ-00018` `Bay Tribune` (includes 22 of the 23 seat entries in `scripts/persona-map.json` — 21 citizens with `nia-rook` + `nia-rook-weekly` — plus `POP-00005` Mags Corliss, `POP-00800` Rhea Morgan, etc.)
  - **8** → `BIZ-00099` `OakTown Echo` (`POP-00773`–`POP-00780`; **0** entries in `scripts/persona-map.json`)
  - **1** → `BIZ-00008` `Gridiron Analytics` (`POP-00133` Ariana Reyes, `ariana-reyes` in `scripts/persona-map.json`)
  - **1** → `BIZ-00044` `Harborline Grill` (`POP-00744` Tomas Renteria; not in `scripts/persona-map.json`)
- **3** unchanged (`SELF_EMPLOYED`): `POP-00056` Mint Condition, `POP-00161` Farrah Del Rio (`farrah-del-rio` in `scripts/persona-map.json`), `POP-00745` Sonia Parikh.
- **Rhea / gate (`scripts/cron-rhea-gate.js`):** Does not read `reporterIdentity.js`. No `persona-map.json` seat resolves to `OakTown Echo`. `Bay Tribune` is in `scripts/canon-name-check.js:36` `buildStoplist()`, so naming it never enters `unverified`. `Gridiron Analytics` (or `OakTown Echo` if ever named in copy) is not in the stoplist and lands in `nameCheck.unverified` (`NOT IN LEDGER`), which `cron-rhea-gate.js:511` directs Rhea to dismiss as an in-world business. No gate check breaks or flags a reporter's sheet line naming their employer.

### 7. Tests
- `node /root/gw-p131-cut7/lib/wakePerception.test.js`: **270 passed, 1 failed** (exit 1).
- `node /root/GodWorld/lib/wakePerception.test.js` (`main`): **266 passed, 1 failed** (exit 1).
- Same 1 pre-existing failure in both trees: `FAIL citizen-wake.js: the prompt opens on identityLine + stationLine` (`lib/wakePerception.test.js:890` in `p131-cut7`, `:883` in `main`) — stale source-text check on `scripts/citizen-wake.js` from before `buildVoicePrompts` moved to `lib/citizenWakePrompt.js:98`.
- Removal check against `main`'s `identityLine`: the 2nd of the 4 added assertions (`Cut 7: an employer → "a <job> at <employer>, living in …"`, `lib/wakePerception.test.js:851-852`) fails (`false`); the other 3 assertions (`:850`, `:853`, `:854`) pass with or without the change.
- Companion suites run in `/root/gw-p131-cut7` (all green):
  - `lib/citizenModel.test.js`: 15 passed, 0 failed
  - `scripts/reporterIdentity.test.js`: all assertions passed
  - `scripts/workerWake.test.js`: 38 passed, 0 failed
  - `scripts/seatWake.test.js`: 35 passed, 0 failed
  - `scripts/canvassDoors.test.js`: 9 passed, 0 failed
