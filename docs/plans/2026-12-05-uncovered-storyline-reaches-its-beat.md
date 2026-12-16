---
title: Uncovered Storyline Reaches Its Beat Plan
created: 2026-12-05
updated: 2026-12-05
type: plan
tags: [newsroom, storylines, draft]
sources:
  - docs/plans/2026-09-28-storylines-keyed-to-engine-events.md (Changelog 2026-12-05, the ruling; §Review 1 build; Task 7)
  - scripts/buildWorldSummary.js:890-1002 (buildStorylineRegistry), :1360-1372 (engine.20d cut), :1469-1477 (storylines by desk)
  - scripts/beatSliceKit.js:316-322 (seed post-pass), :336-338 (cached slice check)
  - scripts/cron-saturday-run.js:847-858 (storylineAttachNames), :899-934 (attachStorylines)
  - scripts/cron-desk-run.js:1284-1307 (running stories), :2470 (own-pick ref), :3366 (running stories into the write packet)
  - output/desk_signal_c117.json, output/desk_signal_c118.json, output/slices/c114..c118/, output/cron-compare/staged/, Storyline_Ledger + Initiative_Tracker (live read 2026-12-05)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.270"
  - "[[2026-09-28-storylines-keyed-to-engine-events]] — the parent plan; this row's history"
  - "[[2026-11-26-city-feed]] — pipeline.118, the seed post-pass this reuses"
---

# Uncovered Storyline Reaches Its Beat Plan

**Builder's words (2026-12-05):** asked "Three city projects are open and no story has ever covered them (Dimond's since Cycle 113, Laurel's, one in Ivy Hill). Should a reporter be sent after a storyline nobody has covered?" — answered: "It’s should be in that’s beats slice". Standing: "All journalists should pick, they are AI" (2026-10-25, pipeline.89).

**Goal:** an open engine storyline that the paper's storyline record shows no article on reaches the slice of the seat whose beat it is, as a fact line the reporter can pick or pass. Nobody is assigned to it.

**Rows:** engine.270 · **Owner:** engine-sheet

## What was found (2026-12-05, before any build)

**The three storylines were given every week. Nobody picked them.** They were not filtered out, and the movement-only cut did not drop them.

| Storyline | On the record (live read 2026-12-05) | Where it reached a seat | What was printed | Why the ledger reads 0 |
|---|---|---|---|---|
| INIT-012:announced, Dimond | Tracker: proposed C112 by Ramon Vega; phase announced; next action "File legislation" due C117, passed. No milestone note. Mayor C118: "Record INIT-012 as stalled and hold any filing claim" (`output/civic-voice/mayor_gavel_c118.json` STMT-118-mayor_gavel-012). Ledger: FirstCycle 113, Articles 0 | C114–C116: the civic-domain slice's stalling list (`output/slices/c114/civic-domain.md:53`, `c115:47`, `c116:25`). C117–C118: the full tracker rows in the Carmen, Luis and Farrah slices (`output/slices/c118/carmen-delaine.md:113-…`, `luis-navarro.md:59-60`, `farrah-del-rio.md:38`). Jax's record carries the stuck-initiative reading (C117 and C118 desk_signal civic anomaly). All ten civic seats get it as a running story: "Dimond Revitalization Initiative — announced [Dimond] — under way" | Jax C117 "**Dimond Revitalization** has been at announced for 4"; Jax C118 "Dimond Revitalization has sat at 'announced' for five cycles"; Farrah C117 "Dimond missed its filing deadline"; Farrah C118 "The Dimond filing was due Cycle 117"; Carmen C118 "Dimond's 'file legislation' date of C117 has passed" | The attach pass matches the tracker name in full, "Dimond Revitalization Initiative" (`cron-saturday-run.js:847-858`, `:916`). No article printed "Initiative" after it. A one-line mention in a roundup is the most any piece gave it |
| INIT-015:announced, Laurel | Tracker: proposed C115 by Terrence Mobley; $6M; environment domain; milestones C116 and C117: filing deadline missed, scope and outreach not evidenced; next action due C118. Ledger: FirstCycle 116, Articles 0 | Same seats as above from C116: the Carmen, Luis and Farrah slices (`farrah-del-rio.md:41`, `luis-navarro.md:66-68`), and the council D9 and Mayor decisions on it (`farrah-del-rio.md:73`, `:93`). Running story on all ten civic seats | Farrah C118 "The Laurel cleanup's scope and outreach were due this cycle"; Carmen C118 "Laurel's scope-and-filing step was due this cycle and was held". Lila's two Laurel pieces (C118) are about the health spike, which the Mayor kept separate from INIT-015 | Same name rule. "Laurel Neighborhood Patch and Clean-Up" was never printed |
| INIT-011:legislation-filed, Ivy Hill | Tracker: filed C113 (milestone note); the stage row opened on the ledger at C117 (a stage carries no start, D2); next action: committee referral and hearing, due C119. Ledger: FirstCycle 117, Articles 0 | Everything the other two got, plus an engine story seed that leads Carmen's and Luis's slices with four Ivy Hill residents (`Story_Seed_Deck` fc7d7393 C117, 355dd432 C118; `carmen-delaine.md:17`, `luis-navarro.md:12`). It sat at the top of the record and was still not picked | Ivy Hill pieces named the two other Ivy Hill initiatives: INIT-013 (Jax C117/C118, attached) and INIT-014 (Farrah C118, attached) | Never printed by name |

