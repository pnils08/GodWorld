#!/bin/bash
# PROD push (engine-sheet, sandbox-run). PROD stage 142 + infrastructure.19 who was seen: a night sighting keeps the seen citizen id and the
# sighter line carries seen:<POPID> (3 GAS files) at the given commit = stage 143. The staged tree must equal the bench manifest SANDBOX 1004 ran (arm b), byte for byte.
#   bash output/engine-sheet/2026-12-13-i19-seen/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/engine-sheet/2026-12-13-i19-seen
BASEMAN=$OUT/stage142.sha256
BENCHMAN=$OUT/bench-pushed-cand.sha256
FILES="phase05-citizens/generateCitizensEvents.js phase07-evening-media/buildEveningFamous.js phase09-digest/finalizeCycleState.js"
MAN=$OUT/stage143.sha256
W=/tmp/claude-0/-root-GodWorld/0daa4868-9ce2-4fa6-b16e-87b0843e850e/scratchpad/s143-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 142 — stop"; exit 1; }
echo "PROD pull = stage 142"
for F in $FILES; do mkdir -p "$W/stage/$(dirname $F)"; git -C /root/GodWorld show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
grep -qF "fsTags.push(\"seen:\" + fsPop)" "$W/stage/phase05-citizens/generateCitizensEvents.js" && grep -qF "if (entPop) sighting.pop = entPop;" "$W/stage/phase07-evening-media/buildEveningFamous.js" && grep -qF "if (fsPopCarry) fsCarry.pop = fsPopCarry;" "$W/stage/phase09-digest/finalizeCycleState.js" || { echo "who-was-seen marker missing — stop"; exit 1; }
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs from stage 142 — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "3" ] || { echo "$CHG files changed, expected 3 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "3 files changed vs stage 142; staged tree = the bench manifest (arm b); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 143: infrastructure.19 who was seen — a night sighting keeps the seen citizen id; the sighter line carries seen:<POPID> (3 files at $SRC)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" )
echo "PUSHED_AT $(date)"
