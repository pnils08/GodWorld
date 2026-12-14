/**
 * employerCondition.test.js — engine.350: a content row can be aimed at the people who work at a named
 * business (`employer=BIZ-…`, alternatives joined with |), and a coming-of-age line is not a graduation.
 * Builder 2026-11-18 on both: "Which ever it logical to how life works".
 *
 * Run: node scripts/employerCondition.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const R = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// ── the loader takes the field ───────────────────────────────────────────────
global.Logger = { log() {} };
eval(R('phase02-world-state/loadEventContentLedger.js'));
ok(CONTENT_LEDGER_DSL_FIELDS.employer && CONTENT_LEDGER_DSL_FIELDS.employer.kind === 'str', 'employer is a condition field');
let terms = parseContentConditions_('lifestate=working; employer=BIZ-00001|BIZ-00002|BIZ-00003|BIZ-00004');
ok(terms && terms.length === 2 && terms[1].f === 'employer' && terms[1].op === '=' && terms[1].v === 'BIZ-00001|BIZ-00002|BIZ-00003|BIZ-00004', 'the cell parses: ' + JSON.stringify(terms));
ok(parseContentConditions_('employer>=BIZ-00001') === null, 'an employer term takes only = and !=');
ok(parseContentConditions_('employr=BIZ-00001') === null, 'an unknown field still fails the row');

// ── the generator's own evaluator (cut out by text: if the block moves, this fails loudly) ─────
// engine.398: the checker is top level now (shared with the victim pass), from the dial ramp to its end marker.
const gce = R('phase05-citizens/generateCitizensEvents.js');
const a = gce.indexOf('\nvar CONTENT_DIAL_RAMP = 10;\n'), b = gce.indexOf('// ── end of the shared condition checker (engine.398) ──');
ok(a > 0 && b > a && gce.slice(a, b).indexOf('function evalContentConditions_(terms, scopes) {') > 0, 'evaluator found');
ok(gce.indexOf('  function evalContentConditions_(') < 0 && gce.indexOf('  function contentDialTermShare_(') < 0, 'no nested copy left in the generator');
const evalC = eval('(function(){' + gce.slice(a, b) + '; return evalContentConditions_; })()');
const at = (biz, life) => ({ employer: biz, lifestate: life || 'working', wealth: 9, hood: 'Rockridge' });
ok(evalC(terms, at('BIZ-00001')) === true, 'works at the first office: draws');
ok(evalC(terms, at('BIZ-00004')) === true, 'works at the last office: draws');
ok(evalC(terms, at('biz-00003')) === true, 'the id is matched without regard to case');
ok(evalC(terms, at('BIZ-00005')) === false, 'works next door: does not draw');
ok(evalC(terms, at('BIZ-000010')) === false, 'an id is matched whole, never as a prefix');
ok(evalC(terms, at('')) === false, 'no employer on the row: does not draw, however wealthy');
ok(evalC(terms, at('BIZ-00001', 'retired')) === false, 'retired from there: does not draw');
ok(evalC(parseContentConditions_('employer!=BIZ-00001|BIZ-00002'), at('BIZ-00002')) === false && evalC(parseContentConditions_('employer!=BIZ-00001|BIZ-00002'), at('BIZ-00009')) === true, '!= means none of them');
// the | list is for every str field, and a plain value reads as before
ok(evalC(parseContentConditions_('hood=Temescal|Rockridge'), at('BIZ-00001')) === true && evalC(parseContentConditions_('hood=Temescal'), at('BIZ-00001')) === false, 'a str value may list alternatives');
ok(evalC(parseContentConditions_('wealth>=7'), at('')) === true, 'the old cell (wealth>=7) drew for anyone wealthy — the case this replaces');
// the scope carries the ledger's own column
ok(gce.indexOf('var iEmployerBizCond = idx("EmployerBizId");') > 0 && gce.indexOf('employer: (iEmployerBizCond >= 0 ? String(row[iEmployerBizCond] || "").trim() : ""),') > 0, 'the scope reads EmployerBizId off the citizen row');

// ── engine.380: the employer class and the $EMPLOYER slot ────────────────────
ok(CONTENT_LEDGER_DSL_FIELDS.employerclass && CONTENT_LEDGER_DSL_FIELDS.employerclass.kind === 'enum', 'employerclass is a condition field');
ok(parseContentConditions_('employerclass=salaried') === null, 'an unknown employer class fails the row');
const ecl = eval('(function(){' + R('utilities/workLines.js') + '; return employerClassOf_; })()'); // engine.380 Task 4: moved to the work-lines utility
ok(ecl('BIZ-00015') === 'biz' && ecl('SELF_EMPLOYED') === 'self' && ecl('UNTRACKED') === 'untracked' && ecl('') === 'none' && ecl(null) === 'none', 'the class reads the ledger cell');
const atc = (biz) => ({ employer: biz, employerclass: ecl(biz), lifestate: 'working' });
const bizOnly = parseContentConditions_('lifestate=working; employerclass=biz');
ok(evalC(bizOnly, atc('BIZ-00015')) === true && evalC(bizOnly, atc('SELF_EMPLOYED')) === false && evalC(bizOnly, atc('UNTRACKED')) === false && evalC(bizOnly, atc('')) === false, 'employerclass=biz draws only for an employer of record');
ok(evalC(parseContentConditions_('employerclass!=none'), atc('UNTRACKED')) === true && evalC(parseContentConditions_('employerclass!=none'), atc('')) === false, 'employerclass!=none takes any job, never a blank');
ok(/CONGREGATION: 1, EMPLOYER: 1,/.test(gce) && /if \(slot === "EMPLOYER" && !employerNameOf_\(scopes\.employer\)\) return false;/.test(gce) && /EMPLOYER: employerNameOf_\(entry\.ledgerScopes && entry\.ledgerScopes\.employer\)/.test(gce), '$EMPLOYER is an entity slot, offered only with a named employer, filled from the scope');
const nEnd = '    return bizNameById_[id] || "";\n  }';
const na = gce.indexOf('  var bizNameById_ = null;'), nb = gce.indexOf(nEnd) + nEnd.length;
ok(na > 0 && nb > na, 'employerNameOf_ found');
const mk = (ctx) => eval('(function(ctx){' + gce.slice(na, nb) + '; return employerNameOf_; })')(ctx);
const BL = [['BIZ_ID', 'Name', 'Sector'], ['BIZ-00015', 'Oakland Hospital', 'Healthcare'], ['BIZ-00181', 'Mayday Movers', 'Services'], ['BIZ-00200', 'Corner Market', 'Retail'], ['BIZ-00201', 'Corner Market', 'Retail']];
const nameOf = mk({ cache: { getData: (t) => t === 'Business_Ledger' ? { values: BL } : null } });
ok(nameOf('BIZ-00015') === 'Oakland Hospital' && nameOf('SELF_EMPLOYED') === '' && nameOf('UNTRACKED') === '' && nameOf('') === '' && nameOf('BIZ-09999') === '', 'the name is the Business_Ledger name; a sentinel, blank or unknown id gives none');
ok(nameOf('biz-00015') === 'Oakland Hospital', 'a lower-case id still finds its name (agy finding 1)');
ok(nameOf('BIZ-00200') === 'Corner Market' && nameOf('BIZ-00201') === 'Corner Market', 'two businesses with one name each keep their name (agy finding 2)');
ok(mk({})('BIZ-00015') === '', 'no cache: no name, the row is not offered');
ok(gce.indexOf('employerclass: (iEmployerBizCond >= 0 ? employerClassOf_(row[iEmployerBizCond]) : ""),') > 0 && evalC(parseContentConditions_('employerclass!=biz'), { employerclass: '' }) === false && evalC(parseContentConditions_('employerclass=none'), { employerclass: '' }) === false, 'no EmployerBizId column: the class is blank and every employerclass term fails (agy finding 3)');

// ── a coming-of-age line is not a graduation ─────────────────────────────────
const gen = R('phase04-events/generationalEventsEngine.js');
const ga = gen.indexOf('var COMING_OF_AGE_NOT_GRADUATION_ = ['), gb = gen.indexOf('function checkGraduation_(');
ok(ga > 0 && gb > ga, 'graduation guard found');
const G = eval('(function(){' + gen.slice(ga, gb) + '; return { list: COMING_OF_AGE_NOT_GRADUATION_, hasGraduated_: hasGraduated_ }; })()');
const Y = new Function(R('phase05-citizens/runYouthEngine.js') + '\nreturn { YOUTH_TEXTURE_POOLS, YOUTH_DIAL_TAG };')();
const coa = [].concat(Y.YOUTH_TEXTURE_POOLS.teen.coming_of_age, Y.YOUTH_TEXTURE_POOLS.college.coming_of_age);
ok(coa.length === 7 && G.list.length === 7 && coa.every((t) => G.list.indexOf(t) >= 0), 'the list is the youth engine\'s coming-of-age lines, all seven');
ok(Y.YOUTH_DIAL_TAG.coming_of_age === 'Personal', 'and the youth engine no longer writes them as [Graduation]');
ok(G.hasGraduated_('Y3C2 — [Graduation] picked up the first paycheck and stood in the bank line like an adult') === false, 'a first paycheck is not a commencement');
ok(G.hasGraduated_('Y2C40 — [Daily] x\nY3C2 — [Graduation] got the acceptance email at lunch and let the table read it first\nY3C5 — [Graduation] came home for the weekend and noticed the house felt smaller') === false, 'two such lines still leave the real one open');
ok(G.hasGraduated_('Y3C2 — [Graduation] walked across the stage at their commencement ceremony') === true, 'a commencement is');
ok(G.hasGraduated_('Y3C2 — [Graduation] sat for the senior portrait and did not recognize the adult in it\nY3C30 — [Graduation] completed their university studies') === true, 'the real one after a texture line counts');
ok(G.hasGraduated_('Y3C2 — [Graduation] some sentence nobody listed') === true, 'any other [Graduation] line counts, as before');
ok(G.hasGraduated_('') === false && G.hasGraduated_(null) === false && G.hasGraduated_('Y3C2 — [Personal-Drive-Up-S] picked up the first paycheck and stood in the bank line like an adult') === false, 'no line, no graduation');
ok(gen.indexOf('  if (hasGraduated_(lifeHistory)) return null;') > 0 && gen.indexOf('if (lifeHistory.indexOf("[Graduation]") >= 0) return null;') < 0, 'checkGraduation_ uses the guard');

// ── engine.380 R5: the clock a citizen lives on ──────────────────────────────
ok(CONTENT_LEDGER_DSL_FIELDS.clock && CONTENT_LEDGER_DSL_FIELDS.clock.kind === 'enum', 'clock is a condition field');
const offField = parseContentConditions_('lifestate=working; employerclass!=self; clock!=game');
ok(offField && offField.length === 3 && offField[2].f === 'clock' && offField[2].op === '!=' && offField[2].v === 'game', 'the R5 row cell parses');
ok(parseContentConditions_('clock=GAME') === null && parseContentConditions_('clock=sports') === null, 'clock values as written, lower case; an unknown one fails the row');
const atk = (clock, biz) => ({ lifestate: 'working', employerclass: ecl(biz || 'BIZ-00015'), clock: clock });
ok(evalC(offField, atk('engine')) === true && evalC(offField, atk('civic')) === true && evalC(offField, atk('media')) === true, 'every working clock but the game draws');
ok(evalC(offField, atk('game')) === false, 'an athlete does not draw the shift line (R5)');
ok(evalC(offField, atk('engine', 'SELF_EMPLOYED')) === false && evalC(offField, atk('engine', '')) === true, 'self-employed out (R1), the titled blank-employer adult in (R2a)');
const modeExpr = (gce.match(/\n\s*var mode = (String\(row\[iClock\] \|\| ""\)\.trim\(\)\.toUpperCase\(\) \|\| "ENGINE");/) || [])[1];
ok(!!modeExpr && gce.indexOf('clock: mode.toLowerCase(),') > 0, 'one reading of ClockMode feeds the gates and the clock term');
const clockOf = (cell) => { const row = [cell], iClock = 0; const mode = eval(modeExpr); return mode.toLowerCase(); }; // the generator's own expressions, run (agy F6)
ok(clockOf('GAME') === 'game' && clockOf(' Engine ') === 'engine' && clockOf('   ') === 'engine' && clockOf('') === 'engine', 'lower case; a blank or whitespace ClockMode reads engine (agy F4)');
ok(evalC(offField, Object.assign(atk('engine'), { clock: clockOf('   ') })) === true, 'a whitespace ClockMode citizen still draws a clock!=game row');

console.log('employerCondition.test.js: ' + n + ' assertions passed');
