/**
 * engine.404 — small visits to care: what a visit is for (its kind) and where it is seen (its place).
 * Apps Script globals; Node-exported for the suites and the readers.
 *
 * A visit is treated and home the same week. Nothing here names a Status, a bed or a stay.
 *
 * KINDS — `key` rides the log row (`kind:<key>`), `label` is what a desk prints ("a migraine").
 *   Optional gates: `seasons` (lower-case S.season values), `minAge`, `maxAge` (deriveLifeState_.age;
 *   an unknown age passes every age gate). No per-kind weight: the pick is uniform among the kinds
 *   the person is eligible for. The list and every label are approved word for word before they ship
 *   (plan Task 2); the three below were named in the 2026-12-12 ruling.
 *
 * PLACES — hood → BIZ_ID, the 2026-12-12 ruling (plan A6). A hood not listed is seen at the city
 *   hospital. A listed business that has left Business_Ledger falls to the hospital, flagged.
 */

// The ten kinds approved 2026-12-12 ("Approve all"): five from the rulings, five drafted by agy. All fit
// everyone, any season — no gates.
var CARE_VISIT_KINDS = [
  { key: 'migraine', label: 'a migraine' },
  { key: 'twisted_ankle', label: 'a twisted ankle' },
  { key: 'allergic_reaction', label: 'an allergic reaction' },
  { key: 'cold', label: 'a cold' },
  { key: 'sprained_wrist', label: 'a sprained wrist' },
  { key: 'earache', label: 'an earache' },
  { key: 'minor_burn', label: 'a minor burn' },
  { key: 'stomach_bug', label: 'a stomach bug' },
  { key: 'sore_throat', label: 'a sore throat' },
  { key: 'splinter', label: 'a splinter' }
];

var CARE_VISIT_HOSPITAL_ID = 'BIZ-00015';

var CARE_VISIT_PLACES = {
  'Fruitvale': 'BIZ-00026',
  'Temescal': 'BIZ-00218',
  'Rockridge': 'BIZ-00182',
  'Piedmont Ave': 'BIZ-00025'
};

function careVisitKindByKey_(key, kinds) {
  var list = kinds || CARE_VISIT_KINDS;
  for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
  return null;
}

function careVisitKindEligible_(kind, season, lifeState) {
  if (kind.seasons && kind.seasons.length) {
    if (kind.seasons.indexOf(String(season || '').toLowerCase()) < 0) return false;
  }
  var age = lifeState && typeof lifeState.age === 'number' ? lifeState.age : null;
  if (age !== null) {
    if (typeof kind.minAge === 'number' && age < kind.minAge) return false;
    if (typeof kind.maxAge === 'number' && age > kind.maxAge) return false;
  }
  return true;
}

/**
 * One kind for one visit: uniform among the eligible kinds, exactly one draw. With no eligible
 * kind it returns null and takes no draw — the caller drops the visit and says so.
 */
function careVisitKindFor_(rng, kinds, season, lifeState) {
  if (typeof rng !== 'function') throw new Error('careVisit: rng required');
  var list = kinds || CARE_VISIT_KINDS;
  var eligible = [];
  for (var i = 0; i < list.length; i++) {
    if (careVisitKindEligible_(list[i], season, lifeState)) eligible.push(list[i]);
  }
  if (!eligible.length) return null;
  var pick = Math.floor(rng() * eligible.length);
  if (pick >= eligible.length) pick = eligible.length - 1;
  return eligible[pick];
}

/**
 * Where a resident of `hood` is seen. No draw. `biz` is loadBusinessRows_'s cache
 * ({ header, rows, iId }). Returns { bizId, name, fellBack, missing }:
 *   fellBack — the hood's listed place is not on Business_Ledger, so the hospital stands in;
 *   missing  — the hospital itself is not on Business_Ledger (name '').
 */
function careVisitPlaceFor_(biz, hood) {
  var wanted = CARE_VISIT_PLACES.hasOwnProperty(hood) ? CARE_VISIT_PLACES[hood] : CARE_VISIT_HOSPITAL_ID;
  var header = (biz && biz.header) || [];
  var rows = (biz && biz.rows) || [];
  var iId = biz && typeof biz.iId === 'number' ? biz.iId : -1;
  var iName = -1;
  for (var h = 0; h < header.length; h++) if (String(header[h]).trim() === 'Name') { iName = h; break; }
  function find(id) {
    if (iId < 0) return null;
    for (var r = 0; r < rows.length; r++) {
      if (String(rows[r][iId] || '').trim() === id) {
        return { bizId: id, name: iName >= 0 ? String(rows[r][iName] || '').trim() : '' };
      }
    }
    return null;
  }
  var hit = find(wanted);
  if (hit) return { bizId: hit.bizId, name: hit.name, fellBack: false, missing: false };
  var hospital = wanted === CARE_VISIT_HOSPITAL_ID ? null : find(CARE_VISIT_HOSPITAL_ID);
  if (hospital) return { bizId: hospital.bizId, name: hospital.name, fellBack: true, missing: false };
  return { bizId: CARE_VISIT_HOSPITAL_ID, name: '', fellBack: wanted !== CARE_VISIT_HOSPITAL_ID, missing: true };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CARE_VISIT_KINDS: CARE_VISIT_KINDS,
    CARE_VISIT_PLACES: CARE_VISIT_PLACES,
    CARE_VISIT_HOSPITAL_ID: CARE_VISIT_HOSPITAL_ID,
    careVisitKindByKey_: careVisitKindByKey_,
    careVisitKindEligible_: careVisitKindEligible_,
    careVisitKindFor_: careVisitKindFor_,
    careVisitPlaceFor_: careVisitPlaceFor_
  };
}
