#!/bin/bash
# engine.404 bench on a stage 130 base (PROD @265, engine-sheet 19:38) — rebased from the stage 130 kit. BENCH ONLY (SANDBOX 1004). From the engine.286 push127.sh.
#   base = PROD stage 130; cand = stage 130 + the engine.404 engine files of e404-visits (13 changed + 2 new).
#   bash push.sh base|cand [--dry-run]
set -euo pipefail
MODE=${1:?base|cand}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
WT=/root/gw-e404; MAINREF=b91ce7e6b; CANDREF=79d96441e
NEWFILES="phase05-citizens/careVisitEngine.js utilities/careVisitConfig.js"
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/research-build/2026-12-12-e404-bench
STAGE=/root/GodWorld/output/engine-sheet/2026-12-12-e403-lines/stage130.sha256
MAN=$OUT/bench-pushed-130-$MODE.sha256
WANT="phase01-config/engine94SheetContract.js phase01-config/godWorldEngine2.js phase01-config/loadPreviousEvening.js phase02-world-state/loadEventContentLedger.js phase04-events/careJusticeService.js phase04-events/chaosCarsEngine.js phase05-citizens/careVisitEngine.js phase05-citizens/generateCitizensEvents.js phase09-digest/finalizeCycleState.js phase10-persistence/buildCyclePacket.js utilities/careJusticeAccounting.js utilities/careVisitConfig.js utilities/chaosCarsConfig.js utilities/citizenDialMap.js utilities/compressLifeHistory.js "
case $MODE in
  base) DESC="bench = PROD stage 130 (engine.404 bench base / restore), 2026-12-12"; FILES="" ;;
  cand) DESC="bench = stage 130 + engine.404 small visits (15 files at $CANDREF), 2026-12-12"
        FILES=$(git -C $WT diff --name-only $MAINREF $CANDREF -- 'phase*' utilities schemas | grep -v '\.test\.js$' | grep -v '\.md$' | sort | tr '\n' ' ')
        [ "$FILES" = "$WANT" ] || { echo "expected [$WANT], got [$FILES] — stop"; exit 1; } ;;
  *) echo "mode"; exit 1 ;;
esac
echo "MODE $MODE FILES [$FILES]"
W=/tmp/claude-0/-root-GodWorld/f29b454e-84e2-42aa-8b5a-5db073a29f6e/scratchpad/e404x-$MODE-$(date +%s); mkdir -p "$W/stage" "$W/pullback"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" > "$OUT/prod-pull-$MODE.sha256"
diff -q "$OUT/prod-pull-$MODE.sha256" "$STAGE" >/dev/null || { echo "PROD pull != stage130.sha256 — stop"; exit 1; }
echo "PROD pull = stage 130 ($(wc -l < "$STAGE") files)"
isnew() { case " $NEWFILES " in *" $1 "*) return 0;; esac; return 1; }
for f in $FILES; do
  if isnew "$f"; then [ -f "$W/stage/$f" ] && { echo "$f already in PROD — stop"; exit 1; }; continue; fi
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  git -C /root/GodWorld show "$MAINREF:$f" | cmp -s - "$W/stage/$f" || { echo "PROD $f != main $MAINREF — stop"; exit 1; }
done
[ "$MODE" = base ] || echo "PROD = main $MAINREF in every changed file; new files absent"
for f in $FILES; do mkdir -p "$W/stage/$(dirname $f)"; git -C $WT show "$CANDREF:$f" > "$W/stage/$f"; done
cmp -s <(git -C /root/GodWorld show "$MAINREF:phase05-citizens/migrationTrackingEngine.js") "$W/stage/phase05-citizens/migrationTrackingEngine.js" || { echo "staged migrationTrackingEngine.js is not stage 130's — stop"; exit 1; }
tree "$W/stage" > "$MAN"
EXPECT_LIST=$( { awk '{print $2}' "$STAGE"; if [ "$MODE" = cand ]; then for n in $NEWFILES; do echo "./$n"; done; fi; } | sort )
[ "$EXPECT_LIST" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list != stage130 (+ new files) — stop"; exit 1; }
DIFFS=$( { diff <(sort -k2 "$STAGE") <(sort -k2 "$MAN") || true; } | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
[ "$(echo $DIFFS)" = "$(echo $FILES)" ] || { echo "differing files [$DIFFS] != [$FILES] — stop"; exit 1; }
echo "staged differs from stage130 in exactly $(echo $FILES | wc -w) files"
has() { grep -qF "$1" "$W/stage/$2"; }
case $MODE in
  base) [ ! -f "$W/stage/phase05-citizens/careVisitEngine.js" ] && ! has "Phase5-CareVisits" phase01-config/godWorldEngine2.js || { echo "base carries engine.404 — stop"; exit 1; } ;;
  cand) has "function runCareVisitPass_" phase05-citizens/careVisitEngine.js && has "Phase5-CareVisits" phase01-config/godWorldEngine2.js && has "function careJusticeVisitRows_" utilities/careJusticeAccounting.js && has "(hoodCount + 2) * 11" phase10-persistence/buildCyclePacket.js && has "'source:careVisit': 1" phase02-world-state/loadEventContentLedger.js && has "lifeHistoryTag: 'Care-Visit'" utilities/chaosCarsConfig.js && has "ensureEngine404Config_(ss)" phase01-config/godWorldEngine2.js || { echo "cand marker missing — stop"; exit 1; } ;;
esac
echo "marker ok ($MODE)"
echo "manifest written: $MAN ($(wc -l < "$MAN") files)"
if [ "$DRY" = "--dry-run" ]; then echo "dry run: stopping before the push"; exit 0; fi
printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > "$W/stage/.clasp.json"
grep -q "$PROD_ID" "$W/stage/.clasp.json" && { echo "bench staging carries the PROD id — stop"; exit 1; }
grep -q "$BENCH_ID" "$W/stage/.clasp.json" || { echo "bench staging does not carry the bench id — stop"; exit 1; }
echo "PUSH TARGET: SANDBOX, prod id absent"
cp "$W/stage/appsscript.json" "$W/manifest.orig"; printf '\n' >> "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
cp "$W/manifest.orig" "$W/stage/appsscript.json"
grep -q "$BENCH_ID" "$W/stage/.clasp.json" && ! grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "clasp.json changed — stop"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH — bench is not the manifest"; exit 1; }
echo "bench pull-back byte-identical to $MAN"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$BENCH_DEP" -d "$DESC" | tail -1 )
echo "PUSHED_AT $(date +%s) $(date)"
