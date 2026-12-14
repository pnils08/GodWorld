# agy brief — diff review, engine.391 scandal lead → Celeste Tran (research-build, 2026-12-10)

**Read-only. Do not edit any file. Do not run any cron or wake script. Write to `output/antigravity/2026-12-10-review-e391-celeste-diff.md`.**

Main tree `/root/GodWorld`, one commit `b30a75fac` (`git show b30a75fac`). Builder 2026-12-10: the CITIZEN_SCANDAL story hook engine.391 writes (`phase07-evening-media/citizenScandal.js`, `S.storyHooks` → Story_Hook_Deck) goes to Celeste Tran's social-trends desk. engine.391 is LIVE (PROD stage 113 @248); the first scandal hook can appear at the C120 fire (Sun 12-13), on Celeste's record from the Mon 12-14 dump. Before this commit no seat read the hook type.

## Attack these

1. `scripts/buildTrendsSlice.js` new block: does it take exactly this Cycle's CITIZEN_SCANDAL rows, never a stale Cycle's, never CITIZEN_TRANSGRESSION or another type? Do the deck columns it reads (`Cycle`, `HookType`, `HookText`) match what the engine writes (the hook object in `citizenScandal.js`, the Story_Hook_Deck write path, `output/beats/Story_Hook_Deck.jsonl`)? Is HookText really `<Name> — <sentence> (on the record this week: <fact>)` after the hook writer (check whether the writer rewrites `description` into HookText or uses another field)?
2. The name → POPID join: `profiles` keyed by POPID, a name held by two profiles resolves to none. Can a hook name differ from the profile Name (accents, a suffix, First+Last vs Name)? A citizen who is MEDIA staff or Celeste herself — does `add` keep them out?
3. The fact text carries a citizen's private slip into her W1 / W3. Any gate (Rhea, auditArticle, contamination patterns) that will flag it, or a doctrine line (`docs/media/`, rules) it breaks — e.g. "interview impacted citizens or none", or that a fact must trace to a file?
4. No version bump (TRENDS-SLICE-8 kept): the claim is C119's record is byte-identical old vs new, so no rebuild today, and C120 builds fresh. Is there a reader or cache that would keep a stale C120 record?
5. `node scripts/beatSlices.test.js`; does the new pin fail with the builder change removed?

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
