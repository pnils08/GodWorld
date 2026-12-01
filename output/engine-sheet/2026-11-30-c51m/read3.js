// civic.51 motions bench, second candidate (M13 molds, clinic, M14 lapse): seed five motion rows on the BENCH tracker, snapshot after each fire
// with the whole run log beside it. Bench only. read.js is the first candidate's.
//   node read.js seed            add Ballots + Mold headers if absent, append INIT-901..904 dated for the next fire
//   node read.js snap <label>    write snap-<label>.json and print the motion rows + the lines the run record carries
require('/root/GodWorld/lib/env');
const fs = require('fs'), path = require('path');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
process.env.GODWORLD_SHEET_ID = BENCH; // the bench, never live; set after lib/env (DEPLOY.md trap 2b)
const sheets = require('/root/GodWorld/lib/sheets');
const { recordsFromRows, pickRecord, renderRecord } = require('/root/GodWorld/scripts/fetchExecutionLog.js');
const s = v => String(v == null ? '' : v).trim();
const MODE = process.argv[2];
const B = (y, n, x) => { const o = {}; let k = 1; for (let i = 0; i < y; i++) o['COUNCIL-D' + k++] = 'YES'; for (let i = 0; i < n; i++) o['COUNCIL-D' + k++] = 'NO'; for (let i = 0; i < (x || 0); i++) o['COUNCIL-D' + k++] = 'NO-CALL'; return JSON.stringify(o); };
(async () => {
  if (process.env.GODWORLD_SHEET_ID !== BENCH) throw new Error('aim is not the bench');
  const title = (await sheets.getSheetData('World_Config')).find(r => r[0] === 'cycleCount'); if (!title) throw new Error('no cycleCount on the target');
  const cyc = Number(((await sheets.getSheetData('World_Config')).find(r => r[0] === 'cycleCount') || [])[1]);
  if (MODE === 'arm') {
    // M11 on the bench at full weight from the next fire: the two rows are written before the fire, so the self-arm leaves them
    const cfg = await sheets.getSheetData('World_Config');
    if (cfg.some(r => /^hoodOwnRamp/.test(s(r[0])))) throw new Error('hoodOwn rows already on the bench World_Config — sync first');
    await sheets.appendRows('World_Config', [['hoodOwnRampStartCycle', cyc + 1, 'BENCH: M11 on from the next fire'], ['hoodOwnRampCycles', 1, 'BENCH: at once']]);
    const back = (await sheets.getSheetData('World_Config')).filter(r => /^hoodOwnRamp/.test(s(r[0]))).map(r => s(r[0]) + '=' + s(r[1]));
    console.log('armed: ' + back.join(', ')); if (back.length !== 2) process.exit(2);
    return;
  }
  if (MODE === 'seed' || MODE === 'seed11') {
    let raw = await sheets.getRawSheetData('Initiative_Tracker'); let head = raw[0].map(s);
    if (head.indexOf('InitiativeID') !== 0) throw new Error('tracker header not as expected');
    const need = ['Ballots', 'Mold'].filter(h => head.indexOf(h) < 0);
    if (need.length) { await sheets.resizeSheet('Initiative_Tracker', head.length + need.length, null); await sheets.appendColumns('Initiative_Tracker', 1, head.length, need); raw = await sheets.getRawSheetData('Initiative_Tracker'); head = raw[0].map(s); }
    if (raw.some(r => /^INIT-90[1-5]$/.test(s(r[0])))) throw new Error('bench motion rows already there — sync first');
    const F = cyc + 1;
    const mk = (id, name, mold, hood, office, ballots, proposed) => { const o = {}; head.forEach(h => { o[h] = ''; });
      Object.assign(o, { InitiativeID: id, Name: name, Type: 'motion', Status: 'pending-vote', VoteCycle: F, AffectedNeighborhoods: hood,
        Notes: 'BENCH motion (civic.51 M9).', ProposingOffice: office, ProposedCycle: proposed || cyc, Mold: mold, Ballots: ballots });
      return head.map(h => o[h]); };
    const rows = [
      mk('INIT-901', 'Rockridge Night Market', 'event', 'Rockridge', 'COUNCIL-D1', B(5, 4)),
      mk('INIT-902', 'Glenview Pocket Park', 'park', 'Glenview', 'COUNCIL-D4', B(4, 5)),
      MODE === 'seed11' ? mk('INIT-903', 'Dimond Shopping Arcade', 'shopping', 'Dimond', 'COUNCIL-D4', B(6, 3))   // M11 run: the shopping motion passes, so its retail has a row to reach
        : mk('INIT-903', 'Dimond Shopping Arcade', 'shopping', 'Dimond', 'COUNCIL-D4', B(3, 1, 5), cyc - 4),   // short of ballots, proposed four Cycles back: off the floor at the third fire (limit 6)
      mk('INIT-904', 'Laurel School Wing', 'school', 'Laurel', 'COUNCIL-D4', B(9, 0)),
      mk('INIT-905', 'Fruitvale Clinic', 'clinic', 'Fruitvale', 'COUNCIL-D5', B(7, 2)),
    ];
    await sheets.appendRows('Initiative_Tracker', rows);
    const back = (await sheets.getSheetAsObjects('Initiative_Tracker')).filter(r => /^INIT-90[1-5]$/.test(s(r.InitiativeID)));
    console.log('seeded ' + back.length + ' motion rows dated C' + F + ': ' + back.map(r => r.InitiativeID + ' ' + r.Mold + ' ' + r.AffectedNeighborhoods + ' VoteCycle ' + r.VoteCycle).join('; '));
    if (back.length !== 5) process.exit(2);
    return;
  }
  if (MODE === 'snap') {
    const label = s(process.argv[3]) || ('c' + cyc);
    const tracker = (await sheets.getSheetAsObjects('Initiative_Tracker')).filter(r => s(r.InitiativeID) || s(r.Name));
    const nm = await sheets.getSheetAsObjects('Neighborhood_Map');
    const maxC = Math.max(...nm.map(r => Number(r.Cycle) || 0));
    const hoods = {}; nm.filter(r => Number(r.Cycle) === maxC).forEach(r => { hoods[s(r.Neighborhood)] = { Sentiment: Number(r.Sentiment), RetailVitality: Number(r.RetailVitality), NightlifeProfile: Number(r.NightlifeProfile), EventAttractiveness: Number(r.EventAttractiveness) }; });
    const demo = {}; (await sheets.getSheetAsObjects('Neighborhood_Demographics')).forEach(r => { demo[s(r.Neighborhood)] = { SchoolQualityIndex: Number(r.SchoolQualityIndex), TeacherQuality: Number(r.TeacherQuality), Funding: Number(r.Funding), Sick: Number(r.Sick) }; });
    const tr = (await sheets.getSheetAsObjects('City_Treasury')); const treasury = tr.filter(r => Number(r.Cycle) === cyc);
    const ee = (await sheets.getRawSheetData('Engine_Errors')).length - 1;
    const offices = (await sheets.getSheetAsObjects('Civic_Office_Ledger')).filter(r => /^COUNCIL-D|^MAYOR/.test(s(r.OfficeId))).map(r => s(r.OfficeId) + ' ' + s(r.Approval));
    let lines = [];
    try { const rec = pickRecord(recordsFromRows(((await sheets.getSheetData('Engine_Run_Log')) || []).slice(1)), cyc); if (rec) lines = renderRecord(rec).split('\n'); } catch (x) { console.log('run record unread: ' + x.message); }
    const pick = lines.filter(l => /motion|civic\.51|INIT-90|applyNeighborhoodEffectsFold|Cycle completed|APPROPRIATION|silence|health relief|initiative lift/i.test(l)).map(l => l.replace(/^.*?INFO:\s*/, '').slice(0, 260));
    const config = (await sheets.getSheetData('World_Config')).filter(r => /^civicMo(ld|tion)/.test(s(r[0]))).map(r => s(r[0]) + ' = ' + s(r[1]));
    // the whole run log, timestamps off, so two runs can be laid side by side to the first line that differs
    if (lines.length) fs.writeFileSync(path.join(__dirname, 'log-' + label + '.txt'), lines.map(l => l.replace(/^.*?INFO:\s*/, '')).join('\n') + '\n');
    const out = { label, cycle: cyc, mapCycle: maxC, tracker, hoods, demo, treasury, engineErrors: ee, offices, config, log: pick };
    fs.writeFileSync(path.join(__dirname, 'snap-' + label + '.json'), JSON.stringify(out, null, 1));
    console.log('C' + cyc + ' map C' + maxC + ' | Engine_Errors ' + ee + ' | treasury rows this cycle ' + treasury.length + ', balance ' + (tr.length ? tr[tr.length - 1].BalanceAfter : '?'));
    tracker.filter(r => /^INIT-90/.test(s(r.InitiativeID))).forEach(r => console.log('  ' + r.InitiativeID + ' ' + r.Status + ' VoteCycle ' + r.VoteCycle + ' Outcome ' + (r.Outcome || '-') + ' paid ' + (r.BudgetRemaining || '-') + '/' + (r.BudgetTotal || '-') + ' | ' + s(r.Notes).split('\n').pop().slice(0, 110)));
    ['Rockridge', 'Glenview', 'Dimond', 'Laurel', 'Fruitvale'].forEach(h => console.log('  ' + h + ' ' + JSON.stringify(hoods[h]) + ' school ' + JSON.stringify(demo[h])));
    pick.filter(l => !/silence/i.test(l)).slice(0, 14).forEach(l => console.log('  log: ' + l));
    console.log('  silence lines: ' + pick.filter(l => /silence/i.test(l)).length + ' (naming INIT-90x / a bench motion: ' + pick.filter(l => /silence/i.test(l) && /Night Market|Pocket Park|Shopping Arcade|School Wing|Fruitvale Clinic/.test(l)).length + ')');
    return;
  }
  throw new Error('mode');
})().catch(e => { console.error('FAIL ' + e.message); process.exit(2); });
