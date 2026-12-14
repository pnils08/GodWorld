#!/bin/bash
# stage 150 + engine.390 (26 files, one new: utilities/unemployment.js) = stage 151; staged tree must equal bench arm b (bench-pushed-cand.sha256).
#   bash output/engine-sheet/2026-12-14-e390-rebench/prod-push.sh <commit on main> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/engine-sheet/2026-12-14-e390-rebench
BASEMAN=/root/GodWorld/output/engine-sheet/2026-12-14-e408-bench/stage150.sha256
BENCHMAN=$OUT/bench-pushed-cand.sha256
FILES="phase01-config/canonNeighborhoodLoader.js phase01-config/engine94SheetContract.js phase01-config/godWorldEngine2.js phase02-world-state/loadEventContentLedger.js phase04-events/chaosCarsEngine.js phase04-events/generationalEventsEngine.js phase05-citizens/applyGameNightMoments.js phase05-citizens/bondEngine.js phase05-citizens/casinoLedgerEngine.js phase05-citizens/checkForPromotions.js phase05-citizens/citizenContextBuilder.js phase05-citizens/educationCareerEngine.js phase05-citizens/generateCitizensEvents.js phase05-citizens/generationalWealthEngine.js phase05-citizens/householdFormationEngine.js phase05-citizens/judicialLifecycle.js phase05-citizens/migrationTrackingEngine.js phase05-citizens/processAdvancementIntake.js phase05-citizens/runCareerEngine.js phase05-citizens/runConductEngine.js phase05-citizens/runEducationEngine.js phase07-evening-media/buildEveningFamous.js utilities/archiveCitizenExits.js utilities/citizenDialMap.js utilities/unemployment.js utilities/workLines.js "
MAN=$OUT/stage151.sha256
W=/tmp/claude-0/-root-GodWorld/383ed0ca-66e9-46a8-9faa-74c20d407c6e/scratchpad/s151-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 150 — stop"; exit 1; }
echo "PROD pull = stage 150"
[ -f "$W/stage/utilities/unemployment.js" ] && { echo "utilities/unemployment.js already on PROD — stop"; exit 1; }
for F in $FILES; do mkdir -p "$W/stage/$(dirname $F)"; git -C /root/GodWorld show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; grep -qF "engine.390" "$W/stage/$F" || { echo "marker missing in $F — stop"; exit 1; }; done
[ "$(tree "$W/stage" | wc -l)" = "$(($(wc -l < "$BASEMAN") + 1))" ] || { echo "file count is not stage 150 + 1 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "26 files (1 new) vs stage 150; staged tree = the bench manifest (arm b); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 151: engine.390 — unemployed is a status (26 files at $SRC; catch-up at C122 via World_Config)" | tail -1 )
echo "PUSHED_AT $(date)"
