#!/bin/bash
# engine.413 Leg 1 bench (2026-12-18 es): one arm (Mike 2026-12-17: one push, one arm). Candidate push, live sync,
# householdCarriesChildOn = 1 planted on the bench, C121 then C122; restore stage 168, final live sync, clear, read.
set -uo pipefail
export BASEMAN=stage168.sha256 COMMIT=${COMMIT:?}
D=/root/GodWorld/output/engine-sheet/2026-12-18-e413-leg1-bench; L=$D/logs
echo "RUN START $(date)"; ok=1
pass() { grep -q '"verdict": "PASS"' $L/fire-$1.out || grep -q "RESUMED" $L/resume-$1.out 2>/dev/null; }
bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -3 $L/push-cand.log; exit 1; }
bash $D/fire.sh c cand 120 sync on && pass c-c121 || { echo "c C121 not PASS"; ok=0; }
[ $ok = 1 ] && { bash $D/fire.sh c cand 121 nosync && pass c-c122 || { echo "c C122 not PASS"; ok=0; }; }
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-200)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && for c in 124 123 122 121; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
( cd $D && node read.js ) > $D/RESULTS-read.txt 2>&1; tail -30 $D/RESULTS-read.txt
echo "RUN DONE $(date) ok=$ok"
