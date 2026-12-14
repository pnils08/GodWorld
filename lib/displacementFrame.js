'use strict';
// The real-world gentrification frame, as one list every reader shares (builder 2026-12-14: no one in this city is broke,
// no citizen is struggling; rents do not rise, 2026-12-12; no one is displaced). The engine records none of it, so nothing
// grounds it:
//   - the newsroom gate holds a piece that carries it, in prose or a quote (scripts/articleContamination.js);
//   - the daily show's pack leaves out a passage that carries it (scripts/notebooklmDailyNews.js);
//   - a citizen's wake is not handed back a stored question or a past reflection that carries it (citizen-wake,
//     citizenVoice, citizen-exchange openTensionsFor; lib/wakePerception loadOwnPageReadback). Their page keeps it.
// "Pushed / forced / squeezed out" and "displaced" need a home word in the same clause, so a sports line ("pushed out of
// the rotation") or a joint ("displaced her shoulder") stays clean.
const HOME = '(?:home|house|apartment|flat|neighbo(?:u)?rhood|block|city|oakland|town|street|area|community|building|studio|gallery|shop|storefront|lease|rent)';
const DISPLACEMENT = [
  { id: 'priced-out', re: /\bpriced[- ]out\b/i },
  { id: 'pushed-out', re: new RegExp('\\b(?:pushed|forced|squeezed|driven|run)\\s+out\\b[^.!?\\n]{0,50}\\b' + HOME + 's?\\b|\\b' + HOME + 's?\\b[^.!?\\n]{0,50}\\b(?:pushed|forced|squeezed|driven)\\s+out\\b|\\b(?:force|push|drive|pushing|forcing|driving)\\s+(?:me|us|them|people|families|folks|businesses)\\s+(?:out|to leave|away)\\b', 'i') },
  { id: 'displacement', re: new RegExp('\\bdisplace(?:d|ment|s)?\\b[^.!?\\n]{0,60}\\b' + HOME + 's?\\b|\\b' + HOME + 's?\\b[^.!?\\n]{0,60}\\bdisplace(?:d|ment|s)?\\b|\\b(?:cascading|wave of|mass|anti-?)\\s*displacement\\b|\\bdisplacement fears?\\b', 'i') },
  { id: 'gentrification', re: /\bgentrif\w*/i },
  { id: 'eviction', re: /\bevict(?:ed|ion|ions|ing|s)?\b/i },
  { id: 'rent-rising', re: /\brents?\b[^.!?\n]{0,40}\b(?:ris(?:e|es|ing)|rose|climb\w*|skyrocket\w*|soar\w*|spik\w*|hik\w*|increas\w*|jump\w*|squeez\w*|went up|going up|goes up|keeps? going up|astronomical|through the roof)\b|\b(?:rising|climbing|skyrocketing|soaring|spiking|astronomical|crushing)\s+rents?\b|\brent (?:hike|increase|spike)s?\b/i },
  { id: 'cant-afford', re: /\bcan(?:no|['’])?t afford to (?:live|stay|keep|rent|own)\b|\bcannot afford to (?:live|stay)\b|\b(?:still )?afford to (?:stay|live here|live in)\b|\bcost of living\b|\bpaycheck to paycheck\b|\bmake ends meet\b/i },
  // rent as a burden (citizens' stored questions 2026-12-14: "keep up with these rents", "the next rent bump", "this rent
  // notice … how am I gonna cover it", "the rent is already eating"); not ordinary rent ("moved up to a rent that fits")
  { id: 'rent-burden', re: /\b(?:keep up with|cover|stretch(?:ing)? to (?:make|pay)) (?:the |these |our |my |his |her |their )?rents?\b|\brent (?:bump|notice)s?\b|\brents?\b[^.!?\n]{0,30}\b(?:eat(?:s|ing)?|eaten|tight\w*)\b|\bwork(?:ing|s)? [^.!?\n]{0,30}\bto pay (?:the )?rent\b/i },
  // can't afford a home / a neighborhood ("the crews who can't afford the units we're building", "afford to grow up in this
  // neighborhood"); not sports ("we can't afford another loss")
  { id: 'cant-afford-home', re: /\bcan(?:no|['’])?t afford (?:the |a |an |their |his |her |my |our |these )?(?:units?|place|places|home|homes|house|apartments?|rent|bills?|neighbou?rhood|block|city)\b|\bafford to (?:grow up|raise (?:\w+ )?(?:kids|family|children)) (?:in|here)\b|\b(?:stress\w*|worr\w*) (?:about|over) (?:the )?bills\b/i },
  { id: 'broke', re: /\b(?:i['’]m|we['’]re|i am|we are|they['’]re|they are|he['’]s|she['’]s|everyone['’]s|everybody['’]s)\s+(?:flat\s+|dead\s+|so\s+)?broke\b|\bflat broke\b/i },
];

// the ids of the patterns a passage carries ([] = clean)
function displacementIn(text) {
  const t = String(text || '');
  return DISPLACEMENT.filter((p) => p.re.test(t)).map((p) => p.id);
}

// builder 2026-12-14 ("delete housing pressure questions, delete displacement questions, delete rent, delete hardship"):
// a citizen's stored question on these themes is not kept — the same test removed 42 of 793 stored questions that day
// (output/research-build/2026-12-14-hardship-out/). Buying a home is not hardship ("can I take on this mortgage").
const QUESTION_EXTRA = /housing (?:pressure|demand)|\brents?\b|hardship|\bstruggl\w*|\bbills\b|\bafford\w*/i;
const QUESTION_KEEP = /take on (?:this|the|a) mortgage/i;
function hardshipQuestion(q) {
  const t = String(q || '');
  return !QUESTION_KEEP.test(t) && (displacementIn(t).length > 0 || QUESTION_EXTRA.test(t));
}

module.exports = { DISPLACEMENT, HOME, displacementIn, hardshipQuestion };
