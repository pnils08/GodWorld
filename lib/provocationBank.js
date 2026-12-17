/**
 * provocationBank.js — T5 varied-provocation question bank (research.19, S273)
 *
 * The citizen-wake user-prompt stops being one fixed question and becomes a
 * deterministically-seeded pick from a bank of provocation-types, each latching
 * onto a REAL engine signal the citizen already perceives. The user-prompt twin
 * of T2/T1a/T1c's system-prompt enrichment: those vary the *answerer*, this
 * varies the *question*. Fixes vector-2 — the single shared task that channels
 * every citizen into the same MODE of thought even when their inputs differ.
 *
 * Discipline (same as all perception): input-side, deterministically seeded,
 * frozen per wake. Two citizens woken the same cycle get different provocations;
 * the same citizen gets a different one next cycle / daypart.
 *
 * Signal-gated: a type only enters the selection pool if its required signal is
 * actually present for this citizen (latches()). So provocations render real
 * values, never placeholders. A handful of always-available types (disposition,
 * leisure, likes) guarantee the pool is never empty.
 *
 * pipeline.135 (2026-12-14, plan docs/plans/2026-12-14-what-a-citizen-is-asked.md): the reason they were woken leads
 * (after a [Question] and the lived line), then one pool of their life — this Cycle's own types (tier 1) weigh 2, their
 * standing life (tier 2) 1 — and the generic floor (tier 3) only when that pool is empty; each gate on the raw field the
 * wake shows; the citizen's last pool pick is not asked again. Lines marked approved 2026-12-14 (p135) carry the owner's word-for-word approval; every line is approved.
 *
 * Honest gap (carry from S273 design): "likes/dislikes" + per-citizen media
 * attribution imply preferences/attribution the engine does NOT model (media +
 * events are city-wide, not tagged to a person). Those types infer LIGHT from
 * dials / occupation / neighborhood — they never fake "a show *they* watched".
 * A real preference signal is a future engine add, not built here.
 *
 * route = coverage-routing metadata (Mike, S273): the target /sift-category or
 * Story_Seed_Deck shape the classified response should land in, so the harvest
 * lands where coverage needs it. Metadata now; the active-targeting bias is a
 * research.21 follow-up.
 */

// Deterministic string hash (cyrb53). No Math.random — perception is seeded.
function hash53_(str, seed) {
  var h1 = 0xdeadbeef ^ (seed >>> 0), h2 = 0x41c6ce57 ^ (seed >>> 0);
  for (var i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0));
}

function trim_(s, n) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  return s.slice(0, n).replace(/[\s,.;:]+\S*$/, '') + '…';
}
function has_(s) { return !!String(s || '').trim(); }
function firstName_(s) { return String(s || '').trim().split(/\s+/)[0] || ''; }

function stripEnd_(s) { return String(s || '').replace(/\s+/g, ' ').trim().replace(/[.!?…\s]+$/, ''); }
function quote_(s) { return '"' + stripEnd_(s) + '."'; }
function article_(w) {   // as wakePerception.articleFor: "an" before a vowel sound, "a" before "uni-", "one", "eu-"
  var x = String(w || '').trim();
  if (/^(hour|honest|honor|honour|heir)/i.test(x)) return 'an';
  if (/^(uni|use|usu|uti|ure|uro|ubi|eu|ewe|one\b|once)/i.test(x)) return 'a';
  return /^[aeiou]/i.test(x) ? 'an' : 'a';
}

// ── pipeline.135 — raw-field gates. Each reads one field as the wake shows it; none reads another gate's result. ──

