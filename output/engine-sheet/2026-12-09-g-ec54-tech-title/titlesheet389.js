// engine.389 Task 1 — the title sheet for the builder. Read-only; writes titlesheet389.json here, touches no sheet.
// Live state: snap389/ (taken by snap389.js, C119, 2026-12-09 01:03 CST). Engine: the four pay files from the working
// tree in one vm context (harness.js; runCareerEngine.js loaded — a partial load misprices).
//
// Every title the people-title table (ROLE_SECTOR_HINTS_) places, on the ledger (RoleType, or EconomicProfileKey when
// blank — the D4 reader's order), Generic_Citizens occupations, and the settlement roles. Two screens:
//   tag      — the row's first SkillTag names a different field (aliases resolved: Trades → Construction, …), or the
//              tag is a catalog class with its own band (2041-Specific / Trades / The Vulnerable)
//   employer — the employer's Business_Ledger Sector reads a different field (sectorCategory_(sector, true))
// For each suggested field: the price under it (an exact-title rule put first in the table — Task 3's shape) and what
// the next fire's floors (D3 applyTrackedEmployerFloor_, D4 applyUntrackedJobReference_) would write, against the same
// floors run with the table as it stands.
const fs = require('fs'), path = require('path');
const SNAP = path.join(__dirname, 'snap389');
const loadT = t => JSON.parse(fs.readFileSync(path.join(SNAP, t + '.json')));
const vm = require('vm');
function engine() {
  const econ = loadT('Economic_Parameters');
  const sb = { Logger: { log() {} }, console, openSimSpreadsheet_: () => ({ getSheetByName: n => n === 'Economic_Parameters' ? { getDataRange: () => ({ getValues: () => econ }) } : null }) };
  vm.createContext(sb);
  for (const f of ['utilities/citizenDerivation.js', 'phase05-citizens/runCareerEngine.js', 'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/generationalWealthEngine.js'])
    vm.runInContext(fs.readFileSync(path.join('/root/GodWorld', f), 'utf8'), sb, { filename: f });
  return sb;
}
const sb = engine();
const RECS = require('./recs389.js');
const H0 = sb.ROLE_SECTOR_HINTS_.slice();
const L = loadT('Simulation_Ledger'), H = L[0], ix = n => H.indexOf(n);
const B = loadT('Business_Ledger'), G = loadT('Generic_Citizens');
const pay = sb.jobPayTable_();
const SPORTS_SEC = /sports|stadium|franchise|athletic/i;
const biz = {}; B.slice(1).forEach(r => { biz[r[0]] = { name: r[1], sector: String(r[2] || ''), field: SPORTS_SEC.test(r[2]) ? null : sb.sectorCategory_(String(r[2] || ''), true) }; });

