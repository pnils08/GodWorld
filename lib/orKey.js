'use strict';
/**
 * lib/orKey.js — which OpenRouter key a model call is sent with (infrastructure.21 Task 3; builder 2026-12-03: "it would
 * be worth chasing the usage").
 *
 * The class rides on every request as its `user` (tagFor / tagClient): OpenRouter's analytics group by it as
 * external_user with no key and no registration (probe 2026-12-04, an unregistered value showed within 20 s). That is
 * the split. A class may also have its own key (spend caps, hard separation): OPENROUTER_KEY_<CLASS> when set, else
 * OPENROUTER_API_KEY — no class key set = the one key, as before.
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

// tagFor(cls) -> the class as the request's `user` field: OpenRouter's analytics group by it (external_user), no key or
// registration needed (probe 2026-12-04: an unregistered value showed within 20 s). A call no caller classed: untagged.
function tagFor(cls) {
  return 'godworld-' + (classOf(cls) || 'untagged');
}

// tagClient(client, cls) -> an Anthropic-SDK client on OpenRouter's messages endpoint that sends the class as
// metadata.user_id on every messages.create (the same analytics field; probe 2026-12-04). A caller's own metadata wins.
function tagClient(client, cls) {
  const create = client.messages.create.bind(client.messages);
  client.messages.create = (body, options) =>
    create(Object.assign({}, body, { metadata: Object.assign({ user_id: tagFor(cls) }, body && body.metadata) }), options);
  return client;
}

module.exports = { CLASSES, classOf, keyFor, tagFor, tagClient };
