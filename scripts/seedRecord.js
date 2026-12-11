'use strict';
/**
 * scripts/seedRecord.js — the engine's story seeds lead a reporter's record (pipeline.118; builder 2026-11-27: "They go
 * to their slice like I told you when we started"; the seed contract, docs/research/2026-07-05-mike-seed-contract.md:
 * "here's what happened and to whom, search canon to support and write an article … provide the exact citizens,
 * neighborhoods, businesses effected by the story seed (aka engine event)").
 *
 * The engine writes Story_Seed_Deck inside the Cycle (phase07 buildContractSeeds). Since 2026-11-21 the seat-file
 * records carried none of it. leadWithSeeds(slice, seat, rows, profiles, kit) puts the seat's seeds for the Cycle
 * first in its facts — what happened, where, to whom (each citizen's own line), the businesses — and those citizens
 * first among the people it can go to. The row directs nothing: no angle, no hook, no voice. The seat's own record
 * rides behind, whole.
 */
const VERSION = 'SEEDS-2';   // pipeline.131 Cut 1: route tightening + the seed's people/business labels (busts the cached slices)
const MAX_SEEDS = 10;

// Which seeds are a seat's. desk: the seed's Desk; domain: its Domain; why: words in what happened (never the business
// list — exact targets first, then the hood's backdrop draw; buildContractSeeds.js:699-728). A seed can go to more
// than one seat.
// pipeline.131 Cut 1 — tighten, never delete a word:
//   not: a phrase cut from what happened before `why` reads it ("foot traffic" is not traffic; an art market is no kitchen)
//   notIn: { domain, re } — `re` cut only from a seed of that Domain (the sports week's "The town watched" line)
//   place: a `spotted at <place>` part counts only when the place is one this seat covers (placeOk below)
// engine.395 Task 1: health, transit and the neighborhood desk also take a chaos lead the deck files to them by
// Domain (HEALTH / TRANSIT / NEIGHBORHOOD), OR'd with their words — most chaos scenes carry none of them.
const ROUTES = {
  'business-desk': { desk: /^business$/i },
  'carmen-delaine': { desk: /^civic$/i, why: /initiative|fund\b|council|vote|is (?:operational|stalled|dispatch-live|construction-active|disbursement-active|design-phase|legislation-filed)|coverage/i },
  'luis-navarro': { desk: /^civic$/i, why: /stalled|sitting|blocked|has not|overdue|capped/i },
  'rachel-torres': { domain: /^SAFETY$/i, why: /\bOARI\b|arrest|crime|police|without cuffs|crisis ended/i },
  'trevor-shimizu': { domain: /^TRANSIT$/i, why: /transit|traffic|gridlock|ridership|\bBART\b|station|I-880|snarl/i, not: /foot traffic/ig },
  'lila-mezran': { domain: /^HEALTH$/i, why: /health|clinic|hospital|illness|\bsick\b|\bflu\b|dental|medical/i },
  'angela-reyes': { why: /school|youth|apprentice|student|tutoring|classroom/i },
  'noah-tan': { why: /weather|storm|\bheat\b|\brain\b|air quality|smoke|flood|fog/i },
  'elliot-graye': { why: /congregation|church|temple|masjid|parish|\bfaith\b|vigil|grief gathering|pantry|interfaith|assistance fund|prayer|seniors lunch/i },
  'kai-marston': { why: /gallery|theatre|theater|playhouse|\barts?\b|mural|concert|festival|cultural center/i },
  'mason-ortega': { why: /restaurant|kitchen|bistro|\bcafe\b|tavern|taproom|tap room|\bfood\b|bakery|market/i, not: /\b(?:art|garden) market\b/ig },
  'sharon-okafor': { why: /spotted at|block party|nightlife|\bclub\b|lounge|party/i, place: 'evening' },
  'celeste-tran': { why: /keeps saying the name|spotlight moved|Tier \d|watched|trending/i, notIn: { domain: /^SPORTS$/i, re: /\bwatched\b/ig } },
  'maria-keen': { desk: /^culture$/i, domain: /^NEIGHBORHOOD$/i, why: /moved from|married|household|planning to leave|block party|briefing|market|residents/i }
};

