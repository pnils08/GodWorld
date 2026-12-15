#!/bin/bash
# engine.404 combined arm on the stage 130 base (PROD moved 19:38, engine.403 Task 13; disjoint files): g = stage 130 + the 15 files at
# b994ebeea, dial 0.001 + the 50 lines, C120 from a fresh live sync. The pushed tree is the PROD candidate (stage 131). Then back to stage 130.
# (stage 129 four-arm header kept below for reference:)
#   a = base, C120                      (the comparison)
#   b = cand, dial 0, no lines, C120    (exact against a except visit rows — unless a named small ambulance call: P1)
#   c = cand, dial 0.001 + the 50 lines on the bench ECL, C120
#   d = cand, second fire on c's state, C121 (reads c's visit carry)
# Then the bench goes back to stage 129, resynced, cleared.
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-12-e404-bench; L=$D/logs
echo "START $(date)"
ok() { grep -q '"verdict": "PASS"' $L/fire-$1.out || grep -q "RESUMED C$2" $L/resume-$1.out 2>/dev/null; }
arms() {
  bash $D/push130.sh cand > $L/push-cand-130.log 2>&1 || { tail -5 $L/push-cand-130.log; echo "push cand failed — stop"; return 1; }
  grep -E "^(PROD pull|staged|marker|bench pull-back|PUSHED_AT)" $L/push-cand-130.log | cut -c1-200
  cp $L/push-cand-130.log $L/push-cand.log
  bash $D/fire.sh g cand 119 yes 0.001 yes 120 || return 1; ok g 120 || { echo "arm g not PASS — stop"; return 2; }
}
arms; echo "ARMS rc=$?"
bash $D/push130.sh base > $L/push-restore-130.log 2>&1; echo "restore push rc=$? $(grep -E '^(bench pull-back|PUSHED_AT)' $L/push-restore-130.log | tr '\n' ' ' | cut -c1-200)"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
echo "DONE $(date)"
