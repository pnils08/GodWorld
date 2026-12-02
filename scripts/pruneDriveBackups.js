#!/usr/bin/env node
/**
 * pruneDriveBackups.js — keep the last N days of server backups on Drive.
 *
 * Builder 2026-12-01: "we can keep 30 days in drive". Nightly backup.sh adds
 * ~4.5 GB a night to GodWorld_Backups and nothing ever removed any.
 *
 * Guards (measure twice):
 *   - Only files directly in GodWorld_Backups, only names of the two backup
 *     shapes backup.sh has written (godworld_backup_DATE.tar.gz and
 *     DATE_N-set.tar.gz[.partNN]). Anything else is left alone and listed.
 *   - Age comes from the date in the file name.
 *   - Refuses to prune unless a full set of all five archives dated within the
 *     last 2 days is on Drive — a broken backup never eats the old copies.
 *   - Moves to Drive trash (recoverable 30 days), never permanent delete.
 *   - Dry run unless --apply.
 *
 * Usage:
 *   node scripts/pruneDriveBackups.js             # dry run, prints the plan
 *   node scripts/pruneDriveBackups.js --apply     # trash what the plan lists
 *   node scripts/pruneDriveBackups.js --days 30   # retention (default 30)
 *
 * Called by scripts/backup.sh after a fully successful upload.
 */
require('/root/GodWorld/lib/env');
const { google } = require('googleapis');

const FOLDER = '1o310nbDxw75MGuRF8PIsfuyRFTT2CJVZ'; // GodWorld_Backups (saveToDrive.js 'backup')
const SETS = ['1-godworld-project', '2-mags-memory', '3-claude-chats', '4-helper-lanes', '5-system-state'];
const OLD_SHAPE = /^godworld_backup_(\d{4}-\d{2}-\d{2})_\d{4}\.tar\.gz$/;
const NEW_SHAPE = /^(\d{4}-\d{2}-\d{2})_\d{4}_(\d-[a-z-]+)\.tar\.gz(\.part\d+)?$/;

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const di = args.indexOf('--days');
const DAYS = di >= 0 ? Number(args[di + 1]) : 30;
if (!Number.isInteger(DAYS) || DAYS < 7) { console.error('--days must be an integer >= 7'); process.exit(2); }

function dayStr(offsetDays) {
  return new Date(Date.now() - offsetDays * 86400000).toISOString().slice(0, 10);
}

(async () => {
  const auth = new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET);
  auth.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
  const drive = google.drive({ version: 'v3', auth });

  const files = [];
  let pageToken;
  do {
    const r = await drive.files.list({
      q: `'${FOLDER}' in parents and trashed=false`,
      fields: 'nextPageToken,files(id,name,size,mimeType)',
      pageSize: 1000, pageToken,
    });
    files.push(...r.data.files);
    pageToken = r.data.nextPageToken;
  } while (pageToken);

  const cutoff = dayStr(DAYS);   // files dated before this day go
  const fresh = dayStr(2);       // a full set dated on/after this day must exist
  const doomed = [], kept = [], unknown = [];
  const freshSets = new Set();

  for (const f of files) {
    let m, date;
    if ((m = f.name.match(NEW_SHAPE))) {
      date = m[1];
      if (date >= fresh && SETS.includes(m[2])) freshSets.add(m[2]);
    } else if ((m = f.name.match(OLD_SHAPE))) {
      date = m[1];
    } else { unknown.push(f.name); continue; }
    if (f.mimeType === 'application/vnd.google-apps.folder') { unknown.push(f.name); continue; }
    (date < cutoff ? doomed : kept).push(f);
  }

  const gb = list => (list.reduce((s, f) => s + Number(f.size || 0), 0) / 1e9).toFixed(1);
  console.log(`=== Drive backup prune — keep ${DAYS} days (cutoff ${cutoff}) — ${APPLY ? 'APPLY' : 'dry run'} ===`);
  console.log(`on Drive: ${files.length} files | keep ${kept.length} (${gb(kept)} GB) | trash ${doomed.length} (${gb(doomed)} GB)`);
  if (unknown.length) console.log(`left alone (not a backup name): ${unknown.join(', ')}`);

  const missing = SETS.filter(s => !freshSets.has(s));
  if (missing.length) {
    console.log(`REFUSED: no archive dated ${fresh} or later for: ${missing.join(', ')}. Nothing trashed.`);
    process.exit(1);
  }
  if (!doomed.length) { console.log('Nothing older than the cutoff.'); return; }

  doomed.sort((a, b) => a.name.localeCompare(b.name));
  console.log(`oldest to trash: ${doomed[0].name} | newest to trash: ${doomed[doomed.length - 1].name}`);
  if (!APPLY) { console.log('Dry run: rerun with --apply to move these to Drive trash.'); return; }

  let ok = 0, fail = 0;
  for (const f of doomed) {
    try { await drive.files.update({ fileId: f.id, requestBody: { trashed: true } }); ok++; }
    catch (e) { fail++; console.log(`  trash failed: ${f.name}: ${e.message}`); }
  }
  console.log(`Trashed ${ok}, failed ${fail}. Recoverable from Drive trash for 30 days.`);
  if (fail) process.exit(1);
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
