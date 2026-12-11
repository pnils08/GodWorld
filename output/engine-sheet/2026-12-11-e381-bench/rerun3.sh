#!/bin/bash
# engine.381 arm b3: the candidate at c945d19c0 (moving up / moving down; Task 9 dropped), one C120 fire from a fresh live sync, then the final sync.
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-11-e381-bench; L=$D/logs
echo "RERUN3 START $(date)"
bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -5 $L/push-cand.log; echo "push cand failed — stop"; exit 1; }
grep -E "^(PROD pull|staged|cand marker|bench pull-back|Deployed|PUSHED_AT)|@[0-9]" $L/push-cand.log | cut -c1-200
cp $L/fire-b.out $L/fire-b1.out 2>/dev/null
bash $D/fire.sh b3 cand 120 || exit 1
grep -q '"verdict": "PASS"' $L/fire-b3.out || grep -q "RESUMED C120" $L/resume-b3.out 2>/dev/null || echo "arm b3 neither PASS nor resumed — read it"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
echo "RERUN3 DONE $(date)"
