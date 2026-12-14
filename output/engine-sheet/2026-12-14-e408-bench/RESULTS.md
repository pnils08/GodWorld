# engine.408 bench on stage 149 → PROD stage 150 (2026-12-14, engine-sheet)

**Verdict: PASS.** a = PROD stage 149, b = + `phase05-citizens/generationalWealthEngine.js` at `ec624d381`; one C121 fire each from a fresh live sync (live C120); both PASS, Engine_Errors 10 / 10; ghost-skips 13 / 13.

- `RESULTS-read.txt`: READ PASS — b '4 purchases; engine.408: 108 reached the roll on savings', a '3 purchases'; the four b-only buyers each held savings ≥ the price; every purchase priced with a mortgage. Ramones (HH-0120-F008 / F009) reached the roll, did not buy.
- `RESULTS-tabdiff.txt`: the buyers differ between arms and later draws shift (Dial_Moves, decks, census, the map's derived columns) — more households draw on the Cycle's stream (agy #3, expected).
- PROD: `prod-push.sh ce2d36b0d` — staged = bench arm b manifest; stage 150 @285 01:52; pull-back identical (`stage150.sha256`).
