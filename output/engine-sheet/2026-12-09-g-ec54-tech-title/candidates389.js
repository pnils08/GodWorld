// engine.389 — read-only, from trace.json (C119 live): every ledger title the people-title table (ROLE_SECTOR_HINTS_)
// places, where the citizen's own first SkillTag names a different field. Sports titles (field null) left out.
// Writes candidates389.json and prints the Tech & Innovation group in full (the rule engine.389 opened on).
const fs = require('fs');
const t = require('./trace.json');
const rows = t.ledger.filter(r => /^hint/.test(r.step) && r.cat);
const mis = rows.filter(r => { const tag = String(r.tags || '').split('|')[0].trim(); return tag && tag !== r.cat; })
  .map(r => ({ pop: r.pop, name: r.name, title: r.title, hit: r.hit, field: r.cat, tag: String(r.tags).split('|')[0].trim(), emp: r.emp, status: r.status, tier: r.tier, income: r.income }));
fs.writeFileSync(__dirname + '/candidates389.json', JSON.stringify(mis, null, 1));
const byField = {}; mis.forEach(m => { byField[m.field] = (byField[m.field] || 0) + 1; });
console.log('people-table placements', rows.length, '| own tag disagrees', mis.length, JSON.stringify(byField));
mis.filter(m => m.field === 'Tech & Innovation').forEach(m => console.log(['', m.pop, m.title, m.hit, m.tag, m.emp, m.status, m.income, ''].join(' | ')));
