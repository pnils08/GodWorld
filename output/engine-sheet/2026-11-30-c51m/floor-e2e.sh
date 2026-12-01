#!/bin/bash
# civic.51 floor, end to end on the bench: sync, fire (seeds the config), open the floor ON THE BENCH ONLY,
# one planted proposal in a scratch root, the nine real seats asked, the row minted, a second fire counts the ballots.
#   bash output/engine-sheet/2026-11-30-c51m/floor-e2e.sh <scratch dir> [commit to push first]
set -uo pipefail
cd /root/GodWorld
SCR=${1:?scratch dir}
O=output/engine-sheet; D=output/engine-sheet/2026-11-30-c51m; B=1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA
q() { grep -v "injected env"; }
cc() { node -e "require('/root/GodWorld/lib/env'); process.env.GODWORLD_SHEET_ID='$B'; require('/root/GodWorld/lib/sheets').getSheetData('World_Config').then(d=>console.log((d.find(r=>r[0]==='cycleCount')||[])[1]))" 2>&1 | q | tail -1; }
fire() { node scripts/seedSandboxFeeds.js --sheet-id $B --apply 2>&1 | q | grep -E "^CHECK"; C=$(cc); echo "== fire $1: bench cycleCount $C"
  node $O/2026-10-19-benchfire.js "$C" "c51m-floor-$1" > $D/fire-floor-$1.out 2>&1; rc=$?
  echo "fire C$(( C + 1 )) rc=$rc $(grep -o '"verdict": "[^"]*"' $D/fire-floor-$1.out | head -1) $(grep -o '"wallS": [0-9]*' $D/fire-floor-$1.out)"
  if [ $rc -ne 0 ] && ! grep -q "PASS-WITH-NEW-EE" $D/fire-floor-$1.out; then
    if grep -q "checkpointed at the commit boundary" $D/fire-floor-$1.out; then
      for w in $(seq 1 24); do sleep 15; [ "$(cc)" = "$(( C + 1 ))" ] && break; done
      if [ "$(cc)" = "$(( C + 1 ))" ]; then sleep 45; echo "fire C$(( C + 1 )) checkpointed and resumed: the sheet reads C$(cc)"; else echo "HALT fire: checkpointed, not resumed in 6 min"; exit 2; fi
    else echo "HALT fire"; q < $D/fire-floor-$1.out | tail -30; exit 2; fi
  fi; sleep 60; }
AIM=$(node $O/2026-10-19-aimcheck.js 2>&1 | q); echo "$AIM" | tail -1; echo "$AIM" | grep -q "^AIM = BENCH" || { echo "HALT aim not proven"; exit 5; }
PUSH=${2:-}; [ -z "$PUSH" ] && [ -s $D/PUSH_COMMIT ] && PUSH=$(head -1 $D/PUSH_COMMIT); if [ -n "$PUSH" ]; then echo "== push code $PUSH"; bash $D/bench-push.sh "$PUSH" > $D/bench-push-floor.log 2>&1 || { echo "HALT push"; tail -5 $D/bench-push-floor.log; exit 4; }; tail -1 $D/bench-push-floor.log; fi
echo "== sync from live"; node scripts/syncSandboxFromLive.js $B --apply > $D/sync-floor.out 2>&1 || { echo "HALT sync"; tail -20 $D/sync-floor.out; exit 3; }; tail -1 $D/sync-floor.out | q
node $O/2026-11-05-e330-bench.js guard0 2>&1 | q; [ ${PIPESTATUS[0]} -eq 0 ] || { echo "HALT guard"; exit 3; }
DOOR=$(node $O/2026-10-30-e317-door.js bench 2>&1 | q | tail -1)
RC=$(echo "$DOOR" | grep -o '"record":{"cycle":[0-9]*' | grep -o '[0-9]*$'); [ -n "$RC" ] && echo "clearfire $RC: $(node $O/2026-10-19-benchclear.js $RC 2>&1 | q | tail -1)"
echo "clearcheckpoint: $(node $O/2026-11-05-e330-bench.js clearcp 2>&1 | q | tail -1)"
sleep 75
fire 1
C=$(cc)
node $D/floor-e2e.js open "$SCR" "$C" 2>&1 | q; [ ${PIPESTATUS[0]} -eq 0 ] || { echo "HALT open"; exit 6; }
echo "== floor, closed-door check (dry, no calls)"; node scripts/civicFloor.js --cycle "$C" --no-calls --sheet-id $B --root "$SCR" 2>&1 | q | cut -c1-400
echo "== floor, apply, the nine seats asked"; node scripts/civicFloor.js --cycle "$C" --apply --sheet-id $B --root "$SCR" --prompt-dump "$SCR/ballot-prompt.txt" 2>&1 | q | cut -c1-600
echo "== floor again (a seat that failed is asked again; nothing minted twice)"; node scripts/civicFloor.js --cycle "$C" --apply --sheet-id $B --root "$SCR" 2>&1 | q | cut -c1-600
node $D/floor-e2e.js read "$SCR" 2>&1 | q
sleep 20
for i in 2 3 4; do fire $i; node $D/floor-e2e.js read "$SCR" 2>&1 | q; sleep 20; done   # 2 = the count; 3, 4 = the mold landing
echo "== final sync from live"; sleep 40; node scripts/syncSandboxFromLive.js $B --apply > $D/final-floor.sync.out 2>&1 || echo "HOLD final sync failed"; tail -1 $D/final-floor.sync.out | q
