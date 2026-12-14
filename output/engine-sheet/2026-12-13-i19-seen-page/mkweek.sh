#!/bin/bash
# mkweek.sh <worktree> <root> <c119|c120|fixture> [fixture-beats-dir]
# infrastructure.19, who was seen (2026-12-13). A scratch root to build and check the Oakland week page in: copies
# <worktree>'s world-view/ and scripts/ (re-run after every edit), links the rest of the repo, and points output/ at one
# week's data: c119 = the live week (the repo's real output/, read-only); c120 = the bench rehearsal week;
# fixture = the bench week's ledger and archive with the beats dir given (mkfixture.js's copy of the bench week).
# Then:  cd <root> && node world-view/build.js $PWD/world-view/oakland-week.html && node scripts/worldViewCheck.js
# (every build to a file under the root; never to a device).
set -e
WT=$1; R=$2; W=$3; FIX=$4; REPO=/root/GodWorld
KIT=$REPO/output/engine-sheet/2026-12-13-wv-c120-rehearsal
REH=${REH:-/tmp/claude-0/-root-GodWorld/aaa7b4cf-5dc5-43f7-af6c-99d01f8f6fe0/scratchpad/reh/post/output}
bash $KIT/mkroot.sh $WT $R
if [ "$W" = c119 ]; then SRC=$REPO/output; else SRC=$REH; fi
for f in beats simulation_ledger_snapshot.jsonl simulation_ledger_snapshot.meta.json citizen_archive_snapshot.jsonl citizen_archive_snapshot.meta.json; do ln -sfn $SRC/$f $R/output/$f; done
[ "$W" = fixture ] && ln -sfn "$FIX" $R/output/beats
[ "$W" = c119 ] && { ln -sfn $REPO/output/spacemolt-show $R/output/spacemolt-show; ln -sfn $REPO/output/world_summary_c119.md $R/output/world_summary_c119.md; }
echo "root $R ready ($W)"
