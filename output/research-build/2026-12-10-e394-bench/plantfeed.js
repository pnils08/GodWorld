// engine.394 Task 1 bench: three C120 Oakland_Sports_Feed rows on SANDBOX 1004 ONLY, written after each resync and the
// feed seed, before the pre snapshot. Order matters (agy review §6): Q1 (question, typed game-result, L1 / frustrated,
// filled angle) BEFORE the week's real game row PUB (H:W, W5, confident, a bracketed name), then Q2 last (question,
// game-result, blank angle, blank Streak) — PROD reads Q1 as the Oaks' game-night row and Q2 as lastGameRun / details.
//   node plantfeed.js [--apply]      node plantfeed.js check
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const ROWS = [
  { Cycle: 120, SeasonType: 'early-season', EventType: 'game-result', TeamsUsed: 'Oaks', NamesUsed: 'Wilson Shepard (Coach)',
    Notes: 'E394Q1NOTE does Ty Jerome start, Coach?', StoryAngle: 'E394Q1ANGLE Does Ty Jerome start, and when?', PlayerMood: 'frustrated',
    EventTrigger: 'question', Streak: 'L1' },
  { Cycle: 120, SeasonType: 'early-season', EventType: 'game-result', TeamsUsed: 'Oaks', NamesUsed: 'Elias Varek (Owner, Civis Systems), Austin Reaves (SG)',
    Notes: 'Oaks 118 - Kings 104', 'Team Record': '16-4', StoryAngle: 'E394PUB Reaves scores 31 as the Oaks win at home', PlayerMood: 'confident',
    EventTrigger: 'big-win', Streak: 'W5', WeekRecord: 'H:W' },
  { Cycle: 120, SeasonType: 'early-season', EventType: 'game-result', TeamsUsed: 'Oaks', NamesUsed: 'Elliot Abraham (GM)',
    Notes: 'E394Q2NOTE is the roster set for the Cup?', StoryAngle: '', EventTrigger: 'question' }
];
(async () => {
  if (BENCH === LIVE) throw new Error('bench = live');
  process.env.GODWORLD_SHEET_ID = BENCH;
  const client = await sheets.getClient();
  const t = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (t !== TITLE) throw new Error('title ' + t);
  const v = (await client.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'Oakland_Sports_Feed', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const h = v[0].map(String);
  const mine = v.slice(1).filter(r => /E394(Q1|Q2|PUB)/.test(r.join(' ')));
  if (process.argv[2] === 'check') {
    const c120 = v.slice(1).filter(r => Number(r[h.indexOf('Cycle')]) === 120).map(r => (r[h.indexOf('EventTrigger')] || '-') + ':' + String(r[h.indexOf('StoryAngle')] || r[h.indexOf('Notes')] || '').slice(0, 30));
    console.log('CHECK plants ' + mine.length + '/3; C120 rows in order: ' + c120.join(' || '));
    process.exit(mine.length === 3 ? 0 : 1);
  }
  if (mine.length) throw new Error('plants already on the tab (the resync should have cleared them)');
  const rows = ROWS.map(o => h.map(k => (o[k] === undefined ? '' : o[k])));
  if (!process.argv.includes('--apply')) { console.log('dry: would append ' + rows.length + ' rows after row ' + v.length); return; }
  await client.spreadsheets.values.append({ spreadsheetId: BENCH, range: 'Oakland_Sports_Feed!A1', valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS', requestBody: { values: rows } });
  console.log('PLANTED 3 C120 feed rows on the bench (Q1, PUB, Q2) after row ' + v.length);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
