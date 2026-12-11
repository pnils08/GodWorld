/* sentBack — what the desk hands a journalist when the gate flags his piece (pipeline.114).
 *
 * Builder 2026-11-19/20: "All crons get failed articles returned to them already" · "Why do you think they get
 * graded ? Why do you think they get stages fk flag ? … didn't finish the build". A flagged piece goes back to the
 * journalist who wrote it with every finding the gate returned and its grade; he fixes that piece and it is gated
 * again. cron-desk-run.js runWrite builds the note from one gate result and decides whether the piece goes back
 * again; cron-desk-writer.js --sent-back turns the note into the writer's instructions. Pure — no I/O.
 */
'use strict';

// Every finding the gate returned, none cut: the deterministic checks, the contamination wall, an assignment that
// does not match its INTAKE, and Rhea's flags.
function findingsOf(g) {
  const out = [];
  for (const f of (g && g.checkFlags) || []) out.push({ severity: 'high', on: '', issue: String(f) });
  if (g && g.contamination && g.contamination.fail) {
    for (const r of g.contamination.findings || []) out.push({ severity: 'high', on: String(r.match || ''), issue: String(r.check || 'contamination') + ': ' + String(r.issue || '') });
  }
  if (g && g.assignmentSwap) out.push({ severity: 'high', on: '', issue: 'the INTAKE at the foot of the piece does not belong to this assignment' });
  for (const f of (g && g.rhea && g.rhea.flags) || []) {
    out.push({ severity: String((f && f.severity) || ''), on: String((f && f.claim) || ''), issue: String((f && f.issue) || ''), model: !(f && f.check) });
  }
  return out;
}

function gradeOf(g) {
  const cs = (g && g.rhea && g.rhea.contractScore) || (g && g.blockedContractScore) || null;
  return cs && Number.isInteger(cs.score) ? { score: cs.score, max: cs.max || 4, short: String(cs.short || '') } : null;
}

// The note the writer gets: his piece as filed, what the desk found, the desk's summary, the grade.
function noteOf(draft, g) {
  return {
    draft: String(draft == null ? '' : draft),
    findings: findingsOf(g),
    summary: String((g && g.rhea && g.rhea.summary) || ''),
    grade: gradeOf(g),
  };
}

// A flagged piece goes back while each fix clears failing findings: a fix with as many as the piece before it ends
// the return (the count only falls, so the return always ends). A fail with nothing named — no verdict came back —
// does not go back: there is nothing to fix against.
// Counted on the findings that fail the piece (high): a low or medium note comes and goes between two reads of the
// same draft (shell 2026-12-10: the same doctored piece drew 2 findings, then 1), and must neither end a return that
// made progress nor buy a round. The writer is still handed every finding. A fail whose findings are all notes
// (no high named) goes back once and ends unless the fix passes.
function failingOf(g) { return findingsOf(g).filter(f => String(f.severity).toLowerCase() === 'high').length; }
// Builder 2026-12-10 ("Agree"): for now a piece goes back only when everything failing it is a check the code does
// itself (a changed page quote, the wall, a thin piece, an INTAKE error). Read that day: of nine held pieces on file
// the gate's model was wrong on five (four real page or journal quotes; Marbury's Benji Dillon line, which matched the
// True Source card) — a model finding sent back is an order to break a right piece. A piece the model fails stays
// flagged as before. Flip when the model's fact findings read true against the clean stat store.
const SEND_BACK_MODEL_FINDINGS = false;
function modelFailingOf(g) { return findingsOf(g).filter(f => f.model && String(f.severity).toLowerCase() === 'high').length; }
function goesBack(g, failingBefore) {
  if (!g || g.pass) return false;
  if (!findingsOf(g).length) return false;
  if (!SEND_BACK_MODEL_FINDINGS && modelFailingOf(g) > 0) return false;
  if (failingBefore == null) return true;
  return failingOf(g) < failingBefore;
}

// The block the writer reads after his assignment.
function writerBlock(note) {
  const n = note || {};
  const lines = ['=== THE DESK SENT YOUR PIECE BACK ===',
    'This is your piece, filed on this run. The desk will not run it as it stands. What the desk found:'];
  for (const f of n.findings || []) lines.push('- ' + (f.severity ? '[' + f.severity + '] ' : '') + (f.on ? '"' + f.on + '" — ' : '') + f.issue);
  if (n.summary) lines.push('The desk, in one line: ' + n.summary);
  if (n.grade) lines.push('The desk\'s grade: ' + n.grade.score + '/' + n.grade.max + (n.grade.short ? ' — ' + n.grade.short : ''));
  // Shell run 2026-12-10 (Jax C119, one quote finding): told "keep what was right", the fix restored the quote and
  // also dropped two paragraphs nobody flagged. The fix changes what the desk named and nothing else.
  lines.push('Fix what the desk named and nothing else. Every paragraph the desk did not name stays word for word as you filed it, in the same order — do not cut, shorten, reword or add. File the whole piece again, in the same form, INTAKE included.',
    '', 'YOUR PIECE AS FILED:', n.draft || '', '=== END ===');
  return lines.join('\n');
}

// How much of the filed piece the fix kept: paragraphs of the fix that are word for word in the piece as filed.
function keptOf(before, after) {
  const paras = t => String(t || '').split(/\n\s*\n/).map(p => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const a = paras(before), b = paras(after);
  const set = new Set(a);
  return { filed: a.length, fix: b.length, kept: b.filter(p => set.has(p)).length };
}

module.exports = { findingsOf, failingOf, modelFailingOf, SEND_BACK_MODEL_FINDINGS, gradeOf, noteOf, goesBack, writerBlock, keptOf };
