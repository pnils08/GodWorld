'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { checkWorldView, loadEngine, run, ROOM_WORDS, TECH_GADGETS } = require('./worldViewCheck');
const ROOM_KIND = require('../world-view/room-kind.js'), ROOM_TRADES = ROOM_KIND.trades();
const ROOT = path.resolve(__dirname, '..');
const engine = loadEngine(ROOT);

// Entirely synthetic identities/data. Fixtures stay in memory or a private /tmp
// directory, never in GodWorld output, Sheets, Drive or canon.
function fixture() {
  const name = 'SYNTHETIC Citizen One', hood = 'SYNTHETIC District';
  const person = {
    id: 'POP-90001', lives: hood, n: name, x: 'SYNTHETIC event — exact punctuation.', all: [['p', 'SYNTHETIC event — exact punctuation.']],
    g: 'f', ab: 'adult', role: 'SYNTHETIC role',
    said: { x: 'SYNTHETIC reflection.', c: 114 },
    saidMore: [{ x: 'SYNTHETIC older thought.', c: 99 }],
    hh: 'HH-SYNTHETIC', home: { type: 'couple', housing: 'rented', with: ['SYNTHETIC Citizen Two'] },
    emp: 'SYNTHETIC Business',
    runs: [{ n: 'SYNTHETIC Business', hood }],
  };
  const hoods = [{ name: hood, people: [person], biz: [
    { id: 'BIZ-SYNTHETIC-1', n: 'SYNTHETIC Business', s: 'SYNTHETIC sector', e: 1 },
    { id: 'BIZ-SYNTHETIC-2', n: 'SYNTHETIC Venue', s: 'SYNTHETIC venue sector', e: 1 },
  ], lay: { L: 110, water: 0, slope: 0, parcels: [{ id: 'synthetic-e01', b: 0 }, { id: 'synthetic-e02' }], places: [{ type: 'theater', b: 1 }] } }];
  const style = { [hood]: { q: 'SYNTHETIC canon phrase', set: [] }, LANDMARKS: {} };
  const build = { CYCLE: '115', SIM_YEAR: 2042, canonProblems: [], hoods,
    data: { cycle: 115, hoods, notShown: [], unplacedBiz: [], style: { [hood]: style[hood] } } };
  const sources = {
    undockedNights: [], // the synthetic week has no show night; the live record is the run's, not a fixture's
    meta: { cycle: 115 }, ledgerMeta: { cycle: 115 }, style, canon: 'SYNTHETIC canon phrase',
    life: [{ POPID: 'POP-90001', Name: name, Neighborhood: hood, Cycle: '115', EventText: person.x }],
    ledger: [
      { POPID: 'POP-90001', Name: name, Neighborhood: hood, BirthYear: 2000, Gender: ' female ', RoleType: ' SYNTHETIC role ',
        SpouseId: 'POP-90002 stale display suffix', HouseholdId: 'HH-SYNTHETIC', EmployerBizId: 'BIZ-SYNTHETIC-1' },
      { POPID: 'POP-90002', Name: 'SYNTHETIC Citizen Two', Neighborhood: hood },
    ],
    households: [{ HouseholdId: 'HH-SYNTHETIC', Members: '["POP-90001","POP-90002"]', HouseholdType: 'couple', HousingType: 'rented' }],
    businesses: [
      { BIZ_ID: 'BIZ-SYNTHETIC-1', Name: 'SYNTHETIC Business', Neighborhood: hood, Sector: 'SYNTHETIC sector', Key_Personnel: 'POP-90001 (SYNTHETIC)' },
      { BIZ_ID: 'BIZ-SYNTHETIC-2', Name: 'SYNTHETIC Venue', Neighborhood: hood, Sector: 'SYNTHETIC venue sector', Key_Personnel: '' },
    ],
    reflections: [
      { POPID: 'POP-90001', Cycle: '114', Timestamp: '2042-01-01T00:00:00Z', ReflectionExcerpt: 'SYNTHETIC  reflection.\nMore source words.' },
      { POPID: 'POP-90001', Cycle: '99', Timestamp: 'C99', ReflectionExcerpt: 'SYNTHETIC older thought.' },
    ],
  };
  return { build, sources, second: structuredClone(build), person, hood: hoods[0] };
}
const check = f => checkWorldView(f.build, f.sources, engine, f.second);
function rejects(code, mutate) {
  const f = fixture(); mutate(f);
  const failures = check(f);
  assert.ok(failures.some(s => s.startsWith(code + ' ')), `expected ${code}, got ${JSON.stringify(failures)}`);
  assert.ok(failures.every(s => !/[\r\n]/.test(s)), 'each failure is one physical line');
}

