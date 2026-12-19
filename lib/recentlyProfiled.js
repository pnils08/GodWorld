'use strict';
/**
 * lib/recentlyProfiled.js — who the paper has just written about, so the next reporter picks someone else (builder
 * 2026-12-19, "yes": four pieces in three days landed on Beverly and Robert Hayes, two of them by different seats).
 *
 * recentlyProfiled(root, cycle, { slug, now }) -> [{ popid, name, by, head }]
 *   The one person each piece staged in the last DAYS days is about: the named citizen its body names most, at least
 *   MIN_NAMED times. Officials quoted on a piece about someone else never count. Sports and UNDOCKED pieces do not
 *   count: their people are the beat.
 * noticeLine(rows) -> the line the morning plan's prompt carries, or ''. It is never put on the record: a fact on the record
 *   rides into the interviews and the write (agy 2026-12-19 #5).
 */
const fs = require('fs');
const path = require('path');

const DAYS = 4;
const MIN_NAMED = 4;
const NOT_COUNTED = /^(sports|undocked)/i;

function readJson(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (_) { return null; } }
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A person's mentions: the full name, then the first or last name alone. A surname two people in the piece share counts for
// neither (Beverly and Robert Hayes), and a surname that is part of a place or title is not the person ("West Oakland", "City Hall").
function subjectOf(body, names) {
  const people = (Array.isArray(names) ? names : []).filter((n) => n && n.popid && String(n.name || '').trim().includes(' '))
    .map((n) => { const t = String(n.name).trim().split(/\s+/); return { popid: String(n.popid).toUpperCase(), name: String(n.name).trim(), first: t[0], last: t[t.length - 1] }; });
  const one = (key, p) => !people.some((x) => x.popid !== p.popid && x[key] === p[key]);
  const count = (text, word) => (text.match(new RegExp('(?<!\\b(?:City|Town|Music)\\s)\\b' + esc(word) + '\\b(?!\\s+[A-Z])', 'g')) || []).length;
  let best = null;
  for (const p of people) {
    const full = new RegExp('\\b' + esc(p.name) + '\\b', 'g');
    const rest = people.reduce((t, x) => t.replace(new RegExp('\\b' + esc(x.name) + '\\b', 'g'), ' '), body);
    const c = (body.match(full) || []).length + (one('first', p) ? count(rest, p.first) : 0) + (one('last', p) ? count(rest, p.last) : 0);
    if (c >= MIN_NAMED && (!best || c > best.count)) best = { popid: p.popid, name: p.name, count: c };
  }
  return best;
}

function recentlyProfiled(root, cycle, opts = {}) {
  const dir = path.join(root, 'output', 'cron-compare', 'staged');
  const now = opts.now || Date.now();
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => new RegExp('_c(?:' + Number(cycle) + '|' + (Number(cycle) - 1) + ')_.*\\.staged(-\\d+)?\\.json$').test(f)); } catch (_) { return []; }
  const out = [];
  for (const f of files.sort()) {
    const j = readJson(path.join(dir, f));
    if (!j || NOT_COUNTED.test(String(j.desk || ''))) continue;
    const at = Date.parse(j.stagedAt || '');
    if (!(now - at >= 0 && now - at < DAYS * 864e5)) continue;
    let text = '';
    try { text = fs.readFileSync(path.join(dir, f.replace(/\.json$/, '.md')), 'utf8'); } catch (_) { continue; }
    const body = text.split(/^##\s+INTAKE/im)[0];
    const who = subjectOf(body, (j.intake && j.intake.names) || []);
    if (!who || who.popid === String(j.bylinePopid || '').toUpperCase()) continue;
    const head = (body.split('\n').find((l) => /^#+\s/.test(l)) || '').replace(/^#+\s*/, '').trim().slice(0, 100);
    const seen = out.findIndex((x) => x.popid === who.popid);
    if (seen >= 0) out.splice(seen, 1);
    out.push({ popid: who.popid, name: who.name, by: j.byline || j.persona, head });
  }
  return out;
}

function noticeLine(rows) {
  return (rows || []).length ? 'The paper wrote about these people in the last few days; pick someone else to build a piece on: ' +
    rows.map((r) => r.name + ' (' + r.by + (r.head ? ', "' + r.head + '"' : '') + ')').join('; ') + '.' : '';
}

module.exports = { recentlyProfiled, noticeLine, subjectOf, DAYS };
