# agy brief — adversarial diff review: six switches on the Oakland week page (engine-sheet, 2026-12-13, infrastructure.19)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-13-review-wv-switches-diff.md`, committed alone. Edit no other file, run no sheet read or write, no cron, no build into the repo's `output/` or `world-view/`.**

## The diff

On main, `git -C /root/GodWorld diff de3f57798..235e696fe -- world-view scripts/worldViewCheck.js scripts/worldViewCheck.test.js scripts/worldViewSmoke.js` (1,221 lines added, 9 files; `world-view/life-tech.js` is new). What each is for: `world-view/README.md` sections "The slip on the wall", "Follow the money down the street", "A seat's week", "This week against last", "Who was seen" (read, not built), "The night, a fourth part of the day", "Hood variety".

Six switches, each an env var read in `build.js`, all off by default: `SLIPS`, `MONEY` (template blocks `/*NAME{*/ … /*}NAME*/`, `gate`), `SEATWEEK`, `CHANGED` (blocks `/*<NAME*/ … /*NAME>*/`, `blocks`), `NIGHTPART` (`/*N3{ … }N3*/` in template and `life-people.js`), `TECH` (`life-tech.js`, wraps `LIFE.look`). Claims: with every switch off the built page is byte-identical to the page built from `de3f57798` plus main's card-colour change, on the live C119 week and a bench C120 week; page check PASS with all six on, both weeks; `node --test scripts/worldViewCheck.test.js scripts/worldViewCardLead.test.js` 62/62.

## What to attack — each finding with file:line and the input that breaks it

1. **A switch that leaks when off.** Any code path, data field, string or marker a switch adds that still reaches the page (or the check's verdict) with the env var unset; any pair of block markers that can mis-nest or swallow a neighbour's block (three marker styles share `template.html`); a marker inside a string or the packed data.
2. **A check rule weaker than the build.** For each new rule (`slips`, `imoney`, `seatweek`, `changed`, `nightpart`, the `TECH` look rule): name a page that shows something the rows do not give and still passes; name a row the page should show, does not, and still passes. Does the rule recompute from the source rows, or re-read the build's own output?
3. **Something said that no row says.** `CHANGED`: a before/after line where one of the two rows is missing, stale (`prev/` not the cycle before), or the same fact the engine already wrote as a line this week. `MONEY`: "Left in its budget" on a program the treasury never funded, or with remaining above total. `SLIPS`: a settled slip, a person no row puts in that bar, a club's own room. `SEATWEEK`: a seat id or a holder not on the seat row. `NIGHTPART`: a person stood at a place or lit at home with no night line of their own saying so (one known case: a household walks with its member who is out — C119, one person).
4. **Something that moves when it should not.** With `NIGHTPART=1` or `TECH=1`, anything already on the page — lots, businesses, homes, people's morning / afternoon / evening spots, traffic — that falls somewhere else than with the switch off (a shared random stream, an array mutated in place). With `TECH=1`: a robot or new block on a crossing, a door, a person's standing spot, or a lot someone lives or trades in.
5. **The tests.** Does each failing case fail for the reason its comment gives? Name a case that is missing for each rule.
6. **Words.** List every string a switch newly puts on the page, and flag any that is an engine word (an id, a tag, a tier, "C120"), a raw sheet value where the page elsewhere uses plain words, or reads as a fact no row gives.

## Form

A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then one line: HOLD or PASS. A clean check says what you ran to know it is clean. No rewrites, no new features, no opinions on what the page should show.
