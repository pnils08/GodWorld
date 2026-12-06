#!/bin/bash
# PROD push 2026-12-06, builder: "No sandbox needed, push it all" / "push live". PROD stage 101 + the nine files at
# HEAD carrying the engine batch (c23e83805 + 7ed857810: engine.362, 322, 214 8b, 323 T1) and engine.354 (378c0f239 + a3f315c7c).
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
OUT=/root/GodWorld/output/engine-sheet/2026-12-06-prod-push
BASEMAN=/root/GodWorld/output/engine-sheet/2026-12-05-gec101-bench/gec101-prod.sha256
FILES="phase01-config/godWorldEngine2.js phase02-world-state/applyInitiativeImplementationEffects.js phase05-citizens/civicInitiativeEngine.js phase05-citizens/educationCareerEngine.js phase05-citizens/generateCitizensEvents.js phase05-citizens/processAdvancementIntake.js phase05-citizens/runCareerEngine.js phase05-citizens/updateCivicApprovalRatings.js phase07-evening-media/culturalLedger.js"
MAN=$OUT/stage102.sha256
W=$(mktemp -d); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 101 — stop"; exit 1; }
echo "PROD pull = stage 101"
for F in $FILES; do git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
grep -qF "function roleTagFor_(" "$W/stage/phase05-citizens/educationCareerEngine.js" && grep -qF "((Number(cycle) - 1) % 52) === 0" "$W/stage/phase05-citizens/educationCareerEngine.js" || { echo "engine.354 marker missing — stop"; exit 1; }
grep -qF "function spotShut_(sp)" "$W/stage/phase05-citizens/generateCitizensEvents.js" || { echo "batch marker missing — stop"; exit 1; }
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "9" ] || { echo "$CHG files changed, expected nine — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "9 files changed vs stage 101; manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
