// Delete the stored citizen questions carrying rent / priced-out / displacement / housing pressure / hardship. Plan step 3.
const fs=require('fs'); const {displacementIn}=require('/root/GodWorld/lib/displacementFrame');
const F='/root/GodWorld/logs/citizen-tension-state.json', OUT='/root/GodWorld/output/research-build/2026-12-14-hardship-out';
const EXTRA=/housing (?:pressure|demand)|\brents?\b|hardship|\bstruggl\w*|\bbills\b|\bafford\w*/i;
const KEEP=/take on this mortgage/i;   // buying, not hardship
const hit=(q)=>!KEEP.test(q) && (displacementIn(q).length>0 || EXTRA.test(q));
const raw=fs.readFileSync(F,'utf8'); const st=JSON.parse(raw);
const removed=[]; let total=0; const next={};
for(const [pop,list] of Object.entries(st)){ if(!Array.isArray(list)){next[pop]=list;continue;} next[pop]=list.filter(t=>{total++; const q=String(t.q||''); if(hit(q)){removed.push(Object.assign({pop},t));return false;} return true;}); }
console.log('stored',total,'remove',removed.length,'citizens',new Set(removed.map(r=>r.pop)).size); removed.forEach(r=>console.log(' ',r.pop,r.status,String(r.q).slice(0,100)));
if(!process.argv.includes('--apply')){console.log('dry');process.exit(0);}
fs.writeFileSync(OUT+'/tension-before.json',raw); fs.writeFileSync(OUT+'/tension-removed.json',JSON.stringify(removed,null,1));
fs.writeFileSync(F,JSON.stringify(next,null,2));
const back=JSON.parse(fs.readFileSync(F,'utf8')); let left=0,n=0; for(const l of Object.values(back)) if(Array.isArray(l)) for(const t of l){n++; if(hit(String(t.q||''))) left++;}
console.log('READ BACK stored',n,'(was',total,') matching left',left);
