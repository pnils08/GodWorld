/* reflectionClassifier — citizen-loop Phase 2 substrate (engine-sheet, S262).
 *
 * PURE text -> tag. Maps a citizen-reflection (or any short life-prose) to exactly
 * ONE tag from the closed DIAL_MAP vocab. Emits the TAG ONLY — it does NOT estimate
 * severity (the caller owns the reflection-discount mult, on the gated applyTaggedEvent_
 * wiring). This file imports NOTHING from the engine (no citizenDialMap, no citizenMemory):
 * the classifier physically cannot touch dials because it never imports the door. That is
 * the write-back gate enforced structurally, not by convention.
 *
 * Determinism: classification is INPUT-SIDE — outside the cycle, same class as media intake.
 * Non-reproducible LLM output here is fine; only the categorical tag (later, gated) reaches
 * the pure tag->delta lookup. No prose ever touches engine state.
 *
 * Model: OpenRouter anthropic/claude-haiku-5.5 (C110 swap, builder "cheaper and better": gate GREEN —
 * event 14/14, affect 8/9, composure 4/4, zero sign-flips, zero hard-off; ~$0.17/1k calls vs
 * deepseek-chat ~$0.28 whose DeepInfra pool 429'd 11 of 27 gate calls). Haiku 5.5 REASONS before it
 * answers and OpenRouter cannot turn that off, so max_tokens must leave room: at 16/24/80 it returned
 * empty strings (gate RED, 12/14 hard-off). Was deepseek/deepseek-chat (S262: 14/14 exact, zero
 * sign-flips; the local qwen2.5:3b FAILED — emitted prose, sign-flipped Resisted->Transgression).
 * See plan §"Classifier gate" + §"Classifier contract".
 *
 * Gate harness (live Set-B re-run, dial-delta scored): scripts/_probe_classifier.js imports
 * VOCAB/buildPrompt_/extractTag_/classifyReflection_ FROM THIS FILE — single source, can't drift.
 */
require('/root/GodWorld/lib/env'); // OPENROUTER_API_KEY

const MODEL = process.env.CLASSIFIER_MODEL || 'anthropic/claude-haiku-5.5';
const TEMP = 0;
const MAX_TOKENS = 1024; // reasoning headroom, billed on use (~110 reasoning tokens a call), not on cap

