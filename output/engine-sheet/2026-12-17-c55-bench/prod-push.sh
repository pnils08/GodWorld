#!/bin/bash
# stage 160 + civic.55 T1 (4 files) = stage 161; staged tree must equal bench arm b (bench-pushed-cand.sha256).
#   bash output/engine-sheet/2026-12-17-c55-bench/prod-push.sh <commit on main> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/engine-sheet/2026-12-17-c55-bench
BASEMAN=$OUT/stage160.sha256
BENCHMAN=$OUT/bench-pushed-cand.sha256
FILES="phase01-config/engine94SheetContract.js phase02-world-state/applyInitiativeImplementationEffects.js phase05-citizens/civicInitiativeEngine.js phase05-citizens/updateCivicApprovalRatings.js"
MAN=$OUT/stage161.sha256
W=/tmp/claude-0/s/883517198519/scratchpad/s161-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 160 — stop"; exit 1; }
echo "PROD pull = stage 160"
for F in $FILES; do [ -f "$W/stage/$F" ] || { echo "$F not on PROD — stop"; exit 1; }; git -C /root/GodWorld show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count is not stage 160's — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "4 files vs stage 160; staged tree = the bench manifest (arm b); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 161: civic.55 T1 the Mayor signs or vetoes a passed motion; override vote; switch seeded off (4 files at $SRC)" | tail -1 )
echo "PUSHED_AT $(date)"
