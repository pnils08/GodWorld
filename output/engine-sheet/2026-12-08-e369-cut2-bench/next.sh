#!/bin/bash
# engine.369 Cut 2 bench: the next fire WITHOUT a resync — seed the feeds for it, predict the commute line on the bench's
# ledger as it stands, fire once (fire.sh), read back (check.js).   bash next.sh <expect = bench cycleCount now>
set -uo pipefail
cd /root/GodWorld
D=output/engine-sheet/2026-12-08-e369-cut2-bench; E=$1; N=$((E + 1))
node scripts/seedSandboxFeeds.js --sheet-id 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply 2>&1 | grep -E "^(target|sandbox|appended|CHECK)" > $D/logs/seed-c$N.log
cat $D/logs/seed-c$N.log
grep -q "seeding for fire C$N" $D/logs/seed-c$N.log || { echo "seed did not target C$N — stop"; exit 1; }
node $D/commutePredict.js c$N 2>&1 | grep -v "injected env"
bash $D/fire.sh $E > $D/logs/run-c$N.log 2>&1
tail -4 $D/logs/run-c$N.log
( cd $D && node check.js $N > check-c$N.out 2>&1 )
grep -E "^fire|^Engine_Errors|mentioning|^RETIREMENTS|changes this fire|^Status" $D/check-c$N.out
