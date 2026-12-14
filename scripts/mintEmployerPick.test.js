'use strict';
// engine.278 (employment-living plan Task 9) — THE MINT'S EMPLOYER PICK.
// A minted citizen lands at a business in the role's own field, the hood first;
// a self-employed role is SELF_EMPLOYED; a role with no field or no room is
// UNTRACKED; a student and a retiree hold no employer; a GAME-clock citizen
// lands at the team the title names (engine.319), never a field draw.
// Proves: the pure pick, the pool the pick reads, the two ported lists against
// their sources, and the mint end to end through processAdvancementRows_'s file.
// Run: node scripts/mintEmployerPick.test.js
const fs = require('fs'), path = require('path');
const R = (p) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');

const logs = [];
const src = ['utilities/citizenDerivation.js', 'phase05-citizens/runCareerEngine.js', 'phase05-citizens/generationalWealthEngine.js',
  'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/processAdvancementIntake.js'].map(R).join('\n');
const E = new Function('ECONOMIC_PARAMETERS', 'Logger', src +
  '\nreturn { pickMintEmployer_, buildMintBizPool_, mintNamedEmployer_, roleFieldOf_, skillTagField_, sectorCategory_,' +
  ' MINT_PARENTHETICAL, MINT_KEYWORD_RULES, MINT_SELF_EMPLOYED_PATTERNS, MINT_NO_EMPLOYMENT_ROLE, MINT_CIVIC_EMPLOYER_, mintGameTeam_ };')(
  JSON.parse(R('data/economic_parameters.json')), { log(m) { logs.push(String(m)); } });

let pass = 0, fail = 0;
function check(name, cond, detail) { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); } }

// ── a small city: every field the four plan roles need, two hoods ──
const BIZ = [
  ['BIZ_ID', 'Name', 'Sector', 'Neighborhood', 'Employee_Count'],
  ['BIZ-A', 'City of Oakland', 'Municipal Government', 'City-wide', 900],
  ['BIZ-00024', 'Oakland Police Department', 'Public Safety', 'Downtown', 700],
  ['BIZ-00027', 'Oakland Parks & Recreation', 'Municipal Parks', 'Lake Merritt', 300],
  ['BIZ-00015', 'Oakland Hospital', 'Healthcare', 'City-wide', 1200],
  ['BIZ-00013', 'AC Transit', 'Public Transit', 'Downtown', 800],
  ['BIZ-00014', 'BART Oakland Division', 'Public Transit', 'Downtown', 2],
  ['BIZ-N', 'EBMUD', 'Water Utility', 'Downtown', 500],
  ['BIZ-D', 'Temescal Clinic', 'Community Health Clinic', 'Temescal', 40],
  ['BIZ-E', 'Anchor Build', 'Construction', 'Jack London', 60],
  ['BIZ-F', 'Northgate Construction', 'Construction', 'Temescal', 35],
  ['BIZ-G', 'Green & Gold Tavern', 'Bar & Dining', 'Jack London', 22],
  ['BIZ-H', 'Sunrise Cafe', 'Cafe', 'Temescal', 9],
  ['BIZ-I', 'Corner Market', 'Retail', 'Temescal', 6],
  ['BIZ-00001', 'Anthropic', 'AI Research', 'Downtown', 400],
  ['BIZ-00005', 'Oakland Athletics', 'Sports Franchise', 'Jack London', 300],
  ['BIZ-L', 'Halden Group', 'Corporate', 'Downtown', 80],
  ['BIZ-M', 'Full House Diner', 'Restaurant', 'Fruitvale', 2],
];
const ssOf = (rows) => ({ getSheetByName: (n) => (n === 'Business_Ledger' ? { getDataRange: () => ({ getValues: () => rows.map(r => r.slice()) }) } : null) });
const pool = E.buildMintBizPool_(ssOf(BIZ));
const tracked = { 'BIZ-M': 2 };
const room = (id) => { const st = pool.statedById[id]; return st !== null && st !== undefined && st > (tracked[id] || 0); };
const fieldOfBiz = (id) => { for (const f in pool.byField) if (pool.byField[f].some(b => b.id === id)) return f; return null; };
const pick = (role, hood, clock, seed, p, rm) => E.pickMintEmployer_(role, hood, clock === undefined ? 'ENGINE' : clock, seed === undefined ? 'seed-1' : seed, p === undefined ? pool : p, rm || room);

