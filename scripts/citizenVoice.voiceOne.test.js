'use strict';
// infrastructure.21 Task 2 cut 1, agy diff review #3: voiceOne's branches end to end with every read, write and model
// call stubbed — the woke branch (D5: 480 / 0.85 / the memory search), the evidence-bound branch (D6: 0.25 / no search /
// the JSON envelope kept), a plain ask (D10), a supplied line (preText: no voice), and the record path carrying the
// answering model to the page doc (D11), never to Reflection_Intake. The perception readers are replaced on the shared
// lib modules before citizenVoice loads (it destructures some at load); https.request is replaced: no network, no model,
// no key, no sheet or page write. (This worktree has no logs/ directory, so the tension save writes nothing.)
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const https = require('https');
const { EventEmitter } = require('events');

const W = require('/root/GodWorld/lib/wakePerception');
const P = require('/root/GodWorld/lib/citizenWakePrompt');
const R = require('/root/GodWorld/lib/resonanceRecall');
const dials = require('/root/GodWorld/lib/citizenDials');
const classifier = require('/root/GodWorld/lib/reflectionClassifier');
const page = require('/root/GodWorld/lib/citizenPage');
const sheets = require('/root/GodWorld/lib/sheets');
const citizenModel = require('../lib/citizenModel');

const kept = [];
function swap(obj, name, fn) { kept.push([obj, name, obj[name]]); obj[name] = fn; }
swap(W, 'coResidents', async () => []);
swap(W, 'loadSportsSlice', async () => '');
swap(W, 'loadLifeArc', async () => '');
swap(W, 'loadBonds', async () => ({ line: '', pairs: [] }));
swap(W, 'loadFamily', async () => '');
swap(W, 'loadHealthState', async () => '');
swap(W, 'loadNeighborhoodTexture', () => '');
swap(W, 'loadOwnPageReadback', async () => ({ block: '' }));
swap(W, 'loadOwnFeedLines', () => ({ block: '' }));
swap(W, 'loadOfficeHolders', async () => ({ byPop: {} }));
swap(W, 'loadCardAnchor', async () => '');
swap(W, 'loadVoiceTexture', () => '');
swap(W, 'dialTrajectory', () => '');
swap(W, 'renderStanding', () => '');
swap(W, 'stationLine', () => '');
swap(P, 'loadEditionSlice', () => '');
swap(P, 'buildVoicePrompts', (...a) => ({ system: 'WOKE SYSTEM', user: 'WOKE USER ' + a[17] }));
swap(R, 'tensionCandidates', () => []);
swap(R, 'unlivedCandidates', () => []);
swap(dials, 'disposition', () => 'steady');
const pageDocs = [], intakeRows = [];
swap(classifier, 'classifyTripleReflection_', async () => ({ event: 'Personal', affect: 'Calm' }));
swap(page, 'ensurePagePointer_', async () => ({ tag: 'cp-POP-00042' }));
swap(page, 'appendReflection_', async (pop, text, opts) => { pageDocs.push({ pop, text, opts }); return { id: 'doc-1' }; });
swap(sheets, 'appendRows', async (tab, rows) => { intakeRows.push({ tab, rows }); return {}; });

const savedClass = process.env.GODWORLD_OR_CLASS; delete process.env.GODWORLD_OR_CLASS;
const keepArgv = process.argv;
process.argv = [keepArgv[0], path.join(__dirname, 'citizenVoice.js')];   // no --model, no --cls, no --reporter-morning
delete require.cache[require.resolve('./citizenVoice')];
const cv = require('./citizenVoice');
process.argv = keepArgv;

test.after(() => { for (const [obj, name, fn] of kept.reverse()) obj[name] = fn; if (savedClass != null) process.env.GODWORLD_OR_CLASS = savedClass; });

const C = { popId: 'POP-00042', name: 'Ana Ruiz', age: 40, occ: 'Baker', nh: 'Fruitvale', life: '- baked for the block party', lifeLines: [], cur: {}, baseDials: {} };
function stubHttps(content) {
  const real = https.request; const sent = [];
  https.request = (opts, cb) => {
    const req = new EventEmitter();
    req.setTimeout = () => {}; req.destroy = () => {};
    req.write = (p) => sent.push(JSON.parse(p));
    req.end = () => setImmediate(() => { const res = new EventEmitter(); res.statusCode = 200; cb(res);
      res.emit('data', JSON.stringify({ choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }], usage: { prompt_tokens: 20, completion_tokens: 10 } })); res.emit('end'); });
    return req;
  };
  return { sent, restore: () => { https.request = real; } };
}
function quiet(fn) { const e = console.error, l = console.log; const out = []; console.error = () => {}; console.log = (...a) => out.push(a.join(' '));
  return Promise.resolve().then(fn).finally(() => { console.error = e; console.log = l; }).then((r) => ({ r, out })); }
