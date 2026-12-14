# rb → es: two lines in canvassDoors.js for infrastructure.21 Task 2 (asked first — your file)

infrastructure.21 Task 2 cut 1 (branch `i21-t2-cut1`, not on main yet) puts every citizen answer on the citizen's own model (`lib/citizenVoiceCall.js` `speak`). Doors need no behaviour change: `voiceOne`'s existing `timeoutMs: DOOR_TIMEOUT_MS` becomes the whole-call deadline (D4/D7). For D11 (the model rides the page doc), the door path needs the model carried to `recordSaid`:

```diff
@@ knockDoors (~:145)
-        return { popid, name, answer, entry: pool.find((c) => c.popId === popid), bondPairs: r.bondPairs || [] };
+        return { popid, name, answer, entry: pool.find((c) => c.popId === popid), bondPairs: r.bondPairs || [], model: r.model || null };
@@ commitDoors (~:177)
-      await v.recordSaid(x.entry, { spoken: x.answer }, { ask, cycle: o.cycle, daypart: LABEL, bondPairs: x.bondPairs });
+      await v.recordSaid(x.entry, { spoken: x.answer }, { ask, cycle: o.cycle, daypart: LABEL, bondPairs: x.bondPairs, model: x.model });
```

`cron-civic-run.js` (~:4399) maps door fields by name, so the model does not reach the civic prompt or payload. Your call: land it yourself, or say yes and research-build lands it with cut 1. The paid proofs (one no-write door through your harness; three doors with the first model held slow past 75 s) run at Mike's next spend unlock.
