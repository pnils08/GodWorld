#!/bin/bash
# engine.403 Task 13 bench: d = PROD stage 129, e = stage 129 + the move lines (1 file, branch e403-lines). Each arm: fresh live sync,
# the 38 approved rows appended to the bench Event_Content_Ledger, one C120 fire. Then restore base, final sync, clear.
# Expected: e equals d in who moves and every dice roll; only the move words, the hook's two new fields and S.moveLines differ.
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-12-e403-lines; L=$D/logs
echo "RUN START $(date)"
for spec in "d base" "e cand"; do
  set -- $spec; ARM=$1; MODE=$2
  bash $D/push.sh $MODE > $L/push-$MODE.log 2>&1 || { tail -5 $L/push-$MODE.log; echo "push $MODE failed — restoring"; break; }
  grep -E "^(PROD pull|bench pull-back|cand marker)" $L/push-$MODE.log | cut -c1-160
  bash $D/fire.sh ${ARM}120 $MODE 120 || { echo "arm ${ARM}120 stopped"; break; }
done
mv $L/push-base.log $L/push-base-arm.log
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-220)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
( cd $D && node tabdiff.js d120-post e120-post ) > $D/RESULTS-tabdiff.txt 2>&1
( cd $D && node readentry.js d,e 120 ) 2>&1 | grep -v "injected env" > $D/RESULTS-read.txt
echo "RUN DONE $(date)"