console.log('\n1. the pool — each business under its field, with its hood:');
check('1.1 a business is filed under the field its Sector reads as', fieldOfBiz('BIZ-E') === 'Construction & Baylight' && fieldOfBiz('BIZ-00015') === 'Healthcare' && fieldOfBiz('BIZ-G') === 'Food & Culture' && fieldOfBiz('BIZ-I') === 'Small Business' && fieldOfBiz('BIZ-A') === 'Government & Civic', JSON.stringify(Object.keys(pool.byField)));
check('1.2 a sports business and a Sector with no field sit in no pool', fieldOfBiz('BIZ-00005') === null && fieldOfBiz('BIZ-L') === null);
check('1.3 the hood rides with the business', pool.byField['Construction & Baylight'].find(b => b.id === 'BIZ-F').hood === 'Temescal');
check('1.4 the four keyword buckets are gone', pool.pools === undefined);
check('1.4b each business\'s field is readable by id (the tag stamp reads it)', pool.fieldById['BIZ-00024'] === 'Government & Civic' && pool.fieldById['BIZ-00005'] === undefined);
check('1.5 stated headcount is kept for the room test; a blank count reads as no room', pool.statedById['BIZ-I'] === 6 &&
  E.buildMintBizPool_(ssOf([BIZ[0], ['BIZ-Z', 'Blank Co', 'Retail', 'Temescal', '']])).statedById['BIZ-Z'] === null);
check('1.6 a missing Business_Ledger gives no pool', E.buildMintBizPool_({ getSheetByName: () => null }) === null);

console.log('\n2. the plan\'s four roles land in their own field:');
const plumber = pick('Plumber', 'Temescal');
check('2.1 a Plumber lands at a construction employer, the hood first', plumber.bizId === 'BIZ-F' && !plumber.sentinel, JSON.stringify(plumber));
const plumberJL = pick('Plumber', 'Jack London');
check('2.2 …and at the other one from the other hood', plumberJL.bizId === 'BIZ-E', JSON.stringify(plumberJL));
const nurse = pick('Nurse Aide', 'Temescal');
check('2.3 a Nurse Aide lands at the hospital — the mapping names it for nurses', nurse.bizId === 'BIZ-00015', JSON.stringify(nurse));
let copStrays = [];
for (let k = 0; k < 200; k++) { const c = pick('Police Officer', k % 2 ? 'Fruitvale' : 'Lake Merritt', 'ENGINE', 'cop' + k); if (c.bizId !== 'BIZ-00024') copStrays.push(c.bizId || c.sentinel); }
check('2.4 a Police Officer lands at the police department on every seed — never City Hall or Parks (the field alone put one at Parks on the bench)', copStrays.length === 0, copStrays.slice(0, 4).join(','));
const dish = pick('Dishwasher', 'Jack London');
check('2.5 a Dishwasher lands in dining or off the tracked ledger — never at City Hall or the hospital',
  dish.bizId === 'BIZ-G' || dish.bizId === 'BIZ-H' || dish.sentinel === 'UNTRACKED', JSON.stringify(dish));
