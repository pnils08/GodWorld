#!/usr/bin/env node
/**
 * ingestPublishedEntities.js — Standing intake from published artifacts to engine sheets
 * [engine/sheet] — S180 build, ROLLOUT_PLAN "BUILD: Standing intake"
 *
 * Reads NAMES INDEX + BUSINESSES NAMED sections from a published .txt
 * (edition / interview / supplemental / dispatch / interview-transcript).
 *
 * CITIZENS (engine.51 T8, S305): the media lane no longer writes
 * Simulation_Ledger directly. Genuinely-NEW extracted citizens emit lean 9-col
 * rows (First/Last/Notes only) to the `Intake` tab; the engine's processIntake_
 * mints them — POPID, demographics, income — deterministically next cycle.
 * Consequence: new-citizen POPIDs + wd-cards now lag one cycle (assigned at
 * engine mint, not at extraction).
 *   - EXISTING citizens are NOT emitted: their UsageCount is already bumped by
 *     the cycle-path processMediaUsage_ (phase05) off the same media paste the
 *     edition is compiled from; re-emitting here would double-count fame.
 *   - canon-drift (bay-tribune-known, SL-missing) stays deferred to
 *     engine-sheet backfill per ADR-0007 — NOT routed to Intake.
 *   - ambiguous / phantom / cultural-only stay logged, not written.
 *
 * BUSINESSES: new entries append to Business_Ledger economically ALIVE
 * (S336, employment-living-system Task 8): cols A–D from the parse, E–H
 * (Employee_Count, Avg_Salary, Annual_Revenue, Growth_Rate) seeded from a
 * sector-median table so the mint can hire, fire, and be capacity-checked
 * from birth. Employee_Count is a REAL institutional headcount (never a
 * tracked count — a new mint has zero tracked citizens, so any positive
 * figure is legal). Key_Personnel (I) stays blank — 84% blank sheet-wide,
 * nothing reads it. Not a citizen path, so outside the "zero SL writes"
 * invariant. Pre-S336 mints were born economically dead — the exact debt
 * Task 1 paid down by hand on 23 rows.
 *
 * Closes the /post-publish Step 5 "NOT WIRED" gap.
 *
 * Usage:
 *   node scripts/ingestPublishedEntities.js editions/cycle_pulse_edition_92.txt --dry-run
 *   node scripts/ingestPublishedEntities.js editions/cycle_pulse_interview_92_santana.txt --type interview --cycle 92 --apply
 *
 * Flags:
 *   --type {edition|interview|supplemental|dispatch|interview-transcript}
 *           Default: edition. Used for output filename + JSON metadata.
 *   --cycle N
 *           Required when --type ≠ edition; for edition, derived from filename.
 *   --dry-run / --apply
 *           Default is --dry-run. --apply writes to the live sheets.
 *
 * Format handling:
 *   NAMES INDEX accepts two row shapes:
 *     T1 strict:    `- POP-00789 | Elias Varek | Founder, Civis Systems`
 *     pre-T1 free:  `- Elias Varek — Founder, Civis Systems`   (em-dash or hyphen)
 *   BUSINESSES NAMED — strict only:
 *     `- BIZ-00042 | Anchor Build | Construction | Brooklyn`
 *     `- NEW | Atlas Bay Architects | Architecture | Downtown`
 *
 * Output: output/intake_published_entities_c<cycle>_<slug>.json
 *
 * Requires: GOOGLE_APPLICATION_CREDENTIALS pointing at the service account.
 */

require('/root/GodWorld/lib/env');
const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');
const formatContract = require('./emitFormatContractSections');  // S197 BUNDLE-A — CITIZEN USAGE LOG fallback

const ALLOWED_TYPES = ['edition', 'interview', 'supplemental', 'dispatch', 'interview-transcript'];

// engine.51 T8 (S305): the SL-append path (appendCitizens + NEW_CITIZEN_DEFAULTS
// + the citizenDerivation demographic draw) was removed. Citizens now emit lean
// Intake rows and the engine does all completion. See appendIntakeRows below.

// ---------------------------------------------------------------------------
// T11 canon.3 / ADR-0007 §POPID aliasing — cross-layer canonical resolution.
//
// Some citizens carry multiple POPIDs across canon layers due to legacy
// migrations (per ADR-0007 §G-S20). Per Reconciliation rule 4 (POPIDs
// permanent once assigned), aliases are documented + resolved at read time,
// not migrated.
//
// CRITICAL — name-scoped. A naive `'POP-00020': 'POP-00003'` map would shim
// every POP-00020 reference to Aitken, but POP-00020 is actively occupied in
// Sim_Ledger by a different citizen (verified S233 live: POP-00020 = Elena
// Vásquez). Aliases fire only when the surface name matches the alias's
// canonical citizen, so legitimate POP-00020 → Elena Vásquez references are
// untouched. T11-shipped semantic differs from plan §T11 step 2's naive map.
// See commit body for plan-premise correction.
//
// Currently active aliases:
//   - Mark Aitken: player-truesource POP-00020 → canonical POP-00003.
//     Mike ruling S230 favors legacy POP-00003 (wd-card + Sim_Ledger).
// ---------------------------------------------------------------------------
const POPID_ALIASES = {
  'POP-00020': { canonicalPopId: 'POP-00003', surfaceNamePattern: /^mark\s+aitken$/i },
};

function resolvePopIdAlias(popId, fullName) {
  const alias = POPID_ALIASES[popId];
  if (!alias) return popId;
  if (!fullName) return popId;
  if (!alias.surfaceNamePattern.test(normalizeFullName(fullName))) return popId;
  return alias.canonicalPopId;
}

// ---------------------------------------------------------------------------
// CLI flag parsing — mirrors T6/T7/T9 pattern
// ---------------------------------------------------------------------------
function parseFlag(name) {
  const i = process.argv.indexOf('--' + name);
  if (i === -1 || i === process.argv.length - 1) return null;
  return process.argv[i + 1];
}

function parseType() {
  const raw = parseFlag('type');
  if (!raw) return 'edition';
  if (ALLOWED_TYPES.indexOf(raw) === -1) {
    console.error('[ERROR] --type must be one of: ' + ALLOWED_TYPES.join(', '));
    process.exit(1);
  }
  return raw;
}

function parseCycleFlag() {
  const raw = parseFlag('cycle');
  if (!raw) return null;
  const n = parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) {
    console.error('[ERROR] --cycle must be a positive integer');
    process.exit(1);
  }
  return n;
}

function deriveSlug(filePath, type, cycle) {
  const base = path.basename(filePath, '.txt');
  if (type === 'edition') return 'e' + cycle;
  // cycle_pulse_interview_92_santana → interview_c92_santana
  const m = base.match(new RegExp('^cycle_pulse_' + type + '_\\d+_(.+)$'));
  if (m) return type + '_c' + cycle + '_' + m[1];
  return type + '_c' + cycle;
}

// ---------------------------------------------------------------------------
// Letter-footer + pronoun signal extraction — S232 canon.3 followup.
//
// Closes the squatter problem surfaced in T9: NAMES INDEX is too sparse
// (Name / role / neighborhood only, no age, no gender), so ingest defaults
// BirthYear=2003 + relies on citizenDerivation.deriveCitizenProfile for
// Gender. Both defaults regularly contradict bay-tribune canon (POP-00953
// Carmen Solis ended up Gender=male; POP-00955 Keisha Morris ended up age 38
// when E94 said 51).
//
// Letter-footer pattern in editions (E82/E86/E94 verified):
//   — Name, AGE, Neighborhood[, Role]
// Pronoun signal: count he/his/him vs she/her near each candidate's name.
// ---------------------------------------------------------------------------

// Capture group 1 = name (2-3 capitalized words, hyphen tolerant),
// group 2 = age (1-3 digits), group 3 = neighborhood (until next comma or EOL),
// group 4 = optional role.
const LETTER_FOOTER_RE = /[—–-]\s+([A-Z][a-z]+(?:[- ][A-Z][a-z]+){1,3}),\s*(\d{1,3}),\s*([A-Za-z][^,\n]+?)(?:,\s*([^\n]+?))?\s*$/gm;

