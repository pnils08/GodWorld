'use strict';

const civicSeat = require('./civicSeat');
const { prepTargetDirForHood, ailmentPerception, isOneWeekDecay, constituentTopic } = require('./cron-civic-run');

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log('  ok  ' + name);
  else { failed++; console.error('  FAIL ' + name + (detail ? ': ' + detail : '')); }
}

const map = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'civic-office-map.json'), 'utf8'));
const d7 = prepTargetDirForHood('KONO', map);
const d6 = prepTargetDirForHood('Piedmont Ave', map);
const ghost = prepTargetDirForHood('Montclair', map);
check('KONO routes to D7 agentDir', d7 === 'civic-office-council-d7');
check('Piedmont Ave routes to D6 agentDir', d6 === 'civic-office-council-d6');
check('Montclair (not a tracked hood) routes nowhere', ghost === null);
check('D7 HIGH does not open D6', d7 !== d6);
check('live map has 9 council dirs', civicSeat.councilAgentDirs(map).length === 9);

// Builder 2026-11-01: the packet reports hoods; it does not assign a crisis.
const hoods = {
  Fruitvale: { sentiment: 0.4, retail: 12, crime: 1 },
  Laurel: { sentiment: -0.03, retail: 4.34, crime: 1 },
};
const seatTopic = constituentTopic(['Fruitvale', 'Laurel'], hoods, false);
const cityTopic = constituentTopic(['Fruitvale', 'Laurel'], hoods, true);
check('constituent topic names no crisis or credit', !/crisis|success|credit|who answers/i.test(seatTopic.title + seatTopic.body + cityTopic.title + cityTopic.body));
check('S344 line stays', /you fight for your constituents/.test(seatTopic.body));
check('district seat body lists no hood', !/Fruitvale|Laurel/.test(seatTopic.body));
check('citywide body lists every hood plainly', /\*\*Fruitvale\*\*/.test(cityTopic.body) && /\*\*Laurel\*\*/.test(cityTopic.body));
check('no hoods, no topic', constituentTopic(['Nowhere'], hoods, false) === null);

const decay = { type: 'math-imbalance', severity: 'high', affectedEntities: { neighborhoods: ['Rockridge'] }, evidence: { fields: { priorCycle: 113, decaySignals: ['Sentiment -0.030', 'RetailVitality -2.16', 'HousingPressure +1.000'] } } };
const allPositive = { type: 'math-imbalance', severity: 'low', affectedEntities: { neighborhoods: [] }, evidence: { fields: {} } };
check('decay flag against the last week is one-week', isOneWeekDecay(decay, 114));
check('decay flag against an older audit is not', !isOneWeekDecay(decay, 115));
check('other math-imbalance is not', !isOneWeekDecay(allPositive, 114));
check('stuck initiative is not', !isOneWeekDecay({ type: 'stuck-initiative', evidence: { fields: {} } }, 114));
check('decay reading makes no demand', !/declining|no city program/i.test(ailmentPerception(decay)) && /^Rockridge since the last reading:/.test(ailmentPerception(decay)));
const moodHeld = { type: 'math-imbalance', affectedEntities: { neighborhoods: ['Rockridge'] }, evidence: { fields: { priorCycle: 113, decaySignals: ['RetailVitality -0.60', 'CrimeIndex +2', 'HousingPressure +0.100'], standing: { Sentiment: { current: 0.4 } } } } };
check('a standing entry alone does not read as a mood fall', !/mood/.test(ailmentPerception(moodHeld)));

// pipeline.110 Task 11 (builder 2026-12-01): the Sunday packet holds no next-step line and no due stamp.
const { prepCalendar, PREP_CALENDAR_ON } = require('./cron-civic-run');
const implDue = { nextScheduledAction: 'Confirm the publishing office', nextActionCycle: 118 };
check('the switch ships cut', PREP_CALENDAR_ON === false);
check('cut: no calendar line, no due suffix', prepCalendar(implDue, true).line === null && prepCalendar(implDue, true).suffix === '');
check('restored: both strings as they were', prepCalendar(implDue, true, true).line === 'On the calendar: Confirm the publishing office — due THIS cycle.' && prepCalendar(implDue, true, true).suffix === ' — action due this cycle');
check('restored, not due: the line without the stamp', prepCalendar(implDue, false, true).line === 'On the calendar: Confirm the publishing office.' && prepCalendar(implDue, false, true).suffix === '');
check('the packet source holds the strings only inside the switch', (require('fs').readFileSync(require('path').join(__dirname, 'cron-civic-run.js'), 'utf8').match(/On the calendar: /g) || []).length === 1);

// Builder 2026-12-02: the Sunday packet shows the stage line, not the running notes; a seat gets Mara's question and reason only.
const { prepStands, PREP_NOTES_ON, maraAskOnly } = require('./cron-civic-run');
const implNotes = { summary: 'C117: filing drafted\nC118: Clerk-verified reference pending', phase: 'pilot' };
check('the notes switch ships cut', PREP_NOTES_ON === false);
check('cut: the stage line stands in for the notes', prepStands({ state: 'opens in Cycle 121' }, implNotes) === 'Where it stands: opens in Cycle 121.');
check('cut, no stage line: the phase, as before', prepStands({ state: null }, implNotes) === 'Where it stands: in pilot.');
check('cut: no notes text reaches the packet', !/filing|Clerk/.test(prepStands({ state: 'opens in Cycle 121' }, implNotes) + prepStands({}, implNotes)));
check('restored: the notes as they were', /^Where it stands: C117: filing drafted/.test(prepStands({ state: 'x' }, implNotes, true)));
const block = '## Janae Rivers — City Council District 5\n\n- **Agent:** `.claude/agents/civic-office-council-d5/`\n- **Address:** Where does the placement work stand?\n- **Why:** Your Cycle 118 statement says 31 placed.\n- **Acceptance:** A dated submission reference.\n- **Promise:** P-36f7939757489205\n- **Silence consequence:** the briefing slips';
check('her question and her reason only', maraAskOnly(block) === '## Janae Rivers — City Council District 5\n- **Address:** Where does the placement work stand?\n- **Why:** Your Cycle 118 statement says 31 placed.');
check('no Acceptance, Promise, Silence or Agent line', !/Acceptance|submission|Promise|Silence|Agent/.test(maraAskOnly(block)));

// agy 2026-12-02 round 2 #2: a wrapped Address or Why keeps its continuation lines; other fields' continuations go with them
const wrapped = '## A — Mayor\n\n- **Agent:** `x`\n- **Address:** Where does the work\n  stand this week?\n- **Why:** Cycle 118 said so,\n  twice.\n- **Acceptance:** A dated\n  submission reference.\n- **Promise:** P-1';
check('a wrapped Address and Why are whole', maraAskOnly(wrapped) === '## A — Mayor\n- **Address:** Where does the work\n  stand this week?\n- **Why:** Cycle 118 said so,\n  twice.');
check('a wrapped Acceptance does not leak', !/submission|dated/.test(maraAskOnly(wrapped)));
check('the director\'s Mara-only turn holds no notes line of its own', !/'Where it stands: ' \+ \(cleanInline\(impl\.summary\)/.test(require('fs').readFileSync(require('path').join(__dirname, 'cron-civic-run.js'), 'utf8')));

if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('cron-civic-prep-route: ok');
