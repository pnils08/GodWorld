'use strict';
// pipeline.110 Task 11, cut 2 — the council door-knock (scripts/canvassDoors.js). Synthetic fixtures only: no sheet, page or
// model is called; the voice is injected.
const test = require('node:test');
const assert = require('node:assert/strict');
const cd = require('./canvassDoors');

const OFFICE = { officeId: 'COUNCIL-D5', popid: 'POP-00043', holder: 'Janae Rivers' };
const C2P = { elmhurst: 'East Oakland', coliseum: 'East Oakland' };
const R = (pop, name, hood, born, over) => Object.assign({ POPID: pop, Name: name, Neighborhood: hood, BirthYear: String(born), Status: 'Active', DialState: '{"cur":{}}' }, over || {});
const LEDGER = [
  R('POP-00100', 'Ada Reyes', 'East Oakland', 1980),
  R('POP-00101', 'Ben Ortiz', 'Elmhurst', 1990),                       // child area folds to East Oakland
  R('POP-00102', 'Cy Lam', 'Fruitvale', 1985),                         // another hood
  R('POP-00103', 'Dee Young', 'East Oakland', 2030),                   // 12 in 2042
  R('POP-00104', 'Eli Gone', 'East Oakland', 1970, { Status: 'Deceased' }),
  R('POP-00105', 'Fay NoDials', 'East Oakland', 1975, { DialState: '' }),
  R('POP-00043', 'Janae Rivers', 'East Oakland', 1978),                // the seat herself
  R('POP-00106', 'Gus Ward', 'Coliseum', 1960),                        // in hospital care
  R('POP-00107', 'Hal Held', 'East Oakland', 1988),                    // in custody
  R('POP-00108', 'Ivy Knocked', 'East Oakland', 1992),                 // knocked this Cycle already
  R('POP-00109', 'Jo Born', 'East Oakland', ''),                       // no BirthYear
  R('POP-00110', 'Kit Retired', 'East Oakland', 1950, { Status: 'Retired' }),
];
const HOSP = [{ POPID: 'POP-00106', StatusNow: 'active', DischargeCycle: '', Outcome: '' },
  { POPID: 'POP-00100', StatusNow: 'active', DischargeCycle: '109', Outcome: 'recovered' }];      // discharged: at home
const JUD = [{ POPID: 'POP-00107', StatusNow: 'held' }, { POPID: 'POP-00101', StatusNow: 'resolved' }];

test('who is at home: adults of the hood (child areas folded), alive, with dials, not the seat, not in care or custody, not knocked this Cycle', () => {
  const away = cd.awayFromHome({ hospitalRows: () => HOSP, judicialRows: () => JUD });
  assert.deepEqual([...away].sort(), ['POP-00106', 'POP-00107']);
  const at = cd.residentsAtHome({ hood: 'East Oakland', cycle: 119, ledger: LEDGER, c2p: C2P, away, seatPop: 'POP-00043', knocked: new Set(['POP-00108']) });
  assert.deepEqual(at.map((r) => r.POPID), ['POP-00100', 'POP-00101', 'POP-00110']);
});

test('who is at home: the map unreadable, or a hospital or court record unreadable, says so — no door is knocked as if they were home', () => {
  assert.throws(() => cd.residentsAtHome({ hood: 'East Oakland', cycle: 119, ledger: LEDGER, c2p: null, away: new Set(), seatPop: 'x', knocked: new Set() }), /neighborhood map could not be read/);
  assert.throws(() => cd.awayFromHome({ hospitalRows: () => { throw new Error('the file is missing'); }, judicialRows: () => [] }), /hospital record could not be read \(the file is missing\)/);
  assert.throws(() => cd.awayFromHome({ hospitalRows: () => [], judicialRows: () => { throw new Error('the file is damaged'); } }), /court record could not be read/);
});

test('the draw: up to three, the same seed draws the same doors; a short hood knocks what it has', () => {
  const people = Array.from({ length: 8 }, (_, i) => R('POP-0020' + i, 'P' + i, 'East Oakland', 1980));
  const a = cd.drawDoors(people, '119|COUNCIL-D5|2026-12-07|east oakland');
  assert.equal(a.length, 3);
  assert.deepEqual(cd.drawDoors(people.slice().reverse(), '119|COUNCIL-D5|2026-12-07|east oakland'), a, 'the order of the rows does not move the draw');
  assert.equal(cd.drawDoors(people.slice(0, 2), 's').length, 2);
  assert.equal(cd.drawDoors([], 's').length, 0);
});

