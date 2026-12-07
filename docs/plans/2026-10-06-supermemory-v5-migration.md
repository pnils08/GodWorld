---
title: Supermemory API v5 Migration
created: 2026-10-06
updated: 2026-12-07
type: plan
tags: [infrastructure, supermemory, active]
sources:
  - docs/engine/ROLLOUT_PLAN.md infrastructure.10
  - https://supermemory.ai/docs/migration/api-v5 (vendor guide; fetched 2026-10-06)
  - vendor email 2026-10-06 — "If you're using the v3 or v4 API, please migrate your integration within 3 months"
pointers:
  - "[[engine/ROLLOUT_PLAN]] — parent rollout (infrastructure.10)"
  - "[[../scripts/brainSearch.js]] — already on CLI 5.x (`d44fe8ee`); the only Supermemory caller NOT in scope"
---

# Supermemory API v5 Migration

**Scheduled:** Sunday 2026-11-01 (builder 2026-10-07) — held until then; v5's default hybrid search tested worse (§Search quality).

**Re-scheduled (builder 2026-12-05):** "Start Monday" — Mon 2026-12-07, after the C119 reads; the caller recount (read-only) first. Probed 2026-12-05 21:xx: `/v3/search` and `/v4/search` **200**, each with a `deprecation` header dated 2026-10-06 00:00 UTC, no `sunset` header; 48 files across lib / scripts / phase* / utilities / dashboard / hooks name Supermemory endpoints or container tags (plain grep, a lower bound for the recount).

**Deadline:** vendor email 2026-10-06 gives 3 months → cut over before **2027-01-06**. The guide itself names no sunset. Probed 2026-10-06 with the lib's key: `/v3/search`, `/v4/search`, `/ns/sl-godworld/search`, `/v3/documents/list` all **200**. Nothing is broken today.

**Re-probed 2026-10-28 (research-build):** vendor dashboard notice "container tags are now namespaces" is the same rename this plan already maps; no scope change. `/v3/documents/list` still **200**, no deprecation or sunset header. `npx supermemory migrate --prompt` (CLI 5.0.3) counts 351 lines in 59 files on v3/v4 names (scan stopped early; treat as a lower bound and re-true the inventory at open). Live grep 2026-10-28 found two callers the inventory lacks: `scripts/cron-desk-writer.js:865` (pipeline.89 canon_recall — `lib/supermemory` v3 search on `bay-tribune`, test-only today, live cron Mon–Fri) and `scripts/cron-desk-writer.test.js`. `.claude/hooks/post-write-check.sh:39` greps for `containerTags`; keep it matching `namespace` too after the cut. Plugin `claude-supermemory` 0.1.15 (marketplace 2026-10-27) already writes under `namespace`; nothing to do there. Daily canon ingest (2026-10-20) rides `cron-saturday-run.js` step 5, already inventoried; its journalist/cycle/desk tags land in metadata on v5.

**Shape of the job:** a design pass, not a rename. v5 puts a document in exactly one namespace; the card layer writes every doc under two container tags and two readers search across containers. The guide's agent prompt ("rename everything, no aliases") is the wrong tool on a live bot — cut one domain at a time with rollback.

## Field map (guide)

| legacy | v5 |
|---|---|
| `POST /v3/documents` `{containerTag(s), customId}` | `POST /ns/{namespace}/document` `{id}` |
| `GET /v3/documents/{id}` | `GET /ns/{ns}/document/{id}?include=chunks,memories` |
| `DELETE /v3/documents/{id}` | `DELETE /ns/{ns}/document` body `{ids:[…]}` |
| `POST /v3/documents/list` `{page,limit}` | `POST /ns/{ns}/list/documents?page=&limit=&sort=&order=` |
| `POST /v3/search` / `/v4/search` `{q, containerTag(s), searchMode, filters}` | `POST /ns/{ns}/search` `{query, filter}`; default mode `hybrid`; `searchMode:"documents"` → `"chunks"` |
| `POST /v4/profile` `{containerTag, q…}` | `POST /ns/{ns}/profile` (no query params) → `{profile:{static,dynamic,buckets}}` |
| `/v4/memories` list | `POST /ns/{ns}/list/memories?page=&limit=` |
| `/v3/container-tags/merge` | no v5 equivalent in one call; `DELETE /ns/{ns}?moveTo=` |
| timestamps `createdAt/updatedAt` top-level | under `system.{createdAt,updatedAt,status}` |
| search result `chunks[].{content,isRelevant}` | `results[].{memory, chunk, id, system}` — single `chunk`, no `isRelevant`; one result per chunk; `id` is the chunk/memory id; the document (`id`, `title`) only via `include:{documents:true}` → `included.document` (probe 2026-12-07) |

