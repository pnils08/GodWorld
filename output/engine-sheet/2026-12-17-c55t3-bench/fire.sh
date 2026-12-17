#!/bin/bash
# civic.55 T1 bench (engine-sheet 2026-12-17), copied from the e401j12 kit fire.sh: one arm = (push already done) reset to live
# (unless sync=nosync: the next Cycle on the same bench state), seed the next Cycle's feeds, pre snapshot, wait out the version window,
# ONE fire, read-only resume wait, post snapshot. Nothing planted.
#   bash fire.sh <arm> <push mode base|cand> <bench cycleCount before the fire> <sync|nosync> [<plant switch on|off>]
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-17-c55t3-bench; ES=/root/GodWorld/output/engine-sheet; L=$D/logs
ARM=$1; MODE=$2; E=$3; SYNC=$4; SW=${5:-}; N=$((E + 1))
PUSHED_AT=$(grep -o '^PUSHED_AT [0-9]*' $L/push-$MODE.log | tail -1 | awk '{print $2}')
[ -n "$PUSHED_AT" ] || { echo "no PUSHED_AT for $MODE — stop"; exit 1; }
cd /root/GodWorld
echo "== arm $ARM ($MODE) reset $(date)"
if [ "$SYNC" = sync ]; then
  node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-$ARM.out 2>&1; echo "sync rc=$? $(tail -1 $L/sync-$ARM.out)"
  grep -q "Read-back verified" $L/sync-$ARM.out || { echo "sync not verified — stop"; exit 1; }
  ( cd $ES && node 2026-11-05-e330-bench.js guard0 && for c in 124 123 122 121; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
else
  ( cd $ES && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js $N && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
fi
CC=$(cd $ES && node 2026-12-05-gec101-bench/read.js cycle 2>/dev/null | grep -v injected | tail -1)
[ "$CC" = "$E" ] || { echo "bench cycleCount $CC != $E — stop"; exit 1; }
if [ "$SW" = on ]; then node $D/plantc55t3.js --apply 2>&1 | grep -v "injected env" | tee $L/plant-$ARM.log; grep -q "PLANTED OK" $L/plant-$ARM.log || { echo "plant failed — stop"; exit 1; }; fi  # civic.55 T3: the 33 approved lines + mayorVisitsOn=1, bench only (arm c)
node scripts/seedSandboxFeeds.js --sheet-id 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply 2>&1 | grep -v "injected env" > $L/seed-$ARM-c$N.log
grep -E "^(target|sandbox|appended|Oakland|  )" $L/seed-$ARM-c$N.log | cut -c1-200
grep -q "C$N" $L/seed-$ARM-c$N.log || { echo "seed did not target C$N — stop"; exit 1; }
node $D/snap.js $ARM-c$N-pre 2>&1 | grep -v "injected env"
while [ $(( $(date +%s) - PUSHED_AT )) -lt 335 ]; do timeout 10 tail -f /dev/null; done
echo "fire $ARM C$N start $(date) ($(( $(date +%s) - PUSHED_AT ))s since the version cut)"
( cd $D && node benchfire.js "$E" "c55-$ARM-c$N" ) > $L/fire-$ARM-c$N.out 2>&1; RC=$?
echo "fire $ARM C$N rc=$RC end $(date)"
grep -v "injected env" $L/fire-$ARM-c$N.out | grep -E '"(verdict|why|wallS|http|ok|state|ranMs|lifecycle)"|"bench"|"ee"|newEE' | head -20
if grep -q '"lifecycle": "checkpointed"' $L/fire-$ARM-c$N.out; then
  GEN=$(grep -o '"gen": "c[0-9]*-[0-9]*"' $L/fire-$ARM-c$N.out | head -1 | cut -d'"' -f4)
  echo "checkpointed gen $GEN — waiting read-only for the resume"
  ( cd $ES && node 2026-12-05-gec101-bench/read.js resumed $N "$GEN" 600 ) > $L/resume-$ARM-c$N.out 2>&1; echo "resume rc=$? $(grep -v 'injected env' $L/resume-$ARM-c$N.out | tail -1)"
fi
timeout 45 tail -f /dev/null
node $D/snap.js $ARM-c$N-post 2>&1 | grep -v "injected env"
echo "== arm $ARM done $(date)"
