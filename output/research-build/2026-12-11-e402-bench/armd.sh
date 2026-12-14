#!/bin/bash
# arm d: the candidate with NO plant, C120 from a fresh live sync — the code-neutral control against arm a (PROD, Valdez held).
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-11-e402-bench; L=$D/logs
bash $D/fire.sh d cand 119 yes no 120 || exit 1
grep -q '"verdict": "PASS"' $L/fire-d.out || grep -q "RESUMED C120" $L/resume-d.out 2>/dev/null || echo "arm d neither PASS nor resumed — read it"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final2.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final2.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
echo "RUN DONE $(date)"
