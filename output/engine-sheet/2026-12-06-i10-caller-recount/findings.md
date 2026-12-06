# infrastructure.10 caller recount (read-only), 2026-12-06

Method: `grep -rnI` over scripts lib dashboard phase* utilities .claude .agents .gemini .grok .codex package.json ecosystem.config.js .mcp.json, excluding node_modules, output, archive, `.claude/worktrees` (10 stale agent worktrees copy every file and would triple the hits); `crontab -l`; `pm2 jlist`; each site opened at the line. Liveness proven by caller grep (callers listed). Key env names only, no values read. Plugin/MCP surfaces outside the repo are listed under "Not repo code".

Vendor docs: context7 only serves the pre-v5 docs (still shows /v3/documents + /v4/search as canonical), so it gave no mapping. The vendor guide https://supermemory.ai/docs/migration/api-v5 was fetched with WebFetch; its mapping matches the plan's field map (section "Vendor guide check" below adds items the plan lacks).

Env names in code: `SUPERMEMORY_CC_API_KEY` (every caller); `SUPERMEMORY_API_KEY` (sessionSummaryToSupermemory.js:77 fallback; `.gemini/boot.sh:8` and `.gemini/search-all.sh:8` map CC key to it for the CLI); `SUPERMEMORY_BASE_URL` (sessionSummaryToSupermemory.js:58 only). No SDK dependency in package.json or package-lock.json: all HTTP is raw https/fetch; the CLI runs as `npx supermemory` with no pin (npx cache holds supermemory 4.0.0 and 5.1.2).

## 1. Shared helpers (what everything funnels through)

| Helper | What it covers | API |
|---|---|---|
| `lib/supermemory.js` (`search`, `searchContext`) | SEARCH ONLY. No add/list/get/delete in it. Fail-soft: any error, bad JSON, timeout, or missing key resolves `[]`/`''`. `containerTags` array -> `POST /v3/search` (:57); singular `containerTag` -> `POST /v4/search` + `searchMode` (:46-57). `searchContext` filters `chunks[].isRelevant` (:93) | v3+v4 |
| `lib/citizenPage.js` (citizen page store, `cp-<POPID>`, parent `citizen-pages`) | write `POST /v3/documents` :185 (tags `[PARENT_TAG, tag]` :180); `POST /v4/search` hybrid :239; `POST /v3/search` :266; `POST /v3/documents/list` :308,350,372; `GET /v3/documents/{id}` :325,378. Own https, does not use lib/supermemory | v3+v4 |
| `lib/personaProvider.js` store (`mags`, `talk-<POPID>`) | search via lib/supermemory :358 (v3); `GET /v3/documents/{customId}` :374; `POST /v3/documents` :408 | v3 |
| `scripts/maraMemory.js` (container `cp-<POP>`, parent `citizen-pages`) | own wrapper: `/v3/search` :39, list :57,75, GET :64, `POST /v3/documents` :90 with `[PARENT, CONTAINER]` | v3 |
| `scripts/godworld-mcp.py` `supermemory_search` | `npx supermemory search --namespace` (CLI 5.x, already moved 2026-10-08); containers bay-tribune, world-data, wd-business/citizens/cultural/faith/initiative/neighborhood/player-truesource/summary | CLI 5.x |
| `scripts/brainSearch.js` | `npx supermemory search/add/docs delete --namespace` on `sl-godworld`, `sl-rules` (:77,:91,:148) | CLI 5.x |

## 2. Call-site table

Legend. Op: S search, A add/upsert, D delete, L list, G get, P profile. Path: W = through lib/supermemory.js, B = bypass (own https/fetch), C = CLI. Run: cron / pm2 / MCP / chain (hand-fired weekly /run-cycle or skill run) / hand (no scheduled caller) / dead (no caller).

### 2a. Live: cron, pm2, running MCP, or the Sunday chain

