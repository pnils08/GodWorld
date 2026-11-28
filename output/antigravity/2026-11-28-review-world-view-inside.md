# Adversarial Review — world-view "inside a place" (infrastructure.19)

Scope: `33c75c55b`, `a2d32f16c`, `ddbb8779c` (`world-view/build.js`, `world-view/template.html`, `world-view/life-people.js`, `scripts/worldViewCheck.js`, `world-view/README.md`).

**Verdict: HOLD**

---

## 1. Live C117 crash and scene/GPU leak on every business with active staff (Live week & Leaving the room)

- **File:line:** `world-view/template.html:1639-1642, 1666, 1750, 1759, 1767`
- **What is wrong:** When `b.inn` is absent or empty (true for all 75 businesses offering `Go inside` on live C117), `insidePart(b)` returns `null`. `enterPlace` (`1666`) passes `w == null ? -9 : w` to `insideWho`, leaving local `w` as `null`. After `scene.add(root)` (`1750`), line `1759` builds the tag text for unlined staff using `w >= 0 ? PART_HERE[w].toLowerCase() : 'this week'`. In JavaScript, `null >= 0` is `true`, so `PART_HERE[null]` is `undefined` and `.toLowerCase()` throws `TypeError: Cannot read properties of undefined (reading 'toLowerCase')`. Because this throws before `inside = { ... }` (`1767`) and `insidePanel` (`1770`), the room never opens, `inside` remains `null`, and `root` (room meshes, canvas textures, `LIFE.people` instanced meshes, point lights) stays attached to `scene` permanently where `leaveInside()` can never remove or dispose it.
- **How to see it:** Build live C117 (`node world-view/build.js <out.html>`), open in headless Chrome with `WV_DEBUG = { manual: true }`, and call `__wv.goInside(0)` (`Port Grind`). Observed: `TypeError: Cannot read properties of undefined (reading 'toLowerCase')`, `inside: false`, and `scene.children.length` increases from `5` to `6`.

---

## 2. Invented facts in the UI and retired employees marked "Works here"

- **File:line:** `world-view/template.html:1593, 1794` vs `world-view/README.md:96, 100`
- **What is wrong:** `startBiz` (`1593`) prints `"No line of this week names this place; the staff are in."` when only `Simulation_Ledger.EmployerBizId` exists, asserting presence inside the building as fact. Inside the room, `insidePanel` (`1794`) prints `"Who was here, when, and with whom is the week’s own record. The room and where anyone stands in it are drawn."` — claiming `"Who was here"` is the week's own record without disclosing that staff behind the counter (`1687`), household members at home (`1657, 1688`), and pairs talking (`README.md:96, 100`) are drawn rather than recorded.
- **How to see it:** Inspect `template.html:1593` and `template.html:1794` against `README.md:96, 100`.

- **File:line:** `world-view/template.html:1624, 1627, 1687, 1760, 1786` vs `world-view/build.js:140, 164`
- **What is wrong:** `build.js:140, 164` includes non-Active citizens in `b.staff` whenever `Simulation_Ledger.EmployerBizId` is set (there are 34 `Retired` rows with `EmployerBizId` in `output/simulation_ledger_snapshot.jsonl`). `insideWho` (`1624`) indexes every `b.staff` entry into `staffBy` without checking `!m.st`. If a `Retired` former employee has a `LifeHistory_Log` line naming that business, `insideWho` (`1627`) sets `o.works = true`, stands them behind the counter (`1687`), excludes them from pairing (`1631-1633`), and labels them `"· works here"` (`1786`) and `"Works here."` (`1760`), contradicting `Employment_Roster` and `startBiz` (`1601`).
- **How to see it:** Add a `LifeHistory_Log` row for any of the 34 `Retired` citizens in `output/simulation_ledger_snapshot.jsonl` naming their `EmployerBizId` (e.g. `POP-00288` at `BIZ-00048` West Side Cafe) and open `goInside` for that business.

- **File:line:** `world-view/template.html:1656`
- **What is wrong:** `goHome` names any household with 3 or more members `hm.mem[0][1] + ' and family'` regardless of `HouseholdType` (`output/beats/Household_Ledger.jsonl` contains 2 `couple` households with >2 members).
- **How to see it:** Inspect `Household_Ledger.jsonl` rows where `JSON.parse(Members).length > 2 && HouseholdType !== 'family'` and compare with `template.html:1656`.

- **File:line:** `world-view/template.html:1627, 1636, 1686-1688, 1782, 1789-1792`
- **What is wrong:** `who.staff` mixes lined staff/members (`1627`) and unlined active staff/members (`1636`). `enterPlace` (`1686`) slices `behind = who.staff.slice(0, Math.min(room, 6))`, where `room` is `4` for a minimum-size business (`ROWS = 3, LEN = 11.0`) and `3` for a minimum-size home (`ROWS = 2, LEN = 8.4`). Any lined employee or household member past `behind.length` is listed in `here` (`1782`) with their lines, yet gets no figure and no name tag in the room, is dropped from `Behind the counter` / `Who lives here`, and is counted by `1792` as `"more work here by the ledger and are not drawn"` / `"more live here and are not drawn"`. Lined staff/members within `behind` are listed twice in the panel (`1782` and `1791`).
- **How to see it:** Give 5 staff members of a business (or 4 members of a household) lines in `LifeHistory_Log` naming that place in the same part with 0 guests; `here` lists 5 (or 4) people while `behind` draws only 4 (or 3) figures and line `1792` reports 1 more not drawn.

