'use strict';

/**
 * Typed lived-experience Packet v1.
 *
 * Dynamic world state crosses an LLM boundary in this order:
 * actor -> task -> signal -> exposure -> known claims -> limits -> output.
 * The compact keys are intentional: Packets are machine prompts first and
 * inspection artifacts second. Markdown remains the human audit view.
 */

const crypto = require('crypto');
const VERSION = 'LEP/1';
const CLAIM_TYPES = Object.freeze(['FACT', 'OBSERVATION', 'INTERPRETATION', 'INTENTION', 'LEAD']);
const WAKES = Object.freeze(['W1', 'W2', 'W3']);

function clean(value, max) {
  const s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  return max && s.length > max ? s.slice(0, max) : s;
}

function uniq(values) {
  return [...new Set((values || []).map(v => clean(v)).filter(Boolean))];
}

function uniqueClaims(claims) {
  const seen = new Set();
  return (claims || []).filter(claim => {
    const key = [clean(claim && claim.t), clean(claim && claim.text), clean(claim && claim.src)].join('\n');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function refClaim(type, text, src, extra) {
  if (!CLAIM_TYPES.includes(type)) throw new Error('unknown claim type: ' + type);
  const claim = { t: type, text: clean(text, 500), src: clean(src, 300) };
  if (!claim.text || !claim.src) throw new Error(type + ' claim requires text+src');
  return Object.assign(claim, extra || {});
}

function assertBase(packet, wake) {
  const errs = [];
  if (!packet || typeof packet !== 'object' || Array.isArray(packet)) errs.push('packet must be an object');
  if (packet && packet.v !== VERSION) errs.push('v must equal ' + VERSION);
  if (packet && !WAKES.includes(packet.wake)) errs.push('wake must be W1, W2, or W3');
  if (wake && packet && packet.wake !== wake) errs.push('wake must equal ' + wake);
  for (const key of ['actor', 'task', 'signal', 'exposure', 'known', 'limits', 'output']) {
    if (packet && (packet[key] == null)) errs.push('missing ' + key);
  }
  for (const c of (packet && packet.known) || []) {
    if (!CLAIM_TYPES.includes(c && c.t)) errs.push('known claim has invalid type');
    if (!clean(c && c.text) || !clean(c && c.src)) errs.push('known claim requires text+src');
  }
  if (errs.length) throw new Error('invalid lived-experience Packet: ' + errs.join('; '));
  return packet;
}

function isLedgerPop(value) {
  return /^(?:POP-|TEST-)/i.test(String(value || '').trim());
}

function rowFromPerson(c, story, why) {
  const pop = c.popid || c.pop || null;
  return {
    pop,
    name: c.name || null,
    profile: c.profile || [c.name, c.role, c.neighborhood].filter(Boolean).join(' — '),
    why: c.why || why || 'assignment',
    role: c.role || null,
    hood: c.neighborhood || c.hood || (story && story.hood) || null,
    ...personCard(c),
  };
}

// pipeline.131 Cut 2: the person card — `work` (where they work, Business_Ledger by their own EmployerBizId) and `week`
// (Cut 5) — carried whole at every drop point, only when present, so a person without one is byte-identical to before.
function personCard(c) {
  return {
    ...(c && c.work ? { work: String(c.work) } : {}),
    ...(c && Array.isArray(c.week) && c.week.length ? { week: c.week.slice() } : {}),
  };
}
// pipeline.131 Cut 5: the whole card for a POPID off the dump — `work` and this Cycle's `week` (the dump's own Cycle when
// none is given). Fail-soft: no snapshot, no Business_Ledger, no LifeHistory_Log — no line, never a throw.
let _cardProfiles = null;
function cardForPop(pop, cycle) {
  const work = workForPop(pop);
  let week = [];
  try {
    const K = require('./beatSliceKit');
    const root = require('path').join(__dirname, '..');
    const cyc = cycle != null ? cycle : (K.loadJson(require('path').join(root, 'output', 'beats', 'meta.json')) || {}).cycle;
    if (cyc != null) {
      if (!_cardProfiles || !_cardProfiles.size) _cardProfiles = K.loadProfiles(root);
      week = K.lifeLines(K.loadLifeIndex(root, cyc), pop, { idx: K.loadBizIndex(root), profiles: _cardProfiles, allowPrograms: false });
    }
  } catch (_) { week = []; }
  return personCard({ work, week });
}
// The work line for a POPID straight off the snapshot (reporterPickCandidate, the W3 ledger fallback). Fail-soft: no
// snapshot or no Business_Ledger, no line.
function workForPop(pop) {
  try {
    const row = ledgerRowForPop(pop);
    if (!row) return null;
    const K = require('./beatSliceKit');
    return K.workLine(K.workOf(row, K.loadBizIndex(require('path').join(__dirname, '..'))));
  } catch (_) { return null; }
}

function candidateRows(story, slice) {
  const packetCitizens = slice && slice.packetSeat && slice.packetSeat.citizens;
  const namedPools = [
    Array.isArray(packetCitizens) ? packetCitizens : [],
    Array.isArray(slice && slice.citizens) ? slice.citizens : [],
    Array.isArray(slice && slice.players) ? slice.players : [],
    Array.isArray(slice && slice.candidates) ? slice.candidates : [],
  ];
  for (const pool of namedPools) {
    const people = pool.filter(c => isLedgerPop(c && (c.popid || c.pop))).map(c =>
      rowFromPerson(c, story, 'assignment'));
    if (people.length) return people;
  }
  const pops = (story && story.popids) || [];
  const fromStory = (story && story.citizens || []).map((line, i) => {
    const parts = String(line).split(/\s+[—-]\s+/);
    const pop = pops[i] || (String(line).match(/POP-\d+/i) || [])[0] || null;
    return { pop, name: parts[0] || null, profile: line,
      why: 'assignment', role: parts[1] || null, hood: story.hood || null };
  }).filter(c => isLedgerPop(c.pop));
  if (!fromStory.length && pops.length) {
    for (const pop of pops) {
      if (!isLedgerPop(pop)) continue;
      const row = ledgerRowForPop(pop);
      fromStory.push({
        pop, name: row && row.Name || null, role: row && row.RoleType || null,
        hood: (row && row.Neighborhood) || (story && story.hood) || null,
        profile: row ? [row.Name, row.RoleType, row.Neighborhood].filter(Boolean).join(' — ') : pop,
        why: 'assignment',
      });
    }
  }
  // pipeline.131 Cut 2 (agy 2026-12-08 F4): the no-pool fallbacks carry the card off the snapshot like every other path
  const carded = rows => rows.map(c => (c.work || c.week ? c : Object.assign({}, c, cardForPop(c.pop, story && story.cycle))));
  if (fromStory.length) return carded(fromStory);
  return carded(neighborsFromLedger(story && story.hood, { cap: 4, story: story }));
}

function creativeBriefFromSlice(slice) {
  if (!slice) return null;
  let brief = null;
  if (slice.kind === 'jax-accountability') {
    const prewrite = slice.prewrite || {};
    const contradiction = slice.contradiction || {};
    brief = {
      kind: 'data-accountability',
      method: clean(prewrite.method, 60) || 'TWO_SIDED_DATA_AUDIT',
      mismatch: {
        a: clean(contradiction.a, 500) || null,
        aSrc: clean(contradiction.aSrc, 300) || null,
        b: clean(contradiction.b, 500) || null,
        bSrc: clean(contradiction.bSrc, 300) || null,
      },
      scopeHoods: uniq(prewrite.scopeHoods).slice(0, 8),
      missing: uniq(prewrite.missing).slice(0, 8),
      // No closeQuestion: the reporter is handed no closing (builder 2026-11-11, "Yes" to "stop handing
      // them a closing question"). A slice may still compute one; it does not reach the writer.
      sceneRule: clean(slice.scene && slice.scene.colorRoom, 500) || null,
      sourcePointers: uniq(slice.pointers || []).slice(0, 8),
    };
  } else if (slice.charge) {
    brief = {
      kind: 'fan-heat',
      fanCharge: clean(slice.charge.fanCharge, 80) || null,
      bagModes: (slice.charge.bagModes || []).slice(0, 3).map(mode =>
        clean([mode && mode.id, mode && mode.name].filter(Boolean).join(' '), 120)).filter(Boolean),
      friction: clean(slice.friction && slice.friction.frame, 500) || null,
      centralFeeling: clean(slice.charge.centralFeeling, 500) || null,
      priorTake: clean(slice.prewrite && slice.prewrite.priorTake, 300) || null,
      sceneRule: clean(slice.scene && slice.scene.colorRoom, 500) || null,
    };
  } else if (slice.kind === 'anthony-analytic') {
    const prewrite = slice.prewrite || {};
    brief = {
      kind: 'sports-analytics',
      pulseClass: clean(slice.pulse && slice.pulse.className, 100) || null,
      bagTools: (prewrite.bagTools || []).slice(0, 2).map(tool =>
        clean([tool && tool.id, tool && tool.name].filter(Boolean).join(' '), 120)).filter(Boolean),
      claim: clean(prewrite.claim, 500) || null,
      lineFacts: uniq(prewrite.lineFacts).slice(0, 6),
      missing: uniq(prewrite.missing).slice(0, 8),
      sceneRule: clean(slice.scene && slice.scene.colorRoom, 500) || null,
      sourcePointers: uniq(slice.pointers || []).slice(0, 5),
    };
  } else if (slice.kind === 'hal-archive') {
    const prewrite = slice.prewrite || {};
    brief = {
      kind: 'sports-history',
      pulseClass: clean(slice.pulse && slice.pulse.className, 100) || null,
      bagModes: (prewrite.bagModes || []).slice(0, 2).map(mode =>
        clean([mode && mode.id, mode && mode.name].filter(Boolean).join(' '), 120)).filter(Boolean),
      historicalAnchor: clean(prewrite.historicalAnchor, 300) || null,
      presentFacts: uniq(prewrite.presentFacts).slice(0, 6),
      dossierFacts: uniq(prewrite.dossierFacts).slice(0, 4),
      missing: uniq(prewrite.missing).slice(0, 8),
      closingNote: clean(prewrite.closingNote, 100) || null,
      priorFiling: clean(prewrite.priorFiling, 300) || null,
      sceneRule: clean(slice.scene && slice.scene.colorRoom, 500) || null,
      sourcePointers: uniq(slice.pointers || []).slice(0, 5),
    };
  } else if (slice.kind === 'tanya-sideline') {
    const prewrite = slice.prewrite || {};
    brief = {
      kind: 'sideline-dispatch',
      pulseClass: clean(slice.pulse && slice.pulse.className, 100) || null,
      bagModes: (prewrite.bagModes || []).slice(0, 2).map(mode =>
        clean([mode && mode.id, mode && mode.name].filter(Boolean).join(' '), 120)).filter(Boolean),
      claim: clean(prewrite.claim, 500) || null,
      anchorFacts: uniq(prewrite.anchorFacts).slice(0, 8),
      accessEvidence: prewrite.accessEvidence || { state: 'NOT_SUPPLIED', facts: [] },
      quoteEvidence: prewrite.quoteEvidence || { state: 'NOT_SUPPLIED', quotes: [] },
      observationEvidence: prewrite.observationEvidence || { state: 'NOT_SUPPLIED', facts: [] },
      missing: uniq(prewrite.missing).slice(0, 8),
      sceneRule: clean(slice.scene && slice.scene.colorRoom, 500) || null,
      sourcePointers: uniq(slice.pointers || []).slice(0, 5),
    };
  } else if (slice.kind === 'simon-longview') {
    const prewrite = slice.prewrite || {};
    brief = {
      kind: 'sports-long-view',
      pulseClass: clean(slice.pulse && slice.pulse.className, 100) || null,
      bagModes: (prewrite.bagModes || []).slice(0, 2).map(mode =>
        clean([mode && mode.id, mode && mode.name].filter(Boolean).join(' '), 120)).filter(Boolean),
      claim: clean(prewrite.claim, 500) || null,
      anchorFacts: uniq(prewrite.anchorFacts).slice(0, 8),
      missing: uniq(prewrite.missing).slice(0, 8),
      sceneRule: clean(slice.scene && slice.scene.colorRoom, 500) || null,
      sourcePointers: uniq(slice.pointers || []).slice(0, 5),
    };
  } else if (slice.prewrite && slice.prewrite.schema === 'BEAT-SLICE-1') {
    // pipeline.68 Task 4 — a journalist's own beat slice built from their sheet
    // tabs. The facts are the rows; the room is the reporter's.
    const prewrite = slice.prewrite;
    brief = {
      kind: 'beat-slice',
      domain: clean(slice.seat && slice.seat.domain, 60) || null,
      hood: clean(slice.hood, 80) || null,
      facts: uniq(prewrite.anchorFacts).slice(0, prewrite.factCap || 12),
      priorCycle: clean(prewrite.deltas && prewrite.deltas.state, 40) || null,
      note: clean(prewrite.note, 200) || null,
      engineHooks: (prewrite.hooks || []).slice(0, 4).map(h => clean(
        [h && h.text, h && h.angle ? '(' + h.angle + ')' : null].filter(Boolean).join(' '), 240)).filter(Boolean),
      roomIsYours: clean(prewrite.roomIsYours, 300) || null,
      // pipeline.70: what the citizens' own pages say — colour and sourcing, never a number in print.
      pageVoices: (prewrite.pageVoices || []).slice(0, 5).map(v => clean(v, 320)).filter(Boolean),
      forbidden: uniq(prewrite.forbidden).slice(0, 6),
    };
  } else if (slice.kind === 'economic-storefront' || slice.kind === 'food-workplaces') {
    // pipeline.68: one neighborhood off the ledger — its businesses and the
    // roster workers at each. Facts are the names; the room is the reporter's.
    const prewrite = slice.prewrite || {};
    const food = slice.kind === 'food-workplaces';
    brief = {
      kind: food ? 'food-workplaces' : 'economic-storefront',
      hood: clean(slice.hood, 80) || null,
      pulseClass: clean(prewrite.pulseClass, 100) || null,
      economicFrame: clean(prewrite.angle, 500) || null,
      hook: clean(prewrite.hookLine, 500) || null,
      namedBusinesses: uniq(prewrite.namedBusinesses).slice(0, 8),
      workplaces: (slice.businesses || []).slice(0, 5).map(b => clean(
        [b.name, b.sector, (b.staff || []).slice(0, 4).map(w => w.name + (w.role ? ' (' + w.role + ')' : '')).join('; ') || 'no roster names']
          .filter(Boolean).join(' — '), 300)),
      engineColour: uniq((slice.seeds || []).flatMap(sd => sd.citizenEvents || [])).slice(0, 6),
      roomIsYours: food
        ? 'the line, the regulars, the pace, the tip jar, what the cook is worried about'
        : 'the counter, the hiring board, the back office, what the owner is worried about',
      forbidden: uniq(prewrite.forbidden).slice(0, 8),
      sceneRule: clean(slice.scene && slice.scene.colorRoom, 500) || null,
    };
  } else if (slice.kind === 'evening-life') {
    const prewrite = slice.prewrite || {};
    const seat = slice.packetSeat || {};
    const texture = slice.texture || {};
    const signals = slice.signals || {};
    const fame = (signals.fame || []).map(row => clean(
      [row && row.name, row && row.venue, row && row.label].filter(Boolean).join(' — '), 240));
    brief = {
      kind: 'evening-life',
      bag: clean(seat.bag || prewrite.bagRecommend, 80) || null,
      pulseClass: clean(seat.pulseClass || prewrite.pulseClass, 100) || null,
      pulseLabel: clean(seat.pulseLabel || '', 300) || null,
      namedEvents: uniq([...(texture.cityEvents || []), ...(texture.tv || []), ...(texture.movies || [])]).slice(0, 8),
      namedPlaces: uniq([...(texture.restaurants || []).map(v => v && v.name),
        ...(texture.nightlife || []).map(v => v && v.name)]).slice(0, 8),
      famousSightings: uniq([...(texture.famous || []), ...fame]).slice(0, 8),
      streamingTrend: clean(texture.streamingTrend, 240) || null,
      sceneRule: clean(slice.scene && slice.scene.colorRoom, 500) || null,
      sourcePointers: uniq([seat.bagDoc, ...(slice.pointers || [])]).slice(0, 5),
    };
  } else if (slice.kind === 'public-safety') {
    const prewrite = slice.prewrite || {};
    brief = {
      kind: 'public-safety',
      pulseClass: clean(slice.pulse && slice.pulse.className, 100) || null,
      safetyFrame: clean(slice.story && (slice.story.angle || slice.story.label), 500) || null,
      classificationNote: clean(prewrite.classificationNote, 500) || null,
      anchorFacts: uniq(prewrite.anchorFacts).slice(0, 8),
      missing: uniq(prewrite.missing).slice(0, 8),
      practicalClose: clean(prewrite.practicalClose, 300) || null,
      sceneRule: clean(slice.scene && slice.scene.colorRoom, 500) || null,
      sourcePointers: uniq(slice.pointers || []).slice(0, 5),
    };
  } else if (slice.kind === 'civic-domain' && slice.packetSeat &&
      slice.packetSeat.seat && slice.packetSeat.seat.domain === 'accountability-anomaly') {
    const prewrite = slice.packetSeat.prewrite || {};
    brief = {
      kind: 'civic-investigation',
      method: clean(prewrite.method, 40) || 'KNOWN_UNKNOWN',
      missing: uniq(prewrite.missing).slice(0, 6),
      reportingEvidence: prewrite.reportingEvidence || {
        recordChecks: { state: 'NOT_SUPPLIED', events: [] },
        requestEvents: { state: 'NOT_SUPPLIED', events: [] },
        responseEvents: { state: 'NOT_SUPPLIED', events: [] },
        responsibleEntities: { state: 'NOT_SUPPLIED', entities: [] },
      },
      silenceClock: prewrite.silenceClock && prewrite.silenceClock.state === 'UNESTABLISHED'
        ? { state: 'UNESTABLISHED', value: null, src: null }
        : null,
      forbidden: uniq(prewrite.forbidden).slice(0, 6),
    };
  } else if (slice.kind === 'civic-domain' && slice.packetSeat &&
      slice.packetSeat.seat && slice.packetSeat.seat.domain === 'infrastructure-transit') {
    const prewrite = slice.packetSeat.prewrite || {};
    brief = {
      kind: 'infrastructure-systems',
      method: clean(prewrite.method, 40) || 'INCIDENT_LINK_WARNING',
      missing: uniq(prewrite.missing).slice(0, 6),
      cascade: prewrite.cascade && prewrite.cascade.state === 'UNESTABLISHED'
        ? { state: 'UNESTABLISHED', facts: [], link: null, src: null }
        : null,
      forbidden: uniq(prewrite.forbidden).slice(0, 6),
    };
  } else if (slice.kind === 'civic-domain' && slice.packetSeat &&
      slice.packetSeat.seat && slice.packetSeat.seat.domain === 'health') {
    const prewrite = slice.packetSeat.prewrite || {};
    brief = {
      kind: 'health-service',
      method: clean(prewrite.method, 40) || 'ACCESS_TIMELINE_HUMAN_COST',
      missing: uniq(prewrite.missing).slice(0, 6),
      humanConsequence: prewrite.humanConsequence &&
        prewrite.humanConsequence.state === 'UNESTABLISHED'
        ? { state: 'UNESTABLISHED', subjects: [], facts: [], src: null }
        : null,
      forbidden: uniq(prewrite.forbidden).slice(0, 6),
    };
  } else if (slice.kind === 'civic-domain' && slice.packetSeat &&
      slice.packetSeat.seat && slice.packetSeat.seat.domain === 'education-youth') {
    const prewrite = slice.packetSeat.prewrite || {};
    brief = {
      kind: 'education-stability',
      method: clean(prewrite.method, 40) || 'PROGRAM_CONTINUITY_ACCESS',
      missing: uniq(prewrite.missing).slice(0, 6),
      stabilityEvidence: prewrite.stabilityEvidence &&
        prewrite.stabilityEvidence.state === 'UNESTABLISHED'
        ? { state: 'UNESTABLISHED', participants: [], facts: [], src: null }
        : null,
      forbidden: uniq(prewrite.forbidden).slice(0, 6),
    };
  } else if (slice.kind === 'civic-domain' && slice.packetSeat &&
      slice.packetSeat.seat && slice.packetSeat.seat.domain === 'environment') {
    const prewrite = slice.packetSeat.prewrite || {};
    brief = {
      kind: 'weather-ground',
      method: clean(prewrite.method, 40) || 'CONDITION_BASELINE',
      missing: uniq(prewrite.missing).slice(0, 6),
      impactEvidence: prewrite.impactEvidence &&
        prewrite.impactEvidence.state === 'UNESTABLISHED'
        ? { state: 'UNESTABLISHED', subjects: [], facts: [], src: null }
        : null,
      forbidden: uniq(prewrite.forbidden).slice(0, 6),
    };
  }
  if (!brief) return null;
  return Object.values(brief).some(value => Array.isArray(value) ? value.length : value)
    ? brief
    : null;
}

const PLANNING_SKIP_FACT = /^(?:CASINO|CITY MONEY|DEBT):/;
// Claims about the day itself, shared by every seat: never assignment anchors, never article
// prose, never a source of approved numbers (Y3C8 would approve a stray "3" and "8").
const AMBIENT_FACT = /^(?:Calendar|Current cycle):/i;

// Test shell only (pipeline.111; builder 2026-11-10: "they can write about whatever they want, they can see
// what's active", "let them decide if what is given is what they want to cover", "a cron may pass"). The
// seat is handed no assignment, approach or hook: what is on the record this cycle and who it can call. It
// answers with its own pick or a pass. cron-desk-run.js asks for this packet only with the test-shell folder
// set (GODWORLD_TEST_ANGLE), so no scheduled wake can receive it.
//   free.rows — the seat's own beat record, the same lines an assigned wake carries, with no line made the story
//   free.week — [{ text, src }] lines of the city's week
//   free.background — the seat's short written background (who they are, how they work, how they talk), when one is given
function buildFreeAnglePacket({ cycle, desk, reporter, story, slice, candidates: modeCandidates, free }) {
  const known = [];
  const push = (text, src, max) => {
    const t = clean(text, max);
    const s = clean(src, 300);
    if (t && s && !known.some(claim => claim.text === t && claim.src === s)) known.push({ t: 'FACT', text: t, src: s });
  };
  if (free.rows) {
    const src = (story && story.ref) || 'beat record';
    const prewrite = (slice && (slice.prewrite || (slice.packetSeat && slice.packetSeat.prewrite))) || {};
    const prewriteEvidence = prewrite.evidence || [];
    // A seat's record lines arrive whole (agy 2026-11-24 Anthony step 2 #1: cut at 500, 9 of his 10 C117 feed rows lost
    // their Stats; the same cut took most of Jordan's every-sector line (6,528 chars), two of Jax's (2,625) and one of
    // Trevor's). The records are built in code and bounded there; prewrite.factChars, when a record sets it, still rules.
    const maxChars = Number(prewrite.factChars) || 8000;
    for (const fact of (prewrite.anchorFacts || []).concat(prewrite.presentFacts || [])) {
      const text = clean(fact, maxChars);
      if (!text || PLANNING_SKIP_FACT.test(text)) continue;
      if (/\b(?:do not|never)\s+(?:invent|lead|print|publish|assert|name|use)\b/i.test(text)) continue;
      const evidence = prewriteEvidence.find(row => row && clean(row.text, maxChars) === text);
      push(text, (evidence && evidence.src) || src, maxChars);
    }
  }
  for (const line of free.week || []) push(line && line.text, line && line.src, 2000);
  if (!known.length) throw new Error('free W1 Packet has nothing on the record to show the seat');
  const candidates = (modeCandidates === undefined ? (story ? candidateRows(story, slice) : []) : modeCandidates)
    .filter(candidate => isLedgerPop(candidate.pop) && !isLedgerFillCandidate(candidate))
    .slice(0, (slice && slice.prewrite && slice.prewrite.peopleCap) || 12);
  const hasTargetCandidates = candidates.length > 0;
  return assertBase({
    v: VERSION,
    wake: 'W1',
    actor: { id: reporter && reporter.popid || null, name: reporter && reporter.name || null,
      role: 'desk reporter', desk,
      ...(clean(free.background, 1500) ? { background: clean(free.background, 1500) } : {}) },
    task: { goal: 'Decide what, if anything, you want to write this cycle' },
    signal: { kind: 'own-pick', hood: null, score: null, src: 'the record of C' + clean(cycle) },
    exposure: { basis: ['own-pick'],
      candidates: candidates.map(c => ({ pop: c.pop, name: c.name, profile: clean(c.profile, 300),
        why: c.why, role: c.role, hood: c.hood,
        mode: c.mode, sourceKind: c.sourceKind, evidence: c.evidence, ...personCard(c) })),
      ...(slice && slice.writerSubjects ? { writerSubjects: slice.writerSubjects } : {}) },   // pipeline.131 Cut 2b
    known,
    limits: {
      assert: ['FACT'],
      reason: ['INTERPRETATION', 'INTENTION', 'LEAD'],
      never: ['new named person', 'new institution', 'new event', 'new date', 'new number'],
      rule: 'A reporter plan may form a hunch, but a hunch is not a fact.',
    },
    output: {
      format: 'json-only',
      schema: {
        pass: 'true when nothing here is a piece you want to write this cycle; then give only why',
        chase: 'string — what you want to write this cycle and how you will go after it, in your own voice. Not JSON.',
        focus: 'string', why: 'string', checks: ['string'],
        // pipeline.111 (builder 2026-11-25: "take the restriction out, keep the cap"): a target is the seat's own pick —
        // a person on this record or any citizen; up to QUOTE_CITIZEN_CAP are asked
        targets: free.interviews === false ? []
          : [{ pop: 'the person\'s popid — from this record, or the popid citizen_lookup gives you', question: 'string', basis: 'string — what in their life ties them to the story you are chasing' }],
        interpretation: 'string', unverifiedLead: ['string'] },
      rule: (free.interviews === false ? 'You interview no one; return targets as an empty array. '
        : 'A target is someone whose life touched the story you are chasing, whoever you want to hear from: a person on this record or anyone in the city (citizen_lookup gives their popid and their life). Up to four are asked. Do not invent people or identifiers. ') +
        'chase is the human story-doc slot. Do not serialize this plan object into chase.',
    },
  }, 'W1');
}

function isFreeAngleInput(input) {
  const basis = input && input.exposure && input.exposure.basis;
  return Array.isArray(basis) && basis.includes('own-pick');
}

function buildAnglePacket({ cycle, desk, reporter, story, approach, slice, lane, candidates: modeCandidates, free }) {
  if (free) return buildFreeAnglePacket({ cycle, desk, reporter, story, slice, candidates: modeCandidates, free });
  if (!story) throw new Error('W1 Packet requires an assigned story');
  const src = story.ref || 'assignment';
  const known = [
    refClaim('FACT', story.label || story.angle, src),
  ];
  if (story.hookLine) known.push(refClaim('FACT', story.hookLine, src));
  // research.29 (agy hunt 1): a story's own typed facts — who the UNDOCKED pilot
  // is in the city, their career as the sports feed wrote it — are known claims,
  // not assignment prose: task.assignment is capped at 500 chars and the V2
  // auditor approves numbers only from known/approvedFacts.
  for (const fact of (Array.isArray(story.facts) ? story.facts : [])) {
    const text = clean(fact, 500);
    if (text && !known.some(claim => claim.text === text && claim.src === src)) known.push(refClaim('FACT', text, src));
  }
  if (slice && slice.contradiction) {
    if (slice.contradiction.a) known.push(refClaim('FACT', slice.contradiction.a,
      slice.contradiction.aSrc || src));
    if (slice.contradiction.b) known.push(refClaim('FACT', slice.contradiction.b,
      slice.contradiction.bSrc || src));
  }
  if (slice && slice.scene && slice.scene.weather) {
    known.push(refClaim('FACT', slice.scene.weather, 'World_Config/weather snapshot for C' + cycle));
  }
  if (slice && slice.scene && slice.scene.neighborhoodTexture) {
    known.push(refClaim('FACT', slice.scene.neighborhoodTexture, src));
  }
  // The civic-domain seats (Carmen, Luis) hand their slice over as
  // { ...slice, packetSeat }: the seat's prewrite sits one level down. Read only
  // at the top, its anchor facts — the initiative, budget and office lines —
  // never reached the Packet and the seat wrote from one line (C109: 3 facts).
  const prewrite = (slice && (slice.prewrite || (slice.packetSeat && slice.packetSeat.prewrite))) || {};
  const prewriteEvidence = prewrite.evidence || [];
  for (const fact of prewrite.anchorFacts || []) {
    const text = clean(fact, 500);
    if (PLANNING_SKIP_FACT.test(text || '')) continue;
    const evidence = prewriteEvidence.find(row => row && clean(row.text, 500) === text);
    const factSrc = clean(evidence && evidence.src, 300) || clean(src, 300);
    if (text && !/\b(?:do not|never)\s+(?:invent|lead|print|publish|assert|name|use)\b/i.test(text) &&
        !known.some(claim => claim.text === text && claim.src === factSrc)) {
      known.push(refClaim('FACT', text, factSrc));
    }
  }
  // The planner picks a chase; the casino, city-treasury and debt lines are
  // money context for the writer, not the plan. Business desk C110 (2026-10-05):
  // with 11 of them in W1 `known` both models answered with a fact-id lattice
  // instead of the plan form (0 of 9 valid); without them 6 of 8 were valid and
  // the rest fell to the resample. The writer wake reads the slice, not this list.
  for (const fact of prewrite.presentFacts || []) {
    const text = clean(fact, 500);
    if (PLANNING_SKIP_FACT.test(text || '')) continue;
    if (text && !known.some(claim => claim.text === text && claim.src === clean(src, 300))) {
      known.push(refClaim('FACT', text, src));
    }
  }
  // pipeline.86: the Cycle's calendar rides W2 and W3 (calendarFact below), not this list: the W1
  // planners answer with a fact-id lattice instead of the plan form when `known` carries more than the
  // slice (C110 business desk above; C113 all six desks after the calendar line was added here).
  // Interview exposure is identity-bearing: unresolved names may remain in the
  // assigned facts, but only ledger-resolved POPIDs can become W2 targets.
  // pipeline.81 S3 (builder 2026-10-16, supersedes the 2026-09-30 touched-or-nobody ruling for slice
  // names): "I drop any guard on a citizen being interviewed. If they are in the whatever wakes them
  // wakes them." Identity stays (a ledger POPID), and a ledger fill-in that no slice named stays out.
  const candidates = (modeCandidates === undefined ? candidateRows(story, slice) : modeCandidates)
    .filter(candidate => isLedgerPop(candidate.pop) && !isLedgerFillCandidate(candidate))
    .slice(0, (slice && slice.prewrite && slice.prewrite.peopleCap) || 12);
  const hasTargetCandidates = candidates.length > 0;
  const creativeBrief = creativeBriefFromSlice(slice);
  const packet = {
    v: VERSION,
    wake: 'W1',
    actor: { id: reporter && reporter.popid || null, name: reporter && reporter.name || null,
      role: 'desk reporter', desk },
    task: { goal: 'Plan one Article chase without choosing a new assignment',
      assignment: clean(story.angle || story.label, 500), approach: clean(approach, 900) || null,
      ...(creativeBrief ? { creativeBrief } : {}) },
    signal: { kind: story.kind || 'story-signal', hood: story.hood || null,
      score: story.stinkScore == null ? null : story.stinkScore, src,
      ...(clean(story.team, 60) ? { team: clean(story.team, 60) } : {}) },
    exposure: { basis: ['editor-assignment', 'desk-signal'],
      candidates: candidates.map(c => ({ pop: c.pop, name: c.name, profile: clean(c.profile, 300),
        why: c.why, role: c.role, hood: c.hood,
        mode: c.mode, sourceKind: c.sourceKind, evidence: c.evidence, ...personCard(c) })),
      ...(slice && slice.writerSubjects ? { writerSubjects: slice.writerSubjects } : {}) },   // pipeline.131 Cut 2b
    known: uniqueClaims(known),
    limits: {
      assert: ['FACT'],
      reason: ['INTERPRETATION', 'INTENTION', 'LEAD'],
      never: ['new named person', 'new institution', 'new event', 'new date', 'new number'],
      rule: 'A reporter plan may form a hunch, but a hunch is not a fact. Preserve angle autonomy inside the assigned signal.',
    },
    output: {
      format: 'json-only',
      schema: {
        chase: 'string — beat plan in the reporter register: where they stand, who they chase, what does not line up. Not JSON. Third-person allowed.',
        focus: 'string', why: 'string', checks: ['string'],
        targets: hasTargetCandidates
          ? [{ pop: 'supplied non-empty candidate pop', question: 'string', basis: 'string' }]
          : [],
        interpretation: 'string', unverifiedLead: ['string'] },
      rule: (hasTargetCandidates
        ? 'Every target must use a supplied non-empty candidate pop. Do not invent people or identifiers. '
        : 'No target candidate was supplied. Return targets as an empty array; do not invent a person or identifier. ') +
        'chase is the human story-doc slot. Do not serialize this plan object into chase.',
    },
  };
  if (Array.isArray(lane) && lane.length) {
    packet.signal.nearby = lane.slice(0, 5).map(e => ({ text: clean(e.label, 240), src: clean(e.ref, 240) }));
  }
  return assertBase(packet, 'W1');
}

function parseJsonObject(text) {
  let raw = clean(text);
  const fenced = raw.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) raw = fenced[1].trim();
  try { return JSON.parse(raw); } catch (_) {}
  // pipeline.74 codex: one complete fenced object inside commentary that carries braces of its
  // own failed the first-{..last-} span. Exactly one fence that parses is the plan; two
  // competing fences stay invalid (they fall through to the span and fail).
  const fences = [...raw.matchAll(/```(?:json)?\s*([\s\S]*?)\s*```/gi)];
  if (fences.length === 1) { try { return JSON.parse(fences[0][1].trim()); } catch (_) {} }
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('model returned no JSON object');
  // Sharon Okafor C109 (2026-10-02): both angle draws died on "Expected property name
  // or '}' at position 2" and the log kept nothing of what the model sent. The error
  // carries the head of the text so the next one is diagnosable from the log alone.
  try { return JSON.parse(raw.slice(start, end + 1)); }
  catch (e) { throw new Error(String(e && e.message || e) + ' — model text begins: ' + JSON.stringify(raw.slice(start, start + 120))); }
}

function chaseIsJsonShaped(text) {
  const t = String(text || '').trim();
  if (!t) return true;
  if (t.charAt(0) === '{') {
    try { JSON.parse(t); return true; } catch (_) { /* fall through */ }
    const start = t.indexOf('{');
    const end = t.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try { JSON.parse(t.slice(start, end + 1)); return true; } catch (_) { /* not json */ }
    }
  }
  if (/I will verify the assigned fact/i.test(t) && /\bPOP-\d+/i.test(t)) return true;
  return false;
}

// A chase earns a block for REPLACING the assignment, never for merely
// coloring it (Mike-direct 2026-09-17): reporters cover what they want, they
// just can't break canon. A thin "record-only" pulse (angle == label ==
// hookLine, no hooks, no seeds — Tanya Cruz C107 / P Slayer C107, both
// same-day W1 failures) left almost no literal words for a legitimate,
// atmospheric chase to land on, since the reporter's whole mandate on that
// slice class is painting a room the packet never lists. Widen the anchor
// set past the angle/label/hookLine strings to the assignment's actual
// canon nouns — citizens and team — since a grounded chase is far more
// likely to name a player than to repeat the editor's exact hookLine back
// verbatim. This does not loosen the check itself: a chase about a genuinely
// different subject (no shared player, team, hood, or known fact) still
// fails exactly as before.
function chaseReplacesAssignment(chase, input) {
  const assignment = clean((input && input.task && input.task.assignment) || '');
  const hood = clean((input && input.signal && input.signal.hood) || '');
  const known = Array.isArray(input && input.known) ? input.known : [];
  // buildAnglePacket's returned packet carries no top-level `story` — the
  // assignment's actual canon nouns (citizen names) live in
  // exposure.candidates, built from that same story before it's dropped.
  const candidates = (input && input.exposure && input.exposure.candidates) || [];
  const candidateNames = candidates.map(function (c) { return c && c.name || ''; }).join(' ');
  // Ambient claims (the Cycle number, the calendar line) describe every seat's day, not this
  // assignment: "winter", "holiday", "oakland" from them would admit any chase (agy pipeline.86 #1).
  const blob = [
    assignment, hood,
    candidateNames,
    known.filter(function (k) { return !AMBIENT_FACT.test(k && k.text || ''); })
      .map(function (k) { return k && (k.text || k.t) || ''; }).join(' ')
  ].join(' ').toLowerCase();
  const tokens = blob.split(/[^a-z0-9-]+/).filter(function (w) {
    return w.replace(/-/g, '').length >= 5;
  });
  // The team is the one canon noun the 5-letter floor can never admit ("Oaks",
  // "A's"), so a fan-heat chase about "the Oaks' latest loss" that names no
  // player failed as off-assignment (P Slayer C109: 3 of 4 samples). It rides
  // signal.team and matches as a whole word at any length; lowering the floor
  // itself would let "with"/"from" pass anything.
  const team = clean((input && input.signal && input.signal.team) || '').toLowerCase().replace(/’/g, "'");
  if (!tokens.length) return false;
  const c = clean(chase).toLowerCase().replace(/’/g, "'");
  if (team) {
    const esc = team.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp('(^|[^a-z0-9])' + esc + '($|[^a-z0-9])').test(c)) return false;
  }
  return !tokens.some(function (t) { return c.indexOf(t) >= 0; });
}

