# grok brief — adversarial review of research-build's reading of your two reviews (2026-12-09)

**READ-ONLY. Do not edit, create, stage or commit any file except the one output file below. Do not run any cron, wake, clasp or sheet-writing script. Write to `docs/for-claude-review/2026-12-09-grok-adversarial-economy-evening.md`, then stop.**

You wrote two research notes on 2026-12-08. research-build read both whole, checked them at the line, put four questions to the builder, and filed work from his answers. Your job now is to attack that reading: where did research-build get your note wrong, check a claim badly, or file work that will not do what the builder asked?

## What to read

1. `docs/research/2026-12-08-grok-city-economy.md` — your note; its last changelog line is research-build's check and the builder's two rulings.
2. `docs/research/2026-12-08-grok-evening-media-phase7.md` — your note; same.
3. `docs/engine/ROLLOUT_PLAN.md` rows **engine.386** (business tax cuts firm revenue) and **engine.387** (the night tells the week).
4. `docs/plans/2026-12-06-reporters-get-what-the-sheets-hold.md` Task 9 (Cut 9) and its changelog line of 2026-12-09; the code: `git -C /root/gw-p131-cut9 show e43823d0a` (branch p131-cut9-hood-tax).

## The builder's words (verbatim)

- Neighborhood tax line: **"Yes, neighborhood desk"**.
- Business levy: **"Cut firm revenue"**, then: "groks idea on the business revenue is clever cause it does hit the owners pocket ultimately and it can cause a business to shrink".
- Evening: all four seams — **Same house, Game line names it, UNDOCKED on TV, Quiet holidays** — and: "this is the area to be able to really have fun and connect the world like TV. movies, going out have on a world".
- Quiet-holiday event names and new mood sentences: he wants ideas presented to him; research-build is drafting those separately — do not write them.

## Attack these

1. **The §6 margin count.** research-build measured profit as `Annual_Revenue − Employee_Count × Avg_Salary` on the C119 dump and found 0 of 282 profitable firms pushed to zero by a 1% revenue cut. Is that the engine's own profit (`generationalWealthEngine.js` owner's draw)? What does the count miss — growth compounding off a lower revenue base next cycle, `applyBusinessDynamics_` reading revenue, the owner's draw the same cycle, firms whose owners are heritage vs off-heritage? Name every reader of `Annual_Revenue` a debit would move.
2. **engine.386 as filed.** research-build told the builder a one-time levy cut to revenue lowers the firm's sales every year after, not once. Is that true in this engine (does revenue drift back, is it re-derived)? Where should the debit sit so it is one write path, and does writing revenue from `collectPropertyTax_` break the "only writer of revenue is applyBusinessDynamics_" rule? The first tax day is C120 (Sun 12-13); the row says plan after the C120 read, so C120 books the levy city-side only. Is anything lost by that order?
3. **Cut 9.** Does the neighborhood desk now get exactly each paying hood's line, never the city line? Anything your §5 asked for that Cut 9 does not do?
4. **engine.387 scope.** research-build checked your 7 defects and found #8 (stale Math.random header) not real — `buildCityEvents.js:11` already says the fallback was removed. Agree or show the line. Is the texture-trigger leak (`textureTriggers.js:60, :272-279` reading `S.sportsSeason` with no `sportsAtmosphereEnabled` check) correctly called a fix under an existing ruling? Anything in your seven seams the filed row drops?
5. Anything research-build stated as checked that is wrong. Quote its line and show the code or data.

Each finding: file:line, the breaking input or data row, and whether it changes what a citizen lives or only what a doc says. Verdict per item: AGREE / WRONG / PARTLY. No restating the builder's words back; no plan-writing.
