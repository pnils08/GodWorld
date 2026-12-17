# pipeline.136 — the engine audit, world summary and desk signal at C120

Sources: two read-only reader maps (2026-12-16; raw lists in this folder), hops spot-checked against the code.

## What each one is

| Output | Size C120 | Record (copied from tabs/ledger) | Judgment (words Civis/Claude code wrote) |
|---|---|---|---|
| `engine_audit_c120.json` (+ anomalies 38, briefs 95, engine_review md) | 404 KB | tab snapshots (Initiative_Tracker 14, Neighborhood_Map 22, Civic_Office_Ledger, Crime, Transit), 996 incomes, 1,082 citizen states | 9 patterns: stuck-initiative 6, math-imbalance 2, coverage-gap 1; each with severity, verdict (`effects-not-firing`), remedyPath, tribuneFraming |
| `world_summary_c120.md` | 83 KB | city state, hood table, Ripple_Ledger "What Moved", who lived it, sports feed rows, evening, world events, chaos cars, approvals | "Civis Systems Readings" section (from the audit); ripple lines already carry "X is stalled" for 4 initiatives |
| `desk_signal_c120.json` | 70 KB | per-desk pointers to the records | each audit pattern as a civic/business entry: `stuck-initiative (high) \| Initiative "Dimond…" in phase "announced" for 6 cycles` |

## Where the judgment words land (five chains)

1. **Reporters.** desk_signal entry → `newsroom-fanout.js:197-224` → `cron-desk-run.js:754` `ANGLE: <label>`. C120 civic angles handed out include "Oakland Youth Apprenticeship Pipeline in phase stalled", "Dimond … announced for 6 cycles", "Laurel: decay". `stink-scanner.js:46` sees "stuck"/"(high)" and forces a Jax assignment, whose slice asks "what explains the stall?" (`buildJaxSlice.js:330-366`).
2. **Council and mayor seats.** `cron-civic-run.js:623-686` turns patterns into "Civis Systems' readings flag this: … has sat in the same stage for N cycles" / "nobody in public life has spoken to it" (`:365-405`) in each office's pending-decisions packet → seat LLMs. The directive model gets the whole summary + HIGH patterns (`:1625`, `:1854`). City hall also needs both files to exist to run at all (`:5076`).
3. **Varek's journal.** `civisJournal.js:388`: "The findings below are your company's own audit of the city. Lead with the one that bothers you most…" C120 journal opens: "Laurel is the one that bothers me most … the program is a press release." It goes to his citizen page (Supermemory), Reflection_Intake (engine), Discord, the Jax slice, the gate, Mags's shelf.
4. **Rhea's gate and the writers' prompts.** `cron-rhea-gate.js:940` hands the whole summary to the gate as ground truth. `cron-desk-writer.js:1403` gives writers the first 40,000 chars (the readings section is past that cut; the "stalled" ripple lines are not).
5. **Supermemory world-data.** Step 5 uploads the whole summary (`runCycle.js:270`); `search_world` answers from it.

Not reached: the NotebookLM daily notebook (articles only since 12-16; the router still tags `ENGINE_HIGH_SEVERITY` from the summary text).

## Where it's plumbing, not words

- ~45 scripts take "what Cycle is it" from the newest summary file (`lib/getCurrentCycle.js`).
- City hall reads "did the engine fire" from the summary's existence and mtime (`cron-civic-run.js:5092`, `:5117`).
- Other scripts import functions out of the summary builder (`preflightInputCheck.js:44`, `buildWorldState.js:45`, `buildNeighborhoodTexture.js:48`, `cron-desk-run.js:1342`).
- Sports, evening, economy, transit and other slices read the record sections (sports feed rows, evening texture, chaos cars, What Moved).

## The "stalled" lines have two sources

- Audit judgment: `stuck-initiative` = a tracker phase unchanged N cycles.
- Record: the live Initiative_Tracker phase column itself says `stalled` for Fruitvale Hub Phase II, Youth Apprenticeship, Downtown Revitalization, Ivy Hill Community Revitalization; the engine's ripples and the summary copy that word.