let strays = [];
for (let k = 0; k < 200; k++) {
  for (const r of ['Plumber', 'Electrician', 'Line Cook', 'Server', 'Barista']) {
    const got = pick(r, k % 2 ? 'Temescal' : 'Rockridge', 'ENGINE', 'seed-' + k + r);
    const want = (r === 'Plumber' || r === 'Electrician') ? 'Construction & Baylight' : 'Food & Culture';
    if (!got.bizId || fieldOfBiz(got.bizId) !== want) strays.push(r + '>' + (got.bizId || got.sentinel || 'blank'));
  }
}
check('2.6 across 1,000 seeds every trade and kitchen role lands at a business, in its own field', strays.length === 0, strays.slice(0, 5).join(','));

console.log('\n3. hood first, then the whole field:');
check('3.1 a hood with no business in the field falls to the whole field', ['BIZ-E', 'BIZ-F'].indexOf(pick('Plumber', 'Rockridge').bizId) >= 0);
check('3.2 a City-wide business counts as every hood', pick('City Planner', 'Rockridge').bizId === 'BIZ-A', JSON.stringify(pick('City Planner', 'Rockridge')));
let seen = {};
for (let k = 0; k < 60; k++) seen[pick('Home Health Aide', 'Temescal', 'ENGINE', 'n' + k).bizId] = 1;
check('3.3 in the hood the slot is shared between the hood business and the city-wide one', seen['BIZ-00015'] && seen['BIZ-D'] && Object.keys(seen).length === 2, Object.keys(seen).join(','));
check('3.4 the same seed lands the same slot', pick('Home Health Aide', 'Temescal', 'ENGINE', 'same').bizId === pick('Home Health Aide', 'Temescal', 'ENGINE', 'same').bizId);
check('3.5 no hood on the row draws from the whole field', ['BIZ-E', 'BIZ-F'].indexOf(pick('Plumber', '').bizId) >= 0);

console.log('\n4. room binds the pick:');
const noCafe = (id) => id !== 'BIZ-H' && room(id);
check('4.1 a full hood business is skipped for the next in the field', pick('Barista', 'Temescal', 'ENGINE', 's', pool, noCafe).bizId === 'BIZ-G');
const fullDining = (id) => ['BIZ-G', 'BIZ-H', 'BIZ-M'].indexOf(id) < 0 && room(id);
const cook = pick('Line Cook', 'Temescal', 'ENGINE', 's', pool, fullDining);
// engine.390 U12 (builder 2026-12-09, "Yes, Unemployed"): no open seat in the field is looking for work — was UNTRACKED.
check('4.2 a field with no room anywhere is seeking — looking for work, not an off-ledger job, and not the corner shop', cook.seeking === true && !cook.bizId && !cook.sentinel, JSON.stringify(cook));
check('4.3 the business already at its stated count takes nobody — its hood\'s server lands at another kitchen', (() => { for (let k = 0; k < 80; k++) { const g = pick('Server', 'Fruitvale', 'ENGINE', 'm' + k).bizId; if (g !== 'BIZ-G' && g !== 'BIZ-H') return false; } return true; })());

console.log('\n5. self-employed before the field:');
check('5.1 a Taxi driver is self-employed, not a transit hire', pick('Taxi driver', 'Downtown').sentinel === 'SELF_EMPLOYED');
check('5.2 a Gallery Owner/Curator is self-employed, not a gallery hire', pick('Gallery Owner/Curator', 'Chinatown').sentinel === 'SELF_EMPLOYED');
check('5.3 an Artist/Muralist and a Grocery Store Owner are self-employed', pick('Artist/Muralist', 'Jack London').sentinel === 'SELF_EMPLOYED' && pick('Grocery Store Owner', 'Chinatown').sentinel === 'SELF_EMPLOYED');
check('5.4 the keyword match is the roster\'s: case-sensitive substring (a Contractor is not an Actor)', E.mintNamedEmployer_('General Contractor') !== 'SELF_EMPLOYED' && E.mintNamedEmployer_('Actor') === 'SELF_EMPLOYED');
check('5.5 a self-employed role needs no Business_Ledger', pick('Independent Bookkeeper', 'Temescal', 'ENGINE', 's', null).sentinel === 'SELF_EMPLOYED');