function normalizeFullName(name) {
  return String(name)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// G-P-C97-1 (S257): leading title tokens to strip before first/last picking in
// the no-POP-ID name matcher. A freeform NAMES INDEX row ("Dr. Vanessa
// Tran-Muñoz — Director, OARI") can arrive truncated to "Dr. Tran-Muñoz". A FULL
// honorific+first+last is stripped to first+last and matched normally; a
// truncated honorific+surname (no first name) is NOT identifiable and routes to
// `ambiguous` for brief-stage POP-ID resolution (Row 29) — it never auto-matches
// or auto-appends. NOT "sr" — that's a generational suffix handled by SUFFIX_RE,
// not a leading title.
const HONORIFIC_RE = /^(?:dr|rev|revd|fr|prof|professor|mr|mrs|ms|mx|bishop|rabbi|imam|pastor|deacon|sister|father|mother|elder|hon|sen|rep|gov|mayor|councilmember|councilman|councilwoman|capt|lt|sgt|ofc|det|chief)\.?$/i;

// ENGINE_REPAIR Row 30 (S259) — malformed-name backstop. A new-citizen candidate
// must carry a real first AND last name. A first that is empty or a bare
// honorific token ("Dr.", "Rev.") is the POP-01021 mint vector — the honorific
// captured as the name (First="Dr." / Last="Tran-Muñoz"). Title-only names should
// reach the matcher's `ambiguous` bucket (Row 29), never the appender; this is the
// last-line guard if one slips through. Returns true when the candidate must NOT
// be minted.
function isMalformedCitizenName(first, last) {
  const f = (first || '').trim();
  const l = (last || '').trim();
  if (!f || !l) return true;            // missing first or last
  if (HONORIFIC_RE.test(f)) return true; // honorific-as-first-name
  return false;
}

// Extract structured signals (age, neighborhood, role) from letter footers
// in the published text. Returns a Map<normalizedName, signalRow>. Multiple
// footers for the same name keep the first occurrence — operator can override
// downstream if needed.
function extractLetterFooterSignals(text) {
  const out = new Map();
  if (!text) return out;
  LETTER_FOOTER_RE.lastIndex = 0;
  let m;
  while ((m = LETTER_FOOTER_RE.exec(text)) !== null) {
    const name = m[1].trim();
    const age = parseInt(m[2], 10);
    const neighborhood = (m[3] || '').trim();
    const role = (m[4] || '').trim();
    if (!Number.isFinite(age) || age < 5 || age > 110) continue;
    const key = normalizeFullName(name);
    if (!key || key.split(' ').length < 2) continue;
    if (out.has(key)) continue;
    out.set(key, { name, age, neighborhood, role });
  }
  return out;
}

// Count he/his/him vs she/her in a ±400-character window around each
// occurrence of `fullName`. Returns 'male' | 'female' | null (tie/no signal).
function detectGenderFromPronouns(text, fullName) {
  if (!text || !fullName) return null;
  const escaped = fullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const occRe = new RegExp('\\b' + escaped + '\\b', 'g');
  const malePronoun = /\b(?:he|his|him)\b/gi;
  const femalePronoun = /\b(?:she|her|hers)\b/gi;
  let male = 0;
  let female = 0;
  let m;
  occRe.lastIndex = 0;
  while ((m = occRe.exec(text)) !== null) {
    const lo = Math.max(0, m.index - 400);
    const hi = Math.min(text.length, m.index + fullName.length + 400);
    const window = text.slice(lo, hi);
    const mc = (window.match(malePronoun) || []).length;
    const fc = (window.match(femalePronoun) || []).length;
    male += mc;
    female += fc;
  }
  if (male === 0 && female === 0) return null;
  if (male >= 2 && male > female * 2) return 'male';
  if (female >= 2 && female > male * 2) return 'female';
  return null;  // ambiguous — leave to citizenDerivation default
}

// Enrich a candidate with letter-footer and pronoun signals. Returns the
// candidate (mutated in place) with signal* fields when available.
function enrichCandidateWithProseSignals(candidate, footerMap, fullText) {
  const fullName = candidate.first + ' ' + candidate.last;
  const key = normalizeFullName(fullName);
  const footer = footerMap.get(key);
  if (footer) {
    if (footer.age) candidate.signalAge = footer.age;
    if (footer.neighborhood && !candidate.neighborhood) candidate.signalNeighborhood = footer.neighborhood;
    if (footer.role) candidate.signalRole = footer.role;
  }
  const gender = detectGenderFromPronouns(fullText, fullName);
  if (gender) candidate.signalGender = gender;
  return candidate;
}

// ---------------------------------------------------------------------------
// T7 canon.3 / ADR-0007 §Lookup precedence step 4 — bay-tribune cross-check.
//
// Pre-T7, any NAMES INDEX name with no Sim_Ledger first+last match was
// classified as NEW and appended on --apply. That path caused the S222 C94
// double-classification of Carmen Solis + Roberto Iglesias: both already
// existed in published bay-tribune canon (E93) but had no Sim_Ledger row,
// so ingest re-classified them as NEW POPIDs on every subsequent cycle that
// referenced them — squatter pattern.
//
// T7 splits the candidate set: candidates with a bay-tribune index hit are
// re-routed to `canonDrift` and never appended. Engine-sheet does the
// backfill manually via canon3_backfill_t9.js or similar scripts. The drift
// JSON shape matches the audit script's entry shape (bay_tribune_doc_ids /
// first_edition_seen / suggested_action) for cross-consumer consistency,
// extended with {popid: null, surfacedBy, cycle} per plan §Task 7.
// ---------------------------------------------------------------------------
function partitionCandidatesByBayTribuneIndex(candidates, bayTribuneIndex, cycle) {
  const canonNew = [];
  const canonDrift = [];
  if (!bayTribuneIndex || bayTribuneIndex.size === 0) {
    return { canonNew: candidates.slice(), canonDrift: [] };
  }
  for (const c of candidates) {
    const forms = [];
    if (c.middle) forms.push(c.first + ' ' + c.middle + ' ' + c.last);
    forms.push(c.first + ' ' + c.last);
    let hit = null;
    for (const form of forms) {
      const key = normalizeFullName(form);
      if (key && bayTribuneIndex.has(key)) {
        hit = bayTribuneIndex.get(key);
        break;
      }
    }
    if (hit) {
      const editionsList = Array.from(hit.editions).sort();
      canonDrift.push({
        popid: null,
        name: hit.name || (c.first + ' ' + c.last),
        bay_tribune_doc_ids: editionsList,
        first_edition_seen: hit.firstEdition,
        narrative_role_snippet: (hit.snippets && hit.snippets[0]) || '',
        count: hit.count,
        suggested_action: editionsList.length >= 2 ? 'backfill' : 'investigate',
        surfacedBy: 'post-publish-step-5',
        cycle,
        candidateOrigin: {
          first: c.first,
          last: c.last,
          middle: c.middle || '',
          description: c.description || '',
        },
      });
    } else {
      canonNew.push(c);
    }
  }
  return { canonNew, canonDrift };
}

// ---------------------------------------------------------------------------
// Section finder (reuses pattern from ingestEditionWiki.js)
// ---------------------------------------------------------------------------
function findSection(lines, header, endPatterns) {
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t === header || t.indexOf(header) === 0) {
      start = i + 1;
      while (start < lines.length && /^[=\-─━]+$/.test(lines[start].trim())) start++;
      break;
    }
  }
  if (start < 0) return null;

  let end = lines.length;
  for (let j = start; j < lines.length; j++) {
    for (let ep = 0; ep < endPatterns.length; ep++) {
      if (lines[j].trim().indexOf(endPatterns[ep]) === 0) {
        end = j;
        break;
      }
    }
    if (end !== lines.length) break;
  }
  return lines.slice(start, end);
}

// ---------------------------------------------------------------------------
// NAMES INDEX parser — handles T1 strict + pre-T1 freeform + dispatch flat
// ---------------------------------------------------------------------------
// Three row shapes accepted:
//   T1 strict bullet:    `- POP-00789 | Elias Varek | Founder, Civis Systems`
//   T1 strict flat:      `POP-00537 | Marin Tao | Musician`         (dispatch — no bullet prefix)
//   pre-T1 freeform:     `- Patricia Nolan — Retired teacher, Temescal`
// ID prefix extended POP-only → POP/CUL/BIZ/FAITH per EDITION_PIPELINE.md
// §Per-section content spec (S189 R2 update). CUL-/BIZ-/FAITH- entries flow
// through here for downstream filtering — resolveCitizens routes only POP-
// entries to Simulation_Ledger; non-POP IDs are logged but not appended.
function parseNamesIndex(sectionLines) {
  const out = [];
  if (!sectionLines) return out;

  for (const raw of sectionLines) {
    const line = raw.trim();
    if (!line) continue;
    // Skip pure-separator lines (findSection only filters fully-empty trims).
    if (/^[=\-─━_]+$/.test(line)) continue;
    // Bullet prefix is now optional (dispatch flat-body shape has no leading `-`).
    const stripped = line.replace(/^-\s*/, '');

    // T1 strict: `<PREFIX>-<ID> | Name | Role` (POP/CUL/BIZ/FAITH/etc.)
    const strictMatch = stripped.match(/^([A-Z]+)-([A-Z0-9]+)\s*\|/);
    if (strictMatch) {
      const parts = stripped.split('|').map(p => p.trim());
      out.push({
        popId: parts[0] || null,
        prefix: strictMatch[1],
        fullName: parts[1] || '',
        description: parts[2] || '',
        format: 'strict',
      });
      continue;
    }

    // Pre-T1 freeform: `Name — Description` or `Name - Description`
    const sep = stripped.match(/\s+[—–-]\s+/);
    if (sep) {
      const idx = stripped.indexOf(sep[0]);
      const fullName = stripped.slice(0, idx).trim();
      const description = stripped.slice(idx + sep[0].length).trim();
      if (fullName) {
        out.push({ popId: null, prefix: null, fullName, description, format: 'freeform' });
        continue;
      }
    }

    // Bare name with no description (only when bullet was present — flat-body
    // bare lines without a separator are ambiguous and skipped to avoid noise).
    if (line[0] === '-' && stripped) {
      out.push({ popId: null, prefix: null, fullName: stripped, description: '', format: 'bare' });
    }
  }

  return out;
}

