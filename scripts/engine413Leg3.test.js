/**
 * engine413Leg3.test.js — engine.413 Leg 3 Part A, age steps inside the teen band
 * (docs/plans/2026-12-17-events-fit-the-life.md §Leg 3). Behind World_Config youthTextureOnlyOn at the callers;
 * pickYouthEvent_'s fifth argument absent / false = today's pools.
 *
 * Run: node scripts/engine413Leg3.test.js
 */
const fs = require('fs');
const path = require('path');
const R = f => fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8');
const Y = new Function(R('utilities/workLines.js') + R('phase05-citizens/runYouthEngine.js') +
  '\nreturn { pickYouthEvent_, youthPoolFor_, youthTypeForAge_, YOUTH_TEXTURE_POOLS, YOUTH_LINE_MIN_AGE, YOUTH_TYPE_ORDER, isWorkLifeLine_, generateYouthEventForCitizen_, workLinePool_ };')();

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}
const TYPES = Y.YOUTH_TYPE_ORDER.concat(['resilience', 'safety_awareness']);
const sweep = (type, age, job, on) => { const s = new Set(); for (let i = 0; i < 600; i++) s.add(Y.pickYouthEvent_(type, () => i / 600, age, job, on)); return s; };
const allTeen = [].concat(...Object.values(Y.YOUTH_TEXTURE_POOLS.teen));

console.log('═══ M — the map');
const map = Y.YOUTH_LINE_MIN_AGE;
assert('M1 eight lines, each word for word in the teen pool', Object.keys(map).length === 8 && Object.keys(map).every(t => allTeen.includes(t)));
assert('M2 ages as ruled', map['learned to drive in the empty lot on Sunday with a parent gripping the door'] === 15 &&
  map['drove alone for the first time and took the long way home on purpose'] === 16 &&
  map['started the college list and crossed off half of it by dinner'] === 16 &&
  map['stayed up past everyone talking about what comes after this'] === 16 &&
  map['got the acceptance email at lunch and let the table read it first'] === 17 &&
  map['sat for the senior portrait and did not recognize the adult in it'] === 17);

console.log('═══ A — who can draw');
for (let age = 13; age <= 17; age++) {
  for (const job of [false, true]) {
    let bad = [], undef = 0, missing = [];
    for (const type of TYPES) {
      const seen = sweep(type, age, job, true);
      seen.forEach(t => { if (t === undefined) undef++; else if (map[t] > age) bad.push(t); else if (!job && Y.isWorkLifeLine_(t)) bad.push(t); });
    }
    // every line open at this age is still reachable
    const reach = new Set(); TYPES.forEach(type => sweep(type, age, job, true).forEach(t => reach.add(t)));
    allTeen.forEach(t => { if (!(map[t] > age) && (job || !Y.isWorkLifeLine_(t)) && !reach.has(t)) missing.push(t); });
    assert(`A age ${age} job ${job}: no line above its age, none undefined, every open line reachable`, !bad.length && !undef && !missing.length, bad.concat(missing).join(' | '));
  }
}
assert('A2 at 15 the lot lesson lands, the solo drive does not', sweep('clubs', 15, false, true).has('learned to drive in the empty lot on Sunday with a parent gripping the door') && !sweep('coming_of_age', 15, false, true).has('drove alone for the first time and took the long way home on purpose'));
assert('A3 at 16 the solo drive lands; the portrait waits for 17', sweep('coming_of_age', 16, false, true).has('drove alone for the first time and took the long way home on purpose') && !sweep('coming_of_age', 16, false, true).has('sat for the senior portrait and did not recognize the adult in it') && sweep('coming_of_age', 17, false, true).has('sat for the senior portrait and did not recognize the adult in it'));

console.log('═══ E — the empty pool');
assert('E1 jobless 13: coming_of_age has nothing open → academic, labelled so', Y.youthPoolFor_('coming_of_age', 13, false, true).length === 0 && Y.youthTypeForAge_('coming_of_age', 13, false, true) === 'academic');
assert('E2 the line drawn is an academic one open at 13', [...sweep('coming_of_age', 13, false, true)].every(t => Y.YOUTH_TEXTURE_POOLS.teen.academic.includes(t) && !(map[t] > 13)));
assert('E3 first job from 15: a 14-year-old with a job of record draws no first-job line (coming_of_age → academic)', Y.youthTypeForAge_('coming_of_age', 14, true, true) === 'academic' && ![...sweep('clubs', 14, true, true)].some(Y.isWorkLifeLine_));
assert('E3b a 15-year-old with a job draws the paycheck and the first shift; without one, neither', [...sweep('coming_of_age', 15, true, true)].join() === 'picked up the first paycheck and stood in the bank line like an adult' && sweep('clubs', 15, true, true).has('took the first shift at the corner store and came home with sore feet and cash') && ![...sweep('clubs', 15, false, true)].some(Y.isWorkLifeLine_));
assert('E3c the two first-job lines are 15', map['took the first shift at the corner store and came home with sore feet and cash'] === 15 && map['picked up the first paycheck and stood in the bank line like an adult'] === 15);
assert('E4 16 keeps its type', Y.youthTypeForAge_('coming_of_age', 16, false, true) === 'coming_of_age');

