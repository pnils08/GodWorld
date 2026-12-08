'use strict';

// One sentence a wake can show and store: where they were, where they are, why.
// Built only from a relocation line the engine already wrote. No move is invented.
// The engine's own why is kept, including a cost phrase, until that writer changes.
function moveWakeFact(life) {
  const lines = String(life || '').split('\n');
  let hit = null;
  const re = /moved from (.+?) to (.+?) — (.+?)\s*$/;
  for (const line of lines) {
    const m = line.match(re);
    if (m) hit = m;
  }
  if (!hit) return '';
  const from = hit[1].trim();
  const to = hit[2].trim();
  let why = hit[3].trim().replace(/\s+/g, ' ');
  if (!from || !to || !why) return '';
  why = why.charAt(0).toUpperCase() + why.slice(1);
  if (!/[.!?]$/.test(why)) why += '.';
  return 'You were in ' + from + '. You are in ' + to + '. ' + why;
}

module.exports = { moveWakeFact };