**What no seat is told:** that nobody has written about it. The slice line for INIT-012 has the same shape as the line for INIT-001, which has 13 articles. The running-story line says "— under way" for both (`cron-desk-run.js:1292-1307`). That line goes only into the write wake (`:3366`, `livedExperiencePacketV2.js:294-298`), which runs after the reporter has picked. Carmen's C118 pick wake (`civic_c118_carmen-delaine_packet-v2_angle.json` inputPacket) carries 254 known facts and no running stories.

**Who gets storylines today, and from where:**

| Builder | Seats | What it carries |
|---|---|---|
| `buildWorldSummary.js:1469-1477` → `desk_signal_c<N>.json` `storylines[desk]` | all ten civic-desk seats (C118: 17 lines each); culture, business and sports desks get none | every initiative stage is `desks: ['civic']` (`:969`, `:997`); a crisis is civic plus its domain desk (`:930`, `:941`, `CRISIS_DOMAIN_DESK :862-866`) |
| `buildCivicSlice.js:46-56` (Carmen Delaine) | civic | every Initiative_Tracker row in full, every office decision |
| `buildInvestigationsSlice.js:59-65` (Luis Navarro) | civic | every initiative's clock and milestones |
| `buildOpinionSlice.js:65-73` (Farrah Del Rio) | civic | every initiative in one line |
| `buildJaxRecordSlice.js:74` (Jax Caldera) | civic | the Civis readings from the desk_signal lanes, including stuck-initiative |
| `seedRecord.js:19-34` ROUTES, through `beatSliceKit.js:316-322` | 14 seats | engine story seeds; an initiative is seeded only once it has effects (C117–C118 Ivy Hill). An announced initiative appears only inside the D1 approval seed as "sitting (0, capped)" |
| `buildNeighborhoodSlice.js` (Maria Keen, the hood seat) | culture | the engine's texture paragraph per hood. No initiative and no storyline: C118 reads "Dimond: A quiet week — nothing much out of the ordinary" (`output/slices/c118/maria-keen.md:35`) |

**engine.20d (movement-only) does not drop a quiet storyline from a slice.** It cuts only the `initiative` lane entry in `desk_signal` lanes when the row did not move (`buildWorldSummary.js:1360-1372`, `initiativeMoves :1258`). C115 lost the Dimond and Ivy Hill `initiative` entries this way, and C118 lost Dimond's. But:
1. The Carmen, Luis and Farrah slices read Initiative_Tracker whole from `output/beats`, not the lanes. Their C118 state files hold 0 references to desk_signal.
2. The `vote`, ripple and stuck-initiative entries carried all three through C117–C118.
3. The registry is built from every tracker row (`:948-972`).

**The ledger counts mentions only.** Own-pick pieces carry the ref `'own pick, C<N>'` (`cron-desk-run.js:2470`), which `storylineTagFor` (`:1311-1318`) cannot resolve. C118 sidecars hold 28 attach tags and 0 assigned tags, and C117 holds 9 and 1. So `Articles` is the attach pass's printed-name count, and only that pass can clear a storyline from "0".

**Coverage at C119 (the next fire):** `buildStorylineRegistry` run as a pure function over the C118 beat-dump tracker plus the live ledger gives 15 entries, 14 of them open. Open with Articles 0 and on the ledger before C119: INIT-011:legislation-filed (since C117), INIT-012:announced (since C113), INIT-015:announced (since C116). Exactly the three.

