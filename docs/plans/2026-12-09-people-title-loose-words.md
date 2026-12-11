---
title: People-Title Loose Words Plan
created: 2026-12-09
updated: 2026-12-09
type: plan
tags: [engine, draft]
sources:
  - output/engine-sheet/2026-12-09-g-ec54-tech-title/findings.md (G-EC54 read-only investigation, §The other layer)
  - output/engine-sheet/2026-12-09-g-ec54-tech-title/candidates389.js → candidates389.json (C119 live, from trace.json)
  - phase05-citizens/generationalWealthEngine.js:861-897 (ROLE_SECTOR_HINTS_, roleSectorCategory_)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.389"
  - "[[2026-12-09-person-title-never-reads-business-words]] — engine.388, the business-list fall-through (same pricing chain, lands first)"
---

# People-Title Loose Words Plan

**Builder's words (2026-12-09):** asked "Open a separate job where you decide each title's field?" — "Yes, separate job (Recommended)". Then: "start the engine.389 plan, then we can hand them off to next session for a fresh take on it".

**Goal:** every citizen job title the people-title table places lands in the field the builder rules for it, so its pay band is that field's; the rules that place titles are precise words, not fragments that catch unrelated jobs.

**Rows:** engine.389 · **Owner:** engine-sheet

**Status: Task 1 done; Task 2 partly ruled (below) — the 14 "open" titles are still the builder's; the C120 hold is LIVE (PROD stage 108).**

## Builder rulings (2026-12-09, answers to the Task 1 questions, option labels verbatim)

| # | Question | Ruling | What it means |
|---|---|---|---|
| R1 | Sunday's 37 catch-up raises from the 12-08 stage edits (G-EC56) | "Hold until the title rulings" | World_Config `payFloorHold` lists the 37; D3/D4 skip them until this row's deploy sets it to `none`, then the floors price them under the ruled fields. LIVE stage 108 @243 (DEPLOY_HISTORY §PROD) |
| R2 | The 2041 jobs: Tech band (145–245k) or their own | "Their own 2041 range" | the seven titles in `titlesheet389.md` §The 2041 jobs price in the catalog's `2041-Specific` band (105–175k) |
| R3 | The 19 "word caught the wrong job" titles and the 10 entry titles | "Approve all as suggested" | each to the field `recs389.js` names (fix rows) / the field the settlement list names |
| R4 | A title moved to a lower band | "Keep current pay" | floors stay raise-only; nobody is lowered; only new pricing uses the new band |
| R5 | The 14 two-way titles (2026-12-09 morning) | "Approve all as suggested" | per `recs389.js` kind `open`: Upholstery Shop Owner → Small Business, Affordable Childcare Advocate → Small Business, Community College Student → Education, Job-Training Workshop Coordinator → Faith & Community, Firefighter-Paramedic → Government & Civic; the other nine keep their field |
| R6 | Hospital Orderly, Studio Assistant (entry titles engine.388 leaves unplaced) | "Keep: Healthcare, Creative & Arts" | already on `e389b` |

Every candidate title is ruled (R2, R3, R5, R6). The 39 "keep" titles and the nine R5 keeps keep their field.

## Where it stands (read 2026-12-09, C119; claims from the investigation, re-read at Task 1)

