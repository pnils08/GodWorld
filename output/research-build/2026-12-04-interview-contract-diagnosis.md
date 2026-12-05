# CITIZEN_INTERVIEW/1 rejections — diagnosis (2026-12-04, read-only)

Scope: wake-2 interview answers thrown away as `contract-invalid` in C115–C118. Read-only diagnosis. All replays ran offline against stored raw outputs. No model calls, no sheet writes. Scratch scripts: `/tmp/claude-0/-root-GodWorld/da9522ac-3d7d-4c64-97c5-904b50274ac6/scratchpad/{count,classify,replay,denom,abreplay}.js`. The patched copy used for the before/after replays is `contract_patched.js` in the same folder (env `FIX_A` / `FIX_B`).

## 0. Corrected counts (the brief's numbers, reconciled)

| measure | value |
|---|---|
| packet files `output/cron-compare/*c11[5-8]*packet.json` | 104 |
| interviews in them | 283 |
| packets with ≥1 `contract-invalid` | **24** (the brief's "24" is packets) |
| interviews `contract-invalid` | **41** |
| interviews validated against the contract (non-own-wake, parseable raw) | 168 (128 pass / 40 fail, +1 unparsable) |
| own-wake interviews (`claims.basis === 'own-wake'`), not contract-validated | 77, 0 invalid |
| other fallbacks (record path, quota, provider) | 37, of which 29 are `ensurePagePointer_: write verify failed` (see §5) |

Error strings across the 41 (one interview can carry several):

| error | count |
|---|---|
| `answer must be quote\|abstain` | 24 = **23 words-in-`answer`** + 1 envelope with no `answer` key (POP-00643, C116 business) |
| `direct reaction exceeds 80 words` | 12 |
| `direct reaction must be one to four sentences` | 10 (always alongside the 80-word error) |
| `unverifiedLead must be an array or null` | 5 (all five are a non-empty string) |
| `fact_ids contains an unknown id` | 1 interview (POP-01055, C115 luis-navarro) |
| JSON parse failure (trailing text after the object) | 1 (POP-00273, C116 mason-ortega) |

The root-cause groups overlap. This is the disjoint partition of the 41 (`replay.js` + partition script):

| group | interviews | recovered by |
|---|---|---|
| words-in-`answer` only | 17 | A |
| words-in-`answer` and direct-reaction over the cap (evidence packet) | 6 | A + B |
| direct-reaction over the cap, evidence packet | 8 | B |
| direct-reaction over the cap (evidence packet) and string lead | 2 | A + B |
| string lead only | 3 | A |
| missing `answer` key | 1 | A |
| residual: unknown `fact_ids` 1, parse failure 1, no-evidence over 80 words 2 | 4 | none |

**Correction to the brief.** Tanya Cruz's live C118 packet lost 4 of 4 to the **80-word rule**, not to `answer must be`. All four raws are a well-formed `{"answer":"quote","quote":"…","basis":"direct-reaction"}` at 93, 94, 98 and 150 words. The words-in-`answer` shape appears in the 12-04 V4.1 **dry run** (POP-00527), not the live packet.

### By model (from each packet's `_asks.json` `model`)

| report-route model | validated | invalid | words-in-`answer` | basis `direct-reaction` |
|---|---|---|---|---|
| `deepseek/deepseek-v4-flash-0731` | 92 | **40** | 23 | 24 (20 rejected) |
| `meta-llama/llama-4-maverick` | 76 | **1** (string `unverifiedLead`) | 0 | 0 |
| `deepseek/deepseek-v4.1-flash-1017` (12-04 dry run only, n=4) | 4 | 1 | 1 | 0 |

All 40 production DeepSeek failures were on 0731. The claim that V4.1 shows the same words-in-`answer` drift rests on one dry-run file: `output/test-shell/20261204-192111-tanya-cruz-day-today-3424480/`, whose `_asks.json` confirms `deepseek/deepseek-v4.1-flash-1017` for all four asks. That is 1 in 4 there.

### By branch

- **Branch selection.** `cron-desk-run.js:221-222` sets `SEAT_FILE` from the wake package's `seatFile`. When it is set, `cron-desk-run.js:557-561` builds `ownLifeInterviewPacket` and an `ownWake`. `citizenVoice.js:271-272` then runs `wakeForInterview` (the woke branch) whenever `ownWake && interviewMode && !REPORTER_WAKE`. `cron-desk-run.js` passes no `--seat-file` to `citizenVoice`, so `REPORTER_WAKE` is false.
- **The woke branch is never validated against CITIZEN_INTERVIEW/1.** `cron-desk-run.js:624-627` routes own-wake pops to `ownWakeClaims` (`newsroomInterviewContract.js:161-171`), which applies no enum, length or `fact_ids` check: 77 own-wake interviews, 0 invalid. The non-woke branch is `generate(..., evidenceBound ? 0.25 : 0.85, model)` at `citizenVoice.js:359`, with its JSON-only prompt at `citizenVoice.js:340-345`. It goes through `validateInterviewOutput` (`cron-desk-run.js:627`).
- **By cycle.**
  - C115–C116: every seat, seat-file seats included, ran the non-woke branch.
  - C117: own-wake rolls out partway through. Failures that cycle: business-desk 1, angela-reyes 1, luis-navarro 1, rachel-torres 2, tanya-cruz 2.
  - C118: only the two no-seat-file seats fail (tanya-cruz 4, simon-leary 1).
- **Going forward.** The no-seat-file v2 packages are `tanya-cruz`, `simon-leary`, `elliot-marbury` and `selena-grant` (read from `scripts/newsroomWakePackages.js` `loadPackages()`). The last two have `sourcing: "records"`, and `collectQuoteAsks` returns with no interviews for records seats (`cron-desk-run.js:490-495`). So only **tanya-cruz** and **simon-leary** reach the validator. After today's route change (commit 23a769000), both route to `deepseek/deepseek-v4.1-flash-1017`.

## 1. Root causes

### RC-1 — the citizen's words land in `answer`, the validator rejects the enum (23 of 41)

- **Shape.** All 23 raws are `{"answer":"<the citizen's words>","fact_ids":[…],"basis":…,"unverifiedLead":…,"abstain_reason":null}`. In every one, the `quote` key is **absent** and `abstain_reason` is **null** (classify.js).
  - Example, C117 business, POP-00023: `{"answer":"I can't tell you who the three people are — I don't have names, and I'm not gonna pretend I do. What I can tell you is what I see from my corner. …`
  - Example, 12-04 dry run, POP-00527: `{"answer":"I'll push back on the premise a little, because I don't think losing to Chicago says what you're implying it says. We're 11-3. …`
- **Rejection.** `newsroomInterviewContract.js:217`: `if (!['quote', 'abstain'].includes(out.answer)) errors.push('answer must be quote|abstain');`
- **The same raw is also dropped from the citizen's own record.** `extractSpoken` (`newsroomInterviewContract.js:87-96`) sees an envelope with `answer` defined, not `abstain`, and no `quote`. It returns `{abstain:true, reason:'empty_quote'}` at line 96, and `citizenVoice.js:368-369` records nothing (23 of 23 → `abstain/empty_quote`). So the words are lost from both the article and the page.
- **The +1.** POP-00643 (C116) has `quote` but no `answer` key. `extractSpoken` already repairs that shape at line 90 (2026-11-16 fix). `validateInterviewOutput` has no matching repair. With the repair it passes (basis `lived-context`).

### RC-2 — the 80-word / 1–4-sentence rule fires on the model's self-chosen label in packets whose prompt never states it (18 of 41)

- **The rule.** `directReactionIssues` (`newsroomInterviewContract.js:186-191`) is applied at line 237 whenever `out.basis === 'direct-reaction'`, keyed on the label the model picked rather than on the packet.
- **Its scope by design** (ADR-0017 `docs/adr/0017-typed-lived-experience-packets.md:88-93`): "Without [story-linked evidence], Wake 2 permits only a short first-person `direct-reaction` … unrelated life history is withheld so the model cannot project it onto the assigned story."
- **How it was set.** The 80-word cap came from 47214490b (grok, 2026-08-13; was 28 words / one sentence). 5b6a6f4ce (2026-09-15) raised sentences from 3 to 4: "the word cap is the real anti-ramble backstop", and the fix "never touches the citizen's actual words — text is accepted or rejected exactly as generated, never trimmed".
- **But packets WITH story-linked evidence still offer `direct-reaction`.** The schema reads `basis: livedEvidence ? 'lived-context|direct-reaction|null' : …` (line 120). Their prompt states no length at all:
  - `limits.rule` (line 111): "Speak as yourself — your job, your block … If you have nothing true, abstain."
  - the guard (line 272): "you may use the matching simulated-life context above."
  - The `basis` values are never defined for the model.
- **Result.** The model picks `direct-reaction`, writes 90–170 words, and is rejected by a cap it was never shown. 16 of the 20 rejected `direct-reaction` answers came from lived-evidence packets. Across all validated DeepSeek output, 18 of 24 `direct-reaction` answers exceed 80 words. `lived-context` passes 122 of 142. Every `lived-context` failure is RC-1/RC-3 shape, plus one unknown-`fact_ids` (POP-01055), never length.
- **Proof that the label, not the speech, decides.** The same citizens answered the same question (Tanya, C118, "second home loss to Chicago").
  - Live 0731: POP-01023 `direct-reaction`, 94 words → **rejected**. POP-01027 `direct-reaction`, 98 words → **rejected**.
  - Dry run V4.1: POP-01023 `lived-context`, 105 words → **passed**. POP-01027 `lived-context`, 78 words → passed. POP-01224 `lived-context`, 126 words → passed.
  - Passing `lived-context` quotes in C115–C118 run to 180 words (POP-00742).
- **No-evidence packets** (2 of the 18).
  - The prompt says "One to three first-person sentences" (line 112, line 273).
  - The validator allows up to 4 sentences and 80 words; the 80-word number appears nowhere in any prompt.
  - Two of these (C117 rachel-torres, POP-00137 / POP-01141, 3–4 sentences, 101–102 words) obeyed the stated sentence count and still failed the unstated word cap.

### RC-3 — `unverifiedLead` as one string (5 of 41)

- **The values.** All 5 are real, non-empty leads. Example, POP-00041: `"I've heard some of the displaced workers might be looking at the construction trades — worth checking if any of them have applied to Baylight."` None is `""`, `"none"` or `"null"`.
- **The prompt.** The schema shows an array (line 121).
- **The rejection.** The validator rejects a string (lines 219-221).
- **Its siblings accept a string.**
  - The LEP/2 W2 report contract takes "array or one non-empty string" (`livedExperiencePacketV2.js:178-184`).
  - V1 coerces `string → [string]` with the comment "A lead filed as one string … is the same plan in a different shape (Nia Rook C109, Sharon Okafor C108 each lost the day to it)" (`livedExperiencePacket.js:657-664`).
  - CITIZEN_INTERVIEW/1 is the only strict one.
- **Purpose.** A lead never prints. It rides as `usable:false` into `excludedLeads` (`livedExperiencePacket.js:1036`), then `manifest.unverifiedLeads` (`livedExperiencePacketV2.js:368`). Coercion therefore cannot put a lead into print.

### Residual (not addressed by the fixes; 4 of 41)

- **Unknown `fact_ids`** (POP-01055). This is a real contract failure and should stay rejected.
- **Parse failure** (POP-00273). The model appended text after the closing `}`. `parseJsonObject` slices from the first `{` to the last `}` (lines 34-41), so a second brace group breaks it.
- **No-evidence, over 80 words** (C117 rachel-torres, POP-00137 / POP-01141). This is the cap working as designed.

## 2. Do the prompt and the validator disagree?

Yes, in two places. The model also drifts.

1. **Length (RC-2): the prompt and the validator disagree.** No prompt text in either branch states 80 words. The lived branch states no length at all, yet lets the model pick the label that triggers the cap (lines 111, 120, 272 against 186-191 and 237). The no-evidence branch states "one to three sentences", while the validator enforces 1–4 sentences and ≤80 words.
2. **`unverifiedLead` shape (RC-3).** The prompt shows an array. A string is the same meaning, and the sibling contracts accept it. This is the validator being stricter than the house standard.
3. **The `answer` enum (RC-1) is model drift on an ambiguous schema.**
   - The schema is shown in type-notation (`"answer":"quote|abstain"`, `"quote":"your exact first-person response; null on abstain"`, lines 117-118) with no filled example.
   - The guard does say "The quote field is what you actually say" (line 274).
   - `task.goal` opens "Answer one reporter question…" (line 107).
   - Then the user turn says "Speak as yourself, plainly, in first person" (`citizenVoice.js:345`) before the JSON-only guard.
   - **Inference (not provable without spend):** a key literally named `answer`, sitting next to an instruction to answer, pulls the words into it.
   - Maverick never did it (0 of 76). DeepSeek 0731 did it 23 of 92 times, V4.1 1 of 4. The prompt is identical across models, so this is model behaviour, not a code fault.

## 3. Fix proposals (ranked)

Constraints found in the code:

- The citizen's words are preserved exactly and never composed, trimmed or completed (file header lines 4-9; schema rule line 124; ADR-0017 line 86-87; 5b6a6f4ce message).
- `abstain` must stay an abstention (lines 91-96, 249).
- `lived-context` requires story-linked evidence (line 234).
- The 80-word cap is the anti-invention / anti-ramble bound for the **no-evidence** mode (ADR-0017:88-93; 5b6a6f4ce).

**Rejected by name: trimming an over-long quote to 80 words.** It rewrites the citizen's words and breaks every one of the constraints above.

### Fix A (recommended, code-only, offline-proven) — one shared envelope normalizer

Add to `scripts/newsroomInterviewContract.js`, used by both `extractSpoken` (record path) and `validateInterviewOutput` (article path). Without the record path, the article would print words that the citizen's page never recorded.

```js
// Shape repairs only; no word is changed. Precedent: line 84-90 (2026-11-16) and livedExperiencePacket.js:657-664.
function normalizeEnvelope(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const o = Object.assign({}, obj);
  const hasQuote = typeof o.quote === 'string' && o.quote.trim();
  const ans = typeof o.answer === 'string' ? o.answer.trim() : o.answer;
  // the words written into `answer`: promote only the exact shape seen (no quote key/value, no abstain_reason)
  if (typeof ans === 'string' && ans && !['quote', 'abstain'].includes(ans.toLowerCase())
      && o.quote == null && o.abstain_reason == null) { o.quote = ans; o.answer = 'quote'; }
  else if (typeof o.answer === 'undefined' && hasQuote) o.answer = 'quote';      // POP-00643 shape (mirrors line 90)
  if (typeof o.unverifiedLead === 'string') o.unverifiedLead = o.unverifiedLead.trim() ? [o.unverifiedLead] : null;
  return o;
}
```

- **In `validateInterviewOutput`, line 215.**
  - Before: `const out = parseJsonObject(value);`
  - After: `const out = normalizeEnvelope(parseJsonObject(value));`
- **In `extractSpoken`, line 83.**
  - Before: `try { obj = parseJsonObject(raw); } …`
  - After: `try { obj = normalizeEnvelope(parseJsonObject(raw)); } …`
  - Line 90 then becomes redundant but harmless.
- **Risks, and why they are bounded.**
  - On the article path (`validateInterviewOutput`), the promoted text runs **every** existing quote check: quote eligibility, ≥4 words, ≥1 known `fact_id`, supported basis, the lived-context evidence gate, `directReactionIssues` for direct-reaction, the lattice ban, the newspaper-as-actor ban and the copied-fact ban (lines 229-247). A fabricated claim gains no new path.
  - An abstention cannot be promoted: a literal `abstain` (any case) is excluded, as is any envelope with an `abstain_reason`.
  - A model that writes `"answer":"quote"` with no quote is untouched and still fails "quote must contain an authored response".
  - **Promoted case.** An abstention phrased as prose in `answer` with `abstain_reason:null` (e.g. "I have nothing to say about that") would become a quote. It still has to pass `fact_ids` and the other checks. Not seen in the corpus: all 23 are on-topic speech.
  - **Record-path change.** These 23 shapes will now record to the citizen's page and the intake (`citizenVoice.js:370-371`). That path, and `ownWakeClaims` (lines 161-171), consume `extractSpoken` with **no** contract checks, exactly as they already do today for every `"answer":"quote"` envelope. Replay of `extractSpoken` over all 246 stored raws in C115–C118 (77 own-wake included) and 277 test-shell raws:
    - output changes for exactly the words-in-`answer` raws (23 and 32);
    - zero own-wake raws change;
    - every change is `spoken === answer text`.
  - `unverifiedLead` coercion never reaches print (§1 RC-3).
- **Exactness.** All recovered quotes (37 cron-compare, 46 test-shell, under A+B) come back with `publishableQuote` equal to the source text after the whitespace collapse `clean()` already applies to every quote (line 30). None exceeds the 1400-character clip at line 228; the longest is 207 words.
- **Size.** About 12 lines in one file. Add 3 test asserts to `scripts/newsroomInterviewContract.test.js`: words-in-answer passes and is preserved byte-exact; `answer:"abstain"` with prose is still rejected or treated as an abstain; a string lead becomes a one-item array.

### Fix B (recommended, but it touches the anti-invention bound) — key the length rule to the packet, not the label

- **Line 237.**
  - Before: `if (out.basis === 'direct-reaction') errors.push(...directReactionIssues(quote));`
  - After: `if (out.basis === 'direct-reaction' && !hasLivedEvidence(input)) errors.push(...directReactionIssues(quote));`
- **Why.**
  - ADR-0017:88-93 scopes the short bounded reaction to packets **without** story-linked evidence.
  - With evidence, the same speech passes as `lived-context` at any length (see the POP-01023 flip).
  - Today's behaviour lets the model's own unexplained label (line 120) decide whether a citizen is heard.
- **Risks.**
  - No change at all for no-evidence packets. They can only pass as `direct-reaction` (line 234 blocks `lived-context`), so the cap still binds exactly where the ADR put it, and the two C117 rachel-torres rejections stay rejected.
  - In evidence packets, `direct-reaction` quotes lose the unsupplied-history regex too (lines 195-209). They are then treated exactly as `lived-context` is treated today. This is a mild widening; `lived-context` quotes have never had that regex.
    - Concrete instance in the corpus: C116 rachel-torres POP-00137 (evidence packet, 167 words) trips `/\bpromises?\b/` on "…we're only clearing one in five. That's not a stat, that's a promise we're not keeping to the people who live and work th[ere]". It passes under A+B. The builder should judge whether that line is a supplied-history claim or speech.
  - This changes which quotes publish. Per CLAUDE.md Rule 1, it is a sim judgment for the builder to approve. The evidence and ADR support it.
- **Alternative B′ (prompt-side, same intent).** Drop `direct-reaction` from the lived-branch schema (line 120 → `'lived-context|null'`), mirroring `ownLifeInterviewPacket` line 153. It is cleaner in principle, but it changes model behaviour and can't be proven offline.

### Fix C (ranked below A and B: unprovable without spend) — say the contract in the prompt

In `citizenEvidenceGuard` (lines 268-275), add one sentence:

> Set "answer" to the word "quote" and put what you say in "quote" (or set "answer" to "abstain").

In the no-evidence branch, state "at most four sentences and 80 words" to match lines 186-191. This attacks RC-1's cause rather than its shape. However, each prompt edit needs a model run to prove, and A already recovers the shape whatever the model does. Do C only alongside A, never instead of it.

### Not recommended

- Raising the 80-word cap globally. That would loosen the no-evidence mode the ADR bounded on purpose.
- Relaxing `fact_ids`.

## 4. Offline proof (no spend)

**Replay harness.** Each stored interview carries `raw` and `inputPacket`. The harness calls `validateInterviewOutput(iv.raw, iv.inputPacket)` and compares the result with the stored `fallback` / `claims` (`abreplay.js <contract.js>`). The baseline against the real `scripts/newsroomInterviewContract.js` reproduces the stored verdicts exactly: 41/41 invalid, 128/128 pass.

| variant | cron-compare C115–C118: invalid of 41 → after | previously-passing (128): flips / quote text changed | test-shell all: invalid of 51 → after | test-shell passing (214): flips / changed |
|---|---|---|---|---|
| baseline | 41 | 0 / 0 | 51 | 0 / 0 |
| A | **20** (21 recovered) | 0 / 0 | 20 | 0 / 0 |
| B | 33 (8 recovered) | 0 / 0 | 48 | 0 / 0 |
| **A + B** | **4** (37 recovered) | **0 / 0** | **5** (46 recovered) | **0 / 0** |

The 4 left after A+B are exactly the residuals in §1: unknown `fact_ids`, the parse failure, and two no-evidence answers over 80 words.

Tanya C118 (live, 4 of 4 lost):

| fix | recovered |
|---|---|
| A | 0 |
| B | 4 |
| A + B | 4 |

The 12-04 dry run (POP-00527 words-in-`answer`) is recovered by A.

To make it permanent, copy the stored raws into a fixture for `newsroomInterviewContract.test.js`:

- `cron-compare/sports_c118_tanya-cruz_packet-v2_packet.json` (`interviews[].raw` + `inputPacket`)
- the dry run `test-shell/20261204-192111-tanya-cruz-day-today-3424480/sports_c118_tanya-cruz_packet-v2_packet.json`
- `civic_c115_rachel-torres_packet-v2_packet.json` (3 words-in-`answer` plus 1 direct-reaction)
- `civic_c117_rachel-torres_packet-v2_packet.json` (the no-evidence 80-word pair that must stay rejected)

Then assert before/after counts and byte-exact `publishableQuote`. For the record path, replay `extractSpoken(iv.raw)` on the 23 words-in-`answer` raws: expected 23 `abstain/empty_quote` before, 23 `spoken === answer text` after.

### Harness and exact patch replayed

The scratchpad can be cleared, so the patch is reproduced here. `contract_patched.js` is a copy of `scripts/newsroomInterviewContract.js` with these three edits, gated by env so one file gives all four variants:

```js
// line 83 (extractSpoken)
try { obj = (process.env.FIX_A ? normalizeEnvelope : (x => x))(parseJsonObject(raw)); } catch (e) { obj = null; }
// inserted before validateInterviewOutput
function normalizeEnvelope(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const o = Object.assign({}, obj);
  const hasQuote = typeof o.quote === 'string' && o.quote.trim();
  const ans = typeof o.answer === 'string' ? o.answer.trim() : o.answer;
  if (typeof ans === 'string' && !['quote', 'abstain'].includes(ans.toLowerCase()) && ans && !hasQuote
      && (o.quote == null) && o.abstain_reason == null) { o.quote = ans; o.answer = 'quote'; }
  else if (typeof o.answer === 'undefined' && hasQuote) o.answer = 'quote';
  if (typeof o.unverifiedLead === 'string') o.unverifiedLead = o.unverifiedLead.trim() ? [o.unverifiedLead] : null;
  return o;
}
// validateInterviewOutput, first line after the packet check
const out = (process.env.FIX_A ? normalizeEnvelope : (x => x))(parseJsonObject(value));
// validateInterviewOutput, the direct-reaction line
if (out.basis === 'direct-reaction' && !(process.env.FIX_B && hasLivedEvidence(input))) errors.push(...directReactionIssues(quote));
```

The production version of Fix A is this normalizer with no env gate. The §3 code block is the same logic.

Replay (`node abreplay.js <contract.js>`, run with `FIX_A=1` and/or `FIX_B=1`):

```js
const fs=require('fs'),path=require('path');const C=require(process.argv[2]);
const roots=[['/root/GodWorld/output/cron-compare',/c11[5-8][^/]*packet\.json$/],['/root/GodWorld/output/test-shell',/packet\.json$/]];
for(const [root,re] of roots){const t={invalidBefore:0,invalidAfter:0,passBefore:0,flips:0,quoteChanged:0,recovered:0};
 const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(re.test(p)){let j;try{j=JSON.parse(fs.readFileSync(p,'utf8'))}catch(x){continue}
 for(const iv of j.interviews||[]){ if(!iv.raw||!iv.inputPacket||(iv.claims&&iv.claims.basis==='own-wake'))continue; if(!C.isInterviewPacket(iv.inputPacket))continue;
  const wasInvalid=/contract-invalid/.test(iv.fallback||''); let r=null,err=null; try{r=C.validateInterviewOutput(iv.raw,iv.inputPacket)}catch(x){err=x.message}
  if(wasInvalid){t.invalidBefore++; if(err)t.invalidAfter++; else t.recovered++;}
  else if(iv.claims){t.passBefore++; if(err)t.flips++; else if(r.publishableQuote!==iv.claims.publishableQuote)t.quoteChanged++;}
 }}}};walk(root);console.log(path.basename(root),JSON.stringify(t));}
```

## 5. Adjacent (separate rows if pursued)

- **Record-path failure kills the interview.** 29 interviews in C117–C118 were lost to `call-failed: ensurePagePointer_: write verify failed at Simulation_Ledger!AW<row>`. That is more than the 12 contract-invalid in the same two cycles, and every affected seat is a seat-file seat, so these interviews ran the woke branch.
  - `voiceOne` records (`citizenVoice.js:370-371`, which throws at line 399) **before** returning the generated text.
  - `runBatch` catches it as `call-failed` (`citizenVoice.js:488-490`), so a generated answer is discarded because the page pointer write failed.
- **The record path stores answers the article path rejects.** An 80-word-rejected quote is still recorded on the citizen's page: `extractSpoken` has no length check, and recording precedes validation in `cron-desk-run.js:624-634`. Page and article disagree today.
- **Silent clip at `newsroomInterviewContract.js:228`.** `clean(out.quote, 1400)` cuts a quote over 1400 characters without an error, against the "preserved exactly" rule. `maxTokens` is 420 (`cron-desk-run.js:575`), so this is reachable, though rare.
- **Brace slicing in `parseJsonObject`.** Slicing from the first `{` to the last `}` (lines 38-41) turns "object + trailing prose containing a brace" into a parse failure (POP-00273).
- **Two prompt sentences meet in the non-woke user turn.** "Speak as yourself, plainly" (`citizenVoice.js:345`) is followed by "Return ONLY the JSON" (line 274), and the packet question ends "Do not add a concrete example, object, event, or rumor that is not in the Packet." (`livedExperiencePacket.js:836-838`, `questionFor`).
- **Indexing.** This file is not indexed in `docs/index.md`. The brief limited writes to this one file.
