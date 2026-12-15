// pipeline.135 Task 1: put the 42 stored questions deleted 2026-12-14 back exactly as they were, each in its original
// place in the citizen's list (order matters: the wake hands back the newest 3 by position). Entries added since stay, after.
const fs=require('fs');
const F='/root/GodWorld/logs/citizen-tension-state.json', H='/root/GodWorld/output/research-build/2026-12-14-hardship-out';
const before=JSON.parse(fs.readFileSync(H+'/tension-before.json','utf8'));
const removed=JSON.parse(fs.readFileSync(H+'/tension-removed.json','utf8'));
const raw=fs.readFileSync(F,'utf8'); const cur=JSON.parse(raw);
const key=(t)=>String(t.q)+'|'+t.cy;
const rem=new Set(removed.map(r=>r.pop+'|'+key(r)));
const pops=[...new Set(removed.map(r=>r.pop))];
let put=0; const out=JSON.parse(raw);
for(const pop of pops){
  const now=cur[pop]||[]; const nowKeys=new Set(now.map(key));
  const orig=(before[pop]||[]);
  const rebuilt=[]; const used=new Set();
  for(const t of orig){ const k=key(t);
    if(rem.has(pop+'|'+k)){ const {pop:_p,...e}=removed.find(r=>r.pop===pop&&key(r)===k); rebuilt.push(e); put++; }
    else if(nowKeys.has(k)){ rebuilt.push(now.find(x=>key(x)===k)); used.add(k); } }
  for(const t of now) if(!used.has(key(t))) rebuilt.push(t);
  out[pop]=rebuilt;
}
console.log('citizens',pops.length,'restored',put,'of',removed.length);
if(!process.argv.includes('--apply')){console.log('dry');process.exit(0);}
fs.writeFileSync(H+'/../2026-12-14-p135/tension-before-restore.json',raw);
fs.writeFileSync(F,JSON.stringify(out,null,2));
const back=JSON.parse(fs.readFileSync(F,'utf8'));
let found=0; for(const r of removed) if((back[r.pop]||[]).some(t=>key(t)===key(r)&&t.status===r.status)) found++;
const others=Object.keys(cur).filter(p=>!pops.includes(p)).every(p=>JSON.stringify(back[p])===JSON.stringify(cur[p]));
console.log('READ BACK restored present',found+'/'+removed.length,'| untouched citizens identical',others,'| citizens',Object.keys(back).length,'(was',Object.keys(cur).length+')');
