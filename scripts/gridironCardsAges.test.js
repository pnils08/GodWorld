// engine.394 Task 5 — the card pull's age check (card vs ledger; builder 2026-11-25 "the card's is right").
// Pure: no sheet, no Drive. Run: node scripts/gridironCardsAges.test.js
const assert = require('assert');
const G = require('./gridironCards');

const tracker = [
  '| Player | Pos | Level | Card | Drive folder |',
  '|---|---|---|---|---|',
  '| Arturo Ramos | SP | MLB | rebuilt | Players-active |',
  '| Tommy Fry | SS | AAA | new | Players-active |',
  '| Ian Devine | RP | signed with Washington | reformatted | Players-inactive |',
  '| Agustín Rodríguez | SS | not on prior card | reformatted | Players-inactive |',
].join('\n');

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok', name); };

t('tracker reads status by folded name', () => {
  const s = G.trackerStatus(tracker);
  assert.strictEqual(s.arturoramos, 'rebuilt');
  assert.strictEqual(s.tommyfry, 'new');
  assert.strictEqual(s.iandevine, 'reformatted');
  assert.strictEqual(s.agustinrodriguez, 'reformatted');
  assert.strictEqual(Object.keys(s).length, 4);
});

const rows = [
  { POPID: 'POP-00025', First: 'Arturo', Last: 'Ramos', BirthYear: '2015' },
  { POPID: 'POP-01255', First: 'Tommy', Last: 'Fry', BirthYear: '2016' },
  { POPID: 'POP-01082', First: 'Ian', Last: 'Devine', BirthYear: '2010' },
  { POPID: 'POP-01028', First: 'Wendell', Last: 'Carter Jr.', BirthYear: '2016' },
  { POPID: 'P-T1', First: 'Ty', Last: 'Jerome', BirthYear: '2013' },
  { POPID: 'P-T2', First: 'Tom', Last: 'Jerome', BirthYear: '2012' },
];
const tr = { As: G.trackerStatus(tracker) };

t('agreeing card reports nothing', () => {
  assert.deepStrictEqual(G.ageSplits([{ team: 'As', name: 'Arturo Ramos', popid: 'POP-00025', age: 27 }], tr, rows, 2042), []);
});
t('a rebuilt / new card that disagrees is reported with the year the card gives', () => {
  const s = G.ageSplits([{ team: 'As', name: 'Tommy Fry', popid: null, age: 25 }], tr, rows, 2042);
  assert.strictEqual(s.length, 1);
  assert.deepStrictEqual([s[0].popid, s[0].card, s[0].ledger, s[0].cardSays], ['POP-01255', 25, 26, 2017]);
});
t('a reformatted card is never compared (its age is its own season)', () => {
  assert.deepStrictEqual(G.ageSplits([{ team: 'As', name: 'Ian Devine', popid: 'POP-01082', age: 31 }], tr, rows, 2042), []);
});
t('an A\'s card the tracker does not list is not compared', () => {
  assert.deepStrictEqual(G.ageSplits([{ team: 'As', name: 'Wendell Carter Jr.', age: 1 }], tr, rows, 2042), []);
});
t('an Oaks card is matched by initial + last name and compared', () => {
  const s = G.ageSplits([{ team: 'Oaks', name: 'W. Carter Jr.', popid: null, age: 27 }], tr, rows, 2042);
  assert.strictEqual(s.length, 1);
  assert.strictEqual(s[0].popid, 'POP-01028');
});
t('an ambiguous initial match is skipped, never guessed', () => {
  assert.deepStrictEqual(G.ageSplits([{ team: 'Oaks', name: 'T. Jerome', popid: null, age: 40 }], tr, rows, 2042), []);
});
t('no age, no ledger row, no BirthYear: skipped', () => {
  const s = G.ageSplits([{ team: 'Oaks', name: 'A. Nobody', age: 20 }, { team: 'Oaks', name: 'W. Carter Jr.', age: '' }], tr,
    rows.concat([{ POPID: 'X', First: 'Ann', Last: 'Nobody', BirthYear: '' }]), 2042);
  assert.deepStrictEqual(s, []);
});

console.log(n + ' passed');
