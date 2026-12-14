#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const m = require('./buildMarburySlice');

// Team cards as output/gridiron/cards.json holds them (gridironCards.js parseCard): numbers, YEAR / TEAM keys.
const P = (YEAR, G, GS, W, L, SV, BS, HLD, IP, H, R, ER, HR, BB, SO, ERA) => ({ YEAR, TEAM: 'TST', G, GS, W, L, SV, BS, HLD, IP, H, R, ER, HR, BB, SO, ERA });
const pitcherCard = pop => ({ kind: 'player', popid: pop, name: 'Test Closer ' + pop.slice(-2), team: 'TEST-ONLY Club', position: 'CP', seasons: [
  P(2039, 67, 0, 10, 6, 2, 1, 9, 77.2, 52, 19, 18, 4, 26, 77, 2.09),
  P(2041, 60, 0, 8, 3, 42, 3, 0, 63.2, 35, 14, 13, 6, 14, 82, 1.84),
  P(2040, 58, 0, 1, 5, 38, 4, 0, 56.0, 56, 27, 26, 8, 13, 56, 4.18),
  P(2038, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0),   // no games — stays off the memo
] });
const hitterCard = { kind: 'player', popid: 'POP-90003', name: 'Test Slugger', team: 'TEST-ONLY Club', position: '1B', seasons: [
  { YEAR: 2041, TEAM: 'TST', G: 148, AB: 621, R: 152, H: 210, '2B': 48, '3B': 9, HR: 56, RBI: 113, BB: 35, SO: 65, SB: 80, CS: 9, AVG: 0.338, OBP: 0.382, SLG: 0.715 },
  { YEAR: 2040, TEAM: 'TST', G: 147, AB: 607, R: 94, H: 170, '2B': 36, '3B': 8, HR: 32 },   // columns missing — stays off the memo
] };
const cardOnly = { kind: 'player', popid: null, name: 'Test Nobody', team: 'TEST-ONLY Club', position: 'CP', seasons: pitcherCard('POP-90004').seasons };

assert.equal(m.innings('63.2').toFixed(3), '63.667', 'a .2 is two thirds of an inning');
assert.equal(m.innings('56.0'), 56);
assert.equal(m.innings('63.5'), null, 'not baseball notation');

const closer = m.fromCard(pitcherCard('POP-90001'));
assert.equal(closer.type, 'pitcher');
assert.equal(closer.position, 'CP');
assert.deepStrictEqual(closer.seasons.map(s => s.year), ['2041', '2040', '2039'], 'newest first, whatever the card order; a no-game season is dropped');
assert.equal(m.seasonLine(closer, closer.seasons[0]),
  '2041 TST: 60 G, 0 GS, 8-3, 42 SV, 63.2 IP, 35 H, 13 ER, 6 HR, 14 BB, 82 SO, ERA 1.84');
assert.equal(m.rateLine(closer, closer.seasons[0]), '2041 rates (63.2 IP): 11.6 K per 9, 2.0 BB per 9, 5.86 K per BB');
assert.equal(m.seasonLine(closer, closer.seasons[1]),
  '2040 TST: 58 G, 0 GS, 1-5, 38 SV, 56 IP, 56 H, 26 ER, 8 HR, 13 BB, 56 SO, ERA 4.18', 'a whole-number IP reads as the card holds it');

const slugger = m.fromCard(hitterCard);
assert.equal(slugger.type, 'hitter');
assert.equal(slugger.seasons.length, 1, 'a season missing columns is dropped, never padded');
assert.equal(m.seasonLine(slugger, slugger.seasons[0]),
  '2041 TST: 148 G, 621 AB, 210 H, 56 HR, 113 RBI, 35 BB, 65 SO, 80 SB, AVG .338, OBP .382, SLG .715');
