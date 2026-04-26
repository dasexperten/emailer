/**
 * GmailSender.gs — Owns all outbound Gmail traffic.
 *
 * Two send paths:
 *  - sendNew: brand new conversation (recipient required)
 *  - replyToThread: reply inside an existing Gmail thread; preserves
 *    Gmail's In-Reply-To/References threading headers automatically.
 *
 * Both paths can append a Drive attachment link inside the body.
 */

/**
 * Send a brand new email.
 * @param {string} recipient - target email address
 * @param {string} subject
 * @param {string} htmlBody
 * @param {string} plainBody
 * @param {?string} attachmentLink - shareable link, appended if not already in body
 * @returns {{message_id:string, thread_id:string}}
 */
function sendNew(recipient, subject, htmlBody, plainBody, attachmentLink) {
  if (!recipient) throw new Error('sendNew: recipient is required');
  if (!subject) subject = '(no subject)';

  var html = appendAttachmentToBody_(htmlBody, attachmentLink, 'html');
  var plain = appendAttachmentToBody_(plainBody, attachmentLink, 'plain');

  GmailApp.sendEmail(recipient, subject, plain, {
    htmlBody: html,
    name: 'Emailer'
  });

  // GmailApp.sendEmail returns void, so we resolve the just-sent thread by
  // searching the most recent thread to/from the recipient with this subject.
  var thread = findRecentSentThread_(recipient, subject);
  if (!thread) {
    return { message_id: null, thread_id: null };
  }
  var messages = thread.getMessages();
  var last = messages[messages.length - 1];
  return {
    message_id: last.getId(),
    thread_id: thread.getId()
  };
}

/**
 * Reply inside an existing Gmail thread.
 * Gmail handles In-Reply-To/References automatically when using
 * GmailMessage.reply() / GmailThread.reply().
 *
 * @param {string} threadId
 * @param {string} htmlBody
 * @param {string} plainBody
 * @param {?string} attachmentLink
 * @param {?string} inReplyToMessageId - specific message inside the thread
 * @returns {{message_id:string, thread_id:string}}
 */
function replyToThread(threadId, htmlBody, plainBody, attachmentLink, inReplyToMessageId) {
  if (!threadId) throw new Error('replyToThread: threadId is required');

  var thread;
  try {
    thread = GmailApp.getThreadById(threadId);
  } catch (e) {
    throw new Error('Invalid threadId "' + threadId + '": ' + e.message);
  }
  if (!thread) {
    throw new Error('Thread not found: ' + threadId);
  }

  var html = appendAttachmentToBody_(htmlBody, attachmentLink, 'html');
  var plain = appendAttachmentToBody_(plainBody, attachmentLink, 'plain');

  // Prefer replying to a specific message if provided — keeps the
  // In-Reply-To header pointing at the exact message Aram referenced.
  if (inReplyToMessageId) {
    var target = null;
    var msgs = thread.getMessages();
    for (var i = 0; i < msgs.length; i++) {
      if (msgs[i].getId() === inReplyToMessageId) {
        target = msgs[i];
        break;
      }
    }
    if (!target) {
      throw new Error(
        'in_reply_to_message_id ' + inReplyToMessageId +
        ' is not part of thread ' + threadId
      );
    }
    target.reply(plain, {
      htmlBody: html,
      name: 'Emailer'
    });
  } else {
    thread.reply(plain, {
      htmlBody: html,
      name: 'Emailer'
    });
  }

  // Re-read the thread to grab the freshly appended message.
  var refreshed = GmailApp.getThreadById(threadId);
  var refreshedMsgs = refreshed.getMessages();
  var newMsg = refreshedMsgs[refreshedMsgs.length - 1];
  return {
    message_id: newMsg.getId(),
    thread_id: refreshed.getId()
  };
}

/**
 * Append a "Attachment: <url>" line to a body if the body doesn't
 * already include the URL. Format-aware (html vs plain).
 * @param {string} body
 * @param {?string} link
 * @param {"html"|"plain"} format
 * @returns {string}
 * @private
 */
function appendAttachmentToBody_(body, link, format) {
  if (!link) return body || '';
  var safe = body || '';
  if (safe.indexOf(link) !== -1) return safe;
  if (format === 'html') {
    return safe +
      '<p style="margin:16px 0 0 0;font-size:14px;">' +
      'Attachment: <a href="' + link + '">' + link + '</a></p>';
  }
  return safe + '\n\nAttachment: ' + link;
}

/**
 * Best-effort lookup of the thread we just sent into.
 * Apps Script's GmailApp.sendEmail does not return the message object,
 * so we resolve via search on the user's own mailbox.
 * @param {string} recipient
 * @param {string} subject
 * @returns {?GoogleAppsScript.Gmail.GmailThread}
 * @private
 */
function findRecentSentThread_(recipient, subject) {
  var query = 'in:sent to:' + recipient + ' subject:"' + subject.replace(/"/g, '') + '"';
  var threads = GmailApp.search(query, 0, 1);
  return threads && threads.length ? threads[0] : null;
}
