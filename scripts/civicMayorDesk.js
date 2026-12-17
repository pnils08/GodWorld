#!/usr/bin/env node
'use strict';
// civic.55 — the Mayor's desk. Run by the hourly civic tick after the floor, every week the signature switch is on
// (World_Config civicMayorSignOn 1). Once a week the Mayor (MAYOR-01, in her own persona) is asked:
//   - the PURSE: how much of the city's money she will sign for this week (an integer, 0 .. the treasury balance);
//   - for each motion the council passed that waits on her (Status passed, voted on or after
//     civicMayorSignFromCycle, no MayoralAction): SIGN or VETO, with her reason.
// A SIGN past what is left of her purse is refused here (she is told why in the record; the motion waits and lapses
// at the floor window if she never signs it). A SIGN writes MayoralAction signed + MayoralActionCycle = this Cycle
// (it lands from the next fire); a VETO writes Status vetoed + OverrideVoteCycle = next fire in the same write — the
// floor then puts it to the nine as an override. A failed call is retried next tick; a purse outside 0..balance is
// refused and asked again. No write while /run-cycle holds a fire (civicFloor.fireWindowOpen).
//   node scripts/civicMayorDesk.js --cycle N [--apply] [--no-calls]
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const { moldsFromConfigRows, moldLine, money, treasuryBalance, signGoverns, motionCost } = require('../lib/civicMolds');
const MAX_TRIES = 24;
const s = v => String(v == null ? '' : v).trim();
const isMotion = r => s(r.Type).toLowerCase() === 'motion';

function statePath(root, cycle) { return path.join(root, 'output', 'cron-civic', 'mayor_c' + cycle + '.json'); }
function readState(root, cycle) {
  try { const j = JSON.parse(fs.readFileSync(statePath(root, cycle), 'utf8')); return j && typeof j === 'object' ? j : null; } catch (_) { return null; }
}
// The purse she set for the week after fire `cycle`, or null (not set yet / no desk this week). The floor shows it.
function pursePosted(root, cycle) {
  const st = readState(root, cycle);
  return st && Number.isInteger(st.purse) && st.purse >= 0 ? st.purse : null;
}
// The last purse she set before this week (a failed call this week leaves it standing), or null.
function lastPurse(root, cycle) {
  for (let c = Number(cycle) - 1; c >= Number(cycle) - 12 && c >= 1; c--) { const p = pursePosted(root, c); if (p !== null) return p; }
  return null;
}

// PURE. The motions waiting on her signature.
function awaitingSignature(trackerRows, sign) {
  return (trackerRows || []).filter(r => isMotion(r) && s(r.Status).toLowerCase() === 'passed' && !s(r.MayoralAction) &&
    s(r.Stage) !== 'Standing' && signGoverns(sign, r.VoteCycle));
}

// civic.55 T4 (agy F1): her own city-wide motion costs its kind once per hood — say the whole of it, as it is charged
function costTotalNote(mold, office, hoods) {
  if (!mold) return '';
  const total = motionCost(mold, office, hoods);
  return total !== mold.cost ? ' In all: ' + money(total) + ' (' + money(mold.cost) + ' for each of its ' + Math.round(total / mold.cost) + ' neighborhoods).' : '';
}

