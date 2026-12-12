#!/bin/bash
# engine.403 step 2 bench. a = PROD stage 125; b = stage 125 + step 2 (7 files at c9e8efdbc), nothing planted;
# c = the same candidate with bench-only test rows (plant.js). Each arm: fresh live sync, C120..C123 in a row.
# Then restore the bench to stage 125 (= PROD), final sync, clear, compare per Cycle.
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-11-e403-s2; L=$D/logs
echo "RUN START $(date)"
LASTMODE=""
for spec in "a base" "b cand" "c cand"; do
  set -- $spec; ARM=$1; MODE=$2
  if [ "$MODE" != "$LASTMODE" ]; then
    bash $D/push.sh $MODE > $L/push-$MODE.log 2>&1 || { tail -5 $L/push-$MODE.log; echo "push $MODE failed — restoring"; break; }
    grep -E "^(PROD pull|bench pull-back|Deployed|staged differs|cand marker)" $L/push-$MODE.log | cut -c1-200
    LASTMODE=$MODE
  fi
  bash $D/fire.sh ${ARM}120 $MODE 120 || { echo "arm ${ARM}120 stopped — one retry"; mv $L/sync-${ARM}120.out $L/sync-${ARM}120-try1.out 2>/dev/null; bash $D/fire.sh ${ARM}120 $MODE 120 || { echo "stopped twice"; break; }; }
  grep -q '"verdict": "PASS"' $L/fire-${ARM}120.out || grep -q "RESUMED" $L/resume-${ARM}120.out 2>/dev/null || { echo "${ARM}120 not PASS — next arm"; continue; }
  for N in 121 122 123; do bash $D/next.sh $ARM $N || break; done
done
mv $L/push-base.log $L/push-base-arm.log
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back|Deployed)' $L/push-base.log | tr '\n' ' ' | cut -c1-220)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && for c in 123 122 121 120; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
for N in 120 121 122 123; do echo "######## C$N"; ( cd $D && CYC=$N node compare.js a$N b$N c$N ); done > $D/RESULTS-compare.txt 2>&1
echo "RUN DONE $(date)"
