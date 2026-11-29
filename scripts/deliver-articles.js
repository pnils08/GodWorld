#!/usr/bin/env node
/**
 * deliver-articles.js — drop the newsroom's articles into Mike's Discord.
 *
 * Mike-direct 2026-08-23: "I'd rather have access to the articles." No meta
 * reports — the articles themselves, the evening they are written, published
 * and flagged alike, each labeled with its disposition and (for flagged) the
 * gate's findings in one line each.
 *
 * Scans output/cron-compare/{staged,flagged} for articles modified in the
 * last --hours (default 8) and posts each as a Discord message with the
 * article text attached as a file. Also posts editions/cycle_pulse_c*.txt
 * modified in the window (Saturday's paper), plus that Cycle's staged Civis
 * Systems Journal alongside it.
 *
 * Read-only over the newsroom artifacts; writes nothing but a state file so
 * re-runs never double-post. NOT CANON, no sheet writes.
 *
 * Usage:
 *   node scripts/deliver-articles.js [--hours=8] [--dry-run]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { sendDiscordFile, sendDiscordText } = require('./notebooklmPush');

const ROOT = path.resolve(__dirname, '..');
const COMPARE = path.join(ROOT, 'output', 'cron-compare');
const EDITIONS = path.join(ROOT, 'editions');
const CIVIS_JOURNAL = path.join(ROOT, 'output', 'civis-journal');
const STATE_PATH = path.join(ROOT, 'output', 'article-delivery-state.json');

function arg(name, fallback) {
  const hit = process.argv.find(a => a.startsWith(name + '='));
  if (hit) return hit.split('=')[1];
  const i = process.argv.indexOf(name);   // pipeline.121: "--hours 24" as well as "--hours=24"
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const DRY = process.argv.includes('--dry-run');
// pipeline.121 (agy 2026-11-29 #6): the runs are Mon-Fri 18:45, Sat 16:30 and Sun 12:45 — gaps of 20 to 30 hours — and
// an 8-hour look-back missed whatever staged in a gap (a Tamsin piece C116, two lore pieces). The delivered-state file is
// what stops a repeat, so the look-back can cover the longest gap with room.
const HOURS = Number(arg('--hours', 48)) || 48;

function loadState() {
  try { return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8')); } catch (_) { return { delivered: {} }; }
}
function saveState(state) {
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + '\n');
}

// `sports_c104_p-slayer_packet-v2_...` → { desk: 'sports', cycle: '104', persona: 'p-slayer' }
function parseStem(base) {
  const m = base.match(/^([a-z-]+?)_c(\d+)_([a-z0-9-]+)_/i);   // a desk key may carry a hyphen (undocked-digest)
  return m ? { desk: m[1], cycle: m[2], persona: m[3] } : { desk: '?', cycle: '?', persona: base };
}

function bylineFor(file, fallbackPersona) {
  // staged sidecar carries the byline; flagged drafts fall back to the persona slug.
  // S492: the sidecar is now suffix-paired with its .md (was a fixed name that
  // got overwritten by a desk's later same-cycle filing) — swap extension only.
  const sidecar = file.replace(/\.md$/, '.json');
  try {
    const side = JSON.parse(fs.readFileSync(sidecar, 'utf8'));
    if (side.byline) return side.byline;
  } catch (_) { /* no sidecar */ }
  return fallbackPersona.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function flagLines(file) {
  const own = path.basename(file).replace(/\.md$/, '');
  const stem = own.replace(/-\d{3,4}$/, '');
  // a suffixed draft's own flags first; the plain name holds the newest filing's (overwritten per filing)
  const flagFile = [own, stem].map(s => path.join(path.dirname(file), s + '.flags.json')).find(f => fs.existsSync(f)) ||
    path.join(path.dirname(file), stem + '.flags.json');
  try {
    const data = JSON.parse(fs.readFileSync(flagFile, 'utf8'));
    const flags = Array.isArray(data.flags) ? data.flags : [];
    if (!flags.length && data.summary) return [data.summary];
    return flags.map(f => (f.severity ? '[' + f.severity + '] ' : '') + (f.issue || f.claim || ''));
  } catch (_) { return []; }
}

// Reader copy: article prose only — one definition in lib/articleIntake.
const { readerCopy } = require('../lib/articleIntake');

