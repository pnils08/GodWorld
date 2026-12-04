# pipeline.100 Task 3 — the Saturday narrator as herself (plan, read-only, 2026-12-04)

Plan: `docs/plans/2026-11-03-mags-memory-one-home.md` · Code: `scripts/cron-saturday-run.js` · Builder words: plan :20, commit `300472d27`.

## 1. Rule 3 read

**Character file** `docs/mags-corliss/CHARACTER.md` (38 lines, 2,966 chars). There is no `## The Journal` heading any more, so `lib/mags.js:28-30` falls back to `substring(0,4000)` and loads the **whole file**. All 38 lines were checked for builder, maker, creator, build, session, Claude, Mike, Paulson, AI, simulation, engine, code, user, agent, model, Discord, Moltbook and GodWorld. **0 hits.** The only regex match is "engineer" at :28, which is Robert's trade. `862b0a054` cut the 5 builder, user, session, Mike and Claude lines. Plan Design :53 ("lines 11–17 name the builder") is stale.

**Her page** (POP-00005). The newest 12 docs were read with `citizenPage.recentPage_`, both raw and in the default scrubbed form. This was a read-only scratchpad script: no write, no model.
- **Docs:** 11 `NIGHTLY` reflections (`cp-POP-00005-c117-NIGHTLY-sun` … `-c118-NIGHTLY-thu`) and 1 `DISCORD` tension (`cp-POP-00005-c116-DISCORD-tension`).
- **Raw:** 1 Mike hit (`c117-NIGHTLY-sun`). The scrub removes it, along with the real-date header in every NIGHTLY doc.
- **After the scrub:** 3 regex hits, all in-world senses (`c117-…-sat`, `-wed`, `-mon`). **0 Rule 3 hits.**
- **The tension doc:** it has 1 Paulson hit and is not scrubbed, but the loader's tension filter drops it.
- **What the loader would take:** today, `c118-NIGHTLY-thu` and `-wed`. On 12-12 it takes whatever is newest then, so this needs a code guard, not a one-time read.

**Structural gaps in the scrub:**
- `citizenPage.js:222-223` passes any doc whose daypart is not NIGHTLY untouched.
- `LEAK_NAME_PAT` (`memoryFence.js:54`) passes "Mike Paulson" by design.

**Nothing screens the narration after step 3.** `ingestEdition.stripMetadataLeaks` (:89) strips audit blocks only, and the canon-leak hook is a session hook, not part of the cron. The input side is the only block, and three things hold it:
- (a) take only `daypart NIGHTLY` + `type reflection` docs, read in the default scrubbed form;
- (b) drop every sentence that names Paulson from that block;
- (c) fail closed: if anything matching `RULE3_TERMS` survives, the **page block is dropped**, a note is logged and the run continues. `RULE3_TERMS` is one word-bounded constant: `LEAK_NAME_PAT`, `LEAK_MODEL_PAT`, Claude, GodWorld, simulation, Discord, Moltbook. It is a Rule 3 list, not a vocabulary gate (`9c25ffde1`): sheet, ledger, cycle and their kind stay allowed.

**Sheet line:**
- `identityLine` gives name, age, occupation and hood; age = `currentSimYear() − BirthYear`.
- `loadFamily` names the spouse, children and parents off the ledger.
- Temperament comes from her dials.
- `OriginGame` is never read. Static text: 0 hits.

