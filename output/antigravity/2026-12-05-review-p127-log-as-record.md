# agy review — pipeline.127 Task 2: the pilot's log reaches Nia as record

- **Date:** 2026-12-05
- **Commit:** `5ee1d1b62` (`scripts/undockedShowRecord.js`, `scripts/buildNiaSlice.js`, `docs/media/NIA_ROOK_UNDOCKED_BAG.md`)
- **Plan:** `docs/plans/2026-12-04-nia-covers-undocked-whole.md` (Tasks 2, 2b)
- **Verdict:** **SHIP-WITH-FIXES**

Read-only review of the diff, callers, packet builders, lexical audit, Rhea gate, and Nia's seat/bag files (no code edited, no tests or scripts run). The core design holds — `nightLogRecord` preserves the night's own windowed entries oldest-first under 500 chars with a clear record-vs-quote framing, `worldViewCheck.js:224` is untouched, Rhea's prompt never receives `approvedFacts` (holding quoted log speech to `FABRICATED SPEECH`), and `undockedRecordLines` / free-angle / `buildNiaWeeklySlice` behave cleanly. Six concrete issues surfaced, three medium (comparator cycle on mixed `created_at`, single-clause truncation in `splitNightFact`, and unsplit `weekFact` / `whoFacts` exceeding the 500-char Packet cut) and three low (lexical audit blessing quoted log lines when any W2 quote exists, unaligned `RULES.md:14`, and prompt-injection/sanitization surface).

---

## Findings

### 1. [MEDIUM] `nightLogRecord` sort is intransitive on mixed `created_at` and mis-orders mixed timestamp formats

- **Where:** `scripts/undockedShowRecord.js:172-174`
- **Input:**
  - (a) A `captains_log.entries` array where some entries carry `created_at` and one lacks it — e.g. `[{ created_at: '2026-12-05 02:50:00', text: 'Third.' }, { created_at: '2026-12-05 02:30:00', text: 'First.' }, { text: 'Second.' }]` (`A` at `i=0`, `C` at `i=1`, `B` at `i=2`).
  - (b) Mixed timestamp formats — e.g. `'2026-12-05 02:50:00'` vs `'2026-12-05T02:30:00Z'`.
  - (c) Entries already ordered oldest-first with missing or equal `created_at`.
- **What breaks:**
  - (a) `(a.at && b.at && a.at !== b.at) ? (a.at < b.at ? -1 : 1) : b.i - a.i` violates strict weak ordering: `cmp(A, C)` gives `C < A`, `cmp(C, B)` gives `B < C` (`2 - 1 > 0`), and `cmp(B, A)` gives `A < B` (`0 - 2 < 0`) — an intransitive cycle `C < A < B < C` producing scrambled V8 Timsort order.
  - (b) String `<` compares `' '` (ASCII 32) < `'T'` (ASCII 84), sorting `'2026-12-05 02:50:00'` before `'2026-12-05T02:30:00Z'`.
  - (c) Missing or equal `created_at` always falls back to `b.i - a.i`, which reverses entries if an input is already oldest-first.
- **Fix:** Normalize `created_at` with `Date.parse`; if any entry lacks a valid timestamp, fall back uniformly to `b.i - a.i` (or sort missing timestamps consistently after/before dated ones instead of falling back to `b.i - a.i` pairwise), and compare numeric epoch ms when both parse cleanly.

### 2. [MEDIUM] `splitNightFact` silently truncates any single clause over ~441–500 chars

