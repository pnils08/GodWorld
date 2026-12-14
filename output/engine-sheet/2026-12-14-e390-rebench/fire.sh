#!/bin/bash
# engine.390 re-bench (engine-sheet 2026-12-14), adapted from the engine.408 fire.sh. PLANT=1: after the sync + clear and BEFORE the
# cycleCount check / seed / pre snapshot / fire, verify the two engine.390 ledger columns, plant World_Config unemployedCatchUpCycle 122
# (plant.js, read back) and the U8 lines (lines.js --target bench --apply, read back). One arm = (push already done) reset to live
# (unless sync=nosync: the next Cycle on the same bench state), seed the next Cycle's feeds, pre snapshot, wait out the version window,
# ONE fire, read-only resume wait, post snapshot. Nothing planted.
#   [PLANT=1] bash fire.sh <arm> <push mode base|cand> <bench cycleCount before the fire> <sync|nosync>
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-14-e390-rebench; ES=/root/GodWorld/output/engine-sheet; L=$D/logs
ARM=$1; MODE=$2; E=$3; SYNC=$4; N=$((E + 1))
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
if [ "${PLANT:-0}" = 1 ]; then
  echo "== plant $(date)"
  node $D/cols.js > $L/cols-$ARM.out 2>&1; cat $L/cols-$ARM.out | grep -v "injected env"; grep -q "^COLS OK" $L/cols-$ARM.out || { echo "engine.390 columns missing on the bench — stop"; exit 1; }
  node $D/plant.js > $L/plant-$ARM.out 2>&1; RC=$?; grep -v "injected env" $L/plant-$ARM.out; [ $RC = 0 ] || { echo "plant failed — stop"; exit 1; }
  ( cd $D && node lines.js --target bench ) 2>&1 | grep -v "injected env" | grep -E "^(TARGET|FIXES|PREFLIGHT|READBACK)|Error" > $L/lines-dry-$ARM.out; cat $L/lines-dry-$ARM.out
  grep -q "^PREFLIGHT" $L/lines-dry-$ARM.out || { echo "lines dry run failed — stop"; exit 1; }
  ( cd $D && node lines.js --target bench --apply ) > $L/lines-apply-$ARM.out 2>&1; RC=$?; grep -E "^(TARGET|FIXES|PREFLIGHT|GRID|READBACK)|Error" $L/lines-apply-$ARM.out
  [ $RC = 0 ] && grep -q "^READBACK 18/18 rows exact; fixes 6/6" $L/lines-apply-$ARM.out || { echo "lines apply/readback failed — stop"; exit 1; }
fi
CC=$(cd $ES && node 2026-12-05-gec101-bench/read.js cycle 2>/dev/null | grep -v injected | tail -1)
[ "$CC" = "$E" ] || { echo "bench cycleCount $CC != $E — stop"; exit 1; }
node scripts/seedSandboxFeeds.js --sheet-id 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply 2>&1 | grep -v "injected env" > $L/seed-$ARM.log
grep -E "^(target|sandbox|appended|Oakland|  )" $L/seed-$ARM.log | cut -c1-200
grep -q "C$N" $L/seed-$ARM.log || { echo "seed did not target C$N — stop"; exit 1; }
node $D/snap.js $ARM-pre 2>&1 | grep -v "injected env"
while [ $(( $(date +%s) - PUSHED_AT )) -lt 335 ]; do timeout 10 tail -f /dev/null; done
echo "fire $ARM C$N start $(date) ($(( $(date +%s) - PUSHED_AT ))s since the version cut)"
( cd $D && node benchfire.js "$E" "e390-$ARM" ) > $L/fire-$ARM.out 2>&1; RC=$?
echo "fire $ARM C$N rc=$RC end $(date) ghost-skipped $(grep -o ghost-skipped $L/fire-$ARM.out | wc -l)"
grep -v "injected env" $L/fire-$ARM.out | grep -E '"(verdict|why|wallS|http|ok|state|ranMs|lifecycle)"|"bench"|"ee"|newEE' | head -20
if grep -q '"lifecycle": "checkpointed"' $L/fire-$ARM.out; then
  GEN=$(grep -o '"gen": "c[0-9]*-[0-9]*"' $L/fire-$ARM.out | head -1 | cut -d'"' -f4)
  echo "checkpointed gen $GEN — waiting read-only for the resume"
  ( cd $ES && node 2026-12-05-gec101-bench/read.js resumed $N "$GEN" 600 ) > $L/resume-$ARM.out 2>&1; echo "resume rc=$? $(grep -v 'injected env' $L/resume-$ARM.out | tail -1)"
fi
timeout 45 tail -f /dev/null
node $D/snap.js $ARM-post 2>&1 | grep -v "injected env"
echo "== arm $ARM done $(date)"
