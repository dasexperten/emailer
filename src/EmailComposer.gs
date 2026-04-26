/**
 * EmailComposer.gs — Builds the subject and the HTML/plain body of an email.
 *
 * Two paths:
 *  - reply mode: threadContext is provided; subject inherits from the thread,
 *    body opens with an acknowledgement of the previous message.
 *  - new mode: subject is derived from the brief.
 */

/**
 * Compose the email payload.
 * @param {string} brief - the original content_brief from the request
 * @param {?{content:string, metadata:object}} skillResult - skill output, if any
 * @param {?string} attachmentLink - shareable Drive link to inline at footer
 * @param {?{subject:string,last_message_from:string,last_message_snippet:string,
 *           message_count:number,participants:string[]}} threadContext
 * @returns {{subject:string, body_html:string, body_plain:string}}
 */
function composeEmail(brief, skillResult, attachmentLink, threadContext) {
  var isReply = !!threadContext;
  var subject = isReply
    ? sanitizeReplySubject_(threadContext.subject)
    : deriveSubjectFromBrief_(brief);

  var content = (skillResult && skillResult.content) ? skillResult.content : (brief || '');
  var bodyHtml = renderHtml_(content, attachmentLink, threadContext);
  var bodyPlain = renderPlain_(content, attachmentLink, threadContext);

  return {
    subject: subject,
    body_html: bodyHtml,
    body_plain: bodyPlain
  };
}

/**
 * Strip leading "Re: " chains and re-add a single "Re:" prefix.
 * @param {string} originalSubject
 * @returns {string}
 * @private
 */
function sanitizeReplySubject_(originalSubject) {
  var s = (originalSubject || '').replace(/^(\s*re:\s*)+/i, '').trim();
  return 'Re: ' + (s || '(no subject)');
}

/**
 * Derive a short subject line (<= 80 chars) from the first sentence of brief.
 * @param {string} brief
 * @returns {string}
 * @private
 */
function deriveSubjectFromBrief_(brief) {
  var text = (brief || '').trim();
  if (!text) return 'Update from Emailer';
  var firstLine = text.split(/[\n\r.!?]/)[0].trim();
  if (firstLine.length > 80) firstLine = firstLine.substring(0, 77) + '...';
  return firstLine;
}

/**
 * Build the inline-styled HTML body.
 * @param {string} content
 * @param {?string} attachmentLink
 * @param {?object} threadContext
 * @returns {string}
 * @private
 */
function renderHtml_(content, attachmentLink, threadContext) {
  var safeContent = escapeHtml_(content).replace(/\n/g, '<br>');
  var ackBlock = '';
  if (threadContext) {
    ackBlock =
      '<div style="background:#f5f7fa;padding:12px 16px;border-left:3px solid #4a90e2;' +
      'margin:0 0 16px 0;font-size:13px;color:#444;">' +
      '<strong>In reply to ' + escapeHtml_(threadContext.last_message_from || 'previous message') + ':</strong><br>' +
      '<em>' + escapeHtml_(threadContext.last_message_snippet || '') + '</em>' +
      '</div>';
  }

  var attachmentBlock = '';
  if (attachmentLink) {
    attachmentBlock =
      '<p style="margin:16px 0 0 0;font-size:14px;">' +
      'Attachment: <a href="' + escapeHtml_(attachmentLink) + '" ' +
      'style="color:#4a90e2;text-decoration:none;">' + escapeHtml_(attachmentLink) + '</a>' +
      '</p>';
  }

  return [
    '<div style="font-family:Arial,Helvetica,sans-serif;color:#222;max-width:640px;margin:0 auto;">',
    '<div style="border-bottom:2px solid #4a90e2;padding:0 0 8px 0;margin:0 0 16px 0;">',
    '<span style="font-size:18px;font-weight:bold;color:#4a90e2;">Das Experten</span>',
    '</div>',
    ackBlock,
    '<div style="font-size:14px;line-height:1.55;">' + safeContent + '</div>',
    attachmentBlock,
    '<div style="border-top:1px solid #e1e4e8;margin:24px 0 0 0;padding:8px 0 0 0;' +
      'font-size:11px;color:#888;">',
    'Sent automatically by Emailer · ' + escapeHtml_(new Date().toUTCString()),
    '</div>',
    '</div>'
  ].join('');
}

/**
 * Build the plaintext fallback body.
 * @param {string} content
 * @param {?string} attachmentLink
 * @param {?object} threadContext
 * @returns {string}
 * @private
 */
function renderPlain_(content, attachmentLink, threadContext) {
  var lines = [];
  if (threadContext) {
    lines.push('In reply to ' + (threadContext.last_message_from || 'previous message') + ':');
    lines.push('> ' + (threadContext.last_message_snippet || ''));
    lines.push('');
  }
  lines.push(content || '');
  if (attachmentLink) {
    lines.push('');
    lines.push('Attachment: ' + attachmentLink);
  }
  lines.push('');
  lines.push('--');
  lines.push('Sent automatically by Emailer · ' + new Date().toUTCString());
  return lines.join('\n');
}

/**
 * Minimal HTML escape for text we control but want to safely embed.
 * @param {string} s
 * @returns {string}
 * @private
 */
function escapeHtml_(s) {
  if (s === null || s === undefined) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
