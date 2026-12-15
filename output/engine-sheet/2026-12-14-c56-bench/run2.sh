#!/bin/bash
# civic.56 treasury bench: a = PROD 155 + conversion + work 121, C121; b = + the treasury fix at $COMMIT, same plant, C121 then C122 (work 122).
set -uo pipefail
export BASEMAN=stage155.sha256 COMMIT=${COMMIT:?}
D=/root/GodWorld/output/engine-sheet/2026-12-14-c56-bench; L=$D/logs
echo "RUN START $(date)"; ok=1
pass() { grep -q '"verdict": "PASS"' $L/fire-$1.out || grep -q "RESUMED" $L/resume-$1.out 2>/dev/null; }
bash $D/push.sh base > $L/push-base.log 2>&1 || { tail -3 $L/push-base.log; ok=0; }
grep -E "^(PROD pull|bench pull-back|staged differs)" $L/push-base.log | cut -c1-200
[ $ok = 1 ] && { PLANT=c56 bash $D/fire.sh a base 120 sync && pass a || { echo "a not PASS"; ok=0; }; }
[ $ok = 1 ] && { bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -3 $L/push-cand.log; ok=0; }; grep -E "^(PROD pull|bench pull-back|cand marker|staged differs)" $L/push-cand.log | cut -c1-200; }
[ $ok = 1 ] && { PLANT=c56 bash $D/fire.sh b cand 120 sync && pass b || { echo "b not PASS"; ok=0; }; }
[ $ok = 1 ] && { PLANT=c56 bash $D/fire.sh b2 cand 121 nosync && pass b2 || { echo "b2 not PASS"; ok=0; }; }
mv $L/push-base.log $L/push-base-arm.log 2>/dev/null
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-200)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && for c in 124 123 122 121; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
( cd $D && node tabdiff.js a-post b-post ) > $D/RESULTS-tabdiff-ab.txt 2>&1; head -1 $D/RESULTS-tabdiff-ab.txt
echo "RUN DONE $(date) ok=$ok"
