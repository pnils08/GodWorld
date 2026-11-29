#!/bin/bash
# civic.51 Task 0 BENCH push — stage 95 (PROD, c51-prod.sha256) + one file at <commit> onto the sandbox. Never PROD.
# <commit> = 94728b5e4 pushes stage 95 itself (the base run: the file as PROD holds it).
#   bash output/engine-sheet/2026-11-29-c51/bench-push.sh <commit> [--dry-run]
# Pattern: ../2026-11-29-e371/bench-push.sh.
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/engine-sheet/2026-11-29-c51; MAN=$OUT/c51d.sha256
BASEMAN=/root/GodWorld/output/research-build/2026-11-29-e372/e372-prod.sha256; BASEC=fe999cc3e
FILES="phase05-citizens/civicInitiativeEngine.js"
MARK="var countsErr = new Error"
W=$(mktemp -d); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 95 (e372-prod.sha256) — stop"; exit 1; }
echo "PROD pull = stage 95 (e372-prod.sha256)"
for F in $FILES; do
  [ "$(git show "$BASEC:$F" | sha256sum | cut -d' ' -f1)" = "$(sha256sum "$W/stage/$F" | cut -d' ' -f1)" ] || { echo "$F on PROD is not the repo copy at $BASEC — stop"; exit 1; }
  git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }
done
if [ "$SRC" = "$BASEC" ]; then grep -q "$MARK" "$W/stage/$FILES" && { echo "the base tree carries the fix — stop"; exit 1; }
else grep -q "$MARK" "$W/stage/$FILES" || { echo "the civic.51 block is not in the staged tree — stop"; exit 1; }; fi
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs from base — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
if [ "$SRC" = "$BASEC" ]; then [ "$CHG" = "0" ] || { echo "$CHG files changed on the base run — stop"; exit 1; }
else [ "$CHG" = "1" ] || { echo "$CHG files changed vs base, expected one — stop"; exit 1; }; fi
echo "$CHG file(s) changed vs stage 95"
[ "$SRC" = "$BASEC" ] && MAN=$OUT/c51d-base.sha256; tree "$W/stage" > "$MAN"; echo "manifest written: $MAN"
if [ "$DRY" = "--dry-run" ]; then echo "dry run: stopping before the push"; exit 0; fi
printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > "$W/stage/.clasp.json"; grep -q "$PROD_ID" "$W/stage/.clasp.json" && { echo "bench staging carries the PROD id — stop"; exit 1; }
cp "$W/stage/appsscript.json" "$W/manifest.orig"; printf '\n' >> "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
cp "$W/manifest.orig" "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH — bench is not the manifest"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$BENCH_DEP" -d "bench = stage 95 + civic.51 renewal date + counts at $SRC" | tail -1 )
echo "bench pull-back byte-identical to $MAN"
