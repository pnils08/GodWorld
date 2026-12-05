// engine.95 G-EC101 bench compare — pure: reads local snap JSON + local fire-output text, never a sheet, no ids.
//   node compare.js <snapsDir> <forced0> <forced1> <clean0> <clean1> [forcedFireOut] [cleanFireOut]
//   (read.js compare … calls the same function with this folder's snaps/ and logs/)
// Exit 0 PASS, 1 FAIL, 3 INPUT-DRIFT (the arms' outputs differ AND live's Simulation_Ledger moved between the two syncs;
// the forced-arm block is self-contained and fails as FAIL whatever the drift).
// What it proves: a fire that checkpoints at the commit boundary and resumes (checkpointForce 1) writes the same
// LifeHistory_Log rows as one that runs unbroken (checkpointForce 0) — Name / Neighborhood filled from the map the
// checkpoint carried (48e8b4ff3: payload.lhWho → ctx._lhWho), not left blank as on PROD stage 100.
const fs = require('fs'), path = require('path');

const SAVE_MS_MAX = 6000;   // World_Config checkpointSaveMs on live (DEPLOY_HISTORY engine.95): one save must stay under it
const ALLOWED_FORCED_EE = ['Phase10-Checkpoint', 'Phase11-CheckpointResumed'];
const IGNORED_LH_COLS = ['Timestamp'];   // the in-world stamp; compared anyway and reported, never a FAIL

const cfgOf = wc => { const o = {}; (wc || []).slice(1).forEach(r => { if (r[0] !== undefined && r[0] !== '') o[String(r[0])] = r[1]; }); return o; };
const up = v => String(v == null ? '' : v).trim().toUpperCase();
const blank = v => String(v == null ? '' : v).trim() === '';

function parseFire(file) {
  if (!file || !fs.existsSync(file)) return null;
  const t = fs.readFileSync(file, 'utf8');
  const i = t.search(/^\{/m);
  if (i < 0) return null;
  try { return JSON.parse(t.slice(i)); } catch (e) { return null; }
}
function fireFacts(rec) {
  if (!rec) return { parsed: false };
  const r = rec.resp || {}, cp = r.checkpoint || {}, post = (rec.post && rec.post.checkpoint) || {};
  const ee = (rec.newEE || []).join(' ');
  return {
    parsed: true, verdict: rec.verdict || null, wallS: rec.wallS,
    checkpointed: r.lifecycle === 'checkpointed' || r.state === 'checkpointed' || /checkpointed at the commit boundary/.test(ee),
    forced: cp.forced === true || post.forced === true,
    saveMs: typeof cp.saveMs === 'number' ? cp.saveMs : (typeof post.saveMs === 'number' ? post.saveMs : null),
    gen: cp.gen || post.gen || null, chars: cp.chars || post.chars || null, n: cp.n || post.n || null
  };
}

// the fire's rows: non-empty, every one stamped with the fired Cycle (an empty or off-Cycle slice would pass vacuously)
function lhNewOk(s) {
  const i = (s.lhHeader || []).indexOf('Cycle');
  return s.lhNew.length > 0 && i >= 0 && s.lhNew.every(r => Number(r[i]) === s.cycle);
}
function newEE(pre, post) {
  const seen = new Set(pre.ee.map(r => JSON.stringify(r)));
  return post.ee.slice(1).filter(r => !seen.has(JSON.stringify(r)));
}
function rowDiff(x, y, max) {
  const out = [], n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) {
    const p = JSON.stringify(x[i] === undefined ? null : x[i]), q = JSON.stringify(y[i] === undefined ? null : y[i]);
    if (p !== q) out.push({ i, forced: x[i] === undefined ? null : x[i], clean: y[i] === undefined ? null : y[i] });
  }
  return { n: out.length, first: out.slice(0, max || 10) };
}
// on the ledger = the POST-fire ledger of that arm (this Cycle's births are not in the pre snap)
function ledgerSet(s) { return new Set((s.ledgerPops || Object.keys(s.names || {})).map(up)); }
function blanks(s) {
  const h = s.lhHeader, iP = h.indexOf('POPID'), iN = h.indexOf('Name'), iH = h.indexOf('Neighborhood');
  const on = ledgerSet(s);
  const b = { name: 0, hood: 0, nameOnLedger: 0, hoodOnLedger: 0, offLedgerRows: 0, examples: [] };
  for (const r of s.lhNew) {
    const p = up(r[iP]), isOn = on.has(p);
    if (!isOn) b.offLedgerRows++;
    const bn = blank(r[iN]), bh = blank(r[iH]);
    if (bn) { b.name++; if (isOn) b.nameOnLedger++; }
    if (bh) { b.hood++; if (isOn) b.hoodOnLedger++; }
    if (isOn && (bn || bh) && b.examples.length < 10) b.examples.push(r.slice(1, 7));
  }
  return b;
}
// Relocation life lines: EventText "moved from <A> to <B> — …"; the row's Neighborhood must be <B> (the post-move hood)
function relocations(s) {
  const h = s.lhHeader, iT = h.indexOf('EventTag'), iX = h.indexOf('EventText'), iH = h.indexOf('Neighborhood'), iP = h.indexOf('POPID');
  const out = [];
  s.lhNew.forEach((r, k) => {
    if (!/^Relocation/i.test(String(r[iT] || '').split('|')[0])) return;
    const m = /^moved from (.+?) to (.+?)(?:\s+—|$)/.exec(String(r[iX] || '').trim());
    out.push({ k, pop: up(r[iP]), dest: m ? m[2].trim() : null, hood: String(r[iH] || '').trim() });
  });
  return out;
}

