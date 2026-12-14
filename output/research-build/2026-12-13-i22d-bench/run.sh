#!/bin/bash
# i22d bench, SANDBOX 1004, base = PROD stage 146. Three C121 fires, each from a fresh live sync (live C120) + the same plant:
#   a = base                              (the comparison)
#   b = cand1: + the media-seen line      (2 files at 89a9b8efe)
#   c = cand2: + pipeline.134 Task 4       (5 files at the branch head; vs b: identical but the clock / random ids)
# Then the bench goes back to stage 146, resynced, cleared.
set -uo pipefail
export STAGE=/root/GodWorld/output/research-build/2026-12-13-i22d-bench/stage146.sha256
D=/root/GodWorld/output/research-build/2026-12-13-i22d-bench; L=$D/logs
echo "RUN START $(date)"
ok() { grep -q '"verdict": "PASS"' $L/fire-$1.out || grep -q "RESUMED C121" $L/resume-$1.out 2>/dev/null; }
arm() { # arm mode
  bash $D/push.sh $2 > $L/push-$2.log 2>&1 || { tail -5 $L/push-$2.log; echo "push $2 failed — stop"; return 1; }
  grep -E "^(PROD pull|staged|cand|base marker|bench pull-back|PUSHED_AT)" $L/push-$2.log | cut -c1-200
  bash $D/fire.sh $1 $2 || return 1; ok $1 || { echo "arm $1 not PASS — stop"; return 2; }
}
arms() { arm a base && arm b cand1 && arm c cand2; }
arms; echo "ARMS rc=$?"
mv $L/push-base.log $L/push-base-arm.log 2>/dev/null
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore push rc=$? $(grep -E '^(PROD pull|bench pull-back|PUSHED_AT)' $L/push-base.log | tr '\n' ' ' | cut -c1-220)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 121 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
( cd $D && node read.js ) > $D/RESULTS-read.txt 2>&1
echo "RUN DONE $(date)"
