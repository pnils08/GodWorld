#!/bin/bash
# engine.369 Task 3 re-bench on stage 113, 2026-12-10 (engine-sheet agent). Adapted from ../2026-12-08-e369-cut3-bench/bench-push.sh.
# BENCH ONLY (SANDBOX 1004). Candidate = PROD pull (must equal stage113.sha256) + three GAS files overlaid from d7b465f73 (stage-113 re-bench, 2026-12-10)
# (branch e369-task3). Requires: exactly those three differ from stage113.sha256 by sha256. Push to the bench script, pull
# back, require byte equality with the staged manifest, cut a bench version.
#   bash output/engine-sheet/2026-12-10-e369-task3-s113/bench-push.sh [--dry-run]
set -euo pipefail
cd /root/GodWorld
DRY=${1:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/engine-sheet/2026-12-10-e369-task3-s113
BASEMAN=/root/GodWorld/output/research-build/2026-12-10-e391-prod/stage113.sha256
MAN=$OUT/bench-pushed.sha256
COMMIT=d7b465f73
FILES="phase01-config/engine94SheetContract.js phase04-events/generationalEventsEngine.js utilities/citizenDialMap.js"
W=/tmp/claude-0/-root-GodWorld/03cbef58-d942-4963-8156-9f5cbba75685/scratchpad/e369s113-$(date +%s); mkdir -p "$W/stage" "$W/pullback"; echo "STAGE_DIR $W/stage"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 113 (stage113.sha256) — stop"; exit 1; }
echo "PROD pull = stage 113 (stage113.sha256), $(tree "$W/stage" | wc -l) files"
for f in $FILES; do
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  git show "$COMMIT:$f" > "$W/stage/$f"
done
tree "$W/stage" > "$MAN"
DIFFS=$(diff <(sort -k2 "$BASEMAN") <(sort -k2 "$MAN") | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
WANT=$(echo $FILES | tr ' ' '\n' | sort | tr '\n' ' ')
[ "$(awk '{print $2}' "$BASEMAN" | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list differs from stage113 — stop"; exit 1; }
[ "$DIFFS" = "$WANT" ] || { echo "differing files [$DIFFS] != [$WANT] — stop"; exit 1; }
echo "staged differs from stage113.sha256 in exactly: $DIFFS"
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
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$BENCH_DEP" -d "bench = PROD stage 113 + engine.369 Task 3 (3 files at d7b465f73)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$BENCH_DEP" )
echo "PUSHED_AT $(date +%s) $(date)"
