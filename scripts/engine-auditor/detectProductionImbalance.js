/**
 * detectProductionImbalance — domain-level event generation skew. One domain
 * at many events while another is at zero.
 */

const VERSION = '1.0.0';

function detect(ctx) {
  const { cycle, snapshot } = ctx;
  const events = snapshot.WorldEvents_V3_Ledger || [];
  const thisCycle = events.filter(e => parseInt(e.Cycle, 10) === cycle);

  const byDomain = {};
  for (const e of thisCycle) {
    const d = (e.Domain || 'unknown').toLowerCase();
    byDomain[d] = (byDomain[d] || 0) + 1;
  }

  const entries = Object.entries(byDomain);
  const out = [];

  if (entries.length >= 2) {
    const counts = entries.map(([, n]) => n);
    const max = Math.max(...counts);
    const min = Math.min(...counts);
    if (max >= 10 && (min === 0 || max / Math.max(min, 1) >= 8)) {
      const topDomain = entries.find(([, n]) => n === max)[0];
      const lowDomains = entries.filter(([, n]) => n <= 1).map(([d]) => d);
      out.push({
        type: 'production-imbalance',
        severity: max >= 20 ? 'high' : 'medium',
        cyclesInState: 0,
        affectedEntities: { citizens: [], neighborhoods: [], initiatives: [], councilSeats: [] },
        evidence: {
          sheet: 'WorldEvents_V3_Ledger',
          rows: [],
          fields: {
            topDomain,
            topDomainCount: max,
            lowDomains,
            ratio: (max / Math.max(min, 1)).toFixed(1),
          },
        },
        description: `Domain "${topDomain}" generated ${max} events while [${lowDomains.join(', ') || 'others'}] generated ≤1`,
        detectorVersion: VERSION,
      });
    }
  }

  // governance.63 Task 5 (builder 2026-11-29: "fix the detectors"): the "migration without economic cause" sub-check
  // is gone. It asked for an event in an economic domain (or an EconomicFlag) beside any hood whose MigrationFlow was
  // 0.3 or more. The flag is never written (recordWorldEventsv3.js, deprecated v3.5) and the only ECONOMIC-domain event
  // is a crisis spike (generateCrisisSpikes.js) — 5 rows in 505, at C92, C101, C102, C109, C114, the only fires on
  // file where this stayed quiet. And the flow needs no event: applyMigrationDrift computes it every Cycle from the
  // hood's own crime, sentiment, retail and event pull against the city median, on a −5..+5 scale
  // where 0.3 means "not zero". So it read "N neighborhoods, zero economic events" at 14 of the 16 fires on file (18 to 22 hoods) and went to city hall, Jax and the Civis journal as a finding about the city.

  return out;
}

module.exports = { detect, version: VERSION };