// ---------------------------------------------------------------------------
// Parser sanity check — shared by NAMES INDEX + BUSINESSES NAMED guards
// ---------------------------------------------------------------------------
// S229 engine.24 closed silent-zero on NAMES INDEX via inline guard at
// :880-891. S234 engine.26 generalizes that pattern: any parser-bearing
// section that has non-separator content lines but produced zero entities
// is a format-contract violation, throw with diagnostic carrying the
// section name + line count + sample. CLI callsite catches the throw and
// converts to process.exit(1). Tests assert the throw shape without
// needing process.exit mocking.
//
// `sectionLines` may be null/undefined (no section header in source) or
// an empty array (header present, content empty) — both pass through
// silently. Only fires when content lines > 0 AND parsed count == 0.
// Absence sentinel — a placeholder line that legitimately means "zero entities
// this cycle": "(no new businesses this cycle)", "(none this cycle)", "No new
// citizens named". Real entity rows lead with a capitalized name, never
// "no"/"none", so this never swallows a real row. (S265 ES-3, C98 G-P-C98-1:
// the BUSINESSES NAMED sentinel was counted as a content line → 0 parsed →
// assertParserSanity threw → exit(1) aborted the whole intake incl. 28 parsed
// citizens, every no-new-business cycle.)
function isAbsenceSentinel(line) {
  const t = String(line).trim().replace(/^[-*•]\s*/, '').replace(/^\(/, '');
  return /^(no|none)\b/i.test(t);
}

function assertParserSanity({ sectionName, sectionLines, parsedCount }) {
  if (!sectionLines) return;
  const contentLines = sectionLines.filter(l => {
    const t = l.trim();
    if (!t || /^[=\-─━_]+$/.test(t)) return false;
    if (isAbsenceSentinel(t)) return false;
    return true;
  });
  if (contentLines.length === 0) return;
  if (parsedCount > 0) return;
  const sample = contentLines[0].trim();
  throw new Error(sectionName + ' section had ' + contentLines.length +
    ' non-empty content lines but parser extracted 0 entities. ' +
    'Sample line: "' + sample + '"');
}

// ---------------------------------------------------------------------------
// BUSINESSES NAMED parser — strict pipe-format, bullet prefix optional
// ---------------------------------------------------------------------------
// S229 engine.24 coupling fix (G-P37 root cause): bullet prefix REQUIRED
// pre-S229 caused C94 to silently drop all 4 published BUSINESSES NAMED
// rows (canonical exemplar + C94 published form are flat, no bullet).
// Loosened to mirror NAMES INDEX parser at line 156 — strip optional `-`
// prefix then split on pipe. Skip blank + separator lines.
function parseBusinessesNamed(sectionLines) {
  const out = [];
  if (!sectionLines) return out;

  for (const raw of sectionLines) {
    const line = raw.trim();
    if (!line) continue;
    if (/^[=\-─━_]+$/.test(line)) continue;
    const stripped = line.replace(/^-\s*/, '');
    if (stripped.indexOf('|') < 0) continue;

    const parts = stripped.split('|').map(p => p.trim());
    out.push({
      bizId: parts[0] || '',
      name: parts[1] || '',
      sector: parts[2] || '',
      neighborhood: parts[3] || '',
    });
  }

  return out;
}

// ---------------------------------------------------------------------------
// INTAKE block parser (pipeline.45, 2026-08-05) — narrator-era editions carry
// per-article `## INTAKE` claim registers instead of a single NAMES INDEX.
// Line grammar (docs/plans/2026-08-04-newsroom-canon-flow.md §Phase 1 spec —
// note the field ORDER is name-first, the inverse of NAMES INDEX):
//   NAMES: Lucia Polito | POP-00654 | quoted-source
//   BIZ: Rico's Auto | BIZ-0112 | mentioned
// Every INTAKE section in the file contributes; rows dedup by ID-else-name.
// Output mirrors parseNamesIndex/parseBusinessesNamed shapes so downstream
// (resolveCitizens routing, usage rows) is untouched.
// ---------------------------------------------------------------------------
function parseIntakeBlocks(lines) {
  const citizens = [];
  const businesses = [];
  const seenC = new Set();
  const seenB = new Set();
  let inBlock = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (/^##\s+INTAKE\s*$/.test(line)) { inBlock = true; continue; }
    if (inBlock && (/^##\s/.test(line) || /^={3,}/.test(line) || /^By\s/.test(line))) inBlock = false;
    if (!inBlock) continue;
    const m = line.match(/^(NAMES|BIZ):\s*(.+)$/);
    if (!m) continue;
    const parts = m[2].split('|').map(p => p.trim());
    const key = String(parts[1] || parts[0] || '').toUpperCase();
    if (!key) continue;
    if (m[1] === 'NAMES') {
      if (seenC.has(key)) continue;
      seenC.add(key);
      citizens.push({
        popId: parts[1] || null,
        prefix: parts[1] ? parts[1].split('-')[0] : null,
        fullName: parts[0] || '',
        description: parts[2] || '',
        format: parts[1] ? 'strict' : 'freeform',
      });
    } else {
      if (seenB.has(key)) continue;
      seenB.add(key);
      businesses.push({
        bizId: parts[1] || 'NEW',
        name: parts[0] || '',
        sector: '',
        neighborhood: '',
      });
    }
  }
  return { citizens, businesses };
}

// ---------------------------------------------------------------------------
// Cycle resolution from filename (edition only)
// ---------------------------------------------------------------------------
function extractCycleFromFilename(filename) {
  const m = filename.match(/edition[_-](\d+)/i);
  return m ? parseInt(m[1], 10) : null;
}

// ---------------------------------------------------------------------------
// Sheet auth helper
// ---------------------------------------------------------------------------
function getSheets(scopes) {
  const auth = new google.auth.GoogleAuth({
    keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS,
    scopes: scopes || ['https://www.googleapis.com/auth/spreadsheets'],
  });
  return google.sheets({ version: 'v4', auth });
}

// ---------------------------------------------------------------------------
// Resolve citizens against Simulation_Ledger
// ---------------------------------------------------------------------------
async function resolveCitizens(parsed, sheetsClient, sheetId) {
  const res = await sheetsClient.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: 'Simulation_Ledger!A1:AU',
  });
  const rows = res.data.values || [];
  const headers = rows[0] || [];
  const data = rows.slice(1);

  const popIdIdx = 0;  // POPID col A
  const firstIdx = headers.indexOf('First');
  const lastIdx = headers.indexOf('Last');

  // Build lookup tables
  const byPopId = new Map();
  const byFirstLast = new Map();
  const byLast = new Map();  // G-P-C97-1: normalized last name → [{pop,row}] for honorific+truncation anchoring
  let maxPopNum = 0;

  for (const row of data) {
    const pop = (row[popIdIdx] || '').trim();
    const first = (row[firstIdx] || '').trim();
    const last = (row[lastIdx] || '').trim();
    if (pop) {
      byPopId.set(pop, { row, first, last });
      const m = pop.match(/^POP-(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxPopNum) maxPopNum = n;
      }
    }
    if (first && last) {
      const key = (first + ' ' + last).toLowerCase();
      if (byFirstLast.has(key)) {
        byFirstLast.get(key).push({ pop, row });
      } else {
        byFirstLast.set(key, [{ pop, row }]);
      }
      const lastKey = last.toLowerCase();
      if (byLast.has(lastKey)) byLast.get(lastKey).push({ pop, row });
      else byLast.set(lastKey, [{ pop, row }]);
    }
  }

  const matched = [];
  const phantom = [];
  const ambiguous = [];
  const candidates = [];
  const culturalOnly = [];  // Non-POP IDs (CUL-/BIZ-/FAITH-) — logged, not appended to Sim_Ledger

  for (const entry of parsed) {
    // Route non-POP prefixed entries away from Sim_Ledger. CUL- entries live
    // in wd-cultural; BIZ- belong in Business_Ledger (parsed separately by
    // BUSINESSES NAMED). FAITH- → Faith_Organizations. Engine-sheet downstream
    // (E6 buildCulturalCards) refreshes wd-cultural for CUL- entries.
    if (entry.prefix && entry.prefix !== 'POP') {
      culturalOnly.push({
        id: entry.popId,
        prefix: entry.prefix,
        fullName: entry.fullName,
        description: entry.description,
      });
      continue;
    }

    if (entry.popId) {
      // T11 — apply name-scoped POPID alias before lookup. Resolves
      // cross-layer legacy IDs (e.g. POP-00020 Aitken from player-truesource
      // → canonical POP-00003) without contaminating live rows that occupy
      // the alias key for a different citizen.
      const lookupPopId = resolvePopIdAlias(entry.popId, entry.fullName);
      const hit = byPopId.get(lookupPopId);
      if (!hit) {
        phantom.push({ popId: entry.popId, fullName: entry.fullName, reason: 'POP-ID not in ledger' });
        continue;
      }
      // Verify name match (warn on drift; do not overwrite)
      const ledgerName = (hit.first + ' ' + hit.last).trim();
      const driftWarning = ledgerName.toLowerCase() !== entry.fullName.toLowerCase()
        ? `name drift: ledger "${ledgerName}" vs index "${entry.fullName}"`
        : null;
      // Surface aliased POPIDs as the canonical one so downstream consumers
      // (citizen cards, briefs) reference the live row, not the legacy ID.
      matched.push({
        popId: lookupPopId,
        sourcePopId: lookupPopId !== entry.popId ? entry.popId : undefined,
        fullName: entry.fullName,
        driftWarning,
      });
    } else {
      // Lookup by First+Last
      const tokens = entry.fullName.split(/\s+/).filter(Boolean);
      if (tokens.length < 2) {
        ambiguous.push({ fullName: entry.fullName, reason: 'single-token name; cannot match' });
        continue;
      }
      // Strip trailing generational suffix (Sr., Jr., II, III, IV) before
      // first/last/middle picking so "Calvin Reeves Sr." resolves
      // first=Calvin, last=Reeves (not last=Sr., middle=Reeves). Suffix is
      // appended back to `last` for new-citizen candidate rows so display
      // and ledger stay aligned; lookup key uses the stripped form so an
      // existing "Calvin Reeves" row matches a "Calvin Reeves Sr." input.
      const SUFFIX_RE = /^(?:sr|jr|ii|iii|iv)\.?$/i;
      const nameTokens = [...tokens];
      let suffix = '';
      if (nameTokens.length >= 3 && SUFFIX_RE.test(nameTokens[nameTokens.length - 1])) {
        suffix = nameTokens.pop();
      }
      // G-P-C97-1: strip leading honorific/title tokens so "Dr. Vanessa
      // Tran-Muñoz" → Vanessa Tran-Muñoz, and a TRUNCATED "Dr. Tran-Muñoz" →
      // bare "Tran-Muñoz" (handled by the last-name anchor below).
      let strippedHonorific = false;
      while (nameTokens.length >= 2 && HONORIFIC_RE.test(nameTokens[0])) {
        nameTokens.shift();
        strippedHonorific = true;
      }

      if (nameTokens.length === 1) {
        // Only a surname survives — honorific + truncated name with NO first
        // name (e.g. "Dr. Tran-Muñoz"). ENGINE_REPAIR Row 29 (S259): a
        // title-only name is not identifiable, and a UNIQUE surname match is
        // NOT sufficient corroboration to resolve it. The prior code
        // auto-resolved on a unique surname (`matched.push`); that is the
        // false-positive vector — it would link "Dr. Treary" to the one Treary
        // row regardless of who actually signed, and on a malformed row like
        // POP-01021 (First="Dr." Last="Tran-Muñoz") it self-anchors. The
        // incoming entry carries no first name / role / neighborhood to
        // corroborate against the candidate row, so there is nothing to gate a
        // safe auto-match on. NEVER auto-match and NEVER auto-append a bare
        // honorific+surname: route to ambiguous with the surname-match
        // candidates so the POP-ID is resolved at the brief stage, not here.
        if (!strippedHonorific) {
          ambiguous.push({ fullName: entry.fullName, reason: 'single-token name; cannot match' });
          continue;
        }
        const lastHits = byLast.get(nameTokens[0].toLowerCase()) || [];
        ambiguous.push({
          fullName: entry.fullName,
          reason: lastHits.length
            ? 'honorific + bare surname (no first name) — ' + lastHits.length + ' surname match(es); insufficient to identify, resolve POP-ID at brief, do not auto-match (Row 29)'
            : 'honorific + bare surname, no ledger surname match — resolve POP-ID at brief, not auto-append',
          popIds: lastHits.map(h => h.pop),
        });
        continue;
      }

      const first = nameTokens[0];
      const lastBare = nameTokens[nameTokens.length - 1];
      const middle = nameTokens.length > 2 ? nameTokens.slice(1, -1).join(' ') : '';
      const key = (first + ' ' + lastBare).toLowerCase();
      const hits = byFirstLast.get(key);
      if (!hits || hits.length === 0) {
        const last = suffix ? `${lastBare} ${suffix}` : lastBare;
        candidates.push({ fullName: entry.fullName, first, last, middle, description: entry.description });
      } else if (hits.length === 1) {
        matched.push({ popId: hits[0].pop, fullName: entry.fullName, resolved: true });
      } else {
        ambiguous.push({ fullName: entry.fullName, reason: hits.length + ' citizens share this name', popIds: hits.map(h => h.pop) });
      }
    }
  }

  // headers/rows/maxPopNum retained for backward compat + the console POPID
  // hint; the citizen write path (engine.51 T8) no longer consumes them —
  // the engine assigns POPIDs at mint.
  return { headers, matched, phantom, ambiguous, candidates, culturalOnly, maxPopNum, rows };
}

// ---------------------------------------------------------------------------
// A new business lands in one of the tracked hoods (builder 2026-11-21: "We have 22 hoods, limited
// amount of businesses, why are any in a sub hood no one tracks?"). Built from the live Neighborhood_Map
// rows: a hood is itself; a ChildAreas name becomes its parent hood; 'City-wide' stays (the city
// institutions, which the engine reads by that label); anything else, or blank, is null — refused.
// Shared with processBusinessIntake.js, the other path that adds business rows.
// ---------------------------------------------------------------------------
function buildTrackedHoodResolver(mapRows) {
  const byKey = {};
  for (const r of mapRows || []) {
    const hood = String((r && r.Neighborhood) || '').trim();
    if (!hood) continue;
    byKey[hood.toLowerCase()] = hood;
  }
  for (const r of mapRows || []) {
    const hood = String((r && r.Neighborhood) || '').trim();
    if (!hood) continue;
    for (const child of String((r && r.ChildAreas) || '').split(',')) {
      const ck = child.trim().toLowerCase();
      if (ck && !byKey[ck]) byKey[ck] = hood;   // a hood is never a child; first parent wins (as the engine's loader)
    }
  }
  if (!Object.keys(byKey).length) throw new Error('Neighborhood_Map read gave no hoods — refusing to place any business');
  return function resolveTrackedHood(name) {
    const k = String(name || '').trim().toLowerCase();
    if (!k) return null;
    if (k === 'city-wide') return 'City-wide';
    return byKey[k] || null;
  };
}

// ---------------------------------------------------------------------------
// Resolve businesses against Business_Ledger
// ---------------------------------------------------------------------------
async function resolveBusinesses(parsed, sheetsClient, sheetId) {
  const mapRes = await sheetsClient.spreadsheets.values.get({ spreadsheetId: sheetId, range: 'Neighborhood_Map' });
  const mapVals = mapRes.data.values || [];
  const mapHead = (mapVals[0] || []).map(h => String(h).trim());
  const iMapHood = mapHead.indexOf('Neighborhood'), iMapChild = mapHead.indexOf('ChildAreas');
  if (iMapHood < 0 || iMapChild < 0) throw new Error('Neighborhood_Map has no Neighborhood / ChildAreas column');
  const resolveHood = buildTrackedHoodResolver(mapVals.slice(1).map(r => ({ Neighborhood: r[iMapHood], ChildAreas: r[iMapChild] })));

  const res = await sheetsClient.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: 'Business_Ledger!A1:I',
  });
  const rows = res.data.values || [];
  const data = rows.slice(1);

  const byBizId = new Map();
  const byName = new Map();
  let maxBizNum = 0;

  for (const row of data) {
    const id = (row[0] || '').trim();
    const name = (row[1] || '').trim();
    if (id) {
      byBizId.set(id, { row, name });
      const m = id.match(/^BIZ-(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxBizNum) maxBizNum = n;
      }
    }
    if (name) byName.set(name.toLowerCase(), { id, row });
  }

  // pipeline.131 Cut 4 — a program is not a business. Community_Programs names, read live through the
  // same client; a name that is neither a BIZ-id nor a Business_Ledger name but IS a program never
  // queues as a new business row. Read fails / tab missing / no Name column → no list, path as before.
  const programByName = new Map();
  try {
    const progRes = await sheetsClient.spreadsheets.values.get({ spreadsheetId: sheetId, range: 'Community_Programs' });
    const progVals = (progRes && progRes.data && progRes.data.values) || [];
    const progHead = (progVals[0] || []).map(h => String(h).trim());
    const iProgName = progHead.indexOf('Name'), iProgId = progHead.indexOf('Program_ID');
    if (iProgName < 0) {
      console.warn('[programs] Community_Programs has no Name column — program guard off this run');
    } else {
      for (const r of progVals.slice(1)) {
        const pn = String(r[iProgName] || '').trim();
        if (pn) programByName.set(pn.toLowerCase(), iProgId >= 0 ? String(r[iProgId] || '').trim() : '');
      }
    }
  } catch (e) {
    console.warn('[programs] Community_Programs read failed (' + (e && e.message) + ') — program guard off this run');
  }

  const matched = [];
  const candidates = [];
  const mismatches = [];

  for (const entry of parsed) {
    const id = entry.bizId;
    if (id && id !== 'NEW' && id.match(/^BIZ-\d+$/)) {
      const hit = byBizId.get(id);
      if (!hit) {
        mismatches.push({ bizId: id, name: entry.name, reason: 'BIZ-ID not in ledger' });
        continue;
      }
      const driftWarning = hit.name.toLowerCase() !== entry.name.toLowerCase()
        ? `name drift: ledger "${hit.name}" vs index "${entry.name}"`
        : null;
      matched.push({ bizId: id, name: entry.name, driftWarning });
    } else {
      // NEW or unrecognized — check by name first
      const nameHit = byName.get(entry.name.toLowerCase());
      if (nameHit) {
        matched.push({ bizId: nameHit.id, name: entry.name, resolvedByName: true });
      } else {
        // Cut 4: only here — an explicit BIZ-id or a Business_Ledger name hit already matched above
        // (BIZ-00098 "Oakland Youth Apprenticeship Pipeline" is also PRG-008 and stays a business).
        if (programByName.has(entry.name.trim().toLowerCase())) {
          mismatches.push({ bizId: id || 'NEW', name: entry.name, reason: 'a Community_Programs program — not a business' });
          continue;
        }
        const hood = resolveHood(entry.neighborhood);
        if (!hood) {
          mismatches.push({ bizId: id || 'NEW', name: entry.name, reason: 'hood "' + (entry.neighborhood || '') + '" is not a tracked hood — not added' });
          continue;
        }
        candidates.push({ name: entry.name, sector: entry.sector, neighborhood: hood });
      }
    }
  }

  return { matched, candidates, mismatches, maxBizNum };
}