// PURE. The one question she is asked.
function deskPrompt(o) {
  const { cycle, balance, purseBefore, items, moldCfg, spentThisWeek, purseNow } = o;
  const lines = items.map((r, i) => {
    const mold = s(r.Mold).toLowerCase();
    return (i + 1) + '. id "' + s(r.InitiativeID) + '" — "' + s(r.Name) + '", brought by ' + (s(r.Proposer) || s(r.ProposingOffice)) + ' for ' + s(r.AffectedNeighborhoods) +
      ', passed at C' + s(r.VoteCycle) + '. ' + (s(r.Notes).split('\n').filter(l => /Passed \d+-\d+/.test(l)).pop() || '') +
      '\n   What it does: ' + moldLine(mold, moldCfg.molds[mold], moldCfg.failFactor) + costTotalNote(moldCfg.molds[mold], r.ProposingOffice, r.AffectedNeighborhoods);
  });
  return [
    'The Mayor\'s desk, the week after Cycle ' + cycle + '.',
    'City treasury: ' + money(balance) + ' on hand.' + (purseBefore !== null ? ' Last week you set ' + money(purseBefore) + ' for what you would sign.' : ''),
    purseNow !== null && purseNow !== undefined
      ? 'Your purse this week is ' + money(purseNow) + '; you have signed ' + money(spentThisWeek || 0) + ' of it, ' + money(Math.max(0, purseNow - (spentThisWeek || 0))) + ' left. You cannot sign past it.'
      : 'First: the purse — how much of the city\'s money you will sign for this week, a whole number of dollars, at most the treasury on hand. Every motion you sign this week is paid from it; you cannot sign past it.' +
      (spentThisWeek > 0 ? ' Already signed this week: ' + money(spentThisWeek) + '.' : ''),
    items.length ? 'Then: the council passed these and they wait on you. SIGN and it is paid and lands as written from the next Cycle. VETO and it goes back to the council, who need ' + moldCfg.sign.overrideVotes + ' of nine to override you; short of that it closes and nothing lands. Leave one out and it waits — a motion unsigned ' + moldCfg.floorCycles + ' Cycles after its vote closes.\n\n' + lines.join('\n') : 'No motion waits on you this week.',
    'Answer with JSON only: {' + (purseNow !== null && purseNow !== undefined ? '' : '"purse":<dollars>,') + '"decisions":[{"id":"<id as given>","action":"SIGN|VETO","why":"<one sentence, yours>"}]}' + (items.length ? '' : ' — decisions empty.'),
  ].join('\n\n');
}

function saveState(root, cycle, state) {
  fs.mkdirSync(path.dirname(statePath(root, cycle)), { recursive: true });
  fs.writeFileSync(statePath(root, cycle), JSON.stringify(state, null, 1) + '\n');
}

// PURE. Model text → { purse, decisions: [{id, action, why}], problems: [] }.
function parseDesk(text, ids, balance, purseSet) {
  const out = { purse: null, decisions: [], problems: [] };
  let raw = String(text == null ? '' : text).replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
  const a = raw.indexOf('{'), b = raw.lastIndexOf('}');
  if (a === -1 || b <= a) { out.problems.push('no JSON object'); return out; }
  let j; try { j = JSON.parse(raw.slice(a, b + 1)); } catch (e) { out.problems.push('bad JSON'); return out; }
  // agy 12-17 F2: only a number, or a string of digits, is a purse — Number(null / '' / false / []) is 0
  const pv = j && j.purse;
  const p = typeof pv === 'number' ? pv : (typeof pv === 'string' && /^\s*\d+\s*$/.test(pv) ? Number(pv) : NaN);
  if (purseSet) { /* the week's purse is already set: a number here is not read */ }
  else if (!(Number.isInteger(p) && p >= 0 && (balance === null || p <= balance))) out.problems.push('purse "' + (j && j.purse) + '" is not a whole number of dollars from 0 to the treasury on hand');
  else out.purse = p;
  const seen = {};
  for (const x of (j && Array.isArray(j.decisions) ? j.decisions : [])) {
    const id = s(x && x.id), action = s(x && x.action).toUpperCase();
    if (ids.indexOf(id) < 0) { out.problems.push('unknown id "' + id + '"'); continue; }
    if (action !== 'SIGN' && action !== 'VETO') { out.problems.push(id + ': action "' + action + '"'); continue; }
    if (seen[id]) { out.problems.push(id + ': decided twice — first stands'); continue; }
    seen[id] = 1;
    out.decisions.push({ id, action, why: s(x.why).slice(0, 300) });
  }
  return out;
}

// PURE. Her decisions against her purse, in the order she gave them: a SIGN that fits is kept, one past what is
// left is refused (it waits); a VETO always stands. costOf(id) → dollars.
function applyPurse(decisions, purse, spentBefore, costOf) {
  let left = purse - (spentBefore || 0);
  const kept = [], refused = [];
  for (const d of decisions) {
    if (d.action === 'VETO') { kept.push(d); continue; }
    const c = costOf(d.id);
    if (c <= left) { kept.push(d); left -= c; } else refused.push(Object.assign({ need: c, left }, d));
  }
  return { kept, refused, left };
}

