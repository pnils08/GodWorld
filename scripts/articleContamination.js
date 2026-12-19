'use strict';

/**
 * Article-level world contamination — the E102 Caldera / E103 vacuum class.
 *
 * Those pieces are not "a bad quote." They are a second Oakland (real-world
 * blight, lattice speech, never-woken athletes, reporters as street sources)
 * printed over the sheet. This scan is deterministic and overrides a Rhea pass.
 */

const fs = require('fs');
const path = require('path');
const { quoteIneligibility } = require('./livedExperiencePacket');

const LATTICE = [
  'What the record shows does not line up with what I expected',
  'What explains the gap in the record',
  'I am going to keep watching this',
  'This deserves a closer look',
  'The Tribune should keep pressing for an answer',
  'Someone should answer for what the record shows',
  'the record doesn\'t match what he sees',
  'the gap between the ledger and the street',
];

const REAL_OAKLAND = [
  // International Boulevard is the map, not a leak: the engine writes it (LifeHistory_Log 68 lines at C112) and 14 editions carry it — pipeline.83 sweep 2026-10-19.
  { id: 'allen-temple-bus', re: /Allen Temple bus stop/i },
  { id: 'reagan-era', re: /since the Reagan administration/i },
  // EBMUD is also a ledger business (BIZ-00019, Priya Nair's employer): leaked only when the packet does not supply it.
  { id: 'ebmud', re: /\bEBMUD\b|\bEast Bay Municipal Utility\b/i, groundedBy: /\bEBMUD\b/i },
  { id: 'frank-ogawa', re: /Frank Ogawa Plaza/i },
];

const REPAIR_CHROME = [
  // The widened form is a whole line ending in a colon ("Here's the corrected
  // civic section for cycle 109:" — Carmen C109, staged), so a sentence about a
  // revised ordinance stays legal.
  { id: 'corrected-article', re: /here['’]?s the corrected article|^[ \t]*here(?:['’]?s| is) the (?:corrected|revised|repaired) (?:article|draft|piece|version|[a-z]+ section)\b[^\n]*:[ \t]*$/im },
  // The repair pass's instruction narrated as prose ("said Walker, using the
  // exact words from his approved statement" — business C109, staged). Needs
  // the adherence verb: "the mayor read his approved statement" is reporting.
  { id: 'approved-quote-narration', re: /\b(?:using|sticking to|adhering to|keeping to|repeating|quoting) (?:the )?(?:exact (?:words|wording) (?:from|of) )?(?:his|her|their|its|the) (?:approved|authorized) (?:statement|quote|wording)\b/i },
  { id: 'unapproved-quotes-removed', re: /unapproved quotes removed/i },
  { id: 'no-fabricated-speech', re: /no fabricated speech/i },
  { id: 'packet-narration', re: /\bthe Packet (?:does not|doesn['’]t|did not|didn['’]t)\b/i },   // Maria C116: "the Packet doesn't tell me"
  // Luis C117: "... are not evidenced in the packet" — the brief, lower-case, after a record verb
  { id: 'packet-narration', re: /\b(?:evidenced|established|supplied|given|named|listed|stated|included|shown|carried) (?:in|by) the packet\b/i },
  // pipeline.121 (agy Carmen review #5, builder-approved 2026-11-29): "The positions of the other six seats are not in the
  // Packet" (Carmen C117) passed. The capital P is the reporters' word for their brief; a packet of seeds stays legal.
  { id: 'packet-narration', re: /\b(?:in|from|on|per|by) the Packet\b(?![ \t]+[A-Z])/ },   // "the Packet Store" is a name
];

// Persona bags place sports reporters in a room (Tanya: clubhouse dispatch;
// Anthony: unnamed press-box/clubhouse transition; Hal: press-box beat).
// The word is the SET. Fail invented speech sourced from the room, not the set.
const ROOM_SOURCED_SPEECH = [
  { id: 'room-sourced-speech', re: /\b(?:in|from|inside) the (?:clubhouse|dugout|locker room|press[ -]?box)\b[^.]{0,80}\b(?:said|told|whispered)\b/i },
];

