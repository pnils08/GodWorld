#!/bin/bash
# engine.401 J12 bench: a = PROD stage 159, b = + bondEngine.js at $COMMIT. Per arm ONE fresh live sync, the feud plant, one C121 fire.
set -uo pipefail
export BASEMAN=stage159.sha256 COMMIT=${COMMIT:?}
D=/root/GodWorld/output/engine-sheet/2026-12-15-e401j12-bench; L=$D/logs
echo "RUN START $(date)"; ok=1
pass() { grep -q '"verdict": "PASS"' $L/fire-$1.out || grep -q "RESUMED" $L/resume-$1.out 2>/dev/null; }
for spec in "a base" "b cand"; do set -- $spec; A=$1; M=$2
  bash $D/push.sh $M > $L/push-$M.log 2>&1 || { tail -3 $L/push-$M.log; ok=0; break; }
  grep -E "^(PROD pull|PROD =|bench pull-back|cand marker|staged differs)" $L/push-$M.log | cut -c1-200
  bash $D/fire.sh $A $M 120 sync && pass $A || { echo "$A not PASS"; ok=0; break; }
done
mv $L/push-base.log $L/push-base-arm.log 2>/dev/null
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-200)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && for c in 124 123 122 121; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
if [ $ok = 1 ]; then
  ( cd $D && node tabdiff.js a-post b-post ) > $D/RESULTS-tabdiff.txt 2>&1; head -1 $D/RESULTS-tabdiff.txt
  ( cd $D && node read.js ) > $D/RESULTS-read.txt 2>&1; echo "read rc=$? $(tail -1 $D/RESULTS-read.txt)"
fi
echo "RUN DONE $(date) ok=$ok"
