# agy brief — ideas: mood lines for the city's night (research-build, 2026-12-09)

**Read-only on code. Do not edit any repo file. Write only `output/antigravity/2026-12-09-moodline-ideas.md`.** These are ideas for the builder to pick from — nothing is built from them until he rules.

## What a mood line is

Each Cycle the engine sets the night's mood (`S.nightlife.vibe`) in `phase07-evening-media/buildNightLife.js:223-249`. Next Cycle, citizens can draw a life line about last night from that mood (`phase05-citizens/generateCitizensEvents.js:2182-2189`). Today only two lines exist: "someone mentioned last night felt electric downtown" (lively / electric / celebratory) and "heard folks kept things low-key last night" (cozy / pub-crawl). The night also sets sports-fever, game-night, art-scene, festive-spooky, community-pride, active, quiet, weather-muted, tense, steady — no line for those. research-build drafted one line each (`docs/research/2026-12-08-grok-evening-media-phase7.md` §Ideas put to the builder); the builder found them **too safe** and asked you for ideas.

The builder on the evening (2026-12-09): "this is the area to be able to really have fun and connect the world like TV. movies, going out have on a world".

## Read first

- `buildNightLife.js:200-260` — what condition sets each mood (a holiday, First Friday, a sports band, chaos, weather, sentiment). A line must fit the night that set it.
- `generateCitizensEvents.js` the `previousEveningPool_` block around `:2100-2260` — the voice and shape of the existing last-night lines, and what the snapshot carries (`phase09-digest/finalizeCycleState.js` `snapshotEveningForCarryForward_`, `:400-460`): the night's spots with their hoods, restaurants, city events, TV titles, sightings, volume, vibe.
- `docs/research/2026-12-08-grok-evening-media-phase7.md` — how the night is built.

## What to write

For **every** mood the night sets (the 12 above plus the two that have lines), 4–6 candidate lines each:

- A citizen's own words about last night, past tense, one sentence, the shape of the existing lines ("…last night"). Varied — different people would say it differently: a regular, someone who stayed home, someone who got dragged out, someone annoyed by it.
- Specific and lived, not generic. Where a line would be better naming a real thing from that night (the hood, a spot on the night's list, the city event, the TV title), write it with a placeholder like `{hood}`, `{spot}`, `{event}`, `{show}` — and name the snapshot field that carries it. Only placeholders the snapshot actually has.
- **Rules:** nothing from real-world Oakland (no real venues, festivals, people, or reputations — this Oakland is prosperity-era and self-contained); no invented business, person or event name; no sports team, score or championship unless the mood is sports-fever / game-night, and even then no invented result or parade (the sim keeps invented sports atmosphere off — `phase02-world-state/applySportsSeason.js:43-47`); no mention of an engine, simulation, Civis Systems, dials, or the newsroom; nothing cruel or despairing (the city is prosperity-era).
- For each mood, mark the one you would pick first and why in one line.

Also: for tense / weather-muted / quiet, say whether a mood line adds anything beside the existing volume and safety lines (`generateCitizensEvents.js:2170-2205`), or should stay silent.

No code, no diffs. Ideas only.
