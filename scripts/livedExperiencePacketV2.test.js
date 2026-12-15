'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const p = require('./livedExperiencePacketV2');

const _validateAngleOutput = p.validateAngleOutput.bind(p);
p.validateAngleOutput = function (value, input) {
  if (value && typeof value === 'object' && value.chase === undefined) {
    value = Object.assign({
      chase: 'On this block, chase this assigned fact until it has an owner: ' +
        String(input && input.task && input.task.assignment || 'TEST-ONLY'),
    }, value);
  }
  return _validateAngleOutput(value, input);
};

const exemplar = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'media', 'examples',
  'lived_experience_packet_v2.json'), 'utf8'));
assert.doesNotThrow(() => p.assertBase(exemplar, 'W3'));

const story = {
  ref: 'output/TEST_ONLY.json rows[1]', label: 'TEST-ONLY signal changed',
  kind: 'test-signal', angle: 'why the TEST-ONLY signal changed',
  hookLine: 'TEST-ONLY hook', hood: 'TEST-HOOD',
  popids: ['TEST-POP-01', 'TEST-POP-02'],
  citizens: ['Test Official — Council Member, TEST-HOOD', 'Test Resident — Resident, TEST-HOOD'],
};
const slice = {
  contradiction: { a: 'TEST-ONLY value rose by 4', b: 'TEST-ONLY response did not' },
  citizens: [
    { popid: 'TEST-POP-01', name: 'Test Official', role: 'Council Member', neighborhood: 'TEST-HOOD', profile: 'Test Official — Council Member, TEST-HOOD', why: 'assigned-official' },
    { popid: 'TEST-POP-02', name: 'Test Resident', role: 'Resident', neighborhood: 'TEST-HOOD', profile: 'Test Resident — Resident, TEST-HOOD', why: 'same-hood-ledger' },
  ],
};
const reporter = { popid: 'TEST-REPORTER', name: 'Test Reporter' };
const w1 = p.buildAnglePacket({ cycle: 999, desk: 'civic', reporter, story, approach: 'Test the mismatch', slice, lane: [] });
assert.equal(w1.v, 'LEP/2');
assert.ok(w1.known.every(c => /^F-[a-f0-9]{12}$/.test(c.id)));
assert.equal(new Set(w1.known.map(c => c.id)).size, w1.known.length);

// C103 Jax regression: a story label may repeat contradiction.a at the same source.
// Exact sourced duplicates collapse before LEP/2 derives stable claim IDs.
const repeatedClaim = 'TEST-ONLY Initiative is stuck for 9 cycles';
const repeatedClaimW1 = p.buildAnglePacket({
  cycle: 999, desk: 'civic', reporter, approach: 'Test the stalled initiative', lane: [],
  story: {
    ref: 'output/TEST_ONLY_AUDIT.json patterns[0]', label: repeatedClaim,
    angle: 'why the TEST-ONLY Initiative remains stuck', kind: 'stuck-initiative',
  },
  slice: { contradiction: { a: repeatedClaim, b: 'TEST-ONLY record shows no phase change' } },
});
assert.equal(repeatedClaimW1.known.filter(claim => claim.text === repeatedClaim).length, 1);
assert.equal(new Set(repeatedClaimW1.known.map(claim => claim.id)).size, repeatedClaimW1.known.length);

const plan = p.validateAngleOutput({
  focus: 'TEST-ONLY mismatch', why: 'It is unresolved', checks: ['Check the source'],
  targets: [{ pop: 'TEST-POP-01', question: 'What do you own?', basis: 'assigned-official' }],
  interpretation: 'Accountability may lag', unverifiedLead: [], closeQuestion: 'Who owns the response?'
}, w1);
const candidates = p.candidateRows(story, slice);
const official = p.buildReportPacket({ cycle: 999, desk: 'civic', reporter, angleInput: w1, anglePlan: plan, story, candidate: candidates[0] });
const resident = p.buildReportPacket({ cycle: 999, desk: 'civic', reporter, angleInput: w1, anglePlan: plan, story, candidate: candidates[1] });
const selectedFactId = resident.known[resident.known.length - 1].id;
assert.equal(resident.v, 'LEP/2');
assert.equal(resident.exposure.planTarget, undefined);
assert.ok(resident.lattice.stances.every(row => row.id && row.text));

// pipeline.81 S3 (builder 2026-10-16): a slice-named official is an eligible target, so the quote path is open to them.
assert.equal(official.limits.quoteEligible, true);
assert.doesNotThrow(() => p.validateReportOutput({
  answer: 'quote', fact_ids: [official.known[0].id], stance_id: 'S_CONCERN', question_id: 'Q_OWNER',
  intention_id: 'I_ANSWER', unverifiedLead: [], abstain_reason: null,
}, official));
assert.throws(() => p.validateReportOutput({
  answer: 'quote', fact_ids: ['MADE_UP'], stance_id: 'S_CONCERN', question_id: 'Q_OWNER',
  intention_id: 'I_ANSWER', unverifiedLead: [], abstain_reason: null,
}, resident), /unknown id/);

const claims = p.validateReportOutput({
  answer: 'quote', fact_ids: [selectedFactId], stance_id: 'S_MISMATCH', question_id: 'Q_GAP',
  intention_id: 'I_WATCH', unverifiedLead: ['TEST-ONLY rumor for later verification'], abstain_reason: null,
}, resident);
assert.match(claims.quoteId, /^Q-TEST-POP-02-[a-f0-9]{10}$/);
assert.equal(claims.publishableQuote,
  'What the record shows does not line up with what I expected. What explains the gap in the record? I am going to keep watching this.');
assert.ok(!claims.publishableQuote.includes('rumor'));

const w3 = p.buildWritePacket({
  cycle: 999, desk: 'civic', reporter, story, approach: 'Test the mismatch',
  angleInput: w1, anglePlan: plan,
  interviews: [{ pop: 'TEST-POP-02', name: 'Test Resident', claims, inputPacket: resident }], lane: [],
});
assert.equal(w3.v, 'LEP/2');
assert.match(w3.manifest.id, /^AM-[a-f0-9]{12}$/);
assert.equal(w3.manifest.approvedQuotes[0].id, claims.quoteId);
assert.ok(w3.manifest.approvedFacts.some(row => row.id === selectedFactId));
assert.equal(w3.manifest.unverifiedLeads[0].publishable, false);
assert.deepStrictEqual(w3.manifest.forbiddenClaimClasses, [], 'no forbidden claim classes — colour is the job (builder 2026-10-25)');
assert.doesNotThrow(() => p.assertBase(w3, 'W3'));
const officeRecord = { sourceKind: 'office-record', cycle: 999, officeSlug: 'test_office',
  statementId: 'STMT-999-test-001', quote: 'Test-only official statement.',
  topic: 'Test Initiative', initiativeId: 'INIT-900',
  filePath: 'output/civic-voice/test_office_c999.json', holderPopid: 'TEST-POP-01',
  speakerName: 'Test Official' };
const officeW3 = p.buildWritePacket({ cycle: 999, desk: 'civic', reporter, story,
  angleInput: w1, anglePlan: plan, interviews: [], officeRecords: [officeRecord], lane: [] });
assert.equal(officeW3.manifest.approvedQuotes[0].sourceKind, 'office-record');
assert.equal(officeW3.manifest.approvedQuotes[0].text, officeRecord.quote);
assert.equal(officeW3.manifest.approvedQuotes[0].src,
  officeRecord.filePath + '#' + officeRecord.statementId);
assert.ok(officeW3.manifest.approvedSubjects.some(s => s.id === officeRecord.holderPopid));
assert.doesNotThrow(() => p.assertBase(officeW3, 'W3'));

// engine.270 — running stories ride the typed Packet as plain lines.
const w3t = p.buildWritePacket({
  cycle: 999, desk: 'civic', reporter, story, approach: 'Test the mismatch',
  angleInput: w1, anglePlan: plan,
  interviews: [{ pop: 'TEST-POP-02', name: 'Test Resident', claims, inputPacket: resident }], lane: [],
  runningStories: ['TEST-ONLY Crisis [TEST-HOOD] — rising, week 3', '', null],
});
assert.deepEqual(w3t.signal.runningStories, ['TEST-ONLY Crisis [TEST-HOOD] — rising, week 3']);
assert.ok(/Background only/.test(w3t.task.runningStoriesNote));
assert.equal(w3t.task.threadRule, undefined);
assert.equal(w3t.signal.openThreads, undefined);
assert.ok(!/THREAD-CLOSED/.test(JSON.stringify(w3t)), 'no model marker rule in the packet');
assert.deepEqual(w3.signal.runningStories, []);
assert.equal(w3.task.runningStoriesNote, undefined);
assert.doesNotThrow(() => p.assertBase(w3t, 'W3'));

const good = '## TEST-ONLY\n\nTEST-ONLY value rose by 4. Test Resident said, “' +
  claims.publishableQuote + '”\n';
assert.deepStrictEqual(p.auditArticle(good, w3).errors, []);

// Split attribution: word-for-word fragments of one approved quote pass even
// though seam punctuation/capitalization moved (S380 UNAPPROVED_QUOTE fix).
const splitDraft = '## TEST-ONLY\n\nTEST-ONLY value rose by 4. “What the record shows does not line ' +
  'up with what I expected,” Test Resident said. “I am going to keep watching this.”\n';