- **Where:** `scripts/buildNiaSlice.js:232-244`
- **Input:** A night whose single `; `-delimited clause exceeds `FACT_CAP` (500) on the first chunk or `FACT_CAP - head.length` (~441 chars for a 16-char name) on a continued chunk — e.g., a long `went through ...` systems list or `earned ...` achievements list (Mason Miller's C118 `earned ...` clause in `output/cron-compare/nia_slice_c118.json:49` is already 248 chars with 9 items; ~16+ achievements or ~35+ systems in one flight crosses 441 chars).
- **What breaks:** `splitNightFact` only splits on `'; '`, leaving the oversized clause in one element of `out`. Line `:243` then slices it to 499 + `'…'`, silently dropping the trailing systems or achievements instead of continuing into another fact (breaking the "nothing lost, rejoins to original" invariant). (Note also: a contract title containing `'; '` splits mid-title across two facts, though without data loss.)
- **Fix:** Inside `splitNightFact`, when `part.length > FACT_CAP - lead.length`, sub-split `part` on `', '` (or word boundaries) with `head` on continuation chunks, mirroring `nightLogRecord`'s `while (s.length > room())` loop (`scripts/undockedShowRecord.js:187-191`).

### 3. [MEDIUM] `weekFact` and `whoFacts` (`careerLinesFor`) are unsplit and exceed the 500-char Packet cut

- **Where:** `scripts/buildNiaSlice.js:78-95, 170-197, 209-216, 277`; `scripts/livedExperiencePacket.js:449`
- **Input:**
  - `weekFact`: `undockedCastN` raised to 8–12 (`scripts/undockedDials.js:32` allows `1..12`), or 6+ pilots in `standings.week` when several carry `(1 night(s) not yet counted)`. The `88`-char prefix plus ~`58–84` chars per pilot produces **~540–850+ chars**.
  - `whoFacts`: A pilot whose `Oakland_Sports_Feed` `Notes` row has >470 chars across matched sentences (`careerLinesFor`, `:187` `sents.join(' ')`).
- **What breaks:** `livedExperiencePacket.js:449` runs `clean(fact, 500)` on every entry in `story.facts`, silently slicing trailing pilots off `weekFact` or the tail off `career` mid-word.
- **Fix:** Split `weekFact` across <= 500-char facts on `; ` pilot bounds when over `FACT_CAP`, and cap/split `whoFacts` career entries before returning from `laneEntryFor`.

### 4. [LOW] Advisory lexical audit (`auditArticle`) blesses a quoted log line whenever any approved quote exists

- **Where:** `scripts/livedExperiencePacketV2.js:810-814, 828-840`; `scripts/cron-rhea-gate.js:542-566, 868`
- **Input:** A daily Nia draft where W2 produced at least one approved quote (`approvedQuoteNorms.length >= 1` — either the pilot answered W2 or a neighbor was quoted) AND Nia quotes a >=5-word sentence from `nightLogRecord` as pilot speech (e.g. `Henderson said, "another pilot's combat drone killed both before I landed a finishing blow."`).
- **What happens:**
  - **Rhea's verdict still catches it (claim 4 holds):** `cron-rhea-gate.js` never injects `manifest.approvedFacts` into `buildApiPrompt` (`:474-583`) or `buildPrompt` (`:99-167`) — `pageLinesFromManifest` (`:408-430`) filters strictly to `citizen_pages` / `civis_journal` sources, `historyLines` (`:459-461`) filters to `tool:undocked_history`, and `articleContamination.js:135-149` does not treat `undocked:...` facts as `approvedSpeakers`. So Rhea still flags the quoted log line as `FABRICATED SPEECH`.
  - **Lexical audit reversal:** In `livedExperiencePacketV2.js:810-814`, `approvedText` includes `approvedFacts` (`nightLogRecord`). Because `approvedQuoteNorms.length >= 1`, line `:837` does not trigger, and line `:838` (`if (approvedRecordNorm.includes(norm)) return false;`) **blesses** the quoted log line (no `UNAPPROVED_QUOTE` observation logged in `out.reviewProfile.lexicalObservations` at `cron-rhea-gate.js:868`). When `approvedQuoteNorms.length === 0`, `:837` flags >=5-word quoted log spans in `observations` (advisory only; `:889` always returns `errors: []`).
- **Fix:** Exclude `nightLogRecord` (or `undocked:...` facts, or quote-restricted records) from `approvedRecordNorm` in `auditArticle` so `lexicalObservations` flags quoted log lines regardless of whether another citizen spoke.

### 5. [LOW] `.claude/agents/nia-rook/RULES.md:14` still tells Nia to quote "words the record marks as theirs"

- **Where:** `.claude/agents/nia-rook/RULES.md:14`; `scripts/cron-desk-writer.js:1392`; `scripts/undockedShowRecord.js:178-179`
- **Input:** Any Nia daily wake (`cron-desk-writer.js:1392` injects `IDENTITY.md`, `LENS.md`, and `RULES.md` into her system prompt).
- **What breaks:** `docs/media/NIA_ROOK_UNDOCKED_BAG.md:50-51` was updated so `"Quotes"` reads `"only what the pilot said to you in the interview. Their log is never quoted."`, matching `newsroom-wake-packages.json:1144`. However, `.claude/agents/nia-rook/RULES.md:14` still reads `5. Quote a pilot only with words the record marks as theirs.` — the exact wording whose ambiguity (`nightLogRecord` calls the log `"the record of the night as they logged it"`) motivated the bag edit. (Also `scripts/newsroom-wake-packages.json:1143` `textureConditions` still says `current episode facts come from the supplied typed feed` without naming the log.)
- **Fix:** Align `.claude/agents/nia-rook/RULES.md:14` with `NIA_ROOK_UNDOCKED_BAG.md:51` (through a Claude terminal, since `.claude/**` is control-plane).

### 6. [LOW] Model-written log inside `PACKET_JSON` `FACT` has weaker fencing than the wake path and strips `>` mid-sentence

- **Where:** `scripts/undockedShowRecord.js:22, 175, 180`; `lib/memoryFence.js:25-30`; `scripts/livedExperiencePacketV2.js:894`
- **Input:**
  - (a) A SpaceMolt commander log entry echoing untrusted multiplayer game chat/station text containing `END_PACKET`, `PACKET_JSON`, `=== STRICT SOURCE HYGIENE ===`, or fourth-wall words (`simulation`, `API`, `MCP`, `server`) not matched by `NOT_QUOTED` (`:22`).
  - (b) Route shorthand like `Sol > Alpha Centauri > Tau Ceti` (actual Monday log in `output/spacemolt-show/staged/archive/undocked-pop01224-2026-11-30T02-30-22.json:422`).
- **What happens:**
  - (a) Unlike `citizen-wake.js:409` and `citizenVoice.js:230` (which wrap `showBlockFor` in `memoryFence.wrap`), `nightLogRecord` only calls `sanitize()` (`:180`, stripping `<memory-context>` tags) and places the text inside `manifest.approvedFacts` (`t: 'FACT'`) in `PACKET_JSON` (`livedExperiencePacketV2.js:894`), where `limits.assert` says `manifest.approvedFacts are canon`. `JSON.stringify` prevents JSON structure breakout and the lead-in frames it as logged scene record, so risk is bounded, though stripping `END_PACKET` / `PACKET_JSON` (or fence-wrapping) and checking `FOURTH_WALL_TOKENS` would harden it further.
  - (b) `.replace(/[*`#>]/g, '')` (`:180`, shared with `captainsLog` `:158`) strips `>` everywhere, turning `Sol > Alpha Centauri` into `Sol Alpha Centauri` instead of stripping `>` only at line starts (`^\s*>+\s*`).

---

## Additional Verification Notes

- **`nightLogRecord` sentence split & `room()` arithmetic (`scripts/undockedShowRecord.js:181-195`):**
  - `lead(true)` is 11 chars longer than `lead(false)` (`', continued'`), so `room()` shrinks by 11 once `out.length > 0`. Because `room()` is recomputed dynamically inside `for`, `if`, and `while`, the transition from first chunk to continued chunks is exact and guarantees `<= 500` chars per fact (provided `who.length < 175`, which holds for all real citizen names).
  - Abbreviations like `500cr.` split harmlessly; `."` stays joined unless the combined sentence exceeds `room()`, where the `while` word-boundary splitter cuts with `'…'` and terminates even on a space-free token (`cut` = `room() - 1` chars).
- **Other callers (`scripts/cron-desk-run.js:1321-1331, 2332`, `scripts/newsroom-fanout.js:226, 542-546`, `scripts/worldViewCheck.js:224`):**
  - `undockedRecordLines(lane)` (`cron-desk-run.js:1321-1331`) feeds `h.facts` into `buildFreeAnglePacket` (`:2332` → `livedExperiencePacket.js:388`, 2000-char limit), passing the split `nightFact` and `nightLogRecord` facts cleanly.
  - `buildAnglePacket` → `buildReportPacket` (`livedExperiencePacket.js:927-930`, `mine` filter matches `name` in every log fact) → `buildWritePacket` propagate all `FACT` claims cleanly.
  - `verbatimSliceRuns` (`cron-desk-run.js:1505, 1533`) filters on `VERBATIM_SRC = /Who Lived It|LifeHistory|Lived_Events/i`, so `undocked:<EpisodeId>` facts do not trigger verbatim warnings.
  - `worldViewCheck.js:224` still reads `nightFact(n, nm)`, unchanged. `buildNiaWeeklySlice` (`buildNiaSlice.js:352`) is unchanged per plan.
