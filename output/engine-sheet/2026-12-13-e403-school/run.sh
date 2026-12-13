#!/bin/bash
# engine.403 school-drift bench: s = stage 137 + 2 files (engine94SheetContract.js + updateNeighborhoodDemographics.js, branch e403-school), one C120 fire from a fresh live sync.
# Candidate arm only: no hood clears the crime bar, so the pool is not drawn either way; the read is PASS, 0 new errors, 0 retired lines. Then restore base.
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-13-e403-school; L=$D/logs
echo "RUN START $(date)"
for spec in "s cand"; do
  set -- $spec; ARM=$1; MODE=$2
  bash $D/push.sh $MODE > $L/push-$MODE.log 2>&1 || { tail -5 $L/push-$MODE.log; echo "push $MODE failed — restoring"; break; }
  grep -E "^(PROD pull|bench pull-back|cand marker)" $L/push-$MODE.log | cut -c1-160
  bash $D/fire.sh ${ARM}120 $MODE 120 || { echo "arm ${ARM}120 stopped"; break; }
done
mv $L/push-base.log $L/push-base-arm.log
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-220)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
echo "RUN DONE $(date)"