console.log('═══ O — switch off = today; one roll');
let same = true;
for (const type of TYPES) for (const age of [8, 13, 15, 17, 20]) for (const job of [false, true]) for (let i = 0; i < 50; i++) {
  const r = () => i / 50;
  if (Y.pickYouthEvent_(type, r, age, job) !== Y.pickYouthEvent_(type, r, age, job, false)) same = false;
}
assert('O1 absent and false agree on every draw', same);
assert('O2 off: a 13-year-old can still draw the solo drive (today)', sweep('coming_of_age', 13, false, false).has('drove alone for the first time and took the long way home on purpose'));
assert('O3 off: the type is never changed', Y.youthTypeForAge_('coming_of_age', 13, false, false) === 'coming_of_age' && Y.youthTypeForAge_('coming_of_age', 13, false) === 'coming_of_age');
let calls = 0; Y.pickYouthEvent_('coming_of_age', () => { calls++; return 0.5; }, 13, false, true);
let calls2 = 0; Y.pickYouthEvent_('coming_of_age', () => { calls2++; return 0.5; }, 13, false);
assert('O4 one rng draw, on or off', calls === 1 && calls2 === 1);
assert('O5 child and college stages untouched by the steps', ['child', 'college'].every(st => Object.keys(Y.YOUTH_TEXTURE_POOLS[st]).every(type => { const age = st === 'child' ? 9 : 20; return [...sweep(type, age, true, true)].sort().join('|') === [...sweep(type, age, true, false)].sort().join('|'); })));
const src = R('phase05-citizens/runYouthEngine.js');
assert('O6 both callers read youthTextureOnlyOn', (src.match(/ctx\.config\.youthTextureOnlyOn\) === 1/g) || []).length === 2);

console.log('═══ W — an all-work pool (agy 12-18 #1)');
Y.YOUTH_TEXTURE_POOLS.teen.__allwork = ['took the first shift at the corner store and came home with sore feet and cash', 'picked up the first paycheck and stood in the bank line like an adult'];
assert('W1 the work filter hands the whole pool back', Y.workLinePool_(Y.YOUTH_TEXTURE_POOLS.teen.__allwork, false).length === 2);
assert('W2 steps on, jobless: the pool is empty → academic, never a first-job line', Y.youthPoolFor_('__allwork', 16, false, true).length === 0 && Y.youthTypeForAge_('__allwork', 16, false, true) === 'academic' && ![...sweep('__allwork', 16, false, true)].some(Y.isWorkLifeLine_));
assert('W3 steps on, with a job: both lines', Y.youthPoolFor_('__allwork', 16, true, true).length === 2);
delete Y.YOUTH_TEXTURE_POOLS.teen.__allwork;

console.log('═══ C — the event-layer caller, executed (agy 12-18 #2)');
// a deterministic stream; generateYouthEventForCitizen_ run whole, switch on and off
const lcg = seed => { let x = seed >>> 0; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; };
const poolTypeOf = text => { for (const st of ['teen']) for (const k of Object.keys(Y.YOUTH_TEXTURE_POOLS[st])) if (Y.YOUTH_TEXTURE_POOLS[st][k].includes(text)) return k; return null; };
let cBad = [], cLabel = [], cSeenOff = false, cN = 0, cCoa = 0;
for (const age of [13, 14, 15, 16, 17]) for (let seed = 1; seed <= 1500; seed++) for (const month of [3, 6]) {
  const y = { id: 'P' + seed, name: 'T', age, neighborhood: 'Downtown', hasJob: false };
  const ev = Y.generateYouthEventForCitizen_(y, month, lcg(seed * 7 + age), { qol: 0.5, isHotspot: false, ageSteps: true }, {});
  if (!ev) continue; cN++;
  if (map[ev.description] > age) cBad.push(age + 'y ' + ev.description);
  const pt = poolTypeOf(ev.description);
  if (pt && pt !== ev.eventType) cLabel.push(age + 'y ' + ev.eventType + ' ≠ ' + pt + ' "' + ev.description.slice(0, 30) + '"');
  if (ev.eventType === 'coming_of_age') cCoa++;
  const off = Y.generateYouthEventForCitizen_(y, month, lcg(seed * 7 + age), { qol: 0.5, isHotspot: false }, {});
  if (off && map[off.description] > age) cSeenOff = true;
}
assert('C1 switch on: no event carries a line above the youth\'s age (' + cN + ' events)', cN > 5000 && cBad.length === 0, cBad.slice(0, 3).join(' | '));
assert('C2 switch on: every pool line is labelled with its own pool\'s type', cLabel.length === 0, cLabel.slice(0, 3).join(' | '));
assert('C3 switch on: coming_of_age still lands on those old enough (' + cCoa + ')', cCoa > 0);
assert('C4 switch off, same streams: the under-age lines do land (the test can see the fault)', cSeenOff === true);
const src2 = R('phase05-citizens/runYouthEngine.js');
assert('C5 the texture pass relabels before it picks', /tType = youthTypeForAge_\(tType, ty\.age, ty\.hasJob === true, ageSteps413\);[^\n]*\n\s*var tText = pickYouthEvent_\(tType, rng, ty\.age, ty\.hasJob === true, ageSteps413\);/.test(src2));

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
