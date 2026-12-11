#!/bin/bash
# PROD push 2026-12-10 (research-build, standing go: sandbox-proven). PROD stage 115 + engine.395 (8 GAS files) at the
# given commit = stage 116. The staged tree must equal the bench manifest SANDBOX 1004 proved (arm b), byte for byte.
# Adapted from ../2026-12-10-e394-prod/prod-push.sh.
#   bash output/research-build/2026-12-10-e395-prod/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/research-build/2026-12-10-e395-prod
BASEMAN=/root/GodWorld/output/research-build/2026-12-10-e394-prod/stage115.sha256
BENCHMAN=/root/GodWorld/output/research-build/2026-12-10-e395-bench/bench-pushed-cand.sha256
FILES="phase02-world-state/loadEventContentLedger.js phase03-population/updateCrimeMetrics.js phase04-events/chaosCarsEngine.js phase05-citizens/bondEngine.js phase05-citizens/generateCitizensEvents.js phase07-evening-media/buildContractSeeds.js phase09-digest/finalizeCycleState.js utilities/chaosCarsConfig.js"
MAN=$OUT/stage116.sha256
W=/tmp/claude-0/-root-GodWorld/fc23f525-898f-41a8-896f-cc47969b60f6/scratchpad/s116-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 115 — stop"; exit 1; }
echo "PROD pull = stage 115"
for F in $FILES; do mkdir -p "$W/stage/$(dirname $F)"; git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
for F in $FILES; do grep -qF "engine.395" "$W/stage/$F" || { echo "engine.395 marker missing in $F — stop"; exit 1; }; done
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs from stage 115 — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "8" ] || { echo "$CHG files changed, expected 8 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "8 files changed vs stage 115; staged tree = the bench manifest (arm b); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 116: engine.395 — chaos reaches the right desk; chaos lines from the line library (8 files at $SRC)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" )
echo "PUSHED_AT $(date)"
