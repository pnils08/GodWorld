'use strict';
/**
 * lib/recentlyProfiled.js — who the paper has just written about, so the next reporter picks someone else (builder
 * 2026-12-19, "yes": four pieces in three days landed on Beverly and Robert Hayes, two of them by different seats).
 *
 * recentlyProfiled(root, cycle, { slug, now }) -> [{ popid, name, by, head }]
 *   The one person each piece staged in the last DAYS days is about: the named citizen its body names most, at least
 *   MIN_NAMED times. Officials quoted on a piece about someone else never count. Sports and UNDOCKED pieces do not
 *   count: their people are the beat.
 * withRecentlyProfiled(slice, rows) -> the slice with one line at the head of its record. The line informs the pick;
 *   it removes no one from the record.
 */
const fs = require('fs');
const path = require('path');

const DAYS = 4;
const MIN_NAMED = 4;
const NOT_COUNTED = /^(sports|undocked)/i;

function readJson(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (_) { return null; } }
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function subjectOf(body, names) {
  let best = null;
  for (const n of names) {
    const last = String(n.name || '').trim().split(/\s+/).pop();
    if (!n.popid || !last || last.length < 2) continue;
    const count = (body.match(new RegExp('\\b' + esc(last) + '\\b', 'g')) || []).length;
    if (count >= MIN_NAMED && (!best || count > best.count)) best = { popid: String(n.popid).toUpperCase(), name: n.name, count };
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

function withRecentlyProfiled(slice, rows) {
  if (!slice || slice.empty || !slice.prewrite || !Array.isArray(slice.prewrite.anchorFacts) || !rows.length) return slice;
  const text = 'The paper wrote about these people in the last few days; pick someone else to build a piece on: ' +
    rows.map((r) => r.name + ' (' + r.by + (r.head ? ', "' + r.head + '"' : '') + ')').join('; ');
  const fact = { text, src: 'output/cron-compare/staged (the last ' + DAYS + ' days)' };
  const p = slice.prewrite;
  return Object.assign({}, slice, {
    facts: [fact].concat(slice.facts || []),
    prewrite: Object.assign({}, p, { anchorFacts: [text].concat(p.anchorFacts), evidence: [fact].concat(p.evidence || []), factCap: (p.factCap || 12) + 1 })
  });
}

module.exports = { recentlyProfiled, withRecentlyProfiled, subjectOf, DAYS };
