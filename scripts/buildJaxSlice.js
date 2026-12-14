#!/usr/bin/env node
/**
 * buildJaxSlice.js — Grok-owned firebrand stink slice (pipeline.46)
 *
 * Not Mags desk-slice. Emits a Jax assignment pack: top stink + contradiction
 * frame + citizens with RoleType + scene-color from existing cycle artifacts
 * (weather, neighborhood_texture, Who Lived It, Chaos_Cars, bonds).
 *
 * Jax may invent bar/street texture, including his own route through one or
 * many bars, so long as it contradicts no supplied sim fact. Named citizens,
 * careers, businesses, institutions, and load-bearing claims remain sourced.
 *
 * Usage:
 *   node scripts/buildJaxSlice.js --cycle 102
 *   node scripts/buildJaxSlice.js --cycle 102 --json
 *   const { buildJaxSlice, loadJaxSlice, writeJaxSlice } = require('./buildJaxSlice');
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const COMPARE = path.join(ROOT, 'output', 'cron-compare');
const { quoteIneligibility } = require('./livedExperiencePacket');

function arg(flag, def) {
  const i = process.argv.indexOf(flag);
  if (i !== -1 && process.argv[i + 1]) return process.argv[i + 1];
  const eq = process.argv.find(a => a.startsWith(flag + '='));
  return eq ? eq.slice(flag.length + 1) : def;
}

function loadJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (_) { return null; }
}
function loadText(p) {
  try { return fs.readFileSync(p, 'utf8'); } catch (_) { return null; }
}

// --- beat-dump readers (media-lane civic tabs) --------------------------------
// SOFT by contract: a missing/stale dump or a missing tab file yields empty
// structures, never a throw — the stink-scanner spine must behave exactly as
// before when the dump is absent. Rows are sheet-header-keyed objects, one
// JSON row per line (scripts/dumpBeatTabs.js).
function readJsonl(p) {
  try {
    return fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean)
      .map(line => { try { return JSON.parse(line); } catch (_) { return null; } })
      .filter(Boolean);
  } catch (_) { return []; }
}

function loadBeatDump(root, cycle) {
  const dir = path.join(root, 'output', 'beats');
  const meta = loadJson(path.join(dir, 'meta.json'));
  if (!meta || Number(meta.cycle) !== Number(cycle)) {
    return { ok: false, scandalRows: [], hooks: [] };
  }
  const scandalRows = [];
  for (const row of readJsonl(path.join(dir, 'Civic_Office_Ledger.jsonl'))) {
    // Scandal state lives in two fields: Status can read plain 'active' while
    // AutoScandalUntilCycle carries the cycle the seeded scandal runs through
    // (AutoScandalSource names why). Either signal counts.
    const status = String(row.Status || '').trim();
    const untilRaw = String(row.AutoScandalUntilCycle == null ? '' : row.AutoScandalUntilCycle).trim();
    const autoUntil = untilRaw ? Number(untilRaw) : NaN;
    const autoScandal = Number.isFinite(autoUntil) && autoUntil >= Number(cycle);
    if (!/scandal/i.test(status) && !autoScandal) continue;
    scandalRows.push({
      office: String(row.Title || row.OfficeId || 'office').trim(),
      holder: String(row.Holder || row.Name || '').trim() || null,
      approval: String(row.Approval != null ? row.Approval : '').trim() || null,
      status: status,
      autoScandalSource: autoScandal
        ? (String(row.AutoScandalSource || '').trim() || null)
        : null,
      source: 'output/beats/Civic_Office_Ledger.jsonl'
    });
  }
  const hooks = [];
  const seen = new Set();
  for (const row of readJsonl(path.join(dir, 'Story_Hook_Deck.jsonl'))) {
    if (Number(row.Cycle) !== Number(cycle)) continue;
    if (String(row.Domain || '').toUpperCase() !== 'CIVIC') continue;
    const text = String(row.HookText || '').trim();
    if (!text || seen.has(text)) continue;
    const who = String(row.SuggestedJournalist || '').trim();
    if (who.toLowerCase() !== 'jax caldera') continue;
    seen.add(text);
    hooks.push({
      text,
      angle: String(row.SuggestedAngle || '').trim() || null,
      hood: row.Neighborhood || null
    });
  }
  return { ok: true, scandalRows, hooks };
}

// extractSection lives in beatSliceKit (prefix-tolerant: the summary's headings carry a suffix).
const { extractSection } = require('./beatSliceKit');

function extractHoodTexture(textureMd, hood) {
  if (!textureMd || !hood) return null;
  // ### Fruitvale
  const re = new RegExp('^###\\s+' + hood.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$', 'mi');
  const m = textureMd.match(re);
  if (!m) return null;
  const start = m.index + m[0].length;
  const rest = textureMd.slice(start);
  const next = rest.search(/^###\s+/m);
  const body = (next < 0 ? rest : rest.slice(0, next)).trim();
  return body || null;
}

function weatherLine(summary) {
  if (!summary) return null;
  const m = summary.match(/\*\*Season:\*\*[^\n]+/i);
  return m ? m[0].replace(/\*\*/g, '').trim() : null;
}