const own = citizenModel.modelsFor('POP-00042')[0];

test('D5: the woke branch (a seat-file interview) wakes as the cron does — 480, 0.85, the memory search, the citizen\'s own model, W2', async () => {
  const h = stubHttps('I was there when it opened.');
  try {
    const { r, out } = await quiet(() => cv.voiceOne([C], 'POP-00042', 'ask', { cycle: null, maxTokens: 800, interviewMode: true, evidenceBound: true, ownWake: { question: 'What did you see?', reporter: 'Kai Marston' }, record: false, dry: false }));
    assert.equal(h.sent.length, 1);
    const b = h.sent[0];
    assert.equal(b.model, own); assert.equal(b.user, 'godworld-W2');
    assert.equal(b.max_tokens, 480); assert.equal(b.temperature, 0.85);
    assert.equal(b.tools[0].function.name, 'search_my_memory');
    assert.equal(b.messages[0].content, 'WOKE SYSTEM'); assert.match(b.messages[1].content, /Kai Marston from the Bay Tribune asks you: "What did you see\?"/);
    assert.equal(r.text, 'I was there when it opened.'); assert.equal(r.model, own); assert.equal(r.recorded, false);
    assert.deepEqual(out, [], 'nothing on stdout');
  } finally { h.restore(); }
});

test('D6: the evidence-bound branch — 0.25, no memory search, the caller\'s cap, the JSON envelope returned whole', async () => {
  const env = '{"answer":"quote","quote":"The line went around the block.","basis":"lived-context"}';
  const h = stubHttps(env);
  try {
    const { r } = await quiet(() => cv.voiceOne([C], 'POP-00042', 'packet ask', { cycle: null, maxTokens: 800, interviewMode: true, evidenceBound: true, livedContextAllowed: true, record: false, dry: false }));
    const b = h.sent[0];
    assert.equal(b.model, own); assert.equal(b.temperature, 0.25); assert.equal(b.max_tokens, 800); assert.ok(!('tools' in b));
    assert.equal(r.text, env, 'the envelope is the return value, as the desk parses it');
    assert.equal(r.spoken, 'The line went around the block.');
  } finally { h.restore(); }
});

test('D10: a plain ask (no packet) is the citizen speaking — 0.85, the memory search, the caller\'s cap', async () => {
  const h = stubHttps('Rents on my block? Steady, far as I know.');
  try {
    const { r } = await quiet(() => cv.voiceOne([C], 'POP-00042', 'Write a short letter.', { cycle: null, maxTokens: 260, record: false, dry: false }));
    const b = h.sent[0];
    assert.equal(b.model, own); assert.equal(b.temperature, 0.85); assert.equal(b.max_tokens, 260); assert.ok(Array.isArray(b.tools));
    assert.equal(r.model, own);
  } finally { h.restore(); }
});

test('preText: a supplied line is recorded with no voice and no model', async () => {
  const h = stubHttps('never');
  pageDocs.length = 0; intakeRows.length = 0;
  try {
    const { r } = await quiet(() => cv.voiceOne([C], 'POP-00042', 'You filed a story for the Tribune: X', { cycle: 120, maxTokens: 60, record: true, dry: false, preText: 'filed: X', preKind: 'filed' }));
    assert.equal(h.sent.length, 0); assert.equal(r.text, 'filed: X'); assert.equal(r.model, null);
    assert.equal(pageDocs.length, 1); assert.ok(!('model' in pageDocs[0].opts.extra), 'no model key on a supplied line');
  } finally { h.restore(); }
});

test('D11: the record path — the answering model rides the page doc; the Reflection_Intake row stays 11 columns with no model', async () => {
  const h = stubHttps('{"answer":"quote","quote":"We stayed till close.","basis":"lived-context"}');
  pageDocs.length = 0; intakeRows.length = 0;
  try {
    const { r } = await quiet(() => cv.voiceOne([C], 'POP-00042', 'packet ask', { cycle: 120, maxTokens: 800, interviewMode: true, evidenceBound: true, livedContextAllowed: true, record: true, dry: false }));
    assert.equal(r.recorded, true);
    assert.equal(pageDocs[0].text, 'We stayed till close.');
    assert.equal(pageDocs[0].opts.extra.model, own);
    assert.equal(intakeRows.length, 1); assert.equal(intakeRows[0].tab, 'Reflection_Intake');
    assert.equal(intakeRows[0].rows[0].length, 11); assert.ok(!intakeRows[0].rows[0].includes(own));
  } finally { h.restore(); }
});
