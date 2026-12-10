#!/usr/bin/env node
/**
 * rateEditionCoverage.js v2.1 — Per-Domain Edition Coverage Ratings
 * [engine/sheet] — Phase 27.1 coverage ratings channel
 *
 * v2.1 (S202) — section-header detector handles bare-uppercase headers
 *   ("FRONT PAGE", "CIVIC", "BUSINESS", "SPORTS" on their own line — the
 *   consolidated format adopted ~S189). Pre-S202 detector required either
 *   "━━━ X ━━━" separators or "# X" markdown prefixes; neither were present
 *   in E92/E93 → "Articles found: 0" → letters-only signal silently filled
 *   the sheet for 4 cycles (closes S196 G-P6 + scopes S202 backfill). Added
 *   fail-loud gate at end of parse so a future format drift exits non-zero
 *   instead of writing zero-signal ratings.
 *
 * Reads a published edition, maps each article to an engine domain,
 * rates each on -5 to +5, averages per domain, and writes to
 * Edition_Coverage_Ratings sheet. The engine reads these ratings
 * via applyEditionCoverageEffects_ to ripple media influence into
 * domain dynamics.
 *
 * Usage:
 *   node scripts/rateEditionCoverage.js editions/cycle_pulse_edition_90.txt --dry-run
 *   node scripts/rateEditionCoverage.js editions/cycle_pulse_edition_90.txt --apply
 */

require('/root/GodWorld/lib/env');  // S197 BUNDLE-B (G-P7) — loads GODWORLD_SHEET_ID + GOOGLE_APPLICATION_CREDENTIALS from /root/.config/godworld/.env
var fs = require('fs');
var path = require('path');
// lib/sheets (googleapis) is required lazily in the --apply branch below —
// G-PF14 (S409): the default dry-run path never touches the API, and the
// test drives seven dry-run subprocesses; loading googleapis in each was the
// heaviest thing the suite's flakiest file did.
var coverageAnchors = require('../lib/coverageAnchorRetirements');

var args = process.argv.slice(2);
var filePath = args.find(function(a) { return !a.startsWith('--'); });
var dryRun = !args.includes('--apply');

if (!filePath) {
  console.log('Usage: node scripts/rateEditionCoverage.js <edition-file> [--dry-run|--apply]');
  console.log('  --dry-run  (default) Show what would be written');
  console.log('  --apply    Write to Edition_Coverage_Ratings sheet');
  process.exit(1);
}

var text = fs.readFileSync(path.resolve(filePath), 'utf8');

// ═══════════════════════════════════════════════════════════════════════════
// DETECT CYCLE
// ═══════════════════════════════════════════════════════════════════════════

var cycle = 0;
// G-PF14 (S409): the path fallback matches the BASENAME only. The old
// full-path match took the first digit run anywhere in the path — a dated
// output dir would read as the cycle, and a tmp dir without digits read as
// no cycle at all (the test's 35% flake: mkdtemp's random suffix).
var cycleMatch = text.match(/EDITION\s+(\d+)/i) || path.basename(filePath).match(/(\d+)/);
if (cycleMatch) cycle = parseInt(cycleMatch[1], 10);

if (!cycle) {
  console.error('Could not detect cycle number from file');
  process.exit(1);
}

console.log('Edition: C' + cycle);
console.log('Mode: ' + (dryRun ? 'DRY-RUN' : 'APPLY'));
console.log('---');

// ═══════════════════════════════════════════════════════════════════════════
// SECTION TAG → ENGINE DOMAIN MAPPING
// ═══════════════════════════════════════════════════════════════════════════

// Maps edition section tags to Domain_Tracker column names
var sectionToDomains = {
  'front page': ['CIVIC'],
  'civic affairs': ['CIVIC'],
  'civic': ['CIVIC'],
  'city life': ['CULTURE', 'COMMUNITY'],
  'culture': ['CULTURE'],
  'culture & community': ['CULTURE', 'COMMUNITY'],
  'business': ['ECONOMIC'],
  'business ticker': ['ECONOMIC'],
  'sports': ['SPORTS'],
  'health': ['HEALTH'],
  'accountability': ['CIVIC', 'CRIME'],
  'opinion': ['COMMUNITY'],
  'features': ['CULTURE', 'COMMUNITY'],
  'letters': ['COMMUNITY'],
  'chicago': ['SPORTS']
};

