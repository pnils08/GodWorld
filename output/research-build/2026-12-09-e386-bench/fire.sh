#!/bin/bash
# engine.386 bench: seed the feeds for the next Cycle, ONE fire on SANDBOX 1004, read-only wait for a resume if it checkpointed,
# then the post snapshot. Never re-fires. Adapted from output/engine-sheet/2026-12-08-e369-task3-bench/fire.sh.
#   bash fire.sh <expect = bench cycleCount now> <arm: base|cand>
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-09-e386-bench; ES=/root/GodWorld/output/engine-sheet
E=$1; ARM=$2; N=$((E + 1)); L=$D/logs
PUSHED_AT=$(grep -o '^PUSHED_AT [0-9]*' $L/push-$ARM.log | tail -1 | awk '{print $2}')
[ -n "$PUSHED_AT" ] || { echo "no PUSHED_AT for $ARM — stop"; exit 1; }
node /root/GodWorld/scripts/seedSandboxFeeds.js --sheet-id 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply 2>&1 | grep -E "^(target|sandbox|appended|CHECK|seeding)" > $L/seed-$ARM-c$N.log
cat $L/seed-$ARM-c$N.log
grep -q "C$N" $L/seed-$ARM-c$N.log || { echo "seed did not target C$N — stop"; exit 1; }
while [ $(( $(date +%s) - PUSHED_AT )) -lt 335 ]; do timeout 10 tail -f /dev/null; done
echo "fire $ARM C$N start $(date) ($(( $(date +%s) - PUSHED_AT ))s since the version cut)"
( cd $ES && node 2026-10-19-benchfire.js "$E" "e386-$ARM-c$N" ) > $L/fire-$ARM-c$N.out 2>&1; RC=$?
echo "fire $ARM C$N rc=$RC end $(date)"
grep -v "injected env" $L/fire-$ARM-c$N.out | grep -E '"(verdict|why|wallS|http|ok|state|ranMs|lifecycle)"|"bench"|"live"|"ee"|newEE|Phase' | head -30
if grep -q '"lifecycle": "checkpointed"' $L/fire-$ARM-c$N.out; then
  GEN=$(grep -o '"gen": "c[0-9]*-[0-9]*"' $L/fire-$ARM-c$N.out | head -1 | cut -d'"' -f4)
  echo "checkpointed gen $GEN — waiting read-only for the resume"
  ( cd $ES && node 2026-12-05-gec101-bench/read.js resumed $N "$GEN" 600 ) > $L/resume-$ARM-c$N.out 2>&1; echo "resume rc=$? $(grep -v 'injected env' $L/resume-$ARM-c$N.out | tail -1)"
fi
timeout 45 tail -f /dev/null
node $D/snap.js $ARM-post$N 2>&1 | grep -v "injected env"
