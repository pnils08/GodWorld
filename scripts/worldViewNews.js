#!/usr/bin/env node
/**
 * worldViewNews.js — the newsroom's latest delivered daily show, made small enough for the
 * world-view page to carry (infrastructure.19; builder 2026-11-29: "the sound having options ,
 * the current , street noise , and latest daily news").
 *
 * A step of its own, run before a publish: world-view/build.js and scripts/worldViewCheck.js
 * never fetch. It finds the newest completed run of scripts/notebooklmDailyNews.js (its own
 * isCompletedManifest), fetches that show from Drive (scripts/fetchDriveFile.js), re-encodes it
 * whole (mono MP3, a bitrate computed from its length to fit FIT bytes; never cut short) and
 * writes it with news.json into output/cache/world-view-news/ (gitignored). A show too long to
 * fit at FLOOR kbps leaves no news.json: the page then has no news choice.
 *
 * The show is a listening artifact, NOT CANON, made for the builder; the page that carries it
 * shares it with whoever the page is shared with.
 *
 * Usage: node scripts/worldViewNews.js [--force]
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DAILY = path.join(ROOT, 'output', 'notebooklm', 'daily');
const CACHE = path.join(ROOT, 'output', 'cache', 'world-view-news');
const FIT = 12 * 1000 * 1000;   // bytes; a published file may be 15 MB
const FLOOR = 24, CEIL = 48;    // kbps, mono speech

// The newest completed daily run: { manifest, dir }. Pure over the directory; used by the check too.
function latestShow(dailyDir) {
  const { isCompletedManifest } = require('./notebooklmDailyNews.js');
  let best = null;
  const walk = (dir, depth) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory() && depth < 2) walk(full, depth + 1);
      else if (e.name === 'manifest.json') {
        let m; try { m = JSON.parse(fs.readFileSync(full, 'utf8')); } catch (_) { continue; }
        const at = Date.parse(m && m.generatedAt || '');
        if (!isCompletedManifest(m) || !Number.isFinite(at)) continue;
        if (!best || at > best.at) best = { manifest: m, dir, at };
      }
    }
  };
  if (fs.existsSync(dailyDir || DAILY)) walk(dailyDir || DAILY, 0);
  return best;
}
function newsName(m) { return 'news_c' + m.cycle + '_' + String(m.packHash).slice(0, 8) + '.mp3'; }

// What the cache holds, or null: { file, path, cycle, packHash, secs, bytes, kbps }
function cached() {
  try {
    const n = JSON.parse(fs.readFileSync(path.join(CACHE, 'news.json'), 'utf8')), p = path.join(CACHE, n.file);
    return fs.existsSync(p) && fs.statSync(p).size === n.bytes ? Object.assign({ path: p }, n) : null;
  } catch (_) { return null; }
}

function main() {
  const force = process.argv.includes('--force');
  const show = latestShow();
  if (!show) { console.log('world-view news: no completed daily show on record; nothing made'); return; }
  const m = show.manifest, file = newsName(m), have = cached();
  if (have && have.file === file && !force) { console.log('world-view news: ' + file + ' already made (' + Math.round(have.secs / 60) + ' min, ' + have.kbps + ' kbps)'); return; }
  const id = (String(m.driveLink).match(/\/d\/([^/]+)/) || [])[1];
  if (!id) throw new Error('no Drive file id in ' + m.driveLink);
  fs.mkdirSync(CACHE, { recursive: true });
  const src = path.join(CACHE, 'src.m4a'), out = path.join(CACHE, file);
  execFileSync('node', [path.join(__dirname, 'fetchDriveFile.js'), id, '--save=' + src], { stdio: ['ignore', 'ignore', 'inherit'], timeout: 300 * 1000 });
  const secs = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src], { encoding: 'utf8' }));
  if (!(secs > 0)) throw new Error('fetched file has no duration (not audio?): ' + src);
  const kbps = Math.min(CEIL, Math.floor(FIT * 8 / secs / 1000 / 8) * 8);
  const old = fs.readdirSync(CACHE).filter(f => /^news_.*\.mp3$/.test(f) || f === 'news.json');
  if (kbps < FLOOR) {
    old.forEach(f => fs.unlinkSync(path.join(CACHE, f))); fs.unlinkSync(src);
    console.log('world-view news: the show is ' + Math.round(secs / 60) + ' min, too long to fit at ' + FLOOR + ' kbps; no news choice on the page'); return;
  }
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', kbps + 'k', out + '.part.mp3'], { timeout: 600 * 1000 });
  old.forEach(f => { if (f !== file) fs.unlinkSync(path.join(CACHE, f)); });
  fs.renameSync(out + '.part.mp3', out); fs.unlinkSync(src);
  const rec = { file, cycle: String(m.cycle), packHash: m.packHash, generatedAt: m.generatedAt, secs: Math.round(secs), bytes: fs.statSync(out).size, kbps };
  fs.writeFileSync(path.join(CACHE, 'news.json'), JSON.stringify(rec, null, 1));
  console.log('world-view news: made ' + file + ' (' + Math.round(secs / 60) + ' min, ' + kbps + ' kbps, ' + (rec.bytes / 1e6).toFixed(1) + ' MB)');
}

if (require.main === module) main();
module.exports = { latestShow, newsName, cached, CACHE };