// ═══════════════════════════════════════════════════════════════════════════
// REPORTER → DOMAIN (pipeline.62, Mike-direct 2026-08-31)
// ═══════════════════════════════════════════════════════════════════════════
//
// The C104 edition format carries no section headers at all — `====` rules and
// article titles only — so every article resolved to `(unknown)` and fell to
// the COMMUNITY default: sports, faith and weather pieces all filed as
// COMMUNITY, one bogus rating, exit 0. Section headers stay authoritative when
// an edition HAS them (older editions must re-rate identically); the reporter's
// beat is the fallback, and it is a reliable one because a byline is exactly a
// claim about whose beat this is.
//
// Source of truth is scripts/persona-map.json — the same file cron-desk-run.js
// uses to resolve a byline to a ledger identity. Not a list invented here: if a
// journalist's beat changes, it changes in one place.
var personaMap = JSON.parse(fs.readFileSync(path.join(__dirname, 'persona-map.json'), 'utf8'));

// The write-side contract: Edition_Coverage_Ratings.Domain must be a
// Domain_Tracker column, because that is what the engine reads back.
// phase02-world-state/applyEditionCoverageEffects.js models twelve of these
// with bespoke physics and gives the rest DEFAULT_RULE — deliberate, so
// ENVIRONMENT and GENERAL are legal targets, just shallower ones.
var DOMAIN_TRACKER_COLUMNS = [
  'CIVIC', 'CRIME', 'TRANSIT', 'ECONOMIC', 'EDUCATION', 'HEALTH', 'WEATHER',
  'COMMUNITY', 'NIGHTLIFE', 'HOUSING', 'CULTURE', 'SPORTS', 'BUSINESS',
  'SAFETY', 'INFRASTRUCTURE', 'GENERAL', 'FESTIVAL', 'HOLIDAY', 'ARTS',
  'ENVIRONMENT', 'TECHNOLOGY',
  // builder 2026-11-29 ("Faith now"): faith is its own coverage row. It is not a Domain_Tracker column and the engine
  // has no rule for it, so a FAITH row takes DEFAULT_RULE like ENVIRONMENT and GENERAL do. Until this, the faith seat's
  // pieces were filed COMMUNITY beside the lives and voices seats and the letters, and the sheet could not say whether
  // the paper covered faith in a week (the audit's faith gap fired every Cycle from C94 on).
  'FAITH'
];

// One beatDomain in persona-map is not a Domain_Tracker column: Jax Caldera's
// ACCOUNTABILITY. His wake package files him under the civic desk, and civic
// media pressure is what accountability reporting exerts on this world, so it
// lands on CIVIC rather than falling through to the generic default.
var BEAT_DOMAIN_ALIAS = { ACCOUNTABILITY: 'CIVIC' };

// Byline "Dr. Lila Mezran" / "Sgt. Rachel Torres" must match the roster name,
// and a byline may drop the title. Key on the normalised full name AND on the
// title-stripped form.
function normaliseName_(n) {
  return String(n || '').toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
}
function stripTitle_(n) {
  return normaliseName_(n).replace(/^(dr|sgt|mr|mrs|ms|capt|rev|prof)\s+/, '');
}

var reporterToDomain = {};
var ownCoverage = {};
var unknownBeats = [];
// A roster reporter whose beat is no Domain_Tracker column (C117: Farrah Del
// Rio, OPINION): their pieces are left unrated and named. One such seat used
// to stop the whole run, and the week's ratings for every other desk with it.
var unratedReporters = {};
Object.keys(personaMap).forEach(function (slug) {
  if (slug.charAt(0) === '_') return;
  var row = personaMap[slug] || {};
  if (!row.name || !row.beatDomain) return;
  // coverageDomain, when a seat carries one, is the row its pieces are rated under; beatDomain stays what every other
  // reader of persona-map routes the seat by (the faith seat: beatDomain COMMUNITY, coverageDomain FAITH).
  var beat = String(row.coverageDomain || row.beatDomain).toUpperCase();
  var domain = BEAT_DOMAIN_ALIAS[beat] || beat;
  if (DOMAIN_TRACKER_COLUMNS.indexOf(domain) === -1) {
    unknownBeats.push(row.name + ' -> ' + beat);
    unratedReporters[normaliseName_(row.name)] = beat;
    unratedReporters[stripTitle_(row.name)] = beat;
    return;
  }
  reporterToDomain[normaliseName_(row.name)] = domain;
  reporterToDomain[stripTitle_(row.name)] = domain;
  // A seat with its own coverageDomain is rated under it wherever the edition prints the piece: a section header
  // (CULTURE & COMMUNITY above the faith seat) would otherwise file it under the section and the row would never
  // be written (agy 2026-11-29, whole-diff #3).
  if (row.coverageDomain) { ownCoverage[normaliseName_(row.name)] = domain; ownCoverage[stripTitle_(row.name)] = domain; }
});

// A beat that is not a Domain_Tracker column would be written to the sheet and
// then silently take DEFAULT_RULE in the engine. Refuse rather than write it.
if (unknownBeats.length) {
  console.error('UNRATED SEAT(S): persona-map.json beatDomain is not a Domain_Tracker column and has no alias:');
  unknownBeats.forEach(function (u) { console.error('  ' + u); });
  console.error('  Their pieces are not rated this run; every other desk is. To rate them, add a');
  console.error('  Domain_Tracker column or a BEAT_DOMAIN_ALIAS entry in ' + __filename);
}