---

## 3. Pairing defects in `insideWho`

- **File:line:** `world-view/template.html:1631-1634`
- **What is wrong (false pairing):** `insideWho` pairs `o` and `q` if `o` has any line in part `w` naming `q.id` (`l.wi === q.id`) and `q` has any line in part `w` naming `o.id` (`m.wi === o.id`), without checking whether the two lines represent the same event (`shared:both` / text). In `phase05-citizens/generateCitizensEvents.js:4652, 4720-4725` and `phase05-citizens/bondEngine.js:2187`, non-`shared:both` contact lines are one-sided; if `A` draws a one-sided line at `b` naming `B` and `B` independently draws a one-sided line at `b` naming `A` in the same part (or both untimed in `w = -1`, which lumps the entire week together), `insideWho` pairs them as standing together and talking.
- **How to see it:** Put two distinct one-sided lines at the same `BIZ-*` with `w = -1` (or same `when:`): `A` with `WithPopId = B` and `B` with `WithPopId = A`; `insideWho` sets `A.mate = B`.

- **File:line:** `world-view/template.html:1631-1634`
- **What is wrong (three+ people split):** `guests.forEach` is greedy and caps each person to one `mate` (`if (o.mate) return`, `!q.mate`). If `A` shares a moment with `B` and `C` also shares a moment with `B` in the same part at `b` (or `B` matches `D` on an earlier line in part `w`), `B` is locked to `A` (or `D`), and `C` (or `A`) is placed alone.
- **How to see it:** Add `shared:both` lines for `(A, B)` and `(B, C)` at the same business and part; `units` contains `[A, B]` and `[C]`.

- **File:line:** `world-view/template.html:1627, 1631-1633, 1657`
- **What is wrong (staff and household members split):** Anyone with `o.works === true` is pushed to `staff` rather than `guests`, and `1633` rejects `!q.works`.
  - At a business, a `shared:both` moment between a guest and an employee (or between two coworkers, or involving a `Retired` citizen with `EmployerBizId` set) is split: the employee is sent behind the counter (`staff`) and the guest stands alone (`guests`).
  - At a home (`goHome:1657`), all household members `hm.mem` are passed in `staff`, so every resident has `works: true`. Thus neither two residents sharing a moment at home nor a resident and a visitor sharing a `place:their-home` moment (`generateCitizensEvents.js:3209`) can ever be paired.
- **How to see it:** Add a `shared:both` pair at `targetHh` where one or both citizens are in `hm.mem` (or at `targetBiz` where one is in `b.staff`); `insideWho` returns `units` with no pair.

---

## 4. `worldViewCheck.js` `INSIDE` blind spots

- **File:line:** `scripts/worldViewCheck.js:477`
- **What is wrong (wrong person / display / staff metadata passes):** `INSIDE` checks only `f.id === m.id && f.w === m.w && f.x === m.x && (f.wi || '') === (m.wi || '')`. It never checks `m.n` (displayed name), `m.wn` (displayed companion name), `m.g` / `m.ab` (figure sex/age band), `inHome[].look`, or `b.staff` (`STAFF` at `429-436` only checks `p.wk` against `Employment_Roster`, never `b.staff`).
- **How to see it:** Verified via `checkWorldView`: replacing `m.n`, `m.wn`, `m.g`, `m.ab` on a placed `b.inn` entry and replacing `hoods[0].biz[0].staff` with an unrelated citizen both returned `0` failures.

- **File:line:** `scripts/worldViewCheck.js:464-481`
- **What is wrong (dropped rows outside `spots(h)` pass):** `placed` collects every `LifeHistory_Log` row of the cycle with a place id, including unplaced businesses (`unplacedBiz`), City-wide/inactive programs, dissolved/off-street households (`homesElsewhere`), and unknown IDs, but `INSIDE` only iterates `spots(h)` and never checks `placed` for unaccounted rows.
- **How to see it:** Verified via `checkWorldView`: adding cycle rows naming `BIZ-00015` (City-wide), `PRG-015` (City-wide), and a dissolved household in `Household_Ledger` with nothing placed inside them returned `0` failures.

- **File:line:** `scripts/worldViewCheck.js:468-470`
- **What is wrong (off-parcel households and extra `inHome` / `inProg` entries pass):** `INSIDE` indexes `inHome` only through `h.homes` (not parcels, and never iterating `Object.keys(inHome)`) and indexes `inProg` only through `Community_Programs` (never iterating `Object.keys(inProg)`). Arbitrary or off-parcel entries in `data.inHome` or `data.inProg` are ignored. (Separately, `world-view/build.js:645` writes `City-wide` programs into `data.inProg['City-wide|<Name>']` even though no street has `W.H.name === 'City-wide'` so `goProg` can never open them.)
- **How to see it:** Verified via `checkWorldView`: injecting `data.inHome['HH-NOT-ON-PARCEL']` and `data.inProg['Grand Lake|Wrong Name']` with invented `inn` lines returned `0` failures.

