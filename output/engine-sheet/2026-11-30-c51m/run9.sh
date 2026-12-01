#!/bin/bash
# civic.51 motions bench, second candidate (run3 = run2 with read9.js, five seeded rows, the whole run log kept, the padding waits cut): push, sync from live, [seed], N fires with a snapshot after each, final sync.
#   bash output/engine-sheet/2026-11-30-c51m/run3.sh <commit|nopush> <label: m13-motions|m13-control> <fires>
# run9 = run8 for M20 (3): bench-push9.sh, read9.js; options moldshort (all seven molds at run 2, bench only — a run ends inside four fires), seed20 (seven motions: six kinds pass, one clinic fails).
# run8 = run7 for M20 (2): six-file push (bench-push9.sh), read9.js; option low002 (INIT-002 left with $100,000 of its own on the bench).
# run7 = run6 for M20 (1): five-file push on stage 97 (bench-push9.sh), read9.js; options stand (civicStandStartCycle on from the next fire), stall002 (INIT-002 stamped stalled on the bench).
# run6 = run5 with the ten-file push (bench-push9.sh).
# run5 = run4 for the third round (M16, M18): nine-file push, read9.js; options arm16 (the ten approval sizes on), mold18 (housing / building mold rows with their channel), seed18 (ten motions).
#   bash output/engine-sheet/2026-11-30-c51m/run5.sh <commit|nopush> <label> <fires> [arm16] [mold18] [seed18]
# run4 = run3 for the M11 candidate: seven-file push, [arm] turns M11 on at full weight before fire 1, [seed11] seeds the five rows with the shopping motion passing.
#   bash output/engine-sheet/2026-11-30-c51m/run4.sh <commit|nopush> <label> <fires> [arm] [seed11]
# control = same code, no rows seeded: the same fires for the per-hood difference.
set -uo pipefail
cd /root/GodWorld
SRC=${1:?commit}; LABEL=${2:?label}; N=${3:-4}; OPTS=" ${4:-} ${5:-} ${6:-} ${7:-} ${8:-} "
O=output/engine-sheet; D=output/engine-sheet/2026-11-30-c51m; B=1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA
q() { grep -v "injected env"; }
cc() { node -e "require('/root/GodWorld/lib/env'); process.env.GODWORLD_SHEET_ID='$B'; require('/root/GodWorld/lib/sheets').getSheetData('World_Config').then(d=>console.log((d.find(r=>r[0]==='cycleCount')||[])[1]))" 2>&1 | q | tail -1; }
AIM=$(node $O/2026-10-19-aimcheck.js 2>&1 | q); echo "$AIM" | tail -1; echo "$AIM" | grep -q "^AIM = BENCH" || { echo "HALT aim not proven"; exit 5; }
[ "$SRC" = nopush ] && echo "== no push: bench code as it stands" || { echo "== push code $SRC"; bash $D/bench-push9.sh "$SRC" > $D/bench-push-$LABEL.log 2>&1 || { echo "HALT push"; tail -5 $D/bench-push-$LABEL.log; exit 4; }; tail -1 $D/bench-push-$LABEL.log; }
echo "== sync from live"; node scripts/syncSandboxFromLive.js $B --apply > $D/sync-$LABEL.out 2>&1 || { echo "HALT sync"; tail -20 $D/sync-$LABEL.out; exit 3; }; tail -1 $D/sync-$LABEL.out | q
node $O/2026-11-05-e330-bench.js guard0 2>&1 | q; [ ${PIPESTATUS[0]} -eq 0 ] || { echo "HALT guard"; exit 3; }
DOOR=$(node $O/2026-10-30-e317-door.js bench 2>&1 | q | tail -1)
RC=$(echo "$DOOR" | grep -o '"record":{"cycle":[0-9]*' | grep -o '[0-9]*$'); [ -n "$RC" ] && echo "clearfire $RC: $(node $O/2026-10-19-benchclear.js $RC 2>&1 | q | tail -1)"
echo "clearcheckpoint: $(node $O/2026-11-05-e330-bench.js clearcp 2>&1 | q | tail -1)"
sleep 20
node $D/read9.js snap "$LABEL-before" 2>&1 | q | head -3; [ ${PIPESTATUS[0]} -eq 0 ] || { echo "HALT snapshot script"; exit 6; }
if [ "${OPTS/ arm /}" != "$OPTS" ]; then ARM=$(node $D/read9.js arm 2>&1 | q | tail -1); echo "$ARM"; echo "$ARM" | grep -q "^armed: " || { echo "HALT arm"; exit 6; }; fi
if [ "${OPTS/ arm16 /}" != "$OPTS" ]; then ARM=$(node $D/read9.js arm16 2>&1 | q | tail -1); echo "$ARM"; echo "$ARM" | grep -q "^armed16: " || { echo "HALT arm16"; exit 6; }; fi
if [ "${OPTS/ stand /}" != "$OPTS" ]; then ST=$(node $D/read9.js stand 2>&1 | q | tail -1); echo "$ST"; echo "$ST" | grep -q "^stand: civicStandStartCycle=" || { echo "HALT stand not armed"; exit 5; }; fi
if [ "${OPTS/ stall002 /}" != "$OPTS" ]; then SL=$(node $D/read9.js stall002 2>&1 | q | tail -1); echo "$SL"; echo "$SL" | grep -q "^stalled002: " || { echo "HALT stall not planted"; exit 5; }; fi
if [ "${OPTS/ low002 /}" != "$OPTS" ]; then LW=$(node $D/read9.js low002 2>&1 | q | tail -1); echo "$LW"; echo "$LW" | grep -q "^low002: " || { echo "HALT low not planted"; exit 5; }; fi
if [ "${OPTS/ moldshort /}" != "$OPTS" ]; then MS=$(node $D/read9.js moldshort 2>&1 | q | tail -1); echo "$MS"; echo "$MS" | grep -q "^moldshort: 7 " || { echo "HALT moldshort"; exit 5; }; fi
if [ "${OPTS/ seed20 /}" != "$OPTS" ]; then S20=$(node $D/read9.js seed20 2>&1 | q | tail -1); echo "seed: $S20"; echo "$S20" | grep -q "^seeded 7 motion rows" || { echo "HALT seed20"; exit 6; }; fi
if [ "${OPTS/ mold18 /}" != "$OPTS" ]; then MOLD=$(node $D/read9.js mold18 2>&1 | q | tail -1); echo "$MOLD"; echo "$MOLD" | grep -q "^molds18: " || { echo "HALT mold18"; exit 6; }; fi
if [ "${OPTS/ seed18 /}" != "$OPTS" ]; then SEED=$(node $D/read9.js seed18 2>&1 | q | tail -1); echo "seed: $SEED"; echo "$SEED" | grep -q "^seeded 10 motion rows" || { echo "HALT seed"; exit 6; }; fi
if [ "${OPTS/ seed11 /}" != "$OPTS" ]; then SEED=$(node $D/read9.js seed11 2>&1 | q | tail -1); echo "seed: $SEED"; echo "$SEED" | grep -q "^seeded 5 motion rows" || { echo "HALT seed"; exit 6; }; sleep 10; fi
CHK=0
for i in $(seq 1 "$N"); do
  node scripts/seedSandboxFeeds.js --sheet-id $B --apply 2>&1 | q | grep -E "^(appended|CHECK)"
  C=$(cc); echo "== fire $i of $N: bench cycleCount $C"
  node $O/2026-10-19-benchfire.js "$C" "c51m-$LABEL-$i" > $D/fire-$LABEL-$i.out 2>&1; rc=$?
  echo "fire C$(( C + 1 )) rc=$rc $(grep -o '"verdict": "[^"]*"' $D/fire-$LABEL-$i.out | head -1) $(grep -o '"wallS": [0-9]*' $D/fire-$LABEL-$i.out)"
  if [ $rc -ne 0 ] && ! grep -q "PASS-WITH-NEW-EE" $D/fire-$LABEL-$i.out; then
    # engine.95: a fire past 180 s at the commit boundary checkpoints and a trigger finishes it about a minute later — wait for the sheet
    if grep -q "checkpointed at the commit boundary" $D/fire-$LABEL-$i.out; then
      for w in $(seq 1 24); do sleep 15; [ "$(cc)" = "$(( C + 1 ))" ] && break; done
      if [ "$(cc)" = "$(( C + 1 ))" ]; then sleep 45; echo "fire C$(( C + 1 )) checkpointed and resumed: the sheet reads C$(cc)"; else echo "HALT fire: checkpointed, not resumed in 6 min"; CHK=2; break; fi
    else echo "HALT fire"; q < $D/fire-$LABEL-$i.out | tail -30; CHK=2; break; fi
  fi
  sleep 15; node $D/read9.js snap "$LABEL-$i" 2>&1 | q
  node $D/read9.js vans "$LABEL-$i" 2>&1 | q | tail -1
  sleep 5; node $D/read9.js places "$LABEL-$i" 2>&1 | q | tail -1
  sleep 10
done
echo "== final sync from live"; sleep 10; node scripts/syncSandboxFromLive.js $B --apply > $D/final-$LABEL.sync.out 2>&1 || echo "HOLD final sync failed"; tail -1 $D/final-$LABEL.sync.out | q
exit $CHK