## Call-site inventory (grep 2026-10-06, `node_modules` excluded)

**Choke point** — `lib/supermemory.js` (`search`, `searchContext`; `searchContext` filters on `chunks[].isRelevant`, which v5 drops). Nine callers ride it: `scripts/mags-discord-bot.js`, `ingestEditionWiki.js`, `buildArchiveContext.js`, `buildBusinessCards.js`, `buildCitizenCards.js`, `buildCulturalCards.js`, `buildFaithCards.js`, `buildInitiativeCards.js`, `buildNeighborhoodCards.js`.

**Direct `https.request` / `fetch` callers** — `lib/mags.js:728`, `lib/citizenPage.js:32`, `lib/wakePerception.js:313`, `.agents/skills/godworld_batch_ingest/scripts/batchIngestDriveFolder.js:28`, `scripts/cron-saturday-run.js:65`, `scripts/mags-discord-bot.js:341,400`, `scripts/ingestCivicWiki.js`, `ingestEdition.js`, `ingestPlayerTrueSource.js`, `sweepCanonIngest.js`, `supermemory-ingest.js`, `sessionSummaryToSupermemory.js`, `moltbook-heartbeat.js`, `scanCitizenPages.js`, `queryFamily.js`, `saveCivicNarratives.js`, `dedupWdCitizens.js`, `wipeWorldDataSnapshots.js`, `auditBayTribune.js`, `auditBayTribueUnknowns.js`, `auditWorldData.js`, `auditCardLayerCensus.js`, `migrateSupermemory.js` (one-off org move, S109 — stale, do not reuse), the seven card builders above, `scripts/godworld-mcp.py`.

**Live surfaces** — cron: `cron-saturday-run.js` (Sat), `moltbook-heartbeat.js` (daily 14:00), `sweepCanonIngest.js`. pm2: `mags-bot` = `mags-discord-bot.js` (restart on cut). Hook `.claude/hooks/session-eval.js`.

**Skills with inline curl** — `.claude/skills/save-to-mags/SKILL.md:39`, `save-to-bay-tribune/SKILL.md:44`, `post-publish/SKILL.md:212,225`, `run-cycle/SKILL.md:82` — all `POST /v3/documents`.

**Tests** — `scripts/auditBayTribune.contract.test.js`, `auditWorldData.contract.test.js` assert `/v3/` paths. `cronSaturdayRun.test.js`, `auditBayTribuneUnknowns.contract.test.js` reference the lib.

**Guard** — `.claude/hooks/pre-tool-check.sh:286` keys on `curl.*api\.supermemory\.ai` + a mutating verb, not on `/v3/`; moving skills to `/ns/` stays guarded. `.claude/settings.json:102` allowlist is host-only; unchanged.

