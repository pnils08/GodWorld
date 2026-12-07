#!/bin/bash
# PROD push 2026-12-07, builder: "Push to live". PROD stage 102 + one file: phase05-citizens/generationalWealthEngine.js
# = stage 102's copy + the engine.370 owner-pay hunk only (candidate.js; engine.377's lines in the same file on main are NOT in it).
set -euo pipefail
cd /root/GodWorld
DRY=${1:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
OUT=/root/GodWorld/output/engine-sheet/2026-12-07-e370-owner-pay
BASEMAN=/root/GodWorld/output/engine-sheet/2026-12-06-prod-push/stage102.sha256
F=phase05-citizens/generationalWealthEngine.js
MAN=$OUT/stage103.sha256
W=$(mktemp -d); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 102 — stop"; exit 1; }
echo "PROD pull = stage 102"
cp "$OUT/candidate.js" "$W/stage/$F"; node --check "$W/stage/$F" || { echo "does not parse — stop"; exit 1; }
grep -qF "var ownerPay = { rows: [], total: [], names: [] };" "$W/stage/$F" || { echo "engine.370 marker missing — stop"; exit 1; }
grep -qF "engine.377" "$W/stage/$F" && { echo "engine.377 lines present — stop"; exit 1; }
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "1" ] || { echo "$CHG files changed, expected one — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "1 file changed vs stage 102; manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
