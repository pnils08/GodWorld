'use strict';
// Which line leads a card on the Oakland week page (world-view/build.js kindOf; builder 2026-12-10).
// build.js reads the week's dump on load; only its kindOf is used here.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { kindOf } = require('../world-view/build.js');

const rank = (tag, text) => kindOf(tag, text)[1];
const kind = (tag, text) => kindOf(tag, text)[0];
// the line that leads: lowest rank, the log's order on a tie (the page's stable sort)
const lead = rows => rows.map((r, i) => [rank(r[0], r[1]), i, r[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][2];

test('a big life event leads over any ordinary line, wherever it fell in the week', () => {
  const week = [['Neighborhood-Family-Up-M', 'dropped their kid at a youth event'], ['Daily-Sociability-Up-M', 'spent the afternoon out'],
    ['Neighborhood-Sociability-Down-S', 'crossed the street'], ['Household-Family-Up-S', 'split the errands'], ['Work-Drive-Up-M', 'stayed late'],
    ['Sports-Win', 'checked the scores'], ['Strain', 'counted it twice']];
  for (const big of [['Wedding', 'married'], ['Birth', 'born'], ['Death', 'died'], ['Divorce', 'the marriage ended'],
    ['Hospitalized|chaos_cars|ambulance|chaosOutcome:workplace_accident', 'hospital'], ['Critical', 'emergency'],
    ['Transgression-Serious|chaos_cars|cop_car|chaosOutcome:arrested', 'arrested'], ['Sports-Injured', 'ice'],
    ['Health|chaos_cars|ambulance', 'Ambulance: minor injury.'], ['Care-Visit|chaos_cars|ambulance|chaosOutcome:minor_injury', 'iced a twisted ankle on the stoop'],
    ['Relocation-Drive-Up-M', 'moved'], ['Business-Owner', 'Became the owner'],
    ['Retirement', 'retired']]) {
    assert.equal(lead(week.concat([big])), big[1], big[0]);
  }
});

test('two big events in one week: family first, then hospital, arrest, injury, a move, then work', () => {
  const order = ['Birth', 'Wedding', 'Hospitalized', 'X|chaosOutcome:arrested', 'Sports-Injured', 'Relocation-Composure-Up-M', 'Retirement'];
  for (let i = 1; i < order.length; i++) assert.ok(rank(order[i - 1]) < rank(order[i]), order[i - 1] + ' before ' + order[i]);
  assert.equal(rank('Death'), rank('Birth')); assert.equal(rank('Divorce'), rank('Wedding'));
  assert.equal(rank('Critical'), rank('Hospitalized')); assert.equal(rank('Business-Owner'), rank('Promotion'));
});

test('what does not lead: a layoff, an everyday health line, another chaos outcome, a bookkeeping line', () => {
  assert.equal(rank('Career-Layoff'), 6);
  assert.equal(rank('Health', 'slept badly for a few nights running'), 6);
  assert.deepEqual(kindOf('Care-Visit|care_visit|kind:migraine|place:BIZ-00015', 'lay down in a dark room'), ['p', 6]);   // engine.404: a walk-in small visit
  assert.equal(rank('Setback|chaos_cars|street_sweeper|chaosOutcome:parking_ticket'), 6);
  assert.equal(rank('Promotion', 'Added to Simulation_Ledger as Tier 4. Owner door'), 9);
  assert.equal(rank('Advancement', 'Intake at Tier 1. Media usage C118'), 9);
  assert.equal(lead([['Promotion', 'Added to Simulation_Ledger as Tier 4.'], ['Business-Owner', 'Became the owner of OakHouse']]), 'Became the owner of OakHouse');
});

test('the color says what the leading line is', () => {
  assert.equal(kind('Wedding'), 't'); assert.equal(kind('Birth'), 't');
  for (const t of ['Divorce', 'Death', 'Hospitalized', 'Critical', 'Sports-Injured', 'Health|chaos_cars|ambulance', 'Care-Visit|chaos_cars|ambulance|chaosOutcome:minor_injury']) assert.equal(kind(t), 'h', t);
  assert.equal(kind('Relocation-Drive-Up-M'), 'v'); assert.equal(kind('Sports-Win'), 's'); assert.equal(kind('Business-Owner'), 'm');
});

test('engine.398: a crime victim\'s line is a hard line — hurt leads as a small ambulance call, robbed or a rough night at Friction\'s place', () => {
  assert.deepEqual(kindOf('Crime-Hurt|crime_victim|violent', 'got shoved against a storefront'), ['h', -5]);
  assert.deepEqual(kindOf('Setback|crime_victim|property', 'came back to a broken car window'), ['h', 3]);
  assert.deepEqual(kindOf('Friction|crime_victim|disorder', 'listened to a loud fight break out'), ['h', 3]);
  assert.equal(rank('Crime-Hurt|crime_victim|violent'), rank('Care-Visit|chaos_cars|ambulance|chaosOutcome:minor_injury'));
  assert.equal(rank('Setback|crime_victim|property'), rank('Friction'));
  const week = [['Daily-Sociability-Up-M', 'spent the afternoon out'], ['Work-Drive-Up-M', 'stayed late']];
  assert.equal(lead(week.concat([['Crime-Hurt|crime_victim|violent', 'took a stray elbow outside a late show']])), 'took a stray elbow outside a late show');
});

test('a retiree\'s everyday line is an ordinary day; ties and family lines take the ties color without leading sooner', () => {
  assert.deepEqual(kindOf('PostCareer-Drive-Up-S|source:retirement'), ['p', 6]);
  assert.deepEqual(kindOf('PostCareer-Sociability-Down-S'), ['h', 6]);
  assert.equal(rank('PostCareer-Travel'), 0); assert.equal(rank('PostCareer'), 0);
  for (const t of ['Bond', 'ConnectionMaintained', 'Daily-Family-Up-M', 'Neighborhood-Family-Up-S']) assert.deepEqual(kindOf(t), ['t', 6], t);
  for (const t of ['ConnectionWithdrawn', 'TrustGuarded', 'Daily-Family-Down-S']) assert.deepEqual(kindOf(t), ['h', 6], t);
});

test('a bad week\'s own lines take the hard color: a ticket, a layoff, a lost bet, a closed venture lead nothing (infrastructure.22 K5)', () => {
  // Setback is the chaos cars' victim line (ticket, parking_ticket, lost_package, mail_theft_reported), composure -5
  for (const t of ['Setback', 'Setback|chaos_cars|street_sweeper|chaosOutcome:parking_ticket', 'Setback|chaos_cars|cop_car', 'Setback|chaos_cars|mail|chaosOutcome:mail_theft_reported',
    'Career-Layoff', 'RoutineRetrenched', 'Casino-Loss-S', 'Casino-Loss-M', 'Casino-Loss-L']) assert.deepEqual(kindOf(t, 'a bad week'), ['h', 6], t);
  // Stumble sits with its pressure siblings
  assert.deepEqual(kindOf('Stumble'), kindOf('Friction')); assert.deepEqual(kindOf('Stumble'), ['h', 3]);
  // a ticket never outranks a day's ordinary line, and an arrest or a hospital stay still leads it
  assert.equal(lead([['Setback|chaos_cars|cop_car', 'Cop car: ticket.'], ['Neighborhood-Sociability-Up-M', 'a quiet afternoon']]), 'Cop car: ticket.');
  assert.equal(lead([['Neighborhood-Sociability-Up-M', 'a quiet afternoon'], ['Setback|chaos_cars|cop_car', 'Cop car: ticket.']]), 'a quiet afternoon');
  assert.equal(lead([['Setback', 'a ticket'], ['Hospitalized', 'in hospital']]), 'in hospital');
  // the gains beside them stay ordinary, and the lines ruled everyday stay as they were
  for (const t of ['Casino-Win-S', 'Casino-Win-L', 'Career-Hired']) assert.notEqual(kind(t), 'h', t);
  assert.deepEqual(kindOf('Health', 'slept badly for a few nights running'), ['p', 6]);
  assert.deepEqual(kindOf('Care-Visit|care_visit|kind:migraine'), ['p', 6]);
});

test('a graded -Down- line in the Work / Media families takes the hard color at the family\'s own rank (infrastructure.22)', () => {
  // the rank-4 family (Work|Faith|Education|Cultural|Community|BoundaryKept|Maneuver) and the rank-9 family (Advancement|Media|Undocked-Audience|Reputation|Business-Gain)
  for (const t of ['Work-Drive-Down-S', 'Education-Composure-Down-S', 'Community-Composure-Down-M', 'Faith-Warmth-Down-S', 'Cultural-Drive-Down-L']) assert.deepEqual(kindOf(t, 'a line'), ['h', 4], t);
  for (const t of ['Media-Composure-Down-S', 'Media-Sociability-Down-S', 'Media-Warmth-Down-S', 'Reputation-Sociability-Down-S', 'Undocked-Audience-Fandom-Down-S']) assert.deepEqual(kindOf(t, 'a line'), ['h', 9], t);
  // the -Up- and bare forms are as they were
  for (const t of ['Work-Drive-Up-M', 'Education-Drive-Up-S', 'Community-Warmth-Up-S', 'BoundaryKept', 'Maneuver-Climb', 'Maneuver-Hold']) assert.deepEqual(kindOf(t, 'a line'), ['p', 4], t);
  for (const t of ['Media-Sociability-Up-S', 'Media-Warmth-Up-S', 'Media', 'Reputation', 'Advancement', 'Undocked-Audience', 'Business-Gain']) assert.deepEqual(kindOf(t, 'a line'), ['p', 9], t);
  // the color moved, the order did not: a hard Media line still leads after an ordinary day's line, and a hard Work line sits at rank 4
  assert.equal(lead([['Media-Composure-Down-S', 'a hard media line'], ['Neighborhood-Sociability-Up-M', 'a quiet afternoon']]), 'a quiet afternoon');
  assert.equal(lead([['Neighborhood-Sociability-Up-M', 'a quiet afternoon'], ['Work-Drive-Down-S', 'a hard work line']]), 'a hard work line');
  assert.equal(rank('Media-Composure-Down-S'), rank('Media-Composure-Up-S')); assert.equal(rank('Work-Drive-Down-S'), rank('Work-Drive-Up-S'));
  // a bookkeeping line in these families keeps its quiet color
  assert.deepEqual(kindOf('Advancement-Drive-Down-S', 'Updated to Tier 3'), ['p', 9]);
});

test('a citizen\'s own crime line takes the hard color, colour only (owner 2026-12-13, infrastructure.22)', () => {
  for (const t of ['Transgression-Petty', 'Transgression-Serious', 'Transgression-Grave']) assert.deepEqual(kindOf(t, 'took home office supplies that weren\'t theirs'), ['h', 6], t);
  // the order did not move: the rank is the ordinary 6 it had as an uncoloured line, so it leads exactly where it did
  // (an ordinary-rank line beside it: the week's own order decides, as before)
  assert.equal(rank('Transgression-Serious'), rank('Neighborhood-Sociability-Up-M'));
  assert.equal(lead([['Transgression-Serious', 'a crime line'], ['Hospitalized', 'admitted for a week']]), 'admitted for a week');
  assert.deepEqual(kindOf('Transgression-Serious|chaos_cars|cop_car|chaosOutcome:arrested'), ['h', -6]);
});

test('a citizen who read their own profile or saw themselves featured: an ordinary media line that leads nothing (owner 2026-12-13, infrastructure.22)', () => {
  // mediaRoomIntake.js MEDIA_SEEN_TAG_ on the cell; the LifeHistory_Log EventTag carries |media_room|<kind> after it
  for (const t of ['Media-Sociability-Up-S', 'Media-Sociability-Up-S|media_room|profiled', 'Media-Sociability-Up-S|media_room|featured']) {
    assert.deepEqual(kindOf(t, 'read their own profile in the Bay Tribune'), ['p', 9], t);
  }
  assert.equal(lead([['Media-Sociability-Up-S', 'saw themselves featured in the Bay Tribune'], ['Neighborhood-Sociability-Up-M', 'a quiet afternoon']]), 'a quiet afternoon');
});
