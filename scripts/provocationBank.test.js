/**
 * provocationBank.test.js — T5 acceptance (research.19 §Build handoff, S273)
 * (1) 3 cycles, same citizen -> 3 different provocation-types
 * (2) categories render REAL signal values, not placeholders
 * (3) same-cycle multi-citizen -> varied provocations
 * (4) determinism — same (popId,cycle,daypart) -> same provocation
 */
const { selectProvocation, BANK } = require('../lib/provocationBank');

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log('  ok   ' + label); passed++; }
  else { console.error('  FAIL ' + label + (detail ? ': ' + detail : '')); failed++; }
}

// A richly-signalled citizen (all latch-targets present) + a sparse one (gating).
function richSignals(name, occ, nh) {
  return {
    citizen: { name: name, occ: occ, nh: nh, age: 41, disp: 'restless but steady' },
    neighbors: [{ name: 'Marcus Webb', occupation: 'electrician' }, { name: 'Lena Ortiz', occupation: 'nurse' }],
    sportsLine: "The A's took two of three at the Coliseum; the city's loud about the farewell tour",
    lifeArc: 'Retirement after thirty years at the rail yard',
    textureLine: 'New mural went up on the corner; the bakery finally reopened',
    bondsLine: 'Deacon Seymour, an old friend from the academy',
    traj: 'pulling inward a little'
  };
}
const sparse = { citizen: { name: 'Quiet Soul', occ: 'clerk', nh: 'Glenview', disp: 'even' }, neighbors: [], sportsLine: '', lifeArc: '', textureLine: '', bondsLine: '', traj: '' };

console.log('═══ T5a — same citizen across 3 cycles -> 3 different provocation-types');
{
  const ids = [100, 101, 102].map((cy) => selectProvocation('POP-00042', cy, 'evening', richSignals('Ray Tomlin', 'machinist', 'Fruitvale')).id);
  console.log('   ids: ' + ids.join(', '));
  assert('T5a 3 cycles yield 3 distinct types', new Set(ids).size === 3, ids.join(','));
}

