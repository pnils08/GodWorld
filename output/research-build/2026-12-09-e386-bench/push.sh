#!/bin/bash
# engine.386 bench (research-build, 2026-12-09). Adapted from output/engine-sheet/2026-12-08-e369-task3-bench/bench-push.sh.
# BENCH ONLY (SANDBOX 1004).  bash push.sh baseline|candidate [--dry-run]
#   baseline  = a PROD pull, must equal stage108.sha256, pushed as is.
#   candidate = that pull + the three engine.386 GAS files from branch e386-business-tax at $COMMIT; exactly those three differ.
# Push to the bench script, pull back, require byte equality with the staged manifest, cut a bench version.
set -euo pipefail
cd /root/GodWorld
MODE=${1:?baseline|candidate}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/research-build/2026-12-09-e386-bench
BASEMAN=$OUT/prod-pull.sha256   # written from this run's PROD pull (stage 108 @243 since 2026-12-09 01:4x, engine-sheet)
MAN=$OUT/bench-pushed-$MODE.sha256
COMMIT=${E386_COMMIT:-b48da66e8}
case $MODE in
  baseline) FILES=""; DESC="bench = PROD stage 108 (engine.386 baseline), 2026-12-09" ;;
  candidate) FILES="phase02-world-state/applyInitiativeImplementationEffects.js phase05-citizens/applyBusinessDynamics.js phase05-citizens/generationalWealthEngine.js"; DESC="bench = PROD stage 108 + engine.386 (3 files at $COMMIT), 2026-12-09" ;;
  *) echo "mode"; exit 1 ;;
esac
W=/tmp/claude-0/-root-GodWorld/3534cf63-49bd-44f6-b912-884ff31f341e/scratchpad/e386-$MODE-$(date +%s); mkdir -p "$W/stage" "$W/pullback"; echo "STAGE_DIR $W/stage"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" > "$BASEMAN"
# PROD must equal main in every GAS file the candidate replaces, so candidate = PROD + the engine.386 diff and nothing else
for f in phase02-world-state/applyInitiativeImplementationEffects.js phase05-citizens/applyBusinessDynamics.js phase05-citizens/generationalWealthEngine.js; do
  git show "main:$f" | diff -q - "$W/stage/$f" >/dev/null || { echo "PROD $f is not main's — stop"; exit 1; }
done
grep -qF "payFloorHold" "$W/stage/phase05-citizens/generationalWealthEngine.js" || { echo "PROD pull is not stage 108 (no payFloorHold) — stop"; exit 1; }
echo "PROD pull = stage 108 (payFloorHold present; the three files equal main), $(wc -l < "$BASEMAN") files"
for f in $FILES; do
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  git show "$COMMIT:$f" > "$W/stage/$f"
done
tree "$W/stage" > "$MAN"
DIFFS=$(diff <(sort -k2 "$BASEMAN") <(sort -k2 "$MAN") | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
WANT=$(echo $FILES | tr ' ' '\n' | sort | tr '\n' ' ')
[ "$(awk '{print $2}' "$BASEMAN" | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list differs from stage108 — stop"; exit 1; }
[ "$(echo $DIFFS)" = "$(echo $WANT)" ] || { echo "differing files [$DIFFS] != [$WANT] — stop"; exit 1; }
echo "staged differs from stage108.sha256 in exactly: [$DIFFS]"
if [ "$MODE" = candidate ]; then
  grep -qF "businessTaxRateToday_" "$W/stage/phase05-citizens/applyBusinessDynamics.js" || { echo "engine.386 marker missing — stop"; exit 1; }
  grep -qF "function taxDayDue_" "$W/stage/phase02-world-state/applyInitiativeImplementationEffects.js" || { echo "taxDayDue_ missing — stop"; exit 1; }
  echo "engine.386 markers present"
else
  grep -rqF "businessTaxRateToday_" "$W/stage" --include=*.js && { echo "baseline carries engine.386 — stop"; exit 1; }
  echo "baseline carries no engine.386 marker"
fi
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
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$BENCH_DEP" -d "$DESC" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$BENCH_DEP" )
echo "PUSHED_AT $(date +%s) $(date)"