// ---------------------------------------------------------------------------
// Append rows + verify
// ---------------------------------------------------------------------------
// engine.51 T8 (S305): assemble lean Intake rows for genuinely-NEW citizens only.
// Emits First/Last/Notes — Age/Neighborhood/RoleType/Category/Family/IntakeStatus
// stay blank so the engine (processIntake_) does all deterministic completion +
// POPID mint next cycle.
//
// Existing citizens are deliberately NOT emitted as bump rows: the cycle-path
// media-usage engine (`processMediaUsage_`, phase05 processAdvancementIntake.js)
// already bumps SL.UsageCount for citizens named in the media room via
// Citizen_Media_Usage, using the same S302 normalized matcher. The published
// edition is compiled from that same paste, so re-emitting existing names here
// would double-count UsageCount and inflate fame. Existing-citizen usage stays
// owned upstream; T8's job is the new-citizen mint front door.
function buildIntakeRows(newCandidates, type, cycle) {
  const label = type === 'edition' ? 'Edition' : type;
  const provenance = label + ' C' + cycle;
  const rows = [];

  for (const c of newCandidates) {
    // Story-established signals ride in Notes as provenance (never causal
    // columns) so the operator/engine can see what the edition established.
    const footer = [];
    if (c.signalAge) footer.push('age ' + c.signalAge);
    if (c.signalNeighborhood) footer.push(c.signalNeighborhood);
    if (c.signalRole) footer.push(c.signalRole);
    let notes = provenance + (c.description ? ': ' + c.description : '');
    if (footer.length) notes += ' [footer: ' + footer.join(', ') + ']';
    rows.push({ kind: 'new', first: c.first, last: c.last, notes: notes });
  }

  return rows;
}

