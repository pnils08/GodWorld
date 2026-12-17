#!/bin/bash
# civic.55 T1 bench: a = PROD stage 160, b = + 4 engine files at $COMMIT (switch off), c = the same code, switch on.
# Every arm: one fresh live sync, the five bench motions planted, one C121 fire; c also fires C122 on the same state.
set -uo pipefail
export BASEMAN=stage160.sha256 COMMIT=${COMMIT:?}
D=/root/GodWorld/output/engine-sheet/2026-12-17-c55-bench; L=$D/logs
echo "RUN START $(date)"; ok=1
pass() { grep -q '"verdict": "PASS"' $L/fire-$1.out || grep -q "RESUMED" $L/resume-$1.out 2>/dev/null; }
bash $D/push.sh base > $L/push-base.log 2>&1 || { tail -3 $L/push-base.log; exit 1; }
grep -E "^(PROD pull|bench pull-back)" $L/push-base.log | cut -c1-200
bash $D/fire.sh a base 120 sync && pass a-c121 || { echo "a not PASS"; ok=0; }
if [ $ok = 1 ]; then
  bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -3 $L/push-cand.log; ok=0; }
  grep -E "^(PROD pull|PROD =|bench pull-back|cand marker|staged differs)" $L/push-cand.log | cut -c1-200
fi
[ $ok = 1 ] && { bash $D/fire.sh b cand 120 sync && pass b-c121 || { echo "b not PASS"; ok=0; }; }
[ $ok = 1 ] && { bash $D/fire.sh c cand 120 sync on && pass c-c121 || { echo "c C121 not PASS"; ok=0; }; }
[ $ok = 1 ] && { bash $D/fire.sh c cand 121 nosync && pass c-c122 || { echo "c C122 not PASS"; ok=0; }; }
mv $L/push-base.log $L/push-base-arm.log 2>/dev/null
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-200)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && for c in 124 123 122 121; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
if [ $ok = 1 ]; then
  ( cd $D && node tabdiff.js a-c121-post b-c121-post ) > $D/RESULTS-tabdiff-ab.txt 2>&1; head -1 $D/RESULTS-tabdiff-ab.txt
  ( cd $D && node tabdiff.js b-c121-post c-c121-post ) > $D/RESULTS-tabdiff-bc.txt 2>&1; head -1 $D/RESULTS-tabdiff-bc.txt
fi
echo "RUN DONE $(date) ok=$ok"
