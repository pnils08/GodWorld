#!/bin/bash
# PROD push 2026-12-10 (research-build, standing go: sandbox-proven). PROD stage 112 + engine.391 (17 GAS files) at the
# given commit = stage 113. The staged tree must equal the bench manifest SANDBOX 1004 @327 proved, byte for byte.
# Adapted from output/research-build/2026-12-09-e387-prod/prod-push.sh. 16 files overlaid + 1 new (citizenScandal.js).
#   bash output/research-build/2026-12-10-e391-prod/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/research-build/2026-12-10-e391-prod
BASEMAN=/root/GodWorld/output/engine-sheet/2026-12-09-e380-prod/stage112.sha256
BENCHMAN=/root/GodWorld/output/research-build/2026-12-10-e391-bench/bench-pushed-cand.sha256
FILES="phase01-config/engine94SheetContract.js phase01-config/godWorldEngine2.js phase02-world-state/loadEventContentLedger.js phase03-population/updateCityTier.js phase04-events/chaosCarsEngine.js phase05-citizens/casinoLedgerEngine.js phase05-citizens/generateCitizensEvents.js phase05-citizens/judicialLifecycle.js phase05-citizens/processAdvancementIntake.js phase05-citizens/runConductEngine.js phase07-evening-media/buildEveningFamous.js phase07-evening-media/citizenScandal.js phase07-evening-media/culturalLedger.js phase07-evening-media/updateMediaSpread.js phase07-evening-media/updateTrendTrajectory.js phase10-persistence/recordMediaLedger.js utilities/utilityFunctions.js"
MAN=$OUT/stage113.sha256
W=/tmp/claude-0/-root-GodWorld/5583081f-9191-454a-9a97-e5dbbabc3a7e/scratchpad/s113-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 112 — stop"; exit 1; }
echo "PROD pull = stage 112"
for F in $FILES; do mkdir -p "$W/stage/$(dirname $F)"; git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
for F in $FILES; do grep -qF "engine.391" "$W/stage/$F" || { echo "engine.391 marker missing in $F — stop"; exit 1; }; done
[ "$(tree "$W/stage" | wc -l)" = "$(( $(wc -l < "$BASEMAN") + 1 ))" ] || { echo "file count is not stage 112 + 1 — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "16" ] || { echo "$CHG existing files changed, expected 16 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "16 files changed + 1 new vs stage 112; staged tree = the bench manifest (@327); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 113: engine.391 — who the night sees: fame-weighted night draw, airing pilots in it, the world sets the count, a dial-weighted scandal on a fact already on the record (pillars and minors out), fame helpers from the flushed score (17 files at $SRC)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" )
echo "PUSHED_AT $(date)"
