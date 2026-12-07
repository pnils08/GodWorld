# Review: pipeline.111 Clerk + Culture director wiring (`1c79e671e`)

**Target:** `git show 1c79e671e -- scripts/civic-office-map.json .claude/agents/{carmen-delaine,luis-navarro,kai-marston,sharon-okafor,celeste-tran}/SEAT.md`  
**Scope:** Read-only inspection (`run nothing` respected; zero scripts or tests executed)  
**Verdict:** SHIP-WITH-FIXES

---

## Findings

### F1 [MEDIUM] — `CLERK-01`'s `'Every office and who holds it'` block omits `CLERK-01` herself, `CULTURE-DIR`, `SUPT-SCHOOLS`, and the 4 `projects`
- **Location:** [scripts/workerWake.js:541-542](file:///root/GodWorld/scripts/workerWake.js#L541-L542), [scripts/workerWake.js:591, 596](file:///root/GodWorld/scripts/workerWake.js#L591-L596), [scripts/workerWake.js:137-143](file:///root/GodWorld/scripts/workerWake.js#L137-L143), [lib/wakePerception.js:266-313](file:///root/GodWorld/lib/wakePerception.js#L266-L313), [scripts/civic-office-map.json:610-690](file:///root/GodWorld/scripts/civic-office-map.json#L610-L690), [output/beats/Civic_Office_Ledger.jsonl](file:///root/GodWorld/output/beats/Civic_Office_Ledger.jsonl)
- **Failure scenario (Attack Area 2):**
  1. Neither `CLERK-01` (`POP-01253`, Odessa Arceneaux) nor `CULTURE-DIR` (`POP-01254`, Kiran Tavakoli) has a row on `Civic_Office_Ledger` (verified on local `output/beats/Civic_Office_Ledger.jsonl`: 36 rows `MAYOR-01`..`STAFF-OARI`, no `CLERK-01`, `CULTURE-DIR`, `SUPT-SCHOOLS`, or `PROJ-*`).
  2. In `scripts/workerWake.js:541-542`, `CLERK-01`'s fill populates `'Every office and who holds it'` solely from `Civic_Office_Ledger`, and `sheet_read` (`:703`) exposes only `Civic_Office_Ledger` and `Employment_Roster` (`Business_Ledger`-derived), not `civic-office-map.json`.
  3. Meanwhile, `JOBS['CLERK-01']` (`:591`), `RECORD_DUTY` (`:596`: `"what they do not hold, you say they do not hold"`), and both [carmen-delaine/SEAT.md:12](file:///root/GodWorld/.claude/agents/carmen-delaine/SEAT.md#L12) and [luis-navarro/SEAT.md:12](file:///root/GodWorld/.claude/agents/luis-navarro/SEAT.md#L12) tell reporters to ask the City Clerk for **"every office and who holds it"**.
  4. **What she says when asked:** If a reporter asks *"Who is the City Clerk?"*, *"Who is the Director of Cultural Affairs?"*, *"Who holds Superintendent of Schools or OARI?"*, or *"List every city office and who holds it"*, `CLERK-01` checks her `'Every office and who holds it'` block and must report **that no City Clerk, Cultural Affairs director, Schools superintendent, or project director appears on the office record** — directly contradicting her system prompt (`"You are the City Clerk"`, `:591`).
  5. Additionally, in `whoTheyAre()` (`workerWake.js:137-143`, `lib/wakePerception.js:284-308`), missing `Civic_Office_Ledger` rows leave `offices.byPop['POP-01253']` and `['POP-01254']` `undefined`, so `identityLine()` falls back to `RoleType` (`"You are Odessa Arceneaux, ..., a City Clerk living in Adams Point, Oakland."`) rather than `"You hold the office of City Clerk."` (same as `SUPT-SCHOOLS` `POP-01183`, immediately supplemented by `JOBS[id]`).
- **Fix direction:** Either include an explicit appointed/project roster block from `civic-office-map.json` (or note the `Civic_Office_Ledger` scope) in `CLERK-01`'s fill alongside `Civic_Office_Ledger` so her record covers all wired offices, or clarify `"every elected and ledger-tracked office"` in `JOBS['CLERK-01']` and `SEAT.md`.

---

### F2 [LOW] — Persona/role split between `CLERK-01` (`Odessa Arceneaux`) and `.claude/agents/city-clerk` (`Dolores "Lori" Tran-Matsuda`)
- **Location:** [scripts/civic-office-map.json:622-625](file:///root/GodWorld/scripts/civic-office-map.json#L622-L625), [scripts/cron-civic-run.js:2982](file:///root/GodWorld/scripts/cron-civic-run.js#L2982), [.claude/agents/city-clerk/IDENTITY.md:3](file:///root/GodWorld/.claude/agents/city-clerk/IDENTITY.md#L3)
- **Failure scenario (Attack Area 3):** No code path collides: the Sunday chain's audit clerk reads `readPersonaDir('city-clerk')` ([scripts/cron-civic-run.js:2982](file:///root/GodWorld/scripts/cron-civic-run.js#L2982)) and never reads `CLERK-01` or `civic-office-map.json`, while `workerAsk.js` / `workerWake.js` / `buildCivicDomainSlice.test.js:287` / `buildJaxSlice.test.js:147` resolve `CLERK-01` cleanly. However, `.claude/agents/city-clerk/IDENTITY.md:3` names **Dolores "Lori" Tran-Matsuda** (*Deputy City Clerk, Records & Document Compliance*), whereas `CLERK-01` (`POP-01253`) is **Odessa Arceneaux** (*City Clerk*). Keep the Deputy vs City Clerk distinction explicit if canon references both.

---

## Attack-Area Verification Notes

### 1. Readers of `scripts/civic-office-map.json` (`agentDir: null`, `answersOnly: true`, no `dutyDays`, `district: "citywide"`, `faction: "STAFF"`)
Every reader listed in the brief handles `CLERK-01` (`POP-01253`) and `CULTURE-DIR` (`POP-01254`) identically to `SUPT-SCHOOLS` (`POP-01183`):
- **[scripts/workerAsk.js:21-83](file:///root/GodWorld/scripts/workerAsk.js#L21-L83):** `workers()` joins both entries via `W.hasFill(o.officeId) && W.JOBS[o.officeId]` and `beatSliceKit.loadProfiles` ([output/simulation_ledger_snapshot.jsonl:1078-1079](file:///root/GodWorld/output/simulation_ledger_snapshot.jsonl#L1078-L1079) confirms both `POP-01253` Odessa Arceneaux and `POP-01254` Kiran Tavakoli exist as `Active` `CIV` citizens); `askWorkerTool` exposes both in the `office` enum and `askWorker` routes with DeepSeek `reasoning: { enabled: false }` and `patrol_set` stripped. (Cosmetic doc comment at `:5, :13` still says `"14 workers"`.)
- **[scripts/cron-civic-run.js](file:///root/GodWorld/scripts/cron-civic-run.js):** `:196` (`loadCouncilRoster`, `/^COUNCIL-/`); `:442` (`districtPackRef`, matches `agentDir`); `:579` (`runPrep`, matches `D1..D9`); `:706` (`if (!o.agentDir) continue;`); `:1018-1024` (`directiveRoster`, `MAYOR-01` / `/^COUNCIL-D\d$/`); `:2182` (`voiceIdentity`, matches `agentDir`); `:3185` (`workerRota`, `o.answersOnly !== true` keeps both off scheduled datawakes); `:4167` (`workerTemplateOn`); `:4462-4465` (`--office` manual lookup via `slugFor` mirrors `SUPT-SCHOOLS`).
- **[scripts/cron-work-wake.js:311-318](file:///root/GodWorld/scripts/cron-work-wake.js#L311-L318):** `if (!of.agentDir ...) return;` excludes both from Thursday auto-packs.
- **[scripts/officeWall.js:40, 46, 330](file:///root/GodWorld/scripts/officeWall.js#L40-L46):** skips `!agentDir`.
- **[scripts/civicSeat.js:28, 51](file:///root/GodWorld/scripts/civicSeat.js#L28-L51):** `isCouncilOffice` checks `/^COUNCIL-D\d$/`; `resolveOfficeRow(map, 'CLERK-01')` resolves by `officeId`.
- **[scripts/seatWake.js:94, 241](file:///root/GodWorld/scripts/seatWake.js#L94):**: `seatOffice` checks `/^COUNCIL-D(\d)$/` (`SEAT_RE`); `:241` adds `POP-01253` and `POP-01254` to `officePops` so officeholder reflections are excluded from resident complaints.
- **[scripts/citizenVoice.js:341](file:///root/GodWorld/scripts/citizenVoice.js#L341):** matches `popid` to show office title + any own-office position wall posts (`''` when none exist).
- **[scripts/buildCivicOfficeSlice.js:61, 414, 1045, 1124](file:///root/GodWorld/scripts/buildCivicOfficeSlice.js#L61):** `loadFactionPeers` checks `/^D\d$/` and `/^COUNCIL-/`; `loadPetitionPool` (`:1045`) excludes `officePopids`; `loadWorkingCity` (`:1124`) checks `o.projectId || /^CHIEF-/`.
- **[scripts/buildCivicDomainSlice.js:408-437](file:///root/GodWorld/scripts/buildCivicDomainSlice.js#L408-L437):** reads `Civic_Office_Ledger` / `Civic_Ledger`, not `civic-office-map.json`.
- **[scripts/validateTrackerUpdates.js:256](file:///root/GodWorld/scripts/validateTrackerUpdates.js#L256):** validates candidate proposals (`/^D\d$/` district guard skips `citywide`).
- **[scripts/cron-civic-gate.js:111](file:///root/GodWorld/scripts/cron-civic-gate.js#L111):** adds `deepseek/deepseek-v4.1-flash-1017` (already in `writerFamilies` from existing DeepSeek workers).
- **[scripts/cron-civic-game.test.js:1049-1092](file:///root/GodWorld/scripts/cron-civic-game.test.js#L1049-L1092)** & **[scripts/cron-civic-prep-route.test.js:12-20](file:///root/GodWorld/scripts/cron-civic-prep-route.test.js#L12-L20):** elected/political-seat filters remain unaffected.

### 2. `CULTURE-DIR` and `CLERK-01` fill data verification (`scripts/workerWake.js:528-564`)
- `CULTURE-DIR` (`:528-534`): column names (`CUL-ID`, `CulturalDomain`, `FirstSeenCycle`, etc.), `Business_Ledger` sector filter (`Nightlife & Entertainment`, `Sports Bar & Dining`), `Community_Programs` filter (`PRG-011`..`PRG-013` `Type: "arts"`), and `WorldEvents_V3_Ledger` domains (`CULTURE`, `Culture`, `FESTIVAL`, `CELEBRITY`) all match the local beat snapshots (`output/beats/{Cultural_Ledger,Business_Ledger,Community_Programs,WorldEvents_V3_Ledger}.jsonl`).
- `CLERK-01` (`:539-564`): `Initiative_Tracker`, `output/civic-voice/*_c<N>.json` (`statements[].type/decision/quote/statementId`), and all 13 `Civic_Office_Ledger` columns (`:541`) match local snapshots — aside from the **F1** omission of non-ledger offices (`CLERK-01`, `CULTURE-DIR`, `SUPT-SCHOOLS`, `PROJ-*`).

### 3. Seat-file parser check (`SEAT.md:12`)
- `git grep` across `scripts/` and `lib/` plus [scripts/cron-desk-run.js:222](file:///root/GodWorld/scripts/cron-desk-run.js#L222) and [scripts/newsroomWakePackages.js:69-73](file:///root/GodWorld/scripts/newsroomWakePackages.js#L69-L73) confirms `SEAT.md` is loaded verbatim as the reporter's prompt text — no parser extracts or splits the `ask_worker(...)` line. All five modified seat files ([carmen-delaine](file:///root/GodWorld/.claude/agents/carmen-delaine/SEAT.md#L12), [luis-navarro](file:///root/GodWorld/.claude/agents/luis-navarro/SEAT.md#L12), [celeste-tran](file:///root/GodWorld/.claude/agents/celeste-tran/SEAT.md#L12), [kai-marston](file:///root/GodWorld/.claude/agents/kai-marston/SEAT.md#L12), [sharon-okafor](file:///root/GodWorld/.claude/agents/sharon-okafor/SEAT.md#L12)) use the exact titles (`City Clerk`, `Director of Cultural Affairs`) matching `civic-office-map.json` and `ask_worker`.