assert.equal(m.rateLine(slugger, slugger.seasons[0]), '2041 rates (621 AB): one HR every 11.1 AB, one SO every 9.6 AB');
assert.equal(m.fromCard({ kind: 'player', popid: 'POP-90009', name: 'No Table', seasons: [] }), null);
assert.equal(m.rateLine({ type: 'hitter' }, { year: '2041', AB: '100', HR: '5', SO: '0' }), '2041 rates (100 AB): one HR every 20.0 AB, no SO');
assert.equal(m.rateLine({ type: 'hitter' }, { year: '2041', AB: '100', HR: 'x', SO: '3' }), null);

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'marbury-slice-'));
try {
  fs.mkdirSync(path.join(root, 'output'), { recursive: true });
  fs.mkdirSync(path.join(root, 'output', 'gridiron'), { recursive: true });
  fs.writeFileSync(path.join(root, 'output', 'gridiron', 'cards.json'), JSON.stringify({ currentSeason: 2042,
    teams: { As: { players: [pitcherCard('POP-90002'), hitterCard, cardOnly, pitcherCard('POP-90001')] }, Oaks: { players: [] } } }));
  const beats = { Oakland_Sports_Feed: [
    { Cycle: '999', SeasonType: 'playoffs', NamesUsed: 'Test Closer 02 (CP)', Stats: 'Test Closer 02/1IP/0ER/2SO', StoryAngle: 'TEST-ONLY', Notes: '' },
    { Cycle: '998', SeasonType: 'playoffs', NamesUsed: 'Test Slugger (1B)', Stats: 'Test Slugger/2HR', StoryAngle: 'TEST-ONLY', Notes: '' },
  ], Story_Hook_Deck: [] };
  const slice = m.buildMarburySlice(999, { root, beats });
  assert.equal(slice.empty, false);
  assert.equal(slice.seat.slug, 'elliot-marbury');
  assert.equal(slice.subject.pop, 'POP-90002', 'the dossier player on THIS cycle\'s feed is the subject');
  assert.deepStrictEqual(slice.story.popids, ['POP-90002']);
  assert.ok(slice.story.ref.endsWith('@C999'), 'the ref carries the cycle so a seat is not dropped as stale next cycle');
  assert.ok(![slice.story.ref, ...slice.facts.map(f => f.src)].some(x => /POP-\d{5}/.test(x)), 'no POPID in a source cite — it becomes the published INTAKE CLAIM ref and trips the Rhea popid-leak scan');
  const text = slice.facts.map(f => f.text);
  assert.ok(text.some(t => /2041 TST: 60 G/.test(t)) && text.some(t => /2039 TST: 67 G/.test(t)), 'every season line is a fact');
  assert.ok(text.some(t => /11\.6 K per 9.*worked from the season line/.test(t)), 'rates are worked here, not by the writer');
  assert.ok(text.some(t => /^Peer — Test Closer 01 .*2041 TST/.test(t)), 'a same-job peer rides along');
  assert.ok(text.some(t => /^Peer — Test Closer 01 2041 rates/.test(t)), 'with its rates worked too');
  assert.ok(!text.some(t => /Test Slugger/.test(t)), 'a hitter is not a pitcher\'s peer');
  assert.ok(text.some(t => /This cycle \(feed, playoffs\): Test Closer 02\/1IP\/0ER\/2SO/.test(t)));
  // Named only in the notes: the sentence that names him is the delta.
  assert.ok(!text.some(t => /Test Nobody/.test(t)), 'a card with no ledger row is never a subject or a peer');
  assert.ok(slice.facts.filter(f => !/^This cycle/.test(f.text)).every(f => f.src.startsWith('output/gridiron/cards.json ')), 'every card fact cites the team cards');
  const notesOnly = m.buildMarburySlice(999, { root, beats: { Story_Hook_Deck: [], Oakland_Sports_Feed: [
    { Cycle: '999', SeasonType: 'playoffs', NamesUsed: '', Stats: 'Somebody Else/2HR', StoryAngle: '',
      Notes: 'A tight one. Test Closer 02 allowed two runs in relief. The bats answered.' }] } });
  assert.ok(notesOnly.facts.some(f => f.text === 'This cycle (feed notes, playoffs): Test Closer 02 allowed two runs in relief.'));
  assert.deepStrictEqual(m.buildMarburySlice(999, { root, beats }).subject, slice.subject, 'the same cycle is the same memo');
  // Nobody with a dossier on the feed → the dossier list in rotation, never an empty seat.
  const quiet = m.buildMarburySlice(999, { root, beats: { Oakland_Sports_Feed: [], Story_Hook_Deck: [] } });
  assert.equal(quiet.empty, false);
  assert.match(quiet.prewrite.note, /by rotation/);
  // No team cards at all → an empty slice with its reason.
  const bare = fs.mkdtempSync(path.join(os.tmpdir(), 'marbury-bare-'));
  assert.equal(m.buildMarburySlice(999, { root: bare, beats }).empty, true);
  fs.rmSync(bare, { recursive: true, force: true });
  console.log('buildMarburySlice tests: PASS');
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
