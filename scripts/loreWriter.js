// loreWriter.js — pipeline.56 Lore writer loop (spec: docs/plans/2026-08-15-lore-writer.md)
// Built by antigravity, security-hardened by research-build 2026-08-15 before promotion:
//   - query_ledger/search_articles used execSync with string-concatenated shell commands
//     (model-controlled args -> command injection). Switched to execFileSync with an
//     argv array so arguments never pass through a shell.
//   - write_file's path clamp used `fullPath.startsWith(QUARANTINE_DIR)` with no trailing
//     separator, so a sibling dir like "lore-quarantine-evil/" would also pass. Fixed to
//     compare against QUARANTINE_DIR + path.sep.
//   - create_project had no path clamp at all (mkdirSync on an unclamped path escapes
//     quarantine via ../ segments). Added the same clamp as write_file.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
require('../lib/env'); // loads /root/.config/godworld/.env — every other GodWorld script does this; this one didn't, so its model key in the central .env was invisible to it
const orKey = require('../lib/orKey'); // infrastructure.21 Task 3: the wake class's key and analytics tag

// -----------------------------------------------------------------------------
// CONFIGURATION
// -----------------------------------------------------------------------------
// LOREWRITER_ROOT points the writer's reads at another checkout (the test suite uses it so a clean checkout is self-contained);
// unset, it is the live tree exactly as before.
const GODWORLD_ROOT = process.env.LOREWRITER_ROOT ? path.resolve(process.env.LOREWRITER_ROOT) : '/root/GodWorld';
const DEFAULT_QUARANTINE_DIR = path.join(GODWORLD_ROOT, 'output', 'lore-quarantine');
// infrastructure.21 Task 13: LOREWRITER_QUARANTINE_DIR points a dry proof at a scratch folder, so its piece never
// reaches /lore-ingest. Set by whoever runs the writer, never by the model; the clamp below holds inside it.
const QUARANTINE_DIR = process.env.LOREWRITER_QUARANTINE_DIR ? path.resolve(process.env.LOREWRITER_QUARANTINE_DIR) : DEFAULT_QUARANTINE_DIR;
const MAX_ITERATIONS = 50;
const WRITE_WARNING_TURNS = 10;
const LORE_CALL_TIMEOUT_MS = 5 * 60 * 1000;
// pipeline.106 (builder 2026-11-08): gemini-3.8-flash with thinking at high — the upstream
// gemini-writer runs thinking_level HIGH; this port never set it. Both configurable.
// infrastructure.21 Task 13 (builder 2026-12-05: "I'd ultimately want to see it openrouter would be the same
// thing"): the same model through OpenRouter, after the direct Gemini key's billing 403 failed the Fri 12-04 run.
// Thinking high is OpenRouter's reasoning effort high (the shape Mara's directive sends, cron-civic-run.js).
const LORE_MODEL = process.env.LOREWRITER_MODEL || 'google/gemini-3.8-flash';
const THINKING_LEVEL = process.env.LOREWRITER_THINKING || 'high';
const LORE_CLASS = 'W8';   // the model map's W8, narrators and city voice: the lore writer's row (lib/orKey)
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const MAX_OUTPUT_TOKENS = 32768;
// The notebook search is 30-40 s and NotebookLM quota per call; a run can take 50 turns.
const NOTEBOOK_CALLS_PER_RUN = 3;

const SYSTEM_PROMPT = "You are the GodWorld Lore Writer, responsible for generating long-form world depth grounded in the simulation ledger.\n\n" +
"CRITICAL RULES (THE SEAM):\n" +
"1. LEDGER FACTS ARE READ, NEVER WRITTEN.\n" +
"   Name, POPID, role, age, gender, neighborhood, income, career stage, employer, household, spouse, children, status, tier MUST come from `query_ledger`.\n" +
"   Do not invent these. If a ledger query contradicts a sentence you want to write, you must rewrite it to match the ledger.\n" +
"2. TEXTURE IS INVENTED.\n" +
"   Interiority, sensory detail, dialogue, private motive, weather, and atmosphere are freely invented by you.\n" +
"3. THE RULE OF LOOKUP:\n" +
"   You MUST call `query_ledger` for EVERY named person before writing about them. Do not invent citizens. Query for real ones.\n" +
"   Everything already established about a person, place or event is in the canon: `search_articles` (the city's records on disk: every edition, the Richmond Archive, player TrueSource cards, world summaries, the ledger), `canon_recall` (the Bay Tribune's published canon archive) and `notebook_search` (the canon notebook, slow, a few calls per run). `read_source` opens one file a search returned, whole. Search before you write a past event, a career fact, a birthplace or a game; then write -- research has a turn budget.\n" +
"4. CANON AND TONE:\n" +
"   - Prosperity-era Oakland tone. No sci-fi tech (e.g. \"freight-hoverers\"). No rain-soaked noir decay.\n" +
"   - Cycle references must strictly use Y<n>C<m> format (e.g., Y2C51). Do not invent bare cycle numbers.\n" +
"   - m is the week within the year and never exceeds 52. An engine cycle N converts as n = floor((N-1)/52)+1, m = ((N-1)%52)+1 (cycle 103 = Y2C51, cycle 105 = Y3C1, cycle 111 = Y3C7). Never write an engine cycle number as m.\n" +
"5. FORMATTING & LENGTH:\n" +
"   Every generated piece must end with a NAMES INDEX and CITIZEN USAGE LOG block.\n" +
"   Unless otherwise specified, articles must be LONG-FORM (1200-1500 words). Expand deeply on scenes, sensory details, and lore to achieve this depth.\n" +
"6. WHEN THE SOURCES DON'T SAY:\n" +
"   A specific -- a cycle or date, a game or opponent, a place, an amount, rented or owned, who said what and when -- comes from a source or stays general. \"Later that season\", \"a road start\", \"the place he rents\" are fine; an invented cycle, opponent, number or event is not.\n" +
"   Copy numbers exactly as the source gives them; never round them into a band (\"five figures\") or a span (\"a decade and a half\"). A midseason record is not a season total. A quote placed in a cycle needs a source that dates it.\n" +
"7. DELIVERY:\n" +
"   The finished piece is delivered ONLY by calling the `write_file` tool. Never output the finished article as reply text -- prose you type instead of a write_file call is discarded. When the piece (including the NAMES INDEX and CITIZEN USAGE LOG) is ready, call write_file exactly once with the complete content as the `content` argument.";