**Not duplicated:**
- pipeline.131 (`output/research-build/2026-12-05-grok-scene/fix-map.md`) S10 reuses `initiativeRecordFacts` for the opinion and schools seats, and S4 fixes seedRecord routes. Neither touches storylines.
- S1 (employer card) is a second post-pass at the same lines, `beatSliceKit.js:316-322`. Whichever lands second rebases onto the first. They touch different fields (people and facts).
- pipeline.118 owns the seed post-pass. This plan adds a sibling and does not change it.

## Tasks

Each task: change · files · offline proof against C118 data · risk. Engine substrate is untouched (all `scripts/`). In session, the proofs are `node -e` over pure exports. `cron-saturday-run.js` and `cron-desk-run.js` cannot be required in session (spend-guard). Test-file cases are held for the test unlock.

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **The registry carries the ledger's coverage.** Change: in `buildStorylineRegistry` (`buildWorldSummary.js:890-1002`), every entry whose `StorylineId` has a ledger row gets `coverage: { onRecordSince: <ledger FirstCycle>, articles: <ledger Articles> }`. `ledgerById` is already built at `:893-897`, so this adds no read. No row means no key. `startCycle` and `age` stay as D2 left them. Files: `scripts/buildWorldSummary.js`; the registry test case is held. Proof: `node -e` over `buildStorylineRegistry({initiatives: output/beats/Initiative_Tracker.jsonl, ledgerRows: live Storyline_Ledger, cycle: 119})` gives INIT-011 {117, 0}, INIT-012 {113, 0}, INIT-015 {116, 0}, INIT-001 {109, 13}. Risk: other readers of the registry. `checkStorylineRegistry` (`cron-saturday-run.js:878-890`) checks id, name, status and hoods only. `mergeStorylineLedger` appends (`:815-830`) read `startCycle`, never `coverage`. `storylineLines` ignores the key. Read each at the line before landing | es | not started |
| 2 | **Pure: which uncovered storylines go to which seat.** Change: `uncoveredStorylineFacts(registry, cycle, seatSlug)` in `scripts/beatSliceKit.js`. An entry qualifies when it is `status` open, `coverage.articles === 0`, and `coverage.onRecordSince < cycle` (at least one Saturday close has passed with it on the ledger). Its `desks` must route to the seat through one constant, `STORYLINE_BEAT_SEATS` (Q5; recommended `{ civic: ['carmen-delaine'] }`). Each qualifying entry becomes one `{ text, src }` in the Q4 wording. The name and hoods go in `text`; the engine ID goes only in `src`. No age and no stage start is claimed. Proof: `node -e` over the Task 1 registry at cycle 119 gives exactly 3 lines for carmen-delaine and 0 for luis-navarro and maria-keen. Over the real `output/desk_signal_c118.json` (no `coverage` key) it gives 0 lines and no throw. Risk: the line shows only what the last Saturday close knew. A piece filed Monday leaves the line up until Saturday, so the wording names the close | es | not started |
| 3 | **The beat's slice carries the lines.** Change: a post-pass in `wire().build` right after `leadWithSeeds` (`beatSliceKit.js:316-322`) reads `output/desk_signal_c<N>.json`. It puts the Task 2 lines after the seed lines (index `slice.seeds.length`; C118 Carmen: 10 seeds, record from index 10) and before the record. It raises `prewrite.factCap` by the number of lines, as `seedRecord.js:79` does, refreshes `anchorFacts` and `evidence`, and stamps `slice.storylinesVersion`. `load()` (`:336-338`) rebuilds a cached copy that lacks the stamp. A missing or malformed signal logs to stderr and leaves the record as built; seeds fail the same way (`:321`). Files: `scripts/beatSliceKit.js`. Proof: `node -e` on `buildCivicSlice(118)` (builds without writing) passed through the exported post-pass with the Task 1 registry: facts go from 253 to 256, the Ivy Hill seed is still first, the three lines sit at index 10–12, and `buildNeighborhoodSlice(118)` is unchanged. Risk: the S1 post-pass at the same lines (pipeline.131); order the two calls and rebase. Seats without the route are unchanged | es | not started |
| 4 | **Live proof and the read.** After the commit, the next fire's `desk_signal_c<N>.json` carries `coverage` on registry entries. That week, `output/slices/c<N>/carmen-delaine.md` carries the lines and her W1 angle packet's known facts include them. Read at the Saturday close: Articles for each listed storyline, and what each seat chose (the W1 focus). A pick or a pass is the reporter's; nothing is forced, nothing is graded on it. The read is a ROLLOUT §2 row naming that fire, opened at the commit. Files: `docs/engine/ROLLOUT_PLAN.md` | es | not started |
| 5 | **Pointers.** Register this plan in `docs/index.md` and point the engine.270 row at it. Add a Changelog line to the parent plan. Land the suite cases for Tasks 1–3 when tests unlock. Files: `docs/index.md`, `docs/engine/ROLLOUT_PLAN.md`, `docs/plans/2026-09-28-storylines-keyed-to-engine-events.md`, the registry and kit tests | es | not started |

