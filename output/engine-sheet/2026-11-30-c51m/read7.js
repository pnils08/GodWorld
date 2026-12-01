// read7 = read5 plus two modes for civic.51 M20 (1) — a standing thing reads its Stage, not a failing phase word. Bench only.
//   node read7.js stand      write civicStandStartCycle = the next fire's Cycle on the BENCH World_Config (before the fire; the self-arm adds only missing keys)
//   node read7.js stall002   on the BENCH tracker: INIT-002 (OARI) ImplementationPhase -> stalled, PriorPhase -> the phase it held — what the Sunday gavel or the stall clock would leave
//   node read7.js vans <label>   count the bench Chaos_Cars oari_van rows by Cycle and hood -> vans-<label>.json (the vans on the map, not the log line)
//   any other mode           read5.js, unchanged
const MODE = process.argv[2];
if (MODE !== 'stand' && MODE !== 'stall002' && MODE !== 'vans') { require('./read5.js'); } else {
  require('/root/GodWorld/lib/env');
  const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
  process.env.GODWORLD_SHEET_ID = BENCH; // the bench, never live; set after lib/env (DEPLOY.md trap 2b)
  const sheets = require('/root/GodWorld/lib/sheets');
  const s = v => String(v == null ? '' : v).trim();
  (async () => {
    if (process.env.GODWORLD_SHEET_ID !== BENCH) throw new Error('aim is not the bench');
    const cfg = await sheets.getSheetData('World_Config');
    const cyc = Number((cfg.find(r => r[0] === 'cycleCount') || [])[1]); if (!(cyc > 0)) throw new Error('no cycleCount on the target');
    if (MODE === 'vans') {
      const label = process.argv[3]; if (!label) throw new Error('vans needs a label');
      const raw = await sheets.getRawSheetData('Chaos_Cars'); const h = raw[0].map(s);
      const iC = h.indexOf('CycleId'), iV = h.indexOf('VehicleType'), iT = h.indexOf('TargetId'), iO = h.indexOf('DiceOutcome');
      if (iC < 0 || iV < 0 || iT < 0) throw new Error('Chaos_Cars lacks CycleId / VehicleType / TargetId');
      const by = {}, all = {};
      raw.slice(1).forEach(r => { const c = s(r[iC]); all[c] = (all[c] || 0) + 1; if (s(r[iV]) !== 'oari_van') return; (by[c] = by[c] || {}); const k = s(r[iT]) + (iO >= 0 ? ' / ' + s(r[iO]) : ''); by[c][k] = (by[c][k] || 0) + 1; });
      const last = Object.keys(all).map(Number).filter(n => n > 0).sort((a, b) => a - b).slice(-6);
      const out = { benchCycle: cyc, cycles: last.map(c => ({ cycle: c, allRows: all[c], oariVan: by[c] || {} })) };
      require('fs').writeFileSync(require('path').join(__dirname, 'vans-' + label + '.json'), JSON.stringify(out, null, 1));
      console.log('vans ' + label + ': ' + out.cycles.map(c => 'C' + c.cycle + ' ' + Object.values(c.oariVan).reduce((a, b) => a + b, 0) + ' van row(s) of ' + c.allRows + ' [' + Object.keys(c.oariVan).join('; ') + ']').join(' | '));
      return;
    }
    if (MODE === 'stand') {
      if (cfg.some(r => s(r[0]) === 'civicStandStartCycle')) throw new Error('civicStandStartCycle already on the bench World_Config — sync first');
      await sheets.appendRows('World_Config', [['civicStandStartCycle', cyc + 1, 'BENCH: M20 (1) on from the next fire']]);
      const back = (await sheets.getSheetData('World_Config')).filter(r => s(r[0]) === 'civicStandStartCycle').map(r => s(r[0]) + '=' + s(r[1]));
      console.log('stand: ' + back.join(', ')); if (back.length !== 1) process.exit(2);
      return;
    }
    const raw = await sheets.getRawSheetData('Initiative_Tracker'); const head = raw[0].map(s);
    const iId = head.indexOf('InitiativeID'), iPh = head.indexOf('ImplementationPhase'), iPrior = head.indexOf('PriorPhase'), iSt = head.indexOf('Stage');
    if (iId < 0 || iPh < 0 || iPrior < 0 || iSt < 0) throw new Error('tracker lacks InitiativeID / ImplementationPhase / PriorPhase / Stage');
    const at = raw.findIndex((r, i) => i > 0 && s(r[iId]) === 'INIT-002'); if (at < 0) throw new Error('INIT-002 not on the bench tracker');
    const was = s(raw[at][iPh]); if (/stalled/i.test(was)) throw new Error('INIT-002 already reads stalled — sync first');
    const iStat = head.indexOf('Status'); if (!/^(standing|delivering)$/i.test(s(raw[at][iSt])) || !/^(passed|override-passed)$/i.test(s(raw[at][iStat]))) throw new Error('INIT-002 is not a standing row on the bench (Stage ' + s(raw[at][iSt]) + ', Status ' + s(raw[at][iStat]) + ') — the plant would prove nothing');
    await sheets.updateRowFields('Initiative_Tracker', at + 1, { ImplementationPhase: 'stalled', PriorPhase: was });
    const back = (await sheets.getRawSheetData('Initiative_Tracker'))[at];
    console.log('stalled002: INIT-002 row ' + (at + 1) + ' phase ' + was + ' -> ' + s(back[iPh]) + ', PriorPhase ' + s(back[iPrior]) + ', Stage ' + s(back[iSt]));
    if (s(back[iPh]) !== 'stalled' || s(back[iPrior]) !== was) process.exit(2);
  })().catch(e => { console.error('ERR ' + e.message); process.exit(1); });
}
