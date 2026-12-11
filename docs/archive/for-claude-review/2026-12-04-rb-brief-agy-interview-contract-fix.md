---
title: Brief — agy adversarial review of the interview-answer fix proposal (G-EC99)
created: 2026-12-04
type: brief
tags: [newsroom, interviews, review, active]
pointers:
  - "[[../plans/2026-12-03-model-map]] — infrastructure.21 (changelog 12-04: builder asked for an Opus diagnosis, then agy)"
---

# Brief for agy-rb: interview answers thrown away — diagnosis and fix proposal (read-only)

Read `output/research-build/2026-12-04-interview-contract-diagnosis.md` (an Opus agent's diagnosis, 2026-12-04), then the code it cites: `scripts/newsroomInterviewContract.js` (`extractSpoken` ~:83–97, `directReactionIssues` ~:186, `validateInterviewOutput` ~:213–240, the prompt it builds ~:111–120 and ~:272), `scripts/citizenVoice.js` (~:355–375, ~:488), `docs/adr/` ADR-0017 lines 85–95, `lib/livedExperiencePacketV2.js:178-184`. The patched copy is `/tmp/claude-0/-root-GodWorld/da9522ac-3d7d-4c64-97c5-904b50274ac6/scratchpad/contract_patched.js` (fixes behind `FIX_A` / `FIX_B` env switches) and the offline replay is `.../scratchpad/abreplay.js <contract file>`. research-build re-ran the replay: current 41 invalid of C115–C118 interviews; A recovers 21, B 8, A+B 37; 0 of 128 passing interviews flip or change text (test-shell: A+B 46 of 51, 0 of 214 change).

Do not edit code. Write findings to `output/antigravity/2026-12-04-review-interview-contract-fix.md`, each with file:line evidence, severity (blocker / fix / note) and a concrete failure scenario. Verdict line at the top: SHIP / SHIP-WITH-FIXES / REWORK. Check its numbers yourself; do not repeat them.

Attack specifically:
1. Fix A's normalizer (words in `answer` → `quote` only when no `quote`, no `abstain_reason`, not "abstain"): can it turn a real abstention, a refusal phrased as prose ("I'd rather not say"), a model's meta-commentary or a JSON fragment into a printed quote? What does the article path still check on a rescued quote (fact_ids, provenance, the unsupplied-history patterns, verbatim provenance)?
2. Fix A in `extractSpoken` too: which callers use `extractSpoken` (own-wake path, the citizen's page write, door-knock `canvassDoors.js`)? Does a rescued answer now land on a citizen's page where it did not before — is that right, and does anything double-write?
3. Fix B (`direct-reaction` length rule skipped when the packet has lived evidence): ADR-0017 says the short-reaction bound is the no-evidence mode. Does dropping the bound with evidence let unsupplied life history through? The diagnosis quotes one rescued case (C116 POP-00137 "that's a promise we're not keeping") — judge it.
4. The replay's honesty: does `abreplay.js` skip anything it should count (own-wake basis, interviews with no `raw`, non-interview packets)? Would a live run differ from replaying stored raw outputs?
5. Fix C (state the answer enum and the length in the prompt) — is it needed alongside A, or does A make it redundant?
6. The adjacent findings (§5: 29 answers lost to a page-pointer write failure, a length-rejected answer still recorded on the page, the silent 1,400-char clip): confirm or break each.
