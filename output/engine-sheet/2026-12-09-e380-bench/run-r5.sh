#!/bin/bash
# engine.380 R5 partner fix: one arm on SANDBOX 1004 from a live C119 sync — stage 111 + generateCitizensEvents.js at the
# R5 commit, with the Task 5 set planted — fire C120, readback; then restore (sync, push stage 111).  bash run-r5.sh
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-09-e380-bench; L=$D/logs; cd /root/GodWorld
echo "===== ARM r5plant $(date)"
bash $D/reset.sh 120 pre-r5 || { echo "reset failed — stop"; exit 1; }
bash $D/push-r5.sh cand > $L/push-r5cand.log 2>&1 || { echo "push failed"; tail -5 $L/push-r5cand.log; exit 1; }; tail -3 $L/push-r5cand.log
bash $D/fire.sh 119 plant r5cand || { echo "fire failed — stop"; exit 1; }
cp $D/reads/plant-c120.json $D/reads/r5plant-c120.json
echo "===== RESTORE $(date)"
bash $D/reset.sh 120 final-r5
bash $D/push-r5.sh base > $L/push-r5restore.log 2>&1 && tail -2 $L/push-r5restore.log
echo "DONE $(date)"
