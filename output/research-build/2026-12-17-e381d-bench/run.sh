#!/bin/bash
# engine.381 D bench (research-build 2026-12-17): ONE arm (Mike 12-17: one push, one fire, no base arm unless the read needs it).
# b = PROD stage 165 + migrationTrackingEngine.js at $COMMIT; one live sync, one C121 fire. Read: PASS, 0 new Engine_Errors, 0 MASS_EXODUS hooks.
set -uo pipefail
export BASEMAN=stage165.sha256 COMMIT=${COMMIT:?}
D=/root/GodWorld/output/research-build/2026-12-17-e381d-bench; L=$D/logs
echo "RUN START $(date)"; ok=1
pass() { grep -q '"verdict": "PASS"' $L/fire-$1.out || grep -q "RESUMED" $L/resume-$1.out 2>/dev/null; }
bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -3 $L/push-cand.log; exit 1; }
grep -E "^(PROD pull|PROD =|bench pull-back|cand marker|staged differs)" $L/push-cand.log | cut -c1-200
bash $D/fire.sh b cand 120 sync && pass b-c121 || { echo "b not PASS"; ok=0; }
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-200)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && for c in 124 123 122 121; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
echo "RUN DONE $(date) ok=$ok"
