'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const p = require('./livedExperiencePacket');

function withChase(packet, fields) {
  return Object.assign({
    chase: 'On this block, chase this assigned fact until it has an owner: ' +
      String(packet.task && packet.task.assignment || 'TEST-ONLY'),
  }, fields);
}

const exemplar = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'media', 'examples',
  'lived_experience_packet_v1.json'), 'utf8'));
assert.doesNotThrow(() => p.assertBase(exemplar, 'W2'));

const story = {
  ref: 'output/TEST_ONLY.json rows[1]', label: 'TEST-ONLY signal changed',
  kind: 'test-signal', angle: 'why the TEST-ONLY signal changed',
  hookLine: 'TEST-ONLY hook', hood: 'TEST-HOOD',
  popids: ['TEST-POP-01', 'TEST-POP-02'],
  citizens: ['Test Person One — Council Member, TEST-HOOD', 'Test Person Two — Resident, TEST-HOOD'],
};
const slice = { contradiction: { a: 'TEST-ONLY value rose', b: 'TEST-ONLY response did not' },
  scene: { neighborhoodTexture: 'TEST-ONLY quiet block' },
  citizens: [
    { popid: 'TEST-POP-01', name: 'Test Person One', role: 'Council Member', neighborhood: 'TEST-HOOD', profile: 'Test Person One — Council Member, TEST-HOOD', why: 'assigned-official' },
    { popid: 'TEST-POP-02', name: 'Test Person Two', role: 'Resident', neighborhood: 'TEST-HOOD', profile: 'Test Person Two — Resident, TEST-HOOD', why: 'same-hood-ledger' },
  ] };

const w1 = p.buildAnglePacket({ cycle: 999, desk: 'civic', reporter: { popid: 'TEST-REPORTER', name: 'Test Reporter' },
  story, approach: 'Test the mismatch', slice, lane: [{ label: 'TEST-ONLY lane', ref: 'output/TEST_ONLY.json' }] });
assert.deepStrictEqual(Object.keys(w1).slice(0, 8), ['v', 'wake', 'actor', 'task', 'signal', 'exposure', 'known', 'limits']);
assert.equal(w1.v, 'LEP/1');
assert.ok(w1.known.every(c => c.t && c.text && c.src));

const luisSlice = {
  kind: 'civic-domain',
  packetSeat: {
    seat: { slug: 'luis-navarro', domain: 'accountability-anomaly' },
    prewrite: {
      method: 'KNOWN_UNKNOWN',
      anchorFacts: ['TEST-ONLY audit gap remains open'],
      missing: ['documented response', 'elapsed silence duration'],
      silenceClock: { state: 'UNESTABLISHED', value: null, src: null },
      forbidden: ['Do not invent a response or records request.']
    }
  }
};
const luisW1 = p.buildAnglePacket({
  cycle: 999,
  desk: 'civic',
  reporter: { popid: 'TEST-LUIS', name: 'Test Luis' },
  story: { ref: 'output/TEST_LUIS.json', label: 'TEST-ONLY audit gap remains open', kind: 'anomaly' },
  approach: 'Separate known from unknown.',
  slice: luisSlice,
  lane: []
});
assert.deepStrictEqual(luisW1.task.creativeBrief, {
  kind: 'civic-investigation',
  method: 'KNOWN_UNKNOWN',
  missing: ['documented response', 'elapsed silence duration'],
  reportingEvidence: {
    recordChecks: { state: 'NOT_SUPPLIED', events: [] },
    requestEvents: { state: 'NOT_SUPPLIED', events: [] },
    responseEvents: { state: 'NOT_SUPPLIED', events: [] },
    responsibleEntities: { state: 'NOT_SUPPLIED', entities: [] }
  },
  silenceClock: { state: 'UNESTABLISHED', value: null, src: null },
  forbidden: ['Do not invent a response or records request.']
});
assert.equal(luisW1.known.filter(row => row.text === 'TEST-ONLY audit gap remains open').length, 1,
  'compact Packet deduplicates the assigned fact');

