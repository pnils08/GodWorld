/**
 * wakePerception.test.js — engine.147 wake-pack seam: renderStanding is a pure, plain-language
 * render of the family line + the maneuver posture. No engine numbers or ids ever reach the voice.
 *
 * Run: node lib/wakePerception.test.js
 */
const { renderStanding, simTag, renderOwnRecord, livedEventsFrom, renderLivedLine, livedFor, livedSpentKey, recordLivedSpend, selectWakeCitizen, wakeSeedKey,
  centralClock, planNightlyIntake, nightlyIntakeRow, validNightlyRow, spoolNightlyRow, withFileLock, flushNightlySpool } = require('./wakePerception');

const fs = require('fs');
let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}
const NO_LEAK = /\d{4,}|LIN-|POP-|HH-|\$|HeritageScore|NetWorth/;

console.log('Test 1: simTag');
assert('cycle 103 → Y2C51', simTag(103) === 'Y2C51');
assert('cycle 52 → Y1C52', simTag(52) === 'Y1C52');
assert('cycle 53 → Y2C1', simTag(53) === 'Y2C1');
assert('bad → empty', simTag('') === '' && simTag(0) === '');

console.log('Test 2: 16-column (pre-engine.156) line — live shape today');
{
  const line16 = { LineageId: 'LIN-00001', FamilyName: 'Corliss', FoundedCycle: '103', Generations: '2', LivingMembers: '4',
    HeritageScore: '16', HeritageTier: 'Founding', TotalNetWorth: '2484454', HomesOwned: '0', BusinessesOwned: '[]' };
  const s = renderStanding({ line: line16, maneuver: null });
  assert('names the family', /the Corliss line/.test(s), s);
  assert('founding phrase', /a founding name — on the books/.test(s), s);
  assert('since tag', /since Y2C51/.test(s), s);
  assert('generations', /2 generations under one name/.test(s), s);
  assert('no tenure/peak claims without the columns', !/held that|once stood/.test(s), s);
  assert('no engine numbers or ids leak', !NO_LEAK.test(s), s);
  assert('no posture line without a maneuver memory', !/Lately you've been/.test(s), s);
}

console.log('Test 3: 23-column line — tenure, peak, holdings');
{
  const line23 = { FamilyName: 'Kelley', FoundedCycle: '103', Generations: '1', HeritageTier: 'Established', HomesOwned: '1',
    BusinessesOwned: '["BIZ-00120","BIZ-00121"]', TenureCycles: '60', TierTenure: '55', PeakTier: 'Prominent', Status: 'active' };
  const s = renderStanding({ line: line23 });
  assert('established phrase', /established — roots deep enough to notice/.test(s), s);
  assert('held for years', /held that for years/.test(s), s);
  assert('peak named', /once stood prominent/.test(s), s);
  assert('holds a home + 2 businesses', /holds a home, 2 businesses/.test(s), s);
  assert('BIZ ids never leak', !/BIZ-/.test(s) && !NO_LEAK.test(s), s);
}

console.log('Test 4: dormant line');
{
  const s = renderStanding({ line: { FamilyName: 'Mezran', FoundedCycle: '103', HeritageTier: '', Status: 'dormant', BusinessesOwned: '[]' } });
  assert('gone quiet', /the name has gone quiet/.test(s), s);
  assert('no tier phrase', !/ledger:/.test(s), s);
}

console.log('Test 5: posture');
{
  // engine.180 (S438): hold claims no posture, but the goal reaches the voice ("what you're playing for")
  const holdLine = renderStanding({ line: null, maneuver: { p: 'hold', g: 'home', a: 40, c: 106 } });
  assert('hold claims no posture', !/climb|pulling in/.test(holdLine), holdLine);
  assert('hold names the goal (engine.180)', /playing for, when the moment comes: the house first/.test(holdLine), holdLine);
  assert('hold with no goal is silence', renderStanding({ line: null, maneuver: { p: 'hold', g: '', a: 40, c: 106 } }) === '');
  const climb = renderStanding({ line: null, maneuver: { p: 'climb', g: 'home', a: 70, c: 106 } });
  assert('climb — the house first', climb === "Lately you've been playing to climb — the house first.", climb);
  const retreat = renderStanding({ line: null, maneuver: { p: 'retreat', g: 'tenure', a: 55, c: 107 } });
  assert('retreat — the name can wait', /pulling in, protecting what you hold — the name to keep can wait\.$/.test(retreat), retreat);
  const both = renderStanding({ line: { FamilyName: 'Keane', FoundedCycle: '103', HeritageTier: 'Established', BusinessesOwned: '[]' }, maneuver: { p: 'retreat', g: 'tenure', a: 55, c: 107 } });
  assert('line then posture, one space apart', /Keane line.*\. Lately you've been pulling in/.test(both), both);
  assert('unknown goal → posture only', renderStanding({ maneuver: { p: 'climb', g: 'zzz' } }) === "Lately you've been playing to climb.");
}

console.log('Test 6: nothing → empty');
assert('null entry', renderStanding(null) === '');
assert('no line, no maneuver', renderStanding({ line: null, maneuver: null }) === '');
assert('line without FamilyName', renderStanding({ line: { LineageId: 'LIN-00009' } }) === '');

console.log('Test 7: engine.286 R2-6 — the citizen\'s own record, numbers included');
{
  const rent = renderOwnRecord({ record: { tier: 3, income: 48000, netWorth: '12,300', debtLevel: 3,
    home: { type: 'rented', monthly: 2100, householdIncome: 66000, hood: 'Temescal' } } });
  assert('own record: tier, income, savings, debt, rent share', rent === 'Your record — what the city holds on you: Tier 3 of 4 (Tier 1 is the top). Income $48,000 a year. Savings $12,300. Debt level 3 of 6. You rent in Temescal: $2,100 a month in rent, 38% of your household\'s $66,000 a year.', rent);
  const owned = renderOwnRecord({ record: { tier: '', income: 0, netWorth: '', debtLevel: 0,
    home: { type: 'owned', monthly: 3139, householdIncome: 48000, hood: 'Rockridge' } } });
  assert('owner over half is named; blank tier/savings left out', /^Your record — what the city holds on you: No income right now\. No debt\. You own your home in Rockridge: \$3,139 a month on the mortgage, 78% .* — over half\.$/.test(owned), owned);
  assert('nothing held → empty', renderOwnRecord({ record: { tier: '', income: '', netWorth: 'n/a', debtLevel: '', home: null } }) === '' && renderOwnRecord(null) === '');
  assert('the standing line still carries no number', !NO_LEAK.test(renderStanding({ line: { FamilyName: 'Keane', FoundedCycle: '103', HeritageTier: 'Established', BusinessesOwned: '[]' }, maneuver: { p: 'climb', g: 'home', a: 70, c: 107 } })));
}

console.log('Test L: pipeline.73 lived wake — events from the records that prove them');
{
  const LOGH = ['Timestamp', 'POPID', 'Name', 'EventTag', 'EventText', 'Neighborhood', 'Cycle'];
  const log = [LOGH,
    ['Y3C8', 'POP-00892', '', 'Birth', 'welcomed a new child into their family', '', 112],
    ['Y3C8', 'POP-01197', '', 'Birth', 'born to Geneva Zhou in West Oakland', '', 112],
    ['Y3C8', 'POP-00470', '', 'Retirement', 'transitioned into retirement', '', 112],
    ['Y3C8', 'POP-00280', '', 'Promotion', 'Got the nod for the lead role at AC Transit', '', 112],
    ['Y3C8', 'POP-01198', '', 'Promotion', 'Emerged into Tier-4 in Eastlake', '', 112],
    ['Y3C8', 'POP-00897', '', 'LifeEvent-Promotion-Up-M', 'The lead is leaving and told them promotion is theirs', '', 112],
    ['Y3C8', 'POP-00168', '', 'Health', 'nursed a sore back', '', 112],
    ['Y3C8', 'POP-00212', '', 'Recovering', 'finally shook the cold', '', 112],
    ['Y3C6', 'POP-00510', '', 'Retirement', 'stepped back', '', 110],
    ['Y3C7', 'POP-00600', '', 'Death', 'passed away peacefully', '', 111],
    ['Y3C8', 'POP-00700', '', 'Death', 'died after a sudden illness', '', 112],
    ['Y3C8', 'POP-00710', '', 'Death', 'passed away unexpectedly', '', 112],
  ];
  const hospital = [['AdmissionId', 'POPID', 'Name', 'Neighborhood', 'Cause', 'AdmitCycle', 'StatusNow', 'LastTransitionCycle', 'DischargeCycle'],
    ['AdmissionId', 'POPID'],
    ['H-C112-POP-00528', 'POP-00528', 'Deacon Seymour', 'Lake Merritt', 'a workplace accident', 112, 'hospitalized', 112, ''],
    ['H-C106-POP-00801', 'POP-00801', 'Maurice Franklin', 'Rockridge', 'severe seasonal flu', 106, 'active', 111, 111],
    ['H-C100-POP-00194', 'POP-00194', 'Yu Zen', 'Rockridge', 'a workplace accident', 100, 'active', 105, 105]];
  const archive = [['POPID', 'First', 'Last', 'HouseholdId', 'SpouseId', 'ChildrenIds', 'ParentIds'],
    ['POP-00600', 'Ana', 'Ruiz', 'HH-1', 'POP-00601', '', ''],
    ['POP-00700', 'Ben', 'Okafor', 'HH-2', '', 'POP-00703', ''],
    ['POP-00710', 'Cy', 'Lund', '', '', '', '']];
  const ledger = [['POPID', 'HouseholdId', 'Status'], ['POP-00601', 'HH-1', 'Active'], ['POP-00702', 'HH-2', 'Active'], ['POP-00703', 'HH-9', 'Active'], ['POP-00720', '', 'Active'], ['POP-00721', '', 'Deceased']];
  const bonds = [['Timestamp', 'Cycle', 'BondId', 'CitizenA', 'CitizenB', 'BondType', 'Intensity', 'Status'],
    ['', '', 'b1', 'POP-00710', 'POP-00720', 'friend', 4, 'Active'], ['', '', 'b2', 'POP-00721', 'POP-00710', 'friend', 9, 'Active'], ['', '', 'b3', 'POP-00710', 'POP-00799', 'friend', 8, 'Dormant']];
  const ev = livedEventsFrom({ log, hospital, ledger, archive, bonds }, 112);
  const id = (x) => ev.some((e) => e.id === x);
  assert('the parent wakes for a birth; the newborn does not', id('birth:POP-00892:112') && !ev.some((e) => e.subject === 'POP-01197'));
  assert('retirement and a completed promotion are in', id('retirement:POP-00470:112') && id('promotion:POP-00280:112'));
  assert('a tier emergence on the Promotion tag is bookkeeping, not a promotion', !ev.some((e) => e.subject === 'POP-01198'));
  assert('a held promotion break, a sore back and a shaken cold are not', !ev.some((e) => /POP-00897|POP-00168|POP-00212/.test(e.id)));
  assert('outside the window (C110 at C112) is not', !ev.some((e) => e.subject === 'POP-00510'));
  assert('hospital from the ledger: an admission this week, a discharge last week, an old stay not; the repeated header row is skipped',
    id('hospital:H-C112-POP-00528:112:in') && id('hospital:H-C106-POP-00801:111:out') && !ev.some((e) => e.subject === 'POP-00194') && ev.filter((e) => e.kind === 'hospital').length === 2, JSON.stringify(ev.filter((e) => e.kind === 'hospital').map((e) => e.id)));
  const d = (s) => ev.find((e) => e.id.startsWith('death:' + s));
  const order = (s) => (d(s) ? d(s).recipients.map((r) => r.pop + '/' + r.rel).join(' ') : '');
  assert('death → spouse first, then the rest of the household', order('POP-00600') === 'POP-00601/spouse', order('POP-00600'));
  assert('no spouse → household, then a child elsewhere', order('POP-00700') === 'POP-00702/household POP-00703/parent', order('POP-00700'));
  assert('no family → active bonds by intensity, to living citizens only (deceased and dormant skipped)', order('POP-00710') === 'POP-00720/bond', order('POP-00710'));
  const selfLog = [LOGH, ['Y3C8', 'POP-00730', '', 'Death', 'passed away', '', 112]];
  const selfEv = livedEventsFrom({ log: selfLog, archive: [['POPID', 'First', 'Last', 'HouseholdId'], ['POP-00730', 'Dee', 'Self', 'HH-3']], ledger: [['POPID', 'HouseholdId', 'Status'], ['POP-00730', 'HH-3', 'Active'], ['POP-00731', 'HH-3', 'Active']], bonds: [] }, 112);
  assert('the deceased is never their own survivor, even on a contradictory still-active row', selfEv[0] && selfEv[0].recipients.map((r) => r.pop).join() === 'POP-00731', JSON.stringify(selfEv));
  const lines = ev.map((e) => renderLivedLine(e, 112));
  assert('the voice line is a fixed sentence per kind: no ids, no numbers', lines.every((l) => l && !NO_LEAK.test(l) && !/\d/.test(l)), JSON.stringify(lines));
  assert('first person, not the writer\'s "their family"', renderLivedLine(ev.find((e) => e.kind === 'birth'), 112) === 'This week you welcomed a new child into your family');
  assert('a promotion line drops the writer\'s "after 14 years"', renderLivedLine({ kind: 'promotion', cycle: 112, text: 'Got the nod after 14 years' }, 112) === 'This week you were promoted at work');
  assert('this week / last week follows the event\'s Cycle; relation from the survivor picked',
    renderLivedLine(d('POP-00600'), 112, 'spouse') === 'Last week, Ana Ruiz, your spouse, died' && renderLivedLine(ev.find((e) => e.id === 'hospital:H-C112-POP-00528:112:in'), 112) === 'This week you were admitted to the hospital after a workplace accident');
  assert('a cause that is not plain prose is dropped, not voiced', renderLivedLine({ kind: 'hospital', phase: 'admitted', cycle: 112, cause: 'HC-0042 trauma' }, 112) === 'This week you were admitted to the hospital');

  // engine.197 — lived events are perception for whoever the lottery draws, spent per recipient
  const lf = (pop, st) => { const r = livedFor(pop, ev, st); return r && (r.event.id + '/' + r.rel); };
  assert('a drawn survivor gets the death, with the relation', lf('POP-00601', {}) === 'death:POP-00600:111/spouse', lf('POP-00601', {}));
  assert('every survivor of one death perceives it — no household collapse', lf('POP-00702', {}) === 'death:POP-00700:112/household' && lf('POP-00703', {}) === 'death:POP-00700:112/parent');
  assert('no age rule: a 12-year-old survivor perceives it too', lf('POP-00702', {}) !== null);
  assert('a citizen with no event → null', livedFor('POP-09999', ev, {}) === null);
  const k = livedSpentKey('death:POP-00700:112', 'POP-00702');
  assert('spent for one recipient only', lf('POP-00702', { livedSpent: { [k]: 112 } }) === null && lf('POP-00703', { livedSpent: { [k]: 112 } }) === 'death:POP-00700:112/parent');
  assert('a bare receipt from the retired slot counts as spent for every recipient', lf('POP-00703', { livedSpent: { 'death:POP-00700:112': 112 } }) === null);
  const stS = { recent: ['POP-1'], livedCount: { 112: 3 }, livedSpent: { 'old:POP-1:100': 100, 'death:POP-00600:111': 111 } };
  const spent = recordLivedSpend(stS, livedFor('POP-00703', ev, stS), 'pop-00703', 112);
  assert('the wake spends eventId:POPID with the Cycle as value', spent === 'death:POP-00700:112:POP-00703' && stS.livedSpent[spent] === 112, spent);
  assert('then that recipient perceives nothing more from it; the next survivor still does', lf('POP-00703', stS) === null && lf('POP-00702', stS) === 'death:POP-00700:112/household');
  assert('old receipts age out past 3 Cycles; recent + livedCount dropped', !('old:POP-1:100' in stS.livedSpent) && ('death:POP-00600:111' in stS.livedSpent) && !('recent' in stS) && !('livedCount' in stS));
  const stN = { recent: ['x'] };
  assert('no event → nothing spent, retired state still dropped', recordLivedSpend(stN, null, 'POP-1', 112) === null && !('recent' in stN) && !stN.livedSpent);
  const two = [{ id: 'retirement:POP-00050:111', kind: 'retirement', cycle: 111, recipients: [{ pop: 'POP-00050', rel: 'self' }] },
    { id: 'promotion:POP-00050:112', kind: 'promotion', cycle: 112, recipients: [{ pop: 'POP-00050', rel: 'self' }] }];
  assert('newest Cycle first, then the older one once spent', livedFor('POP-00050', two, {}).event.id === 'promotion:POP-00050:112'
    && livedFor('POP-00050', two, { livedSpent: { [livedSpentKey('promotion:POP-00050:112', 'POP-00050')]: 112 } }).event.id === 'retirement:POP-00050:111');
  const dupLog = [LOGH, ['Y3C8', 'POP-00280', '', 'Promotion', 'Promoted', '', 112], ['Y3C8', 'POP-00280', '', 'Promotion', 'Promoted again', '', 112]];
  assert('two same-kind events for one citizen in one Cycle keep two receipts', livedEventsFrom({ log: dupLog }, 112).map((e) => e.id).join() === 'promotion:POP-00280:112,promotion:POP-00280:112#2');
  assert('no cycle → no events', livedEventsFrom({ log }, null).length === 0);
}

console.log('Test S: engine.197 — one lottery over the whole pool');
{
  const pool = [];
  for (let i = 0; i < 400; i++) pool.push({ popId: 'POP-' + String(i).padStart(5, '0'), eventMag: i < 4 ? 14 : 0 });
  const draw = (key) => selectWakeCitizen(pool, { seedKey: key });
  const days = []; for (let d = 1; d <= 28; d++) days.push('2026-10-' + String(d).padStart(2, '0'));
  const picks = days.map((d) => draw(wakeSeedKey(112, 'morning', d)).c.popId);
  assert('same key → same pick', draw(wakeSeedKey(112, 'morning', '2026-10-18')).c.popId === draw(wakeSeedKey(112, 'morning', '2026-10-18')).c.popId);
  assert('the seed carries the date: one Cycle\'s mornings do not all draw one citizen', new Set(picks).size > 20, String(new Set(picks).size));
  assert('every draw is a rotation pick — no slot precedence', days.every((d) => draw(wakeSeedKey(112, 'night', d)).slot === 'rotation'));
  let heavy = 0, n = 0;
  for (let c = 100; c < 160; c++) for (const w of ['morning', 'midday', 'night']) for (const d of days.slice(0, 7)) { n++; if (Number(draw(wakeSeedKey(c, w, d)).c.popId.slice(4)) < 4) heavy++; }
  // weights: 4 × 29 vs 396 × 1 → expected heavy share 116 / 512 ≈ 0.23
  assert('weight is 1 + 2·eventMag (heavy share near 0.23)', heavy / n > 0.17 && heavy / n < 0.29, (heavy / n).toFixed(3));
  const reached = new Set(); for (let c = 0; c < 3000; c++) reached.add(draw(wakeSeedKey(c, 'midday', 'x')).c.popId);
  assert('quiet citizens are reachable (no recent lockout, no floor)', [...reached].filter((p) => Number(p.slice(4)) >= 4).length > 300, String(reached.size));
  assert('a forced POPID in the pool wins', selectWakeCitizen(pool, { forcePop: 'pop-00123', seedKey: 'k' }).c.popId === 'POP-00123' && selectWakeCitizen(pool, { forcePop: 'POP-00123', seedKey: 'k' }).slot === 'forced');
  assert('a forced POPID not in the pool falls to the draw', selectWakeCitizen(pool, { forcePop: 'POP-99999', seedKey: 'k' }).slot === 'rotation');
  assert('empty pool → null', selectWakeCitizen([], { seedKey: 'k' }) === null);
  assert('no deviation term: identical eventMag, wildly different dials, same odds input', (() => {
    const a = [{ popId: 'A', eventMag: 0, cur: { drive: 100 } }, { popId: 'B', eventMag: 0, cur: { drive: 50 } }];
    let ca = 0; for (let c = 0; c < 2000; c++) if (selectWakeCitizen(a, { seedKey: 'd' + c }).c.popId === 'A') ca++;
    return ca > 850 && ca < 1150;
  })());
}

console.log('Test O: pipeline.93 — owed responses');
{
  const { lifeTailOf, chaosOutcomeIndex, owedFrom, owedCandidates, owedFor, owedLivedPrefer, owedShown, owedShownSet, owedWakesUsed, owedStateFrom, owedJournalLine, owedPageKey, wakeAdmission, OWED_RESERVE, OWED_WINDOW } = require('./wakePerception');
  const { VEHICLE_CONFIGS } = require('../utilities/chaosCarsConfig');
  const idx = chaosOutcomeIndex(VEHICLE_CONFIGS);
  const hi = Object.entries(idx).filter(([, v]) => v.severity === 'high' && v.tag).map(([k]) => k.split('|')[1]).sort();
  assert('the config\'s high-severity citizen outcomes are the ruled list', JSON.stringify(hi) === JSON.stringify(['arrested', 'deescalated', 'mail_theft_reported', 'medical_emergency', 'substance_intervention', 'workplace_accident']), hi.join(','));
  assert('reserve is the ruled 6 a Cycle; window is 2 Cycles', OWED_RESERVE === 6 && OWED_WINDOW === 2);

  const chaos = [['CycleId', 'EventId', 'VehicleType', 'TargetScope', 'TargetId', 'TargetTier', 'DiceOutcome', 'PrimaryMetric'],
    [113, 'E1', 'ambulance', 'citizen', 'pop-00001', 3, 'medical_emergency', 'Critical'],
    [113, 'E2', 'bart_train', 'citizen', 'POP-00002', 3, 'medical_hold_on_board', 'Friction'],
    [113, 'E3', 'mail_truck', 'business', 'BIZ-00001', '', 'lost_contract_notice', 'Growth_Rate'],
    [112, 'E4', 'cop_car', 'citizen', 'POP-00003', 3, 'arrested', 'Transgression-Serious'],
    [111, 'E5', 'cop_car', 'citizen', 'POP-00004', 3, 'arrested', 'Transgression-Serious'],
    [114, 'E6', 'cop_car', 'citizen', 'POP-00005', 3, 'arrested', 'Transgression-Serious'],
    [113, 'E7', 'no_such_car', 'citizen', 'POP-00006', 3, 'nothing', 'X'],
    [113, 'E8', 'street_sweeper', 'citizen', 'POP-00007', 3, 'parking_ticket', 'Setback']];
  const casino = [['WagerId', 'CyclePlaced', 'CycleSettled', 'POPID', 'HouseholdId', 'MarketFamily', 'MarketId', 'EventId', 'Side', 'Stake', 'Odds', 'Payout', 'Status'],
    ['HOUSE', '', '', '', '', '', '', '', '', '', '', '', ''],
    ['W1', 112, 113, 'POP-00010', '', 'sports', '', '', '', 1001, '1.8', 0, 'settled-loss'],
    ['W2', 112, 113, 'POP-00011', '', 'sports', '', '', '', 1000, '1.8', 0, 'settled-loss'],
    ['W3', 112, 113, 'POP-00012', '', 'undocked', '', '', '', 400, '2.3', 901, 'settled-win'],
    ['W4', 112, 113, 'POP-00013', '', 'undocked', '', '', '', 400, '2.25', 900, 'settled-win'],
    ['W5', 112, 113, 'POP-00014', '', 'sports', '', '', '', 2000, '1.8', 0, 'void-gate'],
    ['W6', 113, '', 'POP-00015', '', 'sports', '', '', '', 2000, '1.8', 0, 'open']];
  const hospital = [['AdmissionId', 'POPID', 'Name', 'Neighborhood', 'Cause', 'AdmitCycle'], ['H1', 'POP-00020', '', '', 'a fall', 113], ['H0', 'POP-00021', '', '', 'a fall', 105]];
  const judicial = [['CaseId', 'POPID', 'EntryType', 'OpenCycle', 'ArrestCycle', 'SourceSystem'], ['J1', 'POP-00030', 'arrest', 113, 113, 'chaos'], ['J2', 'POP-00031', 'divorce', 113, '', 'civil']];
  const { owed, skipped } = owedFrom({ chaos, casino, hospital, judicial }, 113, idx);
  const ids = owed.map((e) => e.id).sort();
  assert('owed = high + low chaos on citizens in the window, casino over the bars, admissions, arrests', JSON.stringify(ids) ===
    JSON.stringify(['casino:W1', 'casino:W3', 'chaos:E1', 'chaos:E2', 'chaos:E4', 'chaos:E8', 'hospital:H1', 'judicial:J1']), ids.join(','));
  assert('tiers: high chaos and the ruled classes 1, low chaos 2', owed.filter((e) => e.tier === 2).map((e) => e.id).sort().join(',') === 'chaos:E2,chaos:E8');
  assert('an outcome the config does not know is skipped out loud', skipped.length === 1 && /E7/.test(skipped[0]), skipped.join('|'));
  assert('a wager at the bar, a 500 net win, a voided or open slip do not owe', !ids.some((i) => /W2|W4|W5|W6/.test(i)));
  assert('a civil case with no arrest does not owe; a lapsed or future hit does not owe', !ids.some((i) => /J2|E5|E6|H0/.test(i)));
  assert('POPIDs fold to upper case', owed.find((e) => e.id === 'chaos:E1').pop === 'POP-00001');
  const e8 = owed.find((e) => e.id === 'chaos:E8');
  // engine.395 (agy diff F1): the line's words come from the line library — the pin is the outcome's dial-tag line that week
  assert('the chaos pin matches the line the engine wrote, old words or the library\'s (live POP-00494 C113 shape)', e8.pin.stamp === 'Y3C9' &&
    e8.pin.re.test('[Setback] Street sweeper: parking ticket.') && e8.pin.re.test('[Setback] came back to a ticket under the wiper and paid it before lunch') &&
    !e8.pin.re.test('[Friction] came back to a ticket'), String(e8.pin.re));

  // each citizen's own life lines, in the engine writers' shapes (chaosEventText_, casinoLine_)
  const LINES = {
    'POP-00001': ['Y3C9 — [Critical] Ambulance: medical emergency.'],
    'POP-00002': ['Y3C9 — [Friction] BART train: medical hold on board.'],
    'POP-00003': ['Y3C8 — [Transgression-Serious] Cop car: arrested.', 'Y3C9 — [Casino] the slip came back empty'],
    'POP-00010': ['Y3C9 — [Casino] the slip came back empty'],
    'POP-00012': ['Y3C9 — [Casino] the window paid — the week changed color'],
    'POP-00020': ['Y3C9 — [Health] a fall on the stairs'],
    'POP-00007': ['Y3C9 — [Setback] Street sweeper: parking ticket.'],
  };
  const pool = [['POP-00001', 5], ['POP-00002', 0], ['POP-00003', 9], ['POP-00010', 1], ['POP-00012', 1], ['POP-00020', 2], ['POP-00007', 0]]
    .map(([popId, eventMag]) => ({ popId, eventMag, lifeLines: LINES[popId] }));
  const livedH1 = [{ id: 'hospital:H1:113:in', kind: 'hospital', cycle: 113, subject: 'POP-00020', recipients: [{ pop: 'POP-00020', rel: 'self' }], phase: 'admitted', cause: 'a fall' }];
  const oc = owedCandidates(pool, owed, {}, livedH1);
  assert('ranked by the citizen\'s own eventMag, then newest, then id', oc.ready.map((e) => e.pop).join(',') === 'POP-00003,POP-00001,POP-00020,POP-00010,POP-00012', oc.ready.map((e) => e.pop).join(','));
  assert('an owed citizen outside the pool is reported, not dropped', oc.notInPool.map((e) => e.id).join(',') === 'judicial:J1');
  const allSpent = {}; owed.filter((e) => e.tier === 1).forEach((e) => { (allSpent.owedSpent = allSpent.owedSpent || {})[e.id] = 113; });
  const oc2 = owedCandidates(pool, owed, allSpent, livedH1);
  assert('a Cycle where a severe event fired never absorbs its low ones, even once all are reached', oc2.ready.length === 0 && oc2.severeCycles.join(',') === '112,113');
  const oc3 = owedCandidates(pool, owed.filter((e) => e.tier === 2), {});
  assert('no severe event → the low citizen hits take the reserved wakes', oc3.ready.map((e) => e.pop).sort().join(',') === 'POP-00002,POP-00007');
  const lastWeek = owed.filter((e) => e.tier === 2 || e.cycle === 112);
  const oc4 = owedCandidates(pool, lastWeek, {}, livedH1);
  assert('absorption is per Cycle: a severe hit last Cycle does not block this Cycle\'s low ones, and ranks first', oc4.ready.map((e) => e.pop).join(',') === 'POP-00003,POP-00002,POP-00007', oc4.ready.map((e) => e.pop).join(','));
  const twice = owedCandidates(pool, owed.concat([{ id: 'casino:WX', pop: 'POP-00003', kind: 'casino', tier: 1, cycle: 113,
    pin: { stamp: 'Y3C9', re: /^\[(Casino|Setback)\] the (slip came back empty|window took the last of it)/ } }]), {}, livedH1);
  assert('two events on one citizen hold one place', twice.ready.filter((e) => e.pop === 'POP-00003').length === 1);

  const big = []; for (let i = 0; i < 300; i++) big.push({ popId: 'POP-' + String(i + 100).padStart(5, '0'), eventMag: 0 });
  const bigPool = big.concat(pool);
  const plain = (k) => selectWakeCitizen(bigPool, { seedKey: k }).c.popId;
  assert('reserve 0 → the old draw, owed list ignored', ['a', 'b', 'c', 'd', 'e'].every((k) => {
    const p = selectWakeCitizen(bigPool, { seedKey: k, owedReady: oc.ready, owedReserve: 0, owedUsed: 0 });
    return p.slot === 'rotation' && p.c.popId === plain(k);
  }));
  const sel = selectWakeCitizen(bigPool, { seedKey: 'a', owedReady: oc.ready, owedReserve: 6, owedUsed: 0 });
  assert('reserve open → the top owed citizen, slot owed', sel.slot === 'owed' && sel.c.popId === 'POP-00003');
  assert('reserve used up → back to the draw', selectWakeCitizen(bigPool, { seedKey: 'a', owedReady: oc.ready, owedReserve: 6, owedUsed: 6 }).slot === 'rotation');
  assert('a forced POPID beats the owed slot', selectWakeCitizen(bigPool, { forcePop: 'POP-00150', seedKey: 'a', owedReady: oc.ready, owedReserve: 6, owedUsed: 0 }).slot === 'forced');

  // codex re-review F4 — receipts are a two-phase journal: pending before the page, then shown or failed
  const J = (o) => owedJournalLine(o);
  const jl = [
    J({ key: 'k1', cycle: 113, pop: 'POP-00001', slot: 'owed', ids: owed.filter((e) => e.pop === 'POP-00001'), status: 'pending' }),
    J({ key: 'k1', cycle: 113, pop: 'POP-00001', slot: 'owed', ids: ['chaos:E1'], status: 'shown' }),
    J({ key: 'k2', cycle: 113, pop: 'POP-00003', slot: 'rotation', ids: ['chaos:E4'], status: 'pending' }),
    J({ key: 'k2', cycle: 113, pop: 'POP-00003', slot: 'rotation', ids: ['chaos:E4'], status: 'shown' }),
    J({ key: 'k3', cycle: 113, pop: 'POP-00010', slot: 'owed', ids: ['casino:W1'], status: 'pending' }),
    J({ key: 'k4', cycle: 113, pop: 'POP-00012', slot: 'owed', ids: ['casino:W3'], status: 'pending' }),
    J({ key: 'k0', cycle: 111, pop: 'POP-00020', slot: 'owed', ids: ['hospital:H1'], status: 'shown' })].join('');
  assert('the journal line carries ids, never whole events', JSON.parse(jl.split('\n')[0]).ids.join(',') === 'chaos:E1');
  const js = owedStateFrom(jl, 113);
  assert('owedFor = the woken citizen\'s unspent events', owedFor('pop-00001', owed, {}).length === 1 && owedFor('pop-00001', owed, {})[0].id === 'chaos:E1');
  assert('shown → spent; an owed slot counts one reserved wake, a rotation wake none', owedFor('POP-00001', owed, js).length === 0 && owedFor('POP-00003', owed, js).length === 0 && js.owedWakes[113] === 3);
  assert('round 3 F2: pending alone (a page error, or a crash) → spent, counted, reported unconfirmed — never re-owed',
    owedFor('POP-00010', owed, js).length === 0 && !!js.owedSpent['casino:W3'] && js.unconfirmed.sort().join(',') === 'k3,k4');
  assert('only the window is read: nothing ages, an old Cycle is simply not counted', !js.owedSpent['hospital:H1'] && !js.owedWakes[111]);
  const e0 = owedStateFrom('', 113);
  assert('an empty or missing journal is an empty state', JSON.stringify([e0.owedSpent, e0.owedWakes, e0.unconfirmed]) === '[{},{},[]]' && e0.pageKeys.size === 0);

  // codex round 5 — the page key is the page customId's parts: citizen + Cycle + daypart (+ weekday, pipeline.94)
  const pk = owedPageKey('pop-00001', 113, 'morning');
  const day1 = wakeSeedKey(113, 'morning', '2026-10-29') + '|POP-00001|2026-10-29T12:30:00.000Z';
  const jr = J({ key: day1, page: pk, cycle: 113, pop: 'POP-00001', slot: 'rotation', ids: [], status: 'pending' })
    + J({ key: day1, page: pk, cycle: 113, pop: 'POP-00001', slot: 'rotation', ids: [], status: 'shown' });
  assert('round 5: with no weekday key, a morning wake on another day of the same Cycle sees the page key taken', owedStateFrom(jr, 113).pageKeys.has(owedPageKey('POP-00001', 113, 'morning')));
  const jd = J({ key: day1, page: owedPageKey('POP-00001', 113, 'morning', 'thu'), cycle: 113, pop: 'POP-00001', slot: 'rotation', ids: [], status: 'shown' });
  assert('pipeline.94: keyed by weekday, another weekday of the Cycle is its own page; the same weekday is taken',
    !owedStateFrom(jd, 113).pageKeys.has(owedPageKey('POP-00001', 113, 'morning', 'fri')) && owedStateFrom(jd, 113).pageKeys.has(owedPageKey('POP-00001', 113, 'morning', 'thu'))
    && !owedStateFrom(jd, 113).pageKeys.has(owedPageKey('POP-00001', 113, 'morning')));
  assert('pipeline.94: the weekday rides last on the page key', owedPageKey('pop-00001', 113, 'morning', 'thu') === 'POP-00001|c113|morning|thu');
  assert('round 5: another daypart, citizen or Cycle is a different page key', !owedStateFrom(jr, 113).pageKeys.has(owedPageKey('POP-00001', 113, 'midday'))
    && !owedStateFrom(jr, 113).pageKeys.has(owedPageKey('POP-00002', 113, 'morning')) && !owedStateFrom(jr, 114).pageKeys.has(owedPageKey('POP-00001', 114, 'morning')));
  assert('round 5: the page key is built from the same three parts as the page customId', /^POP-00001\|c113\|morning$/.test(pk));
  assert('round 4: a journaled wake with nothing owed spends nothing and counts no reserved wake', JSON.stringify(owedStateFrom(jr, 113).owedSpent) === '{}' && !owedStateFrom(jr, 113).owedWakes[113]);
  assert('round 4: owed on, lock taken → owed; lock held elsewhere → the wake does not run', wakeAdmission({ owedRes: 6, dry: false, lockTaken: true }) === 'owed'
    && wakeAdmission({ owedRes: 6, dry: false, lockTaken: false }) === 'skip');
  assert('round 4: owed off, or a dry run → the plain wake, no lock asked', wakeAdmission({ owedRes: 0, dry: false, lockTaken: false }) === 'plain' && wakeAdmission({ owedRes: 6, dry: true, lockTaken: false }) === 'plain');
  assert('an unreadable journal line throws (the wake holds owed, loudly)', (() => { try { owedStateFrom(jl + '{"key":"k5","cyc\n', 113); return false; } catch (e) { return /unreadable line/.test(e.message); } })());
  assert('an owed slot counts its wake even if nothing was shown', owedStateFrom(J({ key: 'k9', cycle: 113, pop: 'P', slot: 'owed', ids: [], status: 'shown' }), 113).owedWakes[113] === 1);

  // codex F1 — a hospital mark is shown only by its own admission line, preferred over a newer lived event
  const livedTwo = [
    { id: 'hospital:H9:112:in', kind: 'hospital', cycle: 112, subject: 'POP-00040', recipients: [{ pop: 'POP-00040', rel: 'self' }], phase: 'admitted', cause: 'a fall' },
    { id: 'birth:POP-00040:113', kind: 'birth', cycle: 113, subject: 'POP-00040', recipients: [{ pop: 'POP-00040', rel: 'self' }] }];
  const h9 = { id: 'hospital:H9', pop: 'POP-00040', kind: 'hospital', tier: 1, cycle: 112, pin: null };
  assert('F1: unpreferred, the newer birth wins the lived line', livedFor('POP-00040', livedTwo, {}).event.kind === 'birth');
  const pickH = livedFor('POP-00040', livedTwo, {}, owedLivedPrefer(h9));
  assert('F1: preferred, the owed admission is the lived line and counts as shown', pickH.event.id === 'hospital:H9:112:in' && owedShown(h9, '', pickH));
  assert('F1: the birth as the lived line does not count as showing the admission', !owedShown(h9, '', livedFor('POP-00040', livedTwo, {})));
  const p40 = [{ popId: 'POP-00040', eventMag: 1, lifeLines: [] }];
  assert('F1: no lived admission (read failed or spent) → not reserved, reported', (() => {
    const a = owedCandidates(p40, [h9], {}, []);
    const b = owedCandidates(p40, [h9], { livedSpent: { 'hospital:H9:112:in:POP-00040': 112 } }, livedTwo);
    return a.ready.length === 0 && a.unshowable.length === 1 && b.ready.length === 0 && b.unshowable.length === 1;
  })());

  // codex F2 — a big loss and a small win in one Cycle: the loss pins the loss line, never the win's
  const f2 = owedFrom({ casino: [casino[0],
    ['W7', 112, 113, 'POP-00050', '', 'sports', '', '', '', 1200, '1.8', 0, 'settled-loss'],
    ['W8', 112, 113, 'POP-00050', '', 'sports', '', '', '', 50, '3', 150, 'settled-win']] }, 113, idx).owed;
  const f2Lines = ['Y3C9 — [Casino] the slip came back empty', 'Y3C9 — [Neighborhood] a', 'Y3C9 — [Neighborhood] b', 'Y3C9 — [Neighborhood] c',
    'Y3C9 — [Neighborhood] d', 'Y3C9 — [Neighborhood] e', 'Y3C9 — [Casino] the window paid — the week changed color'];
  const f2Block = lifeTailOf(f2Lines, f2.map((e) => e.pin));
  assert('F2: only the over-bar loss owes', f2.length === 1 && f2[0].id === 'casino:W7');
  assert('F2: the loss pin keeps the loss line and is shown', f2Block.includes('the slip came back empty') && owedShown(f2[0], f2Block, null));
  assert('F2: the loss pin cannot be satisfied by a win line', !owedShown(f2[0], 'Y3C9 — [Casino] the window paid — the week changed color', null));
  assert('F2: the Setback loss variants count as the loss', owedShown(f2[0], 'Y3C9 — [Setback] the window took the last of it — borrowed to walk home', null)
    && owedShown(f2[0], 'Y3C9 — [Setback] the slip came back empty — and it was most of what there was', null));
  // engine.373: the sized lines name the bet and the money in ECL words — the pin holds by tag; a placed or refunded slip never satisfies it
  const f2New = ['Y3C9 — [Casino-Loss-L] tore up the slip — $1,200 on the Oaks to win their next game', 'Y3C9 — [Neighborhood] a', 'Y3C9 — [Neighborhood] b',
    'Y3C9 — [Neighborhood] c', 'Y3C9 — [Neighborhood] d', 'Y3C9 — [Neighborhood] e', 'Y3C9 — [Casino-Win-S] walked out $150 heavier on a bet on the Oaks to lose their next game'];
  const f2NewBlock = lifeTailOf(f2New, f2.map((e) => e.pin));
  assert('373: the loss pin keeps a new-form loss line in view', f2NewBlock.includes('tore up the slip') && owedShown(f2[0], f2NewBlock, null));
  assert('373: a new-form win, a placed bet or a refund never satisfies the loss pin',
    !owedShown(f2[0], 'Y3C9 — [Casino-Win-S] walked out $150 heavier on a bet on the Oaks to lose their next game', null) &&
    !owedShown(f2[0], 'Y3C9 — [Casino-Bet] put $1,200 at the window on the Oaks to win their next game', null) &&
    !owedShown(f2[0], "Y3C9 — [Casino-Void] the slip came back: the A's season ended before the game; the $1,200 on the A's to win their next game was never spent", null));

  // codex F3 — a reconcile row is not a new arrest; an arrest with no Transgression line is not reserved
  const f3 = owedFrom({ judicial: [['CaseId', 'POPID', 'ArrestCycle', 'SourceSystem'], ['J8', 'POP-00060', 113, 'reconcile'], ['J9', 'POP-00061', 113, 'chaos']] }, 113, idx);
  assert('F3: the reconcile row is skipped out loud, the real arrest owes', f3.owed.map((e) => e.id).join(',') === 'judicial:J9' && /J8.*reconcile/.test(f3.skipped.join('|')));
  const f3h = owedFrom({ judicial: [['CaseId', 'POPID', 'ArrestCycle'], ['J-REC', 'POP-00062', 113]] }, 113, idx);
  assert('re-review F3: a court tab without SourceSystem owes nothing, is reported, and counts as unknown', f3h.owed.length === 0 && /Judicial_Ledger: no SourceSystem/.test(f3h.skipped.join('|')) && f3h.unknownTabs.includes('Judicial_Ledger'));
  const f3c = owedCandidates([{ popId: 'POP-00061', eventMag: 1, lifeLines: ['Y3C9 — [Money] the fine came due'] }], f3.owed, {}, []);
  assert('F3: no arrest line in their history → not reserved, reported', f3c.ready.length === 0 && f3c.unshowable.length === 1);

  // codex F4 — six events on one citizen: five fit the block, only those five are shown (and spent)
  const six = [0, 1, 2, 3, 4, 5].map((i) => ({ id: 'chaos:S' + i, pop: 'POP-00070', kind: 'chaos', tier: 1, cycle: 113, pin: { stamp: 'Y3C9', body: `[Setback] Cop car: hit ${i}.` } }));
  const sixBlock = lifeTailOf(six.map((e) => 'Y3C9 — ' + e.pin.body), six.map((e) => e.pin));
  const sixShown = six.filter((e) => owedShown(e, sixBlock, null));
  assert('F4: only the events that made the block count as shown; the rest stay owed', sixShown.length === 5 && !sixShown.includes(six[0]));

  // codex re-review F1 — one line never stands for two events: each claims its own occurrence
  const two = owedFrom({ casino: [casino[0],
    ['W10', 112, 113, 'POP-00090', '', 'sports', '', '', '', 1500, '1.8', 0, 'settled-loss'],
    ['W11', 112, 113, 'POP-00090', '', 'sports', '', '', '', 2000, '1.8', 0, 'settled-loss']] }, 113, idx).owed;
  assert('re-review F1: two over-bar losses, one loss line visible → one shown, one stays owed',
    owedShownSet(two, 'Y3C9 — [Casino] the slip came back empty\nY3C9 — [Neighborhood] a', null).length === 1);
  assert('re-review F1: two loss lines visible → both shown',
    owedShownSet(two, 'Y3C9 — [Casino] the slip came back empty\nY3C9 — [Setback] the slip came back empty — and it was most of what there was', null).length === 2);
  const twoLines = ['Y3C9 — [Casino] the slip came back empty', 'Y3C9 — [Setback] the window took the last of it — borrowed to walk home',
    'Y3C9 — [Neighborhood] a', 'Y3C9 — [Neighborhood] b', 'Y3C9 — [Neighborhood] c', 'Y3C9 — [Neighborhood] d', 'Y3C9 — [Neighborhood] e'];
  assert('re-review F1: two same-pattern pins keep two different lines', owedShownSet(two, lifeTailOf(twoLines, two.map((e) => e.pin)), null).length === 2);
  const sameLines = ['Y3C9 — [Casino] the slip came back empty', 'Y3C9 — [Casino] the slip came back empty',
    'Y3C9 — [Neighborhood] a', 'Y3C9 — [Neighborhood] b', 'Y3C9 — [Neighborhood] c', 'Y3C9 — [Neighborhood] d', 'Y3C9 — [Neighborhood] e'];
  const sameBlock = lifeTailOf(sameLines, two.map((e) => e.pin));
  assert('round 3 F1: two identical loss lines both survive pinning, so both losses are shown',
    sameBlock.split('\n').filter((l) => /slip came back empty/.test(l)).length === 2 && owedShownSet(two, sameBlock, null).length === 2, sameBlock.replace(/\n/g, ' / '));
  const exactAndRe = [{ id: 'chaos:X', pop: 'P', kind: 'chaos', tier: 1, cycle: 113, pin: { stamp: 'Y3C9', body: '[Transgression-Serious] Cop car: arrested.' } },
    { id: 'judicial:X', pop: 'P', kind: 'judicial', tier: 1, cycle: 113, pin: { stamp: 'Y3C9', re: /^\[Transgression-/ } }];
  assert('re-review F1: an exact chaos pin claims its line first; the arrest pattern cannot reuse it',
    owedShownSet(exactAndRe, 'Y3C9 — [Transgression-Serious] Cop car: arrested.', null).map((e) => e.id).join(',') === 'chaos:X');

  // codex re-review F2 — an unread listed tab holds absorption: unknown is not zero
  const milestone = [['Timestamp', 'POPID', 'Name', 'EventTag', 'EventText', 'Neighborhood', 'Cycle']]; // engine.333: the fifth owed tab, quiet here
  const lowOnly = owedFrom({ chaos, hospital: [hospital[0]], judicial: [judicial[0]], milestone }, 113, idx);
  assert('re-review F2: Casino_Ledger unread → reported unknown', lowOnly.unknownTabs.join(',') === 'Casino_Ledger');
  const lowPool = [{ popId: 'POP-00002', eventMag: 0, lifeLines: LINES['POP-00002'] }];
  const lowEvents = lowOnly.owed.filter((e) => e.tier === 2);
  assert('re-review F2: absorption held → the low hit waits', owedCandidates(lowPool, lowEvents, {}, [], { absorb: false }).ready.length === 0);
  assert('re-review F2: every listed tab read and quiet → the low hit absorbs', owedCandidates(lowPool, lowEvents, {}, [], { absorb: true }).ready.length === 1
    && owedFrom({ chaos, casino: [casino[0]], hospital: [hospital[0]], judicial: [judicial[0]], milestone }, 113, idx).unknownTabs.length === 0);

  // codex F5 — a missing column is a loud skip and the other tabs still owe
  const f5 = owedFrom({ hospital: [['AdmissionId', 'POPID', 'Cause'], ['H5', 'POP-00080', 'x']], chaos }, 113, idx);
  assert('F5: a tab without its cycle column is reported, the others still read', /Hospital_Ledger: no AdmitCycle/.test(f5.skipped.join('|')) && f5.owed.some((e) => e.kind === 'chaos'));

  const life = ['Y3C8 — [Wedding] married Ana', 'Y3C9 — [Friction] BART train: medical hold on board.',
    'Y3C9 — [Friction] heard the rent talk on the block turn sharp', 'Y3C9 — [Sports-Fandom-Up-S] argued the bullpen order',
    'Y3C9 — [Neighborhood-Composure-Down-S] compared rent notes', 'Y3C9 — [Micro-Event] lost a glove', 'Y3C9 — [Personal-Openness-Up-S] laughed alone'];
  const pin = { stamp: 'Y3C9', body: '[Friction] BART train: medical hold on board.' };
  assert('unpinned, a busy week trims the hit out of the block', !lifeTailOf(life).includes('medical hold'));
  const pinned = lifeTailOf(life, [pin]).split('\n');
  assert('pinned, the hit stays — five lines, chronological, the salient wedding kept', pinned.length === 5 && pinned[1] === life[1] && pinned[0] === life[0] && pinned[4] === life[6], pinned.join(' / '));
  const noHit = life.filter((l, i) => i !== 1);
  assert('a pin matches the exact line, never a same-tag same-Cycle neighbour', lifeTailOf(noHit, [pin]) === lifeTailOf(noHit));
  assert('a pin on another Cycle\'s stamp matches nothing → the plain block', lifeTailOf(life, [{ stamp: 'Y3C8', body: pin.body }]) === lifeTailOf(life));
  assert('the casino pin keeps the engine\'s own line', lifeTailOf(['Y3C8 — [Casino] the window paid — the week changed color'].concat(life.slice(2).map((l) => l.replace('Y3C9', 'Y3C8'))), [{ stamp: 'Y3C8', re: /^\[(Casino|Setback)\] the (window|slip)/ }]).includes('the window paid'));
  assert('many pins never grow the block past five', lifeTailOf(life, life.map((l) => ({ stamp: l.slice(0, 4), body: l.slice(7) }))).split('\n').length === 5);
}

console.log('Test P: engine.197 D1 — buildPool says why a row did not reach the pool');
const poolCases = (async () => {
  const sheets = require('/root/GodWorld/lib/sheets');
  const { buildPool } = require('./wakePerception');
  const real = { raw: sheets.getRawSheetData, obj: sheets.getSheetAsObjects };
  const flat = JSON.stringify({ base: { drive: 50, sociability: 50, warmth: 50, openness: 50, composure: 50, integrity: 50, family: 50, outabout: 50, fandom: 50 }, mood: {}, folded: 111 });
  const H = ['POPID', 'First', 'Last', 'Neighborhood', 'DialState', 'BirthYear', 'LifeHistory'];
  const ledger = [H,
    ['POP-00810', 'An', 'Lopez', 'Fruitvale', flat, 1990, ''],               // flat dials, no history: in at floors 0
    ['POP-00811', 'No', 'Dials', 'Fruitvale', '', 1990, 'x'],                // no DialState
    ['POP-00812', 'Bad', 'Dials', 'Fruitvale', '{not json', 1990, 'x'],      // unparseable
    ['POP-00813', 'No', 'Hood', '', flat, 1990, 'x'],                        // no hood
    ['POP-00594', 'Robert', 'Corliss', 'Lake Merritt', flat, 1980, 'x']];    // W3: no surname line any more
  sheets.getRawSheetData = async (tab) => (tab === 'Simulation_Ledger' ? ledger : [[]]);
  sheets.getSheetAsObjects = async () => [];
  try {
    const st = {};
    const open = await buildPool({ shapedMin: 0, lifeMinChars: 0, stats: st });
    assert('floors 0: a flat-dial, no-history citizen is in', open.some((p) => p.popId === 'POP-00810'));
    assert('stats count each skip by reason', st.rows === 5 && st.dial === 2 && st.nameHood === 1 && st.rule === 0, JSON.stringify(st));
    assert('W3: a Corliss is in the pool by POPID (builder 2026-10-17: any citizen can wake)', open.some((p) => p.popId === 'POP-00594'));
    assert('pool + skips = ledger rows', open.length + st.dial + st.nameHood + st.rule === st.rows, open.length + ' ' + JSON.stringify(st));
    const st2 = {};
    const shaped = await buildPool({ stats: st2 });
    assert('default floors still apply for the other callers (rule skips counted)', !shaped.some((p) => p.popId === 'POP-00810') && st2.rule === 3 && st2.dial === 2, JSON.stringify(st2)); // the floor is checked before name/hood
    assert('no stats object → no throw, same pool', (await buildPool({ shapedMin: 0, lifeMinChars: 0 })).length === open.length);
    assert('pipeline.110: buildPool puts no office on an entry (citizenVoice / exchange keep their lines)', open.concat(shaped).every((p) => !('office' in p)));
  } finally { sheets.getRawSheetData = real.raw; sheets.getSheetAsObjects = real.obj; }
})();

console.log('Test N: engine.197 M2 — her journal, one intake row a night, write-once');
{
  const at = (iso) => centralClock(new Date(iso));
  assert('19:00 CDT is 00:00Z next day and keys to its Central date', JSON.stringify(at('2026-10-18T00:00:00Z')) === JSON.stringify({ date: '2026-10-17', hour: 19 }), JSON.stringify(at('2026-10-18T00:00:00Z')));
  assert('a run at 23:59 CDT that appends at 00:01 CDT keys to the captured date', at('2026-10-18T04:59:00Z').date === '2026-10-17' && at('2026-10-18T05:01:00Z').date === '2026-10-18');
  assert('h23: 12:00 CDT is hour 12, 07:00 is 7 (not evening)', at('2026-10-17T17:00:00Z').hour === 12 && at('2026-10-17T12:00:00Z').hour === 7);
  assert('CST in winter: 19:00 CST = 01:00Z', JSON.stringify(at('2026-12-02T01:00:00Z')) === JSON.stringify({ date: '2026-12-01', hour: 19 }));
  const H = ['Timestamp', 'POPID', 'Cycle', 'Daypart', 'Tag', 'ReflectionExcerpt', 'Applied', 'Affect']; // live header (A–H)
  const row = (ts, pop, d) => [ts, pop, 112, d, 'Family', 'x', 'no', 'Calm', '', '', ''];
  assert('no row that night → append', planNightlyIntake([H, row('2026-10-17T00:00:05Z', 'POP-00005', 'nightly')], 'POP-00005', '2026-10-17') === 'append');
  assert('the night already in → present (write-once, never updated)', planNightlyIntake([H, row('2026-10-18T00:00:05Z', 'POP-00005', 'nightly')], 'POP-00005', '2026-10-17') === 'present');
  assert('her wake rows and other citizens\' nightly-looking rows do not count', planNightlyIntake([H, row('2026-10-18T00:00:05Z', 'POP-00005', 'night'), row('2026-10-18T00:00:05Z', 'POP-00810', 'nightly')], 'POP-00005', '2026-10-17') === 'append');
  assert('two rows that night → ambiguous, nothing appends', planNightlyIntake([H, row('2026-10-18T00:00:05Z', 'POP-00005', 'nightly'), row('2026-10-18T00:30:00Z', 'POP-00005', 'nightly')], 'POP-00005', '2026-10-17') === 'ambiguous');
  assert('an unparseable timestamp on her nightly row → ambiguous', planNightlyIntake([H, row('garbage', 'POP-00005', 'nightly')], 'POP-00005', '2026-10-17') === 'ambiguous');
  assert('no header / empty read / [[]] / wrong header → ambiguous', ['', null, [[]], [['Timestamp', 'POPID']]].every((x) => planNightlyIntake(x === '' ? [] : x, 'POP-00005', '2026-10-17') === 'ambiguous'));
  assert('a truncated identity-only match is not proof → ambiguous', planNightlyIntake([H, ['2026-10-18T00:00:05Z', 'POP-00005', 112, 'nightly']], 'POP-00005', '2026-10-17') === 'ambiguous');
  const r = nightlyIntakeRow({ instantIso: '2026-10-18T00:00:05Z', popId: 'pop-00005', cycle: 112, cls: { event: 'Family', affect: 'Warm', tension: 'Will Sarah call?', resolves: 0 }, body: 'Robert made soup.\nWe ate outside.', bondTarget: 'POP-00594' });
  assert('row A–K in the wake shape; resolves empty even when the classifier set one', r.length === 11 && r[1] === 'POP-00005' && r[3] === 'nightly' && r[5] === 'Robert made soup. We ate outside.' && r[6] === 'no' && r[8] === 'POP-00594' && r[9] === 'Will Sarah call?' && r[10] === '', JSON.stringify(r));
  assert('snippet travels whole (no cap since ebcf159d), newlines flattened', nightlyIntakeRow({ body: 'a'.repeat(400), cls: {} })[5].length === 400 && nightlyIntakeRow({ body: 'a\nb', cls: {} })[5] === 'a b');
  assert('a spooled row is valid only for the night its file names', validNightlyRow(r, 'POP-00005', '2026-10-17') && !validNightlyRow(r, 'POP-00005', '2026-10-18') && !validNightlyRow(r, 'POP-00810', '2026-10-17') && !validNightlyRow(r.slice(0, 8), 'POP-00005', '2026-10-17'));
}

const lockCases = (async () => {
  const os = require('os'), path = require('path'), cp = require('child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wplock-'));
  const lock = path.join(dir, 'x.lock'), out = path.join(dir, 'out');
  const child = `const { withFileLock } = require(${JSON.stringify(path.join(__dirname, 'wakePerception'))});
    withFileLock(${JSON.stringify(lock)}, async () => { require('fs').appendFileSync(${JSON.stringify(out)}, 'ran\\n'); await new Promise((r) => setTimeout(r, 1500)); return 1; })
      .then((v) => { if (v === null) require('fs').appendFileSync(${JSON.stringify(out)}, 'skipped\\n'); });`;
  const run = () => new Promise((res) => { const p = cp.spawn(process.execPath, [...process.execArgv, '-e', child], { stdio: 'ignore', env: process.env }); p.on('exit', res); });
  await Promise.all([run(), run()]);
  const lines = fs.readFileSync(out, 'utf8').trim().split('\n').sort();
  assert('two processes contend: exactly one runs, one skips', lines.join() === 'ran,skipped', lines.join());
  assert('the lock is released after the run', !fs.existsSync(lock));
  const dead = await new Promise((res) => { const p = cp.spawn(process.execPath, ['-e', '0']); p.on('exit', () => res(p.pid)); });
  fs.writeFileSync(lock, dead + ' oldtoken');
  let said = '';
  assert('a dead owner\'s lock is broken, and reported', (await withFileLock(lock, async () => 'got', (m) => { said = m; })) === 'got' && /dead run/.test(said) && !fs.existsSync(lock + '.break'));
  fs.writeFileSync(lock, dead + ' oldtoken'); fs.writeFileSync(lock + '.break', process.pid + ' breaker');
  assert('a held break mutex → fail closed, the dead lock left for its holder', (await withFileLock(lock, async () => 'got')) === null && fs.readFileSync(lock, 'utf8') === dead + ' oldtoken');
  fs.unlinkSync(lock + '.break');
  fs.writeFileSync(lock, '');
  assert('an empty / unparseable lock is unknown ownership → fail closed, untouched', (await withFileLock(lock, async () => 'got')) === null && fs.readFileSync(lock, 'utf8') === '');
  fs.unlinkSync(lock);
  fs.writeFileSync(lock, process.pid + ' livetoken'); const old = new Date(Date.now() - 86400e3); fs.utimesSync(lock, old, old);
  assert('a live owner keeps the lock however old it is', (await withFileLock(lock, async () => 'got')) === null && fs.readFileSync(lock, 'utf8') === process.pid + ' livetoken');
  fs.unlinkSync(lock);
  await withFileLock(lock, async () => { fs.writeFileSync(lock, process.pid + ' someoneelse'); });
  assert('release never deletes a lock that is not this run\'s', fs.existsSync(lock) && fs.readFileSync(lock, 'utf8') === process.pid + ' someoneelse');
  // stress: 8 processes race a dead lock, 3 rounds; each records in/out in an append-only receipt
  const rcpt = path.join(dir, 'rcpt');
  const racer = `const fs = require('fs'); const { withFileLock } = require(${JSON.stringify(path.join(__dirname, 'wakePerception'))});
    withFileLock(${JSON.stringify(lock)}, async () => { fs.appendFileSync(${JSON.stringify(rcpt)}, 'in\\n'); await new Promise((r) => setTimeout(r, 400)); fs.appendFileSync(${JSON.stringify(rcpt)}, 'out\\n'); });`;
  let maxIn = 0, entered = 0;
  fs.writeFileSync(rcpt, '');
  for (let round = 0; round < 3; round++) {
    const deadPid = await new Promise((res) => { const p = cp.spawn(process.execPath, ['-e', '0']); p.on('exit', () => res(p.pid)); });
    fs.writeFileSync(lock, deadPid + ' deadtoken');
    await Promise.all(Array.from({ length: 8 }, () => new Promise((res) => { const p = cp.spawn(process.execPath, [...process.execArgv, '-e', racer], { stdio: 'ignore', env: process.env }); p.on('exit', res); })));
    let cur = 0;
    for (const l of fs.readFileSync(rcpt, 'utf8').trim().split('\n')) { if (l === 'in') { cur++; entered++; maxIn = Math.max(maxIn, cur); } else cur--; }
    fs.writeFileSync(rcpt, '');
  }
  assert('8 processes × 3 rounds on a dead lock: never two inside at once, someone always gets in', maxIn === 1 && entered >= 3, 'maxIn ' + maxIn + ' entered ' + entered);
  fs.rmSync(dir, { recursive: true, force: true });
})();

const spoolCases = (async () => {
  const os = require('os'), path = require('path'), cp = require('child_process');
  const H = ['Timestamp', 'POPID', 'Cycle', 'Daypart', 'Tag', 'ReflectionExcerpt', 'Applied', 'Affect'];
  const mk = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wpspool-')); return { d, spool: path.join(d, 'spool'), lock: path.join(d, 'x.lock') }; };
  const rowFor = (iso) => nightlyIntakeRow({ instantIso: iso, popId: 'POP-00005', cycle: 112, cls: { event: 'Family', affect: 'Warm' }, body: 'Robert made soup.' });
  const fake = () => { const sheet = [H.slice()]; let fail = 0; return { sheet, failNext: () => { fail++; },
    readRows: async () => sheet.map((x) => x.slice()), appendRow: async (row) => { if (fail) { fail--; throw new Error('sheet 503'); } sheet.push(row.slice()); } }; };

  { const t = mk(), f = fake(), log = [];
    spoolNightlyRow(t.spool, '2026-10-17', rowFor('2026-10-18T00:00:05Z'));
    f.failNext();
    await flushNightlySpool({ dir: t.spool, lockPath: t.lock, popId: 'POP-00005', readRows: f.readRows, appendRow: f.appendRow, log: (m) => log.push(m) }).catch(() => {});
    assert('an append that throws leaves the night spooled', fs.existsSync(path.join(t.spool, '2026-10-17.json')) && f.sheet.length === 1 && !fs.existsSync(t.lock));
    const res = await flushNightlySpool({ dir: t.spool, lockPath: t.lock, popId: 'POP-00005', readRows: f.readRows, appendRow: f.appendRow });
    assert('the next run appends it once and clears it on read-back', f.sheet.length === 2 && !fs.existsSync(path.join(t.spool, '2026-10-17.json')) && res.done.join() === '2026-10-17');
    await flushNightlySpool({ dir: t.spool, lockPath: t.lock, popId: 'POP-00005', readRows: f.readRows, appendRow: f.appendRow });
    spoolNightlyRow(t.spool, '2026-10-17', rowFor('2026-10-18T01:00:00Z'));
    await flushNightlySpool({ dir: t.spool, lockPath: t.lock, popId: 'POP-00005', readRows: f.readRows, appendRow: f.appendRow });
    assert('a second evening row for the same night is not appended (write-once)', f.sheet.length === 2 && !fs.existsSync(path.join(t.spool, '2026-10-17.json')));
    fs.rmSync(t.d, { recursive: true, force: true }); }

  { const t = mk(), f = fake();
    spoolNightlyRow(t.spool, '2026-10-17', rowFor('2026-10-18T00:00:05Z'));
    const commitsThenThrows = async (row) => { f.sheet.push(row.slice()); throw new Error('timeout after the write landed'); };
    await flushNightlySpool({ dir: t.spool, lockPath: t.lock, popId: 'POP-00005', readRows: f.readRows, appendRow: commitsThenThrows }).catch(() => {});
    assert('append commits then throws: the night stays spooled', f.sheet.length === 2 && fs.existsSync(path.join(t.spool, '2026-10-17.json')));
    let calls = 0;
    await flushNightlySpool({ dir: t.spool, lockPath: t.lock, popId: 'POP-00005', readRows: f.readRows, appendRow: async (r) => { calls++; await f.appendRow(r); } });
    assert('…the next flush finds it present: no second append, spool cleared', calls === 0 && f.sheet.length === 2 && !fs.existsSync(path.join(t.spool, '2026-10-17.json')));
    fs.rmSync(t.d, { recursive: true, force: true }); }

  { const t = mk(), f = fake(), log = [];
    fs.mkdirSync(t.spool, { recursive: true });
    fs.writeFileSync(path.join(t.spool, '2026-10-16.json'), '{"half');
    fs.writeFileSync(path.join(t.spool, '2026-10-15.json'), JSON.stringify(rowFor('2026-10-18T00:00:05Z')));
    await flushNightlySpool({ dir: t.spool, lockPath: t.lock, popId: 'POP-00005', readRows: f.readRows, appendRow: f.appendRow, log: (m) => log.push(m) });
    assert('an unreadable spool file is kept and reported, never read as empty', fs.existsSync(path.join(t.spool, '2026-10-16.json')) && log.some((m) => /2026-10-16.json unreadable/.test(m)));
    assert('a row filed under the wrong night is kept, not submitted', fs.existsSync(path.join(t.spool, '2026-10-15.json')) && f.sheet.length === 1 && log.some((m) => /2026-10-15.json malformed/.test(m)));
    fs.rmSync(t.d, { recursive: true, force: true }); }

  { const t = mk(), f = fake();
    f.sheet.push(['2026-10-18T00:00:05Z', 'POP-00005', 112, 'nightly']);
    spoolNightlyRow(t.spool, '2026-10-17', rowFor('2026-10-18T00:00:05Z'));
    await flushNightlySpool({ dir: t.spool, lockPath: t.lock, popId: 'POP-00005', readRows: f.readRows, appendRow: f.appendRow });
    assert('a truncated row already on the sheet: nothing appends, the night stays spooled', f.sheet.length === 2 && fs.existsSync(path.join(t.spool, '2026-10-17.json')));
    fs.rmSync(t.d, { recursive: true, force: true }); }

  { const t = mk(), f = fake();
    spoolNightlyRow(t.spool, '2026-10-17', rowFor('2026-10-18T00:00:05Z'));
    const slow = { readRows: f.readRows, appendRow: async (row) => { spoolNightlyRow(t.spool, '2026-10-18', rowFor('2026-10-19T00:00:05Z')); await f.appendRow(row); } };
    await flushNightlySpool({ dir: t.spool, lockPath: t.lock, popId: 'POP-00005', ...slow });
    assert('a night spooled while another flushes is not lost', fs.existsSync(path.join(t.spool, '2026-10-18.json')) && !fs.existsSync(path.join(t.spool, '2026-10-17.json')));
    await flushNightlySpool({ dir: t.spool, lockPath: t.lock, popId: 'POP-00005', readRows: f.readRows, appendRow: f.appendRow });
    assert('…and the next flush lands it', f.sheet.length === 3 && !fs.existsSync(path.join(t.spool, '2026-10-18.json')));
    fs.rmSync(t.d, { recursive: true, force: true }); }

  { const t = mk(); const sheetFile = path.join(t.d, 'sheet.json');
    fs.writeFileSync(sheetFile, JSON.stringify([H]));
    spoolNightlyRow(t.spool, '2026-10-17', rowFor('2026-10-18T00:00:05Z'));
    const child = `const fs = require('fs'); const { flushNightlySpool } = require(${JSON.stringify(path.join(__dirname, 'wakePerception'))});
      flushNightlySpool({ dir: ${JSON.stringify(t.spool)}, lockPath: ${JSON.stringify(t.lock)}, popId: 'POP-00005',
        readRows: async () => JSON.parse(fs.readFileSync(${JSON.stringify(sheetFile)}, 'utf8')),
        appendRow: async (row) => { fs.appendFileSync(${JSON.stringify(sheetFile + '.appends')}, 'append\\n'); const s = JSON.parse(fs.readFileSync(${JSON.stringify(sheetFile)}, 'utf8')); await new Promise((r) => setTimeout(r, 800)); s.push(row); fs.writeFileSync(${JSON.stringify(sheetFile)}, JSON.stringify(s)); } });`;
    const run = () => new Promise((res) => { const p = cp.spawn(process.execPath, [...process.execArgv, '-e', child], { stdio: 'ignore', env: process.env }); p.on('exit', res); });
    await Promise.all([run(), run()]);
    const rows = JSON.parse(fs.readFileSync(sheetFile, 'utf8'));
    const appends = fs.existsSync(sheetFile + '.appends') ? fs.readFileSync(sheetFile + '.appends', 'utf8').trim().split('\n').filter(Boolean).length : 0;
    assert('two complete writers in two processes: exactly one append call, one row', appends === 1 && rows.length === 2, 'appends ' + appends + ' rows ' + rows.length);
    fs.rmSync(t.d, { recursive: true, force: true }); }
})();

const owedStepCases = (async () => {
  const { owedPageStep, acquireFileLock } = require('./wakePerception');
  const run = async (on, journalOk, pageResult) => {
    const lines = [], calls = { page: 0 };
    const out = await owedPageStep({ on, line: (st) => st, journal: (l) => { const ok = journalOk(l); if (ok) lines.push(l); return ok; },
      page: async () => { calls.page++; return pageResult; } });
    return { out, lines, calls };
  };
  let r = await run(true, (l) => l !== 'pending', { id: 'd1' });
  assert('round 3: pending not saved → no page is written', r.out.outcome === 'pending-not-saved' && r.calls.page === 0 && r.lines.length === 0);
  r = await run(true, () => true, { error: 'socket hang up' });
  assert('round 3 F2: a page error writes nothing after pending — the receipt stands', r.out.outcome === 'page-error-pending-stands' && r.lines.join(',') === 'pending');
  r = await run(true, () => true, { id: 'd2' });
  assert('round 3: a landed page → pending then shown', r.out.outcome === 'shown' && r.lines.join(',') === 'pending,shown');
  r = await run(true, (l) => l !== 'shown', { id: 'd3' });
  assert('round 3: shown not saved → reported; pending already counts', r.out.outcome === 'shown-not-saved' && r.lines.join(',') === 'pending');
  r = await run(false, () => { throw new Error('journal touched'); }, { id: 'd4' });
  assert('owed off → the plain page write, the journal never touched', r.out.outcome === 'off' && r.calls.page === 1);
  const lockDir = fs.mkdtempSync(require('path').join(require('os').tmpdir(), 'owedlock-'));
  const lp = require('path').join(lockDir, 'owed.lock');
  const a = acquireFileLock(lp), b = acquireFileLock(lp);
  assert('round 3 F3: a second live wake cannot take the owed lock while the first holds it', typeof a === 'function' && b === null);
  const { wakeAdmission: admitFn } = require('./wakePerception');
  // the page store's key rule (pipeline.94, read 2026-10-30): a write under a taken customId is appended into that doc
  const pages = new Map();
  const pageWrite = (key, text) => async () => { pages.set(key, pages.has(key) ? pages.get(key) + '\n\n---\n\n' + text : text); return { id: key }; };
  const bAdmit = admitFn({ owedRes: 6, dry: false, lockTaken: !!b });
  if (bAdmit !== 'skip') await pageWrite('POP-00121-c113-morning', 'B: unpinned')();
  const aLines = [];
  const aStep = await owedPageStep({ on: true, line: (st) => st, journal: (l) => { aLines.push(l); return true; }, page: pageWrite('POP-00121-c113-morning', 'A: theft line in front of him') });
  assert('round 4: two overlapping wakes — the lock loser writes no page, so the owed wake\'s own reflection is the page that lands',
    bAdmit === 'skip' && aStep.outcome === 'shown' && pages.get('POP-00121-c113-morning') === 'A: theft line in front of him');
  { // codex round 5 + pipeline.94 — two mornings of one Cycle, sequential, through the real page writer
    // (citizenPage.appendReflection_ builds the customId; pageDayOf gives the weekday from the wake's instant) against
    // the store's append rule (fetch stub keyed by the posted customId). Sheets stubbed: no live read.
    const { owedStateFrom: osf, owedJournalLine: ojl, owedPageKey: opk } = require('./wakePerception');
    const cp = require('./citizenPage'), sh = require('./sheets');
    const realFetch = global.fetch, realRaw = sh.getRawSheetData;
    const run = async (dates, keyed) => {
      const store = new Map(), journal = [];
      global.fetch = async (url, init) => { const b = JSON.parse(init.body); store.set(b.customId, store.has(b.customId) ? store.get(b.customId) + '\n\n---\n\n' + b.content : b.content); return { ok: true, status: 200, json: async () => ({ id: b.customId }) }; };
      sh.getRawSheetData = async () => [[]];
      const wake = async (date, ids, text) => {
        const day = keyed ? cp.pageDayOf(new Date(date + 'T12:30:00Z')) : null; // the 07:30 Central morning wake
        const pkey = opk('POP-00121', 113, 'morning', day);
        const taken = osf(journal.join(''), 113).pageKeys.has(pkey);
        const key = wakeSeedKey(113, 'morning', date) + '|POP-00121|' + date + 'T12:30:00.000Z';
        return owedPageStep({ on: true, journal: (l) => { journal.push(l); return true; },
          line: (st) => ojl({ key, page: pkey, cycle: 113, pop: 'POP-00121', slot: taken ? 'repeat' : 'owed', ids: taken ? [] : ids, status: st }),
          page: () => cp.appendReflection_('POP-00121', text, { cycle: 113, daypart: 'morning', day }) });
      };
      try {
        await wake(dates[0], [], 'first morning, nothing owed yet');
        await wake(dates[1], ['chaos:LATE'], 'second morning, the event in front of them');
      } finally { global.fetch = realFetch; sh.getRawSheetData = realRaw; }
      return { store, after: osf(journal.join(''), 113) };
    };
    const merged = 'first morning, nothing owed yet\n\n---\n\nsecond morning, the event in front of them';
    const wd = await run(['2026-10-29', '2026-10-30'], true); // Thursday, Friday
    assert('pipeline.94: two weekdays in one Cycle are two page docs — the first stands whole, the second carries the event and spends it',
      wd.store.size === 2 && wd.store.get('cp-POP-00121-c113-morning-thu') === 'first morning, nothing owed yet'
      && wd.store.get('cp-POP-00121-c113-morning-fri') === 'second morning, the event in front of them' && wd.after.owedSpent['chaos:LATE'] === 113);
    const rerun = await run(['2026-10-29', '2026-10-29'], true); // codex pipeline.94 F1: the same wake run twice in one day
    assert('pipeline.94 F1: a rerun of one wake (same day) is that wake — one doc, appended; the rerun spends nothing, the event stays owed',
      rerun.store.size === 1 && rerun.store.get('cp-POP-00121-c113-morning-thu') === merged && !rerun.after.owedSpent['chaos:LATE']);
    const long = await run(['2026-10-29', '2026-11-05'], true); // Thursday, Thursday: a Cycle longer than a week
    assert('pipeline.94: a Cycle longer than a week brings Thursday round again — one doc, appended; nothing spent, the event stays owed',
      long.store.size === 1 && long.store.get('cp-POP-00121-c113-morning-thu') === merged && !long.after.owedSpent['chaos:LATE']);
    const legacy = await run(['2026-10-29', '2026-10-30'], false);
    assert('round 5: with no weekday key, two days of one Cycle share one doc — the second run spends nothing; the event stays owed',
      legacy.store.size === 1 && legacy.store.get('cp-POP-00121-c113-morning') === merged && !legacy.after.owedSpent['chaos:LATE']);
  }
  a(); const c2 = acquireFileLock(lp);
  assert('round 3 F3: released, the next wake takes it', typeof c2 === 'function');
  c2(); fs.rmSync(lockDir, { recursive: true, force: true });
})();

console.log('pipeline.95: an UNDOCKED pilot\'s sure wake (own reserve, on top of owed)');
{
  const { owedFromShow, showCandidates, showWakesUsed, owedStateFrom, owedJournalLine, owedFor, SHOW_RESERVE, OWED_RESERVE } = require('./wakePerception');
  assert('ruled: 3 a Cycle, beside the 6', SHOW_RESERVE === 3 && OWED_RESERVE === 6);
  const nights = [
    { pop: 'POP-90001', cycle: 113 }, { pop: 'pop-90001', cycle: 113 }, // two nights, one Cycle -> one mark
    { pop: 'POP-90002', cycle: 112 }, // last week: still in the window
    { pop: 'POP-90003', cycle: 111 }, // lapsed
    { pop: 'POP-90004', cycle: 114 }, // a night after this wake's Cycle
    { pop: '', cycle: 113 },
  ];
  const sh = owedFromShow(nights, 113);
  assert('one mark per pilot per flown Cycle, inside the window only', sh.map((e) => e.id).join(',') === 'undocked:POP-90001:c113,undocked:POP-90002:c112', sh.map((e) => e.id).join(','));
  assert('a show mark pins nothing (the block carries the night)', sh.every((e) => e.kind === 'undocked' && e.pin === null));
  const pool = [{ popId: 'POP-90001' }, { popId: 'POP-90002' }];
  const sc = showCandidates(pool, sh.concat([{ id: 'undocked:POP-90009:c113', pop: 'POP-90009', cycle: 113 }]), {});
  assert('this Cycle\'s pilot waits first, last week\'s after', sc.ready.map((e) => e.pop).join(',') === 'POP-90001,POP-90002');
  assert('a pilot outside the pool is reported, not reserved', sc.notInPool.length === 1 && sc.notInPool[0].pop === 'POP-90009');
  const spent = { owedSpent: { 'undocked:POP-90002:c112': 113 } };
  assert('a spent mark waits no more', showCandidates(pool, sh, spent).ready.map((e) => e.pop).join(',') === 'POP-90001');
  assert('owedFor finds the woken pilot\'s unspent mark', owedFor('pop-90001', sh, spent).length === 1 && owedFor('POP-90002', sh, spent).length === 0);
  const { showMarkSpent } = require('./wakePerception');
  const twoWeeks = owedFromShow([{ pop: 'POP-90005', cycle: 112 }, { pop: 'POP-90005', cycle: 113 }], 113);
  assert('a pilot who flew two Cycles: one wake spends only the newest (codex F1)', showMarkSpent('POP-90005', twoWeeks, {}).map((e) => e.id).join() === 'undocked:POP-90005:c113');
  assert('the older mark stays open for its own wake', showMarkSpent('POP-90005', twoWeeks, { owedSpent: { 'undocked:POP-90005:c113': 113 } }).map((e) => e.id).join() === 'undocked:POP-90005:c112');
  assert('nothing open -> nothing spent', showMarkSpent('POP-90005', twoWeeks, { owedSpent: { 'undocked:POP-90005:c113': 113, 'undocked:POP-90005:c112': 113 } }).length === 0);
  // selection: show reserve first, then owed, then the lottery
  const p3 = [{ popId: 'POP-90001' }, { popId: 'POP-90002' }, { popId: 'POP-00003' }];
  const owedReady = [{ pop: 'POP-00003' }];
  const pick = (o) => selectWakeCitizen(p3, Object.assign({ seedKey: 'k', owedReady, owedReserve: 6, owedUsed: 0 }, o));
  assert('a waiting pilot takes the wake ahead of owed', pick({ showReady: sc.ready, showReserve: 3, showUsed: 0 }).slot === 'show' && pick({ showReady: sc.ready, showReserve: 3, showUsed: 0 }).c.popId === 'POP-90001');
  // the flip-time backlog: last week's three and this week's three against three wakes — this week's are served
  const six = owedFromShow(['A', 'B', 'C'].map((x) => ({ pop: 'POP-9010' + x.charCodeAt(0) % 10, cycle: 112 }))
    .concat(['D', 'E', 'F'].map((x) => ({ pop: 'POP-9020' + x.charCodeAt(0) % 10, cycle: 113 }))), 113);
  const p6 = six.map((e) => ({ popId: e.pop }));
  assert('six waiting, three wakes: the three served are this Cycle\'s', showCandidates(p6, six, {}).ready.slice(0, 3).every((e) => e.cycle === 113));
  assert('the pilots\' reserve used up -> owed takes it', pick({ showReady: sc.ready, showReserve: 3, showUsed: 3 }).slot === 'owed');
  assert('reserve 0 (switch off) -> owed as before', pick({ showReady: sc.ready, showReserve: 0, showUsed: 0 }).slot === 'owed');
  assert('a forced POPID still wins', pick({ forcePop: 'POP-00003', showReady: sc.ready, showReserve: 3, showUsed: 0 }).slot === 'forced');
  // the journal counts show wakes apart from owed ones
  const j = [
    owedJournalLine({ key: 'k1', page: 'p1', cycle: 113, pop: 'POP-90002', slot: 'show', ids: ['undocked:POP-90002:c112'], status: 'pending' }),
    owedJournalLine({ key: 'k1', page: 'p1', cycle: 113, pop: 'POP-90002', slot: 'show', ids: ['undocked:POP-90002:c112'], status: 'shown' }),
    owedJournalLine({ key: 'k2', page: 'p2', cycle: 113, pop: 'POP-00003', slot: 'owed', ids: ['casino:W1'], status: 'pending' }),
    owedJournalLine({ key: 'k3', page: 'p3', cycle: 113, pop: 'POP-90001', slot: 'rotation', ids: ['undocked:POP-90001:c113'], status: 'pending' }),
  ].join('');
  const st = owedStateFrom(j, 113);
  assert('a show wake counts against the pilots\' reserve only', showWakesUsed(st, 113) === 1 && st.owedWakes[113] === 1, JSON.stringify(st.showWakes) + ' ' + JSON.stringify(st.owedWakes));
  assert('a pilot drawn by the lottery spends the mark without using the reserve', !!st.owedSpent['undocked:POP-90001:c113'] && showWakesUsed(st, 113) === 1);
  assert('no journal -> nothing used', showWakesUsed(owedStateFrom('', 113), 113) === 0);
}

console.log('engine.356 cut C: an owed spot ask\'s reserved turn (builder 2026-12-04: "A. A reserved turn")');
{
  const { SPOT_RESERVE, spotCandidates, spotWakesUsed, owedStateFrom, owedJournalLine, SHOW_RESERVE, OWED_RESERVE } = require('./wakePerception');
  assert('ruled: 3 a Cycle, beside the 6 and the 3', SPOT_RESERVE === 3 && SHOW_RESERVE === 3 && OWED_RESERVE === 6);
  const has = (nh) => nh !== 'Nowhere';
  const asks = [
    { id: 'spot:POP-80003:c116', pop: 'POP-80003', cycle: 116 },
    { id: 'spot:POP-80001:c114', pop: 'POP-80001', cycle: 114 },
    { id: 'spot:POP-80002:c114', pop: 'POP-80002', cycle: 114 },
    { id: 'spot:POP-80004:c112', pop: 'POP-80004', cycle: 112 }, // no spots in the hood
    { id: 'spot:POP-80009:c113', pop: 'POP-80009', cycle: 113 }, // not in the pool
  ];
  const pool = [{ popId: 'POP-80001', nh: 'KONO' }, { popId: 'POP-80002', nh: 'KONO' }, { popId: 'POP-80003', nh: 'Dimond' }, { popId: 'POP-80004', nh: 'Nowhere' }, { popId: 'POP-00005', nh: 'KONO' }];
  const spc = spotCandidates(pool, asks, {}, has);
  assert('oldest naming Cycle first, then id; no window (an old ask still waits)', spc.ready.map((e) => e.pop).join(',') === 'POP-80001,POP-80002,POP-80003', spc.ready.map((e) => e.pop).join(','));
  assert('hood without spots: reported, not reserved', spc.noSpots.map((e) => e.pop).join() === 'POP-80004');
  assert('outside the pool: reported, not reached', spc.notInPool.map((e) => e.pop).join() === 'POP-80009');
  assert('the hood list unknown (no predicate) -> nobody holds a slot', spotCandidates(pool, asks, {}, null).ready.length === 0);
  assert('a spent mark waits no more', spotCandidates(pool, asks, { owedSpent: { 'spot:POP-80001:c114': 116 } }, has).ready[0].pop === 'POP-80002');
  assert('one entry per citizen', spotCandidates(pool, asks.concat([{ id: 'spot:POP-80001:c115', pop: 'POP-80001', cycle: 115 }]), {}, has).ready.filter((e) => e.pop === 'POP-80001').length === 1);

  // selection: forced, show, owed, spot, then the draw
  const p = pool.concat([{ popId: 'POP-90001' }, { popId: 'POP-00003' }]);
  const base = { seedKey: 'k', showReady: [{ pop: 'POP-90001' }], showReserve: 3, showUsed: 0, owedReady: [{ pop: 'POP-00003' }], owedReserve: 6, owedUsed: 0, spotReady: spc.ready, spotReserve: 3, spotUsed: 0 };
  const pick = (o) => selectWakeCitizen(p, Object.assign({}, base, o));
  assert('show first', pick({}).slot === 'show');
  assert('owed next (show used up)', pick({ showUsed: 3 }).slot === 'owed');
  assert('spot after both (owed used up too)', pick({ showUsed: 3, owedUsed: 6 }).slot === 'spot' && pick({ showUsed: 3, owedUsed: 6 }).c.popId === 'POP-80001');
  assert('spot reserve used up this Cycle -> the draw', pick({ showUsed: 3, owedUsed: 6, spotUsed: 3 }).slot === 'rotation');
  assert('nothing owed or shown waiting -> spot takes it', pick({ showReady: [], owedReady: [] }).slot === 'spot');
  assert('a forced POPID still wins', pick({ forcePop: 'POP-00005' }).slot === 'forced');
  // off: reserve 0, or no asks, or no spot options at all -> byte-identical to the selection before
  let same = true;
  for (let k = 0; k < 300; k++) {
    for (const o of [{ showUsed: 3, owedUsed: 6 }, { showUsed: 3 }, {}, { owedReady: [], showReady: [] }]) {
      const before = Object.assign({}, base, o, { seedKey: 's' + k });
      delete before.spotReady; delete before.spotReserve; delete before.spotUsed;
      const was = JSON.stringify(selectWakeCitizen(p, before));
      for (const off of [{ spotReserve: 0 }, { spotReady: [] }, { spotReady: undefined, spotReserve: 3 }]) {
        if (JSON.stringify(selectWakeCitizen(p, Object.assign({}, before, { spotReady: spc.ready, spotReserve: 3, spotUsed: 0 }, off))) !== was) same = false;
      }
    }
  }
  assert('spot off (reserve 0, or no asks waiting) selects exactly as before over 300 seeds x 4 states', same);
  assert('a waiting ask whose citizen left the pool falls to the draw', selectWakeCitizen(p, Object.assign({}, base, { showReady: [], owedReady: [], spotReady: [{ pop: 'POP-77777' }] })).slot === 'rotation');

  // the journal: slot spot counts against the spot reserve only; an ask shown on a rotation wake spends, uses none
  const j = [
    owedJournalLine({ key: 'k1', page: 'p1', cycle: 116, pop: 'POP-80001', slot: 'spot', ids: ['spot:POP-80001:c114'], status: 'pending' }),
    owedJournalLine({ key: 'k1', page: 'p1', cycle: 116, pop: 'POP-80001', slot: 'spot', ids: ['spot:POP-80001:c114'], status: 'shown' }),
    owedJournalLine({ key: 'k2', page: 'p2', cycle: 116, pop: 'POP-80002', slot: 'spot', ids: ['spot:POP-80002:c114'], status: 'pending' }), // page error
    owedJournalLine({ key: 'k3', page: 'p3', cycle: 116, pop: 'POP-80003', slot: 'rotation', ids: ['spot:POP-80003:c116'], status: 'shown' }),
    owedJournalLine({ key: 'k4', page: 'p4', cycle: 116, pop: 'POP-90001', slot: 'show', ids: [], status: 'shown' }),
    owedJournalLine({ key: 'k5', page: 'p5', cycle: 115, pop: 'POP-80004', slot: 'spot', ids: [], status: 'shown' }),
  ].join('');
  const st = owedStateFrom(j, 116);
  assert('two spot wakes this Cycle counted (a pending-only one included), one last Cycle', spotWakesUsed(st, 116) === 2 && spotWakesUsed(st, 115) === 1, JSON.stringify(st.spotWakes));
  assert('spot wakes count apart from owed and show', st.showWakes[116] === 1 && !st.owedWakes[116]);
  assert('the asks shown are spent for the window, the rotation one using no reserve', ['spot:POP-80001:c114', 'spot:POP-80002:c114', 'spot:POP-80003:c116'].every((id) => !!st.owedSpent[id]));
  assert('with all three used the reserve is full', selectWakeCitizen(p, Object.assign({}, base, { showUsed: 3, owedUsed: 6, spotUsed: spotWakesUsed(owedStateFrom(j + owedJournalLine({ key: 'k6', page: 'p6', cycle: 116, pop: 'POP-80004', slot: 'spot', ids: [], status: 'shown' }), 116), 116) })).slot === 'rotation');
  assert('no journal -> nothing used; the state carries spotWakes', spotWakesUsed(owedStateFrom('', 116), 116) === 0 && JSON.stringify(owedStateFrom('', 116).spotWakes) === '{}');

  // wiring in the daily wake (source read; the script runs a wake when required)
  const w = fs.readFileSync(require('path').join(__dirname, '..', 'scripts', 'citizen-wake.js'), 'utf8');
  assert('citizen-wake.js: the reserve is off without the ask file, --spot-reserve overrides', /const SPOT_RES = !fs\.existsSync\(spotPick\.ASK_FILE\) \? 0 : arg\('spot-reserve', null\)/.test(w));
  assert('citizen-wake.js: the spot reserve turns the journal on and joins the admission sum', w.includes('const journalOn = owedRes > 0 || showRes > 0 || spotRes > 0;') && w.includes('owedRes: owedRes + showRes + spotRes'));
  assert('citizen-wake.js: an unreadable journal holds the spot slot', w.includes('const spotOpen = held ? [] : spotOwed;'));
  assert('citizen-wake.js: selection gets the spot candidates', w.includes('spotReady: spc.ready, spotReserve: spotRes, spotUsed'));
  assert('citizen-wake.js: an ask in front of the citizen is receipted with the owed and show marks', w.includes("const shownSpot = (spot && spot.ask) || picked.slot === 'spot' ? owedFor(c.popId, spotOwed, owedView) : [];") && w.includes('shownOwed.concat(shownShow, shownSpot)'));
  // agy 2026-12-04 #2: a reserved spot wake that could not ask still receipts the mark, so the reserve does not draw them again
  assert('citizen-wake.js: a reserved spot wake with no ask still receipts the mark and says so', /picked\.slot === 'spot' && !\(spot && spot\.ask\)\) logLine\(`spot: \$\{c\.popId\} took a reserved spot wake but no ask could be put to them/.test(w));
  assert('citizen-wake.js: the counts line', w.includes('spot: ${spotOwed.length} owed, ${spc.ready.length} waiting, ${spotUsed}/${spotRes} reserved wakes used this cycle'));
}

const owedLoadCases = (async () => {
  const { loadOwedRecords } = require('./wakePerception');
  const tabs = { Chaos_Cars: [['CycleId']], Casino_Ledger: [['WagerId']], Hospital_Ledger: [['POPID']], LifeHistory_Log: [['POPID']] }; // engine.333: fifth tab
  const r = await loadOwedRecords(async (t) => { if (!tabs[t]) throw new Error('read timed out'); return tabs[t]; });
  assert('F5: one failed tab is reported by name; the other four still load', r.errors.length === 1 && /Judicial_Ledger: read timed out/.test(r.errors[0])
    && Array.isArray(r.chaos) && Array.isArray(r.casino) && Array.isArray(r.hospital) && Array.isArray(r.milestone) && r.judicial === undefined);
})();

console.log('Test Q: pipeline.110 — an office holder\'s title from the office sheet, not RoleType');
const officeCases = (async () => {
  const { officeHoldersFrom, loadOfficeHolders, identityLine, stationLine } = require('./wakePerception');
  // the lines as they stood before (HEAD citizen-wake.js:213 + wakePerception stationLine), for the unchanged cases
  const oldIdentity = (c) => `You are ${c.name}, ${c.age ? c.age + ', ' : ''}a ${c.occ || 'resident'} living in ${c.nh}, Oakland.`;
  const KNOWN = 'People in this city know your name and what you do; that is part of your day, not a thing you perform. You are not a writer.';
  const ORDINARY = 'You are an ordinary person, not a writer.';
  const oldStation = (c, feedNamed) => {
    const tier = Number(c && c.record && c.record.tier);
    const occ = String((c && c.occ) || '');
    return ((tier >= 1 && tier <= 2) || feedNamed || /\b(Mayor|Council|Chief|Director|Deputy Mayor|District Attorney|Founder|Owner|General Manager|Manager|Coach|A's|Oaks)\b/i.test(occ)) ? KNOWN : ORDINARY;
  };
  // the live tab's shape: a blank header column, ~999 prefilled rows of which only some carry data
  const H = ['OfficeId', 'Title', 'Type', 'District', 'Holder', 'PopId', 'TermStart', 'Status', 'Notes', '', 'Faction'];
  const tab = [H,
    ['COUNCIL-D4', 'City Council District 4', 'elected', 'D4', 'Ramon Vega', 'POP-00042', '1', 'active', '', '', 'IND'],
    ['STAFF-DM-ECON', 'Deputy Mayor (Econ Dev)', 'appointed', 'citywide', 'Marcus Osei', 'POP-00036', '1', 'active'],
    ['PD-01', 'Public Defender', 'elected', 'citywide', 'Caleb Reyes', ' pop-00146 ', '1', 'Active'],   // case + padding
    ['MED-EXAM', 'Medical Examiner', 'appointed', 'citywide', 'Jonas Patel', 'POP-00142', '1', 'ACTIVE'],
    ['OLD-SEAT', 'City Council District 9', 'elected', 'D9', 'Gone Holder', 'POP-00900', '1', 'vacated'], // not active
    ['VACANT-01', 'Fire Chief', 'appointed', 'citywide', '', '', '1', 'active'],                         // no PopId
    ['NOTITLE', '', 'appointed', 'citywide', 'Blank Title', 'POP-00901', '1', 'active'],                  // no Title
    ['COUNCIL-D4-DUP', 'City Council District 4 (dup)', 'elected', 'D4', 'Ramon Vega', 'POP-00042', '1', 'active'], // first row wins
    ['SHORT', 'Ombudsman'],                                                                              // short row
  ].concat(Array.from({ length: 990 }, () => []));                                                      // prefilled empties
  const by = officeHoldersFrom(tab);
  assert('active rows with a PopId and a Title only', Object.keys(by).sort().join() === 'POP-00036,POP-00042,POP-00142,POP-00146', JSON.stringify(by));
  assert('keyed by the upper-cased, trimmed POP id; Status matched case-insensitively', !!by['POP-00146'] && by['POP-00146'].title === 'Public Defender' && !!by['POP-00142']);
  assert('a PopId\'s first row wins', by['POP-00042'].title === 'City Council District 4' && by['POP-00042'].district === 'D4');
  assert('no rows / header only / missing column -> nobody', Object.keys(officeHoldersFrom([])).length === 0 && Object.keys(officeHoldersFrom([H])).length === 0
    && Object.keys(officeHoldersFrom([['OfficeId', 'Title', 'Status'], ['X', 'Mayor', 'active']])).length === 0);

  // the loader: one read of the tab, fails open with the reason
  const reads = [];
  const ok = await loadOfficeHolders(async (t) => { reads.push(t); return tab; });
  assert('one read, of Civic_Office_Ledger', reads.length === 1 && reads[0] === 'Civic_Office_Ledger', JSON.stringify(reads));
  assert('readable tab -> the holders, no error', ok.error === '' && ok.byPop['POP-00042'].title === 'City Council District 4');
  const down = await loadOfficeHolders(async () => { throw new Error('Unable to parse range: Civic_Office_Ledger'); });
  assert('unreadable tab -> nobody holds an office, the reason is returned', Object.keys(down.byPop).length === 0 && /Unable to parse range/.test(down.error), JSON.stringify(down));
  const noCol = await loadOfficeHolders(async () => [['OfficeId', 'Title', 'Holder'], ['MAYOR-01', 'Mayor', 'Avery Santana']]);
  assert('a tab missing PopId / Status -> nobody, the reason names the columns', Object.keys(noCol.byPop).length === 0 && /no PopId\/Status column/.test(noCol.error), noCol.error);

  // office holder with a district: hoods from lib/districtMap after the title
  const vega = { name: 'Ramon Vega', age: 52, occ: 'City Council District 4', nh: 'Lake Merritt', record: { tier: 3 }, office: by['POP-00042'] };
  assert('council seat: lives in, holds the office, the seat\'s hoods', identityLine(vega) === 'You are Ramon Vega, 52, living in Lake Merritt, Oakland. You hold the office of City Council District 4 (Glenview, Dimond, Ivy Hill).', identityLine(vega));
  assert('council seat: the known sentence', stationLine(vega, false) === KNOWN);
  assert('council seat, age missing: the age is left out as before', identityLine(Object.assign({}, vega, { age: '' })) === 'You are Ramon Vega, living in Lake Merritt, Oakland. You hold the office of City Council District 4 (Glenview, Dimond, Ivy Hill).');
  // office holder without a district
  const osei = { name: 'Marcus Osei', age: 45, occ: 'Deputy Mayor (Econ Dev)', nh: 'Downtown', record: { tier: 2 }, office: by['POP-00036'] };
  assert('citywide office: no parentheses', identityLine(osei) === 'You are Marcus Osei, 45, living in Downtown, Oakland. You hold the office of Deputy Mayor (Econ Dev).', identityLine(osei));
  assert('a district that is not D1–D9 adds nothing', identityLine(Object.assign({}, osei, { office: { title: 'Mayor', district: 'citywide' } })).endsWith('You hold the office of Mayor.')
    && identityLine(Object.assign({}, osei, { office: { title: 'X', district: 'D10' } })).endsWith('You hold the office of X.'));
  // pipeline.131 Cut 7: the citizen's own wake names their workplace — only a job title with an employer on the books
  const belle = { name: 'Belle Lopez', age: 52, occ: 'Home Health Aide', nh: 'Jack London' };
  assert('Cut 7: no employer → the line as before, byte for byte', identityLine(belle) === 'You are Belle Lopez, 52, a Home Health Aide living in Jack London, Oakland.', identityLine(belle));
  assert('Cut 7: an employer → "a <job> at <employer>, living in …"', identityLine(Object.assign({}, belle, { employerName: 'Oakland Hospital' })) ===
    'You are Belle Lopez, 52, a Home Health Aide at Oakland Hospital, living in Jack London, Oakland.');
  assert('Cut 7: no job title → no workplace (never "a resident at …")', identityLine({ name: 'X Y', age: 30, occ: '', nh: 'Downtown', employerName: 'Oakland Hospital' }) === 'You are X Y, 30, a resident living in Downtown, Oakland.');
  assert('Cut 7: an office holder\'s line never takes the workplace', identityLine(Object.assign({}, osei, { employerName: 'City of Oakland' })) === identityLine(osei));
  assert('Cut 7: a title that already names the employer is not followed by it again',
    identityLine({ name: 'Calvin Mwangi', age: 40, occ: 'AC Transit Bus Driver', nh: 'Fruitvale', employerName: 'AC Transit' }) === 'You are Calvin Mwangi, 40, an AC Transit Bus Driver living in Fruitvale, Oakland.');
  {
    // agy Cut 7 F3: the pool's employer rule and the dump read, off the live sheet
    const { employerNameFor, loadBizNames } = require('./wakePerception');
    const tmp = require('path').join(require('os').tmpdir(), 'wp-cut7-biz-' + process.pid + '.jsonl');
    fs.writeFileSync(tmp, ['{"BIZ_ID":"BIZ-1","Name":"Oakland Hospital"}', '{"BIZ_ID":"BIZ-2",', '', '{"BIZ_ID":"BIZ-3","Name":"AC Transit"}'].join('\n'));
    const m = loadBizNames(tmp);
    assert('Cut 7: a bad dump line is skipped, the rest still read (agy F1)', m.get('BIZ-1') === 'Oakland Hospital' && m.get('BIZ-3') === 'AC Transit' && m.size === 2);
    fs.unlinkSync(tmp);
    assert('Cut 7: a missing dump names nothing and does not throw', loadBizNames(tmp + '.none').size === 0);
    assert('Cut 7: Active + resolving id → the name', employerNameFor(' active ', ' BIZ-1 ', m) === 'Oakland Hospital');
    assert('Cut 7: Retired / injured + resolving id → nothing', employerNameFor('Retired', 'BIZ-1', m) === null && employerNameFor('injured', 'BIZ-1', m) === null);
    assert('Cut 7: SELF_EMPLOYED / blank / unknown id → nothing', employerNameFor('Active', 'SELF_EMPLOYED', m) === null && employerNameFor('Active', '', m) === null && employerNameFor('Active', 'BIZ-9', m) === null);
  }
  {
    // builder 2026-12-08: a club's people carry the club in the title — the franchise is never added after it
    const p = { name: 'Henry Rivas', age: 30, occ: "Starting Pitcher, Oakland A's", nh: 'West Oakland', employerBizId: 'BIZ-00005', employerName: 'Oakland Athletics' };
    assert('Cut 7: a club title is not followed by the franchise', identityLine(p) === "You are Henry Rivas, 30, a Starting Pitcher, Oakland A's, living in West Oakland, Oakland.", identityLine(p));
    assert('Cut 7: an affiliate title is not followed by the franchise either', !identityLine(Object.assign({}, p, { occ: 'Catcher, Las Vegas Aviators (AAA)' })).includes(' at '));
    assert('Cut 7: a club employee with a plain title still names the club', identityLine(Object.assign({}, p, { occ: 'Groundskeeper' })).includes('a Groundskeeper at Oakland Athletics,'));
    // "Every owner hears what they own" — the engine's own Key_Personnel rule
    const { loadBizOwners, ownedBy, ownsSentence } = require('./wakePerception');
    assert('Cut 7: owns sentence — none / one / two / three', ownsSentence([]) === '' && ownsSentence(['A']) === ' You own A.' && ownsSentence(['A', 'B']) === ' You own A and B.' && ownsSentence(['A', 'B', 'C']) === ' You own A, B and C.');
    const tmp2 = require('path').join(require('os').tmpdir(), 'wp-cut7-own-' + process.pid + '.jsonl');
    fs.writeFileSync(tmp2, [
      '{"BIZ_ID":"BIZ-1","Name":"Keane Mercantile","Key_Personnel":"POP-00001 Vinnie Keane (founder)"}',
      '{"BIZ_ID":"BIZ-2","Name":"Firehouse 29","Key_Personnel":"POP-00001 Vinnie Keane"}',
      '{"BIZ_ID":"BIZ-3","Name":"Oakland Oaks","Key_Personnel":"POP-00789 (Elias Varek, Owner)"}',
      '{"BIZ_ID":"BIZ-4","Name":"Some Clinic","Key_Personnel":"POP-00002 Ann Lee (head nurse)"}',
      '{"BIZ_ID":"BIZ-5","Name":"Wrong Name Shop","Key_Personnel":"POP-00001 Someone Else (owner)"}',
      'not json',
      '{"BIZ_ID":"BIZ-6","Name":"Corner Deli","Key_Personnel":"Rosa Diaz (owner)"}'].join('\n'));
    const o = loadBizOwners(tmp2);
    fs.unlinkSync(tmp2);
    assert('Cut 7: founder + bare id → both, in dump order', JSON.stringify(ownedBy('POP-00001', 'Vinnie Keane', o)) === JSON.stringify(['Keane Mercantile', 'Firehouse 29']), JSON.stringify(ownedBy('POP-00001', 'Vinnie Keane', o)));
    assert('Cut 7: name inside the tag → owner', JSON.stringify(ownedBy('POP-00789', 'Elias Varek', o)) === JSON.stringify(['Oakland Oaks']));
    assert('Cut 7: a job tag is staff, not an owner', ownedBy('POP-00002', 'Ann Lee', o).length === 0);
    assert('Cut 7: name-only owner by exact name', JSON.stringify(ownedBy('POP-00777', 'Rosa Diaz', o)) === JSON.stringify(['Corner Deli']));
    assert('Cut 7: an owner line rides both branches; a non-owner is byte-identical', identityLine(Object.assign({}, belle, { owns: ['Keane Mercantile'] })).endsWith('Oakland. You own Keane Mercantile.')
      && identityLine(Object.assign({}, osei, { owns: ['X'] })).endsWith('(Econ Dev). You own X.') && identityLine(Object.assign({}, belle, { owns: [] })) === identityLine(belle));
    assert('Cut 7: no dump → nobody owns anything', ownedBy('POP-00001', 'Vinnie Keane', loadBizOwners(tmp2 + '.none')).length === 0);
    // engine.375 Task 4b: the owner hears each owned business's week, verbatim from the Factors cell
    {
      const { weeksFor } = require('./wakePerception');
      const cellA = 'C120: growth 13.77% → 12.77%. The neighborhood −1.14; the paper +0.12. Tax day: $46,025 paid.';
      const tmp3 = require('path').join(require('os').tmpdir(), 'wp-e375-4b-' + process.pid + '.jsonl');
      fs.writeFileSync(tmp3, [
        JSON.stringify({ BIZ_ID: 'BIZ-1', Name: 'Keane Mercantile', Key_Personnel: 'POP-00001 Vinnie Keane (founder)', Factors: cellA }),
        JSON.stringify({ BIZ_ID: 'BIZ-2', Name: 'Firehouse 29', Key_Personnel: 'POP-00001 Vinnie Keane', Factors: 'C120: growth 2.00% → 2.10%' }),
        JSON.stringify({ BIZ_ID: 'BIZ-3', Name: 'Blank Week Co', Key_Personnel: 'POP-00001 Vinnie Keane (owner)', Factors: '  ' }),
        JSON.stringify({ BIZ_ID: 'BIZ-4', Name: 'Old Dump Shop', Key_Personnel: 'POP-00009 Di Wu (owner)' })].join('\n'));
      const o3 = loadBizOwners(tmp3);
      fs.unlinkSync(tmp3);
      const mine = ownedBy('POP-00001', 'Vinnie Keane', o3), w = weeksFor(mine, o3);
      assert('e375 4b: the week of each owned business that has a cell; a blank cell is left out', JSON.stringify(w) === JSON.stringify({ 'Keane Mercantile': cellA, 'Firehouse 29': 'C120: growth 2.00% → 2.10%' }), JSON.stringify(w));
      assert('e375 4b: one business → "Its week: <cell>"', ownsSentence(['Keane Mercantile'], w) === ' You own Keane Mercantile. Its week: ' + cellA, ownsSentence(['Keane Mercantile'], w));
      assert('e375 4b: several → each named; a cell with no full stop gets one; no cell → named in the list only',
        ownsSentence(mine, w) === " You own Keane Mercantile, Firehouse 29 and Blank Week Co. Keane Mercantile's week: " + cellA + " Firehouse 29's week: C120: growth 2.00% → 2.10%.", ownsSentence(mine, w));
      assert('e375 4b: no cells (a dump from before the column) → the Cut 7 line, byte for byte', ownsSentence(['Old Dump Shop'], weeksFor(['Old Dump Shop'], o3)) === ' You own Old Dump Shop.' && ownsSentence(['A', 'B'], {}) === ownsSentence(['A', 'B']) && ownsSentence(['A'], null) === ' You own A.');
      assert('e375 4b: the identity line carries it on both branches', identityLine(Object.assign({}, belle, { owns: ['Keane Mercantile'], ownsWeek: w })).endsWith('Oakland. You own Keane Mercantile. Its week: ' + cellA)
        && identityLine(Object.assign({}, osei, { owns: ['Keane Mercantile'], ownsWeek: w })).endsWith('You own Keane Mercantile. Its week: ' + cellA)
        && identityLine(Object.assign({}, belle, { owns: ['Keane Mercantile'] })).endsWith('You own Keane Mercantile.'));
      assert('e375 4b: no owners object → no weeks', JSON.stringify(weeksFor(['A'], null)) === '{}');
    }
  }
  // a Tier-4 holder whose title matches no keyword: known by the office, ordinary without it (today)
  const reyes = { name: 'Caleb Reyes', age: 41, occ: 'Public Defender', nh: 'Uptown', record: { tier: 4 } };
  assert('Tier 4, "Public Defender", no office row -> ordinary (today)', stationLine(reyes, false) === ORDINARY && oldStation(reyes, false) === ORDINARY);
  assert('Tier 4, "Public Defender", with the office row -> known', stationLine(Object.assign({}, reyes, { office: by['POP-00146'] }), false) === KNOWN);
  const patel = { name: 'Jonas Patel', age: 50, occ: 'Medical Examiner', nh: 'Temescal', record: { tier: 4 }, office: by['POP-00142'] };
  assert('Tier 4, "Medical Examiner", with the office row -> known + title line', stationLine(patel, false) === KNOWN
    && identityLine(patel) === 'You are Jonas Patel, 50, living in Temescal, Oakland. You hold the office of Medical Examiner.', identityLine(patel));

  // a citizen with no office: both lines exactly as before, every branch
  const plain = [
    { name: 'Kai Marston', age: 32, occ: 'Journalist, Arts & Entertainment', nh: 'Rockridge', record: { tier: 3 } },
    { name: 'No Age', age: '', occ: 'Barista', nh: 'Fruitvale', record: { tier: 4 } },
    { name: 'No Role', age: 30, occ: '', nh: 'Laurel', record: { tier: '' } },
    { name: 'Top Tier', age: 60, occ: 'Retired', nh: 'Adams Point', record: { tier: 1 } },
    { name: 'Keyword Role', age: 44, occ: 'Center Fielder, Oakland A\'s', nh: 'Jack London', record: { tier: 3 } },
    { name: 'Null Office', age: 33, occ: 'Nurse', nh: 'Dimond', record: { tier: 3 }, office: null },
    { name: 'Blank Office', age: 33, occ: 'Nurse', nh: 'Dimond', record: { tier: 3 }, office: { title: '' } },
  ];
  for (const c of plain) {
    for (const f of [false, true]) {
      assert(`no office: ${c.name}${f ? ' (feed-named)' : ''} — identity + station unchanged`, identityLine(c) + ' ' + stationLine(c, f) === oldIdentity(c) + ' ' + oldStation(c, f), identityLine(c) + ' | ' + stationLine(c, f));
    }
  }
  assert('Kai Marston opens as today', identityLine(plain[0]) + ' ' + stationLine(plain[0], false) === 'You are Kai Marston, 32, a Journalist, Arts & Entertainment living in Rockridge, Oakland. You are an ordinary person, not a writer.');
  assert('null citizen -> the old station fallback', stationLine(null, false) === ORDINARY && stationLine(undefined, true) === KNOWN);

  // the tab unreadable -> the wake sets no office -> the Public Defender wakes on today's lines
  const reyesDown = Object.assign({}, reyes);
  if (down.byPop['POP-00146']) reyesDown.office = down.byPop['POP-00146'];
  assert('tab unreadable: Tier-4 holder gets today\'s identity and station lines', identityLine(reyesDown) === oldIdentity(reyes) && stationLine(reyesDown, false) === ORDINARY);

  // wiring: the daily wake reads the tab once, sets the office on the woken citizen only, and opens on identityLine
  const wakeSrc = fs.readFileSync(require('path').join(__dirname, '..', 'scripts', 'citizen-wake.js'), 'utf8');
  assert('citizen-wake.js: one loadOfficeHolders() call', (wakeSrc.match(/loadOfficeHolders\(/g) || []).length === 1);
  assert('citizen-wake.js: an unreadable tab is logged', /if \(offices\.error\) logLine\(/.test(wakeSrc));
  // pipeline.111 (c4260bb48) moved the prompt builder out of scripts/citizen-wake.js into lib/citizenWakePrompt.js (shared with the interviews); the daily wake still builds through it
  const promptSrc = fs.readFileSync(require('path').join(__dirname, 'citizenWakePrompt.js'), 'utf8');
  assert('citizen-wake.js: builds its prompt through lib/citizenWakePrompt.js', /require\('\/root\/GodWorld\/lib\/citizenWakePrompt'\)/.test(wakeSrc));
  assert('citizenWakePrompt.js: the prompt opens on identityLine + stationLine', promptSrc.includes('const system = `${identityLine(c)} ${stationLine(c, !!ownFeed)} Your temperament: ${disp}.'));
})();

// engine.394 Task 2 — the city line names both clubs
const sportsCases = (async () => {
  const { sportsSliceFromRows } = require('./wakePerception');
  const H = ['Cycle', 'TeamsUsed', 'EventTrigger', 'Team Record', 'Streak', 'Notes'];
  const rows = [H,
    ['118', "A's", 'game-result', '90-60', 'W2', 'An old A\'s week.'],
    ['119', 'Oaks', 'big-win', '13-4', 'W2', 'Oaks win big, a long note about the win.'],
    ['119', "A's", 'traded', '-', '-', 'The A\'s traded a reliever.'],
    ['119', "A's", 'off-season', '-', '-', 'The A\'s winter: a much longer note about the off-season plans.'],
    ['119', 'Oaks', 'question', '15-4', 'W4', 'Why would the Oaks trade for a much much much much longer private question text here?'],
    ['119', 'Oaks', 'comeback', '15-4', 'W4', 'Comeback.'],
    ['119', 'NBA', 'game-result', '10-2', 'W1', 'Another club entirely, with a very long note.'],
  ];
  const line = sportsSliceFromRows(rows);
  assert('both clubs: A\'s sentence first, then the Oaks', line === "The A's. The A's winter: a much longer note about the off-season plans. The Oaks are 15-4 (W4). Oaks win big, a long note about the win.");
  assert('a question row never reaches the city line', !/private question/.test(line));
  assert('no NBA row, no old Cycle', !/Another club|old A/.test(line));
  const oaksOnly = sportsSliceFromRows([H, ['119', 'Oaks', 'comeback', '15-4', 'W4', 'Comeback.'], ['118', "A's", 'game-result', '90-60', 'W2', 'Old.']]);
  assert('a club with no row this Cycle says nothing', oaksOnly === 'The Oaks are 15-4 (W4). Comeback.');
  const noRec = sportsSliceFromRows([H, ['119', 'Oaks', 'injury', '-', '-', 'Hurt.']]);
  assert('no N-N record -> the club name, no streak', noRec === 'The Oaks. Hurt.');
  assert('an empty tab -> nothing', sportsSliceFromRows([H]) === '' && sportsSliceFromRows(null) === '');
})();

// pipeline.135 Task 7b — the reason they were woken leads the question. Fixtures for each reason (the five owed kinds, the
// show, a spot ask with and without the ask put to them), the order when several are in front of them, and the whole
// precedence through the prompt builder ([Question] → lived line → reason → tiers). Pure; nothing read or written.
console.log('Test P135: pipeline.135 — the reason they were woken');
{
  const { wakeReasonOf, recordLastProv, lastProvFor, lifeLineWords, owedShownSet, owedShownLines } = require('./wakePerception');
  const T = simTag(121); // Y3C17
  const POP = 'POP-00321';
  const ev = {
    chaos: { id: 'chaos:E1', pop: POP, kind: 'chaos', tier: 1, cycle: 121, pin: { stamp: T, re: /^\[Setback\] / } },
    casino: { id: 'casino:W1', pop: POP, kind: 'casino', tier: 1, cycle: 120, pin: { stamp: simTag(120), re: /^\[Casino-Loss-[SML]\] |^\[(Casino|Setback)\] the (slip came back empty|window took the last of it)/ } },
    hospital: { id: 'hospital:A1', pop: POP, kind: 'hospital', tier: 1, cycle: 121, pin: null },
    judicial: { id: 'judicial:K1', pop: POP, kind: 'judicial', tier: 1, cycle: 121, pin: { stamp: T, re: /^\[Transgression-/ } },
    retirement: { id: 'milestone:retirement:' + POP + ':c121', pop: POP, kind: 'milestone', milestone: 'retirement', tier: 1, cycle: 121, pin: { stamp: T, stamps: [T, 'C121'], re: /^\[Retirement\]/ } },
    question: { id: 'milestone:question:' + POP + ':c121', pop: POP, kind: 'milestone', milestone: 'question', tier: 1, cycle: 121, pin: { stamp: T, stamps: [T, 'C121'], re: /^\[Question\]/ } },
  };
  const block = [
    simTag(120) + ' — [Casino-Loss-L] the slip came back empty',
    T + ' — [Setback] Mail truck: lost package. [rivalry active]',
    T + ' — [Transgression-Serious] Cop car: arrested.',
    'C121 — [Retirement] transitioned into retirement',
    T + ' — [Question] Does he come back for one more year?',
  ].join('\n');
  const lived = { event: { id: 'H1', kind: 'hospital', phase: 'admitted', cycle: 121, subject: POP } };
  const livedLine = 'This week you were admitted to the hospital after a fall';
  const r = (o) => wakeReasonOf(Object.assign({ slot: 'owed', lifeBlock: block, lived, livedLine, cycle: 121 }, o));
  const want = { chaos: 'Mail truck: lost package.', casino: 'the slip came back empty', judicial: 'Cop car: arrested.', retirement: 'transitioned into retirement', hospital: livedLine };
  for (const k of ['chaos', 'casino', 'hospital', 'judicial', 'retirement']) {
    const got = r({ shownOwed: [ev[k]] });
    assert(`P1 owed ${k}: the reason is its kind, latched to its own line's words`, got && got.kind === k && got.line === want[k] && got.cycle === ev[k].cycle, JSON.stringify(got));
  }
  assert('P2 a [Question] milestone is the question itself, never a reason', r({ shownOwed: [ev.question] }) === null);
  assert('P3 a hospital stay with no lived line in front of them is not a reason', wakeReasonOf({ slot: 'owed', shownOwed: [ev.hospital], lifeBlock: block, lived: null, livedLine: '', cycle: 121 }) === null);
  assert('P4 an owed event whose line is not in the block is not a reason', wakeReasonOf({ slot: 'owed', shownOwed: [ev.chaos], lifeBlock: 'nothing here', cycle: 121 }) === null);
  const show = r({ slot: 'show', shownOwed: [], shownShow: [{ id: 'undocked:' + POP + ':c120', cycle: 120 }] });
  assert('P5 the UNDOCKED night: kind show, its own Cycle', show && show.kind === 'show' && show.cycle === 120, JSON.stringify(show));
  const spotAsk = r({ slot: 'spot', shownOwed: [], spot: { ask: true, hood: 'Temescal', block: 'Places in Temescal: …' } });
  assert('P6 a spot ask put to them: kind spot, the hood', spotAsk && spotAsk.kind === 'spot' && spotAsk.hood === 'Temescal', JSON.stringify(spotAsk));
  assert('P7 a spot slot with no ask put to them (prepare failed or found none) asks no spot question',
    r({ slot: 'spot', shownOwed: [], spot: { ask: false, hood: 'Temescal', block: '' } }) === null && r({ slot: 'spot', shownOwed: [], spot: null }) === null);
  // order when several are in front of them
  const all = { shownOwed: [ev.judicial, ev.retirement, ev.chaos], shownShow: [{ cycle: 121 }], spot: { ask: true, hood: 'Temescal' } };
  assert('P8 owed slot: owed first, in the stated order (chaos before judicial and retirement)', r(Object.assign({ slot: 'owed' }, all)).kind === 'chaos');
  assert('P9 show slot: the show night first', r(Object.assign({}, all, { slot: 'show' })).kind === 'show');
  assert('P10 spot slot: the ask first', r(Object.assign({}, all, { slot: 'spot' })).kind === 'spot');
  assert('P11 a rotation or forced wake: owed, then show, then spot',
    r(Object.assign({}, all, { slot: 'rotation' })).kind === 'chaos' && r({ slot: 'forced', shownOwed: [], shownShow: [{ cycle: 121 }], spot: { ask: true } }).kind === 'show'
    && r({ slot: 'rotation', shownOwed: [], shownShow: [], spot: { ask: true, hood: 'X' } }).kind === 'spot');
  assert('P12 a spot slot whose ask could not be put falls to the owed mark in front of them', r({ slot: 'spot', shownOwed: [ev.casino], spot: { ask: false } }).kind === 'casino');
  assert('P13 nothing reserved in front of them -> no reason', r({ slot: 'rotation', shownOwed: [] }) === null);
  const lowChaos = Object.assign({}, ev.chaos, { tier: 2 });
  assert('P13b a tier-2 (low) chaos hit does not lead over a tier-1 arrest or retirement', r({ shownOwed: [lowChaos, ev.retirement, ev.judicial] }).kind === 'judicial'
    && r({ shownOwed: [lowChaos] }).kind === 'chaos');
  const raw = r({ shownOwed: [ev.retirement], lifeBlock: "C121 — [Retirement] retired from the A's, announced C115 — the playing salary ends" });
  assert('P13c the pinned line rides whole to the bank (which decides the quote)', raw && raw.kind === 'retirement' && /announced C115/.test(raw.line), JSON.stringify(raw));
  // owedShownSet keeps its shape; owedShownLines is the same claim with the line
  const set = owedShownSet([ev.chaos, ev.judicial, ev.hospital], block, lived);
  const withLines = owedShownLines([ev.chaos, ev.judicial, ev.hospital], block, lived);
  assert('P14 owedShownSet unchanged in shape; owedShownLines claims the same events', set.length === 3 && set.every((e) => e.id) && withLines.length === 3 && withLines.map((x) => x.e.id).sort().join() === set.map((e) => e.id).sort().join());
  assert('P15 lifeLineWords: stamp, tag and trailing marks off', lifeLineWords(T + ' — [Rivalry] kept it civil — barely [rivalry active]') === 'kept it civil — barely');
  // the last pool pick
  const st = {};
  assert('P16 a pool pick is recorded', recordLastProv(st, 'pop-00321', { id: 'week_line', tier: 'life', latch: 'fixed the gate' }, 121, 'night') && lastProvFor(st, POP).id === 'week_line' && lastProvFor(st, POP).latch === 'fixed the gate');
  assert('P17 a lived, reason or question pick is not recorded (the last pool pick stands)',
    !recordLastProv(st, POP, { id: 'lived_event', tier: 'lived' }, 121) && !recordLastProv(st, POP, { id: 'reason_show', tier: 'reason' }, 121)
    && !recordLastProv(st, POP, { id: 'question', route: 'owed' }, 121) && lastProvFor(st, POP).id === 'week_line');
  recordLastProv(st, 'POP-00001', { id: 'work_day', tier: 'life', latch: 'Plumber' }, 100);
  recordLastProv(st, POP, { id: 'family_person', tier: 'floor', latch: 'Dana|spouse' }, 121);
  assert('P18 a last pick older than 12 Cycles is let go', !lastProvFor(st, 'POP-00001') && lastProvFor(st, POP).id === 'family_person');

  // the whole order through the prompt builder: [Question] → lived line → reason → tiers
  const P = require('./citizenWakePrompt');
  const cit = () => ({ popId: POP, name: 'Test Person', nh: 'Temescal', occ: 'Electrician', age: 40, cur: null, life: '', record: null,
    weekLines: [T + ' — [Personal] fixed the gate'], wakeReason: { kind: 'casino', line: 'the slip came back empty', cycle: 121 } });
  const build = (c, livedL, q) => P.buildVoicePrompts(c, [], '', '', '', '', '', '', '', 121, '', '', '', '', '', livedL || '', '', q || '', 'evening');
  const q = build(cit(), livedLine, 'What do you make of the trade?');
  assert('P19 his [Question] leads everything', q.prov.id === 'question' && /What do you make of the trade\?$/.test(q.user), q.prov.id);
  const l = build(cit(), livedLine);
  assert('P20 then the lived line', l.prov.id === 'lived_event', l.prov.id);
  const w = build(cit());
  assert('P21 then the reason', w.prov.id === 'reason_casino' && w.user === 'It is evening. Your bet settled this week: "the slip came back empty." What was that like for you?', w.user);
  const nr = cit(); delete nr.wakeReason;
  const t = build(nr);
  assert('P22 then the pool of their life', t.prov.tier === 'life' && ['week_line', 'work_day'].indexOf(t.prov.id) >= 0, t.prov.id + '/' + t.prov.tier);
  const iv = { popId: POP, name: 'Test Person', nh: 'Temescal', occ: 'Electrician', cur: null, life: '', record: null };
  assert('P23 an interview citizen (no reason, no week on c) still builds; its question leads', build(iv, '', 'A reporter asks you: "x"').prov.id === 'question');
}

console.log('Test P135b: pipeline.135 fold 2 — holiday and weather from world_state.json');
{
  const { holidayFrom, weatherFrom, loadHoliday } = require('./wakePerception');
  const ws = (h, w, cy) => ({ meta: { cycle: cy == null ? 121 : cy }, orientation: { cycle: cy == null ? 121 : cy, holiday: h, weather: w } });
  assert('Q1 a holiday name -> its label from SIM_HOLIDAYS', holidayFrom(ws('Easter'), 121) === 'Easter' && holidayFrom(ws('Holiday'), 121) === 'Christmas' && holidayFrom(ws('MothersDay'), 121) === "Mother's Day");
  assert("Q2 'none' -> no holiday", holidayFrom(ws('none'), 121) === '' && holidayFrom(ws(''), 121) === '');
  assert('Q3 an unknown name -> no holiday', holidayFrom(ws('Festivus'), 121) === '');
  assert("Q4 another Cycle's file -> no holiday, no weather", holidayFrom(ws('Easter', { type: 'fog', temp: 58 }, 120), 121) === '' && weatherFrom(ws('Easter', { type: 'fog', temp: 58 }, 120), 121) === null);
  const wf = weatherFrom(ws('none', { type: 'fog', temp: 58, temperature: 58 }), 121);
  assert('Q5 weather rides raw (type, temp)', wf && wf.type === 'fog' && wf.temp === 58, JSON.stringify(wf));
  assert('Q6 a missing temperature rides as null', weatherFrom(ws('none', { type: 'clear' }), 121).temp === null);
  const os = require('os'), path = require('path');
  const f = path.join(os.tmpdir(), 'p135-ws-' + process.pid + '.json');
  fs.writeFileSync(f, JSON.stringify(ws('Easter', { type: 'rain', temp: 52 })));
  const lh = loadHoliday(121, f);
  assert('Q7 loadHoliday reads the label and the weather from one file', lh.label === 'Easter' && lh.weather.type === 'rain' && !lh.error, JSON.stringify(lh));
  const stale = loadHoliday(122, f);
  assert('Q8 a stale file -> none, with the reason to log', stale.label === '' && stale.weather === null && /Cycle 121, not 122/.test(stale.error), JSON.stringify(stale));
  fs.unlinkSync(f);
  const gone = loadHoliday(121, f);
  assert('Q9 an unreadable file -> none, with the error to log', gone.label === '' && gone.weather === null && !!gone.error);
}

// pipeline.135 fold 2 — the read-back hands the bank the raw past reflections it chose (not filings, not this Cycle's)
const pastWordsCases = (async () => {
  const pageMod = require('/root/GodWorld/lib/citizenPage');
  const { loadOwnPageReadback } = require('./wakePerception');
  const real = pageMod.recentPage_;
  pageMod.recentPage_ = async () => ({ results: [
    { content: 'I keep thinking the block got quieter when the bakery closed.', metadata: { cycle: 110 } },
    { content: 'Filed the council piece on time.', metadata: { cycle: 112, kind: 'filed' } },
    { content: 'This week I walked the lake twice.', metadata: { cycle: 121 } },
  ] });
  try {
    const r = await loadOwnPageReadback('POP-00321', { cycle: 121, wake: 'night', contextText: 'bakery block' });
    assert('Q10 words: the chosen past reflection, raw', Array.isArray(r.words) && r.words.indexOf('I keep thinking the block got quieter when the bakery closed.') >= 0, JSON.stringify(r.words));
    assert("Q11 words leave out a labelled filing and this Cycle's own entry", !r.words.some((w) => /Filed the council|walked the lake/.test(w)), JSON.stringify(r.words));
    assert('Q12 the fenced block is unchanged in kind (still fenced, still carries this Cycle)', /walked the lake/.test(r.block) && /bakery/.test(r.block));
  } finally { pageMod.recentPage_ = real; }
})();

Promise.all([poolCases, lockCases, spoolCases, owedLoadCases, owedStepCases, officeCases, sportsCases, pastWordsCases]).then(() => {
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
});