**Already done** — `scripts/brainSearch.js` on CLI 5.x (`--namespace`, `.results[].chunk`, `system.updatedAt`). `CLAUDE.md` save row on `add --namespace sl-godworld` (builder-direct 2026-10-07). `scripts/godworld-mcp.py` (the godworld MCP server: `search_canon`, `search_world`, `search_build`, the `lookup_*` tools) shells out to the CLI and was MISSING from the inventory above; it failed "CLI exited 1" from 2026-10-06 when the npx cache moved to 5.x. Fixed 2026-10-08: `--namespace`, mode `documents` → `chunks`, filter `{field, operator:"eq", value}` (single condition only), `system.updatedAt`; tests in `scripts/godworldMcpSearch.test.py`; the running MCP process needs a reconnect (`/mcp`) to load it. Still on `--tag` (agy's, not touched): `.gemini/search-all.sh`. "Nothing is broken today" (above) held for the HTTP API only, not for the CLI shell-outs.

## The design decision (one namespace per document)

Writers today: every card builder and the post-publish/run-cycle curls write `containerTags: ['world-data', 'wd-<domain>']`; `ingestPlayerTrueSource.js` same shape; `lib/citizenPage.js:69` writes `[PARENT_TAG, tag]`; `lib/mags.js:723`, `cron-saturday-run.js:244`, `ingestEdition.js:364` pass a `tags` array.

Readers across containers: `mags-discord-bot.js:322` searches `['world-data','bay-tribune']`; `lib/mags.js:723` searches a `tags` array.

Existing double-tagged documents already list under **both** namespaces in v5 (probed: `/ns/wd-business/list/documents` and `/ns/world-data/list/documents` both return them). Only new writes have to pick one.

**Recommendation (engineering lane):** the domain namespace (`wd-business`, `bay-tribune`, `cp-POP-xxxxx`…) is the one namespace on every write; the two cross-container readers fan out to one `/ns/{ns}/search` per namespace and merge by `similarity`. The parent `world-data` namespace stops receiving new cards; its remaining read use is the snapshot/summary writes from `post-publish`, which get their own `wd-summary`/`wd-snapshot` namespace. No merge or delete of existing data.

## Search quality (probed 2026-10-06, same key, same namespaces)

Three queries against `world-data` and `sl-godworld`, v3 `/search` vs v5 `/ns/{ns}/search`:

| query | v3 chunks | v5 `searchMode:"chunks"` | v5 default (hybrid) |
|---|---|---|---|
| who owns Dillon Clinic | Dillon Clinic card, 6.3 s | same cards, 4.3 s | run 1: 0 hits; run 2: same cards |
| Baylight District location | 3 Baylight cards, 3.5 s | same 3 cards, 4.8 s | 3 Cycle-106 metric memories, no cards |
| why was engine.277 reverted (`sl-godworld`) | — | unrelated chunks | run 1: the correction memory, top hit; run 2: HTTP 500 |

**Verdict: no search-quality gain.** v5 chunk mode returns the same documents at the same latency. The v5 default is `hybrid`, which for the card readers swaps documents for distilled metric memories and was non-deterministic across runs. **Every v3-lineage reader (`searchContext`, bot, `mags.js`, `wakePerception`, `citizenPage`) pins `searchMode:"chunks"` on cutover** to keep today's behaviour. `brainSearch` keeps memories for `sl-godworld` and hybrid for `sl-rules` as already wired. The body key is `searchMode`, not `mode` (`mode` → 400 `unrecognized_keys`).

## Cut order (one domain at a time, rollback = revert the path-specific commit)

1. `lib/supermemory.js` — add v5 path, `searchContext` reads `chunk` instead of `chunks[].isRelevant`; nine callers unchanged in signature. Prove on `brainSearch`-style search against `sl-godworld`.
2. `mags-discord-bot.js` direct calls (profile at :341, documents at :400) + `lib/mags.js`, `lib/wakePerception.js`, `lib/citizenPage.js` — then `pm2 restart mags-bot`, watch one Discord exchange.
3. Cron writers — `cron-saturday-run.js` before the next Saturday run after step 2; `sweepCanonIngest.js`; `moltbook-heartbeat.js`.
4. Card builders + ingest scripts (write path, `id` replaces `customId`, one namespace).
5. SKILL.md curl blocks, contract tests, `godworld-mcp.py`, `session-eval.js`.
6. Delete `scripts/migrateSupermemory.js` (one-off, references ignored `containerTag` filter behaviour that v5 removes) — builder's word first per rails.

## Tasks (2026-12-07; supersedes §Cut order, built from the 12-06 recount)

Rules for every cut: built on a branch, merged outside 13:15 / 18:15 / 18:50 / 20:30–21:50 weekdays and Sat 16:00–17:30 (the crons run node straight from the tree); one cut live at a time; rollback = revert that cut's commit; each cut's acceptance is an unattended run's log line, not a hand demo. No namespace is read that the code does not read today (Rule 3: no reader gains the old `mara` or `mags` container, `sl-*`, or any builder namespace).

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **Probe v5, read-only** (no write, no delete): one `/ns/{ns}/search` each in `chunks` and `hybrid` on `bay-tribune`, `wd-business`, `citizen-pages`, `cp-POP-00005`; `/ns/{ns}/list/documents` page 1; one `GET /ns/{ns}/document/{id}`; `/ns/mags/profile`. Record every response's shape (does a chunk hit carry `documentId`, `title`, `metadata`, a score; one result per chunk or per document; does `threshold` 0.6 return what v3 returns for the same three queries as §Search quality). Also record (agy F2/F6): in `chunks` mode, do several chunks of one document come back as separate results (the adapter then groups them by document); in `hybrid` mode, is there a `chunk` beside `memory`; where the document id and `updatedAt` sit on a hit (`ingestEditionWiki` deletes by `r.id`, sorts by `r.updatedAt`); whether one query's scores on `world-data` and `bay-tribune` sit on the same scale; and what the vendor documents as the replacement for the `/v4/memories` add (read the guide, no write). Output `output/engine-sheet/2026-12-07-i10/probe.md`. The October field map is a claim until this lands | es | **done 2026-12-07** — `output/engine-sheet/2026-12-07-i10/probe.md`: all 200; a hit is one chunk (or memory) with a chunk id, no document id; `include:{documents:true}` adds the source document (its id = v3 `documentId`, its title = v3 `title`); v3 `limit` counts chunks; the legacy search has no score floor (threshold 0); scores one scale across namespaces; same top documents, tails drift; `world-data` is not the union of `wd-*` (Task 6); no v5 direct-memory add |
| 2 | **Cut 1 — the search wrapper** (`lib/supermemory.js` only; 15 callers unchanged). `search()` calls `/ns/{ns}/search`, `searchMode` pinned (`chunks` for the v3 lineage, `hybrid` where the caller asks for it today), `threshold` pinned to 0 (today's calls send none and the legacy search has no floor; the limit is the only cut, probe §2a), rerank and query rewrite off. An array of tags = one call per namespace, run in parallel, each under the caller's timeout; a namespace that fails drops out with its status line and the others' results stand; merged by score (if Task 1 shows the scales differ, interleaved by rank instead), the same document seen twice kept once at its best score, cut to `limit`. Every call sends `include:{documents:true}` and groups hits by `included.document.id`; `limit` counts chunks, as v3's already does (probe §2). A 200 with no `results` array, or a chunk hit with no `included.document`, writes the same status line as an error (otherwise an adapter bug reads as empty, agy F1). An adapter returns today's v3 shape — `documentId`, `id`, `updatedAt` (from `system.updatedAt`), `title` (`title` or `metadata.title`), `metadata`, `chunks[].{content, isRelevant:true}` with a document's chunks grouped under one result as v3 did; hybrid hits keep `memory` and `content` — so the 7 files that read `isRelevant` and the dedup on `documentId` (`cron-desk-writer`, `loreWriter`) need no edit (agy F2, F6). Still fail-soft (callers depend on `[]`), but every non-2xx, bad JSON, timeout or missing key writes one stderr line naming the namespace and status, so a broken call no longer reads as "nothing found". Same cut: the dry-run guard's network allowlist (`netOk` in the guard's `nowrite` module) allows the v5 **read** POSTs (`/ns/<ns>/search`, `/ns/<ns>/list/documents|memories`, `/ns/<ns>/profile`) beside the v3 ones, matched by an exact pattern (`^/ns/[^/]+/(search|profile|list/(documents|memories))$`), never a `/ns/` prefix, so `POST`/`DELETE /ns/<ns>/document` stay refused; the self-test gains one allowed and two refused cases (agy F7) — without it every dry run's search is refused (`scanCitizenPages`' v5 search already is). After the merge `pm2 restart mags-bot` (it holds the old wrapper in memory; the card daemon spawns each builder fresh and the dashboard does not load the wrapper, so neither needs one) (agy F4). The guard's self-test runs under the test guard: it waits for the builder's hand unlock, asked for at build time. Before the merge, dry runs on the branch, old wrapper vs new, same counts: one card builder (appearances per business — a wrong hybrid shape would otherwise strip every card's APPEARANCES on its next write, agy F1) and `ingestEditionWiki`'s prior-record lookup on one named citizen (a wrong shape would otherwise skip the old-record cleanup). Built in a git worktree, never a branch checkout in the live tree (crons and the other terminal run from it). Verified: the three §Search-quality queries, v3 vs cut 1, the same top documents (a tail swap is not a failure, probe §2b); the guard's self-test; then an unattended 18:15 write wake's canon_recall line and one Discord reply; the weekly readers' first unattended runs (Fri 15:00 lore, Sat 16:00 Pulse recall) are read the day they fire. Known and unchanged: an error still reads as empty to the callers (the cards' APPEARANCES and the wiki cleanup act on it today, under v3); the new status line makes it visible | es | not started |
| 3 | **One document helper** in `lib/supermemory.js`: `addDoc(ns, {id, content, metadata})`, `getDoc`, `listDocs` (paged), `deleteDocs`, `profile`; same status line, the 401/429 retry the card builders carry today. Nothing moves onto it in this task; offline test with a stubbed transport | es | not started |
| 4 | **Cut 2 — the stores the wakes read**: `lib/citizenPage.js`, `lib/wakePerception.js`, `scripts/maraMemory.js`, `lib/personaProvider.js`, the bot's profile call; then `pm2 restart mags-bot` and the dashboard. Design point closed by Task 1's probe, not a builder call: a citizen page is written today under the parent `citizen-pages` and `cp-<POPID>`; v5 holds one namespace per document, and `scanCitizenPages --query` (newsroom, Rhea gate, lore, Lives, Pulse) searches the parent. The cut writes where every current reader still finds the page (parent + metadata `popid` filter for the one-citizen reads if the probe shows the filter works; otherwise both, as two ids) | es | not started |
| 5 | **Cut 3 — cron writers**: `cron-saturday-run.js` + `ingestEdition.js` (shared add/delete), `sweepCanonIngest.js`, `cron-work-wake.js`, `scanCitizenPages.js` list/get. Before a Saturday 16:00; the weekday 18:50 daily step is the first unattended read | es | not started |
| 6 | **Cut 4 — card builders + the Sunday chain**: the six builders (4 live through pm2 `wd-cards-daemon`) and `runCycle.js` step 5 write one namespace per document (the domain one: `wd-business`, `wd-summary`, …); `id` replaces `customId`. Starts with a per-document recount: the probe found `world-data` (1,631 docs) is not the union of the `wd-*` namespaces — the Dillon Clinic card is in `world-data` and not in `wd-business` (probe §Namespaces). Same cut (agy F3): every reader of `world-data` follows the cards to the domain namespaces — the bot's search (`world-data` + `bay-tribune` → whichever namespaces the recount shows hold today's `world-data` documents + `bay-tribune`; no reach beyond today's documents, Rule 3) and the `world-data` audits (`auditWorldData`, `auditCardLayerCensus`, `wipeWorldDataSnapshots`); otherwise new cards and summaries stop reaching the bot | es | not started |
| 7 | **Cut 5 — the rest**: `post-write-check.sh` matches `namespace`; the two wiki ingests' `/v4/memories` adds; rhea-morgan `--tag` prose → `--namespace`; post-publish / save-to-bay-tribune curl blocks; contract tests; hand-run scripts (table 2b); the session-recall plugin patch (`scripts/supermemory-patch/recall-directive.patch`, `/v4/search` on `sl-rules`); the tests that pin the old shape (recount: `citizenPage.test`, `cron-desk-writer.test`, `cronSaturdayRun.test`, `ingestEdition.test`, `maraM1.test`, `personaProviderBrief.test`, `discordReflectionHeader.test`) each move in the cut that changes its code, not here. Out of scope: the `.grok` config (it points at the vendor's hosted MCP, not the HTTP API) and `.gemini/` (agy's) (agy F5). Dead files (2c) left until the builder's word | es | not started |

## Acceptance

- Every live surface above makes at least one successful v5 call in an unattended run (cron log line or bot reply), not a hand demo.
- `grep -rn "/v3/\|/v4/" lib scripts .claude .agents` returns only the vendor-guide URL in this doc and the historical note in `migrateSupermemory.js` (or nothing, after step 6).

## Caller recount 2026-12-06 (engine-sheet, ahead of the Mon 12-07 start)

Full table, diff and order: `output/engine-sheet/2026-12-06-i10-caller-recount/findings.md` (Sonnet agent, read-only; four claims re-read at the line). The caller list above is October's; the recount supersedes it.

- Live callers 22 files; hand/skill 15; dead 3. `lib/supermemory.js` is search-only and swallows errors (15 files through it); 22 files hand-roll their own calls; every add / delete / list / get / profile is hand-rolled.
- Missed above: `lib/personaProvider.js`, `scripts/maraMemory.js`, `scripts/cron-work-wake.js`, `scripts/runCycle.js:340`, `lib/discordLookups.js`, `scripts/loreWriter.js`, pm2 `wd-cards-daemon`, `lib/citizenPage.js` (~18 consumers).
- Already on v5: `scripts/scanCitizenPages.js:357` (`/ns/<container>/search`); its list/get still v3.
- v5 drops `isRelevant`: 8 files read it (`lib/supermemory.js`, `personaProvider`, `citizenPage`, `discordLookups`, `maraMemory`, `loreWriter`, `cron-saturday-run`, `cron-desk-writer`).
- `scripts/guard/nowrite.js:69` allows only `/v3/search`, `/v4/search`, `/v3/documents/list` — a dry run refuses v5 `/ns/` paths until the list is extended.
- v5 search defaults differ (threshold 0.6 → 0.3, rerank off); `/v4/memories` add (the two wiki ingests) has no row in the vendor map.
- Builder's call before the namespace cut: `scanCitizenPages --query` searches the parent `citizen-pages` namespace; per-citizen-only writes would stop new pages reaching it.
- Each cut needs a visible status check (the wrapper returns empty on any error) and restarts of mags-bot and the dashboard; avoid Sat 16:00 and weekday 18:50.

## Changelog

- 2026-12-07 (engine-sheet) — Task 1 done: `output/engine-sheet/2026-12-07-i10/probe.md`. Task 2 adapter fixed on it (include documents, group by document, `limit` counts chunks as in v3, threshold 0 as the legacy search has no floor; hybrid hit `id` stays the hit id as v4 gives it, G-EC45). Task 6 starts with a namespace recount (`world-data` is not the union of `wd-*`).
- 2026-12-07 (engine-sheet) — agy plan review (`output/antigravity/2026-12-07-review-i10-plan.md`, HOLD, 7 findings) checked at the code, all 7 held and folded: Task 1 records chunk grouping, id/updatedAt placement, cross-namespace scores, the memories-add replacement; Task 2 adapter carries `id`/`updatedAt`/title fallback and groups chunks per document, fan-out parallel with partial failure kept and dedup by document, exact guard pattern + self-test cases, mags-bot restart, branch dry runs on a card builder and the wiki cleanup lookup; Task 6 moves the bot and the world-data audits with the cards; Task 7 adds the recall patch, tests move with their cuts, `.grok`/`.gemini` out of scope. F1's empty-on-error behaviour is pre-existing under v3 and stays; the status line makes it visible. One review, no re-review owed (TERMINAL §Review 4).
- 2026-12-07 (engine-sheet) — Opened (builder 12-05 "Start Monday"): §Tasks 1–7 from the recount replace §Cut order; the citizen-pages parent question is an engineering call inside Task 4. agy plan review next.
