#!/bin/bash
# engine.397 bench (engine-sheet 2026-12-14): a = PROD stage 153; b = + the 5 files at $COMMIT with the seven keys planted neutral;
# c = the same code, keys absent (the contract adds them at the seeds). One C121 fire each from a fresh live sync (live = C120).
# Then restore base, final sync, clear, compare.   BASEMAN=stage153.sha256 COMMIT=<sha> bash run.sh
set -uo pipefail
: "${BASEMAN:?}" "${COMMIT:?}"; export BASEMAN COMMIT
D=/root/GodWorld/output/engine-sheet/2026-12-14-e397-bench; L=$D/logs
echo "RUN START $(date) BASEMAN=$BASEMAN COMMIT=$COMMIT"
ok=1; PUSHED=""
for spec in "a base 120 sync -" "b cand 120 sync neutral" "c cand 120 sync -"; do
  set -- $spec; ARM=$1; MODE=$2; E=$3; SY=$4; PL=$5
  if [ "$PUSHED" != "$MODE" ]; then
    bash $D/push.sh $MODE > $L/push-$MODE.log 2>&1 || { tail -5 $L/push-$MODE.log; echo "push $MODE failed — restoring"; ok=0; break; }
    grep -E "^(PROD pull|bench pull-back|cand marker|staged differs)" $L/push-$MODE.log | cut -c1-200; PUSHED=$MODE
  fi
  if [ "$PL" = neutral ]; then PLANT=neutral bash $D/fire.sh $ARM $MODE $E $SY; else PLANT= bash $D/fire.sh $ARM $MODE $E $SY; fi || { echo "arm $ARM stopped"; ok=0; break; }
  grep -q '"verdict": "PASS"' $L/fire-$ARM.out || grep -q "RESUMED" $L/resume-$ARM.out 2>/dev/null || { echo "$ARM not PASS — stop"; ok=0; break; }
done
mv $L/push-base.log $L/push-base-arm.log 2>/dev/null
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-220)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && for c in 124 123 122 121; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
( cd $D && node tabdiff.js a-post b-post ) > $D/RESULTS-tabdiff-ab.txt 2>&1
( cd $D && node tabdiff.js a-post c-post ) > $D/RESULTS-tabdiff-ac.txt 2>&1
( cd $D && node read.js ) > $D/RESULTS-read.txt 2>&1; echo "read rc=$?"
echo "RUN DONE $(date) ok=$ok"
