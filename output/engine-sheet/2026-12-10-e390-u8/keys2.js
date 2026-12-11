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
function keysFor(sc,lsx){const k=new Set();for(const pk in L.lines){if(SKIP.test(pk))continue;for(const e of L.lines[pk]){if(!evalContentConditions_(e.conditions,sc))continue;if(!isEventEligible_(lsx,eventClassFromTags_(e.tags)))continue;k.add(pk);}}return k.size;}
console.log('keys, out-of-work parent 40:',keysFor(base,ls));
console.log('keys, retiree 70:',keysFor(Object.assign({},base,{lifestate:'retired',retired:true,age:70,band:'senior',ageband:'senior',children:2}),{working:'retired',band:'senior',isMinor:false,statusNorm:'retired'}));
