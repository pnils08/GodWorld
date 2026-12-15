#!/bin/bash
# stage 151 + engine.393 (19 files, one new: utilities/careRule.js) = stage 152; staged tree must equal bench arm b (bench-pushed-cand.sha256).
#   bash output/engine-sheet/2026-12-14-e393-bench/prod-push.sh <commit on main> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/engine-sheet/2026-12-14-e393-bench
BASEMAN=/root/GodWorld/output/engine-sheet/2026-12-14-e390-rebench/stage151.sha256
BENCHMAN=$OUT/bench-pushed-cand.sha256
FILES="phase01-config/engine94SheetContract.js phase01-config/godWorldEngine2.js phase02-world-state/loadEventContentLedger.js phase04-events/generateGameModeMicroEvents.js phase04-events/generateGenericCitizenMicroEvent.js phase05-citizens/applyGameNightMoments.js phase05-citizens/bondEngine.js phase05-citizens/generateCitizensEvents.js phase05-citizens/generateCivicModeEvents.js phase05-citizens/generateMediaModeEvents.js phase05-citizens/maneuverEngine.js phase05-citizens/runCareerEngine.js phase05-citizens/runConductEngine.js phase05-citizens/runEducationEngine.js phase05-citizens/runHouseholdEngine.js phase05-citizens/runNeighborhoodEngine.js phase05-citizens/runRelationshipEngine.js phase07-evening-media/mediaFeedbackEngine.js utilities/careRule.js"
MAN=$OUT/stage152.sha256
W=/tmp/claude-0/-root-GodWorld/383ed0ca-66e9-46a8-9faa-74c20d407c6e/scratchpad/s152-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 151 — stop"; exit 1; }
echo "PROD pull = stage 151"
[ -f "$W/stage/utilities/careRule.js" ] && { echo "utilities/careRule.js already on PROD — stop"; exit 1; }
for F in $FILES; do mkdir -p "$W/stage/$(dirname $F)"; git -C /root/GodWorld show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
[ "$(tree "$W/stage" | wc -l)" = "$(($(wc -l < "$BASEMAN") + 1))" ] || { echo "file count is not stage 151 + 1 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "19 files (1 new) vs stage 151; staged tree = the bench manifest (arm b); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 152: engine.393 — line library with weight, switch off (19 files at $SRC)" | tail -1 )
echo "PUSHED_AT $(date)"
