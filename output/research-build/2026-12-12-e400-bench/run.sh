#!/bin/bash
# engine.400 bench (plan Task 5), SANDBOX 1004, base = PROD stage 137. Three C120 fires, each from a fresh live sync:
#   a = base                         (the comparison)
#   b = cand (8 files at $COMMIT)    (Acceptance 1, 2, 4: incidents / arrests / census = a; kinds sum; court by kind; census column self-arms)
#   c = cand + plant                 (Acceptance 3: bench-only, Tier 3/4 ENGINE citizens at integrity 5, carried clearance 0.7 — citizen crimes
#                                     happen; cleared where the seeded draw falls under the hood's clearance; every copy of the week moves)
# Then the bench goes back to stage 137, resynced, cleared.
set -uo pipefail
export COMMIT=${COMMIT:?set COMMIT} STAGE=/root/GodWorld/output/research-build/2026-12-12-e400-bench/stage137.sha256
D=/root/GodWorld/output/research-build/2026-12-12-e400-bench; L=$D/logs
echo "RUN START $(date) COMMIT $COMMIT"
ok() { grep -q '"verdict": "PASS"' $L/fire-$1.out || grep -q "RESUMED C120" $L/resume-$1.out 2>/dev/null; }
arms() {
  bash $D/push.sh base > $L/push-base.log 2>&1 || { tail -5 $L/push-base.log; echo "push base failed — stop"; return 1; }
  grep -E "^(PROD pull|base marker|bench pull-back|PUSHED_AT)" $L/push-base.log | cut -c1-200
  bash $D/fire.sh a base 120 || return 1; ok a || { echo "arm a not PASS — stop"; return 2; }
  bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -5 $L/push-cand.log; echo "push cand failed — stop"; return 1; }
  grep -E "^(PROD pull|staged|cand marker|bench pull-back|PUSHED_AT)" $L/push-cand.log | cut -c1-200
  bash $D/fire.sh b cand 120 || return 1; ok b || { echo "arm b not PASS — stop"; return 2; }
  bash $D/fire.sh c cand 120 plant || return 1; ok c || { echo "arm c not PASS — stop"; return 2; }
}
arms; echo "ARMS rc=$?"
mv $L/push-base.log $L/push-base-arm.log 2>/dev/null
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore push rc=$? $(grep -E '^(PROD pull|bench pull-back|PUSHED_AT)' $L/push-base.log | tr '\n' ' ' | cut -c1-220)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
( cd $D && node read.js ) > $D/RESULTS-read.txt 2>&1
echo "RUN DONE $(date)"
