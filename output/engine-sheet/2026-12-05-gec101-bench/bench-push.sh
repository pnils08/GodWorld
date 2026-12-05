#!/bin/bash
# engine.95 G-EC101 BENCH push — PROD stage 100 (e1-prod.sha256, the byte-identical pull-back of PROD @235) + ONE file,
# phase10-persistence/cycleCheckpoint.js at <commit>, onto the sandbox. Never PROD.
# <commit> must carry the G-EC101 marker and change exactly one file vs stage 100; the staged file must be `git show <commit>:`.
# Pattern: output/engine-sheet/2026-12-04-p125-review/bench/bench-push.sh (same staging, same pull-back proof, same deploy bump).
#   bash output/engine-sheet/2026-12-05-gec101-bench/bench-push.sh <commit> [--dry-run]
set -euo pipefail
cd /root/GodWorld
SRC=${1:?commit}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/engine-sheet/2026-12-05-gec101-bench
BASEMAN=/root/GodWorld/output/engine-sheet/2026-12-04-p125-review/bench/e1-prod.sha256; BASEC=c9a476ad5
F=phase10-persistence/cycleCheckpoint.js
MARK="lhWho: lifeHistoryWhoMap_(ctx)"; MARK2="if (payload.lhWho) ctx._lhWho = payload.lhWho;"
MAN=$OUT/gec101-tree.sha256
[ "$(git rev-parse "$SRC")" != "$(git rev-parse "$BASEC")" ] || { echo "<commit> is the base — this bench has no control push — stop"; exit 1; }
W=$(mktemp -d); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 100 (e1-prod.sha256) — stop"; exit 1; }
echo "PROD pull = stage 100 (e1-prod.sha256)"
[ "$(git show "$BASEC:$F" | sha256sum | cut -d' ' -f1)" = "$(sha256sum "$W/stage/$F" | cut -d' ' -f1)" ] || { echo "$F on PROD is not the repo copy at $BASEC — stop"; exit 1; }
# the new payload line calls a global defined in persistenceExecutor.js — it must be on the tree being pushed
grep -q "^function lifeHistoryWhoMap_(ctx)" "$W/stage/phase10-persistence/persistenceExecutor.js" || { echo "persistenceExecutor.js on PROD does not define lifeHistoryWhoMap_ — stop"; exit 1; }
git show "$SRC:$F" > "$W/stage/$F"; node --check "$W/stage/$F" || { echo "$F does not parse — stop"; exit 1; }
[ "$(git show "$SRC:$F" | sha256sum | cut -d' ' -f1)" = "$(sha256sum "$W/stage/$F" | cut -d' ' -f1)" ] || { echo "staged $F is not git show $SRC — stop"; exit 1; }
grep -qF "$MARK" "$W/stage/$F" || { echo "the G-EC101 payload line is not in the staged tree — stop"; exit 1; }
grep -qF "$MARK2" "$W/stage/$F" || { echo "the G-EC101 resume line is not in the staged tree — stop"; exit 1; }
echo "staged $F = git show $SRC ($(sha256sum "$W/stage/$F" | cut -c1-12)), G-EC101 payload + resume lines present"
[ "$(tree "$W/stage" | wc -l)" = "$(wc -l < "$BASEMAN")" ] || { echo "file count differs from base — stop"; exit 1; }
CHG=$(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3' | wc -l)
[ "$CHG" = "1" ] || { echo "$CHG files changed vs base, expected exactly one — stop"; exit 1; }
echo "$CHG file(s) changed vs stage 100: $(join -j 2 <(tree "$W/stage" | sort -k2) <(sort -k2 "$BASEMAN") | awk '$2 != $3 {print $1}')"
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
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$BENCH_DEP" -d "bench = PROD stage 100 + engine.95 G-EC101 cycleCheckpoint.js at $SRC" | tail -1 )
echo "bench pull-back byte-identical to $MAN"