const trevorSlice = {
  kind: 'civic-domain',
  packetSeat: {
    seat: { slug: 'trevor-shimizu', domain: 'infrastructure-transit' },
    prewrite: {
      method: 'INCIDENT_LINK_WARNING',
      anchorFacts: ['TEST-ONLY transit condition remains open'],
      missing: ['timestamp', 'second linked system fact'],
      cascade: { state: 'UNESTABLISHED', facts: [], link: null, src: null },
      forbidden: ['Do not invent an outage or causal link.']
    }
  }
};
const trevorW1 = p.buildAnglePacket({
  cycle: 999,
  desk: 'civic',
  reporter: { popid: 'TEST-TREVOR', name: 'Test Trevor' },
  story: { ref: 'output/TEST_TREVOR.json', label: 'TEST-ONLY transit condition remains open', kind: 'initiative' },
  approach: 'Trace only supplied system facts.',
  slice: trevorSlice,
  lane: []
});
assert.deepStrictEqual(trevorW1.task.creativeBrief, {
  kind: 'infrastructure-systems',
  method: 'INCIDENT_LINK_WARNING',
  missing: ['timestamp', 'second linked system fact'],
  cascade: { state: 'UNESTABLISHED', facts: [], link: null, src: null },
  forbidden: ['Do not invent an outage or causal link.']
});
assert.equal(trevorW1.known.filter(row => row.text === 'TEST-ONLY transit condition remains open').length, 1,
  'compact Packet deduplicates the assigned system fact');

const plan = p.validateAngleOutput(withChase(w1, {
  focus: 'TEST-ONLY mismatch', why: 'It is unresolved', checks: ['Check the source'],
  targets: [{ pop: 'TEST-POP-01', question: 'What do you own?', basis: 'assigned-official' }],
  interpretation: 'Accountability may lag', unverifiedLead: [], closeQuestion: 'Who owns the response?'
}), w1);
assert.equal(plan.targets[0].pop, 'TEST-POP-01');
assert.ok(plan.chase.indexOf('TEST-ONLY') >= 0);
// Envelope shape (Jordan Velez C110): the same plan filed inside {"output": {...}} validates identically.
const wrapped = p.validateAngleOutput(JSON.stringify({ output: withChase(w1, {
  focus: 'TEST-ONLY mismatch', why: 'It is unresolved', checks: ['Check the source'],
  targets: [{ pop: 'TEST-POP-01', question: 'What do you own?', basis: 'assigned-official' }],
  interpretation: 'Accountability may lag', unverifiedLead: [], closeQuestion: 'Who owns the response?'
}) }), w1);
assert.equal(wrapped.focus, plan.focus);
// pipeline.89 — a Voices plan IS its pick: zero targets fails at the angle (where the resample lives).
{
  const vw1 = JSON.parse(JSON.stringify(w1));
  vw1.task = Object.assign({}, vw1.task, { creativeBrief: { kind: 'beat-slice', domain: 'voices', facts: [] } });
  const picked = withChase(vw1, {
    focus: 'TEST-ONLY mismatch', why: 'It is unresolved', checks: ['Check the source'], targets: [],
    interpretation: 'Accountability may lag', unverifiedLead: [], closeQuestion: 'Who owns the response?'
  });
  assert.throws(() => p.validateAngleOutput(picked, vw1), /Voices plan must name the citizen/);
  assert.doesNotThrow(() => p.validateAngleOutput(Object.assign({}, picked, { targets: [{ pop: 'TEST-POP-01', question: 'q?', basis: 'her own page' }] }), vw1));
  assert.doesNotThrow(() => p.validateAngleOutput(picked, w1), 'other seats may file a plan with no targets');
}
// Money lines (casino, city treasury, debt) stay out of the planner's known list.
const moneyW1 = p.buildAnglePacket({ cycle: 110, desk: 'business', reporter: { popid: 'TEST-POP-01', name: 'T' },
  story: { angle: 'TEST-ONLY storefronts', label: 'TEST-ONLY storefronts' }, approach: 'a',
  slice: { prewrite: { anchorFacts: ['TEST-ONLY shop A · 4 employees', 'CASINO: TEST-ONLY wager'], presentFacts: ['CITY MONEY: TEST-ONLY treasury', 'DEBT: TEST-ONLY level'] } } });
