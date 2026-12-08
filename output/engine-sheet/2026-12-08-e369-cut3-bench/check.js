// engine.369 Cut 3 bench readback for ONE fire, from local snapshots only (no sheet access).
//   node check.js <cycle>   reads snaps/pre<cycle> (else post<cycle-1>), snaps/post<cycle>, snaps/pre120 (baseline),
//                           ../benchfire-raw/e369c3-c<cycle>-c<cycle>.json
const fs = require('fs');
const D = '/root/GodWorld/output/engine-sheet/2026-12-08-e369-cut3-bench/';
const CYC = Number(process.argv[2]);
const SIMYEAR = 2040 + (Math.ceil(CYC / 52) - 1); // simYearFromCycle_ (advanceSimulationCalendar.js:331)
const rd = (lab, t) => { const f = D + 'snaps/' + lab + '/' + t + '.json'; return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : null; };
const obj = rows => { if (!rows) return []; const h = rows[0]; return rows.slice(1).map((r, i) => { const o = { _row: i + 2 }; h.forEach((k, j) => { o[k] = r[j] === undefined ? '' : r[j]; }); return o; }); };
const low = v => String(v == null ? '' : v).trim().toLowerCase();
const nm = r => (String(r.First || '') + ' ' + String(r.Last || '')).trim();
const say = s => console.log(s);
const PRE = fs.existsSync(D + 'snaps/pre' + CYC) ? 'pre' + CYC : 'post' + (CYC - 1), POST = 'post' + CYC;
const byId = rows => { const m = {}; rows.forEach(r => { m[r.POPID] = r; }); return m; };
const slPre = obj(rd(PRE, 'Simulation_Ledger')), slPost = obj(rd(POST, 'Simulation_Ledger')), slBase = obj(rd('pre120', 'Simulation_Ledger'));
const pre = byId(slPre), post = byId(slPost), base = byId(slBase);
const age = r => r && Number(r.BirthYear) > 0 ? SIMYEAR - Number(r.BirthYear) : null;
const isRet = r => r && low(r.Status) === 'retired';
say(`##### C${CYC}: ${PRE} -> ${POST} (simYear ${SIMYEAR})`);

// fire + wall time
const rawF = D + '../benchfire-raw/e369c3-c' + CYC + '-c' + CYC + '.json';
const raw = fs.existsSync(rawF) ? JSON.parse(fs.readFileSync(rawF)) : null;
if (raw) say(`fire: ok ${raw.ok} state ${raw.state} ranMs ${raw.ranMs} lifecycle ${raw.lifecycle || 'run'} checkpoint ${raw.checkpoint ? JSON.stringify({ forced: raw.checkpoint.forced, saveMs: raw.checkpoint.saveMs, gen: raw.checkpoint.gen }) : 'none'} persistErrors ${raw.persist ? JSON.stringify(raw.persist.errors) : 'n/a'} timing.totalMs ${raw.timing && raw.timing.totalMs}`);
if (raw && raw.timing && raw.timing.timings) { const bad = raw.timing.timings.filter(p => !p.ok); say(`   phases ${raw.timing.timings.length}, not ok ${JSON.stringify(bad)}; Phase4-ChaosCars ${JSON.stringify(raw.timing.timings.find(p => p.phase === 'Phase4-ChaosCars'))} Phase5-Bonds ${JSON.stringify(raw.timing.timings.find(p => p.phase === 'Phase5-Bonds'))} Phase5-Generational ${JSON.stringify(raw.timing.timings.find(p => p.phase === 'Phase5-Generational'))}`); }

// a. Engine_Errors
const ee0 = rd(PRE, 'Engine_Errors'), ee1 = rd(POST, 'Engine_Errors');
const eeSet = new Set((ee0 || []).slice(1).map(r => JSON.stringify(r)));
const eeNew = (ee1 || []).slice(1).filter(r => !eeSet.has(JSON.stringify(r)));
const flag = /engine\.369|bondEngine|processGCCourtship_|chaos|generational/i;
say(`a. Engine_Errors ${(ee0 || []).length - 1} -> ${(ee1 || []).length - 1}; new ${eeNew.length}; naming engine.369/bondEngine/processGCCourtship_/chaos/generational: ${eeNew.filter(r => flag.test(JSON.stringify(r))).length}`);
eeNew.forEach(r => say('   NEW EE: ' + JSON.stringify(r.slice(0, 4)).slice(0, 400)));
const wc = {}; (rd(POST, 'World_Config') || []).forEach(r => { wc[r[0]] = r[1]; });
say(`   World_Config cycleCount ${wc.cycleCount}; pensionShare ${wc.pensionShare}; pensionShareMediaCivic ${wc.pensionShareMediaCivic}`);

