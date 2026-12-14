/**
 * ============================================================================
 * applyDemographicDrift_ v2.5-e133
 * ============================================================================
 *
 * Long-term background demographic drift with GodWorld Calendar integration.
 *
 * v2.5-e133 (engine.133): illness baseline attractor (illnessBaseline /
 * illnessAttractorPull) applied before the day's pushes, and salient weather
 * events (storm/flood/heat; frost/snow at half) add illnessEventStrain — the
 * waves are the weather engine's, illness reacts. Plan:
 * docs/plans/2026-08-29-city-health-system.md D1/D2.
 *
 * v2.4-W2b (engine.102): illness/employment physics literals read from
 * World_Config via ctx.config (keys per output/kimi/engine102/world-config-keys.md,
 * camelCase per ADR-0015). Missing keys warn loudly into ctx.summary.auditIssues
 * (ADR-0015 rule 4) and fall back to the pre-W2b literals.
 *
 * v2.2 Enhancements:
 * - Full GodWorld Calendar integration (30+ holidays)
 * - First Friday cultural/economic effects
 * - Creation Day community stability effects
 * - Holiday-specific demographic shifts
 * - Sports season economic effects
 * - Cultural activity and community engagement modifiers
 * - Aligned with GodWorld Calendar v1.0
 *
 * Previous features (v2.1):
 * - Season, Holiday
 * - Weather + Weather Mood
 * - Chaos events
 * - City sentiment & dynamics
 * - Economic Mood integration
 *
 * Safe effects ONLY on World_Population statistics.
 * 
 * ============================================================================
 */