assert.ok(moneyW1.known.some(k => /shop A/.test(k.text)));
assert.ok(!moneyW1.known.some(k => /^(CASINO|CITY MONEY|DEBT):/.test(k.text)));
assert.throws(() => p.validateAngleOutput({ output: { interpretation: 'only this' } }, w1), /missing focus/);
assert.throws(() => p.validateAngleOutput({ ...plan, targets: [{ pop: 'MADE-UP', question: 'x', basis: 'x' }] }, w1), /supplied pop/);
assert.throws(() => p.validateAngleOutput(withChase(w1, {
  chase: '',
  focus: 'TEST-ONLY mismatch', why: 'It is unresolved', checks: ['Check the source'],
  targets: [], interpretation: 'Accountability may lag', unverifiedLead: [],
  closeQuestion: 'Who owns the response?'
}), w1), /missing chase/);
assert.throws(() => p.validateAngleOutput(withChase(w1, {
  chase: '{"focus":"TEST-ONLY mismatch"}',
  focus: 'TEST-ONLY mismatch', why: 'It is unresolved', checks: ['Check the source'],
  targets: [], interpretation: 'Accountability may lag', unverifiedLead: [],
  closeQuestion: 'Who owns the response?'
}), w1), /JSON-shaped/);
assert.throws(() => p.validateAngleOutput(withChase(w1, {
  chase: 'I will verify the assigned fact and talk to POP-00231.',
  focus: 'TEST-ONLY mismatch', why: 'It is unresolved', checks: ['Check the source'],
  targets: [], interpretation: 'Accountability may lag', unverifiedLead: [],
  closeQuestion: 'Who owns the response?'
}), w1), /JSON-shaped/);
assert.throws(() => p.validateAngleOutput(withChase(w1, {
  chase: 'The no-hitter downtown is the only story worth chasing tonight.',
  focus: 'TEST-ONLY mismatch', why: 'It is unresolved', checks: ['Check the source'],
  targets: [], interpretation: 'Accountability may lag', unverifiedLead: [],
  closeQuestion: 'Who owns the response?'
}), w1), /replaces the assignment/);
const histInput = JSON.parse(JSON.stringify(w1));
histInput.task.assignment = 'Pablo Almanzar MLB debut — 9 innings, no-hitter';
histInput.known = [{ text: 'Almanzar threw a no-hitter in his MLB debut' }];
const histChase = p.validateAngleOutput(withChase(histInput, {
  chase: 'The debut already feels like it belongs to the franchise river. Stand in that continuity.',
  focus: 'debut continuity', why: 'historian register', checks: ['the present line'],
  targets: [], interpretation: 'echo', unverifiedLead: [],
  closeQuestion: 'What does the river remember?'
}), histInput);
assert.ok(histChase.chase.indexOf('franchise river') >= 0);
const thirdPerson = p.validateAngleOutput(withChase(w1, {
  chase: 'The board still shows the TEST-ONLY signal on TEST-HOOD. Chase who has not answered the mismatch.',
  focus: 'TEST-ONLY mismatch', why: 'It is unresolved', checks: ['Check the source'],
  targets: [{ pop: 'TEST-POP-01', question: 'What do you own?', basis: 'assigned-official' }],
  interpretation: 'Accountability may lag', unverifiedLead: [], closeQuestion: 'Who owns the response?'
}), w1);
assert.equal(p.reporterChaseText(thirdPerson), thirdPerson.chase);
assert.ok(!/\bI\b/.test(thirdPerson.chase), 'third-person chase is legal');

const chargePulse = {
  charge: { fanCharge: 'dare' },
  candidates: [{ angle: 'TEST-ONLY pulse', score: 58 }],
};
const chargePeople = p.candidateRows({
  ref: 'TEST-ONLY-SPORTS', label: 'TEST-ONLY no-hitter',
  popids: ['POP-00001'], citizens: ['Vinnie Keane — Designated Hitter'],
  hood: 'Downtown',
}, chargePulse);
assert.ok(chargePeople.some(c => c.pop === 'POP-00001'),
  'fan-heat pulse rows must not hide story POPIDs');
const dimondPeople = p.neighborsFromLedger('Dimond', { cap: 2 });
assert.ok(dimondPeople.length >= 1, 'Dimond still has ledger residents');
assert.ok(dimondPeople.every(c => /^POP-\d+$/.test(c.pop)));

