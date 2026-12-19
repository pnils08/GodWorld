#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
// infrastructure.22: the ledger snapshot is refreshed from live each week, and the E102 fixture's athlete (Jose Colon,
// POP-00599) was traded and archived at C120 — the invented-voice check skips a name it cannot resolve. The test reads the
// live snapshot plus his row as it stood (Catcher, Oakland A's, Active), so the check runs on the case it was written for.
const COLON = { Name: 'Jose Colon', POPID: 'POP-00599', First: 'Jose', Last: 'Colon', ClockMode: 'GAME', Tier: '3', RoleType: "Catcher, Oakland A's", Status: 'Active', Neighborhood: 'Chinatown' };
const liveSnap = path.join(__dirname, '..', 'output', 'simulation_ledger_snapshot.jsonl');
const liveRows = fs.existsSync(liveSnap) ? fs.readFileSync(liveSnap, 'utf8').split(/\r?\n/).filter(Boolean) : [];
const fixture = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'contam-')), 'ledger.jsonl');
fs.writeFileSync(fixture, liveRows.filter(l => JSON.parse(l).POPID !== COLON.POPID).concat(JSON.stringify(COLON)).join('\n') + '\n');
process.env.GODWORLD_LEDGER_SNAPSHOT = fixture;
const { scan, scanFile } = require('./articleContamination');

const vacuum = fs.readFileSync(
  path.join(__dirname, '..', 'output/desks/civic/articles/c103_the_west_oakland_vacuum.md'), 'utf8'
);
const v = scan(vacuum, { desk: 'civic' });
assert.equal(v.fail, true, 'e103 vacuum must fail');
assert(v.findings.some(f => f.check === 'blight-import'), JSON.stringify(v.findings));
assert(v.findings.some(f => f.check === 'real-oakland-leak'), 'Allen Temple bus stop (International Blvd is canon, pipeline.83)');
// A ledger-supplied name (EBMUD, BIZ-00019) is canon when the packet carries it; unsupplied it still leaks.
const ebText = 'Priya Nair works at EBMUD on water systems.';
assert(scan(ebText, {}).findings.some(f => f.issue === 'ebmud'), 'EBMUD unsupplied still leaks');
assert(!scan(ebText, { packet: { known: [{ t: 'FACT', text: 'EBMUD · Utilities · 1900 employees', src: 'Business_Ledger' }] } }).findings.some(f => f.issue === 'ebmud'), 'EBMUD supplied by packet is not a leak');

const caldera = fs.readFileSync(
  path.join(__dirname, '..', 'editions/cycle_pulse_edition_102.txt'), 'utf8'
);
const civicStart = caldera.indexOf('### The Decay Is On the Record');
const civicEnd = caldera.indexOf('------------------------------------------------------------', civicStart + 10);
const excerpt = caldera.slice(civicStart, civicEnd);
const c = scan(excerpt, { desk: 'civic' });
assert.equal(c.fail, true, 'E102 Caldera civic must fail');
assert(c.findings.some(f => f.check === 'lattice-quote'), 'lattice printed as people');
assert(c.findings.some(f => f.check === 'invented-voice' && /Colon/i.test(f.issue)),
  'Colon never-woken/athlete: ' + JSON.stringify(c.findings));
assert(c.findings.some(f => f.check === 'blight-import' || f.check === 'unnamed-bartender' || /bartender|decay|struggles/.test(JSON.stringify(c.findings))));

const clean = scan([
  '# A\'s · player-feature — Pablo Almanzar throws a No No in his MLB debut',
  '',
  'Pablo Almanzar threw a 9-inning no-hitter. The A\'s sit at 124-34.',
].join('\n'), { desk: 'sports' });
assert.equal(clean.fail, false, 'sheet-backed sports recap must pass: ' + JSON.stringify(clean.findings));

