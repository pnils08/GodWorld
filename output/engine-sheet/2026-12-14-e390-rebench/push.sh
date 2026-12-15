#!/bin/bash
# engine.390 re-bench (engine-sheet, 2026-12-14): unemployed is a status, on PROD stage 150. Adapted from the engine.408 push
# (output/engine-sheet/2026-12-14-e408-bench/push.sh): 26 files incl. the NEW utilities/unemployment.js (not in PROD: list grows by one).
# BENCH ONLY (SANDBOX 1004).  bash push.sh base|cand [--dry-run]
#   base = a fresh PROD pull (must equal the base manifest), pushed as is.
#   cand = PROD + the 26 Apps Script files the branch changes at $COMMIT (branch e390, worktree /root/GodWorld-e390).
#          PROD must equal main in those files.
# Push to the bench script, pull back, require byte equality with the staged manifest, cut a bench version.
set -euo pipefail
MODE=${1:?base|cand|cand2}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
WT=/root/GodWorld-e390; COMMIT=${COMMIT:-0d55be6ab}; MAINREF=main
NEWFILE=utilities/unemployment.js
WANT="phase01-config/canonNeighborhoodLoader.js phase01-config/engine94SheetContract.js phase01-config/godWorldEngine2.js phase02-world-state/loadEventContentLedger.js phase04-events/chaosCarsEngine.js phase04-events/generationalEventsEngine.js phase05-citizens/applyGameNightMoments.js phase05-citizens/bondEngine.js phase05-citizens/casinoLedgerEngine.js phase05-citizens/checkForPromotions.js phase05-citizens/citizenContextBuilder.js phase05-citizens/educationCareerEngine.js phase05-citizens/generateCitizensEvents.js phase05-citizens/generationalWealthEngine.js phase05-citizens/householdFormationEngine.js phase05-citizens/judicialLifecycle.js phase05-citizens/migrationTrackingEngine.js phase05-citizens/processAdvancementIntake.js phase05-citizens/runCareerEngine.js phase05-citizens/runConductEngine.js phase05-citizens/runEducationEngine.js phase07-evening-media/buildEveningFamous.js utilities/archiveCitizenExits.js utilities/citizenDialMap.js utilities/unemployment.js utilities/workLines.js "
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/engine-sheet/2026-12-14-e390-rebench
BASEMAN=${BASEMAN:-stage150.sha256}; STAGE=$OUT/$BASEMAN
MAN=$OUT/bench-pushed-$MODE.sha256
case $MODE in
  base) DESC="bench = PROD base $BASEMAN (engine.390 re-bench base), 2026-12-14" ;;
  cand) DESC="bench = PROD base $BASEMAN + engine.390 unemployed is a status (26 files incl. utilities/unemployment.js at $COMMIT)" ;;
  *) echo "mode"; exit 1 ;;
esac
FILES=""; [ "$MODE" != base ] && FILES=$(git -C $WT diff --name-only $MAINREF $COMMIT -- 'phase*' utilities schemas | grep -v '\.test\.js$' | grep -v '\.md$' | sort | tr '\n' ' ')
echo "MODE $MODE COMMIT $COMMIT FILES [$FILES]"
[ "$MODE" = base ] || [ "$FILES" = "$WANT" ] || { echo "expected the 26 files, got [$FILES] — stop"; exit 1; }
W=/tmp/claude-0/-root-GodWorld/383ed0ca-66e9-46a8-9faa-74c20d407c6e/scratchpad/e390rb/push-$MODE-$(date +%s); mkdir -p "$W/stage" "$W/pullback"; echo "STAGE_DIR $W/stage"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" > "$OUT/prod-pull-$MODE.sha256"
diff -q "$OUT/prod-pull-$MODE.sha256" "$STAGE" >/dev/null || { echo "PROD pull != the base manifest — stop"; exit 1; }
echo "PROD pull = the PROD base ($(wc -l < "$STAGE") files)"
for f in $FILES; do
  [ "$f" = "$NEWFILE" ] && { [ -f "$W/stage/$f" ] && { echo "$f already in PROD — stop"; exit 1; }; continue; }
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  git -C /root/GodWorld show "$MAINREF:$f" | cmp -s - "$W/stage/$f" || { echo "PROD $f != $MAINREF — stop"; exit 1; }
done
[ "$MODE" != base ] && echo "PROD = $MAINREF in the changed files"
for f in $FILES; do mkdir -p "$W/stage/$(dirname $f)"; git -C $WT show "$COMMIT:$f" > "$W/stage/$f"; done
tree "$W/stage" > "$MAN"
WANTLIST=$(awk '{print $2}' "$STAGE")
if [ "$MODE" = base ]; then [ "$(echo "$WANTLIST" | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list != the base — stop"; exit 1; }
else [ "$( { echo "$WANTLIST"; echo "./$NEWFILE"; } | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list != the base + $NEWFILE — stop"; exit 1; }; echo "file list = the base + ./$NEWFILE ($(wc -l < "$MAN") files)"; fi
DIFFS=$( { diff <(sort -k2 "$STAGE") <(sort -k2 "$MAN") || true; } | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
[ "$(echo $DIFFS)" = "$(echo $FILES)" ] || { echo "differing files [$DIFFS] != [$FILES] — stop"; exit 1; }
echo "staged differs from the base in exactly $(echo $FILES | wc -w) files: [$DIFFS]"
if [ "$MODE" = cand ]; then
  for f in $FILES; do grep -qF "engine.390" "$W/stage/$f" || { echo "cand marker engine.390 missing in $f — stop"; exit 1; }; done
  echo "cand marker ok (engine.390 in all $(echo $FILES | wc -w) overlaid files)"
else
  [ ! -f "$W/stage/$NEWFILE" ] || { echo "base carries $NEWFILE — stop"; exit 1; }
  ! grep -qF "runUnemployedCatchUp_" "$W/stage/phase05-citizens/runCareerEngine.js" || { echo "base already carries the change — stop"; exit 1; }
  echo "base: no $NEWFILE, no runUnemployedCatchUp_"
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
