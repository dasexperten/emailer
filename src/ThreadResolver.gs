/**
 * ThreadResolver.gs — Read-side helpers for Gmail threads.
 *
 * Used by Main.gs to validate that a thread_id is reachable, and by
 * EmailComposer.gs to inform the reply tone (subject inheritance,
 * acknowledgement of last message).
 */

/**
 * Resolve thread metadata used to compose a coherent reply.
 * @param {string} threadId
 * @returns {{subject:string,
 *            last_message_from:string,
 *            last_message_snippet:string,
 *            message_count:number,
 *            participants:string[]}}
 */
function getThreadContext(threadId) {
  if (!threadId) throw new Error('getThreadContext: threadId is required');

  var thread = GmailApp.getThreadById(threadId);
  if (!thread) {
    throw new Error('Thread not found: ' + threadId);
  }

  var messages = thread.getMessages();
  var last = messages[messages.length - 1];

  var participants = {};
  for (var i = 0; i < messages.length; i++) {
    var m = messages[i];
    appendAddresses_(participants, m.getFrom());
    appendAddresses_(participants, m.getTo());
    appendAddresses_(participants, m.getCc());
  }

  var snippet = (last.getPlainBody() || '').replace(/\s+/g, ' ').trim();
  if (snippet.length > 240) snippet = snippet.substring(0, 237) + '...';

  return {
    subject: thread.getFirstMessageSubject() || '',
    last_message_from: last.getFrom() || '',
    last_message_snippet: snippet,
    message_count: messages.length,
    participants: Object.keys(participants)
  };
}

/**
 * Cheap reachability check — returns false if the thread cannot be loaded.
 * @param {string} threadId
 * @returns {boolean}
 */
function validateThreadAccess(threadId) {
  if (!threadId) return false;
  try {
    var thread = GmailApp.getThreadById(threadId);
    return !!thread;
  } catch (e) {
    return false;
  }
}

/**
 * Parse a comma-separated header value and add each address to `bag` as a key.
 * @param {object} bag - mutable map used as a set
 * @param {string} headerValue
 * @private
 */
function appendAddresses_(bag, headerValue) {
  if (!headerValue) return;
  var parts = headerValue.split(',');
  for (var i = 0; i < parts.length; i++) {
    var addr = extractEmailAddress_(parts[i]);
    if (addr) bag[addr.toLowerCase()] = true;
  }
}

/**
 * Pull the bare email out of a "Name <email@host>" header value.
 * @param {string} raw
 * @returns {string}
 * @private
 */
function extractEmailAddress_(raw) {
  if (!raw) return '';
  var match = raw.match(/<([^>]+)>/);
  if (match) return match[1].trim();
  return raw.trim();
}
