#!/bin/bash
# civic.51 Task 0 bench: push, sync from live, tracker snapshot, one fire, the read, final sync.
#   bash output/engine-sheet/2026-11-29-c51/run.sh 94728b5e4 base        (stage 91 itself — shows the fault)
#   bash output/engine-sheet/2026-11-29-c51/run.sh 9bdb1a971 full        (the fix)
# Pattern: ../2026-11-29-e371/run.sh. No row is seeded: live holds INIT-009 proposed with VoteCycle 118.
set -uo pipefail
cd /root/GodWorld
SRC=${1:?commit}; LABEL=${2:?label same|overdue|crash}
O=output/engine-sheet; D=output/engine-sheet/2026-11-29-c51; B=1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA
q() { grep -v "injected env"; }
cc() { node -e "require('/root/GodWorld/lib/env'); process.env.GODWORLD_SHEET_ID='$B'; require('/root/GodWorld/lib/sheets').getSheetData('World_Config').then(d=>console.log((d.find(r=>r[0]==='cycleCount')||[])[1]))" 2>&1 | q | tail -1; }
AIM=$(node $O/2026-10-19-aimcheck.js 2>&1 | q); echo "$AIM" | tail -1; echo "$AIM" | grep -q "^AIM = BENCH" || { echo "HALT aim not proven"; exit 5; }
# <commit> = nopush: the bench already holds the candidate (after the PROD push the base check no longer matches)
[ "$SRC" = nopush ] && echo "== no push: bench code as it stands" || { echo "== push code $SRC"; bash $D/bench-push2.sh "$SRC" > $D/bench-push2-$LABEL.log 2>&1 || { echo "HALT push"; tail -5 $D/bench-push2-$LABEL.log; exit 4; }; tail -1 $D/bench-push2-$LABEL.log; }
echo "== sync from live"; node scripts/syncSandboxFromLive.js $B --apply > $D/sync2-$LABEL.out 2>&1 || { echo "HALT sync"; tail -20 $D/sync2-$LABEL.out; exit 3; }; tail -1 $D/sync2-$LABEL.out | q
node $O/2026-11-05-e330-bench.js guard0 2>&1 | q; [ ${PIPESTATUS[0]} -eq 0 ] || { echo "HALT guard"; exit 3; }
DOOR=$(node $O/2026-10-30-e317-door.js bench 2>&1 | q | tail -1)
RC=$(echo "$DOOR" | grep -o '"record":{"cycle":[0-9]*' | grep -o '[0-9]*$'); [ -n "$RC" ] && echo "clearfire $RC: $(node $O/2026-10-19-benchclear.js $RC 2>&1 | q | tail -1)"
echo "clearcheckpoint: $(node $O/2026-11-05-e330-bench.js clearcp 2>&1 | q | tail -1)"
sleep 75; node scripts/seedSandboxFeeds.js --sheet-id $B --apply 2>&1 | q | grep -E "^(appended|CHECK)"
C=$(cc); echo "bench cycleCount $C"
echo "seed: $(node $D/read2.js seed "$LABEL" 2>&1 | q | tail -1)"
echo "clearfire $(( C + 1 )): $(node $O/2026-10-19-benchclear.js $(( C + 1 )) 2>&1 | q | tail -1)"
node $O/2026-10-19-benchfire.js "$C" "c51b-$LABEL" > $D/fire2-$LABEL.out 2>&1; rc=$?
echo "fire C$(( C + 1 )) rc=$rc $(grep -o '"verdict": "[^"]*"' $D/fire2-$LABEL.out | head -1) $(grep -o '"wallS": [0-9]*' $D/fire2-$LABEL.out)"
CHK=0
# crash: the fire reports the new Engine_Errors row (rc 2) by design — the read still runs
if [ $rc -ne 0 ] && ! { [ "$LABEL" = crash ] && grep -q "PASS-WITH-NEW-EE" $D/fire2-$LABEL.out; }; then echo "HALT fire"; q < $D/fire2-$LABEL.out | tail -30; CHK=2
else sleep 60; node $D/read2.js after "$(( C + 1 ))" "$LABEL" > $D/read2-$LABEL.out 2>&1; CHK=$?; q < $D/read2-$LABEL.out | tail -80; echo "read exit $CHK"; fi
echo "== final sync from live"; sleep 70; node scripts/syncSandboxFromLive.js $B --apply > $D/final2.sync.out 2>&1 || echo "HOLD final sync failed"; tail -1 $D/final2.sync.out | q
exit $CHK
