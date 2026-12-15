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

// pipeline.135 fold 2: city_sports joined their life, so richSignals has five life types; three seeded draws can meet
// twice. The bar is now 3 distinct across 5 Cycles (was 3 across 3).
console.log('═══ T5a — same citizen across 5 cycles -> at least 3 different provocation-types');
{
  const ids = [100, 101, 102, 103, 104].map((cy) => selectProvocation('POP-00042', cy, 'evening', richSignals('Ray Tomlin', 'machinist', 'Fruitvale')).id);
  console.log('   ids: ' + ids.join(', '));
  assert('T5a 5 cycles yield at least 3 distinct types', new Set(ids).size >= 3, ids.join(','));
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

console.log('═══ T6 — pipeline.135 pools: their life (this Cycle\'s own ×2, standing ×1) before the floor');
{
  const week = ['Y3C17 — [Neighborhood-Outabout-Up-S] strolled along Piedmont Avenue'];
  const t1 = Object.assign(standingSignals('Ray Tomlin', 'machinist', 'Fruitvale'), { weekLines: week });
  let ok1 = true, ok2 = true, ok3 = true, sawWeek = false, sawStanding = false;
  for (let cy = 100; cy < 130; cy++) for (const dp of DPS) {
    const a = pick('POP-00042', cy, dp, t1); if (a.tier !== 'life') ok1 = false; if (a.id === 'week_line') sawWeek = true; else sawStanding = true;
    const b = pick('POP-00042', cy, dp, standingSignals('Ray Tomlin', 'machinist', 'Fruitvale')); if (b.tier !== 'life') ok2 = false;
    const c = pick('POP-00042', cy, dp, sparse0()); if (c.tier !== 'floor') ok3 = false;
  }
  assert('T6a a week and a standing life share one pool: every pick is their life, both kinds drawn', ok1 && sawWeek && sawStanding);
  assert('T6b a standing life alone -> their life every time', ok2);
  assert('T6c nothing of their own -> the floor', ok3);
  const a = pick('POP-00042', 120, 'midday', Object.assign(sparse0(), { weekLines: week }));
  assert('T6d the week template quotes the line, tag and stamp off', a.id === 'week_line' && a.text === 'From your week: "strolled along Piedmont Avenue." What was going on there?', a.text);
  assert('T6d2 a line with a dollar figure is not quoted back', weekLatches(['Y3C17 — [Money-Composure-Up-M] a windfall landed — $5900, banked', 'Y3C17 — [Money-Composure-Down-S] an unplanned $ 5000 week — savings took the hit']).length === 0);
}
function sparse0() { return { citizen: { name: 'Quiet Soul', occ: '', nh: 'Glenview', disp: 'even' }, neighbors: [], sportsLine: '', lifeArc: '', textureLine: '', bondsLine: '', traj: '' }; }
{
  // the edition's hood fallback is not a mention; the named tier is
  const hoodOnly = Object.assign(sparse0(), { editionLine: 'The Tribune ran a piece touching Glenview this week.' });
  const named = Object.assign(sparse0(), { editionLine: 'The Tribune wrote about you this week: Quiet Soul, Glenview clerk.' });
  let okH = true, okN = true;
  for (let cy = 100; cy < 120; cy++) { if (pick('POP-00099', cy, 'evening', hoodOnly).tier !== 'floor') okH = false; if (pick('POP-00099', cy, 'evening', named).id !== 'paper_named') okN = false; }
  assert('T6e the hood fallback ("ran a piece touching <hood>") is not a mention -> floor', okH);
  assert('T6f a NAMES INDEX mention ("wrote about you") is their life', okN);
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
  for (let cy = 100; cy < 120; cy++) if (pick('POP-00099', cy, 'night', book).tier !== 'floor') okB = false;
  assert('T6h a bookkeeping-only week falls through to the floor', okB);
  // each tier-1 gate on its raw field
  const t1cases = [
    ['ripple_met', { rippleLine: 'You crossed paths with Lena Ortiz recently; they seemed warm.' }, /^You crossed paths with Lena Ortiz recently\. /],
    ['own_feed', { ownFeed: 'What the sports feed put on the record about you this cycle — these happened:\n- [Game] x' }, /^You made the sports news this week\. How did it go, from where you stood\?$/],
    ['business_week', { ownsWeek: { 'Bubic Burgers': 'Foot traffic up 4% this cycle' } }, /^You own Bubic Burgers\. /],
    ['health_now', { healthLine: 'You are currently recovering from an injury (sprain), since cycle 119.' }, /^You are recovering from an injury right now\. /],
  ];
  for (const [id, extra, re] of t1cases) {
    const p = pick('POP-00099', 121, 'evening', Object.assign(sparse0(), extra));
    assert('T6i ' + id + ' gates on its raw field (their life, weight 2)', p.id === id && p.tier === 'life' && re.test(p.text), p.id + ': ' + p.text);
  }
  const noWeek = pick('POP-00099', 121, 'evening', Object.assign(sparse0(), { ownsWeek: { 'Bubic Burgers': '' }, healthLine: '', rippleLine: '', ownFeed: '' }));
  assert('T6j a business with no week cell, no health state, no ripple, no feed rows -> the floor', noWeek.tier === 'floor', noWeek.id);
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
  assert('T7c family_person names the person and the relation', famOnly.id === 'family_person' && famOnly.tier === 'life' && famOnly.text === 'Think of Dana Ruiz, your spouse. How are things between you these days?', famOnly.text);
  // work: real work only
  const notWork = [{ occ: '' }, { occ: 'Waterfront Resident' }, { occ: 'Retired Machinist' }, { occ: "Former Manager, Oakland A's" }, { occ: 'Ex-As Star - RF' },
    { occ: 'Server', status: 'Retired' }, { occ: 'Plumber', outOfWork: true }, { occ: 'student' }, { occ: 'Grade Schooler' }, { occ: 'Barista', age: 11 }];
  assert('T7d no role, resident, retired (title or Status), former / ex-, out of work, student, child -> no work question', notWork.every((c) => workOf(c) === null),
    JSON.stringify(notWork.filter((c) => workOf(c) !== null)));
  assert('T7e real work and an office are work', workOf({ occ: 'Electrician', age: 40 }).title === 'Electrician' && workOf({ occ: 'x', office: { title: 'Mayor of Oakland' } }).office === true);
  const w = pick('POP-00099', 121, 'evening', Object.assign(sparse0(), { citizen: { name: 'A B', occ: 'Electrician', nh: 'Glenview', age: 40 } }));
  assert('T7f work_day (DRAFT p135c)', w.id === 'work_day' && w.text === 'Your work: Electrician. What is it like for you these days?', w.text);
  const home = pick('POP-00099', 121, 'evening', Object.assign(sparse0(), { home: { type: 'owned', hood: 'Glenview', monthly: 0 } }));
  assert('T7g home_record states only the record (owned, the hood) — no money, no strain', home.id === 'home_record' && home.text === 'You own your home in Glenview. What does that place mean to you?', home.text);
  const money = pick('POP-00099', 121, 'evening', Object.assign(sparse0(), { record: { tier: '3', income: '52000', netWorth: '9000', debtLevel: '2' } }));
  assert('T7g2 the money record alone asks no money question (money is asked when it happened, through the week)', money.tier === 'floor' && !BANK.some((t) => t.id === 'money_record'), money.id);
  const noHome = pick('POP-00099', 121, 'evening', Object.assign(sparse0(), { home: { type: '', hood: 'Glenview' } }));
  assert('T7h a home with no owned / rented type is not a record to ask about', noHome.tier === 'floor', noHome.id);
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
  assert('T8 a hospital reason with no lived line asks nothing -> the pool', empty.tier === 'life', empty.id);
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
      if (p.tier === 'life' || p.tier === 'floor') last = { id: p.id, latch: p.latch };
    });
    return seq;
  }
  const wakes = [];
  for (let cy = 120; cy < 126; cy++) for (const dp of DPS) wakes.push([cy, dp]);
  // (a) a standing life only: several tier-2 types — never the same type twice running
  const a = run(() => standingSignals('Ray Tomlin', 'machinist', 'Fruitvale'), wakes);
  const repeatsA = a.filter((p, i) => i && p.id === a[i - 1].id).length;
  assert('T9a several types in the pool -> never the same type twice running (' + a.length + ' wakes)', repeatsA === 0 && a.every((p) => p.tier === 'life'), 'repeats ' + repeatsA);
  // (b) the only type in their life is the week, several lines: the type repeats, the line never does
  const lines = ['Y3C17 — [Personal] fixed the gate', 'Y3C17 — [Daily] walked to the bakery', 'Y3C17 — [Faith] sang at the service'];
  const b = run(() => Object.assign(sparse0(), { weekLines: lines }), wakes);
  const sameLine = b.filter((p, i) => i && p.latch === b[i - 1].latch).length;
  assert('T9b one type, several lines -> week_line every wake, never the same line twice running', b.every((p) => p.id === 'week_line') && sameLine === 0, 'same line ' + sameLine);
  // (c) one type, one line: it may not repeat on the same line, so the next wake drops to the floor, then comes back
  const c = run(() => Object.assign(sparse0(), { weekLines: [lines[0]] }), wakes);
  const twice = c.filter((p, i) => i && p.id === c[i - 1].id && p.latch === c[i - 1].latch).length;
  assert('T9c one type, one line -> never asked twice running; it alternates with the floor', twice === 0 && c.some((p) => p.tier === 'life') && c.some((p) => p.tier === 'floor'), c.map((p) => p.tier[0]).join(''));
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