// This Cycle's life lines (citizen-wake's week.lines, "<stamp> — [Tag] text"), as bodies a question can quote. Left out:
// the ledger's bookkeeping (wakePerception BOOKKEEPING_PREFIX, the same six openings), the builder's [Question] lines (the
// move ledger decides whether those are asked), a career-state or posture record ([CareerState] key=value, [Maneuver-*],
// [Compressed: …]), and any line carrying a stamp, a tier number or a count on the record, so no question quotes engine words.
var WEEK_BOOKKEEPING = /^(Updated to Tier|Added to Simulation_Ledger|Emerged into Tier|Neighborhood council|Local civic|Development civic)/i;
var WEEK_SKIP_TAG = /^(Question|CareerState|Maneuver(-.*)?|Compressed\b.*)$/i;
var WEEK_ENGINE_WORDS = /\bY\d+C\d+\b|\bC\d{2,4}\b|\bTier[- ]?\d\b|\w=[^\s|]*\||\(\s*\d+ on record\s*\)/i;
// a line with a dollar figure stays in the prompt but is not quoted back as the question (money is asked when it happened,
// in the citizen's own words about the week — not read back to them as the question's latch)
var WEEK_DOLLARS = /\$\s?\d/;
var QUOTE_CAP = 140; // a longer line is not quoted (never clipped into what reads as a whole sentence)
// A life line's words a question may quote: long enough to say something, short enough to quote whole, no engine words.
function quotable(body) { var b = String(body || '').trim(); return b.length >= 8 && b.length <= QUOTE_CAP && !WEEK_ENGINE_WORDS.test(b) && !WEEK_BOOKKEEPING.test(b) && !WEEK_DOLLARS.test(b); } // agy diff #1: a reason's line with a dollar figure is not quoted either
function weekLatches(lines) {
  var out = [];
  (lines || []).forEach(function (l) {
    var s = String(l || '').trim().replace(/^\S+ — /, '');
    var m = s.match(/^\[([^\]]*)\]\s*/);
    var tag = m ? m[1].trim() : '';
    var body = (m ? s.slice(m[0].length) : s).replace(/(\s*\[[^\]]*\])+\s*$/, '').trim();
    if (WEEK_SKIP_TAG.test(tag) || !quotable(body) || WEEK_DOLLARS.test(body)) return;
    if (out.indexOf(body) < 0) out.push(body);
  });
  return out;
}
// The paper's NAMED tier only (citizenWakePrompt.loadEditionSlice: a NAMES INDEX row for this POPID). The hood fallback
// ("The Tribune ran a piece touching <hood> this week.") is not a mention of them.
var PAPER_NAMED = /^The Tribune wrote about you\b/;
function rippleFrom(line) { var m = String(line || '').match(/^You crossed paths with (.+?) recently\b/); return m ? m[1].trim() : ''; }
// loadHealthState: "You are currently <phrase>[ (<cause>)][, since cycle N]." — the phrase only (no cause, no cycle)
function healthPhrase(line) { var m = String(line || '').match(/^You are currently (.+?)(?: \(|,|\.)/); return m ? m[1].trim() : ''; }
// The businesses whose week the Business_Ledger kept (c.ownsWeek: name -> Factors cell). A name only; the cell is not quoted.
function ownedWeeks(ownsWeek) {
  var w = ownsWeek || {};
  return Object.keys(w).filter(function (k) { return has_(k) && has_(w[k]); });
}
// The living people loadFamily names: "You're married to X", "your child is A" / "your children are A and B", "your parent
// is P" / "your parents are P and Q". A status alone ("You're married", "You're divorced", "You're widowed …"), a count
// ("you have 2 children"), the late, and a housemate ("you share your home with …") are not a person to ask about.
function familyPeople(line) {
  var out = [];
  String(line || '').replace(/\.\s*$/, '').split(/;\s*/).forEach(function (part) {
    var p = part.trim(), m;
    if ((m = p.match(/^You're married to (.+)$/))) out.push({ name: m[1].trim(), rel: 'spouse' });
    else if ((m = p.match(/^your (?:child is|children are) (.+)$/))) m[1].split(/ and /).forEach(function (n) { out.push({ name: n.trim(), rel: 'child' }); });
    else if ((m = p.match(/^your (?:parent is|parents are) (.+)$/))) m[1].split(/ and /).forEach(function (n) { out.push({ name: n.trim(), rel: 'parent' }); });
  });
  return out.filter(function (x) { return has_(x.name) && !/^the late\b/i.test(x.name); });
}
// The work a citizen does, from the ledger: the office they hold, else RoleType. Not work: no role (the 'resident'
// fallback), a resident / retired / former / ex- title, Status Retired, out of work (engine.390), a student or
// schooler, a child (age under 14 by BirthYear). -> { title, office } or null
function workOf(cit) {
  var c = cit || {};
  if (c.office && has_(c.office.title)) return { title: String(c.office.title).trim(), office: true };
  var occ = String(c.occ || '').trim();
  if (!occ || /\bresident\b|\bretired\b|^former\b|^ex-(?!offender)|\bstudent\b|\bschooler\b|\bunemployed\b/i.test(occ)) return null;
  if (String(c.status || '').trim().toLowerCase() === 'retired' || c.outOfWork) return null;
  // agy diff #3: a citizen in a hospital bed or in critical / serious condition is not asked about their working days
  if (/^(hospitalized|critical|serious-condition|injured|recovering)$/i.test(String(c.status || '').trim())) return null;
  if (typeof c.age === 'number' && c.age < 14) return null;
  return { title: occ, office: false };
}
// loadBonds' line: "<Name>, <phrase>; <Name>, <phrase>" (closest first, up to three) -> each bond whole
function bondEntries(line) { return String(line || '').split(/;\s*/).map(function (x) { return x.trim().replace(/[.\s]+$/, ''); }).filter(has_); }
// A citizen's own words quoted back: their double quotes become single, so the quote closes where it should
function ownWords_(t) { return String(t || '').replace(/\s+/g, ' ').trim().replace(/"/g, "'"); }
var OWN_CAP = 140;
// The open questions the wake hands back (openTensionsFor): each whole, at most 140 characters.
function carriedQuestions(qs) {
  var out = [];
  // agy diff #2: a question (ends '?'), with no engine stamp and no dollar figure, is quoted; the rest still ride the prompt
  (qs || []).forEach(function (q) { var t = ownWords_(q); if (t && t.length <= OWN_CAP && /\?$/.test(t) && !WEEK_ENGINE_WORDS.test(t) && !WEEK_DOLLARS.test(t) && out.indexOf(t) < 0) out.push(t); });
  return out;
}
// The first whole sentence of each past reflection the read-back chose: 20–140 characters, no stamp / tier / key=value
// words, no dollar figure. A role-play turn (an *action*, a quoted line of speech, markup) is not their plain words and is
// never quoted back — seen live: "*Sipping my coffee, I raise an eyebrow at Diego* 'Still got that knack…".
var PAST_NOT_PLAIN = /[*_#"“”\[\]]|^['‘’]/;
function pastSentences(texts) {
  var out = [];
  (texts || []).forEach(function (t) {
    var raw = ownWords_(t);
    if (/\*[^*]+\*/.test(raw)) return; // a role-play reflection: none of its sentences is quoted
    var m = raw.match(/^.*?[.!?](?=\s|$)/);
    if (!m) return;
    var w = m[0].trim();
    if (/\b(?:Dr|St|Mr|Mrs|Ms|Mt|Ave|Jr|Sr|vs|No)\.$/i.test(w)) return; // agy diff #4: cut at an abbreviation, not a sentence
    if (w.length < 20 || w.length > OWN_CAP || PAST_NOT_PLAIN.test(w) || WEEK_ENGINE_WORDS.test(w) || WEEK_DOLLARS.test(w) || out.indexOf(w) >= 0) return;
    out.push(w);
  });
  return out;
}
// Every type the engine's weather model writes (phase02-world-state/applyWeatherModel.js typeFromFront_ + snow) in plain words
var WEATHER_WORDS = { clear: 'clear', mild: 'mild', breeze: 'breezy', overcast: 'overcast', cool: 'cool', fog: 'foggy',
  wind: 'windy', rain: 'rainy', hot: 'hot', humid: 'humid', cold: 'cold', snow: 'snowy' };
// -> "<words> and <temp>°", or '' for an unknown type or a temperature that is not a number
function weatherWords(w) {
  if (!w) return '';
  var words = WEATHER_WORDS[String(w.type || '').trim().toLowerCase()];
  var t = w.temp === '' || w.temp == null ? NaN : Number(w.temp);
  return words && isFinite(t) ? words + ' and ' + Math.round(t) + '°' : '';
}
function homeOf(h) { return h && (h.type === 'owned' || h.type === 'rented') ? h : null; }

// ── the bank ────────────────────────────────────────────────────────────────────────────────────────────────────────
// signals = { citizen: { name, occ, nh, age, disp, status, outOfWork, office }, neighbors: [{ name, occupation }],
//   sportsLine, lifeArc, textureLine, bondsLine, traj, livedLine?, wakeReason?, weekLines?, editionLine?, rippleLine?,
//   ownFeed?, ownsWeek?, healthLine?, familyLine?, home?, showBlock?, holiday?, weather?, openQuestions?, pastWords?, lastProv? }
// Each type: { id, tier, route, dayparts?(restrict), latches(sig) -> [latch, …] (empty = not available), fill(sig, latch) }.
// A type with no latch of its own offers [''] when available. Provocations are SHORT latches, not essays — they point the
// citizen AT a signal already rendered in the system prompt; they don't re-paste it.
var always = function () { return ['']; };
var when_ = function (ok) { return ok ? [''] : []; };
var BANK = [
  // ── Tier 1 — this Cycle's own (pipeline.135) ─────────────────────────────────────────────────────────────────────
  // approved 2026-12-14 (p135)
  { id: 'week_line', tier: 1, route: 'self',
    latches: function (s) { return weekLatches(s.weekLines); },
    fill: function (s, l) { return 'From your week: ' + quote_(l) + ' What was going on there?'; } },
  // approved 2026-12-14 (p135)
  { id: 'paper_named', tier: 1, route: 'self',
    latches: function (s) { return when_(PAPER_NAMED.test(String(s.editionLine || '').trim())); },
    fill: function () { return 'The Tribune wrote about you. What did you make of how they told it?'; } },
  // approved 2026-12-14 (p135)
  { id: 'ripple_met', tier: 1, route: 'community',
    latches: function (s) { var n = rippleFrom(s.rippleLine); return n ? [n] : []; },
    fill: function (s, n) { return 'You crossed paths with ' + n + ' recently. How did that go?'; } },
  // approved 2026-12-14 (p135)
  { id: 'own_feed', tier: 1, route: 'sports',
    latches: function (s) { return when_(has_(s.ownFeed)); },
    fill: function () { return 'You made the sports news this week. How did it go, from where you stood?'; } },
  // approved 2026-12-14 (p135)
  { id: 'business_week', tier: 1, route: 'business',
    latches: function (s) { return ownedWeeks(s.ownsWeek); },
    fill: function (s, b) { return 'You own ' + b + '. How did its week go, from the inside?'; } },
  // approved 2026-12-14 (p135)
  { id: 'health_now', tier: 1, route: 'self',
    latches: function (s) { var p = healthPhrase(s.healthLine); return p ? [p] : []; },
    fill: function (s, p) { return 'You are ' + p + ' right now. How are you doing, day to day?'; } },

  // ── Tier 2 — their standing life ─────────────────────────────────────────────────────────────────────────────────
  // approved 2026-12-14 (p135)
  { id: 'family_person', tier: 2, route: 'community',
    latches: function (s) { return familyPeople(s.familyLine).map(function (p) { return p.name + '|' + p.rel; }); },
    fill: function (s, l) { var x = l.split('|'); return 'Think of ' + x[0] + ', your ' + x[1] + '. How are things between you these days?'; } },
  // approved 2026-12-14 (p135) — one bond latched (was: "Someone you go back with — <bondsLine, up to three people>. Where
  // do you two actually stand now?")
  { id: 'people_bond', tier: 2, route: 'community',
    latches: function (s) { return bondEntries(s.bondsLine); },
    fill: function (s, b) { return b + '. Where do the two of you stand right now?'; } },
  // approved 2026-12-14 (p135)
  { id: 'home_record', tier: 2, route: 'self',
    latches: function (s) { var h = homeOf(s.home); return h ? [h.type] : []; },
    fill: function (s, t) {
      var h = homeOf(s.home) || {}, where = has_(h.hood) ? ' in ' + String(h.hood).trim() : '';
      return t === 'owned' ? 'You own your home' + where + '. What does that place mean to you?'
        : 'You rent your place' + where + '. What is home like for you these days?';
    } },
  // approved 2026-12-14 (p135)
  { id: 'work_day', tier: 2, route: 'self',
    latches: function (s) { var w = workOf(s.citizen); return w ? [w.title] : []; },
    fill: function (s, t) {
      var w = workOf(s.citizen) || {};
      return w.office ? 'What is the work of ' + t + ' like for you these days?'
        : 'Your work: ' + stripEnd_(t) + '. What is it like for you these days?'; // approved 2026-12-14 (p135) — "your work as a Starting Pitcher, Oakland A's like" read badly
    } },
  // approved 2026-12-14 (p135)
  { id: 'show_history', tier: 2, route: 'culture',
    latches: function (s) { return when_(has_(s.showBlock)); },
    fill: function () { return 'You have flown on UNDOCKED. Looking back on those nights, what stays with you?'; } },
  // approved 2026-12-14 (p135) — no "sitting with you" premise
  { id: 'self_milestone', tier: 2, route: 'self',
    latches: function (s) { return when_(has_(s.lifeArc) && !WEEK_ENGINE_WORDS.test(s.lifeArc) && !WEEK_DOLLARS.test(s.lifeArc)); }, // agy diff #1
    fill: function (s) { return 'From further back in your life: ' + stripEnd_(s.lifeArc) + '. What does it mean to you now?'; } },
  { id: 'self_trajectory', tier: 2, route: 'self',
    latches: function (s) { return when_(has_(s.traj)); },
    fill: function (s) { return 'Something in you has shifted lately: ' + stripEnd_(s.traj) + '. What\'s behind that?'; } }, // approved 2026-12-14 (p135) — the old line read "Lately you\'ve been draws people in"

  // approved 2026-12-14 (p135) — moved from the floor into their life, text unchanged
  { id: 'city_sports', tier: 2, weight: 1, route: 'sports',
    latches: function (s) { return when_(has_(s.sportsLine)); },
    fill: function (s) { return trim_(s.sportsLine, 110) + ' — what\'s your take on it, as someone who actually lives here?'; } },
  // approved 2026-12-14 (p135) — this Cycle's holiday (c.holiday: the label citizen-wake reads off world_state's orientation.holiday)
  { id: 'holiday_week', tier: 2, weight: 1, route: 'culture',
    latches: function (s) { return has_(s.holiday) ? [String(s.holiday).trim()] : []; },
    fill: function (s, h) { return "It's " + h + ' this week. How are you spending it?'; } },
  // approved 2026-12-14 (p135) — this Cycle's weather (c.weather, raw { type, temp }); a type not in WEATHER_WORDS asks nothing
  { id: 'weather_week', tier: 2, weight: 1, route: 'community',
    latches: function (s) { var w = weatherWords(s.weather); return w ? [w] : []; },
    fill: function (s, w) { return "It's been " + w + ' this week. What did it change about your days?'; } },
  // approved 2026-12-14 (p135) — one of the open questions the wake hands back (c.openQuestions), 140 characters at most; no theme filter
  { id: 'carried_question', tier: 2, route: 'self',
    latches: function (s) { return carriedQuestions(s.openQuestions); },
    fill: function (s, q) { return 'You\'ve been asking yourself: "' + q + '" Where are you with it now?'; } },
  // approved 2026-12-14 (p135) — the first whole sentence of a past reflection the read-back put in front of them (c.pastWords)
  { id: 'past_words', tier: 2, route: 'self',
    latches: function (s) { return pastSentences(s.pastWords); },
    fill: function (s, w) { return 'You wrote a while back: "' + w + '" Is that still how you see it?'; } },

  // ── Tier 3 — the generic floor ──────────────────────────────────────────────────────────────────────────────────
  // approved 2026-12-14 (p135) — no "something underneath" premise
  { id: 'self_disposition', tier: 3, route: 'self', latches: always,
    fill: function (s) { return 'Your temperament lately: ' + (stripEnd_(s.citizen.disp) || 'a mood of your own') + '. Where does that come from?'; } }, // approved 2026-12-14 (p135) — "Lately you've been <disp>" broke on phrases like "draws people in"
  { id: 'block_texture', tier: 2, weight: 1, route: 'community', // pipeline.135: the block is their world too (Task 7a: unreachable from the floor)
    latches: function (s) { return when_(has_(s.textureLine)); },
    fill: function (s) { return 'Think about your own block in ' + s.citizen.nh + ' this week — what you\'ve actually seen and heard. What did you make of it?'; } },
  { id: 'block_notice', tier: 3, route: 'community', dayparts: ['morning', 'midday', 'afternoon'], latches: always,
    fill: function (s) { return 'What\'s the one small thing you noticed around ' + s.citizen.nh + ' today that no one else would think twice about?'; } },
  // approved 2026-12-14 (p135) — "After a day as a <occ>" only for a citizen whose work is on the record (workOf); everyone else is
  // asked without a working day (was: every citizen, 'resident' when no role, retired and out of work included)
  { id: 'leisure_spot', tier: 3, route: 'culture', dayparts: ['afternoon', 'evening', 'night'],
    latches: function (s) { return when_(!has_(s.healthLine)); },
    fill: function (s) {
      var w = workOf(s.citizen);
      return w && !w.office
        ? 'After a day as ' + article_(w.title) + ' ' + w.title + ', where in ' + s.citizen.nh + ' do you go to feel like yourself? Go there in your mind for a minute.'
        : 'When the day is your own, where in ' + s.citizen.nh + ' do you go to feel like yourself? Go there in your mind for a minute.';
    } },
  { id: 'leisure_night', tier: 3, route: 'culture', dayparts: ['evening', 'night'], latches: always,
    fill: function (s) { return s.citizen.nh + ' after dark — what does the city sound and feel like to you right now?'; } },
  // approved 2026-12-14 (p135) — a co-resident of the hood, named as a neighbor; no history presumed (was: "<First> crossed your mind
  // today. What's the truth of how things are between you two?")
  { id: 'people_neighbor', tier: 3, route: 'community',
    latches: function (s) { return s.neighbors && s.neighbors.length > 0 && has_(s.neighbors[0].name) ? [String(s.neighbors[0].name).trim()] : []; },
    fill: function (s, n) { return n + ' is one of your neighbors in ' + s.citizen.nh + '. What do you know of them, if anything?'; } },
  // approved 2026-12-14 (p135) — no premise that something happened today
  { id: 'likes_delight', tier: 3, route: 'culture', latches: always,
    fill: function () { return 'Did anything small catch you today — good or bad? What was it?'; } },
  // approved 2026-12-14 (p135) — no "worn down" premise (was: "Some small thing's been grating on you. Name it honestly — does it
  // actually matter, or are you just worn down?")
  { id: 'likes_irritation', tier: 3, route: 'self', latches: always,
    fill: function () { return 'Is there a small thing that has been getting to you lately? If there is, name it — does it actually matter?'; } },
  // approved 2026-12-14 (p135) — no "dreading" premise (was: "The day is still ahead of you. What's the one thing you're quietly
  // hoping for — or quietly dreading?")
  { id: 'morning_ahead', tier: 3, route: 'self', dayparts: ['morning'], latches: always,
    fill: function () { return 'The day is still ahead of you. What is on your mind about it?'; } },
  { id: 'night_behind', tier: 3, route: 'self', dayparts: ['night', 'evening'], latches: always,
    fill: function () { return 'The day is behind you now. What stays with you from it, when the noise dies down?'; } }
];

// ── pipeline.135 Task 2 — the reason they were woken leads (after his [Question] and the lived line) ─────────────────
// reason = { kind, line, cycle, hood } from wakePerception.wakeReasonOf: a mark this wake actually puts in front of them.
// line = their own life line's words (stamp and tag off) for chaos / casino / judicial / retirement; the lived line for a
// hospital stay; hood for a spot ask. Every text below is approved 2026-12-14 (p135).
function whenOf_(r, cycle) {
  var rc = Number(r && r.cycle), c = Number(cycle);
  if (!rc || !c) return '';
  return rc === c ? 'this week' : rc === c - 1 ? 'last week' : '';
}
// A pinned line that cannot be quoted whole and clean (engine words, over the cap) still leads, without the quote.
var REASONS = {
  // approved 2026-12-14 (p135)
  chaos: function (r, cy) { var w = whenOf_(r, cy); return quotable(r.line)
    ? 'From ' + (w === 'last week' ? 'last week' : 'your week') + ': ' + quote_(r.line) + ' What happened, the way you would tell it?'
    : 'Something happened to you ' + (w || 'recently') + ', and it is on your record. What happened, the way you would tell it?'; },
  // approved 2026-12-14 (p135)
  casino: function (r, cy) { var w = whenOf_(r, cy); return 'Your bet settled' + (w ? ' ' + w : '') + (quotable(r.line) ? ': ' + quote_(r.line) : '.') + ' What was that like for you?'; },
  // approved 2026-12-14 (p135)
  hospital: function (r) { return stripEnd_(r.line) + '. How are you doing now?'; },
  // approved 2026-12-14 (p135)
  judicial: function (r, cy) { var w = whenOf_(r, cy); return 'You were arrested' + (w ? ' ' + w : '') + '.' + (quotable(r.line) ? ' Your record says: ' + quote_(r.line) : '') + ' What happened, the way you would tell it?'; },
  // approved 2026-12-14 (p135)
  retirement: function (r, cy) { var w = whenOf_(r, cy); return quotable(r.line)
    ? 'From ' + (w === 'last week' ? 'last week' : 'your week') + ': ' + quote_(r.line) + ' What do your days look like now?'
    : 'You retired' + (w ? ' ' + w : '') + '. What do your days look like now?'; },
  // approved 2026-12-14 (p135)
  show: function (r, cy) { var w = whenOf_(r, cy); return 'You flew on UNDOCKED' + (w ? ' ' + w : '') + '. What stays with you from it?'; },
  // approved 2026-12-14 (p135)
  spot: function (r) { return 'Is there a place in ' + (has_(r.hood) ? String(r.hood).trim() : 'your neighborhood') + ' you go to again and again?'; }
};
function reasonProvocation_(r, cycle) {
  if (!r || !REASONS[r.kind]) return null;
  if (r.kind === 'hospital' && !has_(r.line)) return null;   // a stay is shown by the lived line; without it there is nothing to ask
  var text;
  try { text = REASONS[r.kind](r, cycle); } catch (e) { return null; }
  return { id: 'reason_' + r.kind, route: r.kind === 'show' ? 'culture' : r.kind === 'spot' ? 'community' : 'self', text: text,
    tier: 'reason', latch: String(r.line || r.hood || '') };
}

// The candidates of one tier: the types valid for this daypart with at least one latch. Pure.
function tierPool_(dp, sig, tiers) {
  var out = [];
  BANK.forEach(function (t) {
    if (tiers.indexOf(t.tier) < 0) return;
    if (t.dayparts && t.dayparts.indexOf(dp) < 0) return;
    var l;
    try { l = t.latches(sig) || []; } catch (e) { l = []; }
    if (l.length) out.push({ t: t, latches: l });
  });
  return out;
}
// pipeline.135 fold — this Cycle's own types (tier 1) weigh 2, the rest of their life (tier 2) 1, in one pool; the floor
// weighs 1 among itself
// pipeline.135 (Task 7a, the whole C120 pool): this Cycle's own 4, the standing life 2, the world everyone shares (sports,
// weather, holiday, the block) 1 — at 1 each the world took 31% of 3,114 wakes. A template's own `weight` wins.
var WEIGHT = { 1: 4, 2: 2, 3: 2 };
function weightOf_(p) { return p.t.weight != null ? p.t.weight : WEIGHT[p.t.tier]; }
var POOLS = [{ name: 'life', tiers: [1, 2] }, { name: 'floor', tiers: [3] }];

/**
 * selectProvocation — deterministic per (popId, cycle, daypart, signals). Returns { id, route, text, tier, latch }.
 * Order: the lived line → the wake's reason (signals.wakeReason) → their life (one pool: this Cycle's own types weigh 2,
 * the standing life 1; each type one candidate, its latch chosen inside it, seeded) → the floor only when their life has
 * nothing. tier = 'lived' | 'reason' | 'life' | 'floor'. No repeat (signals.lastProv = { id, latch }, the citizen's last
 * pool pick, passed in — this function reads and writes nothing): when the pool holds another type, the last one is left
 * out; when it is the only type, it is asked again only on a different latch, else the floor is drawn.
 */
function selectProvocation(popId, cycle, daypart, signals) {
  var dp = String(daypart || 'evening').toLowerCase();
  var sig = signals || {};
  sig.citizen = sig.citizen || {};
  // pipeline.73 — a lived wake is ABOUT its event. A seeded bank pick let the first live one
  // (Franklin, home from the hospital, C111) answer a sports question with the stay as an aside.
  if (has_(sig.livedLine)) {
    return { id: 'lived_event', route: 'self', tier: 'lived', latch: String(sig.livedLine).trim(),
      text: String(sig.livedLine).trim().replace(/[.\s]+$/, '') + '. Sit with that — what has it been like, really, and what is it changing for you?' };
  }
  var why = reasonProvocation_(sig.wakeReason, cycle);
  if (why) return why;
  var last = sig.lastProv && sig.lastProv.id ? sig.lastProv : null;
  var key = String(popId || '') + '|' + String(cycle || 0) + '|' + dp;
  for (var k = 0; k < POOLS.length; k++) {
    var pool = tierPool_(dp, sig, POOLS[k].tiers);
    if (last && pool.length > 1) pool = pool.filter(function (p) { return p.t.id !== last.id; });
    else if (last && pool.length === 1 && pool[0].t.id === last.id) {
      var other = pool[0].latches.filter(function (l) { return l !== String(last.latch == null ? '' : last.latch); });
      pool = other.length ? [{ t: pool[0].t, latches: other }] : [];
    }
    if (!pool.length) continue;
    var total = pool.reduce(function (a, p) { return a + weightOf_(p); }, 0);
    var x = hash53_(key, 0x5eed) % total, pick = pool[pool.length - 1];
    for (var i = 0; i < pool.length; i++) { x -= weightOf_(pool[i]); if (x < 0) { pick = pool[i]; break; } }
    var latch = pick.latches[hash53_(key + '|' + pick.t.id, 0x5eed) % pick.latches.length];
    var text;
    try { text = pick.t.fill(sig, latch); } catch (e) { text = 'Take a quiet minute. What\'s actually on your mind right now?'; }
    return { id: pick.t.id, route: pick.t.route, text: text, tier: POOLS[k].name, latch: latch };
  }
  // guaranteed floor (the floor always holds an always-available type)
  var floor = BANK.filter(function (t) { return t.id === 'likes_delight'; })[0];
  return { id: floor.id, route: floor.route, text: floor.fill(sig, ''), tier: 'floor', latch: '' };
}

module.exports = { selectProvocation: selectProvocation, BANK: BANK, REASONS: REASONS, _hash53: hash53_,
  weekLatches: weekLatches, familyPeople: familyPeople, workOf: workOf, healthPhrase: healthPhrase, rippleFrom: rippleFrom,
  ownedWeeks: ownedWeeks, quotable: quotable, bondEntries: bondEntries, carriedQuestions: carriedQuestions, pastSentences: pastSentences, weatherWords: weatherWords, WEATHER_WORDS: WEATHER_WORDS, PAPER_NAMED: PAPER_NAMED };
