#!/bin/bash
# PROD push (research-build, ruled + sandbox-proven). PROD stage 146 + infrastructure.22 media-seen line (2 files) + pipeline.134
# Task 4 dead storyline types out (3 more files) at the given commit = stage 147. The staged tree must equal the bench manifest
# arm c ran (bench-pushed-cand2.sha256), byte for byte.
#   bash output/research-build/2026-12-13-i22d-bench/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/research-build/2026-12-13-i22d-bench
BASEMAN=$OUT/stage146.sha256
BENCHMAN=$OUT/bench-pushed-cand2.sha256
FILES="phase05-citizens/processAdvancementIntake.js phase07-evening-media/applyStorySeeds.js phase07-evening-media/mediaRoomIntake.js phase07-evening-media/storyHook.js utilities/bylineEngine.js"
MAN=$OUT/stage147.sha256
W=/tmp/claude-0/-root-GodWorld/990c71a4-c047-4750-b5d1-2ccd90cdccf5/scratchpad/s147-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 146 — stop"; exit 1; }
echo "PROD pull = stage 146"
for F in $FILES; do git -C /root/GodWorld show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "5" ] || { echo "$CHG files changed, expected 5 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "5 files changed vs stage 146; staged tree = the bench manifest (arm c); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 147: infrastructure.22 — a featured / profiled citizen not in a hard light gets the approved line on their record; the malformed tier-review intake row is gone; pipeline.134 — dead storyline-* types out (5 files at $SRC)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" )
echo "PUSHED_AT $(date)"
