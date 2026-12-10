#!/bin/bash
# engine.390: one bench fire on the 58-column ledger (UnemployedSinceCycle, LastPay added empty on live 2026-12-09).
# Bench code @325 = stage 112 + engine.369 Task 3 (unchanged). Sync from live, open the door, seed, fire C120 once, read, final sync.
# Pattern: output/engine-sheet/2026-11-19-civic49/bench-civic49.sh.   bash <this>
set -uo pipefail
cd /root/GodWorld
O=output/engine-sheet; D=$O/2026-12-09-e390/cols-bench; B=1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA
q() { grep -v "injected env"; }
cc() { node -e "require('/root/GodWorld/lib/env'); process.env.GODWORLD_SHEET_ID='$B'; require('/root/GodWorld/lib/sheets').getSheetData('World_Config').then(d=>console.log((d.find(r=>r[0]==='cycleCount')||[])[1]))" 2>&1 | q | tail -1; }
AIM=$(node $O/2026-10-19-aimcheck.js 2>&1 | q); echo "$AIM" | tail -1; echo "$AIM" | grep -q "^AIM = BENCH" || { echo "HALT aim not proven"; exit 5; }
echo "== sync from live"; node scripts/syncSandboxFromLive.js $B --apply > $D/sync.out 2>&1 || { echo "HALT sync"; tail -20 $D/sync.out; exit 3; }
tail -2 $D/sync.out | q
node $O/2026-11-05-e330-bench.js guard0 2>&1 | q; [ ${PIPESTATUS[0]} -eq 0 ] || { echo "HALT guard"; exit 3; }
DOOR=$(node $O/2026-10-30-e317-door.js bench 2>&1 | q | tail -1); echo "door: ${DOOR:0:200}"
RC=$(echo "$DOOR" | grep -o '"record":{"cycle":[0-9]*' | grep -o '[0-9]*$'); [ -n "$RC" ] && echo "clearfire $RC: $(node $O/2026-10-19-benchclear.js $RC 2>&1 | q | tail -1)"
echo "clearcheckpoint: $(node $O/2026-11-05-e330-bench.js clearcp 2>&1 | q | tail -1)"
echo "-- pause 75 s (read quota)"; sleep 75
node $D/read.js pre 2>&1 | q | tee $D/read-pre.json
sleep 30
node scripts/seedSandboxFeeds.js --sheet-id $B --apply 2>&1 | q | grep -E "^(target|sandbox|appended|CHECK)"; [ ${PIPESTATUS[0]} -eq 0 ] || { echo "HALT seed"; exit 6; }
sleep 30; C=$(cc); echo "bench cycleCount $C"
node $O/2026-10-19-benchfire.js "$C" "e390cols-c$(( C + 1 ))" > $D/fire.out 2>&1; rc=$?
echo "fire C$(( C + 1 )) rc=$rc $(grep -o '"verdict": "[^"]*"' $D/fire.out | head -1) $(grep -o '"wallS": [0-9]*' $D/fire.out | head -1) $(grep -o '"lifecycle": "[^"]*"' $D/fire.out | head -1)"
if grep -q '"lifecycle": "checkpointed"' $D/fire.out; then
  GEN=$(grep -o '"gen": "c[0-9]*-[0-9]*"' $D/fire.out | head -1 | cut -d'"' -f4)
  echo "checkpointed gen $GEN — waiting read-only for the resume"
  node $O/2026-12-05-gec101-bench/read.js resumed $(( C + 1 )) "$GEN" 600 2>&1 | q | tail -1
fi
sleep 60; node $D/read.js post 2>&1 | q | tee $D/read-post.json
echo "== final sync from live"; sleep 70; node scripts/syncSandboxFromLive.js $B --apply > $D/final.sync.out 2>&1 || echo "HOLD final sync failed"
tail -1 $D/final.sync.out | q; echo "fire rc $rc"; exit $rc
