# engine.394 Task 5 — who reads the mirror and As_Roster (2026-12-11; Explore agent, not yet checked line by line)

For "The cards everywhere" (builder 2026-12-11). Open each pointer before the cut.

## Mirror readers (output/player_truesource_mirror.json; written only by ingestPlayerTrueSource.js:1143-1152)
- LIVE — buildMarburySlice.js: build() reads it at :99; parseCard :46-73 (seasons only), seasonLine :75-82, rateLine :84-96 (worked K/9, BB/9, K/BB, AB/HR, AB/SO). Elliot Marbury, Wednesday (newsroom-fanout.js:52, :457; cron-desk-run.js:84).
- LIVE — cron-desk-writer.js toolDossierRead :959-1001: cards branch :963-977 when opts.cards; mirror branch :978-1000 (via Marbury's parseCard). Caller :1206 `{ cards: SEAT_DOSSIER }` → Marbury (no seatFile) gets the mirror at W3. W1 :1766 always cards (seatDossier seats only).
- DORMANT — sportsSubstrate.js loadTrueSourceMirror :621-623, dossierFactsFor :647-690 → buildAnthonySlice.js :369-370 and buildHalSlice.js :440-441. Both are superseded by BEAT_BUILDERS buildAnthonyRecord / buildHalRecord (cron-desk-run.js:76-77, newsroom-fanout.js:447-448).
- Suites: buildMarburySlice.test.js:29-59; cron-desk-writer.test.js:118-140 (toolDossierRead, mirror branch, no opts).
- seatDossier: true today: p-slayer, anthony-raines, hal-richmond (newsroom-wake-packages.json :284, :341, :474). The comment at cron-desk-writer.js:963-966 still says Hal keeps the mirror; that is stale.

## Marbury moves to the cards like the others (builder 2026-12-11: "nothing gates on it, why would Marbury look at old cards")
- The "his blockers bar ratings and contracts" reason (agy 2026-11-24, cron-desk-writer.js:963-966 comment) is no code gate. It is review-profile text the Rhea model reads (cron-desk-run.js:3371 → cron-rhea-gate.js:642), and a model finding sends nothing back (pipeline.114: code-checked findings only).
- Cut: toolDossierRead reads the cards for every caller (:1206), buildMarburySlice reads cards.json, and the stale comment goes. The mirror is retired.
- His package's packet-confinement text goes too (builder: "Nothing gates on a packet , that's puppeting"): newsroom-wake-packages.json:393 textureConditions line, :399 blocker.
- Suites to re-pin: buildMarburySlice.test.js:29-59, cron-desk-writer.test.js:118-140.

## As_Roster named in prompts and bags (no sheet_read allowlist carries it: cron-desk-writer.js:940-942)
- cron-desk-writer.js: :87-88 (Anthony bag hint), :165 (Marbury), :171 (Ariana), :1558, :1564 (stances); cron-desk-run.js :968, :971.
- docs/media: MARBURY_DATA_BAG.md :8, :33-34, :67-68; ARIANA_ANALYTICS_BAG.md :8, :16; ANTHONY_ANALYSIS_BAG.md :8-9, :27, :38, :66, :83, :89, :112, :117, :128, :163; P_SLAYER_CHARGE_BAG.md:29.
- Voices: docs/media/voices/elliot_marbury.md:7, ariana_reyes.md:7.
- .claude/agents: elliot-marbury/RULES.md:26; ariana-reyes/RULES.md:11; anthony-raines IDENTITY.md:52, LENS.md:37,41, RULES.md:14,23,35. agent-memory: elliot-marbury:14, ariana-reyes:15. scripts/persona-map.json:116.
- These are files other pipelines run on: editing them needs this row to name them as owned (TERMINAL.md §Jobs).
