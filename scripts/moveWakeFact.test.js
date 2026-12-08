#!/usr/bin/env node
'use strict';
// A wake sentence is only a relocation line the engine already wrote.
const assert = require('assert');
const { moveWakeFact } = require('./moveWakeFact');

const morales = [
  'compared rent notes with a neighbor over the fence in Temescal',
  'moved from Temescal to Piedmont Ave — moving up from Temescal — sold the house in Temescal to rent up'
].join('\n');

assert.strictEqual(
  moveWakeFact(morales),
  'You were in Temescal. You are in Piedmont Ave. Moving up from Temescal — sold the house in Temescal to rent up.'
);

assert.strictEqual(
  moveWakeFact('moved from Jack London to Grand Lake — moving for a better fit between household income and housing costs'),
  'You were in Jack London. You are in Grand Lake. Moving for a better fit between household income and housing costs.'
);

const earlier = 'moved from Laurel to Piedmont Ave — moving up from Laurel';
const later = 'moved from East Oakland to Jack London — moving up from East Oakland.';
assert.strictEqual(
  moveWakeFact(earlier + '\n' + later),
  'You were in East Oakland. You are in Jack London. Moving up from East Oakland.'
);

assert.strictEqual(moveWakeFact(''), '');
assert.strictEqual(moveWakeFact('ran the numbers on staying put another year'), '');
assert.strictEqual(moveWakeFact('sold the place in Temescal — $120000 in the bank, renting in Piedmont Ave'), '');

console.log('moveWakeFact.test.js PASS');
