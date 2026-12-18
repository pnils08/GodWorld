// engine.413 Leg 2 bench read (local snapshots; one arm, youthTextureOnlyOn = 1, C121 then C122). node read.js
// Reads: (1) rows aged 5-17 take no line from the six adult pools (relationship, hood, micro, household engine,
// rent / hood pressure, settled-in) — log and cell; (2) they still take youth-engine lines, and their bond / shared /
// other lines are listed; (3) adults still take the six pools' lines; (4) under-5 rows still clean (Leg 1 holds);
// (5) 0 new Engine_Errors.
const fs = require('fs'), zlib = require('zlib');
const FULL = '/tmp/claude-0/s/187559460909/scratchpad/e413l2-snaps';
const load = (l, t) => { const f = FULL + '/' + l + '/' + t + '.json.gz'; return fs.existsSync(f) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(f))) : null; };
const objs = v => v ? v.slice(1).map(r => Object.fromEntries(v[0].map((h, i) => [h, r[i] === undefined ? '' : r[i]]))) : [];
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const errs = l => objs(load(l, 'Engine_Errors')).filter(r => !/Checkpoint|checkpoint|Resum/.test(JSON.stringify(r))).length;
const SIMYEAR = 2042;
const head = t => String(t || '').split('|')[0];
const isYouth = t => /\|youth-/.test(String(t));
// the six adult pools, by the tag head they write (youth-engine lines carry |youth- and are never counted here)
const ADULT = (tag, text) => !isYouth(tag) && (/^(Relationship|Neighborhood|Background|Holiday|Household|Friction)/.test(head(tag)) ||
  (/^Community/.test(head(tag))) || /^ten weeks in /.test(String(text)));
// the cell keeps only the lead tag (no |youth- marker): Community is shared with the youth engine, so the cell
// read leaves it to the log read
const CELL_ADULT = (tag, text) => /^(Relationship|Neighborhood|Background|Holiday|Household|Friction|Strain)/.test(head(tag)) || /^ten weeks in /.test(String(text));
const age = r => Number(r.BirthYear) > 0 ? SIMYEAR - Number(r.BirthYear) : null;

const A = process.env.ARM || 'c';
const pre = A + '-c121-pre';
const led0 = objs(load(pre, 'Simulation_Ledger'));
const ageOf = Object.fromEntries(led0.map(r => [r.POPID, age(r)]));
const minors = led0.filter(r => { const a = age(r); return a !== null && a >= 5 && a < 18; });
console.log('rows aged 5-17 on the bench:', minors.length);

['121', '122'].forEach(cy => {
  const post = A + '-c' + cy + '-post', before = cy === '121' ? pre : A + '-c121-post';
  console.log('\n══ C' + cy);
  const log = objs(load(post, 'LifeHistory_Log')).filter(r => String(r.Cycle) === cy);
  const onMinor = log.filter(r => { const a = ageOf[r.POPID]; return a !== null && a >= 5 && a < 18; });
  // agy 12-18 #2: an allow-list, not a deny-list — every 5-17 line is the youth engine's, a bond line, a shared
  // moment, or something that happened to them (care, health, a move, chaos, the paper, intake)
  const STAYS = /^(Relocation|Care|Health|Hospital|Recovering|Recovery|Advancement|Birth|Death|Heritage|Chaos|Media|Intake|IntakeEdit|Emergence|Injury|Illness)/;
  const allowed = r => isYouth(r.EventTag) || /source:familyLife/.test(r.EventTag) || /^Connection/.test(r.EventTag) || STAYS.test(head(r.EventTag));
  const bad = onMinor.filter(r => ADULT(r.EventTag, r.EventText) || !allowed(r));
  ok(bad.length === 0, '(1) log: 0 adult-pool lines on 5-17 rows (' + bad.length + ')' + (bad.length ? ' ' + bad.slice(0, 5).map(r => ageOf[r.POPID] + 'y ' + head(r.EventTag) + ' ' + r.EventText).join(' / ') : ''));
  // cell: new lines in LifeHistory on minor rows
  const ledB = Object.fromEntries(objs(load(before, 'Simulation_Ledger')).map(r => [r.POPID, String(r.LifeHistory || '')]));
  const ledA = objs(load(post, 'Simulation_Ledger'));
  let cellBad = [];
  ledA.forEach(r => { const a = ageOf[r.POPID]; if (a === null || a < 5 || a >= 18) return;
    const was = ledB[r.POPID] || ''; const now = String(r.LifeHistory || '');
    const added = now.startsWith(was) ? now.slice(was.length) : now.split('\n').filter(l => was.indexOf(l) < 0).join('\n');
    added.split('\n').filter(Boolean).forEach(l => { const m = l.match(/\[([^\]]*)\]\s*(.*)$/); if (m && CELL_ADULT(m[1], m[2])) cellBad.push(a + 'y ' + l.slice(0, 100)); }); });
  ok(cellBad.length === 0, '(1) cell: 0 adult-pool lines added on 5-17 rows (' + cellBad.length + ')' + (cellBad.length ? ' ' + cellBad.slice(0, 4).join(' / ') : ''));
  const youth = onMinor.filter(r => isYouth(r.EventTag)).length;
  ok(youth > 0, '(2) 5-17 rows still take youth-engine lines: ' + youth);
  const kinds = {}; onMinor.forEach(r => { const k = isYouth(r.EventTag) ? 'youth' : /source:familyLife/.test(r.EventTag) ? 'shared moment' : /^Connection/.test(r.EventTag) ? 'bond' : head(r.EventTag); kinds[k] = (kinds[k] || 0) + 1; });
  console.log('     5-17 lines by kind:', JSON.stringify(kinds));
  const adults = log.filter(r => { const a = ageOf[r.POPID]; return a === null || a >= 18; });
  const ap = {}; adults.filter(r => ADULT(r.EventTag, r.EventText)).forEach(r => { const h = head(r.EventTag).split('-')[0]; ap[h] = (ap[h] || 0) + 1; });
  ok(Object.keys(ap).length >= 3, '(3) adults still take the adult pools: ' + JSON.stringify(ap));
  const u5 = log.filter(r => { const a = ageOf[r.POPID]; return a !== null && a < 5; });
  ok(u5.filter(r => ADULT(r.EventTag, r.EventText)).length === 0, '(4) under-5 rows: 0 adult-pool lines (' + u5.length + ' lines, ' + u5.map(r => head(r.EventTag)).join(',') + ')');
  const e0 = errs(before), e1 = errs(post);
  ok(e1 - e0 === 0, '(5) new Engine_Errors: ' + (e1 - e0));
});
console.log('\n' + (fail ? 'READ FAIL ' + fail : 'READ PASS'));
