#!/bin/bash
# engine.403 Friction-tint bench: j = PROD stage 132, k = stage 132 + 1 file (runNeighborhoodEngine.js, branch e403-friction). Each arm: fresh live
# sync, one C120 fire. Then restore base, final sync, clear. NOT a tab-equality bench: the tint ends a citizen's turn early, so dice shift after the
# first citizen it used to hit, and the live ledger may move between the syncs. Read = counts: hood-pressure lines j > 0, k = 0; errors 0.
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-12-e403-friction; L=$D/logs
echo "RUN START $(date)"
for spec in "j base" "k cand"; do
  set -- $spec; ARM=$1; MODE=$2
  bash $D/push.sh $MODE > $L/push-$MODE.log 2>&1 || { tail -5 $L/push-$MODE.log; echo "push $MODE failed — restoring"; break; }
  grep -E "^(PROD pull|bench pull-back|cand marker)" $L/push-$MODE.log | cut -c1-160
  bash $D/fire.sh ${ARM}120 $MODE 120 || { echo "arm ${ARM}120 stopped"; break; }
done
mv $L/push-base.log $L/push-base-arm.log
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-220)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
( cd $D && node tabdiff.js j120-post k120-post ) > $D/RESULTS-tabdiff.txt 2>&1
echo "RUN DONE $(date)"
