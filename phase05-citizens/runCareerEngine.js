/**
 * ============================================================================
 * Career Engine v2.7
 * ============================================================================
 *
 * v2.7 (S336 / employment-living-system Task 7):
 * - Field-matched rehiring: Active ENGINE adults (18-64) with a blank
 *   EmployerBizId and SkillTags are matched to hiring businesses each cycle,
 *   BEFORE the v2.6 reconciliation (hires grow stated same-cycle; the freshly
 *   fired wait a cycle — unemployment is lived). "Opening" is EXPLICIT:
 *   perCycle = Employee_Count × Growth_Rate/100 ÷ 52; floor, with small
 *   growers hiring 1 on a deterministic row-phased cadence. Same-field first
 *   (SkillTags ∋ business category via sectorCategory_); cross-field only when
 *   a window finds zero same-field candidates AND (cycle+row)%4==0, logged as
 *   Career-FieldChange. Sports orgs hire their building staff (engine.307);
 *   athletes stay out by their own row (GAME clock, SPORTS_OVERRIDE).
 * - Settlement (educationCareerEngine v2.2) + mint (processAdvancementIntake)
 *   stamp SkillTags at citizen creation so new citizens are matchable day one.
 *
 * v2.6 (S336 / employment-living-system Task 4):
 * - Business headcount write-back: businessDeltas now MOVE
 *   Business_Ledger.Employee_Count via queueCellIntent_ (the reverse edge —
 *   previously the signal was consumed only narratively by economicRippleEngine).
 * - Reconciliation firings: stated headcount below the Active tracked count
 *   fires the difference among tracked citizens at that business (Mike-direct
 *   S335). Each firing is a life event — LifeHistory 'Career-Layoff' entry +
 *   income cut + EmployerBizId clear — never a bare cell edit. Selection is
 *   deterministic: lowest [CareerState] level, then income, then POPID.
 * - Blank/non-numeric Employee_Count rows are skipped, never invented.
 *
 * v2.5 (S204 B2 / 2026-05-06):
 * - LifeHistory_Log batch-flush via getRange(getLastRow()+1).setValues →
 *   queueBatchAppendIntent_ (Phase 42 B2 mechanical migration). Pattern
 *   mirrors generateMediaModeEvents:468. logSheet handle + ctx.ss removed.
 *   Closes the `getLastRow() + 1` read-state-then-write hazard flagged in
 *   PHASE_42_INVENTORY §Read-state-then-write.
 *
 * Lightweight, calendar-aware, weather-aware career drift generator.
 * Only affects ENGINE-mode Tier-3 and Tier-4 non-UNI/MED/CIV citizens.
 * Never changes RoleType or Status. Updates EmployerBizId on transitions.
 * Logs soft career observations only.
 *
 * v2.4 Changes:
 * - EmployerBizId updated on career transitions (layoff→clear, sector_shift/lateral→new BIZ-ID)
 * - businessDeltas added to careerSignals for downstream Economic Ripple Engine
 * - INDUSTRY_BIZ_POOL maps abstract industries to actual Business_Ledger BIZ-IDs
 *
 * v2.3.1 Changes (retained):
 * - Simplified industry model: tech/service/public/creative (was 7)
 * - Simplified employer model: small/large/public (was 6)
 * - careerSignals wired to Economic Ripple Engine
 *
 * v2.3 Features (retained):
 * - CareerState persistence via LifeHistory line: "[CareerState] k=v|k=v..."
 * - Job transitions: promotion, lateral shift, layoff, sector shift
 * - Tenure + skill accumulation to drive career arcs
 * - Deterministic RNG via ctx.rng / ctx.config.rngSeed
 * - Batch append to LifeHistory_Log
 * - Summary outputs: ctx.summary.careerSignals (aggregates for downstream)
 *
 * v2.2 Features (retained):
 * - 12 neighborhoods, holiday notes, First Friday, Creation Day
 * - Cultural activity and community engagement modifiers
 *
 * ============================================================================
 */

/**
 * Business Sector → canonical hiring category. Lifted from inside
 * runCareerEngine_ (engine.135 D2/D4, S399) so the pay/sector readers in
 * generationalWealthEngine.js reads the same map. Pure. `strict` returns null
 * instead of the 'Small Business' default — used for ROLE text, where an
 * unmatched role must fall to the whole-neighborhood reference, not to the
 * corner store.
 */
function sectorCategory_(sector, strict) {
  var s = String(sector || '').toLowerCase();
  if (/\bport\b|logistic|longshore/.test(s)) return 'Port & Labor'; // \b — 'Sports' contains 'port'
  if (/construction|contractor|builder|baylight/.test(s)) return 'Construction & Baylight';
  if (/\bbiotech\b|\bhealth\b|healthcare|medical|clinic|\bhospital\b/.test(s)) return 'Healthcare'; // \bhospital\b — 'Hospitality' contains 'hospital'
  if (/tech|software|cloud|\bai\b|analytics|platform|agent|intelligence|coworking|venture|research|data/.test(s)) return 'Tech & Innovation'; // before transit: 'Cloud Infrastructure' is tech; before civic: 'Civic Tech' is tech
  if (/transit|transport|\bbus\b|bart|utilit|infrastructure/.test(s)) return 'Transit & Infrastructure';
  if (/education|school|academy|tutor/.test(s)) return 'Education';
  if (/municipal|government|civic|public|housing|social service|workforce|safety|crisis/.test(s)) return 'Government & Civic'; // before small business: 'Public Services' is civic
  if (/faith|church|temple|mosque|synagogue|congregation|ministry|community/.test(s)) return 'Faith & Community';
  if (/media|journal|gallery|entertainment|nightlife|music|design|architect|arts|theater|theatre|studio/.test(s)) return 'Creative & Arts';
  if (/legal|judicial|law|account|consult|insurance|finance|professional|capital/.test(s)) return 'Professional';
  if (/retail/.test(s)) return 'Small Business'; // before food: 'Retail & Food' is a shop, not a kitchen (matches Task 8's seed table)
  if (/restaurant|dining|cafe|coffee|bakery|food|bar\b|pub|brewery|lounge|club|market|hospitality/.test(s)) return 'Food & Culture';
  if (/shop|store|boutique|grocery|services|real estate|development/.test(s)) return 'Small Business';
  // engine.307 (builder 2026-10-21: "the sports teams have staff that run the building"): a
  // team, franchise or stadium hires the team store, ticket window, security and grounds —
  // last, so 'Sports Analytics' stays tech and a sports bar stays a kitchen. Athletes are
  // kept out by their own row (GAME clock, SPORTS_OVERRIDE), never by the employer's sector.
  if (/sports|stadium|franchise|athletic/.test(s)) return 'Small Business';
  return strict ? null : 'Small Business';
}

// engine.307 (codex diff gate 2026-10-22 item 2): a sports org never takes a row that reads as a
// player or a coach. GAME clock and SPORTS_OVERRIDE keep the sports layer out of every pool; this
// catches an ENGINE-clock row whose own role or tags say athlete (live: a "basketball player",
// SkillTags `athlete`), so a "hired at Oakland Oaks" line is never a signing. Pure.
var SPORTS_SECTOR_RE_ = /sports|stadium|franchise|athletic/i;
// `manager, oakland` is the team seat ("Manager, Oakland A's", "General Manager, Oakland Oaks") — a
// bare 'manager' would bar a stadium operations manager (codex diff gate 3 item 1). The position words
// are the live sports layer's own titles (codex gate 4: "Left Fielder", "Third Baseman", "Designated
// Hitter", "Power Forward"); a player word anywhere in a mixed title bars it. The mint keeps sports orgs
// out of its pool entirely (processAdvancementIntake.js buildMintBizPool_), so this bar is the hire's.
var SPORTS_PLAYER_ROLE_RE_ = /\b(athlete|player|pitcher|catcher|infielder|outfielder|fielder|baseman|hitter|shortstop|closer|point guard|shooting guard|forward|center|quarterback|coach|scout|hall of famer)\b|\bmanager, oakland\b/i;
function sportsHireBars_(sector, role, tags) {
  if (!SPORTS_SECTOR_RE_.test(String(sector || ''))) return false;
  var t = Array.isArray(tags) ? tags : String(tags || '').split('|');
  for (var i = 0; i < t.length; i++) if (String(t[i]).trim().toLowerCase() === 'athlete') return true;
  return SPORTS_PLAYER_ROLE_RE_.test(String(role || ''));
}

/**
 * engine.135 E2 (S399, builder point 15): BUSINESS SUCCESS IS THE CAUSATION.
 * Per tracked business per cycle: its Growth_Rate (%/yr — the same signal that
 * already sizes its hiring windows) sets a promotion budget for its staff;
 * contraction sets a layoff budget. At most one of each per business per
 * cycle; expected across the ledger ≈ Σ |g|/5200 × staff × RARE_EVENT_SCALE
 * ≈ one Income-moving event per TEN cycles city-wide (builder doctrine point
 * 21: chance is a rare anomaly, never a cadence), steered by the city dial
 * (gapFactor: below the attractor → more promotions, fewer layoffs). Beneficiary = longest since
 * LastPromotionCycle, then lowest Income, then POPID; victim = lowest career
 * level, then lowest Income, then POPID — deterministic, one rng draw per
 * business. Promotion: Income +6–12%, LastPromotionCycle = cycle,
 * stampPromotion_ narrative (its one caller since E1). Layoff: Income −12–20%,
 * employer cleared, Career-Layoff log, businessDelta lost. Nothing free: no
 * employer, no employer event (SELF_EMPLOYED / UNTRACKED / blank are outside).
 * GAME/CIVIC/MEDIA rows, Tier 1–2 and the sports layer are outside; a sports org's
 * ENGINE staff are inside (engine.307).
 */
var RARE_EVENT_SCALE = 0.1; // engine.135 doctrine point 21 — see applyEmployerSuccess_

// engine.144 (S410): the credential as ONE cause among others in the two
// employer-driven events. credentialRank_ lives in educationCareerEngine.js
// (shared Apps Script scope); a missing column or helper reads as rank 0.
// engine.145 (S411): SkillTags ∋ category, through the one alias table in
// educationCareerEngine.js (shared scope) — 'Trades' / 'The Vulnerable' /
// '2041-Specific' stand in the field a hiring business carries. Helper
// absent (unit harness) → the old exact match.
function tagsInCategory_(tags, cat) {
  if (typeof tagsMatchCategory_ === 'function') return tagsMatchCategory_(tags, cat);
  return (Array.isArray(tags) ? tags : String(tags || '').split('|')).indexOf(cat) >= 0;
}

// engine.388 (G-EC54, grok review 2026-12-09): does a hire's current title stand in the hiring field? The title's own
// field when something places it; an unplaced title (a person's title no longer reads the business Sector words) falls
// to the citizen's SkillTags, as jobReferencePay_ does — so a BART conductor hired at BART keeps the title. A field change
// takes the entry job in the new field (engine.170); a same-field hire keeps the role.
function hireRoleInField_(roleText, tags, cat) {
  var f = (typeof roleFieldOf_ === 'function') ? roleFieldOf_(roleText) : null;
  if (!f) return tagsInCategory_(tags, cat);
  // engine.389 (G-EC55): the field a catalog label stands in — a Trades plumber hired by a builder keeps the job
  if (typeof skillTagField_ === 'function') f = skillTagField_(f) || f;
  return f === cat;
}

function credentialRankOf_(row, iEdu) {
  if (!row || iEdu < 0 || typeof credentialRank_ !== 'function') return 0;
  return credentialRank_(row[iEdu]);
}

// engine.151 (S413): the rung's pay factor — tierPayFactor_ lives in
// processAdvancementIntake.js beside TIER_BAR (shared Apps Script scope); a
// missing helper or column reads as Tier 4 (×1).
function tierPayOf_(row, iTier) {
  if (!row || iTier < 0 || typeof tierPayFactor_ !== 'function') return 1;
  return tierPayFactor_(row[iTier]);
}
// The wait a promotion order ranks on: cycles since the last promotion (a
// never-promoted row waits the whole clock), × the rung's pay (engine.151).
// engine.286 Task 2: liftF is a held medium life event (lifeEventPromotionLift / Drop), 1 otherwise.
function promotionWait_(row, iLastPromo, iTier, cycle, liftF) {
  var waited = Math.max(0, (Number(cycle) || 0) - (Number(row[iLastPromo]) || 0));
  return waited * tierPayOf_(row, iTier) * (liftF > 0 ? liftF : 1);
}

// E2 beneficiary order: longest since the last promotion (unchanged primary,
// engine.151: the wait carries the rung's pay), then the higher credential,
// then the lower earner, then POPID.
function promotionOrder_(rows, iLastPromo, iEdu, iIncome, iPop, iTier, cycle, liftOf) {
  var lf = function(r) { return liftOf ? liftOf(r) : 1; };
  return function(a, b) {
    var wa = promotionWait_(rows[a], iLastPromo, iTier, cycle, lf(rows[a])), wb = promotionWait_(rows[b], iLastPromo, iTier, cycle, lf(rows[b]));
    if (wa !== wb) return wb - wa;
    var ea = credentialRankOf_(rows[a], iEdu), eb = credentialRankOf_(rows[b], iEdu);
    if (ea !== eb) return eb - ea;
    var ia = Number(rows[a][iIncome]) || 0, ib = Number(rows[b][iIncome]) || 0;
    if (ia !== ib) return ia - ib;
    return String(rows[a][iPop]) < String(rows[b][iPop]) ? -1 : 1;
  };
}

// E3 same-field slot order on pool entries {income, edu, pop, tier}: the poorest
// $10k band first (raw-income ties are too rare for the credential to ever
// be a lived cause), then the higher credential, then raw income, then POPID.
// engine.151: the band is taken on income ÷ the rung's pay — need still leads,
// a rung buys up to ~2 bands of queue position (a T1 at 50k queues as 33k).
function hireIncomeBand_(income, tier) {
  var pay = (typeof tierPayFactor_ === 'function') ? tierPayFactor_(tier) : 1;
  return Math.floor((Number(income) || 0) / pay / 10000);
}
function hireSlotOrder_(a, b) {
  var ba = hireIncomeBand_(a.income, a.tier), bb = hireIncomeBand_(b.income, b.tier);
  if (ba !== bb) return ba - bb;
  var ea = Number(a.edu) || 0, eb = Number(b.edu) || 0;
  if (ea !== eb) return eb - ea;
  if (a.income !== b.income) return a.income - b.income;
  return a.pop < b.pop ? -1 : 1;
}

// engine.201 W1a (S449): a job loss or hire is a life event, so it lands in the citizen's
// own LifeHistory cell — the only place the Phase-9 dial fold reads. Before S449 these
// went to LifeHistory_Log alone and Career-Layoff's dial entry could never fire.
function appendCareerLifeLine_(ctx, row, iLife, cycle, tag, text) {
  if (!row || iLife < 0) return;
  var stamp = (typeof inWorldStamp_ === 'function') ? inWorldStamp_(ctx) : ('C' + cycle);
  var line = stamp + ' — [' + tag + '] ' + text;
  row[iLife] = row[iLife] ? String(row[iLife]) + '\n' + line : line;
}

// engine.201 Wave 2 (builder ruling 2): a layoff that ends a recent field change is a failed try at
// something new — openness down, the retreat to the old line of work. Called right after the layoff
// line is appended; looks at the career move BEFORE it. Window: one season (13 cycles).
var RETRENCH_WINDOW = 13;
function noteRetrenchAfterFieldChange_(ctx, row, iLife, cycle) {
  if (!row || iLife < 0) return false;
  var lines = String(row[iLife] || '').split('\n'), seenLayoff = false;
  for (var i = lines.length - 1; i >= 0; i--) {
    var m = /\[(Career-Layoff|Career-Hired|Career-FieldChange)\]/.exec(lines[i]);
    if (!m) continue;
    if (!seenLayoff) { if (m[1] === 'Career-Layoff') { seenLayoff = true; continue; } return false; }
    if (m[1] !== 'Career-FieldChange') return false;
    var c = (typeof pressureAbsCycle_ === 'function') ? pressureAbsCycle_(lines[i]) : null;
    if (c == null || cycle - c > RETRENCH_WINDOW) return false;
    appendCareerLifeLine_(ctx, row, iLife, cycle, 'RoutineRetrenched', 'the new field did not hold; started looking in the old line of work again');
    return true;
  }
  return false;
}

function unemployedRunHeldLastCycle_(dialStateCell, cycle) {
  if (!dialStateCell) return false;
  try {
    var o = JSON.parse(String(dialStateCell));
    var rec = o && o.pressure && o.pressure.unemployed;
    return !!rec && Number(rec.l) === cycle - 1;
  } catch (e) { return false; }
}

// engine.201 W1b: true when the citizen's most recent career move on record is a layoff.
var CAREER_MOVE_RE = /\[(Career-Layoff|Career-Hired|Career-FieldChange)\]/g;
function latestCareerMoveIsLayoff_(lifeHistory) {
  var s = String(lifeHistory || ''), last = null, m;
  CAREER_MOVE_RE.lastIndex = 0;
  while ((m = CAREER_MOVE_RE.exec(s)) !== null) last = m[1];
  return last === 'Career-Layoff';
}

// engine.254 Task 6b: the citizen side of losing a job, shared by the employer-success
// layoff, the headcount reconcile and the custody dismissal. No rng, no Income, no
// counter and no business signal in here — each caller keeps its own, where it had them.
/**
 * engine.390 catch-up (builder 2026-12-09, U9 / U11 / U14 / U15) — the titled Active adults with no employer (every
 * one minted by checkForPromotions_ before it looked for an opening) are brought onto the status once, at the Cycle
 * World_Config unemployedCatchUpCycle names (0 = never). Selection: ENGINE clock, Status Active, adult, a RoleType
 * that names a job (MINT_NO_EMPLOYMENT_ROLE out — student, retired, hall of famer, "...resident"), EmployerBizId
 * blank, not on unemployedCatchUpSkip. 65 and over retire (U11): Status Retired and applyRetirementLife_ (pension
 * from current pay x share, "Retired <title>", stage retired) with one quiet [Retired] "Retired from <title>." (U14,
 * no cascade, no owed wake). The rest begin unemployment off their current pay, one quiet [Unemployed] line.
 * Runs first in the career phase, so UnemployedSinceCycle = this Cycle keeps them out of today's matcher. Repeat-safe:
 * a re-fire finds no Active row left to select. Draws nothing from ctx.rng. Returns the counts, or null when off.
 */
