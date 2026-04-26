/**
 * DriveManager.gs — Owns Google Drive interactions.
 *
 * Responsibilities:
 *  - move newly-created docs into a known folder (created on demand)
 *  - set sharing so anyone with the link can view
 *  - return the shareable URL
 */

/**
 * Move a Doc into folderName (creating the folder if needed) and
 * publish a "anyone-with-link can view" URL.
 * @param {string} docId - file ID returned by buildReport
 * @param {string} folderName - destination folder name in My Drive
 * @returns {string} shareable Drive URL
 */
function saveToDrive(docId, folderName) {
  if (!docId) throw new Error('saveToDrive: docId is required');
  var folder = ensureFolder_(folderName || 'Emailer Reports');
  var file = DriveApp.getFileById(docId);

  // DriveApp.createFile/DocumentApp.create puts the file in the root.
  // Re-parent it: add to target folder, remove from root.
  folder.addFile(file);
  var root = DriveApp.getRootFolder();
  try {
    root.removeFile(file);
  } catch (e) {
    // If user uses Drive shortcuts, removeFile may throw — non-fatal.
  }

  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getUrl();
}

/**
 * Find a folder by name at the Drive root, or create it.
 * @param {string} folderName
 * @returns {GoogleAppsScript.Drive.Folder}
 * @private
 */
function ensureFolder_(folderName) {
  var iter = DriveApp.getFoldersByName(folderName);
  if (iter.hasNext()) {
    return iter.next();
  }
  return DriveApp.createFolder(folderName);
}
