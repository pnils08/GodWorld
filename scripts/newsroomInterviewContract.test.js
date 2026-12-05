#!/usr/bin/env node
'use strict';

const assert = require('assert');
const interview = require('./newsroomInterviewContract');

const base = {
  v: 'LEP/2', wake: 'W2',
  actor: { id: 'POP-99999', name: 'Test Citizen' },
  task: { goal: 'old' }, signal: {}, exposure: {},
  known: [{ id: 'F-TEST', t: 'FACT', text: 'TEST-ONLY supplied condition', src: 'TEST-SOURCE' }],
  limits: { quoteEligible: true, rule: 'old' },
  output: {}, lattice: { stances: [{ id: 'S_TEST', text: 'template' }] },
};

const packet = interview.prepareInterviewPacket(base);
assert.equal(packet.output.contract, interview.CONTRACT);
assert.equal(packet.lattice, undefined);
assert.match(packet.output.rule, /preserves quote exactly/);
assert.match(interview.citizenEvidenceGuard(false), /Speak as yourself anyway/);

const authored = 'I think nine cycles without advancement is too long.';
const result = interview.validateInterviewOutput({
  answer: 'quote', quote: authored, fact_ids: ['F-TEST'], basis: 'direct-reaction',
  unverifiedLead: [], abstain_reason: null,
}, packet);
assert.equal(result.publishableQuote, authored, 'backend must preserve citizen speech exactly');
assert.equal(result.authoredQuote, true);
assert.match(result.quoteId, /^Q-POP-99999-/);

assert.throws(() => interview.validateInterviewOutput({
  answer: 'quote',
  quote: 'What feels off is how long this has been dragging on without any real updates and promises.',
  fact_ids: ['F-TEST'], basis: 'direct-reaction', unverifiedLead: [], abstain_reason: null,
}, packet), /unsupplied history/);

assert.throws(() => interview.validateInterviewOutput({
  answer: 'quote',
  quote: 'To me, they keep redrawing the same plans without ever picking up a shovel.',
  fact_ids: ['F-TEST'], basis: 'direct-reaction', unverifiedLead: [], abstain_reason: null,
}, packet), /unsupplied history/);

const street = interview.validateInterviewOutput({
  answer: 'quote',
  quote: 'I pull the first tray before six and the regulars still ask if anything moved on the hub.',
  fact_ids: ['F-TEST'], basis: 'direct-reaction', unverifiedLead: [], abstain_reason: null,
}, packet);
assert.match(street.publishableQuote, /first tray/);

assert.throws(() => interview.validateInterviewOutput({
  answer: 'quote', quote: authored, fact_ids: ['F-TEST'], basis: 'lived-context',
  unverifiedLead: [], abstain_reason: null,
}, packet), /requires addressable story-linked evidence/);

assert.throws(() => interview.validateInterviewOutput({
  answer: 'quote',
  quote: 'This deserves a closer look. What happens next? I am going to keep watching this.',
  fact_ids: ['F-TEST'], basis: 'direct-reaction', unverifiedLead: [], abstain_reason: null,
}, packet), /legacy backend lattice/);

assert.throws(() => interview.validateInterviewOutput({
  answer: 'quote', quote: 'TEST-ONLY supplied condition', fact_ids: ['F-TEST'],
  basis: 'direct-reaction', unverifiedLead: [], abstain_reason: null,
}, packet), /copied Packet fact/);

assert.throws(() => interview.validateInterviewOutput({
  answer: 'quote',
  quote: 'I think the Tribune should ask what is really going on with the funding.',
  fact_ids: ['F-TEST'], basis: 'direct-reaction', unverifiedLead: [], abstain_reason: null,
}, packet), /newspaper-as-actor/);

const ineligible = interview.prepareInterviewPacket(Object.assign({}, base, {
  limits: { quoteEligible: false, rule: 'old' },
}));
assert.throws(() => interview.validateInterviewOutput({
  answer: 'quote', quote: authored, fact_ids: ['F-TEST'], basis: 'lived-context',
  unverifiedLead: [], abstain_reason: null,
}, ineligible), /not quote eligible/);

