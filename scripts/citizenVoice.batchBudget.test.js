'use strict';
// infrastructure.21 Task 2 cut 1 fold 2, re-cut on agy's diff review (2026-12-13 #1): a --batch ends inside the desk's
// 600 s kill (cron-desk-run.js execFileSync timeout 600000) — a 480 s wall from the process's start, each ask's speak
// deadline set at speak start as its share of what is left after a reserve for the time outside speak (reads, record).
// The voice is injected and the clock is fake: no network, no model, no sheet read.
const test = require('node:test');
const assert = require('node:assert/strict');
const cv = require('./citizenVoice');

function quietErr(fn) {
  const e = console.error; const lines = [];
  console.error = (...a) => lines.push(a.join(' '));
  return Promise.resolve().then(fn).finally(() => { console.error = e; }).then((r) => ({ r, lines }));
}
const asks = (n, extra) => Array.from({ length: n }, (_, i) => Object.assign({ pop: 'POP-0010' + i, ask: 'q' + i }, extra));
// a voice that spends plan(i).reads before the voice, then its share ('burn': all of it, then a timeout) or plan(i).speak,
// then plan(i).record — as voiceOne does: askClock.start() after the reads, end() when the voice returns or throws
function fakeVoice(clock, plan) {
  const seen = [], shares = [];
  let i = 0;
  const voiceOne = async (pool, pop, ask, o) => {
    const p = plan(i++); seen.push(o);
    clock.t += p.reads || 0;
    const share = o.askClock.start();
    shares.push(share);
    if (p.speak === 'burn') { clock.t += share; o.askClock.end(); const e = new Error('voice: no answer within ' + share / 1000 + ' s'); e.name = 'TimeoutError'; throw e; }
    clock.t += Math.min(p.speak, share); o.askClock.end();
    clock.t += p.record || 0;
    return { name: pop, text: 'said', disposition: 'calm', recorded: !!p.record, model: 'm/x' };
  };
  return { voiceOne, seen, shares };
}

test('the share and the reserve', () => {
  assert.equal(cv.BATCH_WALL_MS, 480000);
  assert.equal(cv.batchSpeakShare(480000, 30000, 0), 120000, 'never more than 120 s');
  assert.equal(cv.batchSpeakShare(300000, 30000, 3), 45000, '(300 - 30 x 4) / 4');
  assert.equal(cv.batchReserve([]), 30000);
  assert.equal(cv.batchReserve([20000, 20000]), 30000, 'at least 30 s');
  assert.equal(cv.batchReserve([20000, 100000]), 60000, 'the mean of the asks done');
});

test('agy #1, case 1: asks 1-3 spend 20 s in reads and burn their deadline; ask 4 hits a 25 s quota wait and a 40 s record — the batch ends inside 480 s + one reserve, well under 600 s', async () => {
  const clock = { t: 10000 };   // the pool build: 10 s, counted (the clock starts at the process's start)
  const v = fakeVoice(clock, (i) => (i < 3 ? { reads: 20000, speak: 'burn' } : { reads: 30000, speak: 'burn', record: 40000 }));
  // ask 4 burns too and still records (the worst case: a full share, then the record)
  const plan4 = v.voiceOne;
  let n = 0;
  const voiceOne = async (pool, pop, ask, o) => {
    if (n++ < 3) return plan4(pool, pop, ask, o);
    clock.t += 30000; const share = o.askClock.start(); v.shares.push(share); clock.t += share; o.askClock.end(); clock.t += 40000;
    return { name: pop, text: 'said', disposition: 'calm', recorded: true, model: 'm/x' };
  };
  const { r: out } = await quietErr(() => cv.voiceBatch(asks(4, { record: true }), { pool: [], cycle: 120, startedAt: 0, voiceOne, now: () => clock.t }));
  assert.ok(clock.t <= 480000 + 30000, 'ends at ' + clock.t / 1000 + ' s');
  assert.ok(clock.t < 600000);
  assert.ok(v.shares.every((s) => s >= 20000 && s <= 120000), 'shares ' + v.shares);
  assert.deepEqual(out.map((x) => !!x.fallback), [true, true, true, false]);
});

