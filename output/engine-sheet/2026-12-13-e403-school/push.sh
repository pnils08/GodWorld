#!/bin/bash
# engine.381 bench (engine-sheet, 2026-12-11). Adapted from research-build's engine.396 Task 4 push (12-11).
# BENCH ONLY (SANDBOX 1004).  bash push.sh base|cand [--dry-run]
#   base = a fresh PROD pull (must equal stage137.sha256), pushed as is.
#   cand = PROD + the three Apps Script files engine.381 changes at $COMMIT (branch e381).
#          PROD must equal main in that file.
# Push to the bench script, pull back, require byte equality with the staged manifest, cut a bench version.
set -euo pipefail
MODE=${1:?base|cand|cand2}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
WT=/root/GodWorld-e403qol; COMMIT=cd4641fb4; MAINREF=main
NEWFILE=__none__
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/engine-sheet/2026-12-13-e403-school
STAGE=$OUT/stage137.sha256
MAN=$OUT/bench-pushed-$MODE.sha256
case $MODE in
  base) DESC="bench = PROD stage 137 (engine.403 school-drift bench base), 2026-12-12" ;;
  cand) DESC="bench = stage 137 + engine.403 the housing number out of school drift and quality of life (4 files at $COMMIT)" ;;
  *) echo "mode"; exit 1 ;;
esac
FILES=""; [ "$MODE" != base ] && FILES=$(git -C $WT diff --name-only $MAINREF $COMMIT -- 'phase*' utilities schemas | grep -v '\.test\.js$' | grep -v '\.md$' | sort | tr '\n' ' ')
echo "MODE $MODE COMMIT $COMMIT FILES [$FILES]"
[ "$MODE" = base ] || [ "$FILES" = "phase01-config/engine94SheetContract.js phase03-population/updateCrimeMetrics.js phase03-population/updateNeighborhoodDemographics.js phase05-citizens/generateCitizensEvents.js " ] || { echo "expected the one e403 file, got [$FILES] — stop"; exit 1; }
W=/tmp/claude-0/-root-GodWorld/78a411b0-b9fd-4a70-8b8d-efa0ba9dab0c/scratchpad/e403s-$MODE-$(date +%s); mkdir -p "$W/stage" "$W/pullback"; echo "STAGE_DIR $W/stage"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" > "$OUT/prod-pull-$MODE.sha256"
diff -q "$OUT/prod-pull-$MODE.sha256" "$STAGE" >/dev/null || { echo "PROD pull != stage137.sha256 — stop"; exit 1; }
echo "PROD pull = stage 137 ($(wc -l < "$STAGE") files)"
for f in $FILES; do
  [ "$f" = "$NEWFILE" ] && { [ -f "$W/stage/$f" ] && { echo "$f already in PROD — stop"; exit 1; }; continue; }
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  git -C /root/GodWorld show "$MAINREF:$f" | cmp -s - "$W/stage/$f" || { echo "PROD $f != $MAINREF — stop"; exit 1; }
done
[ "$MODE" != base ] && echo "PROD = $MAINREF in the changed file"
for f in $FILES; do mkdir -p "$W/stage/$(dirname $f)"; git -C $WT show "$COMMIT:$f" > "$W/stage/$f"; done
tree "$W/stage" > "$MAN"
WANTLIST=$(awk '{print $2}' "$STAGE")
[ "$(echo "$WANTLIST" | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list != stage137 — stop"; exit 1; }
DIFFS=$( { diff <(sort -k2 "$STAGE") <(sort -k2 "$MAN") || true; } | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
[ "$(echo $DIFFS)" = "$(echo $FILES)" ] || { echo "differing files [$DIFFS] != [$FILES] — stop"; exit 1; }
echo "staged differs from stage137 in exactly $(echo $FILES | wc -w) files: [$DIFFS]"
if [ "$MODE" = cand ]; then
  ! grep -qF "schoolPressureWeight', 0.2" "$W/stage/phase01-config/engine94SheetContract.js" && ! grep -qF "cfg.pressureWeight" "$W/stage/phase03-population/updateNeighborhoodDemographics.js" && ! grep -qF "housing: 0.10" "$W/stage/phase03-population/updateCrimeMetrics.js" || { echo "cand marker missing — stop"; exit 1; }
  echo "cand marker ok (housing number out of school drift and quality of life)"
else
  grep -qF "cfg.pressureWeight" "$W/stage/phase03-population/updateNeighborhoodDemographics.js" || { echo "base lacks the school term — stop"; exit 1; }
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
