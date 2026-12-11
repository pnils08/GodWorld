// engine.369 Cut 2 bench readback for ONE fire, from local snapshots only (no sheet access).
//   node check.js <cycle>          reads snaps/pre<cycle> (or post<cycle-1>) and snaps/post<cycle>, snaps/pre120 (baseline),
//                                  ../benchfire-raw/e369c2-c<cycle>-c<cycle>.json, commutePredict-c<cycle>.json
const fs = require('fs');
const D = '/root/GodWorld/output/engine-sheet/2026-12-08-e369-cut2-bench/';
const CYC = Number(process.argv[2]);
const rd = (lab, t) => { const f = D + 'snaps/' + lab + '/' + t + '.json'; return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : null; };
const obj = rows => { if (!rows) return []; const h = rows[0]; return rows.slice(1).map((r, i) => { const o = { _row: i + 2 }; h.forEach((k, j) => { o[k] = r[j] === undefined ? '' : r[j]; }); return o; }); };
const low = v => String(v == null ? '' : v).trim().toLowerCase();
const nm = r => (String(r.First || '') + ' ' + String(r.Last || '')).trim();
const say = s => console.log(s);
const PRE = fs.existsSync(D + 'snaps/pre' + CYC) ? 'pre' + CYC : 'post' + (CYC - 1), POST = 'post' + CYC;
const byId = rows => { const m = {}; rows.forEach(r => { m[r.POPID] = r; }); return m; };
const slPre = obj(rd(PRE, 'Simulation_Ledger')), slPost = obj(rd(POST, 'Simulation_Ledger')), slBase = obj(rd('pre120', 'Simulation_Ledger'));
const pre = byId(slPre), post = byId(slPost), base = byId(slBase);
say(`##### C${CYC}: ${PRE} -> ${POST}`);

// fire
const rawF = D + '../benchfire-raw/e369c2b-c' + CYC + '-c' + CYC + '.json';
const raw = fs.existsSync(rawF) ? JSON.parse(fs.readFileSync(rawF)) : null;
if (raw) say(`fire: ok ${raw.ok} state ${raw.state} ranMs ${raw.ranMs} lifecycle ${raw.lifecycle || 'run'} checkpoint ${raw.checkpoint ? JSON.stringify({ forced: raw.checkpoint.forced, saveMs: raw.checkpoint.saveMs, gen: raw.checkpoint.gen }) : 'none'} persistErrors ${raw.persist ? JSON.stringify(raw.persist.errors) : 'n/a'} citizenArchive ${JSON.stringify(raw.citizenArchive || null)}`);
if (raw && raw.timing && raw.timing.timings) { const bad = raw.timing.timings.filter(p => !p.ok); say(`   phases timed ${raw.timing.timings.length}, not ok: ${JSON.stringify(bad)}; Phase11 entries ${JSON.stringify(raw.timing.timings.filter(p => /^Phase11/.test(p.phase)))}`); }

// Engine_Errors
const ee0 = rd(PRE, 'Engine_Errors'), ee1 = rd(POST, 'Engine_Errors');
const eeSet = new Set((ee0 || []).slice(1).map(r => JSON.stringify(r)));
const eeNew = (ee1 || []).slice(1).filter(r => !eeSet.has(JSON.stringify(r)));
say(`Engine_Errors ${(ee0 || []).length - 1} -> ${(ee1 || []).length - 1}; new ${eeNew.length}`);
eeNew.forEach(r => say('   NEW EE: ' + JSON.stringify(r.slice(0, 4))));
say(`   new Engine_Errors rows mentioning engine.369: ${eeNew.filter(r => /engine\.369/.test(JSON.stringify(r))).length}`);

// World_Config dials
const wc = {}; (rd(POST, 'World_Config') || []).forEach(r => { wc[r[0]] = r; });
say(`World_Config cycleCount ${wc.cycleCount && wc.cycleCount[1]}; pensionShare ${JSON.stringify(wc.pensionShare || 'absent')}; pensionShareMediaCivic ${JSON.stringify(wc.pensionShareMediaCivic || 'absent')}`);

