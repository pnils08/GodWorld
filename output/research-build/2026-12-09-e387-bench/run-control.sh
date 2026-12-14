#!/bin/bash
# engine.387 Task 8 follow-up: base (stage 109, @311, no push) fired at C120 twice from fresh resyncs.
#   ctlA: right after the base arm's C121 run (as the first base fire was) — the noise floor against base-post120
#   ctlB: right after ctlA's C120 run (as t12 was, after a C120 run) — the deciding control
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-09-e387-bench
echo "CONTROL START $(date)"
bash $D/reset.sh 121 ctlA || exit 1
node $D/snap.js ctlA-pre 2>&1 | grep -v "injected env"
bash $D/fire.sh 119 ctlA f1
grep -q '"verdict": "PASS"' $D/logs/fire-ctlA-c120.out || grep -q "RESUMED C120" $D/logs/resume-ctlA-c120.out 2>/dev/null || { echo "ctlA neither PASS nor resumed — stop"; exit 2; }
bash $D/reset.sh 120 ctlB || exit 1
node $D/snap.js ctlB-pre 2>&1 | grep -v "injected env"
bash $D/fire.sh 119 ctlB f1
grep -q '"verdict": "PASS"' $D/logs/fire-ctlB-c120.out || grep -q "RESUMED C120" $D/logs/resume-ctlB-c120.out 2>/dev/null || { echo "ctlB neither PASS nor resumed — stop"; exit 2; }
bash $D/reset.sh 120 final2 || exit 1
echo "CONTROL DONE $(date)"
