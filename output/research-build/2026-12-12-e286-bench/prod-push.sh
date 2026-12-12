#!/bin/bash
# PROD push 2026-12-12 (research-build, approved + sandbox-proven). PROD stage 127 + engine.286 N31, the wake is a turn (the aim)
# (6 GAS files) at the given commit = stage 128. The staged tree must equal the bench manifest SANDBOX 1004 proved (arm g,
# bench-pushed-127-cand.sha256), byte for byte. Adapted from the 12-12 pipeline.133 push.
#   bash output/research-build/2026-12-12-e286-bench/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/research-build/2026-12-12-e286-bench
BASEMAN=/root/GodWorld/output/research-build/2026-12-12-p133-bench/stage127.sha256
BENCHMAN=$OUT/bench-pushed-127-cand.sha256
FILES="phase04-events/generationalEventsEngine.js phase05-citizens/bondEngine.js phase05-citizens/generationalWealthEngine.js phase05-citizens/maneuverEngine.js phase05-citizens/runCareerEngine.js utilities/compressLifeHistory.js"
MAN=$OUT/stage128.sha256
W=/tmp/claude-0/-root-GodWorld/f29b454e-84e2-42aa-8b5a-5db073a29f6e/scratchpad/s128-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 127 — stop"; exit 1; }
echo "PROD pull = stage 127"
for F in $FILES; do git -C /root/GodWorld show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
grep -qF "maneuverPeekAims_" "$W/stage/phase05-citizens/maneuverEngine.js" && grep -qF "RI_COL_AIM" "$W/stage/utilities/compressLifeHistory.js" && grep -qF "home.member" "$W/stage/phase05-citizens/generationalWealthEngine.js" && grep -qF "function tieHoodTableToCity_" "$W/stage/phase03-population/updateNeighborhoodDemographics.js" || { echo "engine.286 / pipeline.133 marker missing — stop"; exit 1; }
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs from stage 127 — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "6" ] || { echo "$CHG files changed, expected 6 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "6 files changed vs stage 127; staged tree = the bench manifest (arm g); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" | sed 's/AKfyc[A-Za-z0-9_-]*/<prod web app>/' )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 128: engine.286 N31 — a stated aim from the wake leans that roll (home, child, partner, work, business, money); inert until a wake writes the word (6 files at $SRC)" | tail -1 | sed 's/AKfyc[A-Za-z0-9_-]*/<prod web app>/' )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" | sed 's/AKfyc[A-Za-z0-9_-]*/<prod web app>/' )
echo "PUSHED_AT $(date)"
