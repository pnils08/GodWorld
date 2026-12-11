'use strict';

const assert = require('assert');
const packages = require('./newsroomWakePackages').loadPackages();
const { buildApiPrompt } = require('./cron-rhea-gate');

const profile = packages['freelance-firebrand'].reviewProfile;
const reviewContext = {
  profile,
  packageVersion: 'JAX-LEP2-1',
  manifest: {
    id: 'AM-TEST',
    policy: 'load-bearing',
    approvedQuotes: [{
      id: 'Q-TEST',
      speakerName: 'Test Citizen',
      text: 'This exact Packet quote is supplied.',
      src: 'packet.W2[TEST-CITIZEN]',
      factIds: ['F-TEST'],
    }],
  },
  audit: {
    manifestId: 'AM-TEST',
    observations: [
      { code: 'UNAPPROVED_NUMBER', values: ['7th'] },
      { code: 'UNAPPROVED_QUOTE', values: ['Test-only bartender color.'] },
    ],
  },
};
const prompt = buildApiPrompt(
  999,
  '# TEST-ONLY Article\n\nA bartender on 7th spoke.\n\n## INTAKE\nCLAIM: Test-only | Initiative_Tracker row 4',
  'TEST-ONLY world state',
  { canonNames: 1, verified: [], unverified: [] },
  [],
  [],
  reviewContext
);

assert.ok(!prompt.user.includes('PERSONA-SPECIFIC SOURCING AUTHORITY'), 'no writer profile reaches Rhea (builder 2026-10-25)');
assert.ok(!prompt.user.includes('AUTHORIZED TEXTURE') && !prompt.user.includes('CANON BLOCKERS') && !prompt.user.includes('LEXICAL REVIEW CUES'), 'no texture fence, no number cues');
assert.ok(prompt.user.includes('bartender'));
assert.ok(prompt.user.includes('Do not score whether the Article moves the sim'));
assert.ok(prompt.system.includes('canonIntegrity'));
const draftSection = prompt.user.split('=== DRAFT TO VERIFY ===')[1].split('Your job is TWO flag classes')[0];
assert.ok(draftSection.includes('A bartender on 7th spoke.'));
assert.ok(!draftSection.includes('Initiative_Tracker'));
assert.ok(prompt.user.includes('machine-only ## INTAKE provenance block was validated separately'));
assert.ok(prompt.user.includes('WHAT THE NAMED CITIZENS SAID'));
assert.ok(prompt.user.includes('Test Citizen: "This exact Packet quote is supplied."'));
assert.ok(prompt.user.includes('packet.W2[TEST-CITIZEN]'));
assert.ok(prompt.user.includes('Do not call an exact listed quote fabricated'));

const faithPrompt = buildApiPrompt(
  999,
  "# TEST-ONLY\n\nA visitor was spotted at B'nai Tikvah Synagogue.\n\n## INTAKE\nCLAIM: Test-only | source",
  'TEST-ONLY raw signal names Beth Jacob Congregation.',
  { canonNames: 0, verified: [], unverified: ["B'nai Tikvah Synagogue"] },
  [],
  [],
  null
);
assert.ok(faithPrompt.user.includes('AUTHORITATIVE FAITH CORRECTIONS FORWARD'));
assert.ok(faithPrompt.user.includes('BLOCKED "Beth Jacob Congregation" => CANON "B\'nai Tikvah Synagogue"'));
assert.ok(faithPrompt.user.includes('canon name on the right is not an invention'));

