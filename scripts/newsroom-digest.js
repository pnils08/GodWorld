#!/usr/bin/env node
/**
 * Newsroom Morning Digest — scripts/newsroom-digest.js
 *
 * Phase 2.3 (2026-07-24): the "release to Mike the next day" step of the
 * three-wake cadence. Scans output/cron-compare/ for the last --hours (default
 * 36) of newsroom artifacts — angle reads, quote packets, wake/run records —
 * and emits ONE markdown digest for morning review. Nothing here publishes;
 * it's a review surface over the probation wall (samples/staged/flagged).
 *
 * Usage:
 *   node scripts/newsroom-digest.js [--hours=36] [--out=output/cron-compare/digest-YYYY-MM-DD.md]
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const COMPARE = path.join(ROOT, 'output', 'cron-compare');

function arg(flag, def) {
  const i = process.argv.indexOf(flag);
  if (i !== -1 && process.argv[i + 1]) return process.argv[i + 1];
  const eq = process.argv.find(a => a.startsWith(flag + '='));
  return eq ? eq.slice(flag.length + 1) : def;
}
const HOURS = parseInt(arg('--hours', '36'), 10) || 36;   // pipeline.121: a bad --hours is the default, not an empty digest
const cutoff = Date.now() - HOURS * 3600e3;

function recentJson(dir, suffix) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => f.endsWith(suffix))
    .map(f => path.join(dir, f))
    .filter(p => fs.statSync(p).mtimeMs >= cutoff)
    .sort((a, b) => fs.statSync(a).mtimeMs - fs.statSync(b).mtimeMs)   // oldest first, so a seat's newest record is the one kept
    .map(p => { try { return { file: p, json: JSON.parse(fs.readFileSync(p, 'utf8')) }; } catch (_) { return null; } })
    .filter(Boolean);
}

const angles = recentJson(COMPARE, 'angle.json');
const packets = recentJson(COMPARE, 'packet.json');
const wakes = recentJson(COMPARE, 'wake.json').concat(recentJson(COMPARE, 'run.json'));

// group by desk+cycle+reporter (persona slug, else fan-out reporter, else byline)
const desks = {};
for (const { json } of angles.concat(packets, wakes)) {
  const who = json.persona || (json.reporter && json.reporter.name) ||
    (json.byline && json.byline.name) || null;
  const key = (json.desk || '?') + ' c' + (json.cycle || '?') + (who ? ' [' + who + ']' : '');
  desks[key] = desks[key] || {};
  if (json.stage === 'angle') desks[key].angle = json;
  else if (json.stage === 'report') desks[key].packet = json;
  else if (json.disposition) desks[key].wake = json;
}

const L = [];
const datestamp = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }) /* Central, as the crons date (pipeline.121) */;
L.push('# Newsroom digest — ' + datestamp + ' (last ' + HOURS + 'h)');
L.push('');
L.push('Review surface only. Samples/staged are behind the probation wall — nothing here is canon until the Saturday compile.');
L.push('');

const keys = Object.keys(desks).sort();
if (!keys.length) {
  L.push('_No newsroom activity in the window._');
}
for (const k of keys) {
  const d = desks[k];
  L.push('## ' + k);
  if (d.angle && d.angle.angleRead) {
    L.push('- **Angle (' + d.angle.angleRead.name + '):** "' + String(d.angle.angleRead.text).replace(/\s+/g, ' ').slice(0, 220) + '..."');
  } else if (d.angle) {
    L.push('- **Angle:** (no persona read — ' + d.angle.laneEntries + ' lane entries)');
  }
  if (d.packet) L.push('- **Report:** ' + d.packet.quotesLanded + '/' + d.packet.quotesRequested + ' citizen quotes landed');
  if (d.wake) {
    const w = d.wake;
    const gate = w.disposition === 'ungated-sample' ? 'ungated (sample)' :
      (w.rheaPass === true ? 'RHEA PASS' : w.rheaPass === false ? 'RHEA FLAGGED (' + (w.rheaFlagCount != null ? w.rheaFlagCount : '?') + ' flags)' : 'no verdict');
    L.push('- **Write:** ' + (w.byline ? w.byline.name : '?') + ' → **' + String(w.disposition).toUpperCase() + '** · gate: ' + gate + (w.article ? ' · `' + w.article + '`' : ''));
    if (w.selfRecord) L.push('  - self-record: ' + (w.selfRecord.recorded ? 'filed to reporter page' : 'fallback (' + w.selfRecord.reason + ')'));
  }
  if (!d.wake && (d.angle || d.packet)) L.push('- **Write:** pending (stage artifacts only)');
  L.push('');
}

// ── Civic section (civic.15 Task 4.1, S344) — review surface over the Sunday
// chain + Mon-Thu datawakes. Dry-run era: shows what WOULD have applied.
const CIVIC = path.join(ROOT, 'output', 'cron-civic');
const civicCloses = recentJson(CIVIC, '.json').filter(x => /close_c\d+\.json$/.test(x.file));
const civicGates = recentJson(CIVIC, '.json').filter(x => /gate_c\d+\.json$/.test(x.file));
const civicWakes = recentJson(path.join(CIVIC, 'datawake'), '.json');
if (civicCloses.length || civicGates.length || civicWakes.length) {
  L.push('## Civic (cron chain)');
  for (const { json: c } of civicCloses) {
    L.push('- **Sunday chain c' + c.cycle + ':** ' + (c.expected || []).length + ' voices · clerk ' + c.clerk + ' · gate ' + (c.gatePass ? 'PASS' : 'BLOCKED') + ' · ' + (c.applied ? 'APPLIED to tracker' : 'DRY — staged, no sheet write'));
    if (!c.applied) {
      const dDir = path.join(ROOT, 'output', 'city-civic-database', 'initiatives');
      if (fs.existsSync(dDir)) {
        for (const slug of fs.readdirSync(dDir)) {
          try {
            const d = JSON.parse(fs.readFileSync(path.join(dDir, slug, 'decisions_c' + c.cycle + '.json'), 'utf8'));
            const tu = d.trackerUpdates || {};
            L.push('  - would apply: ' + (d.initiativeId || slug) + ' → ' + (tu.ImplementationPhase || '(no phase move)') + (tu.MilestoneNotes ? ' · "' + String(tu.MilestoneNotes).slice(0, 90) + '"' : ''));
          } catch (_) { /* no decisions file for this initiative this cycle */ }
        }
      }
    }
  }
  for (const { json: g } of civicGates) {
    if (g.pass === false) L.push('- **Gate BLOCK c' + g.cycle + ':** ' + (g.failures || []).map(f => '[' + f.check + '] ' + String(f.detail).slice(0, 90)).join(' · '));
  }
  for (const { json: w } of civicWakes.filter(x => x.json && x.json.statement)) {
    L.push('- **Datawake ' + w.date + ':** ' + w.holder + ' (' + w.title + ') — "' + String(w.numberMoved || w.statement).slice(0, 110) + '"' + (w.action ? ' · action: ' + String(w.action).slice(0, 80) : ''));
  }
  L.push('');
}

const outPath = path.resolve(ROOT, arg('--out', path.join('output', 'cron-compare', 'digest-' + datestamp + '.md')));
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, L.join('\n'));
console.log('digest → ' + path.relative(ROOT, outPath) + ' (' + keys.length + ' desk-cycles, window ' + HOURS + 'h)');
