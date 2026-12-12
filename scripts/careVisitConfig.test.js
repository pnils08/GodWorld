/** engine.404 Task 3 — kinds and places of a small visit to care. Sheet-free. */
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('../utilities/careVisitConfig.js');

let passed = 0, failed = 0;
function check(label, condition, detail) {
  if (condition) { passed++; console.log('  ok   ' + label); }
  else { failed++; console.error('  FAIL ' + label + (detail ? ': ' + detail : '')); }
}
const seq = values => { let i = 0; const f = () => values[i++ % values.length]; f.calls = () => i; return f; };

// Kinds
{
  const keys = C.CARE_VISIT_KINDS.map(k => k.key);
  check('K1 every kind has a unique key of letters and underscores and a label',
    new Set(keys).size === keys.length && C.CARE_VISIT_KINDS.every(k => /^[a-z_]+$/.test(k.key) && k.label && k.label === k.label.trim()));
  check('K2 the three kinds named in the ruling are in the list, in its words',
    C.careVisitKindByKey_('migraine').label === 'a migraine' &&
    C.careVisitKindByKey_('twisted_ankle').label === 'a twisted ankle' &&
    C.careVisitKindByKey_('allergic_reaction').label === 'an allergic reaction');
  check('K2b the ten approved kinds, in their approved words, no gates',
    JSON.stringify(C.CARE_VISIT_KINDS.map(k => k.label)) === JSON.stringify(['a migraine', 'a twisted ankle', 'an allergic reaction', 'a cold',
      'a sprained wrist', 'an earache', 'a minor burn', 'a stomach bug', 'a sore throat', 'a splinter']) &&
    C.CARE_VISIT_KINDS.every(k => !k.seasons && k.minAge == null && k.maxAge == null));
  check('K3 no kind or label names a stay, a bed or a care state',
    !C.CARE_VISIT_KINDS.some(k => /admit|stay|bed|hospitali|critical|serious|recover|injured/i.test(k.key + ' ' + k.label)));
  const r = seq([0, 0.15, 0.99, 1]);
  const picks = [0, 1, 2, 3].map(() => C.careVisitKindFor_(r, null, 'winter', { age: 40 }).key);
  check('K4 uniform pick, one draw each; a draw of exactly 1 stays inside the list',
    picks.join(',') === 'migraine,twisted_ankle,splinter,splinter' && r.calls() === 4, picks.join(','));
  const gated = [
    { key: 'summer_only', label: 'x', seasons: ['summer'] },
    { key: 'grown', label: 'y', minAge: 18 },
    { key: 'young', label: 'z', maxAge: 12 }
  ];
  const g1 = seq([0]);
  check('K5 season and age gates hold',
    C.careVisitKindFor_(seq([0]), gated, 'Summer', { age: 30 }).key === 'summer_only' &&
    C.careVisitKindFor_(seq([0]), gated, 'winter', { age: 30 }).key === 'grown' &&
    C.careVisitKindFor_(seq([0]), gated, 'winter', { age: 9 }).key === 'young' &&
    C.careVisitKindFor_(g1, gated, 'winter', { age: 15 }) === null && g1.calls() === 0);
  check('K6 an unknown age passes every age gate',
    C.careVisitKindEligible_(gated[1], 'winter', { age: null }) && C.careVisitKindEligible_(gated[2], 'winter', null));
  let threw = false; try { C.careVisitKindFor_(null, null, 'winter', {}); } catch (e) { threw = /rng required/.test(e.message); }
  check('K7 no rng throws by name', threw);
}