console.log('\n5b. a title the mapping names an organisation for:');
check('5b.1 a Detective and a Bus driver land at the police department and the bus agency', pick('Detective', 'Dimond').bizId === 'BIZ-00024' && pick('Bus driver', 'Laurel').bizId === 'BIZ-00013');
let busStrays = 0; for (let k = 0; k < 100; k++) if (pick('Bus Driver', 'Downtown', 'ENGINE', 'b' + k).bizId !== 'BIZ-00013') busStrays++;
check('5b.2 …on every seed, never the water utility in the same field', busStrays === 0 && fieldOfBiz('BIZ-N') === fieldOfBiz('BIZ-00013'), busStrays + '/' + fieldOfBiz('BIZ-N'));
check('5b.3 a parenthetical names the employer', pick('Policy Analyst (Anthropic)', 'Temescal').bizId === 'BIZ-00001' && pick('Tutor (Private)', 'Temescal').sentinel === 'SELF_EMPLOYED');
const fullPD = (id) => id !== 'BIZ-00024' && room(id);
const copNoRoom = pick('Police Officer', 'Downtown', 'ENGINE', 's', pool, fullPD);
check('5b.4 a named organisation with no room falls to the field, not to a queue outside it', copNoRoom.bizId && copNoRoom.bizId !== 'BIZ-00024' && fieldOfBiz(copNoRoom.bizId) === 'Government & Civic', JSON.stringify(copNoRoom));
const ff = pick('Firefighter', 'Temescal');
check('5b.5 a named organisation that is not on the ledger falls to the field', E.mintNamedEmployer_('Firefighter') === 'BIZ-00023' && pool.statedById['BIZ-00023'] === undefined && fieldOfBiz(ff.bizId) === 'Government & Civic', JSON.stringify(ff));
const scout = pick("Scout, Oakland A's", 'Jack London');
check('5b.6 a sports organisation is never picked, named or not', E.mintNamedEmployer_("Scout, Oakland A's") === 'BIZ-00005' && scout.bizId !== 'BIZ-00005', JSON.stringify(scout));
check('5b.6b engine.307: sectorCategory_ fields the A\'s for hiring, yet the mint pool still holds no sports org — no title the mint reads lands there (codex gates 1–6)',
  E.sectorCategory_('Sports Franchise', true) === 'Small Business' && pool.fieldById['BIZ-00005'] === undefined &&
  ["A's Marketing Coordinator", "Scout, Oakland A's", "Manager, Oakland A's", 'Power Forward, Oakland Oaks', 'Shooting Guard, Oakland Oaks — Community Liaison', 'Retail Clerk']
    .every(t => pick(t, 'Jack London').bizId !== 'BIZ-00005'));
check('5b.7 the first keyword rule in the mapping\'s order decides', E.mintNamedEmployer_('Deputy Mayor') === 'BIZ-00017' && E.mintNamedEmployer_('School Nurse') === E.MINT_KEYWORD_RULES.find(r => 'School Nurse'.indexOf(r[0]) !== -1)[1]);