const abstain = interview.validateInterviewOutput({
  answer: 'abstain', quote: null, fact_ids: [], basis: null,
  unverifiedLead: null, abstain_reason: 'no_lived_basis',
}, packet);
assert.equal(abstain.publishableQuote, null);

// pipeline.111 (builder 2026-11-24): a seat interview carries the citizen's own life, never the reporter's plan
const plan = {
  v: 'LEP/2', wake: 'W2', actor: { id: 'POP-90001', name: 'Test Teacher', role: 'Teacher', desk: null },
  task: { goal: 'x', reporter: 'Angela Reyes', question: 'What do you notice first each week?' },
  signal: { kind: 'own-pick', hood: null, focus: 'where the school quality index slipped from C116', src: 'own pick, C117' },
  exposure: { basis: ['assignment'], self: 'Test Teacher — Teacher — Fruitvale', planTarget: { pop: 'POP-90001', question: 'q', basis: 'index slipped' },
    evidence: [{ id: 'EV-1', src: 'own pick, C117', text: 'the school quality index slipped' }] },
  known: [
    { t: 'FACT', text: 'Test Teacher — Teacher — Fruitvale', src: 'Simulation_Ledger profile for POP-90001' },
    { t: 'FACT', text: 'Test Teacher, C117: re-read an old journal page', src: 'slice' },
    { t: 'FACT', text: 'Fruitvale: school quality index 7.2 (was 7.3 at C116)', src: 'output/beats/Neighborhood_Demographics.jsonl' }],
  limits: { quoteEligible: true, rule: 'x' }, output: { schema: { basis: 'direct-reaction|null' } }
};
const own = interview.ownLifeInterviewPacket(plan);
assert.equal(own.signal.focus, '', 'no reporter plan in the signal');
assert.equal(own.exposure.planTarget, null);
assert.deepStrictEqual(own.exposure.evidence, []);
assert.deepStrictEqual(own.known.map(c => c.src), ['Simulation_Ledger profile for POP-90001', 'slice'], 'their profile and their own line; not the index');
assert.equal(own.task.question, 'q? Speak from your life. If the question assumes something that has not happened to you, say so plainly.', 'the reporter\'s own question for this person, verbatim');
const noPlan = interview.ownLifeInterviewPacket(Object.assign({}, plan, { exposure: Object.assign({}, plan.exposure, { planTarget: null }) }));
assert.equal(noPlan.task.question, 'What is on your mind this week? Speak from your life. If the question assumes something that has not happened to you, say so plainly.', 'no plan focus pasted into a stock question');
assert.equal(plan.signal.focus, 'where the school quality index slipped from C116', 'the input is not mutated');

console.log('newsroomInterviewContract.test.js: PASS');

// pipeline.111 (agy 2026-11-25 #1): a seat-file interview is the citizen's own life — flagged for the voice, room to say
// it did not happen, and the one basis the checker takes
{
  const contract = require('./newsroomInterviewContract');
  const base = { actor: { id: 'POP-09999', name: 'Test Person' }, task: {}, exposure: { evidence: [{ id: 'EV-1', src: 's', text: 't' }] },
    known: [], limits: { quoteEligible: true }, output: { schema: { basis: 'lived-context|direct-reaction|null' } }, signal: {} };
  const own = contract.ownLifeInterviewPacket(base, 'How was the game?');
  assert.strictEqual(contract.isOwnLifePacket(own), true);
  assert.strictEqual(contract.isOwnLifePacket(base), false);
  assert.ok(/say so plainly/.test(own.task.question));
  assert.strictEqual(own.output.schema.basis, 'direct-reaction|null');
  assert.deepStrictEqual(own.exposure.evidence, []);
  assert.ok(/your life is above/.test(contract.citizenEvidenceGuard(false, true)));
  assert.ok(!/your life is above/.test(contract.citizenEvidenceGuard(false, false)));
  console.log('newsroomInterviewContract own-life tests: PASS');
}

