# Adversarial Review: Interview Contract Fix Proposal (`G-EC99`)

**Verdict:** SHIP-WITH-FIXES
**Reviewed:** `output/research-build/2026-12-04-interview-contract-diagnosis.md` and `/tmp/claude-0/-root-GodWorld/da9522ac-3d7d-4c64-97c5-904b50274ac6/scratchpad/{contract_patched.js,abreplay.js}` against `scripts/newsroomInterviewContract.js`, `scripts/citizenVoice.js`, `scripts/cron-desk-run.js`, `scripts/canvassDoors.js`, `scripts/livedExperiencePacket.js`, `scripts/livedExperiencePacketV2.js`, `scripts/cron-rhea-gate.js`, `lib/citizenPage.js`, and `docs/adr/0017-typed-lived-experience-packets.md`.
**Scope:** Read-only on code; this review file only.

---

## Independent Verification of Counts

Running `abreplay.js` and an independent scan over `output/cron-compare/*c11[5-8]*packet.json` (104 files, 283 total interviews) and `output/test-shell/**/packet.json` (292 total interviews):

- **`cron-compare` (283 interviews):** `37` had no `raw` (`29` `ensurePagePointer_: write verify failed`, `4` Sheets read quota `429`, `4` other provider/auth/`no-dials` errors), `77` ran `own-wake` (`0` invalid), `128` passed `CITIZEN_INTERVIEW/1` (`126` quotes + `2` valid `abstain` envelopes in C115 `kai-marston` POP-00022 and `tamsin-pruitt` POP-01167), and `41` failed `contract-invalid` (`169` validated total — note the diagnosis §0 header prints `168 (128 pass / 40 fail, +1 unparsable)` when `128 + 41 = 169`).
- **Replay totals (`abreplay.js`):**
  - `cron-compare`: baseline `41` invalid / `128` pass → `FIX_A=1` recovers `21` (`20` remain), `FIX_B=1` recovers `8` (`33` remain), `FIX_A=1 FIX_B=1` recovers `37` (`4` remain), `0` passing flips and `0` quote text changes.
  - `test-shell`: baseline `51` invalid / `214` pass (`15` no `raw`, `12` `own-wake`) → `FIX_A=1` recovers `31`, `FIX_B=1` recovers `3`, `FIX_A=1 FIX_B=1` recovers `46` (`5` remain), `0` flips / `0` changes.
  - **Duplicate inflation in `test-shell`:** `testReporterWrite.sh` copies `cron-compare` stage files into each shell run folder. Of the `265` validated `test-shell` interviews, only **`177`** are distinct `(pop, raw)` pairs, and of the `51` invalid interviews, only **`39`** are distinct `(pop, raw)` pairs (e.g., C115 POP-00617 and POP-00799/POP-00194 appear 4–5 times each).

---

## Blockers

### B1 — Fix A (`normalizeEnvelope`) promotes prose refusals / meta-commentary into printed quotes and misses `quote: ""` / case-variant enums
- **Severity:** blocker
- **Evidence:**
  - `contract_patched.js:213-223` (`normalizeEnvelope`):
    `if (typeof ans === 'string' && !['quote', 'abstain'].includes(ans.toLowerCase()) && ans && !hasQuote && (o.quote == null) && o.abstain_reason == null) { o.quote = ans; o.answer = 'quote'; }`
  - `scripts/newsroomInterviewContract.js:228-262` (`validateInterviewOutput`): checks `out.answer`, `fact_ids`, `unverifiedLead`, `quote.split(/\s+/).length >= 4`, `basis`, `LEGACY_LATTICE`, `newspaper-as-actor`, and exact copy of a `known` fact.
  - `scripts/livedExperiencePacketV2.js:304-370` (`buildWritePacket`) and `scripts/cron-rhea-gate.js:544-549, 676-701`: downstream treats `manifest.approvedQuotes` as ground-truth citizen speech and checks only whether the article quotes it faithfully (and non-blocking `stanceConflict`). Nothing downstream re-checks whether a validated quote was actually a refusal or meta-note.