console.log('\n6. no job, no field, no ledger:');
const blank = (o) => !o.bizId && !o.sentinel && !o.seeking;
check('6.1 a student holds no employer and no line (the old pick hired students at a shop)', blank(pick('student', 'Temescal')));
check('6.2 a retiree holds no employer', blank(pick('Retired', 'Temescal')) && blank(pick('Retired Teacher', 'Temescal')));
check('6.3 engine.319: a GAME-clock title that names no Oakland team is UNTRACKED, never a field draw', pick('Plumber', 'Temescal', 'GAME').sentinel === 'UNTRACKED' && !pick('Plumber', 'Temescal', 'GAME').bizId && pick('Athlete', 'Jack London', 'GAME').sentinel === 'UNTRACKED');
check('6.4 a blank role holds no employer', blank(pick('', 'Temescal')));
check('6.4b a Vice President is not a resident — the roster rule skipped every title ending in "President" as jobless', !blank(pick('Vice President', 'Downtown')) && !blank(pick('Bank President', 'Downtown')) && blank(pick('Longtime resident', 'Downtown')), JSON.stringify(pick('Vice President', 'Downtown')));
// 'QA tester' was the no-field title here until engine.323 T5 (01aec9dd7) gave it a catalog row (IT support); 'Lamplighter' stands in as a title no catalog row places.
const odd = pick('Lamplighter', 'Temescal');
check('6.5 a role with no field and no named organisation is UNTRACKED, never the service catch-all', E.mintNamedEmployer_('Lamplighter') === '' && E.roleFieldOf_('Lamplighter') === null && odd.sentinel === 'UNTRACKED' && !odd.bizId, JSON.stringify(odd));
const dead = pick('Plumber', 'Temescal', 'ENGINE', 's', null);
check('6.6 an unreadable Business_Ledger leaves a fielded role seeking (the caller writes the line)', dead.seeking === true && !dead.bizId && !dead.sentinel, JSON.stringify(dead));
check('6.7 Trades reads as its field through the alias', E.roleFieldOf_('Plumber') !== null && E.skillTagField_(E.roleFieldOf_('Plumber')) === 'Construction & Baylight', String(E.roleFieldOf_('Plumber')));

console.log('\n6b. engine.290 — the BART crew titles land at BART:');
const noBart = (id) => id !== 'BIZ-00014' && room(id);
['Train Conductor', 'Train Operator', 'Rail Dispatcher', 'Track Maintenance Technician', 'BART Train Conductor'].forEach(function (role) {
  const p = pick(role, 'Fruitvale');
  check('6b ' + role + ' with room → BIZ-00014', p.bizId === 'BIZ-00014', JSON.stringify(p));
});
check('6b.1 a generic Transit Dispatcher is not claimed for BART (buses dispatch too)', E.mintNamedEmployer_('Transit Dispatcher') !== 'BIZ-00014');
check('6b.2 the crew rules sit ahead of Transit Hub (first substring wins)', E.MINT_KEYWORD_RULES.findIndex(r => r[0] === 'Train Conductor') < E.MINT_KEYWORD_RULES.findIndex(r => r[0] === 'Transit Hub'));
const full = pick('Train Conductor', 'Fruitvale', 'ENGINE', 'seed-1', pool, noBart);
check('6b.3 no room at BART → the field pick, exactly as any full employer', full.bizId !== 'BIZ-00014' && (full.bizId || full.sentinel), JSON.stringify(full));
check('6b.4 the catalog carries the three new titles under Transit & Infrastructure', ['Train Conductor', 'Train Operator', 'Transit Maintenance Technician'].every(r => E.roleFieldOf_(r) === 'Transit & Infrastructure'), ['Train Conductor', 'Train Operator', 'Transit Maintenance Technician'].map(r => E.roleFieldOf_(r)).join());

