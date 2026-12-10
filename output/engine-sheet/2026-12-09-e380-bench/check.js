// engine.380 Task 6 readback, SANDBOX 1004 (READ-ONLY). node check.js <label> <cycle>
// Every life line of the fired Cycle that the work-lines rule reads (utilities/workLines.js at the candidate) is checked
// against its recipient on the post-fire bench ledger, age from the engine's own year (simYearFromCycle_):
//   work-life line (boss / coworker / shift / paycheck / an employer's accounts) -> workLineFits_
//   workplace line (expense report / sick day / "at work" ...)                    -> worksAtAll_
//   a youth's first-job line                                                       -> hasJobOfRecord_
// Bond lines are R3 (kept as is) and counted apart. A shared copy (contactPopId on the drawer's row, the partner's row
// carrying with:coworker) is reported apart: the partner did not draw it. Also: CareerState log rows' employer= field,
// [Adulthood] lines stamped this Cycle, Engine_Errors rows, kept-side exposure counts.
require('/root/GodWorld/lib/env');
const fs = require('fs');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const W = new Function(fs.readFileSync('/root/GodWorld-e380/utilities/workLines.js', 'utf8') +
  ';return { isWorkLifeLine_, isWorkplaceLine_, workLineFits_, worksAtAll_, hasJobOfRecord_, employerClassOf_ };')();
const [label, cyc] = [process.argv[2], Number(process.argv[3])];
if (!label || !cyc) throw new Error('usage: check.js <label> <cycle>');
const simYear = 2040 + (Math.ceil(cyc / 52) - 1);
(async () => {
  if (BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live');
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
  const api = google.sheets({ version: 'v4', auth });
  const meta = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data;
  if (meta.properties.title !== TITLE) throw new Error('title ' + meta.properties.title);
  const got = (await api.spreadsheets.values.batchGet({ spreadsheetId: BENCH, ranges: ['Simulation_Ledger', 'LifeHistory_Log', 'Engine_Errors'], valueRenderOption: 'UNFORMATTED_VALUE' })).data.valueRanges.map(v => v.values || []);
  const [L, G, EE] = got;
  const H = L[0].map(String), ix = n => H.indexOf(n);
  const who = {};
  L.slice(1).forEach(r => { const id = String(r[ix('POPID')] || '').trim(); if (!id) return; const by = Number(r[ix('BirthYear')]) || 0;
    who[id] = { emp: r[ix('EmployerBizId')], role: r[ix('RoleType')], st: r[ix('Status')], age: by > 1900 ? simYear - by : null, clock: String(r[ix('ClockMode')] || '').trim().toUpperCase() || 'ENGINE', life: String(r[ix('LifeHistory')] || '') }; });
  const h = G[0].map(String), j = n => h.indexOf(n);
  const rows = G.slice(1).filter(r => Number(r[j('Cycle')]) === cyc);
  const out = { label, cycle: cyc, simYear, logRows: rows.length, workLines: 0, kept: {}, violations: [], shared: [], bond: 0, careerState: { rows: 0, byEmployerKind: {}, sizeClass: 0 }, adulthood: [], engineErrors: 0, shiftByClock: {} };
  const stamps = {};
  rows.forEach(r => {
    const t = String(r[j('EventText')] || ''), tagFull = String(r[j('EventTag')] || ''), tag = tagFull.split('|')[0], pop = String(r[j('POPID')] || '').trim();
    stamps[r[j('Timestamp')]] = (stamps[r[j('Timestamp')]] || 0) + 1;
    if (tag === 'CareerState') { out.careerState.rows++; const m = t.match(/employer=([^|]*)/); const v = m ? m[1] : '(none)';
      const k = /^(small|large|public)$/.test(v) ? 'SIZE-CLASS' : /^(self-employed|off-ledger|none)$/.test(v) ? v : 'named'; out.careerState.byEmployerKind[k] = (out.careerState.byEmployerKind[k] || 0) + 1; if (k === 'SIZE-CLASS') out.careerState.sizeClass++; return; }
    const wl = W.isWorkLifeLine_(t), wp = W.isWorkplaceLine_(t);
    if (/finish the count|took a break/.test(t)) { const p0 = who[pop] || {}; const k = (/contactPopId:/.test(tagFull) ? 'drawer ' : 'partner ') + (p0.clock || '?') + '/' + W.employerClassOf_(p0.emp); out.shiftByClock[k] = (out.shiftByClock[k] || 0) + 1; }
    if (!wl && !wp) return;
    out.workLines++;
    const p = who[pop]; if (!p) { out.violations.push({ why: 'recipient not on the ledger', pop, tag, t: t.slice(0, 90) }); return; }
    const cls = W.employerClassOf_(p.emp) + (/^\s*$/.test(String(p.role || '')) ? '' : '+title') + (p.age != null && p.age < 18 ? '/minor' : '') + (String(p.st).toLowerCase() !== 'active' ? '/' + p.st : '');
    if (tag === 'Bond') { out.bond++; return; }
    const youth = /first paycheck|first shift/i.test(t) && p.age != null && p.age < 18;
    const ok = youth ? W.hasJobOfRecord_(p.emp) : wl ? W.workLineFits_(p.emp, p.role, p.st, p.age) : W.worksAtAll_(p.emp, p.role, p.st, p.age);
    if (ok) { out.kept[cls] = (out.kept[cls] || 0) + 1; return; }
    const rec = { pop, cls, tag, auth: (tagFull.match(/auth:[^|]+/) || [''])[0], t: t.slice(0, 100) };
    if (/with:coworker/.test(tagFull) && !/contactPopId:/.test(tagFull)) out.shared.push(rec); else out.violations.push(rec);
  });
  const stamp = Object.entries(stamps).sort((a, b) => b[1] - a[1])[0];
  if (stamp) Object.entries(who).forEach(([id, p]) => p.life.split('\n').forEach(l => { if (l.indexOf(stamp[0] + ' — [Adulthood]') === 0) out.adulthood.push(id + ' ' + W.employerClassOf_(p.emp) + ' :: ' + l.slice(0, 160)); }));
  const eh = (EE[0] || []).map(String), ec = eh.findIndex(x => /cycle/i.test(x));
  out.engineErrors = ec >= 0 ? EE.slice(1).filter(r => Number(r[ec]) === cyc).length : 'no cycle column (' + (EE.length - 1) + ' rows)';
  fs.mkdirSync(__dirname + '/reads', { recursive: true });
  fs.writeFileSync(__dirname + '/reads/' + label + '-c' + cyc + '.json', JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ label, cycle: cyc, simYear, logRows: out.logRows, workLines: out.workLines, kept: out.kept, violations: out.violations.length, shared: out.shared.length, bond: out.bond, careerState: out.careerState, adulthood: out.adulthood.length, engineErrors: out.engineErrors, shiftByClock: out.shiftByClock }));
  out.violations.slice(0, 15).forEach(v => console.log('VIOLATION', JSON.stringify(v)));
  out.adulthood.slice(0, 6).forEach(a => console.log('ADULTHOOD', a));
})().catch(e => { console.error(e.stack); process.exit(1); });