// `groundedBy`: a phrase this blunt is normally a reporter inventing real-world
// Oakland cynicism from nothing — UNLESS the packet itself already carries a
// labeled engine anomaly the phrase could be a citizen's plain-language
// translation of. c107 Caldera/Chinatown false-positive (2026-09-17): a citizen
// quote used "falling apart" to describe a packet FACT literally labeled
// "Chinatown: decay [Sentiment -0.060, HousingPressure +0.500]" — the phrase
// was reporting a real, cited anomaly, not importing one. `groundedBy` checks
// the packet blob for that anomaly's own vocabulary before blocking; absent
// any such signal, the phrase blocks exactly as before.
const BLIGHT = [
  // Same class, C109 Caldera/Downtown (2026-09-30): the slice assigned "Downtown:
  // decay [Sentiment -0.050, ...]" and two citizens answered "I haven't noticed
  // any decay in our neighborhood" — the piece blocked on the word its own
  // assignment handed it. Grounded only by the labeled anomaly form, not the
  // bare word: Jax's approach text says "decay" every run.
  { id: 'decay-narrative', re: /\bdecay(?:'s|s)?\b.{0,40}\b(?:eating|metrics|epicenter|neighborhood|chinatown|west oakland)\b|\b(?:eating away at|epicenter of the city's decay)\b/i, groundedBy: /:\s*decay\s*\[/i },
  { id: 'real-life-struggles', re: /real-life struggles/i, groundedBy: /\bdecay\b|\banomaly\b|\bcrisis\b/i },
  // C109 Richmond (2026-10-01): "keeps a lineup from falling apart in June" blocked a
  // sports column on the bare phrase. The import is a PLACE falling apart — a city,
  // a block, a neighborhood — so the phrase needs one in the same clause.
  { id: 'falling-apart', re: /\b(?:city|town|neighborhood|neighbourhood|block|district|streets?|oakland|place|everything)\b[^.!?]{0,60}\bfalling apart\b|\bfalling apart\b[^.!?]{0,60}\b(?:city|town|neighborhood|neighbourhood|block|district|streets?|oakland)\b/i, groundedBy: /\bdecay\b|\banomaly\b/i },
  { id: 'isnt-safe', re: /isn['’]?t safe|city isn['’]?t safe/i, groundedBy: /\bcrime\b|\bviolentcrimeindex\b|\bsafety\b|\bunsafe\b/i },
  { id: 'zombie-set', re: /zombie movie/i },
  { id: 'shadow-leverage', re: /shadow leverage/i },
  { id: 'vacuum-crime', re: /fills? the vacuum|kind of vacuum in a neighborhood/i },
  { id: 'stadium-vs-kids', re: /new stadiums while our kids/i },
  { id: 'unnamed-bartender', re: /the bartender, a woman/i },
];

// Builder 2026-12-14: the real-world gentrification frame (priced / pushed out, displacement, eviction, rents rising,
// can't afford, broke) — one list shared with the daily show's pack (lib/displacementFrame.js).
const { DISPLACEMENT, displacementIn } = require('../lib/displacementFrame');

function proseOnly(text) {
  return String(text || '')
    .split(/^##\s+INTAKE\s*$/im)[0]
    // pipeline.121 (agy 2026-11-29 #7): a *** rule is a scene break inside the piece (the lore deep-dives use it), not its
    // end — the scan stopped there and read nothing after it
    .split(/^#{12,}/m)[0]
    .replace(/```[\s\S]*?```/g, '')
    .trim();
}

function scanLattice(prose) {
  const hits = [];
  const lower = prose.toLowerCase();
  for (const phrase of LATTICE) {
    if (lower.includes(phrase.toLowerCase())) {
      hits.push({ check: 'lattice-quote', issue: 'packet lattice printed as a person: "' + phrase + '"' });
    }
  }
  return hits;
}

function scanPatterns(prose, list, check, blob) {
  const hits = [];
  for (const p of list) {
    const m = p.re.exec(prose);
    if (p.re.global) p.re.lastIndex = 0;
    if (!m) continue;
    if (p.groundedBy && blob && p.groundedBy.test(blob)) continue;
    // pipeline.114: the sentence the pattern hit rides the finding (additive) — a piece sent back to its writer
    // names the words, not only the rule's id.
    const from = Math.max(prose.lastIndexOf('\n', m.index), prose.lastIndexOf('. ', m.index) + 1) + 1;
    const stop = prose.slice(m.index).search(/[.!?](\s|$)|\n/);
    const match = prose.slice(from, stop < 0 ? m.index + 200 : m.index + stop + 1).trim().slice(0, 300);
    hits.push({ check, issue: p.id, match });
  }
  return hits;
}

function namedAttributions(prose) {
  const names = new Set();
  const re = /\b([A-Z][a-z]+(?:\s+[A-Z][a-z.]+)+)\b(?:,[^\n.]{0,120})?(?:\s+said|\s+told me|landed in the same place)/g;
  let m;
  while ((m = re.exec(prose))) names.add(m[1]);
  const spoke = prose.matchAll(/I spoke to ([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/g);
  for (const s of spoke) names.add(s[1]);
  const bold = prose.matchAll(/\*\*([A-Z][^*]+?)\*\*[\s\S]{0,120}?[“"]/g);
  for (const b of bold) names.add(b[1].replace(/\s+[—-].*$/, '').trim());
  return [...names];
}

// Speakers whose quotes the Packet carries with provenance: the W3 manifest's approved quotes,
// W3 exposure sources, or the W2 packet's quotes (interview or office record).
function approvedSpeakers(packet) {
  const pops = new Set();
  const add = v => { if (/^POP-\d+$/i.test(String(v || ''))) pops.add(String(v).toUpperCase()); };
  for (const q of (packet && packet.manifest && packet.manifest.approvedQuotes) || []) add(q && q.speakerId);
  for (const q of (packet && packet.exposure && packet.exposure.sources) || []) add(q && q.pop);
  for (const q of (packet && packet.quotes) || []) if (q && String(q.quote || '').trim()) add(q.pop);
  // pipeline.89: a citizen's own page line the Packet carries whole (Ines's picks) is their sourced
  // speech — the page's customId names the speaker (cp-POP-nnnnn-...).
  const pageSrc = /citizen_pages\/index\.jsonl cp-(POP-\d+)-/i;
  for (const c of [].concat((packet && packet.known) || [], (packet && packet.manifest && packet.manifest.approvedFacts) || [])) {
    const m = pageSrc.exec(String(c && c.src || ''));
    if (m) add(m[1]);
  }
  return pops;
}

function scanVoices(prose, desk, packet) {
  const hits = [];
  // Builder 2026-10-01 (S515): media may quote civic offices. An office-holder's quote the
  // Packet carries (Carmen C111: Marcus Webb's office-record statement) is sourced speech, not an
  // invented voice. Before this the wall turned on phrasing — "Webb said" tripped it while
  // "Okoro put the stakes" and "Santana announced" in the same piece did not.
  const sourced = approvedSpeakers(packet);
  for (const name of namedAttributions(prose)) {
    if (/^The |^A |Bartender|Mayor|Tribune/i.test(name)) continue;
    // Resolve via snapshot through quoteIneligibility's ledger loader.
    const { ledgerRowForPop } = require('./livedExperiencePacket');
    // Name → POPID walk of the cached snapshot is not exported; reuse
    // quoteIneligibility with a synthetic candidate after a local name lookup.
    const row = rowByName(name);
    if (!row) continue;
    const block = quoteIneligibility(
      { pop: row.POPID, role: row.RoleType },
      desk || inferDesk(prose),
      { kind: desk === 'civic' ? 'anomaly' : 'article', angle: prose.slice(0, 120) }
    );
    if (block && !sourced.has(String(row.POPID).toUpperCase())) {
      hits.push({
        check: 'invented-voice',
        issue: name + ' (' + row.POPID + ') cannot be quoted: ' + block,
      });
    }
    if (/journalist|reporter|editor-in-chief|historian/i.test(String(row.RoleType || '')) &&
        !/by\s+hal richmond|by\s+selena grant|by\s+anthony/i.test(prose.slice(0, 400))) {
      hits.push({
        check: 'reporter-as-source',
        issue: name + ' is a newsroom RoleType used as a street source',
      });
    }
  }
  return hits;
}

let _byName = null;
function rowByName(name) {
  const key = String(name || '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!key) return null;
  if (_byName === null) {
    _byName = new Map();
    try {
      // GODWORLD_LEDGER_SNAPSHOT: a test's fixture path (infrastructure.22); unset everywhere live
      const file = process.env.GODWORLD_LEDGER_SNAPSHOT || path.join(__dirname, '..', 'output', 'simulation_ledger_snapshot.jsonl');
      for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean)) {
        const row = JSON.parse(line);
        const n = String(row.Name || '').replace(/\s+/g, ' ').trim().toLowerCase();
        if (n) _byName.set(n, row);
      }
    } catch (_) { /* isolated tests */ }
  }
  return _byName.get(key) || null;
}

function inferDesk(prose) {
  if (/transit hub|initiative|city hall|apprenticeship|council/i.test(prose)) return 'civic';
  return null;
}

// Builder 2026-12-19 ("yes"; ruling 2026-12-16: displacement is common, so a citizen, or a writer quoting one, may say it;
// a city-wide crisis is the forced story): the frame is held only in the reporter's own claim. Quoted speech is not read,
// nor a sentence that reports what a named or known person said, nor one person's own case. A he/she beside a claim about
// the city, a neighborhood or its families does not clear it, and "according to city figures" is no person (agy 2026-12-19).
const REPORTED = /\b(?:said|says|told|warned|noted|recalled|described|explained|added|wrote|put it|walked me through)\b|\b[Aa]ccording to (?![^,]*\b(?:data|figures|records?|reports?|numbers|statistics)\b)(?:(?:Dr|Mr|Mrs|Ms|Sgt|Rev)\.? )?(?!(?:The|City|Oakland|Census|Bay)\b)[A-Z]/;
// an unnamed crowd speaking is the reporter's claim with a verb on it ("Residents warned that rising rents …"), not a citizen's words
const CROWD = /\b(?:residents|families|tenants|renters|neighbors|locals|people|many|some|advocates|critics|officials|observers|experts)\s+(?:\w+\s+)?(?:say|said|told|warn|warned|note|noted|describe|described|explained|added|wrote)\b/i;
const ONE_PERSON = /\b(?:[Hh]e|[Ss]he|[Hh]im|[Hh]is|[Hh]er|[Hh]ers)\b|\b[Ff]or [A-Z][a-z]+ [A-Z][a-z]+\b/;
const MANY = /\b(?:across|city-?wide|the city|this city|neighborhoods?|families|residents|tenants|renters|blocks|households|people|communities)\b/i;
function unquoted(paras, i) {
  const p = paras[i].replace(/‘[^‘’\n]*(?:’(?=\w)[^‘’\n]*)*’(?!\w)/g, '‘’').replace(/[“”]/g, '"');
  const parts = p.split('"');
  let out = '';
  for (let k = 0; k < parts.length; k += 2) out += (k ? ' "" ' : '') + parts[k];
  if (parts.length % 2) return out;                       // every quote closed
  // one quote left open: the whole rest is speech only when the next paragraph carries the quote on
  const open = parts[parts.length - 1];
  if (/^\s*["“]/.test(paras[i + 1] || '')) return out + ' "" ';
  if (parts.length === 2 && !open.trim()) return '';      // only a closing quote: the end of a quote begun above
  return out + ' "" ' + open.replace(/^.*?[.!?](?:\s+|$)/, '');
}
function ownClaims(prose) {
  const paras = String(prose || '').split(/\n+/);
  return paras.map((_, i) => unquoted(paras, i).replace(/\b(Dr|Mr|Mrs|Ms|Sgt|Rev|St)\.\s/g, '$1 '))
    .flatMap(p => p.split(/(?<=[.!?][)*_]*)\s+|(?<=[.!?,]?\s"")\s+(?=[A-Z])/))
    .flatMap(p => p.split(/[,;]\s+(?=(?:yet|but|while|even as)\b)/))   // "The mayor said …, yet rents are rising": the turn is the reporter's
    .filter(s => s.trim() && !(REPORTED.test(s) && !CROWD.test(s)) && !(ONE_PERSON.test(s) && !MANY.test(s)));
}
function scanDisplacement(prose) {
  return ownClaims(prose).flatMap(s => scanPatterns(s, DISPLACEMENT, 'displacement-import'));
}

function packetBlob(packet) {
  try { return JSON.stringify(packet || {}).toLowerCase(); } catch (_) { return ''; }
}

function scanUnsuppliedAccess(prose, packet) {
  const blob = packetBlob(packet);
  const hits = [];
  for (const p of ROOM_SOURCED_SPEECH) {
    if (p.re.test(prose) && !p.re.test(blob)) {
      hits.push({ check: 'unsupplied-access', issue: p.id });
    }
  }
  return hits;
}

function scan(text, opts) {
  const prose = proseOnly(text);
  const desk = opts && opts.desk;
  const packet = opts && opts.packet;
  const blob = packetBlob(packet);
  const findings = [];
  findings.push(...scanLattice(prose));
  findings.push(...scanPatterns(prose, REAL_OAKLAND, 'real-oakland-leak', blob));
  findings.push(...scanPatterns(prose, BLIGHT, 'blight-import', blob));
  findings.push(...scanDisplacement(prose));   // builder 2026-12-14: nothing grounds it; 2026-12-19: the reporter's own claim only
  findings.push(...scanPatterns(prose, REPAIR_CHROME, 'repair-chrome'));
  findings.push(...scanUnsuppliedAccess(prose, packet));
  findings.push(...scanVoices(prose, desk, packet));
  const seen = new Set();
  const uniq = [];
  for (const f of findings) {
    const k = f.check + '|' + f.issue;
    if (seen.has(k)) continue;
    seen.add(k);
    uniq.push(f);
  }
  return { fail: uniq.length > 0, findings: uniq };
}

function scanFile(file, opts) {
  return scan(fs.readFileSync(file, 'utf8'), opts);
}

module.exports = { scan, scanFile, proseOnly, LATTICE, displacementIn };
