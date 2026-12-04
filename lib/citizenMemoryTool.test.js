/**
 * citizenMemoryTool.test.js — pipeline.124: the whole week in the wake's life block, and the citizen's search of their
 * own memory (bound to their POPID in code; unavailable said as unavailable).
 *
 * Run: node lib/citizenMemoryTool.test.js
 */
const { weekLinesFrom, shownLifeOf, lifeTailOf, simTag, WEEK_CAP } = require('./wakePerception');
const mt = require('./citizenMemoryTool');

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}

const S = simTag(118);   // Y3C14
const H = ['Timestamp', 'POPID', 'Name', 'EventTag', 'EventText', 'Neighborhood', 'Cycle', 'PlaceId', 'WithPopId'];
const row = (pop, tag, text, cyc) => ['t', pop, 'n', tag, text, 'hood', cyc, '', ''];

console.log('Test 1: the week from the cell and the log');
const life = [
  'Y3C2 — [Wedding] married Ana at the chapel',
  'Y3C13 — [Daily] fed the cat',
  `${S} — [Daily-Warmth-Up-S] covered a friend's tab`,
  `${S} — [Money-Composure-Up-M] got a raise`,
  'C118 — [Graduation] finished the course',
];
const rows = [H,
  row('POP-00009', 'Daily-Warmth-Up-S|when:evening', "covered a friend's tab [rivalry active]", 118),   // the cell has it
  row('POP-00009', 'Business-Gain', 'Corner Shop returned $900 to the line this week', 118),           // the cell lacks it
  row('POP-00009', 'CareerState', 'industry=service|employer=large|level=1|careerMod=0.92', 118),     // a data string
  row('POP-00009', 'Daily', 'walked the dog', 117),                                                     // another Cycle
  row('POP-00010', 'Daily', 'someone else', 118),                                                       // another citizen
];
const week = weekLinesFrom(rows, 'pop-00009', 118, life);
assert('cell lines of the Cycle, both stamp spellings', week.includes(`${S} — [Money-Composure-Up-M] got a raise`) && week.includes('C118 — [Graduation] finished the course'));
assert('older Cycles not in the week', !week.some((l) => l.includes('fed the cat') || l.includes('married')));
assert('a log line the cell lacks joins, stamped as the cell stamps', week.includes(`${S} — [Business-Gain] Corner Shop returned $900 to the line this week`));
assert('a line the cell holds is not doubled', week.filter((l) => l.includes("covered a friend's tab")).length === 1);
assert('no engine-words filter: a data line rides as the record wrote it', week.some((l) => l.includes('[CareerState] industry=')));
assert('another Cycle / another citizen in the log stays out', !week.some((l) => l.includes('walked the dog') || l.includes('someone else')));
assert('no log rows = the cell\'s week', weekLinesFrom(null, 'POP-00009', 118, life).length === 3);
assert('no Cycle = no week', weekLinesFrom(rows, 'POP-00009', 0, life).length === 0);
const many = Array.from({ length: 40 }, (_, i) => `${S} — [Daily] moment ${i}`);
const capped = weekLinesFrom(null, 'POP-00009', 118, many);
assert('a week over the cap keeps the newest', capped.length === WEEK_CAP && capped[capped.length - 1].endsWith('moment 39'));
const fullLog = [H].concat(Array.from({ length: 10 }, (_, i) => row('POP-00009', 'Daily', 'log moment ' + i, 118)));
const full = weekLinesFrom(fullLog, 'POP-00009', 118, many);
assert('over the cap, the cell\'s lines are kept before the log\'s', full.length === WEEK_CAP && !full.some((l) => l.includes('log moment')));

console.log('Test 2: the shown block');
const tail = lifeTailOf(life);
const shown = shownLifeOf(tail, life, week).split('\n');
assert('the old salient line the tail kept stays', shown.includes('Y3C2 — [Wedding] married Ana at the chapel'));
assert('every week line shown once', week.every((l) => shown.filter((x) => x === l).length === 1));
assert('cell order kept; log-only lines after', shown.indexOf('Y3C2 — [Wedding] married Ana at the chapel') < shown.indexOf(`${S} — [Money-Composure-Up-M] got a raise`)
  && shown.findIndex((l) => l.includes('Corner Shop')) > shown.indexOf('C118 — [Graduation] finished the course'));
assert('no week = the tail unchanged', shownLifeOf(tail, life, []) === tail);
assert('applied twice = the same block', shownLifeOf(shown.join('\n'), life, week) === shown.join('\n'));
const twin = [`${S} — [Daily] fed the cat`, `${S} — [Daily] fed the cat`];
assert('two identical cell lines are two events: both stay', shownLifeOf(lifeTailOf(twin), twin, weekLinesFrom(null, 'POP-00009', 118, twin)).split('\n').length === 2);

