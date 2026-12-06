#!/bin/bash
# Engine batch BENCH push (engine.362, engine.322, engine.214 8b, engine.323 T1) — PROD stage 101 (gec101-prod.sha256,
# the byte-identical pull-back of PROD @236) + FOUR files at <commit>, onto the sandbox. Never PROD.
# Pattern: output/engine-sheet/2026-12-05-gec101-bench/bench-push.sh (same staging, pull-back proof, deploy bump).
#   bash output/engine-sheet/2026-12-06-engine-batch-bench/bench-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/engine-sheet/2026-12-06-engine-batch-bench
BASEMAN=/root/GodWorld/output/engine-sheet/2026-12-05-gec101-bench/gec101-prod.sha256
FILES="phase02-world-state/applyInitiativeImplementationEffects.js phase05-citizens/civicInitiativeEngine.js phase05-citizens/generateCitizensEvents.js phase07-evening-media/culturalLedger.js"
BASEC=c23e83805^   # the commit before the batch: each of the four files there must be what PROD serves
MAN=$OUT/batch-tree.sha256
W=$(mktemp -d); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 101 (gec101-prod.sha256) — stop"; exit 1; }
echo "PROD pull = stage 101 (gec101-prod.sha256)"
for F in $FILES; do
  [ "$(git show "$BASEC:$F" | sha256sum | cut -d' ' -f1)" = "$(sha256sum "$W/stage/$F" | cut -d' ' -f1)" ] || { echo "$F on PROD is not the repo copy before the batch — stop"; exit 1; }
  git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }
done
grep -qF "col('SportsSeason')" "$W/stage/phase07-evening-media/culturalLedger.js" && grep -qF 'holidayPriority !== "none" ? String' "$W/stage/phase07-evening-media/culturalLedger.js" || { echo "engine.362 marker missing — stop"; exit 1; }
grep -qF "if (ix.nextAction >= 0) row[ix.nextAction] = '';" "$W/stage/phase05-citizens/civicInitiativeEngine.js" || { echo "engine.322 marker missing — stop"; exit 1; }
grep -qF "function spotShut_(sp)" "$W/stage/phase05-citizens/generateCitizensEvents.js" || { echo "engine.214 8b marker missing — stop"; exit 1; }
grep -qF "(diagnostic, not applied)" "$W/stage/phase02-world-state/applyInitiativeImplementationEffects.js" || { echo "engine.323 marker missing — stop"; exit 1; }
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs from base — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "4" ] || { echo "$CHG files changed vs base, expected exactly four — stop"; exit 1; }
echo "$CHG file(s) changed vs stage 101: $(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3 {print $1}' | tr '\n' ' ')"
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
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$BENCH_DEP" -d "bench = PROD stage 101 + engine batch (362, 322, 214 8b, 323 T1) at $SRC" | tail -1 )
echo "bench pull-back byte-identical to $MAN"