// Which people-table rule places a title, and the word it matched; null when the catalog or nothing places it.
function tableHit(title) {
  if (!title || pay.byRole[title.toLowerCase()]) return null;
  for (let i = 0; i < H0.length; i++) { const m = title.match(H0[i][0]); if (m) return { rule: i, word: m[0], field: H0[i][1] }; }
  return null;
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function withTitleField(title, field, fn) { // Task 3's shape: an exact-title rule ahead of every other
  sb.ROLE_SECTOR_HINTS_.unshift([new RegExp('^' + esc(title) + '$', 'i'), field]);
  try { return fn(); } finally { sb.ROLE_SECTOR_HINTS_.shift(); }
}
const ctxFor = rows => ({ ledger: { headers: H, rows }, ss: { getSheetByName: n => n === 'Business_Ledger' ? { getDataRange: () => ({ getValues: () => B }) } : null } });
function nextFire(rows) { const copy = rows.map(r => r.slice()); sb.applyTrackedEmployerFloor_(ctxFor(copy)); sb.applyUntrackedJobReference_(ctxFor(copy)); return copy.map(r => Number(r[ix('Income')]) || 0); }
const firstTag = tags => String(tags || '').split('|')[0].trim();

// ── ledger rows the table places ──
const titles = {};
L.slice(1).forEach(r => {
  const role = String(r[ix('RoleType')] || '').trim();
  const title = role || String(r[ix('EconomicProfileKey')] || '').trim();
  const hit = tableHit(title);
  if (!hit || !hit.field) return; // sports rule (null) is Paulson's, not priced here
  const T = titles[title] = titles[title] || { title, word: hit.word, rule: hit.rule, fieldNow: hit.field, rows: [], src: 'ledger' };
  T.rows.push(r);
});
const sheet = [];
for (const T of Object.values(titles)) {
  const sugg = {}; // field → reasons
  const people = T.rows.map(r => {
    const tags = String(r[ix('SkillTags')] || ''), tag = firstTag(tags), tagField = sb.skillTagField_(tag);
    const emp = String(r[ix('EmployerBizId')] || '').trim(), b = biz[emp];
    const p = { pop: r[ix('POPID')], name: r[ix('First')] + ' ' + r[ix('Last')], status: String(r[ix('Status')] || ''), tier: String(r[ix('Tier')] || ''),
      clock: String(r[ix('ClockMode')] || ''), stage: String(r[ix('CareerStage')] || ''), income: Number(r[ix('Income')]) || 0, tags, emp, empName: b ? b.name : '', empSector: b ? b.sector : '', empField: b ? b.field : null };
    // a catalog class with its own band (2041-Specific, Trades, The Vulnerable) is suggested as itself
    if (tag && pay.byCat[tag] && tag !== T.fieldNow) (sugg[tag] = sugg[tag] || []).push('tag ' + p.pop);
    else if (tagField && tagField !== T.fieldNow) (sugg[tagField] = sugg[tagField] || []).push('tag ' + p.pop);
    if (p.empField && p.empField !== T.fieldNow) (sugg[p.empField] = sugg[p.empField] || []).push('employer ' + p.pop);
    return p;
  });
  if (!Object.keys(sugg).length) continue;
  const rec = RECS[T.title]; // engine-sheet's suggestion priced too, when the screens did not name it
  if (rec && rec[1] && rec[1] !== T.fieldNow && !sugg[rec[1]]) sugg[rec[1]] = ['suggested'];
  const working = (p) => !/retired|deceased|inactive/i.test(p.status);
  const base = nextFire(T.rows);
  const priceNow = T.rows.map((r, k) => working(people[k]) ? sb.jobReferencePay_(T.title, r[ix('SkillTags')], r[ix('CareerStage')], r[ix('POPID')], sb.payProfileFromRow_(H, r, null)) : null);
  const options = Object.entries(sugg).map(([field, why]) => withTitleField(T.title, field, () => {
    const after = nextFire(T.rows);
    return { field, why, people: T.rows.map((r, k) => ({ pop: people[k].pop,
      price: working(people[k]) ? sb.jobReferencePay_(T.title, r[ix('SkillTags')], r[ix('CareerStage')], r[ix('POPID')], sb.payProfileFromRow_(H, r, null)) : null,
      nextFireNow: base[k], nextFireUnder: after[k], moves: after[k] !== base[k] })) };
  }));
  sheet.push({ title: T.title, word: T.word, rule: T.rule, fieldNow: T.fieldNow, people: people.map((p, k) => ({ ...p, priceNow: priceNow[k], nextFireNow: base[k] })), options });
}

// ── Generic_Citizens occupations the table places (no tags, no employer field on most) ──
const gi = n => G[0].indexOf(n);
const generic = {};
G.slice(1).forEach(r => { const occ = String(r[gi('Occupation')] || '').trim(); const hit = tableHit(occ); if (hit && hit.field) { const g = generic[occ] = generic[occ] || { occ, word: hit.word, field: hit.field, n: 0, emps: {} }; g.n++; const e = String(r[gi('EmployerBizId')] || '').trim(); if (biz[e]) g.emps[biz[e].field || 'none'] = (g.emps[biz[e].field || 'none'] || 0) + 1; } });

// ── settlement roles: listed under field X; does the table place them in X? ──
const settle = [];
for (const [field, o] of Object.entries(sb.SETTLE_ROLES_BY_FIELD)) for (const [band, t] of Object.entries(o)) {
  const hit = tableHit(t), placed = sb.roleFieldOf_(t);
  if (placed !== field) settle.push({ listedUnder: field, band, title: t, placedBy: hit ? 'people table "' + hit.word + '"' : (pay.byRole[t.toLowerCase()] ? 'catalog' : 'business list / none'), placed,
    priceNow: sb.jobReferencePay_(t, '', 'entry-level', t), priceUnderListed: withTitleField(t, field, () => sb.jobReferencePay_(t, '', 'entry-level', t)) });
}

// ── the bands, for reading the sheet ──
const bands = {}; for (const [k, v] of Object.entries(pay.byCat)) bands[k] = { min: v.min, med: v.med, max: v.max };

// ── raw-count sanity: all table placements ──
const allPlaced = Object.keys(titles).length, rowsPlaced = Object.values(titles).reduce((a, t) => a + t.rows.length, 0);
const out = { taken: 'C119 live, snap389 2026-12-09 01:03 CST', tablePlacedTitles: allPlaced, tablePlacedRows: rowsPlaced, candidates: sheet.length, bands, sheet, generic: Object.values(generic), settle };
fs.writeFileSync(path.join(__dirname, 'titlesheet389.json'), JSON.stringify(out, null, 1));
const moves = sheet.flatMap(s => s.options.flatMap(o => o.people.filter(p => p.moves).map(p => ({ title: s.title, field: o.field, ...p }))));
console.log('table places', allPlaced, 'titles on', rowsPlaced, 'ledger rows | candidate titles', sheet.length, '| candidate rows', sheet.reduce((a, s) => a + s.people.length, 0));
console.log('by field now', JSON.stringify(sheet.reduce((a, s) => (a[s.fieldNow] = (a[s.fieldNow] || 0) + 1, a), {})));
console.log('live pay moves at next fire under some suggestion:', moves.length); moves.forEach(m => console.log('  ', m.title, '→', m.field, m.pop, m.nextFireNow, '→', m.nextFireUnder));
console.log('generic', JSON.stringify(out.generic)); console.log('settle', JSON.stringify(settle, null, 0));
console.log('bands', JSON.stringify(bands));