test('agy #1, case 2: every ask reads 20 s, answers in 60 s and records in 40 s; the last also waits 25 s on the quota — under 600 s, the reserve learns the 60 s', async () => {
  const clock = { t: 5000 };
  const v = fakeVoice(clock, (i) => ({ reads: i === 5 ? 45000 : 20000, speak: 60000, record: 40000 }));
  const { r: out } = await quietErr(() => cv.voiceBatch(asks(6, { record: true }), { pool: [], cycle: 120, startedAt: 0, voiceOne: v.voiceOne, now: () => clock.t }));
  assert.ok(clock.t < 600000, 'ends at ' + clock.t / 1000 + ' s');
  assert.ok(clock.t <= 480000 + 85000, 'inside the wall plus the one ask that ran over its reserve');
  assert.ok(out.every((x) => x.fallback === null || /no time left/.test(x.fallback)));
});

test('a share under 20 s at speak start is not spoken: its reads happened, nothing recorded, the POPID on stderr', async () => {
  const clock = { t: 0 };
  const v = fakeVoice(clock, (i) => (i === 0 ? { reads: 380000, speak: 1000 } : { reads: 10000, speak: 5000, record: 5000 }));
  const { r: out, lines } = await quietErr(() => cv.voiceBatch(asks(3), { pool: [], cycle: 120, startedAt: 0, voiceOne: v.voiceOne, now: () => clock.t }));
  // ask 1 reaches speak at 380 s: (480 - 380 - 30 x 3) / 3 = 3.3 s -> not spoken
  assert.match(out[0].fallback, /^call-failed: no time left in the batch/);
  assert.ok(lines.some((l) => l.startsWith('[batch] POP-00100 fallback: not spoken')));
  assert.equal(v.shares.length, out.filter((x) => !x.fallback).length, 'only the spoken asks got a share');
  assert.ok(clock.t < 600000);
});

test('before the reads: three asks left at 450 s with R 30 s are not started — none reads, each said on stderr', async () => {
  const clock = { t: 450000 };
  let reads = 0;
  const voiceOne = async () => { reads++; clock.t += 10000; return { name: 'x', text: 'said', disposition: 'calm', recorded: false }; };
  const { r: out, lines } = await quietErr(() => cv.voiceBatch(asks(3), { pool: [], cycle: 120, startedAt: 0, voiceOne, now: () => clock.t }));
  // (480 - 450 - 30 x 3) / 3 < 20 s for each
  assert.equal(reads, 0, 'the read stub is never called');
  assert.ok(out.every((x) => /^call-failed: no time left in the batch/.test(x.fallback)));
  assert.deepEqual(lines.filter((l) => / fallback: not started — /.test(l)).map((l) => l.split(' ')[1]), ['POP-00100', 'POP-00101', 'POP-00102']);
  assert.equal(clock.t, 450000, 'no time spent');
});

test('the voice is handed the --model override only: model is null with no --model, even when the entry names one', async () => {
  const clock = { t: 0 };
  const v = fakeVoice(clock, () => ({ reads: 1000, speak: 1000 }));
  await quietErr(() => cv.voiceBatch(asks(2, { model: 'report/slot-model' }), { pool: [], cycle: 120, startedAt: 0, voiceOne: v.voiceOne, now: () => clock.t }));
  assert.equal(v.seen.length, 2);
  assert.ok(v.seen.every((o) => o.model === null), 'entry.model (the desk\'s report slot) is not read');
});

test('an entry with no pop or ask is a fallback, as before, and takes no time', async () => {
  const { r: out } = await quietErr(() => cv.voiceBatch([{ pop: '', ask: 'x' }], { pool: [], voiceOne: async () => { throw new Error('not asked'); }, now: () => 0 }));
  assert.equal(out[0].fallback, 'call-failed: missing pop/ask');
});
