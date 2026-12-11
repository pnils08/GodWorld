#!/bin/bash
# engine.396 Task 4: (a) PROD stage 118, (b) + the two files at 79c37d279 at the seeds, (c) the same code with the chance at 1 and a planted
# School_Roll reading one Cycle old (three children set up for a hard week), each ONE C120 fire from a fresh live sync;
# then the final sync (bench code left at the candidate).   bash run.sh <fire record cycle to clear first>
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-11-e396-task4; L=$D/logs; FIRST=${1:?first clearfire cycle}
echo "RUN START $(date)"
bash $D/push.sh base > $L/push-base.log 2>&1 || { tail -5 $L/push-base.log; echo "push base failed — stop"; exit 1; }
grep -E "^(PROD pull|staged|bench pull-back|Deployed|PUSHED_AT)|@[0-9]" $L/push-base.log | cut -c1-200
bash $D/fire.sh a base $FIRST || exit 1
grep -q '"verdict": "PASS"' $L/fire-a.out || grep -q "RESUMED C120" $L/resume-a.out 2>/dev/null || { echo "arm a neither PASS nor resumed — stop"; exit 2; }
bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -5 $L/push-cand.log; echo "push cand failed — stop"; exit 1; }
grep -E "^(PROD pull|staged|cand marker|bench pull-back|Deployed|PUSHED_AT)|@[0-9]" $L/push-cand.log | cut -c1-200
bash $D/fire.sh b cand 120 || exit 1
grep -q '"verdict": "PASS"' $L/fire-b.out || grep -q "RESUMED C120" $L/resume-b.out 2>/dev/null || echo "arm b neither PASS nor resumed — read it"
bash $D/fire.sh c cand 120 || exit 1
grep -q '"verdict": "PASS"' $L/fire-c.out || grep -q "RESUMED C120" $L/resume-c.out 2>/dev/null || echo "arm c neither PASS nor resumed — read it"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
node $D/plant.js clean --apply 2>&1 | grep -v "injected env"
echo "RUN DONE $(date)"