const jax = fs.readFileSync(path.join(__dirname, '__fixtures__/newsroom/s344/jax_c103_article.md'), 'utf8');
const jaxScan = scan(jax, { desk: 'civic' });
assert.equal(jaxScan.fail, true);
assert(!jaxScan.findings.some(f => f.issue === 'bart'), 'BART is a train, not a leak: ' + JSON.stringify(jaxScan.findings));
assert(jaxScan.findings.some(f => f.issue === 'frank-ogawa'), 'Jax Ogawa');

const tanya = fs.readFileSync(path.join(__dirname, '__fixtures__/newsroom/s344/tanya_c104_article.md'), 'utf8');
const tanyaScan = scan(tanya, { desk: 'sports', packet: { known: [{ text: 'Vinnie Keane 2-3 HR 3 RBI' }] } });
assert.equal(tanyaScan.findings.filter(f => f.check === 'unsupplied-access').length, 0,
  'Tanya SET (clubhouse) is persona texture, not a leak: ' + JSON.stringify(tanyaScan.findings));

const setOk = scan('BREAKING from the clubhouse: Vinnie Keane went 2-for-3.\n', {
  desk: 'sports', packet: { known: [{ text: 'Vinnie Keane 2-3' }] },
});
assert.equal(setOk.findings.filter(f => f.check === 'unsupplied-access').length, 0,
  'sideline SET must pass: ' + JSON.stringify(setOk.findings));

const roomTalk = scan('In the locker room, an unnamed starter said the room was broken.\n', {
  desk: 'sports', packet: {},
});
assert(roomTalk.findings.some(f => f.check === 'unsupplied-access' && f.issue === 'room-sourced-speech'),
  'invented speech from the room still fails: ' + JSON.stringify(roomTalk.findings));

const chrome = scan('Here\'s the corrected article with all unapproved quotes removed:\n\nNightline was open.', { desk: 'culture' });
assert(chrome.findings.some(f => f.check === 'repair-chrome'));

const chromeSection = scan('Here\'s the corrected civic section for cycle 109:\n\nThe bakery was open.', { desk: 'civic' });
assert(chromeSection.findings.some(f => f.issue === 'corrected-article'), JSON.stringify(chromeSection.findings));
const quoteNarration = scan('"The money is there," said Walker, using the exact words from his approved statement.', { desk: 'business' });
assert(quoteNarration.findings.some(f => f.issue === 'approved-quote-narration'), JSON.stringify(quoteNarration.findings));
for (const legit of [
  'The council approved statement language for the fund on the record.',
  'The mayor read his approved statement at the hall and took no questions.',
  'The council released the budget Tuesday. Here is the revised version of the transit plan as filed.',
]) {
  assert.equal(scan(legit, { desk: 'civic' }).findings.filter(f => f.check === 'repair-chrome').length, 0,
    'reporting about a statement or a revision is not repair text: ' + legit);
}

// C109 Caldera/Downtown: a citizen answering the assigned anomaly by its own label.
const decayQuote = '"I haven\'t really noticed any decay in our neighborhood, to be honest," Tao said.';
const decayGrounded = scan(decayQuote, { desk: 'civic',
  packet: { known: [{ text: 'Downtown: decay [Sentiment -0.050, HousingPressure +1.000]' }] } });
assert.equal(decayGrounded.findings.filter(f => f.issue === 'decay-narrative').length, 0,
  'the labeled anomaly grounds the word: ' + JSON.stringify(decayGrounded.findings));
const decayBare = scan(decayQuote, { desk: 'civic',
  packet: { task: { approach: 'boomtown copy vs decay, crisis with no owner' } } });
assert(decayBare.findings.some(f => f.issue === 'decay-narrative'),
  'the bare word in an approach line does not ground it');

// C109 Richmond: a lineup falling apart is baseball, not blight; a neighborhood falling apart is the import.
const lineupApart = scan('The kind of season that keeps a lineup from falling apart in June.', { desk: 'sports', packet: {} });
assert.equal(lineupApart.findings.filter(f => f.issue === 'falling-apart').length, 0,
  'a lineup falling apart is not a blight import: ' + JSON.stringify(lineupApart.findings));
