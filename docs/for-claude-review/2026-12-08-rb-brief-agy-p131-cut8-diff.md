# agy brief — diff review, pipeline.131 Cut 8 (research-build, 2026-12-08 night)

**Read-only. Do not edit any file. Do not run any cron or wake script. Write to `output/antigravity/2026-12-08-review-p131-cut8-diff.md`.**

Worktree `/root/gw-p131-cut8`, branch `p131-cut8-ines-work`, one commit `25b71ba4c` (`git -C /root/gw-p131-cut8 show 25b71ba4c`). Builder 2026-12-08, asked whether Ines (Voices) should get a workplace line for the citizens whose pages she quotes: **"Yes, workplace only"**. Her contract: `docs/plans/2026-10-11-media-extension.md:166` "Never a count, never a statistic, never a trend". Plan: `docs/plans/2026-12-06-reporters-get-what-the-sheets-hold.md` Task 8, N15.

What it does: `scripts/buildVoicesSlice.js` `workForPages(pages)` → one known FACT per picked citizen, "<Name> works at <Employer> (<Sector>, <Hood>)."; the desk runner (the Voices block under `isVoicesSeat()`) appends it after the pages into the W3 input's `known`.

## Attack these

1. Does the line reach her W3 writer (`livedExperiencePacket.js` `buildWritePacket` known FACTs) and nothing else — not her W1 roster, not the slice JSON, not a cache key? Any other reader of `voicesPicked.angleInput.known` (W2? the gate? `renderPacketIntake` credit?) that now changes behavior — e.g. does a work line make a citizen or business count as credited / grounded where it was not?
2. Ines' contract: can any digit reach her through this line (a business Name or Sector with a number in it on the live Business_Ledger dump)? List any live rows that would.
3. Who gets a line: Active + EmployerBizId resolving (kit `workOf`). Tribune staff she picks (MED rows resolve to Bay Tribune) — a problem for her section? Office holders ("works at City of Oakland") — true but flat?
4. Rhea / contamination: `articleContamination.js` business grounding, `auditArticle` approved text — does a FACT the writer prints from this line raise any flag? Does a writer attributing the workplace in a quote's tag line ("— Name, a nurse at X") break the packet rule "Never quote or attribute a known FACT to an exposure.subject"?
5. Fail-soft: no dump, a bad dump line, snapshot missing.
6. Run `node scripts/buildVoicesSlice.test.js` in the worktree; does the new block fail with the change removed where it should?

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
