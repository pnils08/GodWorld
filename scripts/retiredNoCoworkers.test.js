/**
 * engine.369 Cut 1 — a Retired citizen overhears no coworkers.
 * previousEveningPool_ (generateCitizensEvents.js, an inner function) offered "overheard coworkers talking about last
 * night's scene" to every citizen on a loud night. The pool is lifted from the source by brace matching and run with
 * the two names it closes over (S, makeEntry). Synthetic snapshot only. Run: node scripts/retiredNoCoworkers.test.js
 */
'use strict';
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'phase05-citizens', 'generateCitizensEvents.js'), 'utf8');
const start = src.indexOf('function previousEveningPool_(');
let i = src.indexOf('{', start), depth = 0, end = -1;
for (; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}') { depth--; if (depth === 0) { end = i + 1; break; } } }
const fnSrc = src.slice(start, end);

let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (d ? ' — ' + d : '')); } };
const build = prev => new Function('S', 'makeEntry', fnSrc + '\nreturn previousEveningPool_;')({ previousEvening: prev }, (text, tags, weight) => ({ text, tags, weight }));
const LINE = "overheard coworkers talking about last night's scene";
const texts = p => p.map(e => e.text);

// the lift is by brace count; a brace inside a string or comment would cut it short or run it on — so pin both ends
check('the pool was found in the source, whole and alone', start > 0 && end > start && /noCoworkers/.test(fnSrc) &&
  (fnSrc.match(/\bfunction [A-Za-z_]+\(/g) || []).length === 1 && /return pool;\s*}$/.test(fnSrc), fnSrc.slice(-80));
const loud = build({ nightlifeVolume: 8 });
const worker = texts(loud('Temescal', 1.0, 'Ada Active', 'Temescal', false));
const retiree = texts(loud('Temescal', 1.0, 'Rae Retired', 'Temescal', true));
check('a loud night offers the coworker line to a worker', worker.includes(LINE), JSON.stringify(worker));
check('the same night does not offer it to a Retired citizen', !retiree.includes(LINE), JSON.stringify(retiree));
check('the Retired citizen still gets the rest of the night', retiree.includes("still feeling the energy from last night's city buzz") && retiree.length === worker.length - 1, JSON.stringify(retiree));
check('the caller passes the flag from Status, or from the stage when Status is the hospital\'s or the court\'s',
  // engine.380 Task 4 adds a third arm (no coworkers where the job does not fit, utilities/workLines.js) after the two
  /previousEveningPool_\([^;]*citizenHood,\s*status === "retired" \|\| \(status !== "" && status !== "active" && iStageRet369 >= 0 && String\(row\[iStageRet369\] \|\| ""\)\.trim\(\)\.toLowerCase\(\) === "retired"\) \|\|\s*(?:\/\/[^\n]*\n\s*)?!workLineFits_\(/.test(src));

console.log('\n' + pass + '/' + (pass + fail) + ' passed');
process.exit(fail ? 1 : 0);
