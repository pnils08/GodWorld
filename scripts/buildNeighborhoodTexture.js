#!/usr/bin/env node
/**
 * scripts/buildNeighborhoodTexture.js — T2 (research.19, citizen-perception immersion).
 *
 * Builds output/neighborhood_texture_c{XX}.md — one block per neighborhood (~21),
 * 2-4 sentences of LIVED PARTICULARS a resident would *notice* this cycle. The
 * shared, generative, FROZEN per-cycle artifact the wake reads (citizen-wake.js
 * loadNeighborhoodTexture) so a citizen perceives their corner of the city as a
 * person does — "another storefront dark on the strip", never "retail -4%".
 *
 * WHY a build and not a wiring (plan §T2 Design): piping neighborhoodSlice.describe()
 * into the wake just feeds aggregates in costume — every Fruitvale citizen reads the
 * identical metric sentence. The metric->lived-particular rewrite is the whole point,
 * and only a generative step earns it. Differentiation between two same-hood residents
 * lives at the citizen-voice layer (dials->disposition), NOT here — they perceive the
 * SAME neighborhood facts and diverge when they react.
 *
 * Determinism: non-deterministic run-to-run (LLM), but runs ONCE per cycle -> its
 * output is the canonical frozen artifact, same class as world_summary_c{XX}.md. Every
 * wake in the cycle reads the identical block. Perception stays input-side; only the
 * classified reflection tag reaches the engine (Phase-1 gate untouched). NO clasp.
 *
 * Pipeline position: AFTER scripts/buildWorldSummary.js (same structured sources),
 * BEFORE the wake reads. Reads the STRUCTURED sources buildWorldSummary reads
 * (Riley_Digest parsed-JSON + Neighborhood_Map via lib/neighborhoodSlice), NOT the
 * world_summary markdown (a generated artifact whose format drifts — re-parsing it is
 * fragile; the structured field carries an exact .neighborhood so partition is
 * collision-safe).
 *
 * Guardrails (plan §Guardrails): lived particulars never aggregates (no-metrics-in-output
 * + source-grounding); scale honesty (hood-scoped, a citizen's corner not omniscience);
 * C92 containment (deterministic blocklist sweep, wake-input-only, never published);
 * source-grounding bounds fabrication (a block may only render particulars that trace to
 * a source line for that hood; no sources + flat metrics -> "a quiet week" line, NEVER
 * invent drama).
 *
 * Usage:
 *   node scripts/buildNeighborhoodTexture.js <cycle> [--output <path>] [--dry-run]
 */

'use strict';

require('/root/GodWorld/lib/env');
const fs = require('fs');
const path = require('path');
const sheets = require('/root/GodWorld/lib/sheets');
const { createSlicer } = require('/root/GodWorld/lib/neighborhoodSlice');
const { parseJsonField } = require('/root/GodWorld/scripts/buildWorldSummary');
const { loadFaithBlocklist } = require('/root/GodWorld/lib/canonBlocklist');

const REPO_ROOT = path.resolve(__dirname, '..');
const SCRIPT_VERSION = '1.2.0';
const QUIET_LINE = 'A quiet week — nothing much out of the ordinary around the neighborhood.';

// ── Story_Seed_Deck → lived-particular sources (S456, Mike-direct "Go") ─────────
// Before 1.1.0 a hood had signal only from WorldEvents tagged to it, evening venues
// in it, and CityEvents naming it. At C107 that left 14 of 22 hoods on the quiet
// line and 360 of 943 citizens waking into "nothing much out of the ordinary" —
// while the engine's own Story_Seed_Deck for the same cycle said Temescal had the
// health center under construction and a sustained boom, West Oakland had the
// fund paying out and a household moving in. The seed deck IS the engine's
// per-hood account of what moved; it belongs in the table.
//
// What is fed: each seed's `Why` (the human clause), per its `Neighborhood`.
// What is NOT fed: `What` (metric deltas), JSON blobs, approval-reason strings,
// citywide / district rows (no hood), and citizen NAMES — names never enter the
// shared block (the wake carries neighbours and bonds per citizen; a block every
// resident reads must be about the place). Engine phrasing is translated before
// the model sees it (phase words, "Tier 3 -> 2", "momentum 9/10") so the
// generator is never handed system taxonomy to leak (C100 Rockridge lesson).
// Story_Hook_Deck is deliberately not read: hook text is desk guidance
// ("Explainer piece warranted", "Investigation warranted"), not what a resident
// sees, and its specific rows duplicate seeds.
const PHASE_WORDS = {
  'construction-active': 'under construction',
  'construction-planning': 'about to start construction',
  'disbursement-active': 'paying out to neighbors who applied',
  'implementation-active': 'rolling out on the street',
  'design-phase': 'in design',
  'design-development-active': 'in design',
  'visioning': 'being talked about at community meetings',
  'visioning-complete': 'past the community-meeting stage',
  'pilot-active': 'running as a pilot',
  'pilot_evaluation': 'being evaluated after its pilot',
  'operational': 'up and running',
  'legislation-filed': 'filed with the council',
  'vote-scheduled': 'headed for a council vote',
  'vote-ready': 'headed for a council vote',
};

