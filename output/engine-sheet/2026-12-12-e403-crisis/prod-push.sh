#!/bin/bash
# PROD push 2026-12-12 (engine-sheet, approved + sandbox-proven). PROD stage 129 + engine.403 Task 13, the move lines from the line
# library (1 GAS file) at the given commit = stage 130. The staged tree must equal the bench manifest SANDBOX 1004 proved (arm e), byte for byte.
# The 38 approved rows must be on the LIVE Event_Content_Ledger first (addrows.js --live --apply): with no pool a move is written bare.
#   bash output/engine-sheet/2026-12-12-e403-crisis/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/engine-sheet/2026-12-12-e403-crisis
BASEMAN=$OUT/stage129.sha256
BENCHMAN=$OUT/bench-pushed-cand.sha256
FILES="phase05-citizens/migrationTrackingEngine.js"
MAN=$OUT/stage130.sha256
W=/tmp/claude-0/-root-GodWorld/78a411b0-b9fd-4a70-8b8d-efa0ba9dab0c/scratchpad/s130-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 129 — stop"; exit 1; }
echo "PROD pull = stage 129"
for F in $FILES; do mkdir -p "$W/stage/$(dirname $F)"; git -C /root/GodWorld show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
grep -qF "function moveLine_(" "$W/stage/phase05-citizens/migrationTrackingEngine.js" && ! grep -qF "moving up from" "$W/stage/phase05-citizens/migrationTrackingEngine.js" || { echo "move-lines marker — stop"; exit 1; }
( cd $OUT && node addrows.js --live ) 2>&1 | grep -q "move lines on the tab 38; to append 0" || { echo "the 38 approved rows are not on the LIVE Event_Content_Ledger — stop"; exit 1; }
echo "38 approved rows are on the live tab"
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs from stage 129 — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "1" ] || { echo "$CHG files changed, expected 1 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "1 file changed vs stage 129; staged tree = the bench manifest (arm e); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 130: engine.403 — a move draws its words from the line library by direction and why; the coded move phrases are out (1 file at $SRC)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" )
echo "PUSHED_AT $(date)"
