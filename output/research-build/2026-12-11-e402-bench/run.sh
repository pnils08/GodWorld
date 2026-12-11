#!/bin/bash
# engine.402 bench: (a) PROD stage 120 + Valdez planted (held), (b) candidate + Valdez planted (minted, placed), each one C120 fire from a
# fresh live sync; (c) candidate, C121 on b's state (week two: does the move's bar hold him). Final sync; bench code left at the candidate.
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-11-e402-bench; L=$D/logs
echo "RUN START $(date)"
bash $D/push.sh base > $L/push-base.log 2>&1 || { tail -5 $L/push-base.log; echo "push base failed — stop"; exit 1; }
grep -E "^(PROD pull|staged|bench pull-back|PUSHED_AT)" $L/push-base.log | cut -c1-200
bash $D/fire.sh a base 119 yes yes 120 || exit 1
grep -q '"verdict": "PASS"' $L/fire-a.out || grep -q "RESUMED C120" $L/resume-a.out 2>/dev/null || { echo "arm a neither PASS nor resumed — stop"; exit 2; }
bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -5 $L/push-cand.log; echo "push cand failed — stop"; exit 1; }
grep -E "^(PROD pull|staged|cand marker|bench pull-back|PUSHED_AT)" $L/push-cand.log | cut -c1-200
bash $D/fire.sh b cand 119 yes yes 120 || exit 1
grep -q '"verdict": "PASS"' $L/fire-b.out || grep -q "RESUMED C120" $L/resume-b.out 2>/dev/null || { echo "arm b neither PASS nor resumed — stop"; exit 2; }
bash $D/fire.sh c cand 120 no no || exit 1
grep -q '"verdict": "PASS"' $L/fire-c.out || grep -q "RESUMED C121" $L/resume-c.out 2>/dev/null || echo "arm c neither PASS nor resumed — read it"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 121 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
echo "RUN DONE $(date)"
