# agy brief — infrastructure.21, changes from the builder's grades (research-build, 2026-12-19)

**Read-only. Do not edit any file. Do not run anything that calls a model, the network, a sheet, or a cron script.** You may run: `node lib/recentlyProfiled.test.js`, `node scripts/articleContamination.test.js`, `node scripts/buildLivesSlice.test.js`, `node scripts/buildSelenaRecord.test.js`, `node scripts/beatSlices.test.js`.

Diff: `git show 2d278df16`. Ruled by the builder, not up for review: Mason and Celeste on Inkling 2 Small; a citizen's words about rent or displacement pass the gate, a reporter's own claim is held; reporters skip people just profiled; the roster tab, not the card, says where a player plays.

## Attack only these

1. **`scripts/articleContamination.js` ownClaims / ONE_PERSON.** Find a realistic reporter's sentence claiming a hood- or city-wide displacement or rent crisis that now passes, and a quoted or reported citizen line still held. Unclosed quotes, curly vs straight, nested quotes, apostrophes, headlines, quotes over two paragraphs. Every caller of `scan`: does any rely on the old behavior?
2. **`lib/recentlyProfiled.js` and its call in the desk runner's morning stage.** Wrong subject picked (shared surnames, a common word as surname), a seat told to skip the very people its record hands it (Lives hands Tamsin fixed people), the changed slice reaching a stage or file it should not, a failure that costs a wake.
3. **`scripts/buildLivesSlice.js`.** The six-hour day shift in releaseUnfiled against the normal 18:15 write and the 06:15 build; the spouseOff text and income in every path that reads `h`.
4. **`scripts/sportsFeedLive.js` rosterPositions + `scripts/buildAnthonyRecord.js`.** A non-player or minor leaguer let in, a big leaguer left out, a slow As_Roster read eating the fanout's 60 s race and costing the feed copy.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line and a breaking input per finding. Write to `output/antigravity/2026-12-19-review-i21-grades-fold.md`.