test('valid synthetic provenance including special place, blank parcel and legacy timestamp passes', () => {
  assert.deepEqual(check(fixture()), []);
});
test('a street stands where its Neighborhood_Map row for the cycle puts it, and a look-test scale fails', () => {
  const row = (f, m) => [{ Neighborhood: f.hood.name, Cycle: '115', NeighborhoodTrajectory: 'Decay ', TrajectoryMomentum: m, TrajectoryStartCycle: '112' }];
  const f = fixture(); f.sources.nmap = row(f, '2'); f.hood.state = { dir: 'decay', scale: -3, since: 112 };
  assert.deepEqual(check(f), []);
  const g = fixture(); g.sources.nmap = row(g, ''); g.hood.state = { dir: 'decay', scale: 0, since: 112 }; // a blank cell is 5, as the engine reads it
  assert.deepEqual(check(g), []);
  rejects('state', f => { f.sources.nmap = row(f, '2'); f.hood.state = { dir: 'decay', scale: -4, since: 112 }; });
  rejects('state', f => { f.sources.nmap = row(f, '2'); f.hood.state = { dir: 'growth', scale: -3, since: 112 }; });
  rejects('state', f => { f.sources.nmap = row(f, '2'); });                                   // a row, and the page says nothing
  rejects('state', f => { f.hood.state = { dir: 'growth', scale: 5 }; });                     // the page says something, and no row
  rejects('state', f => { f.sources.nmap = [Object.assign(row(f, '2')[0], { Cycle: '114' })]; f.hood.state = { dir: 'decay', scale: -3, since: 112 }; }); // last cycle's row
  rejects('state', f => { f.sources.nmap = row(f, '2'); f.hood.state = { dir: 'decay', scale: -3, since: 112, test: 1 }; });
});
test('event checks are exact and person/cycle bound, including every secondary line', () => {
  rejects('event', f => { f.person.x += ' invented'; });
  rejects('event', f => { f.person.all.push(['h', 'SYNTHETIC invented secondary line\nwith newline']); });
  rejects('event', f => { f.sources.life[0].EventText = 'SYNTHETIC changed punctuation!'; });
  rejects('identity', f => { f.sources.life[0].Cycle = '114'; });
  const f = fixture();
  f.person.all.push(['m', 'SYNTHETIC blank-name event']);
  f.sources.life.push({ POPID: 'POP-90001', Name: '', Neighborhood: '', Cycle: '115', EventText: 'SYNTHETIC blank-name event' });
  assert.deepEqual(check(f), []);
  rejects('event', f => {
    f.person.all.push(['m', 'SYNTHETIC someone else event']);
    f.sources.life.push({ POPID: 'POP-90002', Name: f.person.n, Neighborhood: 'SYNTHETIC Elsewhere', Cycle: '115', EventText: 'SYNTHETIC someone else event' });
  });
});
test('POPID distinguishes same-name citizens and is required', () => {
  rejects('identity', f => { delete f.person.id; });
  rejects('identity', f => { f.person.id = 'POP-99999'; });
  rejects('identity', f => { f.sources.ledger[0].Name = 'SYNTHETIC unrelated person'; });
  rejects('identity', f => { f.person.id = 'POP-90002'; });
  const f = fixture();
  f.sources.ledger[1] = { ...f.sources.ledger[0], POPID: 'POP-90002' };
  f.person.home.with = [f.person.n];
  const second = { ...structuredClone(f.person), id: 'POP-90002' };
  for (const key of ['said', 'saidMore', 'emp', 'runs']) delete second[key];
  f.hood.people.push(second);
  f.sources.life.push({ ...f.sources.life[0], POPID: second.id, Name: '' });
  assert.deepEqual(check(f), [], 'same name and street do not erase explicit POPIDs');
});
test('residence is ledger home, distinct from event location', () => {
  rejects('lives', f => { delete f.person.lives; });
  rejects('lives', f => { f.person.lives = 'SYNTHETIC invented home'; });
  const f = fixture();
  f.person.lives = f.sources.ledger[0].Neighborhood = 'SYNTHETIC Different Home';
  assert.deepEqual(check(f), []);
});
test('noPlace discloses only locationless events placed at ledger home', () => {
  const f = fixture(); f.sources.life[0].Name = ''; f.sources.life[0].Neighborhood = ''; f.person.noPlace = 1;
  assert.deepEqual(check(f), []);
  delete f.person.noPlace;
  assert.ok(check(f).some(s => s.startsWith('noPlace ')));
  rejects('noPlace', f => { f.person.noPlace = 1; });
  rejects('noPlace', f => { f.person.noPlace = 'yes'; });
  rejects('noPlace', f => { f.person.noPlace = 1; f.sources.life[0].Neighborhood = ''; f.person.lives = f.sources.ledger[0].Neighborhood = 'SYNTHETIC Elsewhere'; });
});
test('notShown accounts for omitted event citizens without excusing invented or ambiguous names', () => {
  const f = fixture(); f.hood.people = [];
  assert.ok(check(f).some(s => s.startsWith('missing-person ')));
  f.build.data.notShown = [{ n: f.person.n, role: f.person.role, why: 'SYNTHETIC capacity omission' }];
  assert.deepEqual(check(f), []);
  f.build.data.notShown.push(f.build.data.notShown[0]);
  assert.ok(check(f).some(s => s.startsWith('notShown ')));
  f.build.data.notShown.pop();
  f.sources.ledger[1].Name = f.person.n;
  f.sources.life.push({ ...f.sources.life[0], POPID: 'POP-90002' });
  assert.ok(check(f).some(s => s.startsWith('notShown ')));
  rejects('notShown', f => { f.build.data.notShown = [{ n: 'SYNTHETIC Nobody', why: 'SYNTHETIC absent' }]; });
  const partial = fixture();
  partial.build.data.notShown = [{ n: partial.person.n, why: 'SYNTHETIC omitted from a second street' }];
  assert.deepEqual(check(partial), [], 'per-street omission need not mean missing everywhere');
});
test('reflection prefix permits whitespace normalization and word-trim ellipsis', () => {
  const f = fixture();
  f.sources.reflections[0].ReflectionExcerpt = 'SYNTHETIC '.repeat(40);
  f.person.said.x = 'SYNTHETIC '.repeat(29).trim() + '…';
  assert.deepEqual(check(f), []);
});
test('reflections reject altered, empty, overlong, wrong-person and wrong-cycle excerpts', () => {
  rejects('reflection', f => { f.person.said.x = 'SYNTHETIC never said'; });
  rejects('reflection', f => { f.person.said.x = '…'; });
  rejects('reflection', f => { f.person.said.x = 'x'.repeat(301); f.sources.reflections[0].ReflectionExcerpt = f.person.said.x; });
  rejects('reflection', f => { f.sources.reflections[0].POPID = 'POP-90002'; });
  rejects('reflection', f => { f.person.saidMore[0].c = 100; });
  rejects('reflection', f => { f.person.said = null; });
  rejects('future', f => { f.person.said.c = 119; f.sources.reflections[0].Cycle = '119'; });
});
test('one answer shows once: the same words from the same cycle twice on a card fail; the same words from another cycle pass', () => {
  rejects('saidTwice', f => { f.sources.reflections.push({ ...f.sources.reflections[0], Timestamp: '2042-01-03T00:00:00Z' }); f.person.saidMore = [{ ...f.person.said }]; });
  const f = fixture();
  f.sources.reflections[1].ReflectionExcerpt = f.sources.reflections[0].ReflectionExcerpt;
  f.person.saidMore = [{ ...f.person.said, c: 99 }];
  assert.deepEqual(check(f), []);
});
test('business row and placement coverage cannot pass by filtering or duplication', () => {
  rejects('business', f => { f.hood.biz[0].n = 'SYNTHETIC invented business'; });
  rejects('business', f => { f.sources.businesses[0].Neighborhood = 'SYNTHETIC Elsewhere'; });
  rejects('duplicate', f => { f.hood.lay.places.push({ b: 0 }); });
  rejects('duplicate', f => { f.hood.biz.push(f.hood.biz[0]); });
  rejects('placement', f => { f.hood.lay.parcels[0].b = 999; });
  rejects('unplaced', f => { delete f.hood.lay.parcels[0].b; });
  rejects('unplaced', f => { f.hood.lay.places = []; });
  rejects('unplaced', f => f.sources.businesses.push({ BIZ_ID: 'BIZ-SYNTHETIC-3', Name: 'SYNTHETIC outside map', Neighborhood: 'SYNTHETIC City-wide' }));
});
function addUnplaced(f) {
  const b = { BIZ_ID: 'BIZ-SYNTHETIC-3', Name: 'SYNTHETIC outside map', Neighborhood: 'SYNTHETIC City-wide' };
  f.sources.businesses.push(b);
  f.build.data.unplacedBiz.push({ n: b.Name, hood: b.Neighborhood });
}
test('listed off-map businesses report known-unplaced; fake, duplicate and on-street exemptions fail', () => {
  const f = fixture(), reports = []; addUnplaced(f);
  assert.deepEqual(checkWorldView(f.build, f.sources, engine, f.second, reports), []);
  assert.equal(reports.length, 1); assert.match(reports[0], /^KNOWN-UNPLACED BIZ-SYNTHETIC-3:/);
  rejects('unplaced-list', f => { addUnplaced(f); f.build.data.unplacedBiz[0].n = 'SYNTHETIC forged'; });
  rejects('unplaced-list', f => { addUnplaced(f); f.build.data.unplacedBiz.push(f.build.data.unplacedBiz[0]); });
  rejects('unplaced-list', f => { delete f.hood.lay.parcels[0].b; f.build.data.unplacedBiz.push({ n: f.hood.biz[0].n, hood: f.hood.name }); });
  rejects('shape', f => { delete f.build.data.unplacedBiz; });
  rejects('shape', f => { delete f.build.data.notShown; });
});
test('duplicate/missing parcel ids and divergent builds fail', () => {
  rejects('duplicate', f => { f.hood.lay.parcels[1].id = f.hood.lay.parcels[0].id; });
  rejects('parcel', f => { delete f.hood.lay.parcels[0].id; });
  rejects('layout', f => { f.second.hoods[0].lay.L++; });
});
test('canon is checked independently of canonProblems and catches changed screen phrase', () => {
  rejects('canon', f => { f.sources.canon = 'SYNTHETIC unrelated'; });
  rejects('canon', f => { delete f.sources.style[f.hood.name]; });
  rejects('canon', f => { f.build.data.style[f.hood.name] = { q: 'SYNTHETIC invented' }; });
  rejects('canon', f => { f.build.canonProblems.push('SYNTHETIC missing landmark'); });
  rejects('canon', f => { f.sources.style[f.hood.name].set = ['synthetic']; f.sources.style.LANDMARKS.synthetic = 'SYNTHETIC absent landmark'; });
});
test('a street look hangs off canon phrases, and its lots and furniture stay off a page built without it', () => {
  const withLook = f => { f.sources.style[f.hood.name].look = { why: ['SYNTHETIC canon phrase'], pave: 'slab' }; f.build.data.style[f.hood.name] = f.sources.style[f.hood.name]; f.build.data.look = 1; };
  // built without the look, the page carries none of it: the source's look is still checked against canon, the page's style is the source less the look
  const offLook = f => { withLook(f); delete f.build.data.look; f.build.data.style[f.hood.name] = { ...f.sources.style[f.hood.name], look: undefined }; };
  { const f = fixture(); offLook(f); assert.deepEqual(check(f), []); }
  rejects('look', f => { withLook(f); delete f.build.data.look; });
  rejects('look', f => { offLook(f); f.sources.style[f.hood.name].look.why = ['SYNTHETIC phrase not in the file']; });
  { const f = fixture(); withLook(f); assert.deepEqual(check(f).filter(x => x.startsWith('look ')), []); }
  rejects('look', f => { withLook(f); f.sources.style[f.hood.name].look.why = []; });
  rejects('look', f => { withLook(f); f.sources.style[f.hood.name].look.why = ['SYNTHETIC phrase not in the file']; });
  rejects('look', f => { f.hood.lay.furn = { kerb: ['bench'], shop: [] }; });
  rejects('look', f => { f.hood.lay.parcels[1].wall = 'flats'; });
});
test('hood variety hangs off canon phrases and the sheet\'s BoomExposure, and is absent from a page built without it', () => {
  const entry = f => { f.sources.style.TECH = { [f.hood.name]: { why: ['SYNTHETIC canon phrase'], blocks: true, pavilions: true } }; };
  const withTech = (f, exp = 'born') => {
    entry(f); f.build.data.tech = 1;
    f.sources.nmap = [{ Neighborhood: f.hood.name, Cycle: '115', BoomExposure: ' ' + exp + ' ', BoomIndex: '0.9' }];
    f.hood.lay.tech = { why: ['SYNTHETIC canon phrase'], exp, furn: TECH_GADGETS[exp].slice(), boom: 0.9, pavilions: 1, blocks: [{ s: 1, z: -20, w: 20, h: 26, d: 18, x: 56 }] };
  };
  { const f = fixture(); withTech(f); assert.deepEqual(check(f).filter(x => x.startsWith('tech ')), []); }
  { const f = fixture(); entry(f); assert.deepEqual(check(f), []); } // the switch off: the page has none of it
  // the switch off: an entry whose phrase canon lacks (or with none) never fails the page — an idea left off never stops the publish
  { const f = fixture(); entry(f); f.sources.style.TECH[f.hood.name].why = ['SYNTHETIC phrase not in the file']; assert.deepEqual(check(f), []); }
  { const f = fixture(); entry(f); f.sources.style.TECH[f.hood.name].why = []; assert.deepEqual(check(f), []); }
  rejects('tech', f => { withTech(f); delete f.build.data.tech; });                                      // on the page without the switch
  { const f = fixture(); entry(f); f.build.data.tech = 1; f.second = structuredClone(f.build); assert.deepEqual(check(f).filter(x => x.startsWith('tech ')), []); } // the switch on in a week no street is eligible (its label has no pieces): nothing to wear, nothing fails
  rejects('tech', f => { withTech(f); f.sources.style.TECH[f.hood.name].why = ['SYNTHETIC phrase not in the file']; }); // a phrase canon does not have, switch on
  rejects('tech', f => { withTech(f); f.sources.style.TECH[f.hood.name].why = []; });
  // two streets the rule gives it, one left bare (each fails for that reason alone)
  failsWith(/^tech "SYNTHETIC Second": an entry, the sheet's label and a BoomIndex above 0, and the street does not wear it/, f => {
    withTech(f); const h2 = structuredClone(f.hood); h2.name = 'SYNTHETIC Second'; h2.people = []; h2.biz = []; delete h2.lay.tech; h2.lay.parcels = [{ id: 'synthetic-s01' }]; h2.lay.places = [];
    f.build.data.hoods.push(h2); f.sources.style[h2.name] = f.sources.style[f.hood.name]; f.build.data.style[h2.name] = f.sources.style[h2.name];
    f.sources.style.TECH[h2.name] = { why: ['SYNTHETIC canon phrase'], fins: true }; f.sources.nmap.push({ Neighborhood: h2.name, Cycle: '115', BoomExposure: 'anchor', BoomIndex: '1' });
    f.second = structuredClone(f.build); });
  { const f = fixture(); withTech(f); f.sources.nmap[0].BoomExposure = 'transit'; delete f.hood.lay.tech; assert.deepEqual(check(f).filter(x => x.startsWith('tech ') && !/no street wears it/.test(x)), []); } // a label TECH_GADGETS lacks: bare is right
  failsWith(/^tech .*boom 0\.5 is not the sheet's BoomIndex 0\.9/, f => { withTech(f); f.hood.lay.tech.boom = 0.5; });  // not the row's BoomIndex
  { const f = fixture(); withTech(f); f.sources.nmap[0].BoomIndex = '1.4'; f.hood.lay.tech.boom = 1; assert.deepEqual(check(f).filter(x => x.startsWith('tech ')), []); } // held to 1, as the build holds it
  failsWith(/^tech .*hoods\.js TECH gives pavilions and the page has none/, f => { withTech(f); delete f.hood.lay.tech.pavilions; }); // a dress the entry gives, left off
  failsWith(/^tech .*hoods\.js TECH gives blocks and the page has none/, f => { withTech(f); delete f.hood.lay.tech.blocks; });
  { const f = fixture(); withTech(f); f.hood.lay.tech.blocks = []; assert.deepEqual(check(f).filter(x => x.startsWith('tech ')), []); } // none of the blocks built: the list is there, empty
  failsWith(/^tech .*stands on the street's own ground or on the water side/, f => { withTech(f); f.hood.lay.water = 1; });  // a block on the water side
  // the switch as built against the page: on with no data.tech, off with it
  failsWith(/^switch "TECH": built with TECH=1 and the page carries no data\.tech/, f => { withTech(f); f.build.TECH = true; delete f.build.data.tech; delete f.hood.lay.tech; f.second = structuredClone(f.build); });
  failsWith(/^switch "TECH": built without TECH and the page carries data\.tech/, f => { withTech(f); f.build.TECH = false; f.second = structuredClone(f.build); });
  { const f = fixture(); withTech(f); f.build.TECH = true; f.second = structuredClone(f.build); assert.deepEqual(check(f).filter(x => /^(tech|switch) /.test(x)), []); }
  rejects('tech', f => { withTech(f); delete f.sources.style.TECH[f.hood.name]; });                      // a street with no canon entry
  // built by default (no TECH=1): only a street whose entry carries `yes` wears it, and that one must
  rejects('tech', f => { withTech(f); f.build.TECH_ONLY_YES = true; });                                  // dressed, and its entry has no yes
  { const f = fixture(); withTech(f); f.build.TECH_ONLY_YES = true; f.sources.style.TECH[f.hood.name].yes = true; f.second = structuredClone(f.build); assert.deepEqual(check(f).filter(x => x.startsWith('tech ')), []); }
  rejects('tech', f => { withTech(f); f.build.TECH_ONLY_YES = true; f.sources.style.TECH[f.hood.name].yes = true; delete f.hood.lay.tech; }); // approved, and left bare
  { const f = fixture(); entry(f); f.build.data.tech = 1; f.build.TECH_ONLY_YES = true; f.second = structuredClone(f.build); assert.deepEqual(check(f).filter(x => x.startsWith('tech ')), []); } // not approved, bare: right
  rejects('tech', f => { withTech(f); f.hood.lay.tech.why = ['SYNTHETIC phrase not in the file']; });
  rejects('tech', f => { withTech(f); f.sources.nmap[0].BoomExposure = 'anchor'; });                      // read off another label than the sheet's
  rejects('tech', f => { withTech(f); f.hood.lay.tech.furn.push('pillar'); });                            // a piece the label does not give
  rejects('tech', f => { withTech(f, 'new-build'); f.hood.lay.tech.furn = TECH_GADGETS.born.slice(); });
  rejects('tech', f => { withTech(f); f.sources.nmap[0].BoomIndex = '0'; });
  rejects('tech', f => { withTech(f); f.sources.nmap = []; });
  rejects('tech', f => { withTech(f); f.hood.lay.tech.fins = 1; });                                       // dress hoods.js does not give
  rejects('tech', f => { withTech(f); delete f.sources.style.TECH[f.hood.name].blocks; });
  rejects('tech', f => { withTech(f); f.hood.lay.tech.blocks[0].x = 4; });                                // a block on the street's own ground
});
test("a room is the kind the ledger row's own words give, and a trade's room needs its word in the row", () => {
  const kind = (n, s, on = true, can = ROOM_TRADES) => ROOM_KIND(n, s, on, can).kind;
  // the reads, one row each: what a name or a sector may and may not be taken to say
  assert.equal(kind('SYNTHETIC Printing', 'Services'), 'print');
  assert.equal(kind('SYNTHETIC Press', 'Services'), 'general'); // "Press" alone is not a print shop
  assert.equal(kind('SYNTHETIC Press & Bowl', 'Juice Bar / Cafe'), 'food');
  assert.equal(kind('SYNTHETIC Squeeze', 'Juice Bar'), 'general'); // not every bar pours
  assert.equal(kind('SYNTHETIC Karaoke', 'Karaoke Bar'), 'bar');
  assert.equal(kind('SYNTHETIC Barbers', 'Services'), 'barber');
  assert.equal(kind('SYNTHETIC Salon', 'Hair Salon / Services'), 'salon');
  assert.equal(kind('SYNTHETIC Growing Supply', 'Services'), 'general'); // "rowing" inside another word
  assert.equal(kind('SYNTHETIC Rowing Club', 'Private Club'), 'rowing');
  assert.equal(kind('SYNTHETICbook', 'Agent Communication'), 'office'); // "book" inside a name is not a bookshop
  assert.equal(kind('SYNTHETIC Books', 'Retail'), 'shop');
  assert.equal(kind('SYNTHETIC Pipeline', 'Workforce Development'), 'general');
  assert.equal(kind('SYNTHETIC Fund', 'Community Development'), 'office');
  assert.equal(kind('SYNTHETIC Driving School', 'Education'), 'general');
  assert.equal(kind('SYNTHETIC Childcare', 'Preschool & Early Education'), 'nursery');
  assert.equal(kind('SYNTHETIC Laundry', 'Property Management'), 'office'); // the name is read only where the sector says no more than Services
  assert.equal(kind('SYNTHETIC Laundry', 'Services'), 'laundry');
  assert.equal(kind('SYNTHETIC Laundry', 'Services', false), 'general'); // built without the rooms
  assert.equal(kind('SYNTHETIC Laundry', 'Services', true, {}), 'general'); // a trade the furniture file cannot furnish
  assert.equal(kind('SYNTHETIC Cafe', 'Restaurant & Dining', false), kind('SYNTHETIC Cafe', 'Restaurant & Dining')); // a room that was never the general one does not change
  // every trade the furniture file can furnish has its word stated in the check, and the word is in a row read as that trade
  Object.keys(ROOM_TRADES).forEach(k => assert.ok(ROOM_WORDS[k] instanceof RegExp, `no word stated for ${k}`));
  [['SYNTHETIC Laundry', 'Services'], ['SYNTHETIC Barbers', 'Services'], ['SYNTHETIC Auto', 'Services'], ['SYNTHETIC Gallery', 'Art Gallery'], ['SYNTHETIC Kayak & Paddle', 'Outdoor Rental / Services']]
    .forEach(([n, s]) => { const k = kind(n, s); assert.ok(ROOM_TRADES[k] && ROOM_WORDS[k].test(`${s} ${n}`), `${n}: ${k}`); });
  // on the page: each business carries the kind its row gives; none of it on a page built without the rooms
  const withRooms = f => { f.build.data.rooms = 1; f.hood.biz.forEach(b => { b.rk = kind(b.n, b.s); }); };
  { const f = fixture(); withRooms(f); assert.deepEqual(check(f).filter(x => x.startsWith('room ')), []); }
  rejects('room', f => { withRooms(f); f.hood.biz[0].rk = 'barber'; });
  rejects('room', f => { withRooms(f); delete f.hood.biz[0].rk; });
  rejects('room', f => { f.hood.biz[0].rk = 'general'; });
});
test('sex and role resolve to the actual snapshot rather than arbitrary prefix guesses', () => {
  rejects('sex', f => { f.person.g = 'm'; });
  rejects('sex', f => { f.sources.ledger[0].Gender = 'fictional'; });
  rejects('role', f => { f.person.role = 'SYNTHETIC invented role'; });
  const f = fixture(); f.sources.ledger[0].Gender = ''; f.person.g = '';
  assert.deepEqual(check(f), []);
});
test('actual engine age edges and unknown BirthYear behavior are exercised', () => {
  for (const [age, band] of [[12,'child'],[13,'teen'],[17,'teen'],[18,'youth'],[22,'youth'],[23,'youngAdult'],[35,'youngAdult'],[36,'adult'],[64,'adult'],[65,'senior']]) {
    const f = fixture(); f.sources.ledger[0].BirthYear = 2042 - age; f.person.ab = band;
    assert.deepEqual(check(f), [], `age ${age}`);
    f.person.ab = band === 'senior' ? 'child' : 'senior';
    assert.ok(check(f).some(s => s.startsWith('band ')), `wrong age ${age} must fail`);
  }
  for (const birthYear of ['', null, 'invalid', 1900, 2100]) {
    const f = fixture(); f.sources.ledger[0].BirthYear = birthYear; f.person.ab = 'adult';
    assert.deepEqual(check(f), []);
  }
});
test('calendar year boundaries, invalid cycles and stale metadata fail appropriately', () => {
  for (const [cycle, year] of [[1,2040],[52,2040],[53,2041],[104,2041],[105,2042]]) assert.equal(engine.year(cycle), year);
  rejects('year', f => { f.build.SIM_YEAR = 2043; });
  rejects('cycle', f => { f.sources.ledgerMeta.cycle = 114; });
  rejects('cycle', f => { f.sources.meta.cycle = 116; });
  rejects('cycle', f => { f.build.CYCLE = 0; });
});
test('home resolves complete membership, not just plausible names', () => {
  rejects('home', f => { f.person.home.with = ['SYNTHETIC stranger']; });
  rejects('home', f => { f.person.home.with = []; });
  rejects('home', f => { f.sources.households[0].Members = 'broken'; });
  rejects('home', f => { f.sources.households[0].Members = '{}'; });
  rejects('home', f => { f.sources.households[0].Members = '["POP-90002"]'; });
  rejects('home', f => { f.sources.households[0].Members = '["POP-90001","POP-99999"]'; });
  rejects('home', f => { f.person.hh = 'HH-SYNTHETIC-OTHER'; });
  rejects('home', f => { f.person.home.housing = 'owned'; });
});
test('employer/key person links must resolve via the linked id', () => {
  rejects('employer', f => { f.person.emp = 'SYNTHETIC Venue'; });
  rejects('runs', f => { f.sources.businesses[0].Key_Personnel = 'POP-900010'; });
  rejects('runs', f => { f.person.runs[0].hood = 'SYNTHETIC Elsewhere'; });
  rejects('runs', f => { f.person.runs.push(f.person.runs[0]); });
});
test('missing optional relationships are not invented', () => {
  const f = fixture(); for (const key of ['home','hh','emp','runs','said','saidMore','role']) delete f.person[key];
  delete f.sources.ledger[0].RoleType;
  assert.deepEqual(check(f), []);
});
test('empty or malformed rendered scope and duplicate source ids cannot pass vacuously', () => {
  rejects('shape', f => { f.build.data.hoods = f.build.hoods = []; });
  rejects('shape', f => { f.person.all = null; });
  rejects('source', f => { f.sources.ledger.push(f.sources.ledger[0]); });
  rejects('source', f => { f.sources.businesses.push(f.sources.businesses[0]); });
});

function diskFixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'world-view-check-synthetic-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const f = fixture();
  const write = (relative, text) => { const p = path.join(dir, relative); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
  write('output/beats/meta.json', JSON.stringify(f.sources.meta));
  write('output/simulation_ledger_snapshot.meta.json', JSON.stringify(f.sources.ledgerMeta));
  for (const [name, key] of [['LifeHistory_Log','life'],['Reflection_Intake','reflections'],['Business_Ledger','businesses'],['Household_Ledger','households']]) {
    write(`output/beats/${name}.jsonl`, f.sources[key].map(r => JSON.stringify(r)).join('\n'));
  }
  write('output/simulation_ledger_snapshot.jsonl', f.sources.ledger.map(r => JSON.stringify(r)).join('\n'));
  write('docs/canon/INSTITUTIONS.md', f.sources.canon);
  write('world-view/hoods.js', 'module.exports = ' + JSON.stringify(f.sources.style));
  write('world-view/build.js', 'module.exports = ' + JSON.stringify(f.build));
  for (const relative of ['phase01-config/advanceSimulationCalendar.js','phase05-citizens/citizenContextBuilder.js']) write(relative, fs.readFileSync(path.join(ROOT, relative), 'utf8'));
  const messages = { out: [], err: [] }, io = { log: s => messages.out.push(s), error: s => messages.err.push(s) };
  return { dir, write, io, messages, f };
}
test('disk runner requires two builds and returns nonzero with one line per failure', t => {
  const d = diskFixture(t);
  assert.equal(run(d.dir, d.io), 0); assert.match(d.messages.out[0], /^PASS world-view/);
  d.write('world-view/build.js', `const count = require('./count'); count.n++; module.exports = ${JSON.stringify(d.f.build)}; module.exports.data.hoods[0].lay.L += count.n;`);
  d.write('world-view/count.js', 'module.exports = { n: 0 };');
  assert.equal(run(d.dir, d.io), 1); assert.ok(d.messages.err.some(s => s.startsWith('FAIL layout ')));
  assert.ok(d.messages.err.every(s => !/[\r\n]/.test(s)));
});
test('disk runner fails loud on missing and malformed source files', t => {
  const d = diskFixture(t);
  d.write('output/beats/Household_Ledger.jsonl', '{bad JSON}\n');
  assert.equal(run(d.dir, d.io), 1); assert.match(d.messages.err[0], /Household_Ledger\.jsonl:1:/);
  fs.unlinkSync(path.join(d.dir, 'output/beats/Household_Ledger.jsonl'));
  assert.equal(run(d.dir, d.io), 1); assert.match(d.messages.err[1], /ENOENT/);
});
test('disk runner refuses sources changed during module construction', t => {
  const d = diskFixture(t);
  d.write('world-view/build.js', `require('node:fs').writeFileSync(require('node:path').join(__dirname,'../output/beats/meta.json'), '{"cycle":116}'); module.exports = ${JSON.stringify(d.f.build)};`);
  assert.equal(run(d.dir, d.io), 1); assert.match(d.messages.err[0], /source files changed during check/);
});

test('disk runner reports known-unplaced separately and still fails genuine missing placements', t => {
  const d = diskFixture(t); addUnplaced(d.f);
  d.write('output/beats/Business_Ledger.jsonl', d.f.sources.businesses.map(r => JSON.stringify(r)).join('\n'));
  d.write('world-view/build.js', 'module.exports = ' + JSON.stringify(d.f.build));
  assert.equal(run(d.dir, d.io), 0);
  assert.match(d.messages.out[0], /^KNOWN-UNPLACED BIZ-SYNTHETIC-3:/);
  assert.match(d.messages.out[1], /1 known-unplaced businesses/);
  delete d.f.hood.lay.parcels[0].b;
  d.write('world-view/build.js', 'module.exports = ' + JSON.stringify(d.f.build));
  assert.equal(run(d.dir, d.io), 1);
  assert.ok(d.messages.err.some(s => s.startsWith('FAIL unplaced ')));
});

// who knows whom: ties and the saved conversations that ride on them
function tied(f, over) {
  const row = Object.assign({ BondId: 'BOND-SYN', CitizenA: 'POP-90001', CitizenB: 'POP-90002', BondType: 'friendship', Intensity: '6.5', Status: 'active', CycleCreated: '102', LastUpdate: '115', Notes: 'seeded [Deepened into friendship C115]' }, over || {});
  f.sources.bonds = [row];
  f.sources.exchanges = { 'exchange_c114_2042-01-01_conversation.md': '# Exchange\n\n- participants: POP-90002 SYNTHETIC Citizen Two | POP-90001 SYNTHETIC Citizen One\n\n---\n\n**SYNTHETIC Citizen Two:** SYNTHETIC hello.\n\n**SYNTHETIC Citizen One:** SYNTHETIC reply.\n' };
  f.build.data.ties = [{ a: 'POP-90001', b: 'POP-90002', t: 'friendship', i: 6.5, note: '[Deepened into friendship C115]', since: 102, up: 115, talk: { c: 114, lines: [[1, 'SYNTHETIC hello.'], [0, 'SYNTHETIC reply.']] } }];
  f.build.data.offStreet = { 'POP-90002': 'SYNTHETIC Citizen Two' };
  return f;
}
test('a tie is an active bond row, in the row\'s order, with the pair\'s latest saved conversation', () => {
  assert.deepEqual(check(tied(fixture())), []);
  rejects('tie', f => { tied(f); f.build.data.ties[0].t = 'rivalry'; });                          // not the row's type
  rejects('tie', f => { tied(f); f.build.data.ties[0].i = 9; });                                  // not the row's intensity
  rejects('tie', f => { tied(f, { Status: 'dormant' }); });                                       // a faded bond shown
  rejects('tie', f => { tied(f, { CitizenB: 'SYNTHETIC Citizen Two' }); });                       // a bare name is not a citizen id
  rejects('tie', f => { tied(f); f.build.data.ties = []; f.build.data.offStreet = {}; });         // an active bond left off the page
  rejects('tie', f => { tied(f); delete f.build.data.ties[0].talk; });                            // a saved conversation left off
  rejects('tie', f => { tied(f); f.build.data.ties[0].talk.lines[0][1] = 'SYNTHETIC other words.'; }); // not the words on file
  rejects('tie', f => { tied(f); f.sources.exchanges = { 'exchange_c116_2042-01-09_conversation.md': Object.values(f.sources.exchanges)[0] }; }); // a later cycle's conversation is not this page's
  rejects('tie', f => { tied(f); f.build.data.offStreet['POP-90002'] = 'SYNTHETIC Wrong Name'; }); // an off-street name that is not the ledger's
  rejects('tie', f => { tied(f); f.build.data.ties[0].a = 'POP-90002'; f.build.data.ties[0].b = 'POP-90001'; }); // not in the row's order
});

// homes: a household on a lot of its street
function housed(f, over) {
  Object.assign(f.sources.households[0], { Status: 'active', Neighborhood: f.hood.name, HeadOfHousehold: 'POP-90001', MonthlyRent: '2400', FormedCycle: '84' }, over || {});
  f.hood.homes = [{ hh: 'HH-SYNTHETIC', own: 0, type: 'couple', mem: [['POP-90001', 'SYNTHETIC Citizen One'], ['POP-90002', 'SYNTHETIC Citizen Two']], head: 'POP-90001', rent: 2400, since: 84, lot: 'synthetic-e02', unit: '2a' }];
  f.hood.lay.parcels[1].hm = [0];
  f.second = structuredClone(f.build);
  return f;
}
test('a home is an active household row on one lot of its own street', () => {
  assert.deepEqual(check(housed(fixture())), []);
  rejects('home', f => { housed(f); f.hood.homes[0].own = 1; });                                   // the row says rented
  rejects('home', f => { housed(f); f.hood.homes[0].rent = 9999; });                               // not the row's rent
  rejects('home', f => { housed(f); f.hood.homes[0].mem[1][1] = 'SYNTHETIC Wrong Name'; });        // a member named off the ledger
  rejects('home', f => { housed(f); f.hood.homes = []; delete f.hood.lay.parcels[1].hm; });        // an active household with no home
  rejects('home', f => { housed(f); f.hood.homes[0].lot = 'synthetic-e99'; });                     // a lot the street does not have
  rejects('home', f => { housed(f); delete f.hood.lay.parcels[1].hm; });                           // the lot does not point back
  rejects('home', f => { housed(f, { Status: 'dissolved' }); });                                   // a dissolved household shown
  rejects('home', f => { housed(f, { Neighborhood: 'SYNTHETIC Elsewhere' });

// the residential block: a street of its own beside the main one; a home may stand on a lot of either
function onBlock(f) {
  housed(f);
  delete f.hood.lay.parcels[1].hm; delete f.hood.homes[0].unit;
  f.hood.block = { L: 60, Lm: 60, water: 0, slope: 0, places: [], parcels: [{ id: 'synthetic-re01', s: 1, z: -10, w: 8, k: 'h', h: 5, d: 8, res: 1, hm: [0] }] };
  f.hood.homes[0].lot = 'synthetic-re01';
  f.second = structuredClone(f.build);
  return f;
}
test('a home may stand on a lot of the neighborhood\'s residential block', () => {
  assert.deepEqual(check(onBlock(fixture())), []);
  rejects('home', f => { onBlock(f); f.hood.homes[0].lot = 'synthetic-re09'; f.second = structuredClone(f.build); });   // a lot neither street has
  rejects('home', f => { onBlock(f); delete f.hood.block.parcels[0].hm; f.second = structuredClone(f.build); });       // the block's lot does not point back
  rejects('layout', f => { onBlock(f); f.second.data.hoods[0].block.parcels[0].z = -11; });                            // the block is laid out the same on every build
});
 });                   // a household of another neighborhood
  rejects('home', f => { housed(f); delete f.hood.homes[0].unit; });                               // a building home with no unit
});

// the week's notices: faith events and sports feed rows
function noticed(f) {
  f.sources.faith = [{ Cycle: '115', Organization: 'SYNTHETIC Venue', FaithTradition: 'SYNTHETIC', EventType: 'community_program', EventDescription: 'SYNTHETIC  supper served', Neighborhood: f.hood.name, Attendance: '40', Status: 'occurred' }, { Cycle: '114', Organization: 'SYNTHETIC Venue', EventDescription: 'SYNTHETIC last week', Neighborhood: f.hood.name }];
  f.sources.faithOrgs = [{ Organization: 'SYNTHETIC Venue', Leader: 'SYNTHETIC Leader', LeaderPOPID: 'POP-90002', Congregation: '300', Character: 'synthetic' }];
  f.sources.sports = [{ Cycle: '115', TeamsUsed: 'SYNTHETIC Team', EventType: 'game-result', StoryAngle: 'SYNTHETIC headline', Notes: 'SYNTHETIC note.', HomeNeighborhood: f.hood.name, Streak: '-', WeekRecord: 'H:W', 'Team Record': '1-0' }];
  f.hood.notes = [{ k: 'f', n: 'SYNTHETIC Venue', x: 'SYNTHETIC supper served', type: 'community_program', trad: 'SYNTHETIC', att: 40, leader: 'SYNTHETIC Leader', lid: 'POP-90002', cong: 300, ch: 'synthetic', b: 1 },
    { k: 's', n: 'SYNTHETIC Team', x: 'SYNTHETIC headline', type: 'game-result', notes: 'SYNTHETIC note.', rec: '1-0', week: 'H:W' }];
  f.hood.gameNight = 1; // the row is a home game filed to this neighborhood
  f.second = structuredClone(f.build);
  return f;
}
test('a notice is a row of this cycle on its own street, word for word', () => {
  assert.deepEqual(check(noticed(fixture())), []);
  rejects('notice', f => { noticed(f); f.hood.notes[0].x = 'SYNTHETIC other words'; });      // not the ledger's line
  rejects('notice', f => { noticed(f); f.hood.notes[0].att = 4000; });                        // not the ledger's count
  rejects('notice', f => { noticed(f); f.hood.notes[0].b = 0; });                             // at a building that is not its own
  rejects('notice', f => { noticed(f); f.hood.notes.pop(); });                                // a sports row of this cycle left off
  rejects('notice', f => { noticed(f); delete f.hood.gameNight; f.second = structuredClone(f.build); }); // a home game with no game night on its street
  rejects('notice', f => { noticed(f); f.hood.notes[1].b = 0; f.second = structuredClone(f.build); });   // a team's news put at a building that is not the team's
  rejects('notice', f => { noticed(f); f.hood.notes[1].x = 'SYNTHETIC invented headline'; }); // not the feed's headline
  rejects('notice', f => { noticed(f); f.hood.notes.push({ k: 'f', n: 'SYNTHETIC Venue', x: 'SYNTHETIC last week', type: '' }); }); // last cycle's event
});

test('someone marked as working on their street has an Active roster row there', () => {
  const ok = fixture(); ok.sources.roster = [{ BIZ_ID: 'BIZ-SYNTHETIC-2', POP_ID: 'POP-90001', Status: 'Active' }]; ok.person.wk = 1; ok.second = structuredClone(ok.build);
  assert.deepEqual(check(ok), []);
  rejects('staff', f => { f.person.wk = 1; });                                                                          // no roster row at all
  rejects('staff', f => { f.sources.roster = [{ BIZ_ID: 'BIZ-SYNTHETIC-2', POP_ID: 'POP-90001', Status: 'PENDING' }]; f.person.wk = 1; }); // not an active row
  rejects('staff', f => { f.sources.roster = [{ BIZ_ID: 'BIZ-SYNTHETIC-2', POP_ID: 'POP-90001', Status: 'Active' }]; }); // a roster row the page left off
});

test('a lived event and an initiative stand on their street as their own rows', () => {
  const mk = f => {
    f.sources.lived = [{ id: 'retirement:POP-90001:115', kind: 'retirement', cycle: 115, subject: 'POP-90001', subjectName: 'SYNTHETIC Citizen One', neighborhood: f.hood.name, roleType: 'SYNTHETIC role', recipients: [{ pop: 'POP-90001', rel: 'self', name: 'SYNTHETIC Citizen One' }] }];
    f.sources.initiatives = [{ InitiativeID: 'INIT-SYN', Name: 'SYNTHETIC Initiative', Status: 'passed', ImplementationPhase: 'underway', Stage: 'Standing', Budget: '1000', AffectedNeighborhoods: f.hood.name + ', SYNTHETIC Elsewhere', BizID: 'BIZ-SYNTHETIC-2' }, { InitiativeID: 'INIT-SYN2', Name: 'SYNTHETIC Failed', Status: 'failed', AffectedNeighborhoods: f.hood.name }];
    f.hood.notes = [{ k: 'l', id: 'retirement:POP-90001:115', n: 'SYNTHETIC Citizen One', kind: 'retirement', c: 115, x: 'Retired this week \u00B7 SYNTHETIC role', role: 'SYNTHETIC role', sub: 'POP-90001', b: 0 },
      { k: 'i', id: 'INIT-SYN', n: 'SYNTHETIC Initiative', st: 'passed', x: 'passed \u00B7 underway \u00B7 stage: standing', ph: 'underway', stage: 'Standing', bud: 1000, hoods: f.hood.name + ', SYNTHETIC Elsewhere', b: 1 }];
    f.second = structuredClone(f.build); return f;
  };
  assert.deepEqual(check(mk(fixture())), []);
  rejects('notice', f => { mk(f); f.hood.notes[0].x = 'Died this week'; });                 // not what the row says happened
  rejects('notice', f => { mk(f); f.hood.notes[1].st = 'failed'; });                         // not the row's status
  rejects('notice', f => { mk(f); f.hood.notes[1].b = 0; });                                 // at a building that is not its office
  rejects('notice', f => { mk(f); f.hood.notes.push({ k: 'i', id: 'INIT-SYN2', n: 'SYNTHETIC Failed', st: 'failed', x: 'failed' }); }); // a failed initiative shown
  rejects('notice', f => { mk(f); f.hood.notes.shift(); });                                  // a lived event left off
});

test('programs, cultural figures and a station row stand on their street as listed', () => {
  const mk = f => {
    f.sources.programs = [{ Name: 'SYNTHETIC Program', Type: 'arts', Founder_POPID: 'POP-90001', Neighborhood: f.hood.name, Founded_Cycle: '101', Status: 'active' }, { Name: 'SYNTHETIC Closed', Neighborhood: f.hood.name, Status: 'closed' }];
    f.sources.cultural = [{ Name: 'SYNTHETIC Figure', RoleType: 'Artist', Status: 'Active', UniverseLinks: 'POP-90002', Neighborhood: f.hood.name }];
    f.sources.transit = [{ Cycle: '115', Station: 'SYNTHETIC Station', RidershipVolume: '1200', OnTimePerformance: '0.9', Notes: '' }, { Cycle: '115', Station: '', Corridor: 'SYNTHETIC Corridor' }];
    f.sources.stationBase = { 'SYNTHETIC Station': { hood: f.hood.name, base: 1000 } };
    f.hood.notes = [{ k: 'p', n: 'Community programs', x: 'SYNTHETIC Program', list: [{ n: 'SYNTHETIC Program', type: 'arts', f: 'POP-90001', fn: 'SYNTHETIC Citizen One', since: 101 }] },
      { k: 'c', n: 'Cultural figures', x: 'SYNTHETIC Figure', list: [{ n: 'SYNTHETIC Figure', role: 'Artist', pop: 'POP-90002' }] },
      { k: 't', n: 'SYNTHETIC Station station', x: '1,200 riders \u00B7 90% on time', st: 'SYNTHETIC Station', riders: 1200, ot: 0.9, base: 1000 }];
    f.second = structuredClone(f.build); return f;
  };
  assert.deepEqual(check(mk(fixture())), []);
  rejects('notice', f => { mk(f); f.hood.notes[0].list.push({ n: 'SYNTHETIC Closed' }); });   // a program that is not active
  rejects('notice', f => { mk(f); f.hood.notes[1].list[0].role = 'Mayor'; });                 // not the ledger's role
  rejects('notice', f => { mk(f); f.hood.notes[2].riders = 99999; });                         // not the row's ridership
  rejects('notice', f => { mk(f); f.hood.notes.pop(); });                                     // a station row left off
});

test('a world event and a street texture stand on their street in the engine\'s words', () => {
  const mk = f => {
    f.sources.world = [{ Cycle: '115', EventDescription: 'SYNTHETIC minor pursuit', EventType: 'safety-incident', Domain: 'SAFETY', Severity: 'low', Neighborhood: f.hood.name }, { Cycle: '115', EventDescription: 'SYNTHETIC supper', Domain: 'FAITH', Neighborhood: f.hood.name }];
    f.sources.textures = [{ Cycle: '115', Domain: 'COMMUNITY', Neighborhood: f.hood.name, TextureKey: 'street_noise', Reason: 'SYNTHETIC noise', Intensity: 'low' }, { Cycle: '115', Domain: 'GENERAL', Neighborhood: '', TextureKey: 'busy_cycle', Reason: 'SYNTHETIC citywide' }];
    f.hood.notes = [{ k: 'w', n: 'Safety', x: 'SYNTHETIC minor pursuit', type: 'safety-incident', sev: 'low' }, { k: 'x', n: 'Community', x: 'SYNTHETIC noise', key: 'street_noise', sev: 'low' }];
    f.second = structuredClone(f.build); return f;
  };
  assert.deepEqual(check(mk(fixture())), []);
  rejects('notice', f => { mk(f); f.hood.notes[0].x = 'SYNTHETIC major pursuit'; });                       // not the engine's line
  rejects('notice', f => { mk(f); f.hood.notes.push({ k: 'w', n: 'Faith', x: 'SYNTHETIC supper' }); });   // a faith world event shown twice
  rejects('notice', f => { mk(f); f.hood.notes.push({ k: 'x', n: 'General', x: 'SYNTHETIC citywide', key: 'busy_cycle' }); }); // a citywide texture put on a street
  rejects('notice', f => { mk(f); f.hood.notes.shift(); });                                                // a world event left off
});

test('the overview map joins exactly the neighborhoods the sim says border each other', () => {
  const mk = f => {
    const two = structuredClone(f.hood); two.name = 'SYNTHETIC Second'; two.people = []; two.biz = []; two.lay = { L: 110, water: 0, slope: 0, parcels: [], places: [] };
    f.build.hoods.push(two); f.sources.style[two.name] = f.sources.style[f.hood.name]; f.build.data.style[two.name] = f.sources.style[f.hood.name];
    f.sources.nmap = [{ Cycle: '115', Neighborhood: f.hood.name, Adjacent: 'SYNTHETIC Second, SYNTHETIC Off The Page', District: 'D1', TrajectoryMomentum: '5', NeighborhoodTrajectory: 'steady' }, { Cycle: '115', Neighborhood: two.name, Adjacent: f.hood.name, District: 'D2', TrajectoryMomentum: '5', NeighborhoodTrajectory: 'steady' }];
    f.build.hoods.forEach(h => { h.state = { dir: 'steady', scale: 0 }; });
    f.build.data.map = { xy: [[0, 0], [1, 1]], edges: [[0, 1]], d: ['D1', 'D2'] };
    f.second = structuredClone(f.build); return f;
  };
  assert.deepEqual(check(mk(fixture())), []);
  rejects('map', f => { mk(f); f.build.data.map.edges = []; });                 // a border the map leaves out
  rejects('map', f => { mk(f); f.build.data.map.d[1] = 'D9'; });               // not the row's district
  rejects('map', f => { mk(f); f.build.data.map.xy.pop(); });                  // a neighborhood with no place on it
});

test('the street\'s numbers are the cells of its own rows', () => {
  const mk = f => { f.sources.nmap = [{ Cycle: '115', Neighborhood: f.hood.name, Sentiment: '0.11', TrajectoryMomentum: '5', NeighborhoodTrajectory: 'steady' }]; f.sources.crime = [{ Neighborhood: f.hood.name, IncidentCount: '5' }]; f.hood.state = { dir: 'steady', scale: 0 }; f.hood.nums = { map: { Sentiment: '0.11' }, crime: { IncidentCount: '5' } }; f.second = structuredClone(f.build); return f; };
  assert.deepEqual(check(mk(fixture())), []);
  rejects('numbers', f => { mk(f); f.hood.nums.map.Sentiment = '0.9'; });       // not the row's cell
  rejects('numbers', f => { mk(f); f.hood.nums.crime.Hotspot = 'yes'; });       // a cell the row does not have
});

// 2026-12-10: the rules added with one body, the open hospital stay and the whole day
const failsWith = (re, mutate) => { const f = fixture(); mutate(f); const got = check(f); assert.ok(got.some(x => re.test(x)), `expected ${re}, got ${JSON.stringify(got)}`); };
test('a person drawn on a second street fails', () => {
  failsWith(/^identity .*second street/, f => { const h2 = structuredClone(f.hood); h2.name = 'SYNTHETIC District Two'; f.build.hoods.push(h2); f.second = structuredClone(f.build); });
});
test('an open hospital stay is on the page as its row says, and a closed one is not', () => {
  const stay = { POPID: 'POP-90001', Cause: 'SYNTHETIC cause', AdmitCycle: '114', DischargeCycle: '' };
  const withStay = (f, care, row) => { f.sources.hospital = [row || stay]; if (care) f.person.care = care; f.second = structuredClone(f.build); };
  { const f = fixture(); withStay(f, { since: 114, cause: 'SYNTHETIC cause' }); assert.deepEqual(check(f), []); }
  failsWith(/^care .*not on their page/, f => withStay(f, null));
  failsWith(/^care .*no open Hospital_Ledger stay says this/, f => withStay(f, { since: 113, cause: 'SYNTHETIC cause' }));
  failsWith(/^care .*no open Hospital_Ledger stay says this/, f => withStay(f, { since: 114, cause: 'SYNTHETIC cause' }, Object.assign({}, stay, { DischargeCycle: '115' })));
  { const f = fixture(); withStay(f, null, Object.assign({}, stay, { DischargeCycle: '115', StatusNow: 'active' })); assert.deepEqual(check(f), []); }
});
test('the day is every timed row of the person, whichever street the row names', () => {
  const timed = { POPID: 'POP-90001', Name: 'SYNTHETIC Citizen One', Neighborhood: 'SYNTHETIC Elsewhere', Cycle: '115', EventTag: 'Daily-Warmth-Up-S|when:morning', EventText: 'SYNTHETIC morning elsewhere.' };
  const add = f => { f.sources.life.push(timed); f.person.all.push(['p', timed.EventText]); };
  { const f = fixture(); add(f); f.person.day = [{ w: 0, x: timed.EventText }]; f.second = structuredClone(f.build); assert.deepEqual(check(f), []); }
  failsWith(/^day .*1 timed rows this cycle, 0 on the day/, f => { add(f); f.second = structuredClone(f.build); });
});

test('a bet on the page is the bettor\'s own slip of this cycle, and every such slip is there', () => {
  const slip = { WagerId: 'w1', POPID: 'POP-90001', CyclePlaced: '115', CycleSettled: '', MarketFamily: 'sports', MarketId: 'sports:oaks', Side: 'win', Stake: '180', Payout: '0', Status: 'open' };
  const line = 'Has $180 on SYNTHETIC words, placed week 115.';
  { const f = fixture(); f.sources.casino = [slip]; f.person.bets = [line]; f.build.data.bets = { oaks: { all: 1, hoods: { [f.hood.name]: 1 } }, as: { all: 0, hoods: {} } }; f.second = structuredClone(f.build); assert.deepEqual(check(f), []); }
  failsWith(/^bets .*1 slips this cycle on Casino_Ledger, 0 on the page/, f => { f.sources.casino = [slip]; });
  failsWith(/^bets .*no slip of theirs this cycle says this/, f => { f.sources.casino = [slip]; f.person.bets = ['Has $999 on SYNTHETIC words, placed week 115.']; f.second = structuredClone(f.build); });
  failsWith(/^bets "oaks": 1 people have an open slip on the club, the notice says 0/, f => { f.sources.casino = [slip]; f.person.bets = [line]; f.build.data.bets = { oaks: { all: 0, hoods: {} }, as: { all: 0, hoods: {} } }; f.second = structuredClone(f.build); });
});
test('city hall lists each active seat once, as the offices record has it', () => {
  const rows = [{ Title: 'Mayor', Type: 'elected', District: 'citywide', Holder: 'SYNTHETIC Mayor', PopId: 'POP-90002', Status: 'active' }, { Title: 'City Council District 1', Type: 'elected', District: 'D1', Holder: 'SYNTHETIC Member', PopId: '', Status: 'active' }, { Title: 'Clerk', Type: 'appointed', District: 'citywide', Holder: 'SYNTHETIC Gone', PopId: '', Status: 'vacant' }];
  const hall = () => ({ elected: [{ t: 'Mayor', n: 'SYNTHETIC Mayor', id: 'POP-90002' }], council: [{ t: 'District 1', n: 'SYNTHETIC Member' }], appointed: [] });
  { const f = fixture(); f.sources.offices = rows; f.hood.biz[0].offices = hall(); f.second = structuredClone(f.build); assert.deepEqual(check(f), []); }
  failsWith(/^offices .*no active seat says Mayor: SYNTHETIC Other/, f => { f.sources.offices = rows; const h = hall(); h.elected[0].n = 'SYNTHETIC Other'; f.hood.biz[0].offices = h; f.second = structuredClone(f.build); });
  failsWith(/^offices .*2 active seats on Civic_Office_Ledger, 1 listed/, f => { f.sources.offices = rows; const h = hall(); h.council = []; f.hood.biz[0].offices = h; f.second = structuredClone(f.build); });
});

test('an open slip from an earlier week is still the bettor\'s, and a private question row is no notice', () => {
  const slip = { WagerId: 'w2', POPID: 'POP-90001', CyclePlaced: '112', CycleSettled: '', MarketFamily: 'sports', MarketId: 'sports:oaks', Side: 'win', Stake: '50', Payout: '0', Status: 'open' };
  failsWith(/^bets .*1 slips this cycle on Casino_Ledger, 0 on the page/, f => { f.sources.casino = [slip]; f.build.data.bets = { oaks: { all: 1, hoods: { [f.hood.name]: 1 } }, as: { all: 0, hoods: {} } }; f.second = structuredClone(f.build); });
  failsWith(/no .*row|not .*(on|in) /i, f => { f.sources.sports = [{ Cycle: String(f.build.data.cycle), EventType: 'player-feature', EventTrigger: 'question', TeamsUsed: 'Oaks', Notes: 'SYNTHETIC private words', StoryAngle: 'SYNTHETIC private words', HomeNeighborhood: f.hood.name }]; (f.hood.notes = f.hood.notes || []).push({ k: 's', n: 'Oaks', x: 'SYNTHETIC private words', type: 'player-feature' }); f.second = structuredClone(f.build); });
});

test('last night, a fine, council work and city money are each the record\'s own rows', () => {
  failsWith(/^night .*0 night lines name this business, 1 on its panel/, f => { f.hood.biz[0].night = [{ id: f.person.id, n: 'SYNTHETIC', x: 'SYNTHETIC was here last night' }]; f.second = structuredClone(f.build); });
  failsWith(/^night .*their night line names no business, the page has BIZ-90009/, f => { f.person.ln = 'BIZ-90009'; f.second = structuredClone(f.build); });
  failsWith(/^paid .*City_Treasury gives 0 line\(s\) naming them/, f => { f.person.paid = ['Paid the city $500: SYNTHETIC ticket, week 1.']; f.second = structuredClone(f.build); });
  const hall = f => { f.sources.offices = [{ Title: 'Mayor', Type: 'elected', District: 'citywide', Holder: 'SYNTHETIC Mayor', PopId: '', Status: 'active' }]; f.hood.biz[0].offices = { elected: [{ t: 'Mayor', n: 'SYNTHETIC Mayor' }], council: [], appointed: [] }; };
  failsWith(/^worked .*no initiative row of this cycle says Mayor SYNTHETIC Mayor worked SYNTHETIC Plan/, f => { hall(f); f.hood.biz[0].offices.worked = [{ t: 'Mayor', n: 'SYNTHETIC Mayor', init: 'SYNTHETIC Plan' }]; f.second = structuredClone(f.build); });
  failsWith(/^money .*1 City_Treasury rows this cycle, 0 at/, f => { hall(f); f.sources.treasury = [{ Cycle: String(f.build.data.cycle), Entry: 'REVENUE', Amount: '5', Counterparty: 'SYNTHETIC', BalanceAfter: '5', Note: 'SYNTHETIC' }]; f.second = structuredClone(f.build); });
  failsWith(/^money .*row 1 is not the treasury's/, f => { hall(f); f.sources.treasury = [{ Cycle: String(f.build.data.cycle), Entry: 'REVENUE', Amount: '5', Counterparty: 'SYNTHETIC', BalanceAfter: '5', Note: 'SYNTHETIC' }]; f.hood.biz[0].offices.money = { rows: [{ amt: 9, cp: 'SYNTHETIC', note: 'SYNTHETIC' }], bal: 5 }; f.second = structuredClone(f.build); });
});

test('in the paper is a printed piece that names them, headline and byline as the index has them', () => {
  const piece = f => ({ title: 'SYNTHETIC headline', byline: 'SYNTHETIC Writer', cycle: f.build.data.cycle, published: true, citizens: [{ popid: f.person.id, name: f.person.n }] });
  { const f = fixture(); f.sources.articles = [piece(f)]; f.person.paper = [{ c: f.build.data.cycle, t: 'SYNTHETIC headline', by: 'SYNTHETIC Writer' }]; f.second = structuredClone(f.build); assert.deepEqual(check(f), []); }
  failsWith(/^paper .*1 printed piece\(s\) name them, 0 on the page/, f => { f.sources.articles = [piece(f)]; });
  failsWith(/^paper .*0 printed piece\(s\) name them, 1 on the page/, f => { f.sources.articles = [Object.assign(piece(f), { published: false })]; f.person.paper = [{ c: f.build.data.cycle, t: 'SYNTHETIC headline', by: 'SYNTHETIC Writer' }]; f.second = structuredClone(f.build); });
  failsWith(/^paper .*no printed piece names them with this headline/, f => { f.sources.articles = [piece(f)]; f.person.paper = [{ c: f.build.data.cycle, t: 'SYNTHETIC other', by: 'SYNTHETIC Writer' }]; f.second = structuredClone(f.build); });
});

test('an article index id attached to another name is not that person in the paper', () => {
  failsWith(/^paper .*0 printed piece\(s\) name them, 1 on the page/, f => { f.sources.articles = [{ title: 'SYNTHETIC headline', byline: 'SYNTHETIC Writer', cycle: f.build.data.cycle, published: true, citizens: [{ popid: f.person.id, name: 'SYNTHETIC Someone Else' }] }]; f.person.paper = [{ c: f.build.data.cycle, t: 'SYNTHETIC headline', by: 'SYNTHETIC Writer' }]; f.second = structuredClone(f.build); });
});

// GONE (2026-12-13, the C120 rehearsal): the fire archives a traded player or someone who died in the same cycle
// their last lines are written, and the ledger snapshot (dumped after the fire) no longer has them.
test('someone the fire took off the ledger this cycle is proven by their Citizen_Archive row, and only by that row', () => {
  const withGone = (f, arch = {}, page = {}) => {
    const n = 'SYNTHETIC Citizen Gone', x = 'SYNTHETIC last line.';
    const p = Object.assign({ id: 'POP-90003', n, x, all: [['p', x]], g: 'm', ab: 'adult', role: 'SYNTHETIC gone role', gone: 'deceased' }, page);
    for (const k of Object.keys(p)) if (p[k] === undefined) delete p[k];
    f.hood.people.push(p);
    f.sources.life.push({ POPID: 'POP-90003', Name: n, Neighborhood: f.hood.name, Cycle: '115', EventText: x });
    f.sources.archive = [Object.assign({ POPID: 'POP-90003', Name: n, ExitCycle: '115', ArchiveReason: 'deceased', BirthYear: 2000, Gender: 'male', RoleType: ' SYNTHETIC gone role ', Neighborhood: f.hood.name }, arch)];
    f.sources.archiveMeta = { cycle: 115 };
    f.second = structuredClone(f.build);
    return f;
  };
  assert.deepEqual(check(withGone(fixture())), []);
  assert.deepEqual(check(withGone(fixture(), { ArchiveReason: 'traded-away' }, { gone: 'traded-away' })), []);
  const bad = (code, arch, page, more) => { const f = withGone(fixture(), arch, page); if (more) more(f); const got = check(f);
    assert.ok(got.some(s => s.startsWith(code + ' ')), `expected ${code}, got ${JSON.stringify(got)}`); };
  bad('identity', { ExitCycle: '114' });                                   // left in an earlier cycle: not this week's person
  bad('identity', {}, {}, f => { f.sources.archive = []; });               // no archive row at all (the page before this rule)
  bad('identity', { Name: 'SYNTHETIC Someone Else' });                     // the row is another name
  bad('cycle', {}, {}, f => { f.sources.archiveMeta = { cycle: 114 }; });  // last week's archive snapshot proves nobody
  bad('gone', {}, { gone: undefined });                                    // gone on the record, the page does not say so
  bad('gone', {}, { gone: 'traded-away' });                                // the page gives another reason than the row
  bad('gone', {}, { lives: 'SYNTHETIC District' });                        // a home with no ledger row
  bad('gone', {}, { hist: ['SYNTHETIC old line'] });
  bad('role', { RoleType: 'SYNTHETIC other role' });                       // who they were is still the row's own
  bad('sex', { Gender: 'female' });
  rejects('gone', f => { f.person.gone = 'deceased'; });                   // someone on the ledger is not gone
  bad('band', { BirthYear: 2020 });
  for (const k of ['hh', 'home', 'emp', 'fmr', 'runs', 'bio', 'tier']) bad('gone', {}, { [k]: k === 'tier' ? 4 : k === 'home' ? { type: '', housing: '', with: [] } : k === 'runs' ? [] : 'SYNTHETIC' });
  assert.deepEqual(check(withGone(fixture(), { ArchiveReason: '' }, { gone: 'gone' })), []);   // a row with no reason: said as gone, nothing made up
  bad('identity', { ExitCycle: '115.0' });                                 // the build reads only a whole cycle number; so does the check
  bad('identity', { ExitCycle: '' });
  bad('source', {}, {}, f => { f.sources.archive.push(structuredClone(f.sources.archive[0])); });   // two rows, one exit
  // (agy 12-13 #2) gone with only lines that name no street, or past a street's cap: recorded, not shown — by the archive row
  const unplaced = (role) => { const f = fixture(); const n = 'SYNTHETIC Citizen Gone';
    f.sources.life.push({ POPID: 'POP-90003', Name: n, Neighborhood: '', Cycle: '115', EventText: 'SYNTHETIC last line.' });
    f.sources.archive = [{ POPID: 'POP-90003', Name: n, ExitCycle: '115', ArchiveReason: 'traded-away', RoleType: 'SYNTHETIC gone role' }]; f.sources.archiveMeta = { cycle: 115 };
    f.build.data.notShown.push({ n, role, why: 'no neighborhood on this week\'s lines' }); f.second = structuredClone(f.build); return check(f); };
  assert.deepEqual(unplaced('SYNTHETIC gone role'), []);
  assert.ok(unplaced('SYNTHETIC other role').some(s => s.startsWith('notShown ')));
  // (agy 12-13 #7) the fire leaves a gone member's id in Household_Ledger.Members: the one still there is not failed for it,
  // and is not said to live with them
  const mate = (withNames) => { const f = fixture();
    f.sources.households[0].Members = '["POP-90001","POP-90002","POP-90003"]';
    f.sources.archive = [{ POPID: 'POP-90003', Name: 'SYNTHETIC Citizen Gone', ExitCycle: '115', ArchiveReason: 'deceased' }]; f.sources.archiveMeta = { cycle: 115 };
    f.person.home.with = withNames; f.second = structuredClone(f.build); return check(f); };
  assert.deepEqual(mate(['SYNTHETIC Citizen Two']), []);
  assert.ok(mate(['SYNTHETIC Citizen Two', 'SYNTHETIC Citizen Gone']).some(s => s.startsWith('home ')));
  // an archive row whose id is back on the ledger proves nobody gone: the ledger row is the person
  const back = withGone(fixture()); back.sources.ledger.push({ POPID: 'POP-90003', Name: 'SYNTHETIC Citizen Gone', Neighborhood: back.hood.name, BirthYear: 2000, Gender: 'male', RoleType: 'SYNTHETIC gone role' });
  assert.ok(check(back).some(s => s.startsWith('gone ')));
});

// The slip on the wall (SLIPS=1): the open slips of the people a row puts inside a bar, each as their own page words it.
test('the slip on the wall: only people a row puts in a bar, only their open slips, as their page words them', () => {
  const at = { POPID: 'POP-90001', Name: 'SYNTHETIC Citizen One', Neighborhood: 'SYNTHETIC District', Cycle: '115', EventTag: 'Personal-Composure-Up-S|place:BIZ-SYNTHETIC-2', EventText: 'SYNTHETIC quiet minute at the bar.', PlaceId: 'BIZ-SYNTHETIC-2' };
  const slip = { WagerId: 'w9', POPID: 'POP-90001', CyclePlaced: '115', CycleSettled: '', MarketFamily: 'undocked', MarketId: 'mishap', EventId: 'c116:POP-90002', Side: 'yes', Stake: '40', Payout: '0', Status: 'open' };
  const line = 'Has $40 on SYNTHETIC Citizen Two to have a mishap on UNDOCKED, placed week 115.';
  const lost = { WagerId: 'w8', POPID: 'POP-90001', CyclePlaced: '114', CycleSettled: '115', MarketFamily: 'undocked', MarketId: 'mishap', EventId: 'c115:POP-90002', Side: 'no', Stake: '30', Payout: '0', Status: 'settled-loss' };
  const lostLine = 'Lost $30 on SYNTHETIC Citizen Two not to have a mishap on UNDOCKED, week 115.';
  const bar = (f, opts = {}) => {
    const sec = opts.sector || 'Tavern'; f.sources.businesses[1].Sector = sec; f.hood.biz[1].s = sec;
    f.sources.life.push(at); f.person.all.push(['p', at.EventText]);
    f.hood.biz[1].inn = [{ id: 'POP-90001', n: 'SYNTHETIC Citizen One', w: -1, x: at.EventText }];
    f.sources.casino = [slip].concat(opts.settled ? [lost] : []); f.person.bets = [line].concat(opts.settled ? [lostLine] : []);
    f.build.data.slips = { 'POP-90001': [line] };
  };
  const done = f => { f.second = structuredClone(f.build); return f; };
  { const f = fixture(); bar(f); assert.deepEqual(check(done(f)), []); }
  { const f = fixture(); bar(f, { settled: true }); assert.deepEqual(check(done(f)), []); } // a settled slip is on their page, not on the board
  { const f = fixture(); bar(f); delete f.build.data.slips; assert.deepEqual(check(done(f)), []); } // switch off: nothing on the page, nothing checked
  failsWith(/^slips "POP-90001": inside a bar with 1 open slip\(s\), none on the board/, f => { bar(f); f.build.data.slips = {}; done(f); });
  failsWith(/^slips "POP-90001": the board holds/, f => { bar(f, { settled: true }); f.build.data.slips = { 'POP-90001': [line, lostLine] }; done(f); }); // a settled slip on the board
  failsWith(/^slips "POP-90001": the board holds/, f => { bar(f); f.build.data.slips = { 'POP-90001': [line.replace('mishap', 'fall')] }; done(f); }); // a changed word
  failsWith(/^slips "POP-90001": on the board, and no row of this cycle puts them inside a bar/, f => { bar(f, { sector: 'SYNTHETIC venue sector' }); done(f); }); // a room that is no bar
  // a club's room (a business named for a club, with Active game-clock staff), worked out from the rows, not the page's own list
  const clubRoom = f => { bar(f); f.sources.businesses[1].Name = f.hood.biz[1].n = 'SYNTHETIC Athletics Tavern'; Object.assign(f.sources.ledger[1], { EmployerBizId: 'BIZ-SYNTHETIC-2', Status: 'Active', ClockMode: 'GAME' }); };
  failsWith(/^slips "POP-90001": on the board, and no row of this cycle puts them inside a bar/, f => { clubRoom(f); done(f); });
  failsWith(/^slips "POP-90001": on the board, and no row of this cycle puts them inside a bar/, f => { clubRoom(f); f.build.data.club = {}; done(f); }); // left off the page's club list: still a club's room
  failsWith(/^slips "POP-90001": inside a bar with 1 open slip\(s\), none on the board/, f => { bar(f); f.build.data.club = { 'BIZ-SYNTHETIC-2': { lockers: [], staff: [], other: [] } }; f.build.data.slips = {}; done(f); }); // a bar the page calls a club: its slips still owed
  { const f = fixture(); bar(f); f.build.SLIPS = true; assert.deepEqual(check(done(f)).filter(x => /^(slips|switch) /.test(x)), []); }
  failsWith(/^switch "SLIPS": built with SLIPS=1 and the page carries no data\.slips/, f => { bar(f); f.build.SLIPS = true; delete f.build.data.slips; done(f); });
  failsWith(/^switch "SLIPS": built without SLIPS and the page carries data\.slips/, f => { bar(f); f.build.SLIPS = false; done(f); });
  failsWith(/^slips "POP-90002": on the board, and no row/, f => { bar(f); f.build.data.slips['POP-90002'] = [line]; done(f); }); // someone no line puts there
  failsWith(/^slips "POP-90001": not as their own page words it/, f => { bar(f); f.person.bets = [line + ' ']; done(f); });
  failsWith(/^slips "data.slips": expected an object/, f => { bar(f); f.build.data.slips = [line]; done(f); });
});
test('the slip on the wall: with the switch off the page carries none of its code', () => {
  const { gate } = require('../world-view/build.js');
  const tpl = fs.readFileSync(path.join(ROOT, 'world-view/template.html'), 'utf8');
  const off = gate(tpl, 'SLIPS', false), on = gate(tpl, 'SLIPS', true);
  assert.ok(tpl.includes('/*SLIPS{*/') && on.includes('DATA.slips') && on.includes("k: 'slips'"));
  assert.ok(!/SLIPS\{|\}SLIPS|DATA\.slips|slipsList|k: 'slips'|'slips'/.test(off), 'slips code outside its switch blocks');
  assert.ok(!/\/\*SLIPS\{\*\/|\/\*\}SLIPS\*\//.test(on), 'markers left on the page');
});

// Follow the money down the street (MONEY=1): an initiative's notice carries this cycle's treasury rows that name it and,
// where the treasury funded it, what is left of its budget, the tracker row's own figures.
test('follow the money: the treasury rows that name the initiative, and what is left only where the treasury funded it', () => {
  const init = { InitiativeID: 'INIT-SYN', Name: 'SYNTHETIC Initiative', Status: 'passed', ImplementationPhase: 'underway', Stage: 'Standing', Budget: '1000', AffectedNeighborhoods: '', BizID: '', BudgetTotal: '2500000', BudgetRemaining: '1900000.5' };
  const ap = { Cycle: '115', Entry: 'APPROPRIATION', Amount: '-2500000', Counterparty: 'INIT-SYN', BalanceAfter: '100', Note: 'funded in full' };
  const mk = (f, opts = {}) => {
    const r = Object.assign({}, init, { AffectedNeighborhoods: f.hood.name }); f.sources.initiatives = [r];
    f.hood.notes = [{ k: 'i', id: 'INIT-SYN', n: 'SYNTHETIC Initiative', st: 'passed', x: 'passed · underway · stage: standing', ph: 'underway', stage: 'Standing', bud: 1000, hoods: f.hood.name }];
    f.sources.treasury = opts.treasury || [ap];
    f.build.data.money = { 'INIT-SYN': opts.money || { rows: [{ amt: -2500000, cp: 'INIT-SYN', note: 'funded in full' }], left: 1900000.5, of: 2500000 } };
    if (opts.noMoney) delete f.build.data.money;
    f.second = structuredClone(f.build); return f;
  };
  assert.deepEqual(check(mk(fixture())), []);
  assert.deepEqual(check(mk(fixture(), { noMoney: true })), []); // switch off: nothing on the page, nothing checked
  { const prior = Object.assign({}, ap, { Cycle: '113' }); // funded in an earlier week: what is left, no row this week
    assert.deepEqual(check(mk(fixture(), { treasury: [prior], money: { left: 1900000.5, of: 2500000 } })), []); }
  failsWith(/^imoney "INIT-SYN": the page holds/, f => mk(f, { money: { rows: [{ amt: -2500000, cp: 'INIT-SYN', note: 'funded in part' }], left: 1900000.5, of: 2500000 } })); // a changed note
  failsWith(/^imoney "INIT-SYN": the page holds/, f => mk(f, { money: { rows: [{ amt: -2500000, cp: 'INIT-SYN', note: 'funded in full' }], left: 2500000, of: 2500000 } })); // not the tracker's figure
  failsWith(/^imoney "INIT-SYN": the page holds/, f => mk(f, { money: { left: 1900000.5, of: 2500000 } })); // the week's row left off
  failsWith(/^imoney "INIT-SYN": no treasury row of this cycle names it and the treasury never funded it/, f => mk(f, { treasury: [], money: { left: 1900000.5, of: 2500000 } })); // left shown, never funded
  failsWith(/^imoney "INIT-SYN": the page holds/, f => mk(f, { treasury: [ap, { Cycle: '115', Entry: 'RENEWAL', Amount: '-5', Counterparty: 'INIT-SYN', BalanceAfter: '95', Note: 'SYNTHETIC renewal' }] })); // a second row of the week left off
  failsWith(/^imoney "INIT-SYN": the rows give it money to show, the page shows none/, f => { mk(f); f.build.data.money = {}; f.second = structuredClone(f.build); });
  failsWith(/^imoney "INIT-NONE": no initiative notice on the page has this id/, f => { mk(f); f.build.data.money['INIT-NONE'] = { left: 1, of: 1 }; f.second = structuredClone(f.build); });
  // what is left only inside its budget: below 0 or above the total, no figure (the week's row still shown)
  for (const bad of ['-500', '3000000']) {
    const mkBad = (f, money) => { mk(f, { money }); f.sources.initiatives[0].BudgetRemaining = bad; return f; };
    assert.deepEqual(check(mkBad(fixture(), { rows: [{ amt: -2500000, cp: 'INIT-SYN', note: 'funded in full' }] })), []);
    failsWith(/^imoney "INIT-SYN": the page holds/, f => mkBad(f, { rows: [{ amt: -2500000, cp: 'INIT-SYN', note: 'funded in full' }], left: Number(bad), of: 2500000 }));
  }
  // the notices it hangs on come from the tracker, not the page: an initiative with no notice on the page is still owed its money
  failsWith(/^imoney "INIT-SYN": the rows give it money to show, the page shows none/, f => { mk(f); f.hood.notes = []; f.build.data.money = {}; f.second = structuredClone(f.build); });
  // the switch as built against the page
  { const f = mk(fixture()); f.build.MONEY = true; f.second = structuredClone(f.build); assert.deepEqual(check(f), []); }
  failsWith(/^switch "MONEY": built with MONEY=1 and the page carries no data\.money/, f => { mk(f, { noMoney: true }); f.build.MONEY = true; f.second = structuredClone(f.build); });
  failsWith(/^switch "MONEY": built without MONEY and the page carries data\.money/, f => { mk(f); f.build.MONEY = false; f.second = structuredClone(f.build); });
});
test('follow the money: with the switch off the page carries none of its code', () => {
  const { gate } = require('../world-view/build.js');
  const tpl = fs.readFileSync(path.join(ROOT, 'world-view/template.html'), 'utf8');
  const off = gate(tpl, 'MONEY', false), on = gate(tpl, 'MONEY', true);
  assert.ok(tpl.includes('/*MONEY{*/') && on.includes('DATA.money') && on.includes('Left in its budget'));
  assert.ok(!/MONEY\{|\}MONEY|DATA\.money|Left in its budget|imo\b/.test(off), 'money code outside its switch blocks');
});
test('a seat\'s week (SEATWEEK): the holder\'s page carries their seat\'s worked initiatives and streets, exactly, and only with the switch on', () => {
  const seatWeek = f => {
    f.build.SEATWEEK = true;
    f.sources.offices = [{ Title: 'Councilmember', Holder: f.person.n, PopId: 'POP-90001', District: 'D3', Type: 'elected', Status: 'active' },
      { Title: 'Mayor', Holder: 'SYNTHETIC Citizen Two', PopId: 'POP-90002', District: '', Type: 'elected', Status: 'active' }];
    f.sources.initiatives = [{ InitiativeID: 'INIT-901', Name: 'SYNTHETIC Initiative', LastWorkCycle: '115', LastWorkSeat: 'civic-office-council-d3, civic-office-mayor', AffectedNeighborhoods: 'SYNTHETIC District, SYNTHETIC Elsewhere' },
      { InitiativeID: 'INIT-902', Name: 'SYNTHETIC Old Work', LastWorkCycle: '114', LastWorkSeat: 'civic-office-council-d3', AffectedNeighborhoods: 'SYNTHETIC District' }];
    f.person.sw = [{ t: 'District 3', i: 'SYNTHETIC Initiative', s: ['SYNTHETIC District', 'SYNTHETIC Elsewhere'] }];
    return f;
  };
  assert.deepEqual(check(seatWeek(fixture())), []);
  rejects('seatweek', f => { seatWeek(f); delete f.person.sw; });                                             // their seat worked one; the page says nothing
  rejects('seatweek', f => { seatWeek(f); f.person.sw[0].i = 'SYNTHETIC Old Work'; });                      // last week's work
  rejects('seatweek', f => { seatWeek(f); f.person.sw[0].s = ['SYNTHETIC District']; });                    // a street left off
  rejects('seatweek', f => { seatWeek(f); f.person.sw[0].s.push('SYNTHETIC Invented'); });                  // a street the row does not name
  rejects('seatweek', f => { seatWeek(f); f.person.sw[0].t = 'civic-office-council-d3'; });                 // a seat id printed
  rejects('seatweek', f => { seatWeek(f); f.sources.offices[0].Status = 'inactive'; });                     // not their seat this week
  rejects('seatweek', f => { seatWeek(f); f.sources.initiatives[0].LastWorkSeat = 'civic-office-council-d4'; });
  rejects('seatweek', f => { seatWeek(f); f.build.SEATWEEK = false; });                                     // switch off: the page carries none of it
  const off = fixture(); off.sources.initiatives = seatWeek(fixture()).sources.initiatives; off.sources.offices = seatWeek(fixture()).sources.offices;
  assert.deepEqual(check(off), []);                                                                         // switch off, nothing on the page: passes
});
test('this week against last (CHANGED): each line is two rows\' before and after, none the engine already says, and only with the switch on', () => {
  const changed = f => {
    housed(f); f.build.CHANGED = true;   // their home this week: the fixture's household, active, rented, on this street
    f.sources.bonds = [{ BondId: 'B-1', CitizenA: 'POP-90001', CitizenB: 'POP-90002', Status: 'dormant', BondType: 'friendship' }];
    f.sources.prev = { meta: { cycle: 114 },
      households: [{ HouseholdId: 'HH-SYNTHETIC', Members: '["POP-90001","POP-90002"]', HouseholdType: 'single', HousingType: 'owned', Neighborhood: 'SYNTHETIC Old Street', Status: 'active' }],
      roster: [], bonds: [{ BondId: 'B-1', CitizenA: 'POP-90001', CitizenB: 'POP-90002', Status: 'active', BondType: 'professional' }], businesses: [] };
    f.person.chg = [{ x: 'Home street: SYNTHETIC Old Street last week, ' + f.hood.name + ' this week.' }, { x: 'Home: owned last week, rented this week.' },
      { x: 'Tie with SYNTHETIC Citizen Two: active last week, dormant this week.', id: 'POP-90002', n: 'SYNTHETIC Citizen Two' }];
    return f;
  };
  assert.deepEqual(check(changed(fixture())), []);
  rejects('changed', f => { changed(f); f.person.chg.pop(); });                                                  // a change two rows prove, left off
  rejects('changed', f => { changed(f); f.person.chg[1].x = 'Home: rented last week, owned this week.'; });     // before and after swapped
  rejects('changed', f => { changed(f); f.person.chg.push({ x: 'Household: single last week, couple this week.' }); }); // a type the reconcile re-derives: not said
  rejects('changed', f => { changed(f); f.person.chg.push({ x: 'Work: SYNTHETIC Old Work last week, SYNTHETIC Business this week.' }); }); // work: never said
  rejects('changed', f => { changed(f); f.sources.prev.meta.cycle = 113; });                                     // prev/ is not the week before
  rejects('changed', f => { changed(f); f.sources.bonds[0].CitizenB = 'POP-90003'; });                         // not the same pair: no tie line
  rejects('changed', f => { changed(f); f.build.CHANGED = false; });                                             // switch off: the page carries none of it
  // the engine already says it in a line this week: not said again
  const said = (tag, keep, extra) => { const f = changed(fixture()); f.sources.life.push(Object.assign({ POPID: 'POP-90001', Name: f.person.n, Neighborhood: f.hood.name, Cycle: '115', EventTag: tag, EventText: 'SYNTHETIC said line' }, extra || {}));
    f.person.all.push(['p', 'SYNTHETIC said line']); f.person.chg = f.person.chg.filter((c, i) => keep.includes(i)); return f; };
  assert.deepEqual(check(said('Relocation-Drive-Up-M', [2])), []);
  assert.deepEqual(check(said('Home', [2])), []);                                                                // a purchase line, were it on the log
  assert.deepEqual(check(said('ConnectionWithdrawn', [0, 1], { WithPopId: 'POP-90002' })), []);
  rejects('changed', f => { Object.assign(f, said('ConnectionWithdrawn', [0, 1], { WithPopId: 'POP-90009' })); }); // names someone else: the tie is still to be said
  rejects('changed', f => { Object.assign(f, said('LifeEvent-Home-Up-S', [2])); });                              // saving for a down payment does not say the purchase
  // someone who left the ledger this week: no line on their page, and a tie to them is not said (their exit is)
  const leaving = f => { changed(f); f.sources.archiveMeta = { cycle: 115 };
    f.sources.archive = [{ POPID: 'POP-90002', First: 'SYNTHETIC', Last: 'Citizen Two', ExitCycle: '115', ArchiveReason: 'deceased' }];
    f.sources.ledger = f.sources.ledger.filter(r => r.POPID !== 'POP-90002'); return f; };
  const g = leaving(fixture()); g.person.chg = g.person.chg.slice(0, 2);
  const gf = check(g); assert.ok(!gf.some(x => x.startsWith('changed ')), JSON.stringify(gf.filter(x => x.startsWith('changed '))));
  rejects('changed', f => { leaving(f); });                                                                       // the tie to someone gone, said
  const off = changed(fixture()); off.build.CHANGED = false; delete off.person.chg; assert.deepEqual(check(off), []);
});

test('the night part (NIGHTPART): each person\'s night lines as written, where they are decided by those lines alone, nothing with the switch off', () => {
  // two night lines: hearsay first, then a night at the venue on their street (its biz: tag, so also on the venue's "Last night" panel)
  const nights = f => {
    const row = (x, tags) => ({ POPID: f.person.id, Name: f.person.n, Neighborhood: f.hood.name, Cycle: '115', EventText: x, EventTag: 'PrevEvening-Outabout-Up-S|source:prevEvening|' + tags, PlaceId: '' });
    f.sources.life.push(row('SYNTHETIC heard it was packed last night', 'evening:crowd'), row('SYNTHETIC spent last night at the venue', 'evening:nightOut|biz:BIZ-SYNTHETIC-2'));
    f.hood.biz[1].night = [{ id: f.person.id, n: f.person.n, x: 'SYNTHETIC spent last night at the venue' }]; f.person.ln = 'BIZ-SYNTHETIC-2';
    f.build.data.nightPart = 1;
    f.person.nt = { l: ['SYNTHETIC heard it was packed last night', 'SYNTHETIC spent last night at the venue'], at: 1, b: 1 };
  };
  const at = fixture(); nights(at); at.second = structuredClone(at.build); assert.deepEqual(check(at), []);
  // a night in, with no place on the street: at home
  const stay = fixture(); stay.sources.life.push({ POPID: stay.person.id, Name: stay.person.n, Neighborhood: stay.hood.name, Cycle: '115', EventText: 'SYNTHETIC stayed in and watched a show last night', EventTag: 'PrevEvening-Outabout-Down-S|source:prevEvening|evening:watched|act:rest|when:evening', PlaceId: '' });
  stay.build.data.nightPart = 1; stay.person.nt = { l: ['SYNTHETIC stayed in and watched a show last night'], in: 0 }; stay.person.day = [{ w: 2, x: 'SYNTHETIC stayed in and watched a show last night' }]; /* (the engine times a night in when:evening: it is on the evening as well) */ stay.second = structuredClone(stay.build); assert.deepEqual(check(stay), []);
  // the switch off: no person carries a night
  failsWith(/^nightpart .*switch off/, f => { nights(f); delete f.build.data.nightPart; f.second = structuredClone(f.build); });
  // on: a word changed, a line dropped, the wrong place, a place the line does not name, a night in for hearsay, a night with no line
  failsWith(/^nightpart /, f => { nights(f); f.person.nt.l[1] += ' invented'; f.second = structuredClone(f.build); });
  failsWith(/^nightpart /, f => { nights(f); f.person.nt.l.shift(); f.person.nt.at = 0; f.second = structuredClone(f.build); });
  failsWith(/^nightpart /, f => { nights(f); f.person.nt.b = 0; f.second = structuredClone(f.build); });
  failsWith(/^nightpart /, f => { nights(f); f.sources.life[f.sources.life.length - 1].EventTag = 'PrevEvening-Outabout-Up-S|source:prevEvening|evening:nightOut'; f.second = structuredClone(f.build); });
  failsWith(/^nightpart /, f => { nights(f); f.person.nt = { l: f.person.nt.l, in: 0 }; f.second = structuredClone(f.build); });
  failsWith(/^nightpart .*no night line/, f => { f.build.data.nightPart = 1; f.person.nt = { l: ['SYNTHETIC invented night'] }; f.second = structuredClone(f.build); });
  // on, and a person with night lines carries none
  failsWith(/^nightpart /, f => { nights(f); delete f.person.nt; f.second = structuredClone(f.build); });
  // the switch as built against the page: on and data.nightPart lost (with every nt) fails; off and carrying it fails
  { const f = fixture(); nights(f); f.build.NIGHTPART = true; f.second = structuredClone(f.build); assert.deepEqual(check(f), []); }
  failsWith(/^switch "NIGHTPART": built with NIGHTPART=1 and the page carries no data\.nightPart/, f => { nights(f); f.build.NIGHTPART = true; delete f.build.data.nightPart; delete f.person.nt; f.second = structuredClone(f.build); });
  failsWith(/^switch "NIGHTPART": built without NIGHTPART and the page carries data\.nightPart/, f => { nights(f); f.build.NIGHTPART = false; f.second = structuredClone(f.build); });
});

test('two people, one moment (PAIR): a shared moment on the pavement stood together on both records, one pair a person a part, nothing with the switch off', () => {
  // Citizen One and Citizen Two share a moment (shared:both, each row naming the other), timed, no place, act:game:
  // on the pavement by its tags. A third person shares an afternoon moment with Citizen One too, later in the log.
  const TAGS = 'Daily-Family-Up-M|source:familyLife|dial:family:up:M|act:game|shared:both|with:friend|when:afternoon';
  const pairs = (f, opt = {}) => {
    Object.assign(f.sources.ledger.find(r => r.POPID === 'POP-90002'), { Gender: 'male', BirthYear: 2000 });
    const two = { id: 'POP-90002', lives: f.hood.name, g: 'm', ab: 'adult', n: 'SYNTHETIC Citizen Two', x: 'SYNTHETIC played catch with SYNTHETIC Citizen One', all: [['p', 'SYNTHETIC played catch with SYNTHETIC Citizen One']] };
    const row = (id, n, x, wi, tags) => ({ POPID: id, Name: n, Neighborhood: f.hood.name, Cycle: '115', EventText: x, EventTag: tags || TAGS, PlaceId: '', WithPopId: wi });
    f.sources.life.push(row(f.person.id, f.person.n, 'SYNTHETIC played catch with SYNTHETIC Citizen Two', 'POP-90002', opt.tagsA), row('POP-90002', two.n, two.x, f.person.id, opt.tagsB));
    f.person.all.push(['p', 'SYNTHETIC played catch with SYNTHETIC Citizen Two']);
    f.person.day = [{ w: 1, x: 'SYNTHETIC played catch with SYNTHETIC Citizen Two', wi: 'POP-90002', wn: two.n, pv: 1 }];
    two.day = [{ w: 1, x: two.x, wi: f.person.id, wn: f.person.n, pv: 1 }];
    f.hood.people.push(two);
    if (opt.third) {
      const three = { id: 'POP-90003', lives: f.hood.name, g: 'm', ab: 'adult', n: 'SYNTHETIC Citizen Three', x: 'SYNTHETIC played catch with SYNTHETIC Citizen One', all: [['p', 'SYNTHETIC played catch with SYNTHETIC Citizen One']], day: [{ w: 1, x: 'SYNTHETIC played catch with SYNTHETIC Citizen One', wi: f.person.id, wn: f.person.n }] };
      f.sources.ledger.push({ POPID: 'POP-90003', Name: three.n, Neighborhood: f.hood.name, Gender: 'male', BirthYear: 2000 });
      f.sources.life.push(row(f.person.id, f.person.n, 'SYNTHETIC played catch with SYNTHETIC Citizen Three', 'POP-90003'), row('POP-90003', three.n, three.x, f.person.id));
      f.person.all.push(['p', 'SYNTHETIC played catch with SYNTHETIC Citizen Three']);
      f.person.day.push({ w: 1, x: 'SYNTHETIC played catch with SYNTHETIC Citizen Three', wi: 'POP-90003', wn: three.n });
      f.hood.people.push(three);
    }
    if (!opt.off) f.build.data.pair = 1;
    f.second = structuredClone(f.build);
  };
  const ok = fixture(); pairs(ok); assert.deepEqual(check(ok), []);
  // the switch as built against the page: on with no data.pair, off with it
  failsWith(/^switch "PAIR": built with PAIR=1 and the page carries no data\.pair/, f => { pairs(f, { off: true }); f.build.PAIR = true; f.person.day.forEach(m => delete m.pv); f.hood.people.forEach(q => (q.day || []).forEach(m => delete m.pv)); f.second = structuredClone(f.build); });
  failsWith(/^switch "PAIR": built without PAIR and the page carries data\.pair/, f => { pairs(f); f.build.PAIR = false; f.second = structuredClone(f.build); });
  { const f = fixture(); pairs(f); f.build.PAIR = true; f.second = structuredClone(f.build); assert.deepEqual(check(f), []); }
  // one pair a person a part: Citizen One's first moment in the log stands; the later one with Citizen Three does not
  const three = fixture(); pairs(three, { third: true }); assert.deepEqual(check(three), []);
  const failsPair = mutate => { const f = fixture(); mutate(f); const out = check(f).filter(x => x.startsWith('pair ')); assert.ok(out.length, 'expected a pair failure'); };
  // the switch off: no line carries it
  failsPair(f => pairs(f, { off: true }));
  // on: the later moment stood instead of the first; a word changed; one record without it; a pair whose tags put it elsewhere
  failsPair(f => { pairs(f, { third: true }); f.person.day[0].pv = undefined; delete f.person.day[0].pv; f.person.day[1].pv = 1; f.hood.people[2].day[0].pv = 1; f.hood.people[1].day[0].pv = undefined; delete f.hood.people[1].day[0].pv; f.second = structuredClone(f.build); });
  failsPair(f => { pairs(f); f.person.day[0].x += ' invented'; f.second = structuredClone(f.build); });
  failsPair(f => { pairs(f); delete f.hood.people[1].day[0].pv; f.second = structuredClone(f.build); });
  failsPair(f => pairs(f, { tagsA: TAGS.replace('act:game', 'act:visit|at:school'), tagsB: TAGS.replace('act:game', 'act:visit|at:school') }));   // at school: not the pavement
  failsPair(f => pairs(f, { tagsA: TAGS.replace('dial:family:up:M', 'dial:fandom:up:M'), tagsB: TAGS.replace('dial:family:up:M', 'dial:fandom:up:M') })); // took them to the game
  failsPair(f => pairs(f, { tagsB: TAGS.replace('shared:both', 'shared:one') }));                                                                   // one-sided: no moment the two share
  failsPair(f => pairs(f, { tagsB: TAGS.replace('when:afternoon', 'when:evening') }));                                                             // not the same part
});
test('two people, one moment: with the switch off the page carries none of its code', () => {
  const { gate } = require('../world-view/build.js');
  for (const file of ['world-view/template.html', 'world-view/life-people.js']) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8'), off = gate(src, 'PAIR', false), on = gate(src, 'PAIR', true);
    assert.ok(src.includes('/*PAIR{*/') && !/PAIR\{|\}PAIR/.test(on), file + ': markers left with the switch on');
    assert.ok(!/PAIR\{|\}PAIR|kit\.pairs|people-pair|pairFace/.test(off), file + ': pair code outside its switch blocks');
  }
});

// Who was seen (SEEN=1, 2026-12-13): a sighting row of this cycle (evening:sawFamous) names the seen citizen by its
// seen:<POPID> tag; their page lists each place (the business by its ledger name, else the street) and who saw them.
test('who was seen (SEEN): the seen person\'s page carries every tagged sighting of this cycle, by place and sighter, and nothing else', () => {
  const TAG = 'PrevEvening-Outabout-Up-S|source:prevEvening|evening:sawFamous|nh:SYNTHETIC District|biz:BIZ-SYNTHETIC-2|place:BIZ-SYNTHETIC-2';
  const row = (o = {}) => Object.assign({ POPID: 'POP-90002', Name: 'SYNTHETIC Citizen Two', Neighborhood: 'SYNTHETIC District', Cycle: '115', EventTag: TAG + '|seen:POP-90001', EventText: 'saw SYNTHETIC Citizen One at SYNTHETIC Venue last night', PlaceId: 'BIZ-SYNTHETIC-2', WithPopId: '' }, o);
  const three = { POPID: 'POP-90003', Name: 'SYNTHETIC Citizen Three', Neighborhood: 'SYNTHETIC District' };
  const venue = { at: 'SYNTHETIC Venue', by: [{ id: 'POP-90002', n: 'SYNTHETIC Citizen Two' }] };
  const mk = (f, rows, seen) => { f.sources.life.push(...rows); f.sources.ledger.push(three); f.build.SEEN = true; f.build.data.seen = seen; f.second = structuredClone(f.build); return f; };
  const own = f => check(f).filter(x => /^(seen|switch) /.test(x));
  const ok = (rows, seen) => assert.deepEqual(own(mk(fixture(), rows, seen)), []);
  const fails = (re, rows, seen, more) => { const f = mk(fixture(), rows, seen); if (more) { more(f); f.second = structuredClone(f.build); } const got = own(f); assert.ok(got.some(x => re.test(x)), `expected ${re}, got ${JSON.stringify(got)}`); };
  ok([row()], { 'POP-90001': [venue] });
  // two sighters at one venue: one line; the same person at a second place (no business on the ledger: the street)
  const two = row({ POPID: 'POP-90003', Name: 'SYNTHETIC Citizen Three' });
  const street = row({ EventTag: 'PrevEvening-Outabout-Up-S|source:prevEvening|evening:sawFamous|nh:SYNTHETIC Elsewhere|seen:POP-90001', EventText: 'saw SYNTHETIC Citizen One out in the neighborhood last night', PlaceId: '' });
  ok([row(), two, street], { 'POP-90001': [{ at: 'SYNTHETIC Venue', by: [{ id: 'POP-90002', n: 'SYNTHETIC Citizen Two' }, { id: 'POP-90003', n: 'SYNTHETIC Citizen Three' }] }, { st: 'SYNTHETIC Elsewhere', by: [{ id: 'POP-90002', n: 'SYNTHETIC Citizen Two' }] }] });
  // nothing to show: no seen: tag (the name in the sentence is not read), last week's row, an id on no record, the sighter's own id
  ok([row({ EventTag: TAG })], {});
  ok([row({ Cycle: '114' })], {});
  ok([row({ EventTag: TAG + '|seen:POP-99999' })], {});
  ok([row({ POPID: 'POP-90001', Name: 'SYNTHETIC Citizen One' })], {});
  // a sighter with no name on the row takes the name on record
  ok([row({ Name: '' })], { 'POP-90001': [venue] });
  fails(/^seen "POP-90001": the page says/, [row(), two], { 'POP-90001': [venue] });                                                  // a sighter left off
  fails(/^seen "POP-90001": the page says/, [row()], { 'POP-90001': [{ at: 'SYNTHETIC Venue', by: venue.by.concat([{ id: 'POP-90003', n: 'SYNTHETIC Citizen Three' }]) }] }); // a sighter no row names
  fails(/^seen "POP-90001": the page says/, [row()], { 'POP-90001': [{ at: 'SYNTHETIC Business', by: venue.by }] });                  // the wrong venue
  fails(/^seen "POP-90001": the page says/, [row(), street], { 'POP-90001': [venue] });                                                // a second place left off
  fails(/^seen "POP-90001": shown as seen, and no row of this cycle tags them seen/, [row({ EventTag: TAG })], { 'POP-90001': [venue] }); // a row without the tag shown by the name in its sentence
  fails(/^seen "POP-90001": shown as seen, and no row of this cycle tags them seen/, [], { 'POP-90001': [venue] });                    // shown as seen, no row at all
  fails(/^seen "POP-90001": shown as seen, and no row of this cycle tags them seen/, [row({ EventTag: TAG + '|seen:POP-99999' })], { 'POP-90001': [venue] }); // an id on no record
  fails(/^seen "POP-90001": rows of this cycle tag them seen; the page shows none/, [row()], {});                                     // every tagged row shown
  fails(/^seen "POP-90002": shown as seen, and they are on no street/, [row({ POPID: 'POP-90003', Name: 'SYNTHETIC Citizen Three', EventTag: TAG + '|seen:POP-90002' })], { 'POP-90002': [venue] });
  fails(/^seen "data.seen": expected an object/, [row()], [venue]);
  // the switch as built against the page
  fails(/^switch "SEEN": built with SEEN=1 and the page carries no data\.seen/, [row()], {}, f => { delete f.build.data.seen; });
  fails(/^switch "SEEN": built without SEEN and the page carries data\.seen/, [row()], { 'POP-90001': [venue] }, f => { f.build.SEEN = false; });
  // someone who left the ledger this cycle: a gone sighter is named by their archive row
  { const f = mk(fixture(), [row({ POPID: 'POP-90004', Name: '' })], { 'POP-90001': [{ at: 'SYNTHETIC Venue', by: [{ id: 'POP-90004', n: 'SYNTHETIC Citizen Four' }] }] });
    f.sources.archive = [{ POPID: 'POP-90004', Name: 'SYNTHETIC Citizen Four', ExitCycle: '115', ArchiveReason: 'traded-away' }]; f.sources.archiveMeta = { cycle: 115 };
    assert.deepEqual(own(f), []); }
  // the seen person left the ledger this cycle: their page is kept, and their sightings are on it (their archive row)
  { const gone = f => { f.sources.ledger = f.sources.ledger.filter(r => r.POPID !== 'POP-90001'); f.sources.archive = [{ POPID: 'POP-90001', Name: 'SYNTHETIC Citizen One', ExitCycle: '115', ArchiveReason: 'deceased' }]; f.sources.archiveMeta = { cycle: 115 }; };
    const f = mk(fixture(), [row()], { 'POP-90001': [venue] }); gone(f); assert.deepEqual(own(f), []);
    const g = mk(fixture(), [row()], {}); gone(g); assert.ok(own(g).some(x => /^seen "POP-90001": rows of this cycle tag them seen; the page shows none/.test(x)), JSON.stringify(own(g))); }
});
test('who was seen: with the switch off the page carries none of its code', () => {
  const { gate } = require('../world-view/build.js');
  const tpl = fs.readFileSync(path.join(ROOT, 'world-view/template.html'), 'utf8');
  const off = gate(tpl, 'SEEN', false), on = gate(tpl, 'SEEN', true);
  assert.ok(tpl.includes('/*SEEN{*/') && on.includes('DATA.seen') && on.includes('Seen last night'));
  assert.ok(!/SEEN\{|\}SEEN|DATA\.seen|Seen last night|On the street in/.test(off), 'seen code outside its switch blocks');
  assert.ok(!/\/\*\}?SEEN\{?\*\//.test(on), 'markers left on the page');
});