function seedCitizenNames(seed) {
  // "POP-00301 Lila Leap; POP-01034 Howard Perez" → ["Lila Leap", "Howard Perez"]
  return String(seed.Citizens || '').split(';').map((s) => s.replace(/POP-\d+/g, '').trim()).filter((s) => s.length > 3);
}

// One seed → zero or more plain source lines for its hood. Pure; exported for tests.
function seedSourceLines(seed) {
  const hood = String(seed.Neighborhood || '').trim();
  if (!hood || /^(citywide|d\d)$/i.test(hood)) return [];
  const why = String(seed.Why || '').trim();
  if (!why || why.startsWith('{')) return [];
  if (/sitting \(0, capped\)|advanced \(\+\d|level target|Edition coverage lifted|Initiative work landed in \d/i.test(why)) return [];
  const names = seedCitizenNames(seed);
  const out = [];
  for (let part of why.split(/\s*\|\s*/)) {
    part = part.trim();
    if (!part) continue;
    // Ripple bookkeeping ("carryover: cycle 2 of 4") is the engine's, not the street's.
    if (/^carryover:/i.test(part)) continue;
    // "<City event> (<Hood>)" — the hood tag is routing, not text.
    part = part.replace(/\s*\((?:[A-Z][A-Za-z' ]+)\)\s*$/, '');
    // "<Name> — the city is watching: <observation>" → the observation.
    part = part.replace(/^.+? — the city is watching:\s*/i, '');
    // "<Name> — the city keeps saying the name: Tier 3 -> 2" → a place-level line.
    if (/the city keeps saying the name/i.test(part)) { out.push('someone from the neighborhood keeps coming up in conversation around the city'); continue; }
    // Relocation: the destination hood's line, no name.
    let m = part.match(/^(.+?) moved from (.+?) to (.+?)(?: — (.*))?$/);
    if (m) {
      const who = /household/i.test(m[1]) ? 'a household' : 'someone new';
      // engine.381 (builder 2026-12-11): no pushed-out tail — an old "priced out" move line reads as the move only.
      out.push(`${who} moved onto the block from ${m[2]}`);
      continue;
    }
    // Initiative phase line: "<Name> is <phase> — ongoing <domain> effects in <hoods>".
    m = part.match(/^(.+?) is ([a-z_-]+) — ongoing .* effects in .+$/i);
    if (m) { out.push(`${m[1]} is ${PHASE_WORDS[m[2].toLowerCase()] || 'in progress'}`); continue; }
    // Trajectory lines: drop the score, keep the picture.
    part = part.replace(/\s*—\s*momentum \d+\/10,?\s*/i, ' — ').replace(/\s+—\s*$/, '');
    // "1 citizen(s) joined the congregation at X" → a neighbor.
    part = part.replace(/^\d+ citizen\(s\) joined/i, 'a neighbor joined');
    // Names out, always.
    for (const n of names) part = part.split(n).join('a neighbor');
    // Anything still carrying a metric delta or system word is not a lived particular.
    if (/[+-]\d|\d+\.\d|\b(sentiment|retail vitality|crime index|momentum|tier \d)\b/i.test(part)) continue;
    part = part.replace(/\s+/g, ' ').trim();
    if (part) out.push(part);
  }
  return out;
}

function seedsByHood(seeds, cycle) {
  const by = {};
  for (const s of seeds) {
    if (String(s.Cycle) !== String(cycle)) continue;
    for (const line of seedSourceLines(s)) {
      const hood = String(s.Neighborhood).trim();
      (by[hood] = by[hood] || []);
      if (!by[hood].includes(line)) by[hood].push(line);
    }
  }
  return by;
}

// ── source assembly (structured, per-hood, collision-safe) ────────────────────

// Split Riley_Digest.CityEvents (a comma-joined string of event names with embedded
// hood names, e.g. "Temescal Late Night Gallery Walk, KONO Arts District Celebration")
// and assign each to a hood by LONGEST-hood-name-first substring (so "West Oakland"
// wins over a bare "Oakland", "Lake Merritt" over "Merritt"). Assign-once.
function assignCityEvents(cityEventsStr, hoodsLongestFirst) {
  const out = {};
  const items = String(cityEventsStr || '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const item of items) {
    const hood = hoodsLongestFirst.find((h) => item.toLowerCase().includes(h.toLowerCase()));
    if (hood) (out[hood] = out[hood] || []).push(item);
  }
  return out;
}

// Coarse income band — keeps the model truthful (no inventing hardship in a comfortable
// hood / vice-versa, the C95 West Oakland failure) WITHOUT leaking a dollar figure.
function incomeBand(medianIncome) {
  if (medianIncome == null) return null;
  if (medianIncome >= 90000) return 'comfortable';
  if (medianIncome >= 60000) return 'mixed-income';
  return 'working-class';
}

// Assemble the per-hood source bundle from the structured Riley_Digest + slicer state.
// Returns { hood, sources: [strings], grounding: [strings], hasSignal: bool }.
function assembleHoodSources(hood, slicer, worldEvents, venues, cityEventsByHood, seedLinesByHood) {
  const sources = [];

  // The engine's own week record for this hood (Story_Seed_Deck, v1.1.0) — first,
  // because it is the part the other three sources were missing.
  for (const line of ((seedLinesByHood || {})[hood] || [])) sources.push(`NOTED: ${line}`);

  // World events tagged to THIS hood (exact .neighborhood match) — incl. FAITH holy-days.
  // Feed ONLY the real human description — NEVER the engine domain/subdomain words
  // ("CULTURE", "crisis-spike"): those are system taxonomy, and handing them to the model
  // leaks them into perception (the C100 Rockridge "crisis in bold letters" leak, advisor
  // S272). Suppress contentless events: a bare impactScore spike whose description falls
  // through to "<DOMAIN> event" boilerplate has no human content to translate — dropping it
  // is the source-grounding rule (never invent drama from an empty signal).
  for (const ev of worldEvents) {
    if (String(ev.neighborhood || '').trim() !== hood) continue;
    const domain = ev.domain || 'event';
    const desc = String(ev.description || '').trim();
    if (!desc || desc.toLowerCase() === `${domain} event`.toLowerCase()) continue;
    sources.push(`EVENT: ${desc}`);
  }
  // Venues (restaurants / fast food / nightlife) in this hood.
  for (const v of venues) {
    if (String(v.neighborhood || '').trim() !== hood) continue;
    sources.push(`VENUE (${v.kind}): ${v.name}`);
  }
  // City events assigned to this hood.
  for (const ce of (cityEventsByHood[hood] || [])) sources.push(`CITY EVENT: ${ce}`);

  // Grounding (truthfulness bounds — NEVER printed as numbers, guides the model only).
  const grounding = [];
  const s = slicer.slice(hood);
  if (s && s.state) {
    if (s.state.housingPressure && s.state.housingPressure !== 'none') {
      grounding.push(`housing pressure: ${s.state.housingPressure}`);
    }
    const band = incomeBand(s.state.medianIncome);
    if (band) grounding.push(`economic texture: ${band}`);
    if (s.state.trajectory && s.state.trajectory !== 'none' && s.state.trajectory !== 'steady') {
      grounding.push(`neighborhood trajectory: ${s.state.trajectory}`);
    }
  }
  return { hood, sources, grounding, hasSignal: sources.length > 0 };
}

// ── generation ────────────────────────────────────────────────────────────────

function buildPrompt(bundles, canon, redo) {
  const ident = (canon && canon.identity) || {};
  const marks = (canon && canon.landmarks) || {};
  const system = [
    'You write short, grounded notes on what an ordinary resident of an Oakland neighborhood would NOTICE walking around this week — the lived texture of their corner of the city.',
    '',
    'HARD RULES:',
    '- 2 to 4 sentences per neighborhood. Plain, observational, present-tense. The voice of someone who lives there, not a reporter or a booster.',
    '- Use ONLY that neighborhood\'s own SOURCE lines. NEVER pull a fact from another neighborhood\'s block.',
    '- NEVER state numbers, metrics, percentages, scores, or system words (sentiment, retail, crime index, displacement pressure). Translate every fact into what a person SEES or HEARS.',
    '- NEVER invent drama, hardship, or events. If the sources are thin, write something small and ordinary. The GROUNDING notes only keep you truthful (don\'t describe hardship in a comfortable area, or wealth in a working-class one) — never print them.',
    '- NEVER name real-world people, sports figures, or real churches/clergy. Use only what the source lines name.',
    '- NOTED lines are the city\'s own record of what moved in that neighborhood this week (a build underway, a program paying out, someone new on the block, the strip busier or quieter). They are things that happened; render what a person would see or hear of them, never the wording.',
    // G-EC38 (C115): the model took a program seed ("job training workshop begins
    // new session") and seated it at a canon temple, and read "in design" as
    // "under construction". Both are inventions that read as fact in a wake.
    '- A SOURCE line stands alone. NEVER combine two lines, and NEVER place a program, event or project at a named place unless that same line names the place. A program with no place in its line happens somewhere unnamed ("a workshop", "the program").',
    '- State a project\'s stage exactly as the line gives it: "in design" is not construction, "being talked about" is not a plan, "headed for a vote" is not passed. Never add an opening, a groundbreaking, a result, a vote or a completion the line does not say.',
    // G-PF23: identity is REGISTER, not content. It tells you what kind of place
    // this is so the observation lands in the right key — a quiet week in
    // Chinatown does not read like a quiet week in Baylight. It is never itself
    // a thing that happened.
    '- IDENTITY is what the neighborhood IS, permanently. Never print it, never restate it, never treat it as news. Use it only to keep your register true: the same small event reads differently in a district that inherited its money than in one that just got built.',
    '- CANON NAMES are the real, permitted names of places in that neighborhood. Use one ONLY where a SOURCE line itself names that place or says the thing happened at that kind of place. Never introduce one as a new subject or as the setting of a program or event — a name is not an event, and a week where nothing happened at it is still a week where nothing happened at it.',
    '',
    'OUTPUT FORMAT: for each neighborhood, exactly one line "### <NeighborhoodName>" then the 2-4 sentences on the next line(s), then a blank line. Use the neighborhood names EXACTLY as given.',
  ].join('\n');

  const user = bundles.map((b) => {
    const src = b.sources.length ? b.sources.map((s) => '  - ' + s).join('\n') : '  - (no notable events this week)';
    const grd = b.grounding.length ? `\n  GROUNDING (do not print): ${b.grounding.join('; ')}` : '';
    const idn = ident[b.hood] ? `\n  IDENTITY (do not print): ${ident[b.hood]}` : '';
    const lmk = (marks[b.hood] || []).length ? `\n  CANON NAMES: ${marks[b.hood].join('; ')}` : '';
    const fix = redo && redo[b.hood] ? `\n  YOUR LAST DRAFT FAILED (rewrite without these): ${redo[b.hood].join('; ')}` : '';
    return `### ${b.hood}\nSOURCES:\n${src}${idn}${lmk}${grd}${fix}`;
  }).join('\n\n');

  return { system, user };
}

// Provider chain (S432): deepseek returned "Provider returned error" twice on
// the C106 run (upstream 429 the same evening the civic chain fell back), and
// a missing texture leaves world_state.json with 0 hoods for the whole cycle.
// Same distinct-family fallback order the civic cron uses.
const TEXTURE_MODELS = ['deepseek/deepseek-chat', 'moonshotai/kimi-k2', 'qwen/qwen3-235b-a22b'];

async function generateTexture(system, user) {
  let lastErr = null;
  for (const model of TEXTURE_MODELS) {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + require('../lib/orKey').keyFor('W9'),
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://godworld.local',
      },
      body: JSON.stringify({ user: require('../lib/orKey').tagFor('W9'),
        model,
        max_tokens: 2200,
        temperature: 0.7,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      }),
    });
    const j = await r.json();
    if (j.error) {
      lastErr = model + ': ' + (j.error.message || JSON.stringify(j.error));
      console.error('texture-gen: ' + lastErr + ' — trying next model');
      continue;
    }
    const text = String(j.choices?.[0]?.message?.content || '').trim();
    if (text) { if (model !== TEXTURE_MODELS[0]) console.error('texture-gen: answered by fallback ' + model); return text; }
    lastErr = model + ': empty completion';
  }
  throw new Error('texture-gen: ' + lastErr + ' (all ' + TEXTURE_MODELS.length + ' models tried)');
}

// Parse the "### Hood\ntext" blocks back into a map keyed by exact hood name.
function parseBlocks(raw, hoods) {
  const map = {};
  const parts = raw.split(/^###\s+/m).map((p) => p.trim()).filter(Boolean);
  const hoodLower = new Map(hoods.map((h) => [h.toLowerCase(), h]));
  for (const part of parts) {
    const nl = part.indexOf('\n');
    if (nl < 0) continue;
    const name = part.slice(0, nl).trim();
    const body = part.slice(nl + 1).trim().replace(/\n{2,}/g, ' ').replace(/\s+/g, ' ').trim();
    const canon = hoodLower.get(name.toLowerCase());
    if (canon && body) map[canon] = body;
  }
  return map;
}

// ── canon identity (G-PF23, S407) ─────────────────────────────────────────────
// Mike-direct 2026-08-31: "we have canon identity in institutions.md on the
// neighborhoods." This generator read four blocklists and no roster — it knew
// what it must not say and not what the places ARE. Its output is injected into
// every citizen wake as "Around your neighborhood:", so a hood's texture could
// float free of the institutions that constitute it: generic venues where the
// world has specific ones ($VENUE, "the bookstore", "the health center site").
//
// Two things get fed, and the split is the safety property:
//
//   IDENTITY   — the hood's own canon paragraph from §Neighborhoods (22 of them:
//                4 Tier-1 + 18 in the district-anchor backlog). Register, not
//                content: it keeps an observation in the right key for the place.
//   CANON NAMES— landmarks from `### Tier 1 — Use real names` sections ONLY, and
//                only those whose entry names this hood. Tier 1 is BY DEFINITION
//                the safe-to-say set, so parsing Tier 1 exclusively means this
//                feed structurally cannot hand the generator a Tier-2 name that
//                needs a substitute. Tier 2 tables are never read here — that is
//                the blocklist's job and it already does it.
//
// The deterministic sweep still runs on the OUTPUT, so this is belt-and-braces.
const INSTITUTIONS_PATH = 'docs/canon/INSTITUTIONS.md';

// Trim the canon paragraph to the part that describes the PLACE. Everything from
// the council-anchor clause on is provenance bookkeeping — canonization sessions,
// closed gap rows, legacy map ratifications — which is noise in a texture prompt
// and burns tokens on all 22 hoods.
function condenseIdentity(text) {
  let t = String(text).split(/\*\*Council district anchor/)[0];
  t = t.replace(/\*\*/g, '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
  t = t.replace(/\(see [^)]*\)/gi, '').replace(/\s+/g, ' ').trim();
  // Scrub FIGURES before this ever reaches the prompt. The generator is forbidden
  // to print numbers and metricWarnings watches for leaks — handing it "$2.1B"
  // and "35,000-seat" (Baylight's canon paragraph) is inviting the exact failure
  // the rule exists to stop. Street numbers survive: "20th Street" is a place,
  // not a metric.
  t = t.replace(/\$[\d.,]+\s*[BMK]?/gi, '')
       .replace(/\bINIT-\d+\b/g, '')
       .replace(/\b[\d,]{2,}-(?:seat|acre|unit|foot|square)\w*/gi, '')
       .replace(/\b\d[\d,.]*\s+(?:residential\s+)?units?\b/gi, '')
       .replace(/\(\s*[,;]?\s*\)/g, '')
       // Cross-doc pointers are provenance, not place: "— see PRODUCT_VISION".
       .replace(/[—-]\s*see\s+[A-Z_][A-Za-z_/.]*/g, '')
       .replace(/\s+([,.;])/g, '$1')
       .replace(/([,;])[\s,;]*\1*/g, '$1 ')   // scrubbing leaves ",," and ", ;"
       .replace(/\(\s*([,;.]\s*)*\)/g, '')
       .replace(/\(\s*,\s*/g, '(')          // "(INIT-005, Foo)" -> "(Foo)"
       .replace(/\s+\)/g, ')')
       .replace(/\s+/g, ' ')
       .trim();
  const sentences = t.split(/(?<=\.)\s+/).slice(0, 2).join(' ');
  return sentences.replace(/\s+/g, ' ').trim();
}

function loadCanonIdentity() {
  let md;
  try { md = fs.readFileSync(path.join(REPO_ROOT, INSTITUTIONS_PATH), 'utf8'); }
  catch (e) { return { identity: {}, landmarks: {}, note: 'INSTITUTIONS.md unreadable: ' + e.message }; }
  const lines = md.split('\n');

  const identity = {};
  const landmarks = {};
  let inNeighborhoods = false;
  let tier1 = false;

  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      inNeighborhoods = /^##\s+Neighborhoods\s*$/.test(line);
      tier1 = false;
    }
    if (/^###\s+/.test(line)) {
      // Tier 1 headings vary ("Use real names", "Canon institutions
      // (GodWorld-native)", "Use real names (with canonical district anchor)").
      // Anything not explicitly Tier 1 turns the flag OFF — fail closed.
      tier1 = /^###\s+Tier 1\b/.test(line);
    }
    const m = line.match(/^-\s+\*\*(.+?)\*\*\s*[—-]\s*(.+)$/);
    if (!m) continue;
    const name = m[1].trim(), body = m[2].trim();

    if (inNeighborhoods) {
      // Hood paragraphs live under Tier 1 AND under the district-anchor backlog
      // (which sits below a `#### D<n>` heading, not a Tier heading) — take both.
      // "KONO (Koreatown-Northgate)" keys as "KONO": the sheet's form.
      identity[name.replace(/\s*\(.*\)\s*$/, '').trim()] = condenseIdentity(body);
      continue;
    }
    if (tier1) landmarks[name] = body;
  }

  // Landmarks route to a hood by the hood naming ITSELF in the entry text.
  const byHood = {};
  for (const [name, body] of Object.entries(landmarks)) {
    for (const hood of Object.keys(identity)) {
      if (body.includes(hood)) (byHood[hood] = byHood[hood] || []).push(name);
    }
  }
  return { identity, landmarks: byHood, note: null };
}

// ── canon sweep (deterministic, fail-loud — wake-input-only) ──────────────────

function buildRealNameSweep() {
  // Faith real-world names (LHS of the substitution table) — reuse the runtime parser.
  const { orgs, leaders } = loadFaithBlocklist();
  const names = new Set([...orgs, ...leaders]);
  // Sports/coach real names — simple bullet lines under the player/coach headers.
  const md = fs.readFileSync(path.join(REPO_ROOT, 'docs/media/REAL_NAMES_BLOCKLIST.md'), 'utf8');
  let inPlayers = false;
  for (const line of md.split('\n')) {
    if (/^###\s+(NBA|MLB|NFL) Players|^###\s+Coaches/i.test(line)) { inPlayers = true; continue; }
    if (/^###\s+/.test(line)) { inPlayers = false; }
    if (/^##\s+Faith/i.test(line)) break; // faith handled by canonBlocklist
    if (inPlayers) {
      const m = line.match(/^-\s+([A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+)+)/);
      if (m) names.add(m[1].trim());
    }
  }
  return [...names].filter((n) => n && n.length > 3);
}

function sweepBlocks(blocksMap, blocklist) {
  const hits = [];
  for (const [hood, text] of Object.entries(blocksMap)) {
    const lower = text.toLowerCase();
    for (const bad of blocklist) {
      if (lower.includes(bad.toLowerCase())) hits.push(`${hood}: "${bad}"`);
    }
  }
  return hits;
}

// Defense-in-depth: catch a leaked bare metric the prompt was told to avoid (e.g. a
// decimal next to a metric word, or a raw "+0.95"). Warn (not fail) — perception
// input, not an edition; surfaced so a drift gets fixed, not silently shipped.
function metricWarnings(blocksMap) {
  const warns = [];
  const RE = /([+-]?\d+\.\d+)|\b(sentiment|retail|crime index|displacement pressure|impactscore|eventattractiveness)\b/i;
  for (const [hood, text] of Object.entries(blocksMap)) {
    if (RE.test(text)) warns.push(`${hood}: possible metric/system-word leak`);
  }
  return warns;
}

// ── semantic grounding gate (G-EC38, C115) ────────────────────────────────────
// The prompt asks the model not to invent; this is the part that checks. A block
// fails when it (a) names a canon place its hood's source lines never name, or
// (b) states a stage or result (construction, opening, a vote, a game detail)
// that none of the hood's source lines state. Identity and grounding text do not
// count as sources — they are register, never news.
const STATE_CLAIMS = [
  ['construction', /\bconstruction\b|\bbroke ground\b|\bgroundbreaking\b|\bscaffold|\bcranes?\b|\bbulldoz|\bjackhammer/i],
  ['an opening', /\bribbon[- ]cutting\b|\bgrand opening\b|\bnewly opened\b|\bjust opened\b|\bopened (?:its|this|last)\b/i],
  ['a vote or approval', /\bvoted\b|\bapproved\b|\bratified\b/i],
  ['a game detail', /\binnings?\b|\btouchdowns?\b|\bhome runs?\b|\bbuzzer\b|\bhalftime\b|\bfinal score\b/i],
];

function sourceText(bundle) {
  return bundle.sources.join(' \n ').toLowerCase();
}

// Pure; exported for tests. Returns a list of human-readable violations ([] = grounded).
function groundingViolations(text, bundle, allCanonNames) {
  const out = [];
  const low = String(text || '').toLowerCase();
  const src = sourceText(bundle);
  for (const name of allCanonNames || []) {
    const n = String(name).toLowerCase();
    if (n.length > 3 && low.includes(n) && !src.includes(n)) out.push(`names "${name}", which no source line names`);
  }
  for (const [label, re] of STATE_CLAIMS) {
    if (re.test(low) && !re.test(src)) out.push(`states ${label} that no source line states`);
  }
  return out;
}

// Deterministic block built from the plain source lines themselves — used only
// when a rewrite still fails the gate. Says no more than the sources say.
function fallbackBlock(bundle) {
  const plain = [];
  const venues = [];
  for (const line of bundle.sources) {
    let m = line.match(/^(?:NOTED|EVENT|CITY EVENT): (.+)$/);
    if (m) { plain.push(m[1].trim()); continue; }
    m = line.match(/^VENUE \((.+?)\): (.+)$/);
    if (m) venues.push(`${m[2].trim()} (${m[1]})`);
  }
  const sentences = plain.map((t) => t.charAt(0).toUpperCase() + t.slice(1)).map((t) => (/[.!?]$/.test(t) ? t : t + '.'));
  if (!sentences.length && venues.length) sentences.push(`${venues.slice(0, 3).join(', ')} ${venues.length > 1 ? 'are' : 'is'} among the places on the block.`);
  return sentences.length ? sentences.join(' ') : QUIET_LINE;
}

// ── orchestration ─────────────────────────────────────────────────────────────

async function buildNeighborhoodTexture(cycle) {
  if (!Number.isInteger(cycle) || cycle < 1) {
    throw new Error(`buildNeighborhoodTexture: cycle must be a positive integer, got ${cycle}`);
  }

  const [rileyAll, neighborhoodsAll, ledgerObjs, seedRows] = await Promise.all([
    sheets.getSheetAsObjects('Riley_Digest'),
    sheets.getSheetAsObjects('Neighborhood_Map'),
    sheets.getSheetAsObjects('Simulation_Ledger'),
    // Read the tab, not output/beats/ — the beats dump runs AFTER this step in
    // /run-cycle (5.56 vs 5.5), and a stale dump would feed last cycle's week.
    sheets.getSheetAsObjects('Story_Seed_Deck').catch((e) => { console.warn('[texture] Story_Seed_Deck unreadable — seeds omitted: ' + e.message); return []; }),
  ]);

  const rileyCurr = rileyAll.find((r) => String(r.Cycle) === String(cycle));
  if (!rileyCurr) throw new Error(`buildNeighborhoodTexture: no Riley_Digest row for cycle ${cycle}`);

  const mapCurr = neighborhoodsAll.filter((r) => String(r.Cycle) === String(cycle));
  const mapPrev = neighborhoodsAll.filter((r) => String(r.Cycle) === String(cycle - 1));
  if (!mapCurr.length) throw new Error(`buildNeighborhoodTexture: no Neighborhood_Map rows for cycle ${cycle}`);

  const slicer = createSlicer({ ledger: ledgerObjs, neighborhoodMap: mapCurr, priorNeighborhoodMap: mapPrev });
  const hoods = mapCurr.map((r) => r.Neighborhood).filter(Boolean);
  const hoodsLongestFirst = hoods.slice().sort((a, b) => b.length - a.length);

  // Structured Riley sources.
  const worldEvents = parseJsonField(rileyCurr.WorldEvents, []);
  const nightlife = parseJsonField(rileyCurr.NightLife, {});
  const food = parseJsonField(rileyCurr.EveningFood, {});
  const venues = [
    ...(food.restaurantDetails || []).map((v) => ({ ...v, kind: 'restaurant' })),
    ...(food.fastDetails || []).map((v) => ({ ...v, kind: 'fast food' })),
    ...(nightlife.spotDetails || []).map((v) => ({ ...v, kind: 'nightlife' })),
  ];
  const cityEventsByHood = assignCityEvents(rileyCurr.CityEvents, hoodsLongestFirst);
  const seedLinesByHood = seedsByHood(seedRows, cycle);
  const seedLineCount = Object.values(seedLinesByHood).reduce((n, a) => n + a.length, 0);
  console.error(`[texture] Story_Seed_Deck: ${seedRows.filter((s) => String(s.Cycle) === String(cycle)).length} seeds at C${cycle} → ${seedLineCount} source lines across ${Object.keys(seedLinesByHood).length} hoods`);

  const bundles = hoods.map((h) => assembleHoodSources(h, slicer, worldEvents, venues, cityEventsByHood, seedLinesByHood));
  if (process.env.TEXTURE_DEBUG) for (const b of bundles) console.error(`[texture] ${b.hood}: ${b.sources.length ? b.sources.join(' || ') : '(quiet)'}`);

  // Hoods with NO source signal short-circuit to the quiet-week line — deterministic,
  // free, and structurally cannot invent drama (the grounding rule made code).
  const withSignal = bundles.filter((b) => b.hasSignal);
  const blocksMap = {};
  for (const b of bundles) if (!b.hasSignal) blocksMap[b.hood] = QUIET_LINE;

  // G-PF23: what the hoods ARE, alongside what must not be said about them.
  const canon = loadCanonIdentity();
  if (canon.note) console.warn('[texture] canon identity unavailable — ' + canon.note);

  if (withSignal.length) {
    const { system, user } = buildPrompt(withSignal, canon);
    const raw = await generateTexture(system, user);
    const gen = parseBlocks(raw, hoods);
    for (const b of withSignal) {
      blocksMap[b.hood] = gen[b.hood] || QUIET_LINE; // unmatched hood -> safe quiet line
    }

    // G-EC38: check every generated block against its own hood's sources; one
    // targeted rewrite for the failures, then the deterministic fallback.
    const allCanon = [...new Set(Object.values(canon.landmarks || {}).flat())];
    const failed = () => withSignal.map((b) => ({ b, v: gen[b.hood] ? groundingViolations(blocksMap[b.hood], b, allCanon) : [] })).filter((x) => x.v.length);
    let bad = failed();
    if (bad.length) {
      console.error('[texture] grounding gate: ' + bad.map((x) => `${x.b.hood} (${x.v.join(' / ')})`).join('; ') + ' — rewriting');
      const redo = Object.fromEntries(bad.map((x) => [x.b.hood, x.v]));
      const again = parseBlocks(await generateTexture(...Object.values(buildPrompt(bad.map((x) => x.b), canon, redo))), hoods);
      for (const x of bad) if (again[x.b.hood]) blocksMap[x.b.hood] = again[x.b.hood];
      bad = bad.filter((x) => !again[x.b.hood] || groundingViolations(blocksMap[x.b.hood], x.b, allCanon).length);
      for (const x of bad) {
        console.error(`[texture] grounding gate: ${x.b.hood} still ungrounded after rewrite — source-line fallback`);
        blocksMap[x.b.hood] = fallbackBlock(x.b);
      }
    }
  }

  // Canon sweep — fail loud, never write a contaminated artifact.
  const blocklist = buildRealNameSweep();
  const hits = sweepBlocks(blocksMap, blocklist);
  if (hits.length) {
    throw new Error('CANON SWEEP FAILED — real-world name(s) in texture, refusing to write:\n  ' + hits.join('\n  '));
  }
  const warns = metricWarnings(blocksMap);

  // Emit — hoods in the Neighborhood_Map order (stable).
  const out = [
    `# Neighborhood Texture — Cycle ${cycle}`,
    '',
    '_Lived-particulars digest (research.19 T2). What a resident would notice this week. Wake-input only — perception, never published. No metrics, no real names. Quiet-week line = no engine signal for that hood (not invented absence)._',
    '',
  ];
  for (const h of hoods) {
    out.push(`### ${h}`, '', blocksMap[h] || QUIET_LINE, '');
  }
  out.push('---', '', `_Generated by \`scripts/buildNeighborhoodTexture.js\` v${SCRIPT_VERSION} from Riley_Digest + Neighborhood_Map + Story_Seed_Deck (cycle ${cycle}). One batched generation, frozen for the cycle. ${withSignal.length}/${hoods.length} hoods with engine signal; ${hoods.length - withSignal.length} quiet._`);

  return { body: out.join('\n') + '\n', warns, signalCount: withSignal.length, hoodCount: hoods.length };
}

// ── CLI ───────────────────────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);
  const cycle = parseInt(args.find((a) => /^\d+$/.test(a)), 10);
  if (!Number.isInteger(cycle)) {
    console.error('Usage: node scripts/buildNeighborhoodTexture.js <cycle> [--output <path>] [--dry-run]');
    process.exit(1);
  }
  const outIdx = args.indexOf('--output');
  const outputPath = outIdx >= 0 && args[outIdx + 1] ? args[outIdx + 1] : path.join('output', `neighborhood_texture_c${cycle}.md`);
  const dryRun = args.includes('--dry-run');

  const { body, warns, signalCount, hoodCount } = await buildNeighborhoodTexture(cycle);
  if (warns.length) console.error('[warn] metric/system-word check:\n  ' + warns.join('\n  '));

  if (dryRun) {
    process.stdout.write(body);
    console.error(`\n[dry-run] ${signalCount}/${hoodCount} hoods with signal; would write ${outputPath}`);
  } else {
    const absOut = path.isAbsolute(outputPath) ? outputPath : path.join(REPO_ROOT, outputPath);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(absOut, body);
    console.log(`Wrote ${body.length} bytes to ${outputPath} (${signalCount}/${hoodCount} hoods with signal)`);
  }
}

module.exports = {
  loadCanonIdentity,
  condenseIdentity,
  buildNeighborhoodTexture,
  assignCityEvents,
  incomeBand,
  assembleHoodSources,
  seedSourceLines,
  seedsByHood,
  parseBlocks,
  buildRealNameSweep,
  sweepBlocks,
  metricWarnings,
  groundingViolations,
  fallbackBlock,
  buildPrompt,
  SCRIPT_VERSION,
};

if (require.main === module) {
  main().catch((err) => {
    console.error('buildNeighborhoodTexture FAILED:', err.message);
    process.exit(1);
  });
}