// ---------------------------------------------------------------------------
// Append lean Intake rows + verify by readback
// ---------------------------------------------------------------------------
async function appendIntakeRows(intakeRows, sheetsClient, sheetId) {
  if (intakeRows.length === 0) return [];

  // Lean 9-col Intake schema: First | Last | Age | Neighborhood | RoleType |
  // Category | Family | Notes | IntakeStatus. T8 fills First/Last/Notes only.
  const values = intakeRows.map(r => [
    r.first || '', r.last || '', '', '', '', '', '', r.notes || '', '',
  ]);

  await sheetsClient.spreadsheets.values.append({
    spreadsheetId: sheetId,
    range: "'Intake'!A:A", // infrastructure.22: anchor on column A (G-EC70 class)
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: values },
  });

  // Verify by readback of the tail (First/Last).
  const verifyRes = await sheetsClient.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: 'Intake!A1:B',
  });
  const allRows = verifyRes.data.values || [];
  const lastRows = allRows.slice(-intakeRows.length);
  const verified = [];
  for (let i = 0; i < intakeRows.length; i++) {
    const row = lastRows[i] || [];
    verified.push({
      kind: intakeRows[i].kind,
      first: row[0] || '',
      last: row[1] || '',
      expectedFirst: intakeRows[i].first,
      ok: (row[0] || '') === (intakeRows[i].first || '') && (row[1] || '') === (intakeRows[i].last || ''),
    });
  }
  return verified;
}

// S336 (employment-living-system Task 8): sector-median economic seed so a
// minted business is born alive. Classes and scales generalise Task 1's
// hand-filled shapes (cafe ~11 staff/$720k, retail ~4/$380k, faith small-staff/
// contributions, professional firm ~26/$6M+). Growth_Rate is the sheet's
// percent-integer convention (live range 0-40, median 8). First keyword hit
// wins; the fallback is a small neighborhood business, never a blank.
const SECTOR_ECON_SEEDS = [
  [/faith|church|temple|mosque|synagogue|congregation|ministry|parish/i, { emp: 8, sal: 52000, rev: 600000, growth: 2 }],
  [/retail|shop|store|boutique|grocery/i, { emp: 4, sal: 42000, rev: 380000, growth: 2 }], // before food: "Retail & Food" is a shop, not a kitchen
  [/cafe|coffee|bakery|restaurant|dining|diner|food|bar\b|pubs?\b|brewery|lounge|nightlife|club|market/i, { emp: 11, sal: 48000, rev: 720000, growth: 3 }],
  [/clinic|health|medical|dental|care/i, { emp: 38, sal: 85000, rev: 4000000, growth: 3 }],
  [/tech|software|systems|data|lab|research|analytics|platform/i, { emp: 45, sal: 120000, rev: 9000000, growth: 8 }],
  [/architect|law|legal|consult|account|firm|agency|professional|insurance|finance/i, { emp: 26, sal: 95000, rev: 6200000, growth: 4 }],
  [/construction|contractor|builder/i, { emp: 30, sal: 80000, rev: 8000000, growth: 5 }],
  [/gallery|theater|theatre|studio|music|venue|arts|entertainment|media|journal/i, { emp: 9, sal: 55000, rev: 800000, growth: 3 }],
  [/school|education|academy|tutoring/i, { emp: 15, sal: 62000, rev: 1200000, growth: 2 }]
];
function economicSeedForSector(sector) {
  const s = String(sector || '');
  for (const [re, seed] of SECTOR_ECON_SEEDS) if (re.test(s)) return seed;
  return { emp: 6, sal: 45000, rev: 500000, growth: 2 }; // small neighborhood business
}

async function appendBusinesses(candidates, maxBizNum, sheetsClient, sheetId) {
  if (candidates.length === 0) return [];

  // engine.96 allocator contract: next = max(highWater, activeSheetMax) + 1.
  // The active scan alone (maxBizNum) breaks once rows move to
  // Business_Archive; the World_Config mark is monotonic over every ID
  // that was ever active. Lazy require: only the mint path pays for it.
  const libSheets = require('../lib/sheets');
  const hw = await libSheets.getBizIdHighWater();
  if (hw.value === null) console.warn('[bizId] World_Config bizIdHighWater missing — will self-seed on write-back');
  const startNum = Math.max(hw.value || 0, maxBizNum) + 1;

  const rowsToAppend = [];
  const bizIds = [];

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const bizNum = startNum + i;
    const bizId = 'BIZ-' + String(bizNum).padStart(5, '0');
    bizIds.push(bizId);
    // Cols A-I: BIZ_ID, Name, Sector, Neighborhood, Employee_Count, Avg_Salary, Annual_Revenue, Growth_Rate, Key_Personnel
    // S336 Task 8: E-H seeded from the sector table — minted businesses are born
    // economically alive. Key_Personnel stays blank by design.
    const econ = economicSeedForSector(c.sector);
    rowsToAppend.push([bizId, c.name, c.sector, c.neighborhood, econ.emp, econ.sal, econ.rev, econ.growth, '']);
  }

  await sheetsClient.spreadsheets.values.append({
    spreadsheetId: sheetId,
    range: "'Business_Ledger'!A:A", // infrastructure.22
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: rowsToAppend },
  });

  const verifyRes = await sheetsClient.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: 'Business_Ledger!A1:D',
  });
  const allRows = verifyRes.data.values || [];
  const lastRows = allRows.slice(-candidates.length);
  const verified = [];
  for (let i = 0; i < candidates.length; i++) {
    const row = lastRows[i] || [];
    verified.push({
      bizId: row[0] || '',
      name: row[1] || '',
      expected: bizIds[i],
      ok: row[0] === bizIds[i],
    });
  }

  // engine.96: persist the high-water mark after the batch lands.
  await libSheets.setBizIdHighWater(startNum + candidates.length - 1);

  return verified;
}

// ---------------------------------------------------------------------------
// engine.88 (S339) — journalist usage→tier→fame, publish-side weight
// ---------------------------------------------------------------------------
// Edition selection weights higher (Mike-direct, headless-newsroom plan
// "What's left" #3): every byline-bearing article in a PUBLISHED edition earns
// its author one Citizen_Media_Usage row, UsageType 'byline-published', on top
// of the 'byline-landed' row cron-desk-run.js wrote at gate-pass. Phase 5
// processMediaUsage_ counts both into SL.UsageCount; the existing 3/6/9 tier
// bars + engine.69 decay are the fame curve — no new math.
//
// Source of truth: the edition's ARTICLE TABLE (slot|section|reporter|headline)
// via lib/editionParser.parseArticleTable — tolerant of legacy shapes, no
// full-contract enforcement. Reporters resolve exact-match against
// Simulation_Ledger First+Last (normalized); unresolved/ambiguous names are
// reported, never minted. Idempotent on (CitizenName, 'byline-published',
// Context) so an ingest re-run never double-counts. Rows are header-mapped
// against the live Citizen_Media_Usage headers, robust to column order.
// Byline aliases — formal print names that differ from the SL First+Last row.
// Keys are normalizeFullName() output; values are the SL-canonical full name.
// (Distinct from POPID_ALIASES above, which is POPID-scoped.)
const BYLINE_ALIASES = {
  'margaret corliss': 'Mags Corliss',
};