- `jobReferencePay_` (`generationalWealthEngine.js:979`) prices a title: catalog exact title → `roleFieldOf_` → `roleSectorCategory_` (`:890`) = `ROLE_SECTOR_HINTS_` (`:861-889`, 15 rules, first match wins) → (engine.388 removes the business-list tail) → SkillTags.
- The table places 313 ledger titles with a field. **84 of them carry a first SkillTag that names a different field** (`candidates389.json`): Tech & Innovation 27, Government & Civic 14, Food & Culture 8, Professional 7, Construction & Baylight 6, Faith & Community 6, Transit & Infrastructure 6, Creative & Arts 5, Small Business 3, Education 2. Many disagreements are legitimate (a Pupuseria Owner is Food & Culture whatever the tag); the screen finds candidates, it does not rule.
- **The tag screen misses rows whose tag was stamped by the same table** (the intake and role-change doors write `roleFieldOf_` into SkillTags before pricing, `processAdvancementIntake.js:952`, `godWorldEngine2.js:1753`). The investigation's employer-field screen found those: Fire Engineer (POP-01155, Fire Dept, Tech 195,900), BART Track Maintenance Technician (POP-01215, BART, Tech 214,800). Task 1 runs both screens.
- The tech rule (`:879`) reads `developer|programmer|software|engineer|technician|scientist|biolog|biotech|robotic|autonomous|drone|gene therapy|…|venture|capacity analyst`. Candidates it places, beyond the two above: Real Estate Developer ×2 (200,200 / 176,100), waterfront developer (Port), Climate Adaptation Engineer (EBMUD), Vertical Farm Systems Engineer, Sea Level Monitoring Technician ×3, Algae Biofuel Technician ×2, Biotech Lab Assistant (Healthcare employer), Gene Therapy Counselor, Climate Modeling / Sustainable Materials Scientist, Venture Partner ×2, Software engineer at a civic employer. The "2041-Specific" jobs (tag `2041-Specific`) are a field question in their own right.
- Other loose words named by the investigation: "legal" (Immigrant Legal Aid Worker → Professional; the workers are at a faith / community employer), "shop" (Job-Training Workshop Coordinator → Small Business), "anchor" (Managing Partner, Anchor Build → Creative & Arts), "community" (Community College Student → Faith & Community), the sports rule's "center" (Health Center Project Director → no field), and settlement titles (Construction Engineering Trainee → Tech, Biotech Lab Assistant → Tech, Records / Mailroom Clerk → Small Business).
- **Live pay at the next fire:** the floors that re-price working pay each fire (D3 `:816`, D4 `:1044`) only raise, and D2 fills only Income 0 (investigation; Task 1 confirms at the code). So a title moved to a lower band keeps its current pay; a title moved to a higher band can be raised at the next fire; every new pricing (hire, intake, mint, role change) uses the new band. Task 1 measures both.
- **Pensions:** set once, never re-priced. POP-00594 and POP-00310's catch-up pensions (C121) come from this table; the builder kept them (engine.369 ruling 17). This row lands after C121, so it does not move them.

## Not this row

