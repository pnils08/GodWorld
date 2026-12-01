'use strict';
// civic.51 bench read: the motions run against the control run, fire by fire. Same code, same synced start, same fires.
//   node output/engine-sheet/2026-11-30-c51m/compare.js
const fs = require('fs'), path = require('path');
const D = __dirname;
const load = l => { const f = path.join(D, 'snap-' + l + '.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
const TARGET = { Rockridge: 'INIT-901 event, passed 5-4', Glenview: 'INIT-902 park, failed 4-5', Dimond: 'INIT-903 shopping, not held (4 ballots)', Laurel: 'INIT-904 school, passed 9-0' };
const F = ['Sentiment', 'RetailVitality', 'NightlifeProfile', 'EventAttractiveness'], G = ['SchoolQualityIndex'];
const r3 = n => (n > 0 ? '+' : '') + (+n.toFixed(3));
for (let i = 0; i <= 4; i++) {
  const l = i === 0 ? 'before' : String(i);
  const m = load('motions-' + l), c = load('control-' + l);
  if (!m || !c) { console.log('fire ' + l + ': snapshot missing (' + (m ? '' : 'motions ') + (c ? '' : 'control') + ')'); continue; }
  console.log('\n== ' + (i === 0 ? 'start' : 'after fire ' + i) + ' — motions C' + m.mapCycle + ', control C' + c.mapCycle + ' | Engine_Errors ' + m.engineErrors + ' / ' + c.engineErrors);
  const hoods = Object.keys(m.hoods);
  const diffs = {};
  for (const h of hoods) { diffs[h] = {}; for (const k of F) diffs[h][k] = Number(m.hoods[h][k]) - Number((c.hoods[h] || {})[k]); for (const k of G) diffs[h][k] = Number((m.demo[h] || {})[k]) - Number((c.demo[h] || {})[k]); }
  for (const h of Object.keys(TARGET)) console.log('  ' + h + ' (' + TARGET[h] + '): ' + F.concat(G).map(k => k + ' ' + (k === 'SchoolQualityIndex' ? (m.demo[h] || {})[k] : m.hoods[h][k]) + ' vs ' + (k === 'SchoolQualityIndex' ? (c.demo[h] || {})[k] : (c.hoods[h] || {})[k]) + ' (' + r3(diffs[h][k]) + ')').join(' | '));
  const others = hoods.filter(h => !TARGET[h]);
  console.log('  the other ' + others.length + ' hoods, largest |motions − control|: ' + F.concat(G).map(k => k + ' ' + Math.max(...others.map(h => Math.abs(diffs[h][k] || 0))).toFixed(3)).join(' | '));
  const moved = others.filter(h => F.concat(G).some(k => Math.abs(diffs[h][k] || 0) > 1e-9));
  console.log('  other hoods that differ at all: ' + (moved.length ? moved.join(', ') : 'none'));
  const mt = m.tracker.filter(r => /^INIT-90\d$/.test(r.InitiativeID));
  mt.forEach(r => console.log('  ' + r.InitiativeID + ' ' + r.Status + ' VoteCycle ' + r.VoteCycle + ' paid ' + (r.BudgetRemaining || '-') + '/' + (r.BudgetTotal || '-')));
  // field by field over the control row's own columns (the motions tab has two more); LastUpdated is wall-clock
  const old = id => { const a = m.tracker.find(r => r.InitiativeID === id) || {}, b = c.tracker.find(r => r.InitiativeID === id) || {}; return Object.keys(b).every(k => k === 'LastUpdated' || String(a[k]) === String(b[k])); };
  const oldIds = c.tracker.map(r => r.InitiativeID);
  const changedOld = oldIds.filter(id => !old(id));
  console.log('  the ' + oldIds.length + ' old rows, motions vs control: ' + (changedOld.length ? 'DIFFER ' + changedOld.join(', ') : 'identical'));
  const bal = s => { const t = s.treasury[s.treasury.length - 1]; return t ? Number(t.BalanceAfter) : NaN; };
  console.log('  treasury balance ' + bal(m) + ' vs ' + bal(c) + ' (' + r3(bal(m) - bal(c)) + ') | approvals differ: ' + (JSON.stringify(m.offices) === JSON.stringify(c.offices) ? 'no' : 'yes'));
  (m.log || []).filter(x => /motion|civic\.51/.test(x)).forEach(x => console.log('  log: ' + x.slice(0, 200)));
}
