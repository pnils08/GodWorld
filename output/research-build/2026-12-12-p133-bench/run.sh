#!/bin/bash
# pipeline.133 bench: a = PROD stage 126; b = candidate (the switch week); c = a second fire on b's state (the steady week).
# a and b each from a fresh live sync. Then bench code back to stage 126, resync, clear.
#   bash run.sh <candidate commit> <E = live cycleCount now>
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-12-p133-bench; L=$D/logs
CAND=${1:?candidate commit}; E=${2:?live cycle now}; N=$((E+1)); N2=$((E+2))
echo "RUN START $(date) cand $CAND E $E"
ok() { grep -q '"verdict": "PASS"' $L/fire-$1.out || grep -q "RESUMED C$2" $L/resume-$1.out 2>/dev/null; }
steps() {
  bash $D/push.sh base $CAND > $L/push-base.log 2>&1 || { tail -5 $L/push-base.log; echo "push base failed — stop"; return 1; }
  grep -E "^(PROD pull|staged|marker|bench pull-back|PUSHED_AT)" $L/push-base.log | cut -c1-200
  bash $D/fire.sh a base $E yes $N || return 1; ok a $N || { echo "arm a neither PASS nor resumed — stop"; return 2; }
  cp $L/push-base.log $L/push-base-arm-a.log
  bash $D/push.sh cand $CAND > $L/push-cand.log 2>&1 || { tail -5 $L/push-cand.log; echo "push cand failed — stop"; return 1; }
  grep -E "^(PROD pull|staged|marker|bench pull-back|PUSHED_AT)" $L/push-cand.log | cut -c1-200
  bash $D/fire.sh b cand $E yes $N || return 1; ok b $N || { echo "arm b neither PASS nor resumed — stop"; return 2; }
  bash $D/fire.sh c cand $N no || return 1; ok c $N2 || { echo "arm c neither PASS nor resumed — read it"; return 2; }
}
steps; echo "ARMS rc=$?"
bash $D/push.sh base $CAND > $L/push-base.log 2>&1; echo "restore push rc=$? $(grep -E '^(bench pull-back|PUSHED_AT)' $L/push-base.log | tr '\n' ' ' | cut -c1-200)"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js $N2 && node 2026-10-19-benchclear.js $N && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
echo "RUN DONE $(date)"
