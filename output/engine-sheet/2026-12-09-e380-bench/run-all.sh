#!/bin/bash
# engine.380 Task 6: three arms from one synced live state (C119), each: reset (sync from live, guard 0, clear fire, clear
# checkpoint) -> push -> fire C120 -> readback. Then a final reset and the bench restored to stage 110.
#   bash run-all.sh   (log: logs/run-all.log)
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-09-e380-bench; L=$D/logs; cd /root/GodWorld
for spec in "base base" "cand cand" "plant cand"; do
  set -- $spec; ARM=$1; PUSH=$2
  echo "===== ARM $ARM (code $PUSH) $(date)"
  bash $D/reset.sh 120 pre-$ARM || { echo "reset failed — stop"; exit 1; }
  if [ "$ARM" != plant ]; then bash $D/push.sh $PUSH > $L/push-$PUSH.log 2>&1 || { echo "push $PUSH failed"; tail -5 $L/push-$PUSH.log; exit 1; }; tail -3 $L/push-$PUSH.log; fi
  bash $D/fire.sh 119 $ARM $PUSH || { echo "fire $ARM failed — stop"; exit 1; }
done
echo "===== RESTORE $(date)"
bash $D/reset.sh 120 final
bash $D/push.sh base > $L/push-restore.log 2>&1 && tail -2 $L/push-restore.log
echo "DONE $(date)"
