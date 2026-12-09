WIRING CARD — City_Treasury (tab)   map: 2026-12-04 / 179 files / 1841 functions   **MAP STALE**: `applyInitiativeImplementationEffects.js` newest commit 2026-12-06 is later than the map's generated date. Regenerate with `/stub-engine` before relying on the STUB_REVERSE lines below.

DEFINITION
  Tab has no code definition. Tab writers (STUB_REVERSE `sheets.City_Treasury`):
  - `phase02-world-state/applyInitiativeImplementationEffects.js::applyInitiativeImplementationEffects_` @ :227 (opens treasury :302–:317, reads via `readTreasuryLedger_` :306, queues entries :1012)
  - `phase02-world-state/applyInitiativeImplementationEffects.js::postTreasuryRevenue_` @ :1402 (queues REVENUE row :1416)
  - Indirect callers of `postTreasuryRevenue_` (not in the map's writer list): `phase05-citizens/judicialLifecycle.js:696, :704` (inside `runJudicialLifecycle_` @ :548); `phase05-citizens/generationalWealthEngine.js:1977, :1989` (inside `collectPropertyTax_` @ :1879, called at :183 inside `processGenerationalWealth_` @ :106); `phase04-events/chaosCarsEngine.js:481` (inside `writeCitizenEvent_` @ :442, called at :762 inside `runChaosEvent_` @ :727)
  - COLLISION: none

PHASE POSITION
  production entry : Phase2-InitiativeEffects → applyInitiativeImplementationEffects_ @ godWorldEngine2.js:676 — BEFORE Phase10-ExecuteIntents (:970)
  cycle-phases     : Phase2-InitiativeEffects → applyInitiativeImplementationEffects_ @ godWorldEngine2.js:2404 — BEFORE Phase10-ExecuteIntents (:2676)
  Postings from the other writers, same two entries:
  - Phase4-ChaosCars (runChaosCarsEngine_) @ :710 / :2438 — BEFORE executor
  - Phase5-GenerationalWealth (processGenerationalWealth_) @ :771 / :2499 — BEFORE executor
  - Phase5-Judicial (runJudicialLifecycle_) @ :750 / :2478 — BEFORE executor
  All queued writes are intents and execute at Phase10-ExecuteIntents. No DIRECT writes found (see WRITE PATH).

CALLERS (tab-level; the sites that name the tab)
  phase02-world-state/applyInitiativeImplementationEffects.js:302 — `ss.getSheetByName('City_Treasury')` (read)
  phase02-world-state/applyInitiativeImplementationEffects.js:1012 — `queueAppendIntent_(ctx, 'City_Treasury', treasury.entries[te], …)`
  phase02-world-state/applyInitiativeImplementationEffects.js:1416 — `queueAppendIntent_(ctx, 'City_Treasury', row, 'engine.271 treasury ' + counterparty, 'civic', 5)`
  phase02-world-state/applyInitiativeImplementationEffects.js:509 — error text only (City_Treasury unavailable)
  phase02-world-state/applyInitiativeImplementationEffects.js:1310 — error text (header check in `readTreasuryLedger_` @ :1303)

S FIELDS
  Not applicable to a tab card. Note: the tab-level reader of the tab's balance is `S.treasury` (written at applyInitiativeImplementationEffects.js:1014). Field map not run; no field card requested.

OTHER CTX
  `ctx.config.treasuryOpeningBalance` @ applyInitiativeImplementationEffects.js:315 (read, opening balance)
  `ctx.config.cycleCount` @ :304 (read)
  `ctx.summary.treasury` (`S.treasury`) @ :1406 read, :1413–:1414 write, in `postTreasuryRevenue_`

WRITE PATH
  INTENT  queueAppendIntent_ 'City_Treasury' @ applyInitiativeImplementationEffects.js:1012 → City_Treasury (loop over `treasury.entries`; includes OPENING, PREFUNDED, and the treasury.post entries)
  INTENT  queueAppendIntent_ 'City_Treasury' @ applyInitiativeImplementationEffects.js:1416 → City_Treasury (via `postTreasuryRevenue_`; REVENUE rows)
  DIRECT  none. grep of applyInitiativeImplementationEffects.js for setValue|setValues|appendRow|clearContent|deleteRows|insertSheet|getRange( returned no matches.
  Math.random: none in applyInitiativeImplementationEffects.js. chaosCarsEngine.js has only comments mentioning Math.random (:13, :76–:77).
  EXPENSE rows: the SHEETS_MANIFEST.md:40 and plan docs cite `applyInitiativeImplementationEffects.js:1194` for the M20 (2) EXPENSE write. I did not read :1194, so its exact line is NOT VERIFIED on this card.

TABS
  City_Treasury  writers: applyInitiativeImplementationEffects_ (:1012, INTENT, Phase 2); postTreasuryRevenue_ (:1416, INTENT, from Phases 4–5)
                 readers (in-file): applyInitiativeImplementationEffects_ (:302, :305), readTreasuryLedger_ (:1303)
                 readers (scripts/lib, read-only):
                   scripts/civicFloor.js:207 — `getSheetAsObjects('City_Treasury')`
                   scripts/seatWake.js:270, :290 — `tab('City_Treasury')`
                   scripts/workerWake.js:242 — `rows('City_Treasury')`; :717 list
                   scripts/cron-desk-writer.js:945 — SEAT_SHEET_TABS; :941 SHEET_READ_NEWEST_LAST; :786 sheet_read allowlist
                   scripts/buildEconomySlice.js:168, :614 — `beats.City_Treasury`, `K.treasuryWeek`
                   scripts/buildCivicDomainSlice.js:942 — `K.treasuryWeek(deck.tabs.City_Treasury …)`; :262 dump list
                   scripts/buildSafetySlice.js:78 — `K.courtCases(…, beats.City_Treasury, …)`
                   scripts/buildCivicSlice.js:79 (beat file read); scripts/cron-civic-run.js:1844 (beat file read)
                   scripts/beatSliceKit.js:807 — documents the treasury week reader (`treasuryWeek`)
                   lib/civicMolds.js:68 — comment: rows are City_Treasury objects
                 manifest: docs/engine/SHEETS_MANIFEST.md:40 (the entry itself; "No runtime create — the tab is created by hand"; Entries OPENING/PREFUNDED/REVENUE/APPROPRIATION/RENEWAL/EXPENSE)
                 Tab map: STUB_REVERSE `sheets.City_Treasury` writers = applyInitiativeImplementationEffects_ and postTreasuryRevenue_; readers = the same two functions only. The map does not list the scripts/ readers, so the reader list above is from grep, not from the map.

OPEN WORK
  engine.271  C120: first property-tax day. Fines, court and tickets proven at C110 | live-observing | engine-sheet (docs/engine/ROLLOUT_PLAN.md:34)
  engine.262  NOT FOUND in ROLLOUT_PLAN.md (grep for engine\.262 returned only the engine.271 row)
  docs/plans/2026-09-21-care-and-justice-system.md:690 — "What the treasury is today (applyInitiativeImplementationEffects.js:290-326)"; :727 — postTreasuryRevenue_ design row; :781–:788 — City_Treasury beat-slice rows
  docs/plans/2026-11-27-initiatives-propose-vote-pass-fail.md:280 — "Wiring card for City_Treasury first (engine-wiring agent, 2026-12-01)"; :495 — M20 (2) built f0839683c; :395 — M12 money report
  docs/plans/2026-11-10-role-citizens-wake-as-themselves.md:177 — "City_Treasury has no district column; M20 (2) writes `D5 …` at … applyInitiativeImplementationEffects.js:1194"
  docs/plans/2026-09-26-future-build-ideas.md:141 — tab design (APPROPRIATION / RENEWAL / REVENUE / RETURN)

HISTORY (file history, `phase02-world-state/applyInitiativeImplementationEffects.js`; not tab-specific)
  c23e83805 Engine batch, candidate (not on PROD) — engine.362 / engine.322 / engine.214 8b / engine.323 T1 …
  4e5c0fef6 civic.51 M20 (3): a passed motion leaves a place …
  f0839683c civic.51 M20 (2): the city carries a standing program whose own money runs short … one EXPENSE line a district on City_Treasury …
  e1fa73d81 civic.51 M20 (1): a standing thing reads its Stage …
  5e46e8185 civic.51 M18: housing motion / building motion channels
  16c655dba civic.51 M16: seat's approval follows what it did on the floor

FILES OPENED
  grep: phase*/*.js; lib; utilities; scripts; docs/engine/SHEETS_MANIFEST.md; docs/engine/ROLLOUT_PLAN.md; docs/plans; phase02-world-state/applyInitiativeImplementationEffects.js; phase01-config/godWorldEngine2.js; phase05-citizens/generationalWealthEngine.js; phase05-citizens/judicialLifecycle.js; phase04-events/chaosCarsEngine.js
  read_file: phase02-world-state/applyInitiativeImplementationEffects.js (:290–:329, :1000–:1019, :1296–:1325, :1392–:1421); docs/engine/SHEETS_MANIFEST.md (:40)
  map_lookup: sheet City_Treasury; mapmeta godWorldEngine2.js; mapmeta and gitlog applyInitiativeImplementationEffects.js; ctxmap `summary` (run by mistake, unused on this card)

NOT SCANNED / GAPS
  - `scripts/` grep ran over all 853 files with no tool failure. No TOOL_FAILED results in this dispatch.
  - The sites at applyInitiativeImplementationEffects.js :1194 (EXPENSE) and the full body from :329 to :1000 were not read; treasury.post call sites beyond :1012 are NOT VERIFIED.
  - The `postTreasuryRevenue_` callers in judicialLifecycle.js, generationalWealthEngine.js and chaosCarsEngine.js were checked only for enclosing function and phase; their bodies were not read.
  - Label mismatch (not a git finding): the file header says `applyInitiativeImplementationEffects_ v1.1` (:3), while its own Logger lines say `v1.0` (:242, :1077).

---

## Coverage (measured by the harness, not claimed by the agent)

- engine phase files in repo: **127**
- opened by this run: **127** (100%)
- never opened: **0**


_agent=engine-wiring model=anthropic/claude-haiku-5.5 provider=openrouter turns=5 toolCalls=27 in=233057 out=13069_
_Any count in the report above that disagrees with this footer is the agent's claim, not a measurement._