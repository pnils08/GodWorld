#!/bin/bash
# engine.387 Task 8, one arm: push the code, reset the bench to live, snapshot, fire.
#   bash run-arm.sh <push mode t12|t123|base|cand> <last bench Cycle fired, for clearfire> <fires: 1|2>
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-09-e387-bench; ARM=$1; LAST=$2; FIRES=$3
echo "ARM $ARM START $(date)"
bash $D/push.sh $ARM > $D/logs/push-$ARM.log 2>&1 || { tail -5 $D/logs/push-$ARM.log; echo "push failed — stop"; exit 1; }
grep -E "^(PROD pull|staged|markers|PUSH TARGET|bench pull-back|DEPLOY TARGET|Deployed|PUSHED_AT)" $D/logs/push-$ARM.log
bash $D/reset.sh $LAST $ARM || exit 1
node $D/snap.js $ARM-pre 2>&1 | grep -v "injected env"
bash $D/fire.sh 119 $ARM f1
grep -q '"verdict": "PASS"' $D/logs/fire-$ARM-c120.out || grep -q "RESUMED C120" $D/logs/resume-$ARM-c120.out 2>/dev/null || { echo "C120 neither PASS nor resumed — stop"; exit 2; }
if [ "$FIRES" = 2 ]; then
  bash $D/fire.sh 120 $ARM f2 ecl   # the Task 9 bench rows on both arms: identical inputs (PROD's loader skips them closed)
fi
echo "ARM $ARM DONE $(date)"
