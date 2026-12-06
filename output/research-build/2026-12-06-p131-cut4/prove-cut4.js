// pipeline.131 Cut 4 — offline proof of the program guard in resolveBusinesses.
// Stubbed sheetsClient, fixture tabs, no sheet or network access. Run: node prove-cut4.js
const path = require('path');
const { resolveBusinesses } = require(path.join(__dirname, '..', '..', '..', 'scripts', 'ingestPublishedEntities.js'));

const TABS = {
  'Neighborhood_Map': [['Neighborhood', 'ChildAreas'], ['Fruitvale', 'Dimond'], ['West Oakland', ''], ['Downtown', '']],
  'Business_Ledger!A1:I': [['BIZ_ID', 'Name'], ['BIZ-00097', 'Rico\'s Auto'], ['BIZ-00098', 'Oakland Youth Apprenticeship Pipeline']],
  'Community_Programs': [['Program_ID', 'Name', 'Founder_POPID', 'Neighborhood', 'Type', 'Founded_Cycle', 'Status', 'Place_Kind'],
    ['PRG-008', 'Oakland Youth Apprenticeship Pipeline', '', 'West Oakland', 'workforce', '101', 'active', ''],
    ['PRG-030', 'Fruitvale Summer Speed Series', '', 'Fruitvale', 'youth-sports', '110', 'active', '']],
};
function stub(missingPrograms) {
  return { spreadsheets: { values: { get: async ({ range }) => {
    if (range === 'Community_Programs' && missingPrograms) throw new Error('Unable to parse range: Community_Programs');
    if (!TABS[range]) throw new Error('unexpected range ' + range);
    return { data: { values: TABS[range] } };
  } } } };
}

const PARSED = [
  { bizId: 'NEW', name: 'Fruitvale Summer Speed Series', sector: 'Recreation', neighborhood: 'Fruitvale' },            // A program as NEW
  { bizId: 'NEW', name: 'FRUITVALE summer speed series ', sector: 'Recreation', neighborhood: 'Fruitvale' },           // B casing/space
  { bizId: 'BIZ-00098', name: 'Oakland Youth Apprenticeship Pipeline', sector: 'Education', neighborhood: 'West Oakland' }, // C by id
  { bizId: 'NEW', name: 'Oakland Youth Apprenticeship Pipeline', sector: 'Education', neighborhood: 'West Oakland' },  // D by name
  { bizId: 'NEW', name: 'Dimond Corner Bakery', sector: 'Food', neighborhood: 'Dimond' },                              // E genuine new
  { bizId: 'NEW', name: 'Fruitvale Summer Speed Series', sector: 'Recreation', neighborhood: 'Nowhere Flats' },        // F program, untracked hood
  { bizId: '', name: 'Rico\'s Auto', sector: 'Auto', neighborhood: 'Fruitvale' },                                      // G existing business by name
];

let fails = 0;
function check(label, ok, detail) { console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok ? '' : '  ' + JSON.stringify(detail))); if (!ok) fails++; }
const has = (arr, name, extra) => arr.some(x => x.name === name && (!extra || extra(x)));
const PROG = 'a Community_Programs program — not a business';

(async () => {
  const r = await resolveBusinesses(PARSED, stub(false), 'dummy-sheet');
  console.log('--- tab present ---');
  console.log('candidates:', JSON.stringify(r.candidates));
  console.log('mismatches:', JSON.stringify(r.mismatches));
  console.log('matched:   ', JSON.stringify(r.matched));
  const progMis = r.mismatches.filter(x => x.name === 'Fruitvale Summer Speed Series');
  check('A program name as NEW -> mismatch with program reason', has(r.mismatches, 'Fruitvale Summer Speed Series', x => x.reason === PROG && x.bizId === 'NEW'));
  check('B casing/space variant -> mismatch', has(r.mismatches, 'FRUITVALE summer speed series ', x => x.reason === PROG));
  check('C BIZ-00098 by id -> matched', has(r.matched, 'Oakland Youth Apprenticeship Pipeline', x => x.bizId === 'BIZ-00098' && !x.resolvedByName));
  check('D PRG-008 name as NEW -> matched by name as BIZ-00098', has(r.matched, 'Oakland Youth Apprenticeship Pipeline', x => x.bizId === 'BIZ-00098' && x.resolvedByName));
  check('E genuine new business -> candidate in tracked hood', has(r.candidates, 'Dimond Corner Bakery', x => x.neighborhood === 'Fruitvale'));
  check('F program with untracked hood -> program reason, not hood reason', progMis.length === 2 && progMis.every(x => x.reason === PROG), progMis);
  check('G existing business by name -> matched', has(r.matched, 'Rico\'s Auto', x => x.bizId === 'BIZ-00097'));
  check('only one candidate (the bakery)', r.candidates.length === 1, r.candidates);

  const m = await resolveBusinesses(PARSED, stub(true), 'dummy-sheet');
  console.log('--- Community_Programs tab missing ---');
  console.log('candidates:', JSON.stringify(m.candidates));
  console.log('mismatches:', JSON.stringify(m.mismatches));
  check('missing tab -> no throw, program name is a candidate as before Cut 4', has(m.candidates, 'Fruitvale Summer Speed Series'));
  check('missing tab -> untracked-hood case falls back to the hood reason', has(m.mismatches, 'Fruitvale Summer Speed Series', x => /not a tracked hood/.test(x.reason)));
  check('missing tab -> BIZ-00098 still matched (id + name)', m.matched.filter(x => x.bizId === 'BIZ-00098').length === 2);

  console.log(fails ? fails + ' FAIL' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(2); });