// b. Relationship_Bonds
const b0 = obj(rd(PRE, 'Relationship_Bonds')), b1 = obj(rd(POST, 'Relationship_Bonds'));
const bPre = {}; b0.forEach(r => { bPre[r.BondId] = r; });
const retSide = (r, L) => isRet(L[r.CitizenA]) || isRet(L[r.CitizenB]);
const actRet0 = b0.filter(r => low(r.Status) === 'active' && retSide(r, pre)).length;
const actRet1 = b1.filter(r => low(r.Status) === 'active' && retSide(r, post)).length;
say(`b. Relationship_Bonds rows ${b0.length} -> ${b1.length}; ACTIVE with a Retired side: ${actRet0} -> ${actRet1}`);
const newB = b1.filter(r => !bPre[r.BondId]);
const newRetB = newB.filter(r => retSide(r, post) || retSide(r, pre));
say(`   new bonds this fire ${newB.length}; involving a Retired POPID ${newRetB.length}`);
newRetB.forEach(r => say(`   NEW RETIREE BOND ${r.BondId} ${r.BondType} ${r.Status} ${r.CitizenA}(${post[r.CitizenA] ? post[r.CitizenA].Status : '?'}, age ${age(post[r.CitizenA])}) x ${r.CitizenB}(${post[r.CitizenB] ? post[r.CitizenB].Status : '?'}, age ${age(post[r.CitizenB])}) origin ${r.Origin} notes ${JSON.stringify(r.Notes)}`));
const chg = b1.filter(r => bPre[r.BondId] && (retSide(r, pre) || retSide(r, post)) && (String(bPre[r.BondId].BondType) !== String(r.BondType) || String(bPre[r.BondId].Status) !== String(r.Status)));
say(`   existing retiree bonds that changed type/status: ${chg.length}`);
chg.forEach(r => say(`   CHANGED ${r.BondId} ${r.CitizenA} x ${r.CitizenB}: ${bPre[r.BondId].BondType}/${bPre[r.BondId].Status} -> ${r.BondType}/${r.Status} notes ${JSON.stringify(r.Notes)}`));
const intensity = b1.filter(r => bPre[r.BondId] && (retSide(r, pre)) && String(bPre[r.BondId].Intensity) !== String(r.Intensity)).length;
say(`   existing retiree bonds whose Intensity moved: ${intensity}`);

// c. Weddings
const lh = obj(rd(POST, 'LifeHistory_Log')).filter(r => Number(r.Cycle) === CYC);
const wedLines = lh.filter(r => /^(Wedding|Marriage|Married)/i.test(String(r.EventTag)) || /\bmarried\b/i.test(r.EventText));
const newRows = slPost.filter(r => !pre[r.POPID]);
const married = slPost.filter(r => pre[r.POPID] && (String(pre[r.POPID].SpouseId) !== String(r.SpouseId) || low(pre[r.POPID].MaritalStatus) !== low(r.MaritalStatus)) && low(r.MaritalStatus) === 'married');
say(`c. wedding lines ${wedLines.length}; on-ledger rows newly married ${married.length}; new ledger rows (mints) ${newRows.length}`);
wedLines.forEach(r => say(`   LINE ${r.POPID} ${String(r.EventTag).split('|')[0]} :: ${r.EventText}`));
const W = ['Status', 'RoleType', 'CareerStage', 'Income', 'EmployerBizId', 'FormerEmployerBizId', 'MaritalStatus', 'SpouseId', 'HouseholdId', 'StatusStartCycle', 'Tier', 'ClockMode', 'BirthYear'];
married.forEach(r => { const a = pre[r.POPID]; const spId = String(r.SpouseId).trim().split(/\s+/)[0]; const sp = post[spId];
  say(`   MARRIED ${r.POPID} ${nm(r)} age ${age(r)} (${a.Status}) spouse ${spId} ${sp ? nm(sp) + ' age ' + age(sp) + (pre[spId] ? ' on-ledger' : ' MINTED this fire') : '(not on ledger)'}`);
  const moved = ['Status', 'RoleType', 'CareerStage', 'Income', 'EmployerBizId'].filter(c => String(a[c]) !== String(r[c]));
  say(`     on-ledger watched cells changed: ${moved.length ? moved.map(c => c + ' ' + JSON.stringify(a[c]) + '->' + JSON.stringify(r[c])).join('; ') : 'none'}`); });
newRows.forEach(r => { say(`   NEW ROW ${r.POPID} ${nm(r)} age ${age(r)}: ` + W.map(c => c + '=' + JSON.stringify(r[c])).join(' '));
  const isSpouse = slPost.some(x => String(x.SpouseId).trim().split(/\s+/)[0] === String(r.POPID)); say(`     is someone's spouse: ${isSpouse}; EconomicProfileKey ${JSON.stringify(r.EconomicProfileKey)} Neighborhood ${JSON.stringify(r.Neighborhood)}`); });
