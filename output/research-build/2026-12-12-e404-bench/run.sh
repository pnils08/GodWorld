#!/bin/bash
# engine.404 bench, SANDBOX 1004, base = PROD stage 129 (@264). Four fires, each from a fresh live sync except d:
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
  bash $D/push.sh base > $L/push-base.log 2>&1 || { tail -5 $L/push-base.log; echo "push base failed — stop"; return 1; }
  grep -E "^(PROD pull|staged|marker|bench pull-back|PUSHED_AT)" $L/push-base.log | cut -c1-200
  bash $D/fire.sh a base 119 yes no no 120 || return 1; ok a 120 || { echo "arm a not PASS — stop"; return 2; }
  bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -5 $L/push-cand.log; echo "push cand failed — stop"; return 1; }
  grep -E "^(PROD pull|staged|marker|bench pull-back|PUSHED_AT)" $L/push-cand.log | cut -c1-200
  bash $D/fire.sh b cand 119 yes 0 no 120 || return 1; ok b 120 || { echo "arm b not PASS — stop"; return 2; }
  bash $D/fire.sh c cand 119 yes 0.001 yes 120 || return 1; ok c 120 || { echo "arm c not PASS — stop"; return 2; }
  bash $D/fire.sh d cand 120 no no no || return 1; ok d 121 || { echo "arm d not PASS — stop"; return 2; }
}
arms; echo "ARMS rc=$?"
bash $D/push.sh base > $L/push-restore.log 2>&1; echo "restore push rc=$? $(grep -E '^(bench pull-back|PUSHED_AT)' $L/push-restore.log | tr '\n' ' ' | cut -c1-200)"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 121 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
echo "DONE $(date)"