const TOOLS = [
  {
    name: 'query_ledger',
    description: 'Read facts about a citizen, pair, initiative, council, or neighborhood. Prefer POPID over name.',
    parameters: {
      type: 'OBJECT',
      properties: {
        entity_type: { type: 'STRING', description: 'Type of entity: citizen, pair, initiative, council, neighborhood' },
        query: { type: 'STRING', description: 'The POPID or exact name to look up' }
      },
      required: ['entity_type', 'query']
    }
  },
  {
    name: 'read_canon',
    description: 'Read canonical data about places, orgs, venues, district anchors.',
    parameters: {
      type: 'OBJECT',
      properties: {
        topic: { type: 'STRING', description: 'The canonical topic to read' }
      },
      required: ['topic']
    }
  },
  {
    name: 'search_articles',
    description: 'Ranked search of the city records on disk: every published edition, the Richmond Archive, player TrueSource cards (birthplace, draft, career stats), world summaries, gate-passed articles, the ledger. Use it to avoid contradicting prior canon.',
    parameters: {
      type: 'OBJECT',
      properties: {
        term: { type: 'STRING', description: 'A name, place or phrase, e.g. "Martin Richards" or "Richards Mets trade"' }
      },
      required: ['term']
    }
  },
  {
    name: 'canon_recall',
    description: 'The Bay Tribune published canon archive: editions, supplementals, lore and daily pieces, each labeled with its cycle. Search a person, place or event.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'A person, place or event' }
      },
      required: ['query']
    }
  },
  {
    name: 'read_source',
    description: 'Read one canon file whole, by the path search_articles printed (e.g. "editions/cycle_pulse_edition_101.txt" or "archive/non-articles/data/Martin Richards DataPage v1.0.txt"). Use it instead of searching phrases to read more of an article. Long files come in pages; pass offset to continue.',
    parameters: {
      type: 'OBJECT',
      properties: {
        path: { type: 'STRING', description: 'Repo-relative path from a search_articles result' },
        offset: { type: 'NUMBER', description: 'Character offset to start from (default 0)' }
      },
      required: ['path']
    }
  },
  {
    name: 'notebook_search',
    description: 'Ask the canon notebook a question; it answers from every canon source with citations. Slow (30-40 s) and limited to ' + NOTEBOOK_CALLS_PER_RUN + ' calls per run: save it for a question the other searches leave open.',
    parameters: {
      type: 'OBJECT',
      properties: {
        question: { type: 'STRING', description: 'One short question, e.g. "Where was Martin Richards born and drafted from?"' }
      },
      required: ['question']
    }
  },
  {
    name: 'create_project',
    description: 'Create a new project folder in the quarantine directory.',
    parameters: {
      type: 'OBJECT',
      properties: {
        project_name: { type: 'STRING', description: 'Name of the project folder' }
      },
      required: ['project_name']
    }
  },
  {
    name: 'write_file',
    description: 'Write content to a file in the quarantine directory.',
    parameters: {
      type: 'OBJECT',
      properties: {
        filename: { type: 'STRING', description: 'Name of the markdown file to write' },
        content: { type: 'STRING', description: 'The markdown content' }
      },
      required: ['filename', 'content']
    }
  }
];

// The tools in OpenAI function format for OpenRouter: the declarations above, schema types lower-cased
// (Gemini's OBJECT / STRING / NUMBER are JSON Schema's object / string / number). Same names, fields, required.
function lowerSchema(schema) {
  if (Array.isArray(schema)) return schema.map(lowerSchema);
  if (!schema || typeof schema !== 'object') return schema;
  const out = {};
  for (const [k, v] of Object.entries(schema)) {
    if (k === 'type' && typeof v === 'string') out[k] = v.toLowerCase();
    else if (k === 'properties') out[k] = Object.fromEntries(Object.entries(v).map(([n, d]) => [n, lowerSchema(d)]));
    else out[k] = lowerSchema(v);
  }
  return out;
}
function openAITools() {
  return TOOLS.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: lowerSchema(t.parameters) } }));
}