// ---- the closed vocab presented to the model: canonical tag + one-line gloss.
// Curated from DIAL_MAP (drops space/case duplicates the resolver folds anyway). The TEST
// (reflectionClassifier.test.js) asserts every tag here still resolves in citizenDialMap, so
// this list cannot silently drift out of sync with the engine's dial vocabulary.
const VOCAB = [
  ['Career', 'ordinary work effort / a day on the job'],
  ['Career-Transition', 'changing jobs, a new role, starting fresh work'],
  ['Promotion', 'a raise, promotion, big career win'],
  ['Education', 'studying, learning, a course or training'],
  ['Graduation', 'finishing a degree or program'],
  ['Civic', 'civic duty, local government, community organizing'],
  ['Relationship', 'a new romance, a date, growing close to someone'],
  ['Community', 'neighbors, gatherings, helping the community'],
  ['Neighborhood', 'something about the block / local place'],
  ['Reputation', 'standing, trust, how others see you'],
  ['Media', 'press, coverage, being quoted, journalism work'],
  ['Public', 'public recognition, the spotlight, an award'],
  ['Cultural', 'a cultural night out, art, music, festival'],
  ['Mentorship', 'teaching, guiding, mentoring someone'],
  ['Faith', 'church, prayer, spiritual grounding'],
  ['Household', 'home life, chores, moving, the house'],
  ['Wedding', 'getting married'],
  ['Birth', 'a child being born'],
  ['Divorce', 'separation, divorce, a relationship ending'],
  ['Retirement', 'retiring from work'],
  ['Health', 'feeling unwell, a minor health issue'],
  ['Critical', 'a serious diagnosis / grave health crisis'],
  ['Hospitalized', 'being hospitalized'],
  ['Setback', 'a major loss, failure, things falling apart'],
  ['Recovery', 'recovering, healing, getting back on your feet'],
  // engine.347 Task 4 (builder 2026-11-16, "lines move a dial by what they say, down as often as up"):
  // the ordinary-bad events the dial map already carries. Before these the event list had no everyday
  // bad thing between "nothing" and Setback, so a quarrel or a letdown took a tag that moves a dial up.
  // Disappointment is NOT offered: on the reflection path an event tag gives its non-composure dials
  // only, so it moves nothing, and at the gate it took a missed promotion away from Stumble.
  ['Stumble', 'a small setback at work or toward a goal: a missed chance, a poor result, a hope or plan that fell through — not a disaster'],
  ['Spat', 'a quarrel, a sharp exchange, a falling-out with someone'],
  ['TrustGuarded', 'being snubbed, slighted or wronged by someone they know'],
  ['ConnectionWithdrawn', 'drifting apart from someone, or keeping away from people'],
  ['Transgression-Petty', 'a small dishonest act, cutting a minor corner'],
  ['Transgression-Serious', 'theft, a serious betrayal of trust'],
  ['Transgression-Grave', 'a grave crime or moral failure'],
  ['Resisted', 'being tempted to do wrong and choosing not to'],
  ['Frustrated', 'an irritating, friction-filled day where things went wrong'],
  ['Irritable', 'short-tempered, on edge, snapping at small things'],
  ['Anxious', 'worried, on edge, unable to shake a low-grade dread'],
  ['Angry', 'genuine anger at someone, still hot about it'],
  ['Resentful', 'lingering bitterness, passed over, holding a grudge'],
  // engine.347 Task 13 (builder 2026-11-17: "Yes" to a sad mood): sorrow had no tag and read Anxious.
  ['Sad', 'sorrow, grief, missing someone, heavy-hearted over a loss or a goodbye'],
  ['Excited', 'thrilled, buzzing, looking forward to something'],
  ['Energized', 'capable, productive, full of momentum'],
  ['Content', 'quietly satisfied, an ordinary day that felt right'],
  ['Calm', 'settled, peaceful, at ease'],
  // engine.347 Task 4: the no-mood answer. The nine moods above all move composure, so a text with no
  // feeling in it (a formal statement, a list of facts, "filed: <headline>") was forced into Calm or
  // Content and pushed composure up. Flat is a real tag — an exact DIAL_MAP key that moves nothing —
  // so the row records what the classifier said and every reader can tell it from a miss (blank).
  ['Flat', 'matter-of-fact; no feeling showing either way'],
  ['Personal', 'introspection, a private thought, a quiet personal moment'],
  ['Daily', 'a quiet ordinary day at home'],
  ['Background', 'an unremarkable day, nothing major'],
  ['Sports', 'at or following a game'],
  ['Weather', 'the weather, the season, the light'],
  ['Arrival', 'arriving / new to Oakland, a new start'],
];
const VALID = new Set(VOCAB.map((v) => v[0].toLowerCase()));

// ---- dual-tag split (citizen-loop write-back, research.14): a reflection gets BOTH an EVENT tag
// (the concrete thing) AND an AFFECT tag (the mood). Single-tag dropped the affect when an event
// was present ("event beats mood" — a resentful promotion tagged Promotion, composure went UP).
// The 10 moods are the negative-pole mechanism, Flat is "no mood"; EVENT_VOCAB is everything else.
const AFFECT_TAGS = ['Frustrated', 'Irritable', 'Anxious', 'Angry', 'Resentful', 'Sad', 'Excited', 'Energized', 'Content', 'Calm', 'Flat'];
const AFFECT_SET = new Set(AFFECT_TAGS.map((t) => t.toLowerCase()));
const AFFECT_VOCAB = VOCAB.filter((v) => AFFECT_SET.has(v[0].toLowerCase()));
const EVENT_VOCAB = VOCAB.filter((v) => !AFFECT_SET.has(v[0].toLowerCase()));
const EVENT_VALID = new Set(EVENT_VOCAB.map((v) => v[0].toLowerCase()));

