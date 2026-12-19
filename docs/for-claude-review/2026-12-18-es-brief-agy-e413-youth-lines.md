# agy brief — draft youth lines: the young teen's own days, and teen civic lines that name a real item (engine-sheet, 2026-12-18, engine.413 Leg 3)

**Write the tables to `output/antigravity/2026-12-18-youth-lines-draft.md`, in the format below. No other file edits, no commands, no commits.** These are drafts; the builder approves every line word for word before anything loads. Plan: `docs/plans/2026-12-17-events-fit-the-life.md` §"Leg 3".

## What it is

A city simulation set in a prosperity-era Oakland of its own. Children and teens draw one line a week in their own life record from the youth pools (`phase05-citizens/runYouthEngine.js` `YOUTH_TEXTURE_POOLS` — read the teen pool for voice). Lines are written without a subject, lower case, past tense, no full stop, "their" only:

> rewrote the essay at midnight and knew the second draft was the real one
> stayed out until the exact minute of curfew, not one minute past

The builder's aim (his words): "these are elements we are trying to make more deliberate and less vague color, so many decisions lay with what a real 10 year old life is but growing up in this sim."

## Pool A — coming of age, ages 13–15 (10 lines)

Since today the teen coming-of-age lines open by age (driving alone, the college list, the acceptance email, the senior portrait are 16+ / 17+; the first paycheck needs a job). A 13–15-year-old with no job has **no** coming-of-age line left. Draft the small firsts of that age — the first time doing something alone, being trusted with something, noticing they have changed, a parent or older kid treating them differently.

- True for any 13-, 14- or 15-year-old: no driving, no job or pay, no college, no graduation, no dating beyond a crush, nothing that needs a phone, a car, a pet, a sibling, a garage or a yard the record does not hold.
- Mark each line `13+`, `14+` or `15+` if it only fits from that age.

## Pool B — teen civic, the hood's own item (12 lines)

Today's teen civic lines ("spoke for two minutes at the council meeting…", "wrote a letter to the Tribune about the bus route…") land on any teen with nothing behind them. The new lines will be drawn only by a teen whose own neighborhood has a real item on the city's initiative list, and the line names it through the slot `$INITIATIVE`. Live names it will be filled with, for the fit: "West Oakland Stabilization Fund", "Temescal Community Health Center", "Fruitvale Transit Hub Phase II — Visioning", "Oakland Youth Apprenticeship Pipeline", "Commercial Stabilization for Grand Lake", "Laurel Neighborhood Patch and Clean-Up".

- 8 lines for an item that is on the list or under way (no vote this week): a teen hearing about it at home, reading the notice, arguing about it with friends, asking an adult what it will change on their block, writing to the paper about it.
- 4 lines for the week the council voted on it: watching or attending, the result landing at home. Do not state which way the vote went.
- Every line carries `$INITIATIVE` exactly once and must read true with each name above in the slot (some are funds, some are buildings, one is a clean-up).
- A teen's size of act: no speeches that move a room, no organizing a movement, no meeting the Mayor. The teen has no opinion the line asserts for the city — their own reaction only.

## Rules for both pools

- Lower case, no subject, past tense, no full stop — the shape of the examples.
- This Oakland is its own city: no real-world school, team, business, street, person or event; "the Tribune" and "the council" are fine.
- No engine words ("tier", "dial", "cycle", "ledger", "initiative tracker"), no numbers, no dollar sign.
- No "he" or "she" — "their" only.
- Variety: no two lines on the same beat, no repeated opening verb inside a pool.
- For each line add a dial sign in the pool's own vocabulary, one of: `drive:up|down`, `openness:up|down`, `composure:up|down`, `warmth:up|down`, `sociability:up|down`, `family:up`, `outabout:up` — the push the day itself would give.

## Format

One table per pool: `# | line | age (Pool A) or kind listed / vote (Pool B) | sign | one-clause note on what record it needs, if any`. After the tables, a short list of any rule you could not satisfy and why. No rewording of existing lines, no removal proposals.
