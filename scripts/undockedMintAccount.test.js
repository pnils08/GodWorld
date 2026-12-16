'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

// Self-contained: the sessions lookup points at a fixture folder this test builds and removes, so it never touches
// (or needs) the real commander sessions. Only existence of credentials.json is checked; the fixture file is empty.
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'undocked-mint-'));
process.on('exit', () => fs.rmSync(fixture, { recursive: true, force: true }));
process.env.UNDOCKED_COMMANDER_DIR = fixture;
const M = require('./undockedMintAccount');
fs.mkdirSync(path.join(fixture, 'sessions', M.sessionNameFor('POP-00962')), { recursive: true });
fs.writeFileSync(path.join(fixture, 'sessions', M.sessionNameFor('POP-00962'), 'credentials.json'), '{}');

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log('  ok  ' + name);
  else { failed++; console.error('  FAIL ' + name + (detail ? ': ' + detail : '')); }
}

check('session name', M.sessionNameFor('POP-00143') === 'undocked-pop00143');
check('username base', M.usernameCandidates('Clarissa Dane', 'POP-00143')[0] === 'ClarissaDane');
check('username fallback carries popid digits',
  M.usernameCandidates('Clarissa Dane', 'POP-00143')[1] === 'ClarissaDane143');
check('username strips punctuation',
  M.usernameCandidates("Jango O'Hara-Lango", 'POP-00253')[0] === 'JangoOHaraLango');
check('single-name citizen still yields a candidate',
  M.usernameCandidates('Madonna', 'POP-00001').join(',') === 'Madonna,Madonna1');
check('no popid digits -> base only', M.usernameCandidates('Ada Lovelace', '').join(',') === 'AdaLovelace');

// Idempotency against a sessions dir (the fixture above): a minted POPID has credentials, a synthetic POPID does not.
check('existing cast creds detected', M.credentialsExist('POP-00962') === true);
check('unminted popid detected', M.credentialsExist('POP-99999') === false);

// S438b: the env value was pasted as <ak_…>; the loader must hand the server a bare key.
check('angle-bracket paste stripped', M.cleanClerkKey('<ak_ABC123>') === 'ak_ABC123');
check('quoted key stripped', M.cleanClerkKey('"ak_ABC123"') === 'ak_ABC123');
check('bare key untouched', M.cleanClerkKey(' ak_ABC123 ') === 'ak_ABC123');

// pipeline.129: the last sign-up is the newest credentials.json in the sessions folder.
{
  const older = path.join(fixture, 'sessions', M.sessionNameFor('POP-00962'), 'credentials.json');
  const newerDir = path.join(fixture, 'sessions', M.sessionNameFor('POP-00963'));
  fs.mkdirSync(newerDir, { recursive: true });
  fs.mkdirSync(path.join(fixture, 'sessions', M.sessionNameFor('POP-00964')), { recursive: true }); // no creds: ignored
  fs.writeFileSync(path.join(newerDir, 'credentials.json'), '{}');
  fs.utimesSync(older, new Date(1000000), new Date(1000000));
  fs.utimesSync(path.join(newerDir, 'credentials.json'), new Date(2000000), new Date(2000000));
  check('last sign-up = newest credentials file', M.lastSignUpMs() === 2000000, String(M.lastSignUpMs()));
}

if (failed) { console.error('undockedMintAccount: ' + failed + ' FAIL'); process.exit(1); }
console.log('undockedMintAccount: ok');