## Acceptance

1. The first fire after the commit: every registry entry with a ledger row carries `coverage`. The three C119 candidates read `articles: 0`. Proven by readback of `output/desk_signal_c<N>.json`.
2. That week, Carmen Delaine's slice lists each open storyline with no article, one line each, after the seeds. No other seat's slice changes unless Q5 adds it. Proven by `output/slices/c<N>/*.md` against the prior week.
3. The line reaches the pick wake: present in `civic_c<N>_carmen-delaine_packet-v2_angle.json` `inputPacket.known`.
4. Nothing is assigned. No assignment, ref or grade refers to the line, and the reporter's W1 may pass. Proven by the W1 focus and the sidecar's `intake.storylines`.
5. A storyline that gets an article leaves the list at the next fire after the Saturday close counts it. Proven by the §2 read.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Advisor read of the trace (in session, 2026-12-05) | es | this plan §What was found | read-only |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | The three were given every week and not picked; nothing filtered them | es · advisor | §What was found table; `output/slices/c11{4..8}` |
| A2 | engine.20d thins the desk_signal lanes only; the slices that carry initiatives read the tracker whole | es · advisor | `buildWorldSummary.js:1360-1372`; `buildCivicSlice.js:46-56`; C118 state files: 0 desk_signal refs (Carmen, Luis) |
| A3 | The seam is the registry: `buildWorldSummary` already holds the ledger at registry build. Slices read `output/`, and Storyline_Ledger is not in the beat dump | es · advisor | `buildWorldSummary.js:1473`; `output/beats` holds no Storyline_Ledger |
| A4 | Leave the running-story block alone. It reaches the write wake only, after the pick, and it tells the writer "Background only" | es · advisor | `cron-desk-run.js:3366`; `livedExperiencePacketV2.js:298`; C118 angle packet has no runningStories |
| A5 | No change to the attach matcher inside this row (Q2) | es · advisor | `cron-saturday-run.js:847-858` |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | A line in the pick wake's facts changes what a seat chooses | es | the §2 read after the first live week (Task 4); a pass is a valid result | `civic_c118_carmen-delaine_packet-v2_angle.json` (254 facts; the Ivy Hill seed led and was not picked) |
| P2 | Ledger `Articles` is mention-only since own-pick | es | C118 sidecars: 28 attach, 0 assigned (counted 2026-12-05); recount at the §2 read | `cron-desk-run.js:2470`; `output/cron-compare/staged/*.staged.json` |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Attach-name variant: also match the tracker name without a trailing "Initiative" | es · replica of the matcher over C113–C118 staged articles (not the real function; the real one cannot run in session) | catches Jax C117 + C118 → INIT-012 and takes Dimond off the list. "Laurel cleanup" is not derivable from the tracker name | held for builder (Q2); its own row if adopted |
| N2 | The hood seat (Maria Keen) carries the same line for its hood | advisor · `maria-keen.md:35` | the neighborhood's reporter learns that the city's project in her hood is quiet | held for builder (Q5 option B) |

## Open questions

All for the builder. Each has a recommended answer; the build takes the recommendation unless he rules otherwise.