// Off-vocab affect fallback: near-miss mood words the model emits instead of the canonical tags,
// each with one unambiguous valence. Seeded from the live Travis Golin miss (Restless -> Anxious);
// extend empirically from the fallback-fired log, never speculatively. A word NOT here stays
// off-vocab (affect=null) — that null is the classifier-drift tripwire and must survive.
const AFFECT_FALLBACK = {
  restless: 'Anxious', worried: 'Anxious', nervous: 'Anxious', stressed: 'Anxious', uneasy: 'Anxious', dread: 'Anxious', apprehensive: 'Anxious',
  bitter: 'Resentful', resentment: 'Resentful', slighted: 'Resentful',
  annoyed: 'Irritable', irritated: 'Irritable', cranky: 'Irritable', testy: 'Irritable',
  mad: 'Angry', furious: 'Angry', livid: 'Angry', enraged: 'Angry',
  frustration: 'Frustrated', exhausted: 'Frustrated', drained: 'Frustrated', depleted: 'Frustrated', defeated: 'Frustrated',
  thrilled: 'Excited', ecstatic: 'Excited', elated: 'Excited',
  motivated: 'Energized', productive: 'Energized', driven: 'Energized',
  satisfied: 'Content', happy: 'Content', glad: 'Content', pleased: 'Content',
  peaceful: 'Calm', serene: 'Calm', settled: 'Calm', relaxed: 'Calm', tranquil: 'Calm',
  neutral: 'Flat',
};

function buildPrompt_(text) {
  const list = VOCAB.map((v) => `  ${v[0]} — ${v[1]}`).join('\n');
  return `You are a precise text classifier. Read a person's short reflection or a logged life event, then choose the SINGLE tag from the list below that best captures the dominant event or feeling. Output ONLY the exact tag, nothing else.

TAGS:
${list}

TEXT:
"""${text}"""

The one best tag (exact spelling from the list):`;
}

// Extract the first token that exactly matches a vocab tag (robust to prose preamble).
// Returns a valid tag, or null if nothing in the model's output is in-vocab.
function extractTag_(raw) {
  const toks = String(raw || '').split(/[\s\n.,;:"'`*()]+/).filter(Boolean);
  for (const t of toks) if (VALID.has(t.toLowerCase())) return t;
  return null;
}

// classifyReflection_(text) -> { tag, raw }
//   tag : an in-vocab tag string, or null on off-vocab / API error (caller skips + logs raw
//         as the drift tripwire — gate saw 0/94 off-vocab; any non-null-raw-with-null-tag is signal).
//   raw : the model's verbatim output (or '[err] ...' on failure) — always present, for logging.
async function classifyReflection_(text) {
  let raw;
  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + require('./orKey').keyFor('W7'),
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://godworld.local',
      },
      body: JSON.stringify({ user: require('./orKey').tagFor('W7'),
        model: MODEL,
        max_tokens: MAX_TOKENS,
        temperature: TEMP,
        messages: [{ role: 'user', content: buildPrompt_(text) }],
      }),
    });
    const j = await r.json();
    if (j.error) return { tag: null, raw: '[err] ' + (j.error.message || JSON.stringify(j.error)) };
    raw = String(j.choices?.[0]?.message?.content || '').trim();
  } catch (e) {
    return { tag: null, raw: '[err] ' + e.message };
  }
  return { tag: extractTag_(raw), raw };
}