function compare(load, labels, fireOuts) {
  const [f0, f1, k0, k1] = labels;
  const F0 = load(f0), F1 = load(f1), K0 = load(k0), K1 = load(k1);
  const lines = [], forcedFails = [], idFails = [], notes = [];
  const say = s => lines.push(s);

  // ---- 0. the setup the two arms claim
  const cF0 = cfgOf(F0.wc), cK0 = cfgOf(K0.wc);
  if (Number(cF0.checkpointForce) !== 1) forcedFails.push('forced arm pre-fire checkpointForce = ' + JSON.stringify(cF0.checkpointForce) + ' (want 1)');
  if (Number(cK0.checkpointForce) !== 0) idFails.push('clean arm pre-fire checkpointForce = ' + JSON.stringify(cK0.checkpointForce) + ' (want 0)');
  if (!(F1.cycle === F0.cycle + 1 && K1.cycle === K0.cycle + 1 && F0.cycle === K0.cycle))
    idFails.push('cycles ' + JSON.stringify([F0.cycle, F1.cycle, K0.cycle, K1.cycle]) + ' (want N, N+1, N, N+1)');
  if (!lhNewOk(F1)) forcedFails.push('forced arm LifeHistory_Log slice empty or off Cycle ' + F1.cycle + ' (' + F1.lhNew.length + ' rows)');
  if (!lhNewOk(K1)) idFails.push('clean arm LifeHistory_Log slice empty or off Cycle ' + K1.cycle + ' (' + K1.lhNew.length + ' rows)');
  say('SETUP: cycles ' + JSON.stringify([F0.cycle, F1.cycle, K0.cycle, K1.cycle]) + '; checkpointForce pre-fire forced=' + JSON.stringify(cF0.checkpointForce) +
    ' clean=' + JSON.stringify(cK0.checkpointForce) + '; new LifeHistory_Log rows forced ' + F1.lhNew.length + ', clean ' + K1.lhNew.length);

  // ---- 1. FORCED ARM, on its own
  const ff = fireFacts(parseFire(fireOuts && fireOuts.forced)), fk = fireFacts(parseFire(fireOuts && fireOuts.clean));
  const eF = newEE(F0, F1), eK = newEE(K0, K1);
  const eeHdr = F1.ee[0] || [], iCy = eeHdr.indexOf('Cycle'), iPh = eeHdr.indexOf('Phase'), iEr = eeHdr.indexOf('Error');
  const ph = r => String(r[iPh] || ''), tx = r => String(r[iEr] || '');
  const cpRows = eF.filter(r => ph(r) === 'Phase10-Checkpoint' && /checkpointed at the commit boundary/.test(tx(r)));
  const resRows = eF.filter(r => ph(r) === 'Phase11-CheckpointResumed' && /resumed from gen/.test(tx(r)));
  const strayF = eF.filter(r => ALLOWED_FORCED_EE.indexOf(ph(r)) < 0 || Number(r[iCy]) !== F1.cycle);
  const forcedByNote = cpRows.some(r => /, forced/.test(tx(r)));
  say('FORCED ARM (checkpointForce 1 → checkpoint at the commit boundary → resume trigger):');
  say('  fire: ' + (ff.parsed ? 'checkpointed=' + ff.checkpointed + ' forced=' + ff.forced + ' saveMs=' + ff.saveMs + ' gen=' + ff.gen +
    ' chunks=' + ff.n + ' chars=' + ff.chars + ' wall=' + ff.wallS + ' s' : 'fire output not parsed (HTML body? trap 7) — the Engine_Errors note decides'));
  if (!cpRows.length) forcedFails.push('no Phase10-Checkpoint row — the forced arm did not checkpoint');
  if (!forcedByNote && !(ff.parsed && ff.forced)) forcedFails.push('the checkpoint was not the forced branch (no ", forced" in its note, no forced:true in the fire output)');
  if (resRows.length !== 1) forcedFails.push(resRows.length + ' "resumed from gen" rows (want 1)');
  if (resRows.some(r => /PROBLEM:/.test(tx(r)))) forcedFails.push('the resume reported a PROBLEM: ' + resRows.map(tx).join(' | '));
  if (strayF.length) forcedFails.push(strayF.length + ' Engine_Errors row(s) outside ' + ALLOWED_FORCED_EE.join(' / ') + ' at C' + F1.cycle);
  let saveMs = ff.saveMs;
  if (saveMs === null) { const m = cpRows.map(tx).map(t => /save (\d+) s/.exec(t)).find(Boolean); if (m) { saveMs = Number(m[1]) * 1000; notes.push('saveMs read from the checkpoint note (whole seconds): ' + saveMs); } }
  if (saveMs === null) forcedFails.push('saveMs unread');
  else if (!(saveMs < SAVE_MS_MAX)) forcedFails.push('saveMs ' + saveMs + ' not under ' + SAVE_MS_MAX);
  say('  Engine_Errors new: ' + eF.length + ' — ' + eF.map(r => ph(r) + ': ' + tx(r).slice(0, 170)).join(' || '));
  const bF = blanks(F1), bK = blanks(K1);
  if (bF.nameOnLedger || bF.hoodOnLedger) forcedFails.push('forced arm: ' + bF.nameOnLedger + ' blank Name / ' + bF.hoodOnLedger + ' blank Neighborhood on rows whose POPID is on the ledger');
  say('  blank on-ledger rows: forced Name ' + bF.nameOnLedger + ' / Neighborhood ' + bF.hoodOnLedger + '; clean Name ' + bK.nameOnLedger + ' / Neighborhood ' + bK.hoodOnLedger +
    '  (all rows incl. off-ledger POPIDs: forced ' + bF.name + '/' + bF.hood + ' of ' + F1.lhNew.length + ', ' + bF.offLedgerRows + ' off-ledger; clean ' + bK.name + '/' + bK.hood +
    ' of ' + K1.lhNew.length + ', ' + bK.offLedgerRows + ' off-ledger)');
  bF.examples.forEach(x => say('    BLANK forced ' + JSON.stringify(x)));
  const rF = relocations(F1), rK = relocations(K1);
  const rKbyK = {}; rK.forEach(x => { rKbyK[x.k] = x; });
  const rMismatchClean = rF.filter(x => !rKbyK[x.k] || rKbyK[x.k].pop !== x.pop || rKbyK[x.k].hood !== x.hood);
  // FAIL only on what the fix owns: a blank hood, or a hood that differs from the unbroken fire's same row.
  // An unparsed text, or a hood that differs from the text in BOTH arms, is the writer's, not the resume's — a note.
  const rBad = rF.filter(x => !x.hood || rMismatchClean.indexOf(x) >= 0);
  const rUnparsed = rF.filter(x => !x.dest), rTextBoth = rF.filter(x => x.dest && x.hood && x.hood !== x.dest && rMismatchClean.indexOf(x) < 0);
  if (rUnparsed.length) notes.push(rUnparsed.length + ' Relocation row(s) whose text is not "moved from X to Y" — destination not read');
  if (rTextBoth.length) notes.push(rTextBoth.length + ' Relocation row(s) whose hood differs from the text\'s destination in BOTH arms (writer, not resume): ' + rTextBoth.slice(0, 3).map(x => x.pop + ' to ' + x.dest + ' got ' + x.hood).join(', '));
  let relocVerdict;
  if (!rF.length) { relocVerdict = 'UNOBSERVED (no Relocation rows this fire)'; notes.push('no Relocation life line drew in the forced arm — the destination-hood check is unobserved'); }
  else if (rBad.length) { relocVerdict = 'FAIL'; forcedFails.push(rBad.length + ' of ' + rF.length + ' Relocation rows blank or unlike the unbroken fire\'s hood'); }
  else relocVerdict = 'PASS';
  say('  Relocation rows: ' + relocVerdict + ' — forced ' + rF.length + ' (' + rF.filter(x => x.dest && x.hood === x.dest).length + ' carry the destination hood), clean ' + rK.length +
    ' (' + rK.filter(x => x.dest && x.hood === x.dest).length + ' carry it); forced vs clean same POPID+hood ' + (rF.length - rMismatchClean.length) + '/' + rF.length);
  rF.slice(0, 4).forEach(x => say('    #' + x.k + ' ' + x.pop + ' to ' + x.dest + ' → forced "' + x.hood + '" / clean "' + (rKbyK[x.k] ? rKbyK[x.k].hood : '-') + '"'));
  rBad.slice(0, 6).forEach(x => say('    RELOC-BAD #' + x.k + ' ' + x.pop + ' to ' + x.dest + ' got "' + x.hood + '" (clean "' + (rKbyK[x.k] ? rKbyK[x.k].hood : '-') + '")'));
  say('  FORCED: ' + (forcedFails.length ? 'FAIL — ' + forcedFails.join('; ') : 'PASS'));

  // ---- 2. ARM VS ARM
  const lhH = F1.lhHeader || [], ign = IGNORED_LH_COLS.map(c => lhH.indexOf(c)).filter(i => i >= 0);
  const strip = rows => rows.map(r => lhH.map((_, i) => ign.indexOf(i) >= 0 ? null : (r[i] === undefined ? '' : r[i])));
  if (JSON.stringify(F1.lhHeader) !== JSON.stringify(K1.lhHeader)) idFails.push('LifeHistory_Log headers differ');
  const lh = rowDiff(strip(F1.lhNew), strip(K1.lhNew));
  const tsDiff = ign.length ? F1.lhNew.filter((r, i) => K1.lhNew[i] && r[ign[0]] !== K1.lhNew[i][ign[0]]).length : 0;
  if (F1.lhNew.length !== K1.lhNew.length) idFails.push('LifeHistory_Log new rows ' + F1.lhNew.length + ' vs ' + K1.lhNew.length);
  if (lh.n) idFails.push('LifeHistory_Log ' + lh.n + ' rows differ (every column but ' + IGNORED_LH_COLS.join(',') + ')');
  const cs = rowDiff(F1.casino, K1.casino), dr = rowDiff(F1.draw, K1.draw);
  if (cs.n) idFails.push('Casino_Ledger ' + cs.n + ' rows differ');
  if (dr.n) idFails.push('Undocked_Draw ' + dr.n + ' rows differ');
  const wa = cfgOf(F1.wc), wb = cfgOf(K1.wc);
  const onlyF = Object.keys(wa).filter(k => !(k in wb)), onlyK = Object.keys(wb).filter(k => !(k in wa));
  const valDiff = Object.keys(wa).filter(k => k in wb && JSON.stringify(wa[k]) !== JSON.stringify(wb[k]));
  const allowed = ['checkpointForce', 'lastRun'];
  if (onlyF.length || onlyK.length) idFails.push('World_Config keys only in one arm: forced ' + JSON.stringify(onlyF) + ' clean ' + JSON.stringify(onlyK));
  const extra = valDiff.filter(k => allowed.indexOf(k) < 0);
  if (extra.length) idFails.push('World_Config values differ beyond checkpointForce/lastRun: ' + extra.map(k => k + ' ' + JSON.stringify(wa[k]) + ' vs ' + JSON.stringify(wb[k])).join(', '));
  if (!(Number(wa.checkpointForce) === 1 && Number(wb.checkpointForce) === 0)) idFails.push('post-fire checkpointForce forced=' + JSON.stringify(wa.checkpointForce) + ' clean=' + JSON.stringify(wb.checkpointForce) + ' (want 1 / 0)');
  if (eK.length) idFails.push('clean arm wrote ' + eK.length + ' Engine_Errors row(s): ' + eK.map(r => ph(r) + ': ' + tx(r).slice(0, 120)).join(' || '));
  if (fk.parsed && fk.checkpointed) idFails.push('the clean arm checkpointed (forced=' + fk.forced + ') — not an unbroken reference');
  say('ARM VS ARM (forced = checkpoint + resume; clean = unbroken):');
  say('  LifeHistory_Log: ' + F1.lhNew.length + ' vs ' + K1.lhNew.length + ' new rows; ' + lh.n + ' differ on ' + lhH.filter((_, i) => ign.indexOf(i) < 0).join(',') +
    ' (ignored: ' + IGNORED_LH_COLS.join(',') + ' — ' + tsDiff + ' rows differ there)');
  lh.first.forEach(x => say('    #' + x.i + '\n      forced ' + JSON.stringify(x.forced) + '\n      clean  ' + JSON.stringify(x.clean)));
  say('  Casino_Ledger: ' + (F1.casino.length - 1) + ' vs ' + (K1.casino.length - 1) + ' rows, ' + cs.n + ' differ; Undocked_Draw: ' + (F1.draw.length - 1) + ' vs ' + (K1.draw.length - 1) + ' rows, ' + dr.n + ' differ');
  cs.first.slice(0, 5).forEach(x => say('    CASINO #' + x.i + ' forced ' + JSON.stringify(x.forced) + ' | clean ' + JSON.stringify(x.clean)));
  dr.first.slice(0, 5).forEach(x => say('    DRAW #' + x.i + ' forced ' + JSON.stringify(x.forced) + ' | clean ' + JSON.stringify(x.clean)));
  say('  World_Config value diffs: ' + (valDiff.map(k => k + ' ' + JSON.stringify(wa[k]) + ' vs ' + JSON.stringify(wb[k])).join(', ') || 'none') + ' (allowed: checkpointForce, lastRun = the fire\'s wall clock)');
  say('  Engine_Errors new: forced ' + eF.length + ' (' + eF.map(ph).join(', ') + '), clean ' + eK.length);
  say('  clean fire: ' + (fk.parsed ? 'checkpointed=' + fk.checkpointed + ' verdict=' + fk.verdict + ' wall=' + fk.wallS + ' s' : 'fire output not parsed'));

  // ---- 3. input drift between the two syncs (a note; the verdict rides on the outputs)
  const drift = [];
  for (const t of Object.keys(F0.hash)) {
    if (t === 'World_Config') continue;   // differs by design (checkpointForce 1 vs 0 at snap time)
    if (F0.hash[t] !== K0.hash[t]) drift.push(t + ' ' + F0.hash[t] + ' vs ' + K0.hash[t]);
  }
  const ledgerDrift = drift.some(d => /^Simulation_Ledger /.test(d));
  say('INPUT DRIFT between the forced and clean syncs: ' + (drift.length ? drift.join('; ') : 'none') + (ledgerDrift ? ' — Simulation_Ledger moved' : ''));
  notes.forEach(n => say('NOTE ' + n));

  let verdict, exit;
  if (forcedFails.length) { verdict = 'FAIL'; exit = 1; }
  else if (idFails.length && ledgerDrift) { verdict = 'INPUT-DRIFT'; exit = 3; }
  else if (idFails.length) { verdict = 'FAIL'; exit = 1; }
  else { verdict = 'PASS' + (drift.length ? ' (live inputs drifted between the syncs; outputs equal anyway)' : ''); exit = 0; }
  const allFails = forcedFails.concat(idFails);
  say('GEC101: ' + verdict + ' — LifeHistory_Log ' + F1.lhNew.length + '/' + K1.lhNew.length + ' rows, ' + lh.n + ' differing; blank on-ledger Name/Neighborhood forced ' +
    bF.nameOnLedger + '/' + bF.hoodOnLedger + ', clean ' + bK.nameOnLedger + '/' + bK.hoodOnLedger + '; Relocation ' + relocVerdict + ' (' + (rF.length - rBad.length) + '/' + rF.length +
    '); Casino ' + cs.n + ' / Draw ' + dr.n + ' differing; Engine_Errors forced ' + eF.length + ' (' + eF.map(ph).join(', ') + '), clean ' + eK.length +
    '; saveMs ' + saveMs + ' (< ' + SAVE_MS_MAX + ')' + (allFails.length ? ' — ' + allFails.join('; ') : ''));
  return { verdict, exit, lines };
}

module.exports = { compare, parseFire, fireFacts, blanks, relocations };

if (require.main === module) {
  const [dir, f0, f1, k0, k1, fo, ko] = process.argv.slice(2);
  if (!k1) { console.error('usage: node compare.js <snapsDir> <forced0> <forced1> <clean0> <clean1> [forcedFireOut] [cleanFireOut]'); process.exit(2); }
  const load = l => JSON.parse(fs.readFileSync(path.join(dir, 'snap-' + l + '.json'), 'utf8'));
  const r = compare(load, [f0, f1, k0, k1], { forced: fo, clean: ko });
  console.log(r.lines.join('\n'));
  process.exit(r.exit);
}