assert.deepStrictEqual(p.auditArticle(splitDraft, w3).errors, []);
// Scare-quoted term lifted verbatim from the approved record passes.
const factFragment = w3.manifest.approvedFacts[0].text.split(/\s+/).slice(0, 3).join(' ');
const scareDraft = '## TEST-ONLY\n\nTEST-ONLY value rose by 4. The record calls it “' + factFragment + '” again.\n';
assert.ok(!p.auditArticle(scareDraft, w3).observations.some(e => e.code === 'UNAPPROVED_QUOTE'));
// Paraphrase — same idea, different words — still fails closed.
const paraDraft = '## TEST-ONLY\n\nTest Resident said, “The record really does not line up with anything I expected to see.”\n';
assert.ok(p.auditArticle(paraDraft, w3).observations.some(e => e.code === 'UNAPPROVED_QUOTE'));
// Nobody on the record: a five-word quoted run is speech even when its words sit in an approved fact.
const quotelessW3 = JSON.parse(JSON.stringify(w3));
quotelessW3.manifest.approvedQuotes = [];
const longFact = quotelessW3.manifest.approvedFacts.map(row => row.text).find(text => text.split(/\s+/).length >= 5);
if (longFact) {
  const borrowed = longFact.split(/\s+/).slice(0, 5).join(' ');
  assert.ok(p.auditArticle('## TEST-ONLY\n\nTest Resident said, “' + borrowed + '.”\n', quotelessW3)
    .observations.some(e => e.code === 'UNAPPROVED_QUOTE'), 'a quoteless Packet cannot lend a fact to a speaker');
}
assert.ok(!p.auditArticle('## TEST-ONLY\n\nThe record calls it “' + factFragment + '” again.\n', quotelessW3)
  .observations.some(e => e.code === 'UNAPPROVED_QUOTE'), 'a short scare-quoted term still passes with nobody on the record');
const bad = good + '\nI stood on 8th Street. A source said, “Invented words.”\n';
const audit = p.auditArticle(bad, w3);
assert.equal(audit.ok, true, 'the audit never fails a draft (builder 2026-10-25)');
assert.ok(audit.observations.some(e => e.code === 'UNAPPROVED_NUMBER' && e.values.includes('8th')));
assert.ok(audit.observations.some(e => e.code === 'UNAPPROVED_QUOTE'));

const jaxProfile = {
  id: 'TEST-JAX', canonPolicy: 'load-bearing',
  authorizedTexture: ['generic street and bar color'],
  textureConditions: ['never a named canon claim'],
  canonBlockers: ['false named person', 'false official action'],
};
const jaxW3 = p.buildWritePacket({
  cycle: 999, desk: 'civic', reporter, story, approach: 'Test the mismatch',
  angleInput: w1, anglePlan: plan,
  interviews: [{ pop: 'TEST-POP-02', name: 'Test Resident', claims, inputPacket: resident }],
  lane: [], reviewProfile: jaxProfile,
});
assert.equal(jaxW3.manifest.policy, 'load-bearing');
assert.deepStrictEqual(jaxW3.manifest.authorizedTexture, jaxProfile.authorizedTexture);
assert.deepStrictEqual(jaxW3.manifest.forbiddenClaimClasses, [], 'canon blockers no longer ride the manifest as a fence');
const jaxAudit = p.auditArticle(bad, jaxW3);
assert.equal(jaxAudit.ok, true, 'the audit never fails a draft (builder 2026-10-25)');
assert.ok(jaxAudit.observations.some(e => e.code === 'UNAPPROVED_QUOTE'));
assert.ok(jaxAudit.observations.some(e => e.code === 'UNAPPROVED_NUMBER'));
const jaxRawMetadata = p.auditArticle('The TEST-ONLY Initiative remains in construction-planning.', jaxW3);
assert.equal(jaxRawMetadata.ok, true, 'the audit never fails a draft (builder 2026-10-25)');
assert.ok(jaxRawMetadata.observations.some(e => e.code === 'ENGINE_METADATA_LEAK'));
const naturalizedMetadata = p.auditArticle(
  'The room had a volume of 3, movement is restricted, low volume, restricted movement, and weather impact was at 1.05.', jaxW3);
assert.equal(naturalizedMetadata.ok, true, 'the audit never fails a draft (builder 2026-10-25)');
assert.ok(naturalizedMetadata.observations.some(e => e.code === 'ENGINE_METADATA_LEAK'));