// ---- engine.152 (S412): the light a citation casts ----------------------------------------
// Coverage runs both ways (builder, 2026-09-02): a citizen named in a hard light loses a
// count where a kind one gains. The desk writer's article is the only place the judgment
// exists, so the classifier reads the sentences that name the citizen and returns one of
// three words. Same transport, same closed-vocab discipline as the reflection tagger.
const LIGHT_VOCAB = ['positive', 'neutral', 'negative'];
function buildLightPrompt_(name, snippet) {
  return 'A newspaper article names a citizen. Judge ONLY how the coverage reflects on that person — not the topic, not the mood of the piece.\n' +
    'Citizen: ' + name + '\n' +
    'Passage: """' + String(snippet || '').slice(0, 1200) + '"""\n\n' +
    'Answer with exactly one word: positive (they come off well — praised, achieving, trusted), neutral (named without judgment), negative (they come off badly — blamed, failing, accused, mocked).';
}
// Pure: first in-vocab word in the model's output, else null.
function extractLight_(raw) {
  const toks = String(raw || '').toLowerCase().match(/[a-z]+/g) || [];
  for (const t of toks) if (LIGHT_VOCAB.includes(t)) return t;
  return null;
}
async function classifyCitationLight(name, snippet) {
  if (!String(snippet || '').trim()) return { light: null, raw: '[no-snippet]' };
  let raw;
  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + require('./orKey').keyFor('W7'), 'Content-Type': 'application/json', 'HTTP-Referer': 'https://godworld.local' },
      body: JSON.stringify({ user: require('./orKey').tagFor('W7'), model: MODEL, max_tokens: MAX_TOKENS, temperature: TEMP, messages: [{ role: 'user', content: buildLightPrompt_(name, snippet) }] }),
    });
    const j = await r.json();
    if (j.error) return { light: null, raw: '[err] ' + (j.error.message || JSON.stringify(j.error)) };
    raw = String(j.choices?.[0]?.message?.content || '').trim();
  } catch (e) {
    return { light: null, raw: '[err] ' + e.message };
  }
  return { light: extractLight_(raw), raw };
}

