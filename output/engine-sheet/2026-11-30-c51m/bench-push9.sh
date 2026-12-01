#!/bin/bash
# (bench-push9: M20 (1)+(2)+(3) — the same six files on PROD stage 97; manifest c51m9.sha256. bench-push8: M20 (1)+(2) — six files on PROD stage 97; manifest c51m8.sha256. bench-push7: M20 (1) — five files on PROD stage 97; manifest c51m7.sha256. bench-push6: ten files = bench-push5 plus buildContractSeeds.js for the housing ripple's seed class; bench-push5: nine files — the seven plus neighborhoodTrajectoryEngine.js and applyBusinessDynamics.js for M18; manifest c51m6.sha256)
# (bench-push3: seven files — the five plus applyCityDynamics.js and v3NeighborhoodWriter.js for M11; manifest c51m3.sha256)
# civic.51 Task 0 BENCH push — stage 96 (PROD, c51-prod.sha256) + one file at <commit> onto the sandbox. Never PROD.
# <commit> = 94728b5e4 pushes stage 96 itself (the base run: the file as PROD holds it).
#   bash output/engine-sheet/2026-11-29-c51/bench-push.sh <commit> [--dry-run]
# Pattern: ../2026-11-29-e371/bench-push.sh.
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/engine-sheet/2026-11-30-c51m; MAN=$OUT/c51m9.sha256
BASEMAN=/root/GodWorld/output/engine-sheet/2026-11-30-c51m/c51m6-prod.sha256; BASEC=d8be1e419
FILES="phase01-config/engine94SheetContract.js phase02-world-state/applyInitiativeImplementationEffects.js phase04-events/careJusticeService.js phase05-citizens/civicInitiativeEngine.js phase05-citizens/updateCivicApprovalRatings.js phase05-citizens/householdFormationEngine.js"
MARK="function civicStandUp_"; MARKF=phase05-citizens/civicInitiativeEngine.js
W=$(mktemp -d); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 97 (c51m6-prod.sha256) — stop"; exit 1; }
echo "PROD pull = stage 97 (c51m6-prod.sha256)"
for F in $FILES; do
  [ "$(git show "$BASEC:$F" | sha256sum | cut -d' ' -f1)" = "$(sha256sum "$W/stage/$F" | cut -d' ' -f1)" ] || { echo "$F on PROD is not the repo copy at $BASEC — stop"; exit 1; }
  git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }
done
if [ "$SRC" = "$BASEC" ]; then grep -q "$MARK" "$W/stage/$MARKF" && { echo "the base tree carries the fix — stop"; exit 1; }
else grep -q "$MARK" "$W/stage/$MARKF" || { echo "the civic.51 block is not in the staged tree — stop"; exit 1; }; fi
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs from base — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
if [ "$SRC" = "$BASEC" ]; then [ "$CHG" = "0" ] || { echo "$CHG files changed on the base run — stop"; exit 1; }
else [ "$CHG" = "6" ] || { echo "$CHG files changed vs base, expected six — stop"; exit 1; }; fi
echo "$CHG file(s) changed vs stage 97"
[ "$SRC" = "$BASEC" ] && MAN=$OUT/c51m-base.sha256; tree "$W/stage" > "$MAN"; echo "manifest written: $MAN"
if [ "$DRY" = "--dry-run" ]; then echo "dry run: stopping before the push"; exit 0; fi
printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > "$W/stage/.clasp.json"; grep -q "$PROD_ID" "$W/stage/.clasp.json" && { echo "bench staging carries the PROD id — stop"; exit 1; }
cp "$W/stage/appsscript.json" "$W/manifest.orig"; printf '\n' >> "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
cp "$W/manifest.orig" "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH — bench is not the manifest"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$BENCH_DEP" -d "bench = stage 96 + civic.51 motions at $SRC" | tail -1 )
echo "bench pull-back byte-identical to $MAN"
