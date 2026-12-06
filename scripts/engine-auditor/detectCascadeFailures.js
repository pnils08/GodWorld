/**
 * detectCascadeFailures — an initiative is Active with AffectedNeighborhoods
 * listed, but those neighborhoods show no corresponding metric signal this
 * cycle (Sentiment/RetailVitality flat or negative, no matching events).
 *
 * Version history:
 *   1.0.0  initial — "silent" = no events this cycle AND Sentiment < 0.55.
 *   1.1.0  governance.64 (builder 2026-11-30: "two audit detectors that fire by definition"): every hood sits below
 *          0.55 (C118: max 0.42, median 0.11), so any active initiative whose hoods had a quiet week read "silent"
 *          (INIT-007, C112-C115). Now what the header always said: silent = no events this cycle AND Sentiment and
 *          RetailVitality flat or down against the prior audit's snapshot. No prior snapshot -> the check skips (no
 *          absolute-threshold fallback, as detectMathImbalances 1.1). A hood missing from the map still reads silent.
 */

const VERSION = '1.1.0';

function num(v) {
  if (v == null || v === '') return null;
  const n = parseFloat(v);
  return Number.isNaN(n) ? null : n;
}

function detect(ctx) {
  const { cycle, snapshot, prior = [] } = ctx;
  const inits = snapshot.Initiative_Tracker || [];
  const nbhd = snapshot.Neighborhood_Map || [];
  const events = snapshot.WorldEvents_V3_Ledger || [];
  const out = [];

  const nbhdByName = new Map();
  for (const n of nbhd) if (n.Neighborhood) nbhdByName.set(n.Neighborhood, n);

  // 1.1.0: movement against the prior audit, never an absolute bar
  const priorAudit = prior.find(p => p.cycle === cycle - 1) || (prior.length > 0 ? prior[0] : null);
  const priorNbhd = (priorAudit && priorAudit.snapshots && priorAudit.snapshots.Neighborhood_Map) || [];
  if (!priorNbhd.length) return out;
  const priorByName = new Map(priorNbhd.map(r => [r.Neighborhood, r]));

  const thisCycleEventsByNbhd = new Map();
  for (const e of events) {
    if (parseInt(e.Cycle, 10) !== cycle) continue;
    const key = e.Neighborhood || '';
    if (!key) continue;
    thisCycleEventsByNbhd.set(key, (thisCycleEventsByNbhd.get(key) || 0) + 1);
  }

  for (let i = 0; i < inits.length; i++) {
    const init = inits[i];
    const status = (init.Status || '').toLowerCase();
    const phase = (init.ImplementationPhase || '').toLowerCase();
    const active = /active|implement|launched|rollout/.test(status) || /implement|launched|rollout/.test(phase);
    if (!active) continue;

    const affected = (init.AffectedNeighborhoods || '')
      .split(/[,;]/).map(s => s.trim()).filter(Boolean);
    if (affected.length === 0) continue;

    const silent = [];
    for (const name of affected) {
      const n = nbhdByName.get(name);
      if (!n) { silent.push(name); continue; }
      const eventCount = thisCycleEventsByNbhd.get(name) || 0;
      const p = priorByName.get(name);
      if (!p) continue; // agy 12-06 B1: a hood with no prior reading has no baseline — unknown, not silent
      const up = (field) => p != null && num(n[field]) != null && num(p[field]) != null && num(n[field]) > num(p[field]);
      if (eventCount === 0 && !up('Sentiment') && !up('RetailVitality')) {
        silent.push(name);
      }
    }

    if (silent.length === 0 || silent.length < affected.length / 2) continue;

    out.push({
      type: 'cascade-failure',
      severity: silent.length === affected.length ? 'high' : 'medium',
      cyclesInState: 0,
      affectedEntities: {
        citizens: [],
        neighborhoods: silent,
        initiatives: [init.InitiativeID || init.Name].filter(Boolean),
        councilSeats: [],
      },
      evidence: {
        sheet: 'Initiative_Tracker',
        rows: [i + 2],
        fields: {
          InitiativeID: init.InitiativeID,
          Name: init.Name,
          Status: init.Status,
          ImplementationPhase: init.ImplementationPhase,
          AffectedNeighborhoods: affected,
          silentNeighborhoods: silent,
        },
      },
      description: `Initiative "${init.Name || init.InitiativeID}" active but ${silent.length}/${affected.length} affected neighborhoods show no signal`,
      detectorVersion: VERSION,
    });
  }

  return out;
}

module.exports = { detect, version: VERSION };
