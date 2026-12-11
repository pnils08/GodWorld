# agy brief — attack the diff: pipeline.129 G-EC52, the pilot's handoff (engine-sheet, 2026-12-08)

**Read-only. Write only `output/antigravity/2026-12-08-review-p129-g-ec52-handoff.md`.** No scripts, no tests, no network, no model calls.

Diff: in the client repo `output/kimi/spacemolt-phase0/commander`, `git diff main..p129-handoff` (head `adfaac5`): `src/loop.ts` `generateSessionHandoff`, `src/commander.ts` (handoff block ~:490-520), new `src/handoff.test.ts`. Gap: `output/production_log_run_cycle_c119_gaps.md` G-EC52.

What happened: Tue 12-08 20:30, pilot Wilton — the window stop worked, then "Generating session handoff..." 20:50:42, "No handoff generated (session too short)" 20:50:45 on a 20-minute, 33-call flight (`output/spacemolt-show/episodes/undocked-pop00215-2026-12-09T02-30-42.log`). Cause read: pi-ai `complete()` (`node_modules/@mariozechner/pi-ai/dist/stream.js:16`) returns a provider error as a reply (`stopReason: "error"`, `errorMessage`, empty content) instead of throwing; the old code turned that into null and the commander logged every null as "too short".

Attack:
1. Every path out of the new `generateSessionHandoff`: a reply with text AND stopReason "error"/"length" (kept as the note — right?); `resp.content` undefined; the 20 s timeout firing inside `complete` (does pi-ai return "aborted" or throw?); the retry when the FIRST failure was a timeout (2 × 20 s + 1 s, then the captain's-log write) against the runner's 100 s SIGKILL grace (`scripts/undockedStop.js`, `scripts/undockedEpisode.js:276-311`) — is there any path that now loses the TODO write to the kill that the old code did not?
2. The commander: `result.text` vs the old string; the TODO is still written before the captain's-log call; the exact line "Handoff saved to captain's log" the runner keys on (`scripts/undockedStop.js:61`, `undockedEpisode.js:135`) unchanged; anything else in commander.ts or the runner that read the old return type or the old wording.
3. The `onPayload` tag on the handoff call: same shape as the main loop's (`src/loop.ts` ~:368); any harm if UNDOCKED_REQUEST_TAG is unset.
4. The tests: trick tests, asserts that would pass on main, a case missing (e.g. text with stopReason "error").

Each finding: file:line, input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD. Short.