// ---- dual-tag extraction ----------------------------------------------------------------
// First token in `text` that is an exact EVENT-vocab tag (affect words excluded), else null.
function extractEvent_(text) {
  const toks = String(text || '').split(/[\s\n.,;:"'`*()|]+/).filter(Boolean);
  for (const t of toks) if (EVENT_VALID.has(t.toLowerCase())) return t;
  return null;
}

// First token that is an exact AFFECT tag; else first token in the off-vocab fallback map
// (records that a fallback fired); else null (the drift tripwire). -> { tag, fallback }.
function extractAffect_(text) {
  const toks = String(text || '').split(/[\s\n.,;:"'`*()|]+/).filter(Boolean);
  for (const t of toks) if (AFFECT_SET.has(t.toLowerCase())) return { tag: t, fallback: false };
  for (const t of toks) {
    const hit = AFFECT_FALLBACK[t.toLowerCase()];
    if (hit) return { tag: hit, fallback: true };
  }
  return { tag: null, fallback: false };
}

// Pure parse of a model's "EventTag | AffectTag" line -> { event, affect, affectFallback }.
// Pipe-aware but robust to a missing pipe: extracts an event from the left/whole and an affect
// from the right/whole. Exposed for offline tests (no API). Either tag may be null.
function parseDualRaw_(raw) {
  const s = String(raw || '');
  const pipe = s.indexOf('|');
  const eventPart = pipe >= 0 ? s.slice(0, pipe) : s;
  const affectPart = pipe >= 0 ? s.slice(pipe + 1) : s;
  let event = extractEvent_(eventPart);
  if (event === null && pipe >= 0) event = extractEvent_(s);
  let aff = extractAffect_(affectPart);
  if (aff.tag === null && pipe >= 0) aff = extractAffect_(s);
  return { event, affect: aff.tag, affectFallback: aff.fallback };
}

// engine.347 Task 4: one rule block for the dual and the triple prompt (they were two copies of the
// same text). What is classified is no longer only a wake reflection: press answers, a participant's
// side of an exchange, Discord replies, and office / worker statements come through the same door.
const TEXT_KINDS = 'something a person said or wrote — a private reflection, an answer to a reporter, their side of a conversation, or a statement made in their job';
function tagRules_() {
  const eventList = EVENT_VOCAB.map((v) => `  ${v[0]} — ${v[1]}`).join('\n');
  const affectList = AFFECT_VOCAB.map((v) => `  ${v[0]} — ${v[1]}`).join('\n');
  return `1. the EVENT tag — the concrete thing that happened to the speaker or that the speaker did; if nothing in particular happened, what their words are mostly about.
2. the AFFECT tag — the feeling the speaker shows, judged from HOW they write, regardless of whether the event itself was good or bad. A good event described bitterly is still a negative affect.

Rule: tag the SPEAKER'S OWN life, never the subject they are talking about. Someone describing another person's retirement, illness, wedding, promotion or crime — or a public matter they handle in their work — has not retired, fallen ill, married, been promoted or offended themselves; give the tag for what the speaker was doing (Career, Civic, Community, Neighborhood, Sports ...). What the speaker feels about it still belongs in the AFFECT tag.
Rule: if the person was tempted to do wrong but chose NOT to act, the EVENT is Resisted (a moral win) — never a Transgression. A Transgression means they actually did the wrong thing.
Rule: Calm and Content are feelings the speaker shows. If the text is matter-of-fact and no feeling shows either way — a plain report, a list of facts, a formal statement — the AFFECT is Flat.

EVENT TAGS:
${eventList}

AFFECT TAGS:
${affectList}`;
}

function buildDualPrompt_(text) {
  return `You are a precise text classifier. Read ${TEXT_KINDS}, then choose TWO tags:
${tagRules_()}

TEXT:
"""${text}"""

Output EXACTLY one line, both tags with exact spellings from the lists, separated by a pipe:
EventTag | AffectTag`;
}

// classifyDualReflection_(text) -> { event, affect, affectFallback, raw }
//   event : in-vocab EVENT tag or null. affect : in-vocab AFFECT tag (possibly via fallback) or null.
//   ('Flat' is an AFFECT tag: the speaker shows no feeling. null is still a miss.)
//   affectFallback : true if affect came from the off-vocab fallback map (log it; gate counts it
//                    separately from a hard-null off-vocab miss). raw : verbatim model output.
async function classifyDualReflection_(text) {
  let raw;
  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + require('./orKey').keyFor('W7'),
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://godworld.local',
      },
      body: JSON.stringify({ user: require('./orKey').tagFor('W7'),
        model: MODEL,
        max_tokens: MAX_TOKENS,
        temperature: TEMP,
        messages: [{ role: 'user', content: buildDualPrompt_(text) }],
      }),
    });
    const j = await r.json();
    if (j.error) return { event: null, affect: null, affectFallback: false, raw: '[err] ' + (j.error.message || JSON.stringify(j.error)) };
    raw = String(j.choices?.[0]?.message?.content || '').trim();
  } catch (e) {
    return { event: null, affect: null, affectFallback: false, raw: '[err] ' + e.message };
  }
  return { ...parseDualRaw_(raw), raw };
}

// ---- triple-tag extraction (B2 tension register — seams plan Task 3) ---------------------
// The dual pass gains a third OPTIONAL, NULLABLE field: TENSION — an unresolved question the
// citizen is still sitting with (≤120 chars, their voice) — plus, when open tensions are passed
// in, a RESOLVES check (does this reflection settle one of them?). Same single API call.
// NONE-preserving: a null tension is the drift tripwire and must survive (same discipline as
// the affect null). Tensions NEVER touch Reflection_Intake — voice-memory, not dial input.

