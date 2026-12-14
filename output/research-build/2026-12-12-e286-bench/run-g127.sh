#!/bin/bash
# engine.286 N31, one combined arm on a stage 127 base (PROD moved 14:06 with pipeline.133): g = stage 127 + the merged tree's six files
# at becb5668f, the 72 wide rows with col L, C120 from a fresh live sync. The pushed tree is the PROD candidate (stage 128). Then the
# bench goes back to stage 127, resynced, cleared.
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-12-e286-bench; L=$D/logs
echo "G START $(date)"
ok() { grep -q '"verdict": "PASS"' $L/fire-$1.out || grep -q "RESUMED C$2" $L/resume-$1.out 2>/dev/null; }
steps() {
  bash $D/push127.sh cand > $L/push-cand-127.log 2>&1 || { tail -5 $L/push-cand-127.log; echo "push cand failed — stop"; return 1; }
  grep -E "^(PROD pull|staged|marker|bench pull-back|PUSHED_AT)" $L/push-cand-127.log | cut -c1-200
  cp $L/push-cand-127.log $L/push-cand.log
  bash $D/fire.sh g cand 119 yes waims 120 || return 1; ok g 120 || { echo "arm g neither PASS nor resumed — stop"; return 2; }
}
steps; echo "ARMS rc=$?"
bash $D/push127.sh base > $L/push-base-127.log 2>&1; echo "restore push rc=$? $(grep -E '^(bench pull-back|PUSHED_AT)' $L/push-base-127.log | tr '\n' ' ' | cut -c1-200)"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
echo "G DONE $(date)"
