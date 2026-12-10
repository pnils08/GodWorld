#!/bin/bash
# engine.380 Task 6: seed the fire's feeds, optional Task 5 plant (arm 3), ONE fire on SANDBOX 1004, read-only wait for a
# resume if it checkpointed, then the readback. Never re-fires. Adapted from research-build's e387 fire.sh.
#   bash fire.sh <expect = bench cycleCount now> <arm label: base|cand|plant> <push label: base|cand>
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-09-e380-bench; ES=/root/GodWorld/output/engine-sheet
E=$1; ARM=$2; PUSH=$3; N=$((E + 1)); L=$D/logs
PUSHED_AT=$(grep -o '^PUSHED_AT [0-9]*' $L/push-$PUSH.log | tail -1 | awk '{print $2}')
[ -n "$PUSHED_AT" ] || { echo "no PUSHED_AT for $PUSH — stop"; exit 1; }
CC=$(cd $ES && node 2026-12-05-gec101-bench/read.js cycle 2>/dev/null | grep -v injected | tail -1)
[ "$CC" = "$E" ] || { echo "bench cycleCount $CC != expect $E — stop"; exit 1; }
node /root/GodWorld/scripts/seedSandboxFeeds.js --sheet-id 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply 2>&1 | grep -v "injected env" > $L/seed-$ARM-c$N.log
grep -E "^(target|sandbox|appended)" $L/seed-$ARM-c$N.log | cut -c1-200
grep -q "C$N" $L/seed-$ARM-c$N.log || { echo "seed did not target C$N — stop"; exit 1; }
if [ "$ARM" = plant ]; then ( cd $D && node plant.js --apply ) 2>&1 | grep -v "injected env" > $L/plant-c$N.log; grep -E "^(TARGET|real loader|PREFLIGHT|READ BACK|ERR)" $L/plant-c$N.log; grep -q "^READ BACK: edits matching 15/15, twins 2/2" $L/plant-c$N.log || { echo "plant failed — stop"; exit 1; }; fi
while [ $(( $(date +%s) - PUSHED_AT )) -lt 335 ]; do timeout 10 tail -f /dev/null; done
echo "fire $ARM C$N start $(date) ($(( $(date +%s) - PUSHED_AT ))s since the version cut)"
( cd $D && node benchfire.js "$E" "e380-$ARM-c$N" ) > $L/fire-$ARM-c$N.out 2>&1; RC=$?
echo "fire $ARM C$N rc=$RC end $(date)"
grep -v "injected env" $L/fire-$ARM-c$N.out | grep -E '"(verdict|why|wallS|http|ok|state|ranMs|lifecycle)"|"bench"|"ee"|newEE' | head -20
if grep -q '"lifecycle": "checkpointed"' $L/fire-$ARM-c$N.out; then
  GEN=$(grep -o '"gen": "c[0-9]*-[0-9]*"' $L/fire-$ARM-c$N.out | head -1 | cut -d'"' -f4)
  echo "checkpointed gen $GEN — waiting read-only for the resume"
  ( cd $ES && node 2026-12-05-gec101-bench/read.js resumed $N "$GEN" 600 ) > $L/resume-$ARM-c$N.out 2>&1; echo "resume rc=$? $(grep -v 'injected env' $L/resume-$ARM-c$N.out | tail -1)"
fi
timeout 45 tail -f /dev/null
( cd $D && node check.js $ARM $N ) 2>&1 | grep -v "injected env"
( cd $D && node snap.js $ARM-post$N ) 2>&1 | grep -v "injected env" | tail -1
