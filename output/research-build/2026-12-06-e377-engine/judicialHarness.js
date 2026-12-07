// engine.377 agy fold F1: an arrest receipt cut in Phase 4 (priorStatus Active) for a citizen Phase5-Generational
// retired the same Cycle. Phase 10 builds the case row from the receipt, so the receipt must carry Retired.
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(process.env.JL || path.join(__dirname, '../../../phase05-citizens/judicialLifecycle.js'), 'utf8');
const sb = { seededRngFor_: () => () => 0.5, console, Logger: { log() {} }, module: { exports: {} } };
vm.createContext(sb); vm.runInContext(src, sb);
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x ? ' ' + x : '')); } };
const CASE_HEADER = ['CaseId','POPID','Name','Neighborhood','ChargeCause','ChargeGravity','EntryType','OpenCycle','ArrestCycle','DecisionCycle','StatusNow','LastTransitionCycle','HeldUntilCycle','ResolveCycle','Outcome','CyclesHeld','PriorStatus','SourceSystem','SourceEventId','TransferToId','Counterparty'];
const LH = ['POPID','First','Last','Status','StatusStartCycle','ClockMode','BirthYear','Income','NetWorth','DebtLevel','LifeHistory','Tier'];
function run(status) {
  const row = ['POP-90001','Test','Retiree',status,'',  'ENGINE', 1972, 90000, 100000, 0, '', 4];
  const receipt = { system:'judicial', kind:'intake', intakeType:'arrest', entryType:'arrest', sourceSystem:'patrol', sourceEventId:'ev-1',
    popId:'POP-90001', name:'Test Retiree', neighborhood:'Rockridge', cycle:120, chargeCause:'x', chargeGravity:'minor', priorStatus:'Active' };
  const ctx = { config: { judicialReleasedRate: 0.5, judicialDivertedRate: 0.25, judicialHeldRate: 0.25, investigationArrestRate: 0.1, judicialRepeatHeldMultiplier: 1, judicialDismissAfterCycles: 10 },
    summary: { absoluteCycle: 120, cycleId: 120, judicialEvents: [receipt] }, rng: () => 0.5,
    ledger: { headers: LH, rows: [row] },
    cache: { getData: (t) => t === 'Judicial_Ledger' ? { exists: true, values: [CASE_HEADER] } : { exists: false, values: [] } } };
  sb.runJudicialLifecycle_(ctx);
  return { row, receipt, kase: sb.openCaseFromReceipt_(receipt) };
}
{ const r = run('Retired');
  ok('retired the same Cycle: the receipt Phase 10 reads carries priorStatus Retired', r.receipt.priorStatus === 'Retired', r.receipt.priorStatus);
  ok('the case row built from it restores Retired', r.kase.PriorStatus === 'Retired', r.kase.PriorStatus);
  ok('custody still opens: Status detained', String(r.row[3]).toLowerCase() === 'detained', r.row[3]); }
{ const r = run('Active');
  ok('an Active arrestee keeps priorStatus Active (no change)', r.receipt.priorStatus === 'Active' && r.kase.PriorStatus === 'Active'); }
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