const hoodApart = scan('Everyone on the block will tell you the neighborhood is falling apart.', { desk: 'civic', packet: {} });
assert(hoodApart.findings.some(f => f.issue === 'falling-apart'), 'a neighborhood falling apart still blocks');
const cityApart = scan('The whole city is falling apart and nobody at the hall will say it.', { desk: 'civic', packet: {} });
assert(cityApart.findings.some(f => f.issue === 'falling-apart'), 'a city falling apart still blocks');

const tinas = scan([
  '# Game day',
  '',
  'Tina\'s bar is my favorite game-day spot. The board said Keane went 2-for-3.',
  '',
  '## INTAKE',
  'BIZ: Tina\'s bar | mentioned',
].join('\n'), { desk: 'sports' });
assert.equal(tinas.fail, false, 'in-world named bar is allotted hallucination: ' + JSON.stringify(tinas.findings));

const texture = scan([
  '# Nightline still had the lights',
  '',
  'An unnamed regular leaned on the rail while the door stayed open. No new business, no invented count.',
].join('\n'), { desk: 'culture' });
assert.equal(texture.fail, false, 'anonymous texture must pass: ' + JSON.stringify(texture.findings));

// pipeline.77 — an office-holder's quote the Packet carries with provenance is not an invented
// voice (builder 2026-10-01: media may quote civic offices); without provenance it still is.
{
  const prose = '# TEST-ONLY\n\n"TEST-ONLY sentence about the fund," Marcus Webb said on the record.\n';
  const blocked = scan(prose, { desk: 'civic' }).findings.filter(f => f.check === 'invented-voice');
  assert.equal(blocked.length, 1, 'an unsourced office quote is blocked');
  const w3 = { manifest: { approvedQuotes: [{ speakerId: 'POP-00790', text: 'TEST-ONLY' }] } };
  assert.equal(scan(prose, { desk: 'civic', packet: w3 }).findings.filter(f => f.check === 'invented-voice').length, 0);
  const w2 = { quotes: [{ pop: 'POP-00790', quote: 'TEST-ONLY', sourceKind: 'office-record' }] };
  assert.equal(scan(prose, { desk: 'civic', packet: w2 }).findings.filter(f => f.check === 'invented-voice').length, 0);
  const other = { manifest: { approvedQuotes: [{ speakerId: 'POP-00034', text: 'TEST-ONLY' }] } };
  assert.equal(scan(prose, { desk: 'civic', packet: other }).findings.filter(f => f.check === 'invented-voice').length, 1,
    'another speaker\'s approval does not cover this one');
}

// pipeline.89 — a citizen's own page line the Packet carries whole is their sourced speech (Ines's picks).
{
  const prose = '# TEST-ONLY\n\n"TEST-ONLY sentence about the fund," Marcus Webb said on the record.\n';
  const page = { t: 'FACT', text: '“TEST-ONLY sentence about the fund” — Marcus Webb (own page, the night page, C112)',
    src: 'output/citizen_pages/index.jsonl cp-POP-00790-c112-night' };
  assert.equal(scan(prose, { desk: 'culture', packet: { known: [page] } }).findings.filter(f => f.check === 'invented-voice').length, 0,
    'a page FACT in known sources its owner');
  assert.equal(scan(prose, { desk: 'culture', packet: { manifest: { approvedFacts: [page] } } }).findings.filter(f => f.check === 'invented-voice').length, 0);
  const elsewhere = Object.assign({}, page, { src: 'output/citizen_pages/index.jsonl cp-POP-00034-c112-night' });
  assert.equal(scan(prose, { desk: 'culture', packet: { known: [elsewhere] } }).findings.filter(f => f.check === 'invented-voice').length, 1,
    'another citizen\'s page does not source this speaker');
}

