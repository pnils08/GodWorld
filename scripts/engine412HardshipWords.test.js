#!/usr/bin/env node
// engine.412 (builder 2026-12-14): "Keep the event, drop the crisis words" — no weekly RENT_BURDEN_CRISIS hook, a
// dissolution's hook says the household broke up (no 'economic hardship'); "Take both out" — the household
// landlord's-notice line and the conduct 'check in the mail' line reach no one. The burden test and the dissolution roll stay.
const fs = require('fs'), path = require('path');
const R = rel => fs.readFileSync(path.resolve(__dirname, rel), 'utf8');
let pass = 0, fail = 0; const ok = (c, l) => { if (c) { pass++; console.log('  ok   ' + l); } else { fail++; console.log('  FAIL ' + l); } };
global.Logger = { log() {} };
const HF = R('../phase05-citizens/householdFormationEngine.js');
const F = new Function(HF + '\nreturn { generateHouseholdDissolvedHook_, detectHouseholdStress_, dissolveStressedHouseholds_ };')();
const hook = F.generateHouseholdDissolvedHook_({ householdId: 'HH-1', householdType: 'couple', neighborhood: 'West Oakland' });
ok(hook.hookType === 'HOUSEHOLD_DISSOLVED' && hook.description === 'Household broke up in West Oakland', 'the dissolution hook says the break-up: ' + hook.description);
ok(!/hardship|crisis|burden/i.test(JSON.stringify(hook)), 'no hardship / crisis / burden words on it');
const proc = HF.slice(HF.indexOf('function processHouseholdFormation_'), HF.indexOf('function processHouseholdFormation_') + 9000);
ok(!/hooks\.push\(generateRentBurdenHook_/.test(proc), 'processHouseholdFormation_ pushes no RENT_BURDEN_CRISIS hook');
ok(/var dissolved = dissolveStressedHouseholds_\(ctx, stressedHouseholds, cycle, rng\)/.test(proc) && /detectHouseholdStress_\(/.test(proc), 'the burden test and the dissolution roll still run');
ok(!/landlord's notice on the door/.test(R('../phase05-citizens/generateCitizensEvents.js')), 'the landlord\'s-notice household line is gone');
ok(!/told the landlord the check was already in the mail/.test(R('../phase05-citizens/runConductEngine.js')), 'the check-in-the-mail conduct line is gone');
console.log(`\nengine412HardshipWords: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
