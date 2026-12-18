/**
 * ============================================================================
 * Citizens Events Engine v2.9 (engine.67 life-state gate)
 * ============================================================================
 *
 * v2.9 (S325, engine.67): life-state hard gate — deriveLifeState_ per citizen
 * (citizenContextBuilder.js), pool filtered via isEventEligible_ before draw.
 * Impossible content gated (Mike ruling): no work/money/nightlife for kids,
 * no retirement texture for the working. child/teen split out of youth band
 * with their own age pools.
 *
 * Backward compatible:
 * - LifeHistory line remains: "[PrimaryTag] text"
 * - LifeHistory_Log "EventTag" column receives: "PrimaryTag|tagA|tagB|..."
 *
 * v2.7 Additive upgrades (NO schema breaks):
 * - TraitProfile consumption: reads R-TraitProfile from compressLifeHistory v1.1
 * - Archetype-weighted pool selection (Connector gets +social, Watcher +reflective, etc.)
 * - Motif injection: recurring venues/phrases from profile appear organically
 * - Tone-aware template slotter: plain/noir/bright/tense/tender (no narrator voice)
 * - Template spam cooldown (prevents repeated template events)
 * - Continuity penalty for tag repetition from profile
 *
 * v2.6 Features (retained):
 * - crimeMetrics v1.2 integration: QoL-aware event pools
 * - neighborhoodDynamics v2.6 integration via getNeighborhoodDynamics_()
 * - Weather v3.5 full integration (precipitationIntensity, visibility, front types)
 * - Patrol strategy awareness in event flavor
 * - Crime-aware event pools for low-QoL neighborhoods
 *
 * v2.5 Features (retained):
 * - Tailors events using citizen attributes (age group, occupation, neighborhood, tier)
 * - Uses relationship graphs to pull named contacts + bond-context templates
 * - Adds lightweight memory/continuity (recent events + unresolved threads)
 * - Adds templated narrative slots with neighborhood venues/institutions
 * - Keeps sports generalized (season-stage only; no specific teams)
 *
 * Determinism:
 * - Uses ctx.rng() if provided
 * - Else uses ctx.config.rngSeed via mulberry32_
 * - Else falls back to Math.random
 * ============================================================================
 */

/** RNG (optional determinism via ctx.config.rngSeed) */
// mulberry32_ def deleted S199 (Phase B.5 collision dedup) —
// canonical impl lives in phase07-evening-media/textureTriggers.js,
// resolved via Apps Script flat namespace.

/**
 * Give each eligible Event_Content_Ledger PoolKey equal aggregate draw mass
 * without changing the ledger's total mass against hardcoded events.
 *
 * Row weights still control selection WITHIN a PoolKey. Hardcoded entries have
 * no eclPoolKey and are untouched. No RNG is consumed here.
 *
 * engine.349 Task 14: a row behind a dial term carries `dialShare` (0..1, the share of its
 * Weight this citizen is offered), read at the draw (pickWeighted_). A PoolKey's bucket is
 * scaled by how far the PoolKey is open to the citizen — its most-open row's share — and
 * split inside by what each row is offered at (weight x share). So: a PoolKey whose rows all
 * sit behind one dial term gets that share of a bucket, not a whole one (agy 2026-11-18 §5b);
 * a part-offered row beside plain rows takes only its share from them, and at share 0 they
 * hold the bucket as if it were absent (agy 2026-11-19 §3). Running it again on balanced
 * weights changes nothing (it runs once per event draw).
 *
 * engine.393 (a): a PoolKey may carry a pool weight (Event_Content_Ledger Kind=pool row, set on the entry at
 * injection as eclPoolWeight, a number > 0). With every key present at 1 the path is the one above, operation for
 * operation. Otherwise a key's bucket is ledgerTotal x w / (sum of w over the keys present): a weight is a share
 * among library pools, and the library's total against the coded lines stays where it is. Still idempotent.
 */
function balanceContentLedgerPoolWeights_(pool) {
  var groups = {};
  var keys = [];

  for (var i = 0; i < pool.length; i++) {
    var entry = pool[i];
    if (!entry.eclPoolKey) continue;
    var weight = Math.max(0.001, Number(entry.weight || 1));
    var share = (typeof entry.dialShare === 'number') ? entry.dialShare : 1;
    if (!groups[entry.eclPoolKey]) {
      groups[entry.eclPoolKey] = { entries: [], offered: 0, open: 0, w: (typeof entry.eclPoolWeight === 'number' && entry.eclPoolWeight > 0) ? entry.eclPoolWeight : 1 };
      keys.push(entry.eclPoolKey);
    }
    var g = groups[entry.eclPoolKey];
    g.entries.push(entry);
    g.offered += weight * share;          // what this citizen is offered of the PoolKey
    if (share > g.open) g.open = share;   // how far the PoolKey is open to them: its most-open row
  }

  if (keys.length < 2) return pool;

  // A PoolKey's whole mass is what it is offered at, over how far it is open: an all-plain
  // PoolKey counts its weights, an all-gated one counts them in full too (so re-running this
  // on balanced weights changes nothing).
  var ledgerTotal = 0;
  for (var t = 0; t < keys.length; t++) ledgerTotal += groups[keys[t]].offered / groups[keys[t]].open;
  if (ledgerTotal <= 0) return pool;

  var bucketMass = ledgerTotal / keys.length;
  var wSum = 0, weighted = false;
  for (var wk = 0; wk < keys.length; wk++) { wSum += groups[keys[wk]].w; if (groups[keys[wk]].w !== 1) weighted = true; }
  for (var k = 0; k < keys.length; k++) {
    var group = groups[keys[k]];
    if (weighted) bucketMass = ledgerTotal * group.w / wSum;   // engine.393 (a)
    for (var j = 0; j < group.entries.length; j++) {
      var row = group.entries[j];
      var rowWeight = Math.max(0.001, Number(row.weight || 1));
      // the row's draw mass (weight x dialShare, pickWeighted_) comes to
      // bucketMass x open x (its offered mass / the PoolKey's offered mass)
      row.weight = bucketMass * group.open * (rowWeight / group.offered);
    }
  }
  return pool;
}

// engine.290 move 6 — the commute lines (Event_Content_Ledger PoolKey
// occupation.transit, Conditions transitdisrupted) enter a citizen's pool with
// the mass the single hardcoded commute line had (1.15) however many rows the
// library holds: rows split it by their own Weight. The gate decides IF a
// citizen gets a commute moment; the library decides which words.
var TRANSIT_COMMUTE_POOL = 'occupation.transit';
var TRANSIT_COMMUTE_MASS = 1.15;

function transitCommuteMass_(pool) {
  var total = 0, i;
  for (i = 0; i < pool.length; i++) if (pool[i].transitCommute) total += Math.max(0.001, Number(pool[i].weight || 1));
  if (!(total > 0)) return pool;
  for (i = 0; i < pool.length; i++) {
    if (!pool[i].transitCommute) continue;
    pool[i].weight = TRANSIT_COMMUTE_MASS * Math.max(0.001, Number(pool[i].weight || 1)) / total;
  }
  return pool;
}

/**
 * engine.290 move 6 — the hoods a BART-train chaos hit reached this cycle with
 * a real delay (S.chaosTransit, Phase 4; a clean run is no commute moment).
 */
function transitChaosTrainHoods_(S) {
  var out = [];
  var hits = (S && S.chaosTransit && S.chaosTransit.hits) || [];
  for (var i = 0; i < hits.length; i++) {
    if (Number(hits[i].d) > 0 && hits[i].h && out.indexOf(hits[i].h) < 0) out.push(hits[i].h);
  }
  return out;
}

// engine.94 Task 3 — bounded grief response content. These lines never name or
// infer the deceased; machine provenance remains in MemoryRegisters.grief.
// Category choice is deliberately uniform/structural. World_Config controls
// whether a reserved response occurs and how the ordinary pool is biased.
var GRIEF_RESPONSE_POOL_ = [
  { text: 'let a call go unanswered and stayed with the quiet for a while', tags: ['grief:withdrawal'] },
  { text: 'kept the evening small and did not explain why', tags: ['grief:withdrawal'] },
  { text: 'paused over a small reminder of someone they had lost', tags: ['grief:memorial'] },
  { text: 'made room for a memory that arrived without warning', tags: ['grief:memorial'] },
  { text: 'answered a check-in from someone who knew not to rush the conversation', tags: ['grief:reconnection'] },
  { text: 'accepted quiet company without needing to fill the silence', tags: ['grief:reconnection'] }
];

function applyGriefPoolWeights_(pool, griefConfig) {
  if (!pool || !griefConfig) return pool;
  for (var i = 0; i < pool.length; i++) {
    var entry = pool[i];
    var tags = entry.tags || [];
    var publicActivity = false;
    var livingSupport = false;
    // engine.356: a night in with a programme is tagged source:prevEvening like the rest of the pool but
    // is not public activity — without this the grief weighting pushed a grieving citizen away from
    // staying in (the first cut missed it).
    var nightIn = tags.indexOf('evening:watched') >= 0 || tags.indexOf('evening:watchedSports') >= 0;
    for (var t = 0; t < tags.length; t++) {
      var tag = tags[t];
      if (nightIn) break;
      if (tag === 'source:fame' || tag === 'source:prevEvening' ||
          tag === 'source:firstFriday' || tag === 'source:sports' ||
          tag === 'source:holiday' || tag === 'evening:cityEventAttend') publicActivity = true;
      if (tag === 'source:familyLife' || tag === 'source:faith' ||
          tag === 'source:communityLife' || tag === 'relationship:alliance' ||
          tag === 'relationship:mentorship') livingSupport = true;
    }
    var mod = 1;
    if (publicActivity) mod *= griefConfig.publicActivityMultiplier;
    if (livingSupport) mod *= griefConfig.supportMultiplier;
    if (mod !== 1) entry.weight = (entry.weight || 1) * mod;
  }
  return pool;
}

// engine.214 8a Cut B — the hood trajectory reaches a citizen as their reaction to
// the hood, not a fact about it. The trajectory label picks the direction; the
// citizen's dials pick the reaction (hoodReactionMult_, in the T5 loop). Each side
// carries two entries: the reactions running with the trajectory share 2/3 of
// today's branch mass, the ones against it 1/3, so at neutral dials the set leans
// 2:1 the hood's way. <hood> is replaced with the hood name.
var HOOD_REACTIONS_ = {
  growth: {
    withT:   [['brag', 'up', 'caught themselves bragging a little about the neighborhood lately'],
              ['humble', 'up', 'felt quietly lucky to call <hood> home']],
    against: [['complain', 'down', 'grumbled about the neighborhood over coffee'],
              ['complain', 'down', 'griped about <hood> over dinner']]
  },
  decay: {
    withT:   [['complain', 'down', 'complained about the neighborhood to anyone who\'d listen'],
              ['complain', 'down', 'vented about <hood> on the walk home']],
    against: [['humble', 'up', 'shrugged off the grumbling about <hood> and got on with the week'],
              ['defend', 'up', 'stuck up for the neighborhood to a friend across town']]
  }
};

// mass = the branch's total weight (today's pw(1.1, mi) + pw(1.0, mi)).
// Returns [] for a steady or blank trajectory.
function hoodReactionSet_(trajectory, mass, neighborhood) {
  if (!HOOD_REACTIONS_.hasOwnProperty(trajectory)) return [];
  var set = HOOD_REACTIONS_[trajectory];
  var dir = trajectory === 'growth' ? 'up' : 'down';
  var out = [];
  var sides = [[set.withT, mass / 3], [set.against, mass / 6]];
  for (var si = 0; si < sides.length; si++) {
    for (var ri = 0; ri < sides[si][0].length; ri++) {
      var r = sides[si][0][ri];
      out.push({
        text: r[2].replace('<hood>', neighborhood),
        tags: ['source:nbhdState', 'state:trajectory-' + dir, 'react:' + r[0], 'dial:outabout:' + r[1]],
        weight: sides[si][1]
      });
    }
  }
  return out;
}

// One dial per reaction (engine.32 T5 band multipliers, 0.5..1.5).
function hoodReactionMult_(reactTag, dm) {
  if (reactTag === 'react:brag' || reactTag === 'react:defend') return dm.sociability;
  if (reactTag === 'react:humble') return dm.warmth;
  if (reactTag === 'react:complain') return 2 - dm.composure;
  throw new Error('engine.214: no dial for reaction tag ' + reactTag);
}

// engine.214 8a Cut C — the citizen's spot. Builder 2026-10-19: things happen to the citizen at their
// own place ("my taco spot closed for repairs"), and a spot the engine fires lets the cron build on it.
// One spot per citizen from the parent hood's open food / retail rows (the business phase's spot map), stable across
// Cycles: the highest spotRank_ wins (ties by BIZ_ID), so a closure or an opening moves only the
// citizens whose spot it was or who take the new one. Lines come only from the spot's own facts this
// Cycle; an all-steady spot offers nothing. The record's own words: a blowout darkens the block.
var SPOT_CHAOS_LINES_ = {
  minor_fire: 'heard <Name> had a small fire this week',
  major_blaze_contained: 'heard <Name> had a fire this week — contained',
  transformer_blowout: 'heard the block around <Name> went dark when a transformer blew',
  forced_temporary_closure: 'heard <Name> was temporarily shut pending an inspection'
};

// FNV-1a over "POPID|BIZ_ID", then the murmur3 fmix32 finalizer — FNV-1a alone barely moves when only
// the last digit of a BIZ-000NN id differs, which would hand most of a hood the same spot.
function spotRank_(popId, bizId) {
  var s = String(popId) + '|' + String(bizId), h = 2166136261;
  for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

// engine.356 cut A5: the two right-edge cells of a LifeHistory_Log row, read off the line's own tags —
// PlaceId: the first place:<id> that is an id (BIZ-, PRG-, a household id; never the unresolved words
// employer / their-home / congregation), WithPopId: the contactPopId. Blank where the line has neither —
// an empty cell here is a line with no place or no second person, not a gap.
function lifeLogEdgeCells_(tags) {
  var place = '', withPop = '';
  for (var i = 0; i < (tags || []).length; i++) {
    var t = String(tags[i]);
    if (!place && t.indexOf('place:') === 0) {
      var pv = t.slice(6).trim();
      if (pv && pv !== 'employer' && pv !== 'their-home' && pv !== 'congregation') place = pv;
    } else if (!withPop && t.indexOf('contactPopId:') === 0) {
      withPop = t.slice(13).trim();
    }
  }
  return [place, withPop];
}

function spotTag_(tags) {
  for (var i = 0; i < (tags || []).length; i++) if (String(tags[i]).indexOf('spot:') === 0) return true;
  return false;
}

// engine.356 cut C (builder 2026-11-26: "Let's build it and see how it looks"): pickedId is the citizen's own
// pick (their last row on the Spot_Picks tab, appended by their wake). It is their spot while it is on the list
// handed in — a business that closed, changed class, or sits in a hood they left is not on it, and the fixed-hash
// pick below stands in. No roll either way.
function citizenSpotFor_(hoodSpots, popId, pickedId) {
  if (!hoodSpots || !hoodSpots.length || !popId) return null;
  if (pickedId) for (var p = 0; p < hoodSpots.length; p++) if (String(hoodSpots[p].id) === pickedId) return hoodSpots[p];
  var best = null, bestRank = -1;
  for (var i = 0; i < hoodSpots.length; i++) {
    var sp = hoodSpots[i], rk = spotRank_(popId, sp.id);
    if (rk > bestRank || (rk === bestRank && String(sp.id) < String(best.id))) { best = sp; bestRank = rk; }
  }
  return best;
}

// Builder 2026-10-20: "change the ratio to happen 1 every 10 cycles" — every spot fact weighs the same, sized so a
// holder draws its line about 1 Cycle in 10 against the C113 bench pool (≈ 263 usable mass a slot, ≈ 2.5 slots;
// receipt in plan engine.214 step 8). Above the state pool's cap 6 by the builder's rate; re-measure if the pool's size moves.
var SPOT_LINE_WEIGHT_ = 11;

function citizenSpotLines_(spot) {
  if (!spot) return [];
  var out = [];
  var line = function(text, ev, up) {
    out.push({ text: text.replace('<Name>', function() { return spot.name; }),
      tags: ['source:nbhdState', 'spot:' + ev, 'dial:outabout:' + (up ? 'up' : 'down')], weight: SPOT_LINE_WEIGHT_ });
  };
  var chaos = spot.chaos || [];
  for (var c = 0; c < chaos.length; c++) {
    if (SPOT_CHAOS_LINES_.hasOwnProperty(chaos[c])) line(SPOT_CHAOS_LINES_[chaos[c]], chaos[c], false);
  }
  var streak = Number(spot.streak) || 0;
  if (streak >= 2) line('has watched <Name> go quiet lately', 'quiet', false);
  if (Number(spot.shed) > 0) line('heard <Name> let some staff go', 'shed', false);
  if ((Number(spot.prevStreak) || 0) >= 2 && streak === 0) line('was glad to see <Name> steadier again', 'recovery', true);
  if (spot.lift) line('felt a lift at <Name> after the win', 'lift', true);
  return out;
}

// ═══════════════════════════════════════════════════════════════════════════
// engine.148 P3 — citizen-event texture, venues and institutions by place label.
// Every hood gets the pool for its Neighborhood_Map.EmployerCharacter label
// (a label with no pool throws); the twelve original hoods keep their bespoke
// lines on top. Resolved by hoodTexturePool_ (canonNeighborhoodLoader.js).
// ═══════════════════════════════════════════════════════════════════════════
var CITIZEN_EVENT_TEXTURE_BY_CHARACTER_ = {
  'institutional': ["passed the civic offices on routine business", "felt the official rhythm of the district", "noticed lines outside a public counter"],
  'clinic': ["passed a clinic with a full waiting room", "felt the neighborhood's caring, worn pace", "noticed a health worker heading home"],
  'schools-retail': ["walked the main street at school pickup", "stopped by a corner shop near the school", "felt the block's after-school bustle"],
  'campus': ["cut through the campus on an errand", "noticed new construction beside the old blocks", "felt the neighborhood's young energy"],
  'transit-retail': ["passed through the station crowd", "stopped at a vendor near the transit stop", "felt the neighborhood's constant motion"],
  'nightlife': ["walked past bars opening for the evening", "felt the district's night energy building", "noticed the crowd gathering on the corner"],
  'professional': ["stopped by a shop along the avenue", "felt the neighborhood's orderly hum", "noticed the office crowd heading home"],
  'residential': ["walked the quiet residential blocks", "waved to a neighbor on the porch", "enjoyed the calm of the street"],
  'retail': ["browsed the storefronts briefly", "noticed a line outside a popular shop", "felt the shopping-street bustle"],
  'medical': ["passed the hospital at shift change", "stopped for coffee with the scrubs crowd", "felt the steady rhythm of the district"],
  'family-retail': ["stopped by the market street for familiar flavors", "noticed generations mixing outside the shops", "felt the neighborhood's family warmth"],
  'mixed': ["stopped at the corner store", "walked past apartments and storefronts sharing the block", "felt the neighborhood's patchwork rhythm"],
  'village-retail': ["walked the village main street", "stopped by the bakery", "felt the neighborhood's small-town pace"],
  'service-labor': ["caught the early bus with the shift crowd", "noticed the working rhythm of the block", "felt the neighborhood's tired resolve"],
  'arts': ["walked past a new mural on the corridor", "noticed a gallery opening", "felt the neighborhood's creative pulse"],
  'stadium': ["walked past the arena on an event day", "noticed vendors setting up on the concourse", "felt the district's pregame buzz"],
  'construction': ["walked past a rising building frame", "noticed cranes over the block", "felt the neighborhood's boom-time churn"]
};

var CITIZEN_EVENT_TEXTURE_BESPOKE_ = {
  "Temescal": ["grabbed coffee at a Temescal cafe", "noticed the neighborhood's creative energy", "browsed the Temescal Alley shops"],
  "Downtown": ["navigated Downtown's busy streets", "felt the pulse of the city center", "passed by City Hall on routine business"],
  "Fruitvale": ["enjoyed the Fruitvale community vibe", "stopped by a familiar Fruitvale spot", "appreciated the neighborhood's cultural richness"],
  "Lake Merritt": ["took a moment by the lake", "enjoyed Lake Merritt's evening calm", "watched joggers circle the lake"],
  "West Oakland": ["noticed West Oakland's changing landscape", "felt the neighborhood's industrial rhythm", "passed by historic Victorian homes"],
  "Laurel": ["appreciated Laurel's quiet streets", "enjoyed the residential calm", "stopped by Laurel's small shops"],
  "Rockridge": ["browsed Rockridge's shops briefly", "walked under Rockridge's tree canopy", "grabbed something from College Avenue"],
  "Jack London": ["felt Jack London's waterfront energy", "noticed activity near the estuary", "enjoyed the district's evening atmosphere"],
  "Uptown": ["walked through Uptown's gallery district", "noticed the neighborhood's artistic energy", "passed by the Fox Theater"],
  "KONO": ["explored KONO's creative spaces", "noticed murals along the corridor", "felt the neighborhood's DIY spirit"],
  "Chinatown": ["stopped by Chinatown for familiar flavors", "appreciated the neighborhood's bustling energy", "noticed the blend of old and new storefronts"],
  "Piedmont Ave": ["strolled along Piedmont Avenue", "enjoyed the neighborhood's boutique charm", "appreciated the leafy residential streets"]
};

var CITIZEN_VENUES_BY_CHARACTER_ = {
  'institutional': ["a public office lobby", "a civic plaza", "a bench outside the courthouse"],
  'clinic': ["a clinic waiting room", "a pharmacy counter", "a cafe near the clinics"],
  'schools-retail': ["the school gate", "a corner shop", "the main street sidewalk"],
  'campus': ["a warehouse-campus yard", "a converted-warehouse cafe", "a new-construction corner"], // engine.371: a campus is a firm in an old warehouse (INSTITUTIONS.md West Oakland), not a college
  'transit-retail': ["the station plaza", "a vendor by the transit stop", "a market near the tracks"],
  'nightlife': ["a bar patio", "a venue doorway", "a late-night counter"],
  'professional': ["a cafe on the avenue", "a bookstore corner", "a tidy sidewalk stretch"],
  'residential': ["a front porch", "a quiet side street", "a small park"],
  'retail': ["a storefront window", "a busy shopping block", "a coffee line"],
  'medical': ["the hospital cafeteria", "a coffee cart by the entrance", "a bench on the hospital grounds"],
  'family-retail': ["a family-run counter", "the market street", "a bakery line"],
  'mixed': ["the corner store", "an apartment stoop", "a mixed-use block"],
  'village-retail': ["the village main street", "the bakery", "a small-town cafe"],
  'service-labor': ["a bus stop before dawn", "a workers' diner", "a corner market"],
  'arts': ["a mural-lined block", "a gallery opening", "a studio doorway"],
  'stadium': ["the arena concourse", "a pregame tailgate", "a sports bar near the arena"],
  'construction': ["a fenced build site", "a lot mid-frame", "a lunch truck by the cranes"]
};

var CITIZEN_VENUES_BESPOKE_ = {
  "Temescal": ["a Temescal cafe", "Temescal Alley", "a small gallery"],
  "Downtown": ["City Hall steps", "a busy plaza", "a late-night diner"],
  "Fruitvale": ["Fruitvale BART area", "a taqueria patio", "a corner market"],
  "Lake Merritt": ["the lakeside path", "the pergola", "a bench near the water"],
  "West Oakland": ["an old warehouse corridor", "a porch-lit block", "a local pop-up"],
  "Laurel": ["a quiet main street", "a neighborhood bakery", "a small park"],
  "Rockridge": ["College Avenue", "a bookstore corner", "a coffee line"],
  "Jack London": ["the waterfront", "a ferry-adjacent corner", "a patio by the estuary"],
  "Uptown": ["Fox Theater frontage", "a gallery opening", "a street mural"],
  "KONO": ["a mural-lined block", "a pop-up studio", "a DIY show space"],
  "Chinatown": ["a lantern-lit storefront", "a small bakery line", "a herb shop"],
  "Piedmont Ave": ["a boutique corner", "a tree-lined cafe", "a calm sidewalk stretch"]
};

var CITIZEN_INSTITUTIONS_BY_CHARACTER_ = {
  'institutional': ["a civic office", "a public service desk"],
  'clinic': ["a community clinic", "a health nonprofit"],
  'schools-retail': ["a school fundraiser", "a merchant association"],
  'campus': ["a campus office", "a warehouse-campus front desk"],
  'transit-retail': ["a transit desk", "a merchant association"],
  'nightlife': ["a venue coordinator", "a nightlife association"],
  'professional': ["a neighborhood association", "a small business association"],
  'residential': ["a neighborhood meetup", "a local council meeting"],
  'retail': ["a merchant association", "a small business association"],
  'medical': ["a hospital office", "a health program"],
  'family-retail': ["a merchant association", "a family business network"],
  'mixed': ["a neighborhood association", "a community workshop"],
  'village-retail': ["a neighborhood association", "a local volunteer circle"],
  'service-labor': ["a workers' center", "a mutual aid table"],
  'arts': ["an artist collective", "an arts nonprofit"],
  'stadium': ["an arena office", "an event crew"],
  'construction': ["a development office", "a trades program"]
};

var CITIZEN_INSTITUTIONS_BESPOKE_ = {
  "Temescal": ["a community board", "a neighborhood association"],
  "Downtown": ["a civic office", "a public service desk"],
  "Fruitvale": ["a community clinic", "a cultural center"],
  "Lake Merritt": ["a volunteer meetup", "a public program"],
  "West Oakland": ["a mutual aid table", "a community workshop"],
  "Laurel": ["a school fundraiser", "a local council meeting"],
  "Rockridge": ["a PTA meeting", "a small business association"],
  "Jack London": ["a port office", "a transit desk"],
  "Uptown": ["an arts nonprofit", "a venue coordinator"],
  "KONO": ["an artist collective", "a community studio"],
  "Chinatown": ["a merchant association", "a family business network"],
  "Piedmont Ave": ["a neighborhood meetup", "a local volunteer circle"]
};

// engine.94 B.1: bounded, code-locked history vocabulary. Exact primary tags
// only; an unknown log tag cannot broaden an authored condition.
var FOLK_MEMORY_LOG_TAGS_ = {
  Death: 1, Setback: 1, Rivalry: 1, 'Transgression-Serious': 1,
  Hospitalized: 1, Critical: 1, Recovering: 1
};

function folkMemoryAdd_(memory, pop, hood, tag, eventCycle) {
  if (hood) {
    var hc = memory.byHood[hood] || (memory.byHood[hood] = {});
    hc[tag] = (hc[tag] || 0) + 1;
  }
  if (pop) {
    var pc = memory.byCitizen[pop] || (memory.byCitizen[pop] = {});
    if (pc[tag] == null || eventCycle > pc[tag]) pc[tag] = eventCycle;
  }
}

function folkMemorySince_(stamp, cycle) {
  if (!stamp || stamp.l === '' || stamp.l === null || stamp.l === undefined) return null;
  var last = Number(stamp.l);
  return isFinite(last) && Math.floor(last) === last && last >= 0 && last <= cycle ? cycle - last : null;
}

function folkMemoryScopes_(memory, pop, hood, cycle, dialCell, bonds) {
  var dial = null;
  try { dial = dialCell ? JSON.parse(String(dialCell)) : null; } catch (e) {}
  var pc = memory.byCitizen[pop] || {};
  var hc = memory.byHood[hood] || {};
  var rival = false;
  for (var i = 0; bonds && i < bonds.length; i++) {
    var b = bonds[i];
    if (b && b.status === 'active' && (b.bondType === 'rivalry' || b.bondType === 'sports_rival')) { rival = true; break; }
  }
  return {
    bereaved: folkMemorySince_(dial && dial.grief, cycle),
    charged: pc.Charged == null ? null : cycle - pc.Charged,
    defaulted: folkMemorySince_(dial && dial.debtDefault, cycle),
    rival: rival,
    hooddeaths: hc.Death || 0,
    hoodcharged: hc.Charged || 0,
    hoodhospital: (hc.Hospitalized || 0) + (hc.Critical || 0),
    hoodclosed: hc.RoutineRetrenched || 0
  };
}

// The content-ledger club scopes (loadEventContentLedger.js DSL asstreak / oaksstreak / clubwon / asseason /
// asplayed / oaksplayed / clubplayed), all read in Phase 2 (applySportsSeason_). The run: the Streak on the club's
// last game row this Cycle (S.sportsWeek[team].lastGameRun, WeekRecord typed or not) — a W run is +n, an L run -n,
// so "the A's third straight win" (asstreak=3) is offered only in a week the A's are on W3. A run the week's own
// record contradicts (a W run in a week with no win, an L run with no loss — agy review F1) is no run: 0. A week with
// no game is 0. Played: S.sportsWeek g > 0. In season: S.sportsSeasonByTeam["A's"] set and not off-season (a week
// with no A's row is not a season week — feed law, no carry). No sports week at all (Phase 2 empty or failed): the
// run terms are null, so every run term fails closed, and the flags are false (agy review F6). Pure.
function clubStreakScopes_(weeks, seasonByTeam) {
  function run(wk) {
    if (!wk || !(wk.g > 0)) return 0;
    var r = wk.lastGameRun;
    if (!r || !(r.n > 0)) return 0;
    if (r.dir === 'W') return wk.w > 0 ? r.n : 0;
    if (r.dir === 'L') return wk.l > 0 ? -r.n : 0;
    return 0;
  }
  function played(wk) { return !!(wk && wk.g > 0); }
  if (!weeks) {
    return { asstreak: null, oaksstreak: null, clubwon: false, asseason: false, asplayed: false, oaksplayed: false, clubplayed: false };
  }
  var sb = seasonByTeam || {};
  var as = run(weeks["A's"]), oaks = run(weeks.Oaks);
  var asPhase = String(sb["A's"] || '').trim().toLowerCase();
  return {
    asstreak: as, oaksstreak: oaks, clubwon: as > 0 || oaks > 0,
    asseason: !!asPhase && asPhase !== 'off-season',
    asplayed: played(weeks["A's"]), oaksplayed: played(weeks.Oaks),
    clubplayed: played(weeks["A's"]) || played(weeks.Oaks)
  };
}

// engine.398: the library's condition checker, lifted out of generateCitizensEvents_ unchanged so the victim pass
// (crimeVictimEngine.js) checks a row's Conditions with the same rules the generator draws by. Apps Script shares one
// global scope; the generator calls these exactly as it did when they were nested (contentDialShare_ stays inside).
// engine.349 Task 14: a dial term (warmth>=60) is a share of the row's Weight, not a cliff —
// nothing 10 points short of the number, half at it, whole 10 points past (the loader marks
// the term `soft`).
var CONTENT_DIAL_RAMP = 10;
function contentDialTermShare_(t, av) {
  var up = (t.op === ">=" || t.op === ">");
  var s = (up ? (av - (t.v - CONTENT_DIAL_RAMP)) : ((t.v + CONTENT_DIAL_RAMP) - av)) / (2 * CONTENT_DIAL_RAMP);
  return s < 0 ? 0 : (s > 1 ? 1 : s);
}

function evalContentConditions_(terms, scopes) {
  if (!terms || !terms.length) return true;
  for (var i = 0; i < terms.length; i++) {
    var t = terms[i];
    if (t.op === "flag") { if (!scopes[t.f]) return false; continue; }
    var actual = scopes[t.f];
    if (actual === null || actual === undefined || actual === "") return false; // missing data narrows, never widens
    if (typeof t.v === "number") {
      var av = Number(actual);
      if (isNaN(av)) return false;
      if (t.soft) { if (!(contentDialTermShare_(t, av) > 0)) return false; continue; } // engine.349 Task 14
      if (t.op === "<=") { if (!(av <= t.v)) return false; }
      else if (t.op === ">=") { if (!(av >= t.v)) return false; }
      else if (t.op === "<") { if (!(av < t.v)) return false; }
      else if (t.op === ">") { if (!(av > t.v)) return false; }
      else if (t.op === "=") { if (av !== t.v) return false; }
      else if (t.op === "!=") { if (av === t.v) return false; }
      else return false;
    } else {
      // engine.350: a value may list alternatives with | — "=" matches any one, "!=" none of them
      var as = String(actual).toLowerCase(), alts = String(t.v).toLowerCase().split("|"), hit = false;
      for (var ai = 0; ai < alts.length; ai++) { if (alts[ai].trim() === as) { hit = true; break; } }
      if (t.op === "=") { if (!hit) return false; }
      else if (t.op === "!=") { if (hit) return false; }
      else return false;
    }
  }
  return true;
}
// ── end of the shared condition checker (engine.398) ──

function generateCitizensEvents_(ctx) {
  // Phase 42 §5.6: SL read/mutate via shared ctx.ledger; commit at Phase 10.
  if (!ctx.ledger) {
    throw new Error('generateCitizensEvents_: ctx.ledger not initialized');
  }
  // engine.94 Task 3: every calibration value is required World_Config state.
  // Validate before any citizen draw so missing keys fail loud, never at the
  // first grief incident after a partial Cycle has already run.
  var griefConfig = getGriefConfig_(ctx);

  // S329 (Grok review item 1): content-ledger row telemetry — the missing
  // feedback arrow (LifeHistory draws -> drafter/prune). Per-cycle, closure-
  // scoped; persisted as one Content_Telemetry row at function end. rowKey =
  // poolKey + '#' + text head (stable across row reorders). fragUse also
  // powers the per-cycle fragment soft cap (review item 5).
  var eclTelemetry = { eligible: {}, draws: {}, composeNull: {}, fragUse: {} };
  function eclRowKey_(poolKey, text) {
    return poolKey + '#' + String(text).slice(0, 40);
  }
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return;
  function idx(n) { return header.indexOf(n); }

  var iTier = idx("Tier");
  var iClock = idx("ClockMode");
  var iLife = idx("LifeHistory");
  var iLastU = idx("LastUpdated");
  var iPopID = idx("POPID");
  var iFirst = idx("First");
  var iLast = idx("Last");
  var iNeighborhood = idx("Neighborhood");
  // engine.356 cut C: each citizen's own pick of a spot — Spot_Picks (POPID, BizId), the last row a citizen wins,
  // a blank BizId clears. No tab, an unreadable tab or no rows → no picks (the fixed-hash spot for everyone).
  // stored: citizens holding a pick; reached: of those, who drew a week; honored: of those, the pick was their spot
  var spotPickByPop_ = {};
  var spotPicks = { stored: 0, reached: 0, honored: 0 };
  try {
    var spSheet = ctx.ss ? ctx.ss.getSheetByName('Spot_Picks') : null;
    if (spSheet && spSheet.getLastRow() > 1) {
      var spVals = spSheet.getDataRange().getValues();
      var spPop = spVals[0].indexOf('POPID'), spBiz = spVals[0].indexOf('BizId');
      if (spPop >= 0 && spBiz >= 0) for (var spr = 1; spr < spVals.length; spr++) {
        var spKey = String(spVals[spr][spPop] || '').trim().toUpperCase();
        if (spKey) spotPickByPop_[spKey] = String(spVals[spr][spBiz] || '').trim();
      }
      for (var spk in spotPickByPop_) if (spotPickByPop_[spk]) spotPicks.stored++;
    }
  } catch (spErr) { spotPickByPop_ = {}; if (typeof Logger !== 'undefined') Logger.log('generateCitizensEvents_ Spot_Picks unreadable, no picks this Cycle: ' + spErr.message); }
  function spotPickOf_(pid) { return spotPickByPop_[String(pid || '').trim().toUpperCase()] || ''; }

  // v2.5: Optional attributes (no schema requirement)
  var iBirthYear = idx("BirthYear");
  // engine.67 step 5b (S325 root-cause): the ledger has NO "Occupation" column —
  // the job column is RoleType. idx("Occupation") returned -1 since the column
  // rename, so occupation = "" for every citizen: the work-texture pool NEVER
  // fired (bench C102-C111 confirmed adult work events = 0) and lifeState.working
  // derived 'none' for every worker. RoleType is the canon job for ENGINE
  // citizens (the occupation pool is already ENGINE-only-gated downstream).
  var iOccupation = idx("Occupation");
  if (iOccupation < 0) iOccupation = idx("RoleType");
  var iEmployerBizCond = idx("EmployerBizId");   // engine.350: the content tab's `employer` condition
  var iTierRole = idx("TierRole");
  var iType = idx("Type");
  var iUsage = idx("UsageCount"); // engine.32 T3 — fame seam (SL appearance counter)
  var iStageRet369 = idx("CareerStage"); // engine.369 Cut 2: a retiree in hospital or custody
  var iUnempSince390 = idx("UnemployedSinceCycle"); // engine.390: out-of-work marker (care / custody keep their own Status)
  var iStatus = idx("Status"); // engine.38 A1-cont (S277) — deceased-exclusion guard
  // S280 column-conditioned depth (Mike-direct): the ledger's family/household/
  // means columns ARE the levers — texture conditions on the citizen's actual
  // row, not on blanket-neutral phrasing. All optional (idx -1 tolerated).
  var iHousehold = idx("HouseholdId");
  var iMarital = idx("MaritalStatus");
  var iNumChildren = idx("NumChildren");
  var iWealth = idx("WealthLevel");
  var iDebtLevel = idx("DebtLevel");          // engine.299 Task 4: the money lines gate on the row's own debt, not DisplacementRisk
  var iMemReg = idx("MemoryRegisters"); // engine.38 B3 read (S283, seams Task 9) — unlived echo source
  var iDialState = idx("DialState");

  if (iTier < 0 || iClock < 0 || iLife < 0 || iLastU < 0 || iPopID < 0) return;

  var lifeLog = ctx.ss.getSheetByName("LifeHistory_Log");
  var S = ctx.summary || (ctx.summary = {});
  var clubScopes = clubStreakScopes_(S.sportsWeek, S.sportsSeasonByTeam); // Phase 2 wrote both; one read for every citizen
  // engine.393 (b): this Cycle's sports phase for the clubphase term — canonical, so a raw override reads as its phase
  // and an unknown one as off-season (canonicalSportsPhase_ logs it once, here, not per citizen).
  var eclClubPhase_ = (typeof canonicalSportsPhase_ === 'function') ? canonicalSportsPhase_(S.sportsSeason) : 'off-season';
  // engine.393 (c): the care rule (Phase2-CareRule). Unset reads off (careGroupOf_). careEmpty = citizens in care whose
  // care pool had no line for them that week (W3: no line from this generator then).
  var careRule393_ = S.careRule || null;
  S.engine393 = { careNarrowed: 0, careEmpty: 0 };
  S.spotPicks = spotPicks;   // engine.356 cut C
  var cycle = S.cycleId || (ctx.config && ctx.config.cycleCount) || 0;

  // The self-arm supplies 8 on live Sheets. The cap follows the log's 12-Cycle
  // retention even when an operator has a larger valid World_Config value.
  var rawFolkWindow = ctx.config && ctx.config.folkMemoryWindow;
  var folkWindow = rawFolkWindow == null ? 8 : Number(rawFolkWindow);
  if (!isFinite(folkWindow) || Math.floor(folkWindow) !== folkWindow || folkWindow < 1) {
    throw new Error('engine.94: invalid World_Config.folkMemoryWindow');
  }
  folkWindow = Math.min(folkWindow, 12);
  var folkMemory = S.folkMemory = { byHood: {}, byCitizen: {} };
  var hoodByPop = {};
  for (var fm = 0; fm < rows.length; fm++) {
    var fmPop = String(rows[fm][iPopID] || '').trim().toUpperCase();
    var fmHood = iNeighborhood >= 0 ? String(rows[fm][iNeighborhood] || '').trim() : '';
    if (!fmPop) continue;
    if (fmHood) hoodByPop[fmPop] = fmHood;
    // RoutineRetrenched is written only to the ledger's LifeHistory column.
    var fmLife = String(rows[fm][iLife] || '').split('\n');
    for (var fl = 0; fl < fmLife.length; fl++) {
      if (fmLife[fl].indexOf('[RoutineRetrenched]') < 0) continue;
      var stamp = fmLife[fl].match(/^Y([0-9]+)C([0-9]+)\b/);
      if (!stamp || Number(stamp[2]) < 1 || Number(stamp[2]) > 52) continue;
      var stampCycle = (Number(stamp[1]) - 1) * 52 + Number(stamp[2]);
      if (stampCycle <= cycle && cycle - stampCycle < folkWindow) {
        folkMemoryAdd_(folkMemory, fmPop, fmHood, 'RoutineRetrenched', stampCycle);
      }
    }
  }

  // engine.38 A2 — anti-inert floor signal. LifeHistory_Log is append-only (no
  // clearer, compressor doesn't touch it), so its Cycle column is a persistent
  // per-citizen "last event cycle" — and it sees coverage from ALL generators,
  // not just this one. One read per cycle builds the map; a citizen dark for
  // more than ANTI_INERT_N cycles is forced to live a quiet week (gate below).
  var ANTI_INERT_N = 3;
  var lastEventCycleByPop = Object.create(null);
  if (lifeLog && typeof lifeLog.getLastRow === "function" && lifeLog.getLastRow() > 1) {
    var logVals = lifeLog.getDataRange().getValues();
    var logHdr = logVals[0] || [];
    var iLogPop = logHdr.indexOf("POPID");
    var iLogCyc = logHdr.indexOf("Cycle");
    var iLogTag = logHdr.indexOf("EventTag");
    var iLogHood = logHdr.indexOf("Neighborhood");
    if (iLogPop >= 0 && iLogCyc >= 0) {
      for (var lv = 1; lv < logVals.length; lv++) {
        var lp = logVals[lv][iLogPop];
        var lc = Number(logVals[lv][iLogCyc]) || 0;
        if (lp && (!(lp in lastEventCycleByPop) || lc > lastEventCycleByPop[lp])) {
          lastEventCycleByPop[lp] = lc;
        }
        if (iLogTag < 0 || !lp || !lc || lc > cycle || cycle - lc >= folkWindow) continue;
        var primary = String(logVals[lv][iLogTag] || '').split('|')[0].trim();
        if (!FOLK_MEMORY_LOG_TAGS_[primary]) continue;
        var lpNorm = String(lp).trim().toUpperCase();
        var logHood = iLogHood >= 0 ? String(logVals[lv][iLogHood] || '').trim() : '';
        folkMemoryAdd_(folkMemory, lpNorm, hoodByPop[lpNorm] || logHood, primary, lc);
      }
    }
  }

  // Judicial rows have their own hood and arrest Cycle; the LifeHistory arrest
  // text is not a bracket tag. Reuse the cache already opened by the lifecycle.
  var judicial = ctx.cache && ctx.cache.getData('Judicial_Ledger');
  if (ctx.cache && (!judicial || !judicial.exists || !judicial.values || !judicial.values.length)) {
    throw new Error('engine.94: Judicial_Ledger cache missing');
  }
  if (judicial && judicial.values && judicial.values.length) {
    var jv = judicial.values, jh = jv[0];
    var jPop = jh.indexOf('POPID'), jHood = jh.indexOf('Neighborhood'), jCycle = jh.indexOf('ArrestCycle');
    if (jPop < 0 || jHood < 0 || jCycle < 0) throw new Error('engine.94: Judicial_Ledger header missing');
    for (var ji = 1; ji < jv.length; ji++) {
      var arrest = jv[ji][jCycle];
      if (arrest === '' || arrest === null || arrest === undefined) continue;
      var arrestCycle = Number(arrest);
      if (!isFinite(arrestCycle) || Math.floor(arrestCycle) !== arrestCycle ||
          arrestCycle < 0 || arrestCycle > cycle || cycle - arrestCycle >= folkWindow) continue;
      folkMemoryAdd_(folkMemory, String(jv[ji][jPop] || '').trim().toUpperCase(),
        String(jv[ji][jHood] || '').trim(), 'Charged', arrestCycle);
    }
  }

  // S280 depth-step: POPID -> display-name map so relationship/arc texture can
  // name the actual counterpart (bonds store IDs only). One pass over rows
  // already in memory; no sheet read.
  var nameByPop = Object.create(null);
  var roleByPop = Object.create(null); // engine.291: the job column (RoleType), for $PILOTROLE
  for (var nbi = 0; nbi < rows.length; nbi++) {
    var nbPop = rows[nbi][iPopID];
    if (!nbPop) continue;
    var nbName = (((iFirst >= 0 ? rows[nbi][iFirst] : "") || "") + " " + ((iLast >= 0 ? rows[nbi][iLast] : "") || "")).trim();
    if (nbName) nameByPop[String(nbPop).trim().toUpperCase()] = nbName;
    var nbRole = iOccupation >= 0 ? String(rows[nbi][iOccupation] || "").trim() : "";
    if (nbRole) roleByPop[String(nbPop).trim().toUpperCase()] = nbRole;
  }

  // engine.291: who is in the chair this cycle (distinct POPIDs, feed order) and who
  // leads the board. Computed once; a token line draws ONE pilot from this list.
  var undockedAiringPilots = [];
  (function () {
    var fe = S.undockedFeedEntries || [];
    for (var ui = 0; ui < fe.length; ui++) {
      var up = String(fe[ui].popId || "").trim().toUpperCase();
      if (up && undockedAiringPilots.indexOf(up) < 0) undockedAiringPilots.push(up);
    }
  })();
  // agy research.29 review hunt 5: $PILOTROLE needs a pilot WITH a job column. A
  // roleless pilot (blank RoleType, or a feed POPID with no ledger row) is never a
  // $PILOTROLE candidate, and with no such pilot the rows stay out of the pool —
  // otherwise the line compose-nulls and the citizen's emit slot is lost.
  var undockedAiringPilotsWithRole = [];
  for (var upr = 0; upr < undockedAiringPilots.length; upr++) {
    if (roleByPop[undockedAiringPilots[upr]]) undockedAiringPilotsWithRole.push(undockedAiringPilots[upr]);
  }
  var undockedLeaderName = (function () {
    var b = S.undockedBoard;
    if (!b || !b.leaderPopId) return "";
    return nameByPop[b.leaderPopId] || b.leaderHolder || "";
  })();
  // The leader is a pilot most weeks, and a pilot's pool is show-only (below), so a
  // $LEADER row would land on the leader's own LifeHistory. Per-citizen, at pool fill.
  var undockedLeaderPop = (S.undockedBoard && S.undockedBoard.leaderPopId) ? String(S.undockedBoard.leaderPopId).trim().toUpperCase() : "";
  // pipeline.125: one field of a pilot's night fold (S.undockedPilotNight, Phase 2); null when not flying or unread.
  function undockedNightOf_(pop, field) {
    var night = S.undockedPilotNight && S.undockedPilotNight[String(pop).trim().toUpperCase()];
    if (!night || night[field] === null || night[field] === undefined) return null;
    return night[field];
  }
  // pipeline.125: undockedPilotLinesFromNight (0 = a pilot's pool is every show line, as before; 1 = pilot lines
  // only). Read once, before any citizen is touched, and only in a Cycle someone is flying — the only Cycle the
  // pilot pool cut runs. Absent or not 0/1 stops by name (ADR-0015 §4), never a default.
  var undockedPilotLinesDial = null;
  if (S.undockedPilots && Object.keys(S.undockedPilots).length) {
    var uplRaw = ctx.config ? ctx.config.undockedPilotLinesFromNight : undefined;
    if (uplRaw !== 0 && uplRaw !== 1 && uplRaw !== '0' && uplRaw !== '1') {
      throw new Error('pipeline.125: World_Config undockedPilotLinesFromNight missing or not 0/1 — ensurePipeline125Config_ did not run (ADR-0015)');
    }
    undockedPilotLinesDial = Number(uplRaw);
  }
  // engine.387 (builder 2026-12-09: "this is the area to be able to really have fun and connect the world like
  // TV. movies, going out"): last night's places, events, programmes and crowds are entity slots, read off the
  // carried snapshot (S.previousEvening, finalizeCycleState.js). A slot the snapshot has nothing for this Cycle is
  // unavailable, so its rows never enter a pool. $HOMEHOOD is the citizen's own cell (checked per citizen);
  // $GAMEBAR needs bars the game week moved (S.sportsWeekBars, applyBusinessDynamics.js).
  var eclNightPrev_ = S.previousEvening || null;
  var eclNightHas_ = function(list) {
    for (var nh = 0; nh < (Array.isArray(list) ? list.length : 0); nh++) {
      var nv = list[nh];
      if (nv && (typeof nv === 'string' ? nv.trim() : nv.name)) return true;
    }
    return false;
  };
  var eclEntityAvail_ = {
    PILOT: undockedAiringPilots.length > 0,
    PILOTROLE: undockedAiringPilotsWithRole.length > 0,
    LEADER: !!undockedLeaderName,
    NIGHTSPOT: !!eclNightPrev_ && eclNightHas_(eclNightPrev_.nightSpots),
    NIGHTSPOTHOOD: !!eclNightPrev_ && eclNightHas_(eclNightPrev_.nightSpots),
    RESTAURANT: !!eclNightPrev_ && eclNightHas_(eclNightPrev_.restaurants),
    CITYEVENT: !!eclNightPrev_ && eclNightHas_(eclNightPrev_.cityEvents),
    CITYEVENTHOOD: !!eclNightPrev_ && eclNightHas_(eclNightPrev_.cityEvents),
    SHOW: !!eclNightPrev_ && (eclNightHas_(eclNightPrev_.tv) || eclNightHas_(eclNightPrev_.movies)),
    HOTSPOT: !!eclNightPrev_ && eclNightHas_(eclNightPrev_.crowdHotspots),
    HOMEHOOD: true,
    BROADCAST: !!(eclNightPrev_ && typeof eclNightPrev_.sportsBroadcast === 'string' && eclNightPrev_.sportsBroadcast.trim()),
    GAMEBAR: !!(S.sportsWeekBars && S.sportsWeekBars.ids && S.sportsWeekBars.ids.length)
  };
  // engine.387: the night's DSL fields (loadEventContentLedger.js), the same for every citizen. Each reads the
  // snapshot; no snapshot, or a field it does not carry, is null and fails the term closed.
  var eclNightClub_ = (eclNightPrev_ && eclNightPrev_.clubNight && typeof eclNightPrev_.clubNight === 'object') ? eclNightPrev_.clubNight : null;
  var eclNightPlayed_ = function(club) { return !!(eclNightClub_ && eclNightClub_[club] && eclNightClub_[club].played === true); };
  var eclNightScopes_ = {
    nightvibe: (eclNightPrev_ && eclNightPrev_.nightlifeVibe) ? String(eclNightPrev_.nightlifeVibe) : null,
    nightvolume: (eclNightPrev_ && eclNightPrev_.nightlifeVolume !== undefined && eclNightPrev_.nightlifeVolume !== null && eclNightPrev_.nightlifeVolume !== '') ? Number(eclNightPrev_.nightlifeVolume) : null,
    nightsafety: (eclNightPrev_ && eclNightPrev_.eveningSafety) ? String(eclNightPrev_.eveningSafety) : null,
    nightclubplayed: eclNightClub_ ? (eclNightPlayed_("A's") || eclNightPlayed_('Oaks')) : null,
    nightasplayed: eclNightClub_ ? eclNightPlayed_("A's") : null,
    nightoaksplayed: eclNightClub_ ? eclNightPlayed_('Oaks') : null,
    nightclubphase: (eclNightPrev_ && eclNightPrev_.nightClubPhase) ? String(eclNightPrev_.nightClubPhase) : null
  };

  // engine.38 B1 (S283): named public figures — the bias-lite pool's target
  // universe (Design B1 v1: public figures only, Mike S281). Rides the same
  // fame data as the T3 recognition seam (UsageCount >= 8; S255 audit put
  // ~15 citizens at that bar). Ledger order, capped — deterministic. One
  // pass over rows already in memory; no sheet read.
  var PUBLIC_FIGURE_FAME_MIN = 8;
  var PUBLIC_FIGURE_CAP = 15;
  var publicFigures = [];
  if (iUsage >= 0) {
    for (var pfi = 0; pfi < rows.length && publicFigures.length < PUBLIC_FIGURE_CAP; pfi++) {
      if ((Number(rows[pfi][iUsage]) || 0) < PUBLIC_FIGURE_FAME_MIN) continue;
      var pfPop = rows[pfi][iPopID];
      if (!pfPop) continue;
      var pfStatus = iStatus >= 0 ? String(rows[pfi][iStatus] || "").trim().toLowerCase() : "";
      // engine.64c (S323): traded/pending are off-camera — no public-figure slots.
      if (pfStatus === "deceased" || pfStatus === "traded" || pfStatus === "pending") continue;
      var pfName = nameByPop[String(pfPop).trim().toUpperCase()];
      if (pfName) publicFigures.push({ name: pfName, popId: String(pfPop).trim().toUpperCase() });
    }
  }

  // Prefer injected RNG, else seed, else Math.random
  var rng = (typeof ctx.rng === "function")
    ? ctx.rng
    : (ctx.config && typeof ctx.config.rngSeed === "number")
      ? mulberry32_((ctx.config.rngSeed >>> 0) ^ (cycle >>> 0))
      : (function(){ throw new Error('generateCitizensEvents: ctx.rng or ctx.config.rngSeed required (Phase 40.3 Path 1)'); })();
  function roll() { return rng(); }
  function chanceHit(p) { return roll() < p; }
  function pickOne(arr) { return arr[Math.floor(roll() * arr.length)]; }

  // =========================================================================
  // WORLD CONTEXT
  // =========================================================================
  var season = S.season;
  var weather = S.weather || { type: "clear", impact: 1 };
  var chaos = S.worldEvents || [];
  var dynamics = S.cityDynamics || { sentiment: 0, culturalActivity: 1, communityEngagement: 1 };
  var econMood = S.economicMood || 50;

  // Calendar context (v2.4)
  var holiday = S.holiday || "none";
  var holidayPriority = S.holidayPriority || "none";
  var isFirstFriday = !!S.isFirstFriday;
  var isCreationDay = !!S.isCreationDay;
  var sportsSeason = S.sportsSeason || "off-season";
  var sportsRung = sportsRung_(sportsSeason, S.sportsCity);   // engine.281 (a): the numbers read the week's band

  // v2.5: Sim year for age grouping — the calendar's (engine.164)
  var simYear = simYearOf_(ctx);

  // =========================================================================
  // v2.6: CRIME METRICS CONTEXT (from updateCrimeMetrics v1.2)
  // =========================================================================
  // engine.237: the crime reader contract (updateCrimeMetrics.js buildCrimeReaderContext_). The v1.2
  // names read here before (neighborhoodBreakdown, a city qualityOfLifeIndex, top-level
  // patrolStrategy / enforcementCapacity, hotspots as strings) were never written — every citizen
  // read QoL 0.5, no hotspot, balanced patrol, full capacity, every cycle.
  var crimeCtx = (S.crimeMetrics && S.crimeMetrics.context) || { city: {}, byHood: {} };
  var patrolStrategy = crimeCtx.city.patrolStrategy || 'balanced';
  var enforcementCapacity = crimeCtx.city.enforcementCapacity || 1.0;
  var crimeHotspots = crimeCtx.city.hotspotHoods || [];
  var neighborhoodCrime = crimeCtx.byHood || {};

  // =========================================================================
  // v2.6: NEIGHBORHOOD DYNAMICS ACCESSOR (from applyCityDynamics v2.6)
  // engine.237: dynamics + the hood's crime context. The dynamics accessor always existed, so the
  // crime fallback below it never ran and qualityOfLifeIndex was never on the context at all.
  // =========================================================================
  function getNeighborhoodContext_(nh) {
    var base = (typeof getNeighborhoodDynamics_ === 'function')
      ? getNeighborhoodDynamics_(ctx, nh)
      : { sentiment: dynamics.sentiment || 0 };
    var out = {};
    for (var key in base) { if (base.hasOwnProperty(key)) out[key] = base[key]; } // copy — never mutate S.neighborhoodDynamics
    var crime = neighborhoodCrime[nh];
    out.qualityOfLifeIndex = crime ? crime.qualityOfLifeIndex : 0.5;
    out.qolParts = crime ? (crime.qolParts || null) : null;   // 2026-09-19: which measurable sets it
    out.crimeLevel = crime ? crime.crimeLevel : 'moderate';
    return out;
  }

  // =========================================================================
  // v2.6: WEATHER v3.5 FULL CONTEXT
  // =========================================================================
  var precipitationIntensity = weather.precipitationIntensity || 0;
  var visibility = weather.visibility || 1;
  var windSpeed = weather.windSpeed || 0;
  var frontType = weather.frontType || 'none';

  // Limit
  var count = 0;
  var minorsSkipped = 0; // engine.144 loop 3 — youth mode: minors the adult decks stepped aside for
  // engine.38 A1: full-population dial-weighted participation replaces the
  // LIMIT=25 catch-up throttle. Every Tier-3/4 ENGINE citizen rolls to live a
  // logged week at PARTICIPATION_BASE x activityScore(dials) — extroverts get
  // eventful weeks, homebodies quiet ones. Tuned via scripts/coverageReport.js.
  var PARTICIPATION_BASE = 0.72; // coverage-band tuned (target 60-80%)
  var PARTICIPATION_MAX = 0.97;  // never guaranteed-100% — preserve quiet-week texture
  // engine.38 A1-cont (S277): per-participating-citizen emit count is a random
  // 1..ATMOSPHERIC_MAX_EVENTS (was fixed 1). CONSERVATIVE DEFAULT 4 pending the
  // Task 6 perf gate — Mike's target is 6-8 "depending on what a cycle run can
  // handle"; tune UP only after a clean full-cycle run confirms runtime/quota
  // + compressor capacity at the higher multiple. Keep low until then.
  var ATMOSPHERIC_MAX_EVENTS = 4;

  // Active citizens tracker (dedup) - use object for ES5 Set-like behavior.
  // guaranteedInObj = the upstream cycleActiveCitizens set, unioned in below as
  // always-participate (events from upstream engines guarantee a logged week).
  var activeSetObj = Object.create(null);
  var guaranteedInObj = Object.create(null);
  var initialActives = Array.isArray(S.cycleActiveCitizens) ? S.cycleActiveCitizens : [];
  for (var ai = 0; ai < initialActives.length; ai++) {
    activeSetObj[initialActives[ai]] = true;
    guaranteedInObj[initialActives[ai]] = true;
  }
  S.cycleActiveCitizens = Object.keys(activeSetObj);

  // =========================================================================
  // v2.5: LIGHTWEIGHT MEMORY / CONTINUITY (no sheet schema)
  // =========================================================================
  if (!S.citizenEventMemory) {
    S.citizenEventMemory = {
      byPopId: {},
      maxRecent: 5,
      lastCycle: cycle
    };
  }
  var MEM = S.citizenEventMemory;

  function getMem(popId) {
    if (!MEM.byPopId[popId]) {
      MEM.byPopId[popId] = {
        recentTexts: [],
        recentPrimary: [],
        unresolved: {},
        lastVenue: "",
        lastNeighborhood: "",
        lastContact: "",
        lastTags: []
      };
    }
    return MEM.byPopId[popId];
  }

  function remember(popId, primaryTag, renderedText, venue, neighborhood, contactName, tags) {
    var m = getMem(popId);
    m.recentTexts.push(normText_(renderedText));
    if (m.recentTexts.length > MEM.maxRecent) m.recentTexts.shift();

    m.recentPrimary.push(primaryTag);
    if (m.recentPrimary.length > MEM.maxRecent) m.recentPrimary.shift();

    m.lastVenue = venue || m.lastVenue;
    m.lastNeighborhood = neighborhood || m.lastNeighborhood;
    m.lastContact = contactName || m.lastContact;
    m.lastTags = tags || m.lastTags;

    if (tags && tags.indexOf("relationship:rivalry") >= 0) m.unresolved.rivalry = true;
    if (tags && tags.indexOf("relationship:alliance") >= 0) m.unresolved.alliance = true;

    var hasArc = false;
    for (var i = 0; tags && i < tags.length; i++) {
      if (tags[i].indexOf("arc:") === 0 || tags[i].indexOf("arcType:") === 0) { hasArc = true; break; }
    }
    if (hasArc) m.unresolved.arc = true;

    if (chanceHit(0.25)) m.unresolved.rivalry = false;
    if (chanceHit(0.25)) m.unresolved.alliance = false;
    if (chanceHit(0.20)) m.unresolved.arc = false;
  }

  // =========================================================================
  // BUILD CITIZEN LOOKUP (extended, backward safe)
  // =========================================================================
  if (!ctx.citizenLookup) {
    ctx.citizenLookup = {};
    var iUNI = idx("UNI (y/n)");
    var iMED = idx("MED (y/n)");
    var iCIV = idx("CIV (y/n)");
    // v2.7: TraitProfile column (or OriginVault fallback)
    var iTraitProfile = idx("TraitProfile");
    if (iTraitProfile < 0) iTraitProfile = idx("OriginVault");
    // engine.31 Phase 5: DialState carries the machine truth the dial-band seam
    // reads (getCitizenDialBands_). Inert (-1 -> "") until the column exists.

    for (var ri = 0; ri < rows.length; ri++) {
      var rowL = rows[ri];
      var popIdL = rowL[iPopID];
      if (!popIdL) continue;

      ctx.citizenLookup[popIdL] = {
        UNI: iUNI >= 0 ? (rowL[iUNI] || "n") : "n",
        MED: iMED >= 0 ? (rowL[iMED] || "n") : "n",
        CIV: iCIV >= 0 ? (rowL[iCIV] || "n") : "n",
        TierRole: iTierRole >= 0 ? (rowL[iTierRole] || "") : "",
        Type: iType >= 0 ? (rowL[iType] || "") : "",
        Tier: Number(rowL[iTier]) || 0,
        Neighborhood: iNeighborhood >= 0 ? (rowL[iNeighborhood] || "") : "",
        First: iFirst >= 0 ? (rowL[iFirst] || "") : "",
        Last: iLast >= 0 ? (rowL[iLast] || "") : "",
        Occupation: iOccupation >= 0 ? (rowL[iOccupation] || "") : "",
        BirthYear: iBirthYear >= 0 ? Number(rowL[iBirthYear] || 0) : 0,
        // v2.7: TraitProfile for archetype/motif access
        TraitProfile: iTraitProfile >= 0 ? (rowL[iTraitProfile] || "") : "",
        // engine.31 Phase 5: dial-band seam source (empty until DialState exists)
        DialState: iDialState >= 0 ? (rowL[iDialState] || "") : ""
      };
    }
  }

  function citizenName_(popId) {
    var c = ctx.citizenLookup && ctx.citizenLookup[popId];
    if (!c) return "";
    return ((c.First || "") + " " + (c.Last || "")).trim();
  }

  function ageGroup_(birthYear) {
    var by = Number(birthYear || 0);
    if (!by || by < 1900) return "adult";
    var age = simYear - by;
    if (age <= 22) return "youth";
    if (age <= 35) return "youngAdult";
    if (age <= 64) return "adult";
    return "senior";
  }

  // =========================================================================
  // v2.7: TRAITPROFILE HELPERS
  // =========================================================================

  /**
   * Parse TraitProfile string into structured object
   * Format: Archetype:X|Mods:a,b|trait:0.xx|TopTags:...|Motifs:...|Entries:N|...
   */
  function getCitizenTraitProfile_(popId) {
    var citizen = ctx.citizenLookup && ctx.citizenLookup[popId];
    if (!citizen || !citizen.TraitProfile) return null;

    var profileStr = citizen.TraitProfile;
    var result = { archetype: 'Drifter', modifiers: [], traits: {}, topTags: [], motifs: [], entryCount: 0 };
    var parts = String(profileStr).split('|');

    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      var colonIdx = part.indexOf(':');
      if (colonIdx < 0) continue;

      var key = part.substring(0, colonIdx);
      var value = part.substring(colonIdx + 1);

      if (key === 'Archetype') result.archetype = value;
      else if (key === 'Mods') result.modifiers = value ? value.split(',') : [];
      else if (key === 'TopTags') result.topTags = value ? value.split(',') : [];
      else if (key === 'Motifs') result.motifs = value ? value.split(',') : [];
      else if (key === 'Entries') result.entryCount = parseInt(value, 10) || 0;
      else if (key !== 'V' && key !== 'Hash' && key !== 'Updated' && key !== 'Basis') {
        var numVal = parseFloat(value);
        if (!isNaN(numVal)) result.traits[key] = numVal;
      }
    }
    return result;
  }

  /**
   * Get motifs from citizen's TraitProfile
   */
  function getProfileMotifs_(popId) {
    var profile = getCitizenTraitProfile_(popId);
    return (profile && profile.motifs) ? profile.motifs : [];
  }

  /**
   * Weight multipliers for pool categories based on archetype
   * Returns object with category keys and weight multipliers
   */
  function getArchetypeWeights_(archetype) {
    var weights = {
      social: 1.0, reflective: 1.0, driven: 1.0, grounded: 1.0, volatile: 1.0,
      alliance: 1.0, rivalry: 1.0, neighborhood: 1.0, work: 1.0, continuity: 1.0
    };

    switch (archetype) {
      case 'Connector':
        weights.social = 1.4; weights.alliance = 1.3; weights.neighborhood = 1.2;
        break;
      case 'Watcher':
        weights.reflective = 1.4; weights.continuity = 1.3; weights.neighborhood = 1.1;
        break;
      case 'Striver':
        weights.driven = 1.4; weights.work = 1.3; weights.rivalry = 1.2;
        break;
      case 'Anchor':
        weights.grounded = 1.4; weights.neighborhood = 1.3; weights.continuity = 1.2;
        break;
      case 'Catalyst':
        weights.volatile = 1.3; weights.rivalry = 1.2; weights.social = 1.1;
        break;
      case 'Caretaker':
        weights.social = 1.2; weights.grounded = 1.2; weights.alliance = 1.2;
        break;
      case 'Drifter':
        weights.reflective = 1.1; weights.volatile = 1.1;
        break;
    }
    return weights;
  }

  // engine.349 Task 14 (agy 2026-11-18 §1a.3): the archetype's pool weights by the NUMBER. The
  // label is earned at 60 and used to switch the whole table on there (drive 59 -> work x1.0,
  // 60 -> x1.3). Here each candidate dial — the same six the label is derived from
  // (compressLifeHistory.js deriveArchetypeFromBands_), on the felt value — has a share:
  // nothing at 50, half at 60, all of it at 70. The tables are blended by the square of the
  // shares (the leading dial dominates, and two dials crossing each other flip nothing —
  // agy 2026-11-19 §2) and the blend is earned at the leading dial's share. One dial at 70,
  // the rest at 50 = that archetype's table whole. Composure at the bottom earns the Catalyst
  // table the same way (none at 30, all at 10) and takes that share from the blend; integrity
  // at the bottom (the Outlaw, who has no table) takes its share from both. The label itself
  // is untouched: it still names the citizen and tags the line.
  function archetypeWeightsFromDials_(cur) {
    var weights = getArchetypeWeights_('');   // all 1.0
    var cand = [
      { a: 'Striver', v: cur.drive }, { a: 'Connector', v: cur.sociability },
      { a: 'Caretaker', v: (cur.warmth + cur.family) / 2 }, { a: 'Watcher', v: cur.openness },
      { a: 'Anchor', v: cur.composure }, { a: 'Regular', v: cur.outabout }
    ];
    var top = 0, sq = 0, i;
    for (i = 0; i < cand.length; i++) {
      cand[i].s = dialHigh_(cand[i].v, 1);
      cand[i].t = getArchetypeWeights_(cand[i].a);
      if (cand[i].s > top) top = cand[i].s;
      sq += cand[i].s * cand[i].s;
    }
    var outlaw = dialLow_(cur.integrity, 2);
    var catalystRaw = dialLow_(cur.composure, 2);
    var catalyst = catalystRaw * (1 - outlaw);
    var blend = top * (1 - outlaw) * (1 - catalystRaw);
    var catT = getArchetypeWeights_('Catalyst');
    for (var k in weights) {
      if (!weights.hasOwnProperty(k)) continue;
      var mix = 0;
      if (sq > 0) { for (i = 0; i < cand.length; i++) mix += cand[i].s * cand[i].s * (cand[i].t[k] - 1); mix /= sq; }
      weights[k] = 1 + mix * blend + (catT[k] - 1) * catalyst;
    }
    return weights;
  }

  /**
   * Derive tone from TraitProfile for template slotter
   * Tones: plain, noir, bright, tense, tender
   */
  function toneFromProfile_(profile, nhQoL) {
    if (!profile) return 'plain';

    var t = profile.traits || {};
    var volatile = t.volatile || 0;
    var social = t.social || 0;
    var reflective = t.reflective || 0;
    var grounded = t.grounded || 0;

    // Low QoL leans tense
    if (nhQoL <= 0.35 && volatile >= 0.4) return 'tense';
    if (nhQoL <= 0.35 && reflective >= 0.5) return 'noir';

    // High volatile with low grounded = tense
    if (volatile >= 0.6 && grounded < 0.4) return 'tense';

    // High social + grounded = bright
    if (social >= 0.6 && grounded >= 0.5) return 'bright';

    // High social + reflective = tender
    if (social >= 0.5 && reflective >= 0.5) return 'tender';

    // High reflective alone = noir
    if (reflective >= 0.6) return 'noir';

    return 'plain';
  }

  // v2.7: Template cooldown tracker (prevents spam)
  if (!S.templateCooldowns) S.templateCooldowns = {};
  var TEMPLATE_COOLDOWN_CYCLES = 3;

  function canUseTemplate_(popId) {
    var lastUse = S.templateCooldowns[popId] || 0;
    return (cycle - lastUse) >= TEMPLATE_COOLDOWN_CYCLES;
  }

  function markTemplateUsed_(popId) {
    S.templateCooldowns[popId] = cycle;
  }

  // =========================================================================
  // v2.7: TONE-AWARE TEMPLATE SLOTTER
  // =========================================================================

  /**
   * Beat pools by tone (lived experience voice - NO narrator framing)
   */
  var TONE_BEATS = {
    plain: [
      "crossed paths with $CONTACT at $VENUE",
      "stopped by $VENUE and noticed something small",
      "ran into $CONTACT near $INSTITUTION",
      "made a quick stop at $VENUE",
      "saw $CONTACT at $VENUE, exchanged a few words"
    ],
    noir: [
      "caught $CONTACT's eye at $VENUE—neither spoke first",
      "waited at $VENUE longer than made sense",
      "heard something at $INSTITUTION that didn't sit right",
      "noticed $CONTACT leaving $VENUE in a hurry",
      "sat alone at $VENUE, thinking through options"
    ],
    bright: [
      "laughed with $CONTACT outside $VENUE",
      "found unexpected good news at $INSTITUTION",
      "left $VENUE feeling lighter than expected",
      "bumped into $CONTACT at $VENUE and made plans",
      "shared a moment with $CONTACT near $VENUE"
    ],
    tense: [
      "avoided $CONTACT at $VENUE without making it obvious",
      "felt watched near $VENUE",
      "left $INSTITUTION faster than planned",
      "saw $CONTACT at $VENUE and kept walking",
      "noticed something off at $VENUE but said nothing"
    ],
    tender: [
      "shared a quiet moment with $CONTACT at $VENUE",
      "helped someone at $INSTITUTION without being asked",
      "listened to $CONTACT at $VENUE without interrupting",
      "left $VENUE feeling something unnamed",
      "remembered something at $VENUE that mattered"
    ]
  };

  /**
   * Build a template-slotted event using profile-derived tone
   * No role whisper, no garnish - pure lived experience voice
   */
  function buildTemplateEvent_(popId, neighborhood, contact, profile, nhQoL) {
    var tone = toneFromProfile_(profile, nhQoL);
    var beats = TONE_BEATS[tone] || TONE_BEATS.plain;
    var beat = beats[Math.floor(roll() * beats.length)];

    var venue = pickVenue_(neighborhood, popId);
    var institution = pickInstitution_(neighborhood);
    var contactName = (contact && contact.name) ? contact.name : "someone familiar";

    var rendered = beat
      .split("$VENUE").join(venue)
      .split("$INSTITUTION").join(institution)
      .split("$CONTACT").join(contactName);

    // v2.7: Motif injection (20% chance if profile has motifs)
    var motifs = (profile && profile.motifs) ? profile.motifs : [];
    if (motifs.length > 0 && chanceHit(0.20)) {
      var motif = motifs[Math.floor(roll() * motifs.length)];
      // Inject motif naturally at end
      var motifSuffixes = [
        ", near the " + motif,
        "—" + motif + " came up",
        ", thinking about " + motif
      ];
      rendered += motifSuffixes[Math.floor(roll() * motifSuffixes.length)];
    }

    return {
      text: rendered,
      tone: tone,
      tags: placeTags_(["source:template", "tone:" + tone, "source:slotter"], rendered.indexOf(venue) >= 0 ? venue : null)
    };
  }

  // =========================================================================
  // TAGGED POOL HELPERS
  // =========================================================================
  function makeEntry(text, tags, weight, template) {
    return {
      text: text,
      tags: Array.isArray(tags) ? tags : [],
      weight: (weight === 0 || weight) ? Number(weight) : 1,
      template: !!template
    };
  }

  function mergeTags(baseTags, extraTags) {
    var seen = Object.create(null);
    var out = [];
    function add(t) { if (t && !seen[t]) { seen[t] = true; out.push(t); } }
    var base = baseTags || [];
    var extra = extraTags || [];
    for (var bi = 0; bi < base.length; bi++) { add(base[bi]); }
    for (var ei = 0; ei < extra.length; ei++) { add(extra[ei]); }
    return out;
  }

  var calendarTags = (function() {
    var tags = [];
    if (holiday !== "none") tags.push("holiday:" + holiday);
    if (holidayPriority !== "none") tags.push("holidayPriority:" + holidayPriority);
    if (isFirstFriday) tags.push("firstFriday");
    if (isCreationDay) tags.push("creationDay");
    if (sportsSeason && sportsSeason !== "off-season") tags.push("sportsSeason:" + sportsSeason);
    return tags;
  })();

  function primaryFromTags(tags) {
    function has(t) { return tags.indexOf(t) >= 0; }
    // engine.94 Task 3: the temporary envelope never mutates identity directly.
    // Only a response the citizen actually lives routes through an EXISTING
    // dial tag, preserving the one canonical event->dial vocabulary.
    if (has("grief:withdrawal")) return "Strain";
    if (has("grief:memorial")) return "Personal";
    if (has("grief:reconnection")) return "Community";
    // engine.94 B.2a: a memory row (first tag source:continuity for the loader's
    // whitelist) that moves a dial routes through the existing vocabulary —
    // checked before the source: branches, like the grief:/relationship: tags.
    // A memory row with no memory: tag is a plain day (ruling 1b).
    if (has("memory:strain")) return "Strain";
    if (has("memory:community")) return "Community";
    if (has("memory:rivalry")) return "Rivalry";
    if (has("source:qol")) return "QoL";
    if (has("source:media")) return "Media";
    if (has("source:weather")) return "Weather";
    if (has("source:fame")) return "Reputation"; // engine.32 T3
    // research.27 2.3: the show routes to Reputation — standing in the city is
    // what a run on UNDOCKED actually moves. Paired with the source whitelist
    // entry added in the same commit.
    // engine.272: only the PILOT's own run is that event. An audience line (watch /
    // argue / lottery / love / aspire) is a plain day — live C104–C109 it was 209 of
    // 226 show lines and the cohort's main integrity +3 (engine.201 ruling 1b).
    // engine.208: the audience line moves fandom (+1, Undocked-Audience) and nothing else — engine.272's
    // integrity/sociability cut stands; the pilot's own run stays Reputation.
    if (has("source:undocked")) return has("ecl:kind:pilot") ? "Reputation" : "Undocked-Audience";
    if (has("relationship:rivalry")) return "Rivalry";
    if (has("relationship:alliance")) return "Alliance";
    if (has("relationship:mentorship")) return "Mentorship";
    for (var ti = 0; ti < tags.length; ti++) {
      if (tags[ti].indexOf("arc:") === 0) return "Arc";
      if (tags[ti].indexOf("arcType:") === 0) return "Arc";
    }
    if (has("source:prevEvening")) return "PrevEvening";
    // engine.33 T6 — state-conditioned entries route to existing dial/pulse
    // vocab by state kind (no new dial vocab).
    if (has("source:nbhdState")) {
      if (has("state:community")) return "Community";
      if (has("state:retail")) return "Lifestyle";
      return "Neighborhood";
    }
    if (has("source:faith")) return "Faith"; // engine.33 T9 — dial warmth/composure + hood pulse
    if (has("source:neighborhood")) return "Neighborhood";
    if (has("source:firstFriday")) return "FirstFriday";
    if (has("source:creationDay")) return "CreationDay";
    if (has("source:holiday")) return "Holiday";
    if (has("source:sports")) return "Sports";
    if (has("source:occupation")) return "Work";
    if (has("source:continuity")) return "Continuity";
    // S280 depth-step: human-domain moments route to EXISTING ambient-scale
    // dial keys (no new vocab). familyLife falls through to Daily {c2,f1} —
    // already the family-tinted ambient.
    if (has("source:homeLife")) return "Background";
    if (has("source:reflection")) return "Personal";
    if (has("source:identity")) return "Personal";
    if (has("source:listening")) return "Personal";
    if (has("source:groove")) return "Micro-Event";
    if (has("source:civicNews")) return "Civic Perception";
    if (has("source:bias")) return "Civic Perception"; // engine.38 B1 — opinion-about-public-figure, same ambient civic key
    if (has("source:retirement")) return "PostCareer";
    if (has("source:curiosity")) return "Lifestyle";
    if (has("source:communityLife")) return "Neighborhood";
    if (has("source:civicRole")) return "Civic Perception"; // engine.286: paired with the loader whitelist; civicRole.* pools are skipped by this generator
    if (has("source:casino")) return "Casino"; // engine.373: paired with the loader whitelist; casino.* pools are skipped by this generator
    // engine.398: paired with the loader whitelist; crime.victim.* pools are skipped by this generator. The route is the one
    // the victim pass writes for the line's kind (crimeVictimEngine.js CRIME_VICTIM_TAG), read off its ecl:kind: tag.
    if (has("source:crimeVictim")) return has("ecl:kind:violent") ? "Crime-Hurt" : (has("ecl:kind:property") ? "Setback" : "Friction");
    if (has("source:lifeEvent")) return has("kind:home") ? "Household" : "Career"; // engine.286 Task 2: paired with the loader whitelist; lifeEvent.* pools are skipped by this generator
    return "Daily";
  }

  // engine.299 (builder 2026-10-18): every event that fires moves a dial. A kind whose bare key
  // resolves to {} (Neighborhood, Daily, Civic Perception, Personal, PrevEvening, Sports, Lifestyle,
  // Background, Micro-Event, Holiday, Weather, FirstFriday, CreationDay ...) is written only in the
  // graded form <Kind>-<Dial>-<Up|Down>-<Band> (utilities/citizenDialMap.js gradedTag_). The dial
  // and its direction are what the line SAYS: an explicit "dial:<dial>:<up|down>[:<S|M|L>]" tag on
  // the entry wins; else the entry's fact tag (state: / econ: / evening: / weather: / family:) —
  // the hood's trajectory, the money, the evening's result, the weather — decides; else a generic signed
  // fact ("<x>:negative" / "<x>:positive") on the source's dial. A source never decides the sign (codex
  // 2026-10-18). A line that resolves to no dial is not written (S.engine299.noDial counts it by source;
  // Task 2's offender scan reads the count). Sign skews up only where the fact has no direction.
  var DIAL_BY_FACT_TAG = {
    "state:trajectory-up":   ["outabout", true],  "state:trajectory-down": ["outabout", false],
    "state:mood-up":         ["composure", true], "state:mood-down":       ["composure", false],
    "state:retail":          ["outabout", true],  "state:retail-low":      ["outabout", false],
    "state:community":       ["sociability", true],
    "state:watchful":        ["composure", false], "state:housing":        ["composure", false],
    "econ:tight":            ["composure", false], "econ:low":             ["composure", false],
    "econ:comfortable":      ["composure", true],  "econ:high":            ["composure", true],
    "evening:crowd":         ["sociability", true], "evening:nightlife":   ["outabout", true],
    "evening:cityEventAttend": ["outabout", true], "evening:vibe":         ["warmth", true],
    "evening:safety":        ["composure", false],
    // engine.356: last night's named places, programmes and sightings (previousEveningPool_). Out at a
    // restaurant, a bar or where someone famous was = out and about, the direction evening:nightlife and
    // evening:cityEventAttend already carry; a night in front of a programme = the direction the
    // "avoided … crowds" line carries; the sports show = the fan dial, as source:sports.
    "evening:dinedOut":      ["outabout", true],  "evening:nightOut":      ["outabout", true],
    "evening:sawFamous":     ["outabout", true],  "evening:watched":       ["outabout", false],
    "evening:watchedSports": ["fandom", true],
    "weather:warm-pocket":   ["outabout", true],  "weather:warm-front":    ["outabout", true],
    "weather:hot":           ["outabout", true],  "weather:cool-pocket":   ["outabout", true],
    "weather:rain":          ["outabout", false], "weather:drizzle":       ["outabout", false],
    "weather:heavy-rain":    ["outabout", false], "weather:atmospheric-river": ["outabout", false],
    "weather:fog":           ["outabout", false], "weather:microclimate-fog": ["outabout", false],
    "weather:low-visibility": ["outabout", false], "weather:wind":         ["outabout", false],
    "weather:cold":          ["outabout", false], "weather:cold-front":    ["outabout", false],
    "family:partner":        ["family", true],    "family:widowed":        ["warmth", true],
    "family:divorced":       ["composure", true],
    "evening:traffic":       ["outabout", false],
    "grief:memorial":        ["warmth", true]        // engine.94 memorial response: remembering someone (Personal kind)
  };
  // The source names the DIAL a line of that source speaks to. It never names the sign (codex
  // 2026-10-18, hunt 2): the sign is a fact on the entry — a directional fact tag above, or any
  // "<x>:negative|down|low|bad|loss" / "<x>:positive|up|high|good|win" tag — or the line is not written.
  var DIAL_BY_SOURCE = {
    "source:nbhdState": "outabout",      "source:neighborhood": "outabout",
    "source:communityLife": "sociability", "source:prevEvening": "outabout",
    "source:weather": "outabout",        "source:weatherPool": "outabout",
    "source:economy": "composure",       "source:homeLife": "family",
    "source:familyLife": "family",       "source:civicNews": "openness",
    "source:bias": "openness",           "source:sports": "fandom",
    "source:holiday": "sociability",     "source:firstFriday": "sociability",
    "source:creationDay": "sociability", "source:season": "outabout",
    "source:identity": "openness",       "source:reflection": "openness",
    "source:listening": "openness",      "source:curiosity": "openness",
    "source:groove": "composure",        "source:age": "composure",
    "source:sentiment": "composure",     "source:chaos": "composure",
    "source:undocked": "fandom",         "source:template": "sociability",
    "source:continuity": "warmth",       "source:qol": "composure"
  };
  var FACT_DOWN_RE = /:(negative|down|low|bad|loss|moderate-low)$/i;
  var FACT_UP_RE = /:(positive|up|high|good|win|moderate-high)$/i;
  function gradedOnlyBySource_(tags) {
    for (var gi = 0; gi < tags.length; gi++) { if (GRADED_ONLY_SOURCE_[tags[gi]] === true) return true; }
    return false;
  }
  function kindMovesNothing_(kind, text) {
    if (typeof nudgesForEvent_ !== 'function') return true;    // resolver absent: fail closed — graded or not written
    var fx = nudgesForEvent_(kind, 1, text);
    for (var k in fx) { if (fx.hasOwnProperty(k)) return false; }
    return true;
  }
  // engine.350 Task 7 (builder 2026-11-16: a line moves a dial by what it says, down as often as up): a Work
  // line is written only in the graded form, from the entry's own "dial:" tag — a tab row's Tags cell
  // (scripts/occupationDialTags.js) or the coded flavour's sign (OCC_FLAVOR_SIGN_). It was a bare Work
  // (drive +4, the size of a hiring) whatever the line said: "felt completely disconnected from the
  // neighborhood outside" pushed drive up. A Work line with no sign is not written and is counted
  // (S.engine299.noDialBySource["source:occupation"]). The bare Work key stays in the dial map for the
  // lines already on the ledger.
  // Media the same (a citizen's line about the paper or the news — a tab row's Tags cell, or the news climate
  // the coded line came from, MEDIA_POOL_SIGN_): was a bare Media (sociability +4) whatever it said —
  // "disagreed with a Tribune column out loud to an empty kitchen". Builder 2026-10-02 on these lines: "reads
  // the tribune no". Reading the paper is one small step on what the line says, never a hiring's worth.
  // QoL the same (engine.350, the down side): the kind has no key in the dial map, so a QoL line whose words
  // tripped a content rule was written bare and read by that word — "heard another neighbor was between jobs"
  // moved sociability +3 and warmth +2 on the word "neighbor". Every QoL entry carries the dial of its cause
  // and the sign of its bank (qolPoolFor_, patrolPoolFor_); it is written by that, or not written.
  // Continuity the same: no dial-map key, so a memory or follow-up line was read by any content-rule word in it,
  // and the three coded follow-up lines carried no sign and were drawn and dropped. They carry one now.
  // PostCareer the same for a retiree's everyday line (the coded pool and the tab's retirement rows): written
  // by its own sign, one step — never the bare key (family +4, openness +2).
  var GRADED_ONLY_KIND_ = { "Work": true, "Media": true, "QoL": true, "Continuity": true, "PostCareer": true,
    // engine.350 Task 15 (G-EC65): the bond and arc kinds and a faith line were written at a fixed size whatever
    // the line said (Rivalry sociability +2 on "avoided someone"; Mentorship warmth +6). Each pool line carries
    // its own sign below; the kinds stay the record's vocabulary.
    "Rivalry": true, "Alliance": true, "Mentorship": true, "Arc": true, "Faith": true };
  // A source graded-only whatever kind it routes to: a fame line (source:fame -> Reputation, integrity +3 for
  // being recognised). The pilot's own UNDOCKED run routes to Reputation by source:undocked and stays as it is.
  var GRADED_ONLY_SOURCE_ = { "source:fame": true };
  var MEDIA_POOL_SIGN_ = {
    "Media-Anxious": "dial:composure:down", "Media-Crisis": "dial:composure:down", "Media-Hopeful": "dial:composure:up",
    "Media-Holiday": "dial:warmth:up", "Media-OaklandPride": "dial:warmth:up", "Media-Arts": "dial:openness:up",
    "Media-Festival": "dial:outabout:up", "Media-Sports": "dial:fandom:up", "Media-Celebrity": "dial:sociability:up"
  };
  var GRADED_DIALS_ = ["drive", "sociability", "warmth", "openness", "composure", "integrity", "family", "outabout", "fandom"];
  function gradedTagFor_(kind, tags) {
    var dial = null, up = null, band = 'S', t, i, m;
    for (i = 0; i < tags.length; i++) {                        // 1. the entry says it outright
      m = /^dial:([a-z]+):(up|down)(?::([SML]))?$/i.exec(tags[i]);
      if (m) { dial = m[1]; up = m[2].toLowerCase() === 'up'; band = m[3] ? m[3].toUpperCase() : 'S'; break; }
    }
    if (!dial) {                                               // 2. a directional fact tag names dial + sign
      for (i = 0; i < tags.length; i++) { t = DIAL_BY_FACT_TAG[tags[i]]; if (t) { dial = t[0]; up = t[1]; break; } }
    }
    if (!dial) {                                               // 3. a generic signed fact + the source's dial
      for (i = 0; i < tags.length && up === null; i++) {
        if (tags[i].indexOf("qol:") === 0) continue;           // hood context, never a line's own sign (codex F1)
        if (FACT_DOWN_RE.test(tags[i])) up = false;
        else if (FACT_UP_RE.test(tags[i])) up = true;
      }
      if (up === null) return '';                              // no fact says which way: the line is not written
      for (i = 0; i < tags.length; i++) { t = DIAL_BY_SOURCE[tags[i]]; if (t) { dial = t; break; } }
      if (!dial) return '';
    }
    dial = String(dial).toLowerCase();
    if (GRADED_DIALS_.indexOf(dial) < 0) return '';
    if (typeof gradedTag_ === 'function') return gradedTag_(kind, dial, up, band);
    // same format as citizenDialMap.js gradedTag_ (the map is a global in Apps Script; tests expose only nudgesForEvent_)
    return String(kind) + '-' + dial.charAt(0).toUpperCase() + dial.slice(1) + '-' + (up ? 'Up' : 'Down') + '-' + band;
  }


  function normText_(s) {
    return String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
  }

  // engine.38 B3 read (seams Task 9): unlived echo — a stored branch event
  // resurfaces when the recent life RHYMES (tag-family match against the
  // LifeHistory tail). Text composes VAGUELY at read time from the stored
  // actual event (B3 derivation rule: nothing false is ever persisted or
  // stated — "the job they didn't take", never an invented specific).
  // Route: source:identity -> Personal (composure-light ambient, S280 key).
  var UNLIVED_ECHO_TEXT = {
    careershift: "caught themselves thinking about the job they didn't take",
    relocation: "thought for a moment about the version of them that stayed",
    incomefitmove: "thought for a moment about the version of them that stayed",
    divorce: "wondered briefly about the life that marriage might have been",
    retirement: "missed the working years for a heartbeat, then let it go",
    businessclose: "passed a shuttered storefront and thought of the business that didn't make it"
  };
  var UNLIVED_RHYME = {
    careershift: ["career", "work", "promotion", "job", "postcareer"],
    relocation: ["relocation", "move", "housing", "displacement", "neighborhood"],
    incomefitmove: ["relocation", "move", "housing", "displacement", "economy"],
    divorce: ["divorce", "wedding", "marriage", "anniversary"],
    retirement: ["retirement", "postcareer", "work"],
    businessclose: ["business"]
  };
  function unlivedEchoEntry_(memRegStr, lifeStr) {
    if (!memRegStr) return null;
    var reg = null;
    try { reg = JSON.parse(String(memRegStr)); } catch (e) { return null; }
    if (!reg || !Array.isArray(reg.unlived) || !reg.unlived.length) return null;
    var tail = String(lifeStr || "").split("\n").filter(function(l) { return l; }).slice(-5).join("\n");
    if (!tail) return null;
    var tailTags = [];
    var reTag = /\[([^\]]+)\]/g;
    var mtag;
    while ((mtag = reTag.exec(tail)) !== null) tailTags.push(String(mtag[1]).toLowerCase());
    if (!tailTags.length) return null;
    for (var ui = 0; ui < reg.unlived.length; ui++) {
      var key = String((reg.unlived[ui] && reg.unlived[ui].tag) || "").toLowerCase();
      if (key === 'displacementmove') key = 'incomefitmove'; // read alias; never rewrite stored registers
      var fam = UNLIVED_RHYME[key];
      if (!fam) continue;
      for (var fi = 0; fi < fam.length; fi++) {
        for (var ti = 0; ti < tailTags.length; ti++) {
          if (tailTags[ti].indexOf(fam[fi]) >= 0) {
            return makeEntry(UNLIVED_ECHO_TEXT[key] || "let a thought of a path not taken drift through, then set it down",
              ["source:identity", "unlived:echo", "dial:openness:up"], 0.9, false);   // engine.299: a path not taken drifting through — openness
          }
        }
      }
    }
    return null;
  }

  // engine.349 Task 14: an entry's draw mass is its weight times its dialShare (a content row
  // behind a dial term; absent = 1). The share is read here and never written into the weight.
  function drawMass_(e) {
    var m = Math.max(0.001, Number(e.weight || 1));
    return (typeof e.dialShare === 'number') ? m * e.dialShare : m;
  }
  function pickWeighted_(arr) {
    var total = 0;
    for (var i = 0; i < arr.length; i++) total += drawMass_(arr[i]);
    var r = roll() * total;
    var acc = 0;
    for (var j = 0; j < arr.length; j++) {
      acc += drawMass_(arr[j]);
      if (r <= acc) return arr[j];
    }
    return arr[arr.length - 1];
  }

  // ===========================================================================
  // engine.38 Design A (seams Task 11): Event_Content_Ledger composer + gates.
  // Loader (phase02 loadEventContentLedger_) compiled Conditions to predicate
  // terms and validated source tags; this side EVALUATES per citizen and
  // composes drawn lines. Fail-closed throughout (S289): missing data narrows
  // eligibility, a line whose fragment slots can't fill for this citizen never
  // enters the pool, and raw $SLOT text can never reach LifeHistory.
  // ===========================================================================
  // research.29 Move 4 (engine.291): PILOT / PILOTROLE / LEADER — the city names who
  // is flying UNDOCKED this cycle and who leads the board, resolved at draw from
  // S.undockedFeedEntries + the ledger (never the feed's Holder cell alone — it is
  // blank on whole pushes). An entity slot with no value this cycle is marked
  // unavailable in eclEntityAvail_ so its rows never enter a pool (a $PILOT row
  // with no `undocked` flag would otherwise compose-null on every citizen).
  // engine.380: $EMPLOYER — the citizen's employer of record by its Business_Ledger name, keyed by BIZ_ID from the
  // Phase-1 cache (unique ids; agy review: inverting S.bizIdByName loses a duplicate name). Blank, SELF_EMPLOYED,
  // UNTRACKED, an unknown id or no cache → no value: the row is not offered to them. Bound at every compose, so it
  // stays local: the generator's harnesses load this file alone.
  var bizNameById_ = null;
  function employerNameOf_(bizId) {
    var id = String(bizId || "").trim().toUpperCase();
    if (!/^BIZ-/.test(id)) return "";
    if (!bizNameById_) {
      bizNameById_ = {};
      var bc = ctx.cache && ctx.cache.getData ? ctx.cache.getData('Business_Ledger') : null;
      var bv = bc && bc.values ? bc.values : [];
      var bh = (bv[0] || []).map(function (x) { return String(x).trim(); }), bI = bh.indexOf('BIZ_ID'), bN = bh.indexOf('Name');
      for (var bi = 1; bI >= 0 && bN >= 0 && bi < bv.length; bi++) {
        var bid = String(bv[bi][bI] || "").trim().toUpperCase(), bnm = String(bv[bi][bN] || "").trim();
        if (bid && bnm) bizNameById_[bid] = bnm;
      }
    }
    return bizNameById_[id] || "";
  }

  var CONTENT_ENTITY_SLOTS = { VENUE: 1, INSTITUTION: 1, CONTACT: 1, PILOT: 1, PILOTROLE: 1, LEADER: 1, PROGRAM: 1, CONGREGATION: 1, EMPLOYER: 1,
    // engine.387: last night's slots (nightSlotCands_ below), and the bar the game week moved
    NIGHTSPOT: 1, NIGHTSPOTHOOD: 1, RESTAURANT: 1, CITYEVENT: 1, CITYEVENTHOOD: 1, SHOW: 1, HOTSPOT: 1, HOMEHOOD: 1, BROADCAST: 1, GAMEBAR: 1 }; // resolved code-side, not from fragments

  // engine.387: which candidate list each night slot binds from. A spot's name and its hood are one pick, as an
  // event's are (PILOT / PILOTROLE share one the same way).
  var NIGHT_SLOT_KIND_ = { NIGHTSPOT: 'spot', NIGHTSPOTHOOD: 'spot', RESTAURANT: 'restaurant', CITYEVENT: 'event', CITYEVENTHOOD: 'event',
    SHOW: 'show', HOTSPOT: 'hotspot', HOMEHOOD: 'homehood', BROADCAST: 'broadcast', GAMEBAR: 'gamebar' };

  // engine.387 (builder 2026-12-09: "Game line names it"): the bars a club's game moved this week, for $GAMEBAR.
  // A candidate is a moved id (S.sportsWeekBars.ids, applyBusinessDynamics.js) that S.bizIdByName names — open and
  // not closing this week, and still that name's id (two open firms with one name keep the later id) — whose parent
  // hood (sportsWeekBars.byHood) is in the club's venue, or in no played club's venue: the bar term sums both clubs'
  // games (sportsBarTerm_), so a bar at the other club's stadium moved for that club. The club must have played
  // (S.sportsWeek[club].g > 0). A resident takes the bars in their own hood; a traveler takes any.
  var gameBarIndex_ = null;
  function gameBarCands_(club, who) {
    var bars = S.sportsWeekBars, weeks = S.sportsWeek || {};
    if (!club || !bars || !bars.ids || !weeks[club] || !(weeks[club].g > 0)) return [];
    if (!gameBarIndex_) {
      gameBarIndex_ = { name: {}, hood: {} };
      var byName = S.bizIdByName || {};
      for (var bn in byName) if (byName.hasOwnProperty(bn)) gameBarIndex_.name[byName[bn]] = bn;
      var byHood = bars.byHood || {};
      for (var bh in byHood) {
        if (!byHood.hasOwnProperty(bh) || !byHood[bh] || !byHood[bh].ids) continue;
        for (var bi = 0; bi < byHood[bh].ids.length; bi++) gameBarIndex_.hood[byHood[bh].ids[bi]] = bh;
      }
    }
    var playedVenue = {};
    for (var wf in weeks) {
      if (!weeks.hasOwnProperty(wf) || !weeks[wf] || !(weeks[wf].g > 0)) continue;
      var vn = weeks[wf].venue || [];
      for (var vi = 0; vi < vn.length; vi++) playedVenue[vn[vi]] = true;
    }
    var clubVenue = weeks[club].venue || [];
    var out = [], seen = {};
    for (var gi = 0; gi < bars.ids.length; gi++) {
      var id = String(bars.ids[gi] || '');
      var nm = gameBarIndex_.name[id], hd = gameBarIndex_.hood[id];
      if (!id || seen[id] || !nm || !hd) continue;
      if (S.bizOpenIds && !S.bizOpenIds[id]) continue;
      if (clubVenue.indexOf(hd) < 0 && playedVenue[hd]) continue;
      if (!who.travels && hd !== who.home) continue;
      seen[id] = true;
      out.push({ name: nm, neighborhood: hd, bizId: id });
    }
    return out;
  }

  // engine.387: one citizen's candidates for a night line's slots, keyed by kind; null when a slot the line uses
  // has none (the row then never enters the pool, so it never compose-nulls); undefined for a line with no night
  // slot. Who could have been there:
  //   - a carried spot / restaurant / city event: its hood is the citizen's (`who.home`, the parent-folded hood,
  //     as previousEveningPool_'s eOutAt) or the citizen travels (`who.travels`, mult.outabout >= 1.15); a spot or
  //     restaurant with a BIZ_ID must be open (S.bizOpenIds, when the business phase set it). A line that prints
  //     the hood ($NIGHTSPOTHOOD / $CITYEVENTHOOD) needs a place with one;
  //   - a crowd hotspot (a hood): anyone, unless the row's evening kind puts the citizen out (nightOut, dinedOut,
  //     cityEventAttend), when the hood rule applies to the hotspot;
  //   - a programme ($SHOW: tv + movies) or the broadcast: anyone;
  //   - $HOMEHOOD: the citizen's own Neighborhood cell, anyone with one;
  //   - $GAMEBAR (this Cycle's game, a sports.as / sports.oaks row; `club` from the PoolKey): gameBarCands_ below.
  function nightSlotCands_(slots, tags, who, club) {
    var prev = eclNightPrev_ || {};
    var reach = function(h) { return (!!who.home && !!h && h === who.home) || who.travels; };
    var open = function(id) { return !id || !S.bizOpenIds || !!S.bizOpenIds[id]; };
    var wantHood = { spot: false, event: false };
    var kinds = [];
    for (var ns = 0; ns < slots.length; ns++) {
      var k = NIGHT_SLOT_KIND_[slots[ns]];
      if (!k) continue;
      if (kinds.indexOf(k) < 0) kinds.push(k);
      if (slots[ns] === 'NIGHTSPOTHOOD') wantHood.spot = true;
      if (slots[ns] === 'CITYEVENTHOOD') wantHood.event = true;
    }
    if (!kinds.length) return undefined;
    var presence = false;
    for (var nt = 0; nt < (tags || []).length; nt++) {
      var tg = String(tags[nt]);
      if (tg === 'evening:nightOut' || tg === 'evening:dinedOut' || tg === 'evening:cityEventAttend') { presence = true; break; }
    }
    var places = function(list, needHood, needOpen) {
      var out = [];
      for (var pi = 0; pi < (Array.isArray(list) ? list.length : 0); pi++) {
        var p = list[pi];
        if (!p || typeof p !== 'object' || !p.name) continue;
        var ph = p.neighborhood ? String(p.neighborhood) : '';
        if (needHood && !ph) continue;
        if (!reach(ph)) continue;
        if (needOpen && !open(p.bizId ? String(p.bizId) : '')) continue;
        out.push({ name: String(p.name), neighborhood: ph, bizId: p.bizId ? String(p.bizId) : '' });
      }
      return out;
    };
    var strings = function(list) {
      var out = [];
      for (var si = 0; si < (Array.isArray(list) ? list.length : 0); si++) {
        var sv = (typeof list[si] === 'string') ? list[si].trim() : '';
        if (sv && out.indexOf(sv) < 0) out.push(sv);
      }
      return out;
    };
    var cands = {};
    for (var ki = 0; ki < kinds.length; ki++) {
      var kind = kinds[ki], list = [];
      if (kind === 'spot') list = places(prev.nightSpots, wantHood.spot, true);
      else if (kind === 'restaurant') list = places(prev.restaurants, false, true);
      else if (kind === 'event') list = places(prev.cityEvents, wantHood.event, false);
      else if (kind === 'show') list = strings((prev.tv || []).concat(prev.movies || []));
      else if (kind === 'hotspot') {
        var hs = strings(prev.crowdHotspots);
        for (var hi = 0; hi < hs.length; hi++) if (!presence || reach(hs[hi])) list.push(hs[hi]);
      }
      else if (kind === 'homehood') list = who.cell ? [who.cell] : [];
      else if (kind === 'broadcast') list = strings([prev.sportsBroadcast]);
      else if (kind === 'gamebar') list = gameBarCands_(club, who);
      if (!list.length) return null;
      cands[kind] = list;
    }
    return cands;
  }

  // engine.79 item 7 (S357): proving-ground exclusive pools. When a pool named
  // in World_Config eclExclusivePools has enough eligible ledger lines for
  // THIS citizen, the matching-domain hardcoded entries (marked with an
  // ecl:domain:* tag at their build site) drop from the draw pool — the first
  // counterexample to additive-only. Below threshold the hardcoded set stays;
  // never compose-null. ONLY these two domains are annotated (no global
  // retrofit — plan 2026-08-05-ecl-trajectory-proving-grounds Task 2).
  var ECL_EXCLUSIVE_DOMAIN_BY_POOL = {
    'civic.baylight-construction': 'ecl:domain:baylight',
    'tribune.newsroom': 'ecl:domain:tribune'
  };

  function contentSlotTokens_(text) {
    var out = [], re = /\$([A-Z_]+)/g, m;
    while ((m = re.exec(String(text))) !== null) { if (out.indexOf(m[1]) < 0) out.push(m[1]); }
    return out;
  }

  // engine.349 Task 14: a dial term (warmth>=60) is a share of the row's Weight, not a cliff —
  // nothing 10 points short of the number, half at it, whole 10 points past (the loader marks
  // the term `soft`). contentDialShare_ is the product over a row's dial terms, 1 with none.
  function contentDialShare_(terms, scopes) {
    var share = 1;
    if (!terms) return share;
    for (var i = 0; i < terms.length; i++) {
      if (!terms[i].soft) continue;
      var av = Number(scopes[terms[i].f]);
      share *= isNaN(av) ? 0 : contentDialTermShare_(terms[i], av);
    }
    return share;
  }

  // Injection-time guarantee: every fragment slot in this line has >=1
  // fragment eligible for THIS citizen. Entity slots skip the check (always
  // resolvable code-side). Slot list cached on the entry (load-once shape).
  function contentSlotsFillable_(le, ledger, scopes, selfPop) {
    if (!le.slots) le.slots = contentSlotTokens_(le.text);
    for (var si = 0; si < le.slots.length; si++) {
      var slot = le.slots[si];
      if (CONTENT_ENTITY_SLOTS[slot]) {
        if (eclEntityAvail_[slot] === false) return false; // engine.291: no pilot / no leader this cycle
        if (slot === "LEADER" && selfPop && selfPop === undockedLeaderPop) return false; // never about the leader themselves
        if (slot === "EMPLOYER" && !employerNameOf_(scopes.employer)) return false; // engine.380: no named employer of record
        continue;
      }
      var frags = ledger.fragments[slot];
      if (!frags || !frags.length) return false;
      var any = false;
      for (var fi = 0; fi < frags.length; fi++) {
        if (evalContentConditions_(frags[fi].conditions, scopes)) { any = true; break; }
      }
      if (!any) return false;
    }
    return true;
  }

  // Compose a DRAWN ledger line: weighted-draw an eligible fragment per
  // content slot (ctx.rng via roll(), replay-identical); entity slots resolve
  // from the caller (the ledger adds content slots, it does not re-plumb
  // entity slots — plan §Composer). Returns null if any token can't fill —
  // caller drops the emit (belt-and-suspenders under the injection check).
  function composeContentLine_(entry, ledger, entityValues, scopes) {
    var text = entry.text;
    var slots = entry.slots || contentSlotTokens_(text);
    for (var si = 0; si < slots.length; si++) {
      var slot = slots[si];
      var value = "";
      if (CONTENT_ENTITY_SLOTS[slot]) {
        value = entityValues[slot] || "";
      } else {
        var eligible = [];
        var frags = ledger.fragments[slot] || [];
        for (var fi = 0; fi < frags.length; fi++) {
          if (!evalContentConditions_(frags[fi].conditions, scopes)) continue;
          var fragShare = contentDialShare_(frags[fi].conditions, scopes);
          // a fragment behind a dial term is drawn at that share of its weight (a copy: the ledger row is shared)
          eligible.push(fragShare < 1 ? { text: frags[fi].text, weight: frags[fi].weight, dialShare: fragShare } : frags[fi]);
        }
        // S329 (Grok review item 5): per-cycle fragment soft cap — the same
        // MOOD clause was stamping many citizens per cycle (smoke: 23x). Prefer
        // fragments used < 6 times this cycle; if every eligible fragment is
        // capped, fall back to the full set (a cap must narrow variety, never
        // compose-null a line fragments could legally fill).
        if (eligible.length > 1) {
          var underCap = [];
          for (var uc = 0; uc < eligible.length; uc++) {
            var fk = slot + '#' + String(eligible[uc].text).slice(0, 40);
            if ((eclTelemetry.fragUse[fk] || 0) < 6) underCap.push(eligible[uc]);
          }
          if (underCap.length) eligible = underCap;
        }
        if (eligible.length) {
          var fragPick = pickWeighted_(eligible);
          value = fragPick.text;
          var fpk = slot + '#' + String(fragPick.text).slice(0, 40);
          eclTelemetry.fragUse[fpk] = (eclTelemetry.fragUse[fpk] || 0) + 1;
        }
      }
      if (!value) return null;
      // A role is written bare ("electrician"), so a row's "a $PILOTROLE" needs its
      // article to follow the value: "an electrician", "a second baseman".
      if (slot === "PILOTROLE") {
        text = text.replace(/\b([Aa])n? \$PILOTROLE(?![A-Z_])/g, function (m, a) { return a + (roleTakesAn_(value) ? "n " : " ") + value; });
      }
      // engine.291: whole-token replace. split/join on "$PILOT" also ate the head of
      // "$PILOTROLE" (the compose test caught "Test POP-P3ROLE"); the lookahead stops
      // at a slot-name character. Function replacer: a value is literal, never a
      // String.replace pattern.
      text = text.replace(new RegExp("\\$" + slot + "(?![A-Z_])", "g"), function () { return value; });
    }
    // The invariant above, enforced: a value that itself carries a token (a fragment
    // "$MOOD", a name with "$" in it) never prints raw — drop the emit slot instead.
    if (/\$[A-Z_]+/.test(text)) return null;
    return text.replace(/\s+/g, " ").trim();
  }

  // "an" before a vowel sound: a lowercase word on its first letter (u-words that
  // open on a "you" sound — union, usher aside — keep "a"); an acronym on how its
  // first letter is said (an FBI agent, a CBA monitor).
  function roleTakesAn_(role) {
    var w = String(role || "").split(" ")[0];
    if (!w) return false;
    if (/^[A-Z]{2,4}$/.test(w)) return /^[AEFHILMNORSX]/.test(w);
    w = w.toLowerCase();
    if (/^u(ni|s[aeiu]|r[aeiou]|t[aeiou])/.test(w) || /^eu/.test(w) || /^one/.test(w)) return false;
    if (/^(hour|honest|honou?r|heir)/.test(w)) return true;
    return /^[aeiou]/.test(w);
  }

  // =========================================================================
  // v2.5: LOCAL ENTITIES / VENUES
  // =========================================================================
  var defaultEntities = {
    occupation: {
      "Barista": ["a rush-hour counter", "a coffee order gone sideways", "a regular with a strange request"],
      "Server": ["a table with unusual energy", "a late reservation that changed the shift", "a customer who tipped in a story"],
      "Cook": ["a new prep routine", "a recipe tweak that actually worked", "a supply hiccup that forced improvisation"],
      "Bartender": ["a quiet confession at the bar", "a sudden crowd change", "a regular starting trouble—softly"],
      "Retail clerk": ["a return that turned into a conversation", "a shoplifter scare that wasn't", "a display that drew attention"],
      "Driver": ["a reroute that revealed something odd", "a passenger who overshared", "a near-miss that reset the night"],
      "Warehouse worker": ["a shift rumor that felt too accurate", "a mislabeled pallet mystery", "a safety drill that got real"],
      "Mechanic": ["a car problem that hinted at a bigger issue", "a customer who didn't tell the whole story", "a fix that bought someone time"],
      "Teacher": ["a student comment that lingered", "a meeting that shifted priorities", "a classroom moment that felt important"],
      "Nurse": ["a hectic hour that tested patience", "a small kindness that mattered", "a tense wait that ended quietly"],
      "Security guard": ["a suspicious loop that went nowhere", "a calm de-escalation", "a pattern they can't unsee"],
      "Janitor": ["an overheard conversation", "a found object with a story", "a hallway that felt different tonight"]
    }
  };

  // engine.148 P3: S.localEntities had no writer — the occupation flavor is the
  // literal; hood venues/institutions come from the character pools below.
  var entities = defaultEntities;

  // engine.350 Task 7: what each flavour above says, as the one dial it moves and which way (band S).
  // null = a bare mention: the work moment is not written. scripts/occupationDialTags.test.js holds
  // every flavour to an entry.
  var OCC_FLAVOR_SIGN_ = {
    "a rush-hour counter": null,
    "a coffee order gone sideways": "dial:composure:down",
    "a regular with a strange request": "dial:openness:up",
    "a table with unusual energy": null,
    "a late reservation that changed the shift": "dial:composure:down",
    "a customer who tipped in a story": "dial:sociability:up",
    "a new prep routine": "dial:drive:up",
    "a recipe tweak that actually worked": "dial:drive:up",
    "a supply hiccup that forced improvisation": "dial:openness:up",
    "a quiet confession at the bar": "dial:warmth:up",
    "a sudden crowd change": null,
    "a regular starting trouble—softly": "dial:composure:down",
    "a return that turned into a conversation": "dial:sociability:up",
    "a shoplifter scare that wasn't": "dial:composure:down",
    "a display that drew attention": "dial:drive:up",
    "a reroute that revealed something odd": "dial:openness:up",
    "a passenger who overshared": "dial:sociability:up",
    "a near-miss that reset the night": "dial:composure:down",
    "a shift rumor that felt too accurate": "dial:composure:down",
    "a mislabeled pallet mystery": null,
    "a safety drill that got real": "dial:composure:down",
    "a car problem that hinted at a bigger issue": null,
    "a customer who didn't tell the whole story": "dial:warmth:down",
    "a fix that bought someone time": "dial:warmth:up",
    "a student comment that lingered": "dial:openness:up",
    "a meeting that shifted priorities": null,
    "a classroom moment that felt important": "dial:drive:up",
    "a hectic hour that tested patience": "dial:composure:down",
    "a small kindness that mattered": "dial:warmth:up",
    "a tense wait that ended quietly": "dial:composure:up",
    "a suspicious loop that went nowhere": null,
    "a calm de-escalation": "dial:composure:up",
    "a pattern they can't unsee": "dial:composure:down",
    "an overheard conversation": null,
    "a found object with a story": "dial:openness:up",
    "a hallway that felt different tonight": null
  };

  // engine.291: a RoleType as it reads mid-clause. The part before the first comma
  // ("Second Baseman, Oakland A's" -> second baseman); words lowercased except a
  // short all-caps acronym ("CBA Compliance Monitor" -> CBA compliance monitor,
  // "DISTRICT ATTORNEY" -> district attorney).
  function pilotRoleText_(raw) {
    var head = String(raw || "").split(",")[0].replace(/\s+/g, " ").trim();
    if (!head) return "";
    var words = head.split(" ");
    for (var wi = 0; wi < words.length; wi++) {
      var w = words[wi];
      if (/^[A-Z]{2,4}$/.test(w)) continue; // acronym stays
      words[wi] = w.toLowerCase();
    }
    return words.join(" ");
  }

  // engine.356 cut A1 (builder 2026-11-24: "events that paint them life as a lived experience and feeds
  // into the world-view showing real activity"): the place is a business the sim holds — half the time
  // the citizen's own spot, else another food / retail spot of their hood (S.hoodSpots, Phase5-
  // BusinessDynamics). lastPlace_ keeps the pick's BIZ_ID for the line's place: tag. A hood with no
  // spot keeps the hood's texture words (builder: "some vague event are ok").
  // Cut A2: act names what the moment is (the line's act:<kind> tag). A meal picks a place that
  // serves food, a drink a bar / lounge / club, an errand a shop; any other act, or none, any spot.
  // No place of that kind in the hood → the hood's texture words, as with no spot at all.
  var lastPlace_ = null;
  function pickVenue_(neighborhood, popId, act) {
    lastPlace_ = null;
    var hk = (neighborhood && S.canonHoods) ? (resolveHoodOrChild_(ctx, neighborhood) || '') : '';
    var spots = (hk && S.hoodSpots) ? S.hoodSpots[hk] : null;
    // engine.214 8b: a spot shut this Cycle (forced_temporary_closure) takes no visit. The list is
    // copied only when one is shut, so a week with none draws exactly as before.
    if (spots && spots.length) {
      var openSpots = null;
      for (var soi = 0; soi < spots.length; soi++) {
        if (spotShut_(spots[soi])) { if (!openSpots) openSpots = spots.slice(0, soi); }
        else if (openSpots) openSpots.push(spots[soi]);
      }
      if (openSpots) spots = openSpots;
    }
    if (spots && spots.length && (act === 'meal' || act === 'drink' || act === 'errand')) {
      var fit = [];
      for (var sfi = 0; sfi < spots.length; sfi++) if (spotFitsAct_(spots[sfi], act)) fit.push(spots[sfi]);
      spots = fit;
    }
    if (spots && spots.length) {
      var own = popId ? citizenSpotFor_(spots, popId, spotPickOf_(popId)) : null;
      var sp = (own && roll() < 0.5) ? own : spots[Math.floor(roll() * spots.length)];
      lastPlace_ = { id: sp.id, name: sp.name };
      return sp.name;
    }
    var list = hoodTexturePool_(ctx, neighborhood, CITIZEN_VENUES_BY_CHARACTER_, CITIZEN_VENUES_BESPOKE_, 'generateCitizensEvents_.pickVenue_');
    if (!list.length) return "";
    return list[Math.floor(roll() * list.length)];
  }
  function spotShut_(sp) {
    var ch = (sp && sp.chaos) || [];
    for (var ci = 0; ci < ch.length; ci++) if (ch[ci] === 'forced_temporary_closure') return true;
    return false;
  }
  function spotFitsAct_(sp, act) {
    var sec = String(sp.sector || '');
    // agy 2026-11-24 §2, against the live sectors: a bare "club" is not a bar (Private Club, Comedy
    // Club); a Ramen Bar and a Sports Bar & Grill serve a meal; a bakery, a roaster and a market
    // are classed food and are errands too.
    var bar = /bar\b|pubs?\b|brewery|lounge|nightlife|tap\s?room|social club/i.test(sec);
    if (act === 'drink') return sp.cls === 'food' && bar;
    if (act === 'meal') return sp.cls === 'food' && (!bar || /dining|restaurant|kitchen|cafe|food|ramen|grill/i.test(sec));
    if (act === 'errand') return sp.cls === 'retail' || /bakery|patisserie|roaster|market|grocer/i.test(sec);
    return true;
  }
  // A line with a $VENUE and a place-taking act is offered only where the hood has such a place —
  // otherwise the slot would fill with texture words that fit no act ("stood by the bar at a coffee line").
  function hoodHasSpotFor_(neighborhood, act) {
    if (act !== 'meal' && act !== 'drink' && act !== 'errand') return true;
    var hk = (neighborhood && S.canonHoods) ? (resolveHoodOrChild_(ctx, neighborhood) || '') : '';
    var spots = (hk && S.hoodSpots) ? S.hoodSpots[hk] : null;
    for (var hi = 0; spots && hi < spots.length; hi++) if (!spotShut_(spots[hi]) && spotFitsAct_(spots[hi], act)) return true;
    return false;
  }
  function actFromTags_(tags) {
    for (var ai = 0; ai < (tags || []).length; ai++) {
      if (String(tags[ai]).indexOf('act:') === 0) return String(tags[ai]).slice(4);
    }
    return '';
  }
  // engine.356 (builder 2026-11-24: "you have community_programs, and faith_ledger for addtional flavor
  // for these"): programs and congregations are places too. Both tabs are read once a run, fail-soft —
  // a new active row is a place the next Cycle; a row gone or inactive stops being one.
  //   $PROGRAM      — an active Community_Programs row of the citizen's hood that the line asks for:
  //                   at:<kind> tags name the Place_Kind it happens at (at:field, at:lunch-hall — any of
  //                   them), a prog:<Type> tag narrows by Type. A line with neither is never offered, and
  //                   a program whose Place_Kind is blank or "none" (a fund, a gala) is never a place.
  //                   The line carries place:<Program_ID>.
  //   $CONGREGATION — the citizen's own congregation (Faith_Organizations.MembersList); a citizen who
  //                   belongs to none is not offered the line. The line carries place:<BIZ_ID> when the
  //                   congregation is on Business_Ledger under the same name.
  var placeTabs_ = null;
  function hoodKeyOf_(h) {
    h = String(h || '').trim();
    return (h && S.canonHoods) ? (resolveHoodOrChild_(ctx, h) || h) : h;
  }
  function loadPlaceTabs_() {
    if (placeTabs_) return placeTabs_;
    placeTabs_ = { progByHood: {}, progIds: {}, progLoaded: false, orgByMember: {} };
    try {
      var pSh = ctx.ss.getSheetByName('Community_Programs');
      var pv = pSh ? pSh.getDataRange().getValues() : [];
      var ph = pv[0] || [], pId = ph.indexOf('Program_ID'), pNm = ph.indexOf('Name'), pHd = ph.indexOf('Neighborhood'),
          pTy = ph.indexOf('Type'), pSt = ph.indexOf('Status'), pKd = ph.indexOf('Place_Kind');
      if (pId >= 0 && pNm >= 0 && pHd >= 0 && pv.length > 1) placeTabs_.progLoaded = true;
      for (var pr = 1; placeTabs_.progLoaded && pr < pv.length; pr++) {
        var prId = String(pv[pr][pId] || '').trim(), prNm = String(pv[pr][pNm] || '').trim();
        if (!/^PRG-/.test(prId) || !prNm) continue;
        if (pSt >= 0 && String(pv[pr][pSt] || '').toLowerCase() !== 'active') continue;
        placeTabs_.progIds[prId] = 1;
        var prK = hoodKeyOf_(pv[pr][pHd]);
        (placeTabs_.progByHood[prK] = placeTabs_.progByHood[prK] || []).push({ id: prId, name: prNm, type: pTy >= 0 ? String(pv[pr][pTy] || '').trim() : '',
          kind: pKd >= 0 ? String(pv[pr][pKd] || '').trim().toLowerCase().replace(/\s+/g, '-') : '' });
      }
    } catch (ePr) { try { Logger.log('generateCitizensEvents_ Community_Programs read failed (fail-soft): ' + ePr); } catch (ig1) {} }
    try {
      var fSh = ctx.ss.getSheetByName('Faith_Organizations');
      var fv = fSh ? fSh.getDataRange().getValues() : [];
      var fh = fv[0] || [], fO = fh.indexOf('Organization'), fH = fh.indexOf('Neighborhood'), fA = fh.indexOf('ActiveStatus'), fM = fh.indexOf('MembersList');
      for (var fr = 1; fO >= 0 && fH >= 0 && fr < fv.length; fr++) {
        var oNm = String(fv[fr][fO] || '').trim();
        if (!oNm) continue;
        var oAct = fA >= 0 ? String(fv[fr][fA] || '').toLowerCase() : 'active';
        if (oAct && oAct.indexOf('active') < 0) continue;
        if (oAct.indexOf('inactive') >= 0) continue;
        var org = { name: oNm, bizId: (S.bizIdByName && S.bizIdByName[oNm]) || '' };
        var ml = [];
        try { ml = fM >= 0 ? JSON.parse(String(fv[fr][fM] || '[]')) : []; } catch (eMl) { ml = []; }
        for (var mi = 0; mi < ml.length; mi++) placeTabs_.orgByMember[String(ml[mi]).trim().toUpperCase()] = org;
      }
    } catch (eFo) { try { Logger.log('generateCitizensEvents_ Faith_Organizations read failed (fail-soft): ' + eFo); } catch (ig2) {} }
    return placeTabs_;
  }
  // What a $PROGRAM line asks for: { kinds: [at: tags], type: the prog: tag }.
  function progAskFromTags_(tags) {
    var ask = { kinds: [], type: '' };
    for (var gi = 0; gi < (tags || []).length; gi++) {
      var tg = String(tags[gi]);
      if (tg.indexOf('at:') === 0) ask.kinds.push(tg.slice(3).toLowerCase());
      else if (tg.indexOf('prog:') === 0) ask.type = tg.slice(5);
    }
    return ask;
  }
  function hoodPrograms_(neighborhood, ask) {
    var out = [];
    if (!ask || (!ask.kinds.length && !ask.type)) return out;
    var list = loadPlaceTabs_().progByHood[hoodKeyOf_(neighborhood)] || [];
    for (var hp = 0; hp < list.length; hp++) {
      var pg = list[hp];
      if (!pg.kind || pg.kind === 'none') continue;
      if (ask.kinds.length && ask.kinds.indexOf(pg.kind) < 0) continue;
      if (ask.type && pg.type !== ask.type) continue;
      out.push(pg);
    }
    return out;
  }
  // The citizen's own congregation, or null — a non-member is placed at none.
  function congregationFor_(popId) {
    return loadPlaceTabs_().orgByMember[String(popId || '').trim().toUpperCase()] || null;
  }
  function rowPlaceId_(tags) {
    for (var ri = 0; ri < (tags || []).length; ri++) {
      if (/^place:(BIZ|PRG)-/.test(String(tags[ri]))) return String(tags[ri]).slice(6);
    }
    return '';
  }
  function placeTags_(tags, venueName) {
    if (lastPlace_ && venueName === lastPlace_.name) return mergeTags(tags, ["place:" + lastPlace_.id]);
    return tags;
  }

  function pickInstitution_(neighborhood) {
    var list = hoodTexturePool_(ctx, neighborhood, CITIZEN_INSTITUTIONS_BY_CHARACTER_, CITIZEN_INSTITUTIONS_BESPOKE_, 'generateCitizensEvents_.pickInstitution_');
    if (!list.length) return "";
    return list[Math.floor(roll() * list.length)];
  }

  function pickOccFlavor_(occupation, workFits) {
    var list = entities.occupation && entities.occupation[occupation];
    if (!list || !list.length) return "";
    // engine.380 R1: a self-employed citizen's own work, never a shift / coworker / boss flavour (their workplace stays,
    // R9); one roll as before
    if (workFits === false) list = workLinePool_(list, false, true);
    return list[Math.floor(roll() * list.length)];
  }

  function renderTemplate_(tpl, slots) {
    var out = tpl;
    for (var k in slots) {
      if (!slots.hasOwnProperty(k)) continue;
      out = out.split("$" + k).join(slots[k]);
    }
    out = out.replace(/\s+/g, " ").trim();
    return out;
  }

  // =========================================================================
  // v2.6: QOL-AWARE EVENT POOLS
  // =========================================================================
  function qolPoolFor_(nhContext) {
    var qol = nhContext.qualityOfLifeIndex || 0.5;
    var pool = [];
    // 2026-09-19: quality of life is the hood's own measurables against the city's middle
    // (applyHoodLifeQuality_: safety, work, health, street, mood — engine.403 took housing out). A low reading
    // speaks in its CAUSE — the weakest measurable — so a quiet hood short on work is not
    // handed patrol lines; a high reading speaks in its strongest. Safety keeps the old
    // disorder / calm lines.
    var LOW = {
      safety: ["noticed increased patrols on the block", "avoided a block with reported issues", "overheard neighbors discussing recent disturbances"],
      work: ["noticed more neighbors home on a weekday afternoon", "heard another neighbor was between jobs"],
      health: ["saw the clinic line stretch out the door", "checked on a neighbor who has been sick a while"],
      street: ["found another shop on the block keeping short hours", "made the trip across town for errands again"],
      mood: ["felt the neighborhood tension in small interactions", "noticed more people keeping to themselves lately"]
    };
    var HIGH = {
      safety: ["felt safe walking the block after dark", "appreciated the neighborhood's calm evening atmosphere"],
      work: ["noticed the morning rush of neighbors heading to work"],
      health: ["noticed the block looking healthier this season"],
      street: ["found the corner shops busy on a weeknight"],
      mood: ["noticed neighbors looking out for each other"]
    };
    var parts = nhContext.qolParts || null;
    var pick = function(sign) {   // sign −1: weakest two below the middle; +1: strongest two above it
      var keys = [];
      if (parts) for (var k in parts) if (parts.hasOwnProperty(k) && (sign < 0 ? parts[k] < 0 : parts[k] > 0)) keys.push(k);
      keys.sort(function(a, b) { return sign < 0 ? parts[a] - parts[b] : parts[b] - parts[a]; });
      return keys.length ? keys.slice(0, 2) : ['mood'];
    };
    // engine.299: a QoL line's sign is the bank it was written in (LOW reads down, HIGH reads up — what the line
    // says), never the hood's band read back after selection; the dial follows the cause the line is about.
    var QOL_CAUSE_DIAL = { safety: "composure", work: "drive", health: "composure", street: "outabout", mood: "composure" };
    var add = function(bank, keys, tag, w) {
      var dir = bank === HIGH ? "up" : "down";
      for (var i = 0; i < keys.length; i++) {
        var lines = bank[keys[i]] || bank.mood;
        var dialTag = "dial:" + (QOL_CAUSE_DIAL[keys[i]] || "composure") + ":" + dir;
        for (var j = 0; j < lines.length; j++) pool.push(makeEntry(lines[j], ["source:qol", tag, "qol-cause:" + keys[i], dialTag], w - 0.05 * i, false));
      }
    };
    if (qol <= 0.35) add(LOW, pick(-1), "qol:low", 1.2);
    else if (qol <= 0.45) add(LOW, pick(-1).slice(0, 1), "qol:moderate-low", 1.05);
    else if (qol >= 0.75) add(HIGH, pick(1), "qol:high", 1.1);
    else if (qol >= 0.65) add(HIGH, pick(1).slice(0, 1), "qol:moderate-high", 1.0);
    return pool;
  }

  // v2.6: Patrol strategy flavor
  function patrolPoolFor_(strategy, isHotspot) {
    var pool = [];
    if (strategy === 'suppress_hotspots' && isHotspot) {
      pool.push(makeEntry("noticed concentrated police presence on the block", ["source:qol", "patrol:suppress", "dial:composure:down"], 1.1, false));
      pool.push(makeEntry("felt watched but not necessarily safer", ["source:qol", "patrol:suppress", "dial:composure:down"], 1.05, false));
    } else if (strategy === 'community_presence') {
      pool.push(makeEntry("saw officers on foot patrol, nodding at neighbors", ["source:qol", "patrol:community", "dial:composure:up"], 1.0, false));
      pool.push(makeEntry("noticed community-oriented policing efforts", ["source:qol", "patrol:community", "dial:composure:up"], 0.95, false));
    }
    return pool;
  }

  // =========================================================================
  // v2.6: WEATHER v3.5 ENHANCED POOLS
  // =========================================================================
  function weatherV35Pool_(neighborhood) {
    var pool = [];

    // engine.33 T7 — prefer the hood's microclimate where it carries the
    // field (applyWeatherModel PART 6: temp/type/windSpeed/precipitation);
    // citywide fallback unchanged. visibility + frontType are citywide-only
    // fields and stay citywide. Unknown hood -> null -> fallback (accessor
    // contract, same shape as engine.31 crimeReachable).
    var nhW = (S.neighborhoodWeather && neighborhood) ? S.neighborhoodWeather[neighborhood] : null;
    var precipLocal = (nhW && nhW.precipitationIntensity !== undefined) ? nhW.precipitationIntensity : precipitationIntensity;
    var windLocal = (nhW && nhW.windSpeed !== undefined) ? nhW.windSpeed : windSpeed;

    // Precipitation intensity
    if (precipLocal >= 0.7) {
      pool.push(makeEntry("got caught in heavy rain and had to take shelter", ["source:weather", "weather:heavy-rain"], 1.2, false));
      pool.push(makeEntry("watched the downpour from a doorway, waiting it out", ["source:weather", "weather:heavy-rain"], 1.1, false));
    } else if (precipLocal >= 0.3) {
      pool.push(makeEntry("walked through drizzle, unbothered", ["source:weather", "weather:drizzle", "act:walk"], 1.0, false));
    }

    // Visibility
    if (visibility <= 0.3) {
      pool.push(makeEntry("navigated carefully through thick fog", ["source:weather", "weather:low-visibility"], 1.15, false));
      pool.push(makeEntry("felt the fog muffle the city's usual sounds", ["source:weather", "weather:fog"], 1.1, false));
    }

    // Wind
    if (windLocal >= 25) {
      pool.push(makeEntry("braced against strong gusts on the walk home", ["source:weather", "weather:wind", "act:walk", "when:afternoon", "when:evening"], 1.1, false));
    }

    // engine.33 T7 — microclimate divergence: the hood's weather differs
    // from the citywide read. Fog rolled into THIS hood while the city
    // stayed clear. Since engine.374 each WeatherZone draws its own week, so a
    // >=4°F gap from the city comes in ordinary weeks too, not only at heat fronts.
    if (nhW && nhW.type === 'fog' && weather.type !== 'fog') {
      pool.push(makeEntry("watched fog settle over " + neighborhood + " while the rest of the city stayed clear",
        ["source:weather", "weather:microclimate-fog"], 1.1, false));
    }
    if (nhW && nhW.temp !== undefined && weather.temp !== undefined) {
      var dTemp = nhW.temp - weather.temp;
      if (dTemp >= 4) {
        pool.push(makeEntry("felt " + neighborhood + " holding the heat more than the rest of town",
          ["source:weather", "weather:warm-pocket"], 1.0, false));
      } else if (dTemp <= -4) {
        pool.push(makeEntry("felt the cool pocket " + neighborhood + " keeps when the bay air rolls in",
          ["source:weather", "weather:cool-pocket"], 1.0, false));
      }
    }

    // Front types
    if (frontType === 'cold_front') {
      pool.push(makeEntry("felt the sudden temperature drop as the front moved in", ["source:weather", "weather:cold-front"], 1.1, false));
    } else if (frontType === 'warm_front') {
      pool.push(makeEntry("noticed the air turn humid as weather shifted", ["source:weather", "weather:warm-front"], 1.0, false));
    } else if (frontType === 'atmospheric_river') {
      pool.push(makeEntry("hunkered down as the atmospheric river arrived", ["source:weather", "weather:atmospheric-river"], 1.25, false));
    }

    return pool;
  }

  // =========================================================================
  // PREVIOUS EVENING POOL (carry-forward from last cycle)
  // =========================================================================
  // engine.387 review fold (agy F1, grok): was a carried place open on the night the snapshot describes (its own
  // Cycle, prev.cycle)? A business is open on the night of Cycle X while its closedCycle is after X: in the Cycle it
  // closes, applyBusinessDynamics_ drops it from S.bizOpenIds and no moment is placed there (applyBusinessDynamics.js
  // :821), and every later Cycle it winds down or is archived. So: in S.bizOpenIds now → open; closing this Cycle
  // (S.businessClosures closedCycle > prev.cycle) → open last night, the line is true; otherwise (closed at or before
  // the snapshot's Cycle, or gone from the ledger) → not open, never named. S.bizOpenIds unset (the business phase
  // failed) → offered, as every engine.356 place gate.
  var eveClosedAt_ = null;
  function evePlaceOpenThatNight_(bizId, nightCycle) {
    var id = String(bizId || '').trim();
    if (!id || !S.bizOpenIds || S.bizOpenIds[id]) return true;
    if (!eveClosedAt_) {
      eveClosedAt_ = {};
      var ecl = S.businessClosures || [];
      for (var eci = 0; eci < ecl.length; eci++) if (ecl[eci] && ecl[eci].id) eveClosedAt_[String(ecl[eci].id)] = Number(ecl[eci].closedCycle);
    }
    return eveClosedAt_.hasOwnProperty(id) && eveClosedAt_[id] > Number(nightCycle);   // NaN on either side → false (fail closed)
  }

  function previousEveningPool_(neighborhood, outaboutMult, selfName, homeHood, noCoworkers, selfPop) {
    var pool = [];
    var prev = S.previousEvening;
    if (!prev) return pool;

    // engine.356 (builder 2026-11-21: "Who watched the top shows this week, who ate at the trending
    // restaurants, who attended the oaks game"): last night's actual places, programmes and sightings
    // reach the people who were there, by name. Before this the snapshot carried only the trend, the vibe
    // and the crowd score, and every line was hearsay about a hood. Who: a resident of the place's hood
    // went; an out-and-about citizen (the engine.38 A4 band the city events use) crossed town for it.
    // Anyone can have had a programme on. Each line carries the place's hood and BIZ_ID as tags, so the
    // record says where. Weights sit below the city-event attend weights (2.6 / 1.4 / 1.6 × oa): a
    // restaurant is not a block party. Raised one notch after the first bench (1 diner, 1 at the bar, 0
    // sightings of 1,019 at 1.3 / 0.8 × oa / 1.1) on the builder's word 2026-11-21: "We can raise the odds
    // a notch and push" — now 2.0 home hood, 1.2 × oa across town, 1.6 a sighting; a programme stays 0.6.
    // Absent fields (a pre-356 snapshot) add nothing.
    var eOa = (typeof outaboutMult === "number") ? outaboutMult : 1.0;
    var eTravels = eOa >= 1.15;
    var eHome = homeHood || neighborhood || "";
    var eTags = function(kind, p) {
      var t = ["source:prevEvening", kind];
      if (p && p.neighborhood) t.push("nh:" + p.neighborhood);
      if (p && p.bizId) { t.push("biz:" + p.bizId); t.push("place:" + p.bizId); }   // engine.387: place: fills the visit's PlaceId
      return t;
    };
    var eOutAt = function(list, kind, hereText, thereText) {
      for (var ei = 0; ei < (list || []).length; ei++) {
        var p = list[ei];
        if (!p || !p.name) continue;
        if (p.bizId && !evePlaceOpenThatNight_(p.bizId, prev.cycle)) continue;   // engine.387 review fold: not open that night
        if (eHome && p.neighborhood && p.neighborhood === eHome) {
          pool.push(makeEntry(hereText.split("$P").join(p.name), eTags(kind, p), 2.0, false));   // split/join: a "$" in a name is not a replace pattern
        } else if (eTravels) {
          pool.push(makeEntry(thereText.split("$P").join(p.name + (p.neighborhood ? " in " + p.neighborhood : "")), eTags(kind, p), 1.2 * eOa, false));
        }
      }
    };
    eOutAt(prev.restaurants, "evening:dinedOut", "had dinner at $P last night", "went over to $P for dinner last night");
    eOutAt(prev.fastFood, "evening:dinedOut", "grabbed a late bite at $P last night", "ended up at $P for a late bite last night");
    eOutAt(prev.nightSpots, "evening:nightOut", "spent last night at $P", "made the trip to $P last night");
    var eSeen = prev.famousSeen || [];
    for (var esi = 0; esi < eSeen.length; esi++) {
      var fsn = eSeen[esi];
      if (!fsn || !fsn.name || (selfName && fsn.name === selfName)) continue;   // nobody spots themselves
      // infrastructure.19 (who was seen): the seen citizen's id, off the carried sighting (fsn — a closed venue's fsAt
      // has none). A snapshot saved before the key existed, a sighting with no id, or a value that is not a citizen id
      // reads as "". Nobody spots themselves by id either: a cultural row named otherwise than its citizen (agy 12-13 #2).
      var fsPop = (typeof fsn.pop === "string") ? fsn.pop.trim().toUpperCase() : "";
      if (!/^POP-\d+$/.test(fsPop)) fsPop = "";
      if (fsPop && selfPop && fsPop === selfPop) continue;
      if (eHome && fsn.neighborhood && fsn.neighborhood === eHome) {
        // engine.387 review fold: the sighting happened in the hood; a venue that was not open that night is dropped,
        // and the line takes the no-venue words with no biz: / place: (the sighting is the event, the venue garnish)
        var fsAt = (fsn.bizId && !evePlaceOpenThatNight_(fsn.bizId, prev.cycle)) ? { neighborhood: fsn.neighborhood } : fsn;
        // infrastructure.19 (who was seen): the id rides the line as seen:<POPID>, last of the line's own tags, only
        // when that citizen is on the ledger this Cycle under exactly the name the sentence says (nameByPop). A row
        // named otherwise than its citizen (a title, a studio linked to one person), or an id off the ledger, gives the
        // sentence and no tag: a missing tag can be added later, a wrong one on the log cannot be taken back
        // (agy 12-13 #3). Not contactPopId: — that fills WithPopId, which says the two were together.
        var fsTags = eTags("evening:sawFamous", fsAt);
        if (fsPop && nameByPop[fsPop] === fsn.name) fsTags.push("seen:" + fsPop);
        pool.push(makeEntry("saw " + fsn.name + (fsAt.venue ? " at " + fsAt.venue : " out in the neighborhood") + " last night",
          fsTags, 1.6, false));
      }
    }
    var eTitles = (prev.tv || []).concat(prev.movies || []);
    for (var eti = 0; eti < eTitles.length; eti++) {
      if (!eTitles[eti]) continue;
      pool.push(makeEntry("stayed in and watched " + eTitles[eti] + " last night", ["source:prevEvening", "evening:watched", "act:rest"], 0.6, false));
    }
    if (prev.sportsBroadcast) {
      pool.push(makeEntry("had " + prev.sportsBroadcast + " on last night", ["source:prevEvening", "evening:watchedSports", "act:rest"], 0.6, false));
    }

    // Crowd hotspots — citizen recalls last night's busiest areas
    var hotspots = prev.crowdHotspots || [];
    if (hotspots.length > 0) {
      pool.push(makeEntry("heard " + hotspots[0] + " was packed last night",
        ["source:prevEvening", "evening:crowd"], 1.1, false));
      if (hotspots.length > 1) {
        pool.push(makeEntry("avoided " + hotspots[1] + " after hearing about last night's crowds",
          ["source:prevEvening", "evening:crowd", "dial:outabout:down"], 1.05, false));   // engine.349: staying away is not a sociable night
      }
    }
    // Citizen's own neighborhood was a hotspot
    if (neighborhood && prev.topCrowds && prev.topCrowds[neighborhood] >= 6) {
      pool.push(makeEntry("noticed the neighborhood was still buzzing from last night",
        ["source:prevEvening", "evening:crowd", "nh:" + neighborhood], 1.15, false));
    }

    // Nightlife volume
    var vol = prev.nightlifeVolume || 0;
    if (vol >= 7) {
      pool.push(makeEntry("still feeling the energy from last night's city buzz",
        ["source:prevEvening", "evening:nightlife"], 1.1, false));
      // engine.369 Cut 1: a Retired citizen has no coworkers to overhear (the work-texture gate's rule, S277).
      if (!noCoworkers) pool.push(makeEntry("overheard coworkers talking about last night's scene",
        ["source:prevEvening", "evening:nightlife"], 1.0, false));
    } else if (vol <= 2) {
      pool.push(makeEntry("noticed the city was quieter than usual last night",
        ["source:prevEvening", "evening:nightlife"], 1.0, false));
    }

    // Nightlife vibe — engine.387: only vibes buildNightLife.js sets (electric / pub-crawl never are)
    var vibe = prev.nightlifeVibe || "normal";
    if (vibe === "lively" || vibe === "celebratory") {
      pool.push(makeEntry("someone mentioned last night felt electric downtown",
        ["source:prevEvening", "evening:vibe"], 1.05, false));
    } else if (vibe === "cozy") {
      pool.push(makeEntry("heard folks kept things low-key last night",
        ["source:prevEvening", "evening:vibe"], 1.0, false));
    }

    // Evening safety
    var safety = prev.eveningSafety || "normal";
    if (safety === "tense" || safety === "uneasy") {
      pool.push(makeEntry("stayed cautious after hearing last night felt tense",
        ["source:prevEvening", "evening:safety"], 1.15, false));
      pool.push(makeEntry("noticed neighbors being more watchful today",
        ["source:prevEvening", "evening:safety"], 1.1, false));
    } else if (safety === "celebratory" || safety === "festive-crowded") {
      pool.push(makeEntry("still buzzing from last night's celebrations",
        ["source:prevEvening", "evening:safety", "dial:composure:up"], 1.1, false));   // engine.349: a celebration is not an uneasy night
    }

    // Evening traffic
    var traffic = prev.eveningTraffic || "light";
    if (traffic === "heavy" || traffic === "gridlock") {
      pool.push(makeEntry("adjusted today's plans after last night's gridlock",
        ["source:prevEvening", "evening:traffic"], 1.05, false));
    }

    // Food trend
    if (prev.foodTrend) {
      pool.push(makeEntry("heard about " + prev.foodTrend + " trending at local restaurants",
        ["source:prevEvening", "evening:food"], 1.0, false));
    }

    // Famous sightings
    var famous = prev.famousNames || [];
    if (famous.length > 0) {
      pool.push(makeEntry("overheard someone saw " + famous[0] + " last night",
        ["source:prevEvening", "evening:famous"], 1.1, false));
    }

    // Streaming trend (engine.387: '(none)' is sportsStreaming.js's word for no stream; it prints no line)
    if (prev.streamingTrend && prev.streamingTrend !== "(none)") {
      pool.push(makeEntry("caught a conversation about " + prev.streamingTrend + " everyone's watching",
        ["source:prevEvening", "evening:streaming"], 1.0, false));
    }

    // Evening sports (engine.394 agy F2: '(none)' is sportsStreaming.js's word for no sports night; it prints no line)
    if (prev.eveningSports && prev.eveningSports !== "(none)") {
      pool.push(makeEntry("heard folks still talking about last night's " + prev.eveningSports,
        ["source:prevEvening", "evening:sports"], 1.1, false));
    }

    // engine.32 T8 / engine.38 A4 — fan-out: last night's SPECIFIC city events
    // reach citizens. Attendance is now an OUT-AND-ABOUT RADIUS, not a strict
    // neighborhood match: same-neighborhood always attends; high-outabout
    // citizens "travel" to attend events in other neighborhoods (damped weight);
    // low-outabout citizens "hear about" the elsewhere events. The attend entry
    // carries a reserve-the-draw weight so an eligible attendee reliably surfaces
    // it from the weighted pool. evening:cityEventAttend -> ×sociability in the
    // dial loop; source:prevEvening -> outabout nudge, closing the feedback loop.
    var oa = (typeof outaboutMult === "number") ? outaboutMult : 1.0;
    var travels = oa >= 1.15; // upper-band out-and-about -> attends across town
    var cityEvs = prev.cityEvents || [];
    for (var cvi = 0; cvi < cityEvs.length; cvi++) {
      var cv = cityEvs[cvi];
      if (!cv || !cv.name) continue;
      if (neighborhood && cv.neighborhood === neighborhood) {
        // home-neighborhood event — reliably drawn (reserve-the-draw weight)
        pool.push(makeEntry("joined the crowd at " + cv.name + " last night",
          ["source:prevEvening", "evening:cityEventAttend", "nh:" + neighborhood], 2.6, false));
        pool.push(makeEntry("ran into neighbors at " + cv.name,
          ["source:prevEvening", "evening:cityEventAttend", "nh:" + neighborhood], 1.4, false));
      } else if (travels) {
        // out-and-about citizen travels to it — damped by how far out they get
        pool.push(makeEntry("headed over to " + cv.name + (cv.neighborhood ? " in " + cv.neighborhood : "") + " last night",
          ["source:prevEvening", "evening:cityEventAttend", "nh:" + (cv.neighborhood || "")], 1.6 * oa, false));
      } else {
        pool.push(makeEntry("heard about " + cv.name + (cv.neighborhood ? " over in " + cv.neighborhood : "") + " last night",
          ["source:prevEvening", "evening:cityEvent"], 1.0, false));
      }
    }

    return pool;
  }

  // =========================================================================
  // engine.33 T6: NEIGHBORHOOD STATE POOL (S.neighborhoodState, prev cycle's
  // Neighborhood_Map via Phase2-NeighborhoodState loader — one-cycle lag).
  // Thresholds sized from live ranges measured S256 cycle 96: crimeIndex 0-1,
  // retailVitality 6.6-15.1, sentiment 0.55-0.66 (pulse fold cap ±0.15 makes
  // both mood branches reachable through the loop). Trajectory / housing
  // branches live off the S315 trajectory block (neighborhoodTrajectoryEngine;
  // vocab: decay/steady/growth; momentum + pressure /10 scales).
  // =========================================================================
  function neighborhoodStatePool_(neighborhood) {
    var pool = [];
    var st = (S.neighborhoodState && neighborhood) ? S.neighborhoodState[neighborhood] : null;
    if (!st) return pool;

    // Experience lens (Mike-direct S296): a tracked citizen represents ~440
    // residents QUALITATIVELY — when their hood is under real pressure, their
    // day should usually be shaped by it. These weights scale WITH the
    // pressure intensity instead of sitting at ambient-noise level (the
    // pre-S296 flat ~1.1 made crisis lines statistically invisible against
    // dozens of ambient entries — West Oakland watered plants through a
    // displacement crisis, C115/C116). Counts stay at city scale; only the
    // lived texture concentrates. Cap 6.0 so ambient life never fully stops.
    function pw(base, intensity01) {
      var w = base * (1 + 4 * Math.max(0, Math.min(1, intensity01)));
      return Math.min(6, w);
    }

    // Neighborhood trajectory (S315: neighborhoodTrajectoryEngine replaces the
    // gentrification stuck-emitter; the dial is now attached to live mechanics
    // — city-relative texture signals, momentum, housing pressure — so the
    // S296 flat-weight-only rule lifts and these earn experience-weighting
    // like the crime carry.)
    var traj = (st.trajectory || '').toLowerCase();
    var tMom = (st.trajectoryMomentum === null || st.trajectoryMomentum === undefined || st.trajectoryMomentum === '') ? NaN : Number(st.trajectoryMomentum);   // engine.356 gap: missing momentum is no intensity, not 'falling hard'
    var mi = isNaN(tMom) ? 0 : Math.abs(tMom - 5) / 5; // distance from neutral → intensity 0..1
    // engine.214 8a Cut B: the citizen's reaction to the hood (hoodReactionSet_), same total mass.
    var reactions = hoodReactionSet_(traj, pw(1.1, mi) + pw(1.0, mi), neighborhood);
    for (var rxi = 0; rxi < reactions.length; rxi++) {
      pool.push(makeEntry(reactions[rxi].text, reactions[rxi].tags, reactions[rxi].weight, false));
    }

    // engine.403 (ruled 2026-12-12): the hood's housing number is how wanted the hood is, and it does not count
    // against the people who live there. The two rent lines that fired here at dialHoodPressureBar ("compared rent
    // notes…", "ran the numbers on staying put…", composure down) are out. A citizen's own rent against their own
    // income is scored in migrationTrackingEngine.

    // Live crime carry (engine.45 T3b, prev-cycle Crime_Metrics spikes for
    // THIS hood) — sharper than the stale crimeIndex snapshot below; a spike
    // on the block reshapes the day at spike-proportional weight.
    var carry = (S.crimeByNeighborhood && S.crimeByNeighborhood[neighborhood]) || 0;
    if (carry >= 1) {
      var ci = Math.min(1, carry / 3);
      pool.push(makeEntry("took a different route home after the recent break-ins around " + neighborhood,
        ["source:nbhdState", "state:watchful"], pw(1.1, ci), false));
      pool.push(makeEntry("counted the register twice before closing up, just in case",
        ["source:nbhdState", "state:watchful", "act:shift"], pw(1.0, ci), false));
      pool.push(makeEntry("swapped stories with a neighbor about what got taken up the block",
        ["source:nbhdState", "state:watchful"], pw(1.0, ci), false));
    }

    // Retail vitality — the hood's street life against the city's own middle
    // (2026-09-19). The literals (>= 13 busy, <= 8 papered-over) were sized off a
    // C96 range the column left long ago: at C107 (3.5–10.9, median 7.3) no hood
    // reached 13 and 14 of 22 sat under 8 — most of a prosperous city walked past
    // boarded storefronts every cycle. A quiet street is not a dying one: the
    // trajectory reaches citizens as their reaction to the hood (branch above,
    // engine.214 Cut B); low retail here is a hood with little open, said as that.
    var retailMed = hoodStateMedian_(ctx, S, 'retailVitality');
    var rv = Number(st.retailVitality) || 0;
    if (retailMed && rv >= retailMed * 1.25) {
      pool.push(makeEntry("checked out a new shop that just opened nearby",
        ["source:nbhdState", "state:retail", "act:errand"], 1.1, false));
      pool.push(makeEntry("browsed a busy weekend market in " + neighborhood,
        ["source:nbhdState", "state:retail", "act:errand"], 1.05, false));
    } else if (retailMed && rv > 0 && rv <= retailMed * 0.75) {
      pool.push(makeEntry("made the trip out of " + neighborhood + " for errands — not much open on the block",
        ["source:nbhdState", "state:retail-low", "act:errand"], 1.05, false));
    }

    // Local crime index high — watchfulness at hood grain (not citywide).
    // 2026-09-19: against the city's own median (hoodCrimeBar_, the relative bar
    // the hood dial line uses — engine.212), not the literal 1 the index barely
    // touches (C107 max 1.00, median 0.65).
    if ((Number(st.crimeIndex) || 0) >= hoodCrimeBar_(ctx, S)) {
      pool.push(makeEntry("double-checked the locks after talk of break-ins nearby",
        ["source:nbhdState", "state:watchful"], 1.1, false));
      pool.push(makeEntry("noticed neighbors swapping safety tips on the block",
        ["source:nbhdState", "state:watchful"], 1.05, false));
    }

    // Neighborhood mood, strongly ± — 0.15 off the city's median hood mood
    // (2026-09-19). The literals 0.7 / 0.2 sat outside the whole live range
    // (C107 0.24–0.66): neither mood line reached anyone.
    var sentMed = hoodStateMedian_(ctx, S, 'sentiment');
    var hs = Number(st.sentiment);
    if (sentMed !== null && st.sentiment !== null && isFinite(hs) && hs >= sentMed + 0.15) {
      pool.push(makeEntry("felt " + neighborhood + " riding a genuine good stretch",
        ["source:nbhdState", "state:mood-up"], 1.1, false));
    } else if (sentMed !== null && st.sentiment !== null && isFinite(hs) && hs <= sentMed - 0.15) {
      pool.push(makeEntry("picked up on a heaviness around " + neighborhood + " lately",
        ["source:nbhdState", "state:mood-down"], 1.1, false));
    }

    return pool;
  }

  // =========================================================================
  // engine.33 T9: FAITH FAN-OUT (S.faithEvents.events — SAME cycle:
  // Phase4-FaithEvents runs before Phase5-CitizenEvents at both entry
  // points). A faith org's event reaches the citizens of ITS hood as
  // attendance texture; org-side record stays with faithEventsEngine.
  // Capped at 2 pool entries so faith never dominates a citizen's draw.
  // =========================================================================
  // engine.350 Task 15: each line carries its sign (Faith is graded-only); every one is signed, so the
  // faith-exposure count below the admission is unchanged.
  function faithPool_(neighborhood) {
    var pool = [];
    var evs = (S.faithEvents && S.faithEvents.events) || [];
    if (!evs.length || !neighborhood) return pool;
    for (var fi = 0; fi < evs.length && pool.length < 2; fi++) {
      var fev = evs[fi];
      if (!fev || fev.neighborhood !== neighborhood) continue;
      var orgName = fev.organization || "a local congregation";
      var orgBiz = (fev.organization && S.bizIdByName) ? S.bizIdByName[fev.organization] : "";
      if (fev.eventType === 'holy_day') {
        pool.push(makeEntry("joined the " + (fev.holyDay || "holy day") + " observance at " + orgName,
          ["source:faith", "faith:holy-day", "dial:warmth:up", "act:service"], 1.15, false));
      } else if (fev.eventType === 'community_program') {
        pool.push(makeEntry("stopped by a community program run out of " + orgName,
          ["source:faith", "faith:program", "dial:warmth:up", "act:service"], 1.1, false));
      } else if (fev.eventType === 'crisis_response') {
        pool.push(makeEntry("pitched in with " + orgName + "'s response effort",
          ["source:faith", "faith:crisis-response", "dial:warmth:up", "act:service"], 1.15, false));
      } else if (fev.eventType === 'outreach') {
        pool.push(makeEntry("was welcomed by an outreach table from " + orgName,
          ["source:faith", "faith:outreach", "dial:warmth:up", "act:service"], 1.0, false));
      } else {
        pool.push(makeEntry("caught a notable service at " + orgName,
          ["source:faith", "faith:service", "dial:composure:up", "act:service"], 1.0, false));
      }
      if (orgBiz) pool[pool.length - 1].tags.push("place:" + orgBiz); // engine.356: the line names the congregation; the ledger holds it
    }
    return pool;
  }

  // =========================================================================
  // BASE POOLS
  // =========================================================================
  // S280 depth-step (build item 3): baseDaily rebuilt as HUMAN-DOMAIN moment
  // pools (GPT intake add — "moments over events"). Most of life isn't
  // promotions and weddings; it's noticing, remembering, choosing, wondering.
  // Every citizen draws these regardless of mode/tier. Rules applied:
  // - atmospheric invariant: does/feels/observes — never a structural change
  // - canon guard: NO lines asserting family structure (children/spouse) —
  //   the ledger doesn't guarantee them; relatives/calls/photos phrasing only
  // - sensory-anchor style rule: a smell, a sound, a texture where natural
  // - dial routing via EXISTING ambient-scale keys only (engine.33 precedent,
  //   no new vocab): familyLife->Daily{c2,f1}, homeLife->Background{c2},
  //   reflection+identity->Personal{o2}, curiosity->Lifestyle{o3},
  //   communityLife->Neighborhood{s3} — composure-light, so a homebody and a
  //   wanderer stop drawing identical dial pushes from a quiet week.
  // - weight 0.9 so engine-tied pools (chaos/prevEvening/nbhdState) keep a
  //   slight edge in the draw; these are the floor of a life, not the news.
  // engine.299 (builder 2026-10-18): each line carries the dial it moves and which way — what the line says.
  // engine.350 (builder 2026-11-16: "down as often as up"): the pools said the up side of sociability, warmth
  // and openness and nothing else (8 / 0, 10 / 0, 13 / 0 lines; stage-54 bench, ten Cycles from code alone:
  // sociability 1,505 pushes up to 4 down, warmth 1,097 to 2, openness 1,293 to 14). The down side is written
  // here, same voice and size: the knock not answered, the kindness not returned, the new thing put back in
  // its box. The canon guard above holds for these too (a relative, a neighbor, a stranger — never a spouse or
  // a child). A source keeps the draw mass it had (DOMAIN_MOMENT_MASS_LINES_): more lines split the same share.
  var DOMAIN_MOMENT_MASS_LINES_ = 8;   // a source draws as eight lines at 0.9, however many it holds
  var DOMAIN_MOMENTS = {
    "source:familyLife": [
      ["checked in with a relative", "dial:family:up"],
      ["found a forgotten photograph tucked in a book and sat with it a while", "dial:warmth:up"],
      ["cooked an old family recipe from memory, mostly getting it right", "dial:family:up"],
      ["played a relative's voicemail twice before saving it again", "dial:family:up"],
      ["spent the evening sorting a box of things that used to be someone's", "dial:family:up"],
      ["wrote half a letter to family, then decided to call instead", "dial:family:up"],
      ["retold an old family story and caught a detail they'd never noticed", "dial:warmth:up"],
      ["smelled something on the stove next door that belonged to childhood", "dial:warmth:up"],
      ["let a relative's long story run out without asking one question back", "dial:warmth:down"],
      ["read a relative's good news and felt the small mean pinch before the gladness", "dial:warmth:down"],
      ["found last year's birthday card still unsent in a drawer and left it there", "dial:warmth:down"]
    ],
    "source:homeLife": [
      ["had a quiet moment at home", "dial:composure:up"],
      ["finally fixed the thing that had been broken for months", "dial:drive:up"],
      ["reorganized a closet and found something thought lost", "dial:composure:up"],
      ["couldn't sleep for the wind rattling the window frame", "dial:composure:down"],
      ["brought home a new plant and picked its spot carefully", "dial:warmth:up"],
      ["lent a neighbor a tool and got a story back with it", "dial:sociability:up"],
      ["rearranged the front room and kept walking in to look at it", "dial:openness:up"],
      ["unpacked a box that had stayed sealed since the last move", "dial:composure:up"],
      ["heard a knock, stood still in the hallway, and waited for the footsteps to go", "dial:sociability:down"],
      ["watered every plant in the place but the one that had been a gift", "dial:warmth:down"],
      ["put the new lamp back in its box and set the old one where it had always been", "dial:openness:down"],
      ["moved the half-built shelf from the table to the closet, still half-built", "dial:drive:down"]
    ],
    "source:reflection": [
      ["thought about an old friend on the walk home", "dial:warmth:up"],
      ["wondered if a decision from years back had been the right one", "dial:composure:down"],
      ["re-read an old journal page and didn't recognize the handwriting mood", "dial:openness:up"],
      ["couldn't shake a strange dream through the morning coffee", "dial:composure:down"],
      ["remembered a teacher who'd said one thing that stuck", "dial:openness:up"],
      ["felt unexpectedly nostalgic at the smell of rain on warm pavement", "dial:warmth:up"],
      ["realized the week had passed without a single thing worth retelling", "dial:drive:down"],
      ["caught themselves narrating the day as if telling it to someone gone", "dial:composure:down"],
      ["went back over an old slight on the walk home and found it had kept every edge", "dial:warmth:down"],
      ["remembered a kindness never returned and decided it was too late to matter", "dial:warmth:down"],
      ["caught themselves arguing with a new idea before they had heard the end of it", "dial:openness:down"],
      ["realized they had told the same three stories all year and wanted no fourth", "dial:openness:down"]
    ],
    "source:curiosity": [
      ["read about something unfamiliar and kept pulling the thread", "dial:openness:up"],
      ["tried a new recipe that mostly worked", "dial:openness:up"],
      ["walked a different street home just to see it", "dial:openness:up"],
      ["spent too long in a bookstore aisle they'd never stopped at", "dial:openness:up"],
      ["learned a useless, wonderful fact and told two people", "dial:openness:up"],
      ["started a small project with no deadline and no reason", "dial:openness:up"],
      ["listened to a style of music they'd always skipped, twice", "dial:openness:up"],
      ["looked up how something works and came away more amazed, not less", "dial:openness:up"],
      ["ordered the usual without looking at the board and felt nothing about it", "dial:openness:down"],
      ["started reading about something unfamiliar and quit at the second paragraph", "dial:openness:down"],
      ["took the same street home again and never once looked up", "dial:openness:down"],
      ["skipped past the song they didn't know to get to the one they did", "dial:openness:down"],
      ["walked by the new place on the corner and decided from the sidewalk it wasn't for them", "dial:openness:down"],
      ["left the borrowed book on the shelf another week, spine uncracked", "dial:openness:down"],
      ["heard how something works explained wrong and couldn't be bothered to look it up", "dial:openness:down"]
    ],
    "source:communityLife": [
      ["helped someone carry groceries up the block", "dial:warmth:up"],
      ["talked with a stranger long enough to learn a name", "dial:sociability:up"],
      ["recognized a face from years ago across the street", "dial:sociability:up"],
      ["attended a small local gathering and stayed later than planned", "dial:sociability:up"],
      ["noticed a familiar face missing from the morning routine", "dial:composure:down"],
      ["traded produce over a fence and came out ahead", "dial:sociability:up"],
      ["held the door and got a whole conversation for it", "dial:sociability:up"],
      ["waved at the regulars on the usual route, all present and accounted for", "dial:sociability:up"],
      ["saw a familiar face across the street and studied a shop window until it passed", "dial:sociability:down"],
      ["let the phone ring out, watched it stop, and felt the room go quiet", "dial:sociability:down"],
      ["left a small local gathering after ten minutes by the side door", "dial:sociability:down"],
      ["nodded at a neighbor's hello and kept walking so it couldn't become a conversation", "dial:sociability:down"],
      ["took the long way around the block to miss the people on the corner", "dial:sociability:down"],
      ["watched someone wrestle a heavy bag up the block and stayed where they were", "dial:warmth:down"]
    ],
    "source:identity": [
      ["realized they're becoming more like an older relative — and didn't mind", "dial:composure:up"],
      ["didn't recognize themselves in an old photograph at first glance", "dial:composure:down"],
      ["felt quietly proud of how they handled something small", "dial:composure:up"],
      ["wondered when exactly they became the adult in the room", "dial:composure:up"],
      ["noticed younger people asking them for advice now", "dial:drive:up"],
      ["caught their reflection in a shop window and stood a little straighter", "dial:composure:up"],
      ["said no to something and felt the shape of who they are in it", "dial:integrity:up"],
      ["kept a small promise to themselves nobody else knew about", "dial:integrity:up"],
      ["noticed they had stopped saying what they meant to do next", "dial:drive:down"]
    ],
    // S280 build item 4 (Kimi intake add, anonymous form): being half-witness
    // to a stranger's life, turned inward. No cross-citizen wiring — the
    // stranger stays anonymous; the reflection is the citizen's own.
    "source:listening": [
      ["watched someone repair a fence for an hour and wondered when they last finished anything", "dial:drive:down"],
      ["overheard a goodbye at the corner that sounded permanent, and carried it a block", "dial:composure:down"],
      ["saw a stranger laugh at their phone and invented the joke all the way home", "dial:openness:up"],
      ["watched an old man feed pigeons like a ritual and wondered what theirs was", "dial:openness:up"],
      ["heard a kid explain something to a parent with total authority and grinned", "dial:warmth:up"],
      ["saw someone running for the bus make it, and felt weirdly invested", "dial:warmth:up"],
      ["watched a couple argue quietly over groceries and rooted for them anyway", "dial:warmth:up"],
      ["caught a stranger humming their song and felt briefly, wrongly, known", "dial:sociability:up"],
      ["saw a stranger drop a glove and let them get half a block before deciding it wasn't theirs to chase", "dial:warmth:down"],
      ["overheard a neighbor's good news through the wall and turned the radio up", "dial:warmth:down"],
      ["watched a kid try the same trick twenty times and was annoyed, briefly, by the hope in it", "dial:warmth:down"],
      ["heard laughter from the next table and felt it as something that happens to other people", "dial:sociability:down"],
      ["listened to someone explain a new way of doing a thing and decided the old way was fine before they finished", "dial:openness:down"]
    ],
    // S280 build item 6 (Gemini intake add, content only): the gravity of
    // routine — autopilot noticed from inside. The dial-locking mechanic was
    // skipped; these are just the texture of a groove.
    "source:groove": [
      ["drove the whole way home without remembering a single turn", "dial:composure:down"],
      ["realized the same seven meals had rotated for a month, and shrugged", "dial:composure:up"],
      ["answered 'how's it going' the exact same way for the fifth time this week", "dial:composure:down"],
      ["noticed the calendar squares all look alike lately, and couldn't decide if that's peace", "dial:composure:down"],
      ["caught the coffee order coming out of their mouth before deciding to order it", "dial:composure:up"]
    ]
  };
  var baseDaily = [];
  for (var dmKey in DOMAIN_MOMENTS) {
    if (!DOMAIN_MOMENTS.hasOwnProperty(dmKey)) continue;
    var dmLines = DOMAIN_MOMENTS[dmKey];
    for (var dmi = 0; dmi < dmLines.length; dmi++) {
      var dmItem = dmLines[dmi];                                   // engine.299: ["text", "dial:<dial>:<up|down>"]
      var dmText = Array.isArray(dmItem) ? dmItem[0] : dmItem;
      var dmTags = (Array.isArray(dmItem) && dmItem[1]) ? [dmKey, dmItem[1]] : [dmKey];
      baseDaily.push(makeEntry(dmText, dmTags, 0.9 * Math.min(dmLines.length, DOMAIN_MOMENT_MASS_LINES_) / dmLines.length, false));
    }
  }

  var seasonal = [];
  if (season === "Winter") seasonal.push(makeEntry("coped with the colder winter evening", ["dial:outabout:down", "source:season", "season:Winter"], 1, false));
  if (season === "Spring") seasonal.push(makeEntry("felt energy from seasonal change", ["dial:outabout:up", "source:season", "season:Spring"], 1, false));
  if (season === "Summer") seasonal.push(makeEntry("enjoyed warmth during the evening", ["dial:outabout:up", "source:season", "season:Summer"], 1, false));
  if (season === "Fall") seasonal.push(makeEntry("prepared for shorter fall days", ["dial:outabout:down", "source:season", "season:Fall"], 1, false));

  var weatherPool = [];
  if (weather.type === "rain") weatherPool.push(makeEntry("adjusted plans due to rain", ["source:weatherPool", "weather:rain"], 1, false));
  if (weather.type === "fog") weatherPool.push(makeEntry("moved cautiously due to fog", ["source:weatherPool", "weather:fog"], 1, false));
  if (weather.type === "hot") weatherPool.push(makeEntry("sought relief from heat", ["source:weatherPool", "weather:hot"], 1, false));
  if (weather.type === "cold") weatherPool.push(makeEntry("bundled up against the cold", ["source:weatherPool", "weather:cold"], 1, false));
  if (weather.type === "wind") weatherPool.push(makeEntry("noted windy evening conditions", ["source:weatherPool", "weather:wind"], 1, false));

  // S280 depth-step (Mike-direct refinement): a citizen event is the REACTION
  // to a city event, not a bulletin that it happened. The city layer already
  // logs the event; what belongs in a life is what it felt like from inside
  // one. Domain/subtype keywords route to lived texture. Rules: housing-neutral
  // phrasing (HousingType lives in Household_Ledger, unread here — design seam);
  // grain "heard" = citywide talk, "lived" = same-hood experience (drawn in the
  // per-citizen loop below). Tags unchanged (source:chaos → Daily fold).
  function chaosReaction_(ev, grain) {
    var hay = (String(ev.domain || "") + " " + String(ev.subtype || "") + " " +
               String(ev.description || "")).toLowerCase();
    if (/power|electric|outage|blackout|flicker|transformer/.test(hay)) {
      return (grain === "lived")
        ? ["sat out the flickering lights swapping stories by phone-light",
           "reset every blinking clock in the place, again"]
        : ["heard half the block had been comparing notes on the stuttering lights"];
    }
    if (/\b(transit|bus|bart|congestion|road|traffic|parking|airport|pothole)\b/.test(hay)) {
      return (grain === "lived")
        ? ["gave up on the ride and walked the last stretch home",
           "left early to beat the snarl and hit it anyway"]
        : ["heard the commute horror stories secondhand and felt lucky, this once"];
    }
    if (/flood|storm|rain|water|atmospheric/.test(hay)) {
      return (grain === "lived")
        ? ["moved everything up off the floor, just in case",
           "listened to the gutters work all night and checked them at dawn"]
        : ["heard the low spots flooded again and made a mental map"];
    }
    if (/health|clinic|illness|respiratory|flu|heat|dehydration|cooling|foodborne|allergy/.test(hay)) {
      return (grain === "lived")
        ? ["noticed the pharmacy line stretching out the door and kept their distance",
           "checked on an older neighbor with a knock and a wave"]
        : ["washed hands a beat longer after the health talk going around"];
    }
    if (/safety|patrol|incident|disturbance|crime/.test(hay)) {
      return (grain === "lived")
        ? ["double-checked the locks without quite deciding why",
           "took the longer, better-lit way home"]
        : ["heard the safety talk and walked a little faster after dark"];
    }
    if (/environment|air quality|smoke|grit|debris|wind/.test(hay)) {
      return (grain === "lived")
        ? ["smelled smoke on the wind and checked the sky twice",
           "wiped a film of grit off the sill and shut the window early"]
        : ["noticed more masks out after the air-quality talk"];
    }
    // engine.413 (his yes 2026-12-17): the storefront / shift-cut lines answer only an event that names a closure,
    // a layoff or a service cut; the moving-truck lines only one that names people moving. A domain word alone
    // (economic, civic, hiring, budget) no longer tells a citizen the block is closing or turning over.
    if (/closure|layoff|service cut/.test(hay)) {
      return (grain === "lived")
        ? ["walked past the papered-over window where the lunch spot used to be",
           "overheard shift-cut talk in the checkout line and did quiet math"]
        : ["felt the money talk creep into every third conversation"];
    }
    if (/inflow|outflow|migration/.test(hay)) {
      return (grain === "lived")
        ? ["counted more moving trucks on the block than usual",
           "saw a new name go up on a mailbox and an old one come down"]
        : ["heard the block was turning over faster than it used to"];
    }
    // Fallback: worldEventsEngine texture descriptions are already citizen-scale
    // ("transformer hiccup", "3-block flicker") — light reaction wrapper.
    // engine.244: a crisis spike's description is a RECORD line ("Medium-severity
    // public-works spike in Temescal"), never citizen-scale texture. It was blank
    // until engine.244, so a spike with no keyword branch produced no line here —
    // keep it that way rather than put engine language in a citizen's life.
    var desc = (ev.subdomain === 'crisis-spike') ? "" : String(ev.description || "").trim();
    if (desc) {
      return (grain === "lived")
        ? ["swapped stories with a neighbor about the " + desc.toLowerCase()]
        : ["caught the talk going around about the " + desc.toLowerCase()];
    }
    return [];
  }

  var chaosPool = [];
  for (var che = 0; che < chaos.length && che < 4; che++) {
    var chEv = chaos[che];
    if (!chEv) continue;
    var chLines = chaosReaction_(chEv, "heard");
    var chTag = ["source:chaos", "chaos:" + (chEv.domain || "event")];
    var chW = (chEv.severity === "high") ? 1.3 : (chEv.severity === "medium") ? 1.15 : 1.0;
    for (var chl = 0; chl < chLines.length; chl++) {
      chaosPool.push(makeEntry(chLines[chl], chTag, chW, false));
    }
  }
  if (chaos.length > 0 && !chaosPool.length) {
    chaosPool.push(makeEntry("felt a subtle shift in the city's tone", ["source:chaos"], 1, false));
  }

  // S280 depth-step: sentiment/econ moved from felt-abstractions to observable
  // street detail (sensory-anchor style rule) — something a citizen can retell
  // and a desk agent can hang a story on. Tags unchanged.
  var sentimentPool = [];
  if (dynamics.sentiment >= 0.3) {
    sentimentPool.push(makeEntry("felt uplifted by the city mood", ["source:sentiment", "sentiment:positive"], 1, false));
    sentimentPool.push(makeEntry("noticed strangers actually holding doors and making eye contact today", ["source:sentiment", "sentiment:positive"], 1, false));
    sentimentPool.push(makeEntry("caught a busker's tune on the corner and hummed it the rest of the walk", ["source:sentiment", "sentiment:positive", "act:walk"], 0.95, false));
  }
  if (dynamics.sentiment <= -0.3) {
    sentimentPool.push(makeEntry("felt unsettled by a low hum of tension", ["source:sentiment", "sentiment:negative"], 1, false));
    sentimentPool.push(makeEntry("noticed sidewalk conversations dropping to murmurs as people passed", ["source:sentiment", "sentiment:negative"], 1, false));
    sentimentPool.push(makeEntry("watched a shopkeeper pull the security gate down an hour early", ["source:sentiment", "sentiment:negative"], 0.95, false));
  }

  // engine.47 Hop 4 (S297): the town watched the game. ATTACHED signal — a
  // real Oakland_Sports_Feed row from a played game (S.sportsFeedEntries,
  // Phase 2), so it earns experience-weighting per the S296 rule (only
  // ATTACHED signals do; ambient "city mood" above stays flat and anonymous).
  // These lines NAME the game night. No game this cycle → empty pool, silence.
  var gameNightPool = [];
  var gnFeed = (typeof publicSportsFeedEntries_ === 'function' ? publicSportsFeedEntries_(S.sportsFeedEntries || []) : (S.sportsFeedEntries || []));   // engine.394: a question row never names game night
  // engine.204/205 §2.2: the gate is games PLAYED (S.sportsWeek[f].g > 0), not a row whose
  // EventType says game; the row that names a club's night is that club's first game row.
  // engine.387 (builder 2026-12-09: "Game line names it"): every club that played has its night, each from its
  // own first game row, its own bucket and its own streak; until engine.387 only the first such row spoke for both.
  var gnPlayed = {}, gnAny = false, gnWeeks = S.sportsWeek || {};
  for (var gwf in gnWeeks) {
    if (gnWeeks.hasOwnProperty(gwf) && gnWeeks[gwf] && gnWeeks[gwf].g > 0) { gnPlayed[gwf] = true; gnAny = true; }
  }
  var gnGames = [];   // { club, row }, feed order
  var gnClubSeen = {};
  for (var gnf = 0; gnAny && gnf < gnFeed.length; gnf++) {
    if (String(gnFeed[gnf].eventType || '').toLowerCase().indexOf('game') < 0) continue;
    var gnTeam = (typeof normalizeOaklandFeedTeam_ === 'function') ? normalizeOaklandFeedTeam_(gnFeed[gnf].teamsUsed) : null;
    // engine.331 (codex re-review F1): a blank, retired or unknown team is no club's night — it fell
    // through here and set the city's bucket ahead of the club that played
    if (!gnTeam || !gnPlayed[gnTeam] || gnClubSeen[gnTeam]) continue;
    gnClubSeen[gnTeam] = true;
    gnGames.push({ club: gnTeam, row: gnFeed[gnf] });
  }
  // engine.194: weight scales with the repriced net games share. A full
  // per-franchise share (0.10) saturates intensity. Cap 4 — game
  // night concentrates the town's texture, never erases the rest of life.
  // engine.203d: a quiet franchise's aftermath rides the boost for city mood; tonight's
  // game night weighs only the games played.
  var gnI = Math.min(1, Math.abs(Number(S.sportsSentimentBoost || 0) -
    Number((S.sportsAftermath && S.sportsAftermath.total) || 0)) / 0.10);
  var gnW = Math.min(4, 1.1 * (1 + 3 * gnI));
  // engine.331: the night's sign, in the vocabulary the fan week lines use (Sports-Win fandom +, Sports-Loss
  // fandom −). Without it engine.299's admission gate (gradedTagFor_) found no sign and dropped every one of
  // these lines unwritten: live LifeHistory_Log has 37–74 a Cycle at C105–C110 and none at C112–C114, though
  // the Oaks played all three weeks. engine.387: a neutral night moves nothing, so its lines were drawn and never
  // written; a neutral club now pushes none.
  var gnSigned = [];
  for (var gng = 0; gng < gnGames.length; gng++) {
    // engine.331: the week's hot/cold (the streak headline's decision) — the row's own team
    var gnHotCold = gnWeeks[gnGames[gng].club] ? (gnWeeks[gnGames[gng].club].hotCold || '') : '';
    var gnB = (typeof gameNightBucket_ === 'function') ? gameNightBucket_(gnGames[gng].row, gnHotCold) : 'neutral';
    var gnSign = (gnB === 'win' || gnB === 'winStreak') ? "dial:fandom:up" :
      ((gnB === 'loss' || gnB === 'coldStreak') ? "dial:fandom:down" : '');
    if (gnSign) gnSigned.push({ club: gnGames[gng].club, row: gnGames[gng].row, bucket: gnB, sign: gnSign });
  }
  // engine.387: two clubs share one night's mass (gnW / n, n = the clubs with a signed night), so a week both
  // played weighs what one club's night always did. Each line names its club (club:<club>) for the ripple below.
  for (var gns = 0; gns < gnSigned.length; gns++) {
    var gnBucket = gnSigned[gns].bucket;
    var gnTags = ["source:sports", "gameNight", "streak:" + (gnSigned[gns].row.streak || '-'), gnSigned[gns].sign, "club:" + gnSigned[gns].club];
    // both clubs draw these: sport-neutral words (engine.331, codex diff review F2)
    var gnTexts = {
      win: [
        "watched the finish from a packed bar and walked home in a crowd that didn't want to disperse",
        "heard the block erupt through an open window when the final play landed",
        "caught the recap at the counter this morning and stayed for the second retelling"
      ],
      winStreak: [
        "heard strangers at the bus stop talking streak numbers like family business",
        "wore the cap on the morning walk and got three nods before the first coffee",   // engine.390 (builder 2026-12-10): was "to work" — reached the out of work and the retired
        "watched the kids on the corner re-enact the play twice, arguing the call both times"
      ],
      loss: [
        "watched the bar go quiet before the finish and settle the tab early",
        "turned the game off before the end and told nobody",
        "avoided the score all morning and got told anyway, twice"
      ],
      // engine.331 (builder 2026-11-06): a cold week has its own night
      coldStreak: [
        "heard the bus stop arguing over who to blame for the skid",
        "left the cap at home for the first time in weeks",
        "watched another loss with the patience wearing thin"
      ]
    }[gnBucket] || [];
    for (var gnt = 0; gnt < gnTexts.length; gnt++) {
      gameNightPool.push(makeEntry(gnTexts[gnt], gnTags, gnW / gnSigned.length, false));
    }
  }

  var econPool = [];
  if (econMood <= 35) {
    econPool.push(makeEntry("noticed money stress showing up in small ways", ["source:economy", "econ:low"], 1, false));
    econPool.push(makeEntry("overheard someone at the counter counting out exact change, twice", ["source:economy", "econ:low"], 1, false));
    econPool.push(makeEntry("clocked the tip jar sitting emptier than it used to", ["source:economy", "econ:low"], 0.95, false));
  }
  if (econMood >= 65) {
    econPool.push(makeEntry("sensed optimism about local opportunities", ["source:economy", "econ:high"], 1, false));
    econPool.push(makeEntry("spotted a fresh hiring sign taped up in a storefront window", ["source:economy", "econ:high"], 1, false));
    econPool.push(makeEntry("heard two neighbors comparing new gigs over a fence", ["source:economy", "econ:high"], 0.95, false));
  }

  // S280 build item 5a: initiative outcomes reach kitchen tables. Phase order
  // verified at both entry points: Phase5-Initiatives runs BEFORE
  // Phase5-CitizenEvents, so S.initiativeEvents {id, name, type, outcome,
  // voteCount, cycle} is same-cycle fresh. Reaction grain (Mike S280): the
  // citizen reacts to the news, never restates the bulletin. Cap 3 so a busy
  // council week doesn't drown the pool. Route: Civic Perception {sociability:2}.
  var civicNewsPool = [];
  var initEvs = S.initiativeEvents || [];
  for (var ive = 0; ive < initEvs.length && civicNewsPool.length < 6; ive++) {
    var iEv = initEvs[ive];
    var iName = (iEv && iEv.name) ? String(iEv.name).trim() : "";
    if (!iName) continue;
    var iOut = String(iEv.outcome || "").toLowerCase();
    var iTags = ["source:civicNews", "civic:" + (iOut || "update")];
    // engine.79 item 7: Baylight-domain marker — survives the basePool re-wrap
    // via tags; the exclusive-pool check drops marked entries when the
    // civic.baylight-construction ledger pool carries the citizen's texture.
    if (iName.toLowerCase().indexOf("baylight") >= 0) iTags.push("ecl:domain:baylight");
    if (iOut === "passed" || iOut === "approved") {
      civicNewsPool.push(makeEntry("caught the news that " + iName + " passed and talked it over at the counter", iTags, 1.1, false));
      civicNewsPool.push(makeEntry("overheard neighbors already planning around " + iName, iTags, 1.0, false));
    } else if (iOut === "failed" || iOut === "denied" || iOut === "vetoed" || iOut === "rejected") {
      civicNewsPool.push(makeEntry("heard " + iName + " went down at council and had opinions about it", iTags, 1.1, false));
      civicNewsPool.push(makeEntry("listened to two takes on why " + iName + " failed and agreed with neither", iTags, 1.0, false));
    } else if (iOut) {
      civicNewsPool.push(makeEntry("caught a stray update on " + iName + " and filed it away", iTags, 0.95, false));
    }
  }

  var templatePool = [
    makeEntry("crossed paths with $CONTACT at $VENUE and left with a new question", ["source:neighborhood", "source:template"], 1.2, true),
    makeEntry("overheard something at $VENUE that didn't feel accidental", ["source:neighborhood", "source:template"], 1.15, true),
    makeEntry("stopped by $INSTITUTION and realized the situation is shifting", ["source:neighborhood", "source:template"], 1.1, true),
    makeEntry("made a small choice at $VENUE that might echo later", ["source:template"], 1.05, true),
    makeEntry("noticed a familiar face in an unfamiliar mood at $VENUE", ["source:template"], 1.05, true)
  ];

  // engine.350 Task 15: each bond and arc line carries the sign of what it says (null = plain: drawn, counted,
  // not written — GRADED_ONLY_KIND_).
  var allianceTexts = [
    ["coordinated briefly with an ally on shared interests", "dial:sociability:up"],
    ["received a supportive message from a trusted connection", "dial:warmth:up"],
    ["felt reassured by a recent alliance", "dial:composure:up"],
    ["collaborated quietly with a close associate", "dial:sociability:up"],
    ["exchanged insights with a professional ally", "dial:openness:up"]
  ];
  function signedBondTags_(base, sign) { return sign ? base.concat([sign]) : base.slice(); }
  var alliancePool = [];
  for (var ali = 0; ali < allianceTexts.length; ali++) {
    alliancePool.push(makeEntry(allianceTexts[ali][0], signedBondTags_(["relationship:alliance"], allianceTexts[ali][1]), 1, false));
  }

  var rivalryTexts = [
    ["felt a flicker of tension thinking about a competitor", "dial:composure:down"],
    ["noticed subtle friction in professional circles", "dial:composure:down"],
    ["sensed unspoken rivalry in a routine interaction", "dial:composure:down"],
    ["felt the weight of ongoing competition", "dial:composure:down"],
    ["overheard something that stirred old tensions", "dial:composure:down"]
  ];
  var rivalryPool = [];
  for (var rvi = 0; rvi < rivalryTexts.length; rvi++) {
    rivalryPool.push(makeEntry(rivalryTexts[rvi][0], signedBondTags_(["relationship:rivalry"], rivalryTexts[rvi][1]), 1, false));
  }

  var arcTexts = [
    ["felt the mounting pressure of unfolding events", "dial:composure:down"],
    ["sensed their role in a larger story taking shape", "dial:drive:up"],
    ["noticed how recent events seemed interconnected", null],
    ["felt pulled deeper into an evolving situation", null]
  ];
  var arcPool = [];
  for (var ari = 0; ari < arcTexts.length; ari++) {
    arcPool.push(makeEntry(arcTexts[ari][0], signedBondTags_(["arc:generic"], arcTexts[ari][1]), 1, false));
  }

  var mentorshipTexts = [
    ["reflected on guidance received from a mentor", "dial:drive:up"],
    ["considered advice to share with someone newer", "dial:warmth:up"],
    ["felt the responsibility of being looked up to", "dial:drive:up"],
    ["appreciated a learning moment from an experienced contact", "dial:openness:up"]
  ];
  var mentorshipPool = [];
  for (var mti = 0; mti < mentorshipTexts.length; mti++) {
    mentorshipPool.push(makeEntry(mentorshipTexts[mti][0], signedBondTags_(["relationship:mentorship"], mentorshipTexts[mti][1]), 1, false));
  }

  function occupationPoolFor_(occupation, workFits) {
    var flavor = pickOccFlavor_(occupation, workFits);
    if (!flavor) return [];
    // engine.350: the flavour's sign rides the entry; an unsigned one stays in the pool (the draw is as it
    // was) and is dropped at admission like any Work line with no sign.
    var occTags = ["source:occupation", "occupation:" + occupation];
    if (OCC_FLAVOR_SIGN_[flavor]) occTags.push(OCC_FLAVOR_SIGN_[flavor]);
    return [
      makeEntry("had a work moment: " + flavor, mergeTags(occTags, ["act:shift"]), 1.15, false),
      makeEntry("left work thinking about " + flavor, mergeTags(occTags.slice(), ["act:shift", "when:afternoon", "when:evening"]), 1.05, false)
    ];
  }

  function agePoolFor_(ageGroup) {
    // engine.67 (S325): child/teen split out of the old 0-22 "youth" band —
    // a Pre-K kid and a 21-year-old no longer share a life. Bands arrive from
    // lifeState.band when the gate helper is deployed; 4-band ageGroup_ values
    // still resolve for callers that pass them.
    // engine.144 loop 4 (S411): the child/teen entries moved to runYouthEngine_'s
    // YOUTH_TEXTURE_POOLS — minors never reach this generator since loop 3.
    if (ageGroup === "child" || ageGroup === "teen") return [];
    if (ageGroup === "youth") {
      return [
        makeEntry("connected with friends over something small but intense", ["dial:sociability:up", "source:age", "ageGroup:youth"], 1.05, false),
        makeEntry("felt the pressure of being watched—even when no one was watching", ["dial:composure:down", "source:age", "ageGroup:youth"], 1.0, false)
      ];
    }
    if (ageGroup === "youngAdult") {
      return [
        makeEntry("juggled plans that didn't quite fit together", ["dial:composure:down", "source:age", "ageGroup:youngAdult"], 1.05, false),
        makeEntry("felt the city's pace pulling them forward", ["dial:drive:up", "source:age", "ageGroup:youngAdult"], 1.0, false)
      ];
    }
    if (ageGroup === "senior") {
      return [
        makeEntry("noticed patterns repeating—and chose not to comment", ["dial:composure:up", "source:age", "ageGroup:senior"], 1.05, false),
        makeEntry("shared a small piece of history with someone who needed it", ["dial:warmth:up", "source:age", "ageGroup:senior"], 1.0, false)
      ];
    }
    return [
      makeEntry("handled responsibilities that didn't make the news", ["dial:drive:up", "source:age", "ageGroup:adult"], 1.0, false),
      makeEntry("felt a quiet tradeoff settle into place", ["dial:composure:up", "source:age", "ageGroup:adult"], 1.0, false)
    ];
  }


  // engine.299: each holiday line carries the dial it moves, by what it says.
  var holidayPools = {
    Thanksgiving: [["prepared for a holiday gathering", "dial:family:up"], ["reflected on things to be grateful for", "dial:warmth:up"], ["helped with meal preparations", "dial:family:up"]],
    Holiday: [["felt the holiday spirit in the air", "dial:warmth:up"], ["wrapped up last-minute seasonal tasks", "dial:drive:up"], ["enjoyed decorations around town", "dial:outabout:up"]],
    NewYear: [["reflected on the year past", "dial:openness:up"], ["thought about resolutions ahead", "dial:drive:up"], ["felt the fresh-start energy of the year's first Cycle", "dial:drive:up"]],
    NewYearsEve: [["made plans for the evening countdown", "dial:sociability:up"], ["felt anticipation for the new year", "dial:openness:up"], ["prepared for celebration", "dial:sociability:up"]],
    Valentine: [["noticed Valentine's displays around town", "dial:outabout:up"], ["thought about loved ones", "dial:warmth:up"], ["felt the romantic atmosphere", "dial:warmth:up"]],
    Halloween: [["noticed spooky decorations around town", "dial:outabout:up"], ["saw costumes appearing early", "dial:openness:up"], ["felt the playful autumn spirit", "dial:openness:up"]],
    Easter: [["noticed spring celebrations around town", "dial:outabout:up"], ["enjoyed the seasonal atmosphere", "dial:outabout:up"], ["saw families gathering", "dial:family:up"]],
    MothersDay: [["thought about family connections", "dial:family:up"], ["noticed families gathering", "dial:family:up"], ["felt grateful for maternal figures", "dial:warmth:up"]],
    FathersDay: [["thought about family bonds", "dial:family:up"], ["noticed families celebrating", "dial:family:up"], ["felt grateful for paternal figures", "dial:warmth:up"]]
  };

  // engine.350: each First Friday line carries its own sign, by what it says. All six were sociability up
  // (236 lines in the stage-54 bench's ten Cycles, none down): a gallery looked at is a night out, an artist
  // found is something new, and only the crowd is company. The night's other side is written too: both are
  // nights someone went (the pool reaches every adult in the city and its draw rides out-and-about, so a
  // line about staying in, or about living near the galleries, does not belong here). The pool keeps the
  // mass its six lines had at 1.2.
  var firstFridayLines = [
    ["checked out First Friday galleries", "dial:outabout:up"],
    ["enjoyed the art walk atmosphere", "dial:outabout:up"],
    ["felt the creative energy of First Friday", "dial:openness:up"],
    ["wandered through open studios", "dial:openness:up"],
    ["discovered new local artists", "dial:openness:up"],
    ["soaked in the community arts scene", "dial:sociability:up"],
    ["ran into half the block at the art walk and came home hoarse", "dial:sociability:up"],
    ["went to the art walk alone, spoke to no one, and left before the music started", "dial:sociability:down"],
    ["stood at the back of a crowded gallery, decided none of it was for them, and went home", "dial:openness:down"]
  ];
  var firstFridayPool = [];
  for (var ffi = 0; ffi < firstFridayLines.length; ffi++) {
    firstFridayPool.push(makeEntry(firstFridayLines[ffi][0], ["source:firstFriday", firstFridayLines[ffi][1]], 1.2 * 6 / firstFridayLines.length, false));
  }

  var creationDayTexts = ["felt a sense of belonging in Oakland", "reflected on roots in the community", "appreciated the city's foundational spirit", "felt connected to Oakland's story"];
  var creationDayPool = [];
  for (var cdi = 0; cdi < creationDayTexts.length; cdi++) {
    creationDayPool.push(makeEntry(creationDayTexts[cdi], ["source:creationDay", "dial:warmth:up"], 1.1, false));   // engine.299: belonging
  }

  var sportsSeasonPools = {
    championship: ["felt championship energy in the air", "followed the late-stage run closely", "sensed the city's sports excitement"],
    playoffs: ["followed postseason updates closely", "felt the tense momentum of elimination games", "hoped for a deep run"],
    "post-season": ["followed postseason updates closely", "felt the tense momentum of elimination games", "hoped for a deep run"],
    "late-season": ["watched the late-season race unfold", "felt the late-season intensity", "followed standings closely"]
  };

  var basePoolRaw = baseDaily.concat(seasonal, weatherPool, chaosPool, sentimentPool, econPool, civicNewsPool);
  var basePool = [];
  for (var bpi = 0; bpi < basePoolRaw.length; bpi++) {
    var ee = basePoolRaw[bpi];
    basePool.push(makeEntry(ee.text, mergeTags(ee.tags, ["source:base"]), ee.weight, ee.template));
  }

  // engine.356 cut A3 (builder 2026-11-24: "all of these since bonds can read these as well"): the second
  // person of a moment. The old picker read b.otherPopId, a field no bond record carries (citizenA /
  // citizenB), so it named nobody and burned six rolls a line. A line says who it can be with by with:<kind>
  // tags on its row (any of them); no with: tag = any bonded person but a rival — a line about the rival
  // asks for one (agy 2026-11-24 §1: an untagged warm line drew the rival as often as all the friends).
  //   friend (friendship, alliance) · family · partner (romantic) · neighbor · mentor · rival (rivalry,
  //   sports_rival, tension) · colleague (professional bond) · acquaintance (festival)
  //                                                                — from Relationship_Bonds; a bond of a
  //                                                                  type not listed here names nobody
  //   coworker  — same BIZ- employer on the ledger row, bond or none
  //   housemate — same HouseholdId
  // Never the citizen; never a person whose Status is deceased / traded / pending / inactive, or who has no
  // name on the ledger. The pick: a kind that has someone, evenly, then a person of that kind, evenly — a
  // large employer does not swamp two friends.
  var WITH_KIND_BY_BOND_ = {
    friendship: 'friend', alliance: 'friend', family: 'family', romantic: 'partner', neighbor: 'neighbor',
    mentorship: 'mentor', rivalry: 'rival', sports_rival: 'rival', tension: 'rival', professional: 'colleague',
    festival: 'acquaintance'
  };
  var withIdx_ = null;
  function loadWithIdx_() {
    if (withIdx_) return withIdx_;
    withIdx_ = { live: Object.create(null), byBiz: Object.create(null), byHh: Object.create(null), bizOf: Object.create(null), hhOf: Object.create(null), rowOf: Object.create(null), minor: Object.create(null), game: Object.create(null) };
    for (var wr = 0; wr < rows.length; wr++) {
      var wPop = String(rows[wr][iPopID] || "").trim().toUpperCase();
      if (!wPop || !nameByPop[wPop]) continue;
      var wSt = iStatus >= 0 ? String(rows[wr][iStatus] || "").trim().toLowerCase() : "";
      if (wSt === "deceased" || wSt === "traded" || wSt === "pending" || wSt === "inactive") continue;
      // engine.393 (c) W4 "No, not while in care": while the switch is on, nobody else's line names a citizen in care or
      // custody — no $CONTACT, no bond call, no mirrored moment (all three read this index).
      if (typeof careGroupOf_ === 'function' && careGroupOf_(wSt, S.careRule) !== 'none') continue;
      withIdx_.live[wPop] = 1;
      withIdx_.rowOf[wPop] = wr;
      var wBy = iBirthYear >= 0 ? Number(rows[wr][iBirthYear]) || 0 : 0;
      if (wBy > 1900 && simYear - wBy < 18) withIdx_.minor[wPop] = 1;
      if (iClock >= 0 && String(rows[wr][iClock] || "").trim().toUpperCase() === "GAME") withIdx_.game[wPop] = 1; // engine.380 R5
      var wBiz = iEmployerBizCond >= 0 ? String(rows[wr][iEmployerBizCond] || "").trim() : "";
      // a coworker is someone working there now: a retired person's row can still carry the employer it left
      // (bench 2026-11-25: a retiree named on a shift line; their record rightly refused the twin)
      if (/^BIZ-/.test(wBiz) && wSt !== "retired") { withIdx_.bizOf[wPop] = wBiz; (withIdx_.byBiz[wBiz] = withIdx_.byBiz[wBiz] || []).push(wPop); }
      var wHh = iHousehold >= 0 ? String(rows[wr][iHousehold] || "").trim() : "";
      if (wHh) { withIdx_.hhOf[wPop] = wHh; (withIdx_.byHh[wHh] = withIdx_.byHh[wHh] || []).push(wPop); }
    }
    return withIdx_;
  }
  // engine.356 (builder 2026-11-24: "children can get events from youth programs , schools , sports games
  // or teams"): a line may name a minor only when its own tags put it there — a youth program, a school, a
  // field or court, a game. On any other line a minor is nobody to name, by any path (the ordinary pick,
  // a bond's call, the template branch), and the twin of such a line is the only one a minor's record takes.
  function childLine_(tags) {
    for (var ci2 = 0; ci2 < (tags || []).length; ci2++) {
      var ct = String(tags[ci2]).toLowerCase();
      if (ct === 'at:youth-program' || ct === 'at:school' || ct === 'at:field' || ct === 'at:court' || ct === 'act:game' || ct.indexOf('prog:youth') === 0) return true;
    }
    return false;
  }
  // A minor may be on a line when it is a child line AND the minor's own life state passes the gate every
  // drawn line passes (engine.67) — the same two tests the twin takes, asked before the name is picked, so a
  // line never names a minor whose record would then refuse it (agy 2026-11-24 F2).
  function minorFitsLine_(pop, tags) {
    if (!childLine_(tags)) return false;
    var mi = loadWithIdx_().rowOf[pop];
    if (mi === undefined) return false;
    if (typeof deriveLifeState_ !== 'function' || typeof isEventEligible_ !== 'function') return true;
    return isEventEligible_(lifeStateOfRow_(rows[mi]), eventClassFromTags_(tags));
  }
  function lifeStateOfRow_(lr) {
    return deriveLifeState_({
      birthYear: iBirthYear >= 0 ? Number(lr[iBirthYear]) || 0 : 0, simYear: simYear, status: iStatus >= 0 ? lr[iStatus] : "",
      occupation: iOccupation >= 0 ? String(lr[iOccupation] || "").trim() : "",
      careerStage: (iStageRet369 >= 0 ? lr[iStageRet369] : ""), // engine.369 Cut 3
      unemployedSince: (iUnempSince390 >= 0 ? lr[iUnempSince390] : ""), // engine.390
      roleType: (iTierRole >= 0 ? String(lr[iTierRole] || "") : ""),
      maritalStatus: (iMarital >= 0 ? String(lr[iMarital] || "") : ""),
      numChildren: (iNumChildren >= 0 ? lr[iNumChildren] : 0),
      wealthLevel: (iWealth >= 0 ? lr[iWealth] : null)
    });
  }
  function withAskFromTags_(tags) {
    var kinds = [];
    for (var wi2 = 0; wi2 < (tags || []).length; wi2++) {
      var wt = String(tags[wi2]);
      if (wt.indexOf('with:') === 0 && wt.length > 5 && kinds.indexOf(wt.slice(5).toLowerCase()) < 0) kinds.push(wt.slice(5).toLowerCase());
    }
    return kinds;
  }
  // { kinds: [kind, …] in first-seen order, by: { kind: [POPID, …] } } — everyone the line could name.
  function withCandidates_(popId, bonds, askKinds, lineTags) {
    var ix = loadWithIdx_();
    var self = String(popId || "").trim().toUpperCase();
    var out = { kinds: [], by: Object.create(null), bondOf: Object.create(null) };
    function add(kind, pop, bondType) {
      if (!pop || pop === self || !ix.live[pop]) return;
      if (ix.minor[pop] && !minorFitsLine_(pop, lineTags)) return;
      if (!kind) return;
      // engine.380 R5 ("Working trades only"): an athlete is never the coworker on a shift line — the partner gets the
      // line too (shared:both), and the drawer's own clock is the row's `clock!=game` term
      if (kind === 'coworker' && ix.game[pop] && lineTags && lineTags.indexOf('act:shift') >= 0) return;
      if (askKinds.length ? askKinds.indexOf(kind) < 0 : kind === 'rival') return;
      if (!out.by[kind]) { out.by[kind] = []; out.kinds.push(kind); }
      if (out.by[kind].indexOf(pop) < 0) out.by[kind].push(pop);
      if (bondType && !out.bondOf[kind + '|' + pop]) out.bondOf[kind + '|' + pop] = bondType;
    }
    for (var wb = 0; wb < (bonds || []).length; wb++) {
      var bd = bonds[wb];
      if (!bd) continue;
      var bA = String(bd.citizenA || "").trim().toUpperCase(), bB = String(bd.citizenB || "").trim().toUpperCase();
      var bTy = String(bd.bondType || "").trim().toLowerCase();
      add(WITH_KIND_BY_BOND_[bTy] || '', bA === self ? bB : bA, bTy);
    }
    if (askKinds.indexOf('coworker') >= 0 && ix.bizOf[self]) {
      var cwl = ix.byBiz[ix.bizOf[self]] || [];
      for (var cw = 0; cw < cwl.length; cw++) add('coworker', cwl[cw]);
    }
    if (askKinds.indexOf('housemate') >= 0 && ix.hhOf[self]) {
      var hml = ix.byHh[ix.hhOf[self]] || [];
      for (var hm = 0; hm < hml.length; hm++) add('housemate', hml[hm]);
    }
    return out;
  }
  function hasWith_(popId, bonds, tags) {
    return withCandidates_(popId, bonds, withAskFromTags_(tags), tags).kinds.length > 0;
  }
  // { name, popId, kind, householdId } or null when the line can name nobody.
  function pickWith_(popId, bonds, tags) {
    var wc = withCandidates_(popId, bonds, withAskFromTags_(tags), tags);
    if (!wc.kinds.length) return null;
    var wKind = wc.kinds[Math.floor(roll() * wc.kinds.length)];
    var wList = wc.by[wKind];
    var wPick = wList[Math.floor(roll() * wList.length)];
    return { name: nameByPop[wPick], popId: wPick, kind: wKind, householdId: loadWithIdx_().hhOf[wPick] || "", bondType: wc.bondOf[wKind + '|' + wPick] || "" };
  }
  // engine.356 bond-called moments (builder 2026-11-24: "these should fire when the bonds call for them too
  // … 1 of these a week per bond up to 3 … if bond strength should trigger the events"). Each active bond of
  // a citizen whose week is being written rolls once a Cycle — chance = Intensity / 10 x bondMomentChanceScale
  // — and a bond that calls adds one $CONTACT line of its own kind to the week, ON TOP of the 1..N ordinary
  // lines. At most bondMomentMaxPerWeek a person a Cycle, counted on both people. A pair rolls once, at
  // whichever of the two is written first. Dials on World_Config (ensureEngine356Config_ seeds them every
  // fire); a config without them (a fixture) leaves the feature off.
  function bmCfg_(key) {   // a blank cell is a missing number, never 0 (agy 2026-11-24 §4)
    var v = ctx.config ? ctx.config[key] : undefined;
    return (v === undefined || v === null || String(v).trim() === '') ? NaN : Number(v);
  }
  var BM_MAX = bmCfg_('bondMomentMaxPerWeek');
  var BM_SCALE = bmCfg_('bondMomentChanceScale');
  var BM_SIZE = bmCfg_('bondMomentDialSize');
  if (!isFinite(BM_MAX) || !isFinite(BM_SCALE) || !isFinite(BM_SIZE) || BM_MAX < 0 || BM_SCALE < 0) {
    try { Logger.log('generateCitizensEvents_: World_Config bondMomentMaxPerWeek / bondMomentChanceScale / bondMomentDialSize missing or blank — bond-called moments off this run, named lines at ordinary size'); } catch (eBm) {}
    BM_MAX = 0; BM_SCALE = 0; BM_SIZE = 1;
  }
  var bmBand_ = BM_SIZE >= 4 ? 'L' : (BM_SIZE >= 2 ? 'M' : '');   // the dial size of a line that names its person: 1 = S, 2 = M, 4 = L
  var bmCount_ = Object.create(null), bmPairRolled_ = Object.create(null);
  // engine.356 cut A4 (builder 2026-11-25, on the rules: "approved , procced on all"): the part of the day a
  // moment happens in — morning, afternoon, evening (his three, Q4) — as a when:<part> tag on the line.
  //   - A line's kind (act:<kind>) says which parts it can happen in: World_Config momentWhenByKind,
  //     "kind=part,part;kind=part". A game at a field, a court, a school or a youth program is youth-game.
  //   - A row whose words say a time carries its own when:<part> (one or more — any of them), which
  //     rules over the kind. The written line carries exactly one.
  //   - A line with no kind and no when: of its own is a thought, not a moment somewhere: no time.
  //   - A person's moments spread over the day: of the parts the line allows, the one that person (and,
  //     for a moment written on both records, the other person) holds fewest of this Cycle; a tie goes
  //     to a fixed hash of person, Cycle and line. No roll — a draw here would move every later
  //     citizen's week, and the cut moves no line, dial or bond.
  // A config without the key (a fixture) leaves the tag off every line, a row's own included, and logs it.
  var WHEN_PARTS_ = ['morning', 'afternoon', 'evening'];
  var whenByKind_ = (function () {
    var raw = ctx.config ? ctx.config.momentWhenByKind : undefined, out = Object.create(null), n = 0;
    if (raw === undefined || raw === null || raw === '') {   // no such key: a fixture, or a run ensureEngine356Config_ never armed
      try { Logger.log('generateCitizensEvents_: World_Config momentWhenByKind missing — no line carries a when: this run'); } catch (eWhen) {}
      return null;
    }
    // A cell that is there and cannot be read whole stops the phase by name — a half-read table would time
    // some kinds and silently not others (agy 2026-11-25 §2). inspectEngine94Config_ refuses it first, at the seed.
    var bad = function (why) { throw new Error('generateCitizensEvents_: World_Config momentWhenByKind ' + why + ' — expected kind=part,part;kind=part with parts morning / afternoon / evening'); };
    if (typeof raw !== 'string') bad('is not text (' + String(raw) + ')');
    var segs = raw.split(';');
    for (var wi = 0; wi < segs.length; wi++) {
      if (!segs[wi].trim()) continue;   // a trailing ;
      var kv = segs[wi].split('=');
      if (kv.length !== 2 || !kv[0].trim()) bad('has a piece that is not kind=parts: "' + segs[wi] + '"');
      var wk = kv[0].trim().toLowerCase(), wps = kv[1].split(','), ok = [];
      for (var wj = 0; wj < wps.length; wj++) {
        var wp = wps[wj].trim().toLowerCase();
        if (WHEN_PARTS_.indexOf(wp) < 0) bad('names "' + wps[wj] + '" for ' + wk);
        if (ok.indexOf(wp) < 0) ok.push(wp);
      }
      out[wk] = ok; n++;
    }
    if (!n) bad('names no kind');
    return out;
  })();
  var whenCount_ = Object.create(null);   // POPID -> { morning, afternoon, evening } moments on their record this Cycle
  function whenKindOf_(tags) {
    var act = String(actFromTags_(tags)).trim().toLowerCase();   // the table's keys are lower case; actFromTags_ itself is left as stage 85 has it
    if (act !== 'game') return act;
    for (var gk = 0; gk < tags.length; gk++) {
      var gt = String(tags[gk]).trim().toLowerCase();
      if (gt === 'at:field' || gt === 'at:court' || gt === 'at:school' || gt === 'at:youth-program' || gt.indexOf('prog:youth') === 0) return 'youth-game';
    }
    return act;
  }
  function whenOfTags_(tags) {
    for (var wt = 0; wt < (tags || []).length; wt++) if (String(tags[wt]).indexOf('when:') === 0) return String(tags[wt]).slice(5);
    return '';
  }
  function whenCountAdd_(pop, part) {
    var wc = whenCount_[pop] || (whenCount_[pop] = { morning: 0, afternoon: 0, evening: 0 });
    wc[part]++;
  }
  // Returns the line's tags with exactly one valid when:<part>, or none.
  function whenTagged_(selfPop, otherPop, tags, text) {
    var own = [], kept = [];
    for (var wq = 0; wq < tags.length; wq++) {
      var wtag = String(tags[wq]).trim().toLowerCase();   // "When: evening" on a row is its time too (agy 2026-11-25 §3)
      if (wtag.indexOf('when:') !== 0) { kept.push(tags[wq]); continue; }
      var wv = wtag.slice(5).trim();
      if (WHEN_PARTS_.indexOf(wv) >= 0 && own.indexOf(wv) < 0) own.push(wv);   // a row's own parts (any of them, like at:); anything else under the prefix is dropped
    }
    if (!whenByKind_) return kept;
    var allowed = own.length ? own : (whenByKind_[whenKindOf_(kept)] || null);
    if (!allowed) return kept;
    var mine = whenCount_[selfPop] || {}, theirs = (otherPop && whenCount_[otherPop]) || {};
    var best = '', bestN = 0, bestRank = -1;
    for (var wa = 0; wa < allowed.length; wa++) {
      var part = allowed[wa], held = (mine[part] || 0) + (theirs[part] || 0);
      var rk = spotRank_(selfPop + '|c' + cycle + '|' + part, text);
      if (!best || held < bestN || (held === bestN && rk > bestRank)) { best = part; bestN = held; bestRank = rk; }
    }
    whenCountAdd_(selfPop, best);
    kept.push('when:' + best);
    return kept;
  }
  var mirroredSeen_ = Object.create(null);   // POPID -> lines already on their record this Cycle by way of someone else's week
  function bondCallsFor_(popId, bonds) {
    var calls = [];
    if (!(BM_MAX > 0) || !bonds || !bonds.length) return calls;
    var ix = loadWithIdx_(), self = String(popId || "").trim().toUpperCase();
    for (var bc = 0; bc < bonds.length; bc++) {
      var bd = bonds[bc];
      if (!bd) continue;
      var bA = String(bd.citizenA || "").trim().toUpperCase(), bB = String(bd.citizenB || "").trim().toUpperCase();
      var other = bA === self ? bB : bA;
      var bTy = String(bd.bondType || "").trim().toLowerCase(), kind = WITH_KIND_BY_BOND_[bTy] || '';
      if (!kind || !other || other === self || !ix.live[other]) continue;
      var pairKey = (self < other ? self + '|' + other : other + '|' + self) + '|' + bTy;
      if (bmPairRolled_[pairKey]) continue;
      bmPairRolled_[pairKey] = 1;
      var p = (Number(bd.intensity) || 0) / 10 * BM_SCALE;
      if (roll() < p) calls.push({ name: nameByPop[other], popId: other, kind: kind, householdId: ix.hhOf[other] || "", bondType: bTy, called: true });
    }
    // more calls than the week holds: which ones are kept is the draw's, not the bond list's order
    for (var sh = calls.length - 1; sh > 0; sh--) { var sj = Math.floor(roll() * (sh + 1)); var st = calls[sh]; calls[sh] = calls[sj]; calls[sj] = st; }
    // A slot is counted when the line is written (below, with S.sharedMoments), not here — a call that
    // finds no line costs nobody a moment (agy 2026-11-24 §3). The loop re-checks both counts per call.
    return calls;
  }
  // The same moment on the other person's record: the sentence with the names changed places, the same
  // lead tag (the same dial, the same size), the same place, contactPopId the first person. The first
  // person's own context tags (job, age, hood, tier, standing) do not travel.
  function mirrorShared_(who, selfPop, text, leadTag, tags, stamp) {
    var oi = loadWithIdx_().rowOf[who.popId], selfName = nameByPop[selfPop];
    if (oi === undefined || !selfName || !who.name) return;
    var oText = text.split(who.name).join(selfName);
    if (oText === text) return;
    var oRow = rows[oi];
    // The other person's own gates (agy 2026-11-24 §1): a minor's record takes no line from an adult's week
    // (engine.144 — a minor draws no adult line) but one at a youth program, a school or a game (childLine_); a GAME-clock player takes no spectator line (engine.208);
    // and the life-state gate every drawn line passes (engine.67) is passed for them too.
    var oBy = iBirthYear >= 0 ? Number(oRow[iBirthYear]) || 0 : 0;
    // engine.413 Leg 1: a child under 5 takes no twin of an adult's moment — not even a childLine_ one;
    // the adult's own line still names the child.
    if (Number(ctx && ctx.config && ctx.config.householdCarriesChildOn) === 1 && rowUnderOwnEventsAge_(ctx, oRow, header)) return;
    if (oBy > 1900 && simYear - oBy < 18 && !childLine_(tags)) return;
    if (String(oRow[iClock] || "").toUpperCase() === "GAME" && tags.indexOf("source:sports") >= 0) return;
    if (typeof deriveLifeState_ === 'function' && typeof isEventEligible_ === 'function') {
      if (!isEventEligible_(lifeStateOfRow_(oRow), eventClassFromTags_(tags))) return;
    }
    (mirroredSeen_[who.popId] = mirroredSeen_[who.popId] || []).push(normText_(oText), normText_(text));
    var oWhen = whenOfTags_(tags);   // cut A4: the twin holds the same part of the day on their own count
    if (oWhen) whenCountAdd_(who.popId, oWhen);
    var oHood = iNeighborhood >= 0 ? String(oRow[iNeighborhood] || "") : "";
    var oTags = [];
    for (var mt = 0; mt < tags.length; mt++) {
      if (/^(contactPopId|occupation|ageGroup|neighborhood|tier|qol|hotspot|archetype):/.test(String(tags[mt]))) continue;
      oTags.push(tags[mt]);
    }
    oTags = mergeTags(oTags, ["contactPopId:" + selfPop, "neighborhood:" + oHood]);
    var oLine = stamp + " — [" + leadTag + "] " + oText;
    var oExisting = oRow[iLife] ? oRow[iLife].toString() : "";
    oRow[iLife] = oExisting ? oExisting + "\n" + oLine : oLine;
    oRow[iLastU] = stamp;  // infrastructure.22: in-world, not wall-clock
    if (lifeLog) logRows.push([ctx.now, oRow[iPopID], who.name, [leadTag].concat(oTags).join("|"), oText, oHood, cycle].concat(lifeLogEdgeCells_(oTags)));
    S.citizenEvents = S.citizenEvents || [];
    S.citizenEvents.push({ popId: String(oRow[iPopID]), citizenName: who.name, text: oText, tag: leadTag, neighborhood: oHood });
    // a minor's twin does not put them in the week's active pool — that pool is who meets strangers in the
    // bond engine, and this writer has never put a minor in it by a line (agy 2026-11-24 F3)
    if (!(oBy > 1900 && simYear - oBy < 18)) activeSetObj[oRow[iPopID]] = true;
    S.eventsGenerated = (S.eventsGenerated || 0) + 1;
  }
  // The $CONTACT lines of this citizen's pool that fit a person of this kind (the row's with: asks; a row
  // with none fits anyone but a rival), not yet used this Cycle. Drawn by the row's own Weight.
  function bondLineFor_(pool, kind, cycleSeen, minorPop) {
    var fits = [];
    for (var bl = 0; bl < pool.length; bl++) {
      var le = pool[bl].ledgerLine;
      if (!le || !le.slots || le.slots.indexOf("CONTACT") < 0) continue;
      if (cycleSeen.indexOf(normText_(le.text)) >= 0) continue;
      if (minorPop && !minorFitsLine_(minorPop, le.tags)) continue;   // a minor is named only at a youth program, a school or a game
      var asks = withAskFromTags_(le.tags);
      if (asks.length ? asks.indexOf(kind) < 0 : kind === 'rival') continue;
      fits.push({ entry: pool[bl], weight: drawMass_(pool[bl]) });   // the weight the ordinary draw sees: dial share, trait and dial leanings (agy 2026-11-24 §2)
    }
    if (!fits.length) return null;
    var tot = 0; for (var f1 = 0; f1 < fits.length; f1++) tot += fits[f1].weight;
    var rr = roll() * tot, acc = 0;
    for (var f2 = 0; f2 < fits.length; f2++) { acc += fits[f2].weight; if (rr <= acc) return fits[f2].entry; }
    return fits[fits.length - 1].entry;
  }
  // The tags of a line that named its second person: the row's with: asks give way to the kind picked,
  // contactPopId carries the person, and place:their-home becomes that person's household (none on their
  // row → no place).
  function withTags_(tags, who) {
    var wOut = [];
    for (var wg = 0; wg < tags.length; wg++) {
      var wTag = String(tags[wg]);
      if (wTag.indexOf('with:') === 0) continue;
      if (wTag === 'place:their-home') { if (who.householdId) wOut.push('place:' + who.householdId); continue; }
      // a moment with someone counts for more on its dial (bondMomentDialSize); a line that sets its own size keeps it
      if (bmBand_ && /^dial:[a-z]+:(up|down)$/i.test(wTag)) { wOut.push(wTag + ':' + bmBand_); continue; }
      wOut.push(tags[wg]);
    }
    return mergeTags(wOut, who.called ? ["contactPopId:" + who.popId, "with:" + who.kind, "bond:called"] : ["contactPopId:" + who.popId, "with:" + who.kind]);
  }

  // =========================================================================
  // MAIN CITIZEN LOOP
  // =========================================================================
  var logRows = [];
  var gameNightDrawn = {}; // engine.47 Hop 4: POPIDs whose day the game shaped; engine.387: by club

  // engine.58 (S320): GC surfacing — load the Tier-5 waiting room once; a
  // small chance per T3/T4 ENGINE event names a GC citizen as an acquaintance.
  // A picked line ticks that GC's EmergenceCount (batched write at the end)
  // toward the promotion threshold (3). The seed rate is the lottery dial.
  // engine.148: both dials live on World_Config (ADR-0015); missing fails loud.
  var GC_SURFACE_CHANCE = Number(ctx.config && ctx.config.gcSurfaceChance);
  if (!isFinite(GC_SURFACE_CHANCE)) throw new Error('generateCitizensEvents_: World_Config gcSurfaceChance missing — the engine.148 self-arm did not run (ADR-0015).');
  var gcForcedLeft = Number(ctx.config && ctx.config.hoodFloorSurfaceQuota);
  if (!isFinite(gcForcedLeft)) throw new Error('generateCitizensEvents_: World_Config hoodFloorSurfaceQuota missing — the engine.148 self-arm did not run (ADR-0015).');
  var gcSurfacePool = [];   // {name, nbhd, sheetRow, count}
  var gsE = -1, gsC = -1;
  var gcSurfaceSheet = ctx.ss.getSheetByName('Generic_Citizens');
  if (gcSurfaceSheet) {
    var gcSurfVals = gcSurfaceSheet.getDataRange().getValues();
    var gcSurfHead = gcSurfVals[0];
    var gsF = gcSurfHead.indexOf('First'), gsL = gcSurfHead.indexOf('Last'),
        gsN = gcSurfHead.indexOf('Neighborhood'), gsS = gcSurfHead.indexOf('Status'),
        gsB = gcSurfHead.indexOf('BirthYear'), gsA = gcSurfHead.indexOf('Age'); // engine.304: the pool holds children now
    gsE = gcSurfHead.indexOf('EmergenceCount');
    gsC = gcSurfHead.indexOf('EmergenceContext');
    if (gsF >= 0 && gsL >= 0 && gsE >= 0) {
      for (var gsi = 1; gsi < gcSurfVals.length; gsi++) {
        var gsSt = gsS >= 0 ? String(gcSurfVals[gsi][gsS] || '').toLowerCase() : 'active';
        if (gsSt !== 'active' && gsSt !== 'family') continue; // engine.304: a linked family member can still be crossed — that tick is usage
        var gsName = (String(gcSurfVals[gsi][gsF] || '').trim() + ' ' + String(gcSurfVals[gsi][gsL] || '').trim()).trim();
        if (gsName.indexOf(' ') < 0) continue; // needs first+last
        // engine.304 (codex cut-1 review §5): the acquaintance lines are adult errands — a child under 13 is not
        // crossed this way; a teen is offered only the neutral line. Age from BirthYear, Age when it is blank.
        var gsBY = gsB >= 0 ? (Number(gcSurfVals[gsi][gsB]) || 0) : 0;
        var gsAgeCell = gsA >= 0 ? String(gcSurfVals[gsi][gsA]).trim() : '';
        var gsAge = gsBY > 0 ? simYear - gsBY : (gsAgeCell !== '' ? Number(gsAgeCell) : 99);
        if (gsAge < 13) continue;
        gcSurfacePool.push({
          name: gsName,
          nbhd: gsN >= 0 ? (resolveHoodOrChild_(ctx, gcSurfVals[gsi][gsN]) || String(gcSurfVals[gsi][gsN] || '').trim()) : '', // engine.148: child spellings fold to the parent
          sheetRow: gsi + 1,
          count: Number(gcSurfVals[gsi][gsE]) || 0,
          ctx0: gsC >= 0 ? String(gcSurfVals[gsi][gsC] || '').trim() : '', // engine.59: roster base
          minor: gsAge < 18 // engine.304
        });
      }
    }
  }
  var gcPendingByText = {};  // event text -> gcSurfacePool entry
  var gcIncrements = {};     // sheetRow -> {entry, add, context}
  // ===========================================================================
  // engine.67 step 6 (S325, Mike ruling: BOTH tiers, skewed to rarity):
  // HOUSEHOLD EVENT LOTTERY — families live moments TOGETHER. Generalizes the
  // S280 chaos-local shared-line pattern: a drawn household writes the SAME
  // line to every present member, one memory the family holds in common.
  // Two tiers: quiet shared moments (the common face of rare) and crises/
  // celebrations that ripple (season-defining; feeds storyHooks). Dice only,
  // no caps, no quotas — SIM_DOCTRINE physics. ~1 in 80 households a cycle
  // quiet, ~1 in 400 crisis: a handful of families a week, not wallpaper.
  // ===========================================================================
  var HH_QUIET_CHANCE = 0.012;
  var HH_CRISIS_CHANCE = 0.0025;
  var HH_QUIET_POOL = [
    "the whole household ended up in the kitchen at once and nobody left for an hour",
    "a board game came off the shelf and old rivalries resumed where they'd paused",
    "everyone's week landed on the table over one long dinner",
    "a movie nobody picked first became the one they all quoted for days",
    "the household spent a whole morning on the stoop watching the street go by",
    "leftovers night turned into everyone cooking their one specialty at once",
    "an old photo album surfaced and the evening went where it wanted",
    "a walk that started as errands turned into the long way home together"
  ];
  var HH_CRISIS_POOL = [
    "a burst pipe at dawn had the whole household hauling buckets and laughing about it by dark|crisis",
    "a health scare pulled everyone home early — it passed, but the house held its breath together|crisis",
    "a kitchen fire scorched one wall and rearranged everyone's week — nobody hurt, nothing the same|crisis",
    "word of a windfall reached the house and the whole household argued joyfully about what it meant|celebration",
    "an anniversary dinner grew past the table until half the block seemed to be in the kitchen|celebration",
    "a relative's surprise visit turned an ordinary week into the one they'd all retell|celebration",
    "good news landed for one of them and the whole house wore it for days|celebration"
  ];
  if (iHousehold >= 0) {
    var hhMembers = Object.create(null); // HouseholdId -> [rowIndex]
    for (var hbi = 0; hbi < rows.length; hbi++) {
      var hbId = String(rows[hbi][iHousehold] || "").trim();
      if (!hbId || !rows[hbi][iPopID]) continue;
      var hbSt = iStatus >= 0 ? String(rows[hbi][iStatus] || "").trim().toLowerCase() : "";
      if (hbSt === "deceased" || hbSt === "traded" || hbSt === "pending" || hbSt === "inactive") continue;
      if (typeof careGroupOf_ === 'function' && careGroupOf_(hbSt, S.careRule) !== 'none') continue;   // engine.393 W3: not this week's shared moment
      // engine.413 Leg 1: a child under 5 is not a recipient and does not count toward the two present
      if (Number(ctx && ctx.config && ctx.config.householdCarriesChildOn) === 1 && rowUnderOwnEventsAge_(ctx, rows[hbi], header)) continue;
      (hhMembers[hbId] = hhMembers[hbId] || []).push(hbi);
    }
    var hhLogBatch = [];
    for (var hhKey in hhMembers) {
      var hhIdx = hhMembers[hhKey];
      if (hhIdx.length < 2) continue; // a shared moment needs more than one present
      var hhRoll = roll();
      var hhIsCrisis = hhRoll < HH_CRISIS_CHANCE;
      if (!hhIsCrisis && hhRoll >= HH_QUIET_CHANCE + HH_CRISIS_CHANCE) continue;
      // deterministic variant by household id (S280 chaos-household pattern) —
      // the family's identity, not the dice, picks which moment is theirs.
      var hhHash = 0;
      for (var hhc = 0; hhc < hhKey.length; hhc++) hhHash = (hhHash + hhKey.charCodeAt(hhc)) % 997;
      var hhRaw = hhIsCrisis ? HH_CRISIS_POOL[hhHash % HH_CRISIS_POOL.length] : HH_QUIET_POOL[hhHash % HH_QUIET_POOL.length];
      var hhParts = hhRaw.split("|");
      var hhText = hhParts[0];
      var hhKind = hhParts[1] || "quiet";
      // engine.299: the shared moment carries the dial it moves — a quiet moment and a celebration are the
      // family's closeness (Daily-Family-Up-S); a crisis is the house holding its breath (Daily-Composure-Down-S).
      var hhPrimary = (hhIsCrisis && hhKind === "crisis") ? "Daily-Composure-Down-S" : "Daily-Family-Up-S";
      var hhTagStr = hhIsCrisis
        ? hhPrimary + "|source:familyLife|family:household|household:" + hhKind
        : hhPrimary + "|source:familyLife|family:household|household:quiet";
      var hhStamp = inWorldStamp_(ctx);
      var hhLine = hhStamp + " — [" + hhPrimary + "] " + hhText;
      var hhHoodAny = "";
      for (var hmi = 0; hmi < hhIdx.length; hmi++) {
        var hmRow = rows[hhIdx[hmi]];
        var hmExisting = hmRow[iLife] ? String(hmRow[iLife]) : "";
        hmRow[iLife] = hmExisting ? hmExisting + "\n" + hhLine : hhLine;
        hmRow[iLastU] = hhStamp;  // infrastructure.22: in-world, not wall-clock
        rows[hhIdx[hmi]] = hmRow;
        var hmPop = String(hmRow[iPopID]);
        var hmHood = iNeighborhood >= 0 ? (hmRow[iNeighborhood] || "") : "";
        if (!hhHoodAny && hmHood) hhHoodAny = hmHood;
        hhLogBatch.push([ctx.now, hmPop,
          (((hmRow[iFirst] || "") + " " + (hmRow[iLast] || ""))).trim(),
          hhTagStr, hhText, hmHood, cycle]);
        // shared moment = a lived week — union into the active set (bond/anti-inert seams)
        if (!activeSetObj[hmPop]) { activeSetObj[hmPop] = true; }
      }
      ctx.ledger.dirty = true;
      if (hhIsCrisis) {
        if (!S.storyHooks) S.storyHooks = [];
        S.storyHooks.push({
          hookType: hhKind === "celebration" ? "FAMILY_CELEBRATION" : "FAMILY_CRISIS",
          severity: 5, priority: 4,
          description: "Household " + hhKey + " — " + hhText,
          cycleGenerated: cycle, neighborhood: hhHoodAny,
          domain: "COMMUNITY", text: hhText
        });
      }
    }
    if (lifeLog && hhLogBatch.length) {
      var hhStart = lifeLog.getLastRow() + 1;
      lifeLog.getRange(hhStart, 1, hhLogBatch.length, hhLogBatch[0].length).setValues(hhLogBatch);
    }
    S.cycleActiveCitizens = Object.keys(activeSetObj);
    S.householdMoments = hhLogBatch.length; // diag: member-lines written this cycle
  }

  for (var r = 0; r < rows.length; r++) {
    // engine.38 A1: LIMIT=25 cap removed — full-population coverage. Runaway is
    // structurally bounded: one emit max per citizen per cycle (<= rows.length).

    var row = rows[r];
    var tier = Number(row[iTier] || 0);
    var mode = String(row[iClock] || "").trim().toUpperCase() || "ENGINE"; // engine.380 (agy re-review 4): one reading of the cell for every gate and the clock term
    var popId = row[iPopID];
    var neighborhood = iNeighborhood >= 0 ? (row[iNeighborhood] || "") : "";
    // engine.214 8a Cut C: the parent hood (a child-area cell folds) — the citizen's spot key and the
    // hood the pulse lands on (the Phase-8 writer reads canon hood names only).
    var citizenHood = (neighborhood && S.canonHoods) ? (resolveHoodOrChild_(ctx, neighborhood) || neighborhood) : neighborhood;

    var birthYear = (iBirthYear >= 0) ? Number(row[iBirthYear] || 0) : 0;
    var occupation = (iOccupation >= 0) ? String(row[iOccupation] || "") : "";
    var status = (iStatus >= 0) ? String(row[iStatus] || "").trim().toLowerCase() : "";
    var careGrp393 = (typeof careGroupOf_ === 'function') ? careGroupOf_(status, careRule393_) : 'none';   // engine.393 (c)
    var ageGroup = ageGroup_(birthYear);
    var usageCount = (iUsage >= 0) ? Number(row[iUsage]) || 0 : 0; // T3 — blank reads 0

    // engine.38 A1 (option-1 gate): participation universe = named citizens
    // (Tier-1/2, ANY clock-mode — 17 of 21 Tier-1 are GAME/MEDIA/CIVIC, so an
    // ENGINE-only gate would miss the very citizens the newsroom + wake-loop
    // read) UNION the Tier-3/4 ENGINE background population. GAME/MEDIA/CIVIC
    // Tier-3/4 stay sim-driven for their primary events (not double-driven here).
    // Named citizens get ambient texture on top of their sim life — A3 folds in
    // their richer named-pool events.
    if (!popId) continue;
    // engine.38 A1-cont (S277): the atmospheric layer extends to ALL citizens
    // regardless of ClockMode. The old mode gate (`!isNamed && mode!=="ENGINE"`)
    // excluded ~141 dark non-ENGINE T3/4; it is removed. Canon-safety holds —
    // this generator writes ONLY col-O LifeHistory + log (no structural cols),
    // and the role-specific occupation pool stays ENGINE-only (guarded below).
    // Deceased are excluded (AC3): the dead draw no daily-life texture. (Live
    // S277: every non-Active citizen is ENGINE, so this also closes the prior
    // latent inclusion of deceased ENGINE citizens.)
    var isNamed = (tier === 1 || tier === 2);
    if (!isNamed && (tier !== 3 && tier !== 4)) continue;
    // engine.64c (S323, Mike ruling S322): traded/pending draw no daily-life
    // texture — traded left the city, pending never arrived. Retired stay.
    if (status === "deceased" || status === "traded" || status === "pending") continue;

    var mem = getMem(popId);
    var griefState = (iMemReg >= 0)
      ? activeGriefFromRegisters_(row[iMemReg] ? String(row[iMemReg]) : '', cycle)
      : null;

    // v2.7: Get TraitProfile for archetype-aware event generation
    var traitProfile = getCitizenTraitProfile_(popId);
    var archetype = (traitProfile && traitProfile.archetype) ? traitProfile.archetype : 'Drifter';
    var archetypeWeights = getArchetypeWeights_(archetype);

    // engine.67 (S325): life-state — the citizen's row decides what CAN fire
    // at them. Derived once per citizen, pure (no rng, no sheet reads); feeds
    // the hard gate at pool-filter time and the child/teen age pools below.
    var lifeState = (typeof deriveLifeState_ === 'function') ? deriveLifeState_({
      birthYear: birthYear,
      simYear: simYear,
      status: status,
      occupation: occupation,
      careerStage: (iStageRet369 >= 0 ? row[iStageRet369] : ""), // engine.369 Cut 3
      unemployedSince: (iUnempSince390 >= 0 ? row[iUnempSince390] : ""), // engine.390
      roleType: (iTierRole >= 0 ? String(row[iTierRole] || "") : ""),
      maritalStatus: (iMarital >= 0 ? String(row[iMarital] || "") : ""),
      numChildren: (iNumChildren >= 0 ? row[iNumChildren] : 0),
      wealthLevel: (iWealth >= 0 ? row[iWealth] : null)
    }) : null;

    // engine.144 loop 3 (S411) — YOUTH MODE, the life-stage gate. A minor
    // (age < 18 from BirthYear, computed live — never a stored Age) draws NO
    // per-citizen adult-deck texture: runYouthEngine_ is their sole texture
    // writer. Not a ClockMode — who drives the row is unchanged; this
    // generator steps aside. Live C94–C105 log: 88 [Neighborhood], 44
    // [Personal], 34 [Daily]… adult lines on three-year-olds, every one of
    // them a source:* line from here. The household shared moment above is
    // family-level and stays — a kid lives the family's week.
    var isMinor = lifeState ? lifeState.isMinor : (birthYear > 1900 && (simYear - birthYear) < 18);
    if (isMinor) { minorsSkipped++; continue; }

    // v2.6: Get neighborhood-level context
    var nhContext = getNeighborhoodContext_(neighborhood);
    var nhQoL = nhContext.qualityOfLifeIndex || 0.5;
    var isHotspot = crimeHotspots.indexOf(neighborhood) >= 0;

    // engine.38 A1: dial-weighted participation base (was 0.02 + LIMIT=25 cap).
    // The CATCH-UP thin-LifeHistory boost is removed — S256 cleared col-O to
    // LifeHistory_Archive so line-count is no longer a thinness signal; the
    // anti-inert floor (A2) handles long-dark citizens principledly instead.
    var chance = PARTICIPATION_BASE;

    if (weather.impact >= 1.3) chance += 0.01;
    if (dynamics.sentiment <= -0.3) chance += 0.01;
    if (chaos.length > 0) chance += 0.015;
    if (season === "Winter") chance += 0.005;
    if (season === "Summer") chance += 0.005;
    if (econMood <= 35 || econMood >= 65) chance += 0.005;

    // Calendar chance modifiers
    if (holidayPriority === "major") chance += 0.02;
    else if (holidayPriority === "oakland") chance += 0.02;
    else if (holidayPriority === "cultural") chance += 0.015;
    else if (holidayPriority === "minor") chance += 0.008;

    if (isFirstFriday) {
      chance += 0.015;
      if (neighborhood === "Uptown" || neighborhood === "KONO" || neighborhood === "Temescal" || neighborhood === "Jack London") {
        chance += 0.01;
      }
    }

    if (isCreationDay) chance += 0.01;

    if (sportsRung === "championship") chance += 0.015;
    else if (sportsRung === "playoffs" || sportsRung === "post-season") chance += 0.01;

    if (dynamics.culturalActivity >= 1.4) chance += 0.008;
    if (dynamics.communityEngagement >= 1.3) chance += 0.005;

    // v2.6: QoL-driven chance modifiers
    if (nhQoL <= 0.35) chance += 0.012; // More events in low-QoL areas (stress, tension)
    if (isHotspot) chance += 0.008; // Hotspots generate more citizen reactions
    if (enforcementCapacity < 0.6) chance += 0.005; // Stretched enforcement = more noticeable events

    // Age/occupation modifiers
    if (ageGroup === "youth" || ageGroup === "youngAdult") {
      if (dynamics.nightlife && dynamics.nightlife >= 1.2) chance += 0.004;
      if (isFirstFriday) chance += 0.003;
    }
    if (ageGroup === "senior" && dynamics.communityEngagement >= 1.2) chance += 0.003;

    // engine.32 T3 — fame factor: repeat edition appearances make a citizen
    // slightly more eventful (people approach them). Modest, pre-cap.
    if (usageCount >= 8) chance += 0.005;
    if (occupation && (occupation.toLowerCase().indexOf("driver") >= 0 || occupation.toLowerCase().indexOf("security") >= 0)) {
      if (weather.impact >= 1.3) chance += 0.003;
    }

    // v2.8: Previous evening crowd modifier
    if (S.previousEvening && S.previousEvening.topCrowds) {
      var prevCrowdScore = S.previousEvening.topCrowds[neighborhood] || 0;
      if (prevCrowdScore >= 6) chance += 0.008;
      if (prevCrowdScore >= 8) chance += 0.005;
    }

    if (typeof getCombinedEventBoost_ === "function") {
      var eventBoost = getCombinedEventBoost_(ctx, popId);
      chance *= eventBoost;
    }

    // engine.38 A1 — participation is dial-weighted across drive + out-and-about
    // + sociability (was engine.32 T5 outabout-only). activityScore 0.5..1.5;
    // null bands (no DialState) -> base rate unchanged. The dominant dial decides
    // whose week is eventful: strivers, socialites, and the out-and-about live more.
    var dialBands = getCitizenDialBands_(ctx, popId);
    if (dialBands) {
      var dmAct = dialBands.mult;
      chance *= (dmAct.drive + dmAct.outabout + dmAct.sociability) / 3;
      // engine.349 Task 14: with dials, the archetype's pool weights come off the numbers; a
      // citizen with no DialState keeps the label's table
      archetypeWeights = archetypeWeightsFromDials_(dialBands.current);
    }

    var citizenBonds = [];
    var hasRivalry = false;
    var hasAlliance = false;
    var hasMentorship = false;
    // S280 depth-step: capture the actual counterpart so bond texture can name
    // them (first bond of each type wins; bonds store POP IDs, nameByPop resolves).
    var rivalName = "", allyName = "", mentorPartnerName = "";
    var popIdNorm = String(popId || "").trim().toUpperCase();

    if (typeof getCitizenBonds_ === "function") {
      citizenBonds = getCitizenBonds_(ctx, popId) || [];
      for (var bi = 0; bi < citizenBonds.length; bi++) {
        var bb = citizenBonds[bi];
        if (!bb) continue;
        var bbOtherId = (String(bb.citizenA || "").trim().toUpperCase() === popIdNorm)
          ? String(bb.citizenB || "").trim().toUpperCase()
          : String(bb.citizenA || "").trim().toUpperCase();
        var bbOtherName = (bbOtherId && bbOtherId !== popIdNorm) ? (nameByPop[bbOtherId] || "") : "";
        if (bb.bondType === "rivalry") { hasRivalry = true; if (!rivalName) rivalName = bbOtherName; }
        if (bb.bondType === "alliance") { hasAlliance = true; if (!allyName) allyName = bbOtherName; }
        if (bb.bondType === "mentorship") { hasMentorship = true; if (!mentorPartnerName) mentorPartnerName = bbOtherName; }
      }
    }

    if (hasRivalry) chance += 0.02;

    var activeArc = null;
    if (typeof citizenInActiveArc_ === "function") {
      activeArc = citizenInActiveArc_(ctx, popId);
      if (activeArc) {
        var arcPhaseBoost = { early: 0.01, rising: 0.015, mid: 0.02, peak: 0.04, decline: 0.015, falling: 0.01 };
        chance += arcPhaseBoost[activeArc.phase] || 0.01;
      }
    }

    if (typeof getWeatherEventModifier_ === "function") {
      var weatherMod = getWeatherEventModifier_(ctx, "social");
      chance *= weatherMod;
    }

    if (typeof getMediaEventModifier_ === "function") {
      var mediaMod = getMediaEventModifier_(ctx, "social");
      chance *= mediaMod;
    }

    if (typeof hasWeatherCondition_ === "function" && hasWeatherCondition_(ctx, "heat_wave")) {
      chance += 0.01;
    }

    // engine.94 Task 3: situational withdrawal changes opportunity for the
    // exact active window; it does not alter DialState base/streak.
    if (griefState) chance *= griefConfig.participationMultiplier;

    // engine.38 A2 — anti-inert floor: a citizen in the log but dark for more
    // than ANTI_INERT_N cycles is forced in regardless of the roll. Citizens
    // never in the log fall through to normal participation (base covers them
    // within a cycle or two), so this never mass-fires on a fresh log.
    var lastEv = lastEventCycleByPop[popId];
    var forcedInert = (typeof lastEv === "number") && (cycle - lastEv > ANTI_INERT_N);

    // engine.38 A1: participation ceiling (was the 0.18 capped-world clamp that
    // paired with LIMIT=25). Clamp below 100% to preserve quiet-week texture,
    // then roll — but upstream-active + long-dark citizens always live their week.
    if (chance > PARTICIPATION_MAX) chance = PARTICIPATION_MAX;
    if (!guaranteedInObj[popId] && !forcedInert && !chanceHit(chance)) continue;

    // Build contextual pool
    var pool = [];

    for (var pbi = 0; pbi < basePool.length; pbi++) {
      var bpEntry = basePool[pbi];
      pool.push(makeEntry(bpEntry.text, mergeTags(bpEntry.tags, calendarTags), bpEntry.weight, bpEntry.template));
    }

    // v2.6: Add QoL-aware events
    var qolPool = qolPoolFor_(nhContext);
    for (var qi = 0; qi < qolPool.length; qi++) {
      pool.push(makeEntry(qolPool[qi].text, mergeTags(qolPool[qi].tags, calendarTags), qolPool[qi].weight, false));
    }

    // v2.6: Add patrol strategy events
    var patrolPool = patrolPoolFor_(patrolStrategy, isHotspot);
    for (var pi = 0; pi < patrolPool.length; pi++) {
      pool.push(makeEntry(patrolPool[pi].text, mergeTags(patrolPool[pi].tags, calendarTags), patrolPool[pi].weight, false));
    }

    // v2.6: Add weather v3.5 events
    var wv35 = weatherV35Pool_(neighborhood); // engine.33 T7 — hood microclimate preferred
    for (var wi = 0; wi < wv35.length; wi++) {
      pool.push(makeEntry(wv35[wi].text, mergeTags(wv35[wi].tags, calendarTags), wv35[wi].weight, false));
    }

    // v2.8: Previous evening carry-forward. engine.38 A4 — pass the citizen's
    // out-and-about multiplier so high-outabout citizens travel to attend
    // events outside their own neighborhood (dialBands computed above; null -> 1.0).
    // engine.356: the citizen's own name (nobody spots themselves) and their folded parent hood (a
    // child-area resident lives in the hood the evening's places are filed under).
    var prevEveSelf = (((iFirst >= 0 ? row[iFirst] : "") || "") + " " + ((iLast >= 0 ? row[iLast] : "") || "")).trim();
    var prevEvePool = previousEveningPool_(neighborhood, dialBands ? dialBands.mult.outabout : 1.0, prevEveSelf, citizenHood,
      status === "retired" || (status !== "" && status !== "active" && iStageRet369 >= 0 && String(row[iStageRet369] || "").trim().toLowerCase() === "retired") ||
      // engine.380 R1/R2a (utilities/workLines.js): no coworkers to overhear without the job they work beside (minors left above)
      !workLineFits_(iEmployerBizCond >= 0 ? row[iEmployerBizCond] : "", occupation, status, null, iUnempSince390 >= 0 ? row[iUnempSince390] : ""), // engine.390: nor out of work
      popIdNorm);   // infrastructure.19: nobody spots themselves, by id
    for (var pei = 0; pei < prevEvePool.length; pei++) {
      pool.push(makeEntry(prevEvePool[pei].text, mergeTags(prevEvePool[pei].tags, calendarTags), prevEvePool[pei].weight, false));
    }

    // engine.409 (ruled 2026-12-14: work lines only for workers): who has work at all (worksAtAll_: a job, or their own
    // business) and who has a workplace with coworkers (workLineFits_). Minors are skipped above.
    var empCell409 = iEmployerBizCond >= 0 ? row[iEmployerBizCond] : "", unempCell409 = iUnempSince390 >= 0 ? row[iUnempSince390] : "";
    var works409 = worksAtAll_(empCell409, occupation, status, null, unempCell409);
    var coworkers409 = workLineFits_(empCell409, occupation, status, null, unempCell409);

    // engine.33 T6: neighborhood-state flavor (prev cycle's Neighborhood_Map)
    var nbhdStatePool = neighborhoodStatePool_(neighborhood);
    // engine.409: the crime carry's 'counted the register twice before closing up' (act:shift) is a working citizen's line
    if (!works409) nbhdStatePool = nbhdStatePool.filter(function (e) { return (e.tags || []).indexOf('act:shift') < 0; });
    for (var nsi = 0; nsi < nbhdStatePool.length; nsi++) {
      pool.push(makeEntry(nbhdStatePool[nsi].text, mergeTags(nbhdStatePool[nsi].tags, calendarTags), nbhdStatePool[nsi].weight, false));
    }

    // engine.214 8a Cut C: what happened at the citizen's own spot this week (S.hoodSpots, Phase5-BusinessDynamics;
    // unset when that phase failed → nothing offered).
    var ownPick = spotPickOf_(popId);
    var ownSpot = citizenSpotFor_(S.hoodSpots ? S.hoodSpots[citizenHood] : null, popId, ownPick);
    if (ownPick) { spotPicks.reached++; if (ownSpot && String(ownSpot.id) === ownPick) spotPicks.honored++; }
    var spotPool = citizenSpotLines_(ownSpot);
    for (var spi = 0; spi < spotPool.length; spi++) {
      pool.push(makeEntry(spotPool[spi].text, mergeTags(spotPool[spi].tags, calendarTags), spotPool[spi].weight, false));
    }

    // S280 depth-step (Mike-direct): a world event in THIS citizen's hood is
    // LIVED, not heard about — and a household lives it TOGETHER. Household
    // members drawing the shared line get the SAME text (variant picked by a
    // deterministic hash of HouseholdId + event index, not rng), so the storm
    // becomes one memory the family holds in common — story-seedable from
    // any member, reflectable from each member's own angle in the 24/7 loop.
    for (var lce = 0; lce < chaos.length; lce++) {
      var lcEv = chaos[lce];
      if (!lcEv || !lcEv.neighborhood || lcEv.neighborhood !== neighborhood) continue;
      var lcLines = chaosReaction_(lcEv, "lived");
      for (var lcl = 0; lcl < lcLines.length; lcl++) {
        pool.push(makeEntry(lcLines[lcl], mergeTags(["source:chaos", "chaos:local"], calendarTags), 1.35, false));
      }
      var hhId = (iHousehold >= 0) ? String(row[iHousehold] || "").trim() : "";
      if (hhId) {
        var hhHandle = String(lcEv.subtype || lcEv.domain || "commotion").toLowerCase();
        var hhVariants = [
          "rode it out together at home when the " + hhHandle + " hit the block",
          "the whole household traded theories over dinner about the " + hhHandle,
          "checked on each other by text until the " + hhHandle + " passed"
        ];
        var hhHash = lce;
        for (var hhc = 0; hhc < hhId.length; hhc++) hhHash = (hhHash + hhId.charCodeAt(hhc)) % 997;
        pool.push(makeEntry(hhVariants[hhHash % hhVariants.length],
          mergeTags(["source:chaos", "chaos:local", "chaos:household"], calendarTags), 1.5, false));
      }
    }

    // engine.33 T9: faith fan-out (this cycle's faith events in THIS hood)
    var faithFanPool = faithPool_(neighborhood);
    for (var ffi = 0; ffi < faithFanPool.length; ffi++) {
      pool.push(makeEntry(faithFanPool[ffi].text, mergeTags(faithFanPool[ffi].tags, calendarTags), faithFanPool[ffi].weight, false));
    }

    // Neighborhood
    var nTexts = hoodTexturePool_(ctx, neighborhood, CITIZEN_EVENT_TEXTURE_BY_CHARACTER_, CITIZEN_EVENT_TEXTURE_BESPOKE_, 'generateCitizensEvents_');
    if (nTexts.length) {
      for (var ni = 0; ni < nTexts.length; ni++) {
        pool.push(makeEntry(nTexts[ni], mergeTags(["source:neighborhood", "neighborhood:" + neighborhood], calendarTags), 1.1, false));
      }

      for (var tpi = 0; tpi < templatePool.length; tpi++) {
        pool.push(makeEntry(templatePool[tpi].text, mergeTags(templatePool[tpi].tags, ["neighborhood:" + neighborhood]), templatePool[tpi].weight, true));
      }
    }

    // Holiday
    if (holiday !== "none" && holidayPools[holiday]) {
      var hTexts = holidayPools[holiday];
      for (var hi = 0; hi < hTexts.length; hi++) {
        var hItem = hTexts[hi];                                   // engine.299: ["text", "dial:<dial>:<up|down>"]
        var hText = Array.isArray(hItem) ? hItem[0] : hItem;
        var hBase = (Array.isArray(hItem) && hItem[1]) ? ["source:holiday", "holiday:" + holiday, hItem[1]] : ["source:holiday", "holiday:" + holiday];
        pool.push(makeEntry(hText, mergeTags(hBase, calendarTags), 1.1, false));
      }
    }

    if (isFirstFriday) {
      for (var ffi2 = 0; ffi2 < firstFridayPool.length; ffi2++) {
        var ffEntry = firstFridayPool[ffi2];
        pool.push(makeEntry(ffEntry.text, mergeTags(ffEntry.tags, calendarTags), ffEntry.weight, false));
      }
    }

    if (isCreationDay) {
      for (var cdi2 = 0; cdi2 < creationDayPool.length; cdi2++) {
        var cdEntry = creationDayPool[cdi2];
        pool.push(makeEntry(cdEntry.text, mergeTags(cdEntry.tags, calendarTags), cdEntry.weight, false));
      }
    }

    if (sportsSeason !== "off-season" && sportsSeasonPools[sportsSeason]) {
      var sTexts = sportsSeasonPools[sportsSeason];
      for (var si = 0; si < sTexts.length; si++) {
        pool.push(makeEntry(sTexts[si], mergeTags(["source:sports", "dial:fandom:up"], calendarTags), 1.05, false));   // engine.299: a season week
      }
    }

    // engine.47 Hop 4: tonight's actual game reaches the block — pool built
    // once above (gated on a real feed entry), drawn per-citizen here.
    for (var gnp = 0; gnp < gameNightPool.length; gnp++) {
      pool.push(makeEntry(gameNightPool[gnp].text, mergeTags(gameNightPool[gnp].tags, calendarTags), gameNightPool[gnp].weight, false));
    }

    // engine.38 A1-cont (S277) Task 2 disposition: the occupation work-texture
    // pool is canon-safe ONLY for working ENGINE citizens, whose Occupation cell
    // IS their canon job. For GAME/CIVIC/MEDIA citizens the role is owned by their
    // mode engine (athlete/official/journalist) and Occupation may be a stale
    // legacy value → a contradicting "work moment as a [stale job]" event.
    // Retired citizens still draw the rest of the atmospheric core but NOT
    // work-texture — being retired changes what they get (Mike, S277). Their
    // Occupation cell holds the former job; a "busy day at work" event would
    // contradict canon. (Retirement-flavored leisure content = the depth step.)
    // engine.390 (U3, agy §6.3): nor an out-of-work citizen — skipped before the pool's flavour draw, as a retiree is.
    if (occupation && mode === "ENGINE" && status !== "retired" &&
        !outOfWork_(status, iUnempSince390 >= 0 ? row[iUnempSince390] : "")) {
      var op = occupationPoolFor_(occupation, workLineFits_(iEmployerBizCond >= 0 ? row[iEmployerBizCond] : "", occupation, status, null)); // engine.380
      for (var opi = 0; opi < op.length; opi++) {
        pool.push(makeEntry(op[opi].text, mergeTags(op[opi].tags, calendarTags), op[opi].weight, false));
      }
    }

    // S280 item 7 (deferred from the S277 retired refinement — Mike: retirement
    // changes what they get): retired citizens lost the work-shift pool; this is
    // what replaced it. Route: PostCareer {family:4, openness:2} — the existing
    // post-career state key, same scale as workers' Work {drive:4} texture.
    // engine.350 (2026-11-18): the Work texture was cut to one step on what the line says; a retiree's
    // line the same. Each was a bare PostCareer (family +4, openness +2) whatever it said — on the tab's
    // retirement rows too ("napped through the end of a movie and claimed to have seen it before"). Each
    // carries its own sign now, the other side of a retired week is written, and the pool keeps the mass
    // its five lines had.
    if (status === "retired") {
      var retiredPool = [
        ["took the long morning walk that used to be a commute", "dial:outabout:up"],
        ["gave a whole afternoon to a hobby without once checking the clock", "dial:openness:up"],
        ["dispensed advice at the hardware store — unsolicited, graciously received", "dial:sociability:up"],
        ["watched the morning rush from the good bench, coffee in hand, exempt", "dial:composure:up"],
        ["volunteered an hour and accidentally stayed three", "dial:warmth:up"],
        ["picked up the phone to tell the old crew something and remembered there was nothing to report", "dial:sociability:down"],
        ["let the afternoon go by without finding one thing that needed them", "dial:drive:down"]
      ];
      for (var rpi = 0; rpi < retiredPool.length; rpi++) {
        pool.push(makeEntry(retiredPool[rpi][0], mergeTags(["source:retirement", retiredPool[rpi][1]], calendarTags), 5 / retiredPool.length, false));
      }
    }

    // engine.32 T3 — fame seam: citizens with repeated edition appearances
    // (UsageCount = SL appearance counter, written by mediaRoomIntake) draw
    // public-recognition events. engine.68 (S325): Cultural_Ledger joins —
    // a citizen at the fame bar (FameScore >= 25 via UniverseLinks) draws
    // recognition too, and the WEIGHT scales with how famous they are
    // (fame is its own attention — Mike doctrine). Lagged read, cached map.
    var culturalStatus = (typeof culturalStatusByPop_ === 'function')
      ? (culturalStatusByPop_(ctx)[String(popId).trim().toUpperCase()] || null) : null;
    var culturalFame = culturalStatus ? culturalStatus.fameScore : 0;
    if (usageCount >= 8 || culturalFame >= 25) {
      var fameWeight = culturalFame >= 60 ? 1.35 : (culturalFame >= 40 ? 1.25 : 1.15);
      // engine.350 Task 15: a fame line is graded-only (GRADED_ONLY_SOURCE_) and carries the sign of what it
      // says — being recognised is being among people; it was a bare Reputation (integrity +3, sociability +2).
      var famePool = [
        ["got recognized by a stranger who'd read about them in the Tribune", "dial:sociability:up"],
        ["fielded questions at the corner store about the story they'd appeared in", "dial:sociability:up"],
        ["was greeted by name by someone they'd never met", "dial:sociability:up"],
        ["overheard their own name in a conversation outside the cafe", null]
      ];
      for (var fmi = 0; fmi < famePool.length; fmi++) {
        // engine.79 item 7: the Tribune line carries the tribune domain marker
        // so the tribune.newsroom proving-ground pool can supersede it.
        var fameTags = fmi === 0 ? ["source:fame", "ecl:domain:tribune"] : ["source:fame"];
        if (famePool[fmi][1]) fameTags.push(famePool[fmi][1]);
        pool.push(makeEntry(famePool[fmi][0], mergeTags(fameTags, calendarTags), fameWeight, false));
      }
    }

    // engine.38 B1 (S283): bias-lite opinion pool — the depth-build item-5
    // pool that never shipped in S280, built here WITH its intent hook
    // (seams Task 6). A citizen occasionally forms an opinion about a named
    // public figure. The LINE is a normal ambient event (source:bias ->
    // Civic Perception {sociability:2}); the OPINION rides machine tags ->
    // S.biasIntents at emit time, drained into MemoryRegisters.biases by the
    // Phase-9 compressor. Sentiment is bias-local — NEVER dials (B1 invariant).
    // Sign + figure drawn per-citizen via ctx.rng: deterministic per cycle.
    if (publicFigures.length && chanceHit(0.15)) {
      var bFig = publicFigures[Math.floor(roll() * publicFigures.length)];
      if (bFig && bFig.popId !== String(popId).trim().toUpperCase()) {
        var bSign = chanceHit(0.5) ? 1 : -1;
        var bTags = ["source:bias", "biasTarget:" + bFig.name, "biasSign:" + bSign];
        if (bSign > 0) {
          pool.push(makeEntry("heard " + bFig.name + "'s name come up at the counter and found themselves taking their side", mergeTags(bTags, calendarTags), 1.0, false));
          pool.push(makeEntry("read the latest on " + bFig.name + " over coffee and decided they liked what they saw", mergeTags(bTags, calendarTags), 0.95, false));
        } else {
          pool.push(makeEntry("heard " + bFig.name + "'s name twice in one day and decided they didn't much care for them", mergeTags(bTags, calendarTags), 1.0, false));
          pool.push(makeEntry("read one more story about " + bFig.name + " and quietly made up their mind", mergeTags(bTags, calendarTags), 0.95, false));
        }
      }
    }

    // engine.38 B3 read (seams Task 9): unlived echo joins the pool when the
    // recent life rhymes with a stored branch. chanceHit(0.3) keeps it rare —
    // and the rng draw is data-gated (only citizens with a non-blank register
    // reach it), so pre-fill cycles are byte-identical to pre-Task-9 replays.
    if (iMemReg >= 0 && row[iMemReg] && chanceHit(0.3)) {
      var echoEntry = unlivedEchoEntry_(String(row[iMemReg]), row[iLife] ? String(row[iLife]) : "");
      if (echoEntry) pool.push(makeEntry(echoEntry.text, mergeTags(echoEntry.tags, calendarTags), echoEntry.weight, false));
    }
    var agp = agePoolFor_(lifeState ? lifeState.band : ageGroup); // engine.67: child/teen draw their own lives
    for (var agi = 0; agi < agp.length; agi++) {
      pool.push(makeEntry(agp[agi].text, mergeTags(agp[agi].tags, calendarTags), agp[agi].weight, false));
    }

    // S280 column-conditioned depth (Mike-direct): family texture gated on the
    // citizen's ACTUAL columns — the guard is conditioning, not avoidance. A
    // citizen with children on the ledger gets kid moments; Married/Widowed/
    // Divorced each read in their own register. source:familyLife → Daily fold
    // {composure:2, family:1}, same ambient scale as the domain pools.
    var maritalLc = (iMarital >= 0) ? String(row[iMarital] || "").trim().toLowerCase() : "";
    var kidCount = (iNumChildren >= 0) ? (Number(row[iNumChildren]) || 0) : 0;
    // engine.97 Task 4 (S357): the three kid lines moved into Event_Content_
    // Ledger as family.parenting rows (bedtime + school-drawing age-gated
    // 31-40, dinner-question age-neutral) so ALL parenting content lives in
    // one editable place. kidCount stays — condScopes.children reads it.
    if (maritalLc === "married") {
      pool.push(makeEntry("split the last of the coffee and the morning's plans with their partner", mergeTags(["source:familyLife", "family:partner", "act:rest", "when:morning"], calendarTags), 1.0, false));
      pool.push(makeEntry("caught their partner humming the song they'd had stuck all day", mergeTags(["source:familyLife", "family:partner"], calendarTags), 0.95, false));
    } else if (maritalLc === "widowed") {
      pool.push(makeEntry("set two cups out by habit and let the second one stay", mergeTags(["source:familyLife", "family:widowed", "act:rest", "when:morning"], calendarTags), 1.0, false));
      pool.push(makeEntry("told a story their late partner used to tell, and told it right", mergeTags(["source:familyLife", "family:widowed"], calendarTags), 0.95, false));
    } else if (maritalLc === "divorced") {
      pool.push(makeEntry("handled a logistics call with an ex — civil, brief, done", mergeTags(["source:familyLife", "family:divorced"], calendarTags), 0.9, false));
    }

    // S280 column-conditioned depth: money texture aimed by actual means, not
    // citywide mood alone. WealthLevel 0-10; DisplacementRisk 0-10 (≥7 = the
    // migrationTrackingEngine's own high-risk gate). Composure-light: the TEXT
    // carries the strain, the negative-valence dial supply stays gated on
    // engine.38 B3 (source:economy → Daily fold, unchanged).
    var wealthLvl = (iWealth >= 0 && row[iWealth] !== "" && row[iWealth] != null) ? Number(row[iWealth]) : null;
    // engine.410 (builder 2026-12-14, on the two low-wealth strain lines and the rent-math line: "1, 2 and 3 are forced
    // hardship if these just fire randomly, I can see if these fires on someone that is having financial burden but don't
    // think ours works like that"): WealthLevel is a standing tier and DebtLevel a number rolled once at mint
    // (deriveDebtLevel_: income band, age, a random swing) — neither is a burden the citizen is living — so the three
    // are out. The comfortable lines stay; the listing-price line stays (not ruled out).
    if (wealthLvl !== null && wealthLvl >= 8) {
      pool.push(makeEntry("quietly covered the table's coffee and waved off the thanks", mergeTags(["source:economy", "econ:comfortable", "act:meal", "when:morning", "when:afternoon"], calendarTags), 0.95, false));
      pool.push(makeEntry("spent an hour moving money around to work a little harder", mergeTags(["source:economy", "econ:comfortable"], calendarTags), 0.9, false));
    }
    // engine.299 Task 4 (builder 2026-10-18: events that fire if they have debt at a certain level): the stretched
    // lines open on the row's own DebtLevel (≥ 4, the plan's bar; the default at 6 is engine.276's), not on the
    // migration engine's DisplacementRisk — a real-Oakland displacement premise is not a fact about this citizen.
    var displRisk = 0;   // engine.411 (builder 2026-12-14: "Retire it"): the DisplacementRisk column is no longer written; the DSL field `displacement` stays parseable and reads 0 (0 live line-library rows use it)
    var debtLvl = (iDebtLevel >= 0 && row[iDebtLevel] !== "" && row[iDebtLevel] != null) ? Number(row[iDebtLevel]) : null;
    if (debtLvl !== null && debtLvl >= 4) {
      pool.push(makeEntry("noticed the listing price on a place like theirs and read it twice", mergeTags(["source:economy", "econ:tight", "debt:high"], calendarTags), 1.1, false));
    }

    // S280 depth-step: bond texture names the actual counterpart when the
    // ledger has a name ("traded words with Marcus Webb" seeds a story;
    // "felt a flicker of tension" doesn't). Direction-neutral phrasing for
    // mentorship (bond rows don't record who mentors whom). Generic pools
    // remain the fallback. Tags unchanged — dial routing identical.
    if (hasAlliance && chanceHit(0.4)) {
      if (allyName) {
        pool.push(makeEntry("compared notes with " + allyName + " over coffee that went long", mergeTags(["relationship:alliance", "dial:sociability:up", "act:meal", "when:morning", "when:afternoon"], calendarTags), 1.15, false));
        pool.push(makeEntry("got a heads-up text from " + allyName + " that saved some trouble", mergeTags(["relationship:alliance", "dial:warmth:up"], calendarTags), 1.1, false));
        pool.push(makeEntry("caught " + allyName + "'s eye across the room and didn't need to say it", mergeTags(["relationship:alliance", "dial:warmth:up"], calendarTags), 1.05, false));
      } else {
        for (var ali2 = 0; ali2 < alliancePool.length; ali2++) {
          var alEntry = alliancePool[ali2];
          pool.push(makeEntry(alEntry.text, mergeTags(alEntry.tags, calendarTags), 1.1, false));
        }
      }
    }
    if (hasRivalry && chanceHit(0.4)) {
      if (rivalName) {
        pool.push(makeEntry("crossed paths with " + rivalName + " and kept it civil — barely", mergeTags(["relationship:rivalry", "dial:composure:down"], calendarTags), 1.2, false));
        pool.push(makeEntry("heard " + rivalName + "'s name come up and felt the old edge return", mergeTags(["relationship:rivalry", "dial:composure:down"], calendarTags), 1.15, false));
        pool.push(makeEntry("caught themselves measuring the week against " + rivalName + "'s", mergeTags(["relationship:rivalry", "dial:drive:up"], calendarTags), 1.1, false));
      } else {
        for (var rvi2 = 0; rvi2 < rivalryPool.length; rvi2++) {
          var rvEntry = rivalryPool[rvi2];
          pool.push(makeEntry(rvEntry.text, mergeTags(rvEntry.tags, calendarTags), 1.15, false));
        }
      }
    }
    if (hasMentorship && chanceHit(0.3)) {
      if (mentorPartnerName) {
        pool.push(makeEntry("talked something through with " + mentorPartnerName + " and left clearer than they arrived", mergeTags(["relationship:mentorship", "dial:composure:up"], calendarTags), 1.1, false));
        pool.push(makeEntry("caught up with " + mentorPartnerName + " — the kind of conversation that lingers into the evening", mergeTags(["relationship:mentorship", "dial:warmth:up", "when:evening"], calendarTags), 1.05, false));
        pool.push(makeEntry("jotted down something " + mentorPartnerName + " said before it could slip away", mergeTags(["relationship:mentorship", "dial:openness:up"], calendarTags), 1.0, false));
      } else {
        for (var mti2 = 0; mti2 < mentorshipPool.length; mti2++) {
          var mtEntry = mentorshipPool[mti2];
          pool.push(makeEntry(mtEntry.text, mergeTags(mtEntry.tags, calendarTags), 1.05, false));
        }
      }
    }
    // engine.58 (S320): GC surfacing — the lottery ticket. A T3/T4 ENGINE
    // citizen's week sometimes crosses a Tier-5 name from the waiting room
    // (neighborhood-preferring pick). The named line seeds a story a desk can
    // chase; a pick ticks that GC's EmergenceCount toward promotion.
    // engine.148: the floor draw runs first — while the cycle's quota lasts, an
    // under-floor hood's waiting-room citizen crosses this week on purpose,
    // not by lottery. The lottery below is unchanged for everyone else.
    var gcPick = null;
    if (!isNamed && mode === "ENGINE" && gcSurfacePool.length && gcForcedLeft > 0) {
      gcPick = pickUnderFloorGc_(ctx, gcSurfacePool, rng);
      if (gcPick) gcForcedLeft--;
    }
    if (!gcPick && !isNamed && mode === "ENGINE" && gcSurfacePool.length && chanceHit(GC_SURFACE_CHANCE)) {
      var gcLocal = [];
      for (var gci = 0; gci < gcSurfacePool.length; gci++) {
        if (neighborhood && gcSurfacePool[gci].nbhd === neighborhood) gcLocal.push(gcSurfacePool[gci]);
      }
      var gcFrom = gcLocal.length ? gcLocal : gcSurfacePool;
      gcPick = gcFrom[Math.floor(rng() * gcFrom.length)];
    }
    if (gcPick) {
      var gcT1 = "swapped stories with " + gcPick.name + " while the line at the corner store crawled";
      var gcT2 = "got roped into helping " + gcPick.name + " haul something heavy up a flight of stairs";
      var gcT3 = "kept running into " + gcPick.name + " this week — the neighborhood kind of coincidence";
      // Weight 12/11/10 (not ~1): the 6% roll above already decided this
      // week crosses a GC name — at base weights the 3 lines drowned in a
      // 40+ entry pool (~8% pick => a tick every ~8 cycles, lottery never
      // draws; C102 sandbox verify S320). At 12+11+10 vs ~40 base mass the
      // offered lines win ~45% of picks => ~1 tick/cycle world-wide.
      if (!gcPick.minor) { // engine.304: a teen is offered only the neutral line
        pool.push(makeEntry(gcT1, mergeTags(["relationship:acquaintance"], calendarTags), 12, false));
        pool.push(makeEntry(gcT2, mergeTags(["relationship:acquaintance"], calendarTags), 11, false));
        gcPendingByText[gcT1] = gcPick;
        gcPendingByText[gcT2] = gcPick;
      }
      pool.push(makeEntry(gcT3, mergeTags(["relationship:acquaintance"], calendarTags), 10, false));
      gcPendingByText[gcT3] = gcPick;
    }
    if (activeArc && chanceHit(0.5)) {
      var arcType = activeArc.type ? ("arcType:" + activeArc.type) : null;
      var arcPhase = activeArc.phase ? ("arcPhase:" + activeArc.phase) : null;
      var arcTagsExtra = [];
      if (arcType) arcTagsExtra.push(arcType);
      if (arcPhase) arcTagsExtra.push(arcPhase);

      // S280 depth-step: arcs carry a human summary at creation ("[Name]'s
      // retirement leaves a void in leadership.") — surface it so the citizen
      // reflects on the actual situation, not "unfolding events". Trailing
      // period stripped so the framing reads clean. Generic pool = fallback.
      var arcSummary = (activeArc.summary ? String(activeArc.summary).trim() : "").replace(/\.$/, "");
      if (arcSummary) {
        pool.push(makeEntry("kept circling back to it during the day — " + arcSummary, mergeTags(mergeTags(["arc:named", "dial:composure:down"], arcTagsExtra), calendarTags), 1.25, false));
        pool.push(makeEntry("weighed where they stand as it develops: " + arcSummary, mergeTags(mergeTags(["arc:named"], arcTagsExtra), calendarTags), 1.2, false));
      }
      for (var ari2 = 0; ari2 < arcPool.length; ari2++) {
        var arEntry = arcPool[ari2];
        pool.push(makeEntry(arEntry.text, mergeTags(mergeTags(arEntry.tags, arcTagsExtra), calendarTags), arcSummary ? 1.0 : 1.2, false));
      }
    }

    // Continuity pool
    if (mem && mem.unresolved) {
      if (mem.unresolved.rivalry && chanceHit(0.5)) {
        pool.push(makeEntry("followed up on an unresolved tension without making it obvious", ["source:continuity", "continuity:rivalry", "dial:composure:down"], 1.25, false));   // engine.350: a tension still carried
      }
      if (mem.unresolved.alliance && chanceHit(0.45)) {
        pool.push(makeEntry("checked in on a quiet agreement that still needs maintenance", ["source:continuity", "continuity:alliance", "dial:sociability:up"], 1.2, false));   // engine.350: tending a tie
      }
      if (mem.unresolved.arc && chanceHit(0.5)) {
        pool.push(makeEntry("took a small step in an ongoing situation—nothing loud, but real", ["source:continuity", "continuity:arc", "dial:drive:up"], 1.25, false));   // engine.350: a step taken
      }
    }

    if (typeof getWeatherEvent_ === "function" && chanceHit(0.25)) {
      var weatherEvent = getWeatherEvent_(ctx, true);
      if (weatherEvent && weatherEvent.text) {
        pool.push(makeEntry(weatherEvent.text, mergeTags(["source:weather"], calendarTags), 1.05, false));
      }
    }

    // engine.70 T-2 (S327): on a transit-disruption cycle, working citizens
    // can draw a commute line — life-state gated up front (a child doesn't
    // commute; the engine.67 hard gate below re-checks via source:occupation's
    // work class). Affected hoods draw harder. No status flips — transit
    // inconveniences, it doesn't hospitalize.
    // engine.290 move 6: the gate (same draw, same odds) now produces the
    // content-ledger flag `transitdisrupted`; the lines are Event_Content_Ledger
    // rows under PoolKey occupation.transit, held to today's one-line mass
    // (transitCommuteMass_). A chaos-train hit this cycle (S.chaosTransit, Phase
    // 4) makes its hood an affected hood even on a cycle with no disruption.
    var trainHoods = transitChaosTrainHoods_(S);
    var inTrainHood = trainHoods.indexOf(neighborhood) >= 0;
    var transitDisruptedHit = !!(S.transitState && (S.transitState.disruptionOngoing || inTrainHood) &&
        lifeState && lifeState.working === 'working' &&
        chanceHit((inTrainHood || (S.transitState.affectedHoods || []).indexOf(neighborhood) >= 0) ? 0.30 : 0.12));

    if (typeof getMediaInfluencedEvent_ === "function" && chanceHit(0.2)) {
      var mediaEvent = getMediaInfluencedEvent_(ctx);
      // engine.409: the game-week lines 'discussed … with coworkers' need a workplace; 'wore team colors to work' needs work
      if (mediaEvent && mediaEvent.text && ((/\bcoworkers?\b/i.test(mediaEvent.text) && !coworkers409) || (/\bto work\b/i.test(mediaEvent.text) && !works409))) mediaEvent = null;
      if (mediaEvent && mediaEvent.text) {
        // engine.350: the line takes the sign of the news climate it was drawn from (mediaFeedbackEngine's own tag)
        var mediaSign = MEDIA_POOL_SIGN_[mediaEvent.tag];
        pool.push(makeEntry(mediaEvent.text, mergeTags(mediaSign ? ["source:media", mediaSign] : ["source:media"], calendarTags), 1.1, false));
      }
    }

    // engine.38 Design A (seams Task 11): content-ledger pool injection —
    // ADDITIVE-ONLY (S289 collision rule: a poolKey never replaces or
    // suppresses a hardcoded pool). Data-gated: empty ledger pushes nothing
    // and consumes no rng, so pre-content cycles replay byte-identical.
    // Eligibility = compiled Conditions vs this citizen's scopes; lines whose
    // fragment slots have zero eligible fragments for this citizen never
    // enter the pool (no raw $SLOT can reach LifeHistory).
    var contentLedger = S.contentLedger;
    if (contentLedger && contentLedger.lineCount) {
      var hoodStateForCond = (S.neighborhoodState && neighborhood) ? S.neighborhoodState[neighborhood] : null;
      var eclEligibleByPool = {}; // engine.79 item 7: per-pool eligible count for THIS citizen (post-cap)
      var memoryScopes = folkMemoryScopes_(folkMemory, popIdNorm, neighborhood, cycle,
        iDialState >= 0 ? row[iDialState] : '', citizenBonds);
      var condScopes = {
        // B.1: personal stamps are null until they exist; hood counts are zero.
        // The evaluator already fails numeric terms on null.
        bereaved: memoryScopes.bereaved,
        charged: memoryScopes.charged,
        defaulted: memoryScopes.defaulted,
        rival: memoryScopes.rival,
        hooddeaths: memoryScopes.hooddeaths,
        hoodcharged: memoryScopes.hoodcharged,
        hoodhospital: memoryScopes.hoodhospital,
        hoodclosed: memoryScopes.hoodclosed,
        wealth: wealthLvl,
        children: kidCount,
        married: maritalLc === "married",
        retired: status === "retired",
        ageband: ageGroup,
        hood: neighborhood,
        season: season,
        displacement: displRisk,
        // engine.67 step 5 (S325): life-state scopes — the ECL library can now
        // aim at who a citizen is. heritage rides Phase-4's cached lagged read
        // (generationalEventsEngine ctx._heritageTierByPop, engine.65 pattern).
        lifestate: lifeState ? lifeState.working : "none",
        band: lifeState ? lifeState.band : ageGroup,
        occupation: occupation,
        employer: (iEmployerBizCond >= 0 ? String(row[iEmployerBizCond] || "").trim() : ""),   // engine.350: blank fails an employer term
        employerclass: (iEmployerBizCond >= 0 ? employerClassOf_(row[iEmployerBizCond]) : ""),   // engine.380: biz / self / untracked / none; no column = blank, fails every term
        clock: mode.toLowerCase(),   // engine.380 R5: engine / game / civic / media; a blank or whitespace cell reads engine (agy F4, :mode)
        tier: tier,
        heritage: (ctx._heritageTierByPop && ctx._heritageTierByPop[String(popId).trim().toUpperCase()]) || "none",
        // engine.68: fame joins the authoring surface (0 below the 25 bar)
        fame: culturalFame,
        culdomain: culturalStatus ? culturalStatus.domain : "",
        // engine.97: numeric age from deriveLifeState_ — null (unusable
        // BirthYear) fails any age term via the missing-data check above.
        age: lifeState ? lifeState.age : null,
        // engine.79 item 4: hood trajectory pair. The trajectory engine
        // writes both columns together, so a blank trajectory means the
        // hood row is unwritten — null momentum then, never the loader's
        // blank-cell 0 (0 would read as maximal decay entrenchment).
        hoodtrend: hoodStateForCond ? hoodStateForCond.trajectory : "",
        momentum: (hoodStateForCond && hoodStateForCond.trajectory) ? hoodStateForCond.trajectoryMomentum : null,
        // research.27 Phase 2.3 (S376): UNDOCKED color scopes.
        // `undocked` gates on an APPROVED feed being loaded for this cycle.
        // The Phase-2 loader LANDED (research.27 2.3 item 4): loadUndockedFeed_
        // is wired as `Phase2-UndockedFeed` at both entry points and fills
        // S.undockedFeedEntries from the Undocked_Feed tab, matching TargetCycle
        // against the running cycle. Proven end-to-end on SANDBOX 0814 at bench
        // C104 (S378): a seeded TargetCycle=104 row put POP-00962 on the pilot
        // index and that citizen drew a source:undocked line, while the
        // TargetCycle=103 row was correctly filtered out. (Do not re-credit a
        // `stepApprove` function — no such function exists; the gate's verb is
        // decide() in scripts/undockedShowGate.js, which writes disk, not
        // summary state.)
        // An unapproved or absent feed must leave the array empty. That
        // is deliberate: the show's color must never appear in a cycle the show
        // did not actually air.
        undocked: !!(S.undockedFeedEntries && S.undockedFeedEntries.length),
        // Personal, not citywide — is THIS citizen flying this cycle.
        undockedpilot: !!(S.undockedPilots &&
          S.undockedPilots[String(popId).trim().toUpperCase()]),
        // Live dials, 0-100. dialBands is already computed above for the
        // participation weighting, so this reuses that cached read rather than
        // re-parsing DialState. No DialState -> dialBands null -> both null,
        // which fails any warmth/drive term while leaving plain `undocked`
        // rows reachable (fail-closed on the dial, not on the whole beat).
        warmth: dialBands ? dialBands.current.warmth : null,
        drive: dialBands ? dialBands.current.drive : null,
        // engine.208: a ledger row can aim at who cares — fandom>=60 (a playoff bar), fandom<40
        // (dragged along). The CURRENT value, as warmth/drive: how they feel this week.
        fandom: dialBands ? dialBands.current.fandom : null,
        // engine.290 move 6: this citizen drew a commute moment this cycle
        transitdisrupted: transitDisruptedHit,
        // the clubs' run this week: a line that states a result waits for a week that has it
        asstreak: clubScopes.asstreak,
        oaksstreak: clubScopes.oaksstreak,
        clubwon: clubScopes.clubwon,
        asseason: clubScopes.asseason,
        asplayed: clubScopes.asplayed,
        oaksplayed: clubScopes.oaksplayed,
        clubplayed: clubScopes.clubplayed,
        // pipeline.125 (builder 2026-12-04: "lines follow the night"): this pilot's night, folded by
        // loadUndockedFeed_. Null for a citizen not flying this Cycle and for a field a blank night nulled —
        // either fails the term closed.
        pilotpoints: undockedNightOf_(popId, "points"),
        pilotcredits: undockedNightOf_(popId, "credits"),
        pilotcontracts: undockedNightOf_(popId, "contracts"),
        // engine.387: last night, from the carried snapshot (never this Cycle's clubScopes), and the citizen's
        // live out-and-about dial (who goes out, who stays in), read as warmth / drive / fandom are
        nightvibe: eclNightScopes_.nightvibe,
        nightvolume: eclNightScopes_.nightvolume,
        nightsafety: eclNightScopes_.nightsafety,
        nightclubplayed: eclNightScopes_.nightclubplayed,
        nightasplayed: eclNightScopes_.nightasplayed,
        nightoaksplayed: eclNightScopes_.nightoaksplayed,
        nightclubphase: eclNightScopes_.nightclubphase,
        outabout: dialBands ? dialBands.current.outabout : null,
        // engine.393: this Cycle's sports phase (one read above) and this citizen's care group (none while off)
        clubphase: eclClubPhase_,
        care: careGrp393
      };
      // engine.387: who this citizen is to last night's places (nightSlotCands_)
      var nightWho = { home: citizenHood || neighborhood || "", travels: !!(dialBands && dialBands.mult.outabout >= 1.15), cell: neighborhood || "" };
      for (var clk in contentLedger.lines) {
        if (!contentLedger.lines.hasOwnProperty(clk)) continue;
        if (clk.indexOf('civicRole.') === 0) continue; // engine.286 T6-5: owned by runCivicRoleEngine_
        if (clk.indexOf('lifeEvent.') === 0) continue; // engine.286 Task 2: owned by the promotion and home dice
        if (clk.indexOf('casino.') === 0) continue; // engine.373: owned by the casino (its own tokens, its own pick)
        if (clk.indexOf('scandal.') === 0) continue; // engine.391: owned by the scandal roll (citizenScandal.js)
        if (clk.indexOf('chaos.') === 0 || clk.indexOf('chaosScene.') === 0) continue; // engine.395: owned by the chaos cars (chaosCarsEngine.js chaosEclPick_)
        if (clk.indexOf('careVisit.') === 0) continue; // engine.404: owned by the small-visit pass (careVisitEngine.js careVisitLine_)
        if (clk.indexOf('mayorVisit.') === 0) continue; // civic.55 T3: owned by the Mayor's visit pass (mayorVisitEngine.js)
        if (clk.indexOf('crime.victim.') === 0) continue; // engine.398: owned by the victim pass (crimeVictimEngine.js crimeVictimLine_)
        var clLines = contentLedger.lines[clk];
        for (var cli = 0; cli < clLines.length; cli++) {
          var clEntry = clLines[cli];
          // S329 (fix-broken sweep): per-cycle ROW draw cap — first telemetry
          // cycle showed one universal skeleton (baseDaily.rehearsal) drawing
          // 359x while 135 eligible rows never drew. A row that has already
          // drawn 40x this cycle stops entering later citizens' pools; the
          // long tail gets the probability mass instead. Soft: hardcoded
          // pools unaffected, cap generous vs ~700 active citizens.
          if ((eclTelemetry.draws[eclRowKey_(clk, clEntry.text)] || 0) >= 40) continue;
          // engine.290 (codex 2026-10-15 §2): a commute row draws only behind the gate,
          // whatever its own Conditions cell says — the flag already means "working, and
          // this citizen drew a commute moment this cycle".
          if (clk === TRANSIT_COMMUTE_POOL && !transitDisruptedHit) continue;
          if (!evalContentConditions_(clEntry.conditions, condScopes)) continue;
          if (!contentSlotsFillable_(clEntry, contentLedger, condScopes, String(popId).trim().toUpperCase())) continue;
          if (clEntry.slots.indexOf("VENUE") >= 0 && !hoodHasSpotFor_(neighborhood, actFromTags_(clEntry.tags))) continue; // cut A2
          // cut A2: a line that names a business (place:<BIZ_ID> on its row) is offered only while that
          // business is on the ledger and not winding down. S.bizOpenIds unset (the business phase failed) → offered.
          if (clEntry.placeId === undefined) clEntry.placeId = rowPlaceId_(clEntry.tags);
          if (clEntry.placeId && clEntry.placeId.indexOf("BIZ-") === 0 && S.bizOpenIds && !S.bizOpenIds[clEntry.placeId]) continue;
          if (clEntry.placeId && clEntry.placeId.indexOf("PRG-") === 0 && loadPlaceTabs_().progLoaded && !placeTabs_.progIds[clEntry.placeId]) continue;
          // $PROGRAM / $CONGREGATION: offered only where there is one to name
          if (clEntry.slots.indexOf("PROGRAM") >= 0 && !hoodPrograms_(neighborhood, progAskFromTags_(clEntry.tags)).length) continue;
          if (clEntry.slots.indexOf("CONGREGATION") >= 0 && !congregationFor_(popId)) continue;
          if (clEntry.slots.indexOf("CONTACT") >= 0 && !hasWith_(popId, citizenBonds, clEntry.tags)) continue; // cut A3: offered only where there is someone to name
          // engine.387: a night slot is offered only where this citizen has a candidate; the list rides the pooled
          // entry (never the shared ledger row), and the compose pick is made from that same list
          var clNightCands = nightSlotCands_(clEntry.slots, clEntry.tags, nightWho, clk === "sports.as" ? "A's" : (clk === "sports.oaks" ? "Oaks" : ""));
          if (clNightCands === null) continue;
          var clTags = clEntry.grain ? mergeTags(clEntry.tags, ["grain:" + clEntry.grain]) : clEntry.tags;
          var clPooled = makeEntry(clEntry.text, mergeTags(clTags, calendarTags), clEntry.weight, false);
          var clShare = contentDialShare_(clEntry.conditions, condScopes);
          if (clShare < 1) clPooled.dialShare = clShare; // engine.349 Task 14: read at the draw (pickWeighted_), after the pool balancing
          clPooled.ledgerLine = clEntry;      // draw-time compose hook
          if (clNightCands) clPooled.nightCands = clNightCands;   // engine.387: this citizen's night candidates
          clPooled.ledgerScopes = condScopes; // fragment eligibility at compose
          clPooled.eclKey = eclRowKey_(clk, clEntry.text); // S329 telemetry identity
          // engine.290: the commute pool is held to one line's mass (transitCommuteMass_),
          // outside the per-PoolKey balancing — its odds are the gate's, not the library's size.
          if (clk === TRANSIT_COMMUTE_POOL) clPooled.transitCommute = true;
          else {
            clPooled.eclPoolKey = clk;      // PoolKey mass-balancing identity
            if (contentLedger.poolWeights) clPooled.eclPoolWeight = contentLedgerPoolWeightOf_(contentLedger.poolWeights, clk);   // engine.393 (a)
          }
          eclTelemetry.eligible[clPooled.eclKey] = (eclTelemetry.eligible[clPooled.eclKey] || 0) + 1;
          eclEligibleByPool[clk] = (eclEligibleByPool[clk] || 0) + clShare; // a part-offered row counts for its share (agy 2026-11-19 §3)
          pool.push(clPooled);
        }
      }

      transitCommuteMass_(pool); // engine.290 move 6

      // engine.79 item 7 (S357): exclusive-pool check. For each World_Config
      // eclExclusivePools entry whose ledger pool reached eclExclusiveMinLines
      // (default 3) eligible lines for this citizen, drop the matching
      // ecl:domain:* hardcoded entries. Counts are post-cap (a capped-out pool
      // falls back to hardcoded — a cap must narrow variety, never null a
      // domain). Missing config key = feature off. No rng consumed either way.
      var eclExclRaw = (ctx.config && ctx.config.eclExclusivePools) ? String(ctx.config.eclExclusivePools) : '';
      if (eclExclRaw) {
        var eclExclMin = (ctx.config && typeof ctx.config.eclExclusiveMinLines === 'number') ? ctx.config.eclExclusiveMinLines : 3;
        var eclDropTags = {};
        var eclAnyDrop = false;
        var eclExclKeys = eclExclRaw.split(',');
        for (var xk = 0; xk < eclExclKeys.length; xk++) {
          var exclPoolKey = eclExclKeys[xk].trim();
          if (!exclPoolKey || !ECL_EXCLUSIVE_DOMAIN_BY_POOL[exclPoolKey]) continue; // unannotated pool: nothing to drop
          if ((eclEligibleByPool[exclPoolKey] || 0) >= eclExclMin) { eclDropTags[ECL_EXCLUSIVE_DOMAIN_BY_POOL[exclPoolKey]] = 1; eclAnyDrop = true; }
        }
        for (var xdi = eclAnyDrop ? pool.length - 1 : -1; xdi >= 0; xdi--) {
          var xTags = pool[xdi].tags || [];
          for (var xti = 0; xti < xTags.length; xti++) {
            if (eclDropTags[xTags[xti]]) { pool.splice(xdi, 1); break; }
          }
        }
      }
    }

    // engine.67 (S325, Mike ruling): impossible content is HARD-GATED. The
    // assembled pool is filtered against the citizen's life-state before any
    // draw — a child never sees work/money/nightlife entries, a non-retiree
    // never sees retirement texture. Classification rides existing source:*
    // tags (eventClassFromTags_); unknown classes stay universal, so this
    // gate only ever NARROWS, never invents eligibility. No rng consumed.
    if (lifeState && typeof isEventEligible_ === 'function') {
      var gatedPool = [];
      for (var gfi = 0; gfi < pool.length; gfi++) {
        var gEntry = pool[gfi];
        if (isEventEligible_(lifeState, eventClassFromTags_(gEntry.tags || []))) gatedPool.push(gEntry);
      }
      pool = gatedPool;
    }

    // engine.393 (c) W3 "Only their own lines": a citizen in hospital, mending or custody (switch on) draws only from
    // their own care.* pools — nothing from this generator if none fits (counted). Narrow-only, after the life-state
    // gate and before the pilot gate (which then finds no show line and leaves the care pool alone). No RNG here.
    if (careGrp393 !== 'none') {
      var carePool = [];
      for (var cpi = 0; cpi < pool.length; cpi++) {
        if (pool[cpi].eclPoolKey && pool[cpi].eclPoolKey.indexOf('care.') === 0) carePool.push(pool[cpi]);
      }
      pool = carePool;
      S.engine393.careNarrowed++;
      if (!pool.length) S.engine393.careEmpty++;
    }

    // research.27 §2.4 (builder ruling): a pilot in this cycle's feed is IN SPACE
    // that cycle — not in Oakland with show-flavoured color. Their week IS the
    // flight, so the ordinary daily pool is not theirs to draw from. Filtered at
    // the same seam as the life-state hard-gate above, and like that gate this
    // only ever NARROWS: it selects from what was already assembled and invents
    // nothing.
    //
    // FAIL-SAFE, deliberately: if the citizen is flying but no show-tagged
    // content survives, the pool is left ALONE rather than emptied — otherwise
    // an unconditional filter would make pilots silently vanish from
    // LifeHistory, a citizen with no week at all, which reads as a bug and
    // erases the very person the show is about.
    //
    // The gate is now LIVE, not inert: 30 source:undocked ECL rows are authored
    // (8 conditioned `undockedpilot` = pilot-POV, 22 general audience color).
    // Bench C104 (S378) confirmed both halves — the pilot drew show content,
    // and ZERO non-pilots drew a pilot-POV row, so the undockedpilot flag
    // gates as designed. Non-pilots drawing audience lines is correct: the
    // broadcast is citywide, only the cockpit is not.
    if (S.undockedPilots && S.undockedPilots[String(popId).trim().toUpperCase()]) {
      // pipeline.125 (builder 2026-12-04: "lines follow the night"; F6): at undockedPilotLinesFromNight = 1 a pilot
      // keeps only the pilot rows (ecl:kind:pilot), which read their own night — never the audience's wager or
      // watch lines. At 0 the cut is the show tag, as before. The dial is read before the citizen loop (above).
      var showTag = undockedPilotLinesDial === 1 ? 'ecl:kind:pilot' : 'source:undocked';
      var showPool = [];
      for (var upi = 0; upi < pool.length; upi++) {
        var upTags = pool[upi].tags || [];
        for (var upt = 0; upt < upTags.length; upt++) {
          if (upTags[upt] === showTag) { showPool.push(pool[upi]); break; }
        }
      }
      if (showPool.length) {
        pool = showPool;
      } else {
        Logger.log('generateCitizensEvents_: ' + popId + ' is flying c' +
          (S.cycle || '?') + ' but no ' + showTag + ' content matched — ' +
          'left on the ordinary pool rather than emitting nothing.');
      }
    }

    if (pool.length === 0) continue;

    // engine.208 C5: a player's sports life is the feed (applyGameNightMoments_) — a GAME-clock
    // citizen never draws a spectator line ("bought a new A's jersey"). Removed before any
    // weighting or draw, hardcoded and ledger entries alike, so no rng is spent on them.
    if (String(mode).toUpperCase() === "GAME") {
      for (var gsi = pool.length - 1; gsi >= 0; gsi--) {
        if ((pool[gsi].tags || []).indexOf("source:sports") >= 0) pool.splice(gsi, 1);
      }
      if (pool.length === 0) continue;
    }

    // v2.7: Apply archetype weights to pool entries
    if (traitProfile) {
      for (var awi = 0; awi < pool.length; awi++) {
        var awEntry = pool[awi];
        var awTags = awEntry.tags || [];
        if (spotTag_(awTags)) continue; // engine.214 Cut C: one weight for every spot fact — a business name is not a trait word
        var weightMod = 1.0;

        // Check tags for category matches and apply archetype weights
        for (var awti = 0; awti < awTags.length; awti++) {
          var awTag = awTags[awti];
          if (awTag.indexOf('relationship:alliance') >= 0 || awTag === 'Alliance') weightMod *= archetypeWeights.alliance;
          else if (awTag.indexOf('relationship:rivalry') >= 0 || awTag === 'Rivalry') weightMod *= archetypeWeights.rivalry;
          else if (awTag.indexOf('source:neighborhood') >= 0 || awTag === 'Neighborhood') weightMod *= archetypeWeights.neighborhood;
          else if (awTag.indexOf('source:occupation') >= 0 || awTag === 'Work') weightMod *= archetypeWeights.work;
          else if (awTag.indexOf('source:continuity') >= 0) weightMod *= archetypeWeights.continuity;
        }

        // Trait-based weight adjustments from profile
        var traits = traitProfile.traits || {};
        if (traits.social >= 0.6 && awEntry.text.indexOf('coordinated') >= 0) weightMod *= 1.15;
        if (traits.reflective >= 0.6 && awEntry.text.indexOf('noticed') >= 0) weightMod *= 1.15;
        if (traits.driven >= 0.6 && awEntry.text.indexOf('work') >= 0) weightMod *= 1.15;

        awEntry.weight = (awEntry.weight || 1) * weightMod;
      }
    }

    // engine.32 T5 — dial bands bias WHICH events a citizen draws (pool-entry
    // weights by category, 0.5..1.5 each). Authoritative DialState, not the
    // TraitProfile face. Stacks with archetype weights; null -> no bias.
    if (dialBands) {
      var dm = dialBands.mult;
      for (var dwi = 0; dwi < pool.length; dwi++) {
        var dwEntry = pool[dwi];
        var dwTags = dwEntry.tags || [];
        var dwMod = 1.0;
        var dwReact = false;
        for (var dwti = 0; dwti < dwTags.length; dwti++) {
          var dwTag = dwTags[dwti];
          if (dwTag.indexOf('react:') === 0) { dwMod *= hoodReactionMult_(dwTag, dm); dwReact = true; } // engine.214 8a Cut B
          else if (dwTag.indexOf('relationship:') === 0) dwMod *= dm.sociability;
          else if (dwTag === 'source:occupation') dwMod *= dm.drive;
          else if (dwTag === 'source:neighborhood' || dwTag === 'source:prevEvening') dwMod *= dm.outabout;
          else if (dwTag === 'source:sports') dwMod *= dm.fandom; // engine.208: fandom is the selector (plan §4) — was outabout
          else if (dwTag === 'source:firstFriday' || dwTag === 'source:holiday' || dwTag === 'source:creationDay') dwMod *= dm.outabout;
          else if (dwTag === 'source:continuity') dwMod *= dm.composure < 1 ? (2 - dm.composure) : 1; // low composure dwells on unresolved tension
          else if (dwTag === 'evening:cityEventAttend') dwMod *= dm.sociability; // engine.32 T8 — attending stacks sociability on top of prevEvening's outabout
          // engine.356: a night in is the homebody's line — cancel source:prevEvening's ×outabout and weight by
          // its inverse (mult band 0.5..1.5, so 2 − outabout is 1.5..0.5); the sports show goes by the fan dial.
          else if (dwTag === 'evening:watched') dwMod *= (dm.outabout > 0 ? (2 - dm.outabout) / dm.outabout : 1);
          else if (dwTag === 'evening:watchedSports') dwMod *= (dm.outabout > 0 ? dm.fandom / dm.outabout : 1);
          else if (dwTag === 'source:fame') dwMod *= dm.sociability; // engine.32 T3 — sociable citizens lean into recognition
        }
        if (dwMod !== 1.0) dwEntry.weight = (dwEntry.weight || 1) * dwMod;
        if (dwReact && dwEntry.weight > 6) dwEntry.weight = 6; // engine.214 8a Cut B: a reaction never outweighs the state pool's cap
      }
    }

    // engine.94 Task 3: grief biases the already-built ordinary pool once per
    // semantic family. Multi-tag entries cannot accidentally square a weight.
    if (griefState) applyGriefPoolWeights_(pool, griefConfig);

    // v2.7: Continuity penalty - reduce weight if TopTags overlap with recent primary tags
    if (traitProfile && traitProfile.topTags && mem && mem.recentPrimary) {
      var topTags = traitProfile.topTags;
      var recentPri = mem.recentPrimary;
      for (var cpi = 0; cpi < pool.length; cpi++) {
        var cpEntry = pool[cpi];
        var cpTags = cpEntry.tags || [];
        for (var cpti = 0; cpti < cpTags.length; cpti++) {
          var cpTag = cpTags[cpti];
          // If this tag is both in TopTags AND in recent primary, penalize slightly
          if (topTags.indexOf(cpTag) >= 0 && recentPri.indexOf(cpTag) >= 0) {
            cpEntry.weight = (cpEntry.weight || 1) * 0.85;
          }
        }
      }
    }

    // engine.94 Task 3: one reserved grief response may replace the first
    // ordinary draw. It is rolled only for an active, participating citizen and
    // is capped structurally at one per Cycle; the probability lives in config.
    var reservedGriefEntry = null;
    if (griefState && chanceHit(griefConfig.responseChance)) {
      var griefDef = GRIEF_RESPONSE_POOL_[Math.floor(roll() * GRIEF_RESPONSE_POOL_.length)];
      reservedGriefEntry = makeEntry(griefDef.text, mergeTags(griefDef.tags, calendarTags), 1, false);
    }
    if (careGrp393 !== 'none') reservedGriefEntry = null;   // engine.393 W3: in care, only their own lines (the roll is taken; an empty care pool left above, before it)

    // engine.38 A1-cont (S277): emit a random 1..N atmospheric events for this
    // citizen (was exactly 1). cycleSeen hard-blocks duplicate text within the
    // cycle (the soft >=6 fallback below re-admits mem.recentTexts but never
    // cycleSeen). Pulse fires once per citizen (ev===0, below) so volume scaling
    // leaves the neighborhood-metric grain unchanged. Body indentation is left
    // at the original level to keep this a minimal, reviewable diff.
    var eventCount = 1 + Math.floor(roll() * ATMOSPHERIC_MAX_EVENTS); // 1..N
    var bondCalls = bondCallsFor_(popId, citizenBonds);   // engine.356: the moments this citizen's bonds call, on top
    if (careGrp393 !== 'none') bondCalls = [];   // engine.393 W3/W4: no bond moment while in care (the calls are rolled first)
    var cycleSeen = (mirroredSeen_[popIdNorm] || []).slice();   // a moment already on this record from someone else's week is not drawn again
    var emittedAny = false;
    for (var ev = 0; ev < eventCount + bondCalls.length; ev++) {
    var bondCall = ev >= eventCount ? bondCalls[ev - eventCount] : null;
    // Filter out recently repeated content
    var filtered = [];
    var recent = mem ? mem.recentTexts : [];
    for (var fi = 0; fi < pool.length; fi++) {
      var pe = pool[fi];
      var nrm = normText_(pe.text);
      if (cycleSeen.indexOf(nrm) >= 0) continue; // hard: never repeat within a cycle
      var seen = false;
      for (var ri2 = 0; ri2 < recent.length; ri2++) {
        if (recent[ri2] === nrm) { seen = true; break; }
      }
      if (!seen) filtered.push(pe);
    }
    var usePool = filtered.length >= 6 ? filtered : pool;
    // Apply the hard within-cycle exclusion to the fallback pool too, so a draw
    // from the full pool can't repeat an already-emitted line this cycle.
    if (filtered.length < 6) {
      var hardPool = [];
      for (var hpi = 0; hpi < usePool.length; hpi++) {
        if (cycleSeen.indexOf(normText_(usePool[hpi].text)) < 0) hardPool.push(usePool[hpi]);
      }
      usePool = hardPool;
    }
    if (!usePool.length && !reservedGriefEntry && !bondCall) { ev = eventCount - 1; continue; } // nothing fresh left to say this cycle — the bonds' calls still run

    var entry = null;
    if (bondCall) {
      if ((bmCount_[popIdNorm] || 0) >= BM_MAX || (bmCount_[bondCall.popId] || 0) >= BM_MAX) continue; // the week is full, theirs or the other's
      entry = bondLineFor_(pool, bondCall.kind, cycleSeen, loadWithIdx_().minor[bondCall.popId] ? bondCall.popId : '');
      if (!entry) continue; // no line of that kind this citizen can draw — the call goes unanswered
    } else if (reservedGriefEntry) {
      entry = reservedGriefEntry;
      reservedGriefEntry = null;
    } else {
      // PoolKey is a draw bucket, not just an authoring label. Preserve the
      // ledger's total effective mass after trait/dial/continuity modifiers,
      // but divide that mass evenly across eligible ledger PoolKeys.
      balanceContentLedgerPoolWeights_(usePool);
      entry = pickWeighted_(usePool);
    }
    var pick = entry.text;
    var tags = entry.tags.slice();

    var chosenVenue = "";
    var chosenInstitution = "";
    // cut A3: the second person is picked only when the drawn line names one (below).
    var contact = { name: "someone familiar", popId: "" };
    var withNamed = false;

    // engine.38 Design A (seams Task 11): drawn ledger line — fill fragment
    // slots (weighted, ctx.rng) + entity slots (code-side resolvers mirroring
    // the template-fallback branch). Composer matches pool house style
    // (lowercase clause, no terminal punctuation — S289 build note: the plan's
    // capitalize+period rule assumed standalone sentences; existing pool lines
    // are clauses, so ledger lines follow the same convention). Null compose =
    // drop this emit slot, never raw $SLOT into LifeHistory.
    if (entry.ledgerLine) {
      var clVenue = "", clUsedContact = false, clWantsPilot = false, clWantsRole = false;
      var clProgram = null, clCongregation = null;
      var clSlots = entry.ledgerLine.slots || [];
      for (var cls = 0; cls < clSlots.length; cls++) {
        if (clSlots[cls] === "VENUE") clVenue = pickVenue_(neighborhood, popId, actFromTags_(tags)) || (mem && mem.lastVenue) || "";
        else if (clSlots[cls] === "CONTACT") { clUsedContact = true; contact = bondCall || pickWith_(popId, citizenBonds, tags) || { name: "", popId: "" }; }
        else if (clSlots[cls] === "PROGRAM") {
          var clProgs = hoodPrograms_(neighborhood, progAskFromTags_(tags));
          if (clProgs.length) clProgram = clProgs[Math.floor(roll() * clProgs.length)];
        }
        else if (clSlots[cls] === "CONGREGATION") clCongregation = congregationFor_(popId);
        else if (clSlots[cls] === "PILOT") clWantsPilot = true;
        else if (clSlots[cls] === "PILOTROLE") { clWantsPilot = true; clWantsRole = true; }
      }
      // engine.291: resolve the pilot only when the drawn line names one (lazy — a
      // line without the slot costs no roll). One pilot per line, equal weight over
      // the cycle's distinct airing pilots, so $PILOT and $PILOTROLE in the same
      // line are the same person. Name from the ledger; the feed's Holder is the
      // fallback. Empty -> composeContentLine_ returns null -> the slot is dropped.
      var clPilotName = "", clPilotRole = "";
      if (clWantsPilot && undockedAiringPilots.length) {
        // The show pool is `undocked`-gated, so a pilot draws audience rows too — never
        // about themselves. The DSL has no negation, so the engine drops the citizen's
        // own POPID; a sole pilot's token row then compose-nulls (rare, and right).
        var clSelf = String(popId).trim().toUpperCase();
        var clPilotPool = clWantsRole ? undockedAiringPilotsWithRole : undockedAiringPilots; // a $PILOTROLE line needs a job to name
        var clPilotOpts = [];
        for (var cpo = 0; cpo < clPilotPool.length; cpo++) {
          if (clPilotPool[cpo] !== clSelf) clPilotOpts.push({ pop: clPilotPool[cpo], weight: 1 });
        }
        if (clPilotOpts.length) {
          var clPilotPop = pickWeighted_(clPilotOpts).pop;
          clPilotName = nameByPop[clPilotPop] || "";
          if (!clPilotName) {
            var clFeed = S.undockedFeedEntries || [];
            for (var cfh = 0; cfh < clFeed.length; cfh++) {
              if (String(clFeed[cfh].popId || "").trim().toUpperCase() === clPilotPop && clFeed[cfh].holder) { clPilotName = clFeed[cfh].holder; break; }
            }
          }
          clPilotRole = pilotRoleText_(roleByPop[clPilotPop]);
        }
      }
      // engine.387: one pick per night kind, a roll() over this citizen's own candidates (bound at injection)
      var clNight = {};
      if (entry.nightCands) {
        for (var nck in entry.nightCands) {
          if (!entry.nightCands.hasOwnProperty(nck)) continue;
          var ncl = entry.nightCands[nck];
          clNight[nck] = (nck === 'homehood') ? ncl[0] : ncl[Math.floor(roll() * ncl.length)];
        }
      }
      var composedText = composeContentLine_(entry.ledgerLine, S.contentLedger, {
        NIGHTSPOT: clNight.spot ? clNight.spot.name : "",
        NIGHTSPOTHOOD: clNight.spot ? clNight.spot.neighborhood : "",
        RESTAURANT: clNight.restaurant ? clNight.restaurant.name : "",
        CITYEVENT: clNight.event ? clNight.event.name : "",
        CITYEVENTHOOD: clNight.event ? clNight.event.neighborhood : "",
        SHOW: clNight.show || "",
        HOTSPOT: clNight.hotspot || "",
        HOMEHOOD: clNight.homehood || "",
        BROADCAST: clNight.broadcast || "",
        GAMEBAR: clNight.gamebar ? clNight.gamebar.name : "",
        VENUE: clVenue,
        INSTITUTION: pickInstitution_(neighborhood) || "a local office",
        CONTACT: clUsedContact ? contact.name : "", // nobody to name → compose null, the slot is dropped
        PILOT: clPilotName,
        PILOTROLE: clPilotRole,
        LEADER: undockedLeaderName,
        PROGRAM: clProgram ? clProgram.name : "",
        CONGREGATION: clCongregation ? clCongregation.name : "",
        EMPLOYER: employerNameOf_(entry.ledgerScopes && entry.ledgerScopes.employer) // engine.380
      }, entry.ledgerScopes);
      if (composedText === null) {
        if (entry.eclKey) eclTelemetry.composeNull[entry.eclKey] = (eclTelemetry.composeNull[entry.eclKey] || 0) + 1;
        continue; // unfillable at draw — drop the emit slot
      }
      // Rendered-line hard dedup (plan §Composer): the pool filter compares
      // SKELETON text, but cycleSeen stores RENDERED text — same skeleton +
      // same fragment draw would otherwise slip the within-cycle block.
      if (cycleSeen.indexOf(normText_(composedText)) >= 0) continue;
      pick = composedText;
      // S329 telemetry: a draw is counted only once it survives compose AND
      // the rendered dedup — i.e. it actually reaches LifeHistory.
      if (entry.eclKey) eclTelemetry.draws[entry.eclKey] = (eclTelemetry.draws[entry.eclKey] || 0) + 1;
      if (clVenue) { chosenVenue = clVenue; tags = placeTags_(mergeTags(tags, ["venue:local"]), clVenue); }
      if (clUsedContact && contact.popId) { tags = withTags_(tags, contact); withNamed = true; }
      if (clProgram) tags = mergeTags(tags, ["place:" + clProgram.id]);
      if (clCongregation && clCongregation.bizId) tags = mergeTags(tags, ["place:" + clCongregation.bizId]);
      // engine.387: place: only when the line names the business; nh: for the hood a night place sits in
      var clNightSlots = entry.ledgerLine.slots || [];
      if (clNight.spot) {
        if (clNightSlots.indexOf("NIGHTSPOT") >= 0 && clNight.spot.bizId) tags = mergeTags(tags, ["place:" + clNight.spot.bizId]);
        if (clNight.spot.neighborhood) tags = mergeTags(tags, ["nh:" + clNight.spot.neighborhood]);
      }
      if (clNight.restaurant) {
        if (clNight.restaurant.bizId) tags = mergeTags(tags, ["place:" + clNight.restaurant.bizId]);
        if (clNight.restaurant.neighborhood) tags = mergeTags(tags, ["nh:" + clNight.restaurant.neighborhood]);
      }
      if (clNight.event && clNight.event.neighborhood) tags = mergeTags(tags, ["nh:" + clNight.event.neighborhood]);
      if (clNight.gamebar) tags = mergeTags(tags, ["place:" + clNight.gamebar.bizId]);   // the bar the line names
    }

    if (entry.template) {
      contact = pickWith_(popId, citizenBonds, tags) || contact; // cut A3: a bonded person, or the vague "someone familiar"
      // v2.7: Use tone-aware template slotter if cooldown allows
      if (canUseTemplate_(popId) && traitProfile) {
        var slotted = buildTemplateEvent_(popId, neighborhood, contact, traitProfile, nhQoL);
        pick = slotted.text;
        tags = mergeTags(tags, slotted.tags);
        markTemplateUsed_(popId);
        chosenVenue = "local"; // for memory tracking
      } else {
        // Fallback to simple template rendering
        chosenVenue = pickVenue_(neighborhood, popId) || (mem && mem.lastVenue) || "";
        chosenInstitution = pickInstitution_(neighborhood);

        pick = renderTemplate_(pick, {
          VENUE: chosenVenue,
          INSTITUTION: chosenInstitution,
          CONTACT: contact.name || "someone familiar"
        });

        tags = mergeTags(tags, ["source:template"]);
      }
      // cut A3: the person rides the line only when the line names them — three of five beats have no $CONTACT
      if (contact.popId && contact.name && pick.indexOf(contact.name) >= 0) { tags = withTags_(tags, contact); withNamed = true; }
      // place: only when the line names the place — "stopped by $INSTITUTION …" has no $VENUE.
      if (chosenVenue) tags = placeTags_(mergeTags(tags, ["venue:local"]), pick.indexOf(chosenVenue) >= 0 ? chosenVenue : null);
    }
    // engine.356 cut A2: the flat 12% " near <place>" tail is gone — it glued a place onto whatever
    // the line said ("… is making waves near a bench"). A place reaches a line through its own
    // $VENUE, a place:<BIZ_ID> the line's row carries, or place:employer below.

    // cut A3 (agy 2026-11-24 §3): a line that named nobody keeps no with: ask and no place:their-home.
    if (!withNamed) {
      var wnKeep = [];
      for (var wn = 0; wn < tags.length; wn++) {
        if (String(tags[wn]).indexOf("with:") !== 0 && tags[wn] !== "place:their-home") wnKeep.push(tags[wn]);
      }
      if (wnKeep.length !== tags.length) tags = wnKeep;
    }

    // Cut A2: a line at the citizen's own workplace (place:employer on its row) carries the
    // employer's id; a citizen with no employer on the ledger carries no place.
    var empAt = tags.indexOf("place:employer");
    if (empAt >= 0) {
      var empBiz = iEmployerBizCond >= 0 ? String(row[iEmployerBizCond] || "").trim() : "";
      tags = tags.slice();
      // EmployerBizId also holds SELF_EMPLOYED / UNTRACKED / SPORTS_OTHER — not places (agy 2026-11-24 §1)
      if (/^BIZ-/.test(empBiz)) tags[empAt] = "place:" + empBiz; else tags.splice(empAt, 1);
    }

    // A faith line with no congregation in its words (place:congregation on its row) is at the citizen's
    // own; a non-member, or a congregation that is not on Business_Ledger, carries no place.
    var conAt = tags.indexOf("place:congregation");
    if (conAt >= 0) {
      var conOrg = congregationFor_(popId);
      tags = tags.slice();
      if (conOrg && conOrg.bizId) tags[conAt] = "place:" + conOrg.bizId; else tags.splice(conAt, 1);
    }

    if (tags.indexOf("relationship:rivalry") >= 0 && hasRivalry && chanceHit(0.3)) {
      pick += " [rivalry active]";
      tags = mergeTags(tags, ["rivalry:active"]);
    }

    var hasArcTypeTag = false;
    for (var ati = 0; ati < tags.length; ati++) {
      if (tags[ati].indexOf("arcType:") === 0) { hasArcTypeTag = true; break; }
    }
    if (hasArcTypeTag && activeArc) {
      pick += " [" + activeArc.type + " arc]";
    }

    // engine.299 (codex 2026-10-18 F3): the primary tag and the admission guard run HERE, before the bias
    // intent, the FAME_WATCH hook, the ripple and the context-tag merge (qol/hotspot/archetype) below.
    var primaryTag = primaryFromTags(tags);
    // engine.208 C5: a drawn A's / Oaks ledger line in a week that team has a signed result is the
    // week as this citizen caught it — its tag, not a plain Sports day. Only the exact team pools;
    // citywide / hood / hardcoded sports lines stay plain (no team guessed from prose).
    var sportsLineTeam = entry.eclPoolKey === "sports.as" ? "A's" : (entry.eclPoolKey === "sports.oaks" ? "Oaks" : "");
    if (sportsLineTeam && S.sportsWeek && S.sportsWeek[sportsLineTeam] &&
        SPORTS_WEEK_TAG_[S.sportsWeek[sportsLineTeam].cls]) {
      primaryTag = SPORTS_WEEK_TAG_[S.sportsWeek[sportsLineTeam].cls];
    }
    // engine.299 (builder 2026-10-18): every event that fires moves a dial. ADMISSION FIRST (codex
    // 2026-10-18 F3): the line is graded or dropped here, before the bias intent, the FAME_WATCH hook and
    // the ripple — a dropped line has no consequences. The sign is read from the entry's own tags, before
    // the citizen/hood context tags (qol:, hotspot:, archetype:) are merged in below (codex F1). The kind
    // stays the record's vocabulary (pulse, dedupe memory); the written tag is the graded form when the
    // kind alone moves nothing; a line that moves nothing is not written.
    var lineKind = primaryTag;
    if (GRADED_ONLY_KIND_[primaryTag] === true || gradedOnlyBySource_(tags) || kindMovesNothing_(primaryTag, pick)) {   // engine.350: Work is never written bare
      var gradedTag = gradedTagFor_(primaryTag, tags);
      if (!gradedTag) {
        S.engine299 = S.engine299 || { noDial: 0, noDialBySource: {} };
        S.engine299.noDial++;
        var srcTag = "";
        for (var sti = 0; sti < tags.length; sti++) { if (tags[sti].indexOf("source:") === 0) { srcTag = tags[sti]; break; } }
        var srcKey = srcTag || ("kind:" + primaryTag);
        S.engine299.noDialBySource[srcKey] = (S.engine299.noDialBySource[srcKey] || 0) + 1;
        continue;
      }
      primaryTag = gradedTag;
    }

    // engine.38 B1 (S283): opinion DRAWN -> intent. Fires only when a bias
    // line is actually selected as the citizen's event — pooled-but-not-drawn
    // leaves no trace. S.biasIntents {popId: [{t,s,o}]} is a cycle-scoped
    // tally (dies with ctx.summary); the Phase-9 compressor drains it into
    // MemoryRegisters.biases same-cycle (Phase5 precedes Phase9, verified
    // both entry points).
    var biasTarget = "", biasSignVal = 0;
    for (var bti = 0; bti < tags.length; bti++) {
      if (tags[bti].indexOf("biasTarget:") === 0) biasTarget = tags[bti].slice(11);
      else if (tags[bti].indexOf("biasSign:") === 0) biasSignVal = Number(tags[bti].slice(9)) || 0;
    }
    if (biasTarget && biasSignVal) {
      if (!S.biasIntents) S.biasIntents = {};
      if (!S.biasIntents[popId]) S.biasIntents[popId] = [];
      S.biasIntents[popId].push({ t: biasTarget, s: biasSignVal, o: "source:bias|c" + cycle });
    }

    // engine.67 step 9b (S325): faith exposure — a DRAWN faith line is lived
    // exposure; bondEngine's processFaithJoins_ rolls the join dice same
    // cycle (Phase5-Bonds runs after Phase5-CitizenEvents). Repeated exposure
    // IS the growth path — no counter, no storage, just more dice.
    if (tags.indexOf("source:faith") >= 0) {
      if (!S.faithExposures) S.faithExposures = [];
      S.faithExposures.push({ popId: String(popId), hood: neighborhood });
    }

    // engine.68 (S325, Mike doctrine: fame is its own attention). A famous
    // citizen's lived week seeds MEDIA attention — a FAME_WATCH hook the
    // newsroom sees, scaled by how famous (25->6%, 40+->10% per active week).
    // Once per citizen per cycle (ev===0), only on weeks they actually lived.
    if (ev === 0 && culturalFame >= 25 && chanceHit(Math.min(0.10, culturalFame / 400))) {
      if (!S.storyHooks) S.storyHooks = [];
      S.storyHooks.push({
        hookType: 'FAME_WATCH', severity: 3, priority: 3,
        description: (((row[iFirst] || '') + ' ' + (row[iLast] || '')).trim()) + ' — the city is watching: ' + pick,
        cycleGenerated: cycle, neighborhood: neighborhood, domain: 'CULTURE', text: pick
      });
      // V2-5 (S326): a FAME_WATCH fire enters the story surface — a citizen
      // the city is watching IS a story (solo-major 0.05).
      if (typeof recordRipple_ === 'function') {
        recordRipple_(ctx, {
          causeType: 'fame-event',
          causeId: String(popId),
          causeDetail: (((row[iFirst] || '') + ' ' + (row[iLast] || '')).trim()) + ' — the city is watching: ' + pick,
          effectType: 'fame-rise',
          targetScope: 'citizen',
          targetIds: [String(popId)],
          neighborhood: neighborhood || '',
          magnitude: 0.05,
          duration: 1,
          sourceEngine: 'generateCitizensEvents'
        });
      }
    }

    if (occupation) tags = mergeTags(tags, ["occupation:" + occupation]);
    if (ageGroup) tags = mergeTags(tags, ["ageGroup:" + ageGroup]);
    if (neighborhood) tags = mergeTags(tags, ["neighborhood:" + neighborhood]);
    tags = mergeTags(tags, ["tier:" + tier]);

    // v2.6: Add QoL tag
    if (nhQoL <= 0.35) tags = mergeTags(tags, ["qol:low"]);
    else if (nhQoL >= 0.65) tags = mergeTags(tags, ["qol:high"]);
    if (isHotspot) tags = mergeTags(tags, ["hotspot:true"]);

    // v2.7: Add archetype tag
    if (archetype && archetype !== 'Drifter') tags = mergeTags(tags, ["archetype:" + archetype]);

    // engine.201b hood retag (ActivityExpanded / ActivityContracted / StreetsGuarded) REMOVED S451
    // (builder ruling 2026-09-13: dials follow EVENTS — never retag texture to move a dial).
    // engine.356 cut A4: the part of the day, set once the line is admitted and before the tag string and
    // the twin are written — both records carry the same part. The other person counts toward the pick
    // only when the row puts the moment on their record too.
    tags = whenTagged_(popIdNorm, (withNamed && contact.popId && tags.indexOf("shared:both") >= 0) ? contact.popId : '', tags, pick);
    var tagString = [primaryTag].concat(tags).join("|");

    var stamp = inWorldStamp_(ctx);
    var existing = row[iLife] ? row[iLife].toString() : "";
    var line = stamp + " — [" + primaryTag + "] " + pick;

    // engine.58 (S320): a picked GC-surfacing line ticks that GC's emergence
    // count — the mention happened in a real citizen's week.
    if (gcPendingByText[pick]) {
      var gcHit = gcPendingByText[pick];
      if (!gcIncrements[gcHit.sheetRow]) gcIncrements[gcHit.sheetRow] = { entry: gcHit, add: 0, contexts: [] };
      gcIncrements[gcHit.sheetRow].add += 1;
      // engine.59: namer ROSTER, not last-writer — promotion seeds bonds from it
      gcIncrements[gcHit.sheetRow].contexts.push("Named in " + ((row[iFirst] || '') + ' ' + (row[iLast] || '')).trim() + "'s week, " + stamp);
    }

    row[iLife] = existing ? existing + "\n" + line : line;
    row[iLastU] = stamp;  // infrastructure.22: in-world, not wall-clock

    if (lifeLog) {
      logRows.push([
        ctx.now,
        row[iPopID],
        ((row[iFirst] || '') + ' ' + (row[iLast] || '')).trim(),
        tagString,
        pick,
        neighborhood,
        cycle
      ].concat(lifeLogEdgeCells_(tags)));   // cut A5: PlaceId, WithPopId
    }

    rows[r] = row;

    // engine.33 — emit-time neighborhood pulse (public-footprint events move
    // neighborhood metrics; fold at phase08 v3NeighborhoodWriter).
    // engine.38 A1-cont (S277): pulse ONCE per citizen (ev===0). recordPulse_
    // writes neighborhood sentiment/crime/vitality; firing it per-draw would
    // scale those metrics with texture volume and confound the live G-EC33
    // uniformity watch + the engine.38 convergence concern. Once-per-citizen
    // holds the metric grain at exactly today's rate.
    // engine.305: the pulse follows the written line's grade — a Neighborhood line graded Down
    // pulses Neighborhood-Down (pulseKindForLine_, same file as recordPulse_).
    // engine.214 Cut C: keyed by the parent hood (citizenHood) — a child-area cell's pulse reached no writer.
    if (ev === 0 && typeof recordPulse_ === 'function') recordPulse_(S, citizenHood, pulseKindForLine_(lineKind, primaryTag), tags, pick);

    // engine.47 Hop 4: attribution — this citizen actually drew tonight's game.
    // engine.331 (codex re-review F2): once per citizen — the Ripple counts citizen days, not lines
    // engine.387: per club — the line's club: tag, else its A's / Oaks PoolKey; a game-night line naming no club
    // is no club's night and joins no ripple
    if (tags.indexOf("gameNight") >= 0) {
      var gnDrawnClub = sportsLineTeam;
      for (var gdt = 0; gdt < tags.length; gdt++) if (String(tags[gdt]).indexOf("club:") === 0) { gnDrawnClub = String(tags[gdt]).slice(5); break; }
      if (gnDrawnClub) {
        var gnDrawnList = gameNightDrawn[gnDrawnClub] || (gameNightDrawn[gnDrawnClub] = []);
        if (gnDrawnList.indexOf(String(popId)) < 0) gnDrawnList.push(String(popId));
      }
    }

    remember(popId, lineKind, pick, chosenVenue, neighborhood, contact && contact.name, tags);

    // ENGINE_REPAIR Row 33 (S301): publish this cycle's event citizens.
    // Phase5-Bonds (moved after this engine) builds its active-citizen pool
    // from S.citizenEvents — which had NO producer anywhere, so bond
    // detection exited on an empty pool every cycle since landing.
    S.citizenEvents = S.citizenEvents || [];
    S.citizenEvents.push({
      popId: String(popId),
      citizenName: citizenName_(popId),
      text: pick,
      tag: primaryTag,
      neighborhood: neighborhood || ''
    });

    // engine.356: a line that named its person is a shared moment — handed to Phase5-Bonds (which runs
    // after this engine and sees nothing else of who a line was with), and, when the line's row says the
    // same sentence is true of the other person (shared:both), written on their record too.
    if (withNamed && contact.popId) {
      if (!S.sharedMoments) S.sharedMoments = [];
      if (bondCall) { bmCount_[popIdNorm] = (bmCount_[popIdNorm] || 0) + 1; bmCount_[contact.popId] = (bmCount_[contact.popId] || 0) + 1; }
      S.sharedMoments.push({ a: popIdNorm, b: contact.popId, kind: contact.kind || '', bondType: contact.bondType || '', called: !!bondCall, both: tags.indexOf("shared:both") >= 0 });
      if (tags.indexOf("shared:both") >= 0) mirrorShared_(contact, popIdNorm, pick, primaryTag, tags, stamp);
    }

    cycleSeen.push(normText_(pick));
    // Ledger lines: also block the SKELETON within-cycle (S289 C102 rehearsal:
    // 201 citizens drew the same skeleton twice with different fragments —
    // the pool filter compares skeleton text, so rendered-only dedup can't
    // stop a re-draw). One skeleton per citizen per cycle.
    if (entry.ledgerLine) cycleSeen.push(normText_(entry.ledgerLine.text));
    S.eventsGenerated = (S.eventsGenerated || 0) + 1;
    emittedAny = true;
    } // end 1..N atmospheric emit loop

    if (emittedAny) {
      activeSetObj[popId] = true;
      count++;
    }
  }

  // Phase 42 §5.6: flip ctx.ledger.dirty; consolidated commit at Phase 10.
  if (count > 0) {
    ctx.ledger.dirty = true;
  }

  if (lifeLog && logRows.length) {
    var startRow = lifeLog.getLastRow() + 1;
    lifeLog.getRange(startRow, 1, logRows.length, logRows[0].length).setValues(logRows);
  }

  // engine.58 (S320): batched GC emergence writes — one write per surfaced GC
  // row (this file is a documented Phase-5 direct writer, engine.md SL-writers
  // class). Promotion at threshold happens at the Phase-5 advancement
  // checkpoint (checkEmergencePromotions_), not here.
  if (gcSurfaceSheet && gsE >= 0) {
    for (var gwKey in gcIncrements) {
      var gw = gcIncrements[gwKey];
      // engine.66d (S324 CORRECTION): the tick is RESTORED. A GC citizen
      // named in an on-camera citizen's week is LIVING — these crossings are
      // the Tier-5 road to the ledger (engine.58, Mike-ruled S320: 3 namings
      // = a row). The S324 removal froze every GC dream; that was wrong.
      gcSurfaceSheet.getRange(gw.entry.sheetRow, gsE + 1).setValue(gw.entry.count + gw.add);
      if (gsC >= 0 && gw.contexts.length) {
        // engine.59: accumulate the namer roster — keep any non-namer origin
        // note (intake context) + the last 5 'Named in' entries.
        var parts = (gw.entry.ctx0 ? gw.entry.ctx0.split('; ') : []).concat(gw.contexts);
        var origin = parts.filter(function(p) { return p.indexOf('Named in ') !== 0; });
        // dedupe by namer NAME (repeat encounters tick the count but list once)
        var seenNamer = {};
        var namers = parts.filter(function(p) {
          var nm = (p.match(/Named in (.+?)'s week/) || [])[1];
          if (!nm || seenNamer[nm]) return false;
          seenNamer[nm] = true;
          return true;
        }).slice(-5);
        var roster = origin.slice(0, 1).concat(namers).join('; ').slice(0, 400);
        gcSurfaceSheet.getRange(gw.entry.sheetRow, gsC + 1).setValue(roster);
      }
    }
  }

  // engine.47 Hop 4: one Ripple row — the game reached these citizens' days.
  // Same call shape as applyGameNightMoments_ (S296, shipped tested).
  // engine.387: one per club that played and reached anyone, each with its own game row's streak and only its
  // own club's citizens.
  for (var gnr = 0; gnr < gnGames.length && typeof recordRipple_ === 'function'; gnr++) {
    var gnrDrawn = gameNightDrawn[gnGames[gnr].club] || [];
    if (!gnrDrawn.length) continue;
    recordRipple_(ctx, {
      causeType: 'sports',
      causeId: 'Oakland_Sports_Feed.gameNight',
      causeDetail: 'The town watched the ' + gnGames[gnr].club + ' — game night shaped ' + gnrDrawn.length + ' citizen day(s)' +
        (gnGames[gnr].row.streak ? ' (streak ' + gnGames[gnr].row.streak + ')' : ''),
      effectType: 'game-night-texture',
      targetScope: 'citizen',
      targetIds: gnrDrawn,
      neighborhood: '',
      magnitude: gnrDrawn.length,
      duration: 1,
      sourceEngine: 'generateCitizensEvents_'
    });
  }

  // S329 (Grok review items 1+6): persist the cycle's content-ledger telemetry
  // — one row per cycle, writeIntents-compliant (Phase 5 pre-executor, same
  // pattern as recordRipple_). This is the inhale the review found missing:
  // draftContentRows reads this tab to prune dead auto rows and steer drafting
  // toward under-drawing pools. JSON cells capped defensively under the sheet
  // cell limit.
  if (S.contentLedger && S.contentLedger.lineCount &&
      typeof queueEnsureTabIntent_ === 'function' && typeof queueAppendIntent_ === 'function') {
    var eclCap = function (obj) {
      var j = JSON.stringify(obj);
      return j.length > 45000 ? j.slice(0, 45000) : j;
    };
    queueEnsureTabIntent_(ctx, 'Content_Telemetry',
      ['Cycle', 'LineCount', 'FragmentCount', 'Skipped', 'ContentHash', 'EligibleJSON', 'DrawsJSON', 'ComposeNullJSON'],
      'content-ledger telemetry lazy tab create', 'content-telemetry');
    queueAppendIntent_(ctx, 'Content_Telemetry', [
      S.cycleId || S.cycle || 0,
      S.contentLedger.lineCount,
      S.contentLedger.fragmentCount,
      S.contentLedger.skipped,
      S.contentLedger.contentHash || '',
      eclCap(eclTelemetry.eligible),
      eclCap(eclTelemetry.draws),
      eclCap(eclTelemetry.composeNull)
    ], 'content-ledger telemetry row', 'content-telemetry');
  }

  S.cycleActiveCitizens = Object.keys(activeSetObj);
  S.minorsSkippedTexture = minorsSkipped; // engine.144 loop 3 — youth-mode gate count
  Logger.log('generateCitizensEvents_: youth-mode gate stepped aside for ' + minorsSkipped + ' minor(s)');
  S.citizenEventMemory = MEM;
  ctx.summary = S;
}


/**
 * ============================================================================
 * CITIZENS EVENTS ENGINE REFERENCE v2.7
 * ============================================================================
 *
 * v2.7 CHANGES (TraitProfile + Template Slotter):
 * - TraitProfile consumption: reads R-TraitProfile from compressLifeHistory v1.1
 * - Archetype-weighted pool selection: Connector +social, Watcher +reflective, etc.
 * - Motif injection: recurring venues/phrases from profile appear organically (20%)
 * - Tone-aware template slotter: plain/noir/bright/tense/tender
 * - Template spam cooldown: 3-cycle minimum between template events per citizen
 * - Continuity penalty: reduces weight for TopTags that appear in recent primary
 * - New tag: archetype:{name} for non-Drifter archetypes
 * - New tags: tone:{plain|noir|bright|tense|tender}, source:slotter
 *
 * TRAITPROFILE INPUT (v2.7):
 * Reads from citizenLookup[popId].TraitProfile (column R or OriginVault fallback)
 * Format: Archetype:X|Mods:a,b|social:0.xx|...|TopTags:...|Motifs:...
 *
 * ARCHETYPES & WEIGHTS:
 * - Connector: +40% social, +30% alliance, +20% neighborhood
 * - Watcher: +40% reflective, +30% continuity, +10% neighborhood
 * - Striver: +40% driven, +30% work, +20% rivalry
 * - Anchor: +40% grounded, +30% neighborhood, +20% continuity
 * - Catalyst: +30% volatile, +20% rivalry, +10% social
 * - Caretaker: +20% social/grounded/alliance
 * - Drifter: +10% reflective/volatile (default)
 *
 * TONE SELECTION:
 * - plain: default, neutral events
 * - noir: high reflective or low QoL + reflective
 * - bright: high social + grounded
 * - tense: high volatile or low QoL + volatile
 * - tender: high social + reflective
 *
 * v2.6 FEATURES (retained):
 * - crimeMetrics v1.2 integration: qualityOfLifeIndex drives event pools
 * - neighborhoodDynamics v2.6 integration via getNeighborhoodDynamics_()
 * - Weather v3.5 full integration (precipitationIntensity, visibility, frontType)
 * - QoL-aware event pools (low QoL = tension/patrol events, high QoL = calm events)
 * - Patrol strategy flavor (suppress_hotspots vs community_presence)
 * - Hotspot awareness (crimeMetrics.hotspots[] boost + events)
 * - Tags: qol:low, qol:high, hotspot:true, patrol:suppress, patrol:community
 *
 * CRIME METRICS INPUT (v2.6):
 * ctx.summary.crimeMetrics = {
 *   qualityOfLifeIndex: 0.0-1.0,
 *   patrolStrategy: 'suppress_hotspots' | 'community_presence' | 'balanced',
 *   enforcementCapacity: number,
 *   hotspots: string[],
 *   neighborhoodBreakdown: { "Fruitvale": { qualityOfLifeIndex: 0.4 }, ... }
 * }
 *
 * NEIGHBORHOOD DYNAMICS (v2.6):
 * Uses getNeighborhoodDynamics_(ctx, neighborhood) if available, else falls back
 * to crimeMetrics.neighborhoodBreakdown.
 *
 * WEATHER v3.5 FIELDS:
 * - precipitationIntensity (0-1)
 * - visibility (0-1)
 * - windSpeed (mph)
 * - frontType ('cold_front', 'warm_front', 'atmospheric_river', 'none')
 *
 * v2.5 FEATURES (retained):
 * - citizenEventMemory in ctx.summary
 * - Template slots with local venues/institutions
 * - Attribute tags (ageGroup, occupation, tier, neighborhood)
 *
 * BACKWARD COMPATIBILITY:
 * - LifeHistory cell format unchanged: "[PrimaryTag] event text"
 * - EventTag column receives: "PrimaryTag|tagA|tagB|..."
 *
 * TARGET: Tier-3 and Tier-4 ENGINE citizens only
 * LIMIT: 10 events per cycle
 *
 * ============================================================================
 */

// engine.148: hood drawn by floor deficit among under-floor hoods that still
// hold an Active Generic_Citizens row; the citizen drawn uniformly within it.
// null when no under-floor hood has anyone waiting (the quota then idles).
function pickUnderFloorGc_(ctx, pool, rng) {
  var hoods = underFloorHoods_(ctx);
  if (!hoods.length || !pool || !pool.length) return null;
  var byHood = {};
  for (var i = 0; i < pool.length; i++) {
    var h = pool[i].nbhd;
    if (!byHood[h]) byHood[h] = [];
    byHood[h].push(pool[i]);
  }
  var cands = [], total = 0;
  for (var j = 0; j < hoods.length; j++) {
    if (!byHood[hoods[j]] || !byHood[hoods[j]].length) continue;
    var d = hoodFloorDeficit_(ctx, hoods[j]);
    cands.push({ hood: hoods[j], w: d });
    total += d;
  }
  if (!cands.length) return null;
  var r = rng() * total, chosen = cands[cands.length - 1].hood;
  for (var k = 0; k < cands.length; k++) {
    r -= cands[k].w;
    if (r <= 0) { chosen = cands[k].hood; break; }
  }
  var list = byHood[chosen];
  return list[Math.floor(rng() * list.length)];
}
