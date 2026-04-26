/**
 * Main.gs — Entry point for the Emailer web app.
 *
 * Receives a JSON payload via doPost and routes it to either the
 * "new email" or the "reply in thread" pipeline. Every call is logged.
 *
 * Expected payload:
 * {
 *   "task":                  string,            // human-readable task name
 *   "recipient":             string (email),    // required when no thread_id
 *   "subject":               string,            // optional, ignored on reply
 *   "content_brief":         string,            // what to write about
 *   "attachment_link":       string,            // optional pre-made artifact
 *   "skill_call":            string,            // optional skill from my-skills
 *   "context":               string,            // optional extra info
 *   "thread_id":             string,            // optional Gmail thread ID
 *   "in_reply_to_message_id":string             // optional specific message
 * }
 *
 * Response:
 * {
 *   "success":    boolean,
 *   "mode":       "new" | "reply",
 *   "message_id": string,
 *   "thread_id":  string,
 *   "doc_link":   string,
 *   "log_id":     string,
 *   "error":      string | null
 * }
 */

/**
 * HTTP POST handler. Apps Script web-app entry point.
 * @param {GoogleAppsScript.Events.DoPost} e
 * @returns {GoogleAppsScript.Content.TextOutput}
 */
function doPost(e) {
  var payload = {};
  var result = {
    success: false,
    mode: null,
    message_id: null,
    thread_id: null,
    doc_link: null,
    log_id: null,
    error: null
  };

  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error('Empty request body');
    }
    payload = JSON.parse(e.postData.contents);
    result = handleRequest(payload);
  } catch (err) {
    result.success = false;
    result.error = err && err.message ? err.message : String(err);
    try {
      result.log_id = logOperation(payload, result);
    } catch (logErr) {
      // Logging failure should never mask the original error.
    }
  }

  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Core router. Decides between new-email and reply-in-thread flows.
 * @param {object} payload
 * @returns {object} response object (see file header)
 */
function handleRequest(payload) {
  var response = {
    success: false,
    mode: null,
    message_id: null,
    thread_id: null,
    doc_link: null,
    log_id: null,
    error: null
  };

  var brief = payload.content_brief || '';
  var attachmentLink = payload.attachment_link || null;
  var skillCall = payload.skill_call || null;
  var context = payload.context || '';
  var threadId = payload.thread_id || null;
  var inReplyTo = payload.in_reply_to_message_id || null;

  // 1. Resolve content source: pre-made attachment OR skill+doc pipeline.
  var skillResult = null;
  var docLink = null;

  if (!attachmentLink) {
    if (skillCall) {
      skillResult = callSkill(skillCall, {
        brief: brief,
        context: context,
        task: payload.task || ''
      });
    } else {
      skillResult = { content: brief, metadata: { source: 'brief_only' } };
    }
    var docTitle = (payload.task || 'Emailer report') + ' — ' + new Date().toISOString();
    var docId = buildReport(skillResult.content, docTitle);
    docLink = saveToDrive(docId, getDefaultDriveFolder_());
  }

  // 2. Resolve thread context if reply mode.
  var threadContext = null;
  if (threadId) {
    if (!validateThreadAccess(threadId)) {
      throw new Error('Thread not accessible: ' + threadId);
    }
    threadContext = getThreadContext(threadId);
  }

  // 3. Compose the email body.
  var composed = composeEmail(
    brief,
    skillResult,
    attachmentLink || docLink,
    threadContext
  );

  // 4. Dispatch.
  var sendResult;
  if (threadId) {
    response.mode = 'reply';
    sendResult = replyToThread(
      threadId,
      composed.body_html,
      composed.body_plain,
      attachmentLink || docLink,
      inReplyTo
    );
  } else {
    response.mode = 'new';
    if (!payload.recipient) {
      throw new Error('recipient is required for new emails (no thread_id given)');
    }
    sendResult = sendNew(
      payload.recipient,
      payload.subject || composed.subject,
      composed.body_html,
      composed.body_plain,
      attachmentLink || docLink
    );
  }

  response.success = true;
  response.message_id = sendResult.message_id;
  response.thread_id = sendResult.thread_id;
  response.doc_link = docLink;
  response.log_id = logOperation(payload, response);
  return response;
}

/**
 * Reads the default Drive folder name from PropertiesService,
 * falling back to "Emailer Reports".
 * @returns {string}
 * @private
 */
function getDefaultDriveFolder_() {
  var props = PropertiesService.getScriptProperties();
  return props.getProperty('DEFAULT_DRIVE_FOLDER') || 'Emailer Reports';
}
