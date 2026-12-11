#!/bin/bash
# engine.387 Task 8 bench (research-build, 2026-12-09). Adapted from ../2026-12-09-e386-bench/push.sh.
# BENCH ONLY (SANDBOX 1004).  bash push.sh t12|t123|base|cand [--dry-run]
#   base = a fresh PROD pull (must equal stage109.sha256), pushed as is.
#   t12  = PROD + the engine files Tasks 1-2 changed, at 7b9736ee0 (a46cb8596^)            — part (i) baseline
#   t123 = PROD + the engine files Tasks 1-3 changed, at a46cb8596 (Task 3 needs Task 2's playedClubPhase_) — part (i) candidate
#   cand = PROD + every engine file engine.387 changed, at 32d980d9d (Tasks 1-6 + review folds) — part (ii) candidate
# Each arm's file list = git diff --name-only 5ba1a017b <commit> over phase*/utilities/lib/schemas, *.test.js skipped;
# PROD equals 5ba1a017b in every one of those files (checked below), so arm = PROD + exactly that diff.
# Push to the bench script, pull back, require byte equality with the staged manifest, cut a bench version.
set -euo pipefail
MODE=${1:?t12|t123|base|cand|armS|armG}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
WT=/root/gw-e387; BASE=5ba1a017b
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/research-build/2026-12-09-e387-bench
STAGE109=$OUT/stage109.sha256
MAN=$OUT/bench-pushed-$MODE.sha256
case $MODE in
  base) COMMIT=""; DESC="bench = PROD stage 109 (engine.387 Task 8 baseline), 2026-12-09" ;;
  t12)  COMMIT=7b9736ee0; DESC="bench = stage 109 + engine.387 Tasks 1-2 (7b9736ee0), Task 8 (i) baseline" ;;
  t123) COMMIT=a46cb8596; DESC="bench = stage 109 + engine.387 Tasks 1-3 (a46cb8596), Task 8 (i) candidate" ;;
  cand) COMMIT=32d980d9d; DESC="bench = stage 109 + engine.387 Tasks 1-6 (32d980d9d), Task 8 (ii) candidate" ;;
  armS) COMMIT=7b9736ee0; ONLY="phase02-world-state/applySportsSeason.js utilities/sportsWeekRecord.js"; DESC="bench = stage 109 + applySportsSeason.js + sportsWeekRecord.js at 7b9736ee0 (draw bisect arm S)" ;;
  armSGT) COMMIT=7b9736ee0; ONLY="phase02-world-state/applySportsSeason.js utilities/sportsWeekRecord.js phase05-citizens/generateCitizensEvents.js phase07-evening-media/textureTriggers.js"; DESC="bench = stage 109 + the 4 pre-Phase-6 engine.387 T1-2 files at 7b9736ee0 (draw bisect SGT)" ;;
  armP7) COMMIT=7b9736ee0; ONLY="utilities/sportsWeekRecord.js phase04-events/buildCityEvents.js phase07-evening-media/applyStorySeeds.js phase07-evening-media/buildEveningFood.js phase07-evening-media/buildEveningMedia.js phase07-evening-media/buildMediaPacket.js phase07-evening-media/buildNightLife.js phase07-evening-media/cityEveningSystems.js phase07-evening-media/storyHook.js"; DESC="bench = stage 109 + sportsWeekRecord + the 8 Phase-7 engine.387 T1-2 files at 7b9736ee0 (draw bisect P7)" ;;
  armG) COMMIT=7b9736ee0; ONLY="phase05-citizens/generateCitizensEvents.js"; DESC="bench = stage 109 + generateCitizensEvents.js at 7b9736ee0 (draw bisect arm G)" ;;
  *) echo "mode"; exit 1 ;;
