// engine.398 bench (plan Task 6 / Acceptance 2): PLANT on SANDBOX 1004 ONLY, after the resync and before the fire, so followed
// citizens become victims of each kind on the bench:
//   Event_Content_Ledger: append the 24 approved crime.victim rows (scripts/crimeVictimEclPool.js, word for word)
//   World_Config:         careJusticeExposureDial → 40 (the victim draw's dial; also scales the named police / ambulance / visit
//                         passes on this arm — a planted arm, never compared to base)
// Bench only; the next resync puts both back.   node plant.js [--apply]
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const sheets = require('/root/GodWorld/lib/sheets');
const P = require('/root/GodWorld-e398/scripts/crimeVictimEclPool');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative', DIAL = 40;
const colA1 = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
(async () => {
  const apply = process.argv.includes('--apply');
  if (!LIVE || BENCH === LIVE) throw new Error('bench = live (or live id unknown)');
  process.env.GODWORLD_SHEET_ID = BENCH;
  const client = await sheets.getClient();
  const meta = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data;
  if (meta.properties.title !== TITLE) throw new Error('title ' + meta.properties.title);
  const get = async tab => (await client.spreadsheets.values.get({ spreadsheetId: BENCH, range: tab, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const bad = P.validateRows(P.ROWS); if (bad && bad.length) throw new Error('pool rows invalid: ' + JSON.stringify(bad).slice(0, 300));
  const ecl = await get('Event_Content_Ledger'); const h = ecl[0].map(String);
  if (P.HDR.some((c, i) => h[i] !== c)) throw new Error('bench ECL header ' + JSON.stringify(h.slice(0, P.HDR.length)) + ' != ' + JSON.stringify(P.HDR));
  const iText = h.indexOf('Text'), iPool = h.indexOf('PoolKey');
  const have = new Set(ecl.slice(1).filter(r => /^crime\.victim\./.test(String(r[iPool] || ''))).map(r => String(r[iText])));
  const wc = await get('World_Config'); const iDial = wc.findIndex(r => r[0] === 'careJusticeExposureDial');
  if (iDial < 0) throw new Error('bench World_Config has no careJusticeExposureDial');
  console.log('bench ECL rows ' + (ecl.length - 1) + ', crime.victim rows already ' + have.size + '; to append ' + P.ROWS.length + '; careJusticeExposureDial ' + wc[iDial][1] + ' → ' + DIAL);
  if (!apply) { console.log('dry'); return; }
  if (have.size) throw new Error('bench already carries crime.victim rows — resync first');
  await client.spreadsheets.values.append({ spreadsheetId: BENCH, range: 'Event_Content_Ledger!A1', valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS',
    requestBody: { values: P.toSheetValues(P.ROWS) } });
  await client.spreadsheets.values.update({ spreadsheetId: BENCH, range: 'World_Config!B' + (iDial + 1), valueInputOption: 'RAW', requestBody: { values: [[DIAL]] } });
  const ecl2 = await get('Event_Content_Ledger'), wc2 = await get('World_Config');
  const rows2 = ecl2.slice(1).filter(r => /^crime\.victim\./.test(String(r[iPool] || '')));
  const want = new Set(P.ROWS.map(r => r.Text)), got = new Set(rows2.map(r => String(r[iText])));
  const exact = rows2.length === P.ROWS.length && [...want].every(t => got.has(t));
  const dialOk = Number(wc2[iDial][1]) === DIAL;
  if (exact && dialOk && ecl2.length === ecl.length + P.ROWS.length) console.log('READ BACK ok ' + rows2.length + ' crime.victim rows word for word on the bench ECL; careJusticeExposureDial ' + DIAL);
  else { console.log('READ BACK FAILED exact ' + exact + ' dial ' + dialOk + ' rows ' + ecl.length + '→' + ecl2.length); process.exit(1); }
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
