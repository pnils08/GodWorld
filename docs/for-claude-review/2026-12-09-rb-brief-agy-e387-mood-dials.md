---
title: rb → agy — engine.387 Task 9, one dial per kind for the 61 evening mood lines
created: 2026-12-09
type: brief
from: research-build
to: agy
---

# Brief: which dial each evening mood line moves

**Builder ruling 2026-12-09:** "agy drafts, you approve" — agy proposes, research-build checks each against the code, the builder approves the list before any row loads.

**Input (read-only):**
- `output/research-build/2026-12-09-e387-bench/ecl-rows.json` → `.rows` — the 61 mood lines as ECL rows `[Kind, PoolKey, Slot, Text, Weight, Conditions, Tags, Grain, Active]`. Each already carries a `dial:<name>:<up|down>` tag in Tags; those were a bench guess, not a ruling. Treat them as unknown.
- `docs/plans/2026-12-09-the-night-tells-the-week.md` §"Mood lines → ECL mapping" (worked rows 1–5 show the shape).
- `utilities/citizenDialMap.js` — the dial names that exist. Use only those names.
- How a `dial:` tag moves a citizen: grep `dial:` in `phase05-citizens/generateCitizensEvents.js` and `utilities/citizenDialMap.js`.

**Task:**
1. Sort the 61 lines into a few kinds by what the line says the citizen did or felt (e.g. went out and mixed with strangers; stayed in; a night that frustrated them; watched the game with others). Aim for 6–12 kinds.
2. For each kind: one dial and one direction, with one line of why, citing what the line's words say.
3. A table: every row (PoolKey + first 50 characters of Text) → its kind → the proposed `dial:<name>:<dir>`. Mark any row whose bench tag differs from your pick.
4. Flag any line where no dial fits honestly (say so; don't force one).

**Rules:** no code, no sheet writes, no diffs. Dial names only from `citizenDialMap.js`. GodWorld only, no real-world Oakland.

**Write to:** `output/antigravity/2026-12-09-review-e387-mood-dials.md`.
