// read5 = read3 for the third round (M16 approval follows the floor, M18 housing / business channels): modes arm16, mold18, seed18; the snap also
// carries HousingPressure, each business's Growth_Rate, the seats' holders and last Cycle's working days.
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
  if (MODE === 'arm16') {
    // M16 on the bench at the Opus report's sizes: all ten rows written before the fire, so the self-arm leaves them
    const cfg = await sheets.getSheetData('World_Config');
    if (cfg.some(r => /^approval(Motion|NoBallot|NoShow|Idle|AbsenceCap)/.test(s(r[0])))) throw new Error('M16 rows already on the bench World_Config — sync first');
    const rows = [['approvalMotionPassed', 2], ['approvalMotionFailed', 1], ['approvalMotionLanding', 1], ['approvalMotionLandingFloor', 0.5], ['approvalNoBallot', 2],
      ['approvalIdle', 1], ['approvalIdleCycles', 4], ['approvalIdleFromCycle', cyc - 3], ['approvalNoShow', 2], ['approvalAbsenceCap', 4]].map(r => [r[0], r[1], 'BENCH: M16 on']);
    await sheets.appendRows('World_Config', rows);
    const back = (await sheets.getSheetData('World_Config')).filter(r => /^approval(Motion|NoBallot|NoShow|Idle|AbsenceCap)/.test(s(r[0]))).map(r => s(r[0]) + '=' + s(r[1]));
    console.log('armed16: ' + back.join(', ')); if (back.length !== 10) process.exit(2);
    return;
  }
  if (MODE === 'mold18') {
    // M18 on the bench: the two mold rows written with their new channel before the fire (the self-arm adds only missing keys)
    const cfg = await sheets.getSheetData('World_Config');
    if (cfg.some(r => /^civicMold_(housing|building)$/.test(s(r[0])))) throw new Error('housing / building mold rows already on the bench World_Config — sync first');
    await sheets.appendRows('World_Config', [['civicMold_housing', 'cost=40000000;run=16;sentiment=0.1;communityEngagement=0.06;housing=1.5', 'BENCH: M18 housing channel'],
      ['civicMold_building', 'cost=80000000;run=20;retail=0.08;traffic=0.06;nightlife=0.04;sentiment=0.06;business=2', 'BENCH: M18 business channel']]);
    const back = (await sheets.getSheetData('World_Config')).filter(r => /^civicMold_(housing|building)$/.test(s(r[0]))).map(r => s(r[0]) + '=' + s(r[1]));
    console.log('molds18: ' + back.join(' | ')); if (back.length !== 2) process.exit(2);
    return;
  }
  if (MODE === 'seed' || MODE === 'seed11' || MODE === 'seed18') {
    let raw = await sheets.getRawSheetData('Initiative_Tracker'); let head = raw[0].map(s);
    if (head.indexOf('InitiativeID') !== 0) throw new Error('tracker header not as expected');
    const need = ['Ballots', 'Mold'].filter(h => head.indexOf(h) < 0);
    if (need.length) { await sheets.resizeSheet('Initiative_Tracker', head.length + need.length, null); await sheets.appendColumns('Initiative_Tracker', 1, head.length, need); raw = await sheets.getRawSheetData('Initiative_Tracker'); head = raw[0].map(s); }
    if (raw.some(r => /^INIT-9[01][0-9]$/.test(s(r[0])))) throw new Error('bench motion rows already there — sync first');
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
    ].concat(MODE !== 'seed18' ? [] : [
      mk('INIT-906', 'West Oakland Homes', 'housing', 'West Oakland', 'COUNCIL-D3', B(6, 2, 1)),      // passes; a rising hood off the wall (7.5); D9 casts nothing
      mk('INIT-907', 'Downtown Homes', 'housing', 'Downtown', 'COUNCIL-D3', B(5, 2, 2)),              // passes; a hood pinned at 10; D8 and D9 cast nothing
      mk('INIT-908', 'Temescal Works', 'building', 'Temescal', 'COUNCIL-D2', B(8, 1)),                // passes; no other motion on the hood
      mk('INIT-909', 'Grand Lake Homes', 'housing', 'Grand Lake', 'COUNCIL-D6', B(3, 6)),             // fails: pressure must not tighten
      mk('INIT-910', 'KONO Works', 'building', 'KONO', 'COUNCIL-D7', B(2, 7)),                        // fails: its shops get no business term
    ]);
    await sheets.appendRows('Initiative_Tracker', rows);
    const back = (await sheets.getSheetAsObjects('Initiative_Tracker')).filter(r => /^INIT-9[01][0-9]$/.test(s(r.InitiativeID)));
    console.log('seeded ' + back.length + ' motion rows dated C' + F + ': ' + back.map(r => r.InitiativeID + ' ' + r.Mold + ' ' + r.AffectedNeighborhoods + ' VoteCycle ' + r.VoteCycle).join('; '));
    if (back.length !== rows.length) process.exit(2);
    return;
  }
  if (MODE === 'snap') {
    const label = s(process.argv[3]) || ('c' + cyc);
    const tracker = (await sheets.getSheetAsObjects('Initiative_Tracker')).filter(r => s(r.InitiativeID) || s(r.Name));
    const nm = await sheets.getSheetAsObjects('Neighborhood_Map');
    const maxC = Math.max(...nm.map(r => Number(r.Cycle) || 0));
    const hoods = {}; nm.filter(r => Number(r.Cycle) === maxC).forEach(r => { hoods[s(r.Neighborhood)] = { Sentiment: Number(r.Sentiment), RetailVitality: Number(r.RetailVitality), NightlifeProfile: Number(r.NightlifeProfile), EventAttractiveness: Number(r.EventAttractiveness), HousingPressure: Number(r.HousingPressure), Trajectory: s(r.NeighborhoodTrajectory), Momentum: Number(r.TrajectoryMomentum) }; });
    const biz = {}; (await sheets.getSheetAsObjects('Business_Ledger')).forEach(r => { if (s(r.BIZ_ID)) biz[s(r.BIZ_ID)] = { hood: s(r.Neighborhood), growth: s(r.Growth_Rate), revenue: s(r.Annual_Revenue), staff: s(r.Employee_Count) }; });
    const demo = {}; (await sheets.getSheetAsObjects('Neighborhood_Demographics')).forEach(r => { demo[s(r.Neighborhood)] = { SchoolQualityIndex: Number(r.SchoolQualityIndex), TeacherQuality: Number(r.TeacherQuality), Funding: Number(r.Funding), Sick: Number(r.Sick) }; });
    const tr = (await sheets.getSheetAsObjects('City_Treasury')); const treasury = tr.filter(r => Number(r.Cycle) === cyc);
    const ee = (await sheets.getRawSheetData('Engine_Errors')).length - 1;
    const officeRows = (await sheets.getSheetAsObjects('Civic_Office_Ledger')).filter(r => /^COUNCIL-D|^MAYOR/.test(s(r.OfficeId)));
    const offices = officeRows.map(r => s(r.OfficeId) + ' ' + s(r.Approval));
    const holders = {}; officeRows.forEach(r => { holders[s(r.OfficeId)] = s(r.PopId); });
    // the working-day record the approval step read at this fire: CIVIC rows of the Cycle before, with their own time
    const wakes = (await sheets.getSheetAsObjects('Reflection_Intake')).filter(r => s(r.Daypart).toUpperCase() === 'CIVIC' && Number(r.Cycle) === cyc - 1).map(r => [s(r.POPID), s(r.Timestamp)]);
    let lines = [];
    try { const rec = pickRecord(recordsFromRows(((await sheets.getSheetData('Engine_Run_Log')) || []).slice(1)), cyc); if (rec) lines = renderRecord(rec).split('\n'); } catch (x) { console.log('run record unread: ' + x.message); }
    const pick = lines.filter(l => /motion|civic\.51|INIT-9|applyNeighborhoodEffectsFold|Cycle completed|APPROPRIATION|silence|health relief|initiative lift/i.test(l)).map(l => l.replace(/^.*?INFO:\s*/, '').slice(0, 260));
    const config = (await sheets.getSheetData('World_Config')).filter(r => /^civicMo(ld|tion)|^approval(Motion|NoBallot|NoShow|Idle|AbsenceCap)|^hoodOwn/.test(s(r[0]))).map(r => s(r[0]) + ' = ' + s(r[1]));
    // the whole run log, timestamps off, so two runs can be laid side by side to the first line that differs
    if (lines.length) fs.writeFileSync(path.join(__dirname, 'log-' + label + '.txt'), lines.map(l => l.replace(/^.*?INFO:\s*/, '')).join('\n') + '\n');
    const out = { label, cycle: cyc, mapCycle: maxC, tracker, hoods, demo, treasury, engineErrors: ee, offices, holders, wakes, biz, config, log: pick };
    fs.writeFileSync(path.join(__dirname, 'snap-' + label + '.json'), JSON.stringify(out, null, 1));
    console.log('C' + cyc + ' map C' + maxC + ' | Engine_Errors ' + ee + ' | treasury rows this cycle ' + treasury.length + ', balance ' + (tr.length ? tr[tr.length - 1].BalanceAfter : '?'));
    tracker.filter(r => /^INIT-9/.test(s(r.InitiativeID))).forEach(r => console.log('  ' + r.InitiativeID + ' ' + r.Status + ' VoteCycle ' + r.VoteCycle + ' Outcome ' + (r.Outcome || '-') + ' paid ' + (r.BudgetRemaining || '-') + '/' + (r.BudgetTotal || '-') + ' | ' + s(r.Notes).split('\n').pop().slice(0, 110)));
    ['Rockridge', 'Glenview', 'Dimond', 'Laurel', 'Fruitvale'].forEach(h => console.log('  ' + h + ' ' + JSON.stringify(hoods[h]) + ' school ' + JSON.stringify(demo[h])));
    pick.filter(l => !/silence/i.test(l)).slice(0, 14).forEach(l => console.log('  log: ' + l));
    console.log('  silence lines: ' + pick.filter(l => /silence/i.test(l)).length + ' (naming INIT-90x / a bench motion: ' + pick.filter(l => /silence/i.test(l) && /Night Market|Pocket Park|Shopping Arcade|School Wing|Fruitvale Clinic/.test(l)).length + ')');
    return;
  }
  throw new Error('mode');
})().catch(e => { console.error('FAIL ' + e.message); process.exit(2); });
