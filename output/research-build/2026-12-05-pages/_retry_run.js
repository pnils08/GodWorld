// engine.377 (builder 2026-12-05: "send some sonnet agents out to check those, my feeling it to make these agree").
// Read-only: every citizen with a memory page (SMPageId set) -> one JSON with their row's identity cells and their page text.
// Supermemory reads only (documents list + get); no model call; no write anywhere but this folder.
require('/root/GodWorld/lib/env'); const WANT = new Set(["POP-00031","POP-00034","POP-00170","POP-00789","POP-01076","POP-00033","POP-00794","POP-00035","POP-00263","POP-00546","POP-00555","POP-00588","POP-00790","POP-00791","POP-01106","POP-01109","POP-01110","POP-01111","POP-00169","POP-00171","POP-00172","POP-00173","POP-00267","POP-00269","POP-00270","POP-00271","POP-00272","POP-00545","POP-00547","POP-00554","POP-00573","POP-01112","POP-01128"]);
const fs = require('fs'), path = require('path');
const OUT = __dirname;
const API = 'https://api.supermemory.ai';
const auth = { Authorization: 'Bearer ' + process.env.SUPERMEMORY_CC_API_KEY, 'Content-Type': 'application/json' };
const SKIP = new Set(['office-position', 'tension', 'show']);
const L = (f) => fs.readFileSync(f, 'utf8').trim().split('\n').map(JSON.parse);
const rows = L('/root/GodWorld/output/simulation_ledger_snapshot.jsonl');
const byPop = Object.fromEntries(rows.map((r) => [r.POPID, r]));
const biz = Object.fromEntries(L('/root/GodWorld/output/beats/Business_Ledger.jsonl').map((b) => [b.BIZ_ID, b.Name]));
const nameOf = (id) => { const r = byPop[id]; return r ? (r.First + ' ' + r.Last).trim() : null; };
const ids = (s) => String(s || '').match(/POP-\d{5}/g) || [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url, opts, tries = 4) {
  for (let t = 0; t < tries; t++) {
    try { const r = await fetch(url, Object.assign({ signal: AbortSignal.timeout(20000) }, opts)); const j = await r.json(); if (r.ok && !j.error) return j; if (r.status === 429 || r.status === 401 || r.status >= 500) { await sleep(1500 * (t + 1)); continue; } return { __err: r.status + ' ' + JSON.stringify(j.error || j).slice(0, 120) }; }
    catch (e) { await sleep(1500 * (t + 1)); }
  }
  return { __err: 'gave up' };
}
async function one(r) {
  const pop = r.POPID, tag = 'cp-' + pop;
  const docs = []; let err = null;
  for (let p = 1; p <= 10; p++) {
    const j = await getJson(API + '/v3/documents/list', { method: 'POST', headers: auth, body: JSON.stringify({ containerTags: [tag], limit: 100, page: p }) });
    if (j.__err) { err = j.__err; break; }
    const m = j.memories || j.documents || [];
    for (const d of m) if (!(d.metadata && SKIP.has(d.metadata.type))) docs.push(d);
    if (m.length < 100) break;
  }
  const page = [];
  for (const d of docs) {
    const g = await getJson(API + '/v3/documents/' + d.id, { method: 'GET', headers: auth });
    if (g.__err) { err = err || g.__err; continue; }
    if (typeof g.content === 'string' && g.content.trim()) page.push({ createdAt: d.createdAt, type: (g.metadata && g.metadata.type) || (d.metadata && d.metadata.type) || null, customId: d.customId || null, content: g.content });
  }
  page.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  const out = {
    popid: pop, name: (r.First + ' ' + r.Last).trim(), tier: r.Tier, status: r.Status,
    row: {
      RoleType: r.RoleType, Neighborhood: r.Neighborhood, OrginCity: r.OrginCity, BirthYear: r.BirthYear, ageAt2042: Number(r.BirthYear) ? 2042 - Number(r.BirthYear) : null, Gender: r.Gender,
      MaritalStatus: r.MaritalStatus, SpouseId: r.SpouseId || null, spouseName: ids(r.SpouseId).map(nameOf)[0] || null,
      NumChildren: r.NumChildren, ChildrenIds: ids(r.ChildrenIds), childrenNames: ids(r.ChildrenIds).map(nameOf), ParentIds: ids(r.ParentIds), parentNames: ids(r.ParentIds).map(nameOf),
      EmployerBizId: r.EmployerBizId || null, employerName: biz[r.EmployerBizId] || null, CitizenBio: r.CitizenBio || null, LifeHistory: r.LifeHistory || null,
    },
    page, readError: err,
  };
  fs.writeFileSync(path.join(OUT, pop + '.json'), JSON.stringify(out, null, 1));
  return { pop, docs: page.length, err };
}
(async () => {
  const todo = rows.filter((r) => String(r.SMPageId || '').trim() && WANT.has(r.POPID));
  let i = 0, done = 0, empty = 0, errs = 0; const N = 1;
  await Promise.all(Array.from({ length: N }, async () => {
    while (i < todo.length) { const r = todo[i++]; const s = await one(r); done++; if (!s.docs) empty++; if (s.err) errs++; if (done % 50 === 0) console.log(done + '/' + todo.length); }
  }));
  console.log('DONE pages ' + done + ' | with no memory docs ' + empty + ' | with a read error ' + errs);
})();
