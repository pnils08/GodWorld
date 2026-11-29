# Adversarial Review: Carmen Delaine — Inputs, C117 Output & How to Make Her More Effective Without Puppeting

- **Date**: 2026-11-29
- **Lane**: `agy` (Antigravity)
- **Scope**: Everything handed to `carmen-delaine` across W1–W3 (`scripts/newsroom-wake-packages.json:74-125`, `.claude/agents/carmen-delaine/SEAT.md`, `output/cron-compare/civic_c117_carmen-delaine_packet-v2_angle.json`, `..._packet.json`, `...state.json`, `...tooltrace.json`, `...story.md`), her last published output (`output/cron-compare/staged/civic_c117_carmen-delaine_packet-v2_anthropic-claude-sonnet-5-5.staged.md` & `.staged.json`), and Saturday compile (`scripts/cron-saturday-run.js`, `scripts/livedArticleShape.js`, `output/eic_scorecard_c117.md`).
- **Timing note**: Carmen's C117 piece ran **2026-11-23** (staged `2026-11-24T00:16Z`), right *before* her `SEAT.md` upgrade (`5b1ffbce9`, 2026-11-24) and `seatMemory: true` (`cc132b255`, 2026-11-28). **C118 will be her first live run on `SEAT.md` + `seatMemory` + `seatReasoning: "medium"`.** Findings below separate what happened in C117 from the live wiring defects still waiting for her on C118.
- **Verdict**: **HOLD** *(on her current C118 wiring: her C117 article was silently killed by Saturday's `fact-list` gate despite passing Rhea and scoring `3/3`; her W1 questions were thrown away by `sourcing: "offices"`; and her new `SEAT.md` promises a blocked sheet tab `City_Treasury`.)*

---

## 1. What Was Handed to Carmen in C117 (and What She Made of It)

### What she received
- **W1 assignment**: Fixed single-initiative seed (`INIT-001`, West Oakland Stabilization Fund — `disbursement-active`, `$28M` total, `$20.2M` remaining, last disbursement `C117`, next action `Verify C114 closeout` due `C118`).
- **W1 `sourcingPool`**: `mode: "offices"` — **3 office-record candidates only** (`Denise Carter`, `Brenda Okoro`, `Marcus Webb`), each backed by pre-written `output/civic-voice/*_c117.json` statements (`sourceKind: "office-record"`). Zero residents, zero West Oakland businesses, zero other Council members.
- **W2 interviews**: **0 live interviews conducted** (`_asks.json` was never created; `asks.length === 0`). W2 handed her 4 static office statements instead.
- **W3 `state.json` (`known`: 24 facts)**: Initiative_Tracker milestones (`C116`, `C117`), VoteCycle 78 summary (3 of 9 Council votes named), 3 other initiatives, **only 5 of 12** `Civic_Office_Ledger` rows (Mayor, DA, Public Defender, D1, D2 — missing D3–D9), and 2 `City_Treasury` summary lines (`$5.1M` in, `$136.9M` balance).
- **W3 tools**: Used all **6/6** calls (`sheet_read` on `Initiative_Tracker` + `Civic_Office_Ledger`, `canon_recall` on Stabilization Fund, `canon_search` 2x, `citizen_lookup` on Marcus Webb). **0 `ask_worker` calls** (not active pre-`SEAT.md`).

### What she actually wrote (`staged.md`, 913 words, Rhea `PASS`, `contractScore: 3/3`)
Her journalistic instinct in W1 was **genuinely strong**: she spotted the real accountability seam on her own — money went out in C117 while the C114 closeout verification gating renewal is still pending — and wrote three razor-sharp questions for Webb, Okoro, and Carter (`_angle.json` `angleRead.plan.targets`).

Yet her finished article read like a cautious audit memo rather than a scoop because **the pipeline starved her of answers**:
- She had to quote 4 canned office statements that didn't address her disbursement-sequencing question (`staged.md:5, 29, 31, 33`).
- She had to admit twice she couldn't answer her own story (`staged.md:19`: *"Neither returned an amount for C117, and neither returned the name of the office that signed off on it"*; `staged.md:25`: *"I cannot say which."*).
- She leaked packet scaffolding once (`staged.md:7`: `"The Initiative_Tracker for INIT-001"`; `staged.md:49`: `"The positions of the other six seats are not in the Packet."`).
- She spent 9 lines listing all 9 Council members as bullets (`staged.md:39-47`) — which **silently killed her article on Saturday**.

---

## 2. Concrete Wiring Findings (Every One Backed by `file:line`)

### F1 [CRITICAL] Carmen's `3/3`, Rhea-passed C117 article was silently dropped by Saturday compile (`fact-list` trap)
- **Pointers**: `scripts/livedArticleShape.js:88-92`; `scripts/cron-saturday-run.js:110-112, 167-174`; `scripts/cron-desk-run.js:3405, 3430-3431`; `output/eic_scorecard_c117.md`.
- **Mechanism**: In W3 (`cron-desk-run.js:3430-3431`), `livedArticleShape.isSummaryArticle` is non-blocking for `PACKET_ACTIVE`, so Carmen's article passed Rhea (`pass: true`, `flags: 0`), scored `3/3` on `contractScore`, and staged cleanly (`staged.json`). On Saturday, `verifyStagedProof` (`cron-saturday-run.js:167-174`) calls `isCodeRenderedBrief` → `livedArticleShape.isSummaryArticle(articleText).fail`, which hard-fails any piece where bullet lines are `>= 35%` of non-empty lines (`livedArticleShape.js:88-92`).
- **Input → Wrong output**: Carmen's `staged.md` has 39 non-empty prose lines and 15 bullet lines (3 cycle notes + 9 Council seats + 3 open questions = 38.5%). `isSummaryArticle` returned `{ fail: true, reasons: ["fact-list"] }`. **Her entire C117 article vanished**: excluded from `eic_scorecard_c117.md` (not even scored), never considered for `cycle_pulse_c117.txt`, never ingested into `bay-tribune` canon, zero `Citizen_Media_Usage` credit, and zero alert in `output/cron-feedback.md`. *(Verified: `business-desk` / Jordan Velez was silently killed by the exact same `fact-list` check in C117.)*

### F2 [HIGH] `sourcing: "offices"` throws away Carmen's W1 interview questions and replaces them with static press statements
- **Pointers**: `scripts/newsroom-wake-packages.json:80`; `scripts/cron-desk-run.js:518-528, 3026-3039`; `output/cron-compare/civic_c117_carmen-delaine_packet-v2_angle.json` (`angleRead.plan.targets`).
- **Mechanism**: In W2, `collectQuoteAsks` filters out every candidate whose `sourceKind === 'office-record'` (`cron-desk-run.js:520`). Because `"sourcing": "offices"` populates `sourcingPool.candidates` exclusively with `office-record` statements, `packetCandidates` is empty, `asks.length === 0`, and `runCitizenQuotePass` never runs. Instead, W2 hands her static `output/civic-voice/*_c117.json` press releases (`3036-3039`).
- **Input → Wrong output**: Carmen wrote 3 targeted accountability questions in W1 (to Webb, Okoro, Carter) asking directly whether the C117 disbursement preceded C114 closeout verification. **All 3 questions were discarded** (`_asks.json` does not exist). Meanwhile, Farrah Del Rio (`"sourcing": "named"`, `newsroom-wake-packages.json:1543`) ran live W2 `citizenVoice PRESS` interviews with Okoro, Vega, and Crane on the *exact same* C114 closeout story, got real answers to her question, and took the `cycle_pulse_c117.txt` slot.

### F3 [HIGH] Carmen's new `SEAT.md:9` promises `sheet_read(City_Treasury)`, which `SHEET_READ_ALLOWLIST` blocks
- **Pointers**: `.claude/agents/carmen-delaine/SEAT.md:9` vs `scripts/cron-desk-writer.js:931-933, 1004-1009`.
- **Mechanism**: `SEAT.md:9` explicitly tells Carmen: `sheet_read(tab, match?): a live city sheet — Initiative_Tracker, Civic_Office_Ledger, City_Treasury and the rest`. Yet `SHEET_READ_ALLOWLIST` (`cron-desk-writer.js:931-933`) contains 12 tabs (+ `Cultural_Ledger` / `As_Player_Data`) and **does not include `City_Treasury`**.
- **Input → Wrong output**: On C118 (her first `SEAT.md` wake), calling `sheet_read({ tab: "City_Treasury" })` will return `'tab not allowed. Allowed: ...'` (`1009`), wasting 1 of her 6 tool calls and blocking her from inspecting the treasury ledger her seat explicitly assigns her to cover (`SEAT.md:3`).

### F4 [MEDIUM] `SEAT.md` omits `memory_recall` even though `seatMemory: true` is now live, and W3 `state.json` truncates `Civic_Office_Ledger` to 5 of 12 offices
- **Pointers**: `.claude/agents/carmen-delaine/SEAT.md:5-10` vs `scripts/newsroom-wake-packages.json:123` (`"seatMemory": true`, commit `cc132b255`); `civic_c117_carmen-delaine...state.json` (`known` items 17–21).
- **Mechanism**:
  1. `seatMemory: true` exposes `memory_recall` in W1 and W3 (`cron-desk-run.js:1738, 3362`), but `SEAT.md:5-10` does not list `memory_recall` in `Your tools:` — so Carmen isn't told she can check her own prior threads/filings.
  2. Her C117 `known` slice included only the first 5 rows of `Civic_Office_Ledger` (Mayor, DA, Public Defender, D1, D2), forcing her to burn 1 of her 6 W3 tool calls on `sheet_read({ tab: "Civic_Office_Ledger" })` just to know who holds Council Districts 3–9.

### F5 [MEDIUM] `"not in the Packet"` slipped past `articleContamination.js` `REPAIR_CHROME`
- **Pointers**: `output/cron-compare/staged/civic_c117_carmen-delaine_packet-v2_anthropic-claude-sonnet-5-5.staged.md:49`; `scripts/articleContamination.js:35-47`.
- **Mechanism**: `REPAIR_CHROME` checks for `"the Packet does not"`, not `"in the Packet"` / `"not in the Packet"`. Carmen wrote `"The positions of the other six seats are not in the Packet."` and passed both `articleContamination.scan` and Rhea with `flags: 0`.

---

## 3. How to Make Carmen More Effective — Without Puppeting

Everything below gives Carmen **better access, better tools, and less pipeline friction** while leaving 100% of her angle choice, questions, voice, and conclusions strictly hers:

1. **Let her actually ask her W1 questions (`sourcing` + `ask_worker`)**:
   - **Why she felt muted**: In C117 she asked the right questions and the pipeline threw them away. On C118, `SEAT.md` + `freeAngle` already helps because `ask_worker` lets her question the City Manager, Stabilization Fund, Baylight, Fruitvale Transit Hub, Temescal Health Center, OARI, and both Deputy Mayors directly — and `reporterPicks` (`cron-desk-run.js:523-528`) lets her interview citizens outside `office-record`.
   - **Concrete fix**: Either switch `carmen-delaine` from `"sourcing": "offices"` to `"sourcing": "named"` (like Farrah Del Rio, while still handing her the week's `output/civic-voice/*_c117.json` statements as *background records* in the packet!) **OR** allow W2 `collectQuoteAsks` to run live `citizenVoice PRESS` interviews for `reporterPicks` even when that official already issued a static `office-record` statement. A real civic reporter reads the press release *and then calls the official to ask the question the press release dodged*.
   - **Also give her one non-official counterweight without scripting it**: Right now her `sourcingPool` has 0 residents/businesses. If she chooses to interview a West Oakland business owner or resident alongside the officials (via `reporterPicks` + `citizen_lookup`), she can test the city's claim against the street on her own terms.

2. **Fix the `fact-list` Saturday silent-kill trap (`scripts/livedArticleShape.js:88-92` / `scripts/cron-saturday-run.js:167-174`)**:
   - A civic data journalist printing a 9-seat Council roll call or 3-cycle timeline inside a 900-word reported story is **not** a `"code-rendered source/records brief"`.
   - Either raise/refine the `fact-list` heuristic (e.g., fail only when prose paragraphs are absent/short, not when a 700+ word narrative article contains a roster/timeline list) **AND** make W3 and Saturday use the **exact same** gate so an article that passes Rhea and stages `3/3` can never be silently vanished on Saturday with zero feedback.

3. **Unblock `City_Treasury` in `SHEET_READ_ALLOWLIST` and list `memory_recall` in `SEAT.md`**:
   - Add `'City_Treasury'` to `SHEET_READ_ALLOWLIST` (`scripts/cron-desk-writer.js:931-933`) so `SEAT.md:9` doesn't send her into a `"tab not allowed"` wall on C118.
   - Add `- memory_recall(query?): your own memory — what you have written and are tracking` to `.claude/agents/carmen-delaine/SEAT.md:5-10` so she actually uses `seatMemory: true` to track multi-cycle clocks (like C114 closeout → C116 → C117 → C118) without anyone scripting her follow-ups.

4. **Give her the full Council roster up front (don't make her spend a tool call on D3–D9)**:
   - When building Carmen's civic slice, include all 9 Council districts (or a compact 9-line Council roster) instead of truncating `Civic_Office_Ledger` after row 5 (`D2`). That frees a tool call for actual digging (`ask_worker`, `canon_recall`, or `City_Treasury`) instead of looking up who represents District 6.

5. **Close the `"in the Packet"` leak in `articleContamination.js`**:
   - Extend `REPAIR_CHROME` (`scripts/articleContamination.js:35-47`) to catch `\b(?:in|from|on)\s+the\s+Packet\b` so `"not in the Packet"` is caught cleanly at W3 instead of staging into print.
