// engine.390 columns bench readback (read-only, SANDBOX 1004): ledger/archive width + contract, new columns empty,
// archive rows of the fired Cycle under the right headers, Engine_Errors count.  node read.js <label>
require('/root/GodWorld/lib/env');
process.env.GODWORLD_SHEET_ID = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
const { getSheetData } = require('/root/GodWorld/lib/sheets');
const { citizenArchiveHeaders_ } = require('/root/GodWorld/utilities/archiveCitizenExits.js');
(async () => {
  const L = await getSheetData('Simulation_Ledger'), A = await getSheetData('Citizen_Archive'), E = await getSheetData('Engine_Errors');
  const W = await getSheetData('World_Config'); const cyc = (W.find(r => r[0] === 'cycleCount') || [])[1];
  const h = L[0], a = A[0], iU = h.indexOf('UnemployedSinceCycle'), iP = h.indexOf('LastPay');
  const filled = L.slice(1).filter(r => String(r[iU] == null ? '' : r[iU]) !== '' || String(r[iP] == null ? '' : r[iP]) !== '').length;
  const iEC = a.indexOf('ExitCycle'), iAR = a.indexOf('ArchiveReason'), iPop = a.indexOf('POPID');
  const recent = A.slice(1).filter(r => Number(r[iEC]) === Number(cyc)).map(r => ({ pop: r[iPop], reason: r[iAR], exitCycle: r[iEC], unemp: r[a.indexOf('UnemployedSinceCycle')], lastPay: r[a.indexOf('LastPay')], former: r[a.indexOf('FormerEmployerBizId')] }));
  console.log(JSON.stringify({ label: process.argv[2], cycleCount: cyc, ledgerCols: h.length, last2: h.slice(-2), archiveCols: a.length,
    contract: JSON.stringify(a) === JSON.stringify(citizenArchiveHeaders_(h)), newColsFilledRows: filled, archiveRows: A.length - 1,
    archivedThisCycle: recent, engineErrors: E.length - 1, eeLast: E.slice(-2).map(r => r.slice(0, 3)) }));
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
