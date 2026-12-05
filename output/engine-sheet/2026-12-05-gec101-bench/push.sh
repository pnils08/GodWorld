#!/bin/bash
# engine.95 G-EC101 stage 101 PROD push — one file on top of PROD stage 100 (e1-prod.sha256). Only after the bench read PASS on the same commit.
#   bash output/research-build/2026-12-01-e373/push.sh <commit> [--dry-run]   Pattern: engine-sheet 2026-11-30-c51m/push9.sh.
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
OUT=/root/GodWorld/output/engine-sheet/2026-12-05-gec101-bench; BENCHMAN=$OUT/gec101-tree.sha256; MAN=$OUT/gec101-prod.sha256
BASEMAN=/root/GodWorld/output/engine-sheet/2026-12-04-p125-review/bench/e1-prod.sha256; BASEC=c9a476ad5
FILES="phase10-persistence/cycleCheckpoint.js"
MARK="lhWho: lifeHistoryWhoMap_(ctx)"; MARKF=phase10-persistence/cycleCheckpoint.js
[ -f "$BENCHMAN" ] || { echo "no bench manifest (gec101-tree.sha256) — the candidate was not benched — stop"; exit 1; }
W=$(mktemp -d); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 100 (e1-prod.sha256) — stop"; exit 1; }
echo "PROD pull = stage 100 (e1-prod.sha256)"
for F in $FILES; do
  [ "$(git show "$BASEC:$F" | sha256sum | cut -d' ' -f1)" = "$(sha256sum "$W/stage/$F" | cut -d' ' -f1)" ] || { echo "$F on PROD is not the repo copy at $BASEC — stop"; exit 1; }
  git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }
done
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "1" ] && grep -q "$MARK" "$W/stage/$MARKF" || { echo "$CHG files changed vs base, expected exactly one with the G-EC101 payload line — stop"; exit 1; }
tree "$W/stage" > "$MAN"; diff -q "$MAN" "$BENCHMAN" >/dev/null || { echo "built tree is not the benched tree (gec101-tree.sha256) — stop"; exit 1; }
echo "built tree = the benched tree (gec101-tree.sha256)"
DESC="engine.95 G-EC101: a resumed fire names its life lines (the checkpoint carries the name / hood map)"
if [ "$DRY" = "--dry-run" ]; then echo "dry run: stopping before the push"; exit 0; fi
printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > "$W/stage/.clasp.json"
cp "$W/stage/appsscript.json" "$W/manifest.orig"; printf '\n' >> "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
cp "$W/manifest.orig" "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH — PROD is not the manifest"; exit 1; }
echo "pull-back byte-identical to gec101-prod.sha256 (prod)"
PDEP=$(grep -o '"deploymentId": "[^"]*"' /root/GodWorld/.clasp.json | cut -d'"' -f4); [ -n "$PDEP" ] || { echo "no PROD deployment id — version not cut"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$PDEP" -d "prod = stage 101: $DESC" | tail -1 )
