#!/bin/bash
# civic.56 bench plant (SANDBOX 1004 only): before the C<N> fire — at N=121 the conversion runner on the bench; every week, a
# seat's work on INIT-003 (D3) and INIT-007 (D5) stamped LastWorkCycle N, as the weekday fold stamps the closing Cycle.
set -euo pipefail
N=${1:?cycle}; BENCH=1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA
cd /root/GodWorld
if [ "$N" = 121 ]; then node output/engine-sheet/2026-09-22-convertInitiativeStages.js --sheet-id=$BENCH --cycle=121 --apply | grep -E "WROTE|readback INIT-00[37]|→" | cut -c1-200; fi
node -e "
require('/root/GodWorld/lib/env'); process.env.GODWORLD_SHEET_ID='$BENCH';
const s=require('/root/GodWorld/lib/sheets');
(async()=>{ const c=await s.getClient(); const t=(await c.spreadsheets.get({spreadsheetId:'$BENCH',fields:'properties.title'})).data.properties.title; if(t!=='Sandox_104_c109-live_Simulation_Narrative') throw new Error('title '+t);
 const rows=await s.getSheetAsObjects('Initiative_Tracker'); let ok=0;
 for (const [id,seat] of [['INIT-003','civic-office-council-d3'],['INIT-007','civic-office-council-d5']]) { const i=rows.findIndex(r=>r.InitiativeID===id); await s.updateRowFields('Initiative_Tracker', i+2, { LastWorkCycle: $N, LastWorkSeat: seat });
  const b=(await s.getSheetAsObjects('Initiative_Tracker')).find(r=>r.InitiativeID===id); if (Number(b.LastWorkCycle)===$N && b.LastWorkSeat===seat && b.Stage==='Funded') ok++; console.log(id,'Stage',b.Stage,'phase',b.ImplementationPhase,'work',b.LastWorkCycle,b.LastWorkSeat,'MA',b.MayoralAction,b.MayoralActionCycle,'hold',b.StageHold); }
 console.log(ok===2?'PLANT OK':'PLANT FAIL'); })().catch(e=>{console.error('ERR',e.message);process.exit(1);});"