- **Concrete failure scenario:**
  1. **Prose refusal promoted to quote:** A model emits `{"answer": "I'd rather not say anything about that.", "quote": null, "fact_ids": ["F-123"], "basis": "lived-context", "unverifiedLead": null, "abstain_reason": null}`. `normalizeEnvelope` promotes `answer` → `quote`, it has `>= 4` words and a valid `fact_id`, passes `validateInterviewOutput`, enters `manifest.approvedQuotes`, and prints as a citizen's quote (plus records to their page).
  2. **Empty-string `quote` blocks repair:** A model writes `{"answer": "We see the trucks every morning on Fruitvale.", "quote": "", "abstain_reason": null}`. `hasQuote` is falsy, yet `o.quote == null` is `false` (`"" == null` is `false`), so `normalizeEnvelope` skips promotion and rejects a real answer.
  3. **Uppercase/whitespace enum still rejected:** A model writes `{"answer": "QUOTE", "quote": "We see the trucks..."}` or `{"answer": "abstain ", "quote": null}`. `normalizeEnvelope` leaves `o.answer` untouched and `validateInterviewOutput` (`contract_patched.js:228`) rejects it (`!['quote', 'abstain'].includes(out.answer)`), even though `extractSpoken` (`:91`) checks `.toLowerCase()`.
  4. **String `"none"` / `"null"` lead:** `contract_patched.js:221` turns `"unverifiedLead": "none"` or `"null"` into `["none"]` / `["null"]` (it checks `.trim()` truthiness, not sentinel strings).
- **Required fix:** Normalize `o.answer` with `.trim().toLowerCase()` when it matches `quote`/`abstain`; relax `(o.quote == null)` to `!hasQuote` (so `quote: ""` is repaired too); reject/keep as `abstain` any `answer` matching refusal/meta patterns (e.g., `/^(?:no comment|i['’]?d rather not|i (?:cannot|can['’]?t|won['’]?t|decline to|refuse to) (?:comment|answer|speak)|abstain\b)/i` or JSON-looking strings `/^\s*[\[{]/`); and map sentinel `unverifiedLead` strings (`none`, `null`, `n/a`) to `null`.

### B2 — `citizenVoice.js:69-72` memoizes `Simulation_Ledger` while `ensurePagePointer_` (`lib/citizenPage.js:415`) reads it back to verify writes — losing 29 generated answers in C117–C118
- **Severity:** blocker (adjacent §5 finding — confirmed root cause in code)
- **Evidence:**
  - `scripts/citizenVoice.js:44-48`: comment assumes *"A run's only sheet write is the Reflection_Intake append, which reads nothing back, so a tab read once holds for the whole run."*
  - `scripts/citizenVoice.js:69-72, 497`: CLI entry calls `installReadMemo()`, caching `sheets.getRawSheetData('Simulation_Ledger')` for the entire process.
  - `lib/citizenPage.js:398-416` (`ensurePagePointer_`): reads `sheets.getRawSheetData('Simulation_Ledger')` (`:398`), writes `tag` to `Simulation_Ledger!AW<row>` (`:414`), and immediately calls `sheets.getRawSheetData('Simulation_Ledger')` (`:415`) to verify the cell.
  - `scripts/citizenVoice.js:370-374, 488-490`: `voiceOne` runs `recordSaid` (`ensurePagePointer_`) **before** returning generated text; `runBatch` catches the error as `call-failed` and discards the interview.
