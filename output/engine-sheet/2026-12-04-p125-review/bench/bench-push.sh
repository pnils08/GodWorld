#!/bin/bash
# pipeline.125 E1 BENCH push — PROD stage 99 (e373-prod.sha256) + the five E1 files at <commit> onto the sandbox. Never PROD.
# <commit> = f7f67c152 pushes stage 99 itself (the control; its five files hash to the PROD manifest). Any other commit
# must carry the E1 marker and change exactly five files vs stage 99; the candidate's five must equal e1.sha256.
# Pattern: output/research-build/2026-12-01-e373/bench-push.sh (same staging, same pull-back proof, same deploy bump).
#   bash output/engine-sheet/2026-12-04-p125-review/bench/bench-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/engine-sheet/2026-12-04-p125-review/bench
BASEMAN=/root/GodWorld/output/research-build/2026-12-01-e373/e373-prod.sha256; BASEC=f7f67c152
FIVE=$OUT/e1.sha256   # the five candidate files at c9a476ad5 (written at prep from git show)
FILES="phase01-config/engine94SheetContract.js phase01-config/godWorldEngine2.js phase02-world-state/loadEventContentLedger.js phase05-citizens/casinoLedgerEngine.js phase05-citizens/generateCitizensEvents.js"
MARK="function ensurePipeline125Config_"; MARKF=phase01-config/engine94SheetContract.js
W=$(mktemp -d); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 99 (e373-prod.sha256) — stop"; exit 1; }
echo "PROD pull = stage 99 (e373-prod.sha256)"
for F in $FILES; do
  [ "$(git show "$BASEC:$F" | sha256sum | cut -d' ' -f1)" = "$(sha256sum "$W/stage/$F" | cut -d' ' -f1)" ] || { echo "$F on PROD is not the repo copy at $BASEC — stop"; exit 1; }
  git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }
done
if [ "$SRC" = "$BASEC" ]; then grep -q "$MARK" "$W/stage/$MARKF" && { echo "the base tree carries the E1 block — stop"; exit 1; }
else
  grep -q "$MARK" "$W/stage/$MARKF" || { echo "the E1 block is not in the staged tree — stop"; exit 1; }
  ( cd "$W/stage" && for F in $FILES; do sha256sum "./$F"; done ) | diff -q - "$FIVE" >/dev/null || { echo "staged five files are not e1.sha256 — stop"; exit 1; }
  echo "staged five files = e1.sha256"
fi
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs from base — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
if [ "$SRC" = "$BASEC" ]; then [ "$CHG" = "0" ] || { echo "$CHG files changed on the base run — stop"; exit 1; }; MAN=$OUT/e1-base-tree.sha256
else [ "$CHG" = "5" ] || { echo "$CHG files changed vs base, expected five — stop"; exit 1; }; MAN=$OUT/e1-tree.sha256; fi
echo "$CHG file(s) changed vs stage 99"
tree "$W/stage" > "$MAN"; echo "manifest written: $MAN"
if [ "$DRY" = "--dry-run" ]; then echo "dry run: stopping before the push"; exit 0; fi
printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > "$W/stage/.clasp.json"; grep -q "$PROD_ID" "$W/stage/.clasp.json" && { echo "bench staging carries the PROD id — stop"; exit 1; }
grep -q "$BENCH_ID" "$W/stage/.clasp.json" || { echo "bench staging does not carry the bench id — stop"; exit 1; }
cp "$W/stage/appsscript.json" "$W/manifest.orig"; printf '\n' >> "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
cp "$W/manifest.orig" "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH — bench is not the manifest"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$BENCH_DEP" -d "bench = stage 99 + pipeline.125 E1 five files at $SRC" | tail -1 )
echo "bench pull-back byte-identical to $MAN"