| File:line | Op | API at the line | Container(s) | Run by | Path |
|---|---|---|---|---|---|
| lib/mags.js:775 | S | searchContext, v3 | mags | discord-reflection.js (cron 07/12/19), moltbook, bot | W |
| lib/discordLookups.js:458-461 | S | search v3, reads `isRelevant` | caller tags | mags-discord-bot (pm2) | W |
| lib/personaProvider.js:358,374,408 | S/G/A | W search v3; GET+POST /v3/documents | mags, talk-POPID | bot (pm2) | W + B |
| lib/citizenPage.js (above) | S/A/L/G | v3 + v4 | cp-POPID + citizen-pages | citizen-wake, citizen-exchange (cron), moltbook-heartbeat (cron), cron-undocked-run, cron-civic-run, workerWake/cron-work-wake, discord-reflection, cron-desk-run, dashboard/server.js:2409 (pm2), bot, citizenVoice, citizenMemoryTool, civisJournal, magsPage*.js | B |
| lib/wakePerception.js:600,613 | L/G | `/v3/documents/list`, `GET /v3/documents/{id}` | wd-citizens | citizen-wake, citizen-exchange, workerWake, citizenVoice, cron-civic-run | B |
| scripts/mags-discord-bot.js:343 | S | searchContext v3 | world-data + bay-tribune (2 tags) | pm2 mags-bot | W |
| scripts/mags-discord-bot.js:391-392 | P | `POST /v4/profile` `{containerTag:'mags'}` | mags | pm2 mags-bot | B |
| scripts/cron-work-wake.js:384,397 | L/G | `/v3/documents/list`, `GET /v3/documents/{id}` | cp-POPID tags | cron Tue/Thu 20:18 | B |
| scripts/cron-saturday-run.js:324 | A | `POST /v3/documents` (`postDocument`), tags `[bay-tribune, journalist-*, ...]` :295 | bay-tribune+; `mags` for Pulse (:2255,:2286) | cron Sat 16:00 and weekday `--step daily` 18:50 | B |
| scripts/cron-saturday-run.js:481 | D | `deleteDocument` imported from ingestEdition (`DELETE /v3/documents/{customId}`) | bay-tribune | same crons | B |
| scripts/cron-saturday-run.js:1992-1993 | S | lib search v3 | mags | same | W |
| scripts/cron-saturday-run.js:2147 | A | spawns ingestEdition.js | bay-tribune | same | B (via ingestEdition) |
| scripts/ingestEdition.js:372,408 | A/D | `POST /v3/documents`, `DELETE /v3/documents/{customId}` | bay-tribune | spawned by cron-saturday-run; loreIngest; post-publish skill | B |
| scripts/sweepCanonIngest.js:94,98,171 | L/A | `/v3/documents/list` (paged, server tag filter ignored), `POST /v3/documents` | bay-tribune | cron Sat 17:30 | B |
| scripts/scanCitizenPages.js:96,118 | L/G | `/v3/documents/list`, `GET /v3/documents/{id}` | citizen-pages | cron-desk-run, cron-rhea-gate, newsroomSourcing, loreWriter, buildLivesSlice, buildPulseSlice | B |
| scripts/scanCitizenPages.js:357 | S | **already v5**: `POST /ns/citizen-pages/search` `{query,limit}` | citizen-pages (parent) | same | B |
| scripts/cron-desk-writer.js:1142 | S | lib search v3, reads `isRelevant` :1162 | bay-tribune | cron Mon-Fri 18:15 write wake (canon_recall) | W |
| scripts/loreWriter.js:243 | S | lib search v3, reads `isRelevant` :256 | bay-tribune | cron Fri 15:00 (cron-lore-run) | W |
| scripts/maraMemory.js (above) | S/A/L/G | v3 | cp-POP, citizen-pages | cron-civic-run (hourly tick and Sunday chain) | B (own) |
| scripts/buildCitizenCards.js:141,212-262,322-397 | S/A/L/G/D | W search v4 hybrid; own smRequest v3 documents/list/GET/DELETE/POST | search bay-tribune; writes `[world-data, wd-citizens]` | pm2 wd-cards-daemon (execFile per change) | W + B |
| scripts/buildBusinessCards.js:144,169-438 | same | same | `[world-data, wd-business]` | wd-cards-daemon | W + B |
| scripts/buildCulturalCards.js:149,170-458 | same | same | `[world-data, wd-cultural]` | wd-cards-daemon | W + B |
| scripts/buildFaithCards.js:118,138-309 | same | same | `[world-data, wd-faith]` | wd-cards-daemon | W + B |
| scripts/runCycle.js:340 | A | `POST /v3/documents` | `[world-data, wd-summary]`, `[world-data, wd-snapshot]` | `/run-cycle` step 5 (replaced the skill's curl loop) | B |
| scripts/brainSearch.js:77,91,148 | A/D/S | CLI 5.x | sl-rules, sl-godworld | cron 04:15 `--sync`; hand | C |
| scripts/godworld-mcp.py:210 | S | CLI 5.x | see section 1 | godworld MCP server (.mcp.json) | C |

### 2b. Hand or skill run (no cron, no pm2; reachable only when a person or skill runs it)

| File:line | Op | API at the line | Container | Caller |
|---|---|---|---|---|
| scripts/buildInitiativeCards.js:112,138-296 | S/A/L/G/D | same shape as 2a builders | `[world-data, wd-initiative]` | auditCardLayerCensus text only; not in wdCardsDaemon |
| scripts/buildNeighborhoodCards.js:121,147-306 | same | same | `[world-data, wd-neighborhood]` | auditCardLayerCensus, backfillNeighborhoodEducation text only |
| scripts/buildArchiveContext.js:69 | S | searchContext v3 | per query | buildDeskFolders.js (desk skills) |
| scripts/ingestEditionWiki.js:585,628,637 | A/S/D | `POST /v4/memories` (`memories:[…]`+`containerTag`), lib search, `DELETE /v3/documents/{id}` | bay-tribune | post-publish, write-supplemental skills |
| scripts/ingestCivicWiki.js:287 | A | `POST /v4/memories` | bay-tribune | post-publish skill |
| scripts/ingestPlayerTrueSource.js:375-623 | A/L/G/D | v3 documents, list, GET, DELETE | `[world-data, wd-player-truesource]` | post-publish skill, buildHalSlice etc. (text) |
| scripts/supermemory-ingest.js:88 | A | `POST /v3/documents` | bay-tribune | none found (only auditWriterExitCodes names it) |
| .agents/skills/godworld_batch_ingest/scripts/batchIngestDriveFolder.js:30 | S | `POST /v3/search` | per run | agy skill |
| scripts/queryFamily.js:29 | S | `POST /v4/search` | per run | no caller found |
| scripts/dedupWdCitizens.js:60,144 | L/D | v3 list, DELETE | wd-citizens | buildBusinessCards/buildCulturalCards text |
| scripts/wipeWorldDataSnapshots.js:118-246 | L/G/D | v3 list, GET, DELETE | world-data | hand |
| scripts/auditBayTribune.js:223-308 | L/G | v3 list, GET | bay-tribune | hand |
| scripts/auditBayTribuneUnknowns.js:140-174 | L/G | v3 list, GET | bay-tribune | hand |
| scripts/auditWorldData.js:174-258 | L/G | v3 list, GET | world-data | hand |
| scripts/auditCardLayerCensus.js:122 | L | v3 list | world-data | hand |
| .claude/skills/post-publish/SKILL.md:212,225 | A | inline `curl POST /v3/documents` | world-data | skill text (write gate pre-tool-check.sh:276 keys on host, not path) |
| .claude/skills/save-to-bay-tribune/SKILL.md:44 | A | inline `curl POST /v3/documents` | bay-tribune | skill text |
| .gemini/search-all.sh:12 | S | `npx --no-install supermemory search --namespace` | per run | agy (CLI 5.x, already fine) |
| .claude/agents/rhea-morgan/{IDENTITY.md:42,62-68, RULES.md:103-104, SKILL.md:28,29,49} | S | prose telling the agent `npx supermemory search --tag <x>`; `--tag` is the 4.x flag, the plan records CLI 5.x broke on it | bay-tribune, world-data, wd-* | instruction text; whether the gate agent runs it was not checked |
| .claude/skills/sift/SKILL.md:184, diagnose/SKILL.md:116, TERMINAL.md:94, AGENTS.md:35 | S/A | prose CLI, already `--namespace` (diagnose uses `tags list`, a 4.x-era command, not checked on 5.x) | mags, sl-godworld | instruction text |

### 2c. Dead

| File | Evidence |
|---|---|
| scripts/sessionSummaryToSupermemory.js:201 (`POST /v3/documents`, container `session-logs`) | removed from sessionEndMechanical.js (:412-413, retired 2026-12-04); not in crontab; remaining hits are comments and session-end SKILL history |
| scripts/daily-reflection.js:324,358 | crontab line 1 "DISABLED S187 ... orphan script, no cron entry"; also calls `mags.saveToSupermemory`, which lib/mags.js:784 says was removed 2026-11-10, so it would throw if run |
| scripts/migrateSupermemory.js:74-109 (v3 list/GET/POST) | zero callers; plan already calls it stale |
| scripts/saveCivicNarratives.js | no Supermemory call in the code (comment only), zero callers |

### 2d. Guards, hooks, config that name the API (no call, but keyed on v3/v4 or the host)

| File:line | Fact |
|---|---|
| scripts/guard/nowrite.js:70 | dry-run guard's network allowlist: `POST` only for exact paths `/v3/search`, `/v4/search`, `/v3/documents/list`. A `/ns/{ns}/search` or `/ns/{ns}/list/documents` POST would be refused (EACCES). Not in the plan. Self-test: guard/nowrite.selftest.js:21 |
| .claude/hooks/pre-tool-check.sh:276-292 | blocks curl mutation by host (`api.supermemory.ai`) and `npx supermemory add/ingest/update/delete` outside an allowlist; path-independent. Plan said :286, now :276/:291 |
| .claude/hooks/post-write-check.sh:39 | greps written files for `containerTags.*godworld`; plan said keep it matching `namespace` too |
| .claude/settings.json:100-102 | allow `npx supermemory add*`, `ingest*`, `curl *api.supermemory.ai*` (host only); :144 matcher names the MCP save tools |
| .claude/hooks/memory-write-guard.sh:18 | MCP tool-name regex only |
| .claude/hooks/session-startup-hook.sh:177-199 | re-applies `scripts/supermemory-patch/recall-directive.patch` onto the installed plugin; the patch uses `/v4/search` (patch:45,53) |
| scripts/claude-mem-patch/redact-gate.js:30 | patches the plugin's hooks/capture.js |
| .claude/hooks/session-eval.js:49 | a tool-name match string only; NOT an API caller (the plan listed it as one) |

### 2e. Tests asserting v3/v4 names (change with their targets)

scripts/auditBayTribune.contract.test.js:49,149,152; auditWorldData.contract.test.js:46,135,137; auditBayTribuneUnknowns.contract.test.js:43,45; cron-desk-writer.test.js:242,283 (stubs key); cronSaturdayRun.test.js; ingestEdition.test.js:92; maraM1.test.js:297; personaProviderBrief.test.js:79; lib/citizenPage.test.js:260 (builds `chunks[].isRelevant` fixtures); discordReflectionHeader.test.js; godworldMcpSearch.test.py. Not run, per the hard rules.

### 2f. Not repo code (listed so they are not missed)

- Supermemory Claude plugin `supermemory@supermemory-plugins` 0.2.0 (installed_plugins.json): hooks run in every session; the repo patches it (above). Not in the repo's `enabledPlugins`; user-level.
- MCP: `.grok/config.toml:16-21` points at `https://mcp.supermemory.ai/mcp` with bearer `${SUPERMEMORY_CC_API_KEY}`; `.grok/hooks/search-first.json:24` references plugin cache 0.0.15. This session's `mcp__plugin_supermemory_supermemory__*` and `mcp__claude_ai_Mara__*` tools are the vendor MCP, not repo code.
- `.mcp.json` has no Supermemory entry; the godworld MCP wraps the CLI.
- `phase*`, `utilities`: no Supermemory reference. `dashboard`: only `server.js:2409` via citizenPage.
- Crontab: no line names Supermemory directly; every cron path is through the scripts above.

## 3. Counts

Code files that make a Supermemory call (tests, hooks, prose, plugin/MCP excluded):

- Live: 22 files = the 21 rows of table 2a by distinct file (lib/mags, discordLookups, personaProvider, citizenPage, wakePerception, maraMemory, mags-discord-bot, cron-work-wake, cron-saturday-run, ingestEdition, sweepCanonIngest, scanCitizenPages, cron-desk-writer, loreWriter, buildCitizen/Business/Cultural/FaithCards, runCycle, brainSearch, godworld-mcp.py) plus lib/supermemory.js itself.
- Hand/skill run: 15 scripts (table 2b) + `.gemini/search-all.sh` + 2 skill files with inline curl (post-publish, save-to-bay-tribune); 3 rhea-morgan files carry `--tag` prose.
- Dead: 3 with calls (sessionSummaryToSupermemory, daily-reflection, migrateSupermemory) + 1 with none (saveCivicNarratives).
- Via lib/supermemory.js (search only): 15 files. Wrapper-only: 5 (lib/mags, discordLookups, cron-desk-writer, loreWriter, buildArchiveContext). Wrapper for search plus own http for everything else: 10 (personaProvider, bot, cron-saturday-run, 6 card builders, ingestEditionWiki).
- Own http with no wrapper at all: 8 live (citizenPage, maraMemory, wakePerception, cron-work-wake, sweepCanonIngest, scanCitizenPages, ingestEdition, runCycle) + 11 hand + 3 dead = 22. Files with any own http: 32 (15 live, 14 hand, 3 dead).
- CLI: 2 live (brainSearch, godworld-mcp.py), 1 hand (.gemini/search-all.sh), 3 rhea-morgan prose files still on `--tag`.
- Operations: nothing but search has a shared helper; every add, delete, list, get and profile call is hand-rolled.
- citizenPage consumers with no Supermemory code of their own: 18 files (table 2a).

## 4. Diff against the plan

Plan figures: 9 callers on lib/supermemory, ~28 direct https/fetch files, 3 cron, 1 pm2 bot, 1 hook, 4 skill curls, 2 contract tests.

Added since the plan was written, or missed by it:
1. `lib/personaProvider.js` own store (GET :374, POST :408, tags mags / talk-POPID): live in the bot; not in the plan.
2. `scripts/maraMemory.js`: full own wrapper (v3 search/list/GET/POST), live in cron-civic-run; not in the plan.
3. `scripts/cron-work-wake.js:384,397` direct v3 list/GET: live cron, not in plan.
4. `scripts/runCycle.js:340`: the Sunday chain's world-data summary/snapshot writes, replacing the skill's curl at run-cycle/SKILL.md:82 (that curl no longer exists).
5. `scripts/loreWriter.js:243`, `lib/discordLookups.js:458`, `scripts/cron-desk-writer.js:1142` (the Oct note found this one): wrapper callers outside the plan's nine.
6. `lib/wakePerception.js` and `lib/citizenPage.js` fan out to ~18 live consumers including dashboard/server.js (pm2) and the hourly/daily crons; the plan counted them as 2 lines.
7. The pm2 `wd-cards-daemon` (ecosystem.config.js:75) is the live surface for 4 of the 6 card builders; the plan named only mags-bot.
8. `scripts/scanCitizenPages.js:357` is ALREADY v5 (`/ns/citizen-pages/search`, commented "infrastructure.10"); its same-file list/GET is still v3. Partly migrated, not tracked as such.
9. `isRelevant` readers beyond `searchContext`: lib/discordLookups.js:461, lib/personaProvider.js:360, lib/citizenPage.js:278, scripts/loreWriter.js:256, scripts/cron-desk-writer.js:1162, scripts/cron-saturday-run.js:1982, scripts/maraMemory.js:42 (7 files). v5 drops `isRelevant` (plan field map says so) so each needs its own shape change, not only the wrapper's.
10. `scripts/guard/nowrite.js:70` path allowlist (see 2d), `.gemini/*`, `.grok/config.toml`, plugin patch `/v4/search`.
11. `/v4/memories` writes: ingestEditionWiki.js:585 and ingestCivicWiki.js:287 (plan field map has the `/v4/memories` list row but not this add shape: `memories:[{content,metadata}]` + `containerTag`; the vendor map has no row for it).

Gone or wrong in the plan:
- `lib/mags.js:728` direct https: gone, now through lib/supermemory (:775).
- `scripts/moltbook-heartbeat.js` as a direct caller: it has no Supermemory call of its own; it reaches the store only through citizenPage/mags.
- `mags-discord-bot.js:400` "documents": the second direct call is `POST /v4/profile` at :391-392 (line numbers moved).
- `.claude/hooks/session-eval.js`: not a caller (tool-name string).
- `save-to-mags` skill: retired 2026-11-09, file gone. `run-cycle/SKILL.md:82` curl: gone (now runCycle.js).
- `sessionSummaryToSupermemory.js` and `daily-reflection.js`: dead.
- Plan's design recommendation ("domain namespace only, parent `world-data` stops receiving new cards") now collides with a reader: `scanCitizenPages --query` reads the PARENT `citizen-pages` namespace on v5, and citizenPage.js:180 / maraMemory.js:90 write `[PARENT, per-citizen]`. If new writes go to the per-citizen namespace only, the parent stops receiving new pages and that search goes stale. The plan's recommendation names `cp-POP-xxxxx` as the write target. This is a sim-facing choice (what the newsroom can search), so it is Mike's call before the page writers are cut.

## 5. Vendor guide check (WebFetch, fetched today)

Matches the plan: add -> `POST /ns/{ns}/document` (`customId`->`id`); get; delete single/bulk -> `DELETE /ns/{ns}/document` body `{"ids":[…]}` (1-100); list -> `POST /ns/{ns}/list/{type}`, pagination in query string; search -> `POST /ns/{ns}/search`, `q`->`query`, `filters`->`filter`, mode `documents`->`chunks`, omitted mode = `hybrid`; profile -> `POST /ns/{ns}/profile`; memories list -> `/list/memories`; container-tags -> `/namespaces`, `/ns/{ns}`. Auth and base URL unchanged. No sunset date stated; deprecated routes return `Deprecation` and `Link` headers.

Not in the plan: search defaults change (threshold 0.6 -> 0.3, rerank off -> `none`, query rewriting off -> `false`), so a v5 call that omits `threshold` returns more, lower-similarity hits than today's; `include.chunks` has no v5 equivalent (plan pins `searchMode:"chunks"`; the guide says chunk mode returns chunks only); also batch add and file upload routes exist (unused here). I did not verify the plan's `GET ...?include=chunks,memories` detail; the fetch summary did not mention it. The `/v4/memories` add (item 11) has no row in the guide's summary; unverified.

## 6. Suggested order, as dependencies (facts, not a build)

1. `lib/supermemory.js` first, but note two dependencies: (a) it is fail-soft, so a wrong v5 body returns `[]` with no error, and 15 files read that as "nothing found" (bot context, desk canon_recall, card-builder dedup); (b) 7 files parse `chunks[].isRelevant` themselves (item 9), so changing only the wrapper's `searchContext` does not cover them. The wrapper has no write/list/get/delete, so it is a search choke point only.
2. A write/list/get/delete helper does not exist; the ~19 files with own smRequest/apiCall/fetch copies have nothing to move to until one is made. The same copy-paste shape (smRequest with `/v3/documents/list`, GET, DELETE, retry) is in 6 card builders, dedupWdCitizens, wipeWorldDataSnapshots, ingestPlayerTrueSource, 3 audits, auditCardLayerCensus, migrateSupermemory.
3. Bypass sites that gate live behaviour, by exposure: lib/citizenPage.js (18 consumers, two namespaces per write), lib/wakePerception.js, scripts/maraMemory.js, lib/personaProvider.js, mags-discord-bot.js profile (needs `pm2 restart mags-bot`; dashboard also loads citizenPage, needs a restart too).
4. Cron writers: cron-saturday-run.js + ingestEdition.js (shared delete/upsert; a Saturday 16:00 fire and a weekday 18:50 daily step both use them), sweepCanonIngest.js, cron-work-wake.js, scanCitizenPages.js (finish its list/GET).
5. wd-cards-daemon builders (execFile, each run loads the current file; no restart needed, but 4 live builders and 2 hand builders share one design, one-namespace-per-doc).
6. Sunday chain: runCycle.js step 5.
7. Guards that will refuse v5 paths: scripts/guard/nowrite.js:70 (dry-run lanes) must be widened for `/ns/*/search` and `/ns/*/list/*` before any dry-run that touches Supermemory is moved; `.claude/hooks/post-write-check.sh:39`.
8. CLI/skills/hooks last: rhea-morgan `--tag` text (3 files), post-publish and save-to-bay-tribune curl blocks, tests (3 contract tests assert `/v3/` strings), the plugin patch `/v4/search` (self-heals on plugin updates; plugin 0.2.0 installed), `.grok/config.toml` MCP.
9. Dead files (migrate, sessionSummary, daily-reflection) can be left or removed independently; nothing live depends on them.
