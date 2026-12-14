#!/bin/bash
# engine.369 Task 3 bench, 2026-12-08 (engine-sheet agent). Adapted from ../2026-12-08-e369-cut3-bench/bench-push.sh.
# BENCH ONLY (SANDBOX 1004). Candidate = PROD pull (must equal stage107.sha256) + three GAS files overlaid from de4b84975 (first candidate 0c555e437 was pushed as @303 and never fired)
# (branch e369-task3). Requires: exactly those three differ from stage107.sha256 by sha256. Push to the bench script, pull
# back, require byte equality with the staged manifest, cut a bench version.
#   bash output/engine-sheet/2026-12-08-e369-task3-bench/bench-push.sh [--dry-run]
set -euo pipefail
cd /root/GodWorld
DRY=${1:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/engine-sheet/2026-12-08-e369-task3-bench
BASEMAN=/root/GodWorld/output/engine-sheet/2026-12-08-e369-cut3-prod/stage107.sha256
MAN=$OUT/bench-pushed.sha256
COMMIT=de4b84975
FILES="phase01-config/engine94SheetContract.js phase04-events/generationalEventsEngine.js utilities/citizenDialMap.js"
W=/tmp/claude-0/-root-GodWorld/2b04139e-d33a-42fe-812b-a50cf45ec8e0/scratchpad/e369t3-$(date +%s); mkdir -p "$W/stage" "$W/pullback"; echo "STAGE_DIR $W/stage"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 107 (stage107.sha256) — stop"; exit 1; }
echo "PROD pull = stage 107 (stage107.sha256), $(tree "$W/stage" | wc -l) files"
for f in $FILES; do
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  git show "$COMMIT:$f" > "$W/stage/$f"
done
tree "$W/stage" > "$MAN"
DIFFS=$(diff <(sort -k2 "$BASEMAN") <(sort -k2 "$MAN") | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
WANT=$(echo $FILES | tr ' ' '\n' | sort | tr '\n' ' ')
[ "$(awk '{print $2}' "$BASEMAN" | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list differs from stage107 — stop"; exit 1; }
[ "$DIFFS" = "$WANT" ] || { echo "differing files [$DIFFS] != [$WANT] — stop"; exit 1; }
echo "staged differs from stage107.sha256 in exactly: $DIFFS"
for f in $FILES; do grep -qF "engine.369 Task 3" "$W/stage/$f" || { echo "engine.369 Task 3 marker missing in $f — stop"; exit 1; }; done
echo "marker 'engine.369 Task 3' present in all three"
echo "manifest written: $MAN ($(wc -l < "$MAN") files)"
if [ "$DRY" = "--dry-run" ]; then echo "dry run: stopping before the push"; exit 0; fi
printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > "$W/stage/.clasp.json"
grep -q "$PROD_ID" "$W/stage/.clasp.json" && { echo "bench staging carries the PROD id — stop"; exit 1; }
grep -q "$BENCH_ID" "$W/stage/.clasp.json" || { echo "bench staging does not carry the bench id — stop"; exit 1; }
echo "staged .clasp.json = bench id, prod id absent"
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$BENCH_DEP" )
cp "$W/stage/appsscript.json" "$W/manifest.orig"; printf '\n' >> "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
cp "$W/manifest.orig" "$W/stage/appsscript.json"
grep -q "$BENCH_ID" "$W/stage/.clasp.json" && ! grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "clasp.json changed — stop"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH — bench is not the manifest"; exit 1; }
echo "bench pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$BENCH_DEP" -d "bench = PROD stage 107 + engine.369 Task 3 (3 files at de4b84975, agy fold), 2026-12-08" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$BENCH_DEP" )
echo "PUSHED_AT $(date +%s) $(date)"
