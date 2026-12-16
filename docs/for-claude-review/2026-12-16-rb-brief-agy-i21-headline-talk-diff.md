# agy brief — diff review, infrastructure.21: the writer's own talk above the headline is cut (research-build, 2026-12-16)

**Read-only. Do not edit any file. Do not run cron-desk-run, cron-desk-writer, testReporterWrite.sh or anything that calls a model or the network. You may run `node lib/headlineTalk.test.js` and `node scripts/cron-desk-writer.test.js`. Write to `output/antigravity/2026-12-16-review-i21-headline-talk.md`.**

On main, commit `463f36f0a`: `git -C /root/GodWorld show 463f36f0a`. Goes live at the Wed 2026-12-16 18:15 CST write fanout.

Ruled 2026-12-15. On 12-15, two pieces written on the cheaper models printed the writer's own planning talk above the headline, and both reached Discord and canon. Angela Reyes (DeepSeek V4.1) opened "I'm out of tool budget, so I'll write from what's in hand…" and Tamsin Pruitt (Inkling 2 Small) opened "I have what I need: … One note before writing: …". Each was followed by `---` and then the `# Headline`. The self-record also stored that talk as the filed piece's first line.

Built: `lib/headlineTalk.js` `cutTalkAboveHeadline(text)` returns `{ text, cut }`. It cuts only when there is non-blank text above the first `^# \S` line, that text holds no `^#{1,6}\s` heading, and it runs to 120 words or fewer (rule lines excluded). Anything else is returned as written. It is called in `scripts/cron-desk-writer.js` ~1906, just before `renderPacketIntake`, inside the `PACKET_ONLY && wrote` block.

Measured on disk: 444 drafts and staged `.md` files under `output/cron-compare/`. It cuts the 4 files of those two pieces and nothing else. 46 pieces open on plain text with no top-level headline and are left alone.

## Attack only these
1. **Cutting real prose.** Find a shape a live seat produces where the text above the first `# ` line is part of the article: a dateline, a byline, a kicker, a deck, an epigraph, a pull quote, or a section label written as bold rather than a heading. Read the seat files (`.claude/agents/*/SEAT.md`) and the package `articleContract.opening` lines in `scripts/newsroom-wake-packages.json` for any seat told to open with something before its headline.
2. **Where it runs.** Do all of these now see the cut text: the Rhea gate, `articleContamination`, the staged copy, Discord delivery, the canon ingest, the self-record (`cron-desk-run.js` ~3760 reads the first non-blank line), and a send-back round (`--sent-back` re-runs the writer)? Name any path that reads the draft before line ~1906 or from another file. One known read before it is `selectUsedToolLines` ~1880; say whether that matters.
3. **Paths it misses.** A write that is not `PACKET_ONLY`, the Saturday weekend seats (Ines, Nia weekly), and the test shell. Name any live seat whose write skips this block.
4. **The regexes.** `^# \S` with the `m` flag against CRLF text, a BOM, a headline inside a fenced block, and `#` used as a hashtag. Also the word count when the talk is all rule lines or emoji.
5. Tests that would pass on a broken implementation.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding.