- **File:line:** `scripts/worldViewCheck.js:469` vs `world-view/build.js:603, 645` and `world-view/template.html:1907`
- **What is wrong (program name/id mismatch):** `469` uses `if (e.id && e.id !== String(r.Program_ID).trim())`, so if `inProg[key]` omits `id`, `INSIDE` passes (`0` failures verified via `checkWorldView`), while `goProg` (`template.html:1661`) silently falls back to `id: it.n`. Additionally, `469` looks up `h.name + '|' + String(r.Name).trim()` directly from `Community_Programs` instead of checking `h.notes` (`nt.k === 'p'`, `nt.list`, which `goProg` reads via `W.H.name + '|' + it.n`), never checks `sources.programs` for duplicate `Program_ID` or duplicate `(Neighborhood, Name)`, and disagrees with `build.js:603, 645` (`ws(r.Name)`) if a program `Name` contains repeated internal whitespace.
- **How to see it:** Set `build.data.inProg['Baylight District|Vinnie Keane Gala'] = { inn: [] }` (missing `id`); `checkWorldView` returns `0` failures.

---

## 5. `keep` in `world-view/life-people.js`

- **File:line:** `world-view/life-people.js:175, 224, 346, 351`
- **What is wrong:** `ln.until = ln.t.keep ? Infinity : ...` is only applied in the startup block (`351`), whereas `begin(ln)` (`175`) sets `ln.until = simT + 6 + 14 * ln.w + R2() * 6` without checking `ln.t.keep`. If a kept pair ever fails startup `free(M, z, lane)` (`349`) and later enters `begin(ln)` through `meetTick` (`237`), the conversation ends after ~6–26 s instead of staying together for the life of the room.
- **How to see it:** Inspect `life-people.js:175` vs `life-people.js:351`.

- **File:line:** `world-view/life-people.js:156, 167` vs `world-view/template.html:1643-1648`
- **What is wrong:** When `window.WV_DEBUG` is enabled, entering a room overwrites `window.__wvLinks` (and `window.__wvPeople` if `WV_DEBUG.people`) with the room's arrays, and `leaveInside()` never clears or restores them, leaking references to the disposed room's `recs` and `links` after the room is left.
- **How to see it:** Inspect `life-people.js:156, 167` and `template.html:1643-1648`.

---

## 6. Leaving the room (`DBG.manual` camera state)

- **File:line:** `world-view/template.html:1412, 1643-1648, 2114-2120`
- **What is wrong:** `leaveInside()` restores `world.root.visible = true`, clears `camera.clearViewOffset()`, and calls `resize()`, but does not restore `camera.position` or `camera.lookAt`. In normal playback, the next `requestAnimationFrame` runs `step(dt)` and moves the camera back to the street; when `WV_DEBUG.manual` is true, `loop()` returns early at `1412`, leaving the camera stranded at `IN_Y = -300` (`camY: -297`) after exiting via `Back to the front of ...`, `Back outside`, or `Escape`.
- **How to see it:** Observed in headless Chrome (`WV_DEBUG = { manual: true }`) on a synthetic C118 build: after `goInside` -> `Back to the front of Port Grind`, `Escape`, and `goHome` -> `Back outside`, `world.root.visible` is `true`, `camera.view.enabled` is `false`, `.itag` count is `0`, `scene.children.length` returns to `5`, and `camera.position.y` remains `-297` until `__wv.step(0)` is called.

---

## 7. C118 readiness (`PlaceId` / `WithPopId` + tags)

- **File:line:** `world-view/build.js:41-45, 148-155, 644-645` and `world-view/template.html:1624, 1627, 1657`
- **What is wrong:** On a dump carrying `PlaceId` and `WithPopId` alongside tags (tested on a synthetic C118 copy of `output/beats` with placed `BIZ-*`, `HH-*`, and `PRG-*` rows), `momentOf()` reads `PlaceId` / `WithPopId` with tag fallback and `worldViewCheck.js` `INSIDE` passes (`5` lines matched). However: (a) `shared:both` moments at a workplace involving an employee (or a `Retired` ledger employee) or at a home involving a resident are split by `insideWho` (`template.html:1627, 1633, 1657`), (b) `build.js:645` writes `City-wide` programs with placed rows into `data.inProg['City-wide|<Name>']` even though no street can open them, and (c) `build.js:150` collects rows naming `dissolved` households (`255` in `Household_Ledger.jsonl`) into `insideOf` before `build.js:644` drops them.
- **How to see it:** Inspect `build.js:150, 601, 644-645` and `template.html:1624, 1627, 1657`, or build against a dump with placed rows on a `City-wide` program, a dissolved household, and a resident/employee `shared:both` pair.
