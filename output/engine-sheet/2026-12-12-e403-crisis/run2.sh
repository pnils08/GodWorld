#!/bin/bash
# engine.403 crisis-sign bench: f = PROD stage 131, g = stage 131 + 1 file (generateCrisisBuckets.js, branch e403-crisis). Each arm: fresh live sync,
# one C120 fire. Then restore base, final sync, clear. Expected: g equals f unless a hood at the top of the housing number also drew a real
# sign that week; the detector draws no dice, so nothing else can move. Proof the channel is off = crisisNaming.test.js 8c, not this bench.
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-12-e403-crisis; L=$D/logs
echo "RUN START $(date)"
for spec in "h base" "i cand"; do
  set -- $spec; ARM=$1; MODE=$2
  bash $D/push.sh $MODE > $L/push-$MODE.log 2>&1 || { tail -5 $L/push-$MODE.log; echo "push $MODE failed — restoring"; break; }
  grep -E "^(PROD pull|bench pull-back|cand marker)" $L/push-$MODE.log | cut -c1-160
  bash $D/fire.sh ${ARM}120 $MODE 120 || { echo "arm ${ARM}120 stopped"; break; }
done
mv $L/push-base.log $L/push-base-arm.log
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-220)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
( cd $D && node tabdiff.js h120-post i120-post ) > $D/RESULTS-tabdiff-run2.txt 2>&1
echo "RUN DONE $(date)"
