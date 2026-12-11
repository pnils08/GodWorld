const fs=require('fs'),vm=require('vm');const R='/root/GodWorld/';
const jl=f=>fs.readFileSync(R+f,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l));
const src=fs.readFileSync(R+'phase03-population/updateNeighborhoodDemographics.js','utf8');
const sb={Logger:{log(){}},console};vm.createContext(sb);vm.runInContext(src,sb);
const nm=jl('output/beats/Neighborhood_Map.jsonl'),nd=jl('output/beats/Neighborhood_Demographics.jsonl'),cr=jl('output/beats/Crime_Metrics.jsonl');
const med=a=>{a=a.slice().sort((x,y)=>x-y);const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2};
const rent={};nm.forEach(r=>rent[r.Neighborhood]=+r.MedianRent);const cm=med(Object.values(rent));
function run(mode,per){ // mode: base | snap | half
 const demo={};nd.forEach(r=>demo[r.Neighborhood]={education:{quality:+r.SchoolQualityIndex,gradRate:+r.GraduationRate,readiness:+r.CollegeReadinessRate,teacher:+r.TeacherQuality,funding:+r.Funding}});
 const nState={};nm.forEach(r=>nState[r.Neighborhood]={housingPressure:+r.HousingPressure,crimeIndex:+r.CrimeIndex});
 const by={};cr.forEach(r=>by[r.Neighborhood]={propertyLevel:+r.PropertyLevel,violentLevel:+r.ViolentLevel});
 const ctx={config:{},summary:{neighborhoodState:nState,crimeMetrics:{byNeighborhood:by},initiativeNeighborhoodEffects:{}}};
 for(let c=0;c<52;c++){ if(c===0&&mode!=='base'){for(const h in demo){const ratio=rent[h]/cm;const r=mode==='snap'?ratio:(mode==='half'?(1+ratio)/2:1);demo[h].education.funding=Math.round(per*r)}}
  sb.driftNeighborhoodEducation_(ctx,demo);}
 return demo;}
const b=run('base'),s=run('snap',13000),h=run('half',13000),f=run('flat',13000);
console.log('hood | rent ratio | funding now | quality now | +52 as today | +52 flat per child | +52 half rent-scaled | +52 full rent-scaled');
nd.slice().sort((a,b2)=>rent[b2.Neighborhood]-rent[a.Neighborhood]).forEach(r=>{const n=r.Neighborhood;console.log([n,(rent[n]/cm).toFixed(2),r.Funding,r.SchoolQualityIndex,b[n].education.quality,f[n].education.quality,h[n].education.quality,s[n].education.quality].join(' | '))});