const candidates = p.candidateRows(story, slice);
const official = p.buildReportPacket({ cycle: 999, desk: 'civic', reporter: { name: 'Test Reporter' },
  angleInput: w1, anglePlan: plan, story, candidate: candidates[0] });
const resident = p.buildReportPacket({ cycle: 999, desk: 'civic', reporter: { name: 'Test Reporter' },
  angleInput: w1, anglePlan: plan, story, candidate: candidates[1] });
assert.notEqual(official.task.question, resident.task.question);
assert.match(official.task.question, /creates accountability/);
assert.match(resident.task.question, /seen, felt, or understood/);
assert.doesNotMatch(official.task.question, /Tribune/);
assert.doesNotMatch(resident.task.question, /Tribune/);
// pipeline.81 S3 (builder 2026-10-16): "I drop any guard on a citizen being interviewed." A named official on the
// slice is an eligible target; the packet still frames the ask as accountability and supplies no official action.
assert.equal(official.limits.quoteEligible, true);
assert.equal(p.quoteIneligibility({ pop: 'POP-00599', role: 'Catcher, Oakland A\'s' }, 'civic', { kind: 'anomaly' }),
  'PRO_ATHLETE_CIVIC_INELIGIBLE');
{
  const colon = p.ledgerRowForPop('POP-00599');
  if (colon) {
    // The SMPageId assertion was a world fact (Colon unwoken); the world moved and he has a page now.
    assert.equal(p.quoteIneligibility({ pop: 'POP-00599', role: colon.RoleType }, 'civic', { kind: 'anomaly' }),
      'PRO_ATHLETE_CIVIC_INELIGIBLE');
  }
}
// The ledger fill-in is where the institutional/athlete filter still applies: neighborsFromLedger never reaches
// for an official or a GAME-clock athlete on a civic story (see the quoteIneligibility asserts above).
assert.ok(p.neighborsFromLedger('Dimond', { cap: 6, desk: 'civic', story: { kind: 'anomaly' } })
  .every(c => !/council|mayor|official|director|chief/i.test(String(c.role || ''))));

const claims = p.validateReportOutput({ answer: 'quote', observation: [],
  interpretation: ['I think the response is slow'], intention: ['I will ask at council'],
  unverifiedLead: ['There may be an unrecorded delay'],
  quoteParts: [{ t: 'INTERPRETATION', i: 0 }, { t: 'INTENTION', i: 0 }],
  limits: ['No direct event observed'] }, resident);
assert.equal(claims.publishableQuote, 'I think the response is slow I will ask at council');
assert.throws(() => p.validateReportOutput({ answer: 'quote',
  observation: [{ text: 'I saw a new event', src: 'made-up-source' }],
  interpretation: ['It worries me'], intention: [], unverifiedLead: [],
  quoteParts: [{ t: 'INTERPRETATION', i: 0 }], limits: [] }, resident), /exact packet\.known src/);
const w3 = p.buildWritePacket({ cycle: 999, desk: 'civic', reporter: { popid: 'TEST-REPORTER', name: 'Test Reporter' },
  story, approach: 'Test the mismatch', angleInput: w1, anglePlan: plan,
  interviews: [{ pop: 'TEST-POP-02', name: 'Test Person Two', claims }],
  lane: [{ label: 'TEST-ONLY unrelated lane event', ref: 'output/TEST_ONLY.json rows[2]' }] });