// Builder 2026-12-14: no one is broke, no one is displaced, rents do not rise — the gentrification frame is held in the
// reporter's own prose; nothing grounds it. Lines from the C118–C119 staged pieces and the C120 show's material.
const disp = (t) => scan(t, {}).findings.filter((f) => f.check === 'displacement-import').map((f) => f.issue);
// builder 2026-12-19: a citizen's words, quoted or reported, and one person's own case pass; the reporter's own claim is held
assert.deepEqual(disp('"The rents are climbing, and I see a lot of the old crew getting squeezed out."'), [], 'a quoted rent rise passes');
assert.deepEqual(disp('What he said instead: “Rent’s eating 41 cents of every dollar this household brings in.”'), []);
assert.deepEqual(disp('He told another reporter this week that rent runs $1,972 and climbing.'), []);
assert.deepEqual(disp('Lisa Tanaka walked me through what crosses her desk: if rent eats more than about a quarter of gross, "the loan just finances the landlord."'), []);
assert.deepEqual(disp('Her case was straightforward: verified West Oakland residency, documented displacement risk.'), []);
assert.deepEqual(disp('"I signed," she said. Rents are rising across the city.'), ['rent-rising'], 'a claim beside a quote is still the reporter\'s');
// agy 2026-12-19 #1-#3
for (const held of ['Even as he defended the plan, rents are rising across West Oakland.', 'According to city figures, gentrification is accelerating.',
  'Rents are rising for small businesses.', 'The mayor said the budget passed, yet rents are rising across West Oakland.', 'According to Housing Department data, gentrification is accelerating across the city.',
  'Residents warned that rising rents are pushing families out of the neighborhood.', 'It sits inside this city’s long argument with displacement.', 'It is rapid gentrification.', 'Families pushed out of East Oakland by the boom.',
  'It is the city’s anti-displacement program for the neighborhood.', 'Maria said, “We’ll manage. Across Oakland, rents are skyrocketing.', '"We’ll manage,” she said. Rents are rising across West Oakland.']) assert.ok(disp(held).length, held);
for (const clean of ['According to Dr. Morales, rents are climbing on the block.',
  'For Marcus Chen, the rent hike means a second shift.', '‘We’re flat broke,’ the baker noted.',
  '“First paragraph here.\n\n“The rents are climbing and we can’t afford to stay.”']) assert.deepEqual(disp(clean), [], clean);
assert.deepEqual(disp('"We stayed." Families are being forced out of the neighborhood.'), ['pushed-out']);
assert.deepEqual(disp('Carter proposed it because eviction filings were outpacing the relief.'), ['eviction']);
assert.deepEqual(disp('A few folks who have been priced out of their old apartments are doubling up.'), ['priced-out']);
assert.deepEqual(disp('The fund is the city\'s anti-displacement program for the neighborhood.'), ['displacement']);
assert.deepEqual(disp('Families pushed out of East Oakland by the boom.'), ['pushed-out']);
assert.deepEqual(disp('"Honestly, we\'re broke and living paycheck to paycheck."'), []);
assert.deepEqual(disp('Whole blocks are living paycheck to paycheck.'), ['cant-afford']);
assert.deepEqual(disp('It is rapid gentrification, essentially.'), ['gentrification']);
// clean: sports, ordinary rent, a dislocated joint, money words that are not hardship
assert.deepEqual(disp('He was pushed out of the rotation after the trade, and the Oaks broke a four-game skid.'), []);
assert.deepEqual(disp('She displaced her shoulder in the second half.'), []);
assert.deepEqual(disp('Kendra moved up to a rent that fits the household, and the shop signed a five-year lease.'), []);
assert.deepEqual(disp('The record broke the old mark; nobody could afford to miss that game.'), []);

console.log('articleContamination.test.js PASS');
console.log('  vacuum findings:', v.findings.length);
console.log('  caldera findings:', c.findings.length);