function unratedBeatFor_(reporter) {
  var n = normaliseName_(reporter);
  if (!n) return null;
  if (unratedReporters[n]) return unratedReporters[n];
  var st = stripTitle_(reporter);
  if (unratedReporters[st]) return unratedReporters[st];
  var hit = null;
  Object.keys(unratedReporters).forEach(function (name) {
    if (name && n.indexOf(name) !== -1) hit = unratedReporters[name];
  });
  return hit;
}

// Resolve a byline to its beat domain. Tries the full byline, then the
// title-stripped form, then each roster name as a substring of the byline
// (bylines carry affiliation tails like "Anthony Raines, Bay Tribune").
function domainForReporter_(reporter) {
  var n = normaliseName_(reporter);
  if (!n) return null;
  if (reporterToDomain[n]) return reporterToDomain[n];
  var st = stripTitle_(reporter);
  if (reporterToDomain[st]) return reporterToDomain[st];
  var best = null;
  Object.keys(reporterToDomain).forEach(function (name) {
    if (!name) return;
    if (n.indexOf(name) !== -1 && (!best || name.length > best.length)) best = name;
  });
  return best ? reporterToDomain[best] : null;
}

// ═══════════════════════════════════════════════════════════════════════════
// TONE KEYWORDS
// ═══════════════════════════════════════════════════════════════════════════

var POSITIVE_WORDS = [
  'celebrate', 'win', 'victory', 'success', 'approve', 'pass', 'triumph',
  'breakthrough', 'progress', 'growth', 'proud', 'hope', 'thrive',
  'booming', 'revival', 'rally', 'award', 'honor', 'milestone',
  'expansion', 'improve', 'strong', 'momentum', 'optimism', 'joy',
  'flourish', 'prosper', 'uplift', 'united', 'hero', 'champion'
];

var NEGATIVE_WORDS = [
  'fail', 'crisis', 'collapse', 'stall', 'block', 'reject', 'veto',
  'concern', 'fear', 'decline', 'loss', 'losing', 'struggle', 'threat',
  'danger', 'damage', 'victim', 'arrest', 'crime', 'violence', 'protest',
  'displacement', 'evict', 'closure', 'shortage', 'deficit', 'delay',
  'frustrat', 'anger', 'outrage', 'scandal', 'corruption', 'neglect',
  'abandon', 'deteriorat', 'emergency', 'alarm', 'tension'
];

// ═══════════════════════════════════════════════════════════════════════════
// PARSE ARTICLES — find section-tagged content blocks
// ═══════════════════════════════════════════════════════════════════════════

var lines = text.split('\n');

// Find article boundaries — byline-anchored, with section propagation.
//
// Pre-fix (S215 G-P6-followup): boundaries were section-header-anchored —
// one article per section. Multi-byline sections collapsed to one article
// (FRONT PAGE = Carmen + Margaret → 1 article; CIVIC = Mags-Quick-Take + Mezran
// → 1 article); the byline loop also overwrote `reporter` on every match so
// the last byline in the section won. E93 had 7 bylines but the parser found 6
// and mis-attributed reporters. Tone analysis ran on merged multi-article text.
//
// Post-fix: bylines anchor articles; the most-recently-seen section header
// propagates as `section`. Each article carries its own reporter + tone.
var articles = [];
var currentArticle = null;
var currentSection = '';
var pendingHeadline = '';

// Whitelist of valid section names (used by all three regex variants below).
// Order matters where one prefix is contained in another — longer patterns must
// match first so "BUSINESS TICKER" doesn't get truncated to "BUSINESS".
var SECTION_NAMES =
  'CULTURE & COMMUNITY|CIVIC AFFAIRS|CIVIC BRIEFS|BUSINESS TICKER|FRONT PAGE|CITY LIFE|' +
  'ACCOUNTABILITY|FEATURES|OPINION|CULTURE|BUSINESS|SPORTS|HEALTH|CHICAGO|CIVIC';

