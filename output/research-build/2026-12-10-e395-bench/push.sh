#!/bin/bash
# engine.395 bench (research-build, 2026-12-10). Adapted from ../2026-12-10-e395-bench/push.sh.
# BENCH ONLY (SANDBOX 1004).  bash push.sh base|cand [--dry-run]
#   base = a fresh PROD pull (must equal stage115.sha256), pushed as is.
#   cand = PROD + the eight Apps Script files engine.395 changes at $COMMIT (branch e395).
#          PROD must equal main in that file.
# Push to the bench script, pull back, require byte equality with the staged manifest, cut a bench version.
set -euo pipefail
MODE=${1:?base|cand}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
WT=/root/GodWorld-e395; COMMIT=9e8a19b7b; MAINREF=main
NEWFILE=__none__
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/research-build/2026-12-10-e395-bench
STAGE=$OUT/stage115.sha256
MAN=$OUT/bench-pushed-$MODE.sha256
case $MODE in
  base) DESC="bench = PROD stage 115 (engine.395 arm a), 2026-12-10" ;;
  cand) DESC="bench = stage 115 + engine.395 chaos reaches the right desk (8 files at $COMMIT), arm b" ;;
  *) echo "mode"; exit 1 ;;
esac
FILES=""; [ "$MODE" = cand ] && FILES=$(git -C $WT diff --name-only $MAINREF $COMMIT -- 'phase*' utilities schemas | grep -v '\.test\.js$' | grep -v '\.md$' | sort | tr '\n' ' ')
echo "MODE $MODE COMMIT $COMMIT FILES [$FILES]"
[ "$MODE" = base ] || [ "$FILES" = "phase02-world-state/loadEventContentLedger.js phase03-population/updateCrimeMetrics.js phase04-events/chaosCarsEngine.js phase05-citizens/bondEngine.js phase05-citizens/generateCitizensEvents.js phase07-evening-media/buildContractSeeds.js phase09-digest/finalizeCycleState.js utilities/chaosCarsConfig.js " ] || { echo "expected the eight e395 files, got [$FILES] — stop"; exit 1; }
W=/tmp/claude-0/-root-GodWorld/fc23f525-898f-41a8-896f-cc47969b60f6/scratchpad/e395-$MODE-$(date +%s); mkdir -p "$W/stage" "$W/pullback"; echo "STAGE_DIR $W/stage"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" > "$OUT/prod-pull-$MODE.sha256"
diff -q "$OUT/prod-pull-$MODE.sha256" "$STAGE" >/dev/null || { echo "PROD pull != stage115.sha256 — stop"; exit 1; }
echo "PROD pull = stage 115 ($(wc -l < "$STAGE") files)"
for f in $FILES; do
  [ "$f" = "$NEWFILE" ] && { [ -f "$W/stage/$f" ] && { echo "$f already in PROD — stop"; exit 1; }; continue; }
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  git -C /root/GodWorld show "$MAINREF:$f" | cmp -s - "$W/stage/$f" || { echo "PROD $f != $MAINREF — stop"; exit 1; }
done
if [ "$MODE" = cand ]; then echo "PROD = $MAINREF in the eight files"; fi
for f in $FILES; do mkdir -p "$W/stage/$(dirname $f)"; git -C $WT show "$COMMIT:$f" > "$W/stage/$f"; done
tree "$W/stage" > "$MAN"
WANTLIST=$(awk '{print $2}' "$STAGE")
[ "$(echo "$WANTLIST" | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list != stage115 — stop"; exit 1; }
DIFFS=$( { diff <(sort -k2 "$STAGE") <(sort -k2 "$MAN") || true; } | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
[ "$(echo $DIFFS)" = "$(echo $FILES)" ] || { echo "differing files [$DIFFS] != [$FILES] — stop"; exit 1; }
echo "staged differs from stage115 in exactly $(echo $FILES | wc -w) files: [$DIFFS]"
if [ "$MODE" = cand ]; then
  grep -qF "function chaosDesk_" "$W/stage/phase04-events/chaosCarsEngine.js" || { echo "cand marker missing — stop"; exit 1; }
  echo "cand marker ok (chaosDesk_)"
else
  ! grep -qF "function chaosDesk_" "$W/stage/phase04-events/chaosCarsEngine.js" || { echo "base carries engine.395 — stop"; exit 1; }
fi
echo "manifest written: $MAN ($(wc -l < "$MAN") files)"
if [ "$DRY" = "--dry-run" ]; then echo "dry run: stopping before the push"; exit 0; fi
printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > "$W/stage/.clasp.json"
grep -q "$PROD_ID" "$W/stage/.clasp.json" && { echo "bench staging carries the PROD id — stop"; exit 1; }
grep -q "$BENCH_ID" "$W/stage/.clasp.json" || { echo "bench staging does not carry the bench id — stop"; exit 1; }
echo "PUSH TARGET scriptId (staged .clasp.json): $(grep -o '"scriptId":"[^"]*"' "$W/stage/.clasp.json") — SANDBOX, prod id absent"
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$BENCH_DEP" )
cp "$W/stage/appsscript.json" "$W/manifest.orig"; printf '\n' >> "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
cp "$W/manifest.orig" "$W/stage/appsscript.json"
grep -q "$BENCH_ID" "$W/stage/.clasp.json" && ! grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "clasp.json changed — stop"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH — bench is not the manifest"; exit 1; }
echo "bench pull-back byte-identical to $MAN"
echo "DEPLOY TARGET scriptId: $(grep -o '"scriptId":"[^"]*"' "$W/stage/.clasp.json")"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$BENCH_DEP" -d "$DESC" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$BENCH_DEP" )
echo "PUSHED_AT $(date +%s) $(date)"
