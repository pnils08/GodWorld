'use strict';
// engine.377 — the fifteen faith houses (leader POPID -> house BIZ, the 12-05 employer fix
// `../2026-12-05-grok-scene/faithEmployerFix.js`; house names from Business_Ledger rows as read in
// output/engine-sheet/2026-10-21-e306-livewatch-c112.json and, for BIZ-00290..00293, the 10-21 mint notes).
// The per-leader title is the builder's ruling (fix-map §canon question 6), written at the ledger step; this
// harness does not need it: every title word x every house is tested (ALL_COMBOS), so whichever title a
// house's leader carries, its RoleType is covered.
const HOUSES = {
  'POP-00753': 'Telegraph Presbyterian Fellowship',          // BIZ-00093
  'POP-00754': 'Foothill Baptist Tabernacle',                // BIZ-00078 (ruled: "Senior Pastor, Foothill Baptist Tabernacle")
  'POP-00755': 'Cathedral of the Living Word',               // BIZ-00088
  'POP-00756': 'St. Esperanza Parish',                       // BIZ-00081
  'POP-00757': 'Adams Point United Methodist Church',        // BIZ-00061
  'POP-00758': 'New Covenant Pentecostal Assembly',          // BIZ-00082
  'POP-00759': 'Temple Beth Or',                             // BIZ-00085
  'POP-00760': "B'nai Tikvah Synagogue",                     // BIZ-00092
  'POP-00761': 'Temescal Islamic Center',                    // BIZ-00080
  'POP-00762': 'Masjid An-Nur Oakland',                      // BIZ-00079
  'POP-00763': 'Bay Pure Land Buddhist Temple',              // BIZ-00290
  'POP-00765': 'Bharat Mandir of the East Bay',              // BIZ-00291
  'POP-00766': 'Gurdwara Singh Sabha Fruitvale',             // BIZ-00292
  'POP-00767': 'Or Hashalom Renewal Community',              // BIZ-00293
  'POP-00768': 'Lakeshore Unitarian Universalist Fellowship', // BIZ-00084
};
const TITLE_WORDS = ['Reverend', 'Senior Pastor', 'Bishop', 'Father', 'Rabbi', 'Imam', 'Pandit', 'Bhai'];
const ALL_COMBOS = [];
for (const t of TITLE_WORDS) for (const h of Object.values(HOUSES)) ALL_COMBOS.push(t + ', ' + h);
// The fifteen settled RoleTypes (coordinator 2026-12-06, per leader, in POPID order 753..768 without 764).
// Note Daniel Han's reads "Adams Point United Methodist" (no "Church").
const EXACT15 = {
  'POP-00753': 'Reverend, Telegraph Presbyterian Fellowship',
  'POP-00754': 'Senior Pastor, Foothill Baptist Tabernacle',
  'POP-00755': 'Bishop, Cathedral of the Living Word',
  'POP-00756': 'Father, St. Esperanza Parish',
  'POP-00757': 'Reverend, Adams Point United Methodist',
  'POP-00758': 'Bishop, New Covenant Pentecostal Assembly',
  'POP-00759': 'Rabbi, Temple Beth Or',
  'POP-00760': "Rabbi, B'nai Tikvah Synagogue",
  'POP-00761': 'Imam, Temescal Islamic Center',
  'POP-00762': 'Imam, Masjid An-Nur Oakland',
  'POP-00763': 'Reverend, Bay Pure Land Buddhist Temple',
  'POP-00765': 'Pandit, Bharat Mandir of the East Bay',
  'POP-00766': 'Bhai, Gurdwara Singh Sabha Fruitvale',
  'POP-00767': 'Rabbi, Or Hashalom Renewal Community',
  'POP-00768': 'Reverend, Lakeshore Unitarian Universalist Fellowship',
};
for (const t of Object.values(EXACT15)) if (ALL_COMBOS.indexOf(t) < 0) ALL_COMBOS.push(t);
const OLD_TITLE = 'Senior Pastor / Faith Leader';
module.exports = { HOUSES, TITLE_WORDS, ALL_COMBOS, EXACT15, OLD_TITLE };