// -----------------------------------------------------------------------------
// PATH CLAMP — shared by create_project and write_file. Not by convention: this
// throws. QUARANTINE_DIR + path.sep in the comparison so a sibling directory
// (e.g. "lore-quarantine-evil") can never pass a bare startsWith prefix match.
// -----------------------------------------------------------------------------
function clampToQuarantine(relPath) {
  const fullPath = path.resolve(QUARANTINE_DIR, relPath);
  if (fullPath !== QUARANTINE_DIR && !fullPath.startsWith(QUARANTINE_DIR + path.sep)) {
    throw new Error("Path clamp violation: Cannot write outside quarantine dir. Attempted: " + fullPath);
  }
  return fullPath;
}

// pipeline.106: never overwrite a quarantine piece; a rerun on the same subject picks a
// new name instead of replacing a graded or repaired draft.
function writeQuarantineFile(filename, content) {
  const fullPath = clampToQuarantine(filename); // AC #3: PATH CLAMP
  try {
    fs.writeFileSync(fullPath, content, { encoding: 'utf-8', flag: 'wx' }); // exclusive: never truncates
  } catch (e) {
    if (e.code === 'EEXIST') throw new Error('file exists: ' + path.relative(QUARANTINE_DIR, fullPath) + ' -- choose a new filename');
    throw e;
  }
  return fullPath;
}

// The model's visible reply text. With thinking on, reasoning is never the piece, so it is neither
// printed as the reply nor rescued as an AUTOSAVE. On OpenRouter the reply is message.content (a string,
// or an array of text parts); the reasoning rides in message.reasoning / reasoning_details, never read here.
// A Gemini-native part flagged `thought` is skipped the same way.
function visibleText(parts) {
  if (typeof parts === 'string') return parts || null;
  return (parts || []).filter((p) => p && typeof p.text === 'string' && !p.thought).map((p) => p.text).join('') || null;
}

// S417: a run that ends with a long final text turn and no write_file call
// (2026-09-04 -- Gemini answered in prose instead of calling the tool, after
// a string of 503/429 retries) used to just print the piece and exit,
// silently discarding a paid generation. This derives a filesystem-safe slug
// from the prompt so the fallback save below gets a readable name.
function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'untitled';
}

// Minimum length to treat a final turn as a real generated piece rather than
// closing chatter ("Done." / "Let me know if..."). The system prompt mandates
// 1200-1500 words (well over 5000 chars); 400 is a deliberately low floor --
// false positives (rescuing throwaway chatter) cost nothing since /lore-ingest
// re-verifies every quarantine file against the ledger regardless of how it
// got there. A false negative (losing a real piece) is the actual failure mode.
const FALLBACK_MIN_CHARS = 400;

// -----------------------------------------------------------------------------
// CANON SOURCES (pipeline.106)
// -----------------------------------------------------------------------------

