// engine.409 (ruled 2026-12-14: work lines only for workers) — the twelve coded lines found reaching citizens with no job.
// Real calls where the function stands alone (the youth picker, the injury cause); the five in-loop gates by their code.
// Run: node scripts/engine409WorkLinesForWorkers.test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let passed = 0, failed = 0;
const ok = (c, n, d) => { if (c) { passed++; console.log('  ok   ' + n); } else { failed++; console.log('  FAIL ' + n + (d !== undefined ? ' — ' + d : '')); } };

// D — the youth picker: a college youth with no job never draws the campus-job line; with a job it stays in the pool
{
  const sb = { Logger: { log() {} }, console }; vm.createContext(sb);
  for (const f of ['utilities/workLines.js', 'phase05-citizens/runYouthEngine.js']) vm.runInContext(R(f), sb, { filename: f });
  const campus = (t) => /campus job|on the clock/i.test(String(t));
  const type = Object.keys(sb.YOUTH_TEXTURE_POOLS.college || {}).find(k => (sb.YOUTH_TEXTURE_POOLS.college[k] || []).some(campus));
  ok(!!type, 'D: the college pools carry the campus-job line (type ' + type + ')');
  const drawsNo = new Set(), drawsYes = new Set();
  for (let i = 0; i < 2000; i++) { const r = () => (i % 1000) / 1000; drawsNo.add(sb.pickYouthEvent_(type, r, 'college', false)); drawsYes.add(sb.pickYouthEvent_(type, r, 'college', true)); }
  ok(![...drawsNo].some(campus), 'D: no job → never the campus-job line', [...drawsNo].filter(campus).join(' | '));
  ok([...drawsYes].some(campus), 'D: with a job → the campus-job line can be drawn');
}

// G — the injury cause: works === false never names a workplace accident; works true / absent can
{
  const sb = { Logger: { log() {} }, console }; vm.createContext(sb);
  vm.runInContext(R('phase04-events/generationalEventsEngine.js'), sb, { filename: 'gen' });
  const causes = (works) => { const out = new Set(); for (let i = 0; i < 50; i++) { const v = i / 50; sb.rand_ = () => v; out.add(sb.buildAdmissionCause_({}, 'injured', null, null, works)); } return out; };
  ok(![...causes(false)].includes('a workplace accident'), 'G: no work → never "a workplace accident"');
  ok([...causes(true)].includes('a workplace accident') && [...causes(undefined)].includes('a workplace accident'), 'G: works / unknown → the cause is offered as before');
  ok(causes(false).size === 3, 'G: the three other causes remain', [...causes(false)].join(' | '));
}

