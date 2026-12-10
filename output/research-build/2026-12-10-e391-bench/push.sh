#!/bin/bash
# engine.391 Task 4 bench (research-build, 2026-12-10). Adapted from engine-sheet's ../../engine-sheet/2026-12-09-e380-bench/push.sh.
# BENCH ONLY (SANDBOX 1004).  bash push.sh base|cand [--dry-run]
#   base = a fresh PROD pull (must equal stage112.sha256), pushed as is.
#   cand = PROD + the 17 engine files engine.391 changes at $COMMIT (branch e391): 16 overlaid + 1 NEW
#          (phase07-evening-media/citizenScandal.js, the only file allowed beyond stage 112's list). PROD must equal
#          main in the 16 changed files.
# Push to the bench script, pull back, require byte equality with the staged manifest, cut a bench version.
set -euo pipefail
MODE=${1:?base|cand}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
WT=/root/GodWorld-e391; COMMIT=a262be8f7; MAINREF=main
NEWFILE=phase07-evening-media/citizenScandal.js
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/research-build/2026-12-10-e391-bench
STAGE=$OUT/stage112.sha256
MAN=$OUT/bench-pushed-$MODE.sha256
case $MODE in
  base) DESC="bench = PROD stage 112 (engine.391 Task 4 arm a), 2026-12-10" ;;
  cand) DESC="bench = stage 112 + engine.391 who the night sees (17 files at $COMMIT), Task 4 arms b/c" ;;
  *) echo "mode"; exit 1 ;;
esac
FILES=""; [ "$MODE" = cand ] && FILES=$(git -C $WT diff --name-only $MAINREF $COMMIT -- 'phase*' utilities lib schemas | grep -v '\.test\.js$' | grep -v '\.md$' | sort | tr '\n' ' ')
echo "MODE $MODE COMMIT $COMMIT FILES [$FILES]"
[ "$MODE" = base ] || [ "$(echo $FILES | wc -w)" = 17 ] || { echo "expected 17 engine files, got [$FILES] — stop"; exit 1; }
W=/tmp/claude-0/-root-GodWorld/5583081f-9191-454a-9a97-e5dbbabc3a7e/scratchpad/e391-$MODE-$(date +%s); mkdir -p "$W/stage" "$W/pullback"; echo "STAGE_DIR $W/stage"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" > "$OUT/prod-pull-$MODE.sha256"
diff -q "$OUT/prod-pull-$MODE.sha256" "$STAGE" >/dev/null || { echo "PROD pull != stage112.sha256 — stop"; exit 1; }
echo "PROD pull = stage 112 ($(wc -l < "$STAGE") files)"
for f in $FILES; do
  [ "$f" = "$NEWFILE" ] && { [ -f "$W/stage/$f" ] && { echo "$f already in PROD — stop"; exit 1; }; continue; }
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  git -C /root/GodWorld show "$MAINREF:$f" | cmp -s - "$W/stage/$f" || { echo "PROD $f != $MAINREF — stop"; exit 1; }
done
if [ "$MODE" = cand ]; then echo "PROD = $MAINREF in the 16 changed files; $NEWFILE new"; fi
for f in $FILES; do mkdir -p "$W/stage/$(dirname $f)"; git -C $WT show "$COMMIT:$f" > "$W/stage/$f"; done
tree "$W/stage" > "$MAN"
WANTLIST=$(awk '{print $2}' "$STAGE"; if [ "$MODE" = cand ]; then echo "./$NEWFILE"; fi)
[ "$(echo "$WANTLIST" | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list != stage112 (+ $NEWFILE for cand) — stop"; exit 1; }
DIFFS=$( { diff <(sort -k2 "$STAGE") <(sort -k2 "$MAN") || true; } | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
[ "$(echo $DIFFS)" = "$(echo $FILES)" ] || { echo "differing files [$DIFFS] != [$FILES] — stop"; exit 1; }
echo "staged differs from stage112 in exactly $(echo $FILES | wc -w) files: [$DIFFS]"
if [ "$MODE" = cand ]; then
  for n in rollCitizenScandals_ noteScandalFact_ pickWeightedSet_ ensureEngine391Config_ engine391Num_ engine391Str_ ENGINE391_CONFIG_SEEDS SCANDAL_FALLBACK_LINES_; do
    c=$(grep -rlE "^(function $n\b|var $n\b)" "$W/stage" --include=*.js | wc -l); [ "$c" = 1 ] || { echo "top-level $n defined $c times in the pushed tree — stop"; exit 1; }
  done
  [ "$(grep -c "Phase7-Scandal" "$W/stage/phase01-config/godWorldEngine2.js")" -ge 2 ] || { echo "Phase7-Scandal not at both entry points — stop"; exit 1; }
  grep -qF "source:scandal" "$W/stage/phase02-world-state/loadEventContentLedger.js" || { echo "whitelist marker missing — stop"; exit 1; }
  echo "each new top-level name defined once in the pushed tree; Phase7-Scandal x$(grep -c "Phase7-Scandal" "$W/stage/phase01-config/godWorldEngine2.js"); whitelist marker ok"
else
  ! grep -rqF "rollCitizenScandals_" "$W/stage" --include=*.js || { echo "base carries engine.391 — stop"; exit 1; }
fi
echo "manifest written: $MAN ($(wc -l < "$MAN") files)"
if [ "$DRY" = "--dry-run" ]; then echo "dry run: stopping before the push"; exit 0; fi
printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > "$W/stage/.clasp.json"
grep -q "$PROD_ID" "$W/stage/.clasp.json" && { echo "bench staging carries the PROD id — stop"; exit 1; }
grep -q "$BENCH_ID" "$W/stage/.clasp.json" || { echo "bench staging does not carry the bench id — stop"; exit 1; }
echo "PUSH TARGET scriptId (staged .clasp.json): $(grep -o '"scriptId":"[^"]*"' "$W/stage/.clasp.json") — SANDBOX, prod id absent"
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$BENCH_DEP" )
cp "$W/stage/appsscript.json" "$W/manifest.orig"; printf '\n' >> "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
cp "$W/manifest.orig" "$W/stage/appsscript.json"
grep -q "$BENCH_ID" "$W/stage/.clasp.json" && ! grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "clasp.json changed — stop"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH — bench is not the manifest"; exit 1; }
echo "bench pull-back byte-identical to $MAN"
echo "DEPLOY TARGET scriptId: $(grep -o '"scriptId":"[^"]*"' "$W/stage/.clasp.json")"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$BENCH_DEP" -d "$DESC" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$BENCH_DEP" )
echo "PUSHED_AT $(date +%s) $(date)"