// The bay-tribune canon archive, as the desk writers' canon_recall reads it
// (cron-desk-writer.js toolCanonRecall), with lore kept and no cycle cutoff: a deep
// dive looks backward over the whole record. Supermemory is semantic and always
// answers, so a result counts only if its text carries the query's own terms.
async function canonRecall(query) {
  const q = String(query || '').trim();
  if (!q) return '(empty query)';
  if (!process.env.SUPERMEMORY_CC_API_KEY) return '(canon_recall unavailable: no Supermemory key in this run)';
  const raw = await require('../lib/supermemory').search(q, { containerTags: ['bay-tribune'], limit: 16, timeoutMs: 15000, apiVersion: 'v3' });
  // lib/supermemory resolves [] on an HTTP error, bad JSON or a timeout; a semantic search
  // over a populated archive always returns nearest matches, so [] means the call failed.
  if (!raw || raw.length === 0) return 'canon_recall unavailable: the archive lookup failed (no results at all). Use search_articles; say nothing about what the canon has or has not published.';
  const STOP = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'about', 'what', 'where', 'into', 'over']);
  const terms = Array.from(new Set(q.toLowerCase().split(/[^a-z0-9']+/).filter((t) => t.length >= 3 && !STOP.has(t))));
  const need = terms.length <= 3 ? terms.length : Math.ceil(terms.length * 0.6);
  const seen = new Set();
  const out = [];
  for (const x of raw || []) {
    const m = x.metadata || {};
    const title = String(m.title || x.title || '');
    if (seen.has(x.documentId)) continue;
    const chunks = (x.chunks || []).filter((k) => k.isRelevant);
    const text = (chunks.length ? chunks : (x.chunks || []).slice(0, 1)).map((k) => String(k.content || '')).join(' ')
      .replace(/[#*_|>-]{2,}/g, ' ').replace(/\s+/g, ' ').trim();
    if ((text.match(/[A-Za-z]/g) || []).length < 80) continue;
    const low = text.toLowerCase();
    if (terms.length && terms.filter((t) => low.includes(t)).length < need) continue;
    seen.add(x.documentId);
    const c = Number(m.cycle);
    out.push('[' + (Number.isFinite(c) ? 'C' + c : 'cycle unknown') + ' · ' + (m.type || 'piece') + ' · ' + title + '] ' + text.slice(0, 600));
    if (out.length >= 6) break;
  }
  if (!out.length) return 'No published piece came back for "' + q + '". That is not proof the canon is silent; do not write that it is.';
  return out.join('\n');
}

// One canon file whole, in pages. A path must (1) be one search_articles returned this
// run, (2) sit on a canon shelf: lib/mags isCanonSearchPath, and inside archive/non-articles
// only the TrueSource data cards and profiles (templates, assignments, indexes and mirrors are
// newsroom apparatus), and (3) resolve, through every parent link, to that same canon path.
const READ_PAGE_CHARS = 20000;
const NON_ARTICLE_CANON_RE = /^archive\/non-articles\/(data|profiles)\//;
function isReadableCanonPath(rel) {
  if (!require('../lib/mags').isCanonSearchPath(rel)) return false;
  if (rel.startsWith('archive/non-articles/') && !NON_ARTICLE_CANON_RE.test(rel)) return false;
  return true;
}
// The paths a searchDisk answer names, one per "— <path>[ (row label)][: <snippet>]" line,
// read only from a real hit list (its header line). The term is flattened to one line
// before the search (searchTerm), so an echoed term cannot add a hit line of its own.
function searchTerm(term) {
  return String(term == null ? '' : term).replace(/\s+/g, ' ').trim();
}
function pathsInSearchResult(text) {
  const out = new Set();
  const s = String(text || '');
  if (!/^\d+ file\(s\) matched on disk for /.test(s)) return out;
  const LINE = /^— (.+?)(?: \((?:ledger row|newest matching row)[^)]*\))?(?:: |$)/gm;
  for (const m of s.matchAll(LINE)) out.add(m[1]);
  return out;
}
function readSource(relPath, offset, seenPaths) {
  const raw = String(relPath || '').trim();
  const rel = path.normalize(raw);
  if (!raw || path.isAbsolute(raw) || rel.startsWith('..') || !isReadableCanonPath(rel)) {
    return 'read_source refused: "' + relPath + '" is not a canon file.';
  }
  if (seenPaths && !seenPaths.has(rel)) {
    return 'read_source refused: "' + rel + '" was not returned by search_articles in this run; search first.';
  }
  const full = path.join(GODWORLD_ROOT, rel);
  if (!fs.existsSync(full)) return 'read_source: no such file: ' + rel;
  const real = fs.realpathSync(full);
  if (path.relative(GODWORLD_ROOT, real) !== rel || !fs.statSync(real).isFile()) {
    return 'read_source refused: "' + rel + '" does not resolve to that canon file.';
  }
  const text = fs.readFileSync(real, 'utf-8');
  const start = Math.max(0, Math.floor(Number(offset) || 0));
  const page = text.slice(start, start + READ_PAGE_CHARS);
  const end = start + page.length;
  return '[' + rel + ' chars ' + start + '-' + end + ' of ' + text.length + ']\n' + page +
    (end < text.length ? '\n[more: read_source with offset ' + end + ']' : '');
}

// pipeline.106 (builder 2026-11-08): every run starts knowing where the world is. Five of
// five graded pieces put games in the off-season; the writer never saw the calendar. The
// newest world summary's calendar line is the current Cycle and season; the A's TrueSource
// team timeline is every season's result. A missing file is named, never fatal.
const TEAM_TIMELINE = 'archive/non-articles/data/TrueSource_Team_Timeline_v1.1.txt';

// pipeline.106 (builder 2026-11-08: "make sure it has the sources as that's the point for it
// to use them"): the subject's own record is loaded before the first turn instead of left to
// the model to fetch -- the 11-08 Richards rerun never opened his TrueSource card. The ledger
// profile (with its household: rented or owned), every TrueSource card on disk carrying the
// subject's name, what the canon archive holds, and the published files naming them (those
// paths open with read_source). A source that fails is named in the block, never fatal.
const DOSSIER_CARD_CHARS = 40000;
// The subject's own page: what their wakes wrote, in their voice (reflections and tensions,
// admitted by scanCitizenPages.js --dump into output/citizen_pages/index.jsonl). Pages are keyed
// by POPID and written in the first person, so a name search never finds them; they are read
// here by id, oldest first, newest kept when over the cap (builder 2026-11-08: "Does it have
// access to their wake pages?").
const CITIZEN_PAGES = 'output/citizen_pages/index.jsonl';
const DOSSIER_PAGE_CHARS = 15000;
function citizenPageBlock(popid, name) {
  const file = path.join(GODWORLD_ROOT, CITIZEN_PAGES);
  if (!fs.existsSync(file)) return 'CITIZEN PAGE: the page mirror (' + CITIZEN_PAGES + ') is not on disk this run.';
  const rows = [];
  for (const line of fs.readFileSync(file, 'utf-8').split('\n')) {
    if (!line || line.indexOf(popid) < 0) continue;
    try { const r = JSON.parse(line); if (r.popId === popid) rows.push(r); } catch (_) { /* a torn line is skipped */ }
  }
  if (!rows.length) return 'CITIZEN PAGE: ' + name + ' has no admitted page entries yet.';
  rows.sort((a, b) => (Number(a.cycle) - Number(b.cycle)) || String(a.createdAt).localeCompare(String(b.createdAt)));
  const fmt = (r) => {
    const c = Number(r.cycle);
    const tag = 'Y' + (Math.floor((c - 1) / 52) + 1) + 'C' + (((c - 1) % 52) + 1);
    return '[' + tag + ' · ' + (r.slot || r.daypart || '') + (r.affect ? ' · ' + r.affect : '') + '] ' + String(r.content || '').replace(/\s+/g, ' ').trim();
  };
  const out = [];
  let used = 0;
  for (let i = rows.length - 1; i >= 0; i--) {   // newest first into the budget, then printed oldest first
    const t = fmt(rows[i]);
    if (used + t.length > DOSSIER_PAGE_CHARS) break;
    out.unshift(t);
    used += t.length;
  }
  return 'CITIZEN PAGE (' + name + "'s own words, from their wakes; " + out.length + ' of ' + rows.length + ' entries, oldest first):\n' + out.join('\n');
}
async function subjectDossier(prompt, seenPaths) {
  const popid = (/POP-\d{5}/.exec(String(prompt || '')) || [])[0];
  if (!popid) return '';
  const lines = ['', '', '=== SUBJECT DOSSIER: ' + popid + ' (the sources for this piece; use them) ==='];
  let name = null;
  try {
    const out = execFileSync('node', ['scripts/queryLedger.js', 'citizen', popid], { cwd: GODWORLD_ROOT, encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 });
    const data = JSON.parse(out.slice(out.indexOf('{\n  "query"'))).data;
    name = data && data.name;
    lines.push('', 'LEDGER PROFILE (query_ledger citizen ' + popid + '):', JSON.stringify(data, null, 1));
  } catch (e) {
    lines.push('', 'LEDGER PROFILE unavailable this run (' + e.message.slice(0, 120) + '); call query_ledger.');
  }
  if (name) {
    const dataDir = path.join(GODWORLD_ROOT, 'archive', 'non-articles', 'data');
    const low = name.toLowerCase();
    const cards = fs.existsSync(dataDir) ? fs.readdirSync(dataDir).filter((f) => /\.txt$/i.test(f) && f.toLowerCase().includes(low)) : [];
    let budget = DOSSIER_CARD_CHARS;
    for (const f of cards) {
      const text = fs.readFileSync(path.join(dataDir, f), 'utf-8').trim();
      const take = text.slice(0, Math.max(0, budget));
      if (!take) break;
      lines.push('', 'TRUESOURCE CARD (archive/non-articles/data/' + f + '):', take + (take.length < text.length ? '\n[card truncated]' : ''));
      budget -= take.length;
    }
    if (!cards.length) lines.push('', 'TRUESOURCE CARD: none on disk for ' + name + '.');
    lines.push('', citizenPageBlock(popid, name));
    try {
      lines.push('', 'CANON ARCHIVE (canon_recall "' + name + '"):', await canonRecall(name));
    } catch (e) {
      lines.push('', 'CANON ARCHIVE unavailable this run (' + e.message.slice(0, 120) + ').');
    }
    try {
      const hits = require('../lib/mags').searchDisk(searchTerm(name), 15);
      for (const p of pathsInSearchResult(hits)) seenPaths.add(p);
      lines.push('', 'PUBLISHED RECORD NAMING ' + name + ' (search_articles; open the ones that matter with read_source):', hits);
    } catch (e) {
      lines.push('', 'PUBLISHED RECORD search unavailable this run (' + e.message.slice(0, 120) + ').');
    }
  }
  lines.push('=== END SUBJECT DOSSIER ===');
  return lines.join('\n');
}
function worldNowBlock() {
  const lines = ['', '', '=== THE WORLD NOW (read before you write any game, season or date) ==='];
  const outDir = path.join(GODWORLD_ROOT, 'output');
  const latest = fs.readdirSync(outDir)
    .map((f) => /^world_summary_c(\d+)\.md$/.exec(f)).filter(Boolean)
    .sort((a, b) => Number(b[1]) - Number(a[1]))[0];
  const cal = latest && (fs.readFileSync(path.join(outDir, latest[0]), 'utf-8').match(/^\*\*Calendar context:\*\*.*$/m) || [])[0];
  if (cal) {
    lines.push('Current Cycle C' + latest[1] + ': ' + cal.replace(/\*\*/g, ''));
    lines.push('A game, a series or a season scene set in this Cycle must agree with that sports-season line.');
  } else {
    console.error('[world-now] no calendar line in output/world_summary_c*.md');
    lines.push('(calendar unavailable this run: do not set any game in the current Cycle)');
  }
  const timelinePath = path.join(GODWORLD_ROOT, TEAM_TIMELINE);
  if (fs.existsSync(timelinePath)) {
    lines.push('', 'Oakland Athletics season results (' + TEAM_TIMELINE + '):', fs.readFileSync(timelinePath, 'utf-8').trim());
  } else {
    console.error('[world-now] missing ' + TEAM_TIMELINE);
  }
  lines.push('=== END THE WORLD NOW ===');
  return lines.join('\n');
}

// The canon notebook through the read-only, fail-closed wrapper (whole-notebook scope).
function notebookSearch(question) {
  const q = String(question || '').trim().slice(0, 1000);
  if (!q) return '(empty question)';
  const out = execFileSync('node', ['scripts/notebooklmCanonSearch.js', '--question', q, '--timeout', '180'],
    { cwd: GODWORLD_ROOT, encoding: 'utf-8', timeout: 240 * 1000, maxBuffer: 10 * 1024 * 1024 });
  const r = JSON.parse(out.slice(out.indexOf('{')));
  const cited = (r.sourceExcerpts || []).slice(0, 8)
    .map((e) => '[' + e.citationNumber + '] ' + e.sourceTitle + ': ' + String(e.citedText).replace(/\s+/g, ' ').slice(0, 300));
  return String(r.answer || '') + '\n\nCITED SOURCES:\n' + cited.join('\n');
}

// -----------------------------------------------------------------------------
// CORE LOGIC
// -----------------------------------------------------------------------------

async function runDryRun() {
  console.log("Lore Writer (Dry Run): Configuration loaded.");
  console.log("System Prompt Rules:", SYSTEM_PROMPT.split('\n').length, "lines");
  console.log("Tools Registered:", TOOLS.map(t => t.name).join(', '));
  console.log("Quarantine Dir:", QUARANTINE_DIR);
  // no model call: the route, class and whether a key resolves (never the key itself)
  console.log("Model: " + LORE_MODEL + " via OpenRouter, reasoning effort " + THINKING_LEVEL +
    ", class " + (orKey.classOf(LORE_CLASS) || 'untagged') + " (user " + orKey.tagFor(LORE_CLASS) + ")");
  console.log("OpenRouter key resolved: " + (orKey.keyFor(LORE_CLASS) ? 'yes' : 'NO -- a live run will fail'));
  console.log("\nDry run successful: loop configured; no model call made.");
  process.exit(0);
}

// One chat-completions request body: the conversation so far, the tools, reasoning high, and the class
// as the request's user (OpenRouter analytics group by it; infrastructure.21 Task 3).
function loreRequest(messages) {
  return {
    model: LORE_MODEL,
    messages,
    tools: openAITools(),
    reasoning: { effort: THINKING_LEVEL },
    // S426: unset before this, so a long-form 1200-1500 word piece plus the
    // NAMES INDEX/CITIZEN USAGE LOG blocks plus a write_file call could hit the
    // model's default output cap mid-generation -- the 2026-09-18 Hal Richmond
    // run cut off mid-sentence with no write_file call as a result.
    // pipeline.106: thinking tokens ride alongside the piece; 32768 leaves room for both.
    max_tokens: MAX_OUTPUT_TOKENS,
    usage: { include: true },
    user: orKey.tagFor(LORE_CLASS),
  };
}

// Transient-capacity retry. The tool loop runs many turns and every turn
// carries the whole grounded conversation, so a single 429/503 used to throw
// away an entire run's ledger reads. 503 is routine on the Flash models at
// peak; 408 is OpenRouter's own upstream timeout.
const RETRYABLE = [408, 429, 500, 502, 503, 504];
async function callOpenRouter(messages) {
  const apiKey = orKey.keyFor(LORE_CLASS);
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY environment variable not set (nor OPENROUTER_KEY_" + (orKey.classOf(LORE_CLASS) || LORE_CLASS) + ").");
  }
  const body = JSON.stringify(loreRequest(messages));
  let lastErr = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    if (attempt > 0) {
      const waitMs = Math.min(4000 * Math.pow(2, attempt - 1), 30000); // 4s..30s cap
      console.log("[retry] " + lastErr + " — waiting " + (waitMs / 1000) + "s (attempt " + (attempt + 1) + "/8)");
      await new Promise((r) => setTimeout(r, waitMs));
    }
    // S426: fetch() itself can throw (ECONNRESET, DNS blip, TLS reset -- Node
    // reports all of these as a bare "fetch failed") before a response ever
    // exists. That is the same "try again" case as a 503, never fatal.
    let response;
    try {
      response = await fetch(OPENROUTER_URL, {
        method: 'POST',
        signal: AbortSignal.timeout(LORE_CALL_TIMEOUT_MS), // a stalled call retries, never hangs the cron
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + apiKey,   // the class's key (lib/orKey), else the shared key
          'HTTP-Referer': 'https://godworld.local',
          'X-Title': 'GodWorld lore writer'
        },
        body
      });
    } catch (networkErr) {
      lastErr = "OpenRouter fetch error: " + networkErr.message;
      continue;
    }
    if (!response.ok) {
      const errorText = await response.text();
      lastErr = "OpenRouter API Error: " + response.status;
      if (!RETRYABLE.includes(response.status)) throw new Error(lastErr + " " + errorText);
      continue;
    }
    let j;
    try {
      j = await response.json();   // the timeout covers the body too: a stall mid-body retries
    } catch (parseErr) {
      lastErr = "OpenRouter read error: " + parseErr.message;
      continue;
    }
    // OpenRouter can answer 200 with an error body (an upstream provider failed, on the request or on the
    // choice): the same rule as a status error -- a busy code retries, anything else fails the run.
    const err = (j && j.error) || (j && j.choices && j.choices[0] && j.choices[0].error);
    if (err) {
      lastErr = "OpenRouter API Error: " + (err.code != null ? err.code : '?') + " " + String(err.message || '').slice(0, 300);
      if (!RETRYABLE.includes(Number(err.code))) throw new Error(lastErr);
      continue;
    }
    return j;
  }
  throw new Error(lastErr + " — still failing after 8 attempts");
}

// -----------------------------------------------------------------------------
// MAIN ENTRY
// -----------------------------------------------------------------------------

async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--dry-run')) {
    return runDryRun();
  }

  const prompt = args.join(' ');
  if (!prompt) {
    console.error("Error: Please provide a prompt or --dry-run");
    process.exit(1);
  }

  try {
    await runLore(prompt);
  } catch (e) {
    console.error(e.message);   // a failed model call or an empty response fails the run, as before
    process.exit(1);
  }
}

