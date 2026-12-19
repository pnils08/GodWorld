#!/bin/bash
# PROD stage 172 + engine.413 Leg 3 Part A (1 file, the two Leg 3 commits' own diff applied as a patch to PROD's copy — the bench did the same) = stage 173;
# the staged tree must equal the bench-proven manifest (bench-pushed-cand.sha256, round 2).
#   bash output/engine-sheet/2026-12-18-e413-leg3-bench/prod-push.sh <commit on main> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/engine-sheet/2026-12-18-e413-leg3-bench
BASEMAN=$OUT/stage172.sha256; BENCHMAN=$OUT/bench-pushed-cand.sha256; MAN=$OUT/stage173.sha256
MAINREF=6589b10a3^
FILES=$(git diff --name-only $MAINREF $SRC -- 'phase*' utilities schemas | grep -v '\.test\.js$' | grep -v '\.md$' | sort)
[ "$(echo $FILES | wc -w)" = 1 ] || { echo "want 1 file, got [$FILES] — stop"; exit 1; }
W=/tmp/claude-0/s/602824615480/scratchpad/s173-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 172 — stop"; exit 1; }
echo "PROD pull = stage 172"
for F in $FILES; do git diff "$MAINREF" "$SRC" -- "$F" | patch -s --no-backup-if-mismatch -p1 -d "$W/stage" || { echo "diff for $F does not apply — stop"; exit 1; }; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
find "$W/stage" -name '*.rej' -o -name '*.orig' | grep -q . && { echo "patch rejects — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; tree "$W/stage" | diff - "$BENCHMAN" | head; exit 1; }
tree "$W/stage" > "$MAN"; echo "1 file vs stage 172 ($SRC); staged tree = the bench manifest ($(wc -l < "$MAN") files); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 173: engine.413 Leg 3 Part A - age steps inside the teen band (1 file at $SRC)" | tail -1 )
( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" )
echo "PUSHED_AT $(date)"
