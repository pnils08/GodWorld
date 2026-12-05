// engine.377: from each dumped page, keep only the sentences where the citizen states who they are
// (spouse, children, parents, origin, employer/job, age) — plus the same kind of lines in the row's own LifeHistory.
const fs = require('fs'), path = require('path');
const DIR = __dirname;
const RX = {
  spouse: /\b(my|our) (wife|husband|spouse|partner|fianc[eé]e?|ex-?wife|ex-?husband)\b|\bmarried\b|\bwidow(er)?\b|\bdivorc/i,
  children: /\b(my|our) (kids?|children|child|son|daughter|sons|daughters|baby|boy|girl|grandkids?|grandchildren|grandson|granddaughter)\b|\bthe kids\b|\bone of the kids\b|\bmy youngest\b|\bmy oldest\b/i,
  parents: /\b(my|our) (mom|mother|dad|father|parents|ma|pop|abuela|abuelo|grandma|grandmother|grandpa|grandfather)\b/i,
  origin: /\b(grew up|raised in|born in|i'?m from|came (here )?from|moved (here )?from|back home in|my hometown|native of|i was born)\b/i,
  work: /\b(i work|i've worked|i'?ve been working|my job|my shift|my boss|at work|my (store|shop|clinic|office|crew|restaurant|kitchen|church|congregation|students|patients|clients)|i run (the|a|my)|i own (the|a|my)|years (as|at|in) )/i,
  age: /\b(\d{2}|thirty|forty|fifty|sixty|seventy|twenty)[- ]?(years?[- ]old|year-old)\b|\bat my age\b|\bi'?m (\d{2})\b|\bturned (\d{2})\b|\bretire(d|ment)?\b/i,
};
const sentences = (t) => String(t || '').replace(/\s+/g, ' ').split(/(?<=[.!?"”])\s+(?=[A-Z“"])/);
const files = fs.readdirSync(DIR).filter((f) => /^POP-\d{5}\.json$/.test(f));
const out = []; let withClaims = 0; const kindCount = {};
for (const f of files) {
  const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  const hits = [];
  for (const doc of d.page) for (const s of sentences(doc.content)) for (const [k, rx] of Object.entries(RX)) if (rx.test(s)) { hits.push({ src: 'page', when: String(doc.createdAt || '').slice(0, 10), kind: k, text: s.slice(0, 400) }); kindCount[k] = (kindCount[k] || 0) + 1; }
  for (const l of String(d.row.LifeHistory || '').split('\n')) for (const [k, rx] of Object.entries(RX)) if (k !== 'work' && rx.test(l)) hits.push({ src: 'lifeHistory', kind: k, text: l.slice(0, 300) });
  if (hits.some((h) => h.src === 'page')) withClaims++;
  const row = Object.assign({}, d.row); delete row.LifeHistory;
  out.push({ popid: d.popid, name: d.name, tier: d.tier, status: d.status, pageDocs: d.page.length, readError: d.readError, row, hits });
}
out.sort((a, b) => (Number(a.tier) || 9) - (Number(b.tier) || 9) || a.popid.localeCompare(b.popid));
fs.writeFileSync(path.join(DIR, '_claims.json'), JSON.stringify(out, null, 1));
console.log('citizens', out.length, '| with an identity statement on the page', withClaims, '| page statements by kind', JSON.stringify(kindCount), '| total hits incl. life history', out.reduce((n, c) => n + c.hits.length, 0));