assert.equal(w3.wake, 'W3');
assert.equal(w3.exposure.sources.length, 1);
assert.equal(w3.exposure.excludedLeads.length, 1);
assert.equal(w3.exposure.excludedLeads[0].usable, false);
assert.deepStrictEqual(Object.keys(w3.signal.plan), ['focus']);   // no handed closing (builder 2026-11-11)
assert.equal(w3.signal.nearby, undefined);
assert.equal(w3.exposure.subjects.some(s => s.name === 'Test Person One' && s.quotationEligible === false), true);
assert.equal(w3.exposure.subjects.some(s => s.name === 'Test Person Two' && s.quotationEligible === true), true);
assert.doesNotThrow(() => p.assertBase(JSON.parse(JSON.stringify(w3)), 'W3'));
assert.throws(() => p.assertBase({ ...w3, known: [{ t: 'FACT', text: 'missing ref' }] }, 'W3'), /text\+src/);
// pipeline.131 Cut 2b (builder 2026-12-06: "Widen it"): every W1 person reaches the writer; quotable stays the interviews.
{
  const w1pops = w1.exposure.candidates.map(c => c.pop);
  assert.ok(w1pops.length >= 2, 'fixture W1 shows people');
  assert.deepStrictEqual(w1pops.filter(pop => !w3.exposure.subjects.some(s => s.pop === pop)), [], 'every W1 person is a W3 subject');
  assert.ok(w3.exposure.subjects.every(s => s.quotationEligible === (s.pop === 'TEST-POP-02')), 'quotable only the interviewed');
  // nobody quoted: wide = both W1 people; a roster seat (writerSubjects 'quoted') = only the asked official, as before
  const args = (angleInput) => ({ cycle: 999, desk: 'civic', reporter: { popid: 'TEST-REPORTER', name: 'Test Reporter' },
    story, approach: 'Test the mismatch', angleInput, anglePlan: plan, interviews: [], lane: [] });
  const narrowIn = JSON.parse(JSON.stringify(w1)); narrowIn.exposure.writerSubjects = 'quoted';
  assert.deepStrictEqual(p.buildWritePacket(args(w1)).exposure.subjects.map(s => s.pop).sort(), ['TEST-POP-01', 'TEST-POP-02']);
  assert.deepStrictEqual(p.buildWritePacket(args(narrowIn)).exposure.subjects.map(s => s.pop), ['TEST-POP-01'],
    'a roster seat keeps the narrow list');
}
// pipeline.131 Cut 2: the work card rides W1 -> W2 (a FACT beside the profile) -> W3 subjects.
{
  const carded = Object.assign({}, candidates[1], { work: 'works at Test Bakery (Food, Temescal) — 1,200 on staff' });
  const w2c = p.buildReportPacket({ cycle: 999, desk: 'civic', reporter: { name: 'Test Reporter' },
    angleInput: w1, anglePlan: plan, story, candidate: carded });
  assert.ok(w2c.known.some(k => k.t === 'FACT' && /works at Test Bakery/.test(k.text) && /EmployerBizId/.test(k.src)), 'W2 carries the work fact');
  const w2plain = p.buildReportPacket({ cycle: 999, desk: 'civic', reporter: { name: 'Test Reporter' },
    angleInput: w1, anglePlan: plan, story, candidate: candidates[1] });
  assert.ok(!w2plain.known.some(k => /works at/.test(k.text)), 'no card, no work fact');
  const w1c = JSON.parse(JSON.stringify(w1));
  w1c.exposure.candidates = w1c.exposure.candidates.map(c => c.pop === carded.pop ? Object.assign(c, { work: carded.work }) : c);
  const w3c = p.buildWritePacket({ cycle: 999, desk: 'civic', reporter: { popid: 'TEST-REPORTER', name: 'Test Reporter' },
    story, approach: 'x', angleInput: w1c, anglePlan: plan, interviews: [], lane: [] });
  assert.equal(w3c.exposure.subjects.find(s => s.pop === carded.pop).work, carded.work, 'W3 subject carries the card');
  assert.ok(w3c.exposure.subjects.filter(s => s.pop !== carded.pop).every(s => !('work' in s)), 'no card, no work key');
}

const roundTrip = p.parseJsonObject('```json\n{"answer":"abstain","observation":[],"interpretation":[],"intention":[],"unverifiedLead":[],"quoteParts":[],"limits":["unknown"]}\n```');
assert.equal(p.validateReportOutput(roundTrip, resident).answer, 'abstain');

// pipeline.57 — ADR-0017 §1/§4: exposure.evidence populates for a candidate the
// engine itself linked to this story (why != the neighborsFromLedger proximity
// markers), sourced to story.ref; a pure same-hood/ledger-proximity fallback gets
// none, matching "same-neighborhood ... is not lived exposure."
assert.equal(official.exposure.evidence.length, 1, 'story-linked candidate gets an evidence row');
assert.equal(official.exposure.evidence[0].src, story.ref);
assert.equal(official.exposure.evidence[0].text, story.hookLine);
assert.ok(/^EV-[0-9a-f]{10}$/.test(official.exposure.evidence[0].id));
assert.deepStrictEqual(resident.exposure.evidence, [], 'proximity-only candidate gets no evidence row');