async function run(opts) {
  const cycle = Number(opts.cycle);
  if (!(cycle >= 1)) throw new Error('civicMayorDesk: --cycle required');
  const root = opts.root || ROOT;
  const log = opts.log || (m => console.log('[mayor] ' + m));
  const sheets = opts.sheets;
  const civic = opts.civic || require('./cron-civic-run');
  const officeMap = opts.officeMap || JSON.parse(fs.readFileSync(path.join(__dirname, 'civic-office-map.json'), 'utf8'));
  const mayor = (officeMap.offices || []).find(o => s(o.officeId) === 'MAYOR-01');
  if (!mayor) throw new Error('civicMayorDesk: MAYOR-01 is not in civic-office-map.json');

  const cfgRows = await sheets.getSheetData('World_Config');
  const moldCfg = moldsFromConfigRows(cfgRows);
  if (!moldCfg.sign.on) { log('civicMayorSignOn is not 1 — the Mayor\'s desk is closed. Nothing done.'); return { on: false }; }
  const liveCycle = Number((cfgRows.find(r => r[0] === 'cycleCount') || [])[1]);
  if (liveCycle !== cycle) { log('the sheet is at C' + liveCycle + ', the desk asked for is C' + cycle + ' — closed. Nothing done.'); return { on: true, closed: true }; }
  const fence = opts.fireWindowOpen || require('./civicFloor').fireWindowOpen;
  if (opts.apply && fence(root, cycle)) { log('the C' + (cycle + 1) + ' fire is under way (/run-cycle) — the desk runs next hour.'); return { on: true, fence: true }; }

  const tracker = await sheets.getSheetAsObjects('Initiative_Tracker');
  const waiting = awaitingSignature(tracker, moldCfg.sign);
  let state = readState(root, cycle);
  if (!state || !state.decided || !state.call) state = { cycle, purse: null, decided: {}, refused: {}, spent: 0, call: { tries: 0 } };
  if (!state.waited) state.waited = {};
  // agy 12-17 F4: one she left out this week waits for next week's desk — she is not asked again every hour
  const open = waiting.filter(r => !state.decided[s(r.InitiativeID)] && !state.refused[s(r.InitiativeID)] && !state.waited[s(r.InitiativeID)]);
  if (state.purse !== null && !open.length) { log('purse ' + money(state.purse) + ' set; nothing new waits on her.'); return { on: true, asked: 0, written: 0 }; }

  let balance = null;
  try { balance = treasuryBalance(await sheets.getSheetAsObjects('City_Treasury')); } catch (e) { log('City_Treasury unavailable (' + (e && e.message) + ') — the desk waits for it'); return { on: true, asked: 0 }; }
  if (balance === null) { log('no treasury balance on record — the desk waits for it'); return { on: true, asked: 0 }; }
  if (opts.noCalls) { log('no calls — ' + open.length + ' motion(s) wait on her' + (state.purse === null ? ', purse not set' : '')); return { on: true, asked: 0, waiting: open.length }; }
  if (state.call.tries >= MAX_TRIES) { log(MAX_TRIES + ' calls failed — not asked again this Cycle'); return { on: true, asked: 0 }; }

  state.call.tries++;
  const costOf = id => { const r = tracker.find(x => s(x.InitiativeID) === id); const m = r && moldCfg.molds[s(r.Mold).toLowerCase()]; return m ? motionCost(m, r.ProposingOffice, r.AffectedNeighborhoods) : Infinity; };
  const purseBefore = state.purse !== null ? state.purse : lastPurse(root, cycle);
  const user = deskPrompt({ cycle, balance, purseBefore, items: open, moldCfg, spentThisWeek: state.spent, purseNow: state.purse });
  const system = civic.readPersonaDir ? civic.readPersonaDir(mayor.agentDir) : '';
  let parsed;
  try {
    const res = await (opts.callModel || civic.callOpenRouter)(mayor.model, system, user);
    parsed = parseDesk(res.text, open.map(r => s(r.InitiativeID)), balance, state.purse !== null);
  } catch (e) {
    state.call.lastError = String(e.message || e).slice(0, 200);
    if (opts.apply) saveState(root, cycle, state);
    log('call failed — ' + state.call.lastError);
    return { on: true, asked: 1, answered: 0 };
  }
  parsed.problems.forEach(p => log('her answer: ' + p));
  // agy 12-17 F3: re-read right after her answer, before any of it is kept: a fire that started while she was
  // asked closes the desk, and only the call count is saved (her purse and refusals are asked again next hour)
  const nowCycle = Number(((await sheets.getSheetData('World_Config')).find(r => r[0] === 'cycleCount') || [])[1]);
  const fenced = opts.apply && fence(root, cycle);
  if (nowCycle !== cycle || fenced) {
    log(nowCycle !== cycle ? 'the sheet moved to C' + nowCycle + ' while she was asked — nothing written.' : 'a fire started while she was asked — nothing written; asked again next hour.');
    if (opts.apply) saveState(root, cycle, state);
    return { on: true, closed: true };
  }
  if (state.purse === null) {
    if (parsed.purse === null) {   // no usable purse: nothing she signed can be checked against it — asked again next tick
      if (opts.apply) saveState(root, cycle, state);
      return { on: true, asked: 1, answered: 0 };
    }
    state.purse = parsed.purse;
    log('purse set: ' + money(state.purse));
  }
  const { kept, refused } = applyPurse(parsed.decisions, state.purse, state.spent, costOf);
  refused.forEach(d => { state.refused[d.id] = { why: d.why, need: d.need, left: d.left, at: new Date().toISOString() }; log(d.id + ': SIGN refused — costs ' + money(d.need) + ', ' + money(d.left) + ' left in her purse; it waits'); });

  if (!opts.apply) { log('dry — purse ' + money(state.purse) + '; ' + kept.map(d => d.id + ' ' + d.action).join(', ')); return { on: true, asked: 1, decisions: kept, refused, dry: true }; }

  const fresh = await sheets.getSheetAsObjects('Initiative_Tracker');
  let written = 0;
  for (const d of kept) {
    const i = fresh.findIndex(r => s(r.InitiativeID) === d.id);
    const cur = i >= 0 ? fresh[i] : null;
    if (!cur || s(cur.Status).toLowerCase() !== 'passed' || s(cur.MayoralAction)) { log(d.id + ': no longer waits on her — not written'); continue; }
    const now = new Date().toISOString();
    const fields = d.action === 'SIGN'
      ? { MayoralAction: 'signed', MayoralActionCycle: cycle, LastUpdated: now }
      : { Status: 'vetoed', MayoralAction: 'vetoed', MayoralActionCycle: cycle, VetoReason: d.why, OverrideVoteCycle: cycle + 1, LastUpdated: now };
    await sheets.updateRowFields('Initiative_Tracker', i + 2, fields);
    state.decided[d.id] = { action: d.action, why: d.why, at: now };
    if (d.action === 'SIGN') state.spent += costOf(d.id);
    saveState(root, cycle, state);
    log(d.id + ' ' + (d.action === 'SIGN' ? 'SIGNED' : 'VETOED') + (d.why ? ' — ' + d.why : ''));
    written++;
  }
  // left out of her answer (not signed, vetoed or refused): it waits for next week's desk, or lapses at the window
  const answered = new Set(parsed.decisions.map(d => d.id));
  open.forEach(r => { const id = s(r.InitiativeID); if (!answered.has(id)) state.waited[id] = true; });
  saveState(root, cycle, state);
  return { on: true, asked: 1, answered: 1, written, refused: refused.length };
}

module.exports = { run, awaitingSignature, deskPrompt, parseDesk, applyPurse, pursePosted, lastPurse, statePath, MAX_TRIES };

if (require.main === module) {
  require('../lib/env');
  const argv = process.argv.slice(2);
  const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
  const sid = arg('--sheet-id', null);
  if (sid) process.env.GODWORLD_SHEET_ID = sid;   // after lib/env (DEPLOY.md trap 2b)
  run({ root: arg('--root', undefined), cycle: arg('--cycle', null), apply: argv.includes('--apply'), noCalls: argv.includes('--no-calls'), sheets: require('../lib/sheets') })
    .then(r => { console.log(JSON.stringify(r)); })
    .catch(e => { console.error('civicMayorDesk failed: ' + e.message); process.exit(1); });
}