function applyDemographicDrift_(ctx) {

  var rng = safeRand_(ctx);

  var sheet = ctx.ss.getSheetByName('World_Population');
  if (!sheet) return;

  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return;

  var header = values[0];
  var row = values[1];
  var idx = function(name) { return header.indexOf(name); };

  var iTotal = idx('totalPopulation');
  var iIll = idx('illnessRate');
  var iEmp = idx('employmentRate');
  var iMig = idx('migration');
  var iEcon = idx('economy');

  var total = Number(row[iTotal] || 0);
  var ill = Number(row[iIll] || 0.05);
  var emp = Number(row[iEmp] || 0.91);
  var mig = Number(row[iMig] || 0);
  var econ = (row[iEcon] || "stable").toString();

  // Helper for clean decimals
  var round4 = function(v) { return Math.round(v * 10000) / 10000; };
  var round2 = function(v) { return Math.round(v * 100) / 100; };

  // ═══════════════════════════════════════════════════════════════════════════
  // WORLD CONFIG READS (W2b, engine.102)
  // ═══════════════════════════════════════════════════════════════════════════
  // loadConfig_ (phase01-config/godWorldEngine2.js) auto-parses numeric strings,
  // so these reads work whether the sheet stores numbers or strings. cfgNum_
  // warns loudly on a missing key (ADR-0015 rule 4) and treats an explicit 0 as
  // a legitimate tuned value — never a falsy trigger back to the default.
  var cfg = ctx.config || {};

  // Illness physics
  var illnessCalmStep = cfgNum_(ctx, cfg, 'illnessCalmStep', 0.0004);
  var illnessStepUp = cfgNum_(ctx, cfg, 'illnessStepUp', 0.0002);
  var illnessStepDown = cfgNum_(ctx, cfg, 'illnessStepDown', 0.0002);
  var illnessCap = cfgNum_(ctx, cfg, 'illnessCap', 0.15);
  var illnessSupportThreshold = cfgNum_(ctx, cfg, 'illnessSupportThreshold', 0.08);
  var illnessSupportCycles = cfgNum_(ctx, cfg, 'illnessSupportCycles', 3);

  // Employment physics
  var employmentFloor = cfgNum_(ctx, cfg, 'employmentFloor', 0.88);   // engine.135 A
  var employmentAttractor = cfgNum_(ctx, cfg, 'employmentAttractor', 0.96);  // engine.135 A
  var prosperityEarnedOnly = String(cfg.prosperityEarnedOnly || '').toUpperCase() === 'TRUE';

  // Migration clamps (read for downstream consistency; not applied here because
  // migration is owned by updateWorldPopulation_).
  var migrationClampLow = cfgNum_(ctx, cfg, 'migrationClampLow', -5000);
  var migrationClampHigh = cfgNum_(ctx, cfg, 'migrationClampHigh', 5000);

  // Tracked-scale bed capacity: read here only to hand on to hospitalCapacity_
  // (the Cycle_Packet load). The talk-back no longer reads it, nor the retired
  // hospitalLoadPerSick / hospitalTalkbackGain (engine.254 Task 10).
  var hospitalBaseCapacity = cfgNum_(ctx, cfg, 'hospitalBaseCapacity', 100);

  // ═══════════════════════════════════════════════════════════════════════════
  // WORLD CONTEXT
  // ═══════════════════════════════════════════════════════════════════════════
  var S = ctx.summary;
  var season = S.season;
  var weather = S.weather || { type: "clear", impact: 1 };
  var weatherMood = S.weatherMood || {};
  var chaos = S.worldEvents || [];
  var dynamics = S.cityDynamics || {
    sentiment: 0, culturalActivity: 1, communityEngagement: 1
  };
  var econMood = S.economicMood || 50;

  // Calendar context (v2.2)
  var holiday = S.holiday || "none";
  var holidayPriority = S.holidayPriority || "none";
  var isFirstFriday = S.isFirstFriday || false;
  var isCreationDay = S.isCreationDay || false;
  // S302 gate: feed SeasonType must not nudge employment/econ in
  // World_Population — Maker config-override only.
  var sportsSeason = (S.sportsAtmosphereEnabled === true) ? (S.sportsSeason || "off-season") : "";

  // Track changes for summary
  var changes = [];

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. ILLNESS DRIFT
  // ═══════════════════════════════════════════════════════════════════════════

  var prevIll = ill;

  // engine.133 D2 — the baseline attractor. Employment has had one since
  // v2.x (employmentAttractor below); illness never did, so the base term's
  // mean pull (-0.00004/cycle) lost to every +0.0002 nudge and the rate only
  // ever climbed: 0.05 default -> 0.1023 live at C104 -> 0.15 cap on a long
  // enough bench. Now the rate is pulled home FIRST, then today's weather and
  // calendar push on top — the nudges below are bumps that decay, not a
  // ratchet, and the equilibrium sits at baseline + (average push / pull):
  // winter a little higher, honestly. The descent from 10% is story, on
  // purpose: pull 0.12 takes ~15 cycles to reach 4.5%.
  var illnessBaseline = cfgNum_(ctx, cfg, 'illnessBaseline', 0.035);
  var illnessAttractorPull = cfgNum_(ctx, cfg, 'illnessAttractorPull', 0.12);
  ill += (illnessBaseline - ill) * illnessAttractorPull;

  // Base downward drift
  ill += (rng() - 0.6) * illnessCalmStep;

  // engine.133 D1 — the waves are the seasonal events the weather engine
  // already fires (applyWeatherModel_: storm / flood_conditions / heat_wave
  // carry salient:true + hoods; first_frost / first_snow are city-wide
  // season firsts). Illness REACTS to them: a salient event is a real bump
  // (illnessEventStrain, order of a percentage point) that the attractor
  // above pulls back over the following cycles — the decay tail is the wave.
  // No roll of its own, no wave state: the weather engine owns what fires
  // and where (builder direction 2026-08-29, engine.133 plan D1).
  var illnessEventStrain = cfgNum_(ctx, cfg, 'illnessEventStrain', 0.015);
  var wxEvts133 = S.weatherEvents || [];
  var eventStrainApplied = 0;
  for (var we133 = 0; we133 < wxEvts133.length; we133++) {
    var ev133 = wxEvts133[we133];
    if (!ev133) continue;
    if (ev133.salient) eventStrainApplied += illnessEventStrain;
    else if (ev133.type === 'first_frost' || ev133.type === 'first_snow') eventStrainApplied += illnessEventStrain * 0.5;
  }
  if (eventStrainApplied > 0) {
    ill += eventStrainApplied;
    changes.push('weather-strain');
  }

  // Winter → slightly more upward pressure
  if (season === "Winter") ill += illnessStepUp * 1.5;

  // Fog increases mild illness drift
  if (weather.type === "fog") ill += illnessStepUp;

  // Weather discomfort increases illness
  if (weatherMood.comfortIndex && weatherMood.comfortIndex < 0.3) ill += illnessStepUp;

  // Heat waves stress population
  if (weatherMood.conflictPotential && weatherMood.conflictPotential > 0.3) ill += illnessStepUp * 0.5;

  // Chaos increases instability
  if (chaos.length > 0) ill += illnessStepUp;

  // Economic stress affects health
  if (econMood <= 35) ill += illnessStepUp;

  // ═══════════════════════════════════════════════════════════════════════════
  // CALENDAR ILLNESS MODIFIERS (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════

  // Gathering holidays increase illness spread
  var gatheringHolidays = [
    "Thanksgiving", "Holiday", "NewYearsEve", "NewYear"
  ];
  if (gatheringHolidays.indexOf(holiday) >= 0) {
    ill += illnessStepUp * 3;
  }

  // Winter holidays compound cold-season effect
  if (season === "Winter" && (holiday === "Holiday" || holiday === "NewYear" || holiday === "NewYearsEve")) {
    ill += illnessStepUp * 2;
  }

  // First Friday slight uptick (crowds, bars)
  if (isFirstFriday) {
    ill += illnessStepUp;
  }

  // High community engagement reduces illness (better support networks)
  if (dynamics.communityEngagement >= 1.4) {
    ill -= illnessStepDown;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HOSPITAL TALK-BACK (engine.254 Task 10; was engine.102 W4)
  // ═══════════════════════════════════════════════════════════════════════════
  // Last Cycle's census city beds against their own recent middle: a ward well
  // above its middle pushes the illness rate up. No capacity number (builder
  // 2026-10-01). Phase 3 runs before this Cycle's Phase-10 census write, so the
  // read is last Cycle's. Its own try/catch: a failure here applies no strain
  // and the rest of the drift runs on (plan §Task 10 talk-back cut, item 6).
  var talkback = { state: 'error', cycleRead: null, beds: null, middle: null, ratio: null, applied: 0 };
  try {
    var tb = careJusticeHospitalStrain_(readHospitalCensusTail_(ctx, cfg));
    talkback = { state: tb.state, cycleRead: tb.cycleRead, beds: tb.beds, middle: tb.middle,
                 ratio: tb.ratio, applied: tb.applied };
    if (tb.logError) hospitalTalkbackError_(ctx, new Error(tb.state + ': ' + tb.reason));
  } catch (tbErr) {
    talkback.applied = 0;
    hospitalTalkbackError_(ctx, tbErr);
  }
  if (talkback.applied > 0) {
    ill += talkback.applied;
    changes.push('hospital-strain');
  }
  S.hospitalTalkback = talkback;
  Logger.log('hospitalTalkback: ' + talkback.state + ' | C' + talkback.cycleRead + ' beds ' + talkback.beds +
    ' middle ' + talkback.middle + ' ratio ' + talkback.ratio + ' applied ' + talkback.applied);

  ill = round4(ill);
  if (ill < 0) ill = 0;
  if (ill > illnessCap) ill = illnessCap;

  if (Math.abs(ill - prevIll) > 0.0005) {
    changes.push('illness ' + (ill > prevIll ? 'up' : 'down'));
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. EMPLOYMENT DRIFT
  // ═══════════════════════════════════════════════════════════════════════════

  var prevEmp = emp;

  // prosperityEarnedOnly=TRUE disables the free-prosperity attractor.
  // engine.135 A — the dial is PULLED to the attractor, illness-style (engine.133
  // D2): a fraction of the gap per cycle from either side, so a realigned cell
  // (the hood-lived rate at deploy) reaches the boom-city number in ~10-20
  // cycles instead of the 0.0003 step's ~200, and an over-boom reading comes
  // back the same way. The attractor is the plan's realistic-with-boom-kick
  // number (docs/plans/2026-08-29-employment-system-cascade.md §Phase A,
  // approved 2026-08-29): World_Config employmentAttractor 0.96, floor 0.88.
  //
  // engine.193 cut 3 (2026-09-26): the TARGET reads the business ledger. Last week's
  // distress — stated Employee_Count at businesses whose Growth_Rate went negative
  // (Phase-5 streak ≥ 1, carried in previousCycleState.businessDynamics) as a share
  // of all stated jobs — lowers the target for as long as it lasts and releases it
  // when those businesses recover: target = attractor − employmentDistressGain × share.
  // World-scale (stated headcount, never tracked-citizen counts), both directions,
  // nothing standing at a healthy ledger. It replaces four gates that never pushed
  // down on live (sentiment ≤ −0.3, econMood ≤ 35) and one that pushed up most weeks
  // (sentiment ≥ 0.3); econMood already carries business ripples — reading it here
  // too would count one recession twice.
  var distress193 = businessDistressShare_(ctx, S);
  var employmentDistressGain = cfgNum_(ctx, cfg, 'employmentDistressGain', 0.3);
  var employmentTarget = employmentAttractor - employmentDistressGain * distress193.share;
  S.employmentDistress = { share: round4(distress193.share), distressedJobs: distress193.distressed,
    statedJobs: distress193.stated, target: round4(employmentTarget) };
  if (!prosperityEarnedOnly) {
    var employmentAttractorPull = cfgNum_(ctx, cfg, 'employmentAttractorPull', 0.12);
    emp += (employmentTarget - emp) * employmentAttractorPull;
  } else if (distress193.share > 0) {
    // no free-prosperity attractor, but a shrinking ledger still costs jobs
    emp -= employmentDistressGain * distress193.share * cfgNum_(ctx, cfg, 'employmentAttractorPull', 0.12);
  }

  // Perfect weather slightly boosts productivity
  if (weatherMood.perfectWeather) emp += illnessStepUp * 0.5;

  // ═══════════════════════════════════════════════════════════════════════════
  // CALENDAR EMPLOYMENT MODIFIERS (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════

  // Retail holidays boost temporary employment
  var retailHolidays = ["Holiday", "Valentine", "MothersDay", "FathersDay"];
  if (retailHolidays.indexOf(holiday) >= 0) {
    emp += illnessStepUp * 4;
  }

  // Service industry holidays boost employment

  // Championship economic boost
  if (sportsSeason === "championship") {
    emp += illnessStepUp * 5;
  } else if (sportsSeason === "playoffs" || sportsSeason === "post-season") {
    emp += illnessStepUp * 3;
  }

  // First Friday boosts arts/service employment
  if (isFirstFriday) {
    emp += illnessStepUp * 2;
  }

  // High cultural activity boosts creative employment
  if (dynamics.culturalActivity >= 1.4) {
    emp += illnessStepUp * 2;
  }

  // January slump (post-holiday layoffs)
  if (holiday === "NewYear" && econ !== "strong" && econ !== "booming") {
    emp -= illnessStepUp * 3;
  }

  emp = round4(emp);
  if (emp < employmentFloor) emp = employmentFloor;
  if (emp > 0.98) emp = 0.98; // Cap at 98%

  if (Math.abs(emp - prevEmp) > 0.0005) {
    changes.push('employment ' + (emp > prevEmp ? 'up' : 'down'));
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. MIGRATION — READ ONLY (v2.3)
  // Migration is calculated by updateWorldPopulation_ in Phase 1.
  // This function only reads it for summary/logging. No double-modification.
  // ═══════════════════════════════════════════════════════════════════════════

  // W2b: expose clamps in summary so the W1 audit can see intended bounds.
  S.migrationClamps = { low: migrationClampLow, high: migrationClampHigh };

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. ECONOMY LABEL UPDATE
  // ═══════════════════════════════════════════════════════════════════════════

  var prevEcon = econ;

  // Economy follows economic mood from ripple engine
  if (econMood >= 70) econ = "booming";
  else if (econMood >= 55) econ = "strong";
  else if (econMood >= 45) econ = "stable";
  else if (econMood >= 30) econ = "weak";
  else econ = "struggling";

  // Chaos may nudge instability narrative
  if (chaos.length >= 3 && (econ === "stable" || econ === "strong")) {
    econ = "unstable";
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CALENDAR ECONOMY LABEL MODIFIERS (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════

  // Major holidays can temporarily boost economy label
  if (holidayPriority === "major" && emp > 0.92 && econ === "strong") {
    econ = "booming"; // Holiday spending boost
  }

  // Sports week — engine.204/205 §2.2 via engine.281 (d): the label follows the recorded
  // week's signed result (S.sportsCity), not the phase word; replaces the S302-gated
  // championship boost, which never fired on a feed Cycle
  econ = sportsEconomyLabel_(econ, S.sportsCity);

  // Post-holiday slump
  if (holiday === "NewYear" && econ === "booming") {
    econ = "strong"; // January correction
  }

  if (econ !== prevEcon) {
    changes.push('economy → ' + econ);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WRITE BACK
  // ═══════════════════════════════════════════════════════════════════════════

  sheet.getRange(2, iIll + 1).setValue(ill);
  sheet.getRange(2, iEmp + 1).setValue(emp);
  // Migration write removed (v2.3) — owned by updateWorldPopulation_
  sheet.getRange(2, iEcon + 1).setValue(econ);
  // engine.281 (d): the one label — story seeds and the cycle packet read it from here
  if (S.worldPopulation) S.worldPopulation.economy = econ;

  // ═══════════════════════════════════════════════════════════════════════════
  // SUMMARY
  // ═══════════════════════════════════════════════════════════════════════════

  S.demographicDrift = {
    illnessRate: ill,
    employmentRate: emp,
    employmentAttractor: employmentAttractor, // engine.135 E2 — Phase 5 steers hiring/promotion vs layoff odds on the gap
    migration: mig,
    economy: econ,
    changes: changes,
    calendarFactors: {
      holiday: holiday,
      holidayPriority: holidayPriority,
      isFirstFriday: isFirstFriday,
      isCreationDay: isCreationDay,
      sportsSeason: sportsSeason
    },
    // W2b: surface tunables so downstream phases can use them without re-reading.
    illnessSupportThreshold: illnessSupportThreshold,
    illnessSupportCycles: illnessSupportCycles,
    illnessBaseline: illnessBaseline,
    illnessEventStrain: round4(eventStrainApplied),
    hospitalConfig: {
      baseCapacity: hospitalBaseCapacity
    }
  };

  ctx.summary = S;
}


/**
 * W2b (engine.102): numeric World_Config read with loud missing-key warning.
 *
 * ADR-0015 rule 4 — missing keys fail loud, never silently default. An explicit
 * 0 in the sheet is a legitimate tuned value (freeze a step, disable a gain),
 * so absence is detected before coercion, never via falsiness.
 */
// engine.193 cut 3 — share of stated Business_Ledger jobs sitting at a business whose
// growth went negative last week (or that is closing). Distress state is Phase 5's
// carried [streak, win, closed] per BIZ_ID; the weight is the committed Employee_Count.
// Phase 3 runs before this week's Phase-5 drift, so this is last week, by construction.
function businessDistressShare_(ctx, S) {
  var out = { share: 0, distressed: 0, stated: 0 };
  var dyn = (S && S.previousCycleState && S.previousCycleState.businessDynamics) || null;
  var sheet = ctx.ss ? ctx.ss.getSheetByName('Business_Ledger') : null;
  if (!dyn || !sheet) return out;
  var vals = sheet.getDataRange().getValues();
  if (!vals || vals.length < 2) return out;
  var h = vals[0], iId = -1, iCnt = -1;
  for (var c = 0; c < h.length; c++) {
    var hn = String(h[c]).trim();
    if (hn === 'BIZ_ID') iId = c; else if (hn === 'Employee_Count') iCnt = c;
  }
  if (iId < 0 || iCnt < 0) return out;
  for (var r = 1; r < vals.length; r++) {
    var id = String(vals[r][iId] || '').trim();
    var n = Number(vals[r][iCnt]);
    if (!id || !(n > 0)) continue;
    out.stated += n;
    var st = dyn[id];
    if (st && ((Number(st[0]) || 0) >= 1 || Number(st[2]) > 0)) out.distressed += n;
  }
  out.share = out.stated > 0 ? out.distressed / out.stated : 0;
  return out;
}

/**
 * engine.254 Task 10 — what the talk-back reads off Care_Justice_Census: the
 * anchor row's Cycle (the writer's own anchor, careJusticeAnchorRow_) and the
 * rows of Cycles K-window … K, columns Cycle … BedsOccupied only (Cycle, System,
 * GeographicScope, IntakeType, MethodVersion, Completeness, BedsOccupied). A
 * missing tab or header comes back as `unavailable`; the arithmetic is
 * careJusticeHospitalStrain_ (utilities/careJusticeAccounting.js).
 */
function readHospitalCensusTail_(ctx, cfg) {
  var S = ctx.summary || {};
  var input = {
    cycleNow: Number(S.absoluteCycle || S.cycleId || 0), anchorCycle: null, rows: [], unavailable: '',
    window: hospitalStrainCfg_(cfg, 'hospitalStrainWindow', 4, 26, true),
    band: hospitalStrainCfg_(cfg, 'hospitalStrainBand', 0, 2, false),
    gain: hospitalStrainCfg_(cfg, 'hospitalStrainGain', 0, 0.02, false)
  };
  var sheet = ctx.ss.getSheetByName('Care_Justice_Census');
  if (!sheet) { input.unavailable = 'Care_Justice_Census tab missing'; return input; }
  var lastCol = sheet.getLastColumn();
  var header = lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : [];
  // pipeline.133: MethodVersion is read so the middle ends at a census method change.
  var names = ['Cycle', 'System', 'GeographicScope', 'IntakeType', 'MethodVersion', 'Completeness', 'BedsOccupied'];
  var at = {}, width = 0;
  for (var h = 0; h < header.length; h++) {
    var hn = String(header[h]).replace(/^\s+|\s+$/g, '');
    if (names.indexOf(hn) >= 0 && !at.hasOwnProperty(hn)) at[hn] = h;
  }
  for (var n = 0; n < names.length; n++) {
    if (!at.hasOwnProperty(names[n])) { input.unavailable = 'Care_Justice_Census header ' + names[n] + ' missing'; return input; }
    if (at[names[n]] + 1 > width) width = at[names[n]] + 1;
  }
  if (at.Cycle !== 0) { input.unavailable = 'Care_Justice_Census Cycle is not column A'; return input; }

  var last = sheet.getLastRow();
  if (last < 2) return input;
  var colA = sheet.getRange(2, 1, last - 1, 1).getValues();
  var anchor = careJusticeAnchorRow_(colA);
  if (anchor < 2) return input;
  input.anchorCycle = colA[anchor - 2][0];
  var K = Number(input.anchorCycle);
  if (!isFinite(K)) return input;
  // Oldest row of Cycle K-window: walk up until a Cycle older than that.
  var first = anchor;
  for (var r = anchor - 2; r >= 0; r--) {
    var v = colA[r][0];
    if (v === '' || v === null || String(v).replace(/^\s+|\s+$/g, '') === '') continue;
    var cv = Number(v);
    if (isFinite(cv) && cv < K - input.window) break;
    first = r + 2;
  }
  var values = sheet.getRange(first, 1, anchor - first + 1, width).getValues();
  for (var i = 0; i < values.length; i++) {
    var row = {};
    for (var k = 0; k < names.length; k++) row[names[k]] = values[i][at[names[k]]];
    input.rows.push(row);
  }
  return input;
}

// The talk-back's three keys: a missing or out-of-range key throws (ADR-0015 —
// ensureEngine254Config_ self-arms them); the caller's try/catch keeps the throw
// inside the talk-back.
function hospitalStrainCfg_(cfg, key, lo, hi, whole) {
  var raw = cfg ? cfg[key] : undefined;
  var v = (raw === undefined || raw === null || raw === '') ? NaN : Number(raw);
  if (isNaN(v)) throw new Error('World_Config ' + key + ' missing — ensureEngine254Config_ did not run (ADR-0015)');
  if (v < lo || v > hi || (whole && Math.floor(v) !== v)) {
    throw new Error('World_Config ' + key + ' = ' + raw + ' outside ' + lo + '-' + hi + (whole ? ' (whole number)' : ''));
  }
  return v;
}

function hospitalTalkbackError_(ctx, err) {
  if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase3-HospitalTalkback', err);
  else Logger.log('Phase3-HospitalTalkback: ' + err.message);
}

function cfgNum_(ctx, cfg, key, defaultValue) {
  var raw = cfg ? cfg[key] : undefined;
  if (raw === undefined || raw === null || raw === '') {
    pushMissingConfigWarning_(ctx, key, defaultValue);
    return defaultValue;
  }
  var v = Number(raw);
  if (isNaN(v)) {
    pushMissingConfigWarning_(ctx, key, defaultValue);
    return defaultValue;
  }
  return v;
}


/**
 * W2b helper: push a one-time ctx warning when a World_Config key is missing.
 *
 * Shared by the W2b fallback-class sweep sites:
 *   - phase04-events/generationalEventsEngine.js (illnessFallbackRate)
 *   - phase03-population/updateNeighborhoodDemographics.js (illness/employment fallbacks)
 *
 * Mirrors the ctx.summary.auditIssues channel used by logEngineError_ and is
 * surfaced in the cycle-close digest.
 */
function pushMissingConfigWarning_(ctx, key, defaultValue) {
  var S = (ctx && ctx.summary) || {};
  if (!S._configMissingWarnings) S._configMissingWarnings = {};
  if (S._configMissingWarnings[key]) return;
  S._configMissingWarnings[key] = true;
  if (!S.auditIssues) S.auditIssues = [];
  S.auditIssues.push('World_Config key "' + key + '" missing; using default ' + defaultValue +
                     ' (engine.102 W2b)');
  if (ctx) ctx.summary = S;
}


/**
 * ============================================================================
 * DEMOGRAPHIC DRIFT REFERENCE (updated for W2b)
 * ============================================================================
 *
 * ILLNESS RATE:
 * - Base: downward drift x illnessCalmStep (default 0.0004)
 * - Winter: +illnessStepUp x1.5 (default 0.0003)
 * - Fog: +illnessStepUp (default 0.0002)
 * - Low comfort: +illnessStepUp (default 0.0002)
 * - High conflict potential: +illnessStepUp x0.5 (default 0.0001)
 * - Chaos: +illnessStepUp (default 0.0002)
 * - Low economic mood: +illnessStepUp (default 0.0002)
 *
 * CALENDAR ILLNESS (v2.2):
 * - Gathering holidays: +illnessStepUp x3 (default 0.0006)
 * - Winter + winter holiday: +illnessStepUp x2 (default 0.0004)
 * - First Friday: +illnessStepUp (default 0.0002)
 * - High community engagement: -illnessStepDown (default 0.0002)
 * - Cap: illnessCap (default 0.15)
 *
 * EMPLOYMENT RATE:
 * - prosperityEarnedOnly=FALSE: pulled toward a TARGET by employmentAttractorPull
 *   (0.12) of the gap per Cycle (engine.135 A). engine.193: target =
 *   employmentAttractor (0.96) − employmentDistressGain (0.3) × share of stated
 *   Business_Ledger jobs at businesses with negative growth last week. Floor
 *   employmentFloor (World_Config). Sentiment/econMood gates removed (engine.193).
 * - Perfect weather: +illnessStepUp x0.5
 *
 * CALENDAR EMPLOYMENT (v2.2):
 * - Retail holidays: +illnessStepUp x4 (default 0.0008)
 * - Service holidays: +illnessStepUp x2.5 (default 0.0005)
 * - Championship: +illnessStepUp x5 (default 0.001)
 * - Playoffs: +illnessStepUp x3 (default 0.0006)
 * - First Friday / High cultural activity: +illnessStepUp x2 (default 0.0004)
 * - January slump: -illnessStepUp x3 (default 0.0006)
 * - Floor: employmentFloor (default 0.88) / Cap: 0.98
 *
 * MIGRATION:
 * - Owned by updateWorldPopulation_; this phase reads only.
 * - Clamps exposed in summary: migrationClampLow / migrationClampHigh
 *
 * ECONOMY LABEL:
 * - econMood >=70 booming / >=55 strong / >=45 stable / >=30 weak / <30 struggling
 * - 3+ chaos events: unstable
 *
 * CALENDAR ECONOMY (v2.2):
 * - Major holiday + high employment + strong -> booming
 * - Championship + non-weak -> booming
 * - NewYear + booming -> strong (January correction)
 *
 * ============================================================================
 */


/**
 * engine.204/205 §2.2 (engine.281 (d) moved it here, the label's one owner): the economy
 * label follows the week's signed result. A top week above expectation books a boom, a high
 * one a strong economy; a bad run at that size (signed < -0.3, band high or top) takes the
 * label one step down. weak and struggling are never lifted. city = S.sportsCity.
 */
function sportsEconomyLabel_(econ, city) {
  var c = city || {};
  var signed = Number(c.signed) || 0;
  if (signed > 0 && econ !== "weak" && econ !== "struggling") {
    if (c.band === "top" && (econ === "stable" || econ === "strong")) return "booming";
    if (c.band === "high" && econ === "stable") return "strong";
  } else if (signed < -0.3 && (c.band === "high" || c.band === "top")) {
    if (econ === "booming") return "strong";
    if (econ === "strong") return "stable";
    if (econ === "stable") return "unstable";
  }
  return econ;
}
