#!/bin/bash
# PROD push 2026-12-07, builder: "Push to live". PROD stage 103 + the five engine.377 files at HEAD:
# retirement sets Status Retired (generationalEventsEngine, judicialLifecycle) + the 15 faith titles keep every role rule
# (generationalWealthEngine, updateCivicApprovalRatings, bondEngine). Base manifest = stage 103.
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
OUT=/root/GodWorld/output/research-build/2026-12-07-e377-prod
BASEMAN=/root/GodWorld/output/engine-sheet/2026-12-07-e370-owner-pay/stage103.sha256
FILES="phase04-events/generationalEventsEngine.js phase05-citizens/judicialLifecycle.js phase05-citizens/generationalWealthEngine.js phase05-citizens/updateCivicApprovalRatings.js phase05-citizens/bondEngine.js"
MAN=$OUT/stage104.sha256
W=$(mktemp -d); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 103 — stop"; exit 1; }
echo "PROD pull = stage 103"
for F in $FILES; do git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
grep -qF "var ownerPay = { rows: [], total: [], names: [] };" "$W/stage/phase05-citizens/generationalWealthEngine.js" || { echo "engine.370 hunk missing (would undo stage 103) — stop"; exit 1; }
grep -qF "engine.377" "$W/stage/phase04-events/generationalEventsEngine.js" || { echo "engine.377 marker missing — stop"; exit 1; }
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "5" ] || { echo "$CHG files changed, expected five — stop"; exit 1; }
for F in $FILES; do echo "== $F"; diff <(cd "$W/pullback" 2>/dev/null; true) /dev/null >/dev/null; done >/dev/null
tree "$W/stage" > "$MAN"; echo "5 files changed vs stage 103; manifest $MAN"
echo "$W" > "$OUT/.lastwork"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
