// link-on with pressure+crime exactly as the live drift (step-capped causes), funding cause removed,
// level = C119 median quality + k*(ratio-1), k fitted (least squares) from C119 quality vs rent ratio. Live drift for link-off.
const fs=require('fs'),vm=require('vm');const R='/root/GodWorld/';process.chdir(__dirname);
const jl=f=>fs.readFileSync(R+f,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l));
const sb={Logger:{log(){}},console};vm.createContext(sb);
vm.runInContext(fs.readFileSync(R+'phase03-population/updateNeighborhoodDemographics.js','utf8'),sb);
const nm=jl('output/beats/Neighborhood_Map.jsonl'),nd=jl('output/beats/Neighborhood_Demographics.jsonl'),cr=jl('output/beats/Crime_Metrics.jsonl');
const SEED={schoolPressureWeight:0.2,schoolFundingWeight:2,schoolInitiativeWeight:10,schoolFundingFloor:1,schoolFullFundingPerChild:0};
const nState={};nm.forEach(r=>nState[r.Neighborhood]={housingPressure:+r.HousingPressure,crimeIndex:+r.CrimeIndex,medianRent:+r.MedianRent});
const by={};cr.forEach(r=>by[r.Neighborhood]={propertyLevel:+r.PropertyLevel,violentLevel:+r.ViolentLevel});
const mk=()=>({config:Object.assign({},SEED),summary:{neighborhoodState:nState,crimeMetrics:{byNeighborhood:by},initiativeNeighborhoodEffects:{}}});
const ratios=sb.schoolRentRatios_(mk());
const med=a=>{a=a.slice().sort((x,y)=>x-y);const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));const hoods=nd.map(r=>r.Neighborhood);
const q0={};nd.forEach(r=>q0[r.Neighborhood]=+r.SchoolQualityIndex);const C=med(Object.values(q0));
// OLS slope of quality on ratio
const xs=hoods.map(h=>ratios[h]),ys=hoods.map(h=>q0[h]);const mx=xs.reduce((a,b)=>a+b)/xs.length,my=ys.reduce((a,b)=>a+b)/ys.length;
let sxy=0,sxx=0;xs.forEach((x,i)=>{sxy+=(x-mx)*(ys[i]-my);sxx+=(x-mx)**2;});const k=sxy/sxx;
const r2=Math.pow(sxy,2)/(sxx*ys.reduce((a,y)=>a+(y-my)**2,0));
console.log('centre',C,'fitted slope',k.toFixed(3),'r2',r2.toFixed(2));
const fresh=()=>{const d={};nd.forEach(r=>d[r.Neighborhood]={students:+r.Students,education:{quality:+r.SchoolQualityIndex,gradRate:+r.GraduationRate,readiness:+r.CollegeReadinessRate,teacher:+r.TeacherQuality,funding:+r.Funding}});return d;};
const pOf=h=>nState[h].housingPressure;const cOf=h=>{const c=by[h];return c?((+c.propertyLevel||0)+(+c.violentLevel||0))/2:nState[h].crimeIndex;};
function linkOn(n){const q=Object.assign({},q0);const mp=med(hoods.map(pOf)),mc=med(hoods.map(cOf));
 for(let c=0;c<n;c++){for(const h of hoods){const sum=-(pOf(h)-mp)*0.2-((mc>0?cOf(h)/mc:1)-1);const L=C+k*(ratios[h]-1);
  q[h]=Math.round(cl(q[h]+cl(0.1*sum,-0.1,0.1)+0.02*(L-q[h]),1,10)*100)/100;}}return q;}
function linkOff(n){const d=fresh();for(let c=0;c<n;c++)sb.driftNeighborhoodEducation_(mk(),d);const q={};for(const h of hoods)q[h]=d[h].education.quality;return q;}
const A={off1:linkOff(52),on1:linkOn(52),off10:linkOff(520),on10:linkOn(520)};
console.log('hood\trent x\tpress\tcrimeRel\tnow\toff1y\ton1y\toff10y\ton10y');
const mc=med(hoods.map(cOf));
hoods.slice().sort((a,b)=>ratios[b]-ratios[a]).forEach(h=>console.log([h,ratios[h].toFixed(2),pOf(h),(mc>0?cOf(h)/mc:1).toFixed(2),q0[h],...['off1','on1','off10','on10'].map(x=>A[x][h].toFixed(2))].join('\t')));
for(const x in A)console.log(x,'under3',Object.values(A[x]).filter(v=>v<3).length);
fs.writeFileSync('rep3.json',JSON.stringify({ratios,q0,pressure:Object.fromEntries(hoods.map(h=>[h,pOf(h)])),A,C,k}));
