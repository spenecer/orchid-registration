/**
 * Shared helpers for finishing generated documents.
 */

/**
 * Saves a Google Doc, makes sure it's in the output folder (see Settings.js), and returns its URL.
 * Docs made with DocumentApp.create start in My Drive and are moved; template copies are already
 * in the folder, and moving them there again is harmless.
 */
function finalizeDoc_(doc) {
  doc.saveAndClose();
  const file = DriveApp.getFileById(doc.getId());
  file.moveTo(getOutputFolder_());
  return file.getUrl();
}

/**
 * Shows the standard "✅ Open <label>" pop-up linking to a generated document.
 * Returns false (and shows nothing) when there's no spreadsheet UI, e.g. when called from a web page.
 */
function showLink_(url, label) {
  let ui;
  try {
    ui = SpreadsheetApp.getUi();
  } catch (e) {
    return false;
  }
  const html = HtmlService
    .createHtmlOutput(`<p>✅ <a href="${url}" target="_blank">Open ${escapeHtml_(label)}</a></p>`)
    .setWidth(300)
    .setHeight(80);
  ui.showModalDialog(html, `${label} Created`);
  return true;
}