function reporterChaseText(plan) {
  const chase = plan && plan.chase;
  if (!clean(chase)) throw new Error('W1 chase missing');
  if (chaseIsJsonShaped(chase)) throw new Error('W1 chase is JSON-shaped');
  return clean(chase, 700);
}

function validateAngleOutput(value, input) {
  let raw = typeof value === 'string' ? parseJsonObject(value) : value;
  // Jordan Velez C110 (2026-10-05): the model filed the whole plan inside {"output": {...}},
  // so every field read as missing on both draws. One envelope key holding the plan is the
  // same plan in a different shape — unwrap it, only when no plan field sits at the top.
  if (raw && typeof raw === 'object' && !Array.isArray(raw) && !('focus' in raw) && !('chase' in raw)) {
    const wrap = ['output', 'plan', 'result', 'response'].find(k => raw[k] && typeof raw[k] === 'object' && !Array.isArray(raw[k]));
    if (wrap) raw = raw[wrap];
  }
  const out = raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.assign({}, raw) : raw;
  const errs = [];
  // Test shell only (buildFreeAnglePacket): the seat chose for itself, so there is no assignment a plan can
  // replace, and a pass with its reason is a whole answer.
  const free = isFreeAngleInput(input);
  if (free && out && typeof out === 'object' && (out.pass === true || out.pass === 'true')) {
    if (!clean(out.why)) throw new Error('invalid W1 output: a pass needs its reason in why');
    return { pass: true, why: clean(out.why, 500), chase: '', focus: '', checks: [], targets: [],
      interpretation: '', unverifiedLead: [] };
  }
  // A lead filed as one string, or left null when there is none, is the same
  // plan in a different shape (Nia Rook C109, Sharon Okafor C108 each lost the
  // day to it) — the W2 contract already accepts "array or one string".
  if (out && typeof out === 'object' && !Array.isArray(out.unverifiedLead)) {
    const lead = clean(out.unverifiedLead);
    if (out.unverifiedLead == null || typeof out.unverifiedLead === 'string') {
      out.unverifiedLead = lead ? [lead] : [];
    }
  }
  for (const k of ['focus', 'why', 'interpretation']) if (!clean(out && out[k])) errs.push('missing ' + k);
  if (!clean(out && out.chase)) errs.push('missing chase');
  else if (chaseIsJsonShaped(out.chase)) errs.push('chase is JSON-shaped');
  else if (String(out.chase).trim().length < 40) errs.push('chase too short');
  else if (!free && chaseReplacesAssignment(out.chase, input)) errs.push('chase replaces the assignment');
  if (!Array.isArray(out && out.checks)) errs.push('checks must be an array');
  if (!Array.isArray(out && out.targets)) errs.push('targets must be an array');
  const allowed = new Set(((input && input.exposure && input.exposure.candidates) || []).map(c => c.pop).filter(Boolean));
  if (free) {
    for (const t of (out && out.targets) || []) {
      if (t && t.pop) t.pop = String(t.pop).trim().toUpperCase();
      const why = !t ? 'target must be an object' : !clean(t.question) || !clean(t.basis) ? 'target needs question+basis'
        : allowed.has(t.pop) ? null : reporterPickRefusal(t.pop, input);
      if (why) errs.push(why + (t && t.pop ? ' (' + t.pop + ')' : ''));
    }
  } else if (allowed.size) {
    for (const t of (out && out.targets) || []) {
      if (!t || !allowed.has(t.pop) || !clean(t.question) || !clean(t.basis)) errs.push('target must use a supplied pop with question+basis');
    }
  }
  // pipeline.89: a Voices plan IS its pick — no citizen named is a failed plan, caught here where the resample lives.
  const brief = input && input.task && input.task.creativeBrief;
  if (brief && brief.kind === 'beat-slice' && brief.domain === 'voices' && Array.isArray(out && out.targets) && !out.targets.length) {
    errs.push('a Voices plan must name the citizen(s) it picks in targets');
  }
  if (!Array.isArray(out && out.unverifiedLead)) errs.push('unverifiedLead must be an array');
  if (errs.length) throw new Error('invalid W1 output: ' + errs.join('; '));
  return {
    chase: clean(out.chase, 700),
    focus: clean(out.focus, 500), why: clean(out.why, 500),
    checks: uniq(out.checks).slice(0, 8),
    targets: (allowed.size || free)
      ? out.targets.slice(0, 8).map(t => ({ pop: t.pop, question: clean(t.question, 400), basis: clean(t.basis, 300) }))
      : [],
    interpretation: clean(out.interpretation, 500),
    unverifiedLead: uniq(out.unverifiedLead).slice(0, 8),
  };
}