function runUnemployedCatchUp_(ctx, cycle, logRows) {
  var dials = unemployedCatchUpDials_(ctx);
  if (!dials.cycle || Number(cycle) !== dials.cycle) return null;
  var benefit = unemploymentDials_(ctx);
  pensionShareFor_(ctx, 'ENGINE'); // the 65+ retire through applyRetirementLife_: its dial is read before any row moves
  var header = ctx.ledger.headers, rows = ctx.ledger.rows;
  var h = function (n) { return header.indexOf(n); };
  var ux = unemploymentCols_(header);
  requireUnemploymentCols_(ux, 'runUnemployedCatchUp_');
  var ix = { pop: h('POPID'), first: h('First'), last: h('Last'), clock: h('ClockMode'), econ: h('EconomicProfileKey'),
             income: ux.income, employer: ux.employer, former: ux.former, role: ux.role, stage: h('CareerStage'),
             tier: h('Tier'), birth: h('BirthYear'), life: h('LifeHistory'), lastU: h('LastUpdated') };
  if (ix.pop < 0 || ix.employer < 0 || ix.role < 0 || ix.life < 0) throw new Error('engine.390 catch-up: Simulation_Ledger lacks POPID / EmployerBizId / RoleType / LifeHistory');
  var noJob = (typeof MINT_NO_EMPLOYMENT_ROLE !== 'undefined') ? MINT_NO_EMPLOYMENT_ROLE : /^student$|retired|hall of famer|\bresident$/i;
  var simYear = simYearOf_(ctx, cycle);
  var out = { selected: 0, retired: 0, unemployed: 0, skipped: 0 };
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (!row) continue;
    if (String(row[ix.clock] == null ? '' : row[ix.clock]).trim().toUpperCase() !== 'ENGINE') continue;
    if (String(row[ux.status] == null ? '' : row[ux.status]).trim().toLowerCase() !== 'active') continue;
    if (String(row[ux.employer] == null ? '' : row[ux.employer]).trim() !== '') continue;
    var role = String(row[ux.role] == null ? '' : row[ux.role]).trim();
    if (!role || noJob.test(role)) continue;
    // the sports layer and the stars are not this ruling's (advisor 2026-12-10): Tier 1-2, SPORTS_OVERRIDE, a Former / Ex- title
    var tierC = ix.tier >= 0 ? Number(row[ix.tier]) : 4;
    if (tierC === 1 || tierC === 2) continue;
    if (ix.econ >= 0 && String(row[ix.econ] == null ? '' : row[ix.econ]).trim() === 'SPORTS_OVERRIDE') continue;
    if (/^(former|ex-)/i.test(role)) continue;
    var by = ix.birth >= 0 ? (Number(row[ix.birth]) || 0) : 0;
    if (!(by > 0)) continue;              // no age on the row: not placed by this pass
    var age = simYear - by;
    if (age < 18) continue;
    var popId = String(row[ix.pop] || '').trim();
    if (dials.skip[popId]) { out.skipped++; continue; }
    out.selected++;
    var name = ((ix.first >= 0 ? row[ix.first] : '') + ' ' + (ix.last >= 0 ? row[ix.last] : '')).trim();
    var line;
    if (age >= 65) {
      row[ux.status] = 'Retired';
      applyRetirementLife_(ctx, row, ix.tier >= 0 ? row[ix.tier] : 4, ix);
      line = { tag: 'Retired', text: 'Retired from ' + role + '.' };
      out.retired++;
    } else {
      beginUnemployment_(row, ux, cycle, Number(row[ux.income]) || 0, benefit);
      line = { tag: 'Unemployed', text: 'Still looking for steady work.' };
      out.unemployed++;
    }
    appendCareerLifeLine_(ctx, row, ix.life, cycle, line.tag, line.text);
    logRows.push([ctx.now, popId, name, line.tag, line.text, '', cycle]);
    if (ix.lastU >= 0) row[ix.lastU] = ctx.now;
  }
  if (out.selected) ctx.ledger.dirty = true;
  return out;
}

// engine.390 (builder 2026-12-09, U1/U5): payBefore is the pay before the job ended — the base of the benefit
// (unemploymentBenefitShare of it, for unemploymentBenefitCycles) and of LastPay. Status -> Unemployed unless
// the row is in custody or care (that Status stays; UnemployedSinceCycle carries it — beginUnemployment_).
// The employer cleared here moves to FormerEmployerBizId ("formerly at", the engine.369 column).
function careerRecordLayoff_(ctx, row, cols, cycle, text, logRows, payBefore) {
  var ux390 = unemploymentCols_(ctx.ledger.headers);
  var dials390 = unemploymentDials_(ctx); // throws before this row moves when the dial is missing
  requireUnemploymentCols_(ux390, 'careerRecordLayoff_');
  var heldKey = String(row[cols.iEmp] == null ? '' : row[cols.iEmp]).trim();
  if (heldKey && ux390.former >= 0) row[ux390.former] = heldKey;
  beginUnemployment_(row, ux390, cycle, payBefore, dials390);
  row[cols.iEmp] = '';
  if (cols.iLastUpd >= 0) row[cols.iLastUpd] = (typeof inWorldStamp_ === 'function') ? inWorldStamp_(ctx) : ('C' + cycle);  // infrastructure.22: in-world, not wall-clock
  appendCareerLifeLine_(ctx, row, cols.iLife, cycle, 'Career-Layoff', text); // engine.201 W1a: the fold reads the cell, not the log
  noteRetrenchAfterFieldChange_(ctx, row, cols.iLife, cycle); // engine.201 Wave 2
  logRows.push([ctx.now, row[cols.iPop], '', 'Career-Layoff', text, '', cycle]);
  // engine.276: a job loss puts a debt level on at once. The money loop
  // (Phase5-GenerationalWealth, after every caller of this) reads the note.
  var S276 = ctx.summary || (ctx.summary = {});
  if (!S276.jobLosses) S276.jobLosses = {};
  S276.jobLosses[String(row[cols.iPop] || '').trim()] = cycle;
}

// engine.254 Task 6b (builder 2026-09-30): held past judicialDismissAfterCycles, a
// tracked employer lets the citizen go. Keyed on the case (judicialCustodyClock_),
// run before the citizen loop so the loop's event cap cannot hide a detainee.
// Every check for a case is staged before its first write: a throw leaves that
// citizen and every later one untouched; dismissals already committed stand.
function applyCustodyDismissals_(ctx, cycle, S, logRows) {
  var out = { dismissed: 0, skipped: 0 };
  S.careerSignals.custody = out;
  var header = ctx.ledger.headers, rows = ctx.ledger.rows;
  var idx = function(n) { return header.indexOf(n); };
  var iPop = idx('POPID'), iStatus = idx('Status'), iTier = idx('Tier'), iClock = idx('ClockMode'),
      iEmp = idx('EmployerBizId'), iIncome = idx('Income'), iLife = idx('LifeHistory'), iLastUpd = idx('LastUpdated'),
      iEcon = idx('EconomicProfileKey'), iBirth = idx('BirthYear'), iStage = idx('CareerStage'),
      iFirst = idx('First'), iLast = idx('Last');
  if (iPop < 0 || iStatus < 0 || iEmp < 0 || iIncome < 0 || iLife < 0) {
    throw new Error('custody dismissal: Simulation_Ledger POPID/Status/EmployerBizId/Income/LifeHistory column missing');
  }
  var dial = loadJudicialDismissAfter_(ctx.config);
  var clock = judicialCustodyClock_(ctx, cycle);
  var due = [];
  for (var pop in clock) {
    if (clock.hasOwnProperty(pop) && cycle - clock[pop].arrestCycle >= dial) due.push(pop);
  }
  if (!due.length) return out;
  due.sort();

  var rowByPop = {}, rowByName = {}, activeAt = {};
  for (var r = 0; r < rows.length; r++) {
    var lr = rows[r];
    if (!lr || !lr[iPop]) continue;
    var lower0 = String(lr[iStatus] || 'active').toLowerCase().trim();
    if (lower0 !== 'deceased') { // the owner draw's own maps (applyOwnerDraw_)
      rowByPop[String(lr[iPop]).trim()] = lr;
      var nameKey = ownerNameKey_((iFirst >= 0 ? (lr[iFirst] || '') : '') + ' ' + (iLast >= 0 ? (lr[iLast] || '') : ''));
      if (nameKey && !rowByName[nameKey]) rowByName[nameKey] = lr;
    }
    // the reconcile's own count of who holds a seat (reconcileBusinessHeadcounts_)
    if (String(lr[iStatus] === null || lr[iStatus] === undefined ? '' : lr[iStatus]).trim() === 'Active') {
      var seatAt = String(lr[iEmp] || '').trim();
      if (seatAt.indexOf('BIZ-') === 0) activeAt[seatAt] = (activeAt[seatAt] || 0) + 1;
    }
  }

  var bizById = null; // one lazy Business_Ledger read, only on a Cycle with a dismissal due
  function loadBiz_() {
    bizById = {};
    var sheet = ctx.ss ? ctx.ss.getSheetByName('Business_Ledger') : null;
    if (!sheet) throw new Error('custody dismissal: Business_Ledger not found');
    var data = sheet.getDataRange().getValues();
    var bh = data[0] || [];
    var bId = bh.indexOf('BIZ_ID'), bNm = bh.indexOf('Name'), bCnt = bh.indexOf('Employee_Count'), bKP = bh.indexOf('Key_Personnel');
    if (bId < 0) throw new Error('custody dismissal: Business_Ledger BIZ_ID column missing');
    for (var b = 1; b < data.length; b++) {
      var id = String(data[b][bId] || '').trim();
      if (!id) continue;
      var rawCount = bCnt >= 0 ? data[b][bCnt] : '';
      bizById[id] = {
        name: String(bNm >= 0 ? (data[b][bNm] || id) : id),
        stated: (rawCount === '' || rawCount === null || rawCount === undefined || isNaN(Number(rawCount))) ? null : Number(rawCount),
        keyPersonnel: bKP >= 0 ? data[b][bKP] : ''
      };
    }
  }

  var cols = { iEmp: iEmp, iLastUpd: iLastUpd, iLife: iLife, iPop: iPop };
  for (var d = 0; d < due.length; d++) {
    var popId = due[d], entry = clock[popId], row = rowByPop[popId];
    // ── stage ──
    if (!row) { out.skipped++; continue; }
    var lower = String(row[iStatus] || '').toLowerCase().trim();
    if (lower !== 'detained' && !judicialHealthStatus_(lower)) {
      // an open case over a free ledger row (a failed ledger commit): Phase5-Judicial
      // re-asserts custody this Cycle; dismissing now would hand them to the rehire matcher.
      Logger.log('custody dismissal: ' + popId + ' has open case ' + entry.caseId + ' but Status "' + row[iStatus] + '" — skipped this Cycle');
      out.skipped++;
      continue;
    }
    var clockMode = String(iClock >= 0 ? (row[iClock] || '') : '').trim().toUpperCase();
    if (clockMode && clockMode !== 'ENGINE') { out.skipped++; continue; }
    var tier = iTier >= 0 ? Number(row[iTier]) : 4;
    if (tier !== 3 && tier !== 4) { out.skipped++; continue; }
    if (iEcon >= 0 && String(row[iEcon] || '').trim() === 'SPORTS_OVERRIDE') { out.skipped++; continue; }
    if (iBirth >= 0) {
      var by = Number(row[iBirth]) || 0;
      if (by > 1900 && by < 2100 && (simYearOf_(ctx) - by) < 18) { out.skipped++; continue; }
    }
    if (iStage >= 0 && String(row[iStage] || '').trim().toLowerCase() === 'retired') { out.skipped++; continue; }
    var bizId = String(row[iEmp] || '').trim();
    if (!/^BIZ-\d+$/.test(bizId)) { out.skipped++; continue; } // self-employed, untracked, or already let go
    if (bizById === null) loadBiz_();
    var biz = bizById[bizId];
    if (!biz) {
      Logger.log('custody dismissal: ' + popId + ' employer ' + bizId + ' has no Business_Ledger row — ownership and seat unknown, not dismissed');
      out.skipped++;
      continue;
    }
    var isOwner = false, owners = parseKeyPersonnelOwners_(biz.keyPersonnel);
    for (var o = 0; o < owners.length; o++) {
      if (owners[o].owner && resolveOwnerRow_(owners[o], rowByPop, rowByName) === row) { isOwner = true; break; }
    }
    if (isOwner) { out.skipped++; continue; } // nobody is dismissed from their own business
    var delta = S.careerSignals.businessDeltas[bizId];
    var net = delta ? ((delta.gained || 0) - (delta.lost || 0)) : 0;
    // the seat rule: a decline during custody may already have taken this seat; the
    // delta is recorded only while stated stays >= the Active tracked staff, so a
    // dismissal can never be what makes the reconcile fire someone else.
    var seatStands = biz.stated !== null && (biz.stated + net - 1 >= (activeAt[bizId] || 0));
    var income = Number(row[iIncome]) || 0;
    // engine.390: the benefit replaces the old 12-20% cut; the case's seeded draw is still taken (its own stream).
    seededRngFor_(cycle, 'custody-dismiss:' + entry.caseId)();
    var weeks = cycle - entry.arrestCycle;
    var text = 'Dismissed by ' + biz.name + ' after ' + weeks + ' weeks in custody';
    // ── commit: assignments and pushes only ──
    careerRecordLayoff_(ctx, row, cols, cycle, text, logRows, income);
    if (seatStands) {
      if (!delta) delta = S.careerSignals.businessDeltas[bizId] = { gained: 0, lost: 0 };
      delta.lost += 1;
    } else {
      Logger.log('custody dismissal: ' + popId + ' at ' + bizId + ' — seat already shed or count blank, no headcount change');
    }
    S.careerSignals.layoffs += 1;
    S.careerSignals.transitions += 1;
    S.eventsGenerated = (S.eventsGenerated || 0) + 1;
    out.dismissed++;
    ctx.ledger.dirty = true;
  }
  return out;
}

// engine.286 Task 2: the tracked employers and their eligible staff — the one boundary both
// the business budget (applyEmployerSuccess_) and the promotion die (applyPromotionDie_) read:
// GAME/CIVIC/MEDIA rows (ENGINE clock only), Tier 1–2, SPORTS_OVERRIDE and no income are
// outside. Those row tests are what keep an athlete out — a sports org's ENGINE staff are in
// (engine.307 lifted the employer-sector skip), never a row that reads as a player or coach
// (sportsHireBars_).
// Built fresh per caller on purpose: the die's layoffs clear employers, so the budget must not
// see a staff list from before them.
function careerEmployerBook_(ctx) {
  var header = ctx.ledger && ctx.ledger.headers, rows = ctx.ledger && ctx.ledger.rows;
  if (!header || !rows || !rows.length) return null;
  var idx = function(n) { return header.indexOf(n); };
  var cols = {
    iPop: idx('POPID'), iFirst: idx('First'), iLast: idx('Last'), iNb: idx('Neighborhood'), iRole: idx('RoleType'),
    iIncome: idx('Income'), iEmp: idx('EmployerBizId'), iStatus: idx('Status'), iTier: idx('Tier'), iClock: idx('ClockMode'),
    iEcon: idx('EconomicProfileKey'), iLastPromo: idx('LastPromotionCycle'), iYears: idx('YearsInCareer'),
    iLife: idx('LifeHistory'), iLastUpd: idx('LastUpdated'), iEdu: idx('EducationLevel'), iDS: idx('DialState'),
    iTags: idx('SkillTags')
  };
  if (cols.iIncome < 0 || cols.iEmp < 0) return null;
  var sheet = ctx.ss ? ctx.ss.getSheetByName('Business_Ledger') : null;
  if (!sheet) return null;
  var data = sheet.getDataRange().getValues();
  if (!data || data.length < 2) return null;
  var bh = data[0], bId = -1, bNm = -1, bGrow = -1, bSec = -1;
  for (var c = 0; c < bh.length; c++) {
    var hn = String(bh[c]).trim();
    if (hn === 'BIZ_ID') bId = c; else if (hn === 'Name') bNm = c; else if (hn === 'Growth_Rate') bGrow = c; else if (hn === 'Sector') bSec = c;
  }
  if (bId < 0 || bGrow < 0) return null;
  var biz = {};
  for (var r = 1; r < data.length; r++) {
    var id = String(data[r][bId] || '').trim();
    if (!id) continue;
    var rawG = data[r][bGrow];
    if (rawG === '' || rawG === null || rawG === undefined) continue; // blank growth = no signal, no event
    var g = Number(rawG);
    if (isNaN(g)) continue;
    biz[id] = { name: String(bNm >= 0 ? (data[r][bNm] || id) : id), growth: g, staff: [], sector: bSec >= 0 ? String(data[r][bSec] || '') : '' };
  }
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (!row || !Array.isArray(row)) continue;
    var emp = String(row[cols.iEmp] || '').trim();
    if (!biz[emp]) continue;
    if (String(row[cols.iStatus] || 'active').toLowerCase() !== 'active') continue;
    var clock = String(cols.iClock >= 0 ? (row[cols.iClock] || '') : '').trim().toUpperCase();
    if (clock && clock !== 'ENGINE') continue;
    var tier = cols.iTier >= 0 ? Number(row[cols.iTier]) : 4;
    if (tier === 1 || tier === 2) continue;
    if (cols.iEcon >= 0 && String(row[cols.iEcon] || '').trim() === 'SPORTS_OVERRIDE') continue;
    if ((Number(row[cols.iIncome]) || 0) <= 0) continue;
    if (sportsHireBars_(biz[emp].sector, cols.iRole >= 0 ? row[cols.iRole] : '', cols.iTags >= 0 ? row[cols.iTags] : '')) continue; // engine.307
    biz[emp].staff.push(i);
  }
  return { rows: rows, biz: biz, cols: cols };
}

