// How each neighborhood is drawn. Every entry carries `q`, a phrase copied from
// docs/canon/INSTITUTIONS.md; build.js refuses to build if a phrase or a landmark
// name is no longer in that file. The numbers here are drawing choices read off
// that phrase — they are not sim data and nothing on the cycle path reads them.
//
// wall: brick | glass | stucco | concrete      tone: [hue, sat, light] of the walls
// h / w / gap: building height, width, spacing  lit: share of windows lit
// fill: box | house (what stands between the named businesses)
// trees 0..1, slope (rise per unit), water {side, kind}, neon 0..1, sky hue, fog
// set: scenery that is not a business — cranes, pergola. Places that are businesses
//      (stadiums, theaters, city hall, houses of worship, the market) come from the
//      Business_Ledger in build.js, each on its own parcel.
//
// look: the street's own dress, drawn by life-look.js (on since 2026-12-12; LOOK=0 builds the page
//      without it). Every choice hangs off a phrase of that neighborhood's canon paragraph, listed in `why`;
//      build.js refuses to build if one is no longer in INSTITUTIONS.md.
//   tones   wall colours a building takes one of (the street's `tone` when absent)
//   wall    another wall kind for the street's buildings ('flats': new-build housing)
//   pave    slab | brick | stone | tile | new | worn      paveTone [hue, sat, light]
//   road    rails (old track left in the asphalt) | patched
//   roof    cap | cornice | parapet | tile | coping       (the line along the top of a front)
//   top     what stands on roofs: tank, plant, terrace, solar, dish, crown
//   relief  what stands proud of a front: balcony | glassbalc | escape | bay | shutter
//   garden  what a house has in front of it: picket | hedge | tallhedge | wall
//   lamp    globe | mast | arm        verge: a planted strip at the kerb (0..1)
//   extra   one-off dress: lanterns (strings over the road), balustrade (a stone rail on the water side)
// What stands on the pavement (benches, racks, crates...) is not here: it comes off the sheet's own label for the
// street, Neighborhood_Map.EmployerCharacter (build.js STREET_CHARACTER).
module.exports = {
  'West Oakland': { q: 'brick and crane, not glass', wall: 'brick', tone: [12, 0.45, 0.42], h: [7, 14], w: [10, 16], lit: 0.45, set: ['cranes'], sky: 22,
    look: { why: ['warehouses and rail yards that became the first campuses'], pave: 'brick', paveTone: [14, 0.3, 0.3], road: 'rails', roof: 'cornice', top: ['tank', 'plant'], lamp: 'arm' } },
  'Brooklyn': { q: 'residential rather than spectacle, no stadium, no anchor tenant', wall: 'stucco', tone: [205, 0.14, 0.62], h: [9, 13], w: [9, 11], lit: 0.7, trees: 0.3, water: { side: -1, kind: 'estuary' }, sky: 205,
    look: { why: ['The newest mid-rise housing in the city after Baylight'], wall: 'flats', tones: [[205, 0.1, 0.78], [40, 0.12, 0.8], [190, 0.16, 0.66], [28, 0.3, 0.68]], pave: 'new', paveTone: [40, 0.06, 0.42], roof: 'coping', top: ['terrace', 'solar'], relief: 'glassbalc', lamp: 'mast' } },
  'Downtown': { q: 'Dense on weekdays, thinner after dark than Uptown or Jack London', wall: 'glass', tone: [215, 0.25, 0.5], h: [30, 75], w: [10, 15], gap: [0.3, 1], lit: 0.2, sky: 262,
    look: { why: ['towers, headquarters, City Hall, the courts'], pave: 'stone', paveTone: [220, 0.05, 0.38], top: ['crown'], lamp: 'mast' } },
  'Chinatown': { q: 'Dense, culturally anchored, multigenerational', wall: 'stucco', tone: [18, 0.4, 0.5], h: [6, 11], w: [4.5, 6.5], gap: [0, 0.2], lit: 0.7, sky: 345,
    look: { why: ['Family businesses that predate every campus in West Oakland', 'culturally anchored'], tones: [[8, 0.5, 0.46], [28, 0.5, 0.54], [42, 0.45, 0.58], [150, 0.25, 0.42], [18, 0.4, 0.5]], pave: 'tile', paveTone: [12, 0.25, 0.34], roof: 'tile', roofTone: [150, 0.4, 0.26], top: ['plant', 'dish'], relief: 'balcony', extra: ['lanterns'] } },
  'Jack London': { q: 'Restaurants, venues, converted brick', wall: 'brick', tone: [10, 0.4, 0.4], h: [6, 11], w: [8, 12], lit: 0.7, water: { side: -1, kind: 'estuary' }, neon: 0.6, sky: 285,
    look: { why: ['Warehouse district turned nightlife and waterfront-office corridor'], tones: [[10, 0.4, 0.4], [18, 0.38, 0.36], [4, 0.3, 0.44], [28, 0.25, 0.42]], pave: 'brick', paveTone: [16, 0.28, 0.32], roof: 'cornice', top: ['tank'], relief: 'escape', lamp: 'arm' } },
  'Fruitvale': { q: 'new housing above the platform', wall: 'stucco', tone: [30, 0.3, 0.5], h: [5, 9], w: [6, 9], lit: 0.7, sky: 32,
    look: { why: ['Retains the multigenerational core underneath the new arrivals', 'new housing above the platform'], tones: [[30, 0.45, 0.56], [14, 0.5, 0.52], [46, 0.55, 0.6], [172, 0.3, 0.5], [340, 0.3, 0.6]], pave: 'tile', paveTone: [22, 0.3, 0.38], roof: 'tile', roofTone: [14, 0.5, 0.34], relief: 'shutter', top: ['plant'] } },
  'San Antonio': { q: 'dense working core between Fruitvale and the lake', wall: 'concrete', tone: [30, 0.08, 0.5], h: [8, 13], w: [6, 8], gap: [0, 0.3], lit: 0.7, sky: 18,
    look: { why: ['Where the people who service the boom actually live'], tones: [[30, 0.08, 0.5], [90, 0.1, 0.5], [40, 0.2, 0.54], [210, 0.08, 0.5]], pave: 'slab', paveTone: [35, 0.05, 0.36], roof: 'coping', top: ['dish', 'plant'], relief: 'balcony' } },
  'Dimond': { q: 'a small commercial village on the hill approach', wall: 'stucco', tone: [35, 0.25, 0.5], h: [3.5, 5.5], w: [6, 8], lit: 0.45, slope: 0.06, sky: 32,
    look: { why: ['the district still living down a past era'], tones: [[35, 0.25, 0.5], [18, 0.22, 0.48], [150, 0.12, 0.46], [48, 0.28, 0.56], [205, 0.12, 0.5]], pave: 'slab', paveTone: [30, 0.08, 0.36], roof: 'parapet', relief: 'shutter' } },
  'Glenview': { q: 'quiet hill-adjacent residential above the Dimond strip', fill: 'house', wall: 'stucco', tone: [40, 0.2, 0.6], h: [3.2, 4.4], w: [9, 12], lit: 0.45, trees: 0.6, slope: 0.06, sky: 205,
    look: { why: ['intact, small, unremarkable'], tones: [[40, 0.2, 0.6], [200, 0.16, 0.6], [90, 0.14, 0.56], [20, 0.25, 0.62], [0, 0, 0.78]], pave: 'slab', paveTone: [30, 0.05, 0.4], garden: 'picket', verge: 0.7 } },
  'Ivy Hill': { q: 'Residential to the point of invisibility', fill: 'house', wall: 'stucco', tone: [100, 0.1, 0.45], h: [3, 4], w: [9, 12], lit: 0.2, trees: 0.5, slope: 0.08, sky: 205,
    look: { why: ['the smallest and quietest of the D4 villages'], tones: [[100, 0.1, 0.45], [80, 0.12, 0.5], [35, 0.14, 0.5], [200, 0.08, 0.5]], pave: 'slab', paveTone: [80, 0.05, 0.36], garden: 'tallhedge', verge: 0.6 } },
  'East Oakland': { q: 'the ground that has to hold while the money arrives', wall: 'stucco', tone: [35, 0.2, 0.46], h: [3.5, 6], w: [8, 13], gap: [1, 5], lit: 0.45, set: ['cranes'], sky: 18,
    look: { why: ['Twenty years of boom reached here last and is arriving fast'], tones: [[35, 0.2, 0.46], [22, 0.25, 0.5], [200, 0.1, 0.5], [48, 0.2, 0.55]], pave: 'slab', paveTone: [30, 0.06, 0.36], roof: 'cap', top: ['plant'] } },
  'Piedmont Ave': { q: 'Clinics, specialists, small storefront retail', wall: 'stucco', tone: [45, 0.25, 0.66], h: [4, 7], w: [5, 7], lit: 0.7, trees: 0.3, sky: 345,
    look: { why: ['boutique and medical corridor serving the lake-ring money'], tones: [[45, 0.25, 0.7], [40, 0.12, 0.78], [110, 0.1, 0.62], [200, 0.1, 0.72], [28, 0.2, 0.66]], pave: 'stone', paveTone: [38, 0.1, 0.44], roof: 'cornice', relief: 'bay', lamp: 'globe' } },
  'Temescal': { q: 'a neighborhood fighting something specific and losing ground slowly', wall: 'stucco', tone: [30, 0.08, 0.38], h: [4, 8], w: [6, 9], gap: [0.5, 3], lit: 0.2, fog: 0.017, sky: 205,
    look: { why: ['the area the boom left behind'], pave: 'worn', paveTone: [30, 0.04, 0.33], road: 'patched', roof: 'cap' } },
  'Rockridge': { q: 'affluent, professional, tree-lined', fill: 'house', wall: 'stucco', tone: [28, 0.3, 0.62], h: [4.4, 6], w: [11, 14], lit: 0.7, trees: 1, sky: 32,
    look: { why: ['earned money rather than inherited, doctors and directors'], tones: [[28, 0.3, 0.62], [42, 0.2, 0.7], [205, 0.14, 0.58], [140, 0.12, 0.5], [12, 0.3, 0.5]], pave: 'stone', paveTone: [35, 0.1, 0.42], garden: 'hedge', verge: 1, top: ['solar'], lamp: 'globe' } },
  'Adams Point': { q: 'Younger and renting where Lake Merritt is settled and owning', wall: 'stucco', tone: [200, 0.12, 0.52], h: [12, 18], w: [7, 9], gap: [0, 0.4], lit: 0.7, sky: 262,
    look: { why: ['dense lake-ring spillover immediately north of the lake'], tones: [[200, 0.12, 0.52], [40, 0.16, 0.66], [150, 0.1, 0.52], [18, 0.2, 0.56], [220, 0.1, 0.62]], pave: 'slab', paveTone: [220, 0.04, 0.38], roof: 'coping', top: ['terrace', 'plant'], relief: 'balcony' } },
  'Grand Lake': { q: 'theater, weekend market, family retail', wall: 'stucco', tone: [38, 0.35, 0.6], h: [5, 9], w: [6, 9], lit: 0.7, sky: 32,
    look: { why: ["the lake ring's public face"], tones: [[38, 0.35, 0.6], [16, 0.35, 0.62], [48, 0.4, 0.68], [150, 0.18, 0.58], [200, 0.2, 0.62]], pave: 'stone', paveTone: [32, 0.1, 0.42], roof: 'parapet', relief: 'shutter' } },
  'Eastlake': { q: 'where lake money thins into the flatlands', wall: 'concrete', tone: [30, 0.08, 0.46], h: [5, 8], w: [7, 10], lit: 0.45, sky: 18,
    left: { fill: 'house', wall: 'stucco', tone: [40, 0.3, 0.62], h: [4.4, 6], w: [11, 14], lit: 0.7, trees: 0.7 },
    look: { why: ['the boundary is visible walking it'], pave: 'slab', paveTone: [30, 0.05, 0.36], roof: 'coping', top: ['dish'], garden: 'wall' } },
  'Laurel': { q: 'schools, small commercial, ordinary streets', fill: 'house', wall: 'stucco', tone: [25, 0.2, 0.55], h: [3, 4], w: [8, 10], lit: 0.45, trees: 0.4, sky: 18,
    look: { why: ['the family belt that stayed reachable'], tones: [[25, 0.2, 0.55], [48, 0.25, 0.62], [200, 0.15, 0.58], [100, 0.12, 0.52], [350, 0.15, 0.6]], pave: 'slab', paveTone: [28, 0.06, 0.38], garden: 'picket', verge: 0.4 } },
  'KONO': { q: 'Telegraph Avenue as spine', wall: 'brick', tone: [15, 0.3, 0.44], h: [6, 12], w: [6, 9], lit: 0.7, neon: 0.4, sky: 345,
    look: { why: ['Cultural-event density'], tones: [[15, 0.3, 0.44], [8, 0.35, 0.4], [28, 0.22, 0.46], [345, 0.2, 0.4]], pave: 'slab', paveTone: [260, 0.05, 0.34], roof: 'cornice', top: ['tank'], relief: 'escape' } },
  'Lake Merritt': { q: 'historic and settled', wall: 'stucco', tone: [42, 0.3, 0.7], h: [8, 14], w: [10, 14], gap: [2, 4], lit: 0.45, trees: 0.5, water: { side: -1, kind: 'lake' }, set: ['pergola'], sky: 32,
    look: { why: ["old Oakland's elite address", 'Inherited money rather than made money'], tones: [[42, 0.3, 0.7], [36, 0.16, 0.76], [30, 0.1, 0.66], [48, 0.22, 0.62]], pave: 'stone', paveTone: [38, 0.1, 0.46], roof: 'cornice', relief: 'bay', lamp: 'globe', extra: ['balustrade'] } },
  'Uptown': { q: 'dense young-professional entertainment district', wall: 'brick', tone: [280, 0.15, 0.42], h: [10, 18], w: [7, 10], gap: [0, 0.5], lit: 0.7, neon: 1, sky: 300,
    look: { why: ['central arts, dining, and nightlife district'], tones: [[280, 0.15, 0.42], [300, 0.12, 0.38], [12, 0.3, 0.4], [250, 0.12, 0.44]], pave: 'slab', paveTone: [270, 0.06, 0.32], roof: 'cornice', top: ['tank', 'terrace'], relief: 'escape' } },
  'Baylight District': { q: 'a 35,000-seat open-air waterfront stadium', wall: 'glass', tone: [190, 0.25, 0.6], h: [18, 26], w: [10, 13], lit: 0.45, water: { side: -1, kind: 'estuary' }, fog: 0.008, sky: 205,
    look: { why: ['state-of-the-art living built around the game', '3,200 residential units'], pave: 'new', paveTone: [205, 0.06, 0.42], top: ['terrace', 'crown'], relief: 'glassbalc', lamp: 'mast' } }
};

