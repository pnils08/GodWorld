#!/bin/bash
# PROD push (research-build, ruled + sandbox-run). PROD stage 137 + engine.400, the crime record true-up
# (8 GAS files) at the given commit = stage 138. The staged tree must equal the bench manifest SANDBOX 1004 ran (arm b), byte for byte.
#   bash output/research-build/2026-12-12-e400-bench/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/research-build/2026-12-12-e400-bench
BASEMAN=$OUT/stage137.sha256
BENCHMAN=$OUT/bench-pushed-cand.sha256
FILES="phase01-config/godWorldEngine2.js phase03-population/updateCrimeMetrics.js phase04-events/careJusticeService.js phase05-citizens/judicialLifecycle.js phase05-citizens/runConductEngine.js phase10-persistence/buildCyclePacket.js utilities/careJusticeAccounting.js utilities/ensureCrimeMetrics.js"
MAN=$OUT/stage138.sha256
W=/tmp/claude-0/-root-GodWorld/44f4ce3f-b84f-44ad-907d-942722bc2f35/scratchpad/s138-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 137 — stop"; exit 1; }
echo "PROD pull = stage 137"
for F in $FILES; do mkdir -p "$W/stage/$(dirname $F)"; git -C /root/GodWorld show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
grep -qF "function crimeAddCitizenIncident_" "$W/stage/phase03-population/updateCrimeMetrics.js" && grep -qF "'ModelShortBy'" "$W/stage/utilities/careJusticeAccounting.js" && grep -qF "COURT_KIND_FINE_LEVEL_" "$W/stage/phase05-citizens/judicialLifecycle.js" || { echo "engine.400 marker — stop"; exit 1; }
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs from stage 137 — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "8" ] || { echo "$CHG files changed, expected 8 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "8 files changed vs stage 137; staged tree = the bench manifest (arm b); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 138: engine.400 — crime kinds on Crime_Metrics, a followed citizen's own crime counted (and may be cleared into a case), unnamed charges fined by kind, census marks short weeks, dead crime helpers out (8 files at $SRC)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" )
echo "PUSHED_AT $(date)"
