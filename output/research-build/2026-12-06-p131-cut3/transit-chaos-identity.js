// pipeline.131 Cut 3 — transit's chaos read moved to the kit parser: prove the transit slice's chaos facts, its
// `chaos` extra and its people are identical, old inline reader vs new, on every summary on disk (C113–C118 each put in
// as world_summary_c118 over the C118 dump). usage: node transit-chaos-identity.js
const S = '/tmp/claude-0/-root-GodWorld/b9ebfac0-5046-430c-9e65-ef8b3c924f90/scratchpad';
const WT = '/root/GodWorld/.claude/worktrees/agent-a2baf998f529c4214';
const K = require(WT + '/scripts/beatSliceKit.js');
const OLD = require(S + '/oldTransit.js');   // git show HEAD:scripts/buildTransitSlice.js, kit path made absolute
const NEW = require(WT + '/scripts/buildTransitSlice.js');
let bad = 0;
for (const c of [113, 114, 115, 116, 117, 118]) {
  const root = S + '/tr' + c;
  const o = K.wire(OLD.SEAT).build(118, { root }), n = K.wire(NEW.SEAT).build(118, { root });
  const pick = (s) => JSON.stringify({ f: s.facts.filter((f) => /chaos car/i.test(f.text)), chaos: s.chaos, people: s.citizens.map((p) => p.popid + p.profile), ptr: s.pointers });
  const same = pick(o) === pick(n);
  if (!same) bad++;
  console.log('summary C' + c + ': ' + (same ? 'IDENTICAL' : 'DIFF') + ' — transit chaos rows ' + o.chaos.length + ', chaos fact lines ' + o.facts.filter((f) => /chaos car/i.test(f.text)).length);
}
process.exit(bad ? 1 : 0);