console.log('\n7. the ported lists match their sources:');
const mapping = JSON.parse(R('data/employer_mapping.json'));
check('7.1 the self-employed patterns are the mapping\'s, in order', JSON.stringify(E.MINT_SELF_EMPLOYED_PATTERNS) === JSON.stringify(mapping.selfEmployedPatterns), JSON.stringify(mapping.selfEmployedPatterns));
const kwPairs = mapping.keywordRules.map(r => [r.pattern, r.bizId]);
const kwDrift = kwPairs.findIndex((r, i) => !E.MINT_KEYWORD_RULES[i] || E.MINT_KEYWORD_RULES[i][0] !== r[0] || E.MINT_KEYWORD_RULES[i][1] !== r[1]);
check('7.2 the keyword rules are the mapping\'s ' + kwPairs.length + ', pattern and target, in order', E.MINT_KEYWORD_RULES.length === kwPairs.length && kwDrift === -1, 'first drift at rule ' + kwDrift + ' ' + JSON.stringify(kwPairs[kwDrift]));
check('7.2b the parenthetical lookup is the mapping\'s', JSON.stringify(E.MINT_PARENTHETICAL) === JSON.stringify(mapping.parentheticalLookup));
check('7.3 the no-job rule is the roster script\'s', R('scripts/linkCitizensToEmployers.js').indexOf('var NO_EMPLOYMENT_ROLE = ' + String(E.MINT_NO_EMPLOYMENT_ROLE) + ';') >= 0, String(E.MINT_NO_EMPLOYMENT_ROLE));
const intakeSrc = R('phase05-citizens/processAdvancementIntake.js');
check('7.4 the four-bucket classifier is gone from the intake engine', !/classifyMintSector_/.test(intakeSrc) && !/pools\.service/.test(intakeSrc));
check('7.5 the tag stamp reads the role\'s field, not a bucket map', /var mintField = \(typeof roleFieldOf_ === 'function'\) \? roleFieldOf_\(newRoleType\) : null;/.test(intakeSrc) && !/mintTagMap/.test(intakeSrc));

console.log('\n8. engine.319 — the clock places the citizen (GAME by the title\'s team, an unnamed CIVIC / MEDIA title):');
const BIZ2 = BIZ.concat([
  ['BIZ-00074', 'Oakland Oaks', 'Sports', 'Baylight District', 250],
  ['BIZ-00008', 'Gridiron Analytics', 'Sports Analytics', 'Temescal', 20],
  ['BIZ-00041', 'Green & Gold Tavern', 'Sports Bar & Dining', 'East Oakland', 30],
  ['BIZ-00063', 'Civis Systems Field', 'As Stadium', 'Baylight District', 110],
  ['BIZ-00278', 'Oakland Coliseum', 'Stadium / Historic Landmark', 'East Oakland', 6],
  ['BIZ-00103', 'Firehouse 29 Baseball Academy', 'Sports', 'West Oakland', 20],
  ['BIZ-00018', 'Bay Tribune', 'Media & Journalism', 'Downtown', 61],
  ['BIZ-00099', 'OakTown Echo', 'Media & Journalism', 'West Oakland', 20],
  ['BIZ-00017', 'City of Oakland', 'Municipal Government', 'Downtown', 1201],
  ['BIZ-00237', 'Hale & Ortiz', 'Legal Services', 'Downtown', 40],
]);
const pool2 = E.buildMintBizPool_(ssOf(BIZ2));
const room2 = (id) => { const st = pool2.statedById[id]; return st !== null && st !== undefined && st > 0; };
const pick2 = (role, hood, clock, seed, rm, p) => E.pickMintEmployer_(role, hood, clock, seed === undefined ? 'seed-1' : seed, p === undefined ? pool2 : p, rm || room2);
const sweep = (role, hood, clock, n) => { const got = {}; for (let k = 0; k < (n || 100); k++) { const o = pick2(role, hood, clock, 'w' + k); got[o.bizId || o.sentinel || (o.seeking ? 'seeking' : 'blank')] = 1; } return Object.keys(got).sort().join(','); };
// GAME — the team in the title
const OAKS = ['Oakland Oaks - Power Forward', 'Oakland Oaks - Center', 'PG / The Oaks', 'Head Coach, Oakland Oaks'];
const AS = ["Starting Pitcher, Oakland A's", 'Closing Pitcher, Oakland As', "Designated Hitter, Oakland A's Legend", 'Catcher, Las Vegas Aviators (AAA)',
  'Starting Pitcher, Midland RockHounds (AA)', 'Second Baseman, Stockton Ports (A)', "Hitting Coach, Oakland A's", 'Left Fielder, Oakland A\u2019s'];