const ATHLETE_ROLE_RE = /\b(?:athlete|player|pitcher|catcher|fielder|shortstop|baseman|outfielder|infielder|designated hitter|coach|roster)\b/i;

// pipeline.111: why a free plan's own pick cannot be asked, or null — not a ledger citizen, not active, the reporter, Tribune staff
function reporterPickRefusal(pop, input) {
  const row = ledgerRowForPop(pop);
  if (!row) return 'target is not a ledger citizen';
  if (!/^(active|unemployed)$/.test(String(row.Status || '').trim().toLowerCase())) return 'target is not an active citizen'; // engine.390 U7: out of work is still a citizen to interview
  if (String(input && input.actor && input.actor.id || '').toUpperCase() === String(pop).toUpperCase()) return 'target is the reporter';
  if (/^y/i.test(String(row['MED (y/n)'] || '').trim())) return 'target is Tribune staff';
  return null;
}

// pipeline.111: a seat's own pick outside the record's people, as an interview candidate. No evidence row: the record
// does not show them in the story; they answer from their own life (ownLifeInterviewPacket) and the reporter's question.
function reporterPickCandidate(target, cycle) {
  const row = ledgerRowForPop(target && target.pop);
  if (!row || reporterPickRefusal(target.pop, null)) return null;   // agy 2026-11-25 #5.4: the W2 re-check is the whole check
  const pop = String(row.POPID).trim().toUpperCase();
  const name = String(row.Name || '').replace(/\s+/g, ' ').trim() || [row.First, row.Last].filter(Boolean).join(' ');
  return { pop, name, role: row.RoleType || 'citizen', hood: row.Neighborhood || null,
    profile: [name, row.RoleType, row.Neighborhood].filter(Boolean).join(' — '),
    why: 'reporter-pick', mode: 'reporter-pick', sourceKind: 'reporter-pick',
    evidence: { source: 'the reporter\'s plan', basis: clean(target.basis, 300) },
    ...cardForPop(pop, cycle) };   // pipeline.131 Cut 2 + 5 (agy Cut 5 F4: the packet's Cycle, not the dump's)
}

let _ledgerByPop = null;
function ledgerRowForPop(pop) {
  const id = String(pop || '').trim().toUpperCase();
  if (!id || !/^POP-\d+$/.test(id)) return null;
  if (_ledgerByPop === null) {
    _ledgerByPop = new Map();
    try {
      const fs = require('fs');
      const path = require('path');
      // GODWORLD_LEDGER_SNAPSHOT: a test's fixture path (infrastructure.22); unset everywhere live
      const file = process.env.GODWORLD_LEDGER_SNAPSHOT || path.join(__dirname, '..', 'output', 'simulation_ledger_snapshot.jsonl');
      for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean)) {
        const row = JSON.parse(line);
        const pid = String(row.POPID || '').trim().toUpperCase();
        if (pid) _ledgerByPop.set(pid, row);
      }
    } catch (_) { /* snapshot optional in isolated tests */ }
  }
  return _ledgerByPop.get(id) || null;
}

function neighborsFromLedger(hood, opts) {
  const cap = (opts && opts.cap) || 4;
  const exclude = new Set((opts && opts.exclude || []).map(x => String(x).toUpperCase()));
  ledgerRowForPop('POP-00001');
  const rows = [...(_ledgerByPop || new Map()).values()].filter(r => {
    if (!/^(active|unemployed)$/.test(String(r.Status || '').trim().toLowerCase())) return false; // engine.390 U7
    const pop = String(r.POPID || '').trim().toUpperCase();
    return isLedgerPop(pop) && !exclude.has(pop);
  });
  const hoodName = clean(hood);
  const same = hoodName ? rows.filter(r => String(r.Neighborhood || '') === hoodName) : [];
  const rest = rows.filter(r => !same.includes(r));
  const street = r => /\b(?:baker|bartender|barista|server|line cook|cook|bakery)\b/i.test(String(r.RoleType || '')) ? 0 : 1;
  const rank = (a, b) => {
    const sw = street(a) - street(b);
    if (sw) return sw;
    const aw = String(a.SMPageId || '').trim() ? 0 : 1;
    const bw = String(b.SMPageId || '').trim() ? 0 : 1;
    if (aw !== bw) return aw - bw;
    return String(a.POPID).localeCompare(String(b.POPID));
  };
  same.sort(rank);
  rest.sort(rank);
  const out = [];
  for (const r of same.concat(rest)) {
    const cand = {
      pop: String(r.POPID).trim().toUpperCase(),
      name: r.Name || null,
      role: r.RoleType || null,
      hood: r.Neighborhood || null,
      profile: [r.Name, r.RoleType, r.Neighborhood].filter(Boolean).join(' — '),
      why: hoodName && r.Neighborhood === hoodName ? 'same-hood-ledger' : 'ledger-resident',
      ledgerFill: true,   // pipeline.81: provenance — the packet reached past the slice for this one
    };
    if (/\b(?:journalist|reporter|columnist|editor)\b/i.test(String(r.RoleType || ''))) continue;
    const block = quoteIneligibility(cand, opts && opts.desk, opts && opts.story);
    if (block === 'INSTITUTIONAL' || block === 'PRO_ATHLETE_CIVIC_INELIGIBLE') continue;
    out.push(cand);
    if (out.length >= cap) break;
  }
  return out;
}

function isAthleteRow(row, role) {
  const r = String(role || (row && row.RoleType) || '');
  if (ATHLETE_ROLE_RE.test(r)) return true;
  if (!row) return false;
  if (String(row.EconomicProfileKey || '') === 'SPORTS_OVERRIDE') return true;
  if (String(row.ClockMode || '').toUpperCase() === 'GAME') return true;
  if (String(row['UNI (y/n)'] || '').toLowerCase().startsWith('y')) return true;
  return false;
}

function isCivicStory(desk, story) {
  if (String(desk || '') === 'civic') return true;
  return /stuck-initiative|anomaly|initiative|accountability/i.test(String((story && story.kind) || ''));
}

/** A journalist may not invent a voice for someone the sim has never heard from. */
function quoteIneligibility(candidate, desk, story) {
  const row = ledgerRowForPop(candidate && candidate.pop);
  const role = (candidate && candidate.role) || (row && row.RoleType) || '';
  const civicWorker = candidate && candidate.sourceKind === 'civic-worker' &&
    candidate.mode === 'offices' && candidate.evidence && candidate.evidence.bizId &&
    (candidate.evidence.topicId || candidate.evidence.topic) &&
    candidate.evidence.source === 'output/beats/Employment_Roster.jsonl';
  if (/council|mayor|official|director|chief/i.test(role) && !civicWorker) return 'INSTITUTIONAL';
  if (isCivicStory(desk, story) && isAthleteRow(row, role)) return 'PRO_ATHLETE_CIVIC_INELIGIBLE';
  return null;
}

function questionFor(candidate, anglePlan, story) {
  const role = clean(candidate && candidate.role).toLowerCase();
  const focus = clean(anglePlan && anglePlan.focus, 260) || clean(story.angle || story.label, 260);
  if (/council|mayor|official|director|chief/.test(role)) {
    return 'Using only the supplied facts, what about "' + focus + '" creates accountability for you, and what answer do you want? Do not claim any past or future official action that is not in the Packet.';
  }
  // W1 makes the reporter write one question per target, and until C109 W2
  // threw it away: every citizen of every reporter answered the stock question
  // below, and every quote came back "I've heard folks talking about <focus>,
  // but honestly...". The reporter's question goes to the person it was written
  // for; the stock one stays for candidates the reporter never targeted.
  const planned = (anglePlan && anglePlan.targets || []).find(function (t) {
    return t && candidate && t.pop === candidate.pop;
  });
  const plannedQuestion = clean(planned && planned.question, 400);
  if (plannedQuestion) {
    return plannedQuestion + (/[?.!]$/.test(plannedQuestion) ? '' : '?') +
      ' Speak from your life. If the question assumes something that has not happened to you, say so plainly. Do not add a concrete example, object, event, or rumor that is not in the Packet.';
  }
  if (candidate && candidate.hood && story.hood && candidate.hood === story.hood) {
    return 'As a resident of ' + story.hood + ', what have you seen, felt, or understood about "' + focus + '"? Speak from your life. Do not add a concrete example, object, event, or rumor that is not in the Packet.';
  }
  return 'What have you seen, felt, or understood about "' + focus + '"? Speak from your life. Do not add a concrete example, object, event, or rumor that is not in the Packet.';
}

// pipeline.57 — ADR-0017 §1/§4: "same-neighborhood ... is not lived exposure; lived-context
// requires an addressable story-linked evidence row." No builder ever populated
// packet.exposure.evidence, so hasLivedEvidence() (newsroomInterviewContract.js) was
// permanently false and every interview fell back to direct-reaction, even for a
// citizen the engine itself named as this story's affected party.
//
// candidateRows() already marks the ONE non-addressable path: the neighborsFromLedger()
// proximity fallback stamps why:'same-hood-ledger'|'ledger-resident' when nothing more
// specific supplied a candidate. Every other why value — 'assignment', a desk's own
// label ('feed-names', 'bond-hop from interview pool', 'assigned-official', ...) —
// traces back through story.citizens/story.popids/a packet-seat pool to the SAME
// engine-authored citation carried in story.ref (buildWorldSummary.js: a specific
// sheet+row, a StorylineId, a feed cycle — verified addressable, never a bare label).
// A candidate reached only by that proximity fallback gets no evidence row; everyone
// else does, sourced to story.ref.
// 'same-hood-signal' (named on some other signal in the hood), 'city-resident'
// and 'bond-hop …' are the Jax slice's own bench fills — near the story, not in it.
const PROXIMITY_WHY = new Set(['same-hood-ledger', 'ledger-resident', 'same-hood-signal', 'city-resident']);
// pipeline.81: a citizen neighborsFromLedger reached for past the slice carries ledgerFill (provenance,
// not the why label — a slice can name a citizen with why 'same-hood-ledger', buildJaxSlice). Those are
// on nothing that woke the seat; every row the slice itself names is a target.
function isLedgerFillCandidate(candidate) { return !!(candidate && candidate.ledgerFill === true); }
function isProximityCandidate(candidate) {
  const why = String(candidate && candidate.why || '');
  return PROXIMITY_WHY.has(why) || /^bond-hop\b/.test(why);
}
function evidenceFor(candidate, story) {
  if (candidate && candidate.sourceKind === 'page-line' && candidate.evidence &&
      candidate.evidence.customId && candidate.evidence.excerpt) {
    return [{ id: 'EV-PAGE-' + crypto.createHash('sha256').update(candidate.pop + '|' +
      candidate.evidence.customId).digest('hex').slice(0, 10),
      src: candidate.evidence.customId, text: candidate.evidence.excerpt }];
  }
  // engine.53 T6: an exchange turn is the citizen's own words, same standing as a page line.
  if (candidate && candidate.sourceKind === 'exchange-line' && candidate.evidence &&
      candidate.evidence.source && candidate.evidence.excerpt) {
    return [{ id: 'EV-EXCH-' + crypto.createHash('sha256').update(candidate.pop + '|' +
      candidate.evidence.source + '|' + candidate.evidence.excerpt).digest('hex').slice(0, 10),
      src: candidate.evidence.source, text: candidate.evidence.excerpt }];
  }
  if (candidate && candidate.sourceKind === 'life-line' && candidate.evidence &&
      candidate.evidence.line && candidate.evidence.source) {
    return [{ id: 'EV-LIFE-' + crypto.createHash('sha256').update(candidate.pop + '|' +
      candidate.evidence.line).digest('hex').slice(0, 10),
      src: candidate.evidence.source, text: candidate.evidence.line }];
  }
  if (candidate && candidate.sourceKind === 'reporter-pick') return [];   // pipeline.111: the record does not place them in the story
  const ref = clean(story && story.ref, 300);
  if (!ref || ref === 'assignment') return [];
  // pipeline.81 makes a proximity row an interview target, but not a witness: same-neighborhood is
  // not lived exposure (ADR-0017 §1/§4), so it carries no evidence row and answers as a neighbor.
  if (isProximityCandidate(candidate)) return [];
  const pop = clean(candidate && candidate.pop, 40);
  if (!pop) return [];
  const id = 'EV-' + crypto.createHash('sha256').update(pop + '|' + ref).digest('hex').slice(0, 10);
  const text = clean((story && (story.hookLine || story.label || story.angle)), 400);
  if (!text) return [];
  return [{ id, src: ref, text }];
}

// pipeline.86: the Cycle's calendar as a FACT for the wakes that write from it (W2, W3). Appended after
// any cap so a long slice never pushes it out; null when the Cycle has no world summary.
function calendarFact(cycle) {
  const calendar = require('./beatSliceKit').calendarContext(cycle);
  return calendar ? refClaim('FACT', calendar.text, calendar.src) : null;
}

function buildReportPacket({ cycle, desk, reporter, angleInput, anglePlan, story, candidate }) {
  if (!story || !candidate) throw new Error('W2 Packet requires story+candidate');
  const src = story.ref || 'assignment';
  const streetLife = candidate.sourceKind === 'life-line' && candidate.evidence && candidate.evidence.line;
  const streetPage = candidate.sourceKind === 'page-line' && candidate.evidence && candidate.evidence.excerpt;
  const streetExchange = candidate.sourceKind === 'exchange-line' && candidate.evidence && candidate.evidence.excerpt;
  const known = streetPage
    ? [refClaim('INTERPRETATION', candidate.evidence.excerpt, candidate.evidence.customId)]
    : streetExchange
    ? [refClaim('INTERPRETATION', candidate.evidence.excerpt, candidate.evidence.source)]
    : streetLife
    ? [refClaim('FACT', candidate.evidence.line, candidate.evidence.source)]
    : (() => {
      // the interviewee's own lines first: a slice that threads many people must not hand person #3 only person #1's record
      const facts = (angleInput && angleInput.known || []).filter(c => c.t === 'FACT');
      const nm = String(candidate.name || '').trim().toLowerCase();
      const mine = nm ? facts.filter(c => String(c.text || '').toLowerCase().includes(nm)) : [];
      return mine.concat(facts.filter(c => !mine.includes(c))).slice(0, Math.max(8, mine.length));
    })();
  if (candidate.profile && !streetLife) known.push(refClaim('FACT', candidate.profile, 'Simulation_Ledger profile for ' + candidate.pop));
  // pipeline.131 Cut 2 (agy F1): where they work rides beside the profile, so a non-seat desk's interviewee sees it too
  if (candidate.work && !streetLife) known.push(refClaim('FACT', (candidate.name ? candidate.name + ' ' : '') + candidate.work,
    'Simulation_Ledger EmployerBizId + Business_Ledger for ' + candidate.pop));
  const calFact = calendarFact(cycle);
  if (calFact) known.push(calFact);
  const isOfficial = /council|mayor|official|director|chief/i.test(candidate.role || '');
  // pipeline.81 S3 (builder 2026-10-16): "I drop any guard on a citizen being interviewed." A citizen
  // reaches W2 only from the slice's pool, so an athlete or an official named there answers. An official
  // still gets the accountability question (questionFor): no official action the Packet does not supply.
  const block = null;
  const packet = {
    v: VERSION,
    wake: 'W2',
    actor: { id: candidate.pop, name: candidate.name, role: candidate.role || 'citizen', desk: null },
    task: { goal: 'Answer one reporter question from bounded lived experience',
      reporter: reporter && reporter.name || null,
      question: streetLife
        ? ('Your own current-cycle line says: "' + candidate.evidence.line + '". What did you ' +
          (candidate.evidence.predicate === 'attendance' ? 'see when you went to ' :
            candidate.evidence.predicate === 'watch' ? 'think when you watched ' :
              candidate.evidence.predicate === 'fan' ? 'do as a fan of ' : 'notice about ') +
          candidate.evidence.entity + '? Speak only from that line and your own reaction.')
        : streetPage
          ? ('Your own page at C' + candidate.evidence.cycle + ' says: "' +
            String(candidate.evidence.excerpt).replace(/[.\s]+$/, '') + '". Is that still how you see ' +
            candidate.evidence.entity + '? Speak only from that and your own reaction.')
        : questionFor(candidate, anglePlan, story) },
    signal: { kind: story.kind || 'story-signal', hood: story.hood || null,
      focus: clean(anglePlan && anglePlan.focus || story.angle || story.label, 500), src },
    exposure: { basis: uniq([candidate.why || 'assignment', candidate.hood === story.hood ? 'same-neighborhood' : null]),
      self: clean(candidate.profile, 400) || null,
      planTarget: (anglePlan && anglePlan.targets || []).find(t => t.pop === candidate.pop) || null,
      evidence: evidenceFor(candidate, story) },
    known,
    limits: {
      quoteEligible: !block,
      assert: ['FACT already supplied', 'your own feeling', 'your own intention'],
      classify: CLAIM_TYPES,
      never: ['invent a named person', 'invent a public event', 'invent a date', 'invent a count', 'turn suspicion into observation'],
      rule: (block === 'INSTITUTIONAL' ? 'This generic citizen-voice path cannot create an institutional statement. Return abstain; an office statement must come from the civic voice record. ' : '') +
      (block === 'PRO_ATHLETE_CIVIC_INELIGIBLE' ? 'A GAME-clock athlete is not a civic street source. Return abstain. ' : '') +
      'Private memory may shape emotion, but it is not evidence of a public event. INTERPRETATION stays abstract: feeling, meaning, accountability, or a question about supplied facts only—no new illustrative objects or actions. INTENTION is a personal demand or attention stance only—no meeting, schedule, funding, program, institutional act, or promise. Put every concrete unsupplied detail in unverifiedLead or abstain.',
    },
    output: {
      format: 'json-only',
      schema: { answer: 'quote|abstain',
        observation: [{ text: 'string', src: 'exact src from packet.known; empty when none' }],
        interpretation: ['string'], intention: ['personal intention only; no new institutional action'],
        unverifiedLead: ['string'],
        quoteParts: [{ t: 'INTERPRETATION|INTENTION', i: 'zero-based index into that array' }],
        limits: ['string'] },
      rule: 'The backend assembles the publishable quote from quoteParts. New firsthand claims belong in unverifiedLead unless packet.known supplies their exact source.',
    },
  };
  return assertBase(packet, 'W2');
}

function validateReportOutput(value, input) {
  const out = typeof value === 'string' ? parseJsonObject(value) : value;
  const errs = [];
  if (!out || !['quote', 'abstain'].includes(out.answer)) errs.push('answer must be quote|abstain');
  for (const k of ['observation', 'interpretation', 'intention', 'unverifiedLead', 'quoteParts', 'limits']) {
    if (!Array.isArray(out && out[k])) errs.push(k + ' must be an array');
  }
  const sources = new Set(((input && input.known) || []).map(c => c.src));
  if (out && out.answer === 'quote' && input && input.limits && input.limits.quoteEligible === false) {
    errs.push('generic citizen-voice path cannot publish an institutional quote');
  }
  for (const obs of out && Array.isArray(out.observation) ? out.observation : []) {
    if (!obs || !clean(obs.text) || !sources.has(obs.src)) errs.push('observation requires text + exact packet.known src');
  }
  const parts = [];
  for (const part of out && Array.isArray(out.quoteParts) ? out.quoteParts : []) {
    if (!part || !['INTERPRETATION', 'INTENTION'].includes(part.t) || !Number.isInteger(part.i)) {
      errs.push('quotePart must use INTERPRETATION|INTENTION + integer i');
      continue;
    }
    const list = part.t === 'INTERPRETATION' ? out.interpretation : out.intention;
    if (!Array.isArray(list) || !clean(list[part.i])) errs.push('quotePart index is out of range');
    else parts.push(clean(list[part.i], 700));
  }
  if (out && out.answer === 'quote' && !parts.length) errs.push('quote answer requires at least one valid quotePart');
  if (out && out.answer === 'abstain' && parts.length) errs.push('abstain cannot carry quoteParts');
  if (errs.length) throw new Error('invalid W2 output: ' + errs.join('; '));
  return {
    answer: out.answer,
    observation: out.observation.slice(0, 6).map(o => ({ text: clean(o.text, 600), src: clean(o.src, 300) })),
    interpretation: uniq(out.interpretation).slice(0, 6),
    intention: uniq(out.intention).slice(0, 4),
    unverifiedLead: uniq(out.unverifiedLead).slice(0, 6),
    quoteParts: out.quoteParts.slice(0, 6),
    publishableQuote: out.answer === 'quote' ? clean(parts.join(' '), 1400) : null,
    limits: uniq(out.limits).slice(0, 6),
  };
}

function buildWritePacket({ cycle, desk, reporter, story, approach, angleInput, anglePlan, interviews, lane }) {
  const facts = ((angleInput && angleInput.known) || []).filter(c => c.t === 'FACT');
  const calFact = calendarFact(cycle);
  if (calFact) facts.push(calFact);
  const usable = [];
  const leads = [];
  for (const q of interviews || []) {
    if (!q || !q.claims) continue;
    if (q.claims.publishableQuote) usable.push({ name: q.name, pop: q.pop,
      quote: q.claims.publishableQuote });
    for (const lead of q.claims.unverifiedLead || []) leads.push({ from: q.name, text: lead, usable: false });
  }
  const packet = {
    v: VERSION,
    wake: 'W3',
    actor: { id: reporter && reporter.popid || null, name: reporter && reporter.name || null,
      role: 'desk reporter', desk },
    task: { goal: 'Write one Article and machine-parseable INTAKE from the supplied evidence',
      assignment: clean(story && (story.angle || story.label), 500),
      approach: clean(approach, 900).replace(/Scene color is yours\s*\([^)]*\)\s*so long as it contradicts nothing on this slice\.?/i, '').trim() || null,
      voice: /jax|caldera/i.test(reporter && reporter.name || '')
        ? 'Short, hot, first-person accountability column. Open on the sourced contradiction, press the supplied accountable subject. No generic revitalization plea.'
        : null,
      ...(angleInput && angleInput.task && angleInput.task.creativeBrief
        ? { creativeBrief: angleInput.task.creativeBrief }
        : {}) },
    signal: { kind: story && story.kind || 'story-signal', hood: story && story.hood || null,
      src: story && story.ref || 'assignment',
      plan: anglePlan ? {
        // W1 is editorial reasoning, not evidence. Only its framing survives
        // into W3; checks, target rationales, and unverified leads do not.
        focus: anglePlan.focus,
      } : null },
    exposure: {
      subjects: (() => {
        const candidates = ((angleInput && angleInput.exposure && angleInput.exposure.candidates) || []);
        const officialTargets = new Set((anglePlan && anglePlan.targets || [])
          .map(t => t.pop)
          .filter(pop => {
            const candidate = candidates.find(c => c.pop === pop);
            return /council|mayor|official|director|chief/i.test(candidate && candidate.profile || '');
          }));
        const wanted = new Set([...officialTargets, ...usable.map(q => q.pop)]);
        // pipeline.131 Cut 2b (builder 2026-12-06: "Widen it , usage is currency so who gets choosen matters , hard coding the
        // same breaks the system , rhey see who was effected but shouldn't default on who to interview"): every W1 person
        // reaches the writer, each with their card; who may be quoted stays the interviews. A roster seat (Voices: 500+
        // page-owners, writerSubjects 'quoted') keeps the narrow list — the officials and the quoted.
        const wide = !(angleInput && angleInput.exposure && angleInput.exposure.writerSubjects === 'quoted');
        const byPop = new Map(candidates.map(c => [c.pop, c]));
        for (const q of usable) {
          if (!byPop.has(q.pop)) {
            // C109 Torres (2026-10-01): a W2 interviewee outside the W1 candidates reached
            // the writer as a bare name, and the writer invented a job for him (the medical
            // examiner became a plum-cart vendor). The ledger row names the job and the hood.
            const row = ledgerRowForPop(q.pop);
            const name = (q.inputPacket && q.inputPacket.actor && q.inputPacket.actor.name) || q.name;
            byPop.set(q.pop, {
              pop: q.pop, name: q.name,
              profile: [name, row && row.RoleType, row && row.Neighborhood].filter(Boolean).join(' — '),
              src: 'packet.W2.interview',
              ...cardForPop(q.pop, cycle),   // pipeline.131 Cut 2 + 5
            });
          }
          wanted.add(q.pop);
        }
        return [...byPop.values()]
          .filter(c => wide || wanted.has(c.pop))
          .map(c => ({ pop: c.pop, name: c.name, profile: c.profile,
            quotationEligible: usable.some(q => q.pop === c.pop), src: c.src || 'packet.W1.exposure',
            // agy Cut 5 F1: a roster seat (Voices) prints no card — no staff count, no week, no shared count — whoever the subject
            ...(wide ? personCard(c) : {}) }));   // pipeline.131 Cut 2
      })(),
      sources: usable,
      ...(angleInput && angleInput.exposure && angleInput.exposure.writerSubjects === 'quoted' ? { writerSubjects: 'quoted' } : {}),
      excludedLeads: leads.concat((anglePlan && anglePlan.unverifiedLead || [])
        .map(text => ({ from: reporter && reporter.name || 'reporter-plan', text, usable: false }))),
    },
    known: facts,
    limits: {
      assert: ['known FACT claims'],
      attribute: ['supplied publishableQuote lines'],
      reason: ['INTERPRETATION clearly framed as analysis'],
      never: ['assert excludedLead', 'invent a source', 'invent a hard event', 'invent a date or number', 'import a real-world Oakland entity'],
      rule: 'Style is free; claims are typed. Only exposure.sources contain attributable spoken words. Never quote or attribute a known FACT to an exposure.subject, and never imply that a subject made a statement. Scene texture may be sensory only and may not create a new event, person, business, institution, quote, count, or causal fact.',
    },
    output: {
      format: 'markdown-article',
      intake: {
        heading: '## INTAKE', oneRecordPerLine: true, omitEmptyTypes: true,
        lines: ['NAMES: <one citizen name> | <quoted-source OR subject OR mentioned>',
          'BIZ: <one business/org name> | <quoted-source OR subject OR mentioned>',
          'STORYLINE: <short-kebab-case-slug> | <advanced OR opened OR closed OR referenced>',
          'HOOD: <one neighborhood>', 'CLAIM: <one fact> | <one supplied source ref>'],
        never: ['comma-combine records', 'BIZ: None', 'invent a role enum'],
      },
      footer: '<!-- SELF-SCORE: question-answered=yes|no; affected-citizen-shown=yes|no; sim-state-cited=yes|no -->',
      rule: 'Article shape is assigned-fact lede, one scene, one Packet quote, unanswered question. Scene may be the supplied field or box score; it must not mint a room, access, dialogue, or count absent from this Packet. Index only what the Article prints. Repeat NAMES/BIZ/HOOD/CLAIM lines for multiple records. Every CLAIM must point to one supplied src.',
    },
  };
  // Adjacent lane events are useful during W1 planning, but are deliberately
  // absent from W3 until the plan selects and validates them as Article facts.
  return assertBase(packet, 'W3');
}

function prompt(packet) {
  assertBase(packet);
  return 'PACKET_JSON\n' + JSON.stringify(packet) + '\nEND_PACKET\nReturn only the output format requested by packet.output.';
}

module.exports = {
  VERSION, CLAIM_TYPES, WAKES, refClaim, assertBase, buildAnglePacket,
  validateAngleOutput, reporterChaseText, chaseIsJsonShaped, candidateRows, reporterPickCandidate,
  buildReportPacket, validateReportOutput,
  quoteIneligibility, isAthleteRow, ledgerRowForPop, neighborsFromLedger, isProximityCandidate, isLedgerFillCandidate,
  AMBIENT_FACT,
  buildWritePacket, parseJsonObject, prompt,
  personCard, workForPop, cardForPop,   // pipeline.131 Cut 2 + 5
};
