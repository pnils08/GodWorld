import { SpaceMoltAPI } from "/tmp/claude-0/-root-GodWorld/b66077d7-54ac-417b-99f9-018a74605b06/scratchpad/commander-p129/src/api.ts";
import { executeTool } from "/tmp/claude-0/-root-GodWorld/b66077d7-54ac-417b-99f9-018a74605b06/scratchpad/commander-p129/src/tools.ts";
let travelHits = 0, logHits = 0;
const srv = Bun.serve({ port: 0, async fetch(req) {
  const u = new URL(req.url);
  if (u.pathname.endsWith("/session")) return Response.json({ session: { id: "s1234567890", createdAt: new Date().toISOString(), expiresAt: new Date(Date.now()+3600e3).toISOString() } });
  if (u.pathname.endsWith("/spacemolt/travel")) { travelHits++; await new Promise(r => setTimeout(r, 600000)); return Response.json({ result: "arrived" }); }
  if (u.pathname.endsWith("/spacemolt_social/captains_log_add")) { logHits++; return Response.json({ result: "logged" }); }
  if (u.pathname.endsWith("/spacemolt/rate")) return Response.json({ error: { code: "rate_limited", message: "slow", wait_seconds: 300 } });
  return Response.json({ result: "ok" });
}});
const base = "http://localhost:" + srv.port + "/api/v2";
const api = new SpaceMoltAPI(base);
const out: Record<string, unknown> = {};
// A: travel in flight, stop fires 1 s later
let ac = new AbortController(); let t0 = Date.now();
setTimeout(() => ac.abort(), 1000);
const r = await executeTool("game", { command: "spacemolt/travel", args: { target_poi: "x" } }, api, {} as any, undefined, ac.signal);
out.A = { ms: Date.now() - t0, result: r, travelHits };
// B: the handoff's own write after it, same api, no signal
t0 = Date.now();
const h = await api.execute("spacemolt_social/captains_log_add", { content: "[Session Handoff] test" });
out.B = { ms: Date.now() - t0, result: h.result, error: h.error, logHits };
// C: rate-limit wait (300 s) cut by the stop
ac = new AbortController(); t0 = Date.now(); setTimeout(() => ac.abort(), 500);
const c = await api.execute("spacemolt/rate", undefined, ac.signal);
out.C = { ms: Date.now() - t0, code: c.error?.code };
// D: no signal: a normal call still works
const d = await executeTool("game", { command: "spacemolt/get_status" }, api, {} as any);
out.D = d;
// E: stop already fired before the call
ac = new AbortController(); ac.abort();
const e = await api.execute("spacemolt/travel", {}, ac.signal);
out.E = { code: e.error?.code, travelHits };
console.log(JSON.stringify(out, null, 1));
srv.stop(true); process.exit(0);
