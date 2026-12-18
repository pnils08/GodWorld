#!/bin/bash
# stage 167 + engine.396 schools (5 files) = stage 168; staged tree must equal bench arm b (bench-pushed-cand.sha256).
#   bash output/research-build/2026-12-17-e396-bench/prod-push.sh <commit on main> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/research-build/2026-12-17-e396-bench
BASEMAN=$OUT/stage167.sha256
BENCHMAN=$OUT/bench-pushed-cand.sha256
FILES="phase01-config/engine94SheetContract.js phase02-world-state/applyInitiativeImplementationEffects.js phase03-population/updateNeighborhoodDemographics.js phase05-citizens/educationCareerEngine.js phase05-citizens/generationalWealthEngine.js"
MAN=$OUT/stage168.sha256
W=/tmp/claude-0/s/785900623365/scratchpad/s168-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 167 — stop"; exit 1; }
echo "PROD pull = stage 167"
for F in $FILES; do [ -f "$W/stage/$F" ] || { echo "$F not on PROD — stop"; exit 1; }; git -C /root/GodWorld show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count is not stage 167's — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "5 files vs stage 167; staged tree = the bench manifest (arm b); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 168: engine.396 schools: no city payment, private bill line, every child reads the hood (5 files at $SRC)" | tail -1 )
echo "PUSHED_AT $(date)"