const pageCandidate = {
  pop: 'POP-90013', name: 'Test Page Citizen', role: 'Resident', hood: 'TEST-HOOD',
  profile: 'Test Page Citizen — Resident', sourceKind: 'page-line', why: 'assignment',
  evidence: { source: 'output/citizen_pages/index.jsonl', docId: 'test-only-doc-13',
    customId: 'cp-POP-90013-c998-morning', cycle: 998,
    excerpt: 'I keep going back to Test Venue.', entity: 'Test Venue', predicate: 'attendance' },
};
const pagePacket = p.buildReportPacket({ cycle: 999, desk: 'culture', reporter: { name: 'Test Reporter' },
  angleInput: w1, anglePlan: plan, story, candidate: pageCandidate });
assert.equal(pagePacket.known[0].t, 'INTERPRETATION');
assert.equal(pagePacket.known[0].src, pageCandidate.evidence.customId);
assert.equal(pagePacket.known[0].text, pageCandidate.evidence.excerpt);
assert.deepEqual(pagePacket.known[1], { t: 'FACT', text: pageCandidate.profile,
  src: 'Simulation_Ledger profile for ' + pageCandidate.pop });
assert.equal(pagePacket.known.length, 2, 'page content does not inherit unrelated angle facts');
// engine.53 T6: an exchange-line candidate packets like a page line — INTERPRETATION, never FACT.
const exchangeCandidate = {
  pop: 'POP-90030', name: 'Test Exchange Citizen', role: 'Resident', hood: 'TEST-HOOD',
  profile: 'Test Exchange Citizen — Resident', sourceKind: 'exchange-line', why: 'assignment',
  evidence: { source: 'output/exchanges/exchange_c998_2026-01-01_conversation.md', cycle: 998, format: 'conversation',
    excerpt: 'I keep going back to Test Venue.', entity: 'Test Venue', predicate: 'attendance' },
};
const exchangePacket = p.buildReportPacket({ cycle: 999, desk: 'culture', reporter: { name: 'Test Reporter' },
  angleInput: w1, anglePlan: plan, story, candidate: exchangeCandidate });
assert.equal(exchangePacket.known[0].t, 'INTERPRETATION');
assert.equal(exchangePacket.known[0].src, exchangeCandidate.evidence.source);
assert.equal(exchangePacket.known[0].text, exchangeCandidate.evidence.excerpt);
assert.equal(exchangePacket.known.length, 2, 'exchange content does not inherit unrelated angle facts');
const exchangeEvidence = exchangePacket.exposure.evidence;
assert.equal(exchangeEvidence.length, 1);
assert.ok(/^EV-EXCH-[0-9a-f]{10}$/.test(exchangeEvidence[0].id));
assert.equal(exchangeEvidence[0].src, exchangeCandidate.evidence.source);

assert.match(pagePacket.exposure.evidence[0].id, /^EV-PAGE-[0-9a-f]{10}$/);
assert.equal(pagePacket.exposure.evidence[0].src, pageCandidate.evidence.customId);
assert.equal(pagePacket.exposure.evidence[0].text, pageCandidate.evidence.excerpt);
assert.equal(pagePacket.task.question, 'Your own page at C998 says: "I keep going back to Test Venue". ' +
  'Is that still how you see Test Venue? Speak only from that and your own reaction.');
assert.equal(p.isProximityCandidate(pageCandidate), false);

const evForNoRefStory = p.buildReportPacket({ cycle: 999, desk: 'civic', reporter: { name: 'Test Reporter' },
  angleInput: w1, anglePlan: plan, story: { ...story, ref: undefined }, candidate: candidates[0] });
assert.deepStrictEqual(evForNoRefStory.exposure.evidence, [],
  'no engine-authored story.ref (falls back to the literal "assignment" src) means no evidence, even for a story-linked candidate');

const noPopCandidate = p.buildReportPacket({ cycle: 999, desk: 'civic', reporter: { name: 'Test Reporter' },
  angleInput: w1, anglePlan: plan, story, candidate: { ...candidates[0], pop: null } });
assert.deepStrictEqual(noPopCandidate.exposure.evidence, [], 'a candidate with no resolvable pop gets no evidence row');