test('the doors she names: by POPID or name; one door per resident; a name nobody at home answers to is unreached, never told why; three at most', () => {
  const at = [R('POP-00100', 'Ada Reyes', 'East Oakland', 1980), R('POP-00101', 'Ben Ortiz', 'Elmhurst', 1990), R('POP-00110', 'Kit Retired', 'East Oakland', 1950)];
  const plan = cd.namedDoors(['pop-00101', 'ada  reyes', 'Nobody Here', 'Fourth One'], at);
  assert.equal(plan.length, 3);
  assert.equal(plan[0].resident.POPID, 'POP-00101');
  assert.equal(plan[1].resident.POPID, 'POP-00100');
  assert.deepEqual(plan[2], { asked: 'Nobody Here' });
  // agy 2026-12-03 cut-2 #1: the same resident twice, by POPID and by name, is one door; the free slot goes to the next name
  const twice = cd.namedDoors(['POP-00100', 'Ada Reyes', 'Kit Retired'], at);
  assert.deepEqual(twice.map((p) => p.resident.POPID), ['POP-00100', 'POP-00110']);
  // a repeated unknown name is one unreached door, not two
  assert.deepEqual(cd.namedDoors(['Nobody Here', 'nobody  here', 'Ada Reyes'], at).map((p) => p.asked || p.resident.POPID), ['Nobody Here', 'POP-00100']);
});

function voiceKit(log, answers) {
  return {
    buildPool: async () => LEDGER.map((r) => ({ popId: r.POPID, name: r.Name, nh: r.Neighborhood })),
    withReadMemo: async (fn) => { log.push('memo on'); try { return await fn(); } finally { log.push('memo off'); } },
    clearRunCache: () => log.push('cache cleared'),
    voiceOne: async (pool, pop, ask, o) => {
      log.push(['voice', pop, ask, o]);
      const a = answers[pop];
      if (a instanceof Error) throw a;
      if (a === 'HANG') return new Promise(() => {});
      return { text: a, spoken: a, abstain: false, bondPairs: [{ pop: 'POP-00999', name: 'Bond' }], model: 'z-ai/glm-5.3-flash' };
    },
    recordSaid: async (c, said, o) => { log.push(['record', c.popId, said.spoken, o]); return true; },
  };
}
const DEPS = (log, answers, over) => Object.assign({ ledgerRows: LEDGER, hospitalRows: HOSP, judicialRows: JUD, voice: voiceKit(log, answers) }, over || {});

test('knock: each door answers as themselves, told who is at the door and her question; nothing recorded; a door that fails is unreached', async () => {
  const log = [];
  const k = await cd.knockDoors({ office: OFFICE, cycle: 119, date: '2026-12-07', hood: 'East Oakland', ask: 'What does your block need?', c2p: C2P,
    knocked: new Set(), line: 'Councilmember Janae Rivers, District 5', people: ['Ada Reyes', 'POP-00101', 'Gus Ward'],
    deps: DEPS(log, { 'POP-00100': 'A crosswalk on 98th.', 'POP-00101': new Error('voice: provider down') }) });
  assert.deepEqual(k.doors.map((x) => [x.name, x.answer || null, x.reached === false]),
    [['Ada Reyes', 'A crosswalk on 98th.', false], ['Ben Ortiz', null, true], ['Gus Ward', null, true]]);
  assert.equal(k.doors[1].fault, 'voice: provider down');
  const calls = log.filter((x) => Array.isArray(x) && x[0] === 'voice');
  assert.equal(calls.length, 2, 'Gus Ward is in hospital care: never voiced');
  for (const [, , ask, o] of calls) {
    assert.equal(ask, 'What does your block need?');
    assert.equal(o.record, false);
    assert.equal(o.dry, false);
    assert.equal(o.interviewMode, true);
    assert.deepEqual(o.ownWake, { question: 'What does your block need?', door: 'Councilmember Janae Rivers, District 5' });
    assert.equal(o.daypart, 'CANVASS');
    assert.equal(o.timeoutMs, cd.DOOR_TIMEOUT_MS);
  }
  assert.ok(!log.some((x) => Array.isArray(x) && x[0] === 'record'));
  assert.deepEqual(log.filter((x) => typeof x === 'string'), ['memo on', 'cache cleared', 'memo off']);
  assert.equal(cd.doorsText('East Oakland', k), 'At the doors in East Oakland:\nAda Reyes (POP-00100): A crosswalk on 98th.\n\nBen Ortiz: could not be reached\n\nGus Ward: could not be reached');
});

