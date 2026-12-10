#!/bin/bash
# engine.387 Task 8 bench: seed the fire's feeds, ONE fire on SANDBOX 1004, read-only wait for a resume if it checkpointed,
# then the post snapshot. Never re-fires. Adapted from ../2026-12-09-e386-bench/fire.sh.
#   bash fire.sh <expect = bench cycleCount now> <arm label> <f1|f2> [ecl]
#   f1 = the Oaks playoffs game-result H:W row; f2 = the Oaks playoffs season-state none row (feed.js). ecl = load the
#   Task 9 bench rows (ecl.js) before this fire.
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-09-e387-bench; ES=/root/GodWorld/output/engine-sheet
E=$1; ARM=$2; FEED=$3; ECL=${4:-}; N=$((E + 1)); L=$D/logs
PUSHED_AT=$(grep -o '^PUSHED_AT [0-9]*' $L/push-$ARM.log | tail -1 | awk '{print $2}')
[ -n "$PUSHED_AT" ] || { echo "no PUSHED_AT for $ARM — stop"; exit 1; }
CC=$(cd $ES && node 2026-12-05-gec101-bench/read.js cycle 2>/dev/null | grep -v injected | tail -1)
[ "$CC" = "$E" ] || { echo "bench cycleCount $CC != expect $E — stop"; exit 1; }
node $D/feed.js $FEED --apply 2>&1 | grep -v "injected env" > $L/feed-$ARM-c$N.log; cat $L/feed-$ARM-c$N.log | cut -c1-300
grep -q "^read back C$N: .*playoffs" $L/feed-$ARM-c$N.log || { echo "Oaks feed row not read back — stop"; exit 1; }
node /root/GodWorld/scripts/seedSandboxFeeds.js --sheet-id 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply 2>&1 | grep -v "injected env" > $L/seed-$ARM-c$N.log
grep -E "^(target|sandbox|appended|Oakland|  )" $L/seed-$ARM-c$N.log | cut -c1-200
grep -q "C$N" $L/seed-$ARM-c$N.log || { echo "seed did not target C$N — stop"; exit 1; }
grep -q "Oaks: sandbox has a C$N row, skipped" $L/seed-$ARM-c$N.log || { echo "seeder did not skip the Oaks — stop"; exit 1; }
if [ "$ECL" = "ecl" ]; then node $D/ecl.js --apply 2>&1 | grep -v "injected env" > $L/ecl-$ARM-c$N.log; grep -E "^(TARGET|real loader|PREFLIGHT|READ BACK|ERR)" $L/ecl-$ARM-c$N.log; grep -q "^READ BACK" $L/ecl-$ARM-c$N.log || { echo "ECL load failed — stop"; exit 1; }; fi
node $D/snap.js $ARM-prefire$N 2>&1 | grep -v "injected env"
while [ $(( $(date +%s) - PUSHED_AT )) -lt 335 ]; do timeout 10 tail -f /dev/null; done
echo "fire $ARM C$N start $(date) ($(( $(date +%s) - PUSHED_AT ))s since the version cut)"
( cd $D && node benchfire.js "$E" "e387-$ARM-c$N" ) > $L/fire-$ARM-c$N.out 2>&1; RC=$?
echo "fire $ARM C$N rc=$RC end $(date)"
grep -v "injected env" $L/fire-$ARM-c$N.out | grep -E '"(verdict|why|wallS|http|ok|state|ranMs|lifecycle)"|"bench"|"ee"|newEE' | head -20
if grep -q '"lifecycle": "checkpointed"' $L/fire-$ARM-c$N.out; then
  GEN=$(grep -o '"gen": "c[0-9]*-[0-9]*"' $L/fire-$ARM-c$N.out | head -1 | cut -d'"' -f4)
  echo "checkpointed gen $GEN — waiting read-only for the resume"
  ( cd $ES && node 2026-12-05-gec101-bench/read.js resumed $N "$GEN" 600 ) > $L/resume-$ARM-c$N.out 2>&1; echo "resume rc=$? $(grep -v 'injected env' $L/resume-$ARM-c$N.out | tail -1)"
fi
timeout 45 tail -f /dev/null
node $D/snap.js $ARM-post$N 2>&1 | grep -v "injected env"
