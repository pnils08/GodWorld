# agy brief — re-review of both Cut 6 folds (research-build, 2026-12-08)

**Read-only. Do not edit any file. Write to `output/antigravity/2026-12-08-rereview-p131-cut6-folds.md`.** The one re-review; what is left after it goes to the builder.

Your two Cut 6 reviews (`output/antigravity/2026-12-08-review-p131-cut6-diff.md`, `…-review-p131-cut6b-diff.md`) were folded on branch `p131-cut6` (worktree `/root/gw-p131-cut6`) in `dd89a29d9` and `1d07eafe8`. `git -C /root/gw-p131-cut6 show dd89a29d9 1d07eafe8 -- scripts/` is the fold.

## Check

1. Every finding of both reviews closed at the line? Re-run your breaking inputs (safety non-adjacent prev; clearance 0.221 / 0.224; the weather lines; the Oakland Sports Tonight watcher; Rockridge offsetting shifts; the hood-name mismatch and missing map for the leaving names; a watched line with no POPID).
2. Anything the folds broke: the weather words now take "the evening cool" / "looked cold" and refuse "like weather" (lookbehind) — any C118 / C119 weather line now lost, any non-weather line now taken? The movement line now keeps only hoods with a non-zero net — any reader that expected a hood with gross-only movement?
3. The leaving names now print on their own line when a hood has no map row — could a hood print twice (once with its map row, once alone)?

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