// Engine_Run_Log record + commute line vs prediction
const erl = rd(POST, 'Engine_Run_Log') || [];
const recs = {};
erl.slice(1).filter(r => String(r[0]) === '~' + CYC).forEach(r => { const k = r[1] + '|' + r[2] + '|' + r[3]; (recs[k] = recs[k] || []).push([Number(String(r[4]).slice(1)), String(r[6]).replace(/^~/, '')]); });
let commute = [];
for (const k of Object.keys(recs)) {
  const s = recs[k].sort((a, b) => a[0] - b[0]).map(x => x[1]).join('');
  let rec; try { rec = JSON.parse(s); } catch (e) { say('Engine_Run_Log ' + k + ' PARSE FAIL'); continue; }
  say(`Engine_Run_Log ${k}: state ${rec.state} lifecycle ${rec.lifecycle} wallMs ${rec.wallMs} engineErrors ${rec.engineErrors} logLines ${(rec.log || []).length}`);
  (rec.log || []).filter(l => /buildCommuteFlows_/.test(l)).forEach(l => commute.push(l));
  (rec.log || []).filter(l => /engine\.369|archive|Archive/.test(l)).slice(0, 12).forEach(l => say('   LOG ' + l.slice(0, 300)));
}
const predF = D + 'commutePredict-c' + CYC + '.json';
const pred = fs.existsSync(predF) ? JSON.parse(fs.readFileSync(predF)) : null;
commute.forEach(l => say('COMMUTE (fire)      ' + l));
if (pred) { say('COMMUTE (candidate) ' + pred.candidate.line); say('COMMUTE (stage105)  ' + pred.stage105.line);
  const tail = l => String(l || '').replace(/^.*buildCommuteFlows_/, 'buildCommuteFlows_');
  say(`   fire line == candidate prediction: ${commute.length ? commute.every(l => tail(l) === tail(pred.candidate.line)) : 'no fire line'}; rule-home rows ${JSON.stringify(pred.ruleHome)}`); }

// Citizen_Archive
const ca0 = rd(PRE, 'Citizen_Archive') || [], ca1 = rd(POST, 'Citizen_Archive') || [];
say(`Citizen_Archive rows ${ca0.length - 1} -> ${ca1.length - 1}; header cols ${ca1[0] ? ca1[0].length : 0}, FormerEmployerBizId at ${ca1[0] ? ca1[0].indexOf('FormerEmployerBizId') : -1}, before ArchiveReason: ${ca1[0] ? ca1[0][ca1[0].indexOf('ArchiveReason') - 1] : ''}`);
if (ca1.length > ca0.length) ca1.slice(ca0.length).forEach(r => say('   ARCHIVED ' + JSON.stringify([r[0], r[1], r[3], r[11]].concat(r.slice(-7)))));

// life lines this cycle
const lh = obj(rd(POST, 'LifeHistory_Log')).filter(r => Number(r.Cycle) === CYC);
const hooks = obj(rd(POST, 'Story_Hook_Deck')).filter(r => Number(r.Cycle) === CYC);
const cs = hooks.filter(r => r.HookType === 'CAREER_STAGNATION');
say(`LifeHistory_Log C${CYC} lines ${lh.length}; Story_Hook_Deck C${CYC} ${hooks.length}, CAREER_STAGNATION ${cs.length}: ${JSON.stringify(cs.map(r => r.HookText))}`);

