/**
 * generateBaselineBriefs (Phase 38.8) — per-engine-event baseline brief in the
 * shape described in PHASE_38_PLAN §12.3. Division III principle operational:
 * every structured event gets a baseline brief; sift promotes, publishes, or
 * suppresses. Source: Nieman Reports LA Times Homicide Report + Quakebot.
 *
 * Emits to output/baseline_briefs_c{XX}.json — NOT merged into the main audit
 * JSON (briefs are not ailments).
 *
 * v1.1 scope (S184, ENGINE_REPAIR Row 6):
 *   - world event each (WorldEvents_V3_Ledger this cycle)
 *   - council vote (Initiative_Tracker.VoteCycle === cycle)
 *   - initiative milestone (phase changed vs prior audit)
 *   - approval shift > 5pts (Civic_Office_Ledger vs prior audit)
 *   - citizen life event (LifeHistory_Log structural tags this cycle) — NEW v1.1
 *
 * Citizen life events (births, promotions, advancements, civic roles, retirements,
 * stabilizations) live in LifeHistory_Log keyed by POPID. Reading them here closes
 * the subjectIds=[] gap on three of four prior brief classes — these briefs
 * populate subjectIds and unblock citizen-attributed sift promotion (Beverly Hayes
 * paradigm, three-layer coverage principle). The pre-S184 comment claimed these
 * were "deferred until EventType taxonomy supports them"; the actual gap was that
 * the auditor wasn't reading the right tab.
 *
 * v1.2 scope (neighborhood-scoped positioning): world-event briefs now carry a
 * bounded neighborhood slice — the K most-notable residents of the event's
 * neighborhood (subjectIds populated), plus the neighborhood's current metrics
 * and cycle-over-cycle deltas (crime, retail, sentiment, median income/rent,
 * displacement pressure, gentrification phase) read from Neighborhood_Map.
 * Closes the "agent covering West Oakland sees nothing" gap: the brief positions
 * the voice on the TRUE state of the neighborhood (accuracy) bounded to a small
 * slice (token economy), instead of the bare "set in <nbhd>" handle that left
 * voices to invent struggle the engine never reported.
 */

const VERSION = '1.2.0';

const { createSlicer } = require('../../lib/neighborhoodSlice');

// S184 (Row 6) — structural EventTag values worth a baseline brief.
// Excludes high-frequency texture tags (Micro-Event, Daily, Relationship,
// Household, Career, Education, Neighborhood, GAME-Micro, MEDIA-Event,
// Holiday, Weather, Cultural, Community, FirstFriday, Health, Recovery,
// youth-*, *-Holiday, *-FirstFriday) — those are color, not structural events.
const STRUCTURAL_LIFE_TAGS = new Set([
  'Life Event',     // generational events (births into population, deaths)
  'Promotion',      // intake → ledger (citizen "emerged")
  'Advancement',    // tier change (T4 → T3, etc.)
  'CivicRole-Up-L',   // engine.286: an official's large hood lift
  'CivicRole-Down-L', // engine.286: an official's large hood setback
  'Retirement',     // career end
  'Stabilized',     // post-trauma stabilization
]);

function num(v) {
  if (v == null || v === '') return null;
  const n = parseFloat(v);
  return Number.isNaN(n) ? null : n;
}

