// pipeline.131 Cut 5 live read (plan §Live pass criteria). Read-only; no model call.
// node output/research-build/2026-12-09-p131-cut5-read/read.js [YYYY-MM-DD]   (default: today, local)
// Morning: every angle file written that day — plan targets, card on Active-BIZ only, week on candidates, Voices none,
// faith / liaison weeks carry no program name, slice kit stamp. Both: the fan-out closing lines and tokens per piece from the log.
const fs = require('fs'), path = require('path');
const R = '/root/GodWorld', CC = path.join(R, 'output/cron-compare');
const day = process.argv[2] || new Date().toLocaleDateString('en-CA');
const jl = f => { try { return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (_) { return null; } }).filter(Boolean); } catch (_) { return []; } };
const snap = new Map(jl(path.join(R, 'output/simulation_ledger_snapshot.jsonl')).map(r => [String(r.POPID).toUpperCase(), r]));
const biz = new Set(jl(path.join(R, 'output/beats/Business_Ledger.jsonl')).map(b => String(b.BIZ_ID).trim()));
const progs = jl(path.join(R, 'output/beats/Community_Programs.jsonl')).map(p => String(p.Name || '').trim()).filter(n => n.length > 4);
const activeBiz = pop => { const r = snap.get(String(pop).toUpperCase()); return !!r && String(r.Status).trim().toUpperCase() === 'ACTIVE' && biz.has(String(r.EmployerBizId || '').trim()); };
const NO_PROG = /elliot-graye|maria-keen/;
const sameDay = iso => iso && new Date(iso).toLocaleDateString('en-CA') === day;
let fails = 0; const fail = m => { fails++; console.log('  FAIL ' + m); };
console.log('== angles on ' + day);
for (const f of fs.readdirSync(CC).filter(f => /_angle\.json$/.test(f))) {
  let a; try { a = JSON.parse(fs.readFileSync(path.join(CC, f), 'utf8')); } catch (_) { continue; }
  if (!sameDay(a.ranAt)) continue;
  const seat = a.persona || f;
  const plan = a.angleRead && a.angleRead.plan;
  const tg = plan && Array.isArray(plan.targets) ? plan.targets.length : null;
  const c = (a.inputPacket && a.inputPacket.exposure && a.inputPacket.exposure.candidates) || [];
  const carded = c.filter(x => x.work), weeks = c.filter(x => Array.isArray(x.week) && x.week.length);
  const wrongCard = carded.filter(x => !activeBiz(x.pop)).length, missedCard = c.filter(x => !x.work && activeBiz(x.pop)).length;
  console.log(`${seat}: targets ${tg} · candidates ${c.length} · carded ${carded.length} (wrong ${wrongCard}, missed ${missedCard}) · with week ${weeks.length} · kit ${a.beatSlice && a.beatSlice.kitVersion || '-'}`);
  if (tg === null) fail(seat + ': plan did not parse');
  if (wrongCard) fail(seat + ': card on a non-Active-BIZ person');
  if (/ines-sorensen/.test(seat) && (carded.length || weeks.length)) fail('Voices carries a card or week');
  if (NO_PROG.test(seat)) {
    const txt = JSON.stringify(weeks.map(x => x.week));
    const hit = progs.filter(n => txt.includes(n));
    if (hit.length) fail(seat + ': program name in a week — ' + hit.join(', '));
  }
}
console.log('== slices (kit stamp; KIT-2 = Cut 5)');
for (const f of fs.readdirSync(CC).filter(f => /_slice_c\d+\.json$/.test(f))) {
  const st = fs.statSync(path.join(CC, f)); if (st.mtime.toLocaleDateString('en-CA') !== day) continue;
  let s; try { s = JSON.parse(fs.readFileSync(path.join(CC, f), 'utf8')); } catch (_) { continue; }
  console.log('  ' + f + ': ' + (s.kitVersion || '(none)') + (s.workCard === false ? ' workCard:false' : ''));
}
console.log('== log (closing lines, tokens per piece)');
const log = fs.readFileSync(path.join(R, 'logs/newsroom-fanout.log'), 'utf8').split('\n');
let on = false;
for (const l of log) {
  const m = l.match(/^\[run\] (\d{4}-\d\d-\d\dT[\d:.]+Z)/); if (m) on = sameDay(m[1]);
  if (!on) continue;
  if (/^=== fan-out/.test(l) || /^tokens: \d+ in/.test(l) || /\[writer\] cost:/.test(l) || /^\[run\].*(persona|seat)/i.test(l)) console.log('  ' + l.slice(0, 200));
}
console.log(fails ? `\n${fails} FAIL(s)` : '\nno fails in the mechanical checks (gate flags and plan form still read by hand)');
