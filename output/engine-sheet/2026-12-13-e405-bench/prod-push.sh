#!/bin/bash
# stage 144 + engine.405 (2 files) = stage 145; staged tree must equal bench arm b.
# stage 144 + buildEveningFamous.js (living legends; retired player keeps fame) = stage 145; staged tree must equal bench arm b.
#   bash output/engine-sheet/2026-12-13-e405-bench/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/engine-sheet/2026-12-13-e405-bench
BASEMAN=$OUT/stage144.sha256
BENCHMAN=$OUT/bench-pushed-cand.sha256
FILES="phase05-citizens/processAdvancementIntake.js phase07-evening-media/culturalLedger.js"
MAN=$OUT/stage145.sha256
W=/tmp/claude-0/-root-GodWorld/0daa4868-9ce2-4fa6-b16e-87b0843e850e/scratchpad/s145-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 144 — stop"; exit 1; }
echo "PROD pull = stage 144"
for F in $FILES; do mkdir -p "$W/stage/$(dirname $F)"; git -C /root/GodWorld show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
grep -qF "paperLastCycleByPop = paperLastByPop" "$W/stage/phase05-citizens/processAdvancementIntake.js" && grep -qF "if (lastNamed > cycle) lastNamed = 0;" "$W/stage/phase07-evening-media/culturalLedger.js" || { echo "marker missing — stop"; exit 1; }
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs from stage 144 — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "2" ] || { echo "$CHG files changed, expected 2 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "2 files changed vs stage 144; staged tree = the bench manifest (arm b); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 145: engine.405 — a paper mention restarts the fame fade clock (2 files at $SRC)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" )
echo "PUSHED_AT $(date)"
