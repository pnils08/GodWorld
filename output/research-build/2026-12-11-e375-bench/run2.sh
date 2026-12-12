#!/bin/bash
# engine.375 bench (draft Factors cell, bench only): (a) PROD stage 123, (b) candidate, each one C120 fire from a fresh live sync, no plant; tabs compared a vs b. Was: (a) PROD stage 120 + Valdez planted (held), (b) candidate + Valdez planted (minted, placed), each one C120 fire from a
# fresh live sync; (c) candidate, C121 on b's state (week two: does the move's bar hold him). Final sync; bench code left at the candidate.
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-11-e375-bench; L=$D/logs
echo "RUN START $(date)"
bash $D/push.sh base > $L/push-base.log 2>&1 || { tail -5 $L/push-base.log; echo "push base failed — stop"; exit 1; }
grep -E "^(PROD pull|staged|bench pull-back|PUSHED_AT)" $L/push-base.log | cut -c1-200
bash $D/fire.sh a2 base 119 yes no 120 || exit 1
grep -q '"verdict": "PASS"' $L/fire-a2.out || grep -q "RESUMED C120" $L/resume-a2.out 2>/dev/null || { echo "arm a2 neither PASS nor resumed — stop"; exit 2; }
bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -5 $L/push-cand.log; echo "push cand failed — stop"; exit 1; }
grep -E "^(PROD pull|staged|cand marker|bench pull-back|PUSHED_AT)" $L/push-cand.log | cut -c1-200
bash $D/fire.sh b2 cand 119 yes no 120 || exit 1
grep -q '"verdict": "PASS"' $L/fire-b2.out || grep -q "RESUMED C120" $L/resume-b2.out 2>/dev/null || { echo "arm b2 neither PASS nor resumed — stop"; exit 2; }
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
bash $D/push.sh base > $L/push-restore.log 2>&1; echo "restore base rc=$? $(grep -E '^bench pull-back' $L/push-restore.log)"
echo "RUN DONE $(date)"
