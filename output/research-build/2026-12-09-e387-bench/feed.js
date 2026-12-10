// engine.387 Task 8: the bench Oaks feed row for a fire, SANDBOX 1004 only. Run BEFORE scripts/seedSandboxFeeds.js so the
// generic seeder finds a C<N> Oaks row and skips the Oaks (it still seeds the A's, the ratings and the bylines).
//   node feed.js f1 [--apply]   fire 1: one Oaks game-result, SeasonType playoffs, WeekRecord H:W   (plan Task 8 (ii))
//   node feed.js f2 [--apply]   fire 2: one Oaks season-state, SeasonType playoffs, WeekRecord none
// The carried columns (HomeNeighborhood, FanSentiment, …, NamesUsed, Team Record) come from the seeder's own buildSportsRows
// over live's feed, so the row looks like the seeder's; only the four columns the plan names are set here. N = bench cycleCount+1.
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const sheets = require('/root/GodWorld/lib/sheets');
const seed = require('/root/GodWorld/scripts/seedSandboxFeeds.js');
const BENCH = seed.SANDBOX_ID, TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const mode = process.argv[2], apply = process.argv.includes('--apply');
if (!/^f[12]$/.test(mode)) throw new Error('usage: f1|f2 [--apply]');
(async () => {
  const live = seed.toObjects(await sheets.getSheetData('Oakland_Sports_Feed')).rows;
  if (seed.checkTarget(BENCH, LIVE)) throw new Error(seed.checkTarget(BENCH, LIVE));
  process.env.GODWORLD_SHEET_ID = BENCH;
  const client = await sheets.getClient();
  const t = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (t !== TITLE) throw new Error('title ' + t);
  console.log('WRITE TARGET ' + BENCH + ' "' + t + '"');
  const wc = await sheets.getSheetData('World_Config'); const N = Number((wc.find(r => r[0] === 'cycleCount') || [])[1]) + 1;
  const sb = seed.toObjects(await sheets.getSheetData('Oakland_Sports_Feed'));
  const ledger = seed.toObjects(await sheets.getSheetData('Simulation_Ledger')).rows;
  const already = sb.rows.filter(r => Number(r.Cycle) === N && /SANDBOX-GENERIC/.test(r.Notes));
  if (already.length) { console.log('bench already has ' + already.length + ' seeded C' + N + ' row(s) — nothing written'); return; }
  // the seeder's Oaks row for N, built from live as if the bench had no C<N> Oaks row
  const g = seed.buildSportsRows(live, [], ledger, N).rows.find(r => /oaks/i.test(r.TeamsUsed));
  if (!g) throw new Error('seeder built no Oaks row');
  const row = Object.assign({}, g, mode === 'f1'
    ? { SeasonType: 'playoffs', EventType: 'game-result', WeekRecord: 'H:W', Streak: 'W1', Notes: 'SANDBOX-GENERIC NON-CANON engine.387 Task 8 fire 1' }
    : { SeasonType: 'playoffs', EventType: 'season-state', WeekRecord: 'none', 'Team Record': '', Streak: '', NamesUsed: '', Notes: 'SANDBOX-GENERIC NON-CANON engine.387 Task 8 fire 2' });
  if (mode === 'f1') { const wl = seed.parseWinLoss(g['Team Record']); if (wl) row['Team Record'] = wl.w + '-' + (wl.l - 1); }   // seeder's H:W A:L added a win and a loss; H:W adds the win only
  console.log('C' + N + ' Oaks row: ' + JSON.stringify(row));
  console.log('bench C' + N + ' rows already there (from live): ' + sb.rows.filter(r => Number(r.Cycle) === N).map(r => r.TeamsUsed + ' ' + r.SeasonType + ' ' + r.EventType + ' WR[' + r.WeekRecord + ']').join(' | '));
  if (!apply) return console.log('dry');
  await sheets.appendRows('Oakland_Sports_Feed', [seed.toRow(sb.header, row)]);
  const back = seed.toObjects(await sheets.getSheetData('Oakland_Sports_Feed')).rows.filter(r => Number(r.Cycle) === N);
  console.log('read back C' + N + ': ' + back.map(r => r.TeamsUsed + ' ' + r.SeasonType + ' ' + r.EventType + ' WR[' + r.WeekRecord + '] ' + String(r.Notes).slice(0, 50)).join(' | '));
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
