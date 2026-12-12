#!/bin/bash
# engine.286 N31 bench: a = PROD stage 125 + twelve planted wake rows with no aim word; b = candidate + the same rows (expect = a on
# every tab); c = candidate + the same rows carrying col L (the aims); d = a second fire (C121) on c's state after three later rows
# (LETGO, a different aim, NONE). a, b, c each from a fresh live sync. Then bench code back to stage 125, resync, clear.
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-12-e286-bench; L=$D/logs
echo "RUN START $(date)"
ok() { grep -q '"verdict": "PASS"' $L/fire-$1.out || grep -q "RESUMED C$2" $L/resume-$1.out 2>/dev/null; }
steps() {
  bash $D/push.sh base > $L/push-base.log 2>&1 || { tail -5 $L/push-base.log; echo "push base failed — stop"; return 1; }
  grep -E "^(PROD pull|staged|marker|bench pull-back|PUSHED_AT)" $L/push-base.log | cut -c1-200
  bash $D/fire.sh a base 119 yes rows 120 || return 1; ok a 120 || { echo "arm a neither PASS nor resumed — stop"; return 2; }
  cp $L/push-base.log $L/push-base-arm-a.log
  bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -5 $L/push-cand.log; echo "push cand failed — stop"; return 1; }
  grep -E "^(PROD pull|staged|marker|bench pull-back|PUSHED_AT)" $L/push-cand.log | cut -c1-200
  bash $D/fire.sh b cand 119 yes rows 120 || return 1; ok b 120 || { echo "arm b neither PASS nor resumed — stop"; return 2; }
  bash $D/fire.sh c cand 119 yes aims 120 || return 1; ok c 120 || { echo "arm c neither PASS nor resumed — stop"; return 2; }
  bash $D/fire.sh d cand 120 no d || return 1; ok d 121 || { echo "arm d neither PASS nor resumed — read it"; return 2; }
}
steps; echo "ARMS rc=$?"
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore push rc=$? $(grep -E '^(bench pull-back|PUSHED_AT)' $L/push-base.log | tr '\n' ' ' | cut -c1-200)"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 121 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
echo "RUN DONE $(date)"