// Hood variety (2026-12-13; TECH=1 builds the page with it, off by default): the streets whose canon paragraph speaks
// of the boom's newness, each with what is drawn on its buildings (life-tech.js). Every entry names the phrases it is
// read off (`why`); build.js refuses to build and worldViewCheck.js (`tech`) fails if one is not in INSTITUTIONS.md.
// What stands on the pavement is not here: it comes off the sheet's own Neighborhood_Map.BoomExposure (build.js
// TECH_FURN), and a street gets it only where both say so.
//   blocks    new campus blocks in brick and timber behind the row (in the back row's empty spots and a line beyond it)
//   pavilions a timber-framed room on the roof of a firm of the boom's building, with a lit edge and a planted top
//   bridge    a covered bridge between two of the new blocks
//   fins      lit fins up the corners of a tower and a lit line along its top
//   gardens   planted beds and a lit edge on the roofs of new-build housing
// `yes: true` on an entry = that street's look was shown and approved: it is on the page by default. An entry without
// it is built only with TECH=1 (a look-test); TECH=0 builds none.
module.exports.TECH = {
  'West Oakland': { why: ['warehouses and rail yards that became the first campuses', 'Twenty years on it is built-out and expensive'], blocks: true, pavilions: true, bridge: true, yes: true }, // yes 2026-12-13, from its still: on the page by default
  'Baylight District': { why: ["Oakland's flagship new-build neighborhood", 'state-of-the-art living built around the game'], fins: true, yes: true }, // yes 2026-12-13, from its dusk still
  'Brooklyn': { why: ['The newest mid-rise housing in the city after Baylight', 'Where people move when they want the new stock without the crowd'], gardens: true, yes: true } // yes 2026-12-13, from its still
};

// Names painted on scenery. Each must appear in INSTITUTIONS.md.
module.exports.LANDMARKS = {
  pergola: 'Lake Merritt pergola'
};
