#!/bin/bash
# infrastructure.22 bench arm (from the engine.400 fire.sh): reset to live, seed C120 feeds, optionally PLANT (bench only: the 24 approved crime.victim lines on the bench Event_Content_Ledger and careJusticeExposureDial 40 on the bench World_Config — so victims of every kind appear), pre snapshot, wait out the
# version window, ONE fire, resume wait, post snapshot.
#   bash fire.sh <arm> <push mode base|cand> <last bench Cycle fired> [plant]
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-13-i22b-bench; ES=/root/GodWorld/output/engine-sheet; L=$D/logs
ARM=$1; MODE=$2; LAST=$3; PLANT=${4:-}; E=119; N=120
PUSHED_AT=$(grep -o '^PUSHED_AT [0-9]*' $L/push-$MODE.log | tail -1 | awk '{print $2}')
[ -n "$PUSHED_AT" ] || { echo "no PUSHED_AT for $MODE — stop"; exit 1; }
cd /root/GodWorld
echo "== arm $ARM ($MODE) reset $(date)"
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-$ARM.out 2>&1; echo "sync rc=$? $(tail -1 $L/sync-$ARM.out)"
grep -q "Read-back verified" $L/sync-$ARM.out || { echo "sync not verified — stop"; exit 1; }
( cd $ES && node 2026-11-05-e330-bench.js guard0 && for c in 123 122 121 120; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
CC=$(cd $ES && node 2026-12-05-gec101-bench/read.js cycle 2>/dev/null | grep -v injected | tail -1)
[ "$CC" = "$E" ] || { echo "bench cycleCount $CC != $E — stop"; exit 1; }
node scripts/seedSandboxFeeds.js --sheet-id 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply 2>&1 | grep -v "injected env" > $L/seed-$ARM.log
grep -E "^(target|sandbox|appended|Oakland|  )" $L/seed-$ARM.log | cut -c1-200
grep -q "C$N" $L/seed-$ARM.log || { echo "seed did not target C$N — stop"; exit 1; }
if [ "$PLANT" = plant ]; then node $D/plant.js --apply 2>&1 | grep -v "injected env" | tee $L/plant-$ARM.log | tail -3; grep -q "^READ BACK ok" $L/plant-$ARM.log || { echo "plant failed — stop"; exit 1; }; fi
node $D/snap.js $ARM-pre 2>&1 | grep -v "injected env"
while [ $(( $(date +%s) - PUSHED_AT )) -lt 335 ]; do timeout 10 tail -f /dev/null; done
echo "fire $ARM C$N start $(date) ($(( $(date +%s) - PUSHED_AT ))s since the version cut)"
( cd $D && node benchfire.js "$E" "i22b-$ARM" ) > $L/fire-$ARM.out 2>&1; RC=$?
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
