#!/bin/bash
# engine.369 Cut 2 bench, 2026-12-08 (engine-sheet agent). Adapted from ../2026-12-08-e369-cut1-bench/bench-push.sh.
# BENCH ONLY (SANDBOX 1004). Candidate = PROD pull (must equal stage105.sha256) + nine GAS files overlaid from 3bfc18863
# (branch e369-cut2). Requires: exactly those nine differ from stage105.sha256 by sha256; the "engine.369 Cut 2" marker in
# generationalEventsEngine, generationalWealthEngine, commuteFlowEngine, educationCareerEngine, archiveCitizenExits.
# Push to the bench script, pull back, require byte equality with the staged manifest, cut a bench version.
#   bash output/engine-sheet/2026-12-08-e369-cut2-bench/bench-push.sh [--dry-run]
set -euo pipefail
cd /root/GodWorld
DRY=${1:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/engine-sheet/2026-12-08-e369-cut2-bench
BASEMAN=/root/GodWorld/output/engine-sheet/2026-12-08-e369-cut1-prod/stage105.sha256
MAN=$OUT/bench-pushed.sha256
COMMIT=3bfc18863
FILES="phase01-config/engine94SheetContract.js phase01-config/godWorldEngine2.js phase02-world-state/commuteFlowEngine.js phase04-events/generationalEventsEngine.js phase05-citizens/educationCareerEngine.js phase05-citizens/generateCitizensEvents.js phase05-citizens/generationalWealthEngine.js utilities/archiveCitizenExits.js phase05-citizens/citizenContextBuilder.js"
W=/tmp/claude-0/-root-GodWorld/b66077d7-54ac-417b-99f9-018a74605b06/scratchpad/e369c2-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 105 (stage105.sha256) — stop"; exit 1; }
echo "PROD pull = stage 105 (stage105.sha256), $(tree "$W/stage" | wc -l) files"
# overlay the four candidate files from the commit (not from the working tree)
for f in $FILES; do
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  git show "$COMMIT:$f" > "$W/stage/$f"
done
tree "$W/stage" > "$MAN"
# only the four files differ from stage105.sha256, by sha256 (paths identical, 166 lines)
DIFFS=$(diff <(sort -k2 "$BASEMAN") <(sort -k2 "$MAN") | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
WANT=$(echo $FILES | tr ' ' '\n' | sort | tr '\n' ' ')
[ "$(awk '{print $2}' "$BASEMAN" | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list differs from stage105 — stop"; exit 1; }
[ "$DIFFS" = "$WANT" ] || { echo "differing files [$DIFFS] != [$WANT] — stop"; exit 1; }
echo "staged differs from stage105.sha256 in exactly: $DIFFS"
# educationCareerEngine's Cut 2 lines say "Cut 2:" without the "engine.369 " prefix: check its Cut 2 rule line instead
grep -qF "if (status !== 'active' && iCareerStage >= 0 && String(row[iCareerStage] || '').trim().toLowerCase() === 'retired') continue;" "$W/stage/phase05-citizens/educationCareerEngine.js" || { echo "Cut 2 rule line missing in educationCareerEngine — stop"; exit 1; }
echo "educationCareerEngine carries the Cut 2 rule line (its comment reads 'Cut 2:', no 'engine.369 ' prefix)"
for f in phase01-config/engine94SheetContract.js phase01-config/godWorldEngine2.js; do
  grep -qF "engine.369" "$W/stage/$f" || { echo "engine.369 marker missing in $f — stop"; exit 1; }
done
echo "marker 'engine.369' present in engine94SheetContract / godWorldEngine2"
for f in phase04-events/generationalEventsEngine.js phase05-citizens/generationalWealthEngine.js phase02-world-state/commuteFlowEngine.js utilities/archiveCitizenExits.js phase05-citizens/generateCitizensEvents.js phase05-citizens/citizenContextBuilder.js; do
  grep -qF "engine.369 Cut 2" "$W/stage/$f" || { echo "marker missing in $f — stop"; exit 1; }
done
echo "marker 'engine.369 Cut 2' present in generationalEventsEngine / generationalWealthEngine / commuteFlowEngine / archiveCitizenExits / generateCitizensEvents / citizenContextBuilder"
echo "manifest written: $MAN ($(wc -l < "$MAN") files)"
if [ "$DRY" = "--dry-run" ]; then echo "dry run: stopping before the push"; exit 0; fi
# the bench id LAST, both greps (DEPLOY.md trap 2)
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
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$BENCH_DEP" -d "bench = PROD stage 105 + engine.369 Cut 2 (9 files at 3bfc18863), 2026-12-08" | tail -1 )
echo "deployments after:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$BENCH_DEP" )
echo "PUSHED_AT $(date +%s) $(date)"
