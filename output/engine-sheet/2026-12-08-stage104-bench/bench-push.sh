#!/bin/bash
# Stage-104 bench, 2026-12-08 (engine-sheet agent; builder: "run the sandbox ... let an opus agent sit with the bench").
# BENCH ONLY (SANDBOX 1004). Pushes PROD's own tree, byte for byte, onto the bench: pull PROD, require it to be
# stage104.sha256 (the stage-104 pull-back manifest = main's engine tree), push those exact bytes to the bench script,
# pull the bench back, require the same manifest, then cut a bench version. Zero overlay files.
#   bash output/engine-sheet/2026-12-08-stage104-bench/bench-push.sh [--dry-run]
set -euo pipefail
cd /root/GodWorld
DRY=${1:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/engine-sheet/2026-12-08-stage104-bench
BASEMAN=/root/GodWorld/output/research-build/2026-12-07-e377-prod/stage104.sha256
MAN=$OUT/bench-pushed.sha256
W=/tmp/claude-0/-root-GodWorld/b66077d7-54ac-417b-99f9-018a74605b06/scratchpad/s104-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" | diff -q - "$BASEMAN" >/dev/null || { echo "PROD pull is not stage 104 (stage104.sha256) — stop"; exit 1; }
echo "PROD pull = stage 104 (stage104.sha256), $(tree "$W/stage" | wc -l) files"
# main's engine tree agrees (caller checked sha256sum -c; re-checked here on the .js files)
( cd /root/GodWorld && sha256sum -c --quiet "$BASEMAN" ) && echo "main's tree = stage104.sha256 (sha256sum -c all OK)" || { echo "main differs from stage104.sha256 — stop"; exit 1; }
grep -qF "engine.377 agy fold (2026-12-07): only an Active citizen retires" "$W/stage/phase04-events/generationalEventsEngine.js" || { echo "engine.377 retirement marker missing — stop"; exit 1; }
grep -qF "var ownerPay = { rows: [], total: [], names: [] };" "$W/stage/phase05-citizens/generationalWealthEngine.js" || { echo "engine.370 marker missing — stop"; exit 1; }
grep -qF "engine.322" "$W/stage/phase05-citizens/civicInitiativeEngine.js" || { echo "engine.322 marker missing — stop"; exit 1; }
tree "$W/stage" > "$MAN"; echo "manifest written: $MAN"
if [ "$DRY" = "--dry-run" ]; then echo "dry run: stopping before the push"; exit 0; fi
# the bench id LAST, both greps (DEPLOY.md trap 2)
printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > "$W/stage/.clasp.json"
grep -q "$PROD_ID" "$W/stage/.clasp.json" && { echo "bench staging carries the PROD id — stop"; exit 1; }
grep -q "$BENCH_ID" "$W/stage/.clasp.json" || { echo "bench staging does not carry the bench id — stop"; exit 1; }
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$BENCH_DEP" )
# the same appsscript.json touch-and-restore the earlier bench pushes use, so a push always registers a change
cp "$W/stage/appsscript.json" "$W/manifest.orig"; printf '\n' >> "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
cp "$W/manifest.orig" "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH — bench is not the manifest"; exit 1; }
echo "bench pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$BENCH_DEP" -d "bench = PROD stage 104 (stage104.sha256), 2026-12-08 stage-104 bench" | tail -1 )
echo "deployments after:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$BENCH_DEP" )
echo "PUSHED_AT $(date +%s) $(date)"