The uncommitted change to `lib/wakePerception.js` (another lane's) does not touch these three functions.

## 2. What she is handed

**Today** (`stepNarrate` :1899; Sonnet 5.5, max 3,600 tokens):
- System: `NARRATOR_CHARGE` (:1870). That is 8 lines, opening "56" hard-coded, plus 3 crossing lines when there are crossings.
- User: `crossoverBlock` (:1486), then "THE WEEK'S REPORTING", then `narrationMaterial` (:1890), the nine in full.

**After the change** (only the system turn changes; the user turn is byte-identical):

| # | Block | Source |
|---|---|---|
| 1 | Sheet line + temperament + family | `reporterIdentity.sheetLine('POP-00005')`, the reporter and worker seat pattern (`reporterIdentity.js:60`, `workerWake.whoTheyAre` :134). She has no voice file or persona-map entry; `.claude/agents/mags-corliss/` is the CLI agent's folder, not used |
| 2 | Written background | `mags.loadIdentity()`, as the bot (`mags-discord-bot.js:211`) and reflection (`discord-reflection.js:467`) load it. No new file |
| 3 | 2 newest reflections, fenced | the read in `mags-discord-bot.js:195-208` + the §1 guard |
| 4 | Why she writes it (static) | `NARRATOR_WHY`; wording is Q1 |
| 5 | `NARRATOR_CHARGE(cycle, n)` byte-identical | :1870 |

Blocks 1–3 fail open: a failed read leaves that block out and adds a log note. If all three fail, the turn is `NARRATOR_WHY` + the charge.

**Builder's why, verbatim** (plan :20, `300472d27`, 11-03): "Mags needs to know who she is and why she is writing the cycle pulse , so there needs to be more depth to her , her writing it good but mags also is living these moments and making sure the key articles are being reported on the pulse , her choices ultimately drive everyone's usage and what storylines are emphasized". It cannot go in verbatim: it is third person and uses the word "usage". See Q1.

## 3. What must not change

- **Curation:** `--top 9` (:1799) and the nine's order.
- **What she reads:** `narrationMaterial` and its cap (:1889), and the user turn (:1912).
- **The charge text:** `cronSaturdayRun.test.js:473` slices it by line, and `freezeModelFitInputs.js:42` holds a copy.
- **Model and token cap.**
- **The canon door:** `stepPublish` (:1939): edition assembly, `ingestEdition`, the NotebookLM add, `recordCanonSource`, `edition_published_c<N>.json`.
- **`remember`:** :2096 and its check at :2105.
- **Readers:**
  - the edition `.txt`: `rateEditionCoverage` (:2060), `deliver-articles.js:143`, `cron-civic-run.js:1516`, `notebooklmDailyNews.js:343`, `djDirect.js:508`, `rheaTwoPass.js:78`, `rheaInjectionScan.js:70`;
  - `output/cycle_pulse_c<N>.md`: publish (:1954) and remember (:2103).
- **Her other seats:** the bot and the reflection are untouched.

## 4. The build

**One file: `scripts/cron-saturday-run.js`.**
- `narratorPage(deps)`: §1 (a)–(c). It returns `{block, ids, note}`. It lives here because the bot's `loadPageReflections` cannot be required without starting the bot (`mags-discord-bot.js:26`).
- `narratorPersona(deps)`: blocks 1–3, each in its own try.
- `narratorSystem(cycle, n, persona)`: pure; joins blocks 1–5.
- `NARRATOR_WHY` and `RULE3_TERMS`: the two new constants.
- `stepNarrate` (:1909) changes only its system argument and logs block sizes and page ids.
- New exports are added at :2247.

**Tests in `scripts/cronSaturdayRun.test.js`** (injected, no model, no network):
1. Block order is 1→5, and the turn ends with `NARRATOR_CHARGE(111,1)` byte for byte.
2. When all loaders throw, the turn is `NARRATOR_WHY + '\n\n' + NARRATOR_CHARGE(111,1)`.
3. The real `mags.loadIdentity()` and `NARRATOR_WHY` have 0 `RULE3_TERMS` matches.
4. The page block:
   - DISCORD daypart and tension docs are skipped;
   - a "Mike Paulson" sentence is dropped and the rest is kept;
   - a surviving term → `''` plus a note;
   - a read error → `''`.
5. The existing `narrationMaterial` tests (:609, :656) and the whole existing suite pass.

**Before going live:** a scratchpad script calls `narratorPersona` with the real loaders. It makes no model call and no write. It prints block sizes, page ids, the scan result, and whether the sheet line resolves for POP-00005 (she has `DialState` in the snapshot).

**Sequencing:**
- The cron runs from the working tree, so nothing lands until **C118's Pulse (Sat 2026-12-05, 16:00, delivered 16:30)** has run unchanged.
- `--step daily` (Mon–Fri 18:50) loads the same file, so `node --check` and the tests pass before the save.
- Build window: 12-06 to 12-11. Codex diff review goes to `codex-es`.

**The one proof:** **C119's Pulse, Sat 2026-12-12**, read by the builder (Acceptance 3). The run log shows which blocks landed.

**Record fixes:**
- Design :53.
- `lib/mags.js:24` ("~6770 chars").
- The charge pointers :1489/:1494 in the plan (sources :11, P1 :89) → :1870.

## 5. Questions for the builder

**Q1. The why line.** In the code, the nine are picked before she writes. `curationScore` (:1394) ranks them over the accuracy-desk audit (:1216). Usage credit (`usageRowsFor` :509) and storyline counts (step attach :983) run on the nine's INTAKE, not her prose. Her prose decides what leads, what is drawn together, and what she is watching, and it reaches every edition reader. Whether `rateEditionCoverage` rates the narration was not read.
- *Recommendation:* a second-person, in-world line that says only what is true. Draft: "You live in this city through these weeks too. The Pulse is where the week's reporting reaches all of Oakland in one voice: which of your staff's stories you lead with, which lives you draw together, and what you say you are watching next shape what the city reads first."
- Letting her choices pick or weight the nine is a new row.

**Q2. Two lines in her character file contradict the ledger:**
- CHARACTER.md :7 says she is 55; BirthYear 1986 at sim year 2042 is 56, which the charge also says.
- :29 puts Sarah in Temescal; the ledger has Jack London.

The bot and the reflection already carry both, and a canon-bound Pulse would too.
- *Recommendation:* this row trues those two lines to the ledger and says it owns CHARACTER.md.
- *Without his word by 12-12:* the build leaves the file as it is. Block 1 and the charge both say 56 and only :7 says 55. The contradiction stays in the prompt, and it is recorded on the row.