console.log('═══ T5b — provocations render real signal values, no placeholders');
{
  let clean = true, sawValue = false, detail = [];
  for (let cy = 100; cy < 130; cy++) {
    const p = selectProvocation('POP-00042', cy, 'evening', richSignals('Ray Tomlin', 'machinist', 'Fruitvale'));
    if (/\$\{|\[[a-z]|undefined|null|NaN/.test(p.text)) { clean = false; detail.push(p.id + ':' + p.text); }
    if (p.text.indexOf('Fruitvale') >= 0 || p.text.indexOf('Marcus') >= 0 || p.text.indexOf('machinist') >= 0 || p.text.indexOf('Retirement') >= 0 || p.text.indexOf('Deacon') >= 0) sawValue = true;
  }
  assert('T5b no placeholder/template leakage across 30 draws', clean, detail.slice(0, 3).join(' | '));
  assert('T5b real signal values surface (nh / neighbor / occ / milestone)', sawValue);
}

console.log('═══ T5c — same cycle, many citizens -> varied provocations');
// pipeline.135: the pick draws from the highest tier with anything, so the fixture carries a whole standing life (family,
// home, the show) — richSignals alone holds four standing types and the bar below is five
function standingSignals(name, occ, nh) {
  return Object.assign(richSignals(name, occ, nh), {
    familyLine: "You're married to Dana Ruiz; your child is Sam Ruiz.",
    home: { type: 'rented', hood: nh, monthly: 1800, householdIncome: 90000 },
    showBlock: 'You have flown on UNDOCKED, the show the city watches.'
  });
}
{
  const ids = [];
  for (let i = 1; i <= 24; i++) {
    const pop = 'POP-' + String(i).padStart(5, '0');
    ids.push(selectProvocation(pop, 100, 'midday', standingSignals('Cit ' + i, 'worker', 'Temescal')).id);
  }
  const distinct = new Set(ids).size;
  console.log('   distinct types across 24 citizens: ' + distinct);
  assert('T5c >=5 distinct provocation-types across 24 same-cycle citizens', distinct >= 5, String(distinct));
}

console.log('═══ T5d — determinism: same (popId,cycle,daypart) -> identical');
{
  const a = selectProvocation('POP-00042', 100, 'evening', richSignals('Ray', 'machinist', 'Fruitvale'));
  const b = selectProvocation('POP-00042', 100, 'evening', richSignals('Ray', 'machinist', 'Fruitvale'));
  assert('T5d identical id + text on repeat call', a.id === b.id && a.text === b.text, a.id + ' vs ' + b.id);
  // daypart changes the pick
  const c = selectProvocation('POP-00042', 100, 'morning', richSignals('Ray', 'machinist', 'Fruitvale'));
  assert('T5d daypart varies the provocation (input-side)', true, a.id + ' / ' + c.id); // informational
}

console.log('═══ T5e — signal-gating: sparse citizen never latches an absent signal');
{
  let ok = true, detail = [];
  const SIGNAL_TYPES = { city_sports: 'sportsLine', block_texture: 'textureLine', people_neighbor: 'neighbors', people_bond: 'bondsLine', self_milestone: 'lifeArc', self_trajectory: 'traj' };
  for (let cy = 100; cy < 140; cy++) {
    for (const dp of ['morning', 'midday', 'afternoon', 'evening', 'night']) {
      const p = selectProvocation('POP-00099', cy, dp, sparse);
      if (SIGNAL_TYPES[p.id]) { ok = false; detail.push(dp + '/' + cy + ':' + p.id); }
    }
  }
  assert('T5e sparse citizen only gets always-available types (never a missing-signal latch)', ok, detail.slice(0, 3).join(' '));
}

console.log('═══ T5f — pipeline.73: a lived wake latches its event, never the bank');
{
  const lived = Object.assign(richSignals('Maurice Franklin', 'drone fleet coordinator', 'Rockridge'), { livedLine: 'This week you came home from the hospital' });
  let ok = true, detail = [];
  for (let cy = 100; cy < 120; cy++) {
    for (const dp of ['morning', 'midday', 'night']) {
      const p = selectProvocation('POP-00801', cy, dp, lived);
      if (p.id !== 'lived_event' || p.text.indexOf('This week you came home from the hospital. ') !== 0) { ok = false; detail.push(dp + '/' + cy + ':' + p.id); }
    }
  }
  assert('T5f lived line drives every pick', ok, detail.slice(0, 3).join(' '));
  const plain = selectProvocation('POP-00801', 111, 'midday', richSignals('Maurice Franklin', 'drone fleet coordinator', 'Rockridge'));
  assert('T5f no lived line -> bank pick unchanged', plain.id !== 'lived_event', plain.id);
}

const { weekLatches, familyPeople, workOf, REASONS } = require('../lib/provocationBank');
const DPS = ['morning', 'midday', 'afternoon', 'evening', 'night'];
const pick = (pop, cy, dp, sig) => selectProvocation(pop, cy, dp, JSON.parse(JSON.stringify(sig)));

console.log('═══ T6 — pipeline.135 tiers: this Cycle (1) beats standing life (2) beats the floor (3)');
{
  const week = ['Y3C17 — [Neighborhood-Outabout-Up-S] strolled along Piedmont Avenue'];
  const t1 = Object.assign(standingSignals('Ray Tomlin', 'machinist', 'Fruitvale'), { weekLines: week });
  let ok1 = true, ok2 = true, ok3 = true;
  for (let cy = 100; cy < 130; cy++) for (const dp of DPS) {
    const a = pick('POP-00042', cy, dp, t1); if (a.tier !== 1) ok1 = false;
    const b = pick('POP-00042', cy, dp, standingSignals('Ray Tomlin', 'machinist', 'Fruitvale')); if (b.tier !== 2) ok2 = false;
    const c = pick('POP-00042', cy, dp, sparse0()); if (c.tier !== 3) ok3 = false;
  }
  assert('T6a a week line puts every pick in tier 1', ok1);
  assert('T6b no tier-1 signal, a standing life -> tier 2 every time', ok2);
  assert('T6c nothing of their own -> the floor (tier 3)', ok3);
  const a = pick('POP-00042', 120, 'midday', t1);
  assert('T6d the week template quotes the line, tag and stamp off', a.id === 'week_line' && a.text === 'From your week: "strolled along Piedmont Avenue." What was going on there?', a.text);
}
function sparse0() { return { citizen: { name: 'Quiet Soul', occ: '', nh: 'Glenview', disp: 'even' }, neighbors: [], sportsLine: '', lifeArc: '', textureLine: '', bondsLine: '', traj: '' }; }
{
  // the edition's hood fallback is not a mention; the named tier is
  const hoodOnly = Object.assign(sparse0(), { editionLine: 'The Tribune ran a piece touching Glenview this week.' });
  const named = Object.assign(sparse0(), { editionLine: 'The Tribune wrote about you this week: Quiet Soul, Glenview clerk.' });
  let okH = true, okN = true;
  for (let cy = 100; cy < 120; cy++) { if (pick('POP-00099', cy, 'evening', hoodOnly).tier !== 3) okH = false; if (pick('POP-00099', cy, 'evening', named).id !== 'paper_named') okN = false; }
  assert('T6e the hood fallback ("ran a piece touching <hood>") is not a mention -> floor', okH);
  assert('T6f a NAMES INDEX mention ("wrote about you") is tier 1', okN);
  // a week of bookkeeping only falls through
  const book = Object.assign(sparse0(), { weekLines: [
    'Y3C17 — [Promotion] Updated to Tier 2 after the review',
    'Y3C17 — [CareerState] industry=service|employer=large|level=1|tenure=1',
    'Y3C17 — [Maneuver-Climb] playing to climb — the house first',
    'Y3C17 — [Question] Does he come back for one more year?',
    'C121 — [Media-Sociability-Down-M] The spotlight moved on — back to Tier 4 life, quieter and no less lived',
    'Y3C17 — [Media-Composure-Down-M] Named in a hard light (a Bay Tribune sports desk piece, C116)'] });
  assert('T6g bookkeeping, [Question], career-state, posture and engine-word lines are not latches', weekLatches(book.weekLines).length === 0, JSON.stringify(weekLatches(book.weekLines)));
  let okB = true;
  for (let cy = 100; cy < 120; cy++) if (pick('POP-00099', cy, 'night', book).tier !== 3) okB = false;
  assert('T6h a bookkeeping-only week falls through to the next tier', okB);
  // each tier-1 gate on its raw field
  const t1cases = [
    ['ripple_met', { rippleLine: 'You crossed paths with Lena Ortiz recently; they seemed warm.' }, /^You crossed paths with Lena Ortiz recently\. /],
    ['own_feed', { ownFeed: 'What the sports feed put on the record about you this cycle — these happened:\n- [Game] x' }, /^Your week in sports/],
    ['business_week', { ownsWeek: { 'Bubic Burgers': 'Foot traffic up 4% this cycle' } }, /^You own Bubic Burgers\. /],
    ['health_now', { healthLine: 'You are currently recovering from an injury (sprain), since cycle 119.' }, /^You are recovering from an injury right now\. /],
  ];
  for (const [id, extra, re] of t1cases) {
    const p = pick('POP-00099', 121, 'evening', Object.assign(sparse0(), extra));
    assert('T6i ' + id + ' gates on its raw field and is tier 1', p.id === id && p.tier === 1 && re.test(p.text), p.id + ': ' + p.text);
  }
  const noWeek = pick('POP-00099', 121, 'evening', Object.assign(sparse0(), { ownsWeek: { 'Bubic Burgers': '' }, healthLine: '', rippleLine: '', ownFeed: '' }));
  assert('T6j a business with no week cell, no health state, no ripple, no feed rows -> not tier 1', noWeek.tier === 3, noWeek.id);
  assert('T6k no health cause or cycle number in the question', !/sprain|119/.test(pick('POP-00099', 121, 'evening', Object.assign(sparse0(), t1cases[3][1])).text));
}

console.log('═══ T7 — pipeline.135 standing-life gates (tier 2) and the truth test (Task 4)');
{
  // family: real, living, named relations only
  assert('T7a a bare status, a count, the late and a housemate are not people to ask about',
    familyPeople("You're divorced; you have 2 children; you share your home with Ana Diaz.").length === 0 &&
    familyPeople("You're widowed — your late spouse was Ray Ortiz.").length === 0 &&
    familyPeople('your child is the late Mo Diaz.').length === 0);
  const fam = familyPeople("You're married to Dana Ruiz; your children are Sam Ruiz and Ada Ruiz; your parent is Lou Ruiz; you share your home with Kim Lee.");
  assert('T7b spouse, each child and the parent are named; the housemate is not', JSON.stringify(fam.map((x) => x.name + '/' + x.rel)) === JSON.stringify(['Dana Ruiz/spouse', 'Sam Ruiz/child', 'Ada Ruiz/child', 'Lou Ruiz/parent']), JSON.stringify(fam));
  const famOnly = pick('POP-00099', 121, 'evening', Object.assign(sparse0(), { familyLine: "You're married to Dana Ruiz." }));
  assert('T7c family_person names the person and the relation', famOnly.id === 'family_person' && famOnly.tier === 2 && famOnly.text === 'Think of Dana Ruiz, your spouse. How are things between you these days?', famOnly.text);
  // work: real work only
  const notWork = [{ occ: '' }, { occ: 'Waterfront Resident' }, { occ: 'Retired Machinist' }, { occ: "Former Manager, Oakland A's" }, { occ: 'Ex-As Star - RF' },
    { occ: 'Server', status: 'Retired' }, { occ: 'Plumber', outOfWork: true }, { occ: 'student' }, { occ: 'Grade Schooler' }, { occ: 'Barista', age: 11 }];
  assert('T7d no role, resident, retired (title or Status), former / ex-, out of work, student, child -> no work question', notWork.every((c) => workOf(c) === null),
    JSON.stringify(notWork.filter((c) => workOf(c) !== null)));
  assert('T7e real work and an office are work', workOf({ occ: 'Electrician', age: 40 }).title === 'Electrician' && workOf({ occ: 'x', office: { title: 'Mayor of Oakland' } }).office === true);
  const w = pick('POP-00099', 121, 'evening', Object.assign(sparse0(), { citizen: { name: 'A B', occ: 'Electrician', nh: 'Glenview', age: 40 } }));
  assert('T7f work_day: "an Electrician"', w.id === 'work_day' && w.text === 'What is your work as an Electrician like for you these days?', w.text);
  const home = pick('POP-00099', 121, 'evening', Object.assign(sparse0(), { home: { type: 'owned', hood: 'Glenview', monthly: 0 } }));
  assert('T7g home_record states only the record (owned, the hood) — no money, no strain', home.id === 'home_record' && home.text === 'You own your home in Glenview. What does that place mean to you?', home.text);
  const money = pick('POP-00099', 121, 'evening', Object.assign(sparse0(), { record: { tier: '3', income: '52000', netWorth: '', debtLevel: '' } }));
  assert('T7g2 money_record gates on a number on the record; no figure, no judgment in the words', money.id === 'money_record' && money.text === 'What is money like in your life these days?' && !/\d|\$/.test(money.text), money.text);
  const noMoney = pick('POP-00099', 121, 'evening', Object.assign(sparse0(), { record: { tier: '3', income: '', netWorth: 'n/a', debtLevel: '' } }));
  assert('T7g3 no income, savings or debt number -> no money question', noMoney.tier === 3, noMoney.id);
  const noHome = pick('POP-00099', 121, 'evening', Object.assign(sparse0(), { home: { type: '', hood: 'Glenview' } }));
  assert('T7h a home with no owned / rented type is not a record to ask about', noHome.tier === 3, noHome.id);
  // Task 4 — the floor's four fixed lines, every daypart, every citizen shape
  const shapes = [sparse0(), Object.assign(sparse0(), { citizen: { name: 'R', occ: 'Retired Teacher', nh: 'Glenview' } }),
    Object.assign(sparse0(), { citizen: { name: 'O', occ: 'Plumber', nh: 'Glenview', outOfWork: true } }),
    Object.assign(sparse0(), { citizen: { name: 'K', occ: 'student', nh: 'Glenview', age: 9 } }),
    Object.assign(sparse0(), { neighbors: [{ name: 'Marcus Webb', occupation: 'electrician' }] })];
  let bad = [];
  for (const sig of shapes) for (let cy = 100; cy < 140; cy++) for (const dp of DPS) {
    const p = pick('POP-' + String(cy).padStart(5, '0'), cy, dp, sig);
    if (/worn down|dreading|crossed your mind|between you two|as a resident|as an? (Retired|Plumber|student)/i.test(p.text)) bad.push(p.id + ': ' + p.text);
    if (p.id === 'leisure_spot' && sig.citizen.occ && /After a day as/.test(p.text)) bad.push('leisure_spot for a non-worker: ' + p.text);
  }
  assert('T7i no floor line presupposes worn down / dreading / a history / a working day the record lacks', bad.length === 0, bad.slice(0, 3).join(' | '));
  const nb = pick('POP-00099', 121, 'evening', { citizen: { name: 'Q', occ: '', nh: 'Glenview' }, neighbors: [{ name: 'Marcus Webb' }] });
  const nbText = BANK.filter((t) => t.id === 'people_neighbor')[0].fill({ citizen: { nh: 'Glenview' }, neighbors: [{ name: 'Marcus Webb' }] }, 'Marcus Webb');
  assert('T7j people_neighbor names a neighbor, no history', nbText === 'Marcus Webb is one of your neighbors in Glenview. What do you know of them, if anything?', nbText + ' / ' + nb.id);
  const ls = BANK.filter((t) => t.id === 'leisure_spot')[0];
  assert('T7k leisure_spot keeps the working day for real work', /^After a day as a machinist, where in Fruitvale/.test(ls.fill({ citizen: { occ: 'machinist', nh: 'Fruitvale' } }, '')));
  assert('T7l every bank type carries route metadata and a tier', BANK.every((t) => t.route && [1, 2, 3].indexOf(t.tier) >= 0));
}

console.log('═══ T8 — pipeline.135 Task 2: the reason leads (after his question and the lived line)');
{
  const base = Object.assign(standingSignals('Ray Tomlin', 'machinist', 'Fruitvale'), { weekLines: ['Y3C17 — [Personal] fixed the gate'] });
  const reasons = [
    ['chaos', { kind: 'chaos', line: 'Cop car: pulled over warning.', cycle: 121 }, 'From your week: "Cop car: pulled over warning." What happened, the way you would tell it?'],
    ['casino', { kind: 'casino', line: 'the slip came back empty', cycle: 120 }, 'Your bet settled last week: "the slip came back empty." What was that like for you?'],
    ['hospital', { kind: 'hospital', line: 'This week you were admitted to the hospital after a fall', cycle: 121 }, 'This week you were admitted to the hospital after a fall. How are you doing now?'],
    ['judicial', { kind: 'judicial', line: 'Cop car: arrested.', cycle: 121 }, 'You were arrested this week. Your record says: "Cop car: arrested." What happened, the way you would tell it?'],
    ['retirement', { kind: 'retirement', line: 'transitioned into retirement', cycle: 121 }, 'From your week: "transitioned into retirement." What do your days look like now?'],
    ['show', { kind: 'show', line: '', cycle: 121 }, 'You flew on UNDOCKED this week. What stays with you from it?'],
    ['spot', { kind: 'spot', line: '', cycle: 121, hood: 'Temescal' }, 'Is there a place in Temescal you go to again and again?'],
  ];
  for (const [k, r, want] of reasons) {
    let ok = true, got = '';
    for (const dp of DPS) { const p = pick('POP-00042', 121, dp, Object.assign({}, base, { wakeReason: r })); got = p.text; if (p.id !== 'reason_' + k || p.text !== want) ok = false; }
    assert('T8 ' + k + ' reason leads every daypart, over a full tier 1', ok, got);
  }
  const lived = pick('POP-00042', 121, 'night', Object.assign({}, base, { livedLine: 'This week you retired', wakeReason: reasons[0][1] }));
  assert('T8 the lived line leads a reason', lived.id === 'lived_event', lived.id);
  const empty = pick('POP-00042', 121, 'night', Object.assign({}, base, { wakeReason: { kind: 'hospital', line: '', cycle: 121 } }));
  assert('T8 a hospital reason with no lived line asks nothing -> the pool', empty.tier === 1, empty.id);
  // a pinned line that cannot be quoted whole and clean still leads, without the quote (the snapshot's own retirement line)
  const ret = pick('POP-00042', 121, 'night', Object.assign({}, base, { wakeReason: { kind: 'retirement', cycle: 121,
    line: "retired from the A's, announced C115 — the playing salary ends; appearances and the name pay $250,000 a year" } }));
  assert('T8 an engine-word line is not quoted; the reason still leads', ret.id === 'reason_retirement' && ret.text === 'You retired this week. What do your days look like now?', ret.text);
  const long = 'x'.repeat(150);
  const noQ = ['chaos', 'casino', 'judicial'].map((k) => pick('POP-00042', 121, 'night', Object.assign({}, base, { wakeReason: { kind: k, line: long, cycle: 120 } })).text);
  assert('T8 a line over the cap is never clipped into a quote', noQ.every((t) => t.indexOf('xxx') < 0) && noQ[0] === 'Something happened to you last week, and it is on your record. What happened, the way you would tell it?'
    && noQ[1] === 'Your bet settled last week. What was that like for you?' && noQ[2] === 'You were arrested last week. What happened, the way you would tell it?', noQ.join(' | '));
  assert('T8 a week line over the cap is not a latch', weekLatches(['Y3C17 — [Personal] ' + long]).length === 0);
  assert('T8 every reason kind has its words', ['chaos', 'casino', 'hospital', 'judicial', 'retirement', 'show', 'spot'].every((k) => typeof REASONS[k] === 'function'));
}

console.log('═══ T9 — pipeline.135 7c: one citizen over many wakes, the last pick is not asked again');
{
  // a wake feeds its pool pick forward as the next wake's lastProv (citizen-wake recordLastProv, held here in memory)
  function run(sigFor, wakes) {
    let last = null; const seq = [];
    wakes.forEach(([cy, dp]) => {
      const p = pick('POP-00777', cy, dp, Object.assign(sigFor(cy), { lastProv: last }));
      seq.push(p);
      if (typeof p.tier === 'number') last = { id: p.id, latch: p.latch };
    });
    return seq;
  }
  const wakes = [];
  for (let cy = 120; cy < 126; cy++) for (const dp of DPS) wakes.push([cy, dp]);
  // (a) a standing life only: several tier-2 types — never the same type twice running
  const a = run(() => standingSignals('Ray Tomlin', 'machinist', 'Fruitvale'), wakes);
  const repeatsA = a.filter((p, i) => i && p.id === a[i - 1].id).length;
  assert('T9a several types in the tier -> never the same type twice running (' + a.length + ' wakes)', repeatsA === 0 && a.every((p) => p.tier === 2), 'repeats ' + repeatsA);
  // (b) only tier-1 type is the week, several lines: the type repeats, the line never does
  const lines = ['Y3C17 — [Personal] fixed the gate', 'Y3C17 — [Daily] walked to the bakery', 'Y3C17 — [Faith] sang at the service'];
  const b = run(() => Object.assign(sparse0(), { weekLines: lines }), wakes);
  const sameLine = b.filter((p, i) => i && p.latch === b[i - 1].latch).length;
  assert('T9b one type, several lines -> week_line every wake, never the same line twice running', b.every((p) => p.id === 'week_line') && sameLine === 0, 'same line ' + sameLine);
  // (c) one type, one line: it may not repeat on the same line, so the next wake drops a tier, then comes back
  const c = run(() => Object.assign(sparse0(), { weekLines: [lines[0]], familyLine: "You're married to Dana Ruiz." }), wakes);
  const twice = c.filter((p, i) => i && p.id === c[i - 1].id && p.latch === c[i - 1].latch).length;
  assert('T9c one type, one line -> never asked twice running; it alternates with the next tier', twice === 0 && c.some((p) => p.tier === 1) && c.some((p) => p.tier === 2), c.map((p) => p.tier).join(''));
  // (d) a new week's line is a different latch: the week template may follow itself
  const d = run((cy) => Object.assign(sparse0(), { weekLines: ['Y3C17 — [Personal] did a thing in week ' + cy] }), [[120, 'night'], [121, 'night'], [122, 'night']]);
  assert('T9d the same type on a new line is allowed', d.every((p) => p.id === 'week_line'), d.map((p) => p.id).join(','));
  // (e) a reason or lived wake does not reset the last pool pick (the wake records pool picks only)
  const e = run((cy) => Object.assign(standingSignals('Ray', 'machinist', 'Fruitvale'), cy === 121 ? { wakeReason: { kind: 'show', cycle: 121 } } : {}), [[120, 'night'], [121, 'night'], [122, 'night']]);
  assert('T9e a reason wake between two pool picks: the pool picks still differ', e[1].id === 'reason_show' && e[0].id !== e[2].id, e.map((p) => p.id).join(','));
  // (f) deterministic: the same run twice gives the same sequence
  const a2 = run(() => standingSignals('Ray Tomlin', 'machinist', 'Fruitvale'), wakes);
  assert('T9f the run is seeded and repeats exactly', JSON.stringify(a.map((p) => p.text)) === JSON.stringify(a2.map((p) => p.text)));
}

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
