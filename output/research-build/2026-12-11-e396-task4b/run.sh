#!/bin/bash
# engine.396 Task 4 fix: candidate = stage 119 + educationCareerEngine.js at dd9d256c8. Arms, each ONE C120 fire from a fresh live sync:
# (b) at seeds, (d) the chance on and NO tab (the engine's intents make School_Roll), (c) the chance on + a planted reading. Then the final sync.
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-11-e396-task4b; L=$D/logs
echo "RUN START $(date)"
bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -5 $L/push-cand.log; echo "push cand failed — stop"; exit 1; }
grep -E "^(PROD pull|staged|cand marker|bench pull-back|Deployed|PUSHED_AT)|@[0-9]" $L/push-cand.log | cut -c1-200
for ARM in b d c; do
  node $D/plant.js clean --apply 2>&1 | grep -v "injected env"
  bash $D/fire.sh $ARM cand 120 || exit 1
  grep -q '"verdict": "PASS"' $L/fire-$ARM.out || grep -q "RESUMED C120" $L/resume-$ARM.out 2>/dev/null || echo "arm $ARM neither PASS nor resumed — read it"
done
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
node $D/plant.js clean --apply 2>&1 | grep -v "injected env"
echo "RUN DONE $(date)"
