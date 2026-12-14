#!/bin/bash
# engine.393 bench (engine-sheet 2026-12-14). Steps, each run on its own so a mismatch stops the bench before the next:
#   COMMIT=<sha> bash run.sh ab     a = PROD stage 151 base, b = + the 19 e393 files; one C121 fire each from a fresh live sync; tabdiff a/b
#   COMMIT=<sha> bash run.sh c      c = the cand code already on the bench + the bench-only plant (PLANT=1); one C121 fire from a fresh sync; tabdiff b/c
#   COMMIT=<sha> bash run.sh close  push base back, final live sync, clear fire records 121-124 and the checkpoint, guard 0
set -uo pipefail
: "${COMMIT:?}"; export COMMIT BASEMAN=stage151.sha256
D=/root/GodWorld/output/engine-sheet/2026-12-14-e393-bench; L=$D/logs
STEP=${1:?ab|c|close}
echo "RUN $STEP START $(date) COMMIT=$COMMIT"
case $STEP in
ab)
  for spec in "a base" "b cand"; do
    set -- $spec; ARM=$1; MODE=$2
    bash $D/push.sh $MODE > $L/push-$MODE.log 2>&1 || { tail -5 $L/push-$MODE.log; echo "push $MODE failed — stop (bench may need run.sh close)"; exit 1; }
    grep -E "^(PROD pull|bench pull-back|cand marker|staged differs|file list)" $L/push-$MODE.log | cut -c1-200
    bash $D/fire.sh $ARM $MODE 120 sync || { echo "arm $ARM stopped"; exit 1; }
    grep -q '"verdict": "PASS"' $L/fire-$ARM.out || grep -q "RESUMED" $L/resume-$ARM.out 2>/dev/null || { echo "$ARM not PASS — stop"; exit 1; }
  done
  ( cd $D && node tabdiff.js a-post b-post ) > $D/RESULTS-tabdiff-ab.txt 2>&1; head -3 $D/RESULTS-tabdiff-ab.txt; grep DIFFERENT $D/RESULTS-tabdiff-ab.txt ;;
c)
  PLANT=1 bash $D/fire.sh c cand 120 sync || { echo "arm c stopped"; exit 1; }
  grep -q '"verdict": "PASS"' $L/fire-c.out || grep -q "RESUMED" $L/resume-c.out 2>/dev/null || { echo "c not PASS — stop"; exit 1; }
  ( cd $D && node tabdiff.js b-post c-post ) > $D/RESULTS-tabdiff-bc.txt 2>&1; head -3 $D/RESULTS-tabdiff-bc.txt ;;
close)
  mv $L/push-base.log $L/push-base-arm.log 2>/dev/null
  bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-220)"
  cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
  ( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && for c in 124 123 122 121; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160 ;;
esac
echo "RUN $STEP DONE $(date)"