check('8.1 a GAME title naming the Oaks lands at the Oaks, on every seed', OAKS.every(t => sweep(t, 'Jack London', 'GAME') === 'BIZ-00074'), OAKS.map(t => sweep(t, 'Jack London', 'GAME')).join(' | '));
check('8.2 a GAME title naming the A\'s or a farm club lands at the A\'s (live\'s own titles, curly apostrophe too)', AS.every(t => sweep(t, 'Temescal', 'GAME') === 'BIZ-00005'), AS.map(t => t + '>' + sweep(t, 'Temescal', 'GAME')).join(' | '));
check('8.3 the first team the title names decides', E.mintGameTeam_("General Manager, Oakland A's & The Oaks") === 'BIZ-00005' && E.mintGameTeam_("Head Coach, The Oaks — formerly Oakland A's") === 'BIZ-00074');
check('8.4 a word containing "Oaks" or "As" names no team', E.mintGameTeam_('Oaksmith Fan Club') === '' && E.mintGameTeam_('Oakland Aspire League') === '');
check('8.5 another league\'s player is UNTRACKED — employed off the tracked ledger', pick2('Third Baseman, New York Mets', 'Temescal', 'GAME').sentinel === 'UNTRACKED' && !pick2('Third Baseman, New York Mets', 'Temescal', 'GAME').bizId);
check('8.6 a GAME no-job title holds no employer', blank(pick2("Hall of Famer, Oakland A's", 'Temescal', 'GAME')) && blank(pick2('student', 'Temescal', 'GAME')) && blank(pick2('', 'Temescal', 'GAME')));
check('8.7 a full team or a team off the ledger is UNTRACKED; no ledger read is seeking', pick2('Oakland Oaks - Center', 'X', 'GAME', 's', (id) => id !== 'BIZ-00074' && room2(id)).sentinel === 'UNTRACKED' &&
  pick('Oakland Oaks - Center', 'X', 'GAME').sentinel === 'UNTRACKED' && pick2('Oakland Oaks - Center', 'X', 'GAME', 's', null, null).seeking === true);
check('8.8 the pick reads the clock case-blind', pick2('Oakland Oaks - Center', 'X', 'Game').bizId === 'BIZ-00074' && pick2('Oakland Oaks - Center', 'X', ' game ').bizId === 'BIZ-00074');
check('8.9 an ENGINE row with a player or staff title never lands at a team (codex gates 1–6 hold)',
  ['Power Forward, Oakland Oaks', "Scout, Oakland A's", "Manager, Oakland A's", "A's Marketing Coordinator"].every(t => ['BIZ-00005', 'BIZ-00074'].indexOf(pick2(t, 'Baylight District', 'ENGINE').bizId) < 0));
// the pool
check('8.10 the pool: Sports Analytics and a sports bar keep their field; the teams, the stadiums and the academy stay out',
  pool2.fieldById['BIZ-00008'] === 'Tech & Innovation' && pool2.fieldById['BIZ-00041'] === 'Food & Culture' &&
  ['BIZ-00005', 'BIZ-00074', 'BIZ-00063', 'BIZ-00278', 'BIZ-00103'].every(id => pool2.fieldById[id] === undefined) && pool2.statedById['BIZ-00074'] === 250,
  JSON.stringify(['BIZ-00008', 'BIZ-00041', 'BIZ-00005', 'BIZ-00074', 'BIZ-00063', 'BIZ-00278', 'BIZ-00103'].map(id => pool2.fieldById[id])));
check('8.11 Data Analyst (Gridiron Analytics) lands at Gridiron (the gate-6 regex had dropped it)', pick2('Data Analyst (Gridiron Analytics)', 'Temescal', 'MEDIA').bizId === 'BIZ-00008' && pick2('Data Analyst (Gridiron Analytics)', 'Temescal', 'ENGINE').bizId === 'BIZ-00008');
check('8.12 the news outlets are the journalism Sectors only', pool2.newsOutlets.map(b => b.id).sort().join() === 'BIZ-00018,BIZ-00099', pool2.newsOutlets.map(b => b.id).join());
// MEDIA
check('8.13 an unnamed MEDIA title lands at a news outlet, the hood first', pick2('Photo Assistant', 'Downtown', 'MEDIA').bizId === 'BIZ-00018' && pick2('Photo Assistant', 'West Oakland', 'MEDIA').bizId === 'BIZ-00099' &&
  sweep('Podcast Host / Software Engineer', 'Temescal', 'MEDIA') === 'BIZ-00018,BIZ-00099', sweep('Podcast Host / Software Engineer', 'Temescal', 'MEDIA'));
