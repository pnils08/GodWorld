#!/bin/bash
# engine.381: arm b after the stopped run (arm a done 11:37; bench code already @347 = the candidate). Resync, fire, final sync.
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-11-e381-bench; L=$D/logs
echo "FINISH START $(date)"
bash $D/fire.sh b cand 120 || exit 1
grep -q '"verdict": "PASS"' $L/fire-b.out || grep -q "RESUMED C120" $L/resume-b.out 2>/dev/null || echo "arm b neither PASS nor resumed — read it"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
echo "FINISH DONE $(date)"
