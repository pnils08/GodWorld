// replay: live drift vs candidate "level follows home values" variants, C119 dump, pressure+crime held
const fs=require('fs'),vm=require('vm');const R='/root/GodWorld/';
const jl=f=>fs.readFileSync(R+f,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l));
const sb={Logger:{log(){}},console,queueAppendIntent_(){},logEngineError_(){}};vm.createContext(sb);
vm.runInContext(fs.readFileSync(R+'phase03-population/updateNeighborhoodDemographics.js','utf8'),sb);
const nm=jl('output/beats/Neighborhood_Map.jsonl'),nd=jl('output/beats/Neighborhood_Demographics.jsonl'),cr=jl('output/beats/Crime_Metrics.jsonl');
const SEED={schoolPressureWeight:0.2,schoolFundingWeight:2,schoolInitiativeWeight:10,schoolFundingFloor:1,schoolFullFundingPerChild:0,schoolDriftStep:0.1,schoolDriftPull:0.02,schoolGradStep:0.5,schoolFundingInitiativePct:2};
const nState={};nm.forEach(r=>nState[r.Neighborhood]={housingPressure:+r.HousingPressure,crimeIndex:+r.CrimeIndex,medianRent:+r.MedianRent});
const by={};cr.forEach(r=>by[r.Neighborhood]={propertyLevel:+r.PropertyLevel,violentLevel:+r.ViolentLevel});
const fresh=()=>{const d={};nd.forEach(r=>d[r.Neighborhood]={students:+r.Students,education:{quality:+r.SchoolQualityIndex,gradRate:+r.GraduationRate,readiness:+r.CollegeReadinessRate,teacher:+r.TeacherQuality,funding:+r.Funding}});return d;};
const ctx=()=>({config:Object.assign({},SEED),summary:{neighborhoodState:nState,crimeMetrics:{byNeighborhood:by},initiativeNeighborhoodEffects:{}}});
const ratios=sb.schoolRentRatios_(ctx());
const med=a=>{a=a.slice().sort((x,y)=>x-y);const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
// candidate: same drift arithmetic, but funding term gone and the level = cityMedianQuality(now) x rent ratio
function cand(d,mode){const S=ctx().summary;const hoods=Object.keys(d);
 const pOf=h=>nState[h].housingPressure;const cOf=h=>{const c=by[h];return c?((c.propertyLevel||0)+(c.violentLevel||0))/2:nState[h].crimeIndex;};
 const mp=med(hoods.map(pOf)),mc=med(hoods.map(cOf)),mq=med(hoods.map(h=>d[h].education.quality));
 const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
 for(const h of hoods){const e=d[h].education;
  const sum=-(pOf(h)-mp)*0.2-((mc>0?cOf(h)/mc:1)-1);
  const L=mode==='prop'?cl(mq*ratios[h],1,10):mq+1.74*(ratios[h]-1);
  e.quality=Math.round(cl(e.quality+cl(0.1*sum,-0.1,0.1)+0.02*(L-e.quality),1,10)*100)/100;}}
function run(n,mode){const d=fresh();for(let c=0;c<n;c++){if(mode==='live')sb.driftNeighborhoodEducation_(ctx(),d);else cand(d,mode);}return d;}
const out={};for(const n of [52,520])for(const m of ['live','prop','agy'])out[m+n]=run(n,m);
console.log('hood\trent x\tpress\tnow\tlive1y\tprop1y\tagy1y\tlive10y\tprop10y\tagy10y');
nd.slice().sort((a,b)=>ratios[b.Neighborhood]-ratios[a.Neighborhood]).forEach(r=>{const h=r.Neighborhood;
console.log([h,ratios[h].toFixed(2),nState[h].housingPressure,r.SchoolQualityIndex,...['live52','prop52','agy52','live520','prop520','agy520'].map(k=>out[k][h].education.quality.toFixed(2))].join('\t'));});
