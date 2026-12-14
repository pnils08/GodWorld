#!/bin/bash
# PROD push (research-build, ruled + sandbox-run). PROD stage 141 + infrastructure.22, the swallowed-error candidate
# (12 GAS files) at the given commit = stage 142. The staged tree must equal the bench manifest SANDBOX 1004 ran (arm b), byte for byte.
#   bash output/research-build/2026-12-13-i22b-bench/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/research-build/2026-12-13-i22b-bench
BASEMAN=$OUT/stage141.sha256
BENCHMAN=$OUT/bench-pushed-cand.sha256
FILES="phase01-config/advanceSimulationCalendar.js phase01-config/loadPreviousEvening.js phase02-world-state/applySportsSeason.js phase02-world-state/loadNeighborhoodState.js phase04-events/generationalEventsEngine.js phase07-evening-media/buildContractSeeds.js phase08-v3-chicago/v3Integration.js phase09-digest/finalizeCycleState.js phase10-persistence/recordMediaLedger.js phase10-persistence/recordWorldEventsv25.js phase10-persistence/recordWorldEventsv3.js utilities/utilityFunctions.js"
MAN=$OUT/stage142.sha256
W=/tmp/claude-0/-root-GodWorld/44f4ce3f-b84f-44ad-907d-942722bc2f35/scratchpad/s142-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 141 — stop"; exit 1; }
echo "PROD pull = stage 141"
for F in $FILES; do mkdir -p "$W/stage/$(dirname $F)"; git -C /root/GodWorld show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
grep -qF "kidsUnread" "$W/stage/phase04-events/generationalEventsEngine.js" && grep -qF "Phase10-CycleState" "$W/stage/phase09-digest/finalizeCycleState.js" || { echo "swallowed-error marker — stop"; exit 1; }
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs from stage 141 — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "12" ] || { echo "$CHG files changed, expected 12 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "12 files changed vs stage 141; staged tree = the bench manifest (arm b); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 142: infrastructure.22 — engine failures that vanished now log to Engine_Errors; named throws on present tabs; a corrupt children / members list is kept, not overwritten (12 files at $SRC)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" )
echo "PUSHED_AT $(date)"
