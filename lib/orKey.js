'use strict';
/**
 * lib/orKey.js — which OpenRouter key a model call is sent with (infrastructure.21 Task 3; builder 2026-12-03: "it would
 * be worth chasing the usage").
 *
 * OpenRouter splits its own usage by key (its activity feed filters by key hash, its analytics group by key); the request
 * `user` field reaches trace export only (OpenRouter docs, read 2026-12-04). So each wake class sends its own key:
 * OPENROUTER_KEY_<CLASS> when that is set, else OPENROUTER_API_KEY. No class key set = the one key, as before.
 *
 * GODWORLD_OR_CLASS in the environment overrides the caller's class for the whole process and its children — a trial or a
 * test shell sets TEST so its spend never lands on a live class. A class name this file does not know is an error, never
 * a silent default.
 */
const CLASSES = Object.freeze({
  W1: 'citizen wake',
  W2: 'a citizen speaks to another (interviews, doors, exchanges)',
  W3: 'reporter morning',
  W4: 'reporter write',
  W5: 'council and offices',
  W6: 'workers',
  W7: 'judges, gates, classifiers',
  W8: 'narrators and city voice',
  W9: 'builders and feeds',
  TEST: 'trials and tests',
  BUILD: 'build tools (the guest lanes\' wiring cards, engine agents)',
});

function known(cls, where) {
  if (!Object.prototype.hasOwnProperty.call(CLASSES, cls)) throw new Error('orKey: unknown class "' + cls + '"' + (where ? ' (' + where + ')' : ''));
  return cls;
}

// classOf(cls) -> the class the call is billed to: the environment's override, else the caller's, else null (a call no
// caller has classed goes on the shared key: the visible untagged remainder)
function classOf(cls) {
  const forced = String(process.env.GODWORLD_OR_CLASS || '').trim();
  if (forced) return known(forced, 'GODWORLD_OR_CLASS');
  return cls == null || cls === '' ? null : known(cls);
}

// keyFor(cls) -> the key to send; the class's own when set, else the shared key (undefined when neither is set, as before)
function keyFor(cls) {
  const c = classOf(cls);
  const own = c ? String(process.env['OPENROUTER_KEY_' + c] || '').trim() : '';
  return own || process.env.OPENROUTER_API_KEY;
}

module.exports = { CLASSES, classOf, keyFor };
