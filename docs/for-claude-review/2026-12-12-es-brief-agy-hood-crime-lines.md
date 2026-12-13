# agy brief — draft neighborhood-crime lines (engine-sheet, 2026-12-12, engine.403)

**Write ONE file only: `output/antigravity/2026-12-12-review-hood-crime-lines-draft.md`, committed alone. Edit no other file, run no sheet write, no cron, no code change.** These are drafts; every line is checked by engine-sheet and then approved or struck word for word before it is used anywhere.

Plan: `docs/plans/2026-12-11-housing-pressure-from-what-the-sim-tracks.md` (changelog 2026-12-12 22:19 and after). Code: `utilities/citizenDialMap.js` `PRESSURE_TEXT.hood`, emitted at `phase05-citizens/runNeighborhoodEngine.js` (the engine.176 tint).

## What the line is

When a neighborhood's crime index sits well above the city's (1.45 × the city median or more), a resident's ordinary neighborhood line for the week can be replaced by one of these. It lands on that one citizen's life record in this frame:

`Y3C16 — [Friction] <your line>`

The pool had three lines. Two were about rent and are out (the trigger is crime, never rent). One is left:

`noticed the corner had a different crowd after dark`

That one line would now repeat for every resident it reaches. Draft **10 more** in its register.

## Rules

- One resident, one ordinary week, in a neighborhood where crime is running higher than elsewhere in the city. The line is what that felt like from the sidewalk: something noticed, a small habit changed, a word passed between neighbors.
- **Nothing happened to this person.** No line says or implies the citizen was robbed, hurt, threatened, burgled, followed or a witness to a specific crime. The engine has not recorded any such event for them; the line must not invent one.
- **Mild.** Unease, not fear; not a neighborhood in collapse. This Oakland is prosperity-era and self-contained (read `CLAUDE.md` §What GodWorld is): a sixteen-year boom, no real-world Oakland people, politics, businesses, reputations or street names.
- **No rent, no housing, no moving away, no money.** Nothing about rents, leases, landlords, for-rent signs, neighbors leaving, prices or being pushed out.
- No police-procedure detail, no named offence statistics, no numbers, no engine words ("index", "crime rate", "pressure", "median", "trend", "dial").
- A clause: lower-case first word, past tense, no full stop, no "I", no "we", no name, no neighborhood name (the record already carries it).
- What was noticed and how it sat — nothing that sets what happens next.
- Variety: no two lines share an opening word or the same image; none reuses "corner", "crowd" or "after dark" from the line that stays.

## Format

One markdown table `| # | Text |`, ten rows. After it, one line on anything you found hard.