var SEP_HEADER_RE   = new RegExp('[━─═]+\\s*(' + SECTION_NAMES + ')\\s*[━─═]+', 'i');
var MD_HEADER_RE    = new RegExp('^#+\\s*(' + SECTION_NAMES + ')\\s*$', 'i');
var BARE_HEADER_RE  = new RegExp('^(' + SECTION_NAMES + ')\\s*$');
// Byline detector — strict structure. Pre-fix (G-P36 / engine.19 S226) accepted
// `^(?:By|BY)\s+(.+?)(?:\s*[|,]|$)/` which mis-matched body prose like
// "By noon, the tables were set." (terminating on the comma, capturing "noon"
// as reporter). The phantom byline truncated the prior article + stole the
// next paragraphs + landed in the wrong section, producing a CULTURE −1
// mis-rating downstream. Post-fix: name must start with uppercase letter
// (rejects "noon", "Friday", "Saturday", etc. that lead common time-prose);
// tail (if present) must match a known affiliation pattern — bare bylines
// like `By Hal Richmond` still accepted via no-tail branch.
var BYLINE_RE       = /^(?:By|BY)\s+([A-Z][^|,\n]*?)(?:\s*[|,]\s*(.+))?\s*$/;
var BYLINE_AFFIL_RE = /\b(?:Bay\s+Tribune|Editor[\s-]in[\s-]Chief|Senior\s+(?:Writer|Photographer|Editor|Historian|Journalist)|Bureau(?:\s+Chief)?|Correspondent|Beat\s+Reporter|Lead\s+(?:Beat|Sports)|City\s+Hall|Civic\s+(?:Ledger|Affairs)|Community\s+Affairs|Religious\s+Affairs|Arts\s*(?:&|and)\s*Entertainment|Health\s+(?:Desk|Beat)|Sports|Business|Culture|Accountability|Education|Photographer|A's\s+Beat|Neighborhoods|Politics\s+Desk|Business\s+Desk|Civic\s+Beat)\b/i;

function detectByline_(line) {
  var m = line.match(BYLINE_RE);
  if (!m) return null;
  var name = m[1].trim();
  if (!name) return null;
  var tail = m[2] ? m[2].trim() : '';
  if (!tail) return name;                       // bare byline — accept
  if (BYLINE_AFFIL_RE.test(tail)) return name;  // affiliated — accept
  return null;                                  // prose continuation — reject
}

var SEP_LINE_RE     = /^[━─═\-*#|]+\s*$/;

function pushIfSubstantive(article) {
  if (article && article.text.length > 50) articles.push(article);
}

for (var i = 0; i < lines.length; i++) {
  var line = lines[i];
  var trimmed = line.trim();

  // Section-header detection — promotes currentSection, doesn't close article.
  // Three header formats:
  //   1. "━━━ SPORTS ━━━"        (legacy separator block, pre-S189)
  //   2. "## SPORTS"              (markdown-prefixed)
  //   3. "SPORTS"                 (bare uppercase on its own line — current
  //                                consolidated format S189+)
  var sectionMatch = line.match(SEP_HEADER_RE) || line.match(MD_HEADER_RE) || line.match(BARE_HEADER_RE);
  if (sectionMatch) {
    currentSection = sectionMatch[1].trim();
    pendingHeadline = '';
    if (currentArticle) currentArticle.text += line + '\n';
    continue;
  }

  // Byline detection — closes any open article and starts a new one with the
  // current section. Per-article reporter is fixed at byline parse, not
  // overwritten by later bylines. detectByline_ enforces strict structure
  // (uppercase name + affiliation tail OR bare form) to reject body prose
  // like "By noon, the tables..." (G-P36 fix, engine.19 S226).
  var detectedReporter = detectByline_(line);
  if (detectedReporter) {
    pushIfSubstantive(currentArticle);
    currentArticle = {
      section: currentSection || '(unknown)',
      reporter: detectedReporter,
      headline: pendingHeadline,
      text: line + '\n',
      startLine: i,
    };
    pendingHeadline = '';
    continue;
  }

  // Track candidate headline as the most-recent non-separator non-empty line
  // before a byline. Reset on new section.
  if (trimmed && !SEP_LINE_RE.test(trimmed)) {
    if (!currentArticle) {
      pendingHeadline = trimmed;
    } else if (!currentArticle.headline) {
      currentArticle.headline = trimmed;
    }
  }

  // Accumulate text into the open article.
  if (currentArticle) {
    currentArticle.text += line + '\n';
  }

  // End marker — break at LETTERS TO THE EDITOR. Letters parsing is its own
  // pass below; breaking here keeps letters out of the section parser AND
  // separates main content from the trailing structured block (ARTICLE TABLE,
  // CITIZEN USAGE LOG, STORYLINES UPDATED, COMING NEXT EDITION).
  if (/^LETTERS TO THE EDITOR/i.test(trimmed)) {
    pushIfSubstantive(currentArticle);
    currentArticle = null;
    break;
  }
}

// Catch last article.
pushIfSubstantive(currentArticle);

// Coverage gate (G-P6-followup, refined G-P36): compare detected articles to
// the byline count up-front. Counter uses the same detectByline_ acceptance
// gate as the parser so prose lines like "By noon, the tables..." don't
// inflate the expected count. If parser found fewer articles than there are
// valid bylines, warn loudly — downstream domain ratings will encode less
// than what was published.
var validBylineCount = 0;
var bylineCountLines = text.split('\n');
for (var bc = 0; bc < bylineCountLines.length; bc++) {
  if (detectByline_(bylineCountLines[bc])) validBylineCount++;
}
if (articles.length < validBylineCount) {
  console.warn('[WARN] Parser detected ' + articles.length + ' articles but source has ' +
    validBylineCount + ' valid bylines. ' + (validBylineCount - articles.length) +
    ' article(s) below the 50-char substantive threshold or skipped — domain ratings ' +
    'will not reflect them. Inspect source.');
}

console.log('Articles found: ' + articles.length);

// Fail-loud gate: zero articles means the section-header detector broke.
// Without this, the LETTERS pass below silently produces letters-only ratings
// that get written to the sheet as if they reflected actual edition coverage.
// (Failure mode caught S196 G-P6 — sheet contained 4 cycles of letters-only
// signal because the bare-uppercase header format went undetected.)
if (articles.length === 0) {
  console.error('FAIL: parser found 0 articles in ' + filePath);
  console.error('  Section-header detection broke. Expected headers: ' + SECTION_NAMES.replace(/\|/g, ' / '));
  console.error('  Inspect the edition file vs SECTION_NAMES in scripts/rateEditionCoverage.js');
  process.exit(2);
}

// ═══════════════════════════════════════════════════════════════════════════
// RATE EACH ARTICLE — tone analysis → -5 to +5
// ═══════════════════════════════════════════════════════════════════════════

// A tone word counts at the start of a word, as a stem ('frustrat' -> frustrated).
// It was counted anywhere in the text: C117's piece on a player leaving rated +5
// on 'swings' and 'winter' (agy 2026-11-29, finding 4.1). 'win' is too short to
// be a stem — its own forms only.
var TONE_WORD_FORMS = { win: 'win|wins|winning|winner|winners|won' };
function countToneWord_(lower, word) {
  var re = TONE_WORD_FORMS[word]
    ? new RegExp('\\b(?:' + TONE_WORD_FORMS[word] + ')\\b', 'g')
    : new RegExp('\\b' + word + '[a-z]*', 'g');
  var m = lower.match(re);
  return m ? m.length : 0;
}

function rateArticleTone(articleText) {
  var lower = articleText.toLowerCase();
  var posCount = 0;
  var negCount = 0;

  for (var p = 0; p < POSITIVE_WORDS.length; p++) {
    posCount += countToneWord_(lower, POSITIVE_WORDS[p]);
  }
  for (var n = 0; n < NEGATIVE_WORDS.length; n++) {
    negCount += countToneWord_(lower, NEGATIVE_WORDS[n]);
  }

  var total = posCount + negCount;
  if (total === 0) return { rating: 0, tone: 'neutral' };

  // Net sentiment ratio: -1 (all negative) to +1 (all positive)
  var ratio = (posCount - negCount) / total;

  // Map to -5 to +5 scale
  var rating = Math.round(ratio * 5);
  rating = Math.max(-5, Math.min(5, rating));

  var tone = 'neutral';
  if (rating >= 2) tone = 'positive';
  else if (rating <= -2) tone = 'negative';
  else if (rating !== 0) tone = 'mixed';

  return { rating: rating, tone: tone };
}

// ═══════════════════════════════════════════════════════════════════════════
// MAP ARTICLES → DOMAINS, AGGREGATE
// ═══════════════════════════════════════════════════════════════════════════

// Per-domain accumulators: { domain: { ratings: [], reporters: [], tones: [] } }
var domainData = {};

// pipeline.62 — how each article got its domain, so the gate below can tell
// "resolved" from "everything fell to the default", and the operator can see it.
var resolutionCounts = {};
var unresolvedArticles = [];
var unratedArticles = [];

for (var a = 0; a < articles.length; a++) {
  var art = articles[a];
  var sectionKey = art.section.toLowerCase();

  // Resolution order (pipeline.62): section header, then reporter beat, then
  // the COMMUNITY last resort. Section stays first so an edition that HAS
  // headers re-rates exactly as it always did.
  var domains = null;
  var resolvedBy = null;

  // An empty sectionKey would match the first entry via key.includes('') and
  // silently file the article as CIVIC, so only consult the map for a real one.
  var unratedBeat = unratedBeatFor_(art.reporter);
  var own = ownCoverage[normaliseName_(art.reporter)] || ownCoverage[stripTitle_(art.reporter)];
  if (own && !unratedBeat) { domains = [own]; resolvedBy = 'reporter'; }
  if (!domains && !unratedBeat && sectionKey && sectionKey !== '(unknown)') {
    for (var key in sectionToDomains) {
      if (sectionKey.includes(key) || key.includes(sectionKey)) {
        domains = sectionToDomains[key];
        resolvedBy = 'section';
        break;
      }
    }
  }

  if (!domains && !unratedBeat) {
    var beat = domainForReporter_(art.reporter);
    if (beat) { domains = [beat]; resolvedBy = 'reporter'; }
  }

  if (unratedBeat) {
    // A roster reporter on a beat with no domain: named, never filed under
    // another desk's domain.
    resolutionCounts.unrated = (resolutionCounts.unrated || 0) + 1;
    unratedArticles.push((art.reporter || '') + ' [' + unratedBeat + '] — "' + String(art.headline || '').slice(0, 40) + '"');
    art.resolvedBy = 'unrated';
    continue;
  }

  if (!domains) {
    // Neither a known section nor a roster byline. Counted, and the gate below
    // fails the run if this is the ONLY thing that happened.
    domains = ['COMMUNITY'];
    resolvedBy = 'default';
    unresolvedArticles.push((art.reporter || '(no byline)') + ' — "' + String(art.headline || '').slice(0, 40) + '"');
  }
  resolutionCounts[resolvedBy] = (resolutionCounts[resolvedBy] || 0) + 1;
  art.resolvedBy = resolvedBy;

  var result = rateArticleTone(art.text);

  // Jax Caldera / accountability pieces lean negative by nature
  if (art.reporter.toLowerCase().includes('caldera') || art.reporter.toLowerCase().includes('jax')) {
    if (result.rating > -1) result.rating = Math.max(-3, result.rating - 2);
    if (result.tone !== 'negative') result.tone = 'negative';
  }

  // S235 G-PR8e — Coverage-anchor-retirement downweight. Articles touching a
  // retired-anchor's name AND any avoidFramings keyword get their rating
  // halved (toward 0) so the article's domain contribution carries the
  // editorial-retirement signal. NEWSROOM_MEMORY §Standing Editorial
  // Conventions §Beverly Hayes is the load-bearing case (S229 G-PR8e).
  var anchorText = (art.headline || '') + ' ' + (art.text || '');
  var anchorHits = coverageAnchors.detectRetiredAnchorHits(anchorText);
  if (anchorHits.length > 0) {
    var preWeight = result.rating;
    // Halve toward zero. Math.trunc(rating / 2) collapses ±1 to 0 too —
    // editorial-retirement signal should fully attenuate marginal scores.
    result.rating = Math.trunc(result.rating / 2);
    var framingsByAnchor = anchorHits.map(function (h) { return h.fullName + ' (' + h.matchedFramings.slice(0, 3).join('/') + ')'; }).join(', ');
    console.log('  [retired-anchor] downweight ' + preWeight + ' → ' + result.rating + ' — ' + framingsByAnchor);
  }

  console.log('  [' + art.section + '] ' + (art.headline || '(no headline)').substring(0, 60) +
    ' → ' + domains.join('+') + ' r' + result.rating + ' ' + result.tone +
    (art.reporter ? ' (' + art.reporter + ')' : ''));

  // Distribute to each domain
  for (var d = 0; d < domains.length; d++) {
    var dom = domains[d];
    if (!domainData[dom]) {
      domainData[dom] = { ratings: [], reporters: [], tones: [] };
    }
    domainData[dom].ratings.push(result.rating);
    domainData[dom].reporters.push(art.reporter || 'unknown');
    domainData[dom].tones.push(result.tone);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// LETTERS SECTION — extract citizen reactions per domain
// ═══════════════════════════════════════════════════════════════════════════

// Parse letters for domain mentions and tone
var lettersStart = -1;
var lettersEnd = lines.length;
for (var li = 0; li < lines.length; li++) {
  if (/LETTERS TO THE EDITOR/i.test(lines[li])) {
    lettersStart = li + 1;
  } else if (lettersStart > 0 && /^ARTICLE TABLE|^CITIZEN USAGE|^STORYLINES UPDATED|^COMING NEXT|^END EDITION/i.test(lines[li].trim())) {
    lettersEnd = li;
    break;
  }
}

if (lettersStart > 0) {
  var lettersText = lines.slice(lettersStart, lettersEnd).join('\n');
  var letterBlocks = lettersText.split(/(?=Dear Editor|To the Editor|Editor,)/i);

  for (var lb = 0; lb < letterBlocks.length; lb++) {
    var letter = letterBlocks[lb];
    if (letter.length < 30) continue;

    var letterTone = rateArticleTone(letter);

    // Detect which domain the letter is reacting to
    var letterLower = letter.toLowerCase();
    var letterDomains = [];
    if (/council|mayor|vote|initiative|ordinance|city hall/i.test(letterLower)) letterDomains.push('CIVIC');
    if (/crime|police|safety|arrest|incident/i.test(letterLower)) letterDomains.push('CRIME');
    if (/a'?s\b|baseball|game|stadium|coliseum|player/i.test(letterLower)) letterDomains.push('SPORTS');
    if (/business|shop|store|economic|job|employ/i.test(letterLower)) letterDomains.push('ECONOMIC');
    if (/school|education|student/i.test(letterLower)) letterDomains.push('EDUCATION');
    if (/health|hospital|clinic|nurse|doctor/i.test(letterLower)) letterDomains.push('HEALTH');
    if (/art|music|culture|festival|food|restaurant/i.test(letterLower)) letterDomains.push('CULTURE');
    if (/transit|bus|bart|commute|traffic/i.test(letterLower)) letterDomains.push('TRANSIT');
    if (/housing|rent|evict|landlord|apartment/i.test(letterLower)) letterDomains.push('HOUSING');
    if (letterDomains.length === 0) letterDomains.push('COMMUNITY');

    for (var ld = 0; ld < letterDomains.length; ld++) {
      var ldom = letterDomains[ld];
      if (!domainData[ldom]) {
        domainData[ldom] = { ratings: [], reporters: [], tones: [] };
      }
      // Letters count at half weight (citizen reaction, not primary coverage)
      domainData[ldom].ratings.push(Math.round(letterTone.rating * 0.5));
      domainData[ldom].reporters.push('letters');
      domainData[ldom].tones.push(letterTone.tone);
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// AVERAGE PER DOMAIN → OUTPUT ROWS
// ═══════════════════════════════════════════════════════════════════════════

var outputRows = [];

// ── Domain-resolution gate (pipeline.62) ───────────────────────────────────
// The v2.1 fail-loud gate above guards articles === 0, because the S196 G-P6
// incident produced zero articles. The SAME root cause — a format change the
// detector does not follow — later produced 7 articles and 0 resolved domains
// (C104), which sailed straight past it and emitted one bogus COMMUNITY
// rating at exit 0. A gate written from one incident's symptom does not cover
// the next expression of its cause, so this one checks the thing that actually
// matters: did anything resolve?
console.log('\n--- DOMAIN RESOLUTION ---');
console.log('  by section header: ' + (resolutionCounts.section || 0));
console.log('  by reporter beat:  ' + (resolutionCounts.reporter || 0));
console.log('  unresolved:        ' + (resolutionCounts.default || 0));
if (unresolvedArticles.length) {
  unresolvedArticles.forEach(function (u) { console.log('    ! ' + u); });
}
console.log('  unrated (beat has no domain): ' + (resolutionCounts.unrated || 0));
unratedArticles.forEach(function (u) { console.log('    ! ' + u); });

if ((resolutionCounts.default || 0) + (resolutionCounts.unrated || 0) === articles.length) {
  console.error('\nFAIL: ' + articles.length + ' article(s) found, 0 resolved to a domain.');
  console.error('  ' + (resolutionCounts.default || 0) + ' fell to the COMMUNITY default and ' + (resolutionCounts.unrated || 0) + ' are on a beat with no');
  console.error('  domain; writing would give one meaningless rating or none.');
  console.error('  Either the edition lost its section headers AND no byline matches');
  console.error('  scripts/persona-map.json, or the byline format changed.');
  console.error('  Bylines seen: ' + articles.map(function (x) { return x.reporter || '(none)'; }).join(', '));
  process.exit(2);
}

console.log('\n--- DOMAIN RATINGS ---');

var domainKeys = Object.keys(domainData);
for (var dk = 0; dk < domainKeys.length; dk++) {
  var domain = domainKeys[dk];
  var dd = domainData[domain];

  // Average rating
  var sum = 0;
  for (var ri = 0; ri < dd.ratings.length; ri++) {
    sum += dd.ratings[ri];
  }
  var avgRating = Math.round(sum / dd.ratings.length);
  avgRating = Math.max(-5, Math.min(5, avgRating));

  // Dominant tone
  var toneCounts = { positive: 0, negative: 0, mixed: 0, neutral: 0 };
  for (var ti = 0; ti < dd.tones.length; ti++) {
    toneCounts[dd.tones[ti]] = (toneCounts[dd.tones[ti]] || 0) + 1;
  }
  var dominantTone = 'neutral';
  var maxToneCount = 0;
  var toneTied = false;
  for (var tk in toneCounts) {
    if (toneCounts[tk] > maxToneCount) {
      maxToneCount = toneCounts[tk];
      dominantTone = tk;
      toneTied = false;
    } else if (toneCounts[tk] === maxToneCount && maxToneCount > 0) {
      toneTied = true;
    }
  }
  // A tie used to read 'positive' (first key): C117 COMMUNITY -1 'positive'.
  // The rating the row carries breaks it.
  if (toneTied) dominantTone = avgRating > 0 ? 'positive' : avgRating < 0 ? 'negative' : 'mixed';

  // Primary reporter (most articles in this domain, excluding letters)
  var reporterCounts = {};
  for (var rpi = 0; rpi < dd.reporters.length; rpi++) {
    var rep = dd.reporters[rpi];
    if (rep !== 'letters') {
      reporterCounts[rep] = (reporterCounts[rep] || 0) + 1;
    }
  }
  var primaryReporter = '';
  var maxRepCount = 0;
  for (var rk in reporterCounts) {
    if (reporterCounts[rk] > maxRepCount) {
      maxRepCount = reporterCounts[rk];
      primaryReporter = rk;
    }
  }

  var articleCount = dd.ratings.length;

  console.log('  ' + domain + ': ' + avgRating + ' (' + articleCount + ' articles, ' +
    dominantTone + ', reporter: ' + (primaryReporter || 'n/a') + ')');

  outputRows.push([
    cycle,           // Cycle
    domain,          // Domain
    avgRating,       // Rating (-5 to +5)
    articleCount,    // ArticleCount
    primaryReporter, // Reporter
    dominantTone,    // Tone
    'FALSE'          // Processed
  ]);
}

console.log('\nTotal domain ratings: ' + outputRows.length);

// ═══════════════════════════════════════════════════════════════════════════
// WRITE TO SHEET
// ═══════════════════════════════════════════════════════════════════════════

if (dryRun) {
  console.log('\n--- DRY RUN — nothing written. Use --apply to write to sheet.');
  process.exit(0);
}

if (outputRows.length === 0) {
  console.log('\nNo ratings to write.');
  process.exit(0);
}

(async function() {
  try {
    var sheets = require('../lib/sheets');
    var client = await sheets.getClient();
    var spreadsheetId = process.env.GODWORLD_SHEET_ID;
    if (!spreadsheetId) {
      throw new Error('GODWORLD_SHEET_ID not set in environment');
    }

    // G-P36-followup (engine.19 S226): upsert by cycle, not blind append.
    // Pre-fix the script appended unconditionally — re-running --apply on the
    // same cycle (or operator-backfilling) compounded duplicates. C94 carried
    // 2× CIVIC + 2× CULTURE + 2× SPORTS rows because publish ran the script
    // twice. Engine reads ALL rows for a cycle when computing next cycle's
    // effects → duplicates compound the signal. Post-fix: read sheet, find
    // existing rows for this cycle, batch-delete them in reverse index order
    // (so deletes don't shift remaining indices), then append the fresh
    // rows. Same net effect as a per-cycle replace.
    var existing = await client.spreadsheets.values.get({
      spreadsheetId: spreadsheetId,
      range: 'Edition_Coverage_Ratings!A:G',
    });
    var existingRows = (existing.data.values || []);
    var existingRowsForCycle = [];
    for (var ri = 1; ri < existingRows.length; ri++) {
      var rowCycle = String(existingRows[ri][0] || '');
      if (rowCycle === String(cycle)) existingRowsForCycle.push(ri); // 0-indexed in array; sheet row = ri + 1
    }

    if (existingRowsForCycle.length > 0) {
      // Get sheet metadata to look up the sheetId (numeric) needed for deleteDimension.
      var meta = await client.spreadsheets.get({ spreadsheetId: spreadsheetId });
      var ecrSheet = meta.data.sheets.find(s => s.properties.title === 'Edition_Coverage_Ratings');
      if (!ecrSheet) throw new Error('Edition_Coverage_Ratings sheet not found');
      var sheetId = ecrSheet.properties.sheetId;

      // Build deleteDimension requests in REVERSE order so earlier deletes
      // don't shift later target indices.
      var deleteRequests = existingRowsForCycle
        .slice()
        .sort((a, b) => b - a)
        .map(ri => ({
          deleteDimension: {
            range: {
              sheetId: sheetId,
              dimension: 'ROWS',
              startIndex: ri,        // 0-indexed in API; ri already 0-indexed
              endIndex: ri + 1,
            },
          },
        }));
      await client.spreadsheets.batchUpdate({
        spreadsheetId: spreadsheetId,
        resource: { requests: deleteRequests },
      });
      console.log('Deleted ' + existingRowsForCycle.length + ' existing C' + cycle + ' rows before re-write');
    }

    await client.spreadsheets.values.append({
      spreadsheetId: spreadsheetId,
      range: "'Edition_Coverage_Ratings'!A:A", // infrastructure.22: anchor on column A (G-EC70 class; proven on the tab 2026-12-09)
      valueInputOption: 'RAW',
      resource: { values: outputRows }
    });

    console.log('\nWritten ' + outputRows.length + ' domain ratings to Edition_Coverage_Ratings');
  } catch (e) {
    console.error('Failed to write:', e.message);
    process.exit(1);
  }
})();
