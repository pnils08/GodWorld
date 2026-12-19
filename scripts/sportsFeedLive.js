#!/usr/bin/env node
'use strict';
/**
 * scripts/sportsFeedLive.js — the sports feed as it stands this morning (pipeline.111; builder 2026-11-24: "just read the
 * sheets live that way anything that happens during the week gets covered and doesn't wait til the cycle runs").
 *
 * The sports seats' records were built from the world summary's sports section, frozen when the Cycle fired; a row the
 * builder added on a Tuesday reached no reporter until the next Sunday. This reads Oakland_Sports_Feed live, drops the
 * builder's private question rows (engine.338, lib/feedPrivacy.js), keeps each row's place on the sheet, and writes the
 * morning's copy to output/sports/feed_live.json. The newsroom's morning run refreshes it before the seats' records are
 * built; every stage of the day reads the same copy.
 *
 *   refresh() -> { readAt, rows: [{ row, Cycle, SeasonType, EventType, TeamsUsed, NamesUsed, Notes, Stats, ... }] }
 *   load() -> the morning's copy, or null
 *   node scripts/sportsFeedLive.js     # refresh now and print the count
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, 'output', 'sports', 'feed_live.json');

async function refresh(deps) {
  const sheets = (deps && deps.sheets) || require('../lib/sheets');
  const fp = require('../lib/feedPrivacy');
  const data = await sheets.getRawSheetData('Oakland_Sports_Feed');
  const head = (data[0] || []).map((h) => String(h || '').trim());
  const it = head.indexOf('EventTrigger');
  // no trigger column, no way to tell the builder's private rows: nothing is copied (agy 2026-11-24 step 2 #2)
  if (it < 0) throw new Error('Oakland_Sports_Feed has no EventTrigger column — the private question rows cannot be told apart; no copy written');
  const rows = [];
  data.slice(1).forEach((r, i) => {
    if (!r.some((v) => String(v == null ? '' : v).trim() !== '')) return;   // a sheet's blank tail is not rows
    if (fp.isPrivateFeedRow(r, it)) return;
    const o = { row: i + 2 };
    head.forEach((h, k) => { if (h && !(h in o)) o[h] = r[k] == null ? '' : String(r[k]).trim(); });
    rows.push(o);
  });
  const out = { readAt: new Date().toISOString(), rows, asRoster: [] };
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(out));
  // The A's roster tab's positions, the same morning (builder 2026-12-19: Ernesto Quintero plays first base; his player card
  // reads 3B with 1B second, so a reporter on the cards alone missed him). After the feed copy is on disk: a slow or failed
  // roster read costs only this line, never the five seats on the feed (agy 2026-12-19 #10).
  try {
    out.asRoster = rosterPositions(await sheets.getRawSheetData('As_Roster'));
    fs.writeFileSync(FILE, JSON.stringify(out));
  } catch (e) { console.error('[sportsFeedLive] As_Roster not read: ' + e.message); }
  return out;
}

// The big-league players: a row whose Team is the A's, or blank with a salary above the minor-league pay on the tab (a
// signing typed before its Team cell). Staff and minor leaguers stay out.
const FIELD = /pitcher|catcher|base(?:man)?\b|shortstop|field|\b(?:DH|[123]B|C|P|SP|RP|CL|SS|LF|CF|RF|OF|IF|UT)\b/i;
const STAFF = /coach|scout|manager|director|coordinator|instructor|analyst|assistant|trainer|bullpen catcher/i;
function rosterPositions(data) {
  const head = (data[0] || []).map((h) => String(h || '').trim());
  const at = (r, h) => { const i = head.indexOf(h); return i < 0 || r[i] == null ? '' : String(r[i]).trim(); };
  return data.slice(1).map((r) => ({ name: [at(r, 'First'), at(r, 'Last')].filter(Boolean).join(' '), position: at(r, 'Position').replace(/[,\s]+$/, ''),
    team: at(r, 'Team'), salary: Number(at(r, 'Salary').replace(/[$,]/g, '')) || 0 }))
    .filter((p) => p.name && FIELD.test(p.position) && !STAFF.test(p.position) &&
      (/oakland a/i.test(p.team) || (!p.team && p.salary > 100000)))
    .map((p) => ({ name: p.name, position: p.position }));
}

function load(root) {
  try { return JSON.parse(fs.readFileSync(root ? path.join(root, 'output', 'sports', 'feed_live.json') : FILE, 'utf8')); } catch (e) { return null; }
}

if (require.main === module) {
  require('/root/GodWorld/lib/env');
  refresh().then((o) => console.log('sports feed live: ' + o.rows.length + ' public rows → ' + FILE)).catch((e) => { console.error(e); process.exit(1); });
}
module.exports = { refresh, load, rosterPositions, FILE };