// The writer of a promotion (engine.135 E2): Income +6–12%, LastPromotionCycle, the
// [Promotion] line via stampPromotion_ (verb + " after N years as a <role>."). Shared by the
// business budget and the life-event die so a promotion is one thing however it lands.
function careerApplyPromotion_(ctx, S, row, c, cycle, roll, verb) {
  row[c.iIncome] = Math.round((Number(row[c.iIncome]) || 0) * (1.06 + roll() * 0.06)); // +6–12%
  if (c.iLastPromo >= 0) row[c.iLastPromo] = cycle;
  if (typeof stampPromotion_ === 'function') {
    stampPromotion_(ctx, row, c.iLife, c.iLastUpd, c.iPop, c.iFirst, c.iLast, c.iNb, c.iRole, verb, Number(row[c.iYears]) || 0, cycle);
  } else if (c.iLastUpd >= 0) row[c.iLastUpd] = (typeof inWorldStamp_ === 'function') ? inWorldStamp_(ctx) : ('C' + cycle);  // infrastructure.22: in-world, not wall-clock
  S.careerSignals.promotions += 1;
  S.careerSignals.transitions += 1;
  S.eventsGenerated = (S.eventsGenerated || 0) + 1;
  if (ctx.ledger) ctx.ledger.dirty = true;
}

// The writer of a layoff: careerRecordLayoff_ (Unemployed on the benefit, employer to former, [Career-Layoff]
// line, the debt note), the business loses a head. engine.390: the benefit replaces the old −12–20% cut; its
// roll() is still drawn so the shared stream does not shift for every draw after it.
function careerApplyLayoff_(ctx, S, row, c, cycle, roll, text, logRows, bizId) {
  roll();
  careerRecordLayoff_(ctx, row, { iEmp: c.iEmp, iLastUpd: c.iLastUpd, iLife: c.iLife, iPop: c.iPop }, cycle, text, logRows,
    Number(row[c.iIncome]) || 0);
  if (!S.careerSignals.businessDeltas[bizId]) S.careerSignals.businessDeltas[bizId] = { gained: 0, lost: 0 };
  S.careerSignals.businessDeltas[bizId].lost += 1;
  S.careerSignals.layoffs += 1;
  S.careerSignals.transitions += 1;
  S.eventsGenerated = (S.eventsGenerated || 0) + 1;
  if (ctx.ledger) ctx.ledger.dirty = true;
}

// ═══════════════════════════════════════════════════════════════════════════
// engine.286 Task 2 — THE PROMOTION DIE (builder rulings 2026-10-11, plan §Task 2 design
// record + R1). A pursuit event never grants or removes the job itself; it moves or fires the
// writer that does. Per eligible citizen (careerEmployerBook_'s boundary) a flat fire chance,
// then sign (the employer's growth third leans it) and band (aura = rung + drive third):
//   S  — a line + its dial fold only.
//   M  — held lifeEventLiftCycles on DialState.lifeEvent: up lifts the citizen's place in the
//        promotion order (lifeEventPromotionLift) AND each held Cycle rolls a small own shot at
//        the writer (lifeEventPromotionOwnChance — builder: "a small personal shot at a real
//        raise"); down drops the order (lifeEventPromotionDrop).
//   L  — the writer fires now: careerApplyPromotion_ (the L line is the verb) or
//        careerApplyLayoff_ (the L line is the text). One line, one fold — no second tag.
// Text: ECL lifeEvent.promotion.<up|down>[.M|.L] by the urn ({hood}, {employer}).
// Runs before applyEmployerSuccess_ so this Cycle's lift reaches this Cycle's order.
// ═══════════════════════════════════════════════════════════════════════════
var LIFE_EVENT_PROMOTION_TEXT_ = {
  up: ['Got a word of praise from the floor manager at {employer}.', 'A good week at {employer}; the work got noticed.'],
  down: ['A rough week at {employer}; a mistake got noticed.', 'Passed over for a shift lead slot at {employer}.'],
  'up.M': ['Asked to lead a project at {employer} — the kind of thing that gets a name remembered.'],
  'down.M': ['Written up at {employer}; the next review will remember it.'],
  'up.L': ['Promoted at {employer}'],
  'down.L': ['Let go from {employer}']
};

function lifeEventMarkOf_(row, iDS) {
  if (iDS < 0 || !row[iDS]) return null;
  var raw = String(row[iDS]);
  if (raw.indexOf('"lifeEvent"') < 0) return null;
  try { var ds = JSON.parse(raw); return ds && ds.lifeEvent ? ds.lifeEvent : null; } catch (e) { return null; }
}
// codex F7: a mark the die can read — kind promotion, direction ±1, a whole Cycle number.
function lifeEventMarkValid_(mark) {
  if (!mark || mark.k !== 'promotion' || (mark.d !== 1 && mark.d !== -1)) return false;
  var c = Number(mark.c);
  return isFinite(c) && Math.floor(c) === c && c > 0;
}
// codex F2: an M event is a two-Cycle hold; a row whose DialState cannot carry it draws S.
function lifeEventCanHold_(row, iDS) {
  if (iDS < 0 || !row[iDS]) return false;
  try { var ds = JSON.parse(String(row[iDS])); return !!ds && typeof ds === 'object' && !Array.isArray(ds); } catch (e) { return false; }
}
function lifeEventSetMark_(row, iDS, mark) {
  if (iDS < 0 || !row[iDS]) return false;
  var ds;
  try { ds = JSON.parse(String(row[iDS])); } catch (e) { return false; }
  if (!ds || typeof ds !== 'object') return false;
  if (mark) ds.lifeEvent = mark; else delete ds.lifeEvent;
  row[iDS] = JSON.stringify(ds);
  return true;
}
// The held medium event's multiplier on this citizen's promotion wait (1 when none).
function lifeEventLiftOf_(S, pop) {
  var m = S && S.lifeEventLift;
  var f = m ? m[String(pop || '').trim()] : null;
  return f > 0 ? f : 1;
}

function applyPromotionDie_(ctx, cycle, rng, roll, logRows, S) {
  S.lifeEventTouched = {}; // a citizen the die promoted or laid off this Cycle — the budget leaves them be
  var out = { eligible: 0, fired: 0, up: 0, down: 0, S: 0, M: 0, L: 0, promoted: 0, laidOff: 0, ownRaises: 0, held: 0, unmarked: 0, invalid: 0, demoted: 0 };
  S.lifeEventLift = {};
  var cfg = lifeEventConfig_(ctx);
  var book = careerEmployerBook_(ctx);
  if (!book) return out;
  var rows = book.rows, biz = book.biz, c = book.cols;
  var growthThird = civicRoleThirds_(biz, 'growth');
  var drive = {}, staff = [];
  var ids = Object.keys(biz).sort();
  for (var k = 0; k < ids.length; k++) {
    for (var s0 = 0; s0 < biz[ids[k]].staff.length; s0++) {
      var ri = biz[ids[k]].staff[s0];
      staff.push({ ri: ri, bizId: ids[k] });
      var dsr = c.iDS >= 0 ? String(rows[ri][c.iDS] || '') : '';
      var dv = NaN;
      if (dsr) { try { var dso = JSON.parse(dsr); dv = dso && dso.base ? Number(dso.base.drive) : NaN; } catch (e0) {} }
      if (!isNaN(dv)) drive[ri] = { drive: dv };
    }
  }
  var driveThird = civicRoleThirds_(drive, 'drive');
  var draws = {};
  var pick = function(dir, band, row, bz) {
    var hardKey = band === 'S' ? dir : dir + '.' + band;
    var t = eclUrnPick_(rng, S, 'lifeEvent.promotion', dir, band, draws, LIFE_EVENT_PROMOTION_TEXT_[hardKey], 'hardcoded.promotion.' + hardKey, band === 'L');
    return t.replace(/\{hood\}/g, String(c.iNb >= 0 ? (row[c.iNb] || '') : '').trim() || 'the neighborhood').replace(/\{employer\}/g, bz.name);
  };
  for (var i = 0; i < staff.length; i++) {
    var row = rows[staff[i].ri], bz = biz[staff[i].bizId];
    out.eligible++;
    // A held medium event: the order lift this Cycle, and (up) the own shot at the writer.
    var mark = lifeEventMarkOf_(row, c.iDS);
    if (mark && !lifeEventMarkValid_(mark)) { // codex F7: unreadable state expires visibly
      lifeEventSetMark_(row, c.iDS, null); out.invalid++;
      Logger.log('applyPromotionDie_: cleared an unreadable lifeEvent mark on ' + row[c.iPop] + ': ' + JSON.stringify(mark));
      mark = null;
    }
    if (mark) {
      if (cycle - Number(mark.c) >= cfg.lifeEventLiftCycles || Number(mark.c) > cycle) { lifeEventSetMark_(row, c.iDS, null); out.unmarked++; }
      else {
        out.held++;
        S.lifeEventLift[String(row[c.iPop]).trim()] = mark.d > 0 ? cfg.lifeEventPromotionLift : cfg.lifeEventPromotionDrop;
        if (mark.d > 0 && Number(mark.c) < cycle && rng() < cfg.lifeEventPromotionOwnChance) {
          careerApplyPromotion_(ctx, S, row, c, cycle, roll, 'Promoted at ' + bz.name + ' (the break paid off)');
          lifeEventSetMark_(row, c.iDS, null);
          delete S.lifeEventLift[String(row[c.iPop]).trim()];
          S.lifeEventTouched[String(row[c.iPop]).trim()] = true;
          out.ownRaises++;
          continue;
        }
      }
    }
    if (!(cfg.lifeEventFireChance > 0) || rng() >= cfg.lifeEventFireChance) continue; // a zero gate draws nothing
    var tierN = Number(row[c.iTier]);
    var aura = 1 + (tierN === 3 ? 0.15 : 0) + (driveThird[staff[i].ri] === 1 ? 0.2 : (driveThird[staff[i].ri] === -1 ? -0.1 : 0));
    // engine.286 N31: a stated WORK aim leans the sign one notch up, capped at +1 (0.6 → 0.8 at a
    // mid-third employer); lifeEventRoll_ itself and its draws are unchanged.
    var dieLean = growthThird[staff[i].bizId] || 0;
    if (typeof maneuverAimHit_ === 'function') {
      var dieHit = maneuverAimHit_(ctx, row[c.iPop], 'work', null);
      if (dieHit === 'applied') {
        var leanUp = Math.min(1, dieLean + 1);
        if (leanUp > dieLean && typeof maneuverAimCount_ === 'function') maneuverAimCount_(ctx, 'work.die', 'applied'); // counted only when the lean rose
        dieLean = leanUp;
      } else if (dieHit === 'blocked' && typeof maneuverAimCount_ === 'function') maneuverAimCount_(ctx, 'work.die', 'blocked');
    }
    var ev = lifeEventRoll_(rng, cfg, dieLean, aura);
    if (ev.band === 'M' && !lifeEventCanHold_(row, c.iDS)) { ev.band = 'S'; out.demoted++; } // codex F2
    out.fired++; out[ev.dir]++; out[ev.band]++;
    var text = pick(ev.dir, ev.band, row, bz);
    if (ev.band === 'L') {
      if (ev.dir === 'up') { careerApplyPromotion_(ctx, S, row, c, cycle, roll, text); out.promoted++; }
      else { careerApplyLayoff_(ctx, S, row, c, cycle, roll, text, logRows, staff[i].bizId); out.laidOff++; }
      if (lifeEventMarkOf_(row, c.iDS)) lifeEventSetMark_(row, c.iDS, null);
      delete S.lifeEventLift[String(row[c.iPop]).trim()];
      S.lifeEventTouched[String(row[c.iPop]).trim()] = true;
      continue;
    }
    var tag = lifeEventTag_('Promotion', ev.dir, ev.band);
    appendCareerLifeLine_(ctx, row, c.iLife, cycle, tag, text);
    logRows.push([ctx.now, row[c.iPop], '', tag, text, '', cycle]);
    if (c.iLastUpd >= 0) row[c.iLastUpd] = (typeof inWorldStamp_ === 'function') ? inWorldStamp_(ctx) : ('C' + cycle);  // infrastructure.22: in-world, not wall-clock
    if (ev.band === 'M') {
      var d = ev.dir === 'up' ? 1 : -1;
      lifeEventSetMark_(row, c.iDS, { k: 'promotion', d: d, c: cycle }); // lifeEventCanHold_ checked above
      S.lifeEventLift[String(row[c.iPop]).trim()] = d > 0 ? cfg.lifeEventPromotionLift : cfg.lifeEventPromotionDrop;
    }
    S.eventsGenerated = (S.eventsGenerated || 0) + 1;
    ctx.ledger.dirty = true;
  }
  var stats = eclUrnStats_(draws);
  out.draws = stats.byKey;
  if (stats.forced) Logger.log('applyPromotionDie_: pool exhausted — ' + stats.forced + ' forced repeat(s): ' + stats.forcedKeys.join('; '));
  S.lifeEventDice = S.lifeEventDice || {};
  S.lifeEventDice.promotion = out;
  return out;
}

function applyEmployerSuccess_(ctx, cycle, roll, logRows, S, gapFactor) {
  var out = { promotions: 0, layoffs: 0, businesses: 0 };
  var book = careerEmployerBook_(ctx);
  if (!book) return out;
  var rows = book.rows, biz = book.biz, cols = book.cols;
  var iPop = cols.iPop, iIncome = cols.iIncome, iTier = cols.iTier, iLastPromo = cols.iLastPromo,
      iLife = cols.iLife, iEdu = cols.iEdu; // engine.144
  // engine.286 N31: a stated WORK aim lifts the wait by the climb odds — the larger of a held
  // medium break and the aim, never both. A held setback (a lift below 1, the die's medium
  // down) stands: the aim does not lift over an outcome the engine gave, as a debt or standing
  // retreat blocks it. Read once per citizen (the comparator calls this often).
  var aimLift = {};
  var liftOf = function(r0) { // engine.286 Task 2
    var lf = lifeEventLiftOf_(S, r0[iPop]);
    if (typeof maneuverAimHit_ !== 'function' || lf < 1) return lf;
    var lp = String(r0[iPop] || '').trim();
    if (!aimLift.hasOwnProperty(lp)) aimLift[lp] = maneuverAimHit_(ctx, lp, 'work', 'work.lift') === 'applied' ? maneuverClimbOdds_(ctx) : 0;
    return aimLift[lp] > lf ? aimLift[lp] : lf;
  };
  // codex review: a citizen the die already promoted or laid off this Cycle is not the budget's.
  var touched = S.lifeEventTouched || {};
  for (var tb in biz) {
    if (!biz.hasOwnProperty(tb)) continue;
    biz[tb].staff = biz[tb].staff.filter(function(ix) { return !touched[String(rows[ix][iPop]).trim()]; });
  }
  var gf = gapFactor || 1;
  var ids = Object.keys(biz).sort();
  var levelOf_ = function(row2) { var m = String(row2[iLife] || '').match(/\[CareerState\][^\n]*level=(\d+)/); return m ? Number(m[1]) : 1; };
  var byPop_ = function(a, b2) { return String(rows[a][iPop]) < String(rows[b2][iPop]) ? -1 : 1; };
  for (var k = 0; k < ids.length; k++) {
    var b = biz[ids[k]];
    if (!b.staff.length) continue;
    out.businesses++;
    var n = b.staff.length;
    // Builder doctrine point 21 (2026-08-30): the lottery of chance is RARE — a
    // true anomaly. RARE_EVENT_SCALE takes the city-wide expectation from ≈1
    // per cycle to ≈1 per ten cycles; when it fires there is an employer
    // reason behind it, but it is never a cadence a citizen can count on.
    var promoP = Math.min(0.5, Math.max(0, b.growth) / 100 / 52 * n * gf * RARE_EVENT_SCALE);
    var layoffP = Math.min(0.5, Math.max(0, -b.growth) / 100 / 52 * n / gf * RARE_EVENT_SCALE);
    var draw = roll();
    if (promoP > 0 && draw < promoP) {
      // engine.144: longest-waiting first (unchanged), then the credential — one
      // cause among others, never a gate — then the lower earner, then POPID.
      var ranked = b.staff.slice().sort(promotionOrder_(rows, iLastPromo, iEdu, iIncome, iPop, iTier, cycle, liftOf));
      var who = ranked[0];
      var pRow = rows[who];
      var runnerUp = ranked.length > 1 ? rows[ranked[1]] : null;
      // engine.151: the rung counted when a lower rung had waited as long or longer on the raw clock
      var byTier = !!runnerUp && tierPayOf_(pRow, iTier) > tierPayOf_(runnerUp, iTier) &&
        (Number(runnerUp[iLastPromo]) || 0) <= (Number(pRow[iLastPromo]) || 0);
      var byCredential = !byTier && !!runnerUp &&
        promotionWait_(runnerUp, iLastPromo, iTier, cycle, liftOf(runnerUp)) === promotionWait_(pRow, iLastPromo, iTier, cycle, liftOf(pRow)) &&
        credentialRankOf_(runnerUp, iEdu) < credentialRankOf_(pRow, iEdu);
      var promoVerb = 'Promoted at ' + b.name +
        (byTier ? ' (Tier ' + (Math.round(Number(pRow[iTier])) || 4) + ' counted)' :
         byCredential ? ' (the ' + String(pRow[iEdu]).trim() + ' counted)' : '');
      careerApplyPromotion_(ctx, S, pRow, cols, cycle, roll, promoVerb);
      out.promotions++;
    } else if (layoffP > 0 && draw < layoffP) {
      var victim = b.staff.slice().sort(function(a, c3) {
        var la2 = levelOf_(rows[a]), lb2 = levelOf_(rows[c3]);
        if (la2 !== lb2) return la2 - lb2;
        var ia2 = Number(rows[a][iIncome]) || 0, ib2 = Number(rows[c3][iIncome]) || 0;
        if (ia2 !== ib2) return ia2 - ib2;
        return byPop_(a, c3);
      })[0];
      careerApplyLayoff_(ctx, S, rows[victim], cols, cycle, roll, 'Let go as ' + b.name + ' pulled back', logRows, ids[k]);
      out.layoffs++;
    }
  }
  if (out.promotions || out.layoffs) ctx.ledger.dirty = true;
  S.careerSignals.employerSuccess = out;
  return out;
}

