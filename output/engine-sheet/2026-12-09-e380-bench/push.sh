#!/bin/bash
# engine.380 Task 6 bench (engine-sheet, 2026-12-09). Adapted from research-build's ../../research-build/2026-12-09-e387-bench/push.sh.
# BENCH ONLY (SANDBOX 1004).  bash push.sh base|cand [--dry-run]
#   base = a fresh PROD pull (must equal stage110.sha256), pushed as is.
#   cand = PROD + the 8 engine files engine.380 changes at $COMMIT (branch e380): 7 overlaid + 1 NEW (utilities/workLines.js,
#          the only file allowed beyond stage 110's list). PROD must equal main in the 7 changed files.
# Push to the bench script, pull back, require byte equality with the staged manifest, cut a bench version.
set -euo pipefail
MODE=${1:?base|cand}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
WT=/root/GodWorld-e380; COMMIT=b478eb422; MAINREF=main
NEWFILE=utilities/workLines.js
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/engine-sheet/2026-12-09-e380-bench
STAGE110=$OUT/stage110.sha256
MAN=$OUT/bench-pushed-$MODE.sha256
case $MODE in
  base) DESC="bench = PROD stage 110 (engine.380 Task 6 baseline), 2026-12-09" ;;
  cand) DESC="bench = stage 110 + engine.380 work lines (8 files at $COMMIT), Task 6 candidate" ;;
  *) echo "mode"; exit 1 ;;
esac
FILES=""; [ "$MODE" = cand ] && FILES=$(git -C $WT diff --name-only $MAINREF $COMMIT -- 'phase*' utilities lib schemas | grep -v '\.test\.js$' | sort | tr '\n' ' ')
echo "MODE $MODE COMMIT $COMMIT FILES [$FILES]"
[ "$MODE" = base ] || [ "$(echo $FILES | wc -w)" = 8 ] || { echo "expected 8 engine files, got [$FILES] — stop"; exit 1; }
W=/tmp/claude-0/-root-GodWorld/c3883ff5-5b5e-463c-9710-0db2a3c354ee/scratchpad/e380-$MODE-$(date +%s); mkdir -p "$W/stage" "$W/pullback"; echo "STAGE_DIR $W/stage"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" > "$OUT/prod-pull-$MODE.sha256"
diff -q "$OUT/prod-pull-$MODE.sha256" "$STAGE110" >/dev/null || { echo "PROD pull != stage110.sha256 — stop"; exit 1; }
echo "PROD pull = stage 110 ($(wc -l < "$STAGE110") files)"
grep -q '"runtimeVersion": "V8"' "$W/stage/appsscript.json" || { echo "runtime is not V8 (the shift regex has a lookbehind) — stop"; exit 1; }
for f in $FILES; do
  [ "$f" = "$NEWFILE" ] && { [ -f "$W/stage/$f" ] && { echo "$f already in PROD — stop"; exit 1; }; continue; }
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  git -C $WT show "$MAINREF:$f" | cmp -s - "$W/stage/$f" || { echo "PROD $f != $MAINREF — stop"; exit 1; }
done
if [ "$MODE" = cand ]; then echo "PROD = $MAINREF in the 7 changed files; $NEWFILE new"; fi
for f in $FILES; do mkdir -p "$W/stage/$(dirname $f)"; git -C $WT show "$COMMIT:$f" > "$W/stage/$f"; done
tree "$W/stage" > "$MAN"
WANTLIST=$(awk '{print $2}' "$STAGE110"; if [ "$MODE" = cand ]; then echo "./$NEWFILE"; fi)
[ "$(echo "$WANTLIST" | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list != stage110 (+ $NEWFILE for cand) — stop"; exit 1; }
DIFFS=$(diff <(sort -k2 "$STAGE110") <(sort -k2 "$MAN") | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
[ "$(echo $DIFFS)" = "$(echo $FILES)" ] || { echo "differing files [$DIFFS] != [$FILES] — stop"; exit 1; }
echo "staged differs from stage110 in exactly $(echo $FILES | wc -w) files: [$DIFFS]"
if [ "$MODE" = cand ]; then
  for n in WORK_LIFE_LINE_RE_ WORKPLACE_LINE_RE_ isWorkLifeLine_ isWorkplaceLine_ retiredLife_ workLineFits_ worksAtAll_ hasJobOfRecord_ workLinePool_ employerNameById_ employerOfRecordLabel_ employerClassOf_; do
    c=$(grep -rlE "^(function $n\b|var $n\b)" "$W/stage" --include=*.js | wc -l); [ "$c" = 1 ] || { echo "top-level $n defined $c times in the pushed tree — stop"; exit 1; }
  done
  grep -qF "function workLineFits_" "$W/stage/$NEWFILE" && grep -qF "clock: mode.toLowerCase()" "$W/stage/phase05-citizens/generateCitizensEvents.js" || { echo "cand markers wrong — stop"; exit 1; }
  echo "each new top-level name defined once in the pushed tree; markers ok"
else
  ! grep -rqF "workLineFits_" "$W/stage" --include=*.js || { echo "base carries engine.380 — stop"; exit 1; }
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