async function processBylinePublished(fullPath, type, cycle, sheetsClient, sheetId, apply) {
  const out = {
    eligible: type === 'edition', articles: 0,
    resolved: [], unresolved: [], ambiguous: [],
    duplicates: 0, appended: 0, verified: null, parserNote: null,
  };
  if (!out.eligible) { out.parserNote = 'type ' + type + ' — byline credit is edition-only'; return out; }

  let table;
  try {
    const editionParser = require('../lib/editionParser');
    table = editionParser.parseArticleTable(fs.readFileSync(fullPath, 'utf8'));
  } catch (e) { out.parserNote = 'ARTICLE TABLE parse failed: ' + e.message; return out; }
  if (!table.present || !table.rows.length) { out.parserNote = 'no ARTICLE TABLE found'; return out; }

  // One credit per article row that names a reporter.
  const credits = [];
  for (const r of table.rows) {
    const reporter = String(r.reporter || '').trim().replace(/^by\s+/i, '').split('|')[0].trim();
    const headline = String(r.headline || '').trim();
    if (!reporter) continue;
    const slot = r.slot ? String(r.slot).toUpperCase() + ': ' : '';
    credits.push({ reporter, context: 'E' + cycle + ' ' + slot + headline.slice(0, 80) });
  }
  out.articles = credits.length;
  if (!credits.length) { out.parserNote = 'ARTICLE TABLE has no reporter cells'; return out; }

  // Resolve reporters against SL First+Last — exact normalized full name only.
  const slRes = await sheetsClient.spreadsheets.values.get({
    spreadsheetId: sheetId, range: 'Simulation_Ledger!A1:AU',
  });
  const slRows = slRes.data.values || [];
  const slHeaders = slRows[0] || [];
  const iF = slHeaders.indexOf('First'), iL = slHeaders.indexOf('Last');
  const byName = new Map();   // normalized full name -> { canonical, hits }
  for (const row of slRows.slice(1)) {
    const canonical = (String(row[iF] || '').trim() + ' ' + String(row[iL] || '').trim()).trim();
    if (!canonical) continue;
    const key = normalizeFullName(canonical);
    const entry = byName.get(key);
    if (entry) entry.hits++;
    else byName.set(key, { canonical, hits: 1 });
  }

  // Dedup against existing byline-published rows (idempotent re-run).
  const cmuRes = await sheetsClient.spreadsheets.values.get({
    spreadsheetId: sheetId, range: 'Citizen_Media_Usage!A1:ZZ',
  });
  const { modelFreeStem } = require('../lib/mags');
  const cmu = cmuRes.data.values || [];
  const ch = cmu[0] || [];
  const cN = ch.indexOf('CitizenName'), cT = ch.indexOf('UsageType'), cC = ch.indexOf('Context');
  if (cN < 0 || cT < 0 || cC < 0) {
    out.parserNote = 'Citizen_Media_Usage headers missing CitizenName/UsageType/Context — no rows written';
    return out;
  }
  const existingKeys = new Set(cmu.slice(1)
    .filter(r => String(r[cT] || '').trim() === 'byline-published')
    .map(r => String(r[cN] || '').trim() + '|' + modelFreeStem(String(r[cC] || '').trim())));   // pipeline.99: both forms match

  const plannedKeys = [];
  const plannedRows = [];
  for (const c of credits) {
    const norm = normalizeFullName(c.reporter);
    const hit = byName.get(BYLINE_ALIASES[norm] ? normalizeFullName(BYLINE_ALIASES[norm]) : norm);
    if (!hit) { out.unresolved.push(c.reporter); continue; }
    if (hit.hits > 1) { out.ambiguous.push(c.reporter); continue; }
    const key = hit.canonical + '|' + modelFreeStem(c.context);
    if (existingKeys.has(key) || plannedKeys.includes(key)) { out.duplicates++; continue; }
    plannedKeys.push(key);
    out.resolved.push({ citizen: hit.canonical, context: c.context });
    plannedRows.push(ch.map(col => {
      switch (String(col).trim()) {
        case 'Timestamp':   return 'C' + cycle;       // sim clock, never Gregorian
        case 'Cycle':       return String(cycle);
        case 'CitizenName': return hit.canonical;
        case 'UsageType':   return 'byline-published';
        case 'Context':     return modelFreeStem(c.context);
        case 'Reporter':    return hit.canonical;
        default:            return '';
      }
    }));
  }

  if (apply && plannedRows.length) {
    await sheetsClient.spreadsheets.values.append({
      spreadsheetId: sheetId,
      range: "'Citizen_Media_Usage'!A:A", // infrastructure.22
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: plannedRows },
    });
    out.appended = plannedRows.length;
    // Verify by readback: every planned key must now exist in the tab.
    const verifyRes = await sheetsClient.spreadsheets.values.get({
      spreadsheetId: sheetId, range: 'Citizen_Media_Usage!A1:ZZ',
    });
    const after = verifyRes.data.values || [];
    const afterKeys = new Set(after.slice(1)
      .filter(r => String(r[cT] || '').trim() === 'byline-published')
      .map(r => String(r[cN] || '').trim() + '|' + String(r[cC] || '').trim()));
    out.verified = plannedKeys.every(k => afterKeys.has(k));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const dryRun = !apply;
  const type = parseType();
  const cycleFlag = parseCycleFlag();

  // First positional that isn't a flag value (skip --type/--cycle's value)
  let sourcePath = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('--')) continue;
    const prev = args[i - 1];
    if (prev === '--type' || prev === '--cycle') continue;
    sourcePath = a;
    break;
  }

  if (!sourcePath) {
    console.log('Usage: node scripts/ingestPublishedEntities.js <source.txt> [--type <type>] [--cycle N] [--dry-run|--apply]');
    process.exit(1);
  }

  const fullPath = path.resolve(sourcePath);
  if (!fs.existsSync(fullPath)) {
    console.error('[ERROR] File not found: ' + fullPath);
    process.exit(1);
  }

  // Cycle resolution
  let cycle = cycleFlag;
  if (cycle === null) {
    if (type === 'edition') cycle = extractCycleFromFilename(path.basename(fullPath));
    if (cycle === null) {
      console.error('[ERROR] --cycle is required for --type ' + type + ' (no fallback extraction).');
      process.exit(1);
    }
  }

  const slug = deriveSlug(fullPath, type, cycle);
  const sheetId = process.env.GODWORLD_SHEET_ID;
  if (!sheetId) {
    console.error('[ERROR] GODWORLD_SHEET_ID not set in env');
    process.exit(1);
  }

  console.log('=== ingestPublishedEntities ===');
  console.log('[METADATA] ' + JSON.stringify({
    type,
    cycle,
    slug,
    source: path.basename(fullPath),
    mode: dryRun ? 'DRY-RUN' : 'APPLY',
  }, null, 2));
  console.log('---');

  // Parse
  const text = fs.readFileSync(fullPath, 'utf8');
  const lines = text.split('\n');
  const namesSection = findSection(lines, 'NAMES INDEX', ['CITIZEN USAGE LOG', 'BUSINESSES NAMED', 'ARTICLE TABLE', 'STORYLINES UPDATED', 'CONTINUITY NOTES', 'COMING NEXT', 'END EDITION', '---']);
  const bizSection = findSection(lines, 'BUSINESSES NAMED', ['ARTICLE TABLE', 'STORYLINES UPDATED', 'CONTINUITY NOTES', 'COMING NEXT', 'END EDITION', '---']);

  let parsedCitizens = parseNamesIndex(namesSection);
  let parsedBusinesses = parseBusinessesNamed(bizSection);
  let fallbackUsed = false;

  // S197 BUNDLE-A — CITIZEN USAGE LOG fallback. Pre-S197 editions (and any
  // future cycle that skipped the /write-edition Step 3a inject) emit the
  // rich-prose CITIZEN USAGE LOG without strict NAMES INDEX / BUSINESSES NAMED.
  // Without this fallback, ingest silently no-ops and new entities are
  // dropped from canonical sheets (G-W19 / G-P6 / G-P8 / G-P9). The fallback
  // derives strict-shape rows from the rich CUL via the shared library.
  if (parsedCitizens.length === 0 && parsedBusinesses.length === 0) {
    const culRange = formatContract.findSectionRange(lines, 'CITIZEN USAGE LOG',
      formatContract.FOOTER_HEADERS.filter(h => h !== 'CITIZEN USAGE LOG'));
    if (culRange) {
      const culLines = lines.slice(culRange.startBody, culRange.end);
      const fallback = formatContract.parseCitizenUsageLog(culLines);
      if (fallback.citizens.length > 0 || fallback.businesses.length > 0 || fallback.faithOrgs.length > 0) {
        parsedCitizens = fallback.citizens.map(c => ({
          popId: c.popId,
          prefix: c.popId ? c.popId.split('-')[0] : null,
          fullName: c.fullName,
          description: c.role || '',
          format: c.popId ? 'strict' : 'freeform',
        }));
        // Faith orgs surface as FAITH- prefixed rows in NAMES INDEX; downstream
        // resolveCitizens routes them to culturalOnly (not Sim_Ledger).
        for (const f of fallback.faithOrgs) {
          parsedCitizens.push({
            popId: 'FAITH-NEW',
            prefix: 'FAITH',
            fullName: f.name,
            description: 'Faith Org',
            format: 'strict',
          });
        }
        parsedBusinesses = fallback.businesses.map(b => ({
          bizId: 'NEW',
          name: b.name,
          sector: '',
          neighborhood: '',
        }));
        fallbackUsed = true;
        console.log('[FALLBACK] NAMES INDEX + BUSINESSES NAMED missing; derived from CITIZEN USAGE LOG.');
        console.log('  Recommend: run `node scripts/emitFormatContractSections.js ' +
          path.basename(fullPath) + ' --inject` to add strict sections (idempotent).');
      }
    }
  }

  // pipeline.45 (2026-08-05) — merge per-article INTAKE blocks. Narrator-era
  // editions carry these instead of (or alongside) the footer sections; merge
  // additively with ID-else-name dedup so mixed-format files never double-mint.
  const intakeParsed = parseIntakeBlocks(lines);
  if (intakeParsed.citizens.length || intakeParsed.businesses.length) {
    const keyC = c => String(c.popId || c.fullName || '').toUpperCase();
    const keyB = b => String((b.bizId && b.bizId !== 'NEW') ? b.bizId : b.name || '').toUpperCase();
    const haveC = new Set(parsedCitizens.map(keyC));
    const haveB = new Set(parsedBusinesses.map(keyB));
    let addedC = 0, addedB = 0;
    for (const c of intakeParsed.citizens) if (!haveC.has(keyC(c))) { parsedCitizens.push(c); addedC++; }
    for (const b of intakeParsed.businesses) if (!haveB.has(keyB(b))) { parsedBusinesses.push(b); addedB++; }
    console.log('[INTAKE] merged ' + addedC + ' citizen + ' + addedB + ' business row(s) from per-article INTAKE blocks.');
  }

  console.log(`Parsed: ${parsedCitizens.length} citizen rows, ${parsedBusinesses.length} business rows` +
    (fallbackUsed ? ' (via CUL fallback)' : ''));
  if (!namesSection && !fallbackUsed) console.log('  (no NAMES INDEX section in source)');
  if (!bizSection && !fallbackUsed) console.log('  (no BUSINESSES NAMED section in source)');
  console.log('');

  // Fail-loud sanity check: section had non-empty content lines but parser
  // extracted zero entities. Closes gap-log finding #9 (NAMES INDEX) + S231
  // G-S5 (BUSINESSES NAMED) at script level. Counts only non-separator
  // content lines so legitimate pure-atmosphere artifact sections (header
  // + separator only) still pass through silently. Helper throws on
  // violation; this site converts the throw to a process.exit(1) preserving
  // pre-refactor exit-code behavior + CLI diagnostic format.
  try {
    assertParserSanity({
      sectionName: 'NAMES INDEX',
      sectionLines: namesSection,
      parsedCount: parsedCitizens.length,
    });
    assertParserSanity({
      sectionName: 'BUSINESSES NAMED',
      sectionLines: bizSection,
      parsedCount: parsedBusinesses.length,
    });
  } catch (e) {
    console.error('[ERROR] ' + e.message);
    process.exit(1);
  }

  if (parsedCitizens.length === 0 && parsedBusinesses.length === 0) {
    // G-P10 (S215): write a sentinel report instead of silently exiting.
    // Pre-fix the script exited cleanly with no filesystem evidence, so
    // future debug sessions saw "no JSON" and assumed the script never ran.
    const outPath = path.join(__dirname, '..', 'output',
      'intake_published_entities_c' + cycle + '_' + slug + '.json');
    const outDir = path.dirname(outPath);
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
    const sentinel = {
      timestamp: new Date().toISOString(),
      source: path.basename(fullPath),
      type, cycle, slug,
      mode: dryRun ? 'dry-run' : 'apply',
      skipReason: '0 entities — pure-atmosphere artifact (no NAMES INDEX content + no CUL fallback hits). Script ran and finished cleanly; nothing to ingest.',
      citizens: { parsed: 0, matched: [], candidates: [], ambiguous: [], phantom: [], culturalOnly: [], appended: [] },
      businesses: { parsed: 0, matched: [], candidates: [], mismatches: [], appended: [] },
    };
    fs.writeFileSync(outPath, JSON.stringify(sentinel, null, 2));
    console.log('0 entities — pure-atmosphere artifact. Nothing to ingest.');
    console.log('Sentinel report written: ' + outPath);
    process.exit(0);
  }

  // Resolve
  const sheetsClient = getSheets();
  const citizenResolution = await resolveCitizens(parsedCitizens, sheetsClient, sheetId);
  const bizResolution = await resolveBusinesses(parsedBusinesses, sheetsClient, sheetId);

  // S232 canon.3 follow-up — extract prose signals (letter footers + pronoun
  // weights) and enrich each NEW candidate. Closes the squatter problem:
  // pre-S232 NEW candidates landed with BirthYear=2003 + heuristic Gender
  // because NAMES INDEX lacks age + pronoun information.
  const footerMap = extractLetterFooterSignals(text);
  let signalHits = 0;
  for (const c of citizenResolution.candidates) {
    enrichCandidateWithProseSignals(c, footerMap, text);
    if (c.signalAge || c.signalNeighborhood || c.signalGender || c.signalRole) signalHits++;
  }
  if (citizenResolution.candidates.length > 0) {
    console.log('[prose-signals] ' + signalHits + ' of ' + citizenResolution.candidates.length +
      ' new candidates enriched (footer-rows: ' + footerMap.size + ').');
  }

  // T7 canon.3 / ADR-0007 — bay-tribune cross-check before NEW classification.
  // For each candidate that survived resolveCitizens (no Sim_Ledger match),
  // check whether the name appears in published bay-tribune editions. Hits
  // re-route to canonDrift and are excluded from the append path; engine-sheet
  // backfills them manually against canonical sources.
  let canonNewCitizens = citizenResolution.candidates;
  let canonDriftCitizens = [];
  if (citizenResolution.candidates.length > 0) {
    try {
      const audit = require('./auditCanonDrift');
      const editionsDir = path.join(__dirname, '..', 'editions');
      console.log('[bay-tribune] loading canonical sets for drift cross-check…');
      const simSet = await audit.loadSimLedgerNames();
      const culturalSet = await audit.loadSheetNameColumn('Cultural_Ledger', ['Name', 'CitizenName', 'FullName']);
      const chicagoSet = await audit.loadSheetNameColumn('Chicago_Citizens', ['Name', 'FullName', 'First']);
      const faithSet = await audit.loadSheetNameColumn('Faith_Organizations', ['Organization', 'Name', 'OrgName']);
      const bayTribuneIndex = audit.buildBayTribuneNameIndex({
        editionsDir, simSet, culturalSet, chicagoSet, faithSet,
      });
      console.log('[bay-tribune] index built: ' + bayTribuneIndex.size + ' drift names from ' +
        'editions/cycle_pulse_edition_*.txt');
      const partition = partitionCandidatesByBayTribuneIndex(
        citizenResolution.candidates, bayTribuneIndex, cycle);
      canonNewCitizens = partition.canonNew;
      canonDriftCitizens = partition.canonDrift;
      console.log('[bay-tribune] partition: ' + canonNewCitizens.length + ' genuine NEW / ' +
        canonDriftCitizens.length + ' canon-layer-drift (deferred to engine-sheet backfill)');
      if (canonDriftCitizens.length > 0) {
        const driftPath = path.join(__dirname, '..', 'output', 'canon_drift_c' + cycle + '.json');
        const driftDir = path.dirname(driftPath);
        if (!fs.existsSync(driftDir)) fs.mkdirSync(driftDir, { recursive: true });
        fs.writeFileSync(driftPath, JSON.stringify(canonDriftCitizens, null, 2));
        console.log('[bay-tribune] canon-drift report written: ' + driftPath);
      }
    } catch (err) {
      console.error('[bay-tribune] WARN — drift cross-check failed: ' + err.message);
      console.error('[bay-tribune] falling back to pre-T7 behavior (all candidates treated as NEW)');
      // Fail-open is the conservative choice here: pre-T7 behavior is the
      // worst-case (same as today), and operator still sees candidates
      // listed in the dry-run report below before --apply.
    }
  }

  // ENGINE_REPAIR Row 30 (S259) — reject malformed-name candidates BEFORE the
  // append + report, so neither mints a row like POP-01021 (First="Dr."). With
  // the Row 29 honorific-strip upstream this rarely fires; it is the backstop.
  let malformedCitizens = [];
  if (canonNewCitizens.length > 0) {
    malformedCitizens = canonNewCitizens.filter(c => isMalformedCitizenName(c.first, c.last));
    if (malformedCitizens.length > 0) {
      canonNewCitizens = canonNewCitizens.filter(c => !isMalformedCitizenName(c.first, c.last));
      console.log('[Row 30] rejected ' + malformedCitizens.length + ' malformed-name candidate(s) (honorific-as-name / missing first or last) — NOT appended:');
      malformedCitizens.forEach(c => console.log('  ✗ "' + c.fullName + '" (first="' + (c.first || '') + '" last="' + (c.last || '') + '")'));
    }
  }

  console.log('CITIZENS:');
  console.log('  matched:    ' + citizenResolution.matched.length + ' (existing — usage owned by processMediaUsage_, not re-emitted)');
  console.log('  candidates: ' + canonNewCitizens.length + ' (new — mint via Intake)');
  if (canonDriftCitizens.length > 0) {
    console.log('  canon-drift:' + String(canonDriftCitizens.length).padStart(2) + ' (bay-tribune-known; NOT appended — see canon_drift_c' + cycle + '.json)');
  }
  console.log('  ambiguous:  ' + citizenResolution.ambiguous.length);
  console.log('  phantom:    ' + citizenResolution.phantom.length);
  console.log('  cultural:   ' + citizenResolution.culturalOnly.length + ' (CUL-/non-POP — logged, not appended)');
  const popHW = await require('../lib/sheets').getPopIdHighWater(); // engine.90: mark + active max
  console.log('  next POPID: POP-' + String(require('../lib/sheets').nextPopIdNumber(popHW.value, citizenResolution.maxPopNum)).padStart(5, '0'));
  console.log('');
  console.log('BUSINESSES:');
  console.log('  matched:    ' + bizResolution.matched.length);
  console.log('  candidates: ' + bizResolution.candidates.length + ' (new — would append)');
  console.log('  mismatches: ' + bizResolution.mismatches.length);
  console.log('  next BIZ-ID: BIZ-' + String(bizResolution.maxBizNum + 1).padStart(5, '0'));
  console.log('');

  // Detail dump (helpful for dry-run inspection)
  if (canonNewCitizens.length > 0) {
    console.log('Citizen candidates (mint via Intake next cycle — POPID assigned by engine):');
    canonNewCitizens.forEach((c) => {
      console.log('  ' + c.first + ' ' + c.last + (c.description ? ' — ' + c.description.slice(0, 60) : ''));
      const signals = [];
      if (c.signalAge) signals.push('age=' + c.signalAge);
      if (c.signalNeighborhood) signals.push('hood=' + c.signalNeighborhood);
      if (c.signalGender) signals.push('gender=' + c.signalGender);
      if (c.signalRole) signals.push('role=' + c.signalRole);
      if (signals.length > 0) {
        console.log('            [prose-signals] ' + signals.join(' | '));
      }
    });
    console.log('');
  }
  if (canonDriftCitizens.length > 0) {
    console.log('Canon-layer drift (bay-tribune-known; NOT appended — engine-sheet backfill):');
    canonDriftCitizens.forEach(d => {
      console.log('  ' + d.name.padEnd(35) + ' [' + d.suggested_action.padEnd(11) + '] ' +
        'editions=' + d.bay_tribune_doc_ids.length + ' count=' + d.count +
        ' first=' + d.first_edition_seen);
    });
    console.log('');
  }
  if (bizResolution.candidates.length > 0) {
    console.log('Business candidates (would append):');
    bizResolution.candidates.forEach((b, i) => {
      const bizNum = bizResolution.maxBizNum + 1 + i;
      console.log('  ' + 'BIZ-' + String(bizNum).padStart(5, '0') + '  ' + b.name + (b.sector ? ' (' + b.sector + ')' : '') + (b.neighborhood ? ' — ' + b.neighborhood : ''));
    });
    console.log('');
  }
  if (citizenResolution.ambiguous.length > 0) {
    console.log('Ambiguous citizens (skipped — editorial review):');
    citizenResolution.ambiguous.forEach(a => console.log('  ' + a.fullName + ' — ' + a.reason));
    console.log('');
  }
  if (citizenResolution.phantom.length > 0) {
    console.log('Phantom POP-IDs (in source but not in ledger):');
    citizenResolution.phantom.forEach(p => console.log('  ' + p.popId + '  ' + p.fullName + ' — ' + p.reason));
    console.log('');
  }

  // engine.51 T8 — assemble lean Intake rows for genuinely-NEW citizens only
  // (mint next cycle). Existing matches are NOT emitted — their UsageCount is
  // already bumped by the cycle-path processMediaUsage_ (double-count guard).
  // canonDrift/ambiguous/phantom/cultural are logged only. Built for dry-run + apply.
  const intakeRows = buildIntakeRows(canonNewCitizens, type, cycle);
  const intakeNew = intakeRows.length;
  console.log('INTAKE ROWS (→ Intake tab; engine mints next cycle):');
  console.log('  mint (new):   ' + intakeNew);
  console.log('  (existing citizens: usage bumped upstream by processMediaUsage_, not re-emitted here)');
  console.log('');

  // Write phase
  let intakeAppended = [];
  let businessAppended = [];
  if (apply) {
    console.log('--apply: writing Intake rows + Business_Ledger (no direct Simulation_Ledger writes)');
    intakeAppended = await appendIntakeRows(intakeRows, sheetsClient, sheetId);
    businessAppended = await appendBusinesses(bizResolution.candidates, bizResolution.maxBizNum, sheetsClient, sheetId);

    const allOk = intakeAppended.every(r => r.ok) && businessAppended.every(r => r.ok);
    console.log('  intake rows verified:   ' + intakeAppended.filter(r => r.ok).length + '/' + intakeAppended.length);
    console.log('  business rows verified: ' + businessAppended.filter(r => r.ok).length + '/' + businessAppended.length);
    if (!allOk) {
      console.error('[WARN] Some appended rows did not verify on read-back. Inspect output JSON.');
    }
  } else {
    console.log('Mode: DRY-RUN — no writes performed. Run with --apply to write.');
  }

  // engine.88 — publish-side byline credit (journalist usage→tier→fame)
  const bylinePublished = await processBylinePublished(fullPath, type, cycle, sheetsClient, sheetId, apply);
  console.log('');
  console.log('BYLINE-PUBLISHED (journalist progression, engine.88):');
  if (bylinePublished.parserNote) console.log('  note: ' + bylinePublished.parserNote);
  console.log('  articles w/ reporter: ' + bylinePublished.articles
    + ' | resolved: ' + bylinePublished.resolved.length
    + ' | unresolved: ' + bylinePublished.unresolved.length
    + ' | ambiguous: ' + bylinePublished.ambiguous.length
    + ' | dup-skipped: ' + bylinePublished.duplicates
    + ' | appended: ' + bylinePublished.appended
    + (apply ? (bylinePublished.appended ? ' | verified: ' + bylinePublished.verified : '') : ' (dry-run)'));
  if (bylinePublished.unresolved.length) console.log('  unresolved reporters: ' + bylinePublished.unresolved.join(', '));
  if (apply && bylinePublished.appended && bylinePublished.verified !== true) {
    console.error('[WARN] byline-published rows did not verify on read-back. Inspect output JSON.');
  }

  // Write JSON output
  const outPath = path.join(__dirname, '..', 'output', 'intake_published_entities_c' + cycle + '_' + slug + '.json');
  const outDir = path.dirname(outPath);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const report = {
    timestamp: new Date().toISOString(),
    source: path.basename(fullPath),
    type,
    cycle,
    slug,
    mode: dryRun ? 'dry-run' : 'apply',
    citizens: {
      parsed: parsedCitizens.length,
      matched: citizenResolution.matched,
      candidates: canonNewCitizens,   // POPID assigned by engine at mint, not here
      canonDrift: canonDriftCitizens,
      malformed: malformedCitizens,
      ambiguous: citizenResolution.ambiguous,
      phantom: citizenResolution.phantom,
      culturalOnly: citizenResolution.culturalOnly,
      // engine.51 T8 — media lane writes Intake, not Simulation_Ledger. `appended`
      // kept empty so /post-publish Step 5-bis (reads appended[].popid) self-skips.
      appended: [],
      intakeRows: intakeRows,        // planned lean rows (inspectable in dry-run)
      intakeVerified: intakeAppended, // readback verification (populated on --apply)
      intakeSummary: { mint: intakeNew },
    },
    businesses: {
      parsed: parsedBusinesses.length,
      matched: bizResolution.matched,
      candidates: bizResolution.candidates.map((b, i) => ({
        ...b,
        proposedBizId: 'BIZ-' + String(bizResolution.maxBizNum + 1 + i).padStart(5, '0'),
      })),
      mismatches: bizResolution.mismatches,
      appended: businessAppended,
    },
    // engine.88 — journalist usage→tier→fame publish-side credit
    bylinePublished: bylinePublished,
  };
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log('');
  console.log('Report written: ' + outPath);
}