| Item | Where |
|---|---|
| A person's title falling through to the business word list (Cathy Skeet) | engine.388 |
| D3 compares an unaliased catalog label to the business field | gap log G-EC55 |
| The business word list's own rules (`sectorCategory_` on Business_Ledger sectors: 0 of 292 misread) | — |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **The title sheet for the builder.** Re-read `ROLE_SECTOR_HINTS_` and both screens on the live state (tag disagreement + employer field; Generic_Citizens occupations and the settlement titles too). One row per distinct title: rows on the ledger, the word that placed it, field now, pay now (range), the field its own tags / employer suggest, the price under that field, and whether live pay would move at the next fire. Confirm the raise-only claim at D3/D4 and the intake tag stamp. Output in this folder's sources; the harness in `output/engine-sheet/2026-12-09-g-ec54-tech-title/harness.js` loads the full engine set (load `runCareerEngine.js` — a partial load misprices). | es | done 2026-12-09 — `titlesheet389.md` (79 titles, 110 people; 19 fix · 7 the 2041 class · 14 open · 39 keep; 10 entry titles) |
| 0 | **The C120 hold** (R1): `payFloorHold_` + the World_Config row; benched @305 (C120/C121), PROD stage 108 @243. | es | done 2026-12-09 |
| 2 | **Builder rulings, title by title** (sim judgment): the field for each candidate title, and the "2041-Specific" jobs as a class. | builder | R2–R4 ruled 12-09; the 14 open titles left |
| 3 | **The build:** precise words in `ROLE_SECTOR_HINTS_` (word boundaries, phrases, rule order) and/or catalog rows (a sheet write, the builder's band) — whichever the rulings need; every title not named keeps its field (before/after dump of all 313 + Generic_Citizens + settlement titles). Worktree branch. | es | built 2026-12-09 on branch `e389` for R2/R3; the 14 two-way titles added when ruled |
| 4 | Suites; re-predict live pay moves at the next fire; sandbox fire on a post-C121 live sync, readback = prediction, 0 Business_Ledger changes; agy on the diff. | es | not started |
| 5 | PROD after engine.388 (same chain; one unproven change at a time); **the same deploy sets World_Config `payFloorHold` to `none` — the word, never a blank cell (a blank throws inside the wealth phase and skips that Cycle's owner draw, money loop and property tax; agy hold review Q1)** (R1 release; Task 4's prediction includes the 37 priced under the ruled fields); DEPLOY_HISTORY entry and smoke note. | es | not started |

## Acceptance

1. Every title the builder ruled is placed in its ruled field; every other title's field is unchanged — before/after dump.
2. Live pay moves at the first fire = the Task 4 prediction exactly; no working citizen's pay is lowered by the change (floors raise only) unless the builder rules otherwise.
3. A new hire / intake / mint with a ruled title prices in its ruled band — harness on the deployed tree.

## Open questions

1. The field of each candidate title (Task 2 — asked with the Task 1 sheet, not before).
2. ~~The "2041-Specific" jobs~~ — R2.
3. ~~Lower current pay?~~ — R4.
4. ~~Does `2041-Specific` survive `roleFieldOf_`?~~ Yes (agy Q6, checked: alias key at `educationCareerEngine.js:985`, filter `:1010`), so R2 prices in the 2041 band. **Task 3 constraint (agy Q6, checked at the line):** two readers compare `roleFieldOf_`'s unaliased label to a business field — D3's in-sector test (`generationalWealthEngine.js` `jobField !== bizField`, G-EC55) and the hire / civic-mover re-role (`runCareerEngine.js:1973`, `:2046` `curField !== cat`). With R2, a 2041 titled citizen hired by a Tech firm would be re-roled to the Tech entry job and lose the title; the same compare already re-roles a catalog `Trades` worker hired by a construction firm today. Task 3 compares through `skillTagField_` at those sites (the G-EC55 fix, now inside this row because R2 cannot land without it) and its prediction counts the D3 floor moves that fix makes (raise-only).

## Changelog

- 2026-12-11 (engine-sheet, S830, overnight) — `e388b` (stage 114) merged into `e389b` (`373e0f189`), no conflict; the same 53 suites, the same two worktree-only reds. Next unchanged: Task 4 after C121.
- 2026-12-09 (engine-sheet, S828, night) — `e388b` (now carrying main at stage 112) merged into `e389b` (`cf4773e77`), no conflict; the same 51 suites, the same two worktree-only reds. Next unchanged: Task 4 after C121.
- 2026-12-09 (engine-sheet, S827, evening) — engine.380 (live stage 111) changed `runCareerEngine.js`, which this branch also edits: merge main into the branch before its bench; the bench bases on `output/engine-sheet/2026-12-09-e380-prod/stage112.sha256`.
- 2026-12-09 (engine-sheet, S824, overnight, later) — grok folds done on branch **`e389b`** (on `e388b`; supersedes `e389`): 3661cacf1 — anchored rules take the Retired / Former / Ex- prefix; the G-EC55 alias moved into `hireRoleInField_`. Dump e388b vs e389b: the same 27 ruled titles, 0 Generic, 0 businesses, 4 next-fire rows; T12 +1 (11 prefixed titles). The 'Owed next' items (1) and (2) below are done; (3) stands.
- 2026-12-09 (engine-sheet, S824, 12:5x) — R5 built on `e389b`: the five moves as phrases; dump e388b vs e389b: 32 ruled titles, 0 Generic, 0 businesses, 7 next-fire Income rows, all raises (POP-00328, 00457, 00728 new). Next: Task 4 after C121 (re-predict incl. the 37 released).
- 2026-12-09 (engine-sheet, S824, morning) — R5 and R6 ruled. Next: add R5's five moves as phrases (with the Retired / Former / Ex- prefix) on `e389b`, re-dump e388b vs e389b, then Task 4 after C121.
- 2026-12-09 (engine-sheet, S824, overnight) — grok on Task 3 **SHIP-WITH-FIXES**, checked: the `^…$` entry rules and `^owner,` / `^public safety$` / `^k-8` miss the "Retired " / "Former " / "Ex-" prefix the engine writes (`generationalEventsEngine.js:1467`, `updateCivicApprovalRatings.js:1552`), so "Retired Records Clerk" falls back to `clerk` → Small Business; the phrase rules (`\b…\b`) already match prefixed. Fold (owed): an optional `(?:(?:retired|former)\s+|ex-)?` prefix on every anchored rule, as the faith rule has; T12 adds prefixed strings. 2041 as a returned field: every reader aliases (grok Q5, checked) — holds.
- 2026-12-09 (engine-sheet, S824, overnight, later) — **Owed next (a clear may come first):** (1) grok's review of e388/e389 (`docs/archive/for-claude-review/2026-12-09-grok-review-e388-e389-diff.md` when written): verify each finding at the line, fold on the branch with tests; grok was probing whether the `^…$` entry-title rules miss a "Retired " prefix. (2) research-build merged engine.386 (PROD stage 109) to main or will: then a bare `git merge main` in /root/GodWorld-e388, a bare `git merge e388` in /root/GodWorld-e389 (no `cd … &&` prefix — G-EC48), rerun hoodIncome / careerStage / payFloorHold and the pay suites by name, rerun `dump389.js` main-vs-e389; the bench base is stage 109. (3) **Before the release deploy, show the builder Task 4's prediction:** setting `payFloorHold` to none raises all 37 at once under the ruled fields (Lillian Gebre about $30k → $127k), not only the three tech titles.
- 2026-12-09 (engine-sheet, S824, overnight) — agy on the hold diff (`output/antigravity/2026-12-09-review-e389-hold-diff.md`) SHIP-WITH-FIXES, checked: Q1 true — a missing / blank / malformed cell throws inside `processGenerationalWealth_` and skips the rest of the phase, property tax included; live cell verified, so no code change before C120; Task 5 writes `none` (never blank) and the C120 smoke reads the cell first. Q2/Q3 clean. Q4 true — the wiring was untested; `payFloorHold.test.js` gains the entry-point assert (15/15). Task 3 built on branch `e389` (3c7e4232a, on `e388`): the ruled titles as phrases first in `ROLE_SECTOR_HINTS_`, the G-EC55 compare at D3 and both re-role sites; before/after vs e388 on live C119 (`dump389.js`, `dump389-e388-vs-e389.out`): 27 ledger titles move, every one ruled (plus Studio Assistant ×2, null → Creative & Arts at the same pay), 0 Generic, 0 businesses, the twelve entry titles in their listed fields; next-fire Income differs on 4 rows. Hospital Orderly and Studio Assistant: entry titles engine.388 leaves unplaced, given their listed fields under R3's principle — for the builder to confirm. engine.388 alone leaves "Co-Founder, Gridiron Analytics" (a Generic_Citizens occupation) unplaced.
- 2026-12-09 (engine-sheet, S824) — agy review of G-EC56 and the sheet (`output/antigravity/2026-12-09-review-e389-titlesheet-gec56.md`), every claim checked: A HOLDS-WITH-CAVEATS — 37 is an upper bound (the bench showed it: one held citizen retired by the die at C120); POP-00239's 0 → 44,000 is undone by the owner's draw (Key_Personnel owner of Mayday Movers, books negative) — the harness's one miss explained. B HOLDS-WITH-CAVEATS — the code claims hold (a new mint prices before its tags are stamped, `processAdvancementIntake.js:1206` vs `:1320` — noted); the 2041 field breaks two unaliased readers (Open question 4, folded as a Task 3 constraint); two suggestion reasons corrected in `recs389.js` (Robert Corliss's pension is set at the C121 catch-up, not yet; DeShawn Avery's record says mid-career with a daycare profile, not a student).
- 2026-12-09 (engine-sheet, S824) — Builder rulings R1–R4 (table above). R1 built and LIVE the same night: `payFloorHold_` (branch `e389-hold` 834f9347c, merge 082ca6e60), live World_Config row 362 (37 POPIDs, read back), bench @305 C120/C121 PASS (36 of 37 unchanged, the 37th retired by the die; 14 of 15 predicted floor moves), PROD stage 108 @243 (`output/engine-sheet/2026-12-09-e389-hold/RESULTS.md`). agy: attacking G-EC56 and the sheet (brief 2026-12-09-es-brief-agy-e389-titlesheet-gec56); the hold diff not yet reviewed.
- 2026-12-09 (engine-sheet, S824) — Task 1 done: `titlesheet389.md` in the sources folder (`titlesheet389.js` → `.json`, `recs389.js` the suggestions, `sheet389.js` renders), from a fresh live read (`snap389/`, C119 + the 12-08 stage edits). Both screens run: tag 84 rows (the earlier 84, matched one for one), employer 49, together 79 titles on 110 people; the table places 233 titles on 302 rows (the "313" above was wrong). Code checks: D2 fills Income 0 only (`:665`), D3 (`:825`) and D4 (`:1048`) raise only; the intake and role-change doors stamp the table's field onto SkillTags before pricing (`processAdvancementIntake.js:952`, `godWorldEngine2.js:1753`). Harness proven against a real fire (`d4check.js`: 14 of its 15 floor moves on the cut3 bench's pre-C120 ledger match what that fire wrote). Found on the way: G-EC56 — the 12-08 stage edits put 60 people back under the floors; 37 are raised at C120 (+$1.10M), three of them titles on this sheet (`c120floors.json`). Next: Task 2, the builder's rulings.
- 2026-12-09 (engine-sheet) — Started on the builder's word: the investigation's reads, the candidate screen (`candidates389.js`, 84 tag disagreements, 27 in Tech), five tasks. Handed to the next session for a fresh take at Task 1.