// retirements this fire
const COLS = ['Status', 'Income', 'EmployerBizId', 'FormerEmployerBizId', 'RoleType', 'CareerStage', 'Tier', 'ClockMode', 'EconomicProfileKey', 'CareerMobility', 'HouseholdId', 'StatusStartCycle'];
const retLines = lh.filter(r => String(r.EventTag).split('|')[0] === 'Retirement' || /\[Retirement\]/.test(r.EventText));
const flipped = slPost.filter(r => pre[r.POPID] && low(pre[r.POPID].Status) !== 'retired' && low(r.Status) === 'retired');
const ids = [...new Set(retLines.map(r => r.POPID).concat(flipped.map(r => r.POPID)))];
say(`\nRETIREMENTS C${CYC}: [Retirement] lines ${retLines.length} (${retLines.map(r => r.POPID).join(',')}); Status -> Retired ${flipped.length} (${flipped.map(r => r.POPID).join(',')})`);
const hh0 = obj(rd(PRE, 'Household_Ledger')), hh1 = obj(rd(POST, 'Household_Ledger'));
const share = r => { const m = low(r.ClockMode); return (m === 'media' || m === 'civic') ? Number((wc.pensionShareMediaCivic || [])[1]) : Number((wc.pensionShare || [])[1]); };
ids.forEach(id => {
  const a = pre[id], b = post[id];
  if (!a || !b) { say(`   ${id}: row missing pre/post`); return; }
  say(`   ${id} ${nm(b)}`);
  COLS.forEach(c => say(`     ${c}: ${JSON.stringify(a[c])} -> ${JSON.stringify(b[c])}`));
  const t = Number(a.Tier), sports = low(a.ClockMode) === 'game' || String(a.EconomicProfileKey).trim() === 'SPORTS_OVERRIDE';
  if (t === 1 || t === 2 || sports) say(`     pension: not applied by rule (Tier ${t}, clock ${a.ClockMode}, key ${a.EconomicProfileKey}); Income ${a.Income} -> ${b.Income}`);
  else { const want = Number(a.Income) > 0 ? Math.round(Number(a.Income) * share(a)) : 0;
    say(`     pension: round(${a.Income} x ${share(a)}) = ${want}; post Income ${b.Income} -> ${Number(b.Income) === want ? 'MATCH' : 'DIFFERS (a same-fire Income move, e.g. Career pass or owner draw, would show here)'}`); }
  const lines = lh.filter(r => r.POPID === id).map(r => String(r.EventTag).split('|')[0] + ' :: ' + String(r.EventText).slice(0, 140));
  say(`     C${CYC} life lines (${lines.length}): ${JSON.stringify(lines)}`);
  const hid = b.HouseholdId || a.HouseholdId;
  if (hid) {
    const h0 = hh0.find(r => r.HouseholdId === hid), h1 = hh1.find(r => r.HouseholdId === hid);
    say(`     household ${hid}: ${h0 ? JSON.stringify(h0) : 'absent pre'}`);
    say(`       -> ${h1 ? JSON.stringify(Object.fromEntries(Object.keys(h1).filter(k => !h0 || String(h0[k]) !== String(h1[k])).map(k => [k, h1[k]]))) : 'absent post'} (changed cells only)`);
    const mem = slPost.filter(r => r.HouseholdId === hid).map(r => r.POPID);
    const hl = lh.filter(r => mem.includes(r.POPID) && /rent|displac|fund|grant|evict|afford|move/i.test(r.EventText + ' ' + r.EventTag));
    say(`     household members ${JSON.stringify(mem)}; rent/displacement/fund lines: ${JSON.stringify(hl.map(r => r.POPID + ' ' + String(r.EventText).slice(0, 120)))}`);
  } else say('     no HouseholdId');
});

// citizens who retired in an EARLIER fire of this run: the next-fire checks
const earlier = slPre.filter(r => base[r.POPID] && low(base[r.POPID].Status) !== 'retired' && low(r.Status) === 'retired');
if (earlier.length) say(`\nFOLLOW-UP for citizens retired in an earlier fire of this run (${earlier.map(r => r.POPID).join(',')}):`);
earlier.forEach(a => {
  const b = post[a.POPID];
  const chk = ['Income', 'CareerStage', 'EmployerBizId', 'CareerMobility', 'FormerEmployerBizId', 'RoleType', 'Status'].map(c => `${c} ${JSON.stringify(a[c])}->${JSON.stringify(b[c])}${String(a[c]) === String(b[c]) ? '' : ' CHANGED'}`).join('; ');
  const hk = cs.filter(r => String(r.HookText).startsWith(nm(a) + ' ')).length;
  const cw = lh.filter(r => r.POPID === a.POPID && /overheard coworkers/i.test(r.EventText)).length;
  say(`   ${a.POPID} ${nm(a)}: ${chk}; CAREER_STAGNATION naming them ${hk}; coworkers lines ${cw}; C${CYC} lines ${JSON.stringify(lh.filter(r => r.POPID === a.POPID).map(r => String(r.EventText).slice(0, 90)))}`);
  const hid = b.HouseholdId;
  if (hid) { const h0 = hh0.find(r => r.HouseholdId === hid), h1 = hh1.find(r => r.HouseholdId === hid);
    say(`     household ${hid} changed cells: ${h1 ? JSON.stringify(Object.fromEntries(Object.keys(h1).filter(k => !h0 || String(h0[k]) !== String(h1[k])).map(k => [k, [h0 ? h0[k] : '', h1[k]]]))) : 'absent'}`); }
});

