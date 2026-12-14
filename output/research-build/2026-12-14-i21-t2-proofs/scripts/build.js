// i21-t2 cut-1 proofs: builds the input files for each run into OUT/inputs/. Offline (reads the snapshot and Tanya's
// saved C118 asks; writes only into OUT).
const fs = require('fs'), path = require('path');
const WT = '/root/GodWorld/.claude/worktrees/agent-a76ded3a3216bdaad';
const OUT = path.join(WT, 'output/research-build/2026-12-14-i21-t2-proofs');
const IN = path.join(OUT, 'inputs');
fs.mkdirSync(IN, { recursive: true });
const V2 = require(path.join(WT, 'scripts/livedExperiencePacketV2'));
const IC = require(path.join(WT, 'scripts/newsroomInterviewContract'));
const REPORT_SLOT = 'meta-llama/llama-4-maverick';   // what cron-desk-run still sends as entry.model (the report slot) — must be ignored
const write = (name, v) => fs.writeFileSync(path.join(IN, name), JSON.stringify(v, null, 2));

// one citizen per pool model (pick.js): POPID, model, the question asked from their own week
const PICKS = [
  ['POP-00045', 'deepseek/deepseek-v4.1-flash-1017', 'You played catch with Kelvon Ochoa until it got too dark to see the ball. What was that evening like?'],
  ['POP-00028', 'tencent/hy4-flash', 'You found the estuary promenade busier than usual one evening. What did you notice out there?'],
  ['POP-00048', 'qwen/qwen3.8-flash', 'You had dinner with Iris Baron at Miso Metro. What did the two of you talk about?'],
  ['POP-00002', 'z-ai/glm-5.3-flash', 'You saw an OARI team quietly de-escalate something on your corner. What did you see?'],
  ['POP-00023', 'thinkingmachines/inkling-2-small', 'You drove the church van for the senior trip. What was the ride like?'],
  ['POP-00020', 'minimax/minimax-m3.1-flash', 'You stood by the bar at Warehouse Nine Brewing during the DJ set. What was the night like?'],
];
fs.writeFileSync(path.join(IN, 'picks.json'), JSON.stringify(PICKS, null, 2));

// (a) the woke / own-life interview as cron-desk-run's seat-file branch sends it (cron-desk-run.js ~:560-575): the packet
// fields, ownWake { reporter, question }, the report slot as entry.model, maxTokens 800 (PACKET_ACTIVE). record off.
const tanya = JSON.parse(fs.readFileSync('/root/GodWorld/output/cron-compare/sports_c118_tanya-cruz_packet-v2_asks.json', 'utf8'));
for (const [pop, , question] of PICKS) {
  write('woke_' + pop + '.json', [{ pop, ask: 'Tanya Cruz, Bay Tribune, asks: ' + question, evidenceBound: true, interviewMode: true,
    livedContextAllowed: false, ownLife: true, ownWake: { reporter: 'Tanya Cruz', question }, model: REPORT_SLOT, record: false, maxTokens: 800 }]);
}

// (b) evidence-bound: Tanya Cruz's C118 asks as saved (record off; the cap today's desk passes, 800), and for the three
// models her four citizens do not reach, a two-fact packet built from her packet's shape on the picked citizen's own week.
tanya.forEach((e, i) => write('ev_tanya_' + e.pop + '.json', [Object.assign({}, e, { record: false, maxTokens: 800 })]));
const rows = fs.readFileSync('/root/GodWorld/output/simulation_ledger_snapshot.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
const base = tanya[3].inputPacket;
for (const [pop, model, question] of PICKS.filter((p) => ['qwen/qwen3.8-flash', 'z-ai/glm-5.3-flash', 'minimax/minimax-m3.1-flash'].includes(p[1]))) {
  const r = rows.find((x) => x.POPID === pop);
  const lines = String(r.LifeHistory).split('\n').filter((l) => /^Y\dC\d+/.test(l)).slice(-3).map((l) => l.replace(/^Y\dC\d+ — \[[^\]]*\]\s*/, '').trim());
  const p = JSON.parse(JSON.stringify(base));
  p.actor = { id: pop, name: r.Name, role: String(r.RoleType).replace(/\n/g, ' '), desk: null };
  p.task.question = question + ' Speak from your life. If the question assumes something that has not happened to you, say so plainly. Do not add a concrete example, object, event, or rumor that is not in the Packet.';
  p.signal = { kind: 'neighborhood-signal', hood: r.Neighborhood, focus: 'a resident\'s week in ' + r.Neighborhood, src: 'simulation_ledger LifeHistory' };
  const facts = lines.slice(0, 2).map((t, k) => ({ t: 'FACT', text: r.Name + ' ' + t + '.', src: 'simulation_ledger LifeHistory', id: 'F-proof' + k + pop.slice(-5) }));
  p.known = [{ t: 'FACT', text: 'Current cycle: C120', src: 'proof', id: 'F-proofcycle' }].concat(facts);
  p.exposure = { basis: ['lived-event'], self: r.Name + ' — ' + p.actor.role, evidence: facts.map((f) => ({ id: 'EV-' + f.id.slice(2), src: f.src, text: f.text })), editorialTarget: false };
  let prepared = p;
  try { prepared = IC.prepareInterviewPacket(p); } catch (e) { console.log('prepareInterviewPacket refused the built packet for ' + pop + ': ' + e.message + ' — used as built'); }
  write('ev_built_' + pop + '.json', [{ pop, ask: V2.prompt(prepared), packetContract: 'LEP/2', inputPacket: prepared, evidenceBound: true,
    interviewMode: IC.isInterviewPacket(prepared), livedContextAllowed: IC.hasLivedEvidence(prepared), ownLife: IC.isOwnLifePacket(prepared),
    model: REPORT_SLOT, record: false, maxTokens: 800 }]);
  console.log(pop, model, 'interviewMode=' + IC.isInterviewPacket(prepared), 'lived=' + IC.hasLivedEvidence(prepared), 'facts:', facts.map((f) => f.text).join(' / '));
}

// (d) the timing batch: the six picked citizens' own-life interviews in one --batch
write('batch6.json', PICKS.map(([pop, , question]) => ({ pop, ask: 'Tanya Cruz, Bay Tribune, asks: ' + question, evidenceBound: true, interviewMode: true,
  livedContextAllowed: false, ownLife: true, ownWake: { reporter: 'Tanya Cruz', question }, model: REPORT_SLOT, record: false, maxTokens: 800 })));
console.log('inputs ->', IN, fs.readdirSync(IN).join(' '));