// A, B — the event generator: the gate sits where the pool is built, from worksAtAll_ / workLineFits_
{
  const g = R('phase05-citizens/generateCitizensEvents.js');
  ok(/var works409 = worksAtAll_\(empCell409, occupation, status, null, unempCell409\);/.test(g) && /var coworkers409 = workLineFits_\(empCell409, occupation, status, null, unempCell409\);/.test(g), 'A/B: works409 / coworkers409 read from the two work rules');
  ok(/var nbhdStatePool = neighborhoodStatePool_\(neighborhood\);\s*\/\/[^\n]*\n\s*if \(!works409\) nbhdStatePool = nbhdStatePool\.filter\(function \(e\) \{ return \(e\.tags \|\| \[\]\)\.indexOf\('act:shift'\) < 0; \}\);/.test(g), 'A: the crime carry drops the act:shift line for a citizen without work');
  ok(/counted the register twice before closing up, just in case",\s*\["source:nbhdState", "state:watchful", "act:shift"\]/.test(g), 'A: the register line still carries act:shift (the tag the gate reads)');
  ok(/if \(mediaEvent && mediaEvent\.text && \(\(\/\\bcoworkers\?\\b\/i\.test\(mediaEvent\.text\) && !coworkers409\) \|\| \(\/\\bto work\\b\/i\.test\(mediaEvent\.text\) && !works409\)\)\) mediaEvent = null;/.test(g), 'B: the game-week coworker / to-work lines are dropped without the workplace / work');
  const m = R('phase07-evening-media/mediaFeedbackEngine.js');
  // engine.393 (on main 12-14) took the game-week lines out of the coded media pools into the line library, where each
  // carries lifestate=working (+ an employer class); the gate here stays as the backstop for any coded line left
  ok(!/"wore team colors to work for the big game"/.test(m) && !/"discussed the game with coworkers"/.test(m), 'B: the coded media pools no longer carry the game-week work lines (engine.393 moved them to the library)');
  ok(/\bto work\b/i.test('wore team colors to work for the big game') && /\bcoworkers?\b/i.test('discussed the game with coworkers'), 'B: the patterns match those words');
}

// C — education: the three lines kept from anyone without work (worksAtAll_), not only the out-of-work
{
  const e = R('phase05-citizens/runEducationEngine.js');
  ok(/var works409 = \(typeof worksAtAll_ === 'function'\)\s*\? worksAtAll_\(/.test(e) && /if \(!works409\) \{\s*pool = workLinePool_\(pool, false, false\)\.filter\(function \(t\) \{ return !\/\\bon the job\\b\|\\bcommute\\b\/i\.test\(String\(t\)\); \}\);/.test(e), 'C: the filter runs for anyone without work');
}

// E — conduct: the take-credit resist line only with a workplace; both resist draws read the filtered pool
{
  const c = R('phase05-citizens/runConductEngine.js');
  ok(/var resistPoolC = fits380 \? resistPool : resistPool\.filter\(function \(t\) \{ return !\/someone's work\/\.test\(t\); \}\);/.test(c), 'E: resistPoolC drops the take-credit line without a workplace');
  ok((c.match(/resistPoolC\[Math\.floor\(cRng\(\) \* resistPoolC\.length\)\]/g) || []).length === 2 && !/resistPool\[Math\.floor/.test(c), 'E: both resist draws read resistPoolC (one roll each, as before)');
}

// F — household: the two shift / work hospital lines only where someone in the household works
{
  const h = R('phase05-citizens/runHouseholdEngine.js');
  ok(/var WORK_SHIFT_LINE_409 = \/juggled shifts\|between work and\/;/.test(h), 'F: the pattern names the two lines');
  ok(/juggled shifts/.test('the household juggled shifts to cover the hospital stay') && /between work and/.test('the family traded hospital visits between work and school runs') && !/juggled shifts|between work and/.test('the family kept vigil at the hospital'), 'F: the pattern takes those two and leaves the vigil line');
  ok(/if \(!\(hk409r \? hhWorks409\[hk409r\] : works409\(row\)\)\) \{/.test(h), 'F: the household rule reads any member at work, else the citizen');
}

// agy e409 #2: a no-job title is no job — real calls on the shared rule
{
  const sb = { Logger: { log() {} }, console }; vm.createContext(sb);
  vm.runInContext(R('utilities/workLines.js'), sb, { filename: 'workLines' });
  ok(sb.workLineFits_('', 'student', 'Active', 20, '') === false && sb.worksAtAll_('', 'Student', 'Active', 20, '') === false, 'no-job title: an adult student with no employer has no work line');
  ok(sb.workLineFits_('', 'Waterfront Resident', 'Active', 40, '') === false, 'no-job title: a resident');
  ok(sb.workLineFits_('', 'Former MUBA player, Hall of Famer', 'Active', 55, '') === true, 'R11 stands: an Active Hall of Famer keeps the lines (Status trusted over the title)');
  ok(sb.workLineFits_('', 'Barista', 'Active', 30, '') === true && sb.workLineFits_('BIZ-00001', 'student', 'Active', 20, '') === true, 'a titled adult with a job title keeps R2a; a student with an employer keeps the job');
}
// agy e409 #1: the household map skips members gone from the city
{
  const h = R('phase05-citizens/runHouseholdEngine.js');
  ok(/if \(st409 === 'traded' \|\| st409 === 'pending' \|\| st409 === 'inactive'\) continue;/.test(h), 'F: a traded / pending / inactive member does not count as working for the house');
}

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
