'use strict';
const fs=require('fs'),path=require('path');
const [B,A,R,CYC,OUT]=process.argv.slice(2); const cycle=Number(CYC); fs.mkdirSync(OUT,{recursive:true});
const q=f=>{const e=console.error;console.error=()=>{};try{return f()}finally{console.error=e}};
const isPersonWeek=v=>Array.isArray(v)&&v.length&&v.every(w=>w&&typeof w==='object'&&typeof w.text==='string');
const strip=o=>JSON.parse(JSON.stringify(o,(k,v)=>((k==='week'&&isPersonWeek(v))||k==='kitVersion'||(k==='weekCard'&&v===false))?undefined:v));
const KA=require(A+'/scripts/beatSliceKit.js'); const prof=KA.loadProfiles(R);
const lx=KA.loadLifeIndex(R,cycle); const progNames=[...lx.programs.values()];
const fails=[]; const ck=(c,m)=>{if(!c)fails.push(m)}; const rep=[];
const files=fs.readdirSync(A+'/scripts').filter(f=>/^build\w+(Slice|Record)\.js$/.test(f)&&/\.wire\(/.test(fs.readFileSync(A+'/scripts/'+f,'utf8')));
const S={};
for(const f of files){
  const mb=require(B+'/scripts/'+f), ma=require(A+'/scripts/'+f); if(!ma.SEAT)continue;
  const own=m=>m.buildVoicesSlice||null;
  let sb,sa; try{sb=q(()=>own(mb)?own(mb)(cycle,{root:R}):require(B+'/scripts/beatSliceKit.js').wire(mb.SEAT).build(cycle,{root:R}));}catch(e){rep.push(f+' BEFORE threw');continue}
  try{sa=q(()=>own(ma)?own(ma)(cycle,{root:R}):KA.wire(ma.SEAT).build(cycle,{root:R}));}catch(e){fails.push(f+' AFTER threw '+e.message);continue}
  if(!sb||sb.empty){rep.push(f+': empty');continue}
  const same=JSON.stringify(strip(sa))===JSON.stringify(strip(sb));
  if(!['buildLivesSlice.js','buildTrendsSlice.js'].includes(f)) ck(same,f+' minus week != before');
  const cap=(sa.prewrite&&Number(sa.prewrite.peopleCap))||12; let wk=0,lines=0,shared=0,prog=0,bad=0;
  (sa.citizens||[]).forEach((c,i)=>{ const has=lx.byPop.has(String(c.popid||'').toUpperCase());
    if(c.week){wk++;lines+=c.week.length; for(const w of c.week){ if(w.sharedBy)shared++; if(w.place&&progNames.includes(w.place))prog++; if(/\b(?:POP|BIZ|PRG|HH)-\d+|Simulation_Ledger|^[a-z]+=[^|]*\|[a-z]+=|Intake at Tier|Updated to Tier|UsageCount now|media usage — permanent|Tier \d+ -> \d+/i.test(w.text))bad++; if(w.sharedBy&&!/^one of \d[\d,]* citizens on the record who drew this line this cycle, in \d+ neighborhoods?$/.test(w.sharedBy))bad++; }
      if(i>=cap||!has)bad++; }
    else if(i<cap&&has&&ma.SEAT.weekCard!==false)bad++; });
  ck(bad===0,f+' '+bad+' week(s) misplaced or badly worded');
  if(ma.SEAT.weekCard===false) ck(wk===0&&sa.weekCard===false,f+' weekCard:false seat has weeks');
  if(!ma.SEAT.allowPrograms) ck(prog===0,f+' names '+prog+' program(s) without allowPrograms');
  rep.push(f.padEnd(28)+' carded '+String(wk).padStart(3)+' lines '+String(lines).padStart(4)+' shared '+String(shared).padStart(3)+' programs '+prog+' +'+(JSON.stringify(sa).length-JSON.stringify(sb).length)+' B'+(same?'':' DIFF'));
  S[ma.SEAT.slug]={sa,sb,seat:ma.SEAT};
}
// trends: count changes, rows -> distinct citizens
{ const t=S['celeste-tran']; if(t){ const bf=t.sb.facts.filter(x=>/shared line, counted/.test(x.src)).map(x=>x.text), af=t.sa.facts.filter(x=>/shared line, counted/.test(x.src)).map(x=>x.text);
  const changed=af.filter(x=>!bf.includes(x)); rep.push('trends shared facts before '+bf.length+' after '+af.length+'; changed/new: '+changed.length); changed.slice(0,6).forEach(x=>rep.push('   AFTER '+x.slice(0,110))); bf.filter(x=>!af.includes(x)).slice(0,6).forEach(x=>rep.push('   BEFORE '+x.slice(0,110)));
  for(const x of af){ const n=Number(x.split(' ')[0]); ck(n>=5,'trends fact under SHARED_MIN '+x.slice(0,60)); } } }
// pool, W1, W3 on two seats + audit over a week number
const Sa=require(A+'/scripts/newsroomSourcing'), Pa=require(A+'/scripts/livedExperiencePacketV2'), Pb=require(B+'/scripts/livedExperiencePacketV2'), Sb=require(B+'/scripts/newsroomSourcing');
for(const [slug,mode] of [['carmen-delaine','offices'],['celeste-tran','street'],['elliot-graye','named']]){ const s=S[slug]; if(!s){rep.push(slug+' no slice');continue}
  const pa=Sa.buildPool({mode,story:s.sa.story,slice:s.sa,cycle,root:R}); const pb=Sb.buildPool({mode,story:s.sb.story,slice:s.sb,cycle,root:R});
  if(slug!=='celeste-tran') ck(JSON.stringify(strip(pa))===JSON.stringify(strip(pb)),'pool '+slug+' minus week != before');
  const w1=Pa.buildAnglePacket({cycle,desk:'x',reporter:{name:slug},story:s.sa.story,slice:s.sa,candidates:pa.candidates,free:{rows:true}});
  const w3=Pa.buildWritePacket({cycle,desk:'x',reporter:{name:slug},story:s.sa.story,approach:'x',angleInput:w1,anglePlan:{targets:[],focus:'x'},interviews:[]});
  const subjW=w3.manifest.approvedSubjects.filter(x=>x.week).length;
  if(slug==='elliot-graye'){ const pr=w3.manifest.approvedSubjects.flatMap(x=>x.week||[]).filter(w=>w.place&&progNames.includes(w.place)).length; ck(pr===0,'faith W3 names a program'); }
  rep.push('packets '+slug.padEnd(14)+' pool '+pa.candidates.length+' with week '+pa.candidates.filter(c=>c.week).length+' | W1 '+w1.exposure.candidates.length+' week '+w1.exposure.candidates.filter(c=>c.week).length+' | W3 subjects '+w3.manifest.approvedSubjects.length+' week '+subjW+' | W3 bytes '+JSON.stringify(w3).length);
}
// audit: a draft quoting a subject's shared count raises no number cue; exposure.subjects carries no card (one copy, F5)
{ const s=S['celeste-tran']; const pa=Sa.buildPool({mode:'street',story:s.sa.story,slice:s.sa,cycle,root:R});
  const w1=Pa.buildAnglePacket({cycle,desk:'x',reporter:{name:'c'},story:s.sa.story,slice:s.sa,candidates:pa.candidates,free:{rows:true}});
  const w3=Pa.buildWritePacket({cycle,desk:'x',reporter:{name:'c'},story:s.sa.story,approach:'x',angleInput:w1,anglePlan:{targets:[],focus:'x'},interviews:[]});
  const sub=w3.manifest.approvedSubjects.find(x=>(x.week||[]).some(w=>w.sharedBy)); const w=sub.week.find(w=>w.sharedBy);
  const draft=sub.name+' '+w.text+', '+w.sharedBy+(w.place?' at '+w.place:'')+'.\n'; const obs=(Pa.auditArticle(draft,w3).observations||[]).filter(e=>e.code==='UNAPPROVED_NUMBER');
  ck(!obs.length,'audit flags a week line: '+JSON.stringify(obs)); ck(!w3.exposure.subjects.some(x=>x.week||x.work),'exposure.subjects still carries a card');
  rep.push('audit week line: '+(obs.length?'FLAGGED':'clean')+' | exposure.subjects with card: '+w3.exposure.subjects.filter(x=>x.week||x.work).length); }
// Voices off-slice paths: pick, interviewee fallback, worker answer — no card on a quoted writer list
{ const v=S['ines-sorensen']; const P1=require(A+'/scripts/livedExperiencePacket');
  const pool=Sa.buildPool({mode:'street',story:v.sa.story,slice:v.sa,cycle,root:R});
  const w1=Pa.buildAnglePacket({cycle,desk:'culture',reporter:{name:'Ines Sorensen'},story:v.sa.story,slice:v.sa,candidates:pool.candidates,free:{rows:true}});
  const inW1=new Set(w1.exposure.candidates.map(c=>c.pop)); const lx118=KA.loadLifeIndex(R,118); const outsider=[...prof.values()].find(r=>String(r.Status).trim().toUpperCase()==='ACTIVE'&&!/^y/i.test(String(r['MED (y/n)']||''))&&!inW1.has(r.POPID)&&lx.byPop.has(r.POPID)&&lx118.byPop.has(r.POPID));
  const w3=Pa.buildWritePacket({cycle,desk:'culture',reporter:{name:'Ines Sorensen'},story:v.sa.story,approach:'x',angleInput:w1,anglePlan:{targets:[],focus:'x'},interviews:[{pop:outsider.POPID,name:outsider.Name,claims:{publishableQuote:'It was a good week.'}}]});
  const wk=Pa.appendWorkerQuotes(w3,[{popid:outsider.POPID,name:outsider.Name,title:'T',officeId:'T-1',question:'Q?',text:'A worker answer.'}],cycle).packet;
  const carded=[...wk.manifest.approvedSubjects,...wk.exposure.subjects].filter(x=>x.week||x.work).length;
  ck(carded===0,'voices writer list carries '+carded+' card(s)'); rep.push('voices side paths ('+outsider.POPID+'): carded subjects '+carded+' | writerSubjects '+wk.exposure.writerSubjects);
  // a pick on another Cycle reads that Cycle's week
  const p118=P1.reporterPickCandidate({pop:outsider.POPID,basis:'h'},118), p119=P1.reporterPickCandidate({pop:outsider.POPID,basis:'h'},119);
  const t118=(p118&&p118.week||[]).map(w=>w.text).join('|'), t119=(p119&&p119.week||[]).map(w=>w.text).join('|');
  ck(!t118||t118!==t119,'pick week ignores the Cycle'); rep.push('pick by cycle: C118 lines '+((p118&&p118.week)||[]).length+', C119 lines '+((p119&&p119.week)||[]).length+(t118&&t118===t119?' SAME':'')); }
fs.writeFileSync(OUT+'/report.txt',rep.join('\n')+'\nFAILS '+fails.length+'\n'+fails.join('\n')+'\n');
console.log(rep.join('\n')); console.log('FAILS',fails.length); fails.forEach(f=>console.log('  '+f));
