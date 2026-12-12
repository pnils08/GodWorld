# agy brief — draft move lines for the line library (engine-sheet, 2026-12-12, engine.403 Task 13)

**Write ONE file only: `output/antigravity/2026-12-12-review-move-lines-draft.md`, committed alone. Edit no other file, run no sheet write, no cron, no code change.** (grok is not available today; this drafting job comes to you. engine-sheet checks each line against the rules below before it is shown.) These are drafts; every line is approved word for word before anything loads.

Plan: `docs/plans/2026-12-11-housing-pressure-from-what-the-sim-tracks.md` §Move lines from the line library. Until now a household that moved got one of four coded phrases ("moving up from Temescal", "leaving Rockridge for a better fit"…). They are coming out. A move's words will be drawn from Event_Content_Ledger by what the move was.

## Where a line lands

On the mover's own life record and on the newsroom's deck, after the fact, in this frame:

`moved from Temescal to Piedmont Ave — <your line>`

Each member of a household gets the same line on their own record, so a line must read true for one person or for a family, with no "I", no "we", no name. A clause, lower-case first word, no full stop. `{from}` and `{to}` may be used and are filled with the two neighborhood names; a line need not use them.

## What to draft — six pools

Up = the neighborhood moved to has a higher typical income than the one left. Down = lower. **Every line makes the direction plain** — a reader must know from the line alone whether this was a step up or a step down.

| Pool key | Lines | What happened |
|---|---|---|
| `lifeEvent.move.up` | 8 | Moved up. Direction only: no reason, and nothing about whether it was wanted — this pool also serves moves the household did not pick for itself |
| `lifeEvent.move.down` | 8 | Moved to a lower-priced neighborhood. Direction only: no reason, no "by choice", no regret — same note as above |
| `lifeEvent.move.up.rent` | 6 | Moved up because the household's income had outgrown the old place: the rent in `{to}` sits right against what they earn now |
| `lifeEvent.move.up.growth` | 6 | Moved up to a neighborhood on a good run — busy shops, events that draw people, a good mood on the street, calmer than where they were |
| `lifeEvent.move.up.level` | 6 | Moved up to a neighborhood where households earn about what this one earns |
| `lifeEvent.move.down.rent` | 6 | Moved to a lower-priced neighborhood because the rent there sits better against what the household earns — its own choice of fit |

## Rules

- This Oakland is prosperity-era and self-contained (read `CLAUDE.md` §What GodWorld is). The city has been in a boom for sixteen years. No real-world Oakland people, politics, businesses or reputations; no real street names.
- **Never hardship:** nothing about being pushed out, priced out, displaced, squeezed, forced, evicted, struggling or falling behind — in the down pools as much as the up pools. In the four pools that carry a reason, the move is the household positioning itself; a step down there is a choice that suited them. The two plain pools say the direction and stop.
- **Rents do not rise in this world.** No line says or implies a rent went up, a landlord raised anything, or a lease got dearer. A household's rent changes only when it moves.
- No engine words: no "score", "fit score", "pressure", "demand", "tier", "median", "index", "trajectory", "dial", and no numbers.
- What happened and how it sat with them — nothing that sets what happens next.
- Variety: no two lines in a pool share an opening word or the same image.

## Format

One section per pool, the pool key as the heading (`### lifeEvent.move.up.rent`), a markdown table `| # | Text |`. At the end, one line per pool you found hard and why.
