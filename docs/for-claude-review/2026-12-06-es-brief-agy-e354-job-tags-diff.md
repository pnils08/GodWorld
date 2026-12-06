---
title: agy brief — engine.354 job tags, candidate 378c0f239
created: 2026-12-06
type: brief
tags: [review, engine-sheet, engine]
---

# agy: adversarial review of one commit, read-only

**Commit:** `378c0f239` — `git show 378c0f239 -- phase01-config phase05-citizens`. Engine substrate, not on PROD. Design, rulings and the offline replay: `output/engine-sheet/2026-12-06-e354-job-keys/findings.md` (§Re-read, §Builder rulings on the re-put, §Build).

**Builder rulings (2026-12-06):** a working minor earns nothing like any minor; at 18 the settlement skips only a row that holds a real job, and one that does gets its pay; a tag is the catalog key else the job's own title, for every writer.

**Claims**
1. `roleTagFor_` is the only expression any engine writer uses for EconomicProfileKey on a non-sports row; a tagless row stays tagless on a field-change hire, a seat change and a named-citizen edit; `SPORTS_OVERRIDE` is never overwritten by these paths.
2. `settleAdulthood_`: a tagged row with a non-child title is skipped exactly as before (the nine born 2024 are 18 through C156 and must not be re-settled); a tagged row with a child title (blank / student / …schooler) takes the full draw; a tagged 18-year-old with a job, a BIZ- employer and Income 0 is paid `jobReferencePay_` at entry-level and nothing else on the row changes.
3. No other behaviour changes.

**Attack these**
- Load order / scope: `roleTagFor_`, `isChildRole_`, `CAREER_STAGES`, `jobReferencePay_`, `payProfileFromRow_` are Apps Script globals across files — any call site that runs where one is undefined (the `typeof` guards), including the Node suites under scripts/ and lib/ that vm-load one of these files alone and pin `catalogRoleKey_(x) || x` or a blank intake key. Name each suite and case that would now fail.
- Claim 2: every way a tagged, non-child, 18-year-old row can sit at Income 0 with a BIZ- employer other than "was a minor" — a layoff that keeps the employer? a hospital pay cut to 0 (`runCareerEngine.js:1488`)? custody? an owner whose draw runs later (`applyOwnerDraw_`)? — would the pay branch then overwrite something each Cycle; does it fight the tracked-employer floor or the money loop in the same fire (phase order of settleAdulthood_ vs calculateCitizenIncomes_ vs the minor zeroing at `generationalWealthEngine.js:639`); the Cycle a 17-year-old turns 18 (simYear flips at C157).
- `isChildRole_`: any real job title ending in "schooler"; a child whose title is something else (live minors' titles: student ×49, Grade Schooler ×2); a blank title on a tagged adult aged 18 (would now take the draw — is any such row live?).
- The intake existing-row door (`processAdvancementIntake.js` ~:1026-1040): it now writes the title as the key where it wrote blank — what reads `keyNow` / `keyChanged` after it (the re-price at "engine.338 (agy F5)"), and does a row leaving the GAME clock with a blank role get '' as before.
- `civicRetag_`: a successor who is a tagged private-sector citizen now carries the office title as tag — any reader of the tag's words (`generationalWealthEngine.js:1031`) or of a "Former …" tag.
- Anything that should have been changed and was not: other writers of RoleType that leave a tag behind.

**Output:** `output/antigravity/2026-12-06-review-e354-job-tags.md` — verdict (SHIP / SHIP-WITH-FIXES / HOLD), numbered findings each with file:line and a concrete failing input. Read-only: do not edit code.