const differentStoryEv = p.buildReportPacket({ cycle: 999, desk: 'civic', reporter: { name: 'Test Reporter' },
  angleInput: w1, anglePlan: plan, story: { ...story, ref: 'output/TEST_ONLY.json rows[2]' }, candidate: candidates[0] });
assert.notEqual(differentStoryEv.exposure.evidence[0].id, official.exposure.evidence[0].id,
  'evidence id is derived from pop+ref — a different story yields a different id for the same citizen');

// C109 P Slayer: a fan-heat chase that names the team but no player is on-assignment.
const teamStory = { ...story, label: 'The TEST-ONLY side lose yet again', angle: 'The TEST-ONLY side lose yet again',
  hookLine: null, team: 'Oaks' };
const teamW1 = p.buildAnglePacket({ cycle: 999, desk: 'sports', reporter: { popid: 'TEST-REPORTER', name: 'Test Reporter' },
  story: teamStory, approach: 'Test the heat', slice: null, lane: [] });
assert.equal(teamW1.signal.team, 'Oaks', 'the story team rides the W1 signal');
assert.equal(w1.signal.team, undefined, 'a story with no team adds no key');
const teamPlan = { focus: 'x', why: 'x', checks: [], targets: [], interpretation: 'x', unverifiedLead: [], closeQuestion: 'x' };
assert.doesNotThrow(() => p.validateAngleOutput({ ...teamPlan,
  chase: "I keep turning over the Oaks' latest night and what we asked of them." }, teamW1));
assert.throws(() => p.validateAngleOutput({ ...teamPlan,
  chase: 'The soaks at the car wash are the real story tonight.' }, teamW1), /replaces the assignment/,
  'the team matches as a whole word only');
const asW1 = JSON.parse(JSON.stringify(teamW1));
asW1.signal.team = "A's";
assert.doesNotThrow(() => p.validateAngleOutput({ ...teamPlan,
  chase: 'I am still sitting with the A’s week and the weight we put on them.' }, asW1));

// C109 Nia Rook / C108 Sharon Okafor: one lead as a string, or none as null, is the same plan.
const baseLeadPlan = withChase(w1, { focus: 'TEST-ONLY mismatch', why: 'It is unresolved', checks: [],
  targets: [], interpretation: 'x', closeQuestion: 'Who owns the response?' });
assert.deepEqual(p.validateAngleOutput({ ...baseLeadPlan, unverifiedLead: 'one loose lead' }, w1).unverifiedLead,
  ['one loose lead']);
assert.deepEqual(p.validateAngleOutput({ ...baseLeadPlan, unverifiedLead: null }, w1).unverifiedLead, []);
assert.throws(() => p.validateAngleOutput({ ...baseLeadPlan, unverifiedLead: { a: 1 } }, w1), /unverifiedLead must be an array/);

// The reporter's own W1 question reaches the citizen it was written for.
const askedPlan = { ...plan, targets: [{ pop: 'TEST-POP-02', question: 'What changed on your block this week', basis: 'resident' }] };
const asked = p.buildReportPacket({ cycle: 999, desk: 'civic', reporter: { name: 'Test Reporter' },
  angleInput: w1, anglePlan: askedPlan, story, candidate: candidates[1] });
assert.match(asked.task.question, /^What changed on your block this week\? Speak from your life\./);
assert.match(asked.task.question, /has not happened to you, say so/);
const askedOfficial = p.buildReportPacket({ cycle: 999, desk: 'civic', reporter: { name: 'Test Reporter' },
  angleInput: w1, anglePlan: { ...plan, targets: [{ pop: 'TEST-POP-01', question: 'Why did you stall it?', basis: 'assigned-official' }] },
  story, candidate: candidates[0] });
assert.match(askedOfficial.task.question, /creates accountability/, 'an official still gets the bounded accountability question');

// Builder ruling 2026-09-30: every bench-fill label is a bystander; a stated story link is not.
for (const why of ['same-hood-ledger', 'ledger-resident', 'same-hood-signal', 'city-resident', 'bond-hop from interview pool']) {
  assert.equal(p.isProximityCandidate({ why }), true, why + ' is a bystander');
}
for (const why of ['assignment', 'stink-handle', 'feed-names', 'on Hospital_Ledger this cycle', 'on the ledger in Temescal (Simulation_Ledger)']) {
  assert.equal(p.isProximityCandidate({ why }), false, why + ' is story-linked');
}

