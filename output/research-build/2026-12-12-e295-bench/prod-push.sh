#!/bin/bash
# PROD push 2026-12-12 (research-build, approved + sandbox-proven). PROD stage 125 + engine.295 club books and the owner's loss
# (2 GAS files) at the given commit = stage 126. The staged tree must equal the bench manifest SANDBOX 1004 proved (arm 5,
# bench-pushed-fix.sha256), byte for byte. Adapted from the 12-11 engine.403 step 1 push.
#   bash output/research-build/2026-12-12-e295-bench/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/research-build/2026-12-12-e295-bench
BASEMAN=$OUT/stage125.sha256
BENCHMAN=$OUT/bench-pushed-fix.sha256
FILES="phase05-citizens/applyBusinessDynamics.js phase05-citizens/generationalWealthEngine.js"
MAN=$OUT/stage126.sha256
W=/tmp/claude-0/-root-GodWorld/f29b454e-84e2-42aa-8b5a-5db073a29f6e/scratchpad/s126-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 125 — stop"; exit 1; }
echo "PROD pull = stage 125"
for F in $FILES; do git -C /root/GodWorld show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
grep -qF "atClubName" "$W/stage/phase05-citizens/generationalWealthEngine.js" && grep -qF "engine.295 club books:" "$W/stage/phase05-citizens/generationalWealthEngine.js" && grep -qF "clubTerm" "$W/stage/phase05-citizens/applyBusinessDynamics.js" || { echo "engine.295 marker missing — stop"; exit 1; }
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs from stage 125 — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "2" ] || { echo "$CHG files changed, expected 2 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "2 files changed vs stage 125; staged tree = the bench manifest (arm 5); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" | sed 's/AKfyc[A-Za-z0-9_-]*/<prod web app>/' )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 126: engine.295 — a club's books read from the people it pays and its running costs; a heritage owner's loss comes out of the fortune; a club takes its own game week (2 files at $SRC)" | tail -1 | sed 's/AKfyc[A-Za-z0-9_-]*/<prod web app>/' )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" | sed 's/AKfyc[A-Za-z0-9_-]*/<prod web app>/' )
echo "PUSHED_AT $(date)"
