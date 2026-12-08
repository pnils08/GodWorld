'use strict';
// pipeline.131 Cut 2 offline proof. BEFORE = main's code, AFTER = the worktree's, same data root (live C119 dump).
// Usage: node harness.js <beforeDir> <afterDir> <dataRoot> <cycle> <outDir>
const fs = require('fs');
const path = require('path');
const [BEFORE, AFTER, ROOT, CYC, OUT] = process.argv.slice(2);
const cycle = Number(CYC);
fs.mkdirSync(OUT, { recursive: true });
const BUILDERS = fs.readdirSync(path.join(AFTER, 'scripts')).filter(f => /^build\w+(Slice|Record)\.js$/.test(f))
  .filter(f => /\.wire\(/.test(fs.readFileSync(path.join(AFTER, 'scripts', f), 'utf8')));
const load = (dir, m) => require(path.join(dir, 'scripts', m));
const profiles = load(AFTER, 'beatSliceKit.js').loadProfiles(ROOT);
const Kafter = load(AFTER, 'beatSliceKit.js');
const idx = Kafter.loadBizIndex(ROOT);
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };
function strip(o) {   // remove the Cut 2 additions so BEFORE and AFTER compare whole
  return JSON.parse(JSON.stringify(o, (k, v) => (k === 'work' || k === 'kitVersion' || k === 'writerSubjects' || (k === 'workCard' && v === false)) ? undefined : v));
}
function quiet(fn) { const e = console.error; console.error = () => {}; try { return fn(); } finally { console.error = e; } }
const rep = [];
const slices = {};
for (const f of BUILDERS) {
  const mb = load(BEFORE, f), ma = load(AFTER, f);
  if (!mb.SEAT || !ma.SEAT) { rep.push(f + ': no SEAT export, skipped'); continue; }
  let sb, sa;
  const own = (m) => m.buildVoicesSlice || null;   // the one builder whose export bypasses wire().build
  try { sb = quiet(() => own(mb) ? own(mb)(cycle, { root: ROOT }) : load(BEFORE, 'beatSliceKit.js').wire(mb.SEAT).build(cycle, { root: ROOT })); }
  catch (e) { rep.push(f + ': BEFORE threw ' + e.message.slice(0, 120)); continue; }
  try { sa = quiet(() => own(ma) ? own(ma)(cycle, { root: ROOT }) : Kafter.wire(ma.SEAT).build(cycle, { root: ROOT })); }
  catch (e) { fails.push(f + ': AFTER threw ' + e.message); continue; }
  if (!sb || sb.empty) { rep.push(f + ': empty'); continue; }
  const same = JSON.stringify(strip(sa)) === JSON.stringify(sb);
  // buildLivesSlice picks a different set on every build, even BEFORE vs BEFORE in one process (pre-existing) — the card rule is still checked
  if (f !== 'buildLivesSlice.js') check(same, f + ': AFTER minus work != BEFORE');
  check(sa.kitVersion === Kafter.KIT_VERSION, f + ': no kitVersion');
  const cap = (sa.prewrite && Number(sa.prewrite.peopleCap)) || 12;
  let withW = 0, shown = 0, eligible = 0, bad = 0;
  (sa.citizens || []).forEach((c, i) => {
    const row = profiles.get(String(c.popid || '').toUpperCase());
    const active = row && String(row.Status || '').toUpperCase() === 'ACTIVE' && idx.has(String(row.EmployerBizId || '').trim());
    if (i < cap) { shown++; if (active) eligible++; }
    if (c.work) { withW++; if (!active || i >= cap) bad++; }
    if (i < cap && active && !c.work && ma.SEAT.workCard !== false) bad++;
  });
  check(bad === 0, f + ': ' + bad + ' person(s) with a card they should not have, or missing one');
  if (ma.SEAT.workCard === false) check(withW === 0 && sa.workCard === false, f + ': workCard:false seat carries cards');
  const grow = JSON.stringify(sa).length - JSON.stringify(sb).length;
  rep.push(f.padEnd(28) + ' people ' + String((sa.citizens || []).length).padStart(3) + ' shown ' + String(shown).padStart(3) +
    ' Active-BIZ ' + String(eligible).padStart(3) + ' carded ' + String(withW).padStart(3) + ' +' + grow + ' B' + (same ? '' : '  DIFF'));
  slices[ma.SEAT.slug] = { sb, sa, seat: ma.SEAT };
}
// The pool and the packets on four seats of different shapes.
const Sb = load(BEFORE, 'newsroomSourcing.js'), Sa = load(AFTER, 'newsroomSourcing.js');
const Pb = load(BEFORE, 'livedExperiencePacketV2.js'), Pa = load(AFTER, 'livedExperiencePacketV2.js');
const P1a = load(AFTER, 'livedExperiencePacket.js');
const CASES = [['trevor-shimizu', 'workplace'], ['carmen-delaine', 'offices'], ['lila-mezran', 'named'], ['celeste-tran', 'street']];
for (const [slug, mode] of CASES) {
  const s = slices[slug];
  if (!s) { rep.push('pool ' + slug + ': no slice'); continue; }
  let pb, pa;
  try { pb = Sb.buildPool({ mode, story: s.sb.story, slice: s.sb, cycle, root: ROOT }); }
  catch (e) { rep.push('pool ' + slug + ' BEFORE threw ' + e.message.slice(0, 100)); continue; }
  pa = Sa.buildPool({ mode, story: s.sa.story, slice: s.sa, cycle, root: ROOT });
  check(JSON.stringify(strip(pa)) === JSON.stringify(pb), 'pool ' + slug + ': AFTER minus work != BEFORE');
  const pc = pa.candidates;
  const carded = pc.filter(c => c.work).length;
  const shouldCard = pc.filter(c => { const r = profiles.get(c.pop); return r && String(r.Status).toUpperCase() === 'ACTIVE' && idx.has(String(r.EmployerBizId).trim()); }).length;
  check(carded === shouldCard, 'pool ' + slug + ': carded ' + carded + ' vs Active-BIZ ' + shouldCard);
  // W1
  const reporter = { popid: s.seat.popid, name: s.seat.name };
  const w1b = Pb.buildAnglePacket({ cycle, desk: s.seat.desk, reporter, story: s.sb.story, slice: s.sb, candidates: pb.candidates, free: { rows: true } });
  const w1a = Pa.buildAnglePacket({ cycle, desk: s.seat.desk, reporter, story: s.sa.story, slice: s.sa, candidates: pa.candidates, free: { rows: true } });
  check(JSON.stringify(strip(w1a)) === JSON.stringify(w1b), 'W1 ' + slug + ': AFTER minus work != BEFORE');
  const w1c = w1a.exposure.candidates;
  // W2 on the first carded candidate
  const cand = w1c.find(c => c.work);
  let w2fact = null;
  if (cand) {
    const w2 = Pa.buildReportPacket({ cycle, desk: s.seat.desk, reporter, angleInput: w1a, anglePlan: { targets: [] }, story: s.sa.story, candidate: pa.candidates.find(c => c.pop === cand.pop) });
    w2fact = (w2.known || []).find(k => /works at/.test(k.text));
    check(!!w2fact, 'W2 ' + slug + ': no work fact for ' + cand.pop);
  }
  // W3: one usable quote from the first carded candidate; the rest are W1 people
  const interviews = cand ? [{ pop: cand.pop, name: cand.name, claims: { publishableQuote: 'It has been a long week down here.' } }] : [];
  const w3args = (P, w1) => ({ cycle, desk: s.seat.desk, reporter, story: s.sa.story, approach: s.sa.approach, angleInput: w1, anglePlan: { targets: [], focus: 'x' }, interviews });
  const w3b = Pb.buildWritePacket(w3args(Pb, w1b));
  const w3a = Pa.buildWritePacket(w3args(Pa, w1a));
  // widening off (a roster seat's W1 says writerSubjects 'quoted'): byte-identical to BEFORE minus the card
  const w1narrow = JSON.parse(JSON.stringify(w1a)); w1narrow.exposure.writerSubjects = 'quoted';
  const w3n = Pa.buildWritePacket(w3args(Pa, w1narrow));
  check(JSON.stringify(strip(w3n)) === JSON.stringify(w3b), 'W3 narrow ' + slug + ': AFTER minus work != BEFORE');
  // widening on: every W1 person + the interviewees, quotable only if quoted
  const want = new Set(w1c.map(c => c.pop).concat(interviews.map(q => q.pop)));
  const got = new Set(w3a.manifest.approvedSubjects.map(x => x.id));
  check(want.size === got.size && [...want].every(p => got.has(p)), 'W3 wide ' + slug + ': subjects ' + got.size + ' vs W1+quoted ' + want.size);
  check(w3a.exposure.subjects.every(x => x.quotationEligible === interviews.some(q => q.pop === x.pop)), 'W3 wide ' + slug + ': quotationEligible off the interviews');
  check(w3a.manifest.approvedSubjects.every(x => x.quotationEligible === w3a.manifest.approvedQuotes.some(q => q.speakerId === x.id)), 'W3 wide ' + slug + ': manifest quotable off approved quotes');
  const w3grow = JSON.stringify(w3a).length - JSON.stringify(w3b).length;
  const subj = w3a.manifest.approvedSubjects;
  // the audit: a draft printing the subject's staff count raises no UNAPPROVED_NUMBER
  let auditNote = '';
  const sw = subj.find(x => x.work);
  if (sw) {
    const staff = (sw.work.match(/— ([\d,]+) on staff/) || [])[1];
    const draft = sw.name + ' ' + sw.work + '. "It has been a long week down here."\n';
    const errA = (Pa.auditArticle(draft, w3a).observations || []).filter(e => e.code === 'UNAPPROVED_NUMBER');
    const errB = (Pb.auditArticle(draft, w3b).observations || []).filter(e => e.code === 'UNAPPROVED_NUMBER');
    check(!errA.length, 'audit ' + slug + ': AFTER flags ' + JSON.stringify(errA));
    auditNote = ' audit: staff ' + staff + ' BEFORE ' + (errB.length ? 'flagged ' + JSON.stringify(errB[0].values) : 'clean') + ' / AFTER clean';
  }
  rep.push('pool+packets ' + slug.padEnd(16) + ' pool ' + pc.length + ' carded ' + carded + ' | W1 ' + w1c.length + ' carded ' + w1c.filter(c => c.work).length +
    ' | W2 fact ' + (w2fact ? 'yes' : '—') + ' | W3 subjects ' + w3b.manifest.approvedSubjects.length + ' -> ' + subj.length + ' carded ' + subj.filter(x => x.work).length + ' (+' + w3grow + ' B)' + auditNote);
  if (slug === 'carmen-delaine') {
    const holder = w1c.find(c => c.work && /council|mayor|director|chief|official/i.test(c.profile || ''));
    if (holder) {
      const rec = { sourceKind: 'office-record', statementId: 'STMT-H', holderPopid: holder.pop, speakerName: holder.name, quote: 'Harness office quote.', filePath: 'output/civic-voice/harness_c119.json' };
      const w3o = Pa.buildWritePacket(Object.assign(w3args(Pa, w1a), { officeRecords: [rec] }));
      const same = w3o.manifest.approvedSubjects.filter(x => x.id === holder.pop);
      check(same.length === 1 && same[0].work && same[0].quotationEligible, 'office record: ' + same.length + ' subject(s) for ' + holder.pop + ', card ' + !!(same[0] && same[0].work));
      rep.push('office record    ' + holder.pop + ' subjects ' + same.length + ' card ' + !!(same[0] && same[0].work) + ' quotable ' + !!(same[0] && same[0].quotationEligible));
    } else rep.push('office record    no carded official in Carmen W1 — not exercised');
    const outsider = [...profiles.values()].find(r => String(r.Status).trim().toUpperCase() === 'ACTIVE' && idx.has(String(r.EmployerBizId).trim()) && !w3a.manifest.approvedSubjects.some(x => x.id === r.POPID));
    const w3w = Pa.appendWorkerQuotes(JSON.parse(JSON.stringify(w3a)), [{ popid: outsider.POPID, name: outsider.Name, title: 'Harness Office', officeId: 'H-1', question: 'Q?', text: 'Harness worker answer.' }]);
    const ws = w3w.packet.manifest.approvedSubjects.find(x => x.id === outsider.POPID);
    check(ws && ws.work, 'worker answer subject without card ' + outsider.POPID);
    rep.push('worker answer    ' + outsider.POPID + ' card ' + !!(ws && ws.work));
  }
  if (slug === 'carmen-delaine') fs.writeFileSync(path.join(OUT, 'sample-w1-candidates.json'), JSON.stringify(w1c.slice(0, 5), null, 2));
}
// Voices: the roster seat keeps a narrow writer list
{
  const v = slices['ines-sorensen'];
  if (v) {
    const pool = Sa.buildPool({ mode: 'street', story: v.sa.story, slice: v.sa, cycle, root: ROOT });
    const w1 = Pa.buildAnglePacket({ cycle, desk: 'culture', reporter: { popid: null, name: 'Ines Sorensen' }, story: v.sa.story, slice: v.sa, candidates: pool.candidates, free: { rows: true } });
    check(v.sa.writerSubjects === 'quoted' && v.sa.workCard === false && v.sa.kitVersion === Kafter.KIT_VERSION, 'voices slice (own export) not stamped');
    check(!pool.candidates.some(c => c.work), 'voices pool carries cards');
    check(w1.exposure.writerSubjects === 'quoted', 'voices W1 not stamped quoted');
    check(!w1.exposure.candidates.some(c => c.work), 'voices W1 carries cards');
    const q = w1.exposure.candidates[0];
    const w3 = Pa.buildWritePacket({ cycle, desk: 'culture', reporter: { name: 'Ines Sorensen' }, story: v.sa.story, approach: v.sa.approach, angleInput: w1, anglePlan: { targets: [], focus: 'x' }, interviews: [{ pop: q.pop, name: q.name, claims: { publishableQuote: 'It was a good week.' } }] });
    check(w3.manifest.approvedSubjects.length === 1, 'voices W3 subjects ' + w3.manifest.approvedSubjects.length + ' (want 1, the quoted)');
    rep.push('voices          W1 ' + w1.exposure.candidates.length + ' writerSubjects=' + w1.exposure.writerSubjects + ' | W3 subjects ' + w3.manifest.approvedSubjects.length);
  }
}
// reporterPickCandidate: an Active BIZ citizen, a retired one, a self-employed one
const rows = [...profiles.values()];
const pick = (pred) => rows.find(pred);
const samples = {
  activeBiz: pick(r => String(r.Status).toUpperCase() === 'ACTIVE' && idx.has(String(r.EmployerBizId).trim()) && !/^y/i.test(String(r['MED (y/n)'] || ''))),
  retiredBiz: pick(r => String(r.Status).toUpperCase() === 'RETIRED' && idx.has(String(r.EmployerBizId).trim())),
  selfEmployed: pick(r => String(r.Status).toUpperCase() === 'ACTIVE' && String(r.EmployerBizId).trim() === 'SELF_EMPLOYED'),
};
for (const [k, r] of Object.entries(samples)) {
  if (!r) { rep.push('pick ' + k + ': no row'); continue; }
  const c = P1a.reporterPickCandidate({ pop: r.POPID, basis: 'harness' });
  const want = k === 'activeBiz';
  if (k === 'retiredBiz') check(!c || !c.work, 'pick retired: carded'); else check(c && (!!c.work === want), 'pick ' + k + ': work ' + (c && c.work));
  rep.push('pick ' + k.padEnd(12) + ' ' + r.POPID + ' ' + (c ? (c.work || '(no card)') : '(refused)'));
}
fs.writeFileSync(path.join(OUT, 'report.txt'), rep.join('\n') + '\n\nFAILS ' + fails.length + '\n' + fails.join('\n') + '\n');
console.log(rep.join('\n'));
console.log('\nFAILS ' + fails.length);
for (const f of fails) console.log('  ' + f);
process.exit(fails.length ? 1 : 0);