// Places
{
  const header = ['BIZ_ID', ' Name ', 'Sector', 'Neighborhood'];
  const rows = [
    ['BIZ-00015', 'Oakland Hospital', 'Healthcare', 'City-wide'],
    ['BIZ-00025', 'Piedmont Avenue Medical Center', 'Healthcare', 'Piedmont Ave'],
    ['BIZ-00026', 'Fruitvale Community Clinic', 'Healthcare', 'Fruitvale'],
    ['BIZ-00097', 'Temescal Community Health Center', 'Healthcare', 'Temescal'],
    ['BIZ-00182', 'Dillon Clinic', 'Healthcare', 'Rockridge'],
    ['BIZ-00218', 'Temescal Urgent Care', 'Urgent Care Clinic', 'Temescal'],
    ['BIZ-00257', 'Estuary Pediatrics', 'Pediatric Clinic', 'Brooklyn']
  ];
  const biz = { header, rows, iId: 0 };
  const at = hood => C.careVisitPlaceFor_(biz, hood);
  check('P1 the four ruled hoods are seen at their own place',
    at('Fruitvale').name === 'Fruitvale Community Clinic' && at('Temescal').name === 'Temescal Urgent Care' &&
    at('Rockridge').name === 'Dillon Clinic' && at('Piedmont Ave').name === 'Piedmont Avenue Medical Center' &&
    ['Fruitvale', 'Temescal', 'Rockridge', 'Piedmont Ave'].every(h => !at(h).fellBack && !at(h).missing));
  const others = ['Downtown', 'Laurel', 'West Oakland', 'Jack London', 'Adams Point', 'Grand Lake', 'Chinatown', 'Brooklyn',
    'Eastlake', 'Glenview', 'Dimond', 'Ivy Hill', 'San Antonio', 'Lake Merritt', 'Uptown', 'KONO', 'Baylight District', 'East Oakland'];
  check('P2 the other 18 hoods are seen at Oakland Hospital — Brooklyn too, and Temescal never at its health center',
    others.length === 18 && others.every(h => at(h).bizId === 'BIZ-00015' && at(h).name === 'Oakland Hospital' && !at(h).fellBack) &&
    at('Temescal').bizId !== 'BIZ-00097');
  check('P3 the list is exactly the ruled four, and each hood name is one the hood table uses',
    JSON.stringify(C.CARE_VISIT_PLACES) === JSON.stringify({ 'Fruitvale': 'BIZ-00026', 'Temescal': 'BIZ-00218', 'Rockridge': 'BIZ-00182', 'Piedmont Ave': 'BIZ-00025' }) &&
    C.CARE_VISIT_HOSPITAL_ID === 'BIZ-00015');
  const gone = { header, rows: rows.filter(r => r[0] !== 'BIZ-00182'), iId: 0 };
  const fb = C.careVisitPlaceFor_(gone, 'Rockridge');
  check('P4 a listed place that left the ledger falls to the hospital, flagged',
    fb.bizId === 'BIZ-00015' && fb.name === 'Oakland Hospital' && fb.fellBack === true && fb.missing === false);
  const none = C.careVisitPlaceFor_({ header, rows: [], iId: 0 }, 'Downtown');
  const none2 = C.careVisitPlaceFor_({ header, rows: [], iId: 0 }, 'Fruitvale');
  check('P5 no hospital row: the id still stands, the name is blank, flagged missing; never a throw',
    none.bizId === 'BIZ-00015' && none.name === '' && none.missing && !none.fellBack &&
    none2.bizId === 'BIZ-00015' && none2.missing && none2.fellBack &&
    C.careVisitPlaceFor_(null, 'Downtown').missing === true);
  check('P6 an unknown or blank hood is seen at the hospital',
    at('Nowhere').bizId === 'BIZ-00015' && at('').bizId === 'BIZ-00015' && at(undefined).bizId === 'BIZ-00015');
  const src = fs.readFileSync(path.join(__dirname, '../utilities/careVisitConfig.js'), 'utf8');
  const body = src.slice(src.indexOf('function careVisitPlaceFor_'), src.indexOf('if (typeof module'));
  check('P7 the place takes no draw', !/rng/.test(body));
}

console.log('\ncareVisitConfig: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
