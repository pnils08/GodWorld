require('/root/GodWorld/lib/env');
const fs=require('fs'), vm=require('vm');
const sheets=require('/root/GodWorld/lib/sheets');
const St=require('/root/GodWorld/scripts/undockedStandings');
(async()=>{
  const feed=await sheets.getSheetData('Undocked_Feed');
  const cfg=await sheets.getSheetAsObjects('World_Config');
  const g=k=>{const r=cfg.find(r=>String(r.Key)===k);return r?r.Value:undefined};
  const cycle=Number(g('cycleCount')), K=g('undockedGamePointsFrom');
  console.log('cycle',cycle,'K',K,'feed rows',feed.length-1);
  fs.writeFileSync('feed.json',JSON.stringify(feed));
  const h=feed[0]; const iT=h.indexOf('TargetCycle'), iP=h.indexOf('PointsDelta'), iS=h.indexOf('PointsShare');
  const byT={}; let differ=0;
  for(const r of feed.slice(1)){byT[r[iT]]=(byT[r[iT]]||0)+1; if(iS>=0 && r[iS]!=='' && String(r[iS])!==String(r[iP])) differ++;}
  console.log('rows by TargetCycle (last 4):',Object.entries(byT).slice(-4),'share!=delta rows:',differ, 'hasShare',iS>=0);
  const src=fs.readFileSync('/root/GodWorld/phase02-world-state/loadEventContentLedger.js','utf8');
  const ctxv={Logger:{log:()=>{}}}; vm.createContext(ctxv); vm.runInContext(src,ctxv);
  for (const c of [cycle, cycle+1]) {
    const ctx={summary:{cycle:c},config:{cycleCount:c,undockedGamePointsFrom:K},ss:{getSheetByName:()=>({getDataRange:()=>({getValues:()=>feed})})}};
    ctxv.ctx=ctx; vm.runInContext('loadUndockedFeed_(ctx)',ctxv);
    const rows=St.compute(feed,{gameFrom:Number(K),cycle:c});
    const top=rows[0];
    console.log('cycle',c,'engine leader',ctx.summary.undockedBoard.leaderPopId,ctx.summary.undockedBoard.leaderPoints,'| standings #1',top[1],top[4],'led',top[10],'streak',top[11],'lastAired',top[9]);
  }
  const rows=St.compute(feed,{gameFrom:Number(K),cycle});
  console.log('standings rows with lastAired>cycle:',rows.filter(r=>r[9]>cycle).map(r=>r[2]+' '+r[9]).join(', '));
  const ledTotal=rows.reduce((a,r)=>a+r[10],0); console.log('sum CyclesLed',ledTotal,'distinct aired cycles',Object.keys(byT).length, 'cycles >',cycle,':',Object.keys(byT).filter(t=>t>cycle));
})().catch(e=>{console.error(e);process.exit(1)});