function chaosLinesForHood(summary, hood) {
  if (!summary || !hood) return [];
  const sec = extractSection(summary, 'Chaos Events') || '';
  const lines = [];
  for (const line of sec.split('\n')) {
    if (line.includes(hood) || (hood === 'Jack London' && line.includes('Jack London'))) {
      lines.push(line.trim());
    }
  }
  return lines.slice(0, 6);
}

function whoLivedForHood(summary, hood) {
  if (!summary || !hood) return [];
  const sec = extractSection(summary, 'Who Lived It') || '';
  const out = [];
  for (const line of sec.split('\n')) {
    if (line.includes('(' + hood + ')') || line.includes('— ' + hood) || line.endsWith(hood)) {
      out.push(line.replace(/^-\s*/, '').trim());
    }
  }
  return out.slice(0, 8);
}

function loadBondEdges(root, popids) {
  const want = new Set((popids || []).map(String));
  if (!want.size) return [];
  const p = path.join(root, 'output', 'bond-ledger-live.tsv');
  let text;
  try { text = fs.readFileSync(p, 'utf8'); } catch (_) { return []; }
  const lines = text.split('\n');
  let header = null;
  const edges = [];
  for (const line of lines) {
    if (!line || line.startsWith('RELATIONSHIP')) continue;
    if (line.startsWith('BondId')) {
      header = line.split('\t');
      continue;
    }
    if (!header) continue;
    const cols = line.split('\t');
    const row = {};
    header.forEach((h, i) => { row[h] = cols[i]; });
    const a = row.CitizenA, b = row.CitizenB;
    if (!want.has(a) && !want.has(b)) continue;
    if (String(row.Status || '').toLowerCase() !== 'active') continue;
    edges.push({
      bondId: row.BondId,
      a, b,
      type: row.BondType,
      intensity: row.Intensity,
      origin: row.Origin,
      neighborhood: row.Neighborhood || null
    });
  }
  return edges.slice(0, 24);
}

function popidToName(rowsByPop, pop) {
  const r = rowsByPop.get(pop);
  return r ? String(r.Name || '').replace(/\s+/g, ' ').trim() : pop;
}

function loadLedgerIndex(root) {
  const p = path.join(root, 'output', 'simulation_ledger_snapshot.jsonl');
  const byPop = new Map();
  const byName = new Map();
  try {
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
      if (!line) continue;
      let r;
      try { r = JSON.parse(line); } catch (_) { continue; }
      const pop = r.POPID;
      if (pop) byPop.set(pop, r);
      const name = String(r.Name || '').replace(/\s+/g, ' ').trim();
      if (name) byName.set(name.toLowerCase(), r);
    }
  } catch (_) { /* no snapshot */ }
  return { byPop, byName };
}

function profileLine(row) {
  if (!row) return null;
  const name = String(row.Name || '').replace(/\s+/g, ' ').trim();
  const bits = [
    row.RoleType && ('role: ' + row.RoleType),
    row.Neighborhood && ('neighborhood: ' + row.Neighborhood),
    row.BirthYear && ('born: ' + row.BirthYear),
    row.CareerStage && ('careerStage: ' + row.CareerStage),
    row.WealthLevel != null && row.WealthLevel !== '' && ('wealth: ' + row.WealthLevel),
    row.EmployerBizId && ('employerBiz: ' + row.EmployerBizId),
    row.FormerEmployerBizId && ('formerEmployerBiz: ' + row.FormerEmployerBizId),
    row.SkillTags && ('skills: ' + String(row.SkillTags).slice(0, 80)),
    row.Tier && ('tier: ' + row.Tier)
  ].filter(Boolean);
  return name + ' (' + (row.POPID || '?') + ') — ' + bits.join('; ');
}

function sourceEligible(row, top) {
  if (!row) return false;
  if (/\b(?:journalist|reporter|columnist|editor(?:-in-chief)?)\b/i.test(String(row.RoleType || ''))) {
    return false;
  }
  return !quoteIneligibility(
    { pop: row.POPID, role: row.RoleType },
    'civic',
    { kind: 'anomaly', angle: top && top.label }
  );
}

