#!/bin/bash
# arm c again after the plant's read-back check was fixed (the API drops trailing blank cells), then the run's tail.
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-11-e396-task4; L=$D/logs
bash $D/fire.sh c cand 120 || exit 1
grep -q '"verdict": "PASS"' $L/fire-c.out || grep -q "RESUMED C120" $L/resume-c.out 2>/dev/null || echo "arm c neither PASS nor resumed — read it"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
node $D/plant.js clean --apply 2>&1 | grep -v "injected env"
echo "RUN DONE $(date)"
