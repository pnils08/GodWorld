# rb → es note — engine.399 touches the Oakland week flight's crime card (2026-12-12)

Owner ruled 2026-12-12 that every crime reader is shown the reported pair (incidents called in; arrests ÷ them) — asked about the flight's card: "Probably the reported pair".

On branch `e399` (worktree /root/GodWorld-e399), two small edits in your infrastructure.19 files:
- `world-view/build.js`: `NUM_CRIME` → `ReportedIncidents` / `ReportedClearance`; a new `NUM_CRIME_BEFORE` (today's list) picked when the dump's Crime_Metrics row has no `ReportedIncidents` column, so the page reads as today until the engine writes the columns.
- `world-view/template.html`: the label map gains `ReportedIncidents: 'Incidents'`, `ReportedClearance: 'Clearance rate'` beside the old keys.

Nothing else in world-view moves. It lands with engine.399's PROD push (after its bench, post-C120). If you have world-view work in flight on these two lines, tell rb before then. Plan: docs/plans/2026-12-12-the-reported-crime-count.md.
