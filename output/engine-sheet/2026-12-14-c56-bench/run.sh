#!/bin/bash
# civic.56 bench: code = PROD stage 155 (no code change: lib/ and the board are Node-side). From a fresh live sync (C120):
# b: conversion + work 121, fire C121; b2: work 122, fire C122 (same bench). Then final sync + clear.
set -uo pipefail
export BASEMAN=stage155.sha256 COMMIT=none
D=/root/GodWorld/output/engine-sheet/2026-12-14-c56-bench; L=$D/logs
echo "RUN START $(date)"; ok=1
bash $D/push.sh base > $L/push-base.log 2>&1 || { tail -5 $L/push-base.log; echo "push base failed"; ok=0; }
grep -E "^(PROD pull|bench pull-back|staged differs)" $L/push-base.log | cut -c1-200
[ $ok = 1 ] && { PLANT=c56 bash $D/fire.sh b base 120 sync || { echo "b stopped"; ok=0; }; }
[ $ok = 1 ] && { grep -q '"verdict": "PASS"' $L/fire-b.out || grep -q "RESUMED" $L/resume-b.out 2>/dev/null || { echo "b not PASS"; ok=0; }; }
[ $ok = 1 ] && { PLANT=c56 bash $D/fire.sh b2 base 121 nosync || { echo "b2 stopped"; ok=0; }; }
[ $ok = 1 ] && { grep -q '"verdict": "PASS"' $L/fire-b2.out || grep -q "RESUMED" $L/resume-b2.out 2>/dev/null || { echo "b2 not PASS"; ok=0; }; }
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && for c in 124 123 122 121; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
echo "RUN DONE $(date) ok=$ok"
