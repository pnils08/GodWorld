// engine.380 Task 4 after-prediction: each C119 life line the work-lines rule reads (boss/coworker/shift/paycheck, or a
// workplace line), checked against its recipient by the e380 rule (utilities/workLines.js). Code-drawn writers only are
// changed by Task 4; content-ledger rows change at Task 5 (their conditions). Read-only.
require('/root/GodWorld/lib/env');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
const fs = require('fs');
const W = new Function(fs.readFileSync('/root/GodWorld-e380/utilities/workLines.js', 'utf8') + ';return { isWorkLifeLine_, isWorkplaceLine_, workLineFits_, worksAtAll_, hasJobOfRecord_, employerClassOf_ };')();
const CYC = String(process.argv[2] || '119');
(async () => {
  const L = await getSheetData('Simulation_Ledger'); const H = L[0].map(String), ix = n => H.indexOf(n);
  const who = {}; L.slice(1).forEach(r => { const id = String(r[ix('POPID')] || '').trim(); if (!id) return; const by = Number(r[ix('BirthYear')]) || 0;
    who[id] = { emp: r[ix('EmployerBizId')], role: r[ix('RoleType')], st: r[ix('Status')], age: by > 1900 ? 2041 - by : null, clock: String(r[ix('ClockMode')] || '').toUpperCase() }; });
  const G = await getSheetData('LifeHistory_Log'); const h = G[0].map(String), j = n => h.indexOf(n);
  const out = {}, ex = {};
  G.slice(1).filter(r => String(r[j('Cycle')]) === CYC).forEach(r => {
    const t = String(r[j('EventText')] || ''), tag = String(r[j('EventTag')] || '').split('|')[0];
    const wl = W.isWorkLifeLine_(t.replace(/Yard Shift Noodles|Early Shift Childcare/g, '')), wp = W.isWorkplaceLine_(t);
    if (!wl && !wp) return;
    const p = who[String(r[j('POPID')] || '').trim()]; if (!p) return;
    const youth = /^Youth|first paycheck|first shift/i.test(tag + ' ' + t) && p.age != null && p.age < 18;
    const ok = tag === 'Bond' ? true /* R3 keep as is: the bond engine is not gated */ : youth ? W.hasJobOfRecord_(p.emp) : wl ? W.workLineFits_(p.emp, p.role, p.st, p.age) : W.worksAtAll_(p.emp, p.role, p.st, p.age);
    const k = (ok ? 'keeps' : 'LOSES') + ' :: ' + tag + ' :: ' + W.employerClassOf_(p.emp) + (/retired/i.test(p.st) ? '/Retired' : '') + (p.age != null && p.age < 18 ? '/minor' : '');
    out[k] = (out[k] || 0) + 1; if (!ok) ex[k] = ex[k] || t.slice(0, 90);
  });
  Object.entries(out).sort().forEach(([k, v]) => console.log(String(v).padStart(4), k, ex[k] ? ' — "' + ex[k] + '"' : ''));
})().catch(e => { console.error(e.stack); process.exit(1); });
