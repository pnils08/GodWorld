#!/bin/bash
# engine.369 Task 3 s113 bench: seed the feeds for the next Cycle, ONE fire on SANDBOX 1004, a read-only wait for the resume if it
# checkpointed, then the post snapshot. Never re-fires. Adapted from ../2026-12-08-e369-cut2-bench/fire.sh + next.sh.
#   bash fire.sh <expect = bench cycleCount now>
set -uo pipefail
cd /root/GodWorld/output/engine-sheet
D=2026-12-10-e369-task3-s113; E=$1; N=$((E + 1)); L=$D/logs
PUSHED_AT=$(grep -o '^PUSHED_AT [0-9]*' $D/logs/push.log | awk '{print $2}')
[ -n "$PUSHED_AT" ] || { echo "no PUSHED_AT — stop"; exit 1; }
node /root/GodWorld/scripts/seedSandboxFeeds.js --sheet-id 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply 2>&1 | grep -E "^(target|sandbox|appended|CHECK)" > $L/seed-c$N.log
cat $L/seed-c$N.log
grep -q "seeding for fire C$N" $L/seed-c$N.log || { echo "seed did not target C$N — stop"; exit 1; }
while [ $(( $(date +%s) - PUSHED_AT )) -lt 305 ]; do timeout 10 tail -f /dev/null; done
timeout 30 tail -f /dev/null
echo "fire C$N start $(date) ($(( $(date +%s) - PUSHED_AT ))s since the version cut)"
node 2026-10-19-benchfire.js "$E" "e369t3-c$N" > $L/fire-c$N.out 2>&1; RC=$?
echo "fire C$N rc=$RC end $(date)"
grep -v "injected env" $L/fire-c$N.out | grep -E '"(verdict|why|wallS|http|ok|state|ranMs|lifecycle|forced|late|gen)"|"bench"|"live"|"ee"|"rileyLast"|newEE|Phase' | head -40
if grep -q '"lifecycle": "checkpointed"' $L/fire-c$N.out; then
  GEN=$(grep -o '"gen": "c[0-9]*-[0-9]*"' $L/fire-c$N.out | head -1 | cut -d'"' -f4)
  echo "checkpointed gen $GEN — waiting read-only for the resume"
  node 2026-12-05-gec101-bench/read.js resumed $N "$GEN" 600 > $L/resume-c$N.out 2>&1; echo "resume rc=$? $(grep -v 'injected env' $L/resume-c$N.out | tail -1)"
  timeout 15 tail -f /dev/null
fi
timeout 45 tail -f /dev/null
node $D/snap.js post$N 2>&1 | grep -v "injected env"
