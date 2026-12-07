// civic.52 (builder 2026-12-07: "City hall runs before the cycle"). The city hall labelled K reads Cycle K's results.
// Before the cutover it ran right after fire K, so the week after fire K read decisions fire K had not run, and the
// office week filed under K waited for the close of K+1. From the cutover it runs at the end of week K, before fire
// K+1: it folds the office week just filed (K), and the week after fire K+1 reads hall K — the one that fire ran.
// Nothing the hall writes to the sheet changes: the engine already reads chain K's stamps at fire K+1
// (civicInitiativeEngine.js "the chain for Cycle N always runs after fire N" — and before fire N+1).
//
// CUTOVER = the first hall that runs before the next fire. Hall c119 ran after the C119 fire (old order) and fed C120;
// hall c120 runs Sun 2026-12-20 before the C121 fire.
const CUTOVER = 120;

// The office week (moves_c{W}, weekday statements of week W) a close for hall K folds and its directive reads.
function closeWeek(K) {
  K = Number(K);
  return K >= CUTOVER ? K : K - 1;
}

// The hall whose decisions the fire of `cycle` ran — what a reader during the week after that fire should read.
// Old order: hall `cycle` ran right after the fire (the week read it, unrun). New order: hall cycle-1 ran before it.
function hallFedInto(cycle) {
  cycle = Number(cycle);
  return cycle >= CUTOVER ? cycle - 1 : cycle;
}

module.exports = { CUTOVER, closeWeek, hallFedInto };
