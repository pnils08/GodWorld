WIRING CARD — collectPropertyTax_ (function)   map: 2026-12-04 / 179 files / 1841 functions   **MAP STALE** (newest commit on phase05-citizens/generationalWealthEngine.js is 2026-12-08; regenerate with /stub-engine before trusting the S-field and tab lines below)

DEFINITION
  phase05-citizens/generationalWealthEngine.js:1879  `function collectPropertyTax_(ss, ctx, cycle)` — no function-level version string. File header reads `GENERATIONAL WEALTH ENGINE v2.1` (:3). Its own Logger line is :2024 (`'collectPropertyTax_ C' + cycle …`), no version. Tag in comments: engine.271 (:1867, :1878 `TAX_DAY_MIN_GAP = 26`).
  COLLISION: none (single definition across phase*/, lib/, utilities/, scripts/).

PHASE POSITION
  The function has no safePhaseCall_ of its own. It runs as Step 2.6 inside `processGenerationalWealth_` (generationalWealthEngine.js:106), wrapped in try/catch at :182–188 (error label `Phase5-PropertyTax`).
  production entry : Phase5-GenerationalWealth @ godWorldEngine2.js:771 (inside runWorldCycleLocked_, :575) — BEFORE Phase10-ExecuteIntents (:970)
  cycle-phases     : Phase5-GenerationalWealth @ godWorldEngine2.js:2499 (inside runCyclePhases_, :2368) — BEFORE Phase10-ExecuteIntents (:2676)
  Both entries wire the caller (processGenerationalWealth_) identically; the function is not wired directly in either.

CALLERS (16)
  phase05-citizens/generationalWealthEngine.js:183  `results.propertyTax = collectPropertyTax_(ss, ctx, cycle);`   (production, only non-test caller)
  scripts/cityRevenue.test.js:289  `E.collectPropertyTax_(w.ctx.ss, w.ctx, 120)`
  scripts/cityRevenue.test.js:307, :312, :321, :325, :328, :330, :333, :335, :337, :339, :342, :345, :349, :352  — same call shape (test harness, `E.` = loaded engine)
  (scripts/cityRevenue.test.js:363–374 reads the source text and slices `function collectPropertyTax_` … `function trackHomeOwnership_` — a text-coupled test, not a call.)

S FIELDS
  READ  cycleOfYear        @ :1883   writers: phase01-config/advanceSimulationCalendar.js::advanceSimulationCalendar_
  READ  careJusticeDemand  @ :1889, :1890, :1971 (via cityHoodMultipliers_)   writers: phase04-events/careJusticeService.js::runCareJusticeDemand_
  READ  treasury           @ :1885, :1886, :1887 (lastTaxCycle read)   writers: phase02-world-state/applyInitiativeImplementationEffects.js::applyInitiativeImplementationEffects_
  WRITE treasury           @ :1979 `treasury.lastTaxCycle = cycle;`   ** the map's treasury writer list does NOT include collectPropertyTax_ — map gap **
  WRITE storyHooks         @ :1997 (`S.storyHooks = S.storyHooks || []`), :2002, :2016 (`hooks.push`)   readers (map): many, incl. generationalWealthEngine.js::collectPropertyTax_ itself; no ORPHAN
  (no PHANTOM: all three READ fields have writers in the map.)

OTHER CTX
  ctx.summary (`S = ctx.summary || {}`) @ :1881
  ctx.ledger (`.headers`, `.rows`, `.dirty = true` on payers) @ :1892, :1895, :1969 — in-memory mutation of ledger rows: `adults[a].row[iWealth|iLife] = …` @ :1957, :1963
  ctx (passed to cityRevenueConfig_ :1882, simYearOf_ :1901, homeMarketRent_ :1920, cityChargeNetWorth_ :1950, postTreasuryRevenue_ :1977/:1989, logEngineError_ n/a here)
  ss.getSheetByName('Household_Ledger') @ :1891; ss.getSheetByName('Business_Ledger') @ :1983

