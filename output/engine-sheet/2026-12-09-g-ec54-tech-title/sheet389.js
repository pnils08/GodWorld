// engine.389 Task 1 — renders titlesheet389.json + recs389.js + c120floors.json into titlesheet389.md for the builder.
// Read-only. Pay is shown in $k. "After landing" = what the first fire after the build would write, against what the
// fire would write with the table as it stands (floors raise only, so a lower band moves nobody's current pay).
const fs = require('fs');
const o = require('./titlesheet389.json'), R = require('./recs389.js'), C = require('./c120floors.json');
const c120 = {}; C.forEach(m => { c120[m.pop] = m; });
const k = n => (n == null ? '—' : (Math.round(n / 100) / 10) + 'k');
const rng = a => { const v = a.filter(x => x != null); if (!v.length) return '—'; const lo = Math.min(...v), hi = Math.max(...v); return lo === hi ? k(lo) : k(lo) + '–' + k(hi); };
const B = o.bands, band = f => f && B[f] ? k(B[f].min) + '–' + k(B[f].max) : '';
const working = p => !/retired|deceased|inactive/i.test(p.status);
function row(s) {
  const r = R[s.title] || ['open', null, 'no suggestion written'];
  const target = r[0] === 'class' ? '2041-Specific' : (r[1] || s.fieldNow);
  const opt = s.options.find(x => x.field === target);
  const ppl = s.people.map(p => p.name + (working(p) ? '' : ' (' + p.status.toLowerCase() + ')')).join(', ');
  const moves = opt ? opt.people.filter(x => x.nextFireUnder > x.nextFireNow).map(x => { const p = s.people.find(y => y.pop === x.pop); return p.name.split(' ')[0] + ' ' + k(x.nextFireNow) + '→' + k(x.nextFireUnder); }) : [];
  const c = s.people.filter(p => c120[p.pop]).map(p => p.name.split(' ')[0] + ' ' + k(c120[p.pop].from) + '→' + k(c120[p.pop].to));
  return { kind: r[0], line: '| ' + [s.title, ppl, '"' + s.word + '"', s.fieldNow, target === s.fieldNow ? 'keep' : '**' + target + '**', rng(s.people.map(p => working(p) ? p.income : null)),
    rng(s.people.map(p => p.priceNow)) + (target !== s.fieldNow && opt ? ' → ' + rng(opt.people.map(x => x.price)) : ''), moves.join('; ') || '—', c.join('; ') || '', r[2] || ''].join(' | ') + ' |' };
}
const rows = o.sheet.map(row);
const head = '| Title | People | Word that placed it | Field now | Suggested | Pay now | Job price now → under suggestion | Pay moves after the build | Sunday C120 raise (already coming) | Why |\n|---|---|---|---|---|---|---|---|---|---|';
const sect = (kind, title, blurb) => { const rs = rows.filter(r => r.kind === kind); return '## ' + title + ' (' + rs.length + ')\n\n' + blurb + '\n\n' + head + '\n' + rs.map(r => r.line).join('\n') + '\n'; };
const md = [
  '# engine.389 title sheet — every job title the people-title table places where the person\'s own record points elsewhere',
  '',
  'engine-sheet, 2026-12-09, from the live sheets (C119 plus the 12-08 stage edits). Scripts: `titlesheet389.js` (screens and prices), `c120floors.js` (what Sunday\'s fire writes), `recs389.js` (the suggestions), this file from `sheet389.js`. Read-only; nothing written to a sheet.',
  '',
  '**How to read it.** The table gives each title a field; the field sets the pay band a new hire, a role change or a mint is priced in, and the band the weekly pay floor checks. Two screens found these titles: the person\'s own first skill tag names another field, or their employer\'s trade does. A suggestion is engine-sheet\'s read of the record, for the builder to approve or change; every title not listed keeps its field. The table places ' + o.tablePlacedTitles + ' titles on ' + o.tablePlacedRows + ' people; ' + o.candidates + ' titles on ' + o.sheet.reduce((a, s) => a + s.people.length, 0) + ' people are here.',
  '',
  '**Pay.** The weekly floors only raise. A title moved to a lower band keeps everyone\'s current pay and prices only new jobs; a title moved to a higher band can raise someone at the first fire after the build ("Pay moves after the build"). The build lands after C121, so Sunday\'s C120 raises (last column, from the 12-08 stage edits) happen under today\'s table first and stay.',
  '',
  '**Bands ($k, min–max):** ' + Object.entries(B).map(([f, v]) => f + ' ' + band(f)).join(' · '),
  '',
  sect('fix', 'The word caught the wrong job', 'The title\'s own record (tag, employer, or the title read whole) places it in one field; a loose word in the table put it in another.'),
  sect('class', 'The 2041 jobs', 'Each carries the tag "2041-Specific", which the catalog prices at its own band (105–175k); the table reads them as Tech (145–245k). Most of these people already earn above both bands. One ruling for the class.'),
  sect('open', 'The record points two ways', 'Tag and employer (or the title itself) disagree; the suggestion is a lean, not a reading.'),
  sect('keep', 'The table\'s field stands', 'The screen fired on the tag\'s band class (Trades, The Vulnerable — same field, lower band) or on the employer\'s trade (the courts read as Professional), not on a misread title.'),
  '## Entry jobs (the settlement list)',
  '',
  'When a young person settles into a first job, the engine picks an entry title from a list kept by field. These ' + o.settle.length + ' are listed under one field but the table places them elsewhere or nowhere. Suggestion: each goes in the field the engine lists it under (the engine\'s own intent; no person\'s record involved).',
  '',
  '| Title | Listed under | Placed now by | Priced now | Priced under its listed field |\n|---|---|---|---|---|',
  ...o.settle.map(s => '| ' + [s.title, s.listedUnder + ' (' + s.band + ')', s.placedBy + (s.placed ? ' → ' + s.placed : ' → nothing'), k(s.priceNow), k(s.priceUnderListed)].join(' | ') + ' |'),
  '',
  '## Generic_Citizens',
  '',
  'One occupation the table places: ' + o.generic.map(g => g.occ + ' (' + g.n + ', "' + g.word + '" → ' + g.field + ', employer agrees)').join('; ') + '. Nothing to rule.',
  ''
].join('\n');
fs.writeFileSync('titlesheet389.md', md);
console.log('wrote titlesheet389.md', md.length, 'chars;', JSON.stringify(rows.reduce((a, r) => (a[r.kind] = (a[r.kind] || 0) + 1, a), {})));
