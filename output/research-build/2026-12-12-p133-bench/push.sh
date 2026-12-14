#!/bin/bash
# pipeline.133 bench (research-build, 2026-12-12), from the engine.286 push. BENCH ONLY (SANDBOX 1004).
#   bash push.sh base|cand <candidate commit on p133-one-city> [--dry-run]
#   base = a fresh PROD pull (must equal stage126.sha256), pushed as is.
#   cand = PROD + the engine files p133-one-city changes at <commit>. PROD must equal main (MAINREF) in each.
set -euo pipefail
MODE=${1:?base|cand}; CAND=${2:?candidate commit}; DRY=${3:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
WT=/root/gw-p133; MAINREF=$(git -C $WT merge-base main "$CAND")
ND=phase03-population/updateNeighborhoodDemographics.js; CJ=utilities/careJusticeAccounting.js; DD=phase03-population/applyDemographicDrift.js
NEWFILE=__none__
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/research-build/2026-12-12-p133-bench
STAGE=$OUT/stage126.sha256
MAN=$OUT/bench-pushed-$MODE.sha256
WANT="phase03-population/applyDemographicDrift.js phase03-population/updateNeighborhoodDemographics.js phase05-citizens/judicialLifecycle.js utilities/careJusticeAccounting.js "
case $MODE in
  base) COMMIT=$MAINREF; WANT=""; DESC="bench = PROD stage 126 (pipeline.133 base arm), 2026-12-12" ;;
  cand) COMMIT=$CAND; DESC="bench = stage 126 + pipeline.133 one city at $CAND" ;;
  *) echo "mode"; exit 1 ;;
esac
FILES=""; [ "$MODE" = base ] || FILES=$(git -C $WT diff --name-only $MAINREF $COMMIT -- 'phase*' utilities schemas | grep -v '\.test\.js$' | grep -v '\.md$' | sort | tr '\n' ' ')
echo "MODE $MODE COMMIT $COMMIT FILES [$FILES]"
[ "$FILES" = "$WANT" ] || { echo "expected [$WANT], got [$FILES] — stop"; exit 1; }
W=/tmp/claude-0/-root-GodWorld/f29b454e-84e2-42aa-8b5a-5db073a29f6e/scratchpad/p133-$MODE-$(date +%s); mkdir -p "$W/stage" "$W/pullback"; echo "STAGE_DIR $W/stage"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" > "$OUT/prod-pull-$MODE.sha256"
diff -q "$OUT/prod-pull-$MODE.sha256" "$STAGE" >/dev/null || { echo "PROD pull != stage126.sha256 — stop"; exit 1; }
echo "PROD pull = stage 126 ($(wc -l < "$STAGE") files)"
for f in $FILES; do
  [ "$f" = "$NEWFILE" ] && { [ -f "$W/stage/$f" ] && { echo "$f already in PROD — stop"; exit 1; }; continue; }
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  git -C /root/GodWorld show "$MAINREF:$f" | cmp -s - "$W/stage/$f" || { echo "PROD $f != $MAINREF — stop"; exit 1; }
done
[ "$MODE" = base ] || echo "PROD = $MAINREF in [$FILES]"
for f in $FILES; do mkdir -p "$W/stage/$(dirname $f)"; git -C $WT show "$COMMIT:$f" > "$W/stage/$f"; done
tree "$W/stage" > "$MAN"
WANTLIST=$(awk '{print $2}' "$STAGE")
[ "$(echo "$WANTLIST" | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list != stage126 — stop"; exit 1; }
DIFFS=$( { diff <(sort -k2 "$STAGE") <(sort -k2 "$MAN") || true; } | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
[ "$(echo $DIFFS)" = "$(echo $FILES)" ] || { echo "differing files [$DIFFS] != [$FILES] — stop"; exit 1; }
echo "staged differs from stage126 in exactly $(echo $FILES | wc -w) files: [$DIFFS]"
has() { grep -qF "$1" "$W/stage/$2"; }
case $MODE in
  base) ! has "tieHoodTableToCity_" $ND && has "'cj-2'" $CJ && ! has "'cj-3'" $CJ || { echo "base carries pipeline.133 — stop"; exit 1; } ;;
  cand) has "function tieHoodTableToCity_" $ND && has "tieHoodTableToCity_(demographics, previousDemographics" $ND && has "'cj-3'" $CJ && ! has "= 'cj-2'" $CJ && has "function careJusticeMethodVersion_" $CJ && has "'MethodVersion', 'Completeness', 'BedsOccupied'" $DD || { echo "candidate markers missing — stop"; exit 1; } ;;
esac
echo "marker ok ($MODE)"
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
