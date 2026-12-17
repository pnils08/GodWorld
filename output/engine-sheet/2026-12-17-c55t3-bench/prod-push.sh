#!/bin/bash
# PROD stage 164 + civic.55 T3 visits (10 files, 067fd761c..$SRC) = stage 165; staged tree must equal the bench-proven arm c manifest (bench-pushed-cand.sha256).
#   bash output/engine-sheet/2026-12-17-c55t3-bench/prod-push.sh <commit on main> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/engine-sheet/2026-12-17-c55t3-bench
BASEMAN=$OUT/stage164.sha256; BENCHMAN=$OUT/bench-pushed-cand.sha256; MAN=$OUT/stage165.sha256
MAINREF=067fd761c; NEWFILE=phase05-citizens/mayorVisitEngine.js
FILES=$(git diff --name-only $MAINREF $SRC -- 'phase*' utilities schemas | grep -v '\.test\.js$' | grep -v '\.md$' | sort)
[ "$(echo $FILES | wc -w)" = 10 ] || { echo "want 10 files, got [$FILES] — stop"; exit 1; }
W=/tmp/claude-0/s/933183696639/scratchpad/s165-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 164 — stop"; exit 1; }
echo "PROD pull = stage 164"
for F in $FILES; do
  if [ "$F" = "$NEWFILE" ]; then [ -f "$W/stage/$F" ] && { echo "$F already on PROD — stop"; exit 1; }; mkdir -p "$W/stage/$(dirname $F)"; else [ -f "$W/stage/$F" ] || { echo "$F not on PROD — stop"; exit 1; }; fi
  git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }
done
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; tree "$W/stage" | diff - "$BENCHMAN" | head; exit 1; }
tree "$W/stage" > "$MAN"; echo "10 files vs stage 164 ($SRC); staged tree = the bench manifest (arm c, $(wc -l < "$MAN") files); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 165: civic.55 T3 the Mayor's visits (10 files at $SRC), switch mayorVisitsOn seeded 0" | tail -1 )
echo "PUSHED_AT $(date)"