check('8.14 a MEDIA title the mapping names still goes there; a self-employed pattern stays self-employed', pick2('Reporter', 'West Oakland', 'MEDIA').bizId === 'BIZ-00018' && pick2('Freelance Photo Editor', 'Downtown', 'MEDIA').sentinel === 'SELF_EMPLOYED');
check('8.15 the same unnamed title on an ENGINE row is decided as before', pick2('Photo Assistant', 'Downtown', 'ENGINE').sentinel === 'UNTRACKED');
// engine.390 U12: no outlet with room is looking for work — was UNTRACKED.
check('8.16 no outlet with room → seeking; no ledger → seeking', (() => { const p = pick2('Photo Assistant', 'Downtown', 'MEDIA', 's', (id) => ['BIZ-00018', 'BIZ-00099'].indexOf(id) < 0 && room2(id)); return p.seeking === true && !p.sentinel && !p.bizId; })() &&
  pick2('Photo Assistant', 'Downtown', 'MEDIA', 's', null, null).seeking === true);
// CIVIC
check('8.17 an unnamed CIVIC title with a field lands at City of Oakland on every seed — not the fire department, not a law firm',
  sweep('Redevelopment Board', 'Temescal', 'CIVIC') === 'BIZ-00017' && sweep('Chief Legal Counsel', 'Fruitvale', 'CIVIC') === 'BIZ-00017',
  sweep('Redevelopment Board', 'Temescal', 'CIVIC') + ' / ' + sweep('Chief Legal Counsel', 'Fruitvale', 'CIVIC'));
check('8.18 a CIVIC title the mapping names still goes there', pick2('Police Chief', 'Temescal', 'CIVIC').bizId === 'BIZ-00024' && pick2('Mayor of Oakland', 'Downtown', 'CIVIC').bizId === 'BIZ-00017');
check('8.19 a CIVIC title with no field (a union rep) stays UNTRACKED — the City is not their payroll', pick2('Bay Area Tenants Union Rep', 'Fruitvale', 'CIVIC').sentinel === 'UNTRACKED');
check('8.20 the same title on an ENGINE row still draws its field', pick2('Chief Legal Counsel', 'Downtown', 'ENGINE').bizId === 'BIZ-00237');
const cityFull = (id) => id !== 'BIZ-00017' && room2(id);
const civFull = pick2('Redevelopment Board', 'Temescal', 'CIVIC', 's', cityFull);
check('8.21 City of Oakland with no room → the field draw, as any full employer', !!civFull.bizId && civFull.bizId !== 'BIZ-00017' && pool2.fieldById[civFull.bizId] === 'Government & Civic', JSON.stringify(civFull));
// parity
check('8.22 the CIVIC default is the mapping\'s Government & Civic category default', E.MINT_CIVIC_EMPLOYER_ === mapping.categoryDefaults['Government & Civic'], mapping.categoryDefaults['Government & Civic']);
const rosterSrc = R('scripts/linkCitizensToEmployers.js');
check('8.23 the two team ids are the roster script\'s sports layer', rosterSrc.indexOf("bizId = 'BIZ-00005'; // Oakland Athletics") >= 0 && rosterSrc.indexOf("bizId = 'BIZ-00074'; // Oakland Oaks") >= 0 &&
  E.mintGameTeam_('Oakland Oaks') === 'BIZ-00074' && E.mintGameTeam_("Oakland A's") === 'BIZ-00005');

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
