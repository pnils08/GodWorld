#!/bin/bash
# infrastructure.22 bench (research-build, 2026-12-13). From the engine.398 push.sh. BENCH ONLY (SANDBOX 1004).
#   bash push.sh base|cand [--dry-run]
#   base = a fresh PROD pull (must equal $STAGE), pushed as is.
#   cand = PROD + the 22 Apps Script files the sweep candidate changes at $COMMIT (LastUpdated in-world + dropped-write guards, main merged in). PROD must equal main in each.
set -euo pipefail
MODE=${1:?base|cand|cand2}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
WT=/root/GodWorld/.claude/worktrees/agent-aea7389d8a7746b6f; COMMIT=${COMMIT:?set COMMIT}; MAINREF=main
NEWFILE=__none__
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/research-build/2026-12-13-i22-bench
STAGE=${STAGE:?set STAGE (the PROD manifest)}
MAN=$OUT/bench-pushed-$MODE.sha256
case $MODE in
  base) DESC="bench = PROD (infrastructure.22 bench base / restore), 2026-12-12" ;;
  cand) DESC="bench = PROD + infrastructure.22 LastUpdated in-world + guards (22 files at $COMMIT)" ;;
  *) echo "mode"; exit 1 ;;
esac
FILES=""; [ "$MODE" != base ] && FILES=$(git -C $WT diff --name-only $MAINREF $COMMIT -- 'phase*' utilities schemas | grep -v '\.test\.js$' | grep -v '\.md$' | sort | tr '\n' ' ')
echo "MODE $MODE COMMIT $COMMIT FILES [$FILES]"
[ "$MODE" = base ] || [ "$FILES" = "phase01-config/godWorldEngine2.js phase04-events/generateGameModeMicroEvents.js phase04-events/generateGenericCitizenMicroEvent.js phase04-events/generationalEventsEngine.js phase05-citizens/applyGameNightMoments.js phase05-citizens/checkForPromotions.js phase05-citizens/civicInitiativeEngine.js phase05-citizens/generateCitizensEvents.js phase05-citizens/generateCivicModeEvents.js phase05-citizens/generateMediaModeEvents.js phase05-citizens/generationalWealthEngine.js phase05-citizens/householdFormationEngine.js phase05-citizens/maneuverEngine.js phase05-citizens/processAdvancementIntake.js phase05-citizens/runAsUniversePipeline.js phase05-citizens/runCareerEngine.js phase05-citizens/runCivicRoleEngine.js phase05-citizens/runConductEngine.js phase05-citizens/runEducationEngine.js phase05-citizens/runHouseholdEngine.js phase05-citizens/runNeighborhoodEngine.js phase05-citizens/runRelationshipEngine.js " ] || { echo "expected the 22 sweep files, got [$FILES] — stop"; exit 1; }
W=/tmp/claude-0/-root-GodWorld/44f4ce3f-b84f-44ad-907d-942722bc2f35/scratchpad/i22x-$MODE-$(date +%s); mkdir -p "$W/stage" "$W/pullback"; echo "STAGE_DIR $W/stage"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" > "$OUT/prod-pull-$MODE.sha256"
diff -q "$OUT/prod-pull-$MODE.sha256" "$STAGE" >/dev/null || { echo "PROD pull != $STAGE — stop"; exit 1; }
echo "PROD pull = $(basename $STAGE) ($(wc -l < "$STAGE") files)"
for f in $FILES; do
  [ "$f" = "$NEWFILE" ] && { [ -f "$W/stage/$f" ] && { echo "$f already in PROD — stop"; exit 1; }; continue; }
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  git -C /root/GodWorld show "$MAINREF:$f" | cmp -s - "$W/stage/$f" || { echo "PROD $f != $MAINREF — stop"; exit 1; }
done
[ "$MODE" != base ] && echo "PROD = $MAINREF in the changed file"
for f in $FILES; do mkdir -p "$W/stage/$(dirname $f)"; git -C $WT show "$COMMIT:$f" > "$W/stage/$f"; done
tree "$W/stage" > "$MAN"
WANTLIST=$(awk '{print $2}' "$STAGE")
[ "$(echo "$WANTLIST" | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list != PROD manifest — stop"; exit 1; }
DIFFS=$( { diff <(sort -k2 "$STAGE") <(sort -k2 "$MAN") || true; } | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
[ "$(echo $DIFFS)" = "$(echo $FILES)" ] || { echo "differing files [$DIFFS] != [$FILES] — stop"; exit 1; }
echo "staged differs from the PROD manifest in exactly $(echo $FILES | wc -w) files: [$DIFFS]"
has() { grep -qF "$1" "$W/stage/$2"; }
if [ "$MODE" = cand ]; then
  has "infrastructure.22: in-world, not wall-clock" phase05-citizens/runConductEngine.js && has "Simulation_Ledger missing LastUpdated" phase01-config/godWorldEngine2.js && has "findColByName_(ledgerHeaders, 'LastUpdated')" phase05-citizens/processAdvancementIntake.js || { echo "cand marker missing — stop"; exit 1; }
  echo "cand marker ok (in-world LastUpdated, guards, intake lookup)"
else
  ! has "Simulation_Ledger missing LastUpdated" phase01-config/godWorldEngine2.js || { echo "base carries the sweep candidate — stop"; exit 1; }
  echo "base marker ok (no sweep candidate)"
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
