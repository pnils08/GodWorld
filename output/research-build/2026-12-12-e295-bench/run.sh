#!/bin/bash
# engine.295 bench: four C120 arms, each from a fresh live sync. 1 = PROD stage 125; 2 = + club books; 3 = + the loss rule;
# 4 = tip + the bench copy's Oaks takings cell and running-costs dial. Then restore the bench code to stage 125, resync, clear.
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-12-e295-bench; L=$D/logs
echo "RUN START $(date)"
arm() { # <arm> <mode> <plant>
  bash $D/push.sh $2 > $L/push-$2.log 2>&1 || { tail -5 $L/push-$2.log; echo "push $2 failed — stop"; return 1; }
  grep -E "^(PROD pull|staged|marker|bench pull-back|PUSHED_AT)" $L/push-$2.log | cut -c1-200
  bash $D/fire.sh $1 $2 119 yes $3 120 || return 1
  grep -q '"verdict": "PASS"' $L/fire-$1.out || grep -q "RESUMED C120" $L/resume-$1.out 2>/dev/null || { echo "arm $1 neither PASS nor resumed — stop"; return 2; }
}
arm 1 base no && arm 2 t2 no && arm 3 t3 no && arm 4 tip yes; echo "ARMS rc=$?"
cp $L/push-base.log $L/push-base-arm1.log
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore push rc=$? $(grep -E '^(bench pull-back|PUSHED_AT)' $L/push-base.log | tr '\n' ' ' | cut -c1-200)"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
echo "RUN DONE $(date)"