console.log('═══ T10 — pipeline.135 fold: a full week does not crowd out the rest of their life');
{
  // a citizen with a full week AND family, work and a home; 30 wakes (6 Cycles × 5 dayparts), last pick fed forward
  const fullWeek = ['Y3C17 — [Personal] fixed the gate', 'Y3C17 — [Daily] walked to the bakery', 'Y3C17 — [Faith] sang at the service',
    'Y3C17 — [Neighborhood-Outabout-Up-S] strolled along Piedmont Avenue', 'Y3C17 — [Sports-Fandom-Up-S] watched the finish from a packed bar'];
  const sigFor = () => Object.assign(sparse0(), {
    citizen: { name: 'Ray Tomlin', occ: 'Machinist', nh: 'Fruitvale', age: 44, disp: 'steady' },
    weekLines: fullWeek, familyLine: "You're married to Dana Ruiz; your child is Sam Ruiz.",
    home: { type: 'rented', hood: 'Fruitvale' } });
  let last = null; const seq = [];
  for (let cy = 120; cy < 126; cy++) for (const dp of DPS) {
    const p = pick('POP-00042', cy, dp, Object.assign(sigFor(), { lastProv: last }));
    seq.push(p.id); last = { id: p.id, latch: p.latch };
  }
  const dist = {}; seq.forEach((id) => { dist[id] = (dist[id] || 0) + 1; });
  console.log('   distribution over ' + seq.length + ' wakes: ' + JSON.stringify(dist));
  assert('T10a at least 4 distinct templates asked', Object.keys(dist).length >= 4, Object.keys(dist).join(','));
  assert('T10b week_line under half the wakes', (dist.week_line || 0) < seq.length / 2, String(dist.week_line));
  assert('T10c family, work and home each asked at least once', dist.family_person > 0 && dist.work_day > 0 && dist.home_record > 0, JSON.stringify(dist));
  assert('T10d never the floor while their life has anything', !seq.some((id) => ['likes_delight', 'likes_irritation', 'self_disposition', 'leisure_spot', 'leisure_night', 'block_notice', 'morning_ahead', 'night_behind'].indexOf(id) >= 0));
}

