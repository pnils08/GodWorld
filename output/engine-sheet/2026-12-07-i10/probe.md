# infrastructure.10 Task 1 — v5 probe, read-only (engine-sheet, 2026-12-07)

Script: `probe.js` (this folder; no write, no delete). 20 calls, all **200**. v3 `/search` and v4 `/search` still answer with `deprecation: @1791244800` (2026-10-06), no `sunset`. Follow-ups by hand: `include.documents`, the unrecognized-key / bad-mode errors, v3 titles on the same query.

## Search hit shape (`POST /ns/{ns}/search`)

- Top level `{results, searchTime}` (v3/v4: `{results, timing, total}`).
- **chunks mode:** one result **per chunk**: `{id, chunk, metadata, similarity, isLatest, isInference, system:{updatedAt, createdAt, filepath}}`. `id` is the **chunk** id, not the document id (world-data "Dillon Clinic": v3 `documentId` oiy6BGS95…, v5 `id` 67a7215c…). No `documentId`, no `title`, no `isRelevant`, no top-level `updatedAt`. Several chunks of one document take several slots (bay-tribune "Vinnie Keane": the Edition 100 doc took 3 of 5).
- **`include: {documents: true}`** adds `included.document = {id, title, type, metadata, summary, system}` on every hit; `included.document.id` = the v3 `documentId` (Dillon Clinic oiy6BGS95… both), `included.document.title` = the v3 top-level `title` (v3 shows "Untitled Document" where the doc title is that; `metadata.title` carries the edition name in both). No latency cost seen (356–487 ms).
- **hybrid mode:** a mix of memory hits (`memory`) and chunk hits (`chunk`). v4 hybrid today is the same mix (`memory` | `chunk+chunks`); the card builders keep only hits whose `memory` holds the name, so chunk hits already fall out. v4 memory-hit `id` = v5 memory-hit `id` (Emq6tVvY…).
- **Body keys** accepted: `query, searchMode (hybrid|memories|chunks), limit, threshold (default 0.3), filter, include {documents, related, forgotten}, rerank (none|order|aggregate), rewriteQuery`. `searchMode:"documents"` → 400; any other key → 400 `unrecognized_keys`.

## Same queries, v3 vs v5 chunks @0.6 (world-data)

| query | v3 (doc, score) | v5 chunks + included doc |
|---|---|---|
| who owns Dillon Clinic | Dillon Clinic 0.701, then 4 World Summary docs 0.619 | Dillon Clinic 0.702, World Summary C116 0.621, Dimond Pharmacy 0.614, Rick Dillon 0.601 — 4 hits, threshold 0.6 cuts the rest |
| Baylight District location | Baylight Mgmt 0.711, Construction Auth 0.704, Development 0.699, DigitalOcean, Discord | Baylight Mgmt 0.708, Final Council 0.704, Construction Auth 0.704, DigitalOcean, Discord |

Same top documents; tails differ by a document or two. **Scores are one scale:** the same document scores 0.701 (v3) / 0.702 (v5); "Vinnie Keane" tops at 0.694 in world-data and 0.718 in bay-tribune — cosine similarity in both, so a score merge across namespaces is sound.

## Other endpoints

- `POST /ns/{ns}/list/documents?page=&limit=` → `{documents, chunks, memories, pagination:{currentPage, limit, totalItems, totalPages, hasMore, nextCursor}}`; a doc = `{id, title, type, summary, metadata, url, system:{status, dreamingStatus, memoryCount, createdAt, updatedAt}}`. Ids are our `customId`s (`article-c118-…`). citizen-pages lists `cp-POP-…` documents, 5,229 total — the parent namespace holds the pages.
- `GET /ns/{ns}/document/{id}?include=chunks,memories` → `{id, title, type, summary, content, metadata, system, chunks[{id, position, content}], memories[{id, memory, metadata, version, …}]}`.
- `POST /ns/mags/profile {}` → `{profile:{static[{id, memory}], dynamic[…], buckets:{preferences[…]}}}` (12 static, 3 dynamic).
- `/v4/memories` add (the two wiki ingests): the vendor's v5 endpoint map lists **no** direct-memory add; its "do not use" list names `/v4/memories`. The nearest is `POST /ns/{ns}/document` (ingested, memories extracted). Task 7 decides the move.

## What this settles for Task 2

1. Every search call sends `include:{documents:true}`.
2. The adapter groups hits by `included.document.id` into one v3 result: `documentId` = that id, `title` = `included.document.title`, `metadata` = the hit's, `updatedAt` = document `system.updatedAt`, `score` = best hit, `chunks[]` = each hit's `{content: chunk, isRelevant: true, score}`. **No over-fetch:** v3's `limit` already counts chunks (limit 5 → 5 docs/5 chunks; limit 20 → 16 docs/20 chunks; limit 10 → 9 docs/10 chunks), so `limit` chunks grouped by document is today's behaviour.
2a. **Threshold 0, not 0.6.** Today's calls send none and the legacy search has no floor: v3 returns hits at 0.591 (limit 20), 0.533 / 0.501 (wd-business), and 5 hits at 0.61 for a nonsense query; the limit is the only cut. v5 accepts `threshold: 0` and then binds on `limit` the same way (nonsense query: v4 0.614–0.603, v5 @0 0.614–0.597). The October "0.6" was the v3 default as the doc stated it, never sent.
2b. **What "same" means for acceptance:** the top documents match (Dillon, Baylight, Vinnie top 5 above); the tail drifts — world-data "Dillon Clinic" at limit 20: v3 16 docs, v5 15, 13 shared. A tail swap is not a failure; a top-document miss or an empty result is.
3. Hybrid hits keep `memory` / `chunk` as v4 gave them, `id` = the hit id (unchanged from v4: `ingestEditionWiki`'s cleanup deletes by that id today, a memory id — a pre-existing oddity noted, not changed here, since pointing it at the document id would start deleting whole canon documents).
4. Fan-out merges by score (one scale).
5. Field map row "search result" corrected: v5 has no grouped `chunks[]`, and the hit `id` is a chunk/memory id; the document comes only through `include.documents`.

## Namespaces under `world-data` (blocks Task 6 as written)

`world-data` lists 1,631 documents; `wd-business` 297, `wd-citizens` 1,145, `wd-cultural` 62, `wd-faith` 16. The Dillon Clinic card (source `buildBusinessCards.js`) is found in `world-data` (0.702) and **not** in `wd-business` — a `wd-business` search returns two faith organisations at 0.53 / 0.50, in v3 and v5 alike (pre-existing). So the domain namespaces are not a copy of what `world-data` holds, and Task 6's "the bot follows the cards to `wd-*`, the same documents" is not yet true. Task 6 starts with a per-document recount of where each `world-data` document also lists. Task 2 is untouched: it reads only the namespaces read today.
