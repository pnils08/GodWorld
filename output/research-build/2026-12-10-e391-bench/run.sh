#!/bin/bash
# engine.391 Task 4, all three arms at C120 from one live sync each, then the final resync (bench code left at the
# candidate = the PROD candidate; data = live C119).   bash run.sh
#   (a) base  = PROD stage 112
#   (b) cand  + neutral plants          — must equal (a) but for the expected list in predictions.md
#   (c) cand  + hot plants + the 24 ECL lines + one hard-light media row
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-10-e391-bench; L=$D/logs
echo "RUN START $(date)"
bash $D/push.sh base > $L/push-base.log 2>&1 || { tail -5 $L/push-base.log; echo "push base failed — stop"; exit 1; }
grep -E "^(PROD pull|staged|bench pull-back|Deployed|PUSHED_AT)|@[0-9]" $L/push-base.log | cut -c1-200
bash $D/fire.sh a base 120 || exit 1
grep -q '"verdict": "PASS"' $L/fire-a.out || grep -q "RESUMED C120" $L/resume-a.out 2>/dev/null || { echo "arm a neither PASS nor resumed — stop"; exit 2; }
bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -5 $L/push-cand.log; echo "push cand failed — stop"; exit 1; }
grep -E "^(PROD pull|staged|each new|bench pull-back|Deployed|PUSHED_AT)|@[0-9]" $L/push-cand.log | cut -c1-200
bash $D/fire.sh b cand 120 || exit 1
grep -q '"verdict": "PASS"' $L/fire-b.out || grep -q "RESUMED C120" $L/resume-b.out 2>/dev/null || { echo "arm b neither PASS nor resumed — stop"; exit 2; }
bash $D/fire.sh c cand 120 || exit 1
grep -q '"verdict": "PASS"' $L/fire-c.out || grep -q "RESUMED C120" $L/resume-c.out 2>/dev/null || echo "arm c neither PASS nor resumed — read it"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
echo "RUN DONE $(date)"