function buildTriplePrompt_(text, openTensions) {
  const open = (openTensions || []).filter(Boolean);
  const openBlock = open.length
    ? `\nOPEN QUESTIONS this person has been carrying:\n${open.map((q, i) => `  ${i + 1}. ${q}`).join('\n')}\n`
    : '';
  // Every output line carries a <placeholder> — a bare literal line gets echoed verbatim by the
  // model (caught live S282: "EventTag | AffectTag" came back as-is, nulling both tags).
  const resolvesLine = open.length
    ? `\nRESOLVES: <if the text clearly settles one of the numbered OPEN QUESTIONS, output just its number; otherwise NONE>`
    : '';
  return `You are a precise text classifier. Read ${TEXT_KINDS}, then choose TWO tags and answer the follow-up field(s):
${tagRules_()}
${openBlock}
TEXT:
"""${text}"""

Output EXACTLY these lines and nothing else:
<the one best EVENT tag, exact spelling from the list> | <the one best AFFECT tag, exact spelling from the list>
TENSION: <if this leaves a NEW unresolved question the person is still sitting with, state it in their own voice in under 120 characters; otherwise NONE>${resolvesLine}`;
}

// Pure parse -> { event, affect, affectFallback, tension, resolves }.
//   tension  : string ≤120 chars or null (NONE / absent / empty all -> null).
//   resolves : zero-based index into the open-tension list, or null. Validated against nOpen.
// Dual parse runs ONLY on the text before the TENSION marker — tension prose can legally
// contain vocab words ("should I take the promotion?") and must never feed the tag scan.
function parseTripleRaw_(raw, nOpen) {
  const s = String(raw || '');
  const tIdx = s.search(/^\s*TENSION\s*:/im);
  const dualPart = tIdx >= 0 ? s.slice(0, tIdx) : s;
  const dual = parseDualRaw_(dualPart);
  let tension = null;
  const tm = s.match(/^\s*TENSION\s*:\s*(.+)$/im);
  if (tm) {
    const val = tm[1].trim().replace(/^["'`]+|["'`]+$/g, '').trim();
    if (val && !/^NONE\b/i.test(val)) tension = val.slice(0, 120);
  }
  let resolves = null;
  const rm = s.match(/^\s*RESOLVES\s*:\s*(.+)$/im);
  if (rm && nOpen > 0) {
    const num = parseInt(String(rm[1]).replace(/[^\d]/g, ''), 10);
    if (Number.isFinite(num) && num >= 1 && num <= nOpen) resolves = num - 1;
  }
  return { ...dual, tension, resolves };
}

// classifyTripleReflection_(text, openTensions) -> { event, affect, affectFallback, tension, resolves, raw }
//   Superset of classifyDualReflection_ (which stays untouched for the probe harnesses).
async function classifyTripleReflection_(text, openTensions) {
  const open = (openTensions || []).filter(Boolean);
  let raw;
  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + require('./orKey').keyFor('W7'),
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://godworld.local',
      },
      body: JSON.stringify({ user: require('./orKey').tagFor('W7'),
        model: MODEL,
        max_tokens: MAX_TOKENS,
        temperature: TEMP,
        messages: [{ role: 'user', content: buildTriplePrompt_(text, open) }],
      }),
    });
    const j = await r.json();
    if (j.error) return { event: null, affect: null, affectFallback: false, tension: null, resolves: null, raw: '[err] ' + (j.error.message || JSON.stringify(j.error)) };
    raw = String(j.choices?.[0]?.message?.content || '').trim();
  } catch (e) {
    return { event: null, affect: null, affectFallback: false, tension: null, resolves: null, raw: '[err] ' + e.message };
  }
  return { ...parseTripleRaw_(raw, open.length), raw };
}

// ---- engine.286 N31 (the wake is a turn, Task 6): the AIM line -------------------------------
// A superset of the triple pass for the wake only: the same prompt with one last nullable line,
// AIM, from a closed list — answered only when the speaker says they are going after the thing
// for themselves (doing it now or about to), never a wish or a remark about someone else.
// classifyTripleReflection_ and its prompt stay as they are for every other caller.
const AIM_WORDS = ['PARTNER', 'CHILD', 'WORK', 'HOME', 'BUSINESS', 'MONEY', 'LETGO', 'NONE'];

