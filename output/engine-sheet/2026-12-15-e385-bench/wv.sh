#!/bin/bash
# engine.385 P2: worldViewCheck on a bench week (the C122 post snapshot, C121 as the week before), per arm.
# Local only: snap2dump writes under the scratch root; mkroot copies main's world-view/ + scripts/ and links the rest.
# The page is built to a file under the root, never the repo's world-view/.   bash wv.sh <arm>
set -u
ARM=$1; SP=/tmp/claude-0/s/538240410976/scratchpad; S=$SP/e385-snaps; KIT=/root/GodWorld/output/engine-sheet/2026-12-13-wv-c120-rehearsal
R=$SP/wv-$ARM; P=$SP/wv-$ARM-prev
node $KIT/snap2dump.js $S/${ARM}121-post $P 121 > /dev/null || exit 1
node $KIT/snap2dump.js $S/${ARM}122-post $R 122 || exit 1
cp $P/output/beats/*.jsonl $P/output/beats/meta.json $R/output/beats/prev/
bash $KIT/mkroot.sh /root/GodWorld $R
cd $R && node world-view/build.js $R/world-view/oakland-week.html > $R/build.log 2>&1; echo "$ARM build exit $?"
node scripts/worldViewCheck.js > $R/check.log 2>&1; echo "$ARM check exit $?"
grep -E '^(PASS|FAIL|NOTICES)' $R/check.log | cut -c1-300 | head -30