- **Q1 — What counts as covered?** (a) Any article on the ledger (Articles > 0). Today 3 of 14 open storylines show. (b) A story *about* it (Advanced or Opened > 0). Only INIT-001 has one, so 13 of 14 would show. **Recommend (a).** It is the count the question was asked from, and (b) would fill Carmen's slice with lines. Blocks Task 2.
- **Q2 — Does a passing mention by a short name count?** Dimond was named in passing five times in C117–C118 roundups and the ledger counted none of them (the matcher needs the full name). **Recommend: no matcher change here.** The line is for "nothing filed on it", and a one-sentence roundup mention keeps it listed. N1 is the separate row if he wants mentions counted. Blocks nothing.
- **Q3 — How long uncovered before it shows?** **Recommend: after one Saturday close with the row on the ledger at 0** (`onRecordSince < cycle`). This is a structural rule with no number, so it needs no dial. If he wants N weeks, N goes on World_Config (his 2026-11-21 rule). Blocks Task 2.
- **Q4 — The words.** **Recommend:** "Dimond Revitalization Initiative (Dimond) — announced. The paper has filed no article on it since it came onto the storyline record at C113 (as of the C118 Saturday close)." `src`: `output/desk_signal_c119.json storylineRegistry INIT-012:announced · Storyline_Ledger`. This claims no stage age (D2) and no "since announced", because INIT-011's tracker says filed C113 while its row opened C117. Blocks Task 2.
- **Q5 — One slice or several?** (A) the seat whose beat the registry's `desks` names: civic → Carmen Delaine, whose slice is the city's initiative record; (B) A plus the hood seat Maria Keen (N2); (C) every civic seat (ten). **Recommend (A)**, which reads his "that’s beats slice" as one slice. Blocks Task 2.
- **Q6 — Does it count against the slice's size?** **Recommend no.** It is added on top and `factCap` rises by the count, as seeds do. Blocks Task 3.
- **Q7 — Crisis arcs?** **Recommend in scope under the same rule**, routed by `desks`. In v1 only the civic route has a seat. A crisis whose second desk is business or culture reaches that desk's seat only once he names one. No open crisis is uncovered today. Blocks nothing.

## Changelog

- 2026-12-16 (engine-sheet, S865) — Sat 12-12 close read (live Storyline_Ledger): INIT-011:legislation-filed, INIT-012:announced, INIT-015:announced all Articles 0 — both seats passed in C119 (the reporter's pick, not a fault). C120: `desk_signal_c120.json` registry carries `coverage` on all three (onRecordSince 117 / 113 / 116, articles 0); Carmen's C120 slice (12-15) carries the three lines 'as of the C119 Saturday close'; Maria Keen's C120 slice is written Fri 12-18 (her C119 one was 12-11). Next read Sat 2026-12-19.
- 2026-12-06 (engine-sheet, S815) — agy review `output/antigravity/2026-12-06-review-e270-g64-g59.md` Part A SHIP-WITH-FIXES, each read at the line. Folded: A1 a desk signal from another Cycle throws (the build logs and keeps the record); A2 the slice's id list comes from the entry, never parsed from src; A4 a slice with no prewrite gets one. Left: A3 — a slice built before its Cycle's signal exists rebuilds on each load until the signal is written, which is wanted (the lines arrive once the fire writes it). Re-proof: Carmen 253 -> 256 at index 10, Maria 56 -> 59, a C118 signal on a C119 slice throws.
- 2026-12-06 (engine-sheet, S815) — Tasks 1–3 built (`buildStorylineRegistry` coverage; `uncoveredStorylineFacts` / `withUncoveredStorylines` in `beatSliceKit.js`, `STORYLINE_BEAT_SEATS = { civic: [carmen-delaine, maria-keen] }` per the builder; Q4 wording, Q6 on top of the cap, Q7 crisis arcs by the same rule). Offline on C118 with the live ledger: registry 15 entries, 14 with coverage — INIT-011 {117,0}, INIT-012 {113,0}, INIT-015 {116,0}, INIT-001 {109,13}; 3 lines for Carmen and Maria, 0 for Luis; the real C118 signal (no coverage) gives 0, no throw; Carmen 253 -> 256 facts at index 10 after her 10 seeds, Maria 56 -> 59, first fact unchanged. `checkStorylineRegistry` and `storylineLines` read no `coverage`. Live: the C119 fire's world summary writes the registry. pipeline.131's S1 post-pass lands at the same lines — whichever lands second rebases.
- 2026-12-06 (engine-sheet, S815) — Builder rulings: covered = any article on the ledger; the slice says 'not yet covered' after one Saturday close ("Say it; any article counts"); seats: "Carmen + Maria Keen" (the civic ledger seat and the neighborhood seat). Remaining plan questions take the plan's recommendations unless he says otherwise.
- 2026-12-05 (engine-sheet, opus agent) — Created. Trace: INIT-011/012/015 were in the civic seats' slices every week and not picked. Ledger 0 = attach needs the full name. engine.20d not the cause. Tasks 1–5; Q1–Q7 to the builder.
