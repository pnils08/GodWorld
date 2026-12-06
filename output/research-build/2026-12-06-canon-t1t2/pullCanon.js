// engine.377 step 2 (builder 2026-12-05: "then to go after the tiers and check canon"). Read-only.
// Tier 1 and 2 citizens: row identity cells + every canon (bay-tribune) sentence that names them and touches who they are.
require('/root/GodWorld/lib/env');
const fs = require('fs'), path = require('path');
const sm = require('/root/GodWorld/lib/supermemory');
const OUT = __dirname;
const L = (f) => fs.readFileSync(f, 'utf8').trim().split('\n').map(JSON.parse);
const rows = L('/root/GodWorld/output/simulation_ledger_snapshot.jsonl');
const byPop = Object.fromEntries(rows.map((r) => [r.POPID, r]));
const biz = Object.fromEntries(L('/root/GodWorld/output/beats/Business_Ledger.jsonl').map((b) => [b.BIZ_ID, b.Name]));
const ids = (s) => String(s || '').match(/POP-\d{5}/g) || [];
const nameOf = (id) => byPop[id] ? (byPop[id].First + ' ' + byPop[id].Last).trim() : null;
const ID_RX = /\b(wife|husband|spouse|partner|married|widow|divorc|son|daughter|kids?|children|child|grandkid|grandchild|mother|father|mom|dad|parents|born|grew up|raised|native|hometown|from [A-Z]|moved (here )?from|years? old|\d{2}-year-old|age \d{2}|retire|works? (at|for|as)|employ|owner|owns|founded|runs|manager|director|captain|coach|pastor|rabbi|imam|bishop|teacher|nurse|doctor|dr\.)/i;
const sentences = (t) => String(t || '').replace(/\s+/g, ' ').split(/(?<=[.!?"”])\s+(?=[A-Z“"])/);
(async () => {
  const todo = rows.filter((r) => ['1', '2'].includes(String(r.Tier)) && !/deceased/i.test(r.Status || ''));
  let n = 0;
  for (const r of todo) {
    const full = (r.First + ' ' + r.Last).trim();
    const seen = new Map();
    for (const q of [full, full + ' family wife husband children', full + ' grew up born works']) {
      const res = await sm.search(q, { containerTag: 'bay-tribune', limit: 20, searchMode: 'hybrid', timeoutMs: 20000 });
      for (const h of res || []) {
        const text = h.memory || h.chunk || h.content || (h.chunks && h.chunks.map((c) => c.content).join(' ')) || '';
        const md = h.metadata || {};
        const title = md.title || h.title || '';
        for (const s of sentences(text)) {
          if (!s.includes(r.Last) || !ID_RX.test(s)) continue;
          if (!new RegExp('\\b' + r.First.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(s) && !s.includes(full)) continue;
          const k = s.slice(0, 160);
          if (!seen.has(k)) seen.set(k, { cycle: md.cycle || null, source: md.source || null, title, text: s.slice(0, 500) });
        }
      }
    }
    const out = {
      popid: r.POPID, name: full, tier: r.Tier, status: r.Status,
      row: { RoleType: r.RoleType, Neighborhood: r.Neighborhood, OrginCity: r.OrginCity, BirthYear: r.BirthYear, ageAt2042: Number(r.BirthYear) ? 2042 - Number(r.BirthYear) : null, Gender: r.Gender,
        MaritalStatus: r.MaritalStatus, spouseName: ids(r.SpouseId).map(nameOf)[0] || null, NumChildren: r.NumChildren, childrenNames: ids(r.ChildrenIds).map(nameOf), parentNames: ids(r.ParentIds).map(nameOf),
        employer: biz[r.EmployerBizId] || r.EmployerBizId || null, CareerStage: r.CareerStage, CitizenBio: r.CitizenBio || null },
      canon: [...seen.values()],
    };
    fs.writeFileSync(path.join(OUT, r.POPID + '.json'), JSON.stringify(out, null, 1));
    if (++n % 20 === 0) console.log(n + '/' + todo.length);
  }
  const all = fs.readdirSync(OUT).filter((f) => /^POP-\d{5}\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')));
  console.log('DONE', all.length, 'citizens |', all.filter((x) => x.canon.length).length, 'with identity sentences in canon |', all.reduce((s, x) => s + x.canon.length, 0), 'sentences');
})();