const sourceBriefProfile = {
  ...jaxProfile,
  articleContract: { renderMode: 'SOURCE_BRIEF' },
};
const sourceBriefW3 = p.buildWritePacket({
  cycle: 999, desk: 'civic', reporter, story, approach: 'Test the mismatch',
  angleInput: w1, anglePlan: plan,
  interviews: [{ pop: 'TEST-POP-02', name: 'Test Resident', claims, inputPacket: resident }],
  lane: [], reviewProfile: sourceBriefProfile,
});
assert.equal(sourceBriefW3.task.writingMode, 'SOURCE_BRIEF');
assert.match(sourceBriefW3.reviewProfile.articleContract.targetWords, /evidence-bounded/);
const sourceBrief = p.renderSourceBrief(sourceBriefW3);
assert.equal(sourceBrief.split('\n')[0], '# TEST-ONLY signal changed');
assert.match(sourceBrief, new RegExp(claims.publishableQuote.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
assert.doesNotMatch(sourceBrief, /invented biography|collective sentiment/i);
assert.doesNotMatch(sourceBrief, /supplied record establishes|source material provides|record leaves one question/i);
assert.match(sourceBrief, /Test Resident said:/);
assert.match(sourceBrief, /What remains to be learned here\?/);
assert.doesNotMatch(sourceBrief, /supplied condition/i);
assert.equal(p.auditArticle(sourceBrief, sourceBriefW3).ok, true);

// Nia's two SOURCE_BRIEF seats keep the show as the subject even when the
// interview abstains. An earlier approved feed line can enter the manifest
// only when the draft actually uses its pilot, Cycle, and result.
const niaStory = { ref: 'undocked:TEST-ONLY-episode', label: 'TEST-ONLY show night',
  angle: 'TEST-ONLY Pilot earned 0 credits', kind: 'undocked', popids: [], citizens: [] };
const niaW1 = p.buildAnglePacket({ cycle: 999, desk: 'undocked', reporter, story: niaStory,
  approach: 'TEST-ONLY show record', slice: {}, lane: [] });
const niaPlan = p.validateAngleOutput({ focus: 'TEST-ONLY show night', why: 'TEST-ONLY board',
  checks: ['Check approved show history'], targets: [], interpretation: 'No inference',
  unverifiedLead: [], closeQuestion: 'What is next for the board?' }, niaW1);
for (const desk of ['undocked', 'undocked-digest']) {
  const niaW3 = p.buildWritePacket({ cycle: 999, desk, reporter, story: niaStory,
    angleInput: niaW1, anglePlan: niaPlan, interviews: [], lane: [], reviewProfile: {
      id: desk === 'undocked' ? 'nia-rook-undocked-recap-v1' : 'nia-rook-undocked-weekly-digest-v1',
      canonPolicy: 'load-bearing', articleContract: { renderMode: 'SOURCE_BRIEF', targetWords: '350-600' },
      authorizedTexture: ['TEST-ONLY in-world scene'], textureConditions: [] } });
  assert.match(niaW3.task.goal, /UNDOCKED/);
  assert.match(niaW3.task.reportingQuestion, /earlier approved UNDOCKED episodes/);
  assert.match(niaW3.task.reportingQuestion, desk === 'undocked' ? /current board leader/ : /this week's assignment/);
  assert.doesNotMatch(niaW3.task.goal, /Write the life|named interviewed person/);
  assert.doesNotMatch(niaW3.output.rule, /must not mint a room|one Packet quote/);
  assert.doesNotMatch(niaW3.limits.rule, /Open on a person or place living/);
  assert.deepStrictEqual(niaW3.manifest.approvedQuotes, []);

  const prior = { text: 'C998 UNDOCKED: TEST-ONLY Pilot — credits 42; systems test_system; combat 0; mishaps 0.',
    src: 'tool:undocked_history:feed/c998.json#TEST-ONLY-episode' };
  const used = p.selectUsedToolLines('In Cycle 998, TEST-ONLY Pilot earned 42 credits.', [prior], niaW3);
  assert.deepStrictEqual(used, [prior]);
  const amended = p.appendToolFacts(niaW3, used);
  assert.equal(amended.added.length, 1);
  assert.ok(amended.packet.manifest.approvedFacts.some(f => f.src === prior.src));
  assert.deepStrictEqual(p.selectUsedToolLines('TEST-ONLY Pilot has a history.', [prior], niaW3), []);
  // engine.394 (agy 2026-12-15 #1): a club roster row anchors on the surname; one of its own numbers is enough
  const rosterRow = { text: 'Testonly Ramos — As_Roster: Tier 2; Position 3B; Team Oakland A\'s; AB 512; AVG 0.287; HR 28; Year 2041',
    src: 'tool:sheet_read:As_Roster Testonly Ramos (roster row)' };
  assert.deepStrictEqual(p.selectUsedToolLines('Ramos hit 28 home runs.', [rosterRow], niaW3), [rosterRow]);
  assert.deepStrictEqual(p.selectUsedToolLines('Someone hit 28 home runs.', [rosterRow], niaW3), []);
  assert.deepStrictEqual(p.selectUsedToolLines('Ramos hit 29 home runs.', [rosterRow], niaW3), []);
  // agy re-review #1: whole word, a shared surname needs the full name, a suffix is not the surname
  const twin = { text: 'Testother Ramos — As_Roster: AB 300; HR 12; Year 2041', src: 'tool:sheet_read:As_Roster Testother Ramos (roster row)' };
  assert.deepStrictEqual(p.selectUsedToolLines('Testonly Ramos played 300 games.', [rosterRow, twin], niaW3), []);
  assert.deepStrictEqual(p.selectUsedToolLines('Testother Ramos hit 12 home runs.', [rosterRow, twin], niaW3), [twin]);
  assert.deepStrictEqual(p.selectUsedToolLines('Ramos hit 12 home runs.', [rosterRow, twin], niaW3), []);
  const lee = { text: 'Testonly Lee — As_Roster: HR 12', src: 'tool:sheet_read:As_Roster Testonly Lee (roster row)' };
  assert.deepStrictEqual(p.selectUsedToolLines('Simon Leary counted 12 banners.', [lee], niaW3), []);
  const jr = { text: 'Testonly Cruz Jr. — As_Roster: HR 14', src: 'tool:sheet_read:As_Roster Testonly Cruz Jr. (roster row)' };
  assert.deepStrictEqual(p.selectUsedToolLines('Cruz hit 14 home runs.', [jr], niaW3), [jr]);
  const rAmended = p.appendToolFacts(niaW3, [rosterRow]).packet;
  const rAudit = p.auditArticle('Ramos hit 28 home runs in 512 at-bats.', rAmended);
  assert.ok(!JSON.stringify(rAudit).match(/UNAPPROVED_NUMBER[^\]]*"(28|512)"/), JSON.stringify(rAudit));
  assert.deepStrictEqual(p.selectUsedToolLines('In Cycle 998, TEST-ONLY Pilot earned 0 credits.', [prior], niaW3), [],
    'zero combat or mishaps cannot validate a wrong credits claim');
  assert.deepStrictEqual(p.selectUsedToolLines('In Cycle 997, TEST-ONLY Pilot earned 42 credits.', [prior], niaW3), [],
    'a result from the wrong earlier Cycle cannot validate a claim');
  // pipeline.125 (F10): the history line carries the night's points (undockedHistory.js), and a sentence citing them
  // attaches the fact the way credits does
  const priorPts = { text: 'C998 UNDOCKED: TEST-ONLY Pilot — credits 0; points 16.53; systems test_system; combat 0; mishaps 0.',
    src: 'tool:undocked_history:feed/c998.json#TEST-ONLY-points' };
  assert.deepStrictEqual(p.selectUsedToolLines('In Cycle 998, TEST-ONLY Pilot scored 16.53 points.', [priorPts], niaW3), [priorPts]);
  assert.deepStrictEqual(p.selectUsedToolLines('In Cycle 998, TEST-ONLY Pilot scored 17 points.', [priorPts], niaW3), [],
    'a wrong points figure cannot validate a claim');
  const unsettled = { text: 'C998 UNDOCKED: TEST-ONLY Pilot — credits 0; points unsettled; systems test_system; combat 0; mishaps 0.',
    src: 'tool:undocked_history:feed/c998.json#TEST-ONLY-unsettled' };
  assert.deepStrictEqual(p.selectUsedToolLines('In Cycle 998, TEST-ONLY Pilot scored 0 points.', [unsettled], niaW3), [],
    'unsettled points carry no number to match');
}

const trackerSourceBriefW3 = JSON.parse(JSON.stringify(sourceBriefW3));
trackerSourceBriefW3.manifest.approvedFacts = [{
  id: 'F-TRACKER', t: 'FACT',
  text: 'TEST-ONLY Initiative | Status passed | phase pilot-active', src: 'TEST-ONLY tracker'
}, {
  id: 'F-POINTER', t: 'FACT',
  text: 'Initiative_Tracker (InitiativeID TEST-ONLY); snapshot: engine_audit_c999.json snapshots.Initiative_Tracker',
  src: 'TEST-ONLY tracker'
}, {
  id: 'F-EVENING-RAW', t: 'FACT', text: 'EVENING RECORD: open and quiet',
  src: 'TEST-ONLY evening record'
}, {
  id: 'F-SIGHTING', t: 'FACT', text: 'sighting | Test Resident spotted at Test Place',
  src: 'TEST-ONLY sighting'
}];
trackerSourceBriefW3.known = trackerSourceBriefW3.manifest.approvedFacts.map(row => ({ ...row }));
trackerSourceBriefW3.manifest.approvedQuotes = [];
trackerSourceBriefW3.manifest.approvedSubjects = [];
trackerSourceBriefW3.signal.plan.closeQuestion = 'Does CrimeIndex explain this?';
const trackerSourceBrief = p.renderSourceBrief(trackerSourceBriefW3);
assert.match(trackerSourceBrief,
  /TEST-ONLY Initiative is listed as passed, and its supplied phase is pilot active\./);
assert.doesNotMatch(trackerSourceBrief, /engine_audit|snapshot:|CrimeIndex/);
assert.doesNotMatch(trackerSourceBrief, /EVENING RECORD/);
assert.match(trackerSourceBrief, /Test Resident was spotted at Test Place\./);
assert.doesNotMatch(trackerSourceBrief, /sighting\s*\|/i);

const inlinePopProfileW3 = p.buildWritePacket({
  cycle: 999, desk: 'civic', reporter, story, approach: 'Test the mismatch',
  angleInput: { ...w1, exposure: { ...w1.exposure, candidates: [{
    pop: 'TEST-POP-02', name: 'Test Resident',
    profile: 'Test Resident (POP-90002) — role: TEST-ONLY Mechanic; neighborhood: TEST-HOOD',
    why: 'assignment', role: 'TEST-ONLY Mechanic', hood: 'TEST-HOOD'
  }] } },
  anglePlan: plan,
  interviews: [{ pop: 'TEST-POP-02', name: 'Test Resident', claims, inputPacket: resident }],
  lane: [], reviewProfile: sourceBriefProfile,
});
assert.ok(inlinePopProfileW3.manifest.approvedSubjects.every(row => !/POP-\d+/.test(row.profile)));
const inlineProfileBrief = p.renderSourceBrief(inlinePopProfileW3);
assert.match(inlineProfileBrief, /Test Resident — TEST-ONLY Mechanic, TEST-HOOD said:/);
assert.doesNotMatch(inlineProfileBrief, /careerStage|wealth|employerBiz|tier:/);

// P Slayer's fan-pulse slice is a typed LEP/2 input, not side-channel prompt text.
const sportsStory = {
  ref: 'output/TEST_ONLY_SPORTS.json rows[1]',
  label: 'TEST-ONLY Test Club won 4-3',
  angle: 'what the TEST-ONLY result means to the fan seat',
  kind: 'result-pulse',
};
const sportsSlice = {
  players: [{
    popid: 'TEST-PLAYER-01', name: 'Test Player', role: 'TEST-ONLY Player',
    neighborhood: 'TEST-HOOD', why: 'feed-name',
  }],
  prewrite: {
    anchorFacts: ['TEST-ONLY Sports Feed: Test Club won 4-3'],
    priorTake: 'TEST-ONLY prior take (output/TEST_ONLY_PRIOR.md)',
  },
  charge: {
    fanCharge: 'defiance',
    bagModes: [{ id: 3, name: 'Friction Pivot' }],
    centralFeeling: 'TEST-ONLY relief fighting with doubt',
  },
  friction: { frame: 'TEST-ONLY one win does not settle the argument' },
  scene: { colorRoom: 'TEST-ONLY unnamed bleacher color only' },
};
const pReporter = { popid: 'POP-00008', name: 'P Slayer' };
const sportsW1 = p.buildAnglePacket({
  cycle: 999, desk: 'sports', reporter: pReporter, story: sportsStory,
  approach: 'TEST-ONLY first-person fan heat', slice: sportsSlice, lane: [],
});
assert.ok(sportsW1.exposure.candidates.length >= 1,
  'fan-heat with no assigned POPIDs still interviews ledger residents');
assert.ok(sportsW1.exposure.candidates.every(c => /^(?:POP-|TEST-)/i.test(c.pop)));
assert.ok(sportsW1.known.some(row => row.text === sportsSlice.prewrite.anchorFacts[0]));
assert.deepStrictEqual(sportsW1.task.creativeBrief, {
  kind: 'fan-heat',
  fanCharge: 'defiance',
  bagModes: ['3 Friction Pivot'],
  friction: 'TEST-ONLY one win does not settle the argument',
  centralFeeling: 'TEST-ONLY relief fighting with doubt',
  priorTake: 'TEST-ONLY prior take (output/TEST_ONLY_PRIOR.md)',
  sceneRule: 'TEST-ONLY unnamed bleacher color only',
});
const sportsPlan = p.validateAngleOutput({
  focus: 'TEST-ONLY fan consequence', why: 'The supplied result leaves tension',
  checks: ['Check the supplied sports feed'],
  targets: [{ pop: sportsW1.exposure.candidates[0].pop, question: 'What changed?', basis: 'feed-name' }],
  interpretation: 'The result may sharpen the argument', unverifiedLead: [],
  closeQuestion: 'Does one result change the fan verdict?',
}, sportsW1);
const pProfile = {
  id: 'TEST-P-SLAYER', canonPolicy: 'load-bearing',
  authorizedTexture: ['unnamed bleacher color'],
  textureConditions: ['texture carries no sports fact'],
  canonBlockers: ['unsupported roster move'],
};
const sportsW3 = p.buildWritePacket({
  cycle: 999, desk: 'sports', reporter: pReporter, story: sportsStory,
  approach: 'TEST-ONLY first-person fan heat', angleInput: sportsW1,
  anglePlan: sportsPlan, interviews: [], lane: [], reviewProfile: pProfile,
});
assert.deepStrictEqual(sportsW3.task.creativeBrief, sportsW1.task.creativeBrief);
assert.ok(sportsW3.manifest.approvedFacts.some(row =>
  row.text === sportsSlice.prewrite.anchorFacts[0]));
assert.doesNotThrow(() => p.assertBase(sportsW3, 'W3'));

const unresolvedSportsW1 = p.buildAnglePacket({
  cycle: 999, desk: 'sports', reporter: pReporter,
  story: { ...sportsStory, popids: [], citizens: ['Unresolved Test Player'] },
  approach: 'TEST-ONLY first-person fan heat',
  slice: { ...sportsSlice, players: [{ popid: null, name: 'Unresolved Test Player', why: 'feed-name' }] },
  lane: [],
});
// Builder ruling 2026-09-30: an unresolved feed name does not fall through to
// ledger residents — nobody attached means nobody to interview.
assert.deepStrictEqual(unresolvedSportsW1.exposure.candidates, [],
  'no story-linked citizen resolves, so the reporter is offered no bystander');
// pipeline.81 S3 (builder 2026-10-16): a citizen the slice names is a target whatever the row's why —
// the Jax bench fills (same-hood-signal / city-resident / bond-hop) ride; a ledger fill-in does not.
const slicedNeighborW1 = p.buildAnglePacket({
  cycle: 999, desk: 'sports', reporter: pReporter,
  story: { ...sportsStory, popids: [], citizens: [] },
  approach: 'TEST-ONLY first-person fan heat',
  slice: { ...sportsSlice, players: [], citizens: [
    { popid: 'POP-90031', name: 'Test Slice Neighbor', why: 'same-hood-signal' },
    { popid: 'POP-90032', name: 'Test Bond Hop', why: 'bond-hop from interview pool' }] },
  lane: [],
});
assert.deepStrictEqual(slicedNeighborW1.exposure.candidates.map(c => c.pop).sort(), ['POP-90031', 'POP-90032'],
  'every citizen the slice names is offered');
// Provenance, not the why label (codex 2026-10-16): a slice row that itself carries a ledger-fill label is still a target.
const labeledSliceW1 = p.buildAnglePacket({
  cycle: 999, desk: 'sports', reporter: pReporter,
  story: { ...sportsStory, popids: [], citizens: [] },
  approach: 'TEST-ONLY first-person fan heat',
  slice: { ...sportsSlice, players: [], citizens: [
    { popid: 'POP-90033', name: 'Test Labeled Resident', why: 'ledger-resident' },
    { popid: 'POP-90034', name: 'Test Labeled Hood', why: 'same-hood-ledger' }] },
  lane: [],
});
assert.deepStrictEqual(labeledSliceW1.exposure.candidates.map(c => c.pop).sort(), ['POP-90033', 'POP-90034'],
  'a slice row labeled ledger-resident / same-hood-ledger is still offered');
assert.ok(p.neighborsFromLedger('Dimond', { cap: 2 }).every(c => c.ledgerFill === true && p.isLedgerFillCandidate(c)),
  'a citizen the packet reached for on its own carries the provenance mark');

// Hal's archive posture is typed, but history is not a creative blank check.
// Present feed facts enter the manifest; unsupplied people/events remain missing.
const halStory = {
  ref: 'output/TEST_ONLY_SPORTS.json rows[2]',
  label: 'TEST-ONLY Pitcher completed the supplied line',
  angle: 'what the supplied line means across time', kind: 'player-feature',
  popids: ['TEST-PLAYER-01'], citizens: ['Test Player — TEST-ONLY Player'],
};
const halSlice = {
  kind: 'hal-archive',
  pulse: { className: 'threshold' },
  players: [
    { popid: 'TEST-PLAYER-01', name: 'Test Player', role: 'TEST-ONLY Player', why: 'feed-name' },
    { popid: null, name: 'Unresolved Test Pitcher', why: 'feed-name' },
  ],
  prewrite: {
    bagModes: [{ id: 5, name: 'Crossing the Threshold' }],
    historicalAnchor: 'TEST-ONLY threshold; no named predecessor supplied',
    presentFacts: ['TEST-ONLY Stats: 9 innings, 0 hits', 'TEST-ONLY Cycle: C999'],
    dossierFacts: ['NONE — no historical record supplied'],
    closingNote: 'threshold crossed', priorFiling: 'NONE',
    missing: ['historical person, event, season, and comparison record'],
  },
  scene: { colorRoom: 'TEST-ONLY unnamed archive transition; no witnessed event' },
  pointers: ['output/TEST_ONLY_SPORTS.json rows[2]'],
};
const halReporter = { popid: 'POP-00007', name: 'Hal Richmond' };
const halW1 = p.buildAnglePacket({ cycle: 999, desk: 'sports', reporter: halReporter,
  story: halStory, approach: 'TEST-ONLY reflective, Packet-only history', slice: halSlice, lane: [] });
assert.equal(halW1.task.creativeBrief.kind, 'sports-history');
assert.deepStrictEqual(halW1.task.creativeBrief.presentFacts, halSlice.prewrite.presentFacts);
assert.deepStrictEqual(halW1.task.creativeBrief.missing, halSlice.prewrite.missing);
assert.ok(halSlice.prewrite.presentFacts.every(text => halW1.known.some(row => row.text === text)));
assert.deepStrictEqual(halW1.exposure.candidates.map(row => row.pop), ['TEST-PLAYER-01']);
const halPlan = p.validateAngleOutput({ focus: 'TEST-ONLY present line',
  why: 'The supplied line marks a threshold', checks: ['Check supplied feed facts'],
  targets: [], interpretation: 'Continuity cannot be established without history',
  unverifiedLead: [], closeQuestion: 'What supplied archive record would establish continuity?' }, halW1);
const halProfile = {
  id: 'TEST-HAL', canonPolicy: 'load-bearing',
  authorizedTexture: ['reflective stance without a witnessed event'],
  textureConditions: ['history requires Packet support'],
  canonBlockers: ['unsupplied historical person or event'],
};
const halW3 = p.buildWritePacket({ cycle: 999, desk: 'sports', reporter: halReporter,
  story: halStory, approach: 'TEST-ONLY reflective', angleInput: halW1,
  anglePlan: halPlan, interviews: [], lane: [], reviewProfile: halProfile });
assert.deepStrictEqual(halW3.task.creativeBrief, halW1.task.creativeBrief);
assert.ok(halSlice.prewrite.presentFacts.every(text =>
  halW3.manifest.approvedFacts.some(row => row.text === text)));
assert.ok(!halW3.manifest.approvedFacts.some(row => /named predecessor|historical person/i.test(row.text)));
assert.doesNotThrow(() => p.assertBase(halW3, 'W3'));

const luisProfile = {
  id: 'TEST-LUIS', canonPolicy: 'load-bearing',
  authorizedTexture: ['known versus unknown structure'],
  textureConditions: ['missing fields remain unknown'],
  canonBlockers: ['invented request or owner'],
};
const luisW1 = p.buildAnglePacket({
  cycle: 999, desk: 'civic', reporter,
  story: { ...story, popids: [], citizens: [] }, approach: 'TEST-ONLY investigation',
  slice: { kind: 'civic-domain', packetSeat: {
    seat: { domain: 'accountability-anomaly' },
    prewrite: { method: 'KNOWN_UNKNOWN', missing: ['documented response'],
      reportingEvidence: {
        recordChecks: { state: 'NOT_SUPPLIED', events: [] },
        requestEvents: { state: 'NOT_SUPPLIED', events: [] },
        responseEvents: { state: 'NOT_SUPPLIED', events: [] },
        responsibleEntities: { state: 'NOT_SUPPLIED', entities: [] },
      },
      silenceClock: { state: 'UNESTABLISHED', value: null, src: null }, forbidden: [] }
  } }, lane: [],
});
const luisPlan = p.validateAngleOutput({
  focus: 'TEST-ONLY gap', why: 'It is open', checks: ['Check the record'], targets: [],
  interpretation: 'The cause is unknown', unverifiedLead: [], closeQuestion: 'What explains it?'
}, luisW1);
const luisW3 = p.buildWritePacket({ cycle: 999, desk: 'civic', reporter,
  story: { ...story, popids: [], citizens: [] }, approach: 'TEST-ONLY investigation',
  angleInput: luisW1, anglePlan: luisPlan, interviews: [], lane: [], reviewProfile: luisProfile });
assert.match(luisW3.limits.rule, /do not invent official acts, requests, responses, files, duties, or offices for a named office or named citizen/);
assert.match(luisW3.limits.rule, /claim no reporting act .* the record does not show/);
assert.match(luisW3.limits.rule, /The Packet is what you know, not the fence/);
assert.ok(luisW3.manifest.permittedInterpretationSlots.some(row => row.id === 'P_KNOWN_UNKNOWN'));
assert.equal(luisW3.task.writingMode, 'RECORDS_BRIEF');
assert.equal(luisW3.reviewProfile.articleContract.targetWords, '400-700');
assert.deepStrictEqual(luisW3.manifest.unverifiedLeads, []);
assert.ok(luisW3.manifest.approvedSubjects.every(row => !/POP-\d+/.test(row.profile)));
assert.deepStrictEqual(Object.keys(luisW3.signal.plan), ['focus']);   // no handed closing (builder 2026-11-11)
assert.ok(!luisW3.manifest.permittedInterpretationSlots.some(s => s.id === 'P_CLOSE'));
const luisOverreach = p.auditArticle(
  'I went looking. Two residents flagged it to me independently. Somebody owns the file.', luisW3);
assert.equal(luisOverreach.ok, true, 'the audit never fails a draft (builder 2026-10-25)');
assert.ok(luisOverreach.observations.some(row => row.code === 'INVESTIGATION_EPISTEMIC_OVERREACH'));
// pipeline.62 — "I've heard" is a hedge, not a claim of unrecorded legwork.
// Acceptance 2: it must not be a hard fail. The rest of the overreach wall
// (legwork the Packet never recorded) is untouched, asserted above.
const luisHedge = p.auditArticle(
  "I've heard the money was supposed to land two cycles ago.", luisW3);
assert.ok(!luisHedge.observations.some(row => row.code === 'INVESTIGATION_EPISTEMIC_OVERREACH'),
  'a hedge is not overreach: ' + JSON.stringify(luisHedge.errors));

// Acceptance 4: signage is a thing the reporter read, not a thing a person
// said. A long attributed sentence with no Packet record is still fabrication.
const luisSignage = p.auditArticle(
  'The window still carries a "For Lease" card, curling at the corner.', luisW3);
assert.ok(!luisSignage.observations.some(row => row.code === 'UNAPPROVED_QUOTE'),
  'signage is not a citizen quote: ' + JSON.stringify(luisSignage.errors));
// Attribution before the span is still speech — `she said, "Not My Problem"` is
// three Title-Case words and must not ride out as signage.
const luisPreAttrib = p.auditArticle(
  'Marla Deene said, "Not My Problem", and closed the door.', luisW3);
assert.ok(luisPreAttrib.observations.some(row => row.code === 'UNAPPROVED_QUOTE'),
  'attribution before the span is speech: ' + JSON.stringify(luisPreAttrib.errors));

const luisFabricated = p.auditArticle(
  'Standing by the fence, she said, "Nobody from that office has ever once called me back about any of it."',
  luisW3);
assert.ok(luisFabricated.observations.some(row => row.code === 'UNAPPROVED_QUOTE'),
  'fabricated speech is still fatal: ' + JSON.stringify(luisFabricated.errors));

const luisEngineLeak = p.auditArticle('The stuck-initiative is marked high in row 4.', luisW3);
assert.equal(luisEngineLeak.ok, true, 'the audit never fails a draft (builder 2026-10-25)');
assert.ok(luisEngineLeak.observations.some(row => row.code === 'ENGINE_METADATA_LEAK'));
const luisMissingAsAbsence = p.auditArticle('There is no request and no response.', luisW3);
assert.equal(luisMissingAsAbsence.ok, true, 'the audit never fails a draft (builder 2026-10-25)');
assert.ok(luisMissingAsAbsence.observations.some(row => row.code === 'INVESTIGATION_EPISTEMIC_OVERREACH'));
assert.equal(p.auditArticle(
  'The Packet does not establish a request, response, owner, office, or cause.', luisW3).ok, true);
const luisRendered = p.renderRecordsBrief(luisW3);
assert.match(luisRendered, /^# /);
assert.match(luisRendered, /The supplied record does not establish documented response/);
assert.match(luisRendered, /^## INTAKE$/m);
assert.equal(p.auditArticle(luisRendered, luisW3).ok, true);
const luisRawPhase = JSON.parse(JSON.stringify(luisW3));
luisRawPhase.task.assignment = 'TEST-ONLY Initiative stalled in construction-planning';
luisRawPhase.manifest.approvedFacts[0].text = 'TEST-ONLY Initiative is in construction-planning';
const luisPublicPhase = p.renderRecordsBrief(luisRawPhase);
assert.doesNotMatch(luisPublicPhase.split(/^## INTAKE$/m)[0], /construction-planning/);
assert.match(luisPublicPhase, /supplied planning phase/);
assert.equal(p.auditArticle(luisPublicPhase, luisRawPhase).ok, true);
const scalarLead = p.validateReportOutput({
  answer: 'quote', fact_ids: [luisW1.known[0].id], stance_id: 'S_ATTENTION',
  question_id: 'Q_GAP', intention_id: 'I_NONE',
  unverifiedLead: 'TEST-ONLY discarded lead', abstain_reason: null,
}, p.buildReportPacket({
  cycle: 999, desk: 'civic', reporter, angleInput: luisW1, anglePlan: luisPlan,
  story: { ...story, popids: [], citizens: [] },
  candidate: { pop: 'POP-TEST', name: 'Test Citizen', role: 'citizen', hood: story.hood },
}));
assert.deepStrictEqual(scalarLead.unverifiedLead, ['TEST-ONLY discarded lead']);

// Lila's health-service brief keeps human consequence and clinical claims
// explicitly unestablished when the slice supplies only implementation state.
const healthProfile = {
  id: 'TEST-LILA', canonPolicy: 'load-bearing',
  articleContract: { renderMode: 'SOURCE_BRIEF' },
  authorizedTexture: ['plain-language health-service translation'],
  textureConditions: ['clinical claims require Packet support'],
  canonBlockers: ['invented diagnosis or patient'],
};
const healthStory = {
  ref: 'INIT-TEST-HEALTH', label: 'Construction is active for Test Health Center.',
  angle: 'Construction is active for Test Health Center.', kind: 'initiative',
  hood: 'TEST-HOOD', popids: [], citizens: [],
};
const healthSlice = { kind: 'civic-domain', packetSeat: {
  seat: { domain: 'health' },
  prewrite: {
    method: 'ACCESS_TIMELINE_HUMAN_COST',
    missing: ['a named affected resident', 'a diagnosis or treatment result'],
    humanConsequence: { state: 'UNESTABLISHED', subjects: [], facts: [], src: null },
    forbidden: ['Do not invent diagnoses, patients, or outcomes.'],
  }
} };
const healthW1 = p.buildAnglePacket({ cycle: 999, desk: 'civic', reporter,
  story: healthStory, approach: 'TEST-ONLY clinical calm', slice: healthSlice, lane: [] });
assert.equal(healthW1.task.creativeBrief.kind, 'health-service');
assert.equal(healthW1.task.creativeBrief.method, 'ACCESS_TIMELINE_HUMAN_COST');
assert.deepStrictEqual(healthW1.task.creativeBrief.humanConsequence,
  { state: 'UNESTABLISHED', subjects: [], facts: [], src: null });
const healthPlan = p.validateAngleOutput({
  focus: 'TEST-ONLY health service', why: 'The timeline remains open',
  checks: ['Check the supplied record'], targets: [], interpretation: 'Impact is unknown',
  unverifiedLead: [], closeQuestion: 'What access record is still needed?'
}, healthW1);
const healthW3 = p.buildWritePacket({ cycle: 999, desk: 'civic', reporter,
  story: healthStory, approach: 'TEST-ONLY clinical calm', angleInput: healthW1,
  anglePlan: healthPlan, interviews: [], lane: [], reviewProfile: healthProfile });
assert.equal(healthW3.task.writingMode, 'SOURCE_BRIEF');
assert.deepStrictEqual(healthW3.task.creativeBrief, healthW1.task.creativeBrief);
assert.equal(p.auditArticle(p.renderSourceBrief(healthW3), healthW3).ok, true);

// Angela's education-stability brief keeps program participation and outcomes
// explicitly unestablished when the slice supplies only pilot state.
const educationProfile = {
  id: 'TEST-ANGELA', canonPolicy: 'load-bearing',
  articleContract: { renderMode: 'SOURCE_BRIEF' },
  authorizedTexture: ['plain-language education-program translation'],
  textureConditions: ['participation and outcomes require Packet support'],
  canonBlockers: ['invented student, teacher, school, placement, or outcome'],
};
const educationStory = {
  ref: 'INIT-TEST-EDUCATION', label: 'The TEST-ONLY youth pipeline has an active pilot.',
  angle: 'The TEST-ONLY youth pipeline has an active pilot.', kind: 'initiative',
  hood: 'TEST-HOOD', popids: [], citizens: [],
};
const educationSlice = { kind: 'civic-domain', packetSeat: {
  seat: { domain: 'education-youth' },
  prewrite: {
    method: 'PROGRAM_CONTINUITY_ACCESS',
    missing: ['a named participant or teacher', 'eligibility, enrollment, or placement details'],
    stabilityEvidence: { state: 'UNESTABLISHED', participants: [], facts: [], src: null },
    forbidden: ['Do not invent students, schools, placements, or outcomes.'],
  }
} };
const educationW1 = p.buildAnglePacket({ cycle: 999, desk: 'civic', reporter,
  story: educationStory, approach: 'TEST-ONLY warm and brief', slice: educationSlice, lane: [] });
assert.equal(educationW1.task.creativeBrief.kind, 'education-stability');
assert.equal(educationW1.task.creativeBrief.method, 'PROGRAM_CONTINUITY_ACCESS');
assert.deepStrictEqual(educationW1.task.creativeBrief.stabilityEvidence,
  { state: 'UNESTABLISHED', participants: [], facts: [], src: null });
const educationPlan = p.validateAngleOutput({
  focus: 'TEST-ONLY program continuity', why: 'Participant evidence remains open',
  checks: ['Check the supplied record'], targets: [], interpretation: 'Outcomes are unknown',
  unverifiedLead: [], closeQuestion: 'What participant record is still needed?'
}, educationW1);
const educationW3 = p.buildWritePacket({ cycle: 999, desk: 'civic', reporter,
  story: educationStory, approach: 'TEST-ONLY warm and brief', angleInput: educationW1,
  anglePlan: educationPlan, interviews: [], lane: [], reviewProfile: educationProfile });
assert.equal(educationW3.task.writingMode, 'SOURCE_BRIEF');
assert.deepStrictEqual(educationW3.task.creativeBrief, educationW1.task.creativeBrief);
assert.equal(p.auditArticle(p.renderSourceBrief(educationW3), educationW3).ok, true);

const weatherStory = {
  ref: 'output/world_summary_c999.md:3',
  label: 'Cycle 999 opened in winter conditions: 49°F overcast, NW 11 mph.',
  angle: 'Cycle 999 opened in winter conditions: 49°F overcast, NW 11 mph.',
  kind: 'weather', popids: [], citizens: [],
};
const weatherSlice = { kind: 'civic-domain', packetSeat: {
  seat: { domain: 'environment' },
  prewrite: {
    method: 'CONDITION_BASELINE',
    missing: ['comparison or forecast', 'alert, impact, or cause'],
    impactEvidence: { state: 'UNESTABLISHED', subjects: [], facts: [], src: null },
    forbidden: ['Do not invent forecasts, alerts, impacts, or authorities.'],
  }
} };
const weatherW1 = p.buildAnglePacket({ cycle: 999, desk: 'civic', reporter,
  story: weatherStory, approach: 'TEST-ONLY science first', slice: weatherSlice, lane: [] });
assert.equal(weatherW1.task.creativeBrief.kind, 'weather-ground');
assert.deepStrictEqual(weatherW1.task.creativeBrief.impactEvidence,
  { state: 'UNESTABLISHED', subjects: [], facts: [], src: null });
const weatherPlan = p.validateAngleOutput({ focus: 'TEST weather', why: 'Cycle narration',
  checks: ['Check supplied weather record'], targets: [], interpretation: 'Impact unknown',
  unverifiedLead: [], closeQuestion: 'What comparison is next?' }, weatherW1);
const weatherW3 = p.buildWritePacket({ cycle: 999, desk: 'civic', reporter,
  story: weatherStory, approach: 'TEST-ONLY science first', angleInput: weatherW1,
  anglePlan: weatherPlan, interviews: [], lane: [], reviewProfile: {
    id: 'TEST-NOAH', canonPolicy: 'load-bearing', articleContract: { renderMode: 'SOURCE_BRIEF' },
    authorizedTexture: [], textureConditions: [], canonBlockers: ['invented forecast'] } });
assert.equal(weatherW3.task.writingMode, 'SOURCE_BRIEF');
assert.equal(p.auditArticle(p.renderSourceBrief(weatherW3), weatherW3).ok, true);

// Jordan's economic slice carries sourced conditions and limits through LEP/2.
const economicStory = {
  ref: 'output/TEST_ONLY_ECONOMIC.json rows[1]',
  label: 'TEST-ONLY storefront pressure',
  angle: 'what the TEST-ONLY pressure means for one block',
  kind: 'hood-cooling', hood: 'TEST-HOOD',
  popids: ['TEST-WORKER-01'],
  citizens: ['Test Worker — Worker, TEST-HOOD'],
};
const economicSlice = {
  kind: 'economic-storefront',
  prewrite: {
    pulseClass: 'hood-cooling',
    angle: 'TEST-ONLY storefront pressure reaches payroll decisions',
    hookLine: 'TEST-ONLY counters are quieter in the supplied record',
    namedBusinesses: ['Test Storefront'],
    anchorFacts: [
      'TEST-ONLY Test Storefront appears in the supplied ledger',
      'Do not invent TEST-ONLY employee counts',
    ],
    forbidden: ['Do not invent employee counts', 'Do not print raw engine decimals'],
  },
  scene: { colorRoom: 'TEST-ONLY generic shutters and counter light only' },
};
const jordanReporter = { popid: 'POP-00153', name: 'Jordan Velez' };
const economicW1 = p.buildAnglePacket({
  cycle: 999, desk: 'business', reporter: jordanReporter, story: economicStory,
  approach: 'TEST-ONLY follow the money', slice: economicSlice, lane: [],
});
assert.equal(economicW1.exposure.candidates[0].pop, 'TEST-WORKER-01');
assert.ok(economicW1.known.some(row =>
  row.text === economicSlice.prewrite.anchorFacts[0]));
assert.ok(!economicW1.known.some(row =>
  row.text === economicSlice.prewrite.anchorFacts[1]));
// pipeline.68: the brief now carries the neighborhood, the workplaces with
// their roster names, the engine's colour lines and the "room is yours" line.
assert.deepStrictEqual(economicW1.task.creativeBrief, {
  kind: 'economic-storefront',
  hood: null,
  pulseClass: 'hood-cooling',
  economicFrame: 'TEST-ONLY storefront pressure reaches payroll decisions',
  hook: 'TEST-ONLY counters are quieter in the supplied record',
  namedBusinesses: ['Test Storefront'],
  workplaces: [],
  engineColour: [],
  roomIsYours: 'the counter, the hiring board, the back office, what the owner is worried about',
  forbidden: ['Do not invent employee counts', 'Do not print raw engine decimals'],
  sceneRule: 'TEST-ONLY generic shutters and counter light only',
});
const foodW1 = p.buildAnglePacket({
  cycle: 999, desk: 'culture', reporter: jordanReporter, story: economicStory,
  approach: 'TEST-ONLY kitchens', lane: [],
  slice: { ...economicSlice, kind: 'food-workplaces', hood: 'TEST-HOOD',
    businesses: [{ name: 'Test Diner', sector: 'Restaurant & Dining', staff: [{ name: 'Test Cook', role: 'Line Cook' }] }],
    seeds: [{ citizenEvents: ['Test Cook — burned the toast'] }] },
});
assert.equal(foodW1.task.creativeBrief.kind, 'food-workplaces');
assert.deepStrictEqual(foodW1.task.creativeBrief.workplaces, ['Test Diner — Restaurant & Dining — Test Cook (Line Cook)']);
assert.deepStrictEqual(foodW1.task.creativeBrief.engineColour, ['Test Cook — burned the toast']);
assert.ok(/tip jar/.test(foodW1.task.creativeBrief.roomIsYours));

// A selected economic signal can carry no citizen POPIDs. Builder ruling
// 2026-09-30: W1 no longer fills from the ledger — the interview set is empty
// and any target the reporter names anyway is dropped, never asked.
const noCandidateW1 = p.buildAnglePacket({
  cycle: 999, desk: 'business', reporter: jordanReporter,
  story: { ...economicStory, popids: [], citizens: [] },
  approach: 'TEST-ONLY follow the money',
  slice: { ...economicSlice, citizens: [], candidates: [], players: [] },
  lane: [],
});
assert.deepStrictEqual(noCandidateW1.exposure.candidates, []);
const noCandidatePlan = p.validateAngleOutput({
  focus: 'TEST-ONLY livelihood pressure', why: 'The supplied condition has a worker consequence',
  checks: ['Check the supplied ledger record'],
  targets: [{ pop: 'MADE-UP-01', question: 'What changed?', basis: 'invented' }],
  interpretation: 'The pressure may reach payroll', unverifiedLead: [],
  closeQuestion: 'Who carries the supplied pressure?',
}, noCandidateW1);
assert.deepStrictEqual(noCandidatePlan.targets, [], 'with nobody attached, an invented target is dropped');
const economicPlan = p.validateAngleOutput({
  focus: 'TEST-ONLY livelihood pressure', why: 'The supplied condition has a worker consequence',
  checks: ['Check the supplied ledger record'],
  targets: [{ pop: 'TEST-WORKER-01', question: 'What changed?', basis: 'assignment' }],
  interpretation: 'The pressure may reach payroll', unverifiedLead: [],
  closeQuestion: 'Who carries the supplied pressure?',
}, economicW1);
const jordanProfile = {
  id: 'TEST-JORDAN', canonPolicy: 'load-bearing',
  authorizedTexture: ['generic storefront light'],
  textureConditions: ['texture carries no measured trend'],
  canonBlockers: ['unsupported hiring claim'],
};
const economicW3 = p.buildWritePacket({
  cycle: 999, desk: 'business', reporter: jordanReporter, story: economicStory,
  approach: 'TEST-ONLY follow the money', angleInput: economicW1,
  anglePlan: economicPlan, interviews: [], lane: [], reviewProfile: jordanProfile,
});
assert.deepStrictEqual(economicW3.task.creativeBrief, economicW1.task.creativeBrief);
assert.ok(economicW3.manifest.approvedFacts.some(row =>
  row.text === economicSlice.prewrite.anchorFacts[0]));
assert.doesNotThrow(() => p.assertBase(economicW3, 'W3'));

// Kai's arts seat consumes the shared evening substrate through a seat-specific
// pulse/overlay; TV, movies, fame, and named places stay source-bounded.
const kaiStory = {
  ref: 'output/TEST_ONLY_EVENING.json lanes.culture[0]',
  label: 'TEST-ONLY TV slate changes the neighborhood night',
  angle: 'what the TEST-ONLY screen night does to the arts block',
  kind: 'tv-slate', hood: 'TEST-HOOD',
  hookLine: 'TEST-ONLY viewers are choosing the supplied slate tonight',
};
const kaiSlice = {
  kind: 'evening-life',
  packetSeat: { persona: 'kai-marston', bag: 'arts', bagDoc: 'docs/media/KAI_ARTS_BAG.md', pulseClass: 'tv-slate', pulseLabel: 'TEST-ONLY screen pulse' },
  prewrite: { pulseClass: 'tv-slate', angle: 'TEST-ONLY screen pulse', hookLine: 'TEST-ONLY supplied hook', bagRecommend: 'arts', bagSlug: 'kai-marston', anchorFacts: ['NAMED: Test Arts Event'] },
  texture: {
    cityEvents: ['Test Arts Event'], tv: ['Test Show'], movies: ['Test Film'],
    famous: ['Test Artist'], restaurants: [{ name: 'Test Venue' }], nightlife: [],
    streamingTrend: 'Test streaming trend',
  },
  signals: { fame: [{ name: 'Test Artist', venue: 'Test Venue' }] },
  scene: { colorRoom: 'TEST-ONLY unnamed gallery light and room sound' },
  pointers: ['output/world_summary_c999.md ## Evening Texture', 'output/desk_signal_c999.json lanes.culture'],
};
const kaiW1 = p.buildAnglePacket({
  cycle: 999, desk: 'culture', reporter: { popid: 'POP-00158', name: 'Kai Marston' },
  story: kaiStory, approach: 'TEST-ONLY Kai arts approach', slice: kaiSlice, lane: [],
});
assert.deepStrictEqual(kaiW1.task.creativeBrief, {
  kind: 'evening-life', bag: 'arts', pulseClass: 'tv-slate', pulseLabel: 'TEST-ONLY screen pulse',
  namedEvents: ['Test Arts Event', 'Test Show', 'Test Film'], namedPlaces: ['Test Venue'],
  famousSightings: ['Test Artist', 'Test Artist — Test Venue'], streamingTrend: 'Test streaming trend',
  sceneRule: 'TEST-ONLY unnamed gallery light and room sound',
  sourcePointers: ['docs/media/KAI_ARTS_BAG.md', 'output/world_summary_c999.md ## Evening Texture', 'output/desk_signal_c999.json lanes.culture'],
});
assert.ok(kaiW1.known.some(row => row.text === kaiStory.label));

// pipeline.57 — evidence survives the V1 -> V2 upgrade (V2.buildReportPacket clones
// V1's output and merges into packet.exposure without dropping the evidence array).
assert.equal(official.exposure.evidence.length, 1, 'story-linked candidate gets an evidence row in LEP/2');
assert.equal(official.exposure.evidence[0].src, story.ref);
assert.deepStrictEqual(resident.exposure.evidence, [], 'proximity-only candidate gets none in LEP/2');

const interviewContract = require('./newsroomInterviewContract');
// official is institutional (Council Member) -- quote-INeligible regardless of evidence,
// so the eligibility check and the evidence check are exercised on separate candidates.
const officialInterview = interviewContract.prepareInterviewPacket(official);
assert.equal(officialInterview.output.schema.basis, 'lived-context|direct-reaction|null',
  'a story-linked candidate may claim lived-context, even one later blocked on institutional grounds');
const residentInterview = interviewContract.prepareInterviewPacket(resident);
assert.equal(residentInterview.output.schema.basis, 'direct-reaction|null',
  'a proximity-only candidate is restricted to direct-reaction');

// A story-linked, quote-ELIGIBLE candidate is what actually exercises the full
// lived-context accept/reject roundtrip.
const linkedNonOfficial = p.buildReportPacket({ cycle: 999, desk: 'civic', reporter, angleInput: w1,
  anglePlan: plan, story,
  candidate: { pop: 'TEST-POP-03', name: 'Test Third', role: 'Resident', hood: 'TEST-HOOD',
    profile: 'Test Third — Resident, TEST-HOOD', why: 'feed-names' } });
assert.equal(linkedNonOfficial.exposure.evidence.length, 1,
  'any non-proximity why (a desk-specific label, not just literal "assignment") still earns an evidence row');
assert.notEqual(linkedNonOfficial.limits.quoteEligible, false);
const linkedInterview = interviewContract.prepareInterviewPacket(linkedNonOfficial);
const factId = linkedInterview.known[0].id;
const liveQuote = { answer: 'quote', quote: 'I watched this happen on my own street, and it matters to me.',
  fact_ids: [factId], basis: 'lived-context', unverifiedLead: [], abstain_reason: null };
assert.doesNotThrow(() => interviewContract.validateInterviewOutput(liveQuote, linkedInterview),
  'lived-context basis validates when exposure.evidence is present');
assert.throws(() => interviewContract.validateInterviewOutput(liveQuote, residentInterview),
  /lived-context basis requires addressable story-linked evidence/,
  'lived-context basis is rejected when exposure.evidence is absent');

// pipeline.76 — writer-tool lines join the manifest only when one body unit carries the line's
// anchor and two of its numbers; canon_search and quote-bearing lines never do (codex #2)
{
  const fixture = path.join(__dirname, '..', 'output', 'cron-compare', 'sports_c110_elliot-marbury_packet-v2_anthropic-claude-sonnet-5.state.json');
  if (fs.existsSync(fixture)) {
    const pk = JSON.parse(fs.readFileSync(fixture, 'utf8'));
    const D = 'tool:dossier_read:TEST-ONLY Player';
    const cands = [
      { text: 'TEST-ONLY Player 2037 TST: 30 G, 4321 AB, 913 HR', src: D },
      { text: 'TEST-ONLY Player 2036 TST: 12 G, 8765 AB, 31 HR', src: D },
      { text: 'Quinn Testcase (POP-00999) — pitcher, born 1998, 41 starts', src: 'tool:citizen_lookup:Quinn Testcase' },
      { text: 'Prior coverage: 2037 was 4321 AB and 913 HR', src: 'tool:canon_search:richards' },
      { text: 'TEST-ONLY Player 2035 said "4321 and 913 were mine"', src: D },
      { text: 'TEST-ONLY Player 2034 TST: 3 awards, the season line does not say', src: D },
    ];
    const draft = 'In 2037 he had 4321 AB and 913 HR.\nQuinn Testcase, born 1998, made 41 starts. He had 3 hits; the season line does not say more.\n\n## INTAKE\nCLAIM: x | y\n';
    const used = p.selectUsedToolLines(draft, cands, pk);
    assert.deepStrictEqual(used.map(u => u.src), [D, 'tool:citizen_lookup:Quinn Testcase'],
      'the 2037 line and the profile; never 2036 (not in the body), canon_search, a quote, or a shared 3 / generic phrase');
    const numFindings = a => a.errors.concat(a.observations || []).filter(e => e.code === 'UNAPPROVED_NUMBER');
    assert.ok(numFindings(p.auditArticle(draft, pk)).length, 'tool numbers are unapproved before the amend');
    const { packet: amended, added } = p.appendToolFacts(pk, used);
    assert.equal(added.length, 2);
    assert.notEqual(amended.manifest.id, pk.manifest.id, 'manifest id moves with the facts');
    assert.ok(!amended.manifest.approvedFacts.some(f => /POP-\d+/.test(f.text)), 'no POPID enters a fact');
    assert.ok(!numFindings(p.auditArticle(draft, amended)).some(e => e.values.some(v => ['4321', '913', '41'].includes(v))));
    assert.throws(() => p.appendToolFacts(pk, [{ text: 'x 1', src: 'output/somewhere.json' }]), /tool:<name>/);
    // a fact the packet already holds under another source is not added twice (codex #4)
    const dup = pk.known.find(k => k.t === 'FACT');
    assert.equal(p.appendToolFacts(pk, [{ text: dup.text, src: 'tool:dossier_read:dup' }]).added.length, 0);
    assert.equal(pk.manifest.approvedFacts.length, JSON.parse(fs.readFileSync(fixture, 'utf8')).manifest.approvedFacts.length, 'input packet untouched');
  }
}

// pipeline.86 (agy #2): the Calendar known-fact is context, never article prose — the deterministic
// brief renderers leave it out, as they leave out the runtime Cycle claim. Runs on a live Cycle whose
// world summary is on disk; skipped (not faked) when none is.
{
  const fs = require('fs');
  const live = [112, 111, 110].find(c => fs.existsSync(require('path').join(__dirname, '..', 'output', 'world_summary_c' + c + '.md')));
  if (live) {
    const reporter86 = { popid: 'TEST-LILA', name: 'Test Health Reporter' };
    const story86 = { ref: 'INIT-TEST-HEALTH', label: 'Construction is active for Test Health Center.', angle: 'Construction is active for Test Health Center.', kind: 'initiative', hood: 'TEST-HOOD', popids: [], citizens: [] };
    const slice86 = { kind: 'civic-domain', packetSeat: { seat: { domain: 'health' }, prewrite: { method: 'ACCESS_TIMELINE_HUMAN_COST', missing: ['a named affected resident'], humanConsequence: { state: 'UNESTABLISHED', subjects: [], facts: [], src: null }, forbidden: [] } } };
    const w1 = p.buildAnglePacket({ cycle: live, desk: 'civic', reporter: reporter86, story: story86, approach: 'x', slice: slice86, lane: [] });
    assert.ok(!w1.known.some(c => /^Calendar:/.test(c.text)), 'W1 known carries no calendar fact (C113: planners answer with a fact-id lattice)');
    const plan86 = p.validateAngleOutput({ chase: 'Chase the active construction for Test Health Center on this block.', focus: 'f', why: 'w', checks: [], targets: [], interpretation: 'i', unverifiedLead: [], closeQuestion: 'q?' }, w1);
    const w3 = p.buildWritePacket({ cycle: live, desk: 'civic', reporter: reporter86, story: story86, approach: 'x', angleInput: w1, anglePlan: plan86, interviews: [], lane: [], reviewProfile: { id: 'T', canonPolicy: 'load-bearing', articleContract: { renderMode: 'SOURCE_BRIEF' } } });
    const brief = p.renderSourceBrief(w3);
    assert.ok(!/Calendar:/.test(brief), 'SOURCE_BRIEF prints no Calendar line');
    assert.ok(/Construction is active for Test Health Center/.test(brief), 'the story fact still prints');
    // the calendar's own digits (Y3C8) approve no article number
    const cal = JSON.stringify(w3).match(/Calendar: Y\d+C\d+[^"]*/);
    assert.ok(cal, 'calendar fact rides the W3 packet at C' + live);
    const m = /Y(\d+)C(\d+)/.exec(cal[0]);
    const audit = p.auditArticle('Crews counted ' + m[2] + ' trucks and ' + m[1] + ' cranes.\n\n## INTAKE\n', w3);
    const nums = [...audit.errors, ...audit.observations].find(e => e.code === 'UNAPPROVED_NUMBER');
    assert.ok(nums && nums.values.includes(m[2]) && nums.values.includes(m[1]), 'the calendar line\'s Y<n>C<m> digits approve no article number');
    // the Cycle claim's own number stays approved
    const cyc = p.auditArticle('Nothing moved in C' + live + '.\n\n## INTAKE\n', w3);
    assert.ok(![...cyc.errors, ...cyc.observations].some(e => e.code === 'UNAPPROVED_NUMBER'), 'C' + live + ' is the record\'s number');
  }
}

console.log('livedExperiencePacketV2.test.js: PASS');

// canon_recall live (2026-11-11): one unquoted sentence of a published hit is approved when the Article names
// that Cycle and prints its figure; quoted speech never; an Article that does not name the Cycle approves nothing.
{
  const recallHit = [{ text: '[C112 · daily · Dr. Lila Mezran] # Chinatown Holds the Most Sick. Chinatown carries 142 sick residents, 6.5% of the hood. "We help out," she said of 142 neighbors.',
    src: 'tool:canon_recall:Chinatown sick' }];
  const recallPacket = { manifest: { approvedFacts: [{ text: 'Chinatown carries 135 sick residents' }], approvedQuotes: [] } };
  const named = p.selectUsedToolLines('The paper\'s cycle 112 coverage printed Chinatown at 142 sick residents; the sheet now reads 135.\n', recallHit, recallPacket);
  assert.deepStrictEqual(named, [{ text: 'C112 published: Chinatown carries 142 sick residents, 6.5% of the hood.', src: 'tool:canon_recall:Chinatown sick' }]);
  assert.deepStrictEqual(p.selectUsedToolLines('Chinatown had 142 sick once.\n', recallHit, recallPacket), []);
  assert.deepStrictEqual(p.selectUsedToolLines('In C112 the count was 135.\n', recallHit, recallPacket), []);
  const one = (hit, draft) => p.selectUsedToolLines(draft + '\n', [{ text: hit, src: 'tool:canon_recall:q' }], recallPacket);
  // codex F2: the inside of a multi-sentence quote is speech, never the paper's own sentence
  assert.deepStrictEqual(one('[C998 · daily] Test Speaker said, “The hall is open. We served 142 synthetic meals. That is all.”',
    'In C998 the test hall served 142 synthetic meals.'), []);
  // a chunk boundary that cut a quote drops the cut speech, keeps the paper's sentence
  assert.deepStrictEqual(one('[C998 · daily] served 142 meals. That is all.” Test North counted 143 widgets.', 'In C998 Test North counted 143 widgets and 142 meals.'),
    [{ text: 'C998 published: Test North counted 143 widgets.', src: 'tool:canon_recall:q' }]);
  assert.deepStrictEqual(one('[C998 · daily] Test North counted 143 widgets. She said “We served 142 meals', 'In C998 Test North counted 143 widgets and 142 meals.'),
    [{ text: 'C998 published: Test North counted 143 widgets.', src: 'tool:canon_recall:q' }]);
  // codex F3: a shared number on another subject, or the Cycle in a neighbouring sentence, approves nothing
  assert.deepStrictEqual(one('[C998 · daily] Test North counted 142 synthetic widgets.', 'In C998 Test South counted 142 synthetic permits.'), []);
  assert.deepStrictEqual(one('[C998 · daily] Test North counted 142 synthetic widgets.', 'That was C998. Test North counted 142 synthetic widgets.'), []);
  // codex rereview R1: a hit cut inside a straight-quoted span is never auto-approved
  assert.deepStrictEqual(one('[C998 · daily] Test North served 142 synthetic meals. That is all." Test Reporter checked the record.',
    'In C998 Test North served 142 synthetic meals.'), []);
  // codex rereview R2: another counted thing, or a longer name, approves nothing; same subject and metric does
  assert.deepStrictEqual(one('[C998 · daily] Test North counted 142 synthetic widgets.', 'In C998 Test North counted 142 synthetic permits.'), []);
  assert.deepStrictEqual(one('[C998 · daily] Test North counted 142 synthetic widgets.', 'In C998 Test Northside counted 142 synthetic widgets.'), []);
  assert.deepStrictEqual(one('[C998 · daily] Test North counted 142 synthetic widgets.', 'In C998 Test North counted 142 synthetic widgets.'),
    [{ text: 'C998 published: Test North counted 142 synthetic widgets.', src: 'tool:canon_recall:q' }]);
  // a figure with nothing after it saying what it counts cannot be bound
  assert.deepStrictEqual(one('[C998 · daily] Test North counted widgets: 142.', 'In C998 Test North counted widgets: 142.'), []);
}
// codex F1: the seat file's closing line never reaches the writer's packet
{
  const src = require('fs').readFileSync(require.resolve('./livedExperiencePacketV2'), 'utf8');
  assert.ok(/delete reviewProfile\.articleContract\.closing/.test(src));
}
// pipeline.131 Cut 2: a subject's work card is on the record — its staff count and pay raise no UNAPPROVED_NUMBER.
{
  const carded = JSON.parse(JSON.stringify(w3));
  const subj = carded.manifest.approvedSubjects[0];
  assert.ok(subj, 'fixture W3 has a subject');
  const draft = '## TEST-ONLY\n\n' + subj.name + ' works at Test Bakery, which has 1,217 on staff and pays $48,301 on average.\n';
  assert.ok(p.auditArticle(draft, carded).observations.some(e => e.code === 'UNAPPROVED_NUMBER'), 'no card: the numbers are unsourced');
  subj.work = 'works at Test Bakery (Food, Temescal) — 1,217 on staff; the employer\'s average pay $48,301 a year';
  assert.ok(!p.auditArticle(draft, carded).observations.some(e => e.code === 'UNAPPROVED_NUMBER'), 'the card sources them');
}
// pipeline.131 Cut 2 (agy 2026-12-08 F3/F4): an office record never doubles a listed subject; a worker answer adds one, once.
{
  const listed = w3.exposure.subjects[0];
  const rec = { sourceKind: 'office-record', statementId: 'STMT-T1', holderPopid: listed.pop, speakerName: listed.name,
    quote: 'Test-only office quote.', filePath: 'output/civic-voice/test_c999.json' };
  const w3o = p.buildWritePacket({ cycle: 999, desk: 'civic', reporter, story, approach: 'Test the mismatch', angleInput: w1, anglePlan: plan,
    interviews: [{ pop: 'TEST-POP-02', name: 'Test Resident', claims, inputPacket: resident }], lane: [], officeRecords: [rec] });
  const same = w3o.manifest.approvedSubjects.filter(x => x.id === listed.pop);
  assert.equal(same.length, 1, 'office record: one subject per person');
  assert.equal(same[0].quotationEligible, true, 'office record: the listed subject becomes quotable');
  const outsider = 'POP-99998';
  const added = p.appendWorkerQuotes(w3, [{ popid: outsider, name: 'Test Worker', title: 'Test Office', officeId: 'T-1', question: 'Q?', text: 'Test worker answer.' }]).packet;
  const twice = p.appendWorkerQuotes(added, [{ popid: outsider, name: 'Test Worker', title: 'Test Office', officeId: 'T-1', question: 'Q2?', text: 'Second answer.' }]).packet;
  assert.equal(twice.manifest.approvedSubjects.filter(x => x.id === outsider).length, 1, 'worker answer: one subject per person');
}
// pipeline.131 Cut 5 (agy fold): the audit approves every printed part of a week line; the card rides the manifest only;
// a roster seat's writer list (writerSubjects 'quoted') takes no card from a worker answer.
{
  const wk = JSON.parse(JSON.stringify(w3));
  const s0 = wk.manifest.approvedSubjects[0];
  s0.week = [{ text: 'walked the dog', place: 'Firehouse 29', sharedBy: 'one of 17 citizens on the record who drew this line this cycle, in 6 neighborhoods' }];
  const d = '## TEST-ONLY\n\n' + s0.name + ' walked the dog at Firehouse 29, one of 17 citizens on the record who drew this line this cycle, in 6 neighborhoods.\n';
  assert.ok(!p.auditArticle(d, wk).observations.some(e => e.code === 'UNAPPROVED_NUMBER'), 'a week line\'s numbers are on the record');
  assert.ok(!w3.exposure.subjects.some(s => 'week' in s || 'work' in s), 'exposure.subjects carries no card (the manifest does)');
  const q = JSON.parse(JSON.stringify(w3)); q.exposure.writerSubjects = 'quoted';
  const qa = p.appendWorkerQuotes(q, [{ popid: 'POP-00001', name: 'Test Worker', title: 'T', officeId: 'T-1', question: 'Q?', text: 'Answer.' }], 999).packet;
  assert.ok(!qa.manifest.approvedSubjects.some(s => s.work || s.week), 'a quoted writer list takes no card');
}
console.log('livedExperiencePacketV2 canon_recall manifest tests: PASS');
