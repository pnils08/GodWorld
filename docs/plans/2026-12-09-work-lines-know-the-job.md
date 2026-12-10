---
title: Work Lines Know the Job Plan
created: 2026-12-09
updated: 2026-12-09
type: plan
tags: [engine, draft]
sources:
  - output/engine-sheet/2026-12-09-e380/findings.md (read-only investigation, C119; claims spot-checked at the line)
  - output/production_log_run_cycle_c119_gaps.md G-EC49
  - commit 4b4af7b11 (row filed with the builder's words)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.380"
  - "[[2026-12-08-retirement-is-a-whole-life-change]] — engine.369 Task 5 (what a retiree's week offers) is not this row"
---

# Work Lines Know the Job Plan

**Builder's words (2026-12-08):** "these shouldn't be vague as now we know where citizens work and when their jobs shift". The row's three points (name the employer; boss / coworker / shift / pay lines only for the employed; job-start lines only on a change) are the filer's reading of that sentence, not his words; the open questions below put each to him.

**Goal:** a life line about a citizen's job reads their job: the workplace by name where the engine knows it, work-life lines (boss, coworker, shift, paycheck) only where the citizen has the job the line assumes, and a line about starting a job only when a job starts.

**Rows:** engine.380 · **Owner:** engine-sheet

**Status: LIVE — code PROD stage 112 @247, live ECL rows written 2026-12-09 20:4x (Task 5). Read C120: the rule on live LifeHistory_Log.**

## Where it stands (C119; `output/engine-sheet/2026-12-09-e380/findings.md`)

- "Working" in the engine is a non-blank RoleType (`citizenContextBuilder.js:77-86`), not an employer of record. 365 titled non-Retired rows have no BIZ-* employer (blank 73 adults, UNTRACKED 70, SELF_EMPLOYED 222) against 631 with one; all draw boss / coworker / shift lines.
- The employer is named only by writers that already read Business_Ledger: the promotion die, promotion / layoff, hires (16 of 16 C119 promotion lines name it). The ECL line generator has no employer slot (`CONTENT_ENTITY_SLOTS`, `generateCitizensEvents.js:1532`); the employer rides only as a `place:<BIZ>` tag — the 34 C119 shift lines name the coworker, never the workplace.
- No ECL condition says "has an employer of record": the engine.350 `employer` term matches listed ids only (`loadEventContentLedger.js:91`); `employer!=NONE` lets both sentinels through.
- Job-start wording without a job change: `[Adulthood]` "first paycheck in hand" (written with "seeking work" too, `educationCareerEngine.js:1371-1372`), youth "first paycheck" / "first shift at the corner store" (`runYouthEngine.js:253,:263`), the ECL "took the job at the back of the fellowship hall" (a volunteer chore, `scripts/downLinesEclPool.js:259`; 10 at C119, 2 on blank employers).
- CareerState `employer=small|large|public` is a dice draw (`pickEmployerType_`, `runCareerEngine.js:1192`, `:1531`); the employer of record is in scope and already on the cell line as `|bizId=` (`:1662`), missing from the log row (`:1690`).
- No current copy of the live Event_Content_Ledger in the repo; the ECL counts are a 2026-11-16 floor.

## Not this row

| Item | Where |
|---|---|
| What a retiree's week offers (PostCareer lines, the old crew) | engine.369 Task 5 |
| Bond kinds and how a professional bond is seeded | engine.356 family (bond engine) — only the "not just a colleague" wording is asked here (Q3) |
| ECL line content beyond conditions and the one wording fix | the content tab's own authors |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **Live ECL read** (read-only pull of Event_Content_Ledger): every active row with work words — conditions, source, tags; the es-1124 shift rows' live Conditions; the `lifestate=working` down-lines. Count against C119 recipients by employer class. Output beside the findings. | es | done 2026-12-09 — `eclread.js` / `.json`, `eclshift.js` / `.out` |
| 2 | **Builder answers** to the open questions (sim judgment): who counts as employed for work-life lines; the 73 titled blank-employer adults; self-employed "colleague" bonds; the teen first paycheck; athletes on shift lines; the `[Adulthood]` line. | builder | done 2026-12-09 — R1–R8 |
| 3 | **Engine, no sim judgment:** (a) an `employerclass` ECL field — `biz` / `self` / `untracked` / `none` from EmployerBizId (Status read separately) — in `CONTENT_LEDGER_DSL_FIELDS` + the scope (`generateCitizensEvents.js:4107-4195`), so a row can carry whichever answer Q1 lands (it does not decide who counts as employed); (b) an `EMPLOYER` entity slot fed from EmployerBizId and a Business_Ledger id→name map (open businesses; blank / sentinel compose-nulls, dropping the row, `:1667`); (c) — moved to Task 4: CareerState `employer=` from the record changes what a citizen's log row says; it goes with the builder's answer to Q8. Suites; nothing draws differently until rows use (a)/(b). Worktree branch. | es | (a)(b) built 2026-12-09 on branch `e380` (worktree /root/GodWorld-e380); bench and PROD with Tasks 4–6 |
| 4 | **Gates per Task 2:** `previousEveningPool_` coworkers (`:2174`), `occupationPoolFor_` (`:3810`), career texture workplace / colleague / shift strings (`runCareerEngine.js:~1415-1700`), conduct coworker lines (`runConductEngine.js:125-135`), game-night "at work" (`applyGameNightMoments.js:169`), youth first-job lines (`runYouthEngine.js:253,:263`), the `[Adulthood]` line (`educationCareerEngine.js:1371`), the bond wording (`bondEngine.js:2422`). Before/after on live data: who loses which line. | es | built 2026-12-09 on `e380` (9167b2bcc, ea2242514, 32527240e, c9a5f014f; main + engine.387 merged 9cfa4358a): `utilities/workLines.js` + career texture and CareerState log (R8), conduct's four pools, youth (R4), [Adulthood] (R6), fan week line (R9), evening noCoworkers and by-title flavours, ECL `clock` term (R5). One roll everywhere. bondEngine untouched (R3). Before `before-c119.out`; after `after-c119.out` — code alone at C119: 3 lines change (2 overheard-coworkers to self-employed, 1 first paycheck to a jobless teen); 2 ECL boss/coworker lines to self-employed change at Task 5 |
| 5 | **Live ECL rows** (a sheet write — the builder's go; after the PROD push, since the PROD loader rejects a row with an unknown term). Set from `eclwork.out` (24 live rows with work-life text): es-1124 shift rows (blank) → `lifestate=working; employerclass=untracked\|none; clock!=game` + a `$EMPLOYER` twin each `…; employerclass=biz; clock!=game` (R1, R5, R10); `down.warmth / openness / integrity(boss) / outabout` coworker rows, `hood.san-antonio` ×2, `hood.eastlake`, `work.barista` → append `employerclass!=self` (R1); `occupation.transit` ×2, `econ.tight` paycheck, `lifeEvent.home.up` coworker tip → append `lifestate=working; employerclass!=self` (R1); the fellowship-hall row reworded (R7). Unchanged: `lifeEvent.promotion.*` (employer book, ledger employees only), `retirement.depth` old coworker and the retiree's volunteer shift (not current work), `civicRole.business.down` (about another). Dry-run, apply, read back. | es + builder | done 2026-12-09 on the builder's go ("Go as drafted"): `output/engine-sheet/2026-12-09-e380-prod/livewrite.js` — preflight through the PROD loader (skipped 1 → 1, +2 lines), 15/15 edits and 2/2 twins read back; rollback receipt `live-write-receipt.json` |
| 6 | Sandbox fire on a live sync: readback = the Task 4 prediction; 0 Engine_Errors; agy / grok on the diff. PROD; DEPLOY_HISTORY and smoke note. Design (advisor 2026-12-09): three fires from one synced state — stage 110 as is; candidate code only; candidate + the full Task 5 set planted on the bench ECL (the live write's dry run: loader rejected count unchanged, athletes and self-employed draw 0 shift lines, each `$EMPLOYER` twin names the ledger employer). Acceptance is rule-based — every work line at the fire fits its recipient, 0 violations — with non-zero kept-side counts (biz, untracked, the 73) so a gate that kills everything cannot pass; `predictions.md` first. Plant bench-only (NON-CANON) an 18-year-old with no [Adulthood] line, a jobless 17-year-old, self-employed and retired rows. Add Node run tests for conduct and the fan line with real EmployerBizId / RoleType columns. Kit: adapt `output/research-build/2026-12-09-e387-bench/` — allow exactly one new file (`utilities/workLines.js`) in the file-list check, confirm it in the pull-back and `.claspignore`, grep every new top-level name across the pushed dirs (one shared Apps Script scope), confirm `runtimeVersion` V8 (the shift regex has a lookbehind), PROD = main in the 8 files; readback age from the bench's sim year, not 2041. | es | bench PASS 2026-12-09 (`output/engine-sheet/2026-12-09-e380-bench/RESULTS.md`): cand 0 code violations, plant 0, GAME shift 0, 28/28 twins named right; PROD stage 111 @246 18:37, merged `50bca5ede`, 56 suites green on main. The fan line and [Adulthood] had no bench row (no fan week; nobody turned 18) — they rest on the run tests |

## Acceptance

1. No boss / coworker / shift / paycheck line lands on a citizen outside the employed set the builder rules — C-fire readback of LifeHistory_Log against the ledger.
2. A work line drawn from a row that carries `$EMPLOYER` names the citizen's employer of record, and is never drawn for a blank or sentinel employer — readback.
3. No job-start wording lands without a job change in that Cycle (hire, field change, mint, settlement with an employer) — readback.
4. CareerState log rows carry the employer of record — readback.

## Open questions

1. A citizen with a job title and no BIZ-* employer of record (blank 73, UNTRACKED 70, SELF_EMPLOYED 222): no boss / coworker / shift lines, or lines about their own work without a named workplace? Does UNTRACKED (a job at an off-ledger business) count as employed?
2. The 73 adults with a title and a blank employer: unemployed (the hire matcher reads them so), or a leftover title?
3. "Became a real friend, not just a colleague" between self-employed citizens (18 of 28 at C119): keep, or a colleague needs a shared employer?
4. A 17-year-old student's "first paycheck": a first job with none on the ledger, or only once a job exists?
5. Athletes drawing the es-1124 shift lines ("stayed late to finish the count", 6 GAME-clock recipients at C119): aim them at the working trades only?
6. The `[Adulthood]` line: name the employer once set, and drop "first paycheck in hand" when "seeking work" follows?
7. The fellowship-hall row: reword the volunteer chore ("took the job at the back…") so it does not read as employment?
8. The CareerState log line says `employer=small|large|public` (a dice draw, not the citizen's employer): write the employer of record there instead (your "name the employer" reading), or drop the field from the log line?

## Builder rulings (2026-12-09 morning, option labels verbatim)

| # | Question | Ruling | Means |
|---|---|---|---|
| R1 | Who draws boss / coworker / shift / paycheck lines (Q1) | "Ledger + off-ledger jobs" | `employerclass` biz or untracked; self-employed get own-work lines without a boss or coworkers |
| R2 | The 73 titled adults with a blank employer (Q2) | "Working, workplace unknown" — then, asked how hiring treats them: superseded by **engine.390** ("Open engine.390, plan first"): the 12 with a layoff on record become Unemployed, the 61 never placed take the off-ledger marker (the 12 was a false count — engine.390 U9: the 69 arrivals become Unemployed, 4 ex-players untouched) | work lines follow R1 once engine.390 sorts the 73 |
| R3 | "Not just a colleague" between self-employed (Q3) | "Keep as is" | no change |
| R4 | Teen first-job lines (Q4) | "Only with a job" | youth "first paycheck" / "first shift" gate on an employer of record |
| R5 | Athletes on the es-1124 shift lines (Q5) | "Working trades only" | the two coworker shift rows exclude the sports layer |
| R6 | The `[Adulthood]` line (Q6) | "Name employer; fix wording" | name the employer when placed; no "first paycheck in hand" with "seeking work" |
| R7 | The fellowship-hall row (Q7) | "Reword as volunteering" | one live ECL row edit (Task 5), e.g. "took the spot at the back of the fellowship hall…" |
| R8 | CareerState log `employer=` (Q8) | "The real employer" | the employer of record on the log line |
| R9 | Lines that take a workplace for granted without a boss or coworker — an expense report, a reimbursement form, office supplies, a sick day, an employer's accounts, "at work" (2026-12-09 afternoon) | "Anyone who works (Recommended)" | ledger, off-ledger, self-employed, the titled blank-employer adult (`worksAtAll_`); retirees, no-job and minors lose them |
| R10 | Which live lines name the workplace (2026-12-09 afternoon) | "The two shift lines (Recommended)" | Task 5: a `$EMPLOYER` twin of "stayed late to finish the count" and "took a break … out back" for `employerclass=biz`; the unnamed rows move to `employerclass=untracked\|none` so no one draws them more often |
| R11 | A "Former …" / "Retired …" title with Status Active (2026-12-09 evening; live: Silecki, Necklar, Storip — "Former MUBA player, Hall of Famer", blank employer — and Kim Peru, "Retired", self-employed) | "Yes, keep them as is" | Status Active / blank is trusted over the title; the title is read only while Status is a hospital or custody state (`retiredLife_`, `d7d82f861`) |
| R2a | Until engine.390 ships, the 73 (2026-12-09 afternoon) | "Leave them as is (Recommended)" — asked: until the unemployed job lands, do the 73 keep boss, coworker and shift lines? | Task 4's gates treat a titled blank-employer adult as working (class `none` with a title passes); Task 4's before/after shows 0 line changes for the 73 |

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Work-line read (C119) | es (Sonnet agent) | `output/engine-sheet/2026-12-09-e380/findings.md` | read-only; five claims spot-checked true |
| Task 3 diff | agy | `output/antigravity/2026-12-09-review-e380-task3-diff.md` | SHIP-WITH-FIXES — 4 findings, all folded |
| Task 4 diff | agy | `output/antigravity/2026-12-09-review-e380-task4-diff.md` | HOLD — 6 findings, each true at the line, folded `0077bde70` (harnesses; [Adulthood] name from the hire's own read; retiree in care by title; whitespace clock; the hood's night shift / an employer's accounts; two run tests). F6 for career / conduct / game-night stays source-checked + pure-function tests. |
| Task 4 fold | agy | `output/antigravity/2026-12-09-rereview-e380-task4-fold.md` | SHIP-WITH-FIXES — 4 new points, each true, folded `2e7c91e3b` (an Ex- working title is not retired; a personal night shift is a work line; ClockMode read once, trimmed and upper-cased; one harness). After-prediction unchanged (`after-c119.out`). Review closed: nothing left for the builder |

## Changelog

- 2026-12-09 (engine-sheet, S827, night) — Task 5 written live on the builder's go ("Go as drafted"), the exact set the bench proved; read back 15/15 + 2/2. Row to live-observing; the C120 read runs `check.js`'s rule on live (0 violations from code and the 17 rows; shift lines named and never GAME; CareerState names the employer).
- 2026-12-09 (engine-sheet, S827, evening, later) — R5 completed: the es-1124 rows are `shared:both`, so the coworker named gets the line too and `clock!=game` on the row could not keep athletes off it (live C118 example). The coworker pick skips a GAME-clock row on an `act:shift` line (`d54298608`); test runs the generator's own code (fails on 111). Bench @323 PASS (no athlete pairing that fire; no regression). PROD stage 112 @247, merged `42fad4567`.
- 2026-12-09 (engine-sheet, S827, evening) — Task 6 bench PASS, three arms (`RESULTS.md`); per-writer counts base vs cand show drift, no collapse. PROD stage 111 @246; merged to main. Task 5 next: the builder sees the 15 edits and the three new wordings (the two `$EMPLOYER` twins, the fellowship-hall row) before the live write. Noted for him: every C120 shift-line recipient held a ledger employer, so the unnamed rows drew 0 — in practice the named twin is the shift line.
- 2026-12-09 (engine-sheet, S827, evening) — R11 ruled and built (`d7d82f861`). The stream claim corrected: every pool is cut before its one roll, so the draw count at the pick is unchanged, but in the generator a different pick can spend a different number of later draws (template slots, venue / institution fills, `:4826-4845`), so citizens after an unfit one can draw differently — the commits' and agy brief's "only the citizens a line does not fit draw differently" is too strong; the bench acceptance is rule-based. engine.390 Task 1 done (its plan). Bench designed (Task 6), not started.
- 2026-12-09 (engine-sheet, S827, afternoon) — R9 and R10 ruled. Task 4 built on `e380` after engine.387 landed on main (stage 110 @245; merged, one conflict in the entity-slot list resolved by keeping both). `employerNameOf_` stays local to the generator (bound at every compose; 38 harnesses load the file alone); `employerClassOf_` moved to the utility. No content-ledger field told an athlete apart, so R5 adds a `clock` term. Live ECL scan (`eclwork.js` / `.out`): 24 active rows read as work-life text — a code-side text gate on the ECL was rejected because it would cut the retiree's old-coworker call and volunteer shift; those rows get per-row conditions (Task 5). Suites green except `employerSuccess` 86/2 (a worktree quirk: the wake-perception lib requires the main checkout's lib by absolute path, so the test's stub misses; 88/0 on main, lib unchanged). agy on the diff: `docs/archive/for-claude-review/2026-12-09-es-brief-agy-e380-task4-diff.md`.
- 2026-12-09 (engine-sheet, S827, afternoon) — R2a ruled (the 73 keep their lines until engine.390). Order fixed, no sim judgment: the PROD loader rejects a row whose Conditions carry a term it does not know (`loadEventContentLedger.js:33`, skip + count), so a live `employerclass` write before the code is on PROD would drop that row from C120's pool. Task 6's bench proves on bench-only planted rows; the PROD push comes first, the Task 5 live write after it. Task 4 site list reconciled to R1–R8: `bondEngine` out (R3), R5 and R7 are Task 5 sheet edits, R6 wording and R8 log employer are in. engine.387 (`e387-night`) rewrites `previousEveningPool_` and the slot binding and goes to PROD first — the `generateCitizensEvents.js` hunks are cut last, against its version.
- 2026-12-09 (engine-sheet, S824, morning) — Builder rulings R1–R8 (table). Q2 opened engine.390 (Unemployed as a status). The external review (one, after Task 2 per the advisor) goes on the Task 4 build.
- 2026-12-09 (engine-sheet, S824, 11:0x) — Overlap (research-build's word): engine.387 (branch `e387-night`) edits the same ECL code — `generateCitizensEvents.js` (slot binding, `previousEveningPool_`) and `loadEventContentLedger.js` (night condition terms). Whichever lands on main second rebases and re-benches; engine.387 holds SANDBOX 1004 now.
- 2026-12-09 (engine-sheet, S824, overnight, later) — agy on the Task 3 diff SHIP-WITH-FIXES, checked and folded (1e71ac064): $EMPLOYER names from the cached Business_Ledger by BIZ_ID (a duplicate name no longer drops one; 0 live duplicates), ids upper-cased, no EmployerBizId column = blank class failing every term. Its Task 1 gap checked: 0 live rows carry employerclass, an EMPLOYER fragment or $EMPLOYER (`eclslot.js`). Noted: `employerclass!=self` is true for a blank employer (the class is `none`, never blank) — the enum's meaning, as `lifestate` has.
- 2026-12-09 (engine-sheet, S824, overnight, later) — Task 3 (a)(b) on branch `e380`: `employerclass` term (biz / self / untracked / none) and the `$EMPLOYER` slot (Business_Ledger name of the employer of record; a row carrying it is offered only to a citizen with a named employer). No live row uses either, so no draw changes; employerCondition +7.
- 2026-12-09 (engine-sheet, S824, overnight) — Task 1, live Event_Content_Ledger (1,290 rows, read-only): 111 active rows use work words — 0 carry an `employer` term, 5 `occupation=`, 12 `lifestate=working` only, 94 neither; most of the 94 are pools their own engines draw (lifeEvent.promotion 72 via the employer book, civicRole 7). The two es-1124 coworker rows (`with.person`, `source:occupation … with:coworker,shared:both`: "stayed late to finish the count", "took a break … out back") are live with **blank Conditions**. 98 `act:shift` / coworker rows in all, most `work.<title>` gated by `occupation=`.
- 2026-12-09 (engine-sheet, S824, overnight, later) — Advisor: Task 3(a) exposes the employer class instead of defining `employed` (that is Q1); 3(c) moved under the builder's answer (new Q8). The one external review waits until after Task 2 — Tasks 4–5 are shaped by the answers.
- 2026-12-09 (engine-sheet, S824, overnight) — Plan started from the read-only investigation (findings.md): 17 writers of work-flavored lines mapped with their gates; seven questions for the builder; Tasks 1 and 3 need no ruling.
