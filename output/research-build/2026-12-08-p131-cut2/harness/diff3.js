const q=f=>{const e=console.error;console.error=()=>{};try{return f()}finally{console.error=e}};
const strip=o=>JSON.parse(JSON.stringify(o,(k,v)=>(k==='work'||k==='kitVersion'||(k==='workCard'&&v===false))?undefined:v));
function walk(a,b,p,out){ if(out.length>8)return; if(typeof a!==typeof b||Array.isArray(a)!==Array.isArray(b)){out.push(p+': '+String(JSON.stringify(a)).slice(0,200)+' VS '+String(JSON.stringify(b)).slice(0,200));return;}
 if(a&&typeof a==='object'){const ks=new Set([...Object.keys(a),...Object.keys(b)]);for(const k of ks)walk(a[k],b[k],p+'.'+k,out);} else if(a!==b) out.push(p+': '+JSON.stringify(a).slice(0,300)+' VS '+JSON.stringify(b).slice(0,300)); }
const B='/root/GodWorld',A='/root/gw-p131-cut2',R='/root/GodWorld';
const m=require(A+'/scripts/buildTransitSlice.js');
const sa=q(()=>require(A+'/scripts/beatSliceKit.js').wire(m.SEAT).build(119,{root:R}));
const sb=q(()=>require(B+'/scripts/beatSliceKit.js').wire(require(B+'/scripts/buildTransitSlice.js').SEAT).build(119,{root:R}));
const Sa=require(A+'/scripts/newsroomSourcing.js'),Sb=require(B+'/scripts/newsroomSourcing.js');
const pa=Sa.buildPool({mode:'workplace',story:sa.story,slice:sa,cycle:119,root:R}),pb=Sb.buildPool({mode:'workplace',story:sb.story,slice:sb,cycle:119,root:R});
const Pa=require(A+'/scripts/livedExperiencePacketV2.js'),Pb=require(B+'/scripts/livedExperiencePacketV2.js');
const rep={popid:m.SEAT.popid,name:m.SEAT.name};
const w1a=Pa.buildAnglePacket({cycle:119,desk:'civic',reporter:rep,story:sa.story,slice:sa,candidates:pa.candidates,free:{rows:true}});
const w1b=Pb.buildAnglePacket({cycle:119,desk:'civic',reporter:rep,story:sb.story,slice:sb,candidates:pb.candidates,free:{rows:true}});
const c=w1a.exposure.candidates.find(x=>x.work);
const iv=[{pop:c.pop,name:c.name,claims:{publishableQuote:'It has been a long week down here.'}}];
const args=w1=>({cycle:119,desk:'civic',reporter:rep,story:sa.story,approach:sa.approach,angleInput:w1,anglePlan:{targets:[],focus:'x'},interviews:iv});
const a=Pa.buildWritePacket(args(w1a)),b=Pb.buildWritePacket(args(w1b));
const out=[];walk(strip(a),b,'w3',out);console.log(out.join('\n'));
// discriminating audit: drop every approved fact that carries the card's numbers, on both sides
const sw=a.manifest.approvedSubjects.find(x=>x.work);
const nums=Pa.numericTokens(sw.work);
const drop=m=>{m.manifest.approvedFacts=m.manifest.approvedFacts.filter(f=>!Pa.numericTokens(f.text).some(n=>nums.includes(n)));return m;};
const a2=drop(JSON.parse(JSON.stringify(a))), b2=drop(JSON.parse(JSON.stringify(b)));
const draft=sw.name+' '+sw.work+'. "It has been a long week down here."\n';
console.log('card:', sw.work); console.log('numbers:', nums);
console.log('BEFORE audit:', JSON.stringify((Pb.auditArticle(draft,b2).observations||[]).filter(e=>e.code==="UNAPPROVED_NUMBER")));
console.log('AFTER  audit:', JSON.stringify((Pa.auditArticle(draft,a2).observations||[]).filter(e=>e.code==="UNAPPROVED_NUMBER")));
