# Brief for agy — adversarial review: world-view phone views, phone buttons, tech fronts, the club's ground (infrastructure.19)

From engine-sheet, 2026-11-29. Read-only review by reading the code. Write findings to `output/antigravity/2026-11-29-review-world-view-phone-views-menu-campus.md`. Each finding: file:line, what is wrong, the exact state or input that shows it. No fixes, no summary of what works. Do not edit code. Do not launch a browser or puppeteer (the bench is in use). Do not run `scripts/dumpBeatTabs.js`.

## What changed (commits 0c0ee3ee8 stadium part, fa24d603a)

`git show fa24d603a -- world-view/template.html world-view/build.js world-view/places.js` is the diff; `git show 0c0ee3ee8 -- world-view/build.js scripts/worldViewCheck.js` the club's ground.

- `world-view/template.html`
  - `liftView()` (after `resize()`), called first thing in `step(dt)`: on a screen `<= 720` px wide with `visiting || bizView`, `camera.setViewOffset(w, h, 0, want, w, h)` so the look-at point sits midway between `#hood`'s bottom and `#person`'s top; cleared otherwise. State is read from `camera.view`.
  - `startBiz()`, `startHome`-like view at the `lot.s * (WALK + (house ? 2.5 : 0))` line, the `visiting` branch of `step`, the ride branch (`rc.cam`): phone look targets raised (they used to aim low to dodge the panel).
  - CSS: `@media (max-width: 720px)` — `body.visit #canon, body.visit #facts { display: none }`, `#person` max-height 52%, and the block commented "A phone's buttons" (`#keys` as a grid bar plus drop-down rows).
  - JS: the `['bWalk', 'bHomes', 'bNext', 'bPeople', 'bPlaces']` click listeners that close the menu at `innerWidth <= 720`; `setLabels` wording.
  - `campusFront(p, bh, name)` and its call in the `LAY.parcels.forEach` loop (`if (p.c) campusFront(...) else shopFront(...)`).
  - `clubOf(id)` and its two callers; the locker-room panel text.
- `world-view/build.js`: `CAMPUS` regex, `o.c` / `o.lit` in `layout()`; `CLUB_GROUND` pass after the club loop.
- `world-view/places.js` `PLACES.station`: the hall glow split in two.
- `scripts/worldViewCheck.js`: the `c.same` branch in the CLUB block.

## Attack these

1. **`liftView` vs a room.** `insideStep` sets its own view offset and only re-applies when `I.vw`, `I.vh` or `I.ph` change; leaving a room calls `camera.clearViewOffset(); resize()`. Find an order of events (enter a room from a business view, from a home, from a programme; a locker card; "Back outside"; "Back to the street"; a `resize` event with the same size; a phone turned inside a room; the panel's height changing as its content loads) that leaves the room or the street drawn with the wrong offset, or flips between two offsets every frame.
2. **`liftView` vs everything that projects.** Name tags, chaos labels and notes use `project(camera)`; taps raycast from the camera. Find a reader of the camera that assumes no view offset (a hand-computed projection from `fov`/`aspect`, e.g. the `inPic` half-angle in `pickNames`, anything using `camera.fov` directly) and is now wrong while a panel is up.
3. **Every phone look target.** For each `bizView` shape (`lot`, `stadium`, a place with `half`, the no-parcel fallback, a home, the team view at `startTeam`, the loose/notes views with `lx: 0`, a ride with and without `rc.cam`): is the thing still in the picture between the name and the panel? I changed some and left `startTeam` / the loose views alone — say which of those now sit wrong because the picture is shifted for them too.
4. **The phone bar.** Buttons can be `hidden` by attribute (`bHomes`, `bSound`, `bPlay` in walk mode). Find a state where the grid leaves a hole, shows a row it should not, hides the only way back (walk mode with the menu closed; People or Places list open, whose button reads "Close"; inside a room; a visit), or where the wide-screen row (> 720 px) differs from before. A screen resized across 720 px with the menu open.
5. **`campusFront` and the seeded draws.** The claim: it takes exactly the four `rf()` draws `shopFront` takes and no `r()` draw, so every other lot on the street is drawn as before. Count them in both. Also: `box()`'s `castShadow`, the sign plane's facing for `p.s = -1`, a lot narrower than the canopy or the name band, a building shorter than `gh`, `p.F`/`p.B` undefined, what reads `p.doorZ`, a household's window (`hm`) or a scaffold (`scafWant`) landing on the band, the saw-tooth meeting the roof box drawn just before it.
6. **`CAMPUS` and `CLUB_GROUND` regexes against the ledger's real Sectors.** Run them (node, read-only) over every `Sector` in the built page's data or `Business_Ledger`: which rows match that should not (a "Technical School", a "Data" something), which tech rows miss. `CLUB_GROUND`: can a ground point at the wrong club, at itself, or at another ground; what happens to `worldViewCheck.js` and to the template when `DATA.club[c.same]` is missing.
7. **README sentences.** `world-view/README.md`: the paragraphs starting "A phone's street-side views", "A phone's buttons", "A firm of the boom", "The club's ground", and the rewritten "From the builder's phone again". For each claim find the code path where it is false.
