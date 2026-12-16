'use strict';
// infrastructure.21 (ruled 2026-12-15): a writer's own talk printed above the headline ("I'm out of tool budget, so I'll
// write from what's in hand…", "I have what I need: … One note before writing: …") is cut before the draft is saved, so
// the gate, the staged piece, Discord, canon and the reporter's own record all start at the headline.
// Narrow on purpose: only short talk with no heading of its own, directly above the first top-level headline. A piece with
// no top-level headline, or a longer opening above one, is left as written. On disk 2026-12-16: 324 drafts and staged
// pieces, 46 open on plain text with no headline (left alone), 2 carried talk above the headline (Angela Reyes and Tamsin
// Pruitt, C120, the first night on DeepSeek V4.1 / Inkling 2 Small), 0 had a real opening above one.
const MAX_WORDS = 120;
const RULE_LINE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/gm;

function cutTalkAboveHeadline(text) {
  const s = String(text == null ? '' : text);
  const h1 = /^# \S/m.exec(s);
  if (!h1) return { text: s, cut: '' };
  const above = s.slice(0, h1.index);
  if (!above.trim()) return { text: s, cut: '' };
  if (/^#{1,6}\s/m.test(above)) return { text: s, cut: '' };   // a heading above the headline: a shape this does not know
  const words = above.replace(RULE_LINE, ' ').split(/\s+/).filter(Boolean);
  if (words.length > MAX_WORDS) return { text: s, cut: '' };
  return { text: s.slice(h1.index), cut: above.replace(RULE_LINE, ' ').replace(/\s+/g, ' ').trim() };
}

module.exports = { cutTalkAboveHeadline, MAX_WORDS };