WRITE PATH
  INTENT  postTreasuryRevenue_(ctx,'PROPERTY-TAX',…) @ :1977 → City_Treasury (helper at applyInitiativeImplementationEffects.js:1402, queueAppendIntent_ @ :1416)
  INTENT  postTreasuryRevenue_(ctx,'BUSINESS-TAX',…) @ :1989 → City_Treasury (same helper; reached only when cfg.businessTaxRate > 0 and Business_Ledger exists)
  DIRECT  none in the function body. Reads only: hhSheet.getDataRange() @ :1906, bizSheet.getDataRange() @ :1985. Household_Ledger and NetWorth changes are made on in-memory ctx.ledger rows (:1957–1963, :1950 via cityChargeNetWorth_) and flagged `ctx.ledger.dirty = true` @ :1969; the flush that persists them is not in this function — not traced.
  Math.random  none in collectPropertyTax_ (:1876 comment says "No rng"). Module-level `Math.random` mentions in generationalWealthEngine.js are comments only (:37, :600).
  Position of writes: both INTENT writes (:1977, :1989) are executed inside the caller, which is BEFORE Phase10-ExecuteIntents in both entries (see PHASE POSITION); the queued City_Treasury intents therefore drain at Phase 10.

TABS
  Household_Ledger  writers (map): 8 incl. generationalWealthEngine.js::updateHeritage_ · readers (map): incl. generationalWealthEngine.js::collectPropertyTax_ · this function: READ only (:1891, :1906)   manifest: SHEETS_MANIFEST.md:46, :170
  Business_Ledger   writers (map): 6 incl. generationalWealthEngine.js::applyOwnerDraw_ · readers (map): incl. generationalWealthEngine.js::collectPropertyTax_ · this function: READ only (:1983, :1985)   manifest: SHEETS_MANIFEST.md:27, :170
  City_Treasury     writers (map): applyInitiativeImplementationEffects_, postTreasuryRevenue_ · readers (map): same two · this function: INTENT via postTreasuryRevenue_ (:1977, :1989)   manifest: SHEETS_MANIFEST.md:40 (engine.262, S502)

OPEN WORK
  engine.271  C120: first property-tax day. Fines, court and tickets proven at C110 | live-observing | engine-sheet   (docs/engine/ROLLOUT_PLAN.md:34)
  docs/plans/2026-09-21-care-and-justice-system.md §engine.271 read-before and design (:686); design table row "Property tax" (:733); live-fire record C111 (:761); business tax 1% ruling (:767)
  docs/plans/2026-10-16-the-money-game.md:39 (Property tax engine.271, live)
  (ROLLOUT grep for the bare function name `collectPropertyTax_`: no matches; hits found only by `engine.271`.)

HISTORY
  Last 6 commits touching phase05-citizens/generationalWealthEngine.js (none of the six is labelled engine.271):
  3bfc18863 engine.369 Cut 2 (branch): agy diff review fold …
  3aab381cd engine.369 Cut 2 (branch e369-cut2, NOT on main): at the retirement event …
  ca56aff33 engine.369 Cut 1: a Retired citizen is not stamped stagnant …
  5d8e9d12b engine.370 LIVE: PROD stage 103 @238 … applyOwnerDraw_ set Income once per business …
  3d002a4cf engine.377: a retirement fires as a retired citizen …
  a85209c28 engine.361: life-log rows complete …

FILES OPENED
  phase05-citizens/generationalWealthEngine.js (:106–220 region read via :150–199; :1870–2028 read in full for the function; :2010–2059 read)
  phase01-config/godWorldEngine2.js (:740–779 read; grep for Phase5-Generational*, Phase10-ExecuteIntents, function headers, Math.random)
  phase02-world-state/applyInitiativeImplementationEffects.js (:1402–1425 read; grep for engine.271 / postTreasuryRevenue_ / cityRevenueConfig_ etc.)
  scripts/cityRevenue.test.js (grep only — call sites)
  scripts/ (grep, 853 files scanned for the call name; hits are cityRevenue.test.js only)
  docs/engine/ROLLOUT_PLAN.md (grep ×2)
  docs/plans/2026-09-21-care-and-justice-system.md, docs/plans/2026-09-29-sim-holiday-calendar.md, docs/plans/2026-10-16-the-money-game.md, docs/plans/2026-11-07-former-player-next-chapter.md (grep)
  docs/engine/SHEETS_MANIFEST.md (grep)
  docs/engine/ENGINE_STUB_REVERSE.json (via map_lookup sfield/sheet/mapmeta)
  map_lookup ctxmap on `collectPropertyTax_` returned the field-map template as a phantom read; the name is a function, not a ctx.summary field, so that result is NOT a wiring fact and is not used on the card.

---

## Coverage (measured by the harness, not claimed by the agent)

- engine phase files in repo: **127**
- opened by this run: **127** (100%)
- never opened: **0**


_agent=engine-wiring model=anthropic/claude-haiku-5.5 provider=openrouter turns=6 toolCalls=28 in=154135 out=10171_
_Any count in the report above that disagrees with this footer is the agent's claim, not a measurement._