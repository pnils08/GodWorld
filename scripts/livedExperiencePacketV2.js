'use strict';

/**
 * Typed lived-experience Packet v2.
 *
 * LEP/1 proved that ordered JSON reduces context and exposes abstention, but a
 * model could still hide a concrete invention inside an INTERPRETATION. LEP/2
 * changes one variable: Wake 2 selects code-owned stance/question fragments,
 * and Wake 3 receives a code-owned Article claim manifest with stable local
 * IDs. The model may select and arrange claims; it may not author quote facts.
 */

const crypto = require('crypto');
const v1 = require('./livedExperiencePacket');

const VERSION = 'LEP/2';

const LATTICE = Object.freeze({
  stances: Object.freeze([
    { id: 'S_CONCERN', text: 'What this record shows concerns me.' },
    { id: 'S_MISMATCH', text: 'What the record shows does not line up with what I expected.' },
    { id: 'S_ATTENTION', text: 'This deserves a closer look.' },
    { id: 'S_ACCOUNTABILITY', text: 'Someone should answer for what the record shows.' },
  ]),
  questions: Object.freeze([
    { id: 'Q_ATTENTION', text: 'Why is this not getting more attention?' },
    { id: 'Q_OWNER', text: 'Who is responsible for answering this?' },
    { id: 'Q_NEXT', text: 'What happens next?' },
    { id: 'Q_GAP', text: 'What explains the gap in the record?' },
  ]),
  intentions: Object.freeze([
    { id: 'I_NONE', text: '' },
    { id: 'I_WATCH', text: 'I am going to keep watching this.' },
    { id: 'I_ANSWER', text: 'I want a clear answer.' },
    { id: 'I_PRESS', text: 'The Tribune should keep pressing for an answer.' },
  ]),
});

