#!/bin/bash
# engine.379 bench: a = PROD stage 145, b = + 1 file (branch e379-archived-note). Each arm: a fresh live sync, one C120 fire.
# Then restore base, final sync, clear, compare tab by tab and read.
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-13-e379-bench; L=$D/logs
echo "RUN START $(date)"
for spec in "a base" "b cand"; do
  set -- $spec; ARM=$1; MODE=$2
  bash $D/push.sh $MODE > $L/push-$MODE.log 2>&1 || { tail -5 $L/push-$MODE.log; echo "push $MODE failed — restoring"; break; }
  grep -E "^(PROD pull|bench pull-back|cand marker)" $L/push-$MODE.log | cut -c1-160
  bash $D/fire.sh $ARM $MODE 121 || { echo "arm $ARM stopped"; break; }
  grep -q '"verdict": "PASS"' $L/fire-$ARM.out || grep -q "RESUMED" $L/resume-$ARM.out 2>/dev/null || { echo "$ARM not PASS — stop"; break; }
done
mv $L/push-base.log $L/push-base-arm.log 2>/dev/null
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-220)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && for c in 123 122 121 120; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
( cd $D && node tabdiff.js a-post b-post ) > $D/RESULTS-tabdiff.txt 2>&1
( cd $D && node read.js ) > $D/RESULTS-read.txt 2>&1; echo "read rc=$?"
echo "RUN DONE $(date)"
