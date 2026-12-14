#!/bin/bash
# PROD push 2026-12-12 (engine-sheet, approved + sandbox-proven). PROD stage 128 + engine.403 entry-only + the two ruled wordings
# (3 GAS files) at the given commit = stage 129. The staged tree must equal the bench manifest SANDBOX 1004 proved (arm c), byte for byte.
#   bash output/engine-sheet/2026-12-12-e403-entry/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/engine-sheet/2026-12-12-e403-entry
BASEMAN=$OUT/stage128.sha256
BENCHMAN=$OUT/bench-pushed-words.sha256
FILES="phase05-citizens/generateCitizensEvents.js phase05-citizens/migrationTrackingEngine.js phase05-citizens/neighborhoodTrajectoryEngine.js"
MAN=$OUT/stage129.sha256
W=/tmp/claude-0/-root-GodWorld/78a411b0-b9fd-4a70-8b8d-efa0ba9dab0c/scratchpad/s129-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 128 — stop"; exit 1; }
echo "PROD pull = stage 128"
for F in $FILES; do mkdir -p "$W/stage/$(dirname $F)"; git -C /root/GodWorld show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
grep -qF "engine.403 (ruled 2026-12-12)" "$W/stage/phase05-citizens/migrationTrackingEngine.js" || { echo "entry marker missing — stop"; exit 1; }
grep -qF "housing demand at" "$W/stage/phase05-citizens/neighborhoodTrajectoryEngine.js" && ! grep -qF "rents climbing" "$W/stage/phase05-citizens/neighborhoodTrajectoryEngine.js" || { echo "hood line marker — stop"; exit 1; }
! grep -qF "compared rent notes with" "$W/stage/phase05-citizens/generateCitizensEvents.js" || { echo "rent lines still in — stop"; exit 1; }
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs from stage 128 — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "3" ] || { echo "$CHG files changed, expected 3 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "3 files changed vs stage 128; staged tree = the bench manifest (arm c); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 129: engine.403 — housing demand counts on entry only; the hood line says demand; the two rent lines out (3 files at $SRC)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" )
echo "PUSHED_AT $(date)"