// ═══════════════════════════════════════════════════════════════════════════
// engine.148 P3 — workplace texture pools (was a 12-key literal, ten hoods silent)
// Every hood gets the pool for its Neighborhood_Map.EmployerCharacter label
// (a label with no pool throws); the twelve original hoods keep their bespoke
// lines on top. Resolved by hoodTexturePool_ (canonNeighborhoodLoader.js).
// ═══════════════════════════════════════════════════════════════════════════
var CAREER_TEXTURE_BY_CHARACTER_ = {
  'institutional': ["grabbed lunch near the civic offices", "noticed the public-sector rhythm around work", "walked past the government buildings on a break"],
  'clinic': ["grabbed a quick bite near the clinics", "noticed the caretaking pace of the workday", "felt the strain of a neighborhood that works in health"],
  'schools-retail': ["grabbed lunch on the main street near work", "noticed the school-day rhythm around the workplace", "stopped by the corner shops after a shift"],
  'campus': ["grabbed lunch with the campus crowd", "noticed the young energy around the workplace", "walked past new construction on the way to work"],
  'transit-retail': ["grabbed something near the station on a break", "noticed the commuter flow around the workplace", "picked up a coffee from a vendor by the stop"],
  'nightlife': ["grabbed a late lunch before the evening crowd", "noticed the district shifting toward its night shift", "walked past bars setting up for the night"],
  'professional': ["grabbed lunch along the main avenue", "noticed the professional rhythm of the workday", "stopped by the shops after work"],
  'residential': ["appreciated the quiet blocks around the workplace", "noticed the calm of a residential workday", "walked home through familiar streets after a shift"],
  'retail': ["grabbed lunch between the storefronts", "noticed the retail bustle around work", "stopped by a shop window on the walk back"],
  'medical': ["grabbed coffee with the hospital crowd", "noticed the shift-change rhythm around work", "felt the steady pace of a medical neighborhood"],
  'family-retail': ["grabbed lunch at a family-run counter near work", "noticed the market-street bustle around the workplace", "picked something up from a longtime shop after a shift"],
  'mixed': ["grabbed lunch at the corner store near work", "noticed the mixed rhythm of the workday block", "walked past apartments and storefronts on a break"],
  'village-retail': ["grabbed lunch on the village main street", "noticed the small-town pace of the workday", "stopped by the bakery after a shift"],
  'service-labor': ["grabbed a quick meal before an early shift", "noticed the working rhythm of the neighborhood", "caught the bus home after a long day"],
  'arts': ["grabbed lunch near the studios", "noticed new murals on the way to work", "felt inspired by the creative district's energy"],
  'stadium': ["grabbed lunch near the arena concourse", "noticed the district gearing up for game day", "walked past event crews setting up near work"],
  'construction': ["grabbed lunch near the build sites", "noticed cranes over the workplace blocks", "felt the boom-time pace of the workday"]
};

var CAREER_TEXTURE_BESPOKE_ = {
  'Downtown': [
    "navigated the busy Downtown commute",
    "felt the energy of the business district",
    "grabbed coffee near City Hall"
  ],
  'Jack London': [
    "appreciated working near the waterfront",
    "enjoyed the Jack London district atmosphere",
    "took a lunchtime walk by the estuary"
  ],
  'Temescal': [
    "grabbed lunch at a Temescal spot near work",
    "appreciated the creative workplace environment",
    "enjoyed the neighborhood's eclectic vibe"
  ],
  'Rockridge': [
    "enjoyed the pleasant Rockridge work commute",
    "noticed the professional atmosphere",
    "stopped by College Ave shops after work"
  ],
  'West Oakland': [
    "felt the industrial workplace rhythm",
    "noticed development activity near work",
    "observed the neighborhood's evolution"
  ],
  'Fruitvale': [
    "connected with community near the workplace",
    "appreciated the neighborhood's energy",
    "grabbed lunch from a local taqueria"
  ],
  'Lake Merritt': [
    "took a lunchtime walk by the lake",
    "enjoyed the lakeside work location",
    "felt refreshed by the natural surroundings"
  ],
  'Laurel': [
    "appreciated the quiet commute through Laurel",
    "enjoyed the residential-adjacent workplace",
    "noticed the neighborhood's calm energy"
  ],
  'Uptown': [
    "felt the urban arts district workplace energy",
    "enjoyed working near galleries and theaters",
    "grabbed lunch at an Uptown spot"
  ],
  'KONO': [
    "appreciated the creative district atmosphere",
    "noticed new murals on the commute",
    "felt inspired by the neighborhood's DIY spirit"
  ],
  'Chinatown': [
    "grabbed dim sum during lunch break",
    "appreciated the bustling neighborhood energy",
    "noticed the morning market activity"
  ],
  'Piedmont Ave': [
    "enjoyed the leafy commute through Piedmont Ave",
    "appreciated the boutique district atmosphere",
    "stopped by local shops after work"
  ]
};

// ═══════════════════════════════════════════════════════════════════════════
// engine.350 Task 7 (builder 2026-11-16: a line moves a dial by what it says, down as often as up;
// 2026-11-17 on this loop: "It's just a color adding events engine"). Every texture line this engine
// can draw is listed here with the one dial it moves and which way — by what the line SAYS — at the
// everyday size (band S, 1). Before it every texture line was a bare `Career` (drive +4, the size of
// a hiring) whatever it said: "felt uneasy workplace atmosphere" pushed drive up. null = a plain day
// or a bare observation with no reaction in it: not written, counted in S.engine299.noDialBySource
// (the engine.299 rule: a line that moves nothing is not a line). A text missing from this table is
// not written either and is counted as unlisted — scripts/careerTextureSign.test.js holds every pool
// text to an entry. The promotion, layoff and hire lines are not texture and keep their own tags.
// ═══════════════════════════════════════════════════════════════════════════
var CAREER_SIGN_BY_TEXT_ = {
  // base
  "had a routine period at work with no major changes": null,
  "felt slightly more confident in their role": "dial:composure:up",
  "experienced a quieter workload than usual": null,
  "saw minor shifts in workplace expectations": null,
  "received small positive feedback on daily tasks": "dial:drive:up",
  "handled ordinary work responsibilities without incident": null,
  // training
  "picked up a small skill that made the day easier": "dial:drive:up",
  "learned a trick from someone who didn't explain it twice": "dial:drive:up",
  "improved a routine process and kept it quiet": "dial:drive:up",
  "spent time sharpening a skill that might matter later": "dial:drive:up",
  "noticed how competence attracts new expectations": "dial:composure:down",
  // season
  "noticed slower workplace activity during winter months": "dial:drive:down",
  "navigated year-end deadlines and planning": "dial:drive:up",
  "experienced renewed workplace momentum": "dial:drive:up",
  "felt the energy of new fiscal year initiatives": "dial:drive:up",
  "felt lighter workflow during warm-season routines": "dial:drive:down",
  "covered for vacationing colleagues": "dial:drive:up",
  "encountered early autumn workload restructuring": "dial:composure:down",
  "prepared for the busy Q4 push": "dial:drive:up",
  // weather
  "was affected by weather-related workplace slowdowns": "dial:drive:down",
  "had a longer commute due to weather": "dial:composure:down",
  "felt summer heat influence workplace mood": "dial:composure:down",
  "noticed cold weather affecting commute and mood": "dial:composure:down",
  "noticed workplace tension from weather stress": "dial:composure:down",
  "enjoyed the pleasant commute to work": "dial:composure:up",
  "felt energized by the beautiful weather": "dial:drive:up",
  // the city at work
  "noticed workplace discussion reacting to recent city events": null,
  "felt subtle workplace tension due to city happenings": "dial:composure:down",
  "felt improved workplace morale": "dial:composure:up",
  "felt uneasy workplace atmosphere": "dial:composure:down",
  "felt economic uncertainty affecting workplace mood": "dial:composure:down",
  "noticed colleagues discussing job market concerns": "dial:composure:down",
  "sensed optimism about career opportunities": "dial:drive:up",
  "noticed positive workplace energy from economic news": "dial:composure:up",
  // holidays
  "prepared for the holiday break": null,
  "wrapped up projects before the long weekend": "dial:drive:up",
  "participated in workplace holiday potluck": "dial:sociability:up",
  "felt the holiday slowdown at work": "dial:drive:down",
  "exchanged holiday greetings with colleagues": "dial:sociability:up",
  "navigated year-end administrative tasks": null,
  "set workplace goals for the new year": "dial:drive:up",
  "participated in workplace new year discussions": "dial:sociability:up",
  "felt the fresh-start energy at work": "dial:drive:up",
  "noticed increased retail activity": null,
  "felt the holiday rush in service industries": "dial:composure:down",
  "adjusted to new school year schedules": null,
  "noticed the end-of-summer workplace shift": null,
  // First Friday, Creation Day
  "made plans to attend First Friday after work": "dial:outabout:up",
  "felt the end-of-week creative energy": "dial:openness:up",
  "left work early for First Friday art walk": "dial:outabout:up",
  "discussed gallery plans with coworkers": "dial:sociability:up",
  "reflected on their career journey": "dial:openness:up",
  "felt connected to the reasons they started this work": "dial:drive:up",
  "appreciated their place in the community": "dial:warmth:up",
  "sensed something meaningful about today's work": "dial:drive:up",
  // culture, community
  "felt inspired by the city's creative energy": "dial:openness:up",
  "noticed colleagues discussing cultural events": null,
  "participated in workplace community initiative": "dial:sociability:up",
  "felt connected to colleagues and neighborhood": "dial:sociability:up",
  // by the hood's employer character
  "grabbed lunch near the civic offices": "dial:outabout:up",
  "noticed the public-sector rhythm around work": null,
  "walked past the government buildings on a break": "dial:outabout:up",
  "grabbed a quick bite near the clinics": "dial:outabout:up",
  "noticed the caretaking pace of the workday": null,
  "felt the strain of a neighborhood that works in health": "dial:composure:down",
  "grabbed lunch on the main street near work": "dial:outabout:up",
  "noticed the school-day rhythm around the workplace": null,
  "stopped by the corner shops after a shift": "dial:outabout:up",
  "grabbed lunch with the campus crowd": "dial:sociability:up",
  "noticed the young energy around the workplace": null,
  "walked past new construction on the way to work": null,
  "grabbed something near the station on a break": "dial:outabout:up",
  "noticed the commuter flow around the workplace": null,
  "picked up a coffee from a vendor by the stop": "dial:outabout:up",
  "grabbed a late lunch before the evening crowd": "dial:outabout:up",
  "noticed the district shifting toward its night shift": null,
  "walked past bars setting up for the night": null,
  "grabbed lunch along the main avenue": "dial:outabout:up",
  "noticed the professional rhythm of the workday": null,
  "stopped by the shops after work": "dial:outabout:up",
  "appreciated the quiet blocks around the workplace": "dial:composure:up",
  "noticed the calm of a residential workday": null,
  "walked home through familiar streets after a shift": "dial:composure:up",
  "grabbed lunch between the storefronts": "dial:outabout:up",
  "noticed the retail bustle around work": null,
  "stopped by a shop window on the walk back": "dial:outabout:up",
  "grabbed coffee with the hospital crowd": "dial:sociability:up",
  "noticed the shift-change rhythm around work": null,
  "felt the steady pace of a medical neighborhood": "dial:composure:up",
  "grabbed lunch at a family-run counter near work": "dial:outabout:up",
  "noticed the market-street bustle around the workplace": null,
  "picked something up from a longtime shop after a shift": "dial:outabout:up",
  "grabbed lunch at the corner store near work": "dial:outabout:up",
  "noticed the mixed rhythm of the workday block": null,
  "walked past apartments and storefronts on a break": "dial:outabout:up",
  "grabbed lunch on the village main street": "dial:outabout:up",
  "noticed the small-town pace of the workday": null,
  "stopped by the bakery after a shift": "dial:outabout:up",
  "grabbed a quick meal before an early shift": null,
  "noticed the working rhythm of the neighborhood": null,
  "caught the bus home after a long day": "dial:composure:down",
  "grabbed lunch near the studios": "dial:outabout:up",
  "noticed new murals on the way to work": "dial:openness:up",
  "felt inspired by the creative district's energy": "dial:openness:up",
  "grabbed lunch near the arena concourse": "dial:outabout:up",
  "noticed the district gearing up for game day": null,
  "walked past event crews setting up near work": null,
  "grabbed lunch near the build sites": "dial:outabout:up",
  "noticed cranes over the workplace blocks": null,
  "felt the boom-time pace of the workday": "dial:drive:up",
  // the twelve bespoke hoods
  "navigated the busy Downtown commute": "dial:composure:down",
  "felt the energy of the business district": "dial:drive:up",
  "grabbed coffee near City Hall": "dial:outabout:up",
  "appreciated working near the waterfront": "dial:composure:up",
  "enjoyed the Jack London district atmosphere": "dial:outabout:up",
  "took a lunchtime walk by the estuary": "dial:outabout:up",
  "grabbed lunch at a Temescal spot near work": "dial:outabout:up",
  "appreciated the creative workplace environment": "dial:openness:up",
  "enjoyed the neighborhood's eclectic vibe": "dial:openness:up",
  "enjoyed the pleasant Rockridge work commute": "dial:composure:up",
  "noticed the professional atmosphere": null,
  "stopped by College Ave shops after work": "dial:outabout:up",
  "felt the industrial workplace rhythm": null,
  "noticed development activity near work": null,
  "observed the neighborhood's evolution": null,
  "connected with community near the workplace": "dial:sociability:up",
  "appreciated the neighborhood's energy": "dial:outabout:up",
  "grabbed lunch from a local taqueria": "dial:outabout:up",
  "took a lunchtime walk by the lake": "dial:outabout:up",
  "enjoyed the lakeside work location": "dial:composure:up",
  "felt refreshed by the natural surroundings": "dial:composure:up",
  "appreciated the quiet commute through Laurel": "dial:composure:up",
  "enjoyed the residential-adjacent workplace": "dial:composure:up",
  "noticed the neighborhood's calm energy": null,
  "felt the urban arts district workplace energy": "dial:openness:up",
  "enjoyed working near galleries and theaters": "dial:openness:up",
  "grabbed lunch at an Uptown spot": "dial:outabout:up",
  "appreciated the creative district atmosphere": "dial:openness:up",
  "noticed new murals on the commute": "dial:openness:up",
  "felt inspired by the neighborhood's DIY spirit": "dial:openness:up",
  "grabbed dim sum during lunch break": "dial:outabout:up",
  "appreciated the bustling neighborhood energy": "dial:outabout:up",
  "noticed the morning market activity": null,
  "enjoyed the leafy commute through Piedmont Ave": "dial:composure:up",
  "appreciated the boutique district atmosphere": "dial:outabout:up",
  "stopped by local shops after work": "dial:outabout:up"
};

// The tag a texture line is written under: Career-<Dial>-<Up|Down>-S, or '' (not written).
// why: 'plain' (listed null) | 'unlisted' (no entry) — the counter key.
function careerTextureTag_(text) {
  if (!CAREER_SIGN_BY_TEXT_.hasOwnProperty(text)) return { tag: '', why: 'unlisted' };
  var m = /^dial:([a-z]+):(up|down)$/.exec(CAREER_SIGN_BY_TEXT_[text] || '');
  if (!m) return { tag: '', why: 'plain' };
  return { tag: 'Career-' + m[1].charAt(0).toUpperCase() + m[1].slice(1) + '-' + (m[2] === 'up' ? 'Up' : 'Down') + '-S', why: '' };
}