// pipeline.74 codex — one complete fenced plan inside brace-bearing commentary parses; two fences stay invalid
{
  const plan = '{"chase":"TEST-ONLY chase","checks":[1,2]}';
  const fence = '```json\n' + plan + '\n```';
  assert.deepStrictEqual(p.parseJsonObject('Plan {draft}:\n' + fence + '\nnote {x}').checks, [1, 2]);
  assert.throws(() => p.parseJsonObject(fence + '\n' + fence));
}


// A slice that threads many people (Lives): the interviewee's own lines lead the reporter's known facts,
// so person #3 is not interviewed on person #1's record.
{
  const who = candidates[0];
  const lead = 'Someone Else — filler fact ';
  const known = []; for (let i = 0; i < 12; i++) known.push({ t: 'FACT', text: lead + i, src: 's' });
  known.push({ t: 'FACT', text: who.name + ' — in their life, C111: a line about this person', src: 's' });
  const pk = p.buildReportPacket({ cycle: 999, desk: 'civic', reporter: { name: 'Test Reporter' },
    angleInput: { ...w1, known }, anglePlan: plan, story, candidate: who });
  assert.ok(JSON.stringify(pk.evidence || pk).includes('a line about this person'), 'the interviewee\'s own fact reaches the report packet past the first 8');
}

// pipeline.86: the Cycle's calendar is a known FACT when a world summary exists for the Cycle;
// the test cycle (999) has none, so no claim is added and nothing else here shifts.
{
  const w1 = p.buildAnglePacket({ cycle: 999, desk: 'civic', reporter: { name: 'Test Reporter' }, story: { label: 'TEST-ONLY story', ref: 'test' }, approach: 'x', slice: null, lane: [], candidates: [] });
  assert.ok(!w1.known.some(c => /^Calendar:/.test(c.text)), 'no world summary for C999 -> no calendar claim');
  const K = require('./beatSliceKit');
  assert.equal(K.calendarContext(999), null);
  // positive path on a live Cycle whose summary is on disk (skipped, not faked, when none is)
  const fs = require('fs');
  const live = [112, 111, 110].find(c => fs.existsSync(require('path').join(__dirname, '..', 'output', 'world_summary_c' + c + '.md')));
  if (live) {
    const story2 = { ref: 'test', label: 'TEST-ONLY signal changed', hookLine: 'TEST-ONLY hook' };
    const slice2 = { prewrite: { anchorFacts: ['TEST-ONLY fact 1', 'TEST-ONLY fact 2'] } };
    const w1live = p.buildAnglePacket({ cycle: live, desk: 'civic', reporter: { name: 'Test Reporter' }, story: story2, approach: 'x', slice: slice2, lane: [], candidates: [] });
    // C113: the W1 planners answer with a fact-id lattice when `known` carries the calendar line — W1 stays without it
    assert.ok(!w1live.known.some(c => /^Calendar:/.test(c.text)), 'W1 known carries no Calendar claim (planners break on it)');
    const w3live = p.buildWritePacket({ cycle: live, desk: 'civic', reporter: { name: 'Test Reporter' }, story: story2, approach: 'x', angleInput: w1live, anglePlan: { chase: 'x' }, interviews: [], lane: [] });
    const cal = JSON.stringify(w3live).match(/Calendar: Y\d+C\d+, [^"]*/);
    assert.ok(cal, 'a Cycle with a world summary carries the Calendar fact into W3');
    const cal2 = { text: cal[0] };
    assert.ok(p.AMBIENT_FACT.test(cal2.text) && p.AMBIENT_FACT.test('Current cycle: C112') && !p.AMBIENT_FACT.test('TEST-ONLY fact 1'));
    // the season word from the calendar line admits no off-assignment chase (agy #1)
    const off = { chase: 'The no-hitter downtown this winter is the only story worth chasing tonight.', focus: 'x', why: 'x', checks: [], targets: [], interpretation: 'x', unverifiedLead: [], closeQuestion: 'x' };
    assert.throws(() => p.validateAngleOutput(off, w1live), /chase replaces the assignment/);
  }
}

console.log('livedExperiencePacket.test.js: PASS');
