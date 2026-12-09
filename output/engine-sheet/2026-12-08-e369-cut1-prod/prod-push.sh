#!/bin/bash
# PROD push 2026-12-08 (engine-sheet, standing go: sandbox-proven). PROD stage 104 + the four engine.369 Cut 1 files at
# the given commit. The staged tree must equal the bench manifest SANDBOX 1004 @299 proved, byte for byte.
#   bash output/engine-sheet/2026-12-08-e369-cut1-prod/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
OUT=/root/GodWorld/output/engine-sheet/2026-12-08-e369-cut1-prod
BASEMAN=/root/GodWorld/output/research-build/2026-12-07-e377-prod/stage104.sha256
BENCHMAN=/root/GodWorld/output/engine-sheet/2026-12-08-e369-cut1-bench/bench-pushed.sha256
FILES="phase02-world-state/commuteFlowEngine.js phase05-citizens/educationCareerEngine.js phase05-citizens/generateCitizensEvents.js phase05-citizens/generationalWealthEngine.js"
MAN=$OUT/stage105.sha256
W=/tmp/claude-0/-root-GodWorld/b66077d7-54ac-417b-99f9-018a74605b06/scratchpad/s105-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 104 — stop"; exit 1; }
echo "PROD pull = stage 104"
for F in $FILES; do git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
for F in phase02-world-state/commuteFlowEngine.js phase05-citizens/educationCareerEngine.js phase05-citizens/generateCitizensEvents.js; do
  grep -qF "engine.369 Cut 1" "$W/stage/$F" || { echo "engine.369 marker missing in $F — stop"; exit 1; }; done
grep -qF "engine.377 agy fold (2026-12-07): only an Active citizen retires" "$W/stage/phase04-events/generationalEventsEngine.js" || { echo "engine.377 marker missing — stop"; exit 1; }
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "4" ] || { echo "$CHG files changed, expected four — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "4 files changed vs stage 104; staged tree = the bench manifest (@299); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
echo "$W" > "$OUT/.lastwork"