// pipeline.77 — contract score: shape only; length is code when the contract has one range
{
  const g = require('./cron-rhea-gate');
  // pipeline.80: length is a floor
  assert.equal(g.contractWordFloor('400-700'), 400);
  assert.equal(g.contractWordFloor('evidence-bounded; 350-600'), 350, 'evidence-bounded still has a floor');
  assert.equal(g.contractWordCount('one two\n```\nfenced words here\n```\n<!-- c -->three'), 3, 'same body as thinCheck: no fences, no comments');
  assert.equal(g.contractWordFloor('evidence-bounded'), null);
  assert.equal(g.contractWordFloor('180-280 without; 450-750 with'), null, 'two ranges -> the judge reads it');
  // 2026-11-11: the close is not graded — three parts, max 3, no closing in either judge message (codex F6)
  const long = g.parseContractScore('{"opened":true,"purposeMet":true,"inTarget":false,"short":""}',
    { purpose: 'p', articleContract: { targetWords: 'evidence-bounded; 350-600' } }, 793);
  assert.equal(long.inTarget, true, 'Marbury 793 over 350-600 is not a fault');
  assert.equal(long.score, 3);
  assert.equal(long.max, 3);
  assert.ok(!('closed' in long), 'no graded closed field');
  const profile = { purpose: 'TEST-ONLY purpose', articleContract: { voice: 'dry', opening: 'TEST-ONLY open', closing: 'TEST-ONLY close', targetWords: '400-700' } };
  const cp = g.buildContractPrompt(profile, 'one two three');
  assert.equal(cp.words, 3);
  assert.ok(cp.user.includes('TEST-ONLY open') && cp.user.includes('this piece has 3 words'));
  assert.ok(!cp.user.includes('TEST-ONLY close') && !/closing|closed/i.test(cp.user + cp.system), 'the seat file closing never reaches the judge');
  assert.ok(/do not check facts/i.test(cp.system));
  const judged = g.parseContractScore('{"opened":false,"purposeMet":true,"inTarget":true,"short":"It opened on a recap."}', profile, 3);
  assert.equal(judged.inTarget, false, 'code overrides the judge on a single range');
  assert.equal(judged.score, 1);
  assert.equal(judged.short, 'It opened on a recap.');
  const open = g.parseContractScore('{"opened":true,"closed":false,"purposeMet":true,"inTarget":true,"short":""}',
    { purpose: 'p', articleContract: { targetWords: 'evidence-bounded' } }, 90);
  assert.equal(open.inTargetBy, 'judge');
  assert.equal(open.score, 3, 'a judge that still answers closed=false costs nothing');
  assert.ok(g.parseContractScore('not json', profile, 3).error);
}

// Voices: the citizens' own page lines reach the model, whole, beside the interview quotes
{
  const withPages = buildApiPrompt(
    999, '# TEST-ONLY\n\nA page line.\n\n## INTAKE\nCLAIM: Test-only | source', 'TEST-ONLY world state',
    { canonNames: 1, verified: [], unverified: [] }, [], [],
    Object.assign({}, reviewContext, { pageLines: [{ customId: 'cp-POP-TEST-c1-work', name: 'Test Citizen', text: 'The citizen wrote this whole line, past any cut.' }] })
  );
  assert.ok(withPages.user.includes('THEIR OWN PAGE LINES'));
  assert.ok(withPages.user.includes('Test Citizen [cp-POP-TEST-c1-work]: "The citizen wrote this whole line, past any cut."'));
  assert.ok(!prompt.user.includes('THEIR OWN PAGE LINES'), 'no page lines, no section');
}