function generate(ctx, ailmentPatterns) {
  const { cycle, snapshot, prior } = ctx;
  const briefs = [];

  const ailments = ailmentPatterns || [];
  const activeAilmentNeighborhoods = new Set();
  const activeAilmentInitiatives = new Set();
  for (const p of ailments) {
    if (p.severity === 'high' || p.severity === 'medium') {
      (p.affectedEntities.neighborhoods || []).forEach(n => activeAilmentNeighborhoods.add(n));
      (p.affectedEntities.initiatives || []).forEach(i => activeAilmentInitiatives.add(i));
    }
  }

  const ledger = snapshot.Simulation_Ledger || [];
  const citizenByPopId = new Map();
  for (const r of ledger) if (r.POPID) citizenByPopId.set(r.POPID, r);

  const tierOf = (popId) => {
    const r = citizenByPopId.get(popId);
    return r && r.Tier ? String(r.Tier) : null;
  };

  const coverage = snapshot.Edition_Coverage_Ratings || [];
  const lastEditionByDomain = {};
  for (const c of coverage) {
    const cyc = parseInt(c.Cycle, 10);
    const d = (c.Domain || '').toLowerCase();
    if (!d || Number.isNaN(cyc)) continue;
    if (!lastEditionByDomain[d] || cyc > lastEditionByDomain[d]) lastEditionByDomain[d] = cyc;
  }

  const makeId = (prefix, key) => `${prefix}-${key}-c${cycle}`;

  function makeBrief({ id, eventClass, subjectIds = [], neighborhood = null, facts = {}, threeLayerHandle, promotionHints = [], synthesized = false }) {
    return {
      id,
      eventClass,
      subjectIds,
      neighborhood,
      cycle,
      facts,
      threeLayerHandle,
      tier: 'C',
      // G-S5 (S257): top-level machine-readable flag so sift can deprioritize a
      // thin/synthesized-description brief without digging into facts. Mirrors
      // facts.descriptionSource === 'synthesized'; surfaced here for visibility.
      synthesized,
      promotionHints,
    };
  }

  // --- Neighborhood-scoped positioning (v1.2; shared lib/neighborhoodSlice) ---
  // Hoisted prior audit (also reused by the milestone + approval sections below).
  const priorAudit = prior.find(p => p.cycle === cycle - 1) || null;
  const slicer = createSlicer({
    ledger,
    neighborhoodMap: snapshot.Neighborhood_Map || [],
    priorNeighborhoodMap: (priorAudit && priorAudit.snapshots && priorAudit.snapshots.Neighborhood_Map) || [],
  });

  // --- World events ---
  const events = snapshot.WorldEvents_V3_Ledger || [];
  const thisCycleEvents = events.filter(e => parseInt(e.Cycle, 10) === cycle);
  thisCycleEvents.forEach((e, idx) => {
    const domain = (e.Domain || 'unknown').toLowerCase();
    const nbhd = e.Neighborhood || null;

    // G-S12 (engine.19, S226): synthesize a description when EventDescription
    // is empty. C94 emitted an `event-culture-0` brief with empty description
    // because WorldEvents_V3_Ledger.EventDescription was blank on the source
    // row; sift had to manually suppress it. Now: fall back to EventType +
    // Neighborhood + Domain phrase; if neither description nor EventType
    // exists, skip the brief entirely rather than emit a stub.
    const rawDesc = String(e.EventDescription || '').trim();
    const eventType = String(e.EventType || '').trim();
    let description;
    if (rawDesc) {
      description = rawDesc;
    } else if (eventType) {
      // Synthesize: "<event-type-prose> in <Neighborhood> (<DOMAIN>)"
      const parts = [eventType.replace(/[-_]+/g, ' ')];
      if (nbhd) parts.push('in ' + nbhd);
      if (e.Domain) parts.push('(' + e.Domain + ')');
      description = parts.join(' ');
    } else {
      // No description, no event type — skip. The sift would suppress anyway;
      // skipping at source keeps the audit honest.
      return;
    }

    const hints = [];
    if (nbhd && activeAilmentNeighborhoods.has(nbhd)) hints.push(`${nbhd} has an active ailment this cycle — event contextualizes it`);
    if (num(e.ImpactScore) != null && num(e.ImpactScore) >= 0.7) hints.push('High ImpactScore — likely newsworthy');
    if (String(e.ShockFlag).toLowerCase() === 'true') hints.push('ShockFlag set');
    if (!rawDesc) hints.push('SYNTHESIZED DESCRIPTION (thin canon) — no source-ledger EventDescription; deprioritize for promotion and verify the source row before any story use');

    const slice = slicer.slice(nbhd);

    briefs.push(makeBrief({
      id: makeId('event', `${domain}-${idx}`),
      eventClass: 'world-event',
      subjectIds: slice ? slice.residents.map(r => r.popId).filter(Boolean) : [],
      neighborhood: nbhd,
      facts: {
        description,
        descriptionSource: rawDesc ? 'ledger' : 'synthesized',
        eventType: e.EventType,
        domain: e.Domain,
        severity: e.Severity,
        impactScore: e.ImpactScore,
        lastDomainCoverageCycle: lastEditionByDomain[domain] || null,
        neighborhoodState: slice ? slice.state : null,
        neighborhoodResidents: slice ? slice.residents : [],
      },
      threeLayerHandle: {
        engine: `${domain} domain event, impact ${e.ImpactScore || 'n/a'}`,
        simulation: slicer.describe(nbhd, slice),
        userActions: activeAilmentInitiatives.size > 0 ? `overlaps initiatives: ${[...activeAilmentInitiatives].join(', ')}` : '',
      },
      promotionHints: hints,
      synthesized: !rawDesc,
    }));
  });

  // --- Council votes (Initiative_Tracker.VoteCycle === cycle) ---
  const inits = snapshot.Initiative_Tracker || [];
  inits.forEach((init, i) => {
    if (parseInt(init.VoteCycle, 10) !== cycle && parseInt(init.OverrideVoteCycle, 10) !== cycle) return;
    // civic.51: a motion dated this fire whose vote was not held (too few ballots) is not a vote
    if (String(init.Type == null ? '' : init.Type).trim().toLowerCase() === 'motion' && !/^(passed|failed)$/i.test(String(init.Status || '').trim())) return;
    const id = init.InitiativeID || init.Name;
    const hints = [];
    if (activeAilmentInitiatives.has(id)) hints.push('Initiative has an active ailment — vote reads as response');
    if ((init.Outcome || '').toLowerCase().includes('pass')) hints.push('Passed — milestone worth a feature');

    briefs.push(makeBrief({
      id: makeId('vote', id),
      eventClass: 'council-vote',
      subjectIds: [],
      neighborhood: null,
      facts: {
        initiativeId: id,
        initiativeName: init.Name,
        voteCycle: init.VoteCycle,
        outcome: init.Outcome,
        leadFaction: init.LeadFaction,
        oppositionFaction: init.OppositionFaction,
        swingVoter: init.SwingVoter,
      },
      threeLayerHandle: {
        engine: `vote tallied C${init.VoteCycle}, outcome=${init.Outcome || 'pending'}`,
        simulation: `lead=${init.LeadFaction || '?'} opp=${init.OppositionFaction || '?'} swing=${init.SwingVoter || 'none'}`,
        userActions: '',
      },
      promotionHints: hints,
    }));
  });

  // --- Initiative milestones (phase changed vs prior audit) ---
  // priorAudit hoisted to top of generate() (v1.2).
  const priorInits = priorAudit && priorAudit.snapshots && priorAudit.snapshots.Initiative_Tracker;
  if (priorInits) {
    const priorById = new Map(priorInits.map(r => [r.InitiativeID || r.Name, r]));
    inits.forEach((init, i) => {
      const id = init.InitiativeID || init.Name;
      const prev = priorById.get(id);
      if (!prev) return;
      if (!init.ImplementationPhase || init.ImplementationPhase === prev.ImplementationPhase) return;
      const hints = [];
      if (activeAilmentInitiatives.has(id)) hints.push('Milestone advances a flagged ailment');
      briefs.push(makeBrief({
        id: makeId('milestone', id),
        eventClass: 'initiative-milestone',
        subjectIds: [],
        neighborhood: null,
        facts: {
          initiativeId: id,
          initiativeName: init.Name,
          fromPhase: prev.ImplementationPhase,
          toPhase: init.ImplementationPhase,
          policyDomain: init.PolicyDomain,
        },
        threeLayerHandle: {
          engine: `phase advanced ${prev.ImplementationPhase} → ${init.ImplementationPhase}`,
          simulation: init.AffectedNeighborhoods ? `affects: ${init.AffectedNeighborhoods}` : '',
          userActions: '',
        },
        promotionHints: hints,
      }));
    });
  }

  // --- Citizen life events (LifeHistory_Log structural tags this cycle) ---
  // S184 (Row 6) — closes the subjectIds=[] gap. Each row gets POPID attribution.
  const lifeEvents = (snapshot.LifeHistory_Log || []).filter(r =>
    parseInt(r.Cycle, 10) === cycle && STRUCTURAL_LIFE_TAGS.has(r.EventTag)
  );
  // S259 ES-1 step 3 (G-S2): a sitting office-holder cannot be retiring. If the
  // engine ever stamps a Retirement on an active Civic_Office_Ledger holder (the
  // C97 Mayor-retirement contaminant — source roll fixed S257b), do NOT emit a
  // baseline brief for it; a genuine retirement vacates the seat, so a real
  // retiree would no longer hold an active office. Deterministic backstop — the
  // operator/regen is the contamination source, so the gate can't be self-policing.
  const activeOfficeHolderPopIds = new Set(
    (snapshot.Civic_Office_Ledger || []).map(c => c.PopId).filter(Boolean)
  );
  let suppressedOfficeRetirements = 0;
  lifeEvents.forEach((e, idx) => {
    const popId = e.POPID;
    if (!popId) return;
    const tag = e.EventTag;
    if (tag === 'Retirement' && activeOfficeHolderPopIds.has(popId)) {
      suppressedOfficeRetirements++;
      return;
    }
    const text = e.EventText || '';
    // LifeHistory neighborhoods include placeholder values like 'Engine' or 'Generational'.
    // Resolve to a real neighborhood from the ledger when placeholder.
    const rawNbhd = e.Neighborhood;
    const isPlaceholder = !rawNbhd || rawNbhd === 'Engine' || rawNbhd === 'Generational';
    const ledgerRow = citizenByPopId.get(popId);
    const nbhd = isPlaceholder ? (ledgerRow ? ledgerRow.Neighborhood : null) : rawNbhd;

    const tier = tierOf(popId);
    const hints = [];
    if (tier === '1' || tier === '2') hints.push(`Tier-${tier} citizen — feature candidate`);
    if (nbhd && activeAilmentNeighborhoods.has(nbhd)) hints.push(`${nbhd} has active ailment — life event contextualizes it`);
    if (tag === 'Life Event' && /\bborn\b/i.test(text)) hints.push('Birth into population — three-layer handle for citizen-attributed coverage');
    if (tag === 'Promotion') hints.push('Citizen emerged — first-named appearance candidate');
    if (tag === 'Advancement' && ledgerRow && (ledgerRow.Tier === '2' || ledgerRow.Tier === 2)) hints.push('Advanced to Tier 2 — narrative weight');
    if (tag === 'CivicRole-Up-L' || tag === 'CivicRole-Down-L') hints.push('Official had a big week in their own hood — a citizen-side angle on civic coverage');
    if (tag === 'Retirement') hints.push('Career end — narrative arc closure');
    if (tag === 'Stabilized') hints.push('Post-trauma stabilization — recovery arc');

    briefs.push(makeBrief({
      id: makeId('life', `${popId}-${idx}`),
      eventClass: 'citizen-life-event',
      subjectIds: [popId],
      neighborhood: nbhd,
      facts: {
        popId,
        name: e.Name || (ledgerRow ? `${ledgerRow.First || ''} ${ledgerRow.Last || ''}`.trim() : ''),
        tag,
        text: text.slice(0, 200),
        cycle: e.Cycle,
        tier: ledgerRow ? ledgerRow.Tier : null,
        role: ledgerRow ? ledgerRow.RoleType : null,
      },
      threeLayerHandle: {
        engine: `${tag} fired in C${cycle}`,
        simulation: ledgerRow
          ? `${ledgerRow.First || ''} ${ledgerRow.Last || ''} (tier=${ledgerRow.Tier || '?'}, role=${ledgerRow.RoleType || '?'})`
          : `POPID=${popId}`,
        userActions: '',
      },
      promotionHints: hints,
    }));
  });
  if (suppressedOfficeRetirements > 0) {
    console.warn(`[baseline-briefs] suppressed ${suppressedOfficeRetirements} office-holder retirement life-event(s) — sitting holders cannot retire (G-S2 contaminant guard)`);
  }

  // --- Approval shifts > 5pts ---
  const council = snapshot.Civic_Office_Ledger || [];
  if (priorAudit && priorAudit.snapshots && priorAudit.snapshots.Civic_Office_Ledger) {
    const priorCouncil = new Map(priorAudit.snapshots.Civic_Office_Ledger.map(r => [r.OfficeId || r.PopId, r]));
    council.forEach((c, i) => {
      const key = c.OfficeId || c.PopId;
      if (!key) return;
      const prev = priorCouncil.get(key);
      if (!prev) return;
      const a1 = num(c.Approval), a0 = num(prev.Approval);
      if (a1 == null || a0 == null) return;
      const scale = Math.abs(a1) > 1.5 || Math.abs(a0) > 1.5 ? 5 : 0.05;
      const delta = a1 - a0;
      if (Math.abs(delta) < scale) return;

      const hints = [];
      const tier = tierOf(c.PopId);
      if (tier && (tier === '1' || tier === '2')) hints.push(`Tier-${tier} holder — feature candidate`);
      if (Math.abs(delta) >= scale * 2) hints.push('Magnitude ≥ 2× threshold — significant shift');

      briefs.push(makeBrief({
        id: makeId('approval', key),
        eventClass: 'approval-shift',
        subjectIds: c.PopId ? [c.PopId] : [],
        neighborhood: c.District || null,
        facts: {
          officeId: c.OfficeId,
          holder: c.Holder,
          district: c.District,
          previousApproval: a0,
          currentApproval: a1,
          delta: delta.toFixed(3),
        },
        threeLayerHandle: {
          engine: `approval ${a0} → ${a1} (Δ ${delta.toFixed(2)})`,
          simulation: c.Holder ? `${c.Holder} (${c.Faction || 'IND'})` : 'unknown holder',
          userActions: '',
        },
        promotionHints: hints,
      }));
    });
  }

  return briefs;
}

module.exports = { generate, version: VERSION };