// the baseline Retired rows (Retired in pre120)
const W = ['Income', 'EmployerBizId', 'RoleType', 'CareerStage', 'FormerEmployerBizId'];
const baseRet = slBase.filter(r => low(r.Status) === 'retired');
const moved = [];
baseRet.forEach(r => { const a = pre[r.POPID], b = post[r.POPID]; if (!b) { moved.push(r.POPID + ' ROW GONE'); return; }
  W.forEach(c => { if (String(a ? a[c] : '') !== String(b[c])) moved.push(`${r.POPID} ${c} ${JSON.stringify(a ? a[c] : '')} -> ${JSON.stringify(b[c])}`); });
  if (low(b.Status) !== 'retired') moved.push(`${r.POPID} Status ${JSON.stringify(a.Status)} -> ${JSON.stringify(b.Status)}`); });
const t34zero = baseRet.filter(r => [3, 4].includes(Number(r.Tier)) && Number(r.Income) === 0);
say(`\nBASELINE RETIRED (${baseRet.length}, Retired before C120): changes this fire ${moved.length}`);
moved.forEach(m => say('   CHANGED ' + m));
say(`   Tier 3-4 at Income 0 in pre120: ${t34zero.length}; still 0 now: ${t34zero.filter(r => post[r.POPID] && Number(post[r.POPID].Income) === 0).length}; Tier 1-2 Income kept: ${baseRet.filter(r => [1, 2].includes(Number(r.Tier))).every(r => post[r.POPID] && String(post[r.POPID].Income) === String(r.Income))}`);
// cumulative vs pre120
const cum = []; baseRet.forEach(r => { const b = post[r.POPID]; if (b) W.forEach(c => { if (String(r[c]) !== String(b[c])) cum.push(`${r.POPID} ${c}`); }); });
say(`   cumulative changes since pre120: ${cum.length} ${JSON.stringify(cum)}`);
const cw = lh.filter(r => base[r.POPID] && low(base[r.POPID].Status) === 'retired' && /overheard coworkers/i.test(r.EventText)).length;
say(`   coworkers lines on baseline Retired this fire: ${cw}; on anyone: ${lh.filter(r => /overheard coworkers/i.test(r.EventText)).length}`);
const stagRet = cs.filter(r => baseRet.some(x => String(r.HookText).startsWith(nm(x) + ' '))).length;
say(`   CAREER_STAGNATION naming baseline Retired: ${stagRet}`);
// (b) a work / coworker / workplace-accident line on a baseline Retired row: LifeHistory_Log lines this Cycle, and the
// text the ledger LifeHistory cell gained this fire
const WORK = /\b(work|works|worked|working|workday|coworkers?|co-workers?|colleagues?|office|shift|job|workplace|on the job|boss|manager|clocked|payroll|accident at)\b/i;
const wl = lh.filter(r => base[r.POPID] && low(base[r.POPID].Status) === 'retired' && WORK.test(r.EventText));
say(`   baseline Retired LifeHistory_Log C${CYC} lines naming work/coworkers/workplace: ${wl.length}`);
wl.forEach(r => say('     LH ' + JSON.stringify([r.POPID, String(r.EventTag).split('|')[0], r.EventText])));
const STAMP = 'Y' + (Math.floor((CYC - 1) / 52) + 1) + 'C' + (((CYC - 1) % 52) + 1) + ' ';
const cellAdds = [];
baseRet.forEach(r => { const a = pre[r.POPID], b = post[r.POPID]; if (!a || !b) return; const x = String(a.LifeHistory || ''), y = String(b.LifeHistory || '');
  if (y !== x) { const add = y.startsWith(x) ? y.slice(x.length) : y; add.split(/\n/).filter(l => l.trim() && l.trim().startsWith(STAMP)).forEach(l => cellAdds.push([r.POPID, l.trim()])); } });
const cw2 = cellAdds.filter(x => WORK.test(x[1]));
say(`   baseline Retired LifeHistory cells: ${cellAdds.length} lines stamped ${STAMP.trim()} added this fire, naming work/coworkers/workplace: ${cw2.length}`);
cw2.forEach(x => say('     CELL ' + JSON.stringify(x)));
const statusMoves = slPost.filter(r => pre[r.POPID] && String(pre[r.POPID].Status) !== String(r.Status)).map(r => r.POPID + ':' + pre[r.POPID].Status + '->' + r.Status);
say(`Status changes this fire: ${statusMoves.length} ${JSON.stringify(statusMoves)}; ledger rows ${slPre.length} -> ${slPost.length}`);
