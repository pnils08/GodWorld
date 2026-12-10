#!/bin/bash
# engine.390 bench, 2026-12-10 (engine-sheet bench runner). Adapted from ../2026-12-09-e369-task3-rebench/bench-push.sh.
# BENCH ONLY (SANDBOX 1004). Candidate = PROD pull (must equal stage112.sha256) + 25 GAS files overlaid from 7dfb54bd4
# (branch e390, worktree /root/GodWorld-e390) + ONE new file utilities/unemployment.js (168 files). Requires: exactly those 26
# differ/are new by sha256; staged list = base list + that one file. Push to the bench script, pull back, require byte
# equality with the staged manifest, cut a bench version.
#   bash output/engine-sheet/2026-12-10-e390-bench/bench-push.sh [--dry-run]
set -euo pipefail
cd /root/GodWorld
DRY=${1:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/engine-sheet/2026-12-10-e390-bench
BASEMAN=/root/GodWorld/output/engine-sheet/2026-12-09-e380-prod/stage112.sha256
MAN=$OUT/bench-pushed.sha256
WT=/root/GodWorld-e390
COMMIT=7dfb54bd4
FILES="phase01-config/canonNeighborhoodLoader.js phase01-config/engine94SheetContract.js phase01-config/godWorldEngine2.js phase02-world-state/loadEventContentLedger.js phase04-events/chaosCarsEngine.js phase04-events/generationalEventsEngine.js phase05-citizens/applyGameNightMoments.js phase05-citizens/bondEngine.js phase05-citizens/casinoLedgerEngine.js phase05-citizens/checkForPromotions.js phase05-citizens/citizenContextBuilder.js phase05-citizens/educationCareerEngine.js phase05-citizens/generateCitizensEvents.js phase05-citizens/generationalWealthEngine.js phase05-citizens/householdFormationEngine.js phase05-citizens/judicialLifecycle.js phase05-citizens/migrationTrackingEngine.js phase05-citizens/processAdvancementIntake.js phase05-citizens/runCareerEngine.js phase05-citizens/runConductEngine.js phase05-citizens/runEducationEngine.js phase07-evening-media/buildEveningFamous.js utilities/archiveCitizenExits.js utilities/citizenDialMap.js utilities/workLines.js"
NEWFILE=utilities/unemployment.js
W=/tmp/claude-0/-root-GodWorld/03cbef58-d942-4963-8156-9f5cbba75685/scratchpad/e390b-$(date +%s); mkdir -p "$W/stage" "$W/pullback"; echo "STAGE_DIR $W/stage"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
[ "$(echo $FILES | wc -w)" = 25 ] || { echo "FILES is not 25 — stop"; exit 1; }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 112 (stage112.sha256) — stop"; exit 1; }
echo "PROD pull = stage 112 (stage112.sha256), $(tree "$W/stage" | wc -l) files"
# the 25: PROD's copy vs the branch base's copy (what lands is only the branch's own work)
BASE=$(git -C $WT merge-base $COMMIT main); echo "e390 merge-base with main: $BASE"
SAME=0
for f in $FILES; do
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  if [ "$(git -C $WT show "$BASE:$f" | sha256sum | cut -d' ' -f1)" = "$(sha256sum < "$W/stage/$f" | cut -d' ' -f1)" ]; then SAME=$((SAME+1)); else echo "NOTE: PROD copy differs from the merge-base copy: $f"; fi
  git -C $WT show "$COMMIT:$f" > "$W/stage/$f"
done
echo "PROD copy == merge-base copy on $SAME of 25 files"
[ -e "$W/stage/$NEWFILE" ] && { echo "$NEWFILE already in the PROD tree — stop"; exit 1; }
git -C $WT show "$COMMIT:$NEWFILE" > "$W/stage/$NEWFILE"
tree "$W/stage" > "$MAN"
[ "$(wc -l < "$MAN")" = 168 ] || { echo "manifest is not 168 files — stop"; exit 1; }
# staged list = base list + exactly the one new file
[ "$( (awk '{print $2}' "$BASEMAN"; echo "./$NEWFILE") | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "staged file list != base list + $NEWFILE — stop"; exit 1; }
DIFFS=$(diff <(sort -k2 "$BASEMAN") <(sort -k2 "$MAN") | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
WANT=$(echo $FILES $NEWFILE | tr ' ' '\n' | sort | tr '\n' ' ')
[ "$DIFFS" = "$WANT" ] || { echo "differing files [$DIFFS] != [$WANT] — stop"; exit 1; }
echo "staged differs from stage112.sha256 in exactly the 25 files + new $NEWFILE"
echo "marker check: 'engine.390' in $(cd $W/stage && grep -lF 'engine.390' $FILES $NEWFILE | wc -l) of 26 files; 'engine.369 Task 3' in $(cd $W/stage && grep -lF 'engine.369 Task 3' $FILES | wc -l) of 25"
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
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$BENCH_DEP" -d "bench = PROD stage 112 + engine.390 (25 files + utilities/unemployment.js at 7dfb54bd4)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$BENCH_DEP" )
echo "PUSHED_AT $(date +%s) $(date)"
