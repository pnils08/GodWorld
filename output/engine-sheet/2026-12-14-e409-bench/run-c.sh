#!/bin/bash
# engine.409 arm c (advisor 12-14): candidate code, NO plant — separates the code's effect from the two planted rows. C121 from a fresh live sync.
set -uo pipefail
: "${BASEMAN:?}" "${COMMIT:?}"; export BASEMAN COMMIT NOPLANT=1
D=/root/GodWorld/output/engine-sheet/2026-12-14-e409-bench; L=$D/logs
echo "RUN-C START $(date)"
bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -5 $L/push-cand.log; echo "push cand failed"; }
grep -E "^(PROD pull|bench pull-back|cand marker|staged differs)" $L/push-cand.log | cut -c1-200
bash $D/fire.sh c cand 120 sync || echo "arm c stopped"
grep -q "plant" $L/run-c.log 2>/dev/null; ls $L/plant-c.log 2>/dev/null && echo "UNEXPECTED plant-c.log"
mv $L/push-base.log $L/push-base-arm.log 2>/dev/null
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-220)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final-c.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final-c.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && for c in 124 123 122 121; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
( cd $D && node tabdiff.js a-post c-post ) > $D/RESULTS-tabdiff-ac.txt 2>&1; head -1 $D/RESULTS-tabdiff-ac.txt
echo "RUN-C DONE $(date)"
