#!/bin/bash
# Legends pool + retired player keeps fame bench: a = PROD stage 143, b = stage 143 + 1 file (branch gec66-legend-status). Each arm: a fresh live
# sync, C120, then C121 on its own C120 (the sighting is saved one Cycle and read the next, so the tag needs two fires).
# Then restore base, final sync, clear, compare tab by tab and read.
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-13-legends-bench; L=$D/logs
echo "RUN START $(date)"
for spec in "a base" "b cand"; do
  set -- $spec; ARM=$1; MODE=$2
  bash $D/push.sh $MODE > $L/push-$MODE.log 2>&1 || { tail -5 $L/push-$MODE.log; echo "push $MODE failed — restoring"; break; }
  grep -E "^(PROD pull|bench pull-back|cand marker)" $L/push-$MODE.log | cut -c1-160
  bash $D/fire.sh ${ARM}120 $MODE 121 || { echo "arm ${ARM}120 stopped"; break; }
  grep -q '"verdict": "PASS"' $L/fire-${ARM}120.out || grep -q "RESUMED" $L/resume-${ARM}120.out 2>/dev/null || { echo "${ARM}120 not PASS — stop"; break; }
  bash $D/next.sh $ARM 121 || { echo "arm ${ARM}121 stopped"; break; }
done
mv $L/push-base.log $L/push-base-arm.log 2>/dev/null
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-220)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && for c in 123 122 121 120; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
for N in 120 121; do ( cd $D && node tabdiff.js a$N-post b$N-post ); done > $D/RESULTS-tabdiff.txt 2>&1
( cd $D && node read.js ) > $D/RESULTS-read.txt 2>&1; echo "read rc=$?"
echo "RUN DONE $(date)"
