#!/bin/bash
# PROD push 2026-12-09 (research-build, standing go: sandbox-proven). PROD stage 108 + engine.386 (three GAS files) at the
# given commit = stage 109. The staged tree must equal the bench manifest SANDBOX 1004 @307 proved, byte for byte.
# Adapted from output/engine-sheet/2026-12-09-e389-hold-prod/prod-push.sh.
#   bash output/research-build/2026-12-09-e386-prod/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/research-build/2026-12-09-e386-prod
BASEMAN=/root/GodWorld/output/engine-sheet/2026-12-09-e389-hold-prod/stage108.sha256
BENCHMAN=/root/GodWorld/output/research-build/2026-12-09-e386-bench/bench-pushed-candidate.sha256
FILES="phase02-world-state/applyInitiativeImplementationEffects.js phase05-citizens/applyBusinessDynamics.js phase05-citizens/generationalWealthEngine.js"
MAN=$OUT/stage109.sha256
W=/tmp/claude-0/-root-GodWorld/3534cf63-49bd-44f6-b912-884ff31f341e/scratchpad/s109-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 108 — stop"; exit 1; }
echo "PROD pull = stage 108"
for F in $FILES; do git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
for F in $FILES; do grep -qF "engine.386" "$W/stage/$F" || { echo "engine.386 marker missing in $F — stop"; exit 1; }; done
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "3" ] || { echo "$CHG files changed, expected three — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "3 files changed vs stage 108; staged tree = the bench manifest (@307); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 109: engine.386 — on tax day the business tax leaves each firm's Annual_Revenue; the BUSINESS-TAX row is the sum of the firms' debits (3 files at $SRC)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" )
echo "PUSHED_AT $(date)"