// S232 canon.3 follow-up — export prose-signal helpers for unit testing.
// require.main guard keeps main() side-effect-free when required as a module.
module.exports = {
  buildTrackedHoodResolver: buildTrackedHoodResolver,   // engine.356 — shared with processBusinessIntake.js
  extractLetterFooterSignals: extractLetterFooterSignals,
  enrichCandidateWithProseSignals: enrichCandidateWithProseSignals,
  detectGenderFromPronouns: detectGenderFromPronouns,
  normalizeFullName: normalizeFullName,
  // S233 canon.3 T7 — bay-tribune drift partition
  partitionCandidatesByBayTribuneIndex: partitionCandidatesByBayTribuneIndex,
  // S233 canon.3 T11 — POPID alias resolution (name-scoped)
  POPID_ALIASES: POPID_ALIASES,
  resolvePopIdAlias: resolvePopIdAlias,
  // S234 engine.26 — generalized parser sanity check (NAMES INDEX + BUSINESSES NAMED)
  assertParserSanity: assertParserSanity,
  isAbsenceSentinel: isAbsenceSentinel,
  // S257 G-P-C97-1 — honorific + last-name-anchored matcher (duplicate-mint guard)
  resolveCitizens: resolveCitizens,
  resolveBusinesses: resolveBusinesses,   // pipeline.131 Cut 4 — program guard proof
  // S336 Task 8 — sector-median economic seed (mint businesses born alive)
  economicSeedForSector: economicSeedForSector,
  // S259 ENGINE_REPAIR Row 30 — malformed-name append backstop
  isMalformedCitizenName: isMalformedCitizenName
};

if (require.main === module) {
  main().catch(err => {
    console.error('[FATAL]', err);
    process.exit(1);
  });
}
