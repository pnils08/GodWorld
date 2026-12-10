#!/bin/bash
# PROD push 2026-12-09 (engine-sheet, standing go: sandbox-proven). PROD stage 110 + engine.380 (7 changed GAS files + the new
# utilities/workLines.js) at the given commit = stage 111. The staged tree must equal the manifest SANDBOX 1004 @321 proved.
# Adapted from research-build's output/research-build/2026-12-09-e387-prod/prod-push.sh.
#   bash output/engine-sheet/2026-12-09-e380-prod/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/engine-sheet/2026-12-09-e380-prod
BASEMAN=/root/GodWorld/output/research-build/2026-12-09-e387-prod/stage110.sha256
BENCHMAN=/root/GodWorld/output/engine-sheet/2026-12-09-e380-bench/bench-pushed-cand.sha256
FILES="phase02-world-state/loadEventContentLedger.js phase05-citizens/applyGameNightMoments.js phase05-citizens/educationCareerEngine.js phase05-citizens/generateCitizensEvents.js phase05-citizens/runCareerEngine.js phase05-citizens/runConductEngine.js phase05-citizens/runYouthEngine.js utilities/workLines.js"
MAN=$OUT/stage111.sha256
W=/tmp/claude-0/-root-GodWorld/c3883ff5-5b5e-463c-9710-0db2a3c354ee/scratchpad/s111-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 110 — stop"; exit 1; }
echo "PROD pull = stage 110"
for F in $FILES; do mkdir -p "$W/stage/$(dirname $F)"; git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
for F in $FILES; do grep -qF "engine.380" "$W/stage/$F" || { echo "engine.380 marker missing in $F — stop"; exit 1; }; done
[ "$(tree "$W/stage" | wc -l)" = "$(( $(wc -l < "$BASEMAN") + 1 ))" ] || { echo "file count is not stage 110 + 1 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "7 files changed + 1 new vs stage 110; staged tree = the bench manifest (@321); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 111: engine.380 — work lines know the job: boss / coworker / shift / paycheck lines for ledger and off-ledger jobs, workplace lines for anyone who works, teen first-job lines only with a job, the coming-of-age line names the employer, the career log names the real employer, ECL employerclass + clock terms and \$EMPLOYER (8 files at $SRC)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" )
echo "PUSHED_AT $(date)"
