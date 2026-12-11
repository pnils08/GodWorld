// Which live ECL rows can an out-of-work adult draw? e390 loader + e390 evaluator + e390 class gate.
const fs=require('fs');
global.Logger={log(){}};
const W='/root/GodWorld-e390/';
eval(fs.readFileSync(W+'phase02-world-state/loadEventContentLedger.js','utf8'));
eval(fs.readFileSync(W+'phase05-citizens/citizenContextBuilder.js','utf8').replace(/^function buildCitizenContext[\s\S]*$/m,''));
const gen=fs.readFileSync(W+'phase05-citizens/generateCitizensEvents.js','utf8');
function grab(name){const a=gen.indexOf('  function '+name+'(');let d=0,i=gen.indexOf('{',a);for(;i<gen.length;i++){if(gen[i]=='{')d++;else if(gen[i]=='}'){d--;if(!d)break;}}return gen.slice(a,i+1);}
eval(grab('contentDialTermShare_').replace('function','var CONTENT_DIAL_RAMP=10;function'));
eval(grab('evalContentConditions_'));
const rows=JSON.parse(fs.readFileSync(__dirname+'/ecl-live.json'));
const ctx={summary:{},ss:{getSheetByName:n=>n==='Event_Content_Ledger'?{getDataRange:()=>({getValues:()=>rows})}:null}};
loadEventContentLedger_(ctx);const L=ctx.summary.contentLedger;
console.log('loaded lines',L.lineCount,'skipped',L.skipped);
const SKIP=/^(civicRole|lifeEvent|casino|scandal)\./;
const WORK=/\b(cowork|co-work|boss|shift|paycheck|payday|manager|the office|clocked|on the clock|work(ed|s|ing)?\b|job|crew|break room|overtime|the counter|customer|lunch break|commute)/i;
const base={lifestate:'unemployed',band:'adult',ageband:'adult',age:40,employerclass:'none',clock:'engine',employer:'',retired:false,wealth:4,children:1,married:true,tier:4,heritage:'none',fame:0,culdomain:'',hood:'',season:'',displacement:0,warmth:50,drive:50,fandom:50,outabout:50,undocked:false,undockedpilot:false,transitdisrupted:false,occupation:''};
const ls={working:'unemployed',band:'adult',isMinor:false,statusNorm:'unemployed'};
let n=0,hits=[];
for(const pk in L.lines){ if(SKIP.test(pk)) continue;
  for(const e of L.lines[pk]){
    if(!evalContentConditions_(e.conditions,base)) continue;
    if(!isEventEligible_(ls,eventClassFromTags_(e.tags))) continue;
    n++; if(WORK.test(e.text)) hits.push(pk+' | '+e.text+' | '+(e.raw||'')+' | '+e.tags.join(','));
  }}
console.log('rows an out-of-work parent can draw:',n,'; with work words:',hits.length);hits.forEach(h=>console.log('  '+h));
// every hood, every occupation named on the tab, both family shapes, each season value seen
const hoods=new Set(),occs=new Set(),seasons=new Set();
for(const pk in L.lines) for(const e of L.lines[pk]) for(const t of (e.conditions||[])){ if(t.f==='hood')hoods.add(t.v); if(t.f==='occupation')occs.add(t.v); if(t.f==='season')seasons.add(t.v);}
const seen=new Set();
for(const h of ['',...hoods]) for(const o of ['',...occs]) for(const s of ['',...seasons]) for(const [c,m] of [[0,false],[2,true]]) for (const age of [25,40,60]){
  const sc=Object.assign({},base,{hood:h,occupation:o,season:s,children:c,married:m,age,band:age>=60?'senior':(age<30?'youngAdult':'adult'),ageband:age>=60?'senior':'adult'});
  for(const pk in L.lines){ if(SKIP.test(pk)) continue; for(const e of L.lines[pk]){
    if(!evalContentConditions_(e.conditions,sc)) continue;
    if(!isEventEligible_(Object.assign({},ls,{band:sc.band}),eventClassFromTags_(e.tags))) continue;
    if(WORK.test(e.text)) seen.add(pk+' | '+e.text);
  }}}
console.log('ANY SCOPE, work words:',seen.size);[...seen].forEach(x=>console.log('  '+x));