function runCareerEngine_(ctx) {

  // Phase 42 §5.6: SL read/mutate via shared ctx.ledger; commit at Phase 10.
  // LifeHistory_Log handle removed S204 B2 — batch flushed via queueBatchAppendIntent_.
  if (!ctx.ledger) {
    throw new Error('runCareerEngine_: ctx.ledger not initialized');
  }
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return;

  var idx = function(n) { return header.indexOf(n); };

  var iPopID = idx('POPID');
  var iFirst = idx('First');
  var iLast = idx('Last');
  var iTier = idx('Tier');
  var iUNI = idx('UNI (y/n)');
  var iMED = idx('MED (y/n)');
  var iCIV = idx('CIV (y/n)');
  var iClock = idx('ClockMode');
  var iLife = idx('LifeHistory');
  var iLastUpd = idx('LastUpdated');
  var iNeighborhood = idx('Neighborhood');
  // engine.266 (builder 2026-09-28): TierRole never existed — RoleType picks the initial industry. Read-only.
  var iTierRole = idx('TierRole') >= 0 ? idx('TierRole') : idx('RoleType');
  var iIncome = idx('Income');
  var iEconKey = idx('EconomicProfileKey');
  var iEmployerBizId = idx('EmployerBizId'); // v2.4: employer tracking
  var iEduLevel = idx('EducationLevel'); // engine.144: read by the E3 slot order, never a filter
  var iDialState = idx('DialState'); // engine.32 T5 — Drive dial -> career-event frequency
  var iCareerMobility = idx('CareerMobility'); // engine.61 wire (S321) — first reader ever
  var iStatus = idx('Status'); // engine.52 C1 — hospital status gates career activity
  var iStatusStart = idx('StatusStartCycle'); // engine.52 C1 — admission cycle for income-hit timing
  var iBirthYear = idx('BirthYear'); // engine.67 step 4 (S325) — no careers for minors
  var iRoleW380 = idx('RoleType'); // engine.380: the job title, for whom a work line fits
  var iCareerStage = idx('CareerStage'); // engine.67 step 4 — first reader; 'retired' set at 65 by educationCareerEngine was never consumed
  var iUnempSince390 = idx('UnemployedSinceCycle'); // engine.390: out-of-work marker (care / custody keep their own Status)

  if (iPopID < 0 || iTier < 0 || iClock < 0 || iLife < 0 || iLastUpd < 0) return;

  // engine.135 E2 (S399): the city dial steers the employer-success odds —
  // below the attractor, more promotions and hiring windows, fewer layoffs;
  // above it the reverse. S.demographicDrift is Phase 3's (applyDemographicDrift_).
  var driftE2 = (ctx.summary && ctx.summary.demographicDrift) || {};
  var empGapE2 = (Number(driftE2.employmentAttractor) || 0.96) - (Number(driftE2.employmentRate) || 0.96);
  var gapFactor = Math.max(0.5, Math.min(1.5, 1 + 8 * empGapE2));

  // ═══════════════════════════════════════════════════════════════════════════
  // WORLD CONTEXT
  // ═══════════════════════════════════════════════════════════════════════════
  var S = ctx.summary || (ctx.summary = {});
  var season = S.season;
  var holiday = S.holiday || "none";
  var holidayPriority = S.holidayPriority || "none";
  var isFirstFriday = S.isFirstFriday || false;
  var isCreationDay = S.isCreationDay || false;
  var weather = S.weather || { type: "clear", impact: 1 };
  var weatherMood = S.weatherMood || {};
  var chaos = S.worldEvents || [];
  var dynamics = S.cityDynamics || {
    sentiment: 0, culturalActivity: 1, communityEngagement: 1
  };
  var econMood = S.economicMood || 50;
  var cycle = S.absoluteCycle || S.cycleId || (ctx.config && ctx.config.cycleCount) || 0;

  // v2.3: Deterministic RNG (prefer ctx.rng, else seed via mulberry32_, else Math.random)
  var rng = (typeof ctx.rng === "function")
    ? ctx.rng
    : (ctx.config && typeof ctx.config.rngSeed === "number" && typeof mulberry32_ === "function")
      ? mulberry32_((ctx.config.rngSeed >>> 0) ^ (cycle >>> 0))
      : (function(){ throw new Error('runCareerEngine: ctx.rng or ctx.config.rngSeed required (Phase 40.3 Path 1)'); })();  function roll() { return rng(); }
  function chanceHit(p) { return roll() < p; }
  function pickOne(arr) { return arr[Math.floor(roll() * arr.length)]; }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function safeStr(v) { return (v === null || v === undefined) ? "" : String(v); }

  var count = 0;
  var LIMIT = 10;

  // v2.3: Batch logs to avoid appendRow in loop
  var logRows = [];

  // v2.3: Downstream-friendly aggregate signals
  if (!S.careerSignals) {
    S.careerSignals = {
      cycle: cycle,
      transitions: 0,
      promotions: 0,
      layoffs: 0,
      sectorShifts: 0,
      training: 0,
      avgTenure: 0,
      avgLevel: 0,
      industries: {},
      pressure: {},
      businessDeltas: {}  // v2.4: { "BIZ-00012": { gained: 1, lost: 0 }, ... }
    };
  }
  // engine.96 Task 6 (S413): sustained business decline sheds headcount — the
  // dynamics pass (Phase5-BusinessDynamics, just before this) leaves
  // S.businessDeclines[BIZ_ID] = n; folded here as lost deltas so Half 1 lowers
  // the stated count and Half 2 fires the tracked workers, ≤2/business/cycle.
  if (S.businessDeclines) {
    for (var dk in S.businessDeclines) {
      if (!S.businessDeclines.hasOwnProperty(dk)) continue;
      var dn = Number(S.businessDeclines[dk]) || 0;
      if (dn <= 0) continue;
      if (!S.careerSignals.businessDeltas[dk]) S.careerSignals.businessDeltas[dk] = { gained: 0, lost: 0 };
      S.careerSignals.businessDeltas[dk].lost += dn;
    }
  }

  // engine.390: the benefit dials are read before any row moves (a missing dial throws here, ADR-0015); the one-fire
  // catch-up runs first, so its new Unemployed rows (UnemployedSinceCycle = this Cycle) sit out today's matcher.
  unemploymentDials_(ctx);
  var catchUp390 = runUnemployedCatchUp_(ctx, cycle, logRows);
  if (catchUp390) {
    S.unemployedCatchUp = catchUp390;
    Logger.log('engine.390 catch-up C' + cycle + ': ' + JSON.stringify(catchUp390));
  }

  // engine.254 Task 6b: custody dismissals, before the citizen loop (whose event cap
  // would hide a detainee) and after the decline fold (the seat rule reads its deltas).
  // Isolated like the employer-success and reconcile passes below, but with an
  // Engine_Errors row: no dismissal this Cycle, and the next pass still finds the case.
  try {
    applyCustodyDismissals_(ctx, cycle, S, logRows);
  } catch (custodyErr) {
    var custodyDone = (S.careerSignals.custody && S.careerSignals.custody.dismissed) || 0;
    var custodyReport = new Error(String(custodyErr && custodyErr.message || custodyErr) + ' (' + custodyDone + ' dismissal(s) committed before the fault)');
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase5-CustodyDismissal', custodyReport);
    Logger.log('runCareerEngine custody dismissal pass failed (career events unaffected): ' + custodyReport.message);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // v2.3: CAREER MODEL (schema-safe, persists in LifeHistory via [CareerState])
  // v2.3.1: Simplified to 4 industries, 3 employer types (cut noise)
  // ═══════════════════════════════════════════════════════════════════════════
  var INDUSTRIES = ["tech", "service", "public", "creative"];
  var EMPLOYERS = ["small", "large", "public"];

  // engine.135 E2 (S399): the S302 live BIZ-ID pools (buildLivePools_ +
  // resolveNewBizId_), the frozen v2.4 fallback pool and the season/chaos/
  // weather pressure helpers are gone with the random sector-shift / lateral /
  // promotion / layoff rolls they fed — one fewer Business_Ledger read per
  // cycle. A citizen changes employer only by a hire or a layoff now.

  function getMacroPressure_(mood) {
    if (mood >= 70) return 0.7;
    if (mood >= 60) return 0.35;
    if (mood >= 45) return 0.05;
    if (mood >= 35) return -0.25;
    return -0.65;
  }

  function parseCareerStateFromLife_(lifeStr) {
    var st = {
      industry: null,
      employer: null,
      level: 1,
      tenure: 0,
      skill: { general: 0.2 },
      incomeBand: "low",
      careerMod: 1.0,
      lastTransition: 0
    };
    if (!lifeStr) return st;
    var lines = String(lifeStr).split("\n");
    for (var i = lines.length - 1; i >= 0; i--) {
      var line = lines[i];
      if (line.indexOf("[CareerState]") >= 0) {
        var parts = line.split("[CareerState]");
        if (parts.length < 2) break;
        var payload = parts[1].trim();
        var segs = payload.split("|");
        for (var s = 0; s < segs.length; s++) {
          var seg = segs[s];
          var eq = seg.indexOf("=");
          if (eq < 0) continue;
          var k = seg.substring(0, eq).trim();
          var v = seg.substring(eq + 1).trim();
          if (k === "industry") st.industry = v || st.industry;
          else if (k === "employer") st.employer = v || st.employer;
          else if (k === "income") st.incomeBand = v || st.incomeBand;
          else if (k === "careerMod") st.careerMod = parseFloat(v) || st.careerMod;
          else if (k === "level") st.level = parseInt(v, 10) || st.level;
          else if (k === "tenure") st.tenure = parseInt(v, 10) || st.tenure;
          else if (k === "lastT") st.lastTransition = parseInt(v, 10) || st.lastTransition;
          else if (k === "skill") {
            var skills = v.split(",");
            st.skill = st.skill || {};
            for (var si = 0; si < skills.length; si++) {
              var kv = skills[si].split(":");
              if (kv.length === 2) {
                var sk = kv[0];
                var sv = parseFloat(kv[1]);
                if (sk) st.skill[sk] = isNaN(sv) ? (st.skill[sk] || 0) : sv;
              }
            }
          }
        }
        break;
      }
    }
    return st;
  }

  function encodeSkill_(skillObj) {
    var out = [];
    for (var k in skillObj) {
      if (!skillObj.hasOwnProperty(k)) continue;
      var v = skillObj[k];
      if (typeof v !== "number") continue;
      out.push(k + ":" + (Math.round(v * 100) / 100));
    }
    return out.join(",");
  }

  function inferIncomeBand_(industry, level) {
    if (industry === "tech" && level >= 3) return "high";
    if (industry === "public" && level >= 4) return "mid";
    if (industry === "creative" && level >= 4) return "mid";
    if (level >= 4) return "mid";
    return "low";
  }

  // v14.2: Career modifier derived from level + tenure (replaces band-based income)
  function deriveCareerMod_(level, tenure) {
    var levelMod = [0, 0.92, 0.96, 1.00, 1.05, 1.12][level] || 1.0;
    var tenureBonus = Math.min(tenure * 0.004, 0.05);
    return Math.round((levelMod + tenureBonus) * 100) / 100;
  }

  function pickInitialIndustry_(tierRole) {
    var tr = safeStr(tierRole).toLowerCase();
    if (tr.indexOf("artist") >= 0 || tr.indexOf("creative") >= 0 || tr.indexOf("music") >= 0) return "creative";
    if (tr.indexOf("gov") >= 0 || tr.indexOf("public") >= 0 || tr.indexOf("city") >= 0) return "public";
    if (tr.indexOf("tech") >= 0 || tr.indexOf("engineer") >= 0 || tr.indexOf("developer") >= 0) return "tech";
    // Everything else is service (retail, health, logistics, hospitality, etc.)
    return chanceHit(0.6) ? "service" : pickOne(INDUSTRIES);
  }

  function pickEmployerType_(industry) {
    if (industry === "public") return "public";
    if (industry === "creative") return chanceHit(0.65) ? "small" : "large";
    if (industry === "tech") return chanceHit(0.55) ? "small" : "large";
    // service: mostly large employers (retail chains, hospitals, hotels)
    return chanceHit(0.35) ? "small" : "large";
  }

  function chooseSkillFocus_(industry) {
    if (industry === "tech") return "systems";
    if (industry === "public") return "process";
    if (industry === "creative") return "craft";
    if (industry === "service") return "operations";
    return "general";
  }

  function addSkillXP_(st, focus, amt) {
    if (!st.skill) st.skill = {};
    st.skill.general = clamp((st.skill.general || 0) + (amt * 0.35), 0, 1);
    if (focus) st.skill[focus] = clamp((st.skill[focus] || 0) + amt, 0, 1);
  }

  // maybeTransition_ and careerMoveText_ removed (engine.135 E2, S399, builder
  // point 14 "nothing free"): the per-citizen per-cycle promotion (≤8%),
  // layoff (≤7%), sector-shift (≤5%) and lateral (≤5%) rolls — macro/season/
  // weather-pressured, employer-blind — are gone. Promotions, raises and
  // layoffs are now caused by the employer's success (applyEmployerSuccess_,
  // file scope); hires by the matcher; a chaos car by the chaos fold →
  // Employee_Count → reconciliation. What the loop below still produces is
  // career TEXTURE — a line in a life, never an Income or employer change.

  // ═══════════════════════════════════════════════════════════════════════════
  // BASE MICRO-CAREER POOL
  // ═══════════════════════════════════════════════════════════════════════════
  var baseCareer = [
    "had a routine period at work with no major changes",
    "felt slightly more confident in their role",
    "experienced a quieter workload than usual",
    "saw minor shifts in workplace expectations",
    "received small positive feedback on daily tasks",
    "handled ordinary work responsibilities without incident"
  ];

  // v2.3: Skill/training flavor (light injection)
  var trainingPool = [
    "picked up a small skill that made the day easier",
    "learned a trick from someone who didn't explain it twice",
    "improved a routine process and kept it quiet",
    "spent time sharpening a skill that might matter later",
    "noticed how competence attracts new expectations"
  ];

  // ═══════════════════════════════════════════════════════════════════════════
  // SEASONAL WORK-CYCLE PATTERNS
  // ═══════════════════════════════════════════════════════════════════════════
  var seasonalCareer = [];
  if (season === "Winter") {
    seasonalCareer.push("noticed slower workplace activity during winter months");
    seasonalCareer.push("navigated year-end deadlines and planning");
  }
  if (season === "Spring") {
    seasonalCareer.push("experienced renewed workplace momentum");
    seasonalCareer.push("felt the energy of new fiscal year initiatives");
  }
  if (season === "Summer") {
    seasonalCareer.push("felt lighter workflow during warm-season routines");
    seasonalCareer.push("covered for vacationing colleagues");
  }
  if (season === "Fall") {
    seasonalCareer.push("encountered early autumn workload restructuring");
    seasonalCareer.push("prepared for the busy Q4 push");
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WEATHER EFFECTS ON WORK RHYTHM
  // ═══════════════════════════════════════════════════════════════════════════
  var weatherCareer = [];
  if (weather.type === "rain" || weather.type === "fog") {
    weatherCareer.push("was affected by weather-related workplace slowdowns");
    weatherCareer.push("had a longer commute due to weather");
  }
  if (weather.type === "hot") {
    weatherCareer.push("felt summer heat influence workplace mood");
  }
  if (weather.type === "cold") {
    weatherCareer.push("noticed cold weather affecting commute and mood");
  }

  // Weather mood effects
  var weatherMoodCareer = [];
  if (weatherMood.irritabilityFactor && weatherMood.irritabilityFactor > 0.3) {
    weatherMoodCareer.push("noticed workplace tension from weather stress");
  }
  if (weatherMood.perfectWeather) {
    weatherMoodCareer.push("enjoyed the pleasant commute to work");
    weatherMoodCareer.push("felt energized by the beautiful weather");
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CHAOS → WORKPLACE CHATTER/STRESS
  // ═══════════════════════════════════════════════════════════════════════════
  var chaosCareer = chaos.length > 0 ? [
    "noticed workplace discussion reacting to recent city events",
    "felt subtle workplace tension due to city happenings"
  ] : [];

  // ═══════════════════════════════════════════════════════════════════════════
  // SENTIMENT → WORKPLACE MORALE
  // ═══════════════════════════════════════════════════════════════════════════
  var sentimentCareer = [];
  if (dynamics.sentiment >= 0.3) sentimentCareer.push("felt improved workplace morale");
  if (dynamics.sentiment <= -0.3) sentimentCareer.push("felt uneasy workplace atmosphere");

  // ═══════════════════════════════════════════════════════════════════════════
  // ECONOMIC MOOD → JOB SECURITY FEELINGS
  // ═══════════════════════════════════════════════════════════════════════════
  var econCareer = [];
  if (econMood <= 35) {
    econCareer.push("felt economic uncertainty affecting workplace mood");
    econCareer.push("noticed colleagues discussing job market concerns");
  }
  if (econMood >= 65) {
    econCareer.push("sensed optimism about career opportunities");
    econCareer.push("noticed positive workplace energy from economic news");
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HOLIDAY-SPECIFIC CAREER NOTES (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════
  var holidayCareer = [];

  // Long weekend holidays

  // Thanksgiving
  if (holiday === "Thanksgiving") {
    holidayCareer.push("prepared for the holiday break");
    holidayCareer.push("wrapped up projects before the long weekend");
    holidayCareer.push("participated in workplace holiday potluck");
  }

  // Holiday season (Christmas)
  if (holiday === "Holiday") {
    holidayCareer.push("felt the holiday slowdown at work");
    holidayCareer.push("exchanged holiday greetings with colleagues");
    holidayCareer.push("navigated year-end administrative tasks");
  }

  // New Year
  if (holiday === "NewYear" || holiday === "NewYearsEve") {
    holidayCareer.push("set workplace goals for the new year");
    holidayCareer.push("participated in workplace new year discussions");
    holidayCareer.push("felt the fresh-start energy at work");
  }

  // Retail/service holidays
  if (holiday === "Valentine" || holiday === "MothersDay" || holiday === "FathersDay") {
    holidayCareer.push("noticed increased retail activity");
    holidayCareer.push("felt the holiday rush in service industries");
  }

  // Black Friday (day after Thanksgiving)

  // Back to school
  if (holiday === "BackToSchool") {
    holidayCareer.push("adjusted to new school year schedules");
    holidayCareer.push("noticed the end-of-summer workplace shift");
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FIRST FRIDAY CAREER NOTES (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════
  var firstFridayCareer = isFirstFriday ? [
    "made plans to attend First Friday after work",
    "felt the end-of-week creative energy",
    "left work early for First Friday art walk",
    "discussed gallery plans with coworkers"
  ] : [];

  // ═══════════════════════════════════════════════════════════════════════════
  // CREATION DAY CAREER NOTES (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════
  var creationDayCareer = isCreationDay ? [
    "reflected on their career journey",
    "felt connected to the reasons they started this work",
    "appreciated their place in the community",
    "sensed something meaningful about today's work"
  ] : [];

  // ═══════════════════════════════════════════════════════════════════════════
  // CULTURAL ACTIVITY EFFECTS (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════
  var culturalCareer = [];
  if (dynamics.culturalActivity >= 1.4) {
    culturalCareer.push("felt inspired by the city's creative energy");
    culturalCareer.push("noticed colleagues discussing cultural events");
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // COMMUNITY ENGAGEMENT EFFECTS (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════
  var communityCareer = [];
  if (dynamics.communityEngagement >= 1.3) {
    communityCareer.push("participated in workplace community initiative");
    communityCareer.push("felt connected to colleagues and neighborhood");
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // OAKLAND NEIGHBORHOOD WORKPLACE POOLS (12 neighborhoods - v2.2)
  // ═══════════════════════════════════════════════════════════════════════════

  // ═══════════════════════════════════════════════════════════════════════════
  // FINAL BASE EVENT POOL
  // ═══════════════════════════════════════════════════════════════════════════
  var basePool = [].concat(
    baseCareer,
    seasonalCareer,
    weatherCareer,
    weatherMoodCareer,
    chaosCareer,
    sentimentCareer,
    econCareer,
    holidayCareer,
    firstFridayCareer,
    creationDayCareer,
    culturalCareer,
    communityCareer
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // ITERATE THROUGH CITIZENS
  // ═══════════════════════════════════════════════════════════════════════════
  var sumTenure = 0;
  var sumLevel = 0;
  var careerCounted = 0;

  // engine.274: the walk reaches every row. Before this the loop BROKE at the tenth
  // texture event — live C101–C109 it never got past row 386 of 963, so 403 of 619
  // eligible citizens never had a career line, an overwork check or a hospital pay
  // check. LIMIT now counts texture events only (see the cap below), and the walk
  // starts at a rotated row each Cycle (rotatedScanStart_, the conduct engine's
  // stride) so the ten events are not handed to the same early rows. r stays the
  // physical row index.
  var careerScanStart = rotatedScanStart_(rows.length, cycle);
  for (var scanned = 0; scanned < rows.length; scanned++) {

    var r = (careerScanStart + scanned) % rows.length;
    var row = rows[r];

    var tier = Number(row[iTier] || 0);
    var mode = row[iClock] || "ENGINE";
    var isUNI = (row[iUNI] || "").toString().toLowerCase().startsWith("y");
    var isMED = (row[iMED] || "").toString().toLowerCase().startsWith("y");
    var isCIV = (row[iCIV] || "").toString().toLowerCase().startsWith("y");
    var neighborhood = iNeighborhood >= 0 ? (row[iNeighborhood] || '') : '';
    var tierRole = iTierRole >= 0 ? row[iTierRole] : "";
    var popId = row[iPopID];
    if (!popId) continue;

    // Only allow ENGINE Tier-3/4 non-UNI/MED/CIV
    if (mode !== "ENGINE") continue;
    if (tier !== 3 && tier !== 4) continue;
    if (isUNI || isMED || isCIV) continue;

    // engine.67 step 4 (S325 matrix): this engine had NO age gate (no BirthYear
    // read existed) and never consumed CareerStage — a child could draw a
    // promotion and a retiree could keep transitioning. Minors have no careers;
    // the retired are done (impossible-bar ruling, both hard gates).
    if (iBirthYear >= 0) {
      var cby = Number(row[iBirthYear]) || 0;
      if (cby > 1900 && cby < 2100 && (simYearOf_(ctx) - cby) < 18) continue; // engine.164
    }
    if (iCareerStage >= 0 && String(row[iCareerStage] || "").trim().toLowerCase() === "retired") continue;

    // v2.3: Load/init career state from LifeHistory
    var existing = row[iLife] ? row[iLife].toString() : "";

    // engine.52 C1 — hospital status gates career activity. Hospitalized or
    // critical: no career rolls at all this cycle; a stay >= 2 cycles takes a
    // one-time income hit (guarded by an [IncomeHit A{admitCycle}] marker so
    // it applies once per admission).
    var healthStatus = iStatus >= 0 ? String(row[iStatus] || "active").toLowerCase().trim() : "active";
    // engine.64c (S323): traded/pending hold no Oakland career — no rolls.
    // engine.67 step 4 (S325): Status=retired joins the skip — same gate as
    // CareerStage=retired above (either signal ends the career path).
    if (healthStatus === "traded" || healthStatus === "pending" || healthStatus === "detained" ||
        healthStatus === "deceased" || healthStatus === "retired") continue;
    // engine.390 (U3, agy §6.1): out of work — Unemployed, or in care / custody carrying UnemployedSinceCycle — has no
    // career to roll: no texture line, tenure, skill XP or CareerState, and no hospital pay cut taken off the benefit.
    if (outOfWork_(healthStatus, iUnempSince390 >= 0 ? row[iUnempSince390] : '')) continue;
    if (healthStatus === "hospitalized" || healthStatus === "critical") {
      var admitC = iStatusStart >= 0 ? (Number(row[iStatusStart]) || 0) : 0;
      var hitMarker = "[IncomeHit A" + admitC + "]";
      var priorHit = hospitalIncomeHit_(healthStatus, admitC, existing);
      if (priorHit) {
        row[iLife] = setHospitalIncomeState_(existing, admitC, priorHit);
        if (row[iLife] !== existing) ctx.ledger.dirty = true;
        continue;
      }
      var hospIncome = iIncome >= 0 ? (Number(row[iIncome]) || 0) : 0;
      var hospEconOk = iEconKey >= 0 && row[iEconKey] &&
        String(row[iEconKey]).trim() !== "" && String(row[iEconKey]).trim() !== "SPORTS_OVERRIDE";
      if (admitC > 0 && (cycle - admitC) >= 2 && hospIncome > 0 && hospEconOk &&
          existing.indexOf(hitMarker) < 0) {
        row[iIncome] = Math.round(hospIncome * (0.92 + roll() * 0.05)); // -3% to -8%
        var hitText = "Extended hospital stay cut into earnings";
        var hitLine = inWorldStamp_(ctx) + " — [Career-Health] " + hitText + " " + hitMarker;
        row[iLife] = existing ? (existing + "\n" + hitLine) : hitLine;
        row[iLife] = setHospitalIncomeState_(row[iLife], admitC, admitC);
        row[iLastUpd] = inWorldStamp_(ctx);  // infrastructure.22: in-world, not wall-clock
        logRows.push([ctx.now, row[iPopID], '', "Career-Health", hitText, '', cycle]);
        rows[r] = row;
      }
      continue;
    }

    // engine.393 W3 ("Only their own lines"): a citizen under care (injured, serious-condition, recovering; the bed
    // states left above) writes no overwork Strain and no workplace texture line while the switch is on. The career
    // still turns — tenure, skill, CareerState — and every roll is taken, so only these citizens' lines change.
    var careSkip393 = (typeof careGroupOf_ === 'function') && careGroupOf_(healthStatus, S.careRule) !== 'none';

    // engine.32 T5 — Drive dial scales career-event frequency (0.5..1.5).
    // null bands (no DialState) -> base rates unchanged.
    var dialBands = getCitizenDialBands_(ctx, popId, iDialState >= 0 ? (row[iDialState] || "") : "");
    // engine.182 (S438, builder: "what does that trait do?"): AMBITION COSTS. A citizen at the
    // top of drive whose composure sits at or below neutral is working themselves thin —
    // Strain, and it never adapts (PRESSURE_NO_ADAPT). By the numbers (engine.349 Task 14):
    // the odds of a Strain week are (drive: 0 at 70, half at 80, sure at 90) x (composure:
    // sure at 50 and under, half at 60, 0 at 70); a draw is spent only when the odds are
    // between 0 and 1.
    // One pressure tag per citizen per cycle still applies (the hood tint claims first).
    // engine.274: checked for every row that clears the gates above (it sat behind the
    // event cap), and `existing` is re-read after it — a texture event below rebuilt the
    // cell from the stale copy and overwrote the Strain line just written.
    var overworkP = (dialBands && iLife >= 0)
      ? dialHigh_(dialBands.current.drive, 2) * (1 - dialHigh_(dialBands.current.composure, 1)) : 0;
    if (overworkP > 0 && (overworkP >= 1 || roll() < overworkP) && !careSkip393) {
      emitPressureTag_(ctx, row, iLife, popId, 'overwork', pressureText_('overwork', cycle + r));
      existing = row[iLife] ? row[iLife].toString() : "";
    }

    // engine.274: the cap bounds TEXTURE events (and their draws), not reach. Past it a
    // row parses no career state and draws nothing. The hospital pay hit above is not
    // capped: a stay long enough takes it at any row.
    if (count >= LIMIT) continue;

    var st = parseCareerStateFromLife_(existing);
    if (!st.industry) st.industry = pickInitialIndustry_(tierRole);
    if (!st.employer) st.employer = pickEmployerType_(st.industry);
    if (!st.level) st.level = 1;
    if (st.tenure === null || st.tenure === undefined) st.tenure = 0;

    // v2.3: Advance tenure + small skill gain
    st.tenure += 1;
    var focus = chooseSkillFocus_(st.industry);
    var xp = 0.01 + (roll() * 0.02);
    if (econMood >= 65) xp += 0.005;
    if (econMood <= 35) xp -= 0.004;
    xp = clamp(xp, 0.004, 0.04);
    addSkillXP_(st, focus, xp);

    // ═══════════════════════════════════════════════════════════════════════
    // DRIFT PROBABILITY
    // ═══════════════════════════════════════════════════════════════════════
    var chance = 0.02;

    // Weather-based noise
    if (weather.impact >= 1.3) chance += 0.01;

    // Weather mood
    if (weatherMood.comfortIndex && weatherMood.comfortIndex < 0.35) chance += 0.005;

    // Seasonal workplace rhythms
    if (season === "Fall") chance += 0.01;
    if (season === "Spring") chance += 0.005;

    // City sentiment
    if (dynamics.sentiment <= -0.3) chance += 0.015;

    // Economic stress increases career awareness
    if (econMood <= 35) chance += 0.01;
    if (econMood >= 65) chance += 0.005;

    // Chaos influence
    if (chaos.length > 0) chance += 0.015;

    // Holiday priority boost (v2.2)
    if (holidayPriority === "major") chance += 0.01;
    else if (holidayPriority === "minor") chance += 0.005;

    // Long weekend holidays boost (v2.2)
    if (holiday === "Thanksgiving") {
      chance += 0.008;
    }

    // First Friday boost (v2.2) - especially in arts neighborhoods
    if (isFirstFriday) {
      if (neighborhood === "Uptown" || neighborhood === "KONO" || neighborhood === "Jack London") {
        chance += 0.015;
      } else {
        chance += 0.005;
      }
    }

    // Creation Day boost (v2.2)
    if (isCreationDay) chance += 0.008;

    // Cultural activity boost (v2.2)
    if (dynamics.culturalActivity >= 1.4) chance += 0.005;

    // Community engagement boost (v2.2)
    if (dynamics.communityEngagement >= 1.3) chance += 0.005;

    // v2.3: Extreme macro conditions slightly increase "career notable" likelihood
    var macroP = getMacroPressure_(econMood);
    if (macroP <= -0.65 || macroP >= 0.7) chance += 0.006;

    // Drive dial scales career-event frequency (dialBands read above, before the cap).
    if (dialBands) chance *= dialBands.careerFreq;

    // Cap chance
    if (chance > 0.14) chance = 0.14;
    if (!chanceHit(chance)) continue;

    // ═══════════════════════════════════════════════════════════════════════
    // BUILD CITIZEN-SPECIFIC POOL
    // ═══════════════════════════════════════════════════════════════════════
    var pool = basePool.slice();

    // Add neighborhood events
    pool = pool.concat(hoodTexturePool_(ctx, neighborhood, CAREER_TEXTURE_BY_CHARACTER_, CAREER_TEXTURE_BESPOKE_, 'runCareerEngine_'));

    // v2.3: occasional training flavor
    if (chanceHit(0.25)) pool = pool.concat(trainingPool);

    // engine.135 E2 (S399): no free transitions here — the employer's success
    // decides promotions and layoffs (applyEmployerSuccess_, run before this
    // loop); hires are the matcher's. This loop is career texture only.
    var tEv = null;

    // Choose drift output
    var pick = null;
    var stamp = inWorldStamp_(ctx);

    // engine.350 Task 7: the drawn line is written under the dial it moves and which way, by what it
    // says (CAREER_SIGN_BY_TEXT_, file scope), at the everyday size — or it is not written. The draw
    // is never rerolled, so the dice run as before; a line not written still counts against LIMIT.
    // (Was: bare Career / Career-FirstFriday / -CreationDay / -Holiday = drive +4, Career-Training +3.)
    // engine.380 R1/R2a: a boss / colleague / shift / paycheck line only for a citizen whose job it fits
    // (utilities/workLines.js); same one roll, so only the citizens it does not fit draw differently.
    // R9: an "at work" line for anyone who works, the self-employed included.
    var cAge = (iBirthYear >= 0 && Number(row[iBirthYear]) > 1900) ? simYearOf_(ctx) - Number(row[iBirthYear]) : null;
    var cEmp = iEmployerBizId >= 0 ? row[iEmployerBizId] : '', cRole = iRoleW380 >= 0 ? row[iRoleW380] : 'job', cSt = iStatus >= 0 ? row[iStatus] : '';
    pool = workLinePool_(pool, workLineFits_(cEmp, cRole, cSt, cAge), worksAtAll_(cEmp, cRole, cSt, cAge));
    pick = pool[Math.floor(roll() * pool.length)];
    if (trainingPool.indexOf(pick) >= 0) S.careerSignals.training += 1;
    var signed = careerTextureTag_(pick);
    var eventTag = signed.tag;
    if (!eventTag) {
      S.engine299 = S.engine299 || { noDial: 0, noDialBySource: {} };
      S.engine299.noDial++;
      var cKey = 'runCareerEngine:Career:' + signed.why;
      S.engine299.noDialBySource[cKey] = (S.engine299.noDialBySource[cKey] || 0) + 1;
    }

    // v2.3: derived income + aggregates
    st.incomeBand = inferIncomeBand_(st.industry, st.level);
    st.careerMod = deriveCareerMod_(st.level, st.tenure);
    S.careerSignals.industries[st.industry] = (S.careerSignals.industries[st.industry] || 0) + 1;

    var line = (eventTag && !careSkip393) ? (stamp + " — [" + eventTag + "] " + pick) : "";
    var lifeOut = line ? (existing ? (existing + "\n" + line) : line) : existing;

    // v2.3: persist CareerState occasionally or always on transition
    var shouldPersistState = !!tEv || chanceHit(0.20);
    if (shouldPersistState) {
      var stateLine = stamp + " — [CareerState] " +
        "industry=" + st.industry +
        "|employer=" + st.employer +
        "|level=" + st.level +
        "|tenure=" + st.tenure +
        "|income=" + st.incomeBand +
        "|careerMod=" + st.careerMod +
        "|lastT=" + (st.lastTransition || 0) +
        "|skill=" + encodeSkill_(st.skill) +
        "|bizId=" + (iEmployerBizId >= 0 ? safeStr(row[iEmployerBizId]) : "") +
        "|Updated:c" + cycle;
      lifeOut = lifeOut ? (lifeOut + "\n" + stateLine) : stateLine;
    }

    if (line || shouldPersistState) {
      row[iLife] = lifeOut;
      row[iLastUpd] = inWorldStamp_(ctx);  // infrastructure.22: in-world, not wall-clock
    }

    // v2.3: batch logs (no appendRow inside loop)
    if (line) {
      logRows.push([
        ctx.now,
        row[iPopID],
        '',
        eventTag,
        pick,
        '',
        cycle
      ]);
    }
    if (shouldPersistState) {
      logRows.push([
        ctx.now,
        row[iPopID],
        '',
        "CareerState",
        // engine.380 R8 ("The real employer"): the log row names the employer of record; the cell line keeps
        // the size class the career state parses back for its own arithmetic.
        ("industry=" + st.industry + "|employer=" + employerOfRecordLabel_(ctx, iEmployerBizId >= 0 ? row[iEmployerBizId] : '') + "|level=" + st.level + "|careerMod=" + st.careerMod),
        '',
        cycle
      ]);
    }

    rows[r] = row;
    if (line) S.eventsGenerated = (S.eventsGenerated || 0) + 1;
    count++;

    sumTenure += st.tenure;
    sumLevel += st.level;
    careerCounted += 1;
  }

  // Phase 42 §5.6: flip ctx.ledger.dirty; consolidated commit at Phase 10.
  ctx.ledger.dirty = true;

  // ═══════════════════════════════════════════════════════════════════════════
  // v2.6 (S336, engine.83/employment-living-system Task 4): BUSINESS HEADCOUNT
  // WRITE-BACK + RECONCILIATION — the missing reverse edge. The cycle's tracked
  // movement (businessDeltas) moves Business_Ledger.Employee_Count, and a stated
  // headcount sitting BELOW the tracked count becomes firings among tracked
  // citizens (Mike-direct S335: 100→90 with 93 tracked = 3 fired). Runs before
  // the LifeHistory flush so firings ride the same batch; own try/catch so a
  // reconciliation bug can never poison the career events already generated.
  // ═══════════════════════════════════════════════════════════════════════════
  // v2.7 (S336, employment-living-system Task 7): field-matched rehiring runs
  // BEFORE the reconciliation — its hires register businessDeltas.gained, so
  // the write-back below grows the stated headcount with each hire (the
  // business literally grew), and citizens fired by THIS cycle's reconcile
  // only become eligible next cycle: unemployment is a lived state.
  // engine.286 Task 2: the promotion die before the business budget, so a held medium break
  // reaches this Cycle's promotion order. Isolated: a fault logs an Engine_Errors row and
  // leaves the employer budget, the matcher and the reconcile to run as before.
  try {
    applyPromotionDie_(ctx, cycle, rng, roll, logRows, S);
  } catch (dieErr) {
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase5-PromotionDie', dieErr);
    Logger.log('runCareerEngine engine.286 promotion die failed (career events unaffected): ' + dieErr);
  }

  try {
    // engine.135 E2 (S399): employer success first — promotions/raises where a
    // business grows, layoffs where it shrinks — then the hiring windows.
    applyEmployerSuccess_(ctx, cycle, roll, logRows, S, gapFactor);
    matchUnemployedToOpenings_();
  } catch (matchErr) {
    Logger.log('runCareerEngine v2.7 rehire matcher failed (career events unaffected): ' + matchErr);
  }

  try {
    reconcileBusinessHeadcounts_();
  } catch (reconErr) {
    Logger.log('runCareerEngine v2.6 headcount reconciliation failed (career events unaffected): ' + reconErr);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // v2.7 (S336, Task 7): FIELD-MATCHED REHIRING — the other half of the loop.
  // "Opening" is defined EXPLICITLY (plan Task 7 step 5): stated − tracked is
  // meaningless against a ~1:443 sample, so hiring signal = Growth_Rate.
  //   perCycle = Employee_Count × Growth_Rate/100 ÷ 52   (annual growth as cycles)
  //   openings = floor(perCycle); small growers (0 < perCycle < 1) hire 1 on a
  //   deterministic cadence: every N = clamp(round(1/perCycle), 1, 52) cycles,
  //   phase-shifted by sheet row so the whole city doesn't hire on one cycle.
  // Same-field first: candidate's SkillTags (pipe-separated category tags, the
  // 15-field taxonomy) must include the business's category. Cross-field is
  // possible but RARE — only when a hiring window found zero same-field
  // candidates AND the window's (cycle + row) % 4 === 0 — and reads as a
  // career change in LifeHistory, never a shuffle.
  // ═══════════════════════════════════════════════════════════════════════════

  // Business Sector (free text) → SkillTags category. MUST stay in vocab-sync
  // with the SkillTags backfill (S336) — canonical 15-category strings only.
  // Rule ORDER is load-bearing — audited against every live Sector string
  // (S336 bench C103 fire caught 'Cloud Infrastructure'→Transit via the
  // 'infrastructure' substring; the audit then caught 'Hospitality'→Healthcare
  // via 'hospital', and 'Public Services'/'Housing & Social Services' falling
  // to Small Business because 'services' outran the civic rule).
  // sectorCategory_ lifted to file scope (engine.135 D2/D4, S399) — pure;
  // generationalWealthEngine.js reads the same map.

  function matchUnemployedToOpenings_() {
    if (iEmployerBizId < 0) return;
    var iTags = idx('SkillTags');
    if (iTags < 0) { Logger.log('v2.7 rehire matcher skipped: SkillTags column missing'); return; }
    // infrastructure.22: a hire's new pay is written to Income unguarded below; a missing column made
    // row[-1] = ... a silent loss. Refused by name before any hire moves.
    if (iIncome < 0) throw new Error('runCareerEngine_ rehire matcher: Simulation_Ledger missing Income');
    var iRoleM = idx('RoleType'); // engine.170: the hire's job follows the employer's field

    var bizSheet = ctx.ss ? ctx.ss.getSheetByName('Business_Ledger') : null;
    if (!bizSheet) return;
    var bizData = bizSheet.getDataRange().getValues();
    if (bizData.length < 2) return;
    var bh = bizData[0];
    var bId = -1, bNm = -1, bCount = -1, bSec = -1, bGrow = -1;
    for (var hc = 0; hc < bh.length; hc++) {
      var hn = String(bh[hc]).trim();
      if (hn === 'BIZ_ID') bId = hc;
      else if (hn === 'Name') bNm = hc;
      else if (hn === 'Employee_Count') bCount = hc;
      else if (hn === 'Sector') bSec = hc;
      else if (hn === 'Growth_Rate') bGrow = hc;
    }
    if (bId < 0 || bCount < 0 || bGrow < 0) return;

    // ── the unemployed pool: Status Unemployed ENGINE adults (18-64), no employer, tagged ──
    // engine.390 (U4, builder 2026-12-09): the pool is the Unemployed citizens — no longer "Active with a blank
    // employer" — and not anyone laid off this Cycle (UnemployedSinceCycle = cycle): unemployment is a lived state,
    // the rule the reconcile already keeps by running after this (agy §1.4).
    var simYear = simYearOf_(ctx, cycle);
    var ux390m = unemploymentCols_(ctx.ledger.headers);
    var pool = [];
    for (var ur = 0; ur < rows.length; ur++) {
      var uRow = rows[ur];
      if (!isUnemployedStatus_(uRow[iStatus])) continue;
      if (iUnempSince390 >= 0 && unemployedSinceOf_(uRow[iUnempSince390]) === Number(cycle)) continue;
      if (safeStr(uRow[iClock]).trim().toUpperCase() === 'GAME') continue; // engine.307 (codex gate 7): intake mints write 'Game'
      // engine.135 E3 (S401, builder direction points 5/14 — every old system
      // forcing employment ends): only a citizen WITHOUT a job is a candidate.
      // UNTRACKED means employed at an off-ledger business — the S357 rule that
      // let the matcher lift them out of that job into a tracked one was a
      // standing job-hop with no event behind it (≈7 lives/cycle on the bench).
      var uEmp = safeStr(uRow[iEmployerBizId]).trim();
      if (uEmp !== '') continue;
      if (iEconKey >= 0 && safeStr(uRow[iEconKey]).trim() === 'SPORTS_OVERRIDE') continue;
      var uBy = Number(uRow[iBirthYear]) || 0;
      if (uBy > 0) { var uAge = simYear - uBy; if (uAge < 18 || uAge >= 65) continue; }
      var tags = safeStr(uRow[iTags]).trim();
      if (!tags) continue; // untagged citizens aren't matchable — blank is honest
      pool.push({ r: ur, tags: tags.split('|'), income: Number(uRow[iIncome]) || 0, pop: safeStr(uRow[iPopID]),
        edu: iEduLevel >= 0 ? credentialRankOf_(uRow, iEduLevel) : 0, eduLabel: iEduLevel >= 0 ? safeStr(uRow[iEduLevel]).trim() : '',
        tier: Math.round(Number(uRow[iTier])) || 4 }); // engine.151: the rung pays on the slot order
    }
    if (!pool.length) return;

    // engine.260 (builder-ruled 2026-09-25, "if we leave a couple open"): a
    // civic establishment's authored openings (Initiative_Tracker.OpenTrackedSlots,
    // published as S.civicOpenSlots by civicInitiativeEngine_ earlier this same
    // Phase 5) can pull an ALREADY-EMPLOYED citizen — "citizens with jobs can move
    // to new jobs". Scoped strictly to businesses in S.civicOpenSlots; every other
    // business keeps the engine.135 E3 unemployed-only rule untouched. Pool =
    // Active, tagged, working-age, ambition posture 'climb' (maneuverPostureOf_ —
    // openness to a jump; NOT maneuverWillingCrossField_, which tests willingness
    // to change fields and is the wrong question for a same-field mover). Any
    // current employer counts, including UNTRACKED/SELF_EMPLOYED sentinels (no
    // Business_Ledger row to reconcile for those — the depart side is a no-op).
    var civicOpenSlots = (S.civicOpenSlots && Object.keys(S.civicOpenSlots).length) ? S.civicOpenSlots : null;
    var civicMovers = [], bizNameById_ = {};
    if (civicOpenSlots) {
      for (var cb = 1; cb < bizData.length; cb++) {
        var cbId = String(bizData[cb][bId] || '').trim();
        if (cbId) bizNameById_[cbId] = String(bNm >= 0 ? (bizData[cb][bNm] || cbId) : cbId);
      }
      for (var mr = 0; mr < rows.length; mr++) {
        var mRow = rows[mr];
        if (safeStr(mRow[iStatus]).trim() !== 'Active') continue;
        if (safeStr(mRow[iClock]).trim().toUpperCase() === 'GAME') continue;
        if (iEconKey >= 0 && safeStr(mRow[iEconKey]).trim() === 'SPORTS_OVERRIDE') continue;
        var mEmp = safeStr(mRow[iEmployerBizId]).trim();
        if (!mEmp) continue; // the unemployed pool above already covers no-employer citizens
        var mBy = Number(mRow[iBirthYear]) || 0;
        if (mBy > 0) { var mAge = simYear - mBy; if (mAge < 18 || mAge >= 65) continue; }
        var mTags = safeStr(mRow[iTags]).trim();
        if (!mTags) continue;
        if (typeof maneuverPostureOf_ !== 'function') continue;
        var mPosture = maneuverPostureOf_(ctx, safeStr(mRow[iPopID]));
        // engine.286 N31: an unblocked WORK aim is admitted as at climb (maneuverAtClimb_)
        if ((!mPosture || mPosture.posture !== 'climb') &&
            !(typeof maneuverAtClimb_ === 'function' && maneuverAtClimb_(ctx, safeStr(mRow[iPopID]), 'work', 'work.movers'))) continue;
        civicMovers.push({ r: mr, tags: mTags.split('|'), income: Number(mRow[iIncome]) || 0, pop: safeStr(mRow[iPopID]),
          edu: iEduLevel >= 0 ? credentialRankOf_(mRow, iEduLevel) : 0, eduLabel: iEduLevel >= 0 ? safeStr(mRow[iEduLevel]).trim() : '',
          tier: Math.round(Number(mRow[iTier])) || 4, oldBizId: mEmp });
      }
    }
    var civicTaken = {}; // civicMovers index → true

    // A fresh, single read of Initiative_Tracker, resolved by BizID at the
    // moment this cycle's fills are about to be queued — not the coordinates
    // civicInitiativeEngine_ captured minutes earlier this same cycle. The
    // Node-side hourly civic tick (cron-civic-run.js) writes this same tab on
    // its own cadence, independent of the weekly engine fire, and can append a
    // row (INIT-008 landed that way) between that publish and now. Reading it
    // fresh here — synchronously, with nothing able to write between this read
    // and the intent this function queues moments later — is the only safe
    // point to capture a row number.
    var civicTrackerRowByBiz = {}, civicTrackerSlotsCol = -1;
    if (civicOpenSlots) {
      var civicTrackerSheet = ctx.ss ? ctx.ss.getSheetByName('Initiative_Tracker') : null;
      if (civicTrackerSheet) {
        var civicTrackerData = civicTrackerSheet.getDataRange().getValues();
        if (civicTrackerData.length >= 2) {
          var ctHeader = civicTrackerData[0];
          var ctBizCol = ctHeader.indexOf('BizID'), ctSlotsCol = ctHeader.indexOf('OpenTrackedSlots');
          civicTrackerSlotsCol = ctSlotsCol + 1;
          if (ctBizCol >= 0 && ctSlotsCol >= 0) {
            for (var ctr = 1; ctr < civicTrackerData.length; ctr++) {
              var ctBizId = String(civicTrackerData[ctr][ctBizCol] || '').trim();
              if (ctBizId) civicTrackerRowByBiz[ctBizId] = ctr + 1;
            }
          }
        }
      }
    }

    // ── hiring windows, deterministic business order (sheet order) ──
    var hired = 0, crossField = 0;
    var taken = {}; // pool index → true
    for (var br3 = 1; br3 < bizData.length; br3++) {
      var bizId2 = String(bizData[br3][bId] || '').trim();
      var civicSlot = civicOpenSlots && bizId2 ? civicOpenSlots[bizId2] : null;
      var stated = Number(bizData[br3][bCount]);
      var growth = Number(bizData[br3][bGrow]);
      if ((isNaN(stated) || isNaN(growth) || growth <= 0 || stated <= 0) && !civicSlot) continue;
      if (!bizId2) continue;
      var cat = sectorCategory_(bSec >= 0 ? bizData[br3][bSec] : ''); // never null unstrict; a sports org hires (engine.307)

      // engine.135 E2: dial-steered, unless the business also carries a civic
      // opening. A civic window bypasses gapFactor (a req, not attractor odds)
      // and never adds to the growth count — Math.max, not +, keeps this at
      // one fill per cycle total, growth or civic, whichever asked.
      var perCycle = (!isNaN(stated) && !isNaN(growth) && growth > 0 && stated > 0) ? (stated * growth / 100) / 52 * gapFactor : 0;
      var openings = Math.floor(perCycle);
      if (openings < 1 && perCycle > 0) {
        var cadence = Math.max(1, Math.min(52, Math.round(1 / perCycle)));
        if ((Number(cycle) + br3) % cadence === 0) openings = 1;
      }
      if (civicSlot && civicSlot.slots > 0) openings = Math.max(openings, 1);
      if (openings < 1) continue;

      // same-field candidates first: SkillTags carry the business's category
      var bizSector = bSec >= 0 ? bizData[br3][bSec] : '';
      var barred = function (r0, tags0) { return sportsHireBars_(bizSector, iRoleM >= 0 ? rows[r0][iRoleM] : '', tags0); }; // engine.307
      var sameField = [];
      for (var pi = 0; pi < pool.length; pi++) {
        if (taken[pi]) continue;
        if (barred(pool[pi].r, pool[pi].tags)) continue;
        if (tagsInCategory_(pool[pi].tags, cat)) sameField.push(pi); // engine.145: aliased catalog tags count
      }
      // engine.144: poorest band first, then the credential (one cause, not a gate)
      sameField.sort(function (a, b4) { return hireSlotOrder_(pool[a], pool[b4]); });

      var slots = sameField.slice(0, openings);
      var leftOut = sameField.length > openings ? pool[sameField[openings]] : null;
      // engine.179 (S438): the LAST slot is contested when the first left-out candidate
      // shares its need band — drive (its number on the signed scale) + credential, the dice
      // decide, the underdog can win. The need sort stays: poorest first is the cause.
      if (leftOut && openings > 0 && typeof contestRoll_ === 'function') {
        var lastIdx = slots[openings - 1], outIdx = sameField[openings];
        if (hireIncomeBand_(pool[lastIdx].income, pool[lastIdx].tier) === hireIncomeBand_(leftOut.income, leftOut.tier)) {
          var bandsIn = getCitizenDialBands_(ctx, pool[lastIdx].pop, iDialState >= 0 ? (rows[pool[lastIdx].r][iDialState] || '') : '');
          var bandsOut = getCitizenDialBands_(ctx, leftOut.pop, iDialState >= 0 ? (rows[leftOut.r][iDialState] || '') : '');
          var cr = contestRoll_(S, roll,
            { drive: bandsIn ? bandsIn.pos.drive : 0, credential: credentialBand_(pool[lastIdx].eduLabel) },
            { drive: bandsOut ? bandsOut.pos.drive : 0, credential: credentialBand_(leftOut.eduLabel) },
            'job-slot', pool[lastIdx].pop, leftOut.pop);
          if (!cr.aWins) { slots[openings - 1] = outIdx; leftOut = pool[lastIdx]; }
        }
      }
      // engine.157: the citizen's side of the E3 ruling — a window with ZERO
      // same-field candidates may take an unemployed climber open enough to
      // change fields (maneuverWillingCrossField_). The citizen chooses the
      // field change as their own move; the business never fills a slot with
      // an unwilling stranger. Reads as Career-FieldChange below, as before.
      if (!sameField.length && typeof maneuverWillingCrossField_ === 'function') {
        var willing = [];
        for (var wi = 0; wi < pool.length; wi++) {
          if (taken[wi]) continue;
          if (barred(pool[wi].r, pool[wi].tags)) continue;
          if (maneuverWillingCrossField_(ctx, rows[pool[wi].r][iPopID])) willing.push(wi);
        }
        willing.sort(function (a, b5) { return hireSlotOrder_(pool[a], pool[b5]); });
        slots = willing.slice(0, openings);
      }
      // engine.135 E3 (S401): the cross-field fallback is gone. "Rare" was a
      // 1-in-4 window PER BUSINESS — across ~180 businesses it fired 5–10
      // times a cycle, hiring an electrician at a bar and a line cook at a tech
      // firm. A field change is a story in a life, never a filler for an open
      // slot. A business with no same-field candidate keeps the slot open.

      for (var sv = 0; sv < slots.length; sv++) {
        var hIdx = slots[sv];
        var hRow = rows[pool[hIdx].r];
        var isCross = !tagsInCategory_(pool[hIdx].tags, cat);
        // engine.390 (agy §3.1, re-review §2.3): the wage is priced as a wage — LastPay, else the title's going rate —
        // BEFORE the field branch, so a priced cross-field entry job (np below) still wins and the same- / cross-field
        // multiplier applies to whichever stands; a benefit is never the base of a wage. Then the hire ends the status.
        var base390 = unemployedWageBase_(hRow, ux390m, ctx.ledger.headers, hRow[iPopID], iCareerStage >= 0 ? hRow[iCareerStage] : '');
        if (base390 !== null) hRow[iIncome] = base390;
        endUnemployment_(hRow, ux390m);
        hRow[iEmployerBizId] = bizId2;
        // engine.170 (2026-09-07, builder: business in its sector): a citizen hired
        // into a field their current job is not in takes an entry job IN that field
        // (the settlement table's first job for it, banded by credential) and the
        // current-field tag follows (engine.146 two truths). Before this a taxi
        // driver could be hired by a clinic and stay a taxi driver on the clinic's
        // payroll. A same-field hire keeps the role they have.
        if (iRoleM >= 0 && typeof roleFieldOf_ === 'function' && typeof SETTLE_ROLES_BY_FIELD !== 'undefined' && SETTLE_ROLES_BY_FIELD[cat]) {
          if (!hireRoleInField_(hRow[iRoleM], pool[hIdx].tags, cat)) {
            var eduRank = Number(pool[hIdx].edu) || 0;
            var newRole = SETTLE_ROLES_BY_FIELD[cat][eduRank >= 4 ? 'rich' : eduRank >= 1 ? 'solid' : 'rough'];
            // engine.290: the transit entry job at BART is a train, not a bus — the floor of
            // named crew comes from the builder's mints; this only grows the headcount.
            if (newRole === 'Transit Operator Trainee' && bizId2 === 'BIZ-00014') newRole = 'Train Operator';
            hRow[iRoleM] = newRole;
            // engine.354 (builder 2026-11-20: a key that names a job the citizen does not hold is broken): the key follows
            // the job. A row that carries a profile key takes the new title's (catalogRoleKey_, the settlement's fallback:
            // the title itself); a row with no key keeps none — the key's presence is the money engine's seeded switch.
            if (iEconKey >= 0 && typeof roleTagFor_ === 'function' && safeStr(hRow[iEconKey]).trim() !== '' && safeStr(hRow[iEconKey]).trim() !== 'SPORTS_OVERRIDE') hRow[iEconKey] = roleTagFor_(newRole);
            if (typeof setCurrentField_ === 'function') hRow[iTags] = setCurrentField_(hRow[iTags], cat);
            if (typeof jobReferencePay_ === 'function') { var np = jobReferencePay_(newRole, hRow[iTags], hRow[idx('CareerStage')], hRow[iPopID], (typeof payProfileFromRow_ === 'function') ? payProfileFromRow_(ctx.ledger.headers, hRow, bGrow >= 0 ? Number(bizData[br3][bGrow]) : null) : null); if (np !== null) hRow[iIncome] = np; }
            isCross = true; // the story is a field change whichever token matched
          }
        }
        var hInc = Number(hRow[iIncome]) || 0;
        if (hInc > 0) {
          // same-field rehire recovers ground (+5-10%); a career change starts flatter
          hRow[iIncome] = Math.round(hInc * (isCross ? (0.95 + roll() * 0.10) : (1.05 + roll() * 0.05)));
        }
        hRow[iLastUpd] = inWorldStamp_(ctx);  // infrastructure.22: in-world, not wall-clock
        var bizName = String(bNm >= 0 ? (bizData[br3][bNm] || bizId2) : bizId2);
        var hireTag = isCross ? 'Career-FieldChange' : 'Career-Hired';
        var hireText = isCross
            ? 'Changed fields — hired at ' + bizName + ' (' + cat + ')'
            : 'Hired at ' + bizName + (
                // engine.151: the rung counted when the one left out was poorer on the raw band
                (leftOut && hireIncomeBand_(leftOut.income, 4) < hireIncomeBand_(pool[hIdx].income, 4))
                  ? ' (Tier ' + pool[hIdx].tier + ' counted)' :
                (leftOut && hireIncomeBand_(leftOut.income, leftOut.tier) === hireIncomeBand_(pool[hIdx].income, pool[hIdx].tier) &&
                 (Number(leftOut.edu) || 0) < (Number(pool[hIdx].edu) || 0) && pool[hIdx].eduLabel)
                  ? ' (the ' + pool[hIdx].eduLabel + ' counted)' : '');
        appendCareerLifeLine_(ctx, hRow, iLife, cycle, hireTag, hireText); // engine.201 W1a
        logRows.push([ctx.now, hRow[iPopID], '', hireTag, hireText, '', cycle]);
        if (!S.careerSignals.businessDeltas[bizId2]) S.careerSignals.businessDeltas[bizId2] = { gained: 0, lost: 0 };
        S.careerSignals.businessDeltas[bizId2].gained += 1; // reconcile below grows stated with the hire
        S.careerSignals.transitions += 1;
        S.eventsGenerated = (S.eventsGenerated || 0) + 1;
        taken[hIdx] = true;
        hired++;
        if (isCross) crossField++;
      }

      // engine.260: the civic window's own remaining count — the unemployed fill
      // above already took its share of `openings` for THIS business; only the
      // shortfall (typically 0 or 1, since a civic opening only ever bumps
      // openings to 1) may pull a mover. One employer, one job change per fill.
      if (civicSlot && civicSlot.slots > 0) {
        var civicRemaining = openings - slots.length;
        if (civicRemaining > 0) {
          var civicCandidates = [];
          for (var cm = 0; cm < civicMovers.length; cm++) {
            if (civicTaken[cm]) continue;
            if (civicMovers[cm].oldBizId === bizId2) continue; // already works here
            if (barred(civicMovers[cm].r, civicMovers[cm].tags)) continue;
            if (tagsInCategory_(civicMovers[cm].tags, cat)) civicCandidates.push(cm);
          }
          civicCandidates.sort(function (a, b6) { return hireSlotOrder_(civicMovers[a], civicMovers[b6]); });
          var civicSlotsFilled = Math.min(civicRemaining, civicSlot.slots, civicCandidates.length);
          for (var cf = 0; cf < civicSlotsFilled; cf++) {
            var cIdx = civicCandidates[cf];
            var cMover = civicMovers[cIdx];
            var cRow = rows[cMover.r];
            var oldBizName = bizNameById_[cMover.oldBizId] || cMover.oldBizId;
            var newBizName = String(bNm >= 0 ? (bizData[br3][bNm] || bizId2) : bizId2);
            var cIsCross = !tagsInCategory_(cMover.tags, cat);
            cRow[iEmployerBizId] = bizId2;
            // engine.170/engine.146 two truths, same as the unemployed hire path
            // above: carrying the tag isn't the same as CURRENT field — a mover
            // whose RoleType isn't in `cat` takes the entry job IN that field.
            if (iRoleM >= 0 && typeof roleFieldOf_ === 'function' && typeof SETTLE_ROLES_BY_FIELD !== 'undefined' && SETTLE_ROLES_BY_FIELD[cat]) {
              if (!hireRoleInField_(cRow[iRoleM], cMover.tags, cat)) {
                var cEduRank = Number(cMover.edu) || 0;
                var cNewRole = SETTLE_ROLES_BY_FIELD[cat][cEduRank >= 4 ? 'rich' : cEduRank >= 1 ? 'solid' : 'rough'];
                cRow[iRoleM] = cNewRole;
                // engine.354: the key follows the job, same as the unemployed hire path above.
                if (iEconKey >= 0 && typeof roleTagFor_ === 'function' && safeStr(cRow[iEconKey]).trim() !== '' && safeStr(cRow[iEconKey]).trim() !== 'SPORTS_OVERRIDE') cRow[iEconKey] = roleTagFor_(cNewRole);
                if (typeof setCurrentField_ === 'function') cRow[iTags] = setCurrentField_(cRow[iTags], cat);
                if (typeof jobReferencePay_ === 'function') {
                  var cNp = jobReferencePay_(cNewRole, cRow[iTags], cRow[idx('CareerStage')], cRow[iPopID],
                    (typeof payProfileFromRow_ === 'function') ? payProfileFromRow_(ctx.ledger.headers, cRow, bGrow >= 0 ? Number(bizData[br3][bGrow]) : null) : null);
                  if (cNp !== null) cRow[iIncome] = cNp;
                }
                cIsCross = true;
              }
            }
            // same two-step pattern as the unemployed hire path: a field change
            // may have just set a fresh reference wage above; the chosen-move
            // multiplier below applies to whatever's in iIncome now, exactly as
            // the unemployed path does.
            var cInc = Number(cRow[iIncome]) || 0;
            if (cInc > 0) {
              cRow[iIncome] = Math.round(cInc * (cIsCross ? (0.95 + roll() * 0.10) : (1.05 + roll() * 0.05)));
            }
            cRow[iLastUpd] = inWorldStamp_(ctx);  // infrastructure.22: in-world, not wall-clock
            var civicTag = cIsCross ? 'Career-FieldChange' : 'Career-Hired';
            var civicText = cIsCross
              ? 'Changed fields — left ' + oldBizName + ' for an opening at ' + newBizName + ' (' + cat + ')'
              : 'Left ' + oldBizName + ' for an opening at ' + newBizName;
            appendCareerLifeLine_(ctx, cRow, iLife, cycle, civicTag, civicText);
            logRows.push([ctx.now, cRow[iPopID], '', civicTag, civicText, '', cycle]);
            if (/^BIZ-/.test(cMover.oldBizId)) {
              if (!S.careerSignals.businessDeltas[cMover.oldBizId]) S.careerSignals.businessDeltas[cMover.oldBizId] = { gained: 0, lost: 0 };
              S.careerSignals.businessDeltas[cMover.oldBizId].lost += 1; // a real departure, not a layoff — no Career-Layoff line
            }
            if (!S.careerSignals.businessDeltas[bizId2]) S.careerSignals.businessDeltas[bizId2] = { gained: 0, lost: 0 };
            S.careerSignals.businessDeltas[bizId2].gained += 1;
            S.careerSignals.transitions += 1;
            S.eventsGenerated = (S.eventsGenerated || 0) + 1;
            civicTaken[cIdx] = true;
            civicSlot.slots -= 1;
            hired++;
            if (cIsCross) crossField++;
            // Resolved fresh (civicTrackerRowByBiz), not from a coordinate
            // civicInitiativeEngine_ captured earlier this cycle — see the
            // comment above civicTrackerRowByBiz's build.
            var civicTrackerRow = civicTrackerRowByBiz[bizId2];
            if (civicTrackerRow && civicTrackerSlotsCol > 0) {
              queueCellIntent_(ctx, 'Initiative_Tracker', civicTrackerRow, civicTrackerSlotsCol, civicSlot.slots,
                'engine.260 open-slot filled (' + cMover.pop + ' -> ' + bizId2 + ')', 'citizens');
            } else {
              Logger.log('engine.260: could not resolve Initiative_Tracker row for ' + bizId2 + ' — OpenTrackedSlots decrement skipped this fill');
            }
          }
        }
      }
    }

    // engine.176 (S438): every pool member the windows did not take lives the
    // cycle without work — Stumble the first cycle, Strain ongoing, adapts after 6.
    var unmatched = 0;
    for (var up = 0; up < pool.length; up++) {
      if (taken[up]) continue;
      // the cause is no work AND no money coming in — the live pool is 19 self-employed
      // creatives at $55-90k (measured S438); an influencer without an EmployerBizId is
      // not jobless. Income 0 is the ledger's own record of a citizen out of work.
      // engine.201 W1b (S449): EXCEPT a citizen the engine itself laid off. Both layoff paths
      // keep 80-88% of pay, so the income test alone never saw them — the recorded job
      // loss (latest career line is Career-Layoff, no hire since) is the evidence instead.
      // codex review S449 P2: the layoff line can trim out of the raw window while the citizen is still
      // out of work, so an unbroken unemployed pressure run (DialState.pressure.unemployed held last cycle)
      // is the same evidence. A hire sets the employer and takes them out of this pool.
      // engine.390 (U3): the pool is Status Unemployed now, so every member the windows did not take is out of work
      // by the record itself — the income / layoff-line evidence above is what stood in for the status before it.
      if (emitPressureTag_(ctx, rows[pool[up].r], iLife, pool[up].pop, 'unemployed', pressureText_('unemployed', cycle + up))) unmatched++;
    }
    S.careerSignals.rehires = { hired: hired, crossField: crossField, unemployedPool: pool.length, pressureTagged: unmatched };
    Logger.log('runCareerEngine v2.7 rehire matcher: ' + hired + ' hired (' + crossField +
      ' career changes) from unemployed pool of ' + pool.length);
  }

  function reconcileBusinessHeadcounts_() {
    var deltas = S.careerSignals.businessDeltas || {};
    var bizSheet = ctx.ss ? ctx.ss.getSheetByName('Business_Ledger') : null;
    if (!bizSheet) { Logger.log('v2.6 headcount write-back skipped: Business_Ledger not found'); return; }
    var bizData = bizSheet.getDataRange().getValues();
    if (bizData.length < 2) return;
    var bh = bizData[0];
    var bId = -1, bNm = -1, bCount = -1;
    for (var bc2 = 0; bc2 < bh.length; bc2++) {
      var hName = String(bh[bc2]).trim();
      if (hName === 'BIZ_ID') bId = bc2;
      else if (hName === 'Name') bNm = bc2;
      else if (hName === 'Employee_Count') bCount = bc2;
    }
    if (bId < 0 || bCount < 0) { Logger.log('v2.6 headcount write-back skipped: BIZ_ID/Employee_Count column missing'); return; }

    // BIZ_ID -> { sheetRow (1-based), name, stated (number | null when blank) }
    var biz = {};
    for (var br2 = 1; br2 < bizData.length; br2++) {
      var bizIdVal = String(bizData[br2][bId] || '').trim();
      if (!bizIdVal) continue;
      var rawCount = bizData[br2][bCount];
      var stated = (rawCount === '' || rawCount === null || rawCount === undefined || isNaN(Number(rawCount)))
        ? null : Number(rawCount);
      biz[bizIdVal] = {
        sheetRow: br2 + 1,
        name: String(bNm >= 0 ? (bizData[br2][bNm] || bizIdVal) : bizIdVal),
        stated: stated
      };
    }

    // ── Half 1: write-back. Tracked movement IS the business moving (1:443
    // qualitative representation) — net delta lands on Employee_Count via
    // write-intents (Phase 10 commits). Blank/non-numeric counts are SKIPPED,
    // never invented — completing those rows is the living-system plan's Task 1.
    var applied = 0, skippedBlank = 0;
    for (var dBizId in deltas) {
      var d = deltas[dBizId];
      var net = (d.gained || 0) - (d.lost || 0);
      if (!net) continue;
      var bRec = biz[dBizId];
      if (!bRec) continue; // SELF_EMPLOYED / UNMATCHED / unknown id — no row, no write
      if (bRec.stated === null) { skippedBlank++; continue; }
      bRec.stated = Math.max(0, bRec.stated + net);
      queueCellIntent_(ctx, 'Business_Ledger', bRec.sheetRow, bCount + 1, bRec.stated,
        'career-engine headcount write-back (' + (d.gained || 0) + ' hired, ' + (d.lost || 0) + ' left)', 'citizens');
      applied++;
    }

    // ── Half 2: reconciliation. Stated below tracked is the ONE illegal state;
    // the difference becomes firings among Active tracked citizens at that
    // business. Firing is a life event — LifeHistory entry + income hit +
    // employer clear — never a bare cell edit. Selection is deterministic and
    // defensible: lowest career level (from the [CareerState] line) first, then
    // lowest income, then POPID — replayable with no rng draw.
    var trackedBy = {};
    for (var tr2 = 0; tr2 < rows.length; tr2++) {
      if (safeStr(rows[tr2][iStatus]).trim() !== 'Active') continue;
      var eb = safeStr(rows[tr2][iEmployerBizId]).trim();
      if (eb.indexOf('BIZ-') !== 0) continue;
      (trackedBy[eb] = trackedBy[eb] || []).push(tr2);
    }
    function careerLevelOf_(row2) {
      var m = safeStr(row2[iLife]).match(/\[CareerState\][^\n]*level=(\d+)/);
      return m ? Number(m[1]) : 1;
    }
    var fired = 0, contracted = 0;
    for (var fBizId in trackedBy) {
      var fInfo = biz[fBizId];
      if (!fInfo || fInfo.stated === null) continue;
      var shortfall = trackedBy[fBizId].length - fInfo.stated;
      if (shortfall <= 0) continue;
      var victims = trackedBy[fBizId].slice().sort(function(a, b2) {
        var la = careerLevelOf_(rows[a]), lb = careerLevelOf_(rows[b2]);
        if (la !== lb) return la - lb;
        var ia = Number(rows[a][iIncome]) || 0, ib = Number(rows[b2][iIncome]) || 0;
        if (ia !== ib) return ia - ib;
        return safeStr(rows[a][iPopID]) < safeStr(rows[b2][iPopID]) ? -1 : 1;
      }).slice(0, Math.min(shortfall, 2)); // engine.135 E2: rate-limited — at most 2 firings per business per cycle; the rest next cycle
      for (var fv = 0; fv < victims.length; fv++) {
        var vRow = rows[victims[fv]];
        var vIncome = (iIncome >= 0) ? (Number(vRow[iIncome]) || 0) : 0;
        if (vIncome > 0) roll(); // engine.390: the benefit replaces the old cut; the draw stays so the stream does not shift
        careerRecordLayoff_(ctx, vRow, { iEmp: iEmployerBizId, iLastUpd: iLastUpd, iLife: iLife, iPop: iPopID }, cycle,
          'Lost their job when ' + fInfo.name + ' cut ' + shortfall + ' position' + (shortfall > 1 ? 's' : ''), logRows, vIncome);
        if (!S.careerSignals.businessDeltas[fBizId]) S.careerSignals.businessDeltas[fBizId] = { gained: 0, lost: 0 };
        S.careerSignals.businessDeltas[fBizId].lost += 1; // Phase-6 ripple sees the contraction; stated is already reconciled
        S.careerSignals.layoffs += 1;
        S.careerSignals.transitions += 1;
        S.eventsGenerated = (S.eventsGenerated || 0) + 1;
        fired++;
      }
      contracted++;
    }

    S.careerSignals.headcountWriteBack = {
      applied: applied, skippedBlank: skippedBlank, fired: fired, businessesContracted: contracted
    };
    Logger.log('runCareerEngine v2.6 headcount: ' + applied + ' businesses moved, ' + skippedBlank +
      ' skipped (blank Employee_Count), ' + fired + ' reconciliation firings across ' + contracted + ' businesses');
  }

  // v2.5: flush batched logs via Phase 10 executor.
  if (logRows.length > 0) {
    queueBatchAppendIntent_(ctx, 'LifeHistory_Log', logRows,
      'career event log entries', 'citizens', 200);
  }

  // Summary
  S.careerEvents = count;
  if (careerCounted > 0) {
    S.careerSignals.avgTenure = Math.round((sumTenure / careerCounted) * 100) / 100;
    S.careerSignals.avgLevel = Math.round((sumLevel / careerCounted) * 100) / 100;
  }
  S.careerSignals.cycle = cycle;
  ctx.summary = S;
}


/**
 * ============================================================================
 * CAREER EVENT REFERENCE v2.3.1
 * ============================================================================
 *
 * Event Tags:
 * - Career: Base career drift events
 * - Career-FirstFriday: Art walk related
 * - Career-CreationDay: Foundational reflection
 * - Career-Holiday: Holiday-specific work events
 * - Career-Transition: job transitions (promotion/layoff/lateral/shift)
 * - Career-Training: skill development events
 * - CareerState: persistent state snapshot (logged separately)
 *
 * Career State (persisted in LifeHistory):
 * - industry: tech/service/public/creative (v2.3.1 simplified)
 * - employer: small/large/public (v2.3.1 simplified)
 * - level: 1-5 (career progression)
 * - tenure: cycles in current role
 * - skill: general + industry-specific (0-1)
 * - incomeBand: low/mid/high (derived)
 *
 * Downstream Signals (ctx.summary.careerSignals):
 * - transitions/promotions/layoffs/sectorShifts/training counts
 * - avgTenure/avgLevel across processed citizens
 * - industries: count per industry
 * - pressure: industry pressure snapshot (-1 to +1)
 *
 * Integration:
 * - Economic Ripple Engine reads careerSignals.layoffs to trigger MAJOR_LAYOFFS
 * - compressLifeHistory protects [CareerState] lines from trim
 *
 * ============================================================================
 */