// infrastructure.21 (builder 2026-12-04: "the option that saves the most") — the envelope's shape is repaired, never
// its words; the 80-word bound is the no-evidence mode only (ADR-0017); agy 2026-12-04 B1 cases.
{
  const said = 'I see the trucks every morning on Fruitvale and nobody tells us when the work is done.';
  // words in `answer`, no quote, no abstain reason → a quote, word for word (C115–C118: 23 rejections)
  const r1 = interview.validateInterviewOutput({ answer: said, fact_ids: ['F-TEST'], basis: 'direct-reaction', unverifiedLead: [], abstain_reason: null }, packet);
  assert.equal(r1.publishableQuote, said);
  // an empty-string quote does not block the repair
  assert.equal(interview.validateInterviewOutput({ answer: said, quote: '', fact_ids: ['F-TEST'], basis: 'direct-reaction', unverifiedLead: [], abstain_reason: null }, packet).publishableQuote, said);
  // the enum in another case, or with spaces
  assert.equal(interview.validateInterviewOutput({ answer: ' QUOTE ', quote: said, fact_ids: ['F-TEST'], basis: 'direct-reaction', unverifiedLead: [], abstain_reason: null }, packet).publishableQuote, said);
  // a refusal in `answer` is an abstention, never a printed quote
  const refused = interview.validateInterviewOutput({ answer: "I'd rather not say anything about that.", fact_ids: ['F-TEST'], basis: 'direct-reaction', unverifiedLead: [], abstain_reason: null }, packet);
  assert.ok(!refused.publishableQuote, 'a refusal never prints');
  assert.equal(interview.extractSpoken(JSON.stringify({ answer: 'No comment.', quote: null })).abstain, true);
  // JSON-looking text in `answer` is not promoted
  assert.throws(() => interview.validateInterviewOutput({ answer: '{"quote":"x"}', fact_ids: ['F-TEST'], basis: 'direct-reaction', unverifiedLead: [], abstain_reason: null }, packet), /answer must be quote\|abstain/);
  // a lead as one string becomes a list; a sentinel string is no lead
  assert.deepEqual(interview.validateInterviewOutput({ answer: 'quote', quote: said, fact_ids: ['F-TEST'], basis: 'direct-reaction', unverifiedLead: 'ask the depot foreman', abstain_reason: null }, packet).unverifiedLead, ['ask the depot foreman']);
  assert.deepEqual(interview.validateInterviewOutput({ answer: 'quote', quote: said, fact_ids: ['F-TEST'], basis: 'direct-reaction', unverifiedLead: 'none', abstain_reason: null }, packet).unverifiedLead, []);
  // extractSpoken repairs the same shape, so the words reach the citizen's page
  assert.equal(interview.extractSpoken(JSON.stringify({ answer: said, fact_ids: ['F-TEST'] })).spoken, said);

  // Fix B: with story-linked evidence a long direct-reaction answer stands; without it the bound holds
  const long = Array.from({ length: 95 }, (_, i) => (i === 0 ? 'I' : 'walk')).join(' ') + ' past the yard every day.';
  const lived = interview.prepareInterviewPacket(Object.assign({}, base, { exposure: { evidence: [{ id: 'E-1', src: 'TEST-SOURCE' }] } }));
  assert.ok(interview.validateInterviewOutput({ answer: 'quote', quote: long, fact_ids: ['F-TEST'], basis: 'direct-reaction', unverifiedLead: [], abstain_reason: null }, lived).publishableQuote);
  assert.throws(() => interview.validateInterviewOutput({ answer: 'quote', quote: long, fact_ids: ['F-TEST'], basis: 'direct-reaction', unverifiedLead: [], abstain_reason: null }, packet), /exceeds 80 words/);
  // Fix C: the no-evidence prompt states the limit the validator holds
  assert.match(interview.citizenEvidenceGuard(false), /80 words at most/);
  console.log('newsroomInterviewContract infrastructure.21 tests: PASS');
}
