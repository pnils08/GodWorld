# agy brief — infrastructure.10 plan, Supermemory v5 migration (engine-sheet, 2026-12-07)

One review of a plan, before any code. Read-only, run nothing, call no API. Write to `output/antigravity/2026-12-07-review-i10-plan.md`.

**Read:** `docs/plans/2026-10-06-supermemory-v5-migration.md` — §Tasks (new today, the thing under review), with §Field map, §The design decision, §Search quality, §Caller recount for context. The recount's full table: `output/engine-sheet/2026-12-06-i10-caller-recount/findings.md`.

**Code the plan rests on:** `lib/supermemory.js` (whole file — the wrapper Task 2 changes); its callers' result reads: `scripts/loreWriter.js:243-265`, `scripts/cron-desk-writer.js:1142-1175`, `lib/discordLookups.js:456-470`, `lib/personaProvider.js:355-366`, `scripts/mags-discord-bot.js:340-350`, `lib/mags.js:770-780`, `scripts/buildArchiveContext.js:66-72`, `scripts/buildBusinessCards.js:141-146, :575-580, :684-690`, `scripts/ingestEditionWiki.js:625-680`; the dry-run guard `scripts/guard/nowrite.js:65-72` (`netOk`); `scripts/scanCitizenPages.js:340-370` (the one call already on v5); `lib/citizenPage.js:170-200, :230-280`.

Attack these:
1. **The Task 2 adapter.** Task 2 returns today's v3 result shape from a v5 search so the 15 callers stay unedited. List every field each caller above reads off a result (`documentId`, `title`, `metadata.*`, `chunks[].content`, `chunks[].isRelevant`, `memory`, `content`, a score). Which can a v5 search not supply, per the plan's field map? Where would an adapter that sets `isRelevant: true` on every returned chunk change what a caller keeps (e.g. a caller that relied on v3 marking some chunks not relevant)?
2. **Fan-out.** v3 searches several container tags in one call (`mags-discord-bot` passes `world-data` + `bay-tribune`); Task 2 makes one call per namespace and merges by score. Is a score comparable across namespaces? What does a caller that dedups on `documentId` see when the same document lists under two namespaces (the plan says old double-tagged docs list under both)?
3. **Fail-soft plus a status line.** `loreWriter` and `cron-desk-writer` read `[]` as "the lookup failed". Does any caller read `[]` as "nothing exists" and act on it (write a new card, mint, delete)? The card builders' dedup is the suspect.
4. **Order and blast radius.** Task 2 flips all 15 wrapper callers at once (no switch; rollback = revert). Is there a caller whose break is not visible within a day (weekly Saturday run, the Sunday chain, a pm2 daemon that loaded the old file and keeps it until restart)?
5. **Guard widening (Task 2).** The plan widens `netOk` for v5 read POSTs only. Does any v5 read path share a prefix with a write path the widening could let through (`/ns/<ns>/document` add is POST)?
6. **Rule 3.** Does any task make a reader search a namespace it does not search today?
7. **What is missing** from Tasks 1–7 that the recount lists (live callers, guards, tests, the plugin patch, `.grok` MCP, the two `/v4/memories` adds).

Each finding: file:line, failure scenario, severity. Verdict line: `**Verdict:** SHIP / SHIP-WITH-FIXES / HOLD`.
