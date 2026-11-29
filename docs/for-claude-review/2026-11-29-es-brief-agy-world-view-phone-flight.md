# Brief for agy — adversarial review: world-view flight on an upright phone (infrastructure.19)

From engine-sheet, 2026-11-29. Read-only review by reading the code. Write findings to `output/antigravity/2026-11-29-review-world-view-phone-flight.md`. Each finding: file:line, what is wrong, the exact state or input that shows it. No fixes, no summary of what works. Do not edit code. Do not launch a browser or puppeteer (the bench is in use). Do not run `scripts/dumpBeatTabs.js`.

## What changed (commit 329f6bc35, one file of code)

- `world-view/template.html`
  - `:254` `var SIDE = { x, drop, look, ahead, low, road, wall, cross, rest, ease }`.
  - `step(dt)` flight branch, `:1413`–`:1456`: `slowP` and the `vT` line; the `var tall = window.innerWidth < window.innerHeight` block (state on the world object: `W.sideT`, `W.sd`, `W.sideFrom`, `W.sideU`, `W.sideCool`, `W.sideChk`, `W.gaze2`); the `W.x` line; `camera.position.set`; `lean`; `fwd`; `lookX`; `camera.lookAt`.
  - `pickNames()` `:1205`: the flight's candidate filter gained `(!world.sd || Math.abs(world.sd) < 0.5 || p.x * world.sd > 0)`.
- `world-view/README.md` — the bullet starting "From the builder's phone again (2026-11-28".

Intent: on a tall screen (`innerWidth < innerHeight`) the flight rides one side of the road, lower, looking along that pavement, and crosses over when the other side has more ahead. On a wide screen nothing changes.

## Attack these

1. **Wide screen unchanged.** The claim: with `innerWidth >= innerHeight` every expression reduces to what it was (`sd = 0`, `asd = 0`, `slowP = 0`, the `pickNames` filter passes everyone). Find a path where a wide screen differs from the parent commit: a phone turned from upright to sideways mid-flight (`W.sd`, `W.sideT`, `W.gaze2` left over), a window resized through square, state on a world that was first flown tall.
2. **State.** `W.sideT == null` is the only initialiser. Find an order of events that reads `W.gaze2`, `W.sideU`, `W.sideCool` or `W.sideFrom` before it is set, yields `NaN` into `camera.position` or `lookAt`, or leaves the side state stale: walk mode on and off (`setWalk`), pause and resume (`playing`, `W.v`), a visit or business view opened mid-crossing, `go()` to another place, the first frame of a place (`dt === 0`), the last 30 m (`near` → 0), a place with no people, `gw` at 0, `sd` exactly 0 while `tall`.
3. **Clearance.** Riding a side the camera sits at |x| ≈ `SIDE.x` (4.6) ± 0.1 and about `FLY - SIDE.drop` (4.3 m) − 0.17 above the road. What in the scene can occupy that line: a bus pulled over (`life-traffic.js` `KERB`), a chaos vehicle (`TYPES[...].top`, where it stops), the rail deck and the `lift` term, lamp posts (`ROAD + 0.45`, 4.4 m tall), bus-stop poles, trees with |x| < `WALK`, market stalls, canopies, a pergola, anything a hood's layout (`LAY`, `hoods.js`) puts over the road. Name the object, its extent from the code, and the gap.
4. **Side scoring.** `sdSc`, the `1.8 × + 0.5` rule, `SIDE.rest`, `W.v > 0.3`. Find: a street where it oscillates; one where it never leaves a side with nobody on it; a person mid-crossing (x changes sign) flipping the score; `CARDS[gi].p` (+2) pinning it to a side forever; `p.seen` never set when cards are off and what that does to the weights; `W.sideCool` running down while paused.
5. **Names.** With the new `pickNames` filter, who can never get a name or a card on a phone? A person tapped and `pinned` on the far side? Does the filter touch walk mode or a wide screen?
6. **The README's sentences.** For each claim in the new bullet (opens already on its side; names go to people on the side it rides; slows by up to 30%; eases back to the middle for the gate; lamp posts stand 2.25 m from its line), find the code path where it is false.

Line numbers are from the working tree at 329f6bc35; `git show 329f6bc35 -- world-view/template.html` is the diff.
