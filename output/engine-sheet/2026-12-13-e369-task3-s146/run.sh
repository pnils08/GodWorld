#!/bin/bash
# engine.369 Task 3 bench (engine-sheet 2026-12-13): a = PROD base, one C121 fire from a fresh live sync (live = C120);
# b = base + the 3 Task 3 files at $COMMIT, C121 from a fresh live sync (the pass runs), then b2 = C122 on b's state (the pass must not run).
# Then restore base, final sync, clear, compare a/b tab by tab.   BASEMAN=stageNNN.sha256 COMMIT=<sha> bash run.sh
set -uo pipefail
: "${BASEMAN:?}" "${COMMIT:?}"; export BASEMAN COMMIT
D=/root/GodWorld/output/engine-sheet/2026-12-13-e369-task3-s146; L=$D/logs
echo "RUN START $(date) BASEMAN=$BASEMAN COMMIT=$COMMIT"
ok=1
for spec in "a base 120 sync" "b cand 120 sync" "b2 cand 121 nosync"; do
  set -- $spec; ARM=$1; MODE=$2; E=$3; SY=$4
  if [ "$ARM" != b2 ]; then
    bash $D/push.sh $MODE > $L/push-$MODE.log 2>&1 || { tail -5 $L/push-$MODE.log; echo "push $MODE failed — restoring"; ok=0; break; }
    grep -E "^(PROD pull|bench pull-back|cand marker|staged differs)" $L/push-$MODE.log | cut -c1-200
  fi
  bash $D/fire.sh $ARM $MODE $E $SY || { echo "arm $ARM stopped"; ok=0; break; }
  grep -q '"verdict": "PASS"' $L/fire-$ARM.out || grep -q "RESUMED" $L/resume-$ARM.out 2>/dev/null || { echo "$ARM not PASS — stop"; ok=0; break; }
done
mv $L/push-base.log $L/push-base-arm.log 2>/dev/null
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-220)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && for c in 124 123 122 121; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
( cd $D && node tabdiff.js a-post b-post ) > $D/RESULTS-tabdiff.txt 2>&1
echo "RUN DONE $(date) ok=$ok"
