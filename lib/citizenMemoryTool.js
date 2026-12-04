'use strict';
/**
 * lib/citizenMemoryTool.js — a woken citizen's search of their own memory (pipeline.124; builder 2026-12-03: "create
 * the tool that searches only their memory container").
 *
 * The container is the citizen's page, `cp-<POPID>` (lib/citizenPage pageTagFor). The POPID is bound here, by the
 * caller, never by the model: the tool takes words only, so no query can reach another citizen's page. Search is the
 * page's relevance search (searchPage_, /v3 — readPage_'s /v4 misses docs, S272) beside the newest entries
 * (recentPage_ — search lags fresh docs), as the worker wake's memory_recall does (scripts/workerWake.js). Open-question
 * lines, show records and office statements are not recollections and are left out, as the wake's own readback does.
 * A read that fails is said as unavailable, never as an empty memory. What comes back is fenced (lib/memoryFence).
 */
const page = require('./citizenPage');
const pageLabels = require('./pageLabels');
const memoryFence = require('./memoryFence');

const TOOL_NAME = 'search_my_memory';
const MAX_CALLS = 3;
const SKIP_TYPES = ['tension', 'show', 'office-position'];
const LINE_CAP = 400;
const NEWEST_N = 3;
const SEARCH_N = 5;

const TOOL = { type: 'function', function: {
  name: TOOL_NAME,
  description: 'Search your own memory: what you have thought, said and written down before. Only your own memory.',
  parameters: { type: 'object', properties: { query: { type: 'string', description: 'what you are trying to remember, in your own words' } }, required: ['query'] },
} };

const typeOf = (r) => String(((r && r.metadata) || {}).type || '');
const lineOf = (r) => {
  const md = (r && r.metadata) || {};
  const when = md.cycle != null ? 'Cycle ' + md.cycle : 'earlier';
  const text = String(pageLabels.shownLine((r && r.content) || '', md)).replace(/\s+/g, ' ').trim().slice(0, LINE_CAP);
  return text ? '- (' + when + ') ' + text : '';
};

// searchMyMemory(popId, input, deps?) -> text. deps.page replaces lib/citizenPage (tests).
// opts.newest false: the newest entries were already given this wake (a second search returns the search alone).
async function searchMyMemory(popId, input, deps, opts) {
  const pg = (deps && deps.page) || page;
  const withNewest = !(opts && opts.newest === false);
  const q = String((input && input.query) || '').trim();
  let hit, rec;
  try { [hit, rec] = await Promise.all([q ? pg.searchPage_(popId, q, SEARCH_N, { skipTypes: SKIP_TYPES }) : Promise.resolve({ results: [] }), withNewest ? pg.recentPage_(popId, NEWEST_N, { skipTypes: SKIP_TYPES }) : Promise.resolve({ results: [] })]); }
  catch (e) { return 'Your memory is unavailable right now.'; }
  const failed = (r) => !r || r.error;
  if (failed(hit) && (failed(rec) || !withNewest)) return 'Your memory is unavailable right now.';
  const keep = (r) => !SKIP_TYPES.includes(typeOf(r));
  const parts = [], seen = new Set();
  const add = (head, list) => {
    const lines = [];
    for (const r of list) { const l = lineOf(r); const k = l.slice(0, 120); if (l && !seen.has(k)) { seen.add(k); lines.push(l); } }
    if (lines.length) parts.push(head + '\n' + lines.join('\n'));
    return lines.length;
  };
  if (q) {
    if (failed(hit)) parts.push('The search of your memory is unavailable right now.');
    else if (!add('On "' + q.slice(0, 80) + '":', (hit.results || []).filter(keep))) parts.push('Nothing in your memory on "' + q.slice(0, 80) + '".');
  }
  if (!failed(rec)) add('Your newest entries:', (rec.results || []).filter(keep).slice(0, NEWEST_N));
  if (!parts.length) return 'Your memory holds nothing yet.';
  // only recalled lines are fenced; a bare "nothing on …" is not memory and carries no fence note (read 2026-12-03:
  // the fence's note on an empty result came back as "I don't have direct memories … in my context")
  return seen.size ? memoryFence.wrap(parts.join('\n\n'), 'citizen-page:' + String(popId).toUpperCase()) : parts.join('\n\n');
}

// The executor the tool loop calls: one name, the POPID closed over. Any other name is refused.
// The newest entries ride with the first search of the wake only (read 2026-12-03: three searches, three copies).
// The last allowed search says it is the last: the shared loop withholds the tool after it without a word, and a model
// not told so narrated a search as its reply (read 2026-12-03, Keisha Ramos, three searches: "Let me search more
// specifically."). A search past the allowance is answered the same way, never run.
const LAST_LINE = "That's all you can call up right now.";
function executor(popId, deps, maxCalls) {
  const cap = maxCalls || MAX_CALLS;
  let given = false, used = 0;
  return async (name, input) => {
    // any call spends one of the allowance, as the shared loop counts it (agy 12-03 F4: a made-up tool name kept the two apart)
    if (used >= cap) return LAST_LINE;
    used++;
    if (name !== TOOL_NAME) return used >= cap ? 'unknown tool ' + name + '. ' + LAST_LINE : 'unknown tool ' + name;
    const out = await searchMyMemory(popId, input, deps, { newest: !given });
    if (out.indexOf('Your newest entries:') >= 0) given = true;
    return used >= cap ? out + '\n\n' + LAST_LINE : out;
  };
}

// Per-model request settings: reasoning off (DeepSeek V4: builder 2026-10-12). The voice's short cap stays the length
// rule for every family; a family that returns empty under it is found by the dry wakes (model map), not padded here.
// opts.reasoning: a family that refuses reasoning off ("Reasoning is mandatory for this endpoint", trial 2026-12-04:
// Muse Ember, MiniMax M3.1 Flash, GLM 5.3 Flash, Inkling 2 Small) reasons within REASONING_ROOM, kept out of the reply,
// and the reply keeps its own cap on top of it.
const REASONING_ROOM = 800;
const MANDATORY_REASONING = /reasoning is mandatory/i;
function modelSettings(model, maxTokens, opts) {
  if (opts && opts.reasoning) return { maxTokens: maxTokens + REASONING_ROOM, body: { reasoning: { max_tokens: REASONING_ROOM, exclude: true } } };
  return { maxTokens, body: { reasoning: { enabled: false } } };
}

module.exports = { TOOL, TOOL_NAME, MAX_CALLS, LAST_LINE, REASONING_ROOM, MANDATORY_REASONING, SKIP_TYPES, searchMyMemory, executor, modelSettings };
