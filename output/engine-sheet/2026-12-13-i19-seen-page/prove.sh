#!/bin/bash
# prove.sh <worktree> <scratch> — who was seen (SEEN=1), infrastructure.19, 2026-12-13.
# Expects <scratch>/main-c119.html and main-c120.html built by main's build.js (the same roots made from main's tree),
# and <scratch>/seen-fixture-beats made by mkfixture.js. Builds every page to a FILE under <scratch> (never a device).
#   off: the page with SEEN=0 must be byte for byte the page before the feature (cmp), and the page check passes;
#   on:  SEEN=1 on C119, the bench C120 week and the fixture, the page check passes.
set -u
WT=$1; SP=$2; KIT=$(dirname "$0")
for w in c119 c120 fixture; do
  R=$SP/root-$w; bash $KIT/mkweek.sh $WT $R $w $SP/seen-fixture-beats > /dev/null
  for s in off on; do
    [ $w = fixture ] && [ $s = off ] && continue
    if [ $s = on ]; then export SEEN=1; else export SEEN=0; fi
    ( cd $R && node world-view/build.js $R/page-$s.html > $R/build-$s.log 2>&1; echo "$w $s build exit $?"; grep '^seen:' $R/build-$s.log
      node scripts/worldViewCheck.js > $R/check-$s.log 2>&1; echo "$w $s check exit $?"; grep -E '^(SEEN|PASS|FAIL)' $R/check-$s.log | cut -c1-300 )
    [ $s = off ] && { cmp $R/page-off.html $SP/main-$w.html && echo "$w off: byte-identical to main's page"; }
  done
done
unset SEEN
