#!/bin/bash
# engine.396 Task 4 (the Task 1 bench fire + the arm c dial plant): one arm = (push already done) reset to live, plants, seed C120 feeds, pre snapshot, wait out the
# version window, ONE fire, read-only resume wait, post snapshot. Adapted from ../2026-12-09-e387-bench/fire.sh.
#   bash fire.sh <arm a|b|c> <push mode base|cand> <last bench Cycle fired, for clearfire>
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-11-e396-task4c; ES=/root/GodWorld/output/engine-sheet; L=$D/logs
ARM=$1; MODE=$2; LAST=$3; E=119; N=120
PUSHED_AT=$(grep -o '^PUSHED_AT [0-9]*' $L/push-$MODE.log | tail -1 | awk '{print $2}')
[ -n "$PUSHED_AT" ] || { echo "no PUSHED_AT for $MODE — stop"; exit 1; }
cd /root/GodWorld
echo "== arm $ARM ($MODE) reset $(date)"
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-$ARM.out 2>&1; echo "sync rc=$? $(tail -1 $L/sync-$ARM.out)"
grep -q "Read-back verified" $L/sync-$ARM.out || { echo "sync not verified — stop"; exit 1; }
( cd $ES && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js "$LAST" && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
CC=$(cd $ES && node 2026-12-05-gec101-bench/read.js cycle 2>/dev/null | grep -v injected | tail -1)
[ "$CC" = "$E" ] || { echo "bench cycleCount $CC != $E — stop"; exit 1; }
node scripts/seedSandboxFeeds.js --sheet-id 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply 2>&1 | grep -v "injected env" > $L/seed-$ARM.log
grep -E "^(target|sandbox|appended|Oakland|  )" $L/seed-$ARM.log | cut -c1-200
grep -q "C$N" $L/seed-$ARM.log || { echo "seed did not target C$N — stop"; exit 1; }
if [ "$ARM" = d ]; then node $D/plant.js chance --apply 2>&1 | grep -v "injected env" | tee $L/plant-$ARM.log | tail -1; grep -q "^READ BACK" $L/plant-$ARM.log || { echo "plant failed — stop"; exit 1; }; fi
if [ "$ARM" = c ]; then node $D/plant.js trial --apply 2>&1 | grep -v "injected env" | tee $L/plant-$ARM.log | tail -1; grep -q "^READ BACK" $L/plant-$ARM.log || { echo "plant failed — stop"; exit 1; }; fi
node $D/snap.js $ARM-pre 2>&1 | grep -v "injected env"
while [ $(( $(date +%s) - PUSHED_AT )) -lt 335 ]; do timeout 10 tail -f /dev/null; done
echo "fire $ARM C$N start $(date) ($(( $(date +%s) - PUSHED_AT ))s since the version cut)"
( cd $D && node benchfire.js "$E" "e396t4c-$ARM" ) > $L/fire-$ARM.out 2>&1; RC=$?
echo "fire $ARM C$N rc=$RC end $(date)"
grep -v "injected env" $L/fire-$ARM.out | grep -E '"(verdict|why|wallS|http|ok|state|ranMs|lifecycle)"|"bench"|"ee"|newEE' | head -20
if grep -q '"lifecycle": "checkpointed"' $L/fire-$ARM.out; then
  GEN=$(grep -o '"gen": "c[0-9]*-[0-9]*"' $L/fire-$ARM.out | head -1 | cut -d'"' -f4)
  echo "checkpointed gen $GEN — waiting read-only for the resume"
  ( cd $ES && node 2026-12-05-gec101-bench/read.js resumed $N "$GEN" 600 ) > $L/resume-$ARM.out 2>&1; echo "resume rc=$? $(grep -v 'injected env' $L/resume-$ARM.out | tail -1)"
fi
timeout 45 tail -f /dev/null
node $D/snap.js $ARM-post 2>&1 | grep -v "injected env"
if [ "$ARM" = d ]; then node $D/plant.js rollread 2>&1 | grep -v "injected env" | tee $L/check-$ARM.log; fi
if [ "$ARM" = c ]; then node $D/plant.js check 2>&1 | grep -v "injected env" | tee $L/check-$ARM.log; fi
echo "== arm $ARM done $(date)"
