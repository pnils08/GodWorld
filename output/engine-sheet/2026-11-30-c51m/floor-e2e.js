'use strict';
// civic.51 floor e2e helper. BENCH ONLY.
//   open <scratch> <cycle>  — civicMotionsOn = 1 on the bench; one planted D2 proposal in <scratch>/output/cron-civic/moves/moves_c<cycle-1>.jsonl
//   read <scratch>          — the motion rows on the bench tracker, the floor's state file, the week's status line
require('/root/GodWorld/lib/env');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
process.env.GODWORLD_SHEET_ID = BENCH;
const fs = require('fs'), path = require('path');
const sheets = require('/root/GodWorld/lib/sheets');
const [mode, scr, cyc] = process.argv.slice(2);
(async () => {
  if (process.env.GODWORLD_SHEET_ID !== BENCH) throw new Error('aim is not the bench');
  if (!scr) throw new Error('scratch dir required');
  if (mode === 'open') {
    const cycle = Number(cyc); if (!(cycle >= 1)) throw new Error('cycle required');
    const cfg = await sheets.getSheetData('World_Config');
    const i = cfg.findIndex(r => r[0] === 'civicMotionsOn');
    if (i < 0) throw new Error('civicMotionsOn is not on the bench World_Config — the fire did not seed it');
    await sheets.updateRange('World_Config!B' + (i + 1), [[1]]);
    const back = (await sheets.getSheetData('World_Config'))[i];
    if (Number(back[1]) !== 1) throw new Error('switch did not read back 1');
    const hood = require('/root/GodWorld/scripts/civicSeat').districtHoods('D2')[0];
    const dir = path.join(scr, 'output', 'cron-civic', 'moves'); fs.mkdirSync(dir, { recursive: true });
    const move = { moveId: 'MV-' + (cycle - 1) + '-civic-office-council-d2-bench', cycle: cycle - 1, date: 'bench', agentDir: 'civic-office-council-d2', type: 'propose', status: 'pending', at: new Date().toISOString(),
      payload: { title: hood + ' Lantern Night', category: 'event', reach: 'hood', hoods: [hood], problem: 'An evening street fair on the main blocks — lanterns, food stalls, music — so the neighborhood has a night of its own.' } };
    fs.writeFileSync(path.join(dir, 'moves_c' + (cycle - 1) + '.jsonl'), JSON.stringify(move) + '\n');
    console.log('bench floor open (civicMotionsOn read back 1); planted ' + move.moveId + ': "' + move.payload.title + '" [event → ' + hood + ']');
    return;
  }
  const rows = (await sheets.getSheetAsObjects('Initiative_Tracker')).filter(r => String(r.Type).toLowerCase() === 'motion');
  for (const r of rows) console.log('  ' + r.InitiativeID + ' "' + r.Name + '" ' + r.Status + ' VoteCycle ' + r.VoteCycle + ' mold ' + r.Mold + ' → ' + r.AffectedNeighborhoods + ' | Outcome ' + (r.Outcome || '-') + '\n    ballots ' + r.Ballots + '\n    notes ' + String(r.Notes || '').replace(/\n/g, ' / ').slice(0, 500));
  if (!rows.length) console.log('  no motion row on the bench tracker');
  const map = await sheets.getSheetAsObjects('Neighborhood_Map');
  const maxC = Math.max(0, ...map.map(r => Number(r.Cycle) || 0));
  const hoods = new Set(); rows.forEach(r => String(r.AffectedNeighborhoods).split(/[,;]+/).map(x => x.trim()).filter(Boolean).forEach(h => hoods.add(h)));
  map.filter(r => Number(r.Cycle) === maxC && hoods.has(String(r.Neighborhood))).forEach(r => console.log('  C' + maxC + ' ' + r.Neighborhood + ': mood ' + r.Sentiment + ', retail ' + r.RetailVitality + ', nightlife ' + r.NightlifeProfile));
  const tr = await sheets.getSheetAsObjects('City_Treasury').catch(() => []);
  tr.filter(r => /INIT-\d+/.test(JSON.stringify(r)) && rows.some(m => JSON.stringify(r).indexOf(m.InitiativeID) >= 0)).forEach(r => console.log('  treasury: ' + JSON.stringify(r).slice(0, 260)));
  const cdir = path.join(scr, 'output', 'cron-civic');
  for (const f of fs.existsSync(cdir) ? fs.readdirSync(cdir).filter(x => /^floor_c\d+\.json$/.test(x)) : []) {
    const st = JSON.parse(fs.readFileSync(path.join(cdir, f), 'utf8'));
    for (const k of Object.keys(st.ballots)) for (const o of Object.keys(st.ballots[k])) console.log('  ' + o + ' ' + st.ballots[k][o].vote + ' — ' + st.ballots[k][o].why);
    console.log('  calls: ' + Object.keys(st.calls).map(o => o.replace('COUNCIL-', '') + ' ' + st.calls[o].tries + (st.calls[o].lastError ? ' (' + st.calls[o].lastError + ')' : '')).join(', '));
  }
  const mdir = path.join(cdir, 'moves');
  for (const f of fs.existsSync(mdir) ? fs.readdirSync(mdir) : []) fs.readFileSync(path.join(mdir, f), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(l => l.status === 'floor').forEach(l => console.log('  week record: ' + l.moveId + ' → ' + l.detail));
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