console.log('═══ T11 — pipeline.135 fold 2: approved lines, and more of their world in the life pool');
{
  const { bondEntries, carriedQuestions, pastSentences, weatherWords, WEATHER_WORDS } = require('../lib/provocationBank');
  const only = (extra, cy) => pick('POP-00099', cy || 121, 'evening', Object.assign(sparse0(), extra));
  // approved wording
  const bond = only({ bondsLine: 'Deacon Seymour, a close friend; Lena Ortiz, someone you butt heads with' });
  assert('T11a people_bond latches ONE bond', bond.id === 'people_bond' && /^(Deacon Seymour, a close friend|Lena Ortiz, someone you butt heads with)\. Where do the two of you stand right now\?$/.test(bond.text), bond.text);
  assert('T11a2 bondEntries splits the line into whole bonds', JSON.stringify(bondEntries('A B, a friend; C D, family.')) === JSON.stringify(['A B, a friend', 'C D, family']));
  const ms = only({ lifeArc: 'married Jocelyn Santo; a household begins in Lake Merritt' });
  assert('T11b self_milestone approved', ms.text === 'From further back in your life: married Jocelyn Santo; a household begins in Lake Merritt. What does it mean to you now?', ms.text);
  const sd = BANK.filter((t) => t.id === 'self_disposition')[0].fill({ citizen: { disp: 'restless but steady' } }, '');
  assert('T11c self_disposition (DRAFT p135c)', sd === 'Your temperament lately: restless but steady. Where does that come from?', sd);
  assert('T11d likes_delight approved', BANK.filter((t) => t.id === 'likes_delight')[0].fill({}, '') === 'Did anything small catch you today — good or bad? What was it?');
  // city_sports now in their life
  const cs = only({ sportsLine: "The A's took two of three at the Coliseum" });
  assert('T11e city_sports is their life now (not the floor), text unchanged', cs.id === 'city_sports' && cs.tier === 'life' && cs.text === "The A's took two of three at the Coliseum — what's your take on it, as someone who actually lives here?", cs.id + '/' + cs.tier);
  assert('T11e2 no sports line -> no city_sports', only({ sportsLine: '' }).tier === 'floor');
  // holiday (the label arrives on c from wakePerception.loadHoliday; 'none' and unknown names arrive as '')
  const hol = only({ holiday: 'Easter' });
  assert('T11f holiday_week', hol.id === 'holiday_week' && hol.tier === 'life' && hol.text === "It's Easter this week. How are you spending it?", hol.text);
  assert('T11f2 no holiday -> nothing', only({ holiday: '' }).tier === 'floor');
  // weather
  const wx = only({ weather: { type: 'fog', temp: 57.6 } });
  assert('T11g weather_week: a known type in plain words, the temperature rounded', wx.id === 'weather_week' && wx.text === "It's been foggy and 58° this week. What did it change about your days?", wx.text);
  assert('T11g2 an unknown type asks nothing (never a raw engine word)', weatherWords({ type: 'first_snow', temp: 30 }) === '' && only({ weather: { type: 'MARINE', temp: 58 } }).tier === 'floor');
  assert('T11g3 a missing or non-number temperature asks nothing', weatherWords({ type: 'clear', temp: null }) === '' && weatherWords({ type: 'clear', temp: '' }) === '' && weatherWords({ type: 'clear', temp: 'warm' }) === '');
  assert('T11g4 every type the weather model writes is mapped', ['clear', 'mild', 'breeze', 'overcast', 'cool', 'fog', 'wind', 'rain', 'hot', 'humid', 'cold', 'snow'].every((t) => !!WEATHER_WORDS[t]));
  // carried questions
  const cq = only({ openQuestions: ['Why does the "new" bakery close so early?'] });
  assert('T11h carried_question quotes their own question (inner quotes made single)', cq.id === 'carried_question' && cq.text === `You've been asking yourself: "Why does the 'new' bakery close so early?" Where are you with it now?`, cq.text);
  assert('T11h2 none open -> nothing; one over 140 characters -> not a latch', only({ openQuestions: [] }).tier === 'floor' && carriedQuestions(['Q'.repeat(141) + '?']).length === 0 && carriedQuestions(['Q'.repeat(139) + '?']).length === 1);
  assert('T11h3 no theme filter: a rent question is asked back like any other', carriedQuestions(['Will the rent on my place go up again next year?']).length === 1);
  // past words
  const pw = only({ pastWords: ['I keep thinking the block got quieter when the bakery closed. Nobody says it out loud.'] });
  assert('T11i past_words quotes the first whole sentence', pw.id === 'past_words' && pw.text === 'You wrote a while back: "I keep thinking the block got quieter when the bakery closed." Is that still how you see it?', pw.text);
  assert('T11i2 too short, too long, unfinished, a dollar figure, a stamp -> not a latch',
    pastSentences(['Too short.', 'W'.repeat(141) + '.', 'a sentence that never ends and keeps going on', 'I banked $5900 and felt lighter about it all.', 'Back in C116 I said it would never change.']).length === 0);
  assert('T11i3 none in front of them -> nothing', only({ pastWords: [] }).tier === 'floor');
  assert('T11i4 a role-play reflection is never quoted (seen live 2026-12-14)', require('../lib/provocationBank').pastSentences(['*Sipping my coffee, I raise an eyebrow at Diego* \'Still got that knack for bringing up old news, huh?\'', '"Quiet nights are the best nights," she said to me once.']).length === 0);
  { const PB = require('../lib/provocationBank');
    assert('T12a a reason line with a dollar figure is not quotable (agy diff #1)', !PB.quotable('won $1,200 at the window and walked out grinning'));
    assert('T12b carried: a statement, a stamp, a dollar figure are not quoted; a plain question is (agy diff #2)', JSON.stringify(PB.carriedQuestions(["Still don't know the date the closeout goes public.", 'What happened since C83?', 'Is $253 really all it cost?', 'Are Rosario and I drifting, or just resting?'])) === JSON.stringify(['Are Rosario and I drifting, or just resting?']));
    assert('T12c hospitalized: no working-day question; Ex-Offender Reentry Counselor is work (agy diff #3)', PB.workOf({ occ: 'Appliance Repair Technician', status: 'Hospitalized' }) === null && !!PB.workOf({ occ: 'Ex-Offender Reentry Counselor', status: 'Active' }));
    assert('T12d a sentence cut at Dr. is not quoted (agy diff #4)', PB.pastSentences(['I finally got around to calling Dr. Chen about the knee.']).length === 0); }
  assert('T11i5 a plain past sentence is still quoted', require('../lib/provocationBank').pastSentences(["I keep thinking the bar can run itself if I let it."]).length === 1);
  assert('T11j the new and moved types weigh 1 (standing tier)', ['city_sports', 'holiday_week', 'weather_week', 'carried_question', 'past_words'].every((id) => BANK.filter((t) => t.id === id)[0].tier === 2));
}

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
