#!/bin/bash
# engine.369 Cut 2 bench: ONE fire of the next Cycle on SANDBOX 1004, then (if it checkpointed) a read-only wait for the
# resume, then the post snapshot. Never re-fires.   bash fire.sh <expect = bench cycleCount now>
set -uo pipefail
cd /root/GodWorld/output/engine-sheet
D=2026-12-08-e369-cut2-bench; E=$1; N=$((E + 1)); L=$D/logs
PUSHED_AT=1796742520
while [ $(( $(date +%s) - PUSHED_AT )) -lt 305 ]; do timeout 10 tail -f /dev/null; done
echo "fire C$N start $(date) ($(( $(date +%s) - PUSHED_AT ))s since the version cut)"
node 2026-10-19-benchfire.js "$E" "e369c2b-c$N" > $L/fire-c$N.out 2>&1; RC=$?
echo "fire C$N rc=$RC end $(date)"
grep -v "injected env" $L/fire-c$N.out | grep -E '"(verdict|why|wallS|http|ok|state|ranMs|lifecycle|forced|late|saveMs|gen)"|"bench"|"live"|"ee"|"rileyLast"|newEE|Phase' | head -40
if grep -q '"lifecycle": "checkpointed"' $L/fire-c$N.out; then
  GEN=$(grep -o '"gen": "c[0-9]*-[0-9]*"' $L/fire-c$N.out | head -1 | cut -d'"' -f4)
  echo "checkpointed gen $GEN — waiting read-only for the resume"
  node 2026-12-05-gec101-bench/read.js resumed $N "$GEN" 600 > $L/resume-c$N.out 2>&1; echo "resume rc=$? $(grep -v 'injected env' $L/resume-c$N.out | tail -1)"
  timeout 15 tail -f /dev/null
fi
node $D/snap.js post$N 2>&1 | grep -v "injected env"