test('knock: a door that does not answer inside its deadline is unreached; the other doors stand', async () => {
  const log = [];
  const k = await cd.knockDoors({ office: OFFICE, cycle: 119, date: 'd', hood: 'East Oakland', ask: 'q', c2p: C2P, knocked: new Set(), line: 'x', deadlineMs: 50,
    people: ['POP-00100', 'POP-00110'], deps: DEPS(log, { 'POP-00100': 'HANG', 'POP-00110': 'here' }) });
  assert.deepEqual(k.doors.map((x) => [x.popid, x.answer || null]), [['POP-00100', null], ['POP-00110', 'here']]);
  assert.match(k.doors[0].fault, /no answer within 0\.05 s/);
});

test('knock: no adult at home in the hood — said as that, nobody voiced', async () => {
  const log = [];
  const k = await cd.knockDoors({ office: OFFICE, cycle: 119, date: 'd', hood: 'Fruitvale', ask: 'q', c2p: C2P, knocked: new Set(['POP-00102']), line: 'x', deps: DEPS(log, {}) });
  assert.deepEqual(k.doors, []);
  assert.match(cd.doorsText('Fruitvale', k), /^No adult resident of Fruitvale could be reached at home this week\.$/);
  assert.equal(log.length, 0);
});

test('commit: after her wake, each answer becomes the resident\'s own under CANVASS — one row per resident per Cycle; unreadable intake records none', async () => {
  const log = [];
  const k = await cd.knockDoors({ office: OFFICE, cycle: 119, date: 'd', hood: 'East Oakland', ask: 'q?', c2p: C2P, knocked: new Set(), line: 'x', people: ['POP-00100', 'POP-00110'],
    deps: DEPS(log, { 'POP-00100': 'one', 'POP-00110': 'two' }) });
  const staged = [{ hood: 'East Oakland', ask: 'q?', doors: k.doors }];
  const intake = [{ POPID: 'POP-00110', Cycle: '119', Daypart: 'CANVASS' }, { POPID: 'POP-00100', Cycle: '118', Daypart: 'CANVASS' }, { POPID: 'POP-00100', Cycle: '119', Daypart: 'PRESS' }];
  const out = await cd.commitDoors(staged, { cycle: 119, deps: DEPS(log, {}, { intakeRows: async () => intake }) });
  assert.deepEqual(out, [{ popid: 'POP-00100', recorded: true }, { popid: 'POP-00110', recorded: false, skipped: 'already has a CANVASS row this Cycle' }]);
  const rec = log.filter((x) => Array.isArray(x) && x[0] === 'record');
  assert.equal(rec.length, 1);
  assert.deepEqual(rec[0].slice(1, 3), ['POP-00100', 'one']);
  // infrastructure.21 D11 (32b2eab03): the answering model rides to the page
  assert.deepEqual(rec[0][3], { ask: 'q?', cycle: 119, daypart: 'CANVASS', bondPairs: [{ pop: 'POP-00999', name: 'Bond' }], model: 'z-ai/glm-5.3-flash' });
  const log2 = [];
  const none = await cd.commitDoors(staged, { cycle: 119, deps: DEPS(log2, {}, { intakeRows: async () => { throw new Error('quota'); } }) });
  assert.deepEqual(none.map((x) => x.recorded), [false, false]);
  assert.ok(!log2.some((x) => Array.isArray(x) && x[0] === 'record'));
});

test('knocked this Cycle: off the week\'s canvass moves (not rejected ones, not other Cycles)', () => {
  const ledger = new Map([
    ['a', { type: 'canvass', cycle: 119, status: 'pending', payload: { hood: 'East Oakland', answered: ['pop-00100'] } }],
    ['b', { type: 'canvass', cycle: 118, status: 'pending', payload: { answered: ['POP-00101'] } }],
    ['c', { type: 'canvass', cycle: 119, status: 'rejected', payload: { answered: ['POP-00102'] } }],
    ['d', { type: 'propose', cycle: 119, status: 'pending', payload: {} }]]);
  assert.deepEqual([...cd.knockedThisCycle(ledger, 119)], ['POP-00100']);
  assert.deepEqual([...cd.knockedThisCycle(null, 119)], []);
});