function buildAimPrompt_(text, openTensions) {
  return buildTriplePrompt_(text, openTensions) +
    '\nAIM: <only if the speaker says they themselves are going after one of these — doing it now or about to: PARTNER (a partner, a relationship), CHILD (having a child), WORK (a better job, a promotion, new work), HOME (a home of their own), BUSINESS (starting or growing their own business), MONEY (money, savings, getting clear of debt); LETGO if they say they are giving up on what they were going after; a wish, a hope, a plan without a step, or something about someone else is NONE; otherwise NONE>';
}

// One AIM value -> a closed word other than NONE, or null. Case, quotes, brackets, spaces,
// '_' and '-' tolerated ("let go" -> LETGO); else the first word ("HOME — saving up" -> HOME).
function parseAimValue_(val) {
  const v = String(val == null ? '' : val).trim().replace(/^[\s"'`<\[(*]+|[\s"'`>\])*.,;:!]+$/g, '');
  if (!v) return null;
  const whole = v.toUpperCase().replace(/[^A-Z]/g, '');
  let w = AIM_WORDS.indexOf(whole) >= 0 ? whole : '';
  if (!w) {
    const first = v.split(/[\s,.;:!—–\-/|]+/)[0].toUpperCase().replace(/[^A-Z]/g, '');
    w = AIM_WORDS.indexOf(first) >= 0 ? first : '';
  }
  return w && w !== 'NONE' ? w : null;
}

// Pure parse -> { event, affect, affectFallback, tension, resolves, aim }. The AIM line is taken out
// of the text first, so the triple parse (and its dual scan before the TENSION marker) never sees it,
// even when the model leaves the TENSION line off. A missing AIM line is no aim; the first AIM line counts.
function parseAimRaw_(raw, nOpen) {
  const lines = String(raw || '').split(/\r?\n/);
  const kept = [];
  let aim = null, seen = false;
  for (const line of lines) {
    const m = line.match(/^\s*AIM\s*:\s*(.*)$/i);
    if (m) { if (!seen) { aim = parseAimValue_(m[1]); seen = true; } continue; }
    kept.push(line);
  }
  return { ...parseTripleRaw_(kept.join('\n'), nOpen), aim };
}

// classifyAimReflection_(text, openTensions) -> { event, affect, affectFallback, tension, resolves, aim, raw }
//   One paid call, as the triple pass. No script calls it yet (Task 7 wires the wake).
async function classifyAimReflection_(text, openTensions) {
  const open = (openTensions || []).filter(Boolean);
  let raw;
  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + require('./orKey').keyFor('W7'),
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://godworld.local',
      },
      body: JSON.stringify({ user: require('./orKey').tagFor('W7'),
        model: MODEL,
        max_tokens: MAX_TOKENS,
        temperature: TEMP,
        messages: [{ role: 'user', content: buildAimPrompt_(text, open) }],
      }),
    });
    const j = await r.json();
    if (j.error) return { event: null, affect: null, affectFallback: false, tension: null, resolves: null, aim: null, raw: '[err] ' + (j.error.message || JSON.stringify(j.error)) };
    raw = String(j.choices?.[0]?.message?.content || '').trim();
  } catch (e) {
    return { event: null, affect: null, affectFallback: false, tension: null, resolves: null, aim: null, raw: '[err] ' + e.message };
  }
  return { ...parseAimRaw_(raw, open.length), raw };
}

module.exports = {
  LIGHT_VOCAB, extractLight_, classifyCitationLight, buildLightPrompt_,
  MODEL,
  VOCAB,
  VALID,
  AFFECT_TAGS,
  AFFECT_VOCAB,
  EVENT_VOCAB,
  AFFECT_FALLBACK,
  buildPrompt_,
  buildDualPrompt_,
  extractTag_,
  extractEvent_,
  extractAffect_,
  parseDualRaw_,
  classifyReflection_,
  classifyDualReflection_,
  buildTriplePrompt_,
  parseTripleRaw_,
  classifyTripleReflection_,
  AIM_WORDS,
  buildAimPrompt_,
  parseAimValue_,
  parseAimRaw_,
  classifyAimReflection_,
};
