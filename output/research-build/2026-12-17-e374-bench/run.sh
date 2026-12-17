#!/bin/bash
# engine.374 bench (research-build 2026-12-17): a = PROD stage 161, b = + the branch's own diff in 5 engine files at $COMMIT.
# Each arm one fresh live sync and one C121 fire; b also fires C122 on its own state (the zone carry: streaks, a held fog).
set -uo pipefail
export BASEMAN=stage161.sha256 COMMIT=${COMMIT:?}
D=/root/GodWorld/output/research-build/2026-12-17-e374-bench; L=$D/logs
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
[ $ok = 1 ] && { bash $D/fire.sh b cand 121 nosync && pass b-c122 || { echo "b C122 not PASS"; ok=0; }; }
mv $L/push-base.log $L/push-base-arm.log 2>/dev/null
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-200)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && for c in 124 123 122 121; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
if [ $ok = 1 ]; then
  ( cd $D && node tabdiff.js a-c121-post b-c121-post ) > $D/RESULTS-tabdiff-ab.txt 2>&1; head -1 $D/RESULTS-tabdiff-ab.txt
fi
echo "RUN DONE $(date) ok=$ok"
