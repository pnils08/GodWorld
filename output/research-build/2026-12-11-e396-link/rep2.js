// agy's target as written: medQ + 2.5(ratio-1) - 0.2(p-medP) - 0.5(crimeRel-1); q approaches it by pull 0.02, capped 0.1/Cycle
const fs=require('fs'),vm=require('vm');const R='/root/GodWorld/';
const jl=f=>fs.readFileSync(R+f,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l));
const sb={Logger:{log(){}},console};vm.createContext(sb);
vm.runInContext(fs.readFileSync(R+'phase03-population/updateNeighborhoodDemographics.js','utf8'),sb);
const nm=jl('output/beats/Neighborhood_Map.jsonl'),nd=jl('output/beats/Neighborhood_Demographics.jsonl'),cr=jl('output/beats/Crime_Metrics.jsonl');
const nState={};nm.forEach(r=>nState[r.Neighborhood]={housingPressure:+r.HousingPressure,crimeIndex:+r.CrimeIndex,medianRent:+r.MedianRent});
const by={};cr.forEach(r=>by[r.Neighborhood]={propertyLevel:+r.PropertyLevel,violentLevel:+r.ViolentLevel});
const ratios=sb.schoolRentRatios_({summary:{neighborhoodState:nState}});
const med=a=>{a=a.slice().sort((x,y)=>x-y);const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const hoods=nd.map(r=>r.Neighborhood);
const pOf=(h,z)=>z?0:nState[h].housingPressure;const cOf=(h,z)=>{if(z)return 0;const c=by[h];return c?((+c.propertyLevel||0)+(+c.violentLevel||0))/2:nState[h].crimeIndex;};
const q0={};nd.forEach(r=>q0[r.Neighborhood]=+r.SchoolQualityIndex);const medQ0=med(Object.values(q0));
function run(n,frozen,zero){const q=Object.assign({},q0);
 for(let c=0;c<n;c++){const mp=med(hoods.map(h=>pOf(h,zero))),mc=med(hoods.map(h=>cOf(h,zero))),mq=frozen?medQ0:med(Object.values(q));
  const nq={};for(const h of hoods){const cr=mc>0?cOf(h,zero)/mc:1;
   const T=mq+2.5*(ratios[h]-1)-0.2*(pOf(h,zero)-mp)-0.5*(cr-1);
   nq[h]=Math.round(cl(q[h]+cl(0.02*(T-q[h]),-0.1,0.1),1,10)*100)/100;}Object.assign(q,nq);}
 return q;}
const A={f1:run(52,1,0),f10:run(520,1,0),r1:run(52,0,0),r10:run(520,0,0),z10:run(520,0,1)};
console.log('medQ C119',medQ0);
console.log('hood\trent x\tpress\tnow\tfixed1y\tfixed10y\treread1y\treread10y\tno-press-reread10y');
hoods.slice().sort((a,b)=>ratios[b]-ratios[a]).forEach(h=>console.log([h,ratios[h].toFixed(2),nState[h].housingPressure,q0[h],...['f1','f10','r1','r10','z10'].map(k=>A[k][h].toFixed(2))].join('\t')));
for(const k in A)console.log(k,'median',med(Object.values(A[k])).toFixed(2),'under3',Object.values(A[k]).filter(v=>v<3).length);