// The journal that rides a Pulse is the one written for that Pulse's Cycle: a
// skipped week sends nothing, never an older entry. Both halves of the pair
// must be there and the record must say it is that Cycle's.
function journalFor(dir, cycle) {
  const name = 'civis_journal_c' + cycle + '.md';
  const record = path.join(dir, 'civis_journal_c' + cycle + '.json');
  if (!fs.existsSync(path.join(dir, name)) || !fs.existsSync(record)) return null;
  try { if (Number(JSON.parse(fs.readFileSync(record, 'utf8')).cycle) !== Number(cycle)) return null; }
  catch (_) { return null; }
  return name;
}

async function post(content, filePath, state, key) {
  if (DRY) { console.log('(dry-run) would post: ' + key); return; }
  const ok = filePath ? await sendDiscordFile(filePath, content) : await sendDiscordText(content);
  if (ok) { state.delivered[key] = new Date().toISOString(); saveState(state); }
  else console.log('NOT delivered (Discord refused; the next run retries): ' + key);
  return !!ok;
}

async function main() {
  const cutoff = Date.now() - HOURS * 3600e3;
  const state = loadState();
  const scratch = fs.mkdtempSync(path.join(require('os').tmpdir(), 'articles-'));
  let posted = 0;

  const dirs = [
    { dir: path.join(COMPARE, 'staged'), label: '✅ PUBLISHED-TRACK', re: /\.staged(?:-\d{3,4})?\.md$/ },
    { dir: path.join(COMPARE, 'flagged'), label: '🚫 GATE-FLAGGED', re: /(?<!\.flags)\.md$/ },
  ];
  for (const spec of dirs) {
    if (!fs.existsSync(spec.dir)) continue;
    for (const name of fs.readdirSync(spec.dir).sort()) {
      const file = path.join(spec.dir, name);
      if (!spec.re.test(name)) continue;
      if (fs.statSync(file).mtimeMs < cutoff) continue;
      if (state.delivered[name]) continue;
      const meta = parseStem(name);
      const byline = bylineFor(file, meta.persona);
      const lines = [
        spec.label + ' — **' + byline + '** | ' + meta.desk + ' desk | C' + meta.cycle,
      ];
      if (spec.label.includes('FLAGGED')) {
        const flags = flagLines(file);
        for (const f of flags.slice(0, 5)) lines.push('> gate: ' + f.slice(0, 300));
        if (!flags.length) lines.push('> gate: (no findings recorded)');
      }
      const copyPath = path.join(scratch, name.replace(/\.staged(-\d{3,4})?\.md$/, '.md'));
      fs.writeFileSync(copyPath, readerCopy(fs.readFileSync(file, 'utf8')) + '\n');
      if (await post(lines.join('\n'), copyPath, state, name) || DRY) { posted++; console.log('delivered: ' + name); }
    }
  }

  const pulseCycles = [];
  if (fs.existsSync(EDITIONS)) {
    for (const name of fs.readdirSync(EDITIONS).sort()) {
      const pulse = /^cycle_pulse_c(\d+)\.txt$/.exec(name);
      if (!pulse) continue;
      const file = path.join(EDITIONS, name);
      if (fs.statSync(file).mtimeMs < cutoff) continue;
      pulseCycles.push(Number(pulse[1]));
      if (state.delivered[name]) continue;
      if (await post('🗞️ **THE CYCLE PULSE — the week\'s edition** (`' + name + '`)', file, state, name) || DRY) { posted++; console.log('delivered: ' + name); }
    }
  }

  for (const cycle of pulseCycles) {
    const name = journalFor(CIVIS_JOURNAL, cycle);
    if (!name) console.log('Civis Journal absent for C' + cycle + '; skipping');
    else if (!state.delivered[name]) {
      if (await post('📓 **CIVIS SYSTEMS JOURNAL — Elias Varek** (`' + name + '`)',
        path.join(CIVIS_JOURNAL, name), state, name) || DRY) { posted++; console.log('delivered: ' + name); }
    }
  }

  console.log(posted ? posted + ' item(s) delivered' : 'nothing new to deliver');
  try { fs.rmSync(scratch, { recursive: true, force: true }); } catch (_) { /* a temp dir */ }
}

if (require.main === module) {
  main().catch(e => { console.error('deliver-articles failed: ' + e.message); process.exit(1); });
}

module.exports = { journalFor };
