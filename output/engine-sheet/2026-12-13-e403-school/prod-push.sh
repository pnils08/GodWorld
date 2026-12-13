#!/bin/bash
# PROD push (engine-sheet, ruled + sandbox-run). PROD stage 138 + engine.403, the housing number out of school drift and quality of life
# (4 GAS files) at the given commit = stage 139. The staged tree must equal the bench manifest SANDBOX 1004 ran (arm s), byte for byte.
#   bash output/engine-sheet/2026-12-13-e403-school/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/engine-sheet/2026-12-13-e403-school
BASEMAN=$OUT/stage138.sha256
BENCHMAN=$OUT/bench-pushed-cand.sha256
FILES="phase01-config/engine94SheetContract.js phase03-population/updateCrimeMetrics.js phase03-population/updateNeighborhoodDemographics.js phase05-citizens/generateCitizensEvents.js"
MAN=$OUT/stage139.sha256
W=/tmp/claude-0/-root-GodWorld/78a411b0-b9fd-4a70-8b8d-efa0ba9dab0c/scratchpad/s139-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 138 — stop"; exit 1; }
echo "PROD pull = stage 138"
for F in $FILES; do mkdir -p "$W/stage/$(dirname $F)"; git -C /root/GodWorld show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
! grep -qF "schoolPressureWeight', 0.2" "$W/stage/phase01-config/engine94SheetContract.js" && ! grep -qF "cfg.pressureWeight" "$W/stage/phase03-population/updateNeighborhoodDemographics.js" && ! grep -qF "housing: 0.10" "$W/stage/phase03-population/updateCrimeMetrics.js" || { echo "school marker — stop"; exit 1; }
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs from stage 138 — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "4" ] || { echo "$CHG files changed, expected 4 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "4 files changed vs stage 138; staged tree = the bench manifest (arm s); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 139: engine.403 — the housing number no longer moves a hood's schools or its quality of life; the school dial and the QoL housing lines are gone (4 files at $SRC)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" )
echo "PUSHED_AT $(date)"
