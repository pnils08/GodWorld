#!/bin/bash
# engine.372 PROD push — seven files on top of PROD stage 94 (c51c-prod.sha256). Only after the bench read PASS on the same commit.
#   bash output/research-build/2026-11-29-e372/push.sh <commit> [--dry-run]
# Pattern: output/engine-sheet/2026-11-29-c51/push3.sh.
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
OUT=/root/GodWorld/output/research-build/2026-11-29-e372; BENCHMAN=$OUT/e372.sha256; MAN=$OUT/e372-prod.sha256
BASEMAN=/root/GodWorld/output/engine-sheet/2026-11-29-c51/c51c-prod.sha256; BASEC=87d57e1d8^
FILES="phase02-world-state/loadEventContentLedger.js phase02-world-state/applySportsSeason.js phase05-citizens/generateCitizensEvents.js phase05-citizens/applyGameNightMoments.js phase04-events/generateGameModeMicroEvents.js phase05-citizens/generateMediaModeEvents.js phase07-evening-media/buildEveningMedia.js"
[ -f "$BENCHMAN" ] && { grep -q "READ PASS" $OUT/read.out || grep -q "ruled PASS by the builder" $OUT/ruling.txt; } || { echo "no bench PASS for the candidate — stop"; exit 1; }
W=$(mktemp -d); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 94 (c51c-prod.sha256) — stop"; exit 1; }
echo "PROD pull = stage 94"
for F in $FILES; do
  [ "$(git show "$BASEC:$F" | sha256sum | cut -d' ' -f1)" = "$(sha256sum "$W/stage/$F" | cut -d' ' -f1)" ] || { echo "$F on PROD is not the repo copy at $BASEC — stop"; exit 1; }
  git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }
done
tree "$W/stage" > "$MAN"; diff -q "$MAN" "$BENCHMAN" >/dev/null || { echo "built tree is not the benched tree (e372.sha256) — stop"; exit 1; }
echo "built tree = the benched tree"
DESC="engine.372: sports library lines say a result only when it happened; Oaks lines read basketball"
if [ "$DRY" = "--dry-run" ]; then echo "dry run: stopping before the push"; exit 0; fi
printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > "$W/stage/.clasp.json"
cp "$W/stage/appsscript.json" "$W/manifest.orig"; printf '\n' >> "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
cp "$W/manifest.orig" "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH — PROD is not the manifest"; exit 1; }
echo "pull-back byte-identical to e372-prod.sha256"
PDEP=$(grep -o '"deploymentId": "[^"]*"' /root/GodWorld/.clasp.json | cut -d'"' -f4); [ -n "$PDEP" ] || { echo "no PROD deployment id — version not cut"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PDEP" -d "prod = stage 95: $DESC" | tail -1 )