function clean(value, max) {
  const s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  return max && s.length > max ? s.slice(0, max) : s;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function idMap(rows) {
  return new Map((rows || []).map(row => [row.id, row]));
}

function claimId(claim) {
  return 'F-' + crypto.createHash('sha256')
    .update(clean(claim && claim.t) + '\n' + clean(claim && claim.text) + '\n' + clean(claim && claim.src))
    .digest('hex').slice(0, 12);
}

function attachFactIds(packet) {
  packet.known = (packet.known || []).map(claim => Object.assign({}, claim, {
    id: claim.id || claimId(claim),
  }));
  return packet;
}

function assertBase(packet, wake) {
  const errs = [];
  if (!packet || typeof packet !== 'object' || Array.isArray(packet)) errs.push('packet must be an object');
  if (packet && packet.v !== VERSION) errs.push('v must equal ' + VERSION);
  if (wake && packet && packet.wake !== wake) errs.push('wake must equal ' + wake);
  for (const key of ['actor', 'task', 'signal', 'exposure', 'known', 'limits', 'output']) {
    if (packet && packet[key] == null) errs.push('missing ' + key);
  }
  const factIds = new Set();
  for (const claim of (packet && packet.known) || []) {
    if (!clean(claim && claim.id) || factIds.has(claim.id)) errs.push('known claim requires unique id');
    factIds.add(claim && claim.id);
    if (!v1.CLAIM_TYPES.includes(claim && claim.t)) errs.push('known claim has invalid type');
    if (!clean(claim && claim.text) || !clean(claim && claim.src)) errs.push('known claim requires text+src');
  }
  if (packet && packet.wake === 'W3') {
    const manifest = packet.manifest;
    if (!manifest || !Array.isArray(manifest.approvedFacts) || !Array.isArray(manifest.approvedQuotes) ||
        !Array.isArray(manifest.approvedSubjects) || !Array.isArray(manifest.permittedInterpretationSlots) ||
        !Array.isArray(manifest.unverifiedLeads) || !Array.isArray(manifest.forbiddenClaimClasses) ||
        !Array.isArray(manifest.authorizedTexture) || !Array.isArray(manifest.textureConditions) ||
        !['exhaustive', 'load-bearing'].includes(manifest.policy)) {
      errs.push('W3 requires a complete Article claim manifest');
    } else {
      if (manifest.policy === 'load-bearing' &&
          (!packet.reviewProfile || packet.reviewProfile.canonPolicy !== 'load-bearing')) {
        errs.push('load-bearing manifest requires a matching reviewProfile');
      }
      const approvedFactIds = new Set(manifest.approvedFacts.map(row => row && row.id));
      const subjectIds = new Set(manifest.approvedSubjects.map(row => row && row.id));
      if (approvedFactIds.size !== manifest.approvedFacts.length ||
          [...approvedFactIds].some(id => !factIds.has(id))) errs.push('manifest facts must uniquely reference packet.known');
      const quoteIds = new Set();
      for (const quote of manifest.approvedQuotes) {
        if (!quote || !clean(quote.id) || quoteIds.has(quote.id)) errs.push('manifest quote ids must be unique');
        quoteIds.add(quote && quote.id);
        if (!subjectIds.has(quote && quote.speakerId)) errs.push('manifest quote speaker must be an approved subject');
        if ((quote && quote.factIds || []).some(id => !approvedFactIds.has(id))) errs.push('manifest quote references unknown fact');
      }
    }
  }
  if (errs.length) throw new Error('invalid LEP/2 Packet: ' + errs.join('; '));
  return packet;
}

function buildAnglePacket(args) {
  const packet = clone(v1.buildAnglePacket(args));
  packet.v = VERSION;
  const investigation = packet.task && packet.task.creativeBrief &&
    packet.task.creativeBrief.kind === 'civic-investigation';
  if (investigation) {
    const story = args && args.story || {};
    const source = clean(story.ref) || 'assignment';
    const safeAssignment = clean(story.angle || story.label, 500)
      .replace(/\s+—\s+remedy path \+ responsible office\s*$/i, '');
    packet.task.goal = 'Plan one evidence-bounded records brief without inventing a reporting trail';
    packet.task.assignment = safeAssignment;
    packet.known = packet.known.filter(claim =>
      !(clean(claim.text) === clean(story.label) && clean(story.label) !== safeAssignment));
    if (safeAssignment && !packet.known.some(claim =>
      clean(claim.text) === safeAssignment && clean(claim.src) === source)) {
      packet.known.unshift({ t: 'FACT', text: safeAssignment, src: source });
    }
    packet.output.rule += ' Missing reporting evidence is a typed state, not proof that an act or response did not occur.';
  }
  packet.known.unshift({
    t: 'FACT',
    text: 'Current cycle: C' + clean(args && args.cycle),
    src: 'cron-desk-run explicit cycle argument',
  });
  attachFactIds(packet);
  return assertBase(packet, 'W1');
}

function buildReportPacket(args) {
  const packet = clone(v1.buildReportPacket(args));
  packet.v = VERSION;
  attachFactIds(packet);
  packet.exposure = Object.assign({}, packet.exposure, {
    editorialTarget: Boolean(packet.exposure && packet.exposure.planTarget),
  });
  delete packet.exposure.planTarget;
  packet.lattice = clone(LATTICE);
  packet.limits.rule = (packet.limits.quoteEligible === false
    ? 'This generic citizen path cannot create an institutional statement; return abstain. '
    : '') +
    'Select supplied FACT ids and code-owned lattice ids only. Free text is allowed solely in unverifiedLead and never reaches Wake 3.';
  packet.output = {
    format: 'json-only',
    schema: {
      answer: 'quote|abstain',
      fact_ids: ['one or more ids from packet.known'],
      stance_id: 'one id from packet.lattice.stances; null on abstain',
      question_id: 'one id from packet.lattice.questions; null on abstain',
      intention_id: 'one id from packet.lattice.intentions; I_NONE allowed',
      unverifiedLead: ['free lead text; never publishable'],
      abstain_reason: 'institutional_path_required|insufficient_evidence|contract_conflict|other|null',
    },
    rule: 'The backend renders the quote from selected lattice ids. Do not write quote prose.',
  };
  return assertBase(packet, 'W2');
}

function selectedRow(rows, id, field, errs, required) {
  if (!id && !required) return null;
  const row = idMap(rows).get(id);
  if (!row) errs.push(field + ' must select a supplied lattice id');
  return row || null;
}

function validateReportOutput(value, input) {
  const out = typeof value === 'string' ? v1.parseJsonObject(value) : value;
  const errs = [];
  const leadValues = Array.isArray(out && out.unverifiedLead)
    ? out.unverifiedLead
    : (clean(out && out.unverifiedLead) ? [out.unverifiedLead] : null);
  const answer = out && out.answer;
  if (!['quote', 'abstain'].includes(answer)) errs.push('answer must be quote|abstain');
  if (!Array.isArray(out && out.fact_ids)) errs.push('fact_ids must be an array');
  if (!leadValues) errs.push('unverifiedLead must be an array or one non-empty string');
  const known = idMap((input && input.known) || []);
  const facts = [];
  for (const id of (out && Array.isArray(out.fact_ids) ? out.fact_ids : [])) {
    if (!known.has(id)) errs.push('fact_ids contains an unknown id');
    else if (!facts.includes(id)) facts.push(id);
  }
  if (answer === 'quote' && !facts.length) errs.push('quote requires at least one supplied fact id');
  if (answer === 'quote' && input && input.limits && input.limits.quoteEligible === false) {
    errs.push('generic citizen path cannot publish an institutional quote');
  }
  const stance = selectedRow(LATTICE.stances, out && out.stance_id, 'stance_id', errs, answer === 'quote');
  const question = selectedRow(LATTICE.questions, out && out.question_id, 'question_id', errs, answer === 'quote');
  const intention = selectedRow(LATTICE.intentions, out && out.intention_id, 'intention_id', errs, answer === 'quote');
  if (answer === 'abstain' && (out.stance_id || out.question_id || (out.intention_id && out.intention_id !== 'I_NONE'))) {
    errs.push('abstain cannot select publishable lattice fragments');
  }
  const allowedReasons = new Set(['institutional_path_required', 'insufficient_evidence', 'contract_conflict', 'other', null, undefined]);
  if (!allowedReasons.has(out && out.abstain_reason)) errs.push('invalid abstain_reason');
  if (errs.length) throw new Error('invalid LEP/2 W2 output: ' + errs.join('; '));

  const fragments = answer === 'quote' ? [stance.text, question.text, intention.text].filter(Boolean) : [];
  const selection = {
    facts,
    stance: stance && stance.id || null,
    question: question && question.id || null,
    intention: intention && intention.id || null,
  };
  const quoteId = answer === 'quote'
    ? 'Q-' + clean(input.actor && input.actor.id || 'UNKNOWN') + '-' +
      crypto.createHash('sha256').update(JSON.stringify(selection)).digest('hex').slice(0, 10)
    : null;
  return {
    answer,
    factIds: facts,
    stanceId: selection.stance,
    questionId: selection.question,
    intentionId: selection.intention,
    unverifiedLead: [...new Set((leadValues || []).map(v => clean(v, 500)).filter(Boolean))].slice(0, 6),
    abstainReason: out.abstain_reason || null,
    quoteId,
    publishableQuote: answer === 'quote' ? fragments.join(' ') : null,
  };
}

function manifestId(packet) {
  const basis = JSON.stringify({
    actor: packet.actor && packet.actor.id,
    facts: (packet.known || []).map(c => c.id),
    quotes: (packet.exposure && packet.exposure.sources || []).map(q => q.id),
  });
  return 'AM-' + crypto.createHash('sha256').update(basis).digest('hex').slice(0, 12);
}

function buildWritePacket(args) {
  const packet = clone(v1.buildWritePacket(args));
  packet.v = VERSION;
  const reviewProfile = args.reviewProfile ? clone(args.reviewProfile) : null;
  // The writer reads this packet whole: the seat file's closing line stays in the file, never in the writer's
  // material (builder 2026-11-11, "stop handing them a closing question"; codex F1).
  if (reviewProfile && reviewProfile.articleContract) delete reviewProfile.articleContract.closing;
  const investigation = packet.task && packet.task.creativeBrief &&
    packet.task.creativeBrief.kind === 'civic-investigation';
  const reportingEvidence = investigation && packet.task.creativeBrief.reportingEvidence || {};
  const hasReportingTrail = Object.values(reportingEvidence).some(group =>
    group && group.state !== 'NOT_SUPPLIED' &&
    ((Array.isArray(group.events) && group.events.length) ||
      (Array.isArray(group.entities) && group.entities.length)));
  if (investigation) {
    packet.exposure.excludedLeads = [];
    packet.task.writingMode = hasReportingTrail ? 'FULL_INVESTIGATION' : 'RECORDS_BRIEF';
    if (!hasReportingTrail) {
      packet.task.goal = 'Write the life this cycle\'s record produced. Lead with a named interviewed person or a Packet-named place. The tracker line is the weather, never the lede.';
      const safeAssignment = clean(args && args.story && (args.story.angle || args.story.label) ||
        packet.task.assignment, 500).replace(/\s+—\s+remedy path \+ responsible office\s*$/i, '');
      packet.task.assignment = safeAssignment;
      packet.signal.plan = { focus: safeAssignment };   // no handed closing (builder 2026-11-11)
      if (reviewProfile) {
        reviewProfile.articleContract = Object.assign({}, reviewProfile.articleContract, {
          targetWords: '400-700',
          opening: 'a named person or Packet-named place living the condition'
        });
        reviewProfile.authorizedTexture = (reviewProfile.authorizedTexture || [])
          .filter(rule => !/reporter's own act/i.test(rule));
      }
    }
  }
  const loadBearingPolicy = reviewProfile && reviewProfile.canonPolicy === 'load-bearing';
  const niaShow = reviewProfile && /^nia-rook-undocked/.test(String(reviewProfile.id || ''));
  const configuredRenderMode = reviewProfile && reviewProfile.articleContract &&
    reviewProfile.articleContract.renderMode;
  if (!investigation && configuredRenderMode === 'SOURCE_BRIEF') {
    packet.task.writingMode = 'SOURCE_BRIEF';
    packet.task.goal = niaShow
      ? (args.desk === 'undocked-digest' ? 'Cover the UNDOCKED week and its show history.' : 'Cover this UNDOCKED episode and its show history.')
      : 'Write the life this cycle\'s record produced. Lead with a named interviewed person or a Packet-named place. The feed or tracker line is the weather, never the lede.';
    if (niaShow) {
      packet.task.reportingQuestion = args.desk === 'undocked-digest'
        ? 'What did earlier approved UNDOCKED episodes record for the pilots in this week\'s assignment?'
        : 'What did earlier approved UNDOCKED episodes record for this pilot or the current board leader?';
      packet.output.rule = 'Index only what the Article prints. Repeat NAMES/BIZ/HOOD/CLAIM lines for multiple records. Every CLAIM must point to a supplied source ref.';
    }
    reviewProfile.articleContract = Object.assign({}, reviewProfile.articleContract, {
      targetWords: reviewProfile.articleContract.targetWords ||
        'evidence-bounded; length follows supplied public facts and exact quotes',
    });
  }
  // engine.270 — running stories on this desk's beat: engine events with their
  // own start and end, as plain lines. Context only. The writer labels nothing;
  // which storyline an article belongs to is resolved from its assignment's ref.
  const runningStories = (args.runningStories || []).filter(x => typeof x === 'string' && x.trim());
  packet.signal = packet.signal || {};
  packet.signal.runningStories = runningStories;
  if (runningStories.length) {
    packet.task.runningStoriesNote = 'signal.runningStories are events the city is already living ' +
      'through and where each one stands. Background only — write nothing about tracking them.';
  }
  if (reviewProfile) packet.reviewProfile = reviewProfile;
  attachFactIds(packet);
  const interviews = args.interviews || [];
  const approvedQuotes = interviews
    .filter(row => row && row.claims && row.claims.publishableQuote && row.claims.quoteId)
    .map(row => ({
      id: row.claims.quoteId,
      speakerId: row.pop,
      speakerName: row.name,
      text: row.claims.publishableQuote,
      factIds: row.claims.factIds || [],
      src: 'packet.W2[' + row.pop + ']',
    }));
  for (const source of args.officeRecords || []) {
    if (!source || source.sourceKind !== 'office-record' || !source.statementId ||
        !source.holderPopid || !source.speakerName || !source.quote || !source.filePath) {
      throw new Error('invalid office-record source for W3');
    }
    const id = 'Q-OFFICE-' + crypto.createHash('sha256')
      .update(source.filePath + '|' + source.statementId + '|' + source.quote)
      .digest('hex').slice(0, 12);
    approvedQuotes.push({ id, speakerId: source.holderPopid,
      speakerName: source.speakerName, text: source.quote, factIds: [],
      sourceKind: 'office-record', officeRecord: clone(source),
      src: source.filePath + '#' + source.statementId });
    // pipeline.131 Cut 2 (agy 2026-12-08 F3): widened W3 already lists most office holders — mark them quotable, never a
    // second card-less copy; one not yet listed is added with their card
    const present = packet.exposure.subjects.find(s => s.pop === source.holderPopid);
    if (present) present.quotationEligible = true;
    else packet.exposure.subjects.push({ pop: source.holderPopid, name: source.speakerName,
      profile: source.speakerName + ' — civic office holder',
      quotationEligible: true, src: source.filePath,
      ...(packet.exposure.writerSubjects === 'quoted' ? {} : v1.cardForPop(source.holderPopid, args.cycle)) });
  }
  const factMap = new Map(packet.known.map(claim => [claim.id, claim]));
  for (const row of interviews) {
    if (!row || !row.claims || !row.inputPacket) continue;
    const selected = new Set(row.claims.factIds || []);
    for (const claim of row.inputPacket.known || []) {
      if (selected.has(claim.id) && !factMap.has(claim.id)) factMap.set(claim.id, claim);
    }
  }
  packet.known = [...factMap.values()];
  packet.exposure.sources = approvedQuotes.map(q => ({
    id: q.id, pop: q.speakerId, name: q.speakerName, quote: q.text,
    factIds: q.factIds, src: q.src,
    ...(q.sourceKind ? { sourceKind: q.sourceKind, officeRecord: q.officeRecord } : {}),
  }));
  const approvedFacts = packet.known.map(c => ({ id: c.id, t: c.t, text: c.text, src: c.src }));
  const approvedFactIds = new Set(approvedFacts.map(c => c.id));
  for (const quote of approvedQuotes) {
    for (const id of quote.factIds) {
      if (!approvedFactIds.has(id)) throw new Error('LEP/2 quote references fact absent from W3 manifest: ' + id);
    }
  }
  const approvedSubjects = (packet.exposure.subjects || []).map(s => ({
    id: s.pop, name: s.name,
    profile: clean(s.profile, 300)
      .replace(/\s*\(POP-\d+\)/ig, '')
      .replace(/\s+—\s+POP-\d+\s*$/i, ''), src: s.src,
    quotationEligible: approvedQuotes.some(q => q.speakerId === s.pop),
    // pipeline.131 Cut 2: the person card, whole (the 300 clip is the profile's only)
    ...(s.work ? { work: clean(s.work, 400) } : {}),
    ...(Array.isArray(s.week) && s.week.length ? { week: s.week.slice() } : {}),
  }));
  packet.manifest = {
    id: null,
    policy: loadBearingPolicy ? 'load-bearing' : 'exhaustive',
    approvedFacts,
    approvedQuotes,
    approvedSubjects,
    permittedInterpretationSlots: [
      { id: 'P_EMPHASIS', rule: 'Choose which approved fact deserves emphasis; add no new factual premise.' },
      { id: 'P_ACCOUNTABILITY', rule: 'Ask who should answer; do not assert an unsupplied duty, action, or absence.' },
    ],
    unverifiedLeads: (packet.exposure.excludedLeads || []).map(lead => ({
      from: lead.from, text: lead.text, publishable: false,
    })),
    // Builder 2026-10-25 ("gate the facts, not the color" — S433, restated: "I'm walking the crons to
    // make up color"; "a packet has the canon, writing strict to it defeats the purpose"): the
    // per-seat texture lists ride as the seat's own notes, never a fence; there are no forbidden
    // claim classes. Invention is the job; the canon it may not contradict is the approved record.
    authorizedTexture: loadBearingPolicy ? clone(reviewProfile.authorizedTexture || []) : [],
    textureConditions: loadBearingPolicy ? clone(reviewProfile.textureConditions || []) : [],
    forbiddenClaimClasses: [],
  };
  // pipeline.131 Cut 5 (agy F5): the card rides the manifest once — the writer is handed the packet whole, so the same
  // week on exposure.subjects doubled it (25 KB of Celeste's 100 KB). exposure.subjects keeps who, not the card.
  for (const subj of packet.exposure.subjects || []) { delete subj.work; delete subj.week; }
  packet.manifest.id = manifestId(packet);
  packet.limits.assert = ['manifest.approvedFacts are canon — never contradict them'];
  packet.limits.attribute = ['a named ledger citizen speaks only in manifest.approvedQuotes or their own page line; everyone else speaks in your words'];
  packet.limits.rule = 'The Packet is what you know, not the fence around what you may write. The approved facts and the ledger are canon: never contradict them, and never import real-world Oakland (its people, businesses, landmarks, troubles). Everything else — the scene, the street, the weather in the room, unnamed people and what they say, new in-world places and businesses, what the city is talking about — is yours to invent; that colour is the job, and it never rewrites a canon fact. A named ledger citizen speaks only in their approved quote or their own page line.';
  if (investigation) {
    packet.limits.rule += ' For this investigation: do not invent official acts, requests, responses, files, duties, or offices for a named office or named citizen, and claim no reporting act (asked, requested, obtained, tracked) the record does not show. Attribute each approved quote exactly. Missing evidence stays unknown — never rewritten as "X did not happen," "no one did X," or "the absence proves X."';
    packet.manifest.permittedInterpretationSlots.push({
      id: 'P_KNOWN_UNKNOWN',
      rule: 'Contrast approved facts with creativeBrief.missing only; do not narrate a missing item as an event that occurred.'
    });
    if (!hasReportingTrail) {
      packet.limits.rule += ' Write 400-700 words as this reporter living the known condition. Do not print engine classifier names, severity labels, source row numbers, or a silence-clock section.';
    }
  }
  if (!approvedQuotes.length) {
    packet.limits.rule += ' No named ledger citizen spoke for this piece (manifest.approvedQuotes is empty): put no words in a named citizen\'s mouth. Unnamed voices are yours.';
  }
  if (packet.task.writingMode === 'SOURCE_BRIEF' && !niaShow) {
    packet.limits.rule += ' Do not brief the record. Open on a person or place living the condition.';
  }
  packet.output.preflight = {
    facts: 'select manifest.approvedFacts ids',
    quotes: 'select manifest.approvedQuotes ids',
    subjects: 'select manifest.approvedSubjects ids',
  };
  // Test shell only (pipeline.111; builder 2026-11-14: "be careful with hardcoded instruction in disguise", "the
  // conflict shouldn't be pulling the agent in separate directions and/or forcing an outcome"). A seat that
  // picked for itself is sent what it knows, who spoke, the canon limits and the INTAKE grammar the pipeline
  // parses: no article shape, no "who should answer" slot, no self-score footer. cron-desk-run.js passes `bare`
  // only for a test-shell angle that carried no assignment.
  if (args.bare) {
    packet.manifest.permittedInterpretationSlots = packet.manifest.permittedInterpretationSlots
      .filter(slot => slot.id !== 'P_ACCOUNTABILITY');
    packet.output.rule = 'Index only what the Article prints. Repeat NAMES/BIZ/HOOD/CLAIM lines for multiple records. Every CLAIM must point to one supplied src.';
    packet.output.footer = '';
    packet.task.approach = null;                                            // how to read the slice
    if (packet.task.creativeBrief) delete packet.task.creativeBrief.roomIsYours;   // a handed scene
  }
  return assertBase(packet, 'W3');
}

function numericTokens(text) {
  // a leading-dot decimal is one number (.762 is not 762 — agy Anthony step 4 #4); it reads as 0.762 to match the record
  return (String(text || '').match(/[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:st|nd|rd|th|%|\$)?/gi) || []).map(t => t.replace(/^([+-]?)\./, '$10.'));
}

function quotedSpans(text) {
  const spans = [];
  const re = /[“"]([^”"\n]{2,})[”"]/g;
  let match;
  while ((match = re.exec(String(text || '')))) spans.push(clean(match[1]));
  return spans;
}

// pipeline.62 — a quoted span can be a thing the reporter read, not a thing a
// person said. "For Lease" in a window is signage; treating it as fabricated
// speech killed a Carmen draft. Signage is short, sign-shaped (Title Case or
// ALL CAPS), and carries no attribution verb beside it. Anything with a
// speaker attached, or any span long enough to be a sentence, stays speech.
// Attribution sits on either side of the span — `she said, "…"` is as common as
// `"…," she said` — so both shoulders are checked.
const SPEECH_VERB = /\b(?:said|says|told|asked|adds?|added|replied|explained|shouted|called it)\b/i;

function isSignage(quote, bodyText) {
  const words = String(quote || '').trim().split(/\s+/).filter(Boolean);
  if (words.length > 3 || quote.length > 24) return false;
  if (!/^[A-Z0-9]/.test(quote)) return false;
  if (!words.every(w => /^[A-Z0-9][A-Za-z0-9.'’-]*$/.test(w))) return false;
  const body = String(bodyText || '');
  const idx = body.indexOf(quote);
  if (idx >= 0) {
    if (SPEECH_VERB.test(body.slice(Math.max(0, idx - 32), idx))) return false;
    if (SPEECH_VERB.test(body.slice(idx + quote.length, idx + quote.length + 32))) return false;
  }
  return true;
}

// Punctuation-insensitive form for quote matching. Writers split one approved
// quote across attribution ("Rain's coming," she said. "And every winter…") and
// the seam punctuation/capitalization drifts (em dash → comma-capital). The
// words are still verbatim canon; only the glyphs at the cut moved.
function normalizedSpeech(text) {
  return clean(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function publicEngineText(value) {
  return clean(value, 500)
    .replace(/\bstuck-initiative\b/gi, 'Initiative stall')
    .replace(/\bconstruction-planning\b/gi, 'the supplied planning phase')
    .replace(/\bmarked high\b/gi, 'flagged for review');
}

function renderRecordsBrief(packet) {
  assertBase(packet, 'W3');
  if (!packet.task || packet.task.writingMode !== 'RECORDS_BRIEF') {
    throw new Error('renderRecordsBrief requires W3 RECORDS_BRIEF mode');
  }
  const facts = packet.manifest.approvedFacts.filter(row => !ambientFact(row));
  if (!facts.length) throw new Error('RECORDS_BRIEF requires one approved non-runtime fact');
  const missing = packet.task.creativeBrief && packet.task.creativeBrief.missing || [];
  const quotes = packet.manifest.approvedQuotes || [];
  const subjects = new Map((packet.manifest.approvedSubjects || []).map(row => [row.id, row]));
  const closeQuestion = clean(packet.signal && packet.signal.plan && packet.signal.plan.closeQuestion, 400);
  const title = publicEngineText(packet.task.assignment).replace(/\s+stalled in\s+/i, ': stalled in ');
  const sourceLines = quotes.flatMap(quote => {
    const subject = subjects.get(quote.speakerId);
    const profile = subject && clean(subject.profile, 300);
    const prefix = clean(quote.speakerName, 160) + ' — ';
    const descriptor = profile && profile.startsWith(prefix) ? profile.slice(prefix.length) : profile;
    return [
      '**' + clean(quote.speakerName, 160) + (descriptor ? ' — ' + descriptor : '') + '**',
      '',
      '> “' + clean(quote.text, 4000) + '”',   // infrastructure.21: the quote whole (own-wake answers run to 2400, evidence-bound to 4000)
      ''
    ];
  });
  const lines = [
    '# ' + title,
    '',
    'The supplied record establishes the following:',
    '',
    ...facts.map(row => '- ' + publicEngineText(row.text)),
    '',
    'Those supplied claims define the current record for this brief.',
    '',
    ...(sourceLines.length ? [
      'The supplied source material identifies the following people:',
      '',
      ...sourceLines,
    ] : []),
    'The supplied record does not establish ' + missing.map(value => clean(value, 300)).join('; ') + '.',
    'Those gaps remain unknown. They are not evidence that a request, response, record check, or assignment of responsibility did not occur.',
    '',
    closeQuestion ? 'The open question is: ' + closeQuestion : null,
    '',
    '## INTAKE',
    ...quotes.map(quote => 'NAMES: ' + clean(quote.speakerName, 160) + ' | quoted-source'),
    packet.signal && packet.signal.hood ? 'HOOD: ' + clean(packet.signal.hood, 160) : null,
    'CLAIM: ' + clean(facts[0].text, 500) + ' | ' + clean(facts[0].src, 300),
    '<!-- SELF-SCORE: question-answered=no; affected-citizen-shown=' + (quotes.length ? 'yes' : 'no') + '; sim-state-cited=yes -->',
    ''
  ];
  return lines.filter(line => line !== null).join('\n');
}

// The runtime Cycle claim and the pipeline.86 calendar line describe every seat's day: context
// for the writer, never a brief bullet or paragraph, never a source of approved numbers (agy #1, #2).
function ambientFact(row) {
  return !!row && (row.src === 'cron-desk-run explicit cycle argument' || v1.AMBIENT_FACT.test(row.text || ''));
}
function publicBriefFacts(packet) {
  return packet.manifest.approvedFacts.filter(row => {
    if (ambientFact(row)) return false;
    const text = clean(row.text, 500);
    if (!text) return false;
    if (/(?:engine_audit|snapshot:|world_summary|desk_signal|patterns?\[|rows?\[|\s##\s)/i.test(text)) return false;
    if (/^Initiative_Tracker\s*\(InitiativeID\b/i.test(text)) return false;
    // pipeline.115: the record-form source ("Neighborhood_Map row(s) 10; finding C117-5")
    // is a pointer, never a brief fact — same as the old engine_audit form above.
    if (/\bfinding C\d+-\d+\b/.test(text) || /^the city record$/i.test(text)) return false;
    if (/\bfrontState\b/i.test(text)) return false;
    if (/^(?:NAMED|PERSON|VENUE|HOOD|TRAJECTORY|VOLUME|VIBE|MOVEMENT|WEATHER IMPACT|RETAIL VITALITY|EVENING RECORD)\s*:/i.test(text)) return false;
    if (/\bvolume\s+(?:of\s+)?\d+(?:\.\d+)?\b/i.test(text)) return false;
    if (/\bweather impact\b/i.test(text)) return false;
    if (/\bmovement\s+(?:is\s+)?restricted\b/i.test(text)) return false;
    if (/\b\d+\.\d+\b/.test(text)) return false;
    return true;
  }).map(row => {
    const text = clean(row.text, 500);
    const tracker = text.match(/^(.+?)\s*\|\s*Status\s+([^|]+?)\s*\|\s*phase\s+(.+)$/i);
    const sighting = text.match(/^sighting\s*\|\s*(.+?)\s+spotted at\s+(.+)$/i);
    return Object.assign({}, row, {
      text: tracker
        ? tracker[1] + ' is listed as ' + tracker[2].trim() + ', and its supplied phase is ' +
          tracker[3].trim().replace(/-/g, ' ') + '.'
        : sighting
          ? sighting[1].trim() + ' was spotted at ' + sighting[2].trim() + '.'
        : text,
    });
  });
}

function publicSubjectDescriptor(profile, name) {
  const escapedName = String(name || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const text = clean(profile, 300).replace(new RegExp('^' + escapedName + '\\s+—\\s+', 'i'), '');
  const role = (text.match(/(?:^|;\s*)role:\s*([^;]+)/i) || [])[1];
  const neighborhood = (text.match(/(?:^|;\s*)neighborhood:\s*([^;]+)/i) || [])[1];
  return [role, neighborhood].map(value => clean(value, 160)).filter(Boolean).join(', ') || null;
}

function renderSourceBrief(packet) {
  assertBase(packet, 'W3');
  if (!packet.task || packet.task.writingMode !== 'SOURCE_BRIEF') {
    throw new Error('renderSourceBrief requires W3 SOURCE_BRIEF mode');
  }
  const facts = publicBriefFacts(packet);
  if (!facts.length) throw new Error('SOURCE_BRIEF requires one public approved fact');
  const quotes = packet.manifest.approvedQuotes || [];
  const subjects = new Map((packet.manifest.approvedSubjects || []).map(row => [row.id, row]));
  const closeQuestion = 'What remains to be learned here?';
  const title = clean(facts[0].text, 500).replace(/[.!?]+$/, '');
  const sourceLines = quotes.flatMap(quote => {
    const subject = subjects.get(quote.speakerId);
    const descriptor = subject && publicSubjectDescriptor(subject.profile, quote.speakerName);
    return [
      clean(quote.speakerName, 160) + (descriptor ? ' — ' + descriptor : '') + ' said:',
      '',
      '> “' + clean(quote.text, 4000) + '”',   // infrastructure.21: the quote whole (own-wake answers run to 2400, evidence-bound to 4000)
      ''
    ];
  });
  const lines = [
    '# ' + title,
    '',
    ...facts.flatMap(row => {
      const text = clean(row.text, 500);
      return [text + (/[^.!?]$/.test(text) ? '.' : ''), ''];
    }),
    '',
    ...sourceLines,
    closeQuestion ? 'The next reporting question is: ' + closeQuestion : null,
    '',
    '## INTAKE',
    ...quotes.map(quote => 'NAMES: ' + clean(quote.speakerName, 160) + ' | quoted-source'),
    packet.signal && packet.signal.hood ? 'HOOD: ' + clean(packet.signal.hood, 160) : null,
    'CLAIM: ' + clean(facts[0].text, 500) + ' | ' + clean(facts[0].src, 300),
    '<!-- SELF-SCORE: question-answered=no; affected-citizen-shown=' + (quotes.length ? 'yes' : 'no') + '; sim-state-cited=yes -->',
    ''
  ];
  return lines.filter(line => line !== null).join('\n');
}

// pipeline.76 — the one package with writer tools (builder 2026-10-14: "take one journalist
// and give them tools"). A tool-result line the Article uses joins the claim manifest as a FACT
// with source tool:<name>:<args> BEFORE the audit and Rhea run, so a tool-fetched number is
// verified, not flagged. The evidence boundary moves by exactly the lines used; nothing a tool
// returned and the Article left alone is approved.
// Claim-specific admission (codex pipeline.76 #2 — the first rule admitted unrelated lines on a
// shared "3" or a generic five-word phrase). A tool line is used only when ONE unit of the body
// (a line, or a sentence inside a line) carries the line's anchor AND two of its significant
// numbers (two+ digits or a decimal), at least one not already approved. Anchor: a dossier
// line's season year; any other line's full two-word name. UNDOCKED history
// requires the pilot, earlier Cycle, and one result detail in the same unit. canon_search results (prior
// coverage, staged drafts) and any line holding quotation marks never become approved facts —
// retrieved speech is never laundered into the manifest. canon_recall (live 2026-11-11: what the paper
// already PUBLISHED, one hit per line, labeled [C<n> · kind]) approves one sentence of a hit at a time:
// a sentence with no quotation marks whose figure the Article prints in a unit that names that Cycle.
const TOOL_FACT_SOURCES = /^tool:(dossier_read|sheet_read|citizen_lookup|undocked_history|canon_recall):/;
function significantNumbers(text) {
  return numericTokens(text).map(v => v.toLowerCase()).filter(v => /\d{2,}|\d*\.\d+/.test(v));
}
function historyFieldUsed(unit, field, value) {
  if (value == null) return false;
  const escaped = String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(?:\\b' + field + '\\b\\s+(?:of\\s+)?' + escaped + '(?![\\d.])|' +
    '(?<![\\d.])' + escaped + '\\s+\\b' + field + '\\b)', 'i').test(unit);
}
// canon_recall helpers. unquotedProse drops every quoted span; an unmatched mark means a chunk boundary cut a
// quote, so everything from an open mark to the end (or from the start to a stray closing mark) goes too.
function unquotedProse(text) {
  let s = String(text || '').replace(/“[^“”]*”/g, ' ').replace(/"[^"]*"/g, ' ');
  s = s.replace(/^[^“]*”/, ' ');
  return s.replace(/[“"][\s\S]*$/, ' ');
}
const NAME_LEAD_WORDS = new Set(['The', 'A', 'An', 'In', 'On', 'At', 'By', 'For', 'But', 'And', 'Or', 'Its', 'It', 'He', 'She',
  'They', 'We', 'I', 'This', 'That', 'These', 'Those', 'His', 'Her', 'Their', 'Our', 'When', 'What', 'Who', 'Where', 'Why',
  'How', 'Cycle', 'After', 'Before', 'Since', 'As', 'If', 'So', 'Then', 'There', 'Here']);
function escapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function wholeWordRe(name) { return new RegExp('(?<![A-Za-z\'’])' + escapeRe(name) + '(?![A-Za-z\'’])'); }
// The figure and the lowercase words that follow it up to punctuation (at most three): "142 sick residents".
// null when nothing follows it that says what it counts — such a figure cannot be bound and is not approved.
function figurePhraseRe(sentence, value) {
  const m = String(sentence).toLowerCase().match(new RegExp('(?<![\\d.])' + escapeRe(value) + '%?\\s+([a-z][a-z\'’-]*(?:\\s+[a-z][a-z\'’-]*){0,2})'));
  if (!m) return null;
  return new RegExp('(?<![\\d.])' + escapeRe(value) + '%?\\s+' + m[1].split(/\s+/).map(escapeRe).join('\\s+') + '(?![a-z])', 'i');
}
function properNames(text) {
  return (String(text || '').match(/\b[A-Z][a-z'’]+(?:\s+[A-Z][a-z'’]+)*/g) || [])
    .map(seq => { const w = seq.split(/\s+/); while (w.length && NAME_LEAD_WORDS.has(w[0])) w.shift(); return w.join(' '); })
    .filter(name => name.length >= 4);
}
function selectUsedToolLines(draftText, candidates, packet) {
  const body = String(draftText || '').split(/^##\s+INTAKE\s*$/im)[0];
  const allowed = new Set(numericTokens([
    ...((packet && packet.manifest && packet.manifest.approvedFacts) || []).filter(r => !/^Calendar:/i.test(r && r.text || '')).map(r => r.text),
    ...((packet && packet.manifest && packet.manifest.approvedQuotes) || []).map(r => r.text),
  ].join('\n')).map(v => v.toLowerCase()));
  const units = [];
  for (const line of body.split('\n')) {
    if (!line.trim()) continue;
    units.push(line);
    for (const sent of line.split(/(?<=[.!?])\s+/)) if (sent !== line && sent.trim()) units.push(sent);
  }
  const unitNums = units.map(u => new Set(significantNumbers(u)));
  // engine.394 (agy re-review #1): a roster row's surname, suffix skipped ("Ramos Jr." -> Ramos); a surname two roster
  // rows share needs the full name in the sentence, so one player's line never approves a teammate's numbers
  const ROSTER_SRC = /^tool:sheet_read:(?:As_Roster|Oaks_Roster) (.+?) \(roster row\)$/;
  const surnameOf = who => who.trim().split(/\s+/).filter(t => !/^(jr|sr|ii|iii|iv)\.?$/i.test(t)).slice(-1)[0] || null;
  const rosterSurnames = {};
  for (const c of candidates || []) {
    const w = (String(c && c.src || '').match(ROSTER_SRC) || [])[1];
    const sn = w && surnameOf(w);
    if (sn) rosterSurnames[sn] = (rosterSurnames[sn] || new Set()).add(w);
  }
  const sentences = units.filter(u => !/(?<=[.!?])\s+\S/.test(u.trim()));   // one-sentence units only
  const sentenceNums = sentences.map(u => new Set(significantNumbers(u)));
  const out = [];
  const seen = new Set();
  for (const c of candidates || []) {
    const text = clean(c && c.text, 500);
    const src = clean(c && c.src, 300);
    if (!text || seen.has(text) || !TOOL_FACT_SOURCES.test(src)) continue;
    if (/^tool:canon_recall:/.test(src)) {
      const label = text.match(/^\[C(\d+) · [^\]]*\]\s*/);
      if (!label) continue;
      const cycle = label[1];
      const cycleRe = new RegExp('\\b(?:c' + cycle + '|cycle\\s+' + cycle + ')\\b', 'i');
      // An odd count of straight quote marks means a chunk cut a quote and which side is speech cannot be told:
      // the hit stays recall context for the writer and is never auto-approved (codex rereview R1).
      if (((text.match(/"/g) || []).length) % 2) continue;
      // Quoted speech is dropped BEFORE the split, so the inside of a multi-sentence quote is never read
      // as the paper's own sentence (codex F2).
      for (const sentence of unquotedProse(text.slice(label[0].length)).split(/(?<=[.!?])\s+/)) {
        const names = properNames(sentence).map(wholeWordRe);
        // A figure binds only with what it counts: the lowercase words right after it in this sentence (codex R2).
        const figures = significantNumbers(sentence).filter(v => v !== cycle)
          .map(v => ({ v, re: figurePhraseRe(sentence, v) })).filter(f => f.re && !allowed.has(f.v));
        if (!names.length || !figures.length) continue;
        // One Article sentence names that Cycle, carries one of this sentence's proper names whole, and prints
        // one of its figures with the same counted words. Anything less stays recall context, not an approved fact.
        const used = sentences.some((u, i) => cycleRe.test(u) && names.some(re => re.test(u)) &&
          figures.some(f => sentenceNums[i].has(f.v) && f.re.test(u)));
        const fact = clean('C' + cycle + ' published: ' + sentence, 500);
        if (used && !seen.has(fact)) { seen.add(fact); out.push({ text: fact, src }); }
      }
      continue;
    }
    if (/["“”]/.test(text)) continue;
    if (/^tool:undocked_history:/.test(src)) {
      const cycle = (text.match(/^C(\d+)\s+UNDOCKED:/) || [])[1];
      const name = (text.match(/UNDOCKED:\s+([A-Z][^—;]+?)\s+—/) || [])[1];
      if (!cycle || !name) continue;
      const credits = (text.match(/— credits (unsettled|[+-]?\d+(?:\.\d+)?);/) || [])[1];
      // pipeline.125 (F10, before S3 — the board ranks game points from C120): a sentence that cites the night's
      // points attaches the history fact the way credits does ("points unsettled" carries no number, so never matches)
      const points = (text.match(/; points ([+-]?\d+(?:\.\d+)?);/) || [])[1];
      const combat = (text.match(/; combat ([+-]?\d+(?:\.\d+)?);/) || [])[1];
      const mishaps = (text.match(/; mishaps ([+-]?\d+(?:\.\d+)?)\./) || [])[1];
      const systems = ((text.match(/; systems ([^;]+); combat/) || [])[1] || '')
        .split(',').map(s => s.trim().toLowerCase()).filter(s => s && s !== 'systems unlisted');
      const hit = units.some(u => {
        const low = u.toLowerCase();
        if (!low.includes(name.toLowerCase()) || !new RegExp('\\b(?:c' + cycle + '|cycle\\s+' + cycle + ')\\b', 'i').test(u)) return false;
        return historyFieldUsed(u, 'credits?', credits) || historyFieldUsed(u, 'points?', points) ||
          historyFieldUsed(u, 'combat', combat) || historyFieldUsed(u, 'mishaps?', mishaps) ||
          systems.some(s => low.includes(s));
      });
      if (hit) { seen.add(text); out.push({ text, src }); }
      continue;
    }
    const dossier = /^tool:dossier_read:/.test(src);
    // pipeline.111 (agy Anthony step 3 #3): a team card's ratings, pitches, career, contract and roster lines carry no
    // season year — the line is anchored on the player's surname, and one of its own numbers in the sentence is enough
    const teamCard = dossier && /\(team card\)$/.test(src);
    const cardWho = teamCard ? (src.match(/^tool:dossier_read:([^:(]+?)(?::\d{4})?\s*\(team card\)$/) || [])[1] : null;
    // engine.394 (agy 2026-12-15 #1): a club roster row, anchored on the player's surname like a team card line
    const rosterWho = (src.match(ROSTER_SRC) || [])[1] || null;
    const rosterRe = rosterWho && surnameOf(rosterWho)
      ? wholeWordRe(rosterSurnames[surnameOf(rosterWho)].size > 1 ? rosterWho : surnameOf(rosterWho)) : null;
    const year = dossier && !teamCard ? (text.match(/\b(19|20)\d{2}\b/) || [])[0] : null;
    const name = dossier ? null : (text.match(/\b[A-Z][a-z'’-]+ [A-Z][a-z'’-]+\b/) || [])[0];
    const anchor = teamCard ? (cardWho ? cardWho.trim().split(/\s+/).slice(-1)[0] : null)
      : rosterWho ? surnameOf(rosterWho) : (year || name);
    if (!anchor) continue;
    const nums = significantNumbers(text).filter(v => v !== anchor);
    // a team card's labelled numbers ("clutch 99", "arm 84"): a sentence that says "his clutch rating is 99" in a piece that names him
    const labelled = teamCard && draftText.includes(anchor)
      ? [...text.matchAll(/([a-z][a-z /-]{2,}?)\s+([+-]?\d[\d.]*)/gi)].map(m => [m[1].trim().split(/\s+/).slice(-1)[0].toLowerCase(), m[2].replace(/^\+/, '')]) : [];
    const byLabel = labelled.length && units.some((u, i) => labelled.some(([w, v]) => u.toLowerCase().includes(w) && unitNums[i].has(v) && !allowed.has(v)));
    const hit = byLabel || units.some((u, i) => (rosterRe ? rosterRe.test(u) : u.includes(anchor)) &&
      nums.filter(v => unitNums[i].has(v)).length >= (teamCard || rosterWho ? 1 : 2) &&
      nums.some(v => unitNums[i].has(v) && !allowed.has(v)));
    if (hit) { seen.add(text); out.push({ text, src }); }
  }
  return out;
}
// pipeline.111 (builder 2026-11-23: reporters "can call on worker crons as well to answer questions"): a worker's answer
// to the reporter's ask_worker joins the manifest as that worker's approved quote, word for word, so the gate reads it
// as the record of what the worker said — the same standing as an interview answer.
function appendWorkerQuotes(packet, answers, cycle) {
  const next = clone(packet);
  const added = [];
  next.exposure = next.exposure || {};
  next.exposure.sources = next.exposure.sources || [];
  next.exposure.subjects = next.exposure.subjects || [];
  for (const a of answers || []) {
    const pop = String(a.popid || '').toUpperCase();
    const text = clean(String(a.text || ''), 4000);
    if (!/^POP-\d+$/.test(pop) || !text) continue;
    const id = 'Q-WORKER-' + crypto.createHash('sha256').update(pop + '|' + a.question + '|' + text).digest('hex').slice(0, 12);
    if (next.manifest.approvedQuotes.some(q => q.id === id)) continue;
    const src = 'tool:ask_worker:' + String(a.officeId || '') + ' — asked: ' + clean(String(a.question || ''), 200);
    next.manifest.approvedQuotes.push({ id, speakerId: pop, speakerName: a.name, text, factIds: [], sourceKind: 'worker-answer', src });
    next.exposure.sources.push({ id, pop, name: a.name, quote: text, factIds: [], src, sourceKind: 'worker-answer' });
    const profile = clean(a.name + ' — ' + (a.title || 'city worker'), 300);
    // pipeline.131 Cut 2 (agy F4) + Cut 5: the card off the packet's Cycle; none on a roster seat's writer list (agy Cut 5 F1)
    const card = next.exposure.writerSubjects === 'quoted' ? {} : v1.cardForPop(pop, cycle);
    if (!next.exposure.subjects.some(x => x.pop === pop)) next.exposure.subjects.push({ pop, name: a.name, profile, quotationEligible: true, src });
    const subj = next.manifest.approvedSubjects.find(x => x.id === pop);
    if (subj) subj.quotationEligible = true;
    else next.manifest.approvedSubjects.push({ id: pop, name: a.name, profile, src, quotationEligible: true, ...card });
    added.push(id);
  }
  next.manifest.id = manifestId(next);
  assertBase(next, 'W3');
  return { packet: next, added };
}

function appendToolFacts(packet, lines) {
  const next = clone(packet);
  const have = new Set((next.known || []).map(c => c.id));
  const added = [];
  for (const line of lines || []) {
    // INTAKE rides into the paper: no POPID in a fact's text (citizen_lookup carries one).
    const text = clean(String(line.text || '').replace(/\s*\(POP-\d+\)/ig, '').replace(/\bPOP-\d+\b/ig, ''), 500);
    const src = clean(line.src, 300);
    if (!text || !/^tool:[a-z_]+:/.test(src)) throw new Error('tool fact requires text and a tool:<name>:<args> source');
    // codex #4: the same fact under a second source is not a second fact (a dossier line the slice
    // already carries, with or without the slice's "Peer — " prefix).
    const norm = t => clean(String(t || '').replace(/^Peer — /, '')).toLowerCase();
    if ((next.known || []).some(k => norm(k.text) === norm(text))) continue;
    const claim = { t: 'FACT', text, src };
    claim.id = claimId(claim);
    if (have.has(claim.id)) continue;
    have.add(claim.id);
    next.known.push(claim);
    next.manifest.approvedFacts.push({ id: claim.id, t: claim.t, text: claim.text, src: claim.src });
    added.push(claim.id);
  }
  next.manifest.id = manifestId(next);
  next.manifest.toolFacts = (next.manifest.toolFacts || []).concat(added);
  assertBase(next, 'W3');
  return { packet: next, added };
}

function auditArticle(draftText, packet) {
  assertBase(packet, 'W3');
  const bodyText = String(draftText || '').split(/^##\s+INTAKE\s*$/im)[0];
  const approvedText = [
    ...packet.manifest.approvedFacts.map(row => row.text),
    ...packet.manifest.approvedQuotes.map(row => row.text),
    ...packet.manifest.approvedSubjects.map(row => row.profile),
    // pipeline.131 Cut 2: a subject's card is on the record — its staff count and pay raise no UNAPPROVED_NUMBER
    ...packet.manifest.approvedSubjects.map(row => row.work).filter(Boolean),
    ...packet.manifest.approvedSubjects.flatMap(row => (row.week || []).map(w => (w && typeof w === 'object')
      ? [w.text, w.place, w.with, w.sharedBy].filter(Boolean).join(' — ') : String(w || ''))).filter(Boolean),
  ].join('\n');
  // pipeline.86 (agy #1): the calendar line's Y<n>C<m> digits approve no article number; the
  // Cycle claim's own number stays approved ("this cycle, C112" is the record's number).
  const allowedNumbers = new Set(numericTokens(
    approvedText.split('\n').filter(line => !/^Calendar:/i.test(line)).join('\n')
  ).map(v => v.toLowerCase()));
  const newNumbers = [...new Set(numericTokens(bodyText)
    .map(v => v.toLowerCase()).filter(v => !allowedNumbers.has(v)))];
  const approvedQuotes = new Set(packet.manifest.approvedQuotes.map(row => clean(row.text)));
  // A span passes when it is (a) an exact approved quote, (b) a word-for-word
  // contiguous fragment of one (split attribution — no new words enter canon),
  // or (c) a scare-quoted term lifted from the approved record itself
  // ("strain"). Everything else — paraphrase, invention — stays fatal.
  const approvedQuoteNorms = packet.manifest.approvedQuotes.map(row => normalizedSpeech(row.text));
  const approvedRecordNorm = normalizedSpeech(approvedText);
  const unknownQuotes = quotedSpans(bodyText).filter(quote => {
    if (approvedQuotes.has(quote)) return false;
    const norm = normalizedSpeech(quote);
    if (!norm) return true;
    if (approvedQuoteNorms.some(approved => approved.includes(norm))) return false;
    // With nobody on the record, a quoted run of five words or more is speech
    // or a quoted document the Packet never supplied — even when its words
    // happen to sit in an approved fact. A scare-quoted term stays legal.
    if (!approvedQuoteNorms.length && norm.split(' ').length >= 5 && !isSignage(quote, bodyText)) return true;
    if (approvedRecordNorm.includes(norm)) return false;
    if (isSignage(quote, bodyText)) return false;
    return true;
  });
  const errors = [];
  if (newNumbers.length) errors.push({ code: 'UNAPPROVED_NUMBER', values: newNumbers });
  if (unknownQuotes.length) errors.push({ code: 'UNAPPROVED_QUOTE', values: unknownQuotes });
  const engineMetadata = [
    /\bstuck-initiative\b/i,
    /\bconstruction-planning\b/i,
    /\b(?:severity|marked)\s+high\b/i,
    /\brow\s+\d+\b/i,
    /\b(?:VOLUME|WEATHER IMPACT|RETAIL VITALITY)\s*:\s*[+-]?\d+(?:\.\d+)?/i,
    /\bvolume\s+(?:of\s+)?[+-]?\d+(?:\.\d+)?\b/i,
    /\bweather impact(?:\s+(?:is|was|at))?\s*[=:]?\s*[+-]?\d+(?:\.\d+)?\b/i,
    /\bmovement\s+(?:is\s+)?restricted\b/i,
    /\brestricted movement\b/i,
    /\blow volume\b/i,
    /\bfrontState\b/i,
  ].flatMap(re => bodyText.match(re) || []).map(value => clean(value));
  if (engineMetadata.length) errors.push({
    code: 'ENGINE_METADATA_LEAK',
    values: [...new Set(engineMetadata)],
  });
  const investigation = packet.task && packet.task.creativeBrief &&
    packet.task.creativeBrief.kind === 'civic-investigation';
  if (investigation) {
    const overreach = [
      // pipeline.62 — "heard" is out. Journalists hedge and so do citizens;
      // "I've heard" is the most ordinary sentence in an investigation, not a
      // claim of unrecorded legwork.
      /\bI(?:'ve| have)?\s+(?:looked|asked|requested|found|checked|reviewed|tracked)\b/i,
      /\b(?:flagged|told|said)\s+(?:it\s+)?to\s+me\b/i,
      /\b(?:independently|before I did)\b/i,
      /\bno (?:one|office|agency|person)\s+(?:has|had|was|is)\b/i,
      /\b(?:no|without an?)\s+(?:attached\s+)?record of (?:anyone|an office|a request|a response)\b/i,
      /\b(?:the )?absence (?:is|becomes|proves|shows)\b/i,
      /\b(?:whoever|somebody)\s+(?:owns|holds)\b/i,
      /\b(?:office|owner|file-holder|duty-holder)\s+(?:behind|holding|responsible for)\b/i,
      /\bno (?:documented )?(?:setback|request|response|office|record)\b/i,
      /\b(?:residents have noticed|both are asking|same question from different angles)\b/i,
    ].flatMap(re => bodyText.match(re) || []).map(value => clean(value));
    if (overreach.length) errors.push({
      code: 'INVESTIGATION_EPISTEMIC_OVERREACH',
      values: [...new Set(overreach)],
    });
  }
  // Builder 2026-10-25: the audit never fails a draft. A number, a quoted span, an engine word or
  // an investigator's phrase the Packet did not supply is colour until Rhea — reading the ledger
  // and the citizens' own words, not the Packet — says it contradicts the record. Everything the
  // audit finds rides to her as a review cue (observations); `errors` stays empty by contract.
  return { ok: true, manifestId: packet.manifest.id, errors: [], observations: errors };
}

function prompt(packet) {
  assertBase(packet);
  return 'PACKET_JSON\n' + JSON.stringify(packet) +
    '\nEND_PACKET\nReturn only the output format requested by packet.output.';
}

module.exports = {
  VERSION,
  appendWorkerQuotes,   // pipeline.111
  LATTICE,
  assertBase,
  candidateRows: v1.candidateRows,
  neighborsFromLedger: v1.neighborsFromLedger,
  isProximityCandidate: v1.isProximityCandidate,
  isLedgerFillCandidate: v1.isLedgerFillCandidate,
  reporterPickCandidate: v1.reporterPickCandidate,   // pipeline.111
  validateAngleOutput: v1.validateAngleOutput,
  reporterChaseText: v1.reporterChaseText,
  chaseIsJsonShaped: v1.chaseIsJsonShaped,
  parseJsonObject: v1.parseJsonObject,
  buildAnglePacket,
  buildReportPacket,
  validateReportOutput,
  buildWritePacket,
  auditArticle,
  selectUsedToolLines, appendToolFacts, numericTokens, // pipeline.76
  renderRecordsBrief,
  renderSourceBrief,
  prompt,
};
