/**
 * workLines.test.js — engine.380 Task 4 (builder 2026-12-08 "these shouldn't be vague as now we know where
 * citizens work and when their jobs shift"; rulings R1, R2a, R4, R6, R8 of 2026-12-09).
 * Plan: docs/plans/2026-12-09-work-lines-know-the-job.md.
 *
 * Run: node scripts/workLines.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const R = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

const W = new Function(R('utilities/workLines.js') + '\nreturn { employerClassOf_, isWorkLifeLine_, isWorkplaceLine_, workLineFits_, worksAtAll_, hasJobOfRecord_, workLinePool_, employerNameById_, employerOfRecordLabel_ };')();

// ── the four families (R1), on the engines' own strings ──────────────────────
for (const t of ["took credit for a coworker's idea in a small meeting", 'let a coworker take the blame for a small mistake',
  'noticed colleagues discussing cultural events', 'covered for vacationing colleagues', 'stopped by the corner shops after a shift',
  'picked something up from a longtime shop after a shift', 'grabbed a quick meal before an early shift', 'walked home through familiar streets after a shift',
  'took the first shift at the corner store and came home with sore feet and cash', 'picked up the first paycheck and stood in the bank line like an adult',
  'nodded when the boss praised a report a coworker had finished', 'A supervisor at Oakland City Schools corrected them in front of a customer.',
  'overheard coworkers talking about last night\'s scene', "moved money out of an employer's accounts and covered the trail"]) ok(W.isWorkLifeLine_(t), 'work line: ' + t);
for (const t of ['saw minor shifts in workplace expectations', 'met Jacob King for coffee at Yard Shift Noodles and lost track of the hour',
  'noticed the young energy around the workplace', 'felt the fresh-start energy at work', 'worked the campus job and studied on the clock when it was slow',
  'had every chance to take credit for someone\'s work and didn\'t', 'called in sick on a day they were not sick', 'sector shift', '', null,
  'noticed the district shifting toward its night shift', 'noticed the shift-change rhythm around work']) ok(!W.isWorkLifeLine_(t), 'not a work line (agy F5: the hood\'s rhythm, not their shift): ' + t);
for (const t of ['worked the night shift and slept through lunch', 'picked up a night shift at the depot', 'came home off their night shift']) ok(W.isWorkLifeLine_(t), 'agy re-review 2: a personal night shift is a work line: ' + t);

// ── who a work line fits ─────────────────────────────────────────────────────
ok(W.workLineFits_('BIZ-00015', 'Nurse', 'Active', 40), 'R1: a ledger employer');
ok(W.workLineFits_('biz-00015', 'Nurse', 'active', 40), 'R1: case-blind');
ok(W.workLineFits_('UNTRACKED', 'Barber', 'Active', 40), 'R1: an off-ledger job');
ok(!W.workLineFits_('SELF_EMPLOYED', 'Plumber', 'Active', 40), 'R1: self-employed — own work, no boss / coworkers / shift / paycheck');
ok(W.workLineFits_('', 'Line Cook', 'Active', 33), 'R2a: a titled adult with a blank employer keeps the lines until engine.390');
ok(W.workLineFits_('', 'Line Cook', 'Active', null), 'R2a: age unknown keeps today\'s draw');
ok(!W.workLineFits_('', '', 'Active', 33), 'no title, no employer: none');
ok(!W.workLineFits_('', 'Retired Nurse', 'Retired', 70), 'a retiree with no current employer: none');
ok(W.workLineFits_('BIZ-00002', 'Club Coach', 'Retired', 38), 'Retired but holding a job by title (engine.369 ruling 9): the job fits');
ok(!W.workLineFits_('', 'Student', 'Active', 16), 'a minor with no employer: none (R4)');
ok(!W.workLineFits_('BIZ-00015', 'Nurse', 'Deceased', 40), 'the dead: none');
ok(!W.workLineFits_('', 'Retired Nurse', 'hospitalized', 70) && !W.workLineFits_('', 'Former Shortstop', 'detained', 50) && !W.workLineFits_('', 'Retired Teacher', 'recovering', 66), 'agy F3: a retiree in hospital or custody reads retired by title');
ok(W.workLineFits_('', 'Line Cook', 'Active', '') && W.workLineFits_('', 'Line Cook', 'Active', NaN), 'agy F3: a blank or bad age is unknown, not a minor');
ok(W.workLineFits_('', 'Ex-Offender Reentry Counselor', 'Active', 35) && W.worksAtAll_('SELF_EMPLOYED', 'Ex-Offender Reentry Counselor', 'Active', 35), 'agy re-review 1: an Ex- working title is not retired');
ok(W.workLineFits_('', 'Former MUBA player, Hall of Famer', 'Active', 52) && W.worksAtAll_('SELF_EMPLOYED', 'Retired', 'Active', 52), 'R11: Status Active is trusted over a Former / Retired title (the three Hall of Famers stay in the 73; Kim Peru keeps her workplace)');
ok(!W.workLineFits_('', 'Former MUBA player, Hall of Famer', 'hospitalized', 52), 'R11: the title is read only while Status is a hospital or custody state');
ok(W.hasJobOfRecord_('BIZ-00001') && W.hasJobOfRecord_('untracked') && !W.hasJobOfRecord_('SELF_EMPLOYED') && !W.hasJobOfRecord_(''), 'R4: a job of record is a ledger or off-ledger employer');

// ── the pool: shorter only where it does not fit, one roll either way ────────
const conductSlip = ['kept the extra change the cashier handed back and said nothing', 'called in sick on a day they were not sick',
  'let a coworker take the blame for a small mistake', 'rounded an expense report up and did not look at it again', 'told the landlord the check was already in the mail'];
ok(W.workLinePool_(conductSlip, true) === conductSlip, 'fits: the pool untouched (same array)');
const cut = W.workLinePool_(conductSlip, false, true);
ok(cut.length === 4 && cut.indexOf('let a coworker take the blame for a small mistake') < 0, 'does not fit: the coworker line out, the rest in order');
ok(W.workLinePool_(['after a shift'], false).length === 1, 'a pool of only work lines is never emptied');
ok(W.workLinePool_([], false).length === 0, 'an empty pool stays empty');

// ── R9 ("Anyone who works", 2026-12-09 afternoon): the workplace lines ─────────
for (const t of ['padded an expense report over several weeks', 'rounded an expense report up and did not look at it again', 'fudged a number on a reimbursement form',
  "took home office supplies that weren't theirs", 'called in sick on a day they were not sick',
  "argued the team's case at work and won", 'felt the holiday slowdown at work']) ok(W.isWorkplaceLine_(t) && !W.isWorkLifeLine_(t), 'workplace line: ' + t);
for (const t of ['kept the extra change the cashier handed back and said nothing', 'noticed the young energy around the workplace', 'wore the cap all week']) ok(!W.isWorkplaceLine_(t), 'not a workplace line: ' + t);
ok(W.worksAtAll_('SELF_EMPLOYED', 'Plumber', 'Active', 40) && W.worksAtAll_('BIZ-00001', 'Nurse', 'Active', 40) && W.worksAtAll_('UNTRACKED', 'Barber', 'Active', 40) && W.worksAtAll_('', 'Line Cook', 'Active', 33), 'R9: ledger, off-ledger, self-employed, the titled blank-employer adult');
ok(!W.worksAtAll_('', 'Retired Nurse', 'Retired', 70) && !W.worksAtAll_('', '', 'Active', 40) && !W.worksAtAll_('', '', 'Active', 15) && !W.worksAtAll_('SELF_EMPLOYED', 'Plumber', 'Deceased', 40), 'R9: not a retiree, not someone with no job, not a child, not the dead');
ok(!W.worksAtAll_('SELF_EMPLOYED', 'Retired Plumber', 'Retired', 70) && !W.worksAtAll_('SELF_EMPLOYED', 'Retired Plumber', 'hospitalized', 70), 'agy F3: a retiree still carrying SELF_EMPLOYED has no workplace');
const grave = ["moved money out of an employer's accounts and covered the trail", 'broke into a storage unit and took what they could carry'];
ok(W.workLinePool_(grave, false, true).length === 1 && W.workLinePool_(grave, true, true) === grave, "agy F5: an employer's accounts need an employer — the self-employed do not draw it");
const slipSelf = W.workLinePool_(conductSlip, false, true), slipNone = W.workLinePool_(conductSlip, false, false);
ok(slipSelf.length === 4 && slipSelf.indexOf('called in sick on a day they were not sick') >= 0 && slipSelf.indexOf('rounded an expense report up and did not look at it again') >= 0, 'self-employed: no coworker line, the workplace lines stay');
ok(slipNone.length === 2 && slipNone.join('|') === 'kept the extra change the cashier handed back and said nothing|told the landlord the check was already in the mail', 'retired / no job: neither kind');
ok(W.workLinePool_(conductSlip, true, true) === conductSlip && W.workLinePool_(conductSlip, false).length === 2, 'both fit: untouched; works left out follows fits');
const fanWin = ['checked the scores twice a day all week, happy every time', "argued the team's case at work and won", 'wore the cap all week'];
ok(W.workLinePool_(fanWin, true, false).length === 2 && W.workLinePool_(fanWin, true, true) === fanWin, 'a fan who does not work never argues at work');

// ── R8: the CareerState log row names the employer of record ─────────────────
const ctx = { cache: { getData: (t) => t === 'Business_Ledger' ? { values: [['BIZ_ID', 'Name'], ['BIZ-00015', 'Highland Hospital'], ['biz-00020', 'Port of Oakland']] } : null } };
ok(W.employerNameById_(ctx, 'BIZ-00015') === 'Highland Hospital' && W.employerNameById_(ctx, 'BIZ-00020') === 'Port of Oakland', 'the name by id, case-blind');
ok(W.employerNameById_(ctx, 'BIZ-99999') === '' && W.employerNameById_(ctx, 'SELF_EMPLOYED') === '' && W.employerNameById_({}, 'BIZ-00015') === '', 'unknown id, sentinel, no cache: blank');
ok(W.employerOfRecordLabel_(ctx, 'BIZ-00015') === 'Highland Hospital', 'R8: a ledger employer by name');
ok(W.employerOfRecordLabel_(ctx, 'BIZ-99999') === 'BIZ-99999', 'R8: an id with no name stays the id, never a size class');
ok(W.employerOfRecordLabel_(ctx, 'SELF_EMPLOYED') === 'self-employed' && W.employerOfRecordLabel_(ctx, 'UNTRACKED') === 'off-ledger' && W.employerOfRecordLabel_(ctx, '') === 'none', 'R8: the sentinels in words');

// ── the wiring, read at the line (a moved block fails here loudly) ───────────
const career = R('phase05-citizens/runCareerEngine.js');
ok(/pool = workLinePool_\(pool, workLineFits_\(/.test(career) && career.indexOf('pool = workLinePool_(pool') < career.indexOf('pick = pool[Math.floor(roll() * pool.length)];'), 'career texture: the pool is cut before the one roll');
ok(career.indexOf('"|employer=" + employerOfRecordLabel_(ctx,') > 0 && career.indexOf('"|employer=" + st.employer +') > 0, 'R8: the log row names the employer of record; the cell keeps the size class it parses back');
const conduct = R('phase05-citizens/runConductEngine.js');
ok(conduct.indexOf('pick = gravePoolC[Math.floor(cRng() * gravePoolC.length)];') > 0 && conduct.indexOf('pick = seriousPoolC[Math.floor(cRng() * seriousPoolC.length)];') > 0, 'R9: serious and grave draw from the fitted pools too');
const gn = R('phase05-citizens/applyGameNightMoments.js');
ok(/workLinePool_\(SPORTS_WEEK_POOLS\[who\]\[cls\], true, worksAtAll_\(/.test(gn) && gn.indexOf('sportLineFor_(pick(weekPool), tm)') > 0, 'R9: the fan week line is cut by worksAtAll_, staff untouched');
ok(conduct.indexOf('pick = slipPoolC[Math.floor(cRng() * slipPoolC.length)];') > 0 && conduct.indexOf('pick = pettyPoolC[Math.floor(cRng() * pettyPoolC.length)];') > 0, 'conduct: slip and petty draw from the fitted pools');
const youth = R('phase05-citizens/runYouthEngine.js');
ok(youth.indexOf('pool = workLinePool_(pool, hasJob === true);') > 0 && youth.indexOf('hasJob: iEmpY >= 0 ? hasJobOfRecord_(row[iEmpY]) : false') > 0, 'R4: youth lines read the employer of record');
ok((youth.match(/pickYouthEvent_\([^)]*hasJob === true[,)]/g) || []).length === 2, 'R4: both youth callers pass the job');

const gce = R('phase05-citizens/generateCitizensEvents.js');
// the noCoworkers argument (5th) of the previous-evening pool call; infrastructure.19 (f672681bb) added selfPop after it
const peCall = gce.slice(gce.indexOf('var prevEvePool = previousEveningPool_('), gce.indexOf('popIdNorm);   // infrastructure.19'));
ok(peCall.length > 0 && peCall.indexOf('!workLineFits_(iEmployerBizCond >= 0 ? row[iEmployerBizCond] : "", occupation, status, null, iUnempSince390 >= 0 ? row[iUnempSince390] : ""),') > 0, 'evening: no overheard coworkers where the job does not fit (the noCoworkers argument; engine.390: nor out of work)');
ok(gce.indexOf('occupationPoolFor_(occupation, workLineFits_(iEmployerBizCond >= 0 ? row[iEmployerBizCond] : "", occupation, status, null))') > 0 && gce.indexOf('if (workFits === false) list = workLinePool_(list, false, true);') > 0, 'by-title work moments: a self-employed citizen draws no shift / coworker flavour');
const flav = W.workLinePool_(['a late reservation that changed the shift', 'a regular who tipped in cash'], false);
ok(flav.length === 1 && flav[0] === 'a regular who tipped in cash', '"changed the shift" is a work-shift flavour; the rest stays');

// ── R5: an athlete is never the coworker on a shift line (the partner gets the line too) — the generator's own index and
// candidate code, sliced out of the file and run on a three-row ledger at one employer ───────────────────────────
{
  const g = R('phase05-citizens/generateCitizensEvents.js');
  const a5 = g.indexOf('  var withIdx_ = null;'), b5 = g.indexOf('  function hasWith_(popId, bonds, tags) {');
  ok(a5 > 0 && b5 > a5, 'with-index block found');
  const H5 = ['POPID', 'Status', 'BirthYear', 'EmployerBizId', 'ClockMode', 'HouseholdId'];
  const rows = [['POP-C1', 'Active', 1990, 'BIZ-00005', 'ENGINE', ''], ['POP-C2', 'Active', 1985, 'BIZ-00005', 'GAME', ''], ['POP-C3', 'Active', 1992, 'BIZ-00005', 'ENGINE', '']];
  const cands = new Function('rows', 'nameByPop', 'simYear', 'iPopID', 'iStatus', 'iBirthYear', 'iEmployerBizCond', 'iClock', 'iHousehold', 'iOccupation', 'iStageRet369', 'iTierRole', 'iMarital', 'iNumChildren', 'iWealth',
    g.slice(a5, b5) + '; return withCandidates_;')(rows, { 'POP-C1': 'Cal One', 'POP-C2': 'Gil Two', 'POP-C3': 'Cy Three' }, 2042, 0, 1, 2, 3, 4, 5, -1, -1, -1, -1, -1, -1);
  const shift = cands('POP-C1', [], ['coworker'], ['source:occupation', 'act:shift', 'with:coworker', 'shared:both']);
  const lunch = cands('POP-C1', [], ['coworker'], ['source:occupation', 'with:coworker']);
  ok(JSON.stringify(shift.by.coworker) === '["POP-C3"]', 'a shift line: the athlete is not a coworker to name ' + JSON.stringify(shift.by));
  ok(JSON.stringify(lunch.by.coworker) === '["POP-C2","POP-C3"]', 'any other coworker line still names the athlete ' + JSON.stringify(lunch.by));
}

// ── R4 end to end: a teen without a job never draws the first shift / first paycheck ─
const Y = new Function(R('utilities/workLines.js') + R('phase05-citizens/runYouthEngine.js') + '\nreturn { pickYouthEvent_, YOUTH_TEXTURE_POOLS };')();
for (const type of ['clubs', 'coming_of_age']) {
  const pool = Y.YOUTH_TEXTURE_POOLS.teen[type];
  const workIdx = pool.findIndex(W.isWorkLifeLine_);
  ok(workIdx >= 0, 'teen ' + type + ' holds a first-job line');
  const at = (workIdx + 0.5) / pool.length; // the roll that lands on it
  ok(Y.pickYouthEvent_(type, () => at, 16, true) === pool[workIdx], 'with a job: the ' + type + ' first-job line can land');
  const seen = new Set(); for (let i = 0; i < 200; i++) seen.add(Y.pickYouthEvent_(type, () => i / 200, 16, false));
  ok(![...seen].some(W.isWorkLifeLine_) && seen.size === pool.length - pool.filter(W.isWorkLifeLine_).length, 'without a job: every other ' + type + ' line, never a first-job one');
}

// ── R6: the coming-of-age line ───────────────────────────────────────────────
const edu = R('phase05-citizens/educationCareerEngine.js');
ok(edu.indexOf("lineSeeking: 'stepped into adult life steady'") > 0, 'R6: the steady band has a no-paycheck wording');
ok(edu.indexOf("((!settledBiz && b.lineSeeking) ? b.lineSeeking : b.line)") > 0 && edu.indexOf("(settledName ? ' at ' + settledName : '')") > 0, 'R6: seeking work drops the paycheck; placed names the business');
// (run end to end in scripts/educationLoop.test.js: the settled kid's line names the clinic from the pool's own read — agy F2/F6)

// engine.390 (U3): out of work — Status Unemployed, or in care / custody with the UnemployedSinceCycle marker — has no
// boss, coworker, shift, paycheck or workplace, whatever the title says; a blank or unreadable marker is not out of work.
ok(W.workLineFits_('', 'Barista', 'Unemployed', 30) === false, 'engine.390: Status Unemployed — no work-life line');
ok(W.workLineFits_('', 'Barista', ' unemployed ', 30) === false, 'engine.390: the Status is read trimmed, any case');
ok(W.worksAtAll_('', 'Barista', 'Unemployed', 30) === false, 'engine.390: Status Unemployed — no workplace line');
ok(W.workLineFits_('', 'Barista', 'hospitalized', 30, 121) === false, 'engine.390: in care with the marker — no work-life line');
ok(W.worksAtAll_('', 'Barista', 'detained', 30, '121') === false, 'engine.390: in custody with the marker (a text cell) — no workplace line');
ok(W.workLineFits_('', 'Barista', 'hospitalized', 30, '') === true, 'engine.390: in care with no marker keeps the R2a reading (titled blank-employer adult)');
ok(W.workLineFits_('', 'Barista', 'Active', 30, 'x') === true && W.workLineFits_('', 'Barista', 'Active', 30, 0) === true, 'engine.390: an unreadable or 0 marker is not out of work');
ok(W.workLineFits_('BIZ-00015', 'Nurse', 'Active', 40, '') === true, 'engine.390: a ledger employer with no marker is unchanged');

console.log('workLines.test.js: ' + n + ' assertions passed');