const gc0 = rd(PRE, 'Generic_Citizens') || [], gc1 = rd(POST, 'Generic_Citizens') || [];
const gch = (gc1[0] || []); const gSt = gch.indexOf('Status');
const gcMoved = gc1.slice(1).filter((r, i) => gc0[i + 1] && String(gc0[i + 1][gSt]) !== String(r[gSt])).map(r => r[0] + ' ' + r[1] + ' age ' + r[gch.indexOf('Age')] + ' occ ' + r[gch.indexOf('Occupation')] + ': ' + r[gSt]);
say(`   Generic_Citizens rows ${gc0.length - 1} -> ${gc1.length - 1}; Status moved: ${JSON.stringify(gcMoved)}`);

// d. Hospital
const h0 = obj(rd(PRE, 'Hospital_Ledger')), h1 = obj(rd(POST, 'Hospital_Ledger'));
const hPre = {}; h0.forEach(r => { hPre[r.AdmissionId] = r; });
const newH = h1.filter(r => !hPre[r.AdmissionId]);
say(`d. Hospital_Ledger rows ${h0.length} -> ${h1.length}; new intakes ${newH.length}`);
newH.forEach(r => { const a = pre[r.POPID], b = post[r.POPID];
  say(`   INTAKE ${r.AdmissionId} ${r.POPID} ${r.Name} cause ${JSON.stringify(r.Cause)} PriorStatus ${JSON.stringify(r.PriorStatus)} StatusNow ${r.StatusNow} type ${r.IntakeType} src ${r.SourceSystem}; ledger Status ${a ? a.Status : '?'} -> ${b ? b.Status : '?'}; Income ${a ? a.Income : '?'} -> ${b ? b.Income : '?'}; CareerStage ${b ? b.CareerStage : '?'}; RoleType ${b ? JSON.stringify(b.RoleType) : '?'}${a && isRet(a) ? '  <-- RETIREE' : ''}`); });
const disch = h1.filter(r => hPre[r.AdmissionId] && String(hPre[r.AdmissionId].StatusNow) !== String(r.StatusNow));
disch.forEach(r => { const b = post[r.POPID]; say(`   MOVED ${r.AdmissionId} ${r.POPID} ${hPre[r.AdmissionId].StatusNow} -> ${r.StatusNow} outcome ${r.Outcome} PriorStatus ${JSON.stringify(r.PriorStatus)}; ledger Status now ${b ? b.Status : '?'}${low(r.PriorStatus) === 'retired' ? (b && isRet(b) ? '  RETIREE BACK TO RETIRED' : '  <-- RETIREE NOT BACK TO RETIRED') : ''}`); });

// e. Retired rows: baseline Retired + anyone Retired at pre or post of this fire
const E = ['Status', 'RoleType', 'CareerStage', 'Income', 'EmployerBizId', 'FormerEmployerBizId', 'MaritalStatus', 'StatusStartCycle', 'SpouseId', 'HouseholdId'];
const watch = [...new Set(slBase.filter(isRet).map(r => r.POPID).concat(slPre.filter(isRet).map(r => r.POPID)).concat(slPost.filter(isRet).map(r => r.POPID)))];
const ech = [];
watch.forEach(id => { const a = pre[id], b = post[id]; if (!a || !b) { ech.push(id + (a ? ' ROW GONE' : ' NEW ROW')); return; }
  E.forEach(c => { if (String(a[c]) !== String(b[c])) ech.push(`${id} ${nm(b)} ${c} ${JSON.stringify(a[c])} -> ${JSON.stringify(b[c])}`); }); });
say(`e. Retired rows watched ${watch.length} (baseline ${slBase.filter(isRet).length}); Retired pre ${slPre.filter(isRet).length} post ${slPost.filter(isRet).length}; watched-cell changes ${ech.length}`);
ech.forEach(x => say('   ' + x));
const lines = id => lh.filter(r => r.POPID === id).map(r => String(r.EventTag).split('|')[0] + ' :: ' + String(r.EventText).slice(0, 120));
[...new Set(ech.map(x => x.split(' ')[0]))].forEach(id => say(`     ${id} C${CYC} lines: ${JSON.stringify(lines(id))}`));
const statusMoves = slPost.filter(r => pre[r.POPID] && String(pre[r.POPID].Status) !== String(r.Status)).map(r => r.POPID + ':' + pre[r.POPID].Status + '->' + r.Status);
say(`   Status changes ledger-wide: ${statusMoves.length} ${JSON.stringify(statusMoves)}; ledger rows ${slPre.length} -> ${slPost.length}`);

// f. workplace / coworker / shift / commute lines on a Retired citizen
const F = /workplace|work accident|on the job|coworker|co-worker|colleague|\bshift\b|commut/i;
const fl = lh.filter(r => (isRet(pre[r.POPID]) || isRet(post[r.POPID])) && F.test(r.EventText));
say(`f. C${CYC} lines on a Retired citizen naming a workplace accident / coworkers / a shift / a commute: ${fl.length}`);
fl.forEach(r => say(`   ${r.POPID} ${String(r.EventTag).split('|')[0]} :: ${r.EventText}`));
const anyF = lh.filter(r => F.test(r.EventText)).length;
say(`   (same lines on anyone: ${anyF})`);
