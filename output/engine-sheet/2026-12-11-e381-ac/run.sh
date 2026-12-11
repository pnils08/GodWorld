#!/bin/bash
# engine.381 A + week count on stage 121: three planted arms. a = PROD 121, b = 121 + A, c = 121 + A + count. Then restore base, final sync, compare.
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-11-e381-ac; L=$D/logs
echo "RUN START $(date)"
for spec in "a base" "b cand" "c cand2"; do
  set -- $spec; ARM=$1; MODE=$2
  bash $D/push.sh $MODE > $L/push-$MODE.log 2>&1 || { tail -5 $L/push-$MODE.log; echo "push $MODE failed — restoring base"; break; }
  grep -E "^(PROD pull|bench pull-back|Deployed)" $L/push-$MODE.log | cut -c1-160
  bash $D/fire-plant.sh $ARM $MODE 120 || { echo "arm $ARM stopped — one retry of the arm"; mv $L/sync-$ARM.out $L/sync-$ARM-try1.out 2>/dev/null; bash $D/fire-plant.sh $ARM $MODE 120 || { echo "arm $ARM stopped twice — restoring base"; break; }; }
done
mv $L/push-base.log $L/push-base-arm.log
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back|Deployed)' $L/push-base.log | tr '\n' ' ' | cut -c1-220)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
( cd $D && node compare.js a b c ) > $D/RESULTS-compare.txt 2>&1
echo "RUN DONE $(date)"
