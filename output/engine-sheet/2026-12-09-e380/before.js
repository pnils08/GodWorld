// engine.380 Task 4 before-table: C119 life lines with work words, by recipient employer class and by writer tag. Read-only.
require('/root/GodWorld/lib/env');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
const CYC = String(process.argv[2] || '119');
const WORK = /\b(boss|supervisor|manager|coworkers?|co-workers?|colleagues?|(late|first|early|night|double|morning|the|a|after a|extra) shift|shifts|paycheck|payday|at work|the office|office supplies|expense report|reimbursement|clocked (in|out)|on the clock|the crew|break room|overtime|finish the count|took a break|out back|workplace|the job)\b/i;
const cls = b => { b = String(b || '').trim().toUpperCase(); if (!b) return 'none'; if (/^BIZ-/.test(b)) return 'biz'; if (b === 'SELF_EMPLOYED') return 'self'; if (b === 'UNTRACKED') return 'untracked'; return 'other:' + b; };
(async () => {
  const L = await getSheetData('Simulation_Ledger'); const H = L[0].map(String), ix = n => H.indexOf(n);
  const who = {};
  L.slice(1).forEach(r => { const id = String(r[ix('POPID')] || '').trim(); if (!id) return;
    const by = Number(r[ix('BirthYear')]) || 0; const role = String(r[ix('RoleType')] || '').trim();
    let c = cls(r[ix('EmployerBizId')]); if (c === 'none' && role) c = 'none+title';
    const clock = String(r[ix('ClockMode')] || '').toUpperCase();
    who[id] = { c, st: String(r[ix('Status')] || ''), clock, age: by ? 2041 - by : null, role }; });
  const G = await getSheetData('LifeHistory_Log'); const h = G[0].map(String), j = n => h.indexOf(n);
  const rows = G.slice(1).filter(r => String(r[j('Cycle')]) === CYC);
  const byCls = {}, byTag = {}, samples = {};
  let n = 0;
  rows.forEach(r => { const t = String(r[j('EventText')] || ''); if (!WORK.test(t.replace(/Yard Shift Noodles/g, ''))) return; n++;
    const p = who[String(r[j('POPID')] || '').trim()] || { c: 'off-ledger', st: '', clock: '', age: null };
    let k = p.c; if (p.st && !/^active$/i.test(p.st)) k += '/' + p.st; if (p.clock === 'GAME') k += '/GAME'; if (p.age != null && p.age < 18) k += '/minor';
    const tag = String(r[j('EventTag')] || '').split('|')[0];
    const w = (t.match(WORK) || [''])[0].toLowerCase();
    byCls[k] = (byCls[k] || 0) + 1;
    const tk = tag + ' :: ' + w; byTag[tk] = byTag[tk] || {}; byTag[tk][k] = (byTag[tk][k] || 0) + 1;
    (samples[tk] = samples[tk] || []).length < 2 && samples[tk].push(t.slice(0, 110));
  });
  console.log('C' + CYC + ' log rows', rows.length, '— with work words', n);
  console.log('\nBY RECIPIENT CLASS'); Object.entries(byCls).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(String(v).padStart(5), k));
  console.log('\nBY WRITER TAG :: WORD (recipient classes)');
  Object.entries(byTag).sort((a, b) => Object.values(b[1]).reduce((x, y) => x + y) - Object.values(a[1]).reduce((x, y) => x + y))
    .forEach(([k, v]) => console.log(String(Object.values(v).reduce((x, y) => x + y)).padStart(5), k, JSON.stringify(v), '\n        e.g.', samples[k].join(' || ')));
  const pop = {}; Object.values(who).forEach(p => { if (/^active$/i.test(p.st) && p.clock === 'ENGINE') pop[p.c] = (pop[p.c] || 0) + 1; });
  console.log('\nACTIVE ENGINE-CLOCK BY CLASS', JSON.stringify(pop));
  const teens = Object.values(who).filter(p => p.age != null && p.age >= 13 && p.age < 18);
  console.log('teens 13-17:', teens.length, 'with BIZ employer:', teens.filter(p => p.c === 'biz').length, 'classes', JSON.stringify(teens.reduce((a, p) => (a[p.c] = (a[p.c] || 0) + 1, a), {})));
})().catch(e => { console.error(e.stack); process.exit(1); });
