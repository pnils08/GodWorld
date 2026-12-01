// pipeline.122 scratch test (builder 2026-11-30 spend unlock): the builder's standard asked of every eligible
// C116 and C117 piece, on the grader's own model. Reads staged pieces; writes only its own result file here.
require('/root/GodWorld/lib/env');
const fs=require('fs'),path=require('path');const ROOT='/root/GodWorld';const S=ROOT+'/output/cron-compare/staged';
const {parseStagedSidecar}=require(ROOT+'/lib/articleIntake');
const MODEL='google/gemini-3.7-flash';
const SYS='You read one piece from a city newspaper. The city keeps a record (stats, ledgers, events, the paper\'s own earlier coverage); the record is always true and is not the story. '+
 'The story is what the record means to a person and to the city. A life is a person\'s whole course: a career, a season, a contract, a trade, a marriage, a job, a decision, a loss. '+
 'A piece that reads one named person\'s record across time and says what it means for them is that person\'s life, whether or not they are quoted. Answer four things: '+
 '(1) whose life is this piece about — at most five names; (2) what on the record the piece points at; '+
 '(3) how far it reaches into the city\'s past — earlier seasons, earlier cycles, earlier coverage it connects to this moment; '+
 '(4) does it say what the record means (a claim, a stake, a consequence for the person or the city), or does it only list the record. '+
 'Return ONLY JSON, short strings: {"who": ["<name>"], "record": "<what it points at>", "reach": 0|1|2|3, "tells": "world"|"data", "how": "<one sentence>", "strength": 0|1|2|3} '+
 '— reach: 0 this moment only, 1 one earlier point, 2 several, 3 a long arc tied to now. '+
 'strength: 0 no person at the centre, the record listed; 1 a person touched in passing; 2 a person\'s course clearly read or moved; 3 the piece is that life and what it means.';
async function ask(text){const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+process.env.OPENROUTER_API_KEY,'Content-Type':'application/json','HTTP-Referer':'https://godworld.local'},
 body:JSON.stringify({model:MODEL,max_tokens:1200,temperature:0,response_format:{type:'json_object'},messages:[{role:'system',content:SYS},{role:'user',content:text}]})});
 const j=await r.json();if(j.error)throw new Error(j.error.message||JSON.stringify(j.error));const t=j.choices[0].message.content;const m=t.match(/\{[\s\S]*\}/);return {out:JSON.parse(m?m[0]:t),usage:j.usage};}
(async()=>{const all=[];let tin=0,tout=0,cost=0;
 for(const cyc of [116,117]){const cur=JSON.parse(fs.readFileSync(`${ROOT}/output/edition_curation_c${cyc}.json`));const rk={};cur.ranked.forEach((r,i)=>rk[r.stem]={rank:i+1,grade:r.grade,printed:cur.selected.includes(r.stem)});
  const jobs=[];
  for(const f of fs.readdirSync(S).sort()){const nm=parseStagedSidecar(f);if(!nm||!rk[nm.stem])continue;let s;try{s=JSON.parse(fs.readFileSync(S+'/'+f))}catch(e){continue}if(String(s.cycle)!==String(cyc))continue;
   const body=fs.readFileSync(path.resolve(ROOT,s.article),'utf8').replace(/## INTAKE[\s\S]*$/,'').trim();
   jobs.push((async()=>{const base={cyc,stem:nm.stem,by:s.byline,desk:s.desk,...rk[nm.stem],words:body.split(/\s+/).length};
    try{const {out,usage}=await ask(body);tin+=(usage&&usage.prompt_tokens)||0;tout+=(usage&&usage.completion_tokens)||0;cost+=(usage&&usage.cost)||0;
     all.push({...base,tells:out.tells,record:out.record,reach:out.reach,strength:out.strength,who:(out.who||[]).join(', '),how:out.how});}catch(e){all.push({...base,err:e.message});}})());}
  await Promise.all(jobs);}
 fs.writeFileSync(path.join(__dirname,'onequestion-result-v2.json'),JSON.stringify(all,null,1));
 for(const cyc of [116,117]){console.log('\n=== C'+cyc);const rows=all.filter(r=>r.cyc===cyc).sort((a,b)=>(b.strength??-1)-(a.strength??-1)||a.rank-b.rank);
  for(const r of rows)console.log(r.err?'E':String(r.strength),'r'+String(r.reach),String(r.tells||'').padEnd(5),r.printed?'printed':'       ','old#'+String(r.rank).padStart(2),'g'+String(r.grade).padEnd(4),(r.by||'').padEnd(19),(r.desk||'').padEnd(9),'|',String(r.who||'').slice(0,40).padEnd(40),'|',String(r.how||r.err).slice(0,140));
  const agg=k=>{const m={};rows.forEach(r=>{const d=m[r[k]]=m[r[k]]||{n:0,s:0,w:0};d.n++;d.s+=r.strength||0;if(r.tells==='world')d.w++});return Object.entries(m).sort((a,b)=>b[1].s/b[1].n-a[1].s/a[1].n).map(([d,v])=>d+' '+(v.s/v.n).toFixed(1)+' ('+v.n+', world '+v.w+')').join(' · ')};
  console.log('DESK  ',agg('desk'));console.log('BYLINE',agg('by'));
  const d={};rows.forEach(r=>d[r.strength]=(d[r.strength]||0)+1);console.log('spread',JSON.stringify(d));const rr={};rows.forEach(r=>{const x=rr[r.desk]=rr[r.desk]||{n:0,s:0};x.n++;x.s+=r.reach||0});console.log('REACH by desk',Object.entries(rr).map(([k,v])=>k+' '+(v.s/v.n).toFixed(1)).join(' · '));}
 console.log('\ntokens in',tin,'out',tout,'cost',cost);
})();
