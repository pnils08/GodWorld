#!/bin/bash
# engine.404 bench arm (from the engine.286 fire.sh): optional fresh live sync + clearfire, seed feeds, the visit dial (0|0.001|no) and the
# 50 approved lines (yes|no, bench ECL only), pre snapshot, wait out the version window, ONE fire, read-only resume wait, post snapshot.
#   bash fire.sh <arm> <push mode base|cand> <E bench cycle now> <sync yes|no> <dial 0|0.001|no> <lines yes|no> [clearfire cycle]
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-12-e404-bench; ES=/root/GodWorld/output/engine-sheet; L=$D/logs
ARM=$1; MODE=$2; E=$3; SYNC=$4; DIAL=$5; LINES=$6; LAST=${7:-}; N=$((E+1))
PUSHED_AT=$(grep -o '^PUSHED_AT [0-9]*' $L/push-$MODE.log | tail -1 | awk '{print $2}')
[ -n "$PUSHED_AT" ] || { echo "no PUSHED_AT for $MODE — stop"; exit 1; }
cd /root/GodWorld
echo "== arm $ARM ($MODE, C$N) $(date)"
if [ "$SYNC" = yes ]; then
  node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-$ARM.out 2>&1; echo "sync rc=$? $(tail -1 $L/sync-$ARM.out)"
  grep -q "Read-back verified" $L/sync-$ARM.out || { echo "sync not verified — stop"; exit 1; }
fi
if [ -n "$LAST" ]; then ( cd $ES && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js "$LAST" && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220; fi
CC=$(cd $ES && node 2026-12-05-gec101-bench/read.js cycle 2>/dev/null | grep -v injected | tail -1)
[ "$CC" = "$E" ] || { echo "bench cycleCount $CC != $E — stop"; exit 1; }
node scripts/seedSandboxFeeds.js --sheet-id 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply 2>&1 | grep -v "injected env" > $L/seed-$ARM.log
grep -E "^(target|sandbox|appended|Oakland|  )" $L/seed-$ARM.log | cut -c1-200
grep -q "C$N" $L/seed-$ARM.log || { echo "seed did not target C$N — stop"; exit 1; }
if [ "$DIAL" != no ]; then node $D/plant.js "$DIAL" --apply 2>&1 | grep -v "injected env" | tee $L/plant-$ARM.log | tail -1; grep -q "^READ BACK ok" $L/plant-$ARM.log || { echo "dial plant failed — stop"; exit 1; }; fi
if [ "$LINES" = yes ]; then node /root/gw-e404/output/research-build/2026-12-12-e404-lines/apply.js --target bench --apply 2>&1 | grep -v "injected env" | tee $L/lines-$ARM.log | tail -2; grep -q "every pool exact: true" <(grep "^READ BACK" $L/lines-$ARM.log) || { echo "lines load failed — stop"; exit 1; }; fi
node $D/snap.js $ARM-pre 2>&1 | grep -v "injected env"
while [ $(( $(date +%s) - PUSHED_AT )) -lt 335 ]; do timeout 10 tail -f /dev/null; done
echo "fire $ARM C$N start $(date) ($(( $(date +%s) - PUSHED_AT ))s since the version cut)"
( cd $D && node benchfire.js "$E" "e404-$ARM" ) > $L/fire-$ARM.out 2>&1; RC=$?
echo "fire $ARM C$N rc=$RC end $(date)"
grep -v "injected env" $L/fire-$ARM.out | grep -E '"(verdict|why|wallS|http|ok|state|ranMs|lifecycle)"|"bench"|"ee"|newEE' | head -20
if grep -q '"lifecycle": "checkpointed"' $L/fire-$ARM.out; then
  GEN=$(grep -o '"gen": "c[0-9]*-[0-9]*"' $L/fire-$ARM.out | head -1 | cut -d'"' -f4)
  echo "checkpointed gen $GEN — waiting read-only for the resume"
  ( cd $ES && node 2026-12-05-gec101-bench/read.js resumed $N "$GEN" 600 ) > $L/resume-$ARM.out 2>&1; echo "resume rc=$? $(grep -v 'injected env' $L/resume-$ARM.out | tail -1)"
fi
timeout 45 tail -f /dev/null
node $D/snap.js $ARM-post 2>&1 | grep -v "injected env"
echo "== arm $ARM done $(date)"
