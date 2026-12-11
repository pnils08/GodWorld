require('/root/GodWorld/lib/env'); const S=require('/root/GodWorld/lib/sheets'); const fs=require('fs'); const vm=require('vm');
const src=fs.readFileSync('/root/GodWorld/phase05-citizens/migrationTrackingEngine.js','utf8');
const ctx={}; vm.createContext(ctx); vm.runInContext(src+'\nthis.scoreHoodFit_=scoreHoodFit_; this.RELOCATION=RELOCATION;', ctx);
(async()=>{ const m=await S.getSheetAsObjects('Neighborhood_Map'); const out=[];
 for (const r of m) { const rent=+r.MedianRent||0, inc=+r.MedianIncome||0; if (!r.Neighborhood||rent<=0||inc<=0) continue;
   const hood={trajectory:String(r.NeighborhoodTrajectory||'steady').toLowerCase(), pressure:+r.HousingPressure||0, rent, income:inc};
   for (const income of [28500000, 100000]) { const f=ctx.scoreHoodFit_(income,hood); out.push({income, hood:r.Neighborhood, score:+f.score.toFixed(3), traj:hood.trajectory, press:hood.pressure, rent, medInc:inc}); } }
 for (const income of [28500000,100000]) { const s=out.filter(o=>o.income===income).sort((a,b)=>b.score-a.score); console.log('income', income, 'top 6:'); s.slice(0,6).forEach(o=>console.log('  ', o.hood.padEnd(22), o.score, o.traj, 'pressure', o.press, 'rent', o.rent, 'medianIncome', o.medInc)); }
})();
