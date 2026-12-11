#!/bin/bash
# engine.386 bench, one arm: push the code, reset the bench to live, snapshot, fire C120 then C121.
#   bash run-arm.sh baseline|candidate base|cand <last bench Cycle fired>
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-09-e386-bench; MODE=$1; ARM=$2; LAST=$3
bash $D/push.sh $MODE > $D/logs/push-$ARM.log 2>&1 || { tail -3 $D/logs/push-$ARM.log; echo "push failed — stop"; exit 1; }
tail -4 $D/logs/push-$ARM.log
bash $D/reset.sh $LAST $ARM || exit 1
node $D/snap.js pre$( [ $ARM = base ] && echo "" || echo "-cand" ) 2>&1 | grep -v "injected env" | cut -c1-160
bash $D/fire.sh 119 $ARM; grep -q "\"verdict\": \"PASS\"" $D/logs/fire-$ARM-c120.out || grep -q "RESUMED C120" $D/logs/resume-$ARM-c120.out 2>/dev/null || { echo "C120 neither PASS nor resumed — stop before C121"; exit 2; }
bash $D/fire.sh 120 $ARM
echo "ARM $ARM DONE $(date)"
