#!/bin/bash
# engine.286 N31 bench, wide arms on a stage 126 base: the candidate (the merged tree's six files at becb5668f) on the twelve rows plus sixty citizens who pass the gates ahead of the
# child, home and work rolls (wide.json). e = the 72 rows with no aim word; f = the same rows with col L. Each from a fresh live sync.
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-12-e286-bench; L=$D/logs
echo "WIDE START $(date)"
ok() { grep -q '"verdict": "PASS"' $L/fire-$1.out || grep -q "RESUMED C$2" $L/resume-$1.out 2>/dev/null; }
steps() {
  bash $D/push126.sh cand > $L/push-cand.log 2>&1 || { tail -5 $L/push-cand.log; echo "push cand failed — stop"; return 1; }
  grep -E "^(PROD pull|staged|marker|bench pull-back|PUSHED_AT)" $L/push-cand.log | cut -c1-200
  bash $D/fire.sh e cand 119 yes wrows 120 || return 1; ok e 120 || { echo "arm e neither PASS nor resumed — stop"; return 2; }
  bash $D/fire.sh f cand 119 yes waims 120 || return 1; ok f 120 || { echo "arm f neither PASS nor resumed — stop"; return 2; }
}
steps; echo "ARMS rc=$?"
bash $D/push126.sh base > $L/push-base.log 2>&1; echo "restore push rc=$? $(grep -E '^(bench pull-back|PUSHED_AT)' $L/push-base.log | tr '\n' ' ' | cut -c1-200)"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
echo "WIDE DONE $(date)"