function collectCitizens(top, signal, ledger) {
  const out = [];
  const seen = new Set();
  const pushPop = (pop, why) => {
    if (!pop || seen.has(pop)) return;
    const row = ledger.byPop.get(pop);
    if (!row) return;
    if (!sourceEligible(row, top)) return;
    seen.add(pop);
    out.push({
      popid: pop,
      name: String(row.Name || '').replace(/\s+/g, ' ').trim(),
      role: row.RoleType || null,
      neighborhood: row.Neighborhood || null,
      careerStage: row.CareerStage || null,
      employerBizId: row.EmployerBizId || null,
      profile: profileLine(row),
      why: why || 'stink-pool'
    });
  };
  // From top stink story/handle
  for (const pop of (top.popids || (top.story && top.story.popids) || [])) pushPop(pop, 'stink-handle');
  const citizens = (top.handle && top.handle.citizens) || (top.story && top.story.citizens) || [];
  for (const c of citizens) {
    const s = String(c);
    const m = s.match(/POP-\d+/);
    if (m) pushPop(m[0], 'stink-handle');
    else {
      const row = ledger.byName.get(s.replace(/\s*\(POP-.*$/, '').trim().toLowerCase());
      if (row) pushPop(row.POPID, 'stink-handle');
    }
  }
  // Same-hood residents from signal entries matching hood
  const hood = top.hood || (top.story && top.story.hood);
  if (hood && signal && signal.lanes) {
    for (const entries of Object.values(signal.lanes)) {
      for (const e of entries || []) {
        if (e.hood && String(e.hood).includes(hood)) {
          for (const pop of (e.popids || [])) pushPop(pop, 'same-hood-signal');
        }
      }
    }
  }
  // Fallback: ledger residents in that neighborhood (metric-imbalance rows often
  // carry no popids — without this, quote pool is empty and Jax loses street voices).
  if (hood && out.length < 4) {
    for (const row of ledger.byPop.values()) {
      if (out.length >= 12) break;
      if (String(row.Neighborhood || '') !== String(hood)) continue;
      // Prefer non-athlete street texture when RoleType looks sports-only? Keep all —
      // Jax can still interview; RoleType is on the profile line.
      pushPop(row.POPID, 'same-hood-ledger');
    }
  }
  // A missing affected/same-hood pool must not erase the world's strongest
  // signal. Fill the interview bench from active city residents instead.
  if (out.length < 4) {
    for (const row of ledger.byPop.values()) {
      if (out.length >= 4) break;
      if (!/^(active|unemployed)$/.test(String(row.Status || '').trim().toLowerCase())) continue; // engine.390 U7
      pushPop(row.POPID, 'city-resident');
    }
  }
  return out.slice(0, 12);
}

function publicStuckFact(top) {
  const hook = String(top && top.handle && top.handle.hookLine || '').trim();
  if (hook && !/\b(?:stuck-initiative|construction-planning|severity)\b/i.test(hook)) return hook;
  const label = String(top && top.label || '');
  const initiative = (label.match(/Initiative\s+["“]([^"”]+)["”]/i) || [])[1];
  const cycles = (label.match(/\bfor\s+(\d+)\s+cycles?\b/i) || [])[1];
  return (initiative ? 'The ' + initiative + ' Initiative' : 'The supplied Initiative') +
    ' has not advanced' + (cycles ? ' in ' + cycles + ' cycles' : ' over the supplied span') + '.';
}

function auditPatternForRef(root, cycle, ref) {
  const match = String(ref || '').match(/patterns\[(\d+)\]/i) || String(ref || '').match(/\bfinding C\d+-(\d+)\b/);
  if (!match) return null;
  const audit = loadJson(path.join(root, 'output', 'engine_audit_c' + cycle + '.json'));
  return audit && Array.isArray(audit.patterns) ? audit.patterns[Number(match[1])] || null : null;
}

function buildContradiction(top, illnessRate, auditPattern, cycle) {
  if (!top) return null;
  const label = top.label || '';
  // metric-imbalance style: "decay [..] with no matching active initiative"
  if (/math-imbalance/i.test(label) || /no matching active initiative/i.test(label)) {
    return {
      a: label.replace(/^[^|]*\|\s*/, '').trim(),
      b: 'No active initiative (or mitigator) owns this break on the record',
      frame: 'The map says decay; the program roster does not answer it.',
      aSrc: top.ref,
      bSrc: top.ref,
    };
  }
  if (/stuck-initiative/i.test(label)) {
    return {
      a: publicStuckFact(top),
      b: 'The Initiative remains listed in the supplied tracker.',
      frame: 'The record shows an Initiative that remains listed but has not advanced; what explains the stall?',
      aSrc: top.ref,
      bSrc: top.ref,
    };
  }
  if (auditPattern && auditPattern.type === 'incoherence') {
    const patternMatch = String(top.ref || '').match(/patterns\[(\d+)\]/i) || String(top.ref || '').match(/\bfinding C\d+-(\d+)\b/);
    if (!patternMatch) return null;
    const fields = auditPattern.evidence && auditPattern.evidence.fields || {};
    const neighborhoods = (fields.contradicting || []).map(row => row && row.name).filter(Boolean);
    const initiative = fields.Name || 'The supplied Initiative';
    const phase = String(fields.ImplementationPhase || 'the supplied phase').replace(/-/g, ' ');
    const expected = /down/i.test(String(fields.expected || '')) ? 'an expected downward safety direction' :
      'the expected direction';
    const scope = neighborhoods.length ? neighborhoods.join(', ') : 'the supplied neighborhoods';
    return {
      a: initiative + ' is listed as ' + phase + ', while Civis Systems flags readings in ' +
        scope + ' against ' + expected + '.',
      // agy 2026-11-22 #2: say it only when it is true; Civis is the in-world measurer.
      b: auditPattern.measurement && auditPattern.measurement.available === true
        ? 'Civis Systems has an earlier reading of it on the record (' + String(auditPattern.measurement.verdict || 'compared').replace(/-/g, ' ') + ').'
        : 'Civis Systems has no earlier reading of it to compare against.',
      frame: 'Civis flags a contradiction while its own comparison history is unavailable. What evidence supports the alert?',
      // agy #2: A cites the record (sheet, rows, storyline kept); B keeps its own
      // provenance — Civis's measurement of the same finding — never the audit path.
      aSrc: top.ref,
      bSrc: (((require('./beatSliceKit').recordRef(top.ref).match(/\bfinding C\d+-\d+\b/) || [])[0] || '') + ' Civis Systems measurement').trim(),
      scopeHoods: neighborhoods,
      measurementAvailable: auditPattern.measurement && auditPattern.measurement.available === true,
    };
  }
  if (top.kind === 'health-crisis' || /#illness-rate\b/i.test(String(top.ref || ''))) {
    const rate = top.story && top.story.illnessRate != null ? top.story.illnessRate : illnessRate;
    return {
      a: 'City illness ' + (rate != null ? rate + '%' : 'elevated'),
      b: 'Page attention still on process timelines / non-health leads',
      frame: 'A hard city number with no owner on the front of the paper.',
      aSrc: top.ref,
      bSrc: top.ref,
    };
  }
  return {
    a: label,
    b: 'The tidy official read of the same cycle',
    frame: 'Something does not line up — write into the gap.',
    aSrc: top.ref,
    bSrc: top.ref,
  };
}

const FIREBRAND_APPROACH =
  'Firebrand approach (sim stink-audit): do NOT open from the official timeline. ' +
  'Find what does not line up — metric vs claim, money vs outcome, boomtown copy vs decay, crisis with no owner. ' +
  'Write into the contradiction. Name who must answer. End on the unanswered question. ' +
  'Scene color is yours (weather, street, bar), including your own route through one or many bars, so long as it contradicts nothing on this slice. ' +
  'Do not invent a named business or institution that the sim has not supplied. ' +
  'Never invent careers for named people — RoleType lines are immutable. Never invent citizen names.';

/**
 * Build full Jax slice object for a cycle (disk artifacts only; no Sheets API).
 */
// agy 2026-11-22 #1: every consumer (fanout in memory, loadJaxSlice on demand, the
// written file) gets the record-form slice; the raw pattern ref is used only inside.
function buildJaxSlice(cycle, opts) {
  return toRecordRefs(buildJaxSliceRaw(cycle, opts));
}

function buildJaxSliceRaw(cycle, opts) {
  const o = opts || {};
  const root = o.root || ROOT;
  const scanner = require(path.join(__dirname, 'stink-scanner'));
  const report = o.report || scanner.scanCycle(cycle, { root });
  const top = report.top;
  const signal = loadJson(path.join(root, 'output', 'desk_signal_c' + cycle + '.json'));
  const summary = loadText(path.join(root, 'output', 'world_summary_c' + cycle + '.md'));
  const texture = loadText(path.join(root, 'output', 'neighborhood_texture_c' + cycle + '.md'));
  const ledger = loadLedgerIndex(root);

  if (!top) {
    return {
      cycle: Number(cycle),
      builtAt: new Date().toISOString(),
      empty: true,
      reason: 'no-stink-candidates',
      report
    };
  }

  const citizens = collectCitizens(top, signal, ledger);
  // pipeline.84 Task 5: what Jax already filed on these citizens and the pieces since that name them both — shown, never forced
  // A broken index must not stop the assignment, and must not read as "Jax never covered them": it is warned and carried.
  let priorCoverage = [], priorCoverageError = null;
  try { priorCoverage = require(path.join(__dirname, 'buildArticleIndex')).priorCoverage('Jax Caldera', citizens, { beforeCycle: Number(cycle) }); }
  catch (e) { priorCoverageError = String(e && e.message || e); console.warn('buildJaxSlice: earlier coverage unavailable (' + priorCoverageError + ')'); }

  const auditPattern = auditPatternForRef(root, cycle, top.ref);

  const auditHoods = auditPattern && auditPattern.affectedEntities &&
    Array.isArray(auditPattern.affectedEntities.neighborhoods)
    ? auditPattern.affectedEntities.neighborhoods.filter(Boolean)
    : [];
  const hood = auditHoods[0] || top.hood || null;
  const popids = citizens.map(c => c.popid);
  const bonds = loadBondEdges(root, popids).map(e => ({
    ...e,
    aName: popidToName(ledger.byPop, e.a),
    bName: popidToName(ledger.byPop, e.b),
    note: 'Real bond — voice may reference this edge; do not invent careers for either party'
  }));

  // Bond-hop: add bonded neighbors not already in pool (for quote depth)
  for (const e of bonds) {
    const other = popids.includes(e.a) ? e.b : e.a;
    if (!popids.includes(other) && citizens.length < 12) {
      const row = ledger.byPop.get(other);
      if (sourceEligible(row, top)) {
        citizens.push({
          popid: other,
          name: String(row.Name || '').replace(/\s+/g, ' ').trim(),
          role: row.RoleType || null,
          neighborhood: row.Neighborhood || null,
          careerStage: row.CareerStage || null,
          employerBizId: row.EmployerBizId || null,
          profile: profileLine(row),
          why: 'bond-hop from interview pool'
        });
        popids.push(other);
      }
    }
  }

  const contradiction = buildContradiction(top, report.illnessRate, auditPattern, cycle);

  // Beat dump (civic tabs) — scandal office rows + Jax's CIVIC hooks.
  // Colour/pointers on top of the stink spine; soft when the dump is absent.
  const beatDump = loadBeatDump(root, cycle);
  const scandalRows = beatDump.scandalRows;
  const civicHooks = beatDump.hooks;
  const scene = {
    weather: weatherLine(summary),
    hood,
    neighborhoodTexture: extractHoodTexture(texture, hood),
    whoLivedIt: whoLivedForHood(summary, hood),
    chaos: chaosLinesForHood(summary, hood),
    colorRoom:
      'You may invent one or many bar/street/sensory scenes and Jax\'s own presence or route through them, ' +
      'so long as the color contradicts no supplied sim fact. A generic bar is persona texture, not a new canon business. ' +
      'Named people must stay on the CITIZENS list or be unnamed. Do not invent a named business or institution. ' +
      'RoleType is immutable — do not reassign careers.'
  };

  const rawStoryLabel = String(top.label || '');
  const stuckStory = /stuck-initiative/i.test(rawStoryLabel);
  const publicStoryLabel = auditPattern && contradiction ? contradiction.a :
    (stuckStory ? publicStuckFact(top) : rawStoryLabel);
  const publicStoryAngle = auditPattern && contradiction ? contradiction.frame : stuckStory
    ? publicStoryLabel + ' What record explains the stall?'
    : ((top.handle && top.handle.angle) || rawStoryLabel);
  const storyRef = contradiction && contradiction.aSrc || top.ref;
  const story = {
    ref: storyRef,
    label: publicStoryLabel,
    kind: top.kind || 'anomaly',
    angle: publicStoryAngle,
    hookLine: auditPattern && contradiction ? null : stuckStory
      ? publicStoryLabel
      : ((top.handle && top.handle.hookLine) || (contradiction && contradiction.frame) || null),
    hood,
    popids: citizens.map(c => c.popid),
    citizens: citizens.map(c => c.name + (c.role ? ' — ' + c.role : '') + (c.neighborhood ? ', ' + c.neighborhood : '')),
    stinkClass: top.className,
    stinkScore: top.score
  };

  const prewrite = {
    method: 'TWO_SIDED_DATA_AUDIT',
    anchorFacts: [contradiction && contradiction.a, contradiction && contradiction.b].filter(Boolean),
    evidence: [
      contradiction && contradiction.a ? { side: 'A', text: contradiction.a, src: contradiction.aSrc || top.ref } : null,
      contradiction && contradiction.b ? { side: 'B', text: contradiction.b, src: contradiction.bSrc || top.ref } : null,
    ].filter(Boolean),
    scopeHoods: contradiction && contradiction.scopeHoods || auditHoods,
    missing: auditPattern && auditPattern.measurement && auditPattern.measurement.available === false
      ? ['the prior comparison needed to validate the flagged direction', 'an office response to the data mismatch']
      : ['the accountable response to the supplied mismatch'],
    closeQuestion: contradiction && contradiction.frame || null,
  };

  const gaps = {
    note: 'Ledgers/surfaces that would deepen Jax further if wired or fixed',
    missingOrThin: [
      {
        source: 'EmployerBizId → Business_Ledger name/address',
        status: 'gap',
        why: 'RoleType alone; no shop name/street for employer scene color without inventing'
      },
      {
        source: 'Cultural_Ledger venues by neighborhood',
        status: 'gap-on-disk',
        why: 'Bar/venue canon list not auto-attached to slice — Jax opens in bars; needs hood venue pointer'
      },
      {
        source: 'Faith_Ledger / Faith_Organizations by hood',
        status: 'partial',
        why: 'Texture file sometimes names congregations; not joined to stink hood systematically'
      },
      {
        source: 'LifeHistory_Log raw (beyond Who Lived It digest)',
        status: 'partial',
        why: 'Digest is tag-summary; full event prose would deepen street color without inventing people'
      },
      {
        source: 'Relationship_Bonds live refresh',
        status: 'stale-risk',
        why: 'bond-ledger-live.tsv may lag; bond-hop quality depends on export freshness'
      },
      {
        source: 'Neighborhood_Map row metrics on slice',
        status: 'partial',
        why: 'Stink label carries some decay numbers; full hood board not embedded as color (avoid jargon in prose)'
      },
      {
        source: 'Map hoods with zero Simulation_Ledger residents (e.g. Brooklyn on C102)',
        status: 'sim-gap',
        why: 'Audit can flag decay for a hood nobody lives in on the ledger — stink is real, interview pool empty; slice walks to next candidate with residents'
      },
      {
        source: 'Citizen pages / DialState',
        status: 'via-citizenVoice',
        why: 'Quote stage loads dials; slice does not pre-print dial prose (correct — voice owns it)'
      }
    ],
    colorAllowed: [
      'Weather line from Riley/world_summary',
      'neighborhood_texture paragraph (perception-only, often nameless)',
      'Who Lived It lines for this hood',
      'Chaos_Cars rows touching hood/citizen',
      'Bond edges among pool (professional/friend/family)'
    ]
  };

  return {
    cycle: Number(cycle),
    builtAt: new Date().toISOString(),
    empty: false,
    kind: 'jax-accountability',
    journalist: { name: 'Jax Caldera', popid: 'POP-00799', persona: 'freelance-firebrand' },
    approach: FIREBRAND_APPROACH,
    scandalRows,
    hooks: civicHooks,
    stink: {
      className: top.className,
      score: top.score,
      label: top.label,
      ref: top.ref,
      kind: top.kind,
      desk: top.desk
    },
    contradiction,
    story,
    prewrite,
    citizens,
    priorCoverage,
    priorCoverageError,
    bonds,
    scene,
    gaps,
    pointers: [
      'output/cron-compare/stink_c' + cycle + '.json',
      'output/desk_signal_c' + cycle + '.json',
      'output/world_summary_c' + cycle + '.md',
      'output/neighborhood_texture_c' + cycle + '.md',
      'output/engine_audit_c' + cycle + '.json',
      contradiction && contradiction.aSrc,
      contradiction && contradiction.bSrc,
      top.ref
    ].concat(
      (scandalRows.length || civicHooks.length)
        ? ['output/beats/Civic_Office_Ledger.jsonl + Story_Hook_Deck.jsonl (civic, this cycle)']
        : []
    ).filter(Boolean),
    reportMeta: {
      illnessRate: report.illnessRate,
      maxScore: report.maxScore,
      shouldForce: report.shouldForce,
      candidateCount: report.candidateCount
    }
  };
}

function formatJaxSliceMarkdown(slice) {
  if (!slice || slice.empty) {
    return '# SLICE — firebrand (Jax Caldera), Cycle ' + (slice && slice.cycle) + '\n\n_No stink candidates — do not force a column._\n';
  }
  const L = [];
  L.push('# SLICE — firebrand (Jax Caldera), Cycle ' + slice.cycle);
  L.push('JOURNALIST: Jax Caldera (POP-00799) · persona freelance-firebrand · Grok seat');
  L.push('');
  L.push('## STINK');
  L.push('CLASS: ' + slice.stink.className + ' · SCORE: ' + slice.stink.score);
  L.push('LABEL: ' + slice.stink.label);
  L.push('REF: ' + slice.stink.ref);
  L.push('');
  L.push('## CONTRADICTION');
  if (slice.contradiction) {
    L.push('A: ' + slice.contradiction.a);
    if (slice.contradiction.aSrc) L.push('A REF: ' + slice.contradiction.aSrc);
    L.push('B: ' + slice.contradiction.b);
    if (slice.contradiction.bSrc) L.push('B REF: ' + slice.contradiction.bSrc);
    L.push('FRAME: ' + slice.contradiction.frame);
  }
  L.push('');
  L.push('## APPROACH');
  L.push(slice.approach);
  L.push('');
  L.push('## CITIZENS (interview / name pool — RoleType immutable)');
  for (const c of slice.citizens) {
    L.push('- ' + c.profile + (c.why ? '  [' + c.why + ']' : ''));
  }
  if (!slice.citizens.length) L.push('_No POPID pool on this stink — quote stage may fall back to lane; still no invented names._');
  L.push('');
  if (slice.priorCoverageError) {
    L.push('## EARLIER COVERAGE OF THESE CITIZENS');
    L.push('_Earlier coverage unavailable (the Tribune index could not be read: ' + slice.priorCoverageError + '). This is not a finding that Jax never covered them._');
    L.push('');
  } else if (slice.priorCoverage && slice.priorCoverage.length) {
    L.push('## EARLIER COVERAGE OF THESE CITIZENS (from the Tribune index; context, not a requirement)');
    for (const p of slice.priorCoverage) {
      L.push('- ' + p.name + (p.popid ? ' (' + p.popid + ')' : ''));
      for (const m of p.mine) L.push('  - yours, C' + (m.cycle == null ? '?' : m.cycle) + (m.printed === false ? ' (passed the gate, not printed)' : '') + ': ' + m.title + '  [' + m.file + ']');
      for (const m of p.later) L.push('  - since, naming you both, C' + (m.cycle == null ? '?' : m.cycle) + (m.byline ? ' (' + m.byline + ')' : '') + (m.printed === false ? ' (passed the gate, not printed)' : '') + ': ' + m.title + '  [' + m.file + ']');
    }
    L.push('');
  }
  L.push('## BONDS (real edges — color social graph, do not invent)');
  if (slice.bonds.length) {
    for (const b of slice.bonds) {
      L.push('- ' + b.aName + ' ↔ ' + b.bName + ' (' + b.type + ', ' + (b.origin || '?') +
        (b.neighborhood ? ', ' + b.neighborhood : '') + ')');
    }
  } else {
    L.push('_No active bonds among pool in bond-ledger-live.tsv (or export missing)._');
  }
  L.push('');
  L.push('## SCENE COLOR (data you cannot see as pure metrics — write into this room)');
  if (slice.scene.weather) L.push('WEATHER: ' + slice.scene.weather);
  if (slice.scene.hood) L.push('HOOD: ' + slice.scene.hood);
  if (slice.scene.neighborhoodTexture) {
    L.push('TEXTURE:');
    L.push(slice.scene.neighborhoodTexture);
  } else {
    L.push('TEXTURE: _(none for hood — quiet week or missing neighborhood_texture file)_');
  }
  if (slice.scene.whoLivedIt.length) {
    L.push('WHO LIVED IT (this hood):');
    for (const w of slice.scene.whoLivedIt) L.push('- ' + w);
  }
  if (slice.scene.chaos.length) {
    L.push('CHAOS (touching hood):');
    for (const c of slice.scene.chaos) L.push('- ' + c);
  }
  L.push('COLOR ROOM: ' + slice.scene.colorRoom);
  L.push('');
  if ((slice.scandalRows && slice.scandalRows.length) || (slice.hooks && slice.hooks.length)) {
    L.push('## ON THE CIVIC RECORD (beat dump — record + colour)');
    for (const row of slice.scandalRows || []) {
      L.push('- SCANDAL (Civic_Office_Ledger): ' + row.office +
        (row.holder ? ' — ' + row.holder : '') +
        (row.approval ? ' — approval ' + row.approval : '') +
        ' [' + row.status +
        (row.autoScandalSource ? ' — auto-scandal: ' + row.autoScandalSource : '') + ']');
    }
    for (const hook of slice.hooks || []) {
      L.push('- HOOK (colour, not fact): ' + hook.text +
        (hook.angle ? ' — angle: ' + hook.angle : '') +
        (hook.hood ? ' [' + hook.hood + ']' : ''));
    }
    L.push('');
  }
  L.push('## GAPS (deepen later)');
  for (const g of slice.gaps.missingOrThin) {
    L.push('- **' + g.source + '** [' + g.status + ']: ' + g.why);
  }
  L.push('');
  L.push('## POINTERS');
  for (const p of slice.pointers) L.push('- ' + p);
  L.push('');
  return L.join('\n') + '\n';
}

function slicePaths(cycle, root) {
  const r = root || ROOT;
  return {
    md: path.join(r, 'output', 'slices', 'c' + cycle, 'firebrand.md'),
    json: path.join(r, 'output', 'cron-compare', 'jax_slice_c' + cycle + '.json')
  };
}

// pipeline.115 (builder 2026-11-22: "Jax you can make facts"): what Jax reads
// cites the city record. The raw pattern ref is used above to find the pattern;
// the printed slice carries no pointer into the engine's own review file.
function toRecordRefs(slice) {
  const { recordRef } = require('./beatSliceKit');
  const auditFile = /^(?:output\/)?engine_audit_c\d+\.json$/;
  const walk = v => {
    if (typeof v === 'string') return /engine_audit_c\d+\.json/.test(v) ? recordRef(v) : v;
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = walk(v[k]); return o; }
    return v;
  };
  const out = walk(Object.assign({}, slice, {
    pointers: (slice.pointers || []).filter(p => !auditFile.test(String(p || '')))
  }));
  if (Array.isArray(out.pointers)) out.pointers = Array.from(new Set(out.pointers.filter(Boolean)));
  return out;
}

function writeJaxSlice(cycle, slice, root) {
  slice = toRecordRefs(slice);
  const paths = slicePaths(cycle, root);
  fs.mkdirSync(path.dirname(paths.md), { recursive: true });
  fs.mkdirSync(path.dirname(paths.json), { recursive: true });
  fs.writeFileSync(paths.json, JSON.stringify(slice, null, 2));
  fs.writeFileSync(paths.md, formatJaxSliceMarkdown(slice));
  // keep stink report in sync when we build from live scan
  try {
    const scanner = require(path.join(__dirname, 'stink-scanner'));
    if (slice.reportMeta) {
      const report = scanner.scanCycle(cycle, { root: root || ROOT });
      scanner.writeReport(cycle, report, root || ROOT);
    }
  } catch (_) { /* non-fatal */ }
  return paths;
}

function loadJaxSlice(cycle, root) {
  const paths = slicePaths(cycle, root);
  const j = loadJson(paths.json);
  if (j && !j.empty) return j;
  // build on demand
  const slice = buildJaxSlice(cycle, { root: root || ROOT });
  if (!slice.empty) writeJaxSlice(cycle, slice, root);
  return slice.empty ? null : slice;
}

/** Assignment shape for newsroom-fanout / cron-desk-run */
function assignmentFromSlice(slice) {
  if (!slice || slice.empty) return null;
  return {
    desk: 'civic',
    name: 'Jax Caldera',
    popid: 'POP-00799',
    beatDomain: 'CIVIC',
    persona: 'freelance-firebrand',
    approach: slice.approach,
    story: slice.story,
    stinkForce: true,
    stink: slice.stink,
    jaxSlice: true
  };
}

if (require.main === module) {
  const cycle = arg('--cycle', null) || (() => {
    try {
      return require(path.join(ROOT, 'lib', 'getCurrentCycle'))({ soft: true, noArgv: true });
    } catch (_) { return null; }
  })();
  if (cycle == null) {
    console.error('buildJaxSlice: pass --cycle N');
    process.exit(1);
  }
  const slice = buildJaxSlice(cycle);
  const paths = writeJaxSlice(cycle, slice);
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(slice, null, 2));
  } else {
    console.log('jax slice c' + cycle +
      (slice.empty ? ' EMPTY' : ' stink=' + slice.stink.className + ' score=' + slice.stink.score +
        ' citizens=' + slice.citizens.length + ' bonds=' + slice.bonds.length));
    if (!slice.empty) {
      console.log('  ' + String(slice.stink.label).slice(0, 100));
      if (slice.scene.neighborhoodTexture) {
        console.log('  texture: ' + slice.scene.neighborhoodTexture.slice(0, 80) + '…');
      }
    }
    console.log('→ ' + path.relative(ROOT, paths.md));
    console.log('→ ' + path.relative(ROOT, paths.json));
  }
}

module.exports = {
  buildJaxSlice,
  writeJaxSlice,
  loadJaxSlice,
  formatJaxSliceMarkdown,
  assignmentFromSlice,
  slicePaths,
  publicStuckFact,
  buildContradiction,
  FIREBRAND_APPROACH
};