// A cause fragment that is the engine's arithmetic, not something that happened.
const ARITHMETIC = /×|clamped|sentimentWeight|^carryover:|\(0, capped\)|^[a-zA-Z/]+ [+-]?\d*\.\d+$/;
// pipeline.131 Cut 1: the edition-coverage tally ("Edition coverage lifted the city: traffic +0.02, … nightlife +0.09")
// is the paper's own effect on the dials. It stays in the seed's text and routes the seed to no seat.
const TALLY = /^Edition coverage lifted the city:/i;
// A place someone goes out to (the evening beat): by its name or its Business_Ledger sector.
const EVENING_PLACE = /\bbar\b|nightlife|lounge|\bclub\b|karaoke|wine|tap ?room|taproom|tavern|pub\b|brewery|restaurant|dining|\bcafe\b|kitchen|bistro|entertainment|cultural|theat(?:er|re)|music|\bmarkets?\b|mercado|grocery|food hall/i;

function clean(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
function happened(row) { return clean(row.Why).split(/\s*\|\s*/).map(clean).filter((p) => p && !ARITHMETIC.test(p)); }

function bizIndex(businesses) {
  if (!Array.isArray(businesses)) return null;
  const idx = new Map();
  for (const b of businesses) { const n = clean(b && b.Name).toLowerCase(); if (n) idx.set(n, b); }
  return idx;
}
// A sighting place passes on its own name, else on its Business_Ledger sector. A place with no ledger row passes when a
// ledger was given (the row cannot say it is not a night out); with no ledger at all, the name alone decides.
function eveningPlace(place, idx) {
  const name = clean(place);
  if (EVENING_PLACE.test(name)) return true;
  if (!idx) return false;
  const row = idx.get(name.toLowerCase());
  return row ? EVENING_PLACE.test(clean(row.Sector)) : true;
}
// What happened, as the seat's route reads it: the tally out, the route's cut phrases out, sightings of places off its beat out.
function routeText(route, row, parts, idx) {
  let text = parts.filter((p) => !TALLY.test(p)).join(' | ');
  if (route.not) text = text.replace(route.not, ' ');
  if (route.notIn && route.notIn.domain.test(clean(row.Domain))) text = text.replace(route.notIn.re, ' ');
  if (route.place === 'evening') text = text.replace(/spotted at ([^|]+)/gi, (m, place) => (eveningPlace(place, idx) ? m : ' '));
  return text;
}

// Every seed of the Cycle that routes to the seat, major first, before the MAX_SEEDS cut. opts.businesses: the
// Business_Ledger rows (for a sighting's place); absent, a place's own name decides.
function routeMatches(slug, rows, cycle, opts = {}) {
  const route = ROUTES[slug];
  if (!route) return [];
  const idx = bizIndex(opts.businesses);
  const out = [];
  for (const r of rows || []) {
    if (Number(r.Cycle) !== Number(cycle)) continue;
    const parts = happened(r);
    if (!parts.length) continue;
    const text = routeText(route, r, parts, idx);
    const deskOk = route.desk ? route.desk.test(clean(r.Desk)) : true;
    const hit = (route.domain && route.domain.test(clean(r.Domain))) || (route.why && route.why.test(text)) || (!route.why && !route.domain && route.desk);
    if (!deskOk || !hit) continue;
    out.push({ row: r, parts });
  }
  out.sort((a, b) => (/^major$/i.test(clean(a.row.Class)) ? 0 : 1) - (/^major$/i.test(clean(b.row.Class)) ? 0 : 1));
  return out;
}

function seedsForSeat(slug, rows, cycle, opts = {}) {
  return routeMatches(slug, rows, cycle, opts).slice(0, MAX_SEEDS);
}

// pipeline.131 Cut 1: the labels say what the row holds. Citizens: the event's exact targets first, then a draw from the
// seed's hood (citywide: from the whole city), each with a line from their own week (buildContractSeeds.js:368-410,
// :778-781). Businesses: the event's own first, then the hood's backdrop draw; a citywide seed draws none (:699-728).
function seedText(s) {
  const r = s.row;
  const hood = clean(r.Neighborhood);
  const inHood = hood && !/^citywide$/i.test(hood);
  const who = clean(r.CitizenEvents).split(/\s*\|\s*/).map(clean).filter(Boolean);
  const biz = clean(r.Businesses).split(/\s*;\s*/).map((b) => b.replace(/^BIZ-\d+\s+/i, '').trim()).filter(Boolean);
  return (inHood ? hood + ': ' : '') + s.parts.join('. ').replace(/\.\.$/, '.') +
    (who.length ? (/·\s*drawn\s*$/.test(clean(r.What))
      // engine.395 Task 2 (grok §2): a chaos hit that named no one — every person on it is a draw from the block
      ? ' — People on this seed (drawn from ' + (inHood ? hood : 'across the city') + '; the event named no one; each line is from that person\'s own week): '
      : ' — People on this seed (anyone the event reached, then others drawn from ' + (inHood ? hood : 'across the city') +
      '; each line is from that person\'s own week): ') + who.join('; ') : '') +
    (biz.length ? ' — Businesses on this seed' + (inHood ? ' (the event\'s own, then others in ' + hood + ')' : '') + ': ' + biz.join(', ') : '');
}

function leadWithSeeds(slice, seat, rows, profiles, K, opts = {}) {
  if (!slice || slice.empty || !ROUTES[seat.slug]) return slice;
  const seeds = seedsForSeat(seat.slug, rows, slice.cycle, opts);
  slice.seedsVersion = VERSION;
  slice.seeds = seeds.map((s) => s.row.SeedID || null);
  if (!seeds.length) return slice;
  const lead = seeds.map((s) => ({ text: seedText(s), src: 'Story_Seed_Deck ' + (s.row.SeedID || '') + ' C' + slice.cycle }));
  const facts = lead.concat(slice.facts || []);
  slice.facts = facts;
  slice.prewrite.anchorFacts = facts.map((f) => f.text);
  slice.prewrite.evidence = facts;
  if (slice.prewrite.factCap) slice.prewrite.factCap = Number(slice.prewrite.factCap) + lead.length;
  // the seeds' own citizens first among the people the seat can go to, each with what they lived
  const people = [];
  for (const s of seeds) {
    const ids = clean(s.row.Citizens).split(/\s*;\s*/).map((t) => (t.match(/^(POP-\d+)/i) || [])[1]).filter(Boolean);
    const evs = clean(s.row.CitizenEvents).split(/\s*\|\s*/).map(clean);
    ids.forEach((id, i) => {
      const popid = id.toUpperCase();
      if (popid === seat.popid || K.isMediaStaff(profiles, popid) || people.some((p) => p.popid === popid)) return;
      const why = evs[i] || s.parts[0];
      const p = K.personFromProfile(profiles, popid, why, clean(s.row.Neighborhood) || null);
      if (p) { p.profile = p.profile + ' — ' + why; people.push(p); }
    });
  }
  const rest = (slice.citizens || []).filter((c) => !people.some((p) => p.popid === c.popid));
  slice.citizens = people.concat(rest);
  if (slice.prewrite.peopleCap) slice.prewrite.peopleCap = Math.max(Number(slice.prewrite.peopleCap), Math.min(people.length + 8, 30));
  return slice;
}

module.exports = { VERSION, ROUTES, leadWithSeeds, seedsForSeat, routeMatches, seedText, happened, eveningPlace };
