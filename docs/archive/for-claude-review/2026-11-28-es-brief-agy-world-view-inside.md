# Brief for agy — adversarial review: world-view "inside a place" (infrastructure.19)

From engine-sheet, 2026-11-28. Read-only review. Write findings to `output/antigravity/2026-11-28-review-world-view-inside.md`. Each finding: file:line, what is wrong, how to see it. No fixes, no summary of what works.

## What changed (commits 33c75c55b, a2d32f16c, ddbb8779c)

- `world-view/build.js` — `momentOf()`, `looks()`, `insideOf` (every LifeHistory_Log row of the Cycle that names a business, household or program by id); `b.inn` on a business; `data.inHome`, `data.inProg`.
- `world-view/template.html` — `// ---------- inside a business ----------` block: `insideParts`, `insideWho`, `insidePart`, `leaveInside`, `goInside`, `goHome`, `goProg`, `enterPlace`, `insidePanel`, `insideStep`; hooks in `loop`, `pick`, `endVisit`, `startBiz`, `homeList`, `startNote`.
- `world-view/life-people.js` — a tie with `keep` (three guards).
- `scripts/worldViewCheck.js` — the `INSIDE` block.
- `world-view/README.md` — §Inside a business, §The work list.

## Attack these

1. **Invented facts.** The folder's rule: a label is the engine's own line, verbatim; nothing is worked out on the page. Find any place the room or its panel states something the rows do not (who was present, when, with whom, "works here", "lives here"). The README says what is drawn; is anything drawn that reads as a fact and is not disclosed?
2. **Pairing (`insideWho`).** Two people stand together when each has a line there in that part naming the other. Find a row shape where this pairs people who did not share a moment, or splits people who did (three people, one-sided lines, a staff member, the same person in two parts).
3. **The check (`INSIDE`).** Does it prove what its comment claims? Find a wrong page it would pass: a line on the wrong person, the wrong place, a dropped row, a program matched by name to the wrong id, a household not on a parcel.
4. **`keep` in life-people.js.** Can the three guards change a street tie's behaviour or its random sequence? Can a kept pair get stuck or leak state after the room is disposed?
5. **Leaving the room.** Every way out (`endVisit`, `go`, `startBiz`, `startHome`, `startNote`, a part button, a person link, the browser hash): does any leave the street hidden, the camera's view offset set, name tags in the DOM, or the room's GPU memory undisposed?
6. **The live week.** C117 has no placed rows. What does the page do then, and on a dump whose LifeHistory_Log has `PlaceId` / `WithPopId` columns as well as tags (first expected C118)?

Bench: `BEATS=<dir> node world-view/build.js <out.html>` and `BEATS=<dir> node scripts/worldViewCheck.js`. Do not run `scripts/dumpBeatTabs.js`. Do not edit code.