esac
ONLY=${ONLY:-}
FILES=""; [ -n "$COMMIT" ] && FILES=$(git -C $WT diff --name-only $BASE $COMMIT -- 'phase*' utilities lib schemas | grep -v '\.test\.js$' | sort | tr '\n' ' ')
[ -n "$ONLY" ] && FILES=$(echo $ONLY | tr ' ' '\n' | sort | tr '\n' ' ')
echo "MODE $MODE COMMIT ${COMMIT:-none} FILES [$FILES]"
W=/tmp/claude-0/-root-GodWorld/3534cf63-49bd-44f6-b912-884ff31f341e/scratchpad/e387-$MODE-$(date +%s); mkdir -p "$W/stage" "$W/pullback"; echo "STAGE_DIR $W/stage"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" > "$OUT/prod-pull-$MODE.sha256"
diff -q "$OUT/prod-pull-$MODE.sha256" "$STAGE109" >/dev/null || { echo "PROD pull != stage109.sha256 — stop"; exit 1; }
echo "PROD pull = stage 109 ($(wc -l < "$STAGE109") files)"
for f in $(git -C $WT diff --name-only $BASE 32d980d9d -- 'phase*' utilities lib schemas | grep -v '\.test\.js$'); do
  git -C $WT show "$BASE:$f" | cmp -s - "$W/stage/$f" || { echo "PROD $f != $BASE — stop"; exit 1; }
done
echo "PROD = $BASE in all 17 engine.387 files"
for f in $FILES; do
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  git -C $WT show "$COMMIT:$f" > "$W/stage/$f"
done
tree "$W/stage" > "$MAN"
[ "$(awk '{print $2}' "$STAGE109" | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list differs from stage109 — stop"; exit 1; }
DIFFS=$(diff <(sort -k2 "$STAGE109") <(sort -k2 "$MAN") | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
[ "$(echo $DIFFS)" = "$(echo $FILES)" ] || { echo "differing files [$DIFFS] != [$FILES] — stop"; exit 1; }
echo "staged differs from stage109 in exactly $(echo $FILES | wc -w) files: [$DIFFS]"
has() { grep -qF "$1" "$W/stage/$2"; }
case $MODE in
  base) ! grep -rqF "playedClubPhase_" "$W/stage" --include=*.js || { echo "base carries engine.387 — stop"; exit 1; } ;;
  t12)  has "function playedClubPhase_" utilities/sportsWeekRecord.js && ! has "eveningClubNight_" phase09-digest/finalizeCycleState.js || { echo "t12 markers wrong — stop"; exit 1; } ;;
  t123) has "function eveningClubNight_" phase09-digest/finalizeCycleState.js && ! grep -rqF "ensureEngine387Config_" "$W/stage" --include=*.js || { echo "t123 markers wrong — stop"; exit 1; } ;;
  armSGT) has "function playedClubPhase_" utilities/sportsWeekRecord.js && has "var playedPhase = playedClubPhase_" phase07-evening-media/textureTriggers.js && grep -qF "electric / pub-crawl never are" "$W/stage/phase05-citizens/generateCitizensEvents.js" && ! has "playedClubPhase_" phase04-events/buildCityEvents.js || { echo "armSGT markers wrong — stop"; exit 1; } ;;
  armP7) has "function playedClubPhase_" utilities/sportsWeekRecord.js && has "playedClubPhase_" phase04-events/buildCityEvents.js && ! has "playedClubPhase_" phase07-evening-media/textureTriggers.js && ! has "gamePhase" phase02-world-state/applySportsSeason.js || { echo "armP7 markers wrong — stop"; exit 1; } ;;
  armS) has "function playedClubPhase_" utilities/sportsWeekRecord.js && has "gamePhase" phase02-world-state/applySportsSeason.js && ! grep -qF "electric / pub-crawl never are" "$W/stage/phase05-citizens/generateCitizensEvents.js" || { echo "armS markers wrong — stop"; exit 1; } ;;
  armG) grep -qF "electric / pub-crawl never are" "$W/stage/phase05-citizens/generateCitizensEvents.js" && ! grep -rqF "playedClubPhase_" "$W/stage" --include=*.js || { echo "armG markers wrong — stop"; exit 1; } ;;
  cand) has "function ensureEngine387Config_" phase01-config/engine94SheetContract.js && has "function eveningClubNight_" phase09-digest/finalizeCycleState.js || { echo "cand markers wrong — stop"; exit 1; } ;;
esac
echo "markers ok for $MODE"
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