// pageLinesFromManifest against a real-shaped manifest (src as buildVoicesSlice.js writes it): page facts
// resolve to the whole page, non-page facts are ignored, a subject's name wins, a non-subject owner gets
// the ledger name (never a bare POPID), a missing page is dropped and warned, a huge page is capped.
{
  const g = require('./cron-rhea-gate');
  const index = [
    { customId: 'cp-POP-90001-c999-CONVO', popId: 'POP-90001', content: 'Test-only page line, whole, past any five-hundred-char cut.' },
    { customId: 'cp-POP-90002-c999-night', popId: 'POP-90002', content: 'x'.repeat(g.PAGE_LINE_CAP + 50) },
    { customId: 'cp-POP-90003-c999-work', popId: 'POP-90003', content: '' },
  ];
  const manifest = {
    approvedFacts: [
      { id: 'F1', text: 'Test-only page line, whole, past any…', src: 'output/citizen_pages/index.jsonl cp-POP-90001-c999-CONVO' },
      { id: 'F2', text: 'x…', src: 'output/citizen_pages/index.jsonl cp-POP-90002-c999-night' },
      { id: 'F3', text: 'empty', src: 'output/citizen_pages/index.jsonl cp-POP-90003-c999-work' },
      { id: 'F4', text: 'gone', src: 'output/citizen_pages/index.jsonl cp-POP-90004-c999-morning' },
      { id: 'F5', text: 'not a page', src: 'packet.W1.exposure' },
      { id: 'F6', text: 'slice ref, not a page', src: 'output/citizen_pages/index.jsonl (self-initiated pages, last 36h) 2026-01-01' },
    ],
    approvedSubjects: [{ id: 'POP-90001', name: 'Test Subject' }],
  };
  const nameFor = pop => (pop === 'POP-90002' ? 'Test Ledger Name' : null);
  const out = g.pageLinesFromManifest(manifest, { index, nameFor });
  assert.deepEqual(out.map(p => p.customId), ['cp-POP-90001-c999-CONVO', 'cp-POP-90002-c999-night'], 'page facts only; empty + missing dropped');
  assert.equal(out[0].name, 'Test Subject', 'approved subject name wins');
  assert.equal(out[0].text, index[0].content, 'whole page, uncut');
  assert.equal(out[1].name, 'Test Ledger Name', 'non-subject owner resolves through the ledger, not a POPID');
  assert.equal(out[1].text.length, g.PAGE_LINE_CAP, 'pathological page capped');
  assert.deepEqual(g.pageLinesFromManifest({ approvedFacts: [{ src: 'packet.W2[X]' }] }, { index }), [], 'no page facts, no page lines');
  assert.deepEqual(g.pageLinesFromManifest(null, { index }), []);
// pipeline.114 — a page fact named by the store's doc id (the roster fact Jax's record passes on) or by a bare
// customId resolves like the Voices form; "roster" and slice refs are no page; one page named twice shows once;
// with the draft given, only the pages of owners the draft names are shown (none named keeps all).
{
  const g = require('./cron-rhea-gate');
  const index = [
    { docId: 'UMWcqv6jLTLq6STU2qLq71', customId: 'cp-POP-90011-c999-PRESS-tension', popId: 'POP-90011', content: 'Why are the people who wrote these comments always the last to know what happens to them?' },
    { docId: 'Ku1merNn6cEugigX5YnK2g', customId: 'cp-POP-90012-c999-night', popId: 'POP-90012', content: 'A second citizen wrote a different line that night, whole.' },
    { docId: 'wv5CZndJrQTnNrB2DfUh1c', customId: 'cp-POP-90013-c999-work', popId: 'POP-90013', content: 'A third page, reached by its bare custom id.' },
  ];
  const names = { 'POP-90011': 'Testa Vargas-Ruiz', 'POP-90012': 'Second Citizen', 'POP-90013': 'Third Person' };
  const manifest = { approvedFacts: [
    { src: 'output/citizen_pages/index.jsonl UMWcqv6jLTLq6STU2qLq71' },
    { src: 'output/citizen_pages/index.jsonl cp-POP-90011-c999-PRESS-tension' },   // the same page, its other name
    { src: 'output/citizen_pages/index.jsonl Ku1merNn6cEugigX5YnK2g' },
    { src: 'cp-POP-90013-c999-work' },
    { src: 'output/citizen_pages/index.jsonl roster' },
    { src: 'output/citizen_pages/index.jsonl (self-initiated pages, whole store) 2026-01-01' },
    { src: 'output/beats/Business_Ledger.jsonl BIZ-00001 @C999' },
  ] };
  const nameFor = pop => names[pop] || null;
  assert.deepEqual(g.pageTokensFromFacts(manifest.approvedFacts),
    ['UMWcqv6jLTLq6STU2qLq71', 'cp-POP-90011-c999-PRESS-tension', 'Ku1merNn6cEugigX5YnK2g', 'cp-POP-90013-c999-work']);
  const all = g.pageLinesFromManifest(manifest, { index, nameFor });
  assert.deepEqual(all.map(p => p.customId), ['cp-POP-90011-c999-PRESS-tension', 'cp-POP-90012-c999-night', 'cp-POP-90013-c999-work'],
    'doc id, custom id and bare custom id all resolve; a page named twice shows once');
  assert.equal(all[0].name, 'Testa Vargas-Ruiz');
  assert.equal(all[0].text, index[0].content, 'whole page');
  const draft = 'Testa Vargas-Ruiz carries the question. Later, Person said nothing, and a Personable clerk waved.';
  assert.deepEqual(g.pageLinesFromManifest(manifest, { index, nameFor, draft }).map(p => p.popId), ['POP-90011', 'POP-90013'],
    'full name or surname as a word; "Personable" is not "Person" — but "Person" alone is');
  assert.equal(g.pageLinesFromManifest(manifest, { index, nameFor, draft: 'Nobody on the roster is named here.' }).length, 3, 'no owner named keeps every page');

  // clearOwnPageSpeech — the C119 flag, as the gate wrote it.
  const flag = () => ({ claim: 'Testa Vargas-Ruiz, the hub\'s D3 intake liaison, carries the question that fits: "Why are the people who wrote these comments always the last to know what happens to them?"',
    issue: 'Direct quote attributed to named ledger citizen Testa Vargas-Ruiz (POP-90011) whose interview record does not appear in Section 4 (fabricated speech).', severity: 'high' });
  let f = flag();
  {
    // the C119 verdict driven through the clear and the pass recompute: the flag leaves the findings list
    const flags = [f, { claim: 'x', issue: 'a style note', severity: 'low' }];
    const cl = g.clearOwnPageSpeech(flags, all);
    assert.equal(cl.length, 1, 'her own page line, word for word, is cleared');
    assert.equal(cl[0].customId, 'cp-POP-90011-c999-PRESS-tension');
    assert.equal(cl[0].modelSeverity, 'high');
    assert.deepEqual(flags.map(x => x.severity), ['low'], 'a cleared entry is not left among the findings');
    assert.equal(g.passAfterClear(false, flags, cl.length), true, 'the model failed it on that flag alone: it passes');
    assert.equal(g.passAfterClear(false, flags.concat([{ severity: 'high', issue: 'another' }]), cl.length), false, 'another high finding still fails it');
    assert.equal(g.passAfterClear(false, flags, 0), false, 'nothing cleared, the model\'s fail stands');
    assert.equal(g.passAfterClear(null, flags, 1), false, 'no verdict is never a pass');
  }
  // curly quotes and a line break in the draft's copy still match
  f = flag(); f.claim = 'Testa Vargas-Ruiz asks: “Why are the people who wrote these comments\nalways the last to know what happens to them?”';
  assert.equal(g.clearOwnPageSpeech([f], all).length, 1, 'quote marks and spacing fold');
  // one word changed
  f = flag(); f.claim = f.claim.replace('always the last', 'never the first');
  { const fl = [f]; assert.equal(g.clearOwnPageSpeech(fl, all).length, 0, 'a changed word clears nothing'); assert.equal(fl.length, 1); assert.equal(f.severity, 'high'); }
  // the line put on another citizen
  f = flag(); f.claim = f.claim.replace('Testa Vargas-Ruiz', 'Second Citizen'); f.issue = f.issue.replace('Testa Vargas-Ruiz (POP-90011)', 'Second Citizen (POP-90012)');
  assert.equal(g.clearOwnPageSpeech([f], all).length, 0, 'another citizen\'s page clears nothing');
  // two quoted spans, one of them not on the page
  f = flag(); f.claim += ' and then "nobody at the hub ever answers the phone on Fridays."';
  assert.equal(g.clearOwnPageSpeech([f], all).length, 0, 'every quoted span must be on the page');
  // no quoted span; not a speech finding; a deterministic blocker; a page not shown
  f = flag(); f.claim = 'Testa Vargas-Ruiz says the people are the last to know.';
  assert.equal(g.clearOwnPageSpeech([f], all).length, 0, 'no quoted span, nothing to check');
  f = flag(); f.issue = 'Tenure contradicts the ledger row.';
  assert.equal(g.clearOwnPageSpeech([f], all).length, 0, 'only a speech finding');
  f = flag(); f.check = 'intake-quoted-source';
  assert.equal(g.clearOwnPageSpeech([f], all).length, 0, 'a deterministic blocker is never cleared');
  f = flag();
  assert.equal(g.clearOwnPageSpeech([f], all.slice(1)).length, 0, 'a page the draft was not shown clears nothing');
  assert.equal(g.clearOwnPageSpeech([flag()], []).length, 0);
  // the model no longer gates quotes: any quote finding it returns leaves the findings list; code checks and
  // every other finding stay
  {
    const flags = [
      { claim: 'He said "x y z".', issue: 'Fabricated speech attributed to named ledger citizen A B (POP-1).', severity: 'high' },
      { claim: 'q', issue: 'Direct quote attributed to named ledger citizen C D does not appear in the verified interview record.', severity: 'high' },
      { claim: 'q', issue: 'Minor quote wording variance from page line canon', severity: 'low' },
      { claim: 'went 10-8 with a 4.43 ERA', issue: 'Contradicts canonical 2041 season pitching record in ground truth.', severity: 'high' },
      { claim: 'Stanley is 20 years old', issue: 'Born 2021, making him 21 in cycle 118, not 20.', severity: 'high' },
      { claim: '"bent words here"', issue: 'These quoted words run close to X\'s own page but are not what it says', severity: 'high', check: 'page-quote-altered' },
      { issue: 'quoted-source with no wake-2 packet backing: Y', severity: 'high', check: 'intake-quoted-source' },
    ];
    const aside = g.setAsideModelQuoteFindings(flags);
    assert.equal(aside.length, 3, 'the three model quote findings are set aside');
    assert.deepEqual(flags.map(f => f.check || f.issue.slice(0, 11)), ['Contradicts', 'Born 2021, ', 'page-quote-altered', 'intake-quoted-source'], 'facts and code checks stay');
    assert.equal(g.passAfterClear(false, [{ severity: 'low', issue: 'style' }], 2), true, 'failed on quotes alone: passes');
    assert.equal(g.passAfterClear(false, flags, aside.length), false, 'a fact finding still fails it');
  }
  // single quotes, an apostrophe inside the words, the reporter's full stop where the page has a question mark (Jax C118)
  const kp = [{ customId: 'cp-POP-90014-c998-PRESS-tension', popId: 'POP-90014', name: 'Testa Kapoor', text: "Is it enough that I still feel like I'm moving out there while the city outside stays shuttered?" }];
  f = { severity: 'high', claim: "Teacher Testa Kapoor lives there. She told the paper she still feels like she's 'moving out there while the city outside stays shuttered.'",
    issue: 'Direct quote attributed to named ledger citizen Testa Kapoor (POP-90014) does not appear in the verified interview record or citizen page lines for this cycle (Class 1: Fabricated Speech).' };
  assert.equal(g.clearOwnPageSpeech([f], kp).length, 1, 'single-quoted span, closing mark set aside');
  f = { severity: 'high', claim: "Testa Kapoor said: 'I still feel like I'm moving out there while the city outside stays shuttered'", issue: 'fabricated speech' };
  assert.equal(g.clearOwnPageSpeech([f], kp).length, 1, 'an apostrophe inside the quoted words does not end the span');
  f = { severity: 'high', claim: "Testa Kapoor's neighbours' cars were 'parked out there while the city outside stays shuttered'", issue: 'fabricated speech' };
  assert.equal(g.clearOwnPageSpeech([f], kp).length, 0);
  // alteredPageQuotes — a shown page line quoted with its words changed is a deterministic high finding
  const exact = 'Testa Vargas-Ruiz carries the question: "Why are the people who wrote these comments always the last to know what happens to them?"';
  assert.deepEqual(g.alteredPageQuotes(exact, all, []), [], 'the page line word for word is clean');
  const bent = exact.replace('always the last to know', 'never the first to hear');
  const hit = g.alteredPageQuotes(bent, all, []);
  assert.equal(hit.length, 1, 'changed words inside the quote');
  assert.equal(hit[0].check, 'page-quote-altered');
  assert.equal(hit[0].customId, 'cp-POP-90011-c999-PRESS-tension');
  assert.equal(hit[0].severity, 'high');
  assert.deepEqual(g.alteredPageQuotes('He said: "The council has not answered a single letter since the spring session ended."', all, []), [], 'speech near no page is the model\'s to judge');
  assert.deepEqual(g.alteredPageQuotes(bent, all, [bent]), [], 'words on the interview record or an approved fact are not a page copy');
  assert.deepEqual(g.alteredPageQuotes('"Why are the people who wrote these comments … the last to know what happens to them?"', all, []), [], 'an ellipsis cut, each part word for word');
  assert.deepEqual(g.alteredPageQuotes('A sign read "last to know".', all, []), [], 'a short quoted phrase is not checked');
  assert.deepEqual(g.alteredPageQuotes(bent, [], []), [], 'no page shown, nothing to compare');
  assert.deepEqual(g.alteredPageQuotes('> "Why are the people who wrote *these* comments \u2014 always the last to know what happens to them?"', all, []), [], 'markdown marks and a dash are not words');
  assert.deepEqual(g.alteredPageQuotes('Testa Vargas-Ruiz: a stray " mark here.\n\nWhy are the people who wrote these comments never the first to hear, he asked. Then "short one".', all, []), [], 'marks pair inside a paragraph');
  // case, nested quote marks, a bracketed ellipsis: still word for word
  const p2 = [{ customId: 'cp-POP-90015-c999-night', popId: 'POP-90015', name: 'Testo Boyd', text: 'The readings are falling and nothing is answering them. Give me a reason, not another \u201cbudget room\u201d press release. I sat by the tracks and just stared at the trains for a while, and it is like there is this mix of renewal and neglect out there.' }];
  assert.deepEqual(g.alteredPageQuotes('Testo Boyd wrote that "the readings are falling and nothing is answering them" this week.', p2, []), [], 'a sentence-opening capital');
  assert.deepEqual(g.alteredPageQuotes('Boyd put it bluntly: "Give me a reason, not another \'budget room\' press release."', p2, []), [], 'the page\'s own quote marks printed as single');
  assert.deepEqual(g.alteredPageQuotes('Testo Boyd: "The readings are falling and nothing is answering them. [...] I sat by the tracks and just stared at the trains for a while"', p2, []), [], 'a bracketed cut');
  // a grammar word dropped or swapped is a low note; a "not" dropped is high
  let lo = g.alteredPageQuotes('Testo Boyd said the block felt like "a mix of renewal and neglect out there" and "stared at the trains a while, and it is like there is this mix".', p2, []);
  assert.deepEqual(lo.map(x => [x.check, x.severity]), [['page-quote-loose', 'low'], ['page-quote-loose', 'low']]);
  lo = g.alteredPageQuotes('Testo Boyd wrote.\n\n"Give me a reason, another budget room press release."', p2, []);
  assert.deepEqual(lo.map(x => x.check), ['page-quote-altered'], '"not" dropped turns the line over');
  assert.deepEqual(g.alteredPageQuotes('Another man said it: "Give me a reason, another budget room press release."', p2, []), [], 'the owner is not named near the quote: not his line');
  lo = g.alteredPageQuotes('Boyd again: "The readings are falling and nothing is answering them. I sat by the tracks and just stared at the trains for a while."', p2, []);
  assert.deepEqual(lo, [], 'two page sentences joined, the one between left out: each is still his words');
  lo = g.alteredPageQuotes('Boyd again: "The readings are falling and nothing is answering them. I sat by the tracks and never once stared at the trains for a while."', p2, []);
  assert.deepEqual(lo.map(x => x.check), ['page-quote-altered'], 'a changed sentence beside a true one is caught alone');
}
  // the claude backend prompt carries them too (agy #3b)
  const claudePrompt = g.buildPrompt(999, 'draft.md', 'world.md', null, null,
    Object.assign({}, reviewContext, { pageLines: out.slice(0, 1) }));
  assert.ok(claudePrompt.includes('THEIR OWN PAGE LINES') && claudePrompt.includes(index[0].content), 'claude backend shows page lines');
  // the api prompt pairs the allow-rule with its block-rule (agy #3a)
  const apiPrompt = buildApiPrompt(999, '# TEST-ONLY\n\nA.\n\n## INTAKE\nCLAIM: Test-only | source', 'TEST-ONLY world state',
    { canonNames: 1, verified: [], unverified: [] }, [], [], Object.assign({}, reviewContext, { pageLines: out.slice(0, 1) }));
  assert.ok(apiPrompt.user.includes('Flag words added to a page passage and a page line attributed to a different citizen'), 'negative clause present');
}

// No seat is advisory (builder 2026-10-25: Rhea stays and blocks; she is tuned per seat, not softened)
{
  const g = require('./cron-rhea-gate');
  assert.equal(g.settleModelFlags, undefined, 'no advisory path in the gate');
  assert.deepEqual(Object.keys(packages).filter(k => packages[k].rheaAdvisory !== undefined), [], 'no package carries rheaAdvisory');
}

console.log('cronRheaPersonaGate.test.js: PASS');
