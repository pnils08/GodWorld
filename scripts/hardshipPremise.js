/**
 * hardshipPremise — engine.381. A repo-state read of what the engine and the packet builders handed the newsroom in
 * one cycle: the beat dumps' rows for that cycle and the cycle's reporter slices. Run by the gap log's mechanical pass
 * (run-cycle Step 6) as the `hardship-premise` class.
 *
 * Builder 2026-12-11: "Nothing about this sim is a hardship ghetto city , idk how often I have to say this ,
 * displacement , gentrification, etc , nothing in this sim suggests anything like that , this is a game".
 *
 * Each hit is named with where it came from; the fix is at the writer that made it, never a filter on the words.
 * A quoted line from published canon can show up here: it is read and left.
 */
const fs = require('fs');
const path = require('path');

const HARDSHIP_PREMISE = /gentrif|displac(?:ed|ement)|priced out|pushed out|stretching to stay|planning to leave|exodus|housing squeeze|anti-displacement/i;
const PREMISE_BEATS = ['Story_Hook_Deck', 'Story_Seed_Deck', 'WorldEvents_V3_Ledger', 'LifeHistory_Log', 'Ripple_Ledger', 'Texture_Trigger_Log'];

/** True when the text before a match on its line leaves a quotation open (curly or straight double quotes). */
function insideQuote(before) {
  const curlyOpen = (before.match(/\u201c/g) || []).length, curlyClose = (before.match(/\u201d/g) || []).length;
  if (curlyOpen > curlyClose) return true;
  return ((before.match(/"/g) || []).length % 2) === 1;
}

function premiseHits(cycle, root) {
  const hits = [];
  for (const tab of PREMISE_BEATS) {
    const p = path.join(root, 'output', 'beats', tab + '.jsonl');
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      let r; try { r = JSON.parse(line); } catch (e) { continue; }
      if (Number(r.Cycle) !== Number(cycle)) continue;
      const text = Object.values(r).filter((v) => typeof v === 'string').join(' | ');
      const m = text.match(HARDSHIP_PREMISE);
      if (m) hits.push({ where: 'beats/' + tab, text: text.slice(Math.max(0, m.index - 80), m.index + 80) });
    }
  }
  const sliceDir = path.join(root, 'output', 'slices', 'c' + cycle);
  if (fs.existsSync(sliceDir)) {
    for (const f of fs.readdirSync(sliceDir).filter((f) => f.endsWith('.md'))) {
      const t = fs.readFileSync(path.join(sliceDir, f), 'utf8');
      const re = new RegExp(HARDSHIP_PREMISE.source, 'gi');
      let m;
      while ((m = re.exec(t))) {
        // A citizen's own words, quoted in a slice, are theirs (printed or not) — read and left, not counted.
        const lineStart = t.lastIndexOf('\n', m.index) + 1;
        if (insideQuote(t.slice(lineStart, m.index))) continue;
        hits.push({ where: 'slices/c' + cycle + '/' + f, text: t.slice(Math.max(0, m.index - 80), m.index + 80).replace(/\n/g, ' ') });
      }
    }
  }
  return hits;
}

/** The gap-log finding for one cycle: [] when nothing reached the newsroom, else one MED finding naming where. */
function auditHardshipPremise(cycle, root) {
  const hits = premiseHits(cycle, root);
  if (!hits.length) return [];
  const byWhere = {};
  for (const h of hits) byWhere[h.where] = (byWhere[h.where] || 0) + 1;
  return [{
    class: 'hardship-premise',
    severity: 'MED',
    title: hits.length + ' displacement / hardship-premise line(s) reached the newsroom this cycle',
    diagnosis: 'engine.381 (builder 2026-12-11): nothing in this sim suggests displacement or gentrification. Where: ' +
      Object.entries(byWhere).map(([w, n]) => w + ' ' + n).join(', ') + '. First: "' + hits[0].text.trim() +
      '". Fix at the writer that made it; a quoted line from published canon is read and left.',
    sourceRef: 'output/beats/*.jsonl (Cycle ' + cycle + '), output/slices/c' + cycle + '/',
  }];
}

module.exports = { HARDSHIP_PREMISE, PREMISE_BEATS, premiseHits, auditHardshipPremise, insideQuote };

if (require.main === module) {
  const cycle = parseInt(process.argv[2], 10);
  if (!cycle) { console.error('Usage: node scripts/hardshipPremise.js <cycle>'); process.exit(1); }
  const hits = premiseHits(cycle, path.resolve(__dirname, '..'));
  const byWhere = {};
  for (const h of hits) byWhere[h.where] = (byWhere[h.where] || 0) + 1;
  console.log(`C${cycle}: ${hits.length} hardship-premise line(s)`);
  for (const [w, n] of Object.entries(byWhere).sort((a, b) => b[1] - a[1])) console.log(`  ${n}  ${w}`);
}
