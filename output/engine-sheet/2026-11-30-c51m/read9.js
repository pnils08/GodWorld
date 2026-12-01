// read9 = read8 plus two modes for civic.51 M20 (3) — a passed motion leaves a place. Bench only.
//   node read9.js moldshort  write all seven civicMold_<kind> rows on the BENCH World_Config with run=2 (before the fire: the self-arm adds only missing
//                            keys) — a run ends inside four fires; costs and channels as seeded on live
//   node read9.js seed20     append seven motion rows dated for the next fire: event, park, shopping, school, clinic, housing pass; a second clinic fails
//   node read9.js places <label>   the newest Business_Ledger and Community_Programs rows, the bench motions' Stage / BizID / slots / receipt, the id mark -> places-<label>.json
//   any other mode           read8.js, unchanged
const MODE = process.argv[2];
if (MODE !== 'moldshort' && MODE !== 'seed20' && MODE !== 'places') { require('./read8.js'); } else {
  require('/root/GodWorld/lib/env');
  const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
  process.env.GODWORLD_SHEET_ID = BENCH; // the bench, never live; set after lib/env (DEPLOY.md trap 2b)
  const sheets = require('/root/GodWorld/lib/sheets');
  const s = v => String(v == null ? '' : v).trim();
  const B = (y, n) => { const o = {}; let k = 1; for (let i = 0; i < y; i++) o['COUNCIL-D' + k++] = 'YES'; for (let i = 0; i < n; i++) o['COUNCIL-D' + k++] = 'NO'; return JSON.stringify(o); };
  (async () => {
    if (process.env.GODWORLD_SHEET_ID !== BENCH) throw new Error('aim is not the bench');
    const cfg = await sheets.getSheetData('World_Config');
    const cyc = Number((cfg.find(r => r[0] === 'cycleCount') || [])[1]); if (!(cyc > 0)) throw new Error('no cycleCount on the target');
    if (MODE === 'places') {
      const label = process.argv[3]; if (!label) throw new Error('places needs a label');
      const biz = await sheets.getRawSheetData('Business_Ledger'), prg = await sheets.getRawSheetData('Community_Programs');
      const tr = await sheets.getSheetAsObjects('Initiative_Tracker');
      const out = { benchCycle: cyc, bizRows: biz.length - 1, bizTail: biz.slice(-4), prgRows: prg.length - 1, prgTail: prg.slice(-2),
        bizIdHighWater: s((cfg.find(r => s(r[0]) === 'bizIdHighWater') || [])[1]), civicStandStartCycle: s((cfg.find(r => s(r[0]) === 'civicStandStartCycle') || [])[1]),
        motions: tr.filter(r => /^INIT-9/.test(s(r.InitiativeID))).map(r => ({ id: r.InitiativeID, name: r.Name, mold: r.Mold, status: r.Status, stage: r.Stage, bizId: r.BizID, slots: r.OpenTrackedSlots,
          total: r.BudgetTotal, remaining: r.BudgetRemaining, lastDisburse: r.LastDisburseCycle, notes: s(r.MilestoneNotes || r.Notes).split('\n').slice(-1)[0] })),
        oari: tr.filter(r => s(r.InitiativeID) === 'INIT-002').map(r => ({ phase: r.ImplementationPhase, stage: r.Stage, remaining: r.BudgetRemaining, lastDisburse: r.LastDisburseCycle, notes: s(r.MilestoneNotes).split('\n').slice(-1)[0] }))[0] };
      require('fs').writeFileSync(require('path').join(__dirname, 'places-' + label + '.json'), JSON.stringify(out, null, 1));
      console.log('places ' + label + ': Business_Ledger ' + out.bizRows + ' rows (last ' + s(biz[biz.length - 1][0]) + ' ' + s(biz[biz.length - 1][1]) + '), Community_Programs ' + out.prgRows + ', mark ' + out.bizIdHighWater +
        ' | standing: ' + (out.motions.filter(m => m.stage === 'Standing').map(m => m.id + '=' + (m.bizId || 'no row')).join(', ') || 'none') + ' | OARI ' + (out.oari ? out.oari.phase + ' $' + out.oari.remaining : '?'));
      return;
    }
    if (MODE === 'moldshort') {
      if (cfg.some(r => /^civicMold_[a-z]+$/.test(s(r[0])))) throw new Error('mold rows already on the bench World_Config — sync first');
      const M = { school: 'cost=20000000;run=2;sentiment=0.1;communityEngagement=0.06;schoolQuality=0.05', clinic: 'cost=25000000;run=2;health=0.6;sentiment=0.1;communityEngagement=0.04',
        housing: 'cost=40000000;run=2;sentiment=0.1;communityEngagement=0.06', shopping: 'cost=15000000;run=2;retail=0.12;traffic=0.05;sentiment=0.05',
        building: 'cost=80000000;run=2;retail=0.08;traffic=0.06;nightlife=0.04;sentiment=0.06', park: 'cost=10000000;run=2;publicSpaces=0.1;sentiment=0.08;communityEngagement=0.05',
        event: 'cost=1000000;run=2;nightlife=0.08;retail=0.05;sentiment=0.06;traffic=0.05' };
      await sheets.appendRows('World_Config', Object.keys(M).map(k => ['civicMold_' + k, M[k], 'BENCH: run 2 so a run ends inside four fires']));
      const back = (await sheets.getSheetData('World_Config')).filter(r => /^civicMold_[a-z]+$/.test(s(r[0])) && /;run=2;/.test(s(r[1])));
      console.log('moldshort: ' + back.length + ' mold rows at run 2'); if (back.length !== 7) process.exit(2);
      return;
    }
    let raw = await sheets.getRawSheetData('Initiative_Tracker'); let head = raw[0].map(s);
    if (head.indexOf('InitiativeID') !== 0) throw new Error('tracker header not as expected');
    const need = ['Ballots', 'Mold'].filter(h => head.indexOf(h) < 0);
    if (need.length) { await sheets.resizeSheet('Initiative_Tracker', head.length + need.length, null); await sheets.appendColumns('Initiative_Tracker', 1, head.length, need); raw = await sheets.getRawSheetData('Initiative_Tracker'); head = raw[0].map(s); }
    for (const h of ['Stage', 'BizID', 'OpenTrackedSlots', 'BudgetTotal', 'BudgetRemaining', 'LastDisburseCycle']) if (head.indexOf(h) < 0) throw new Error('tracker has no ' + h + ' column');
    if (raw.some(r => /^INIT-9[0-9][0-9]$/.test(s(r[0])))) throw new Error('bench motion rows already there — sync first');
    const F = cyc + 1;
    const mk = (id, name, mold, hood, office, ballots) => { const o = {}; head.forEach(h => { o[h] = ''; });
      Object.assign(o, { InitiativeID: id, Name: name, Type: 'motion', Status: 'pending-vote', VoteCycle: F, AffectedNeighborhoods: hood,
        Notes: 'BENCH motion (civic.51 M20).', ProposingOffice: office, ProposedCycle: cyc, Mold: mold, Ballots: ballots });
      return head.map(h => o[h]); };
    const rows = [
      mk('INIT-921', 'Rockridge Night Market', 'event', 'Rockridge', 'COUNCIL-D1', B(5, 4)),
      mk('INIT-922', 'Glenview Pocket Park', 'park', 'Glenview', 'COUNCIL-D4', B(6, 3)),
      mk('INIT-923', 'Dimond Shopping Arcade', 'shopping', 'Dimond', 'COUNCIL-D4', B(6, 3)),
      mk('INIT-924', 'Laurel School Wing', 'school', 'Laurel', 'COUNCIL-D4', B(9, 0)),
      mk('INIT-925', 'Fruitvale Clinic', 'clinic', 'Fruitvale', 'COUNCIL-D5', B(7, 2)),
      mk('INIT-926', 'West Oakland Homes', 'housing', 'West Oakland', 'COUNCIL-D3', B(6, 3)),
      mk('INIT-927', 'Temescal Walk-In Clinic', 'clinic', 'Temescal', 'COUNCIL-D2', B(4, 5)),
    ];
    await sheets.appendRows('Initiative_Tracker', rows);
    const back = (await sheets.getRawSheetData('Initiative_Tracker')).filter(r => /^INIT-92[1-7]$/.test(s(r[0])));
    console.log('seeded ' + back.length + ' motion rows dated C' + F + ' (cost if all six pass: $111M)'); if (back.length !== 7) process.exit(2);
  })().catch(e => { console.error('ERR ' + e.message); process.exit(1); });
}
