#!/bin/bash
# PROD push 2026-12-09 (research-build, standing go: sandbox-proven). PROD stage 109 + engine.387 (17 GAS files) at the
# given commit = stage 110. The staged tree must equal the bench manifest SANDBOX 1004 @310 proved, byte for byte.
# Adapted from output/research-build/2026-12-09-e386-prod/prod-push.sh.
#   bash output/research-build/2026-12-09-e387-prod/prod-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
PROD_DEP=AKfycbwUvd4TylktdE7AA8axRv-Hru55h78v1PlsOsIejWyAoQrUeYnKGq2ue-FJxPawCW-bgQ
OUT=/root/GodWorld/output/research-build/2026-12-09-e387-prod
BASEMAN=/root/GodWorld/output/research-build/2026-12-09-e386-prod/stage109.sha256
BENCHMAN=/root/GodWorld/output/research-build/2026-12-09-e387-bench/bench-pushed-cand.sha256
FILES="phase01-config/engine94SheetContract.js phase01-config/godWorldEngine2.js phase02-world-state/applySportsSeason.js phase02-world-state/loadEventContentLedger.js phase04-events/buildCityEvents.js phase05-citizens/generateCitizensEvents.js phase07-evening-media/applyStorySeeds.js phase07-evening-media/buildEveningFamous.js phase07-evening-media/buildEveningFood.js phase07-evening-media/buildEveningMedia.js phase07-evening-media/buildMediaPacket.js phase07-evening-media/buildNightLife.js phase07-evening-media/cityEveningSystems.js phase07-evening-media/storyHook.js phase07-evening-media/textureTriggers.js phase09-digest/finalizeCycleState.js utilities/sportsWeekRecord.js"
MAN=$OUT/stage110.sha256
W=/tmp/claude-0/-root-GodWorld/34d95f50-c59f-4349-b7d9-6bf861d4ab0c/scratchpad/s110-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 109 — stop"; exit 1; }
echo "PROD pull = stage 109"
for F in $FILES; do git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }; done
for F in $FILES; do grep -qF "engine.387" "$W/stage/$F" || { echo "engine.387 marker missing in $F — stop"; exit 1; }; done
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "17" ] || { echo "$CHG files changed, expected 17 — stop"; exit 1; }
tree "$W/stage" | diff -q - "$BENCHMAN" >/dev/null || { echo "staged tree is NOT the bench-proven manifest — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "17 files changed vs stage 109; staged tree = the bench manifest (@310); manifest $MAN"
[ "$DRY" = "--dry-run" ] && { echo "dry run: stopping before the push"; exit 0; }
grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "staging does not carry the PROD id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$PROD_DEP" )
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH"; exit 1; }
echo "PROD pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PROD_DEP" -d "stage 110: engine.387 — the night tells the week: one nightlife volume and stream, sports sites fire on games the feed says were played, night facts in the snapshot for the ECL, same-house spots and dinners, per-club game lines, UNDOCKED on the TV slate, quiet holidays (17 files at $SRC)" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$PROD_DEP" )
echo "PUSHED_AT $(date)"