console.log('Test 3: the memory tool');
const calls = [];
const fakePage = (over) => Object.assign({
  searchPage_: async (pop, q) => { calls.push(['search', pop, q]); return { results: [
    { content: 'I keep thinking about the raise', metadata: { cycle: 117, type: 'reflection' } },
    { content: 'Who keeps leaving the gate open?', metadata: { cycle: 117, type: 'tension' } },
  ] }; },
  recentPage_: async (pop) => { calls.push(['recent', pop]); return { results: [
    { content: 'The course is done. Finally.', metadata: { cycle: 118, type: 'reflection' } },
    { content: 'UNDOCKED night', metadata: { cycle: 118, type: 'show' } },
  ] }; },
}, over || {});

(async () => {
  const exec = mt.executor('POP-00009', { page: fakePage() });
  const out = await exec('search_my_memory', { query: 'the raise', popId: 'POP-00010' });
  assert('every read is on the bound citizen, whatever the model passes', calls.length === 2 && calls.every((c) => c[1] === 'POP-00009'), JSON.stringify(calls));
  assert('a search hit comes back with its Cycle', out.includes('(Cycle 117) I keep thinking about the raise'));
  assert('the newest entries ride beside it', out.includes('(Cycle 118) The course is done. Finally.'));
  assert('open questions and show records are left out', !out.includes('gate open') && !out.includes('UNDOCKED'));
  assert('fenced', out.includes('citizen-page:POP-00009'));
  const again = await exec('search_my_memory', { query: 'the course' });
  assert('a second search does not repeat the newest entries', !again.includes('Your newest entries:') && again.includes('I keep thinking about the raise'));
  const third = await exec('search_my_memory', { query: 'the gate' });
  assert('the last allowed search says it is the last', third.endsWith(mt.LAST_LINE));
  const fourth = await exec('search_my_memory', { query: 'more' });
  assert('a search past the allowance is not run', fourth === mt.LAST_LINE && calls.filter((c) => c[0] === 'search').length === 3);
  assert('past the allowance, any call is answered with the last line', (await exec('sheet_read', { tab: 'Simulation_Ledger' })) === mt.LAST_LINE);
  const fresh = mt.executor('POP-00009', { page: fakePage() });
  assert('another tool name is refused and spends a search', (await fresh('sheet_read', {})).startsWith('unknown tool')
    && (await fresh('sheet_read', {})).startsWith('unknown tool') && (await fresh('sheet_read', {})).endsWith(mt.LAST_LINE));
  const seen = [];
  const skip = mt.executor('POP-00009', { page: fakePage({ recentPage_: async (pop, n, o) => { seen.push(o); return { results: [] }; }, searchPage_: async (pop, q, n, o) => { seen.push(o); return { results: [] }; } }) });
  await skip('search_my_memory', { query: 'x' });
  assert('both reads skip open questions, shows and office lines at the store', seen.length === 2 && seen.every((o) => o && JSON.stringify(o.skipTypes) === JSON.stringify(mt.SKIP_TYPES)));

  const down = mt.executor('POP-00009', { page: fakePage({ searchPage_: async () => ({ error: '[err] 500' }), recentPage_: async () => ({ error: '[err] 500' }) }) });
  assert('both reads failed = unavailable, not empty', (await down('search_my_memory', { query: 'x' })) === 'Your memory is unavailable right now.');
  const thrown = mt.executor('POP-00009', { page: fakePage({ searchPage_: async () => { throw new Error('down'); } }) });
  assert('a thrown read = unavailable', (await thrown('search_my_memory', { query: 'x' })) === 'Your memory is unavailable right now.');
  const half = mt.executor('POP-00009', { page: fakePage({ searchPage_: async () => ({ error: '[err] 500' }) }) });
  const h = await half('search_my_memory', { query: 'x' });
  assert('search down, newest up: says the search is down and gives the newest', h.includes('search of your memory is unavailable') && h.includes('The course is done'));
  const none = mt.executor('POP-00009', { page: fakePage({ searchPage_: async () => ({ results: [] }), recentPage_: async () => ({ results: [] }) }) });
  const n = await none('search_my_memory', { query: 'the lake' });
  assert('an empty page answers so', n.includes('Nothing in your memory on "the lake"'));
  assert('an empty result carries no fence note', !n.includes('memory-context') && !/System note/.test(n));
  assert('one tool, its name and a query only', mt.TOOL.function.name === 'search_my_memory' && Object.keys(mt.TOOL.function.parameters.properties).join() === 'query');
  assert('reasoning off, the voice cap kept', JSON.stringify(mt.modelSettings('openai/gpt-6-luna', 260)) === '{"maxTokens":260,"body":{"reasoning":{"enabled":false}}}');

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
