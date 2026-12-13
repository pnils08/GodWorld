// engine.400 bench (plan Task 5 / Acceptance 3): PLANT on SANDBOX 1004 ONLY, after the resync and before the fire, so a followed
// citizen's own crime actually happens on the bench (live, no one is past the crime door — plan G4):
//   Simulation_Ledger: every Tier 3/4 ENGINE citizen with a DialState → base.integrity 5, mood.integrity 0 (the door wide open)
//   Crime_Metrics:     every hood's carried ClearanceRate → 0.7 (Phase 3 moves half way from it, so some citizen crimes clear)
// Bench only; the next resync puts both back. Writes logs/planted.json (the planted POPIDs).
//   node plant.js [--apply]
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const colA1 = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
(async () => {
  const apply = process.argv.includes('--apply');
  if (!LIVE || BENCH === LIVE) throw new Error('bench = live (or live id unknown)');
  process.env.GODWORLD_SHEET_ID = BENCH;
  const client = await sheets.getClient();
  const meta = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data;
  if (meta.properties.title !== TITLE) throw new Error('title ' + meta.properties.title);
  const get = async tab => (await client.spreadsheets.values.get({ spreadsheetId: BENCH, range: tab, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const put = async (range, values) => client.spreadsheets.values.update({ spreadsheetId: BENCH, range, valueInputOption: 'RAW', requestBody: { values } });

  // the ledger
  const L = await get('Simulation_Ledger'); const h = L[0].map(String);
  const iP = h.indexOf('POPID'), iT = h.indexOf('Tier'), iC = h.indexOf('ClockMode'), iD = h.indexOf('DialState');
  if ([iP, iT, iC, iD].some(i => i < 0)) throw new Error('ledger header');
  const planted = [], col = [];
  for (let r = 1; r < L.length; r++) {
    const row = L[r]; let ds = row[iD] === undefined ? '' : row[iD];
    const tier = Number(String(row[iT] || '').replace(/[^0-9]/g, '')), clock = String(row[iC] || '').trim().toUpperCase();
    if ((tier === 3 || tier === 4) && clock === 'ENGINE' && ds) {
      let o = null; try { o = JSON.parse(ds); } catch (e) { o = null; }
      if (o && o.base) { o.base.integrity = 5; if (o.mood) o.mood.integrity = 0; ds = JSON.stringify(o); planted.push(String(row[iP])); }
    }
    col.push([ds]);
  }
  // the crime tab
  const M = await get('Crime_Metrics'); const mh = M[0].map(String); const iR = mh.indexOf('ClearanceRate');
  if (iR < 0) throw new Error('Crime_Metrics.ClearanceRate missing');
  console.log('ledger rows ' + (L.length - 1) + '; Tier 3/4 ENGINE citizens planted at integrity 5: ' + planted.length + '; Crime_Metrics hoods → ClearanceRate 0.7: ' + (M.length - 1));
  if (!apply) { console.log('dry'); return; }
  await put('Simulation_Ledger!' + colA1(iD) + '2:' + colA1(iD) + L.length, col);
  await put('Crime_Metrics!' + colA1(iR) + '2:' + colA1(iR) + M.length, M.slice(1).map(() => [0.7]));
  // read back
  const L2 = await get('Simulation_Ledger'), M2 = await get('Crime_Metrics');
  const set = new Set(planted); let ok5 = 0, other = 0, changedOther = 0;
  for (let r = 1; r < L2.length; r++) {
    const pop = String(L2[r][iP]);
    if (set.has(pop)) { try { if (JSON.parse(L2[r][iD]).base.integrity === 5) ok5++; } catch (e) { /* counted as not ok */ } }
    else { other++; if (String(L2[r][iD] === undefined ? '' : L2[r][iD]) !== String(L[r][iD] === undefined ? '' : L[r][iD])) changedOther++; }
  }
  const clrOk = M2.slice(1).every(r => Number(r[iR]) === 0.7);
  require('fs').writeFileSync(__dirname + '/logs/planted.json', JSON.stringify(planted));
  if (ok5 === planted.length && changedOther === 0 && clrOk && L2.length === L.length) console.log('READ BACK ok ' + ok5 + ' planted at integrity 5, ' + other + ' others untouched, ' + (M2.length - 1) + ' hoods at ClearanceRate 0.7');
  else { console.log('READ BACK FAILED ok5 ' + ok5 + '/' + planted.length + ' changedOther ' + changedOther + ' clr ' + clrOk); process.exit(1); }
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
