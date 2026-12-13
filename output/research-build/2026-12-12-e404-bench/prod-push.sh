#!/bin/bash
# PROD push 2026-12-12 (research-build; owner "Yes" to going live after the bench; sandbox-proven). PROD stage 130 + engine.404 small
# visits to care (13 changed + 2 new GAS files) at the given commit = stage 131. The staged tree must equal the bench manifest
# SANDBOX 1004 proved (bench-pushed-cand.sha256), byte for byte. Adapted from the engine.286 push.
#   bash output/research-build/2026-12-12-e404-bench/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/research-build/2026-12-12-e404-bench
BASEMAN=/root/GodWorld/output/engine-sheet/2026-12-12-e403-lines/stage130.sha256
BENCHMAN=$OUT/bench-pushed-130-cand.sha256
FILES="phase01-config/engine94SheetContract.js phase01-config/godWorldEngine2.js phase01-config/loadPreviousEvening.js phase02-world-state/loadEventContentLedger.js phase04-events/careJusticeService.js phase04-events/chaosCarsEngine.js phase05-citizens/careVisitEngine.js phase05-citizens/generateCitizensEvents.js phase09-digest/finalizeCycleState.js phase10-persistence/buildCyclePacket.js utilities/careJusticeAccounting.js utilities/careVisitConfig.js utilities/chaosCarsConfig.js utilities/citizenDialMap.js utilities/compressLifeHistory.js"
MAN=$OUT/stage131.sha256
W=/tmp/claude-0/-root-GodWorld/f29b454e-84e2-42aa-8b5a-5db073a29f6e/scratchpad/s131-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 130 — stop"; exit 1; }
echo "PROD pull = stage 130"
for F in $FILES; do mkdir -p "$W/stage/$(dirname $F)"; git -C /root/GodWorld show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
grep -qF "function runCareVisitPass_" "$W/stage/phase05-citizens/careVisitEngine.js" && grep -qF "Phase5-CareVisits" "$W/stage/phase01-config/godWorldEngine2.js" && grep -qF "(hoodCount + 2) * 11" "$W/stage/phase10-persistence/buildCyclePacket.js" && grep -qF "'source:careVisit': 1" "$W/stage/phase02-world-state/loadEventContentLedger.js" || { echo "marker missing — stop"; exit 1; }
[ "$(tree "$W/stage" | wc -l)" = "$(( $(wc -l < "$BASEMAN") + 2 ))" ] || { echo "file count is not stage 130 + 2 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "15 files (13 changed, 2 new) vs stage 130; staged tree = the bench manifest; manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" | sed 's/AKfyc[A-Za-z0-9_-]*/<prod web app>/' )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 131: engine.404 small visits to care — the city's weekly count of people treated and sent home, followed residents drawn from it; the small ambulance call off the illness mark (15 files at $SRC)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" | sed 's/AKfyc[A-Za-z0-9_-]*/<prod web app>/' )
echo "PUSHED_AT $(date)"