// The tool loop. Returns what it wrote: { iterations, wroteFile, written: [paths], autosavePath }.
// A failed model call or a response with no message throws (main exits 1, the cron marks the run failed).
async function runLore(prompt) {
  if (!fs.existsSync(QUARANTINE_DIR)) {
    fs.mkdirSync(QUARANTINE_DIR, { recursive: true });
  }

  const seenPaths = new Set(); // read_source opens only what search_articles (or the dossier) returned
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: prompt + worldNowBlock() + await subjectDossier(prompt, seenPaths) }
  ];
  let iterations = 0;
  let notebookCalls = 0;
  let wroteFile = false;
  let lastText = null;
  const written = [];
  let autosavePath = null;

  while (iterations < MAX_ITERATIONS) {
    iterations++;
    console.log("\n--- Iteration " + iterations + " ---");

    const response = await callOpenRouter(messages);

    const choice = response && response.choices && response.choices[0];
    const msg = choice && choice.message;
    if (!msg) {
      throw new Error("No message in response: " + JSON.stringify(response, null, 2));
    }

    // The assistant message goes back whole: its reasoning fields ride with it (Gemini's thought signatures on a
    // tool call need them on the next turn), as the shared tool loop does (cron-desk-writer.js openRouterToolLoop).
    messages.push(msg);

    const visible = visibleText(msg.content);
    if (visible) {
      console.log("\nModel says:\n" + visible + "\n");
      lastText = visible;
    }

    // S426: finishReason distinguishes "the model is done" from "the response
    // was cut off mid-generation" -- both used to print as the same
    // "No more tool calls" line, so a truncated turn (e.g. MAX_TOKENS) looked
    // identical to a clean finish. Logged every iteration so the next failure
    // is diagnosable from the log instead of inferred from where the text stops.
    // OpenRouter's finish_reason is normalized ('length' = the output cap); the provider's own rides beside it.
    const finishReason = choice.finish_reason;
    const nativeFinish = choice.native_finish_reason;
    console.log("[finishReason] " + finishReason + (nativeFinish && nativeFinish !== finishReason ? " (native " + nativeFinish + ")" : ""));
    const u = response.usage || {};
    console.log("[usage] in " + (u.prompt_tokens || 0) + " / out " + (u.completion_tokens || 0) +
      " (reasoning " + ((u.completion_tokens_details && u.completion_tokens_details.reasoning_tokens) || 0) + ")" +
      (typeof u.cost === 'number' ? " / $" + u.cost.toFixed(4) : ""));

    const toolCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];
    if (toolCalls.length === 0) {
      if (finishReason === 'length' || nativeFinish === 'MAX_TOKENS') {
        console.log("Response truncated by the output-length limit before a write_file call. Not a clean finish -- leaving the AUTOSAVE fallback below to catch it.");
      } else {
        console.log("No more tool calls. Exiting loop.");
      }
      break;
    }

    for (const tc of toolCalls) {
      const name = tc.function && tc.function.name;
      const rawArgs = (tc.function && tc.function.arguments) || '{}';
      let callArgs = null;
      try { callArgs = typeof rawArgs === 'string' ? JSON.parse(rawArgs) : rawArgs; } catch (_) { callArgs = null; }
      const call = { name, args: callArgs };
      console.log("[Tool Call] " + name + "(" + (callArgs ? JSON.stringify(callArgs) : String(rawArgs).slice(0, 300)) + ")");
      let resultData;

      try {
        // a call cut off mid-arguments (an output-cap stop inside a write_file) is answered, never executed
        if (!callArgs || typeof callArgs !== 'object') throw new Error('the arguments were not complete JSON -- call it again with the whole arguments');
        switch (call.name) {
          case 'query_ledger': {
            const { entity_type, query } = call.args;
            // execFileSync: entity_type/query are passed as discrete argv entries,
            // never interpolated into a shell string (was execSync + string concat).
            resultData = execFileSync(
              'node', ['scripts/queryLedger.js', String(entity_type), String(query)],
              { cwd: GODWORLD_ROOT, encoding: 'utf-8' }
            );
            break;
          }
          case 'read_canon': {
            const { topic } = call.args;
            const filepath = String(topic).toLowerCase().includes('rules')
              ? path.join(GODWORLD_ROOT, 'docs/canon/CANON_RULES.md')
              : path.join(GODWORLD_ROOT, 'docs/canon/INSTITUTIONS.md');
            if (fs.existsSync(filepath)) {
              resultData = fs.readFileSync(filepath, 'utf-8');
            } else {
              resultData = "Error: file not found for topic " + topic;
            }
            break;
          }
          case 'search_articles': {
            // pipeline.106: the crons' ranked disk search (lib/mags searchDisk) — editions, the
            // Richmond Archive, TrueSource cards, world summaries, staged canon, the ledger. The
            // old queryLedger `articles` reached editions/ only and dropped hits past its cap.
            resultData = require('../lib/mags').searchDisk(searchTerm(call.args.term), 12);
            for (const p of pathsInSearchResult(resultData)) seenPaths.add(p);
            break;
          }
          case 'canon_recall': {
            resultData = await canonRecall(call.args.query);
            break;
          }
          case 'read_source': {
            resultData = readSource(call.args.path, call.args.offset, seenPaths);
            break;
          }
          case 'notebook_search': {
            if (notebookCalls >= NOTEBOOK_CALLS_PER_RUN) {
              resultData = 'notebook_search limit reached (' + NOTEBOOK_CALLS_PER_RUN + ' per run); use search_articles or canon_recall.';
              break;
            }
            notebookCalls++;
            resultData = notebookSearch(call.args.question);
            break;
          }
          case 'create_project': {
            const { project_name } = call.args;
            const p = clampToQuarantine(project_name); // AC #3-equivalent: same clamp as write_file
            fs.mkdirSync(p, { recursive: true });
            resultData = "Created project folder: " + p;
            break;
          }
          case 'write_file': {
            const { filename, content } = call.args;
            const fullPath = writeQuarantineFile(filename, content);
            resultData = "Wrote file: " + fullPath;
            wroteFile = true;
            written.push(fullPath);
            break;
          }
          default:
            resultData = "Unknown function: " + call.name;
        }
      } catch (err) {
        resultData = "Error executing " + call.name + ": " + err.message;
        console.error(resultData);
      }

      // pipeline.106: the 2026-11-08 Richards rerun researched all 50 turns and wrote
      // nothing. In the last turns every tool result carries the budget left.
      const turnsLeft = MAX_ITERATIONS - iterations;
      if (!wroteFile && turnsLeft <= WRITE_WARNING_TURNS) {
        resultData = String(resultData) + '\n\n[TURN BUDGET: ' + turnsLeft + ' turn(s) left. Stop researching and call write_file with the complete piece now.]';
      }
      // one tool message per call, answered by its id (the result whole, as before)
      messages.push({ role: 'tool', tool_call_id: tc.id, content: String(resultData) });
    }
  }

  if (!wroteFile && lastText && lastText.trim().length >= FALLBACK_MIN_CHARS) {
    const fallbackName = 'AUTOSAVE-' + Date.now() + '-' + slugify(prompt) + '.md';
    const fullPath = clampToQuarantine(fallbackName);
    const banner = '<!-- AUTOSAVE: the model never called write_file this run -- this is its ' +
      'final text turn, persisted verbatim by the harness fallback so the generation is not ' +
      'silently discarded. Unverified provenance: review before /lore-ingest treats this like ' +
      'a normally-filed candidate. -->\n\n';
    fs.writeFileSync(fullPath, banner + lastText, 'utf-8');
    autosavePath = fullPath;
    console.log('\nFALLBACK SAVE: model produced text but never called write_file. Persisted to ' + fullPath);
  } else if (!wroteFile) {
    console.log('\nNo file written and no substantial final text to rescue.');
  }
  return { iterations, wroteFile, written, autosavePath };
}

if (require.main === module) {
  main().catch(err => {
    console.error("Fatal Error:", err);
    process.exit(1);
  });
}

module.exports = { slugify, FALLBACK_MIN_CHARS, clampToQuarantine, writeQuarantineFile, canonRecall, notebookSearch, readSource, pathsInSearchResult, searchTerm, isReadableCanonPath, visibleText, worldNowBlock, subjectDossier, citizenPageBlock, SYSTEM_PROMPT, QUARANTINE_DIR, DEFAULT_QUARANTINE_DIR, LORE_MODEL, GEMINI_MODEL: LORE_MODEL, THINKING_LEVEL, LORE_CLASS, OPENROUTER_URL, TOOLS, openAITools, loreRequest, callOpenRouter, runLore };