- **Concrete failure scenario:**
  - Input: Any `citizenVoice.js --batch` interview for a citizen whose `Simulation_Ledger!AW` cell was blank (29 of 37 no-raw fallbacks in C117–C118, every one on `ownLife` / `own-wake` seats).
  - Wrong output: Line `:414` writes `cp-POP-...` to the Sheet, line `:415` hits the in-memory `memo` from line `:398` (where `AW` is still blank), `:416` returns `{ error: 'write verify failed at Simulation_Ledger!AW<row>' }`, and `runBatch` discards a valid OpenRouter answer (`raw` isn't even saved). Note that `canvassDoors.js:141, 177` does NOT hit this bug only because `knockDoors` uses `record: false` and `commitDoors` runs `recordSaid` outside `withReadMemo`.

---

## Fixes Needed

### F1 — Fix A in `extractSpoken` records unvalidated / article-rejected answers onto citizen pages (`citizenVoice.js:365-372`)
- **Severity:** fix
- **Evidence:**
  - `scripts/citizenVoice.js:365-372`: calls `extractSpoken(text)` and immediately runs `recordSaid` (Supermemory `PRESS` page write + `Reflection_Intake` append) before returning to `cron-desk-run.js:627` (`validateInterviewOutput`).
  - `scripts/newsroomInterviewContract.js:80-98, 163`: `extractSpoken` is called by `citizenVoice.js:365` (non-`own-wake` interviews, `own-wake` interviews, and `canvassDoors.js:141-145`) and by `ownWakeClaims` (`:163`).
- **Concrete failure scenario:**
  - Input: Under Fix A, a non-`own-wake` interview (`tanya-cruz`, `simon-leary`) returns `{"answer": "I can't speak to that.", "quote": null, "fact_ids": [], "abstain_reason": null}` or a words-in-`answer` reply that later fails `validateInterviewOutput` (`unknown fact_ids` like POP-01055, `< 4` words, copied Packet fact, or `> 80` words on a no-evidence packet).
  - Wrong output: Previously (`extractSpoken` returning `empty_quote`), those 23 words-in-`answer` replies did not record (`abstain/empty_quote`). With Fix A in `extractSpoken`, all 23 valid speech answers now rightly record — **but** any words-in-`answer` failure (`< 4` words, unknown `fact_ids`, copied fact, prose refusal) ALSO lands permanently on `cp-POP-...` and `Reflection_Intake` despite being rejected from the article (just as the 16 `> 80`-word `direct-reaction` answers already do today).
  - Double-write check: `extractSpoken` itself does not double-write (`canvassDoors.js:172-175` deduplicates `CANVASS` by `Cycle + POPID`), and `citizenPage.js:402` uses `day + ref` so same-day `PRESS` retries append to one Supermemory doc rather than creating duplicates — though a W2 rerun (`preSaturdayCoverageSweep.js:221-223`) still appends a second `Reflection_Intake` row if the first `citizenVoice` call succeeded before `packet.json` was written.

### F2 — Fix B drops `first-person` and `unsupportedHistory` checks alongside the 80-word cap; POP-00137 is safe speech, but Fix B widens `direct-reaction` to match `lived-context`
- **Severity:** fix
- **Evidence:**
  - `docs/adr/0017-typed-lived-experience-packets.md:88-93`: scopes the short `direct-reaction` limit strictly to packets **without** story-linked evidence (`!hasLivedEvidence(input)`).
  - `contract_patched.js:248`: skips `...directReactionIssues(quote)` whenever `hasLivedEvidence(input)` is true.
  - `scripts/newsroomInterviewContract.js:186-211`: `directReactionIssues` checks 4 things: (1) `> 80 words`, (2) `1–4 sentences`, (3) `first person`, (4) `unsupportedHistory` regexes (`promises?`, `decades?`, `community meetings?`, `slideshows?`, etc.).
- **Concrete failure scenario & judgment of C116 POP-00137:**
  - **C116 POP-00137 (Deputy Chief Kimberly Cho, `rachel-torres`):** Her 167-word quote cites only Packet `known` figures (`8 incidents`, `20%` clearance, `22-neighborhood table`, `11 min` Jack London response, `39` staff, `48` custody). The phrase `"that's a promise we're not keeping"` tripped `/\bpromises?\b/i` (`:197`), which is rhetorical accountability speech in role, not an invented city initiative or unsupplied history. Had the model labeled it `basis: "lived-context"`, it would have passed untouched.
  - **What Fix B changes:** In evidence-present packets, `directReactionIssues` only ran when a model happened to guess `direct-reaction` instead of `lived-context`; `lived-context` (122 passing quotes in C115–C118) never ran `directReactionIssues`, and `citizenVoice.js:271-336` already supplies the citizen's full simulated life in evidence packets. Thus Fix B does **not** leak unsupplied history beyond `lived-context`'s existing boundary — **however**, dropping `directReactionIssues` whole also drops the `first-person` check (`:192`) on `direct-reaction` in evidence packets (e.g., `test-shell` POP-00643 wrote second-person `"You watch..."`). If `unsupportedHistory` or `first-person` is ever desired on lived packets, it must be explicit, not tied to the `basis` label.
  - **Confirming Tanya C117 POP-00018 (157 words):** Verified against `sports_c117_tanya-cruz_packet-v2_packet.json` — all biographical specifics (`East Oakland`, `Jack London`, `wife and three kids`, `Aitken Little Leaguers`, `World Series homer`) were supplied in `inputPacket.known`.

### F3 — Fix C is NOT redundant: no-evidence packets still fail an unstated 80-word cap, and `basis` remains undefined
- **Severity:** fix
- **Evidence:**
  - `scripts/newsroomInterviewContract.js:112, 273`: no-evidence prompt says `"One to three first-person sentences"` and **never states `80 words` or `4 sentences`**.
  - `scripts/newsroomInterviewContract.js:120, 272`: lived-evidence schema offers `lived-context|direct-reaction|null` without defining either value.
  - `output/cron-compare/civic_c117_rachel-torres_packet-v2_packet.json`: POP-00137 (101 words) and POP-01141 (102 words) both obeyed `"3–4 sentences"` on no-evidence packets and failed `:189` (`80 words`).
- **Concrete failure scenario:**
  - Input: `tanya-cruz` or `simon-leary` interviews a proximity (`same-hood-ledger` / `bond-hop`) citizen with `!hasLivedEvidence` (`livedExperiencePacket.js:897`).
  - Wrong output: Under A+B alone, the citizen obeys `"One to three first-person sentences"` in ~95 words and is still rejected (2 of the 4 residual failures in C115–C118). Fix C (`"at most 4 sentences and 80 words"` in the no-evidence branch + explicit `"answer": "quote"|"abstain"` wording + Alternative B′ dropping `direct-reaction` from lived-evidence schemas) is needed alongside A+B.

### F4 — Replay (`abreplay.js`) skips `extractSpoken`, masks `test-shell` duplicates, and cannot predict live V4.1 / 6-model-pool drift
- **Severity:** fix
- **Evidence:**
  - `/tmp/claude-0/.../scratchpad/abreplay.js:6-10`: filters `!iv.raw || !iv.inputPacket || own-wake || !isInterviewPacket`, calls only `C.validateInterviewOutput` (never `C.extractSpoken`), and skips `37` no-raw interviews in `cron-compare` (`15` in `test-shell`) and `77` `own-wake` interviews (`12` in `test-shell`).
  - Live route change (`docs/plans/2026-12-03-model-map.md` / Task 2): `tanya-cruz` and `simon-leary` moved from `deepseek-v4-flash-0731` to `deepseek-v4.1-flash-1017` (only 4 dry-run asks exist in C115–C118), and Task 2 moves all W2 interviews onto the 6-model citizen pool.
- **Concrete failure scenario:**
  - Input: Relying on `abreplay.js` (`51 → 5` in `test-shell`, `41 → 4` in `cron-compare`) as proof of live W2 recovery.
  - Wrong output: `test-shell` counts are inflated by copied `cron-compare` packets (`51` invalid = `39` unique); `abreplay.js` misses `extractSpoken` side effects on `citizenVoice.js:365-372` and `own-wake` (`ownWakeClaims`); and live runs on `V4.1` / `citizen-model-pool` can exhibit new failure modes (`420`-token truncation with mandatory reasoning, trailing brace prose as in POP-00273, or uppercase enums) absent from C115–C118 `0731` / `Maverick` logs.

### F5 — Silent 1,400-char clip at `newsroomInterviewContract.js:228` contradicts exact-preservation invariant
- **Severity:** fix (adjacent §5 finding — confirmed)
- **Evidence:**
  - `scripts/newsroomInterviewContract.js:7, 124, 228`: `:228` runs `const quote = clean(out.quote, 1400);`, silently slicing over-long quotes, whereas `ownWakeClaims` (`:164`) had to raise its cap from `1400` to `2400` after mid-word clipping (`cron-desk-run.js` / `citizenVoice.js` `420` tokens can generate ~1,600–1,800 chars, and our scan showed `ownWake` passing quotes up to `1,541` chars in C115–C118).
- **Concrete failure scenario:**
  - Input: A non-`own-wake` `lived-context` quote uses ~300–350 words within the `420`-token cap (`~1,550` chars).
  - Wrong output: `clean(out.quote, 1400)` silently cuts the quote mid-word at character 1,400 and prints truncated speech in the article, violating ADR-0017 `:86-87`.

---

## Notes

### N1 — `parseJsonObject` last-brace slicing (`newsroomInterviewContract.js:38-41`)
- **Severity:** note (adjacent §5 finding — confirmed)
- **Evidence:** `scripts/newsroomInterviewContract.js:38-41` slices `text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)`.
- **Concrete failure scenario:** In `culture_c116_mason-ortega_packet-v2_packet.json` POP-00273, trailing text after the JSON object caused `Unexpected non-whitespace character after JSON at position 859` (1 of the 4 residual C115–C118 failures). A balanced-object extractor (matching the first complete `{...}` before trailing chatter) would recover this without weakening JSON validation.

### N2 — `ownLifeInterviewPacket` sets `exposure.evidence = []` (`newsroomInterviewContract.js:145`)
- **Severity:** note
- **Evidence:** `newsroomInterviewContract.js:145, 153` sets `evidence: []` and `basis: 'direct-reaction|null'`. Today all `ownLife` seats run `ownWakeClaims` (`cron-desk-run.js:624`) and bypass `validateInterviewOutput`, so Fix B does not affect them; if an `ownLife` packet were ever routed through `validateInterviewOutput`, `hasLivedEvidence` would return `false` and apply the 80-word cap.
