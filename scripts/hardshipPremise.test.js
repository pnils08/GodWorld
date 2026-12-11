/** engine.381 — the gap log's hardship-premise class reads one cycle's beats and slices, names where each line came from. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { auditHardshipPremise, premiseHits } = require('./hardshipPremise');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-'));
fs.mkdirSync(path.join(root, 'output', 'beats'), { recursive: true });
fs.mkdirSync(path.join(root, 'output', 'slices', 'c120'), { recursive: true });
const jl = (rows) => rows.map((r) => JSON.stringify(r)).join('\n') + '\n';
fs.writeFileSync(path.join(root, 'output', 'beats', 'Story_Hook_Deck.jsonl'), jl([
  { Cycle: '120', HookType: 'HOUSING_PRESSURE_HIGH', Description: 'Downtown housing pressure at 10/10: rents climbing' },
  { Cycle: '119', HookType: 'MASS_EXODUS', Description: '8 residents in Fruitvale planning to leave for a better household-income fit' },
  { Cycle: '120', HookType: 'NEIGHBORHOOD_BOOM', Description: 'Downtown boom sustained — the block everyone wants onto' },
]));
fs.writeFileSync(path.join(root, 'output', 'slices', 'c120', 'maria-keen.md'), 'Rents are high, and households are stretching to stay.\n- a question they carry: \u201cWill the county fund the anti-displacement fund?\u201d\n');

let n = 0;
// a citizen's own quoted question is theirs: not counted

const hits = premiseHits(120, root);
assert.strictEqual(hits.length, 1, JSON.stringify(hits)); n++;
assert.strictEqual(hits[0].where, 'slices/c120/maria-keen.md'); n++;
// another cycle's row never counts, and the clean hook lines are not hits
assert.ok(!hits.some((h) => /planning to leave/.test(h.text))); n++;
const f = auditHardshipPremise(120, root);
assert.strictEqual(f.length, 1); n++;
assert.strictEqual(f[0].class, 'hardship-premise'); n++;
assert.ok(/slices\/c120\/maria-keen\.md 1/.test(f[0].diagnosis), f[0].diagnosis); n++;
assert.deepStrictEqual(auditHardshipPremise(121, root), []); n++;   // a clean cycle files nothing
assert.deepStrictEqual(auditHardshipPremise(119, root).length, 1); n++;
fs.rmSync(root, { recursive: true, force: true });
console.log('hardshipPremise: ' + n + ' checks passed');
