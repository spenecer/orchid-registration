/**
 * Per-install configuration, stored in a hidden "Settings" tab of the spreadsheet.
 *
 * Values live in the sheet (not in script globals or PropertiesService) so that each copy of
 * the installer sheet carries its own settings, and the code can later run as a shared library.
 *
 * The tab has three columns: Key | Value | Description.
 */

const SETTINGS_SHEET = "Settings";

/** Output folders created by setup(), keyed by the kind passed to getOutputFolder_(). */
const OUTPUT_FOLDERS = {
  reports: { key: "reportsFolderId", name: "Reports" },
  judging: { key: "judgingFolderId", name: "Judging Sheets" },
  labels:  { key: "labelsFolderId",  name: "Labels" },
};

const SETTING_DESCRIPTIONS = {
  spreadsheetId: "Written by Setup. If it doesn't match this spreadsheet, this is a fresh copy and Setup must be run.",
  reportsFolderId: "Drive folder for reports (exhibit, exhibitor, winners, tallies, team reports).",
  judgingFolderId: "Drive folder for judging sheets.",
  labelsFolderId: "Drive folder for plant labels.",
  siteUrl: "Google Site URL opened by Orchid Tools > Go to Website.",
};

/** Returns all settings as a { key: value } object. Missing tab returns {}. */
function getSettings_(ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SETTINGS_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return {};

  const settings = {};
  sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues().forEach(([key, value]) => {
    key = String(key).trim();
    if (key) settings[key] = String(value).trim();
  });
  return settings;
}

/** Returns a single setting, or "" if it isn't set. */
function getSetting_(key, ss) {
  return getSettings_(ss)[key] || "";
}

/** Writes a setting, adding a row for it if needed. */
function setSetting_(key, value, ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getOrCreateSettingsSheet_(ss);

  const lastRow = sheet.getLastRow();
  const keys = lastRow >= 2
    ? sheet.getRange(2, 1, lastRow - 1, 1).getValues().map(r => String(r[0]).trim())
    : [];
  const idx = keys.indexOf(key);

  if (idx >= 0) {
    sheet.getRange(idx + 2, 2).setValue(value);
  } else {
    sheet.appendRow([key, value, SETTING_DESCRIPTIONS[key] || ""]);
  }
}

function getOrCreateSettingsSheet_(ss) {
  let sheet = ss.getSheetByName(SETTINGS_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(SETTINGS_SHEET);
    sheet.getRange(1, 1, 1, 3).setValues([["Key", "Value", "Description"]]).setFontWeight("bold");
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(1, 160);
    sheet.setColumnWidth(2, 360);
    sheet.setColumnWidth(3, 520);
    sheet.hideSheet();
  }
  return sheet;
}

/** True when setup() has been run on this spreadsheet (not just on the sheet it was copied from). */
function isSetUp_(ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  return getSetting_("spreadsheetId", ss) === ss.getId();
}

/**
 * Returns the Drive folder for generated files of the given kind ("reports", "judging", "labels").
 * Throws with a readable message if Setup hasn't been run, so callers in menus and web pages
 * both surface the problem.
 */
function getOutputFolder_(kind, ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  const spec = OUTPUT_FOLDERS[kind];
  if (!spec) throw new Error(`Unknown output folder kind: ${kind}`);

  if (!isSetUp_(ss)) {
    throw new Error("This spreadsheet hasn't been set up yet. Run Orchid Tools > Setup.");
  }
  const id = getSetting_(spec.key, ss);
  if (!id) {
    throw new Error(`No ${spec.name} folder is configured. Run Orchid Tools > Setup.`);
  }
  try {
    return DriveApp.getFolderById(id);
  } catch (err) {
    throw new Error(`The ${spec.name} folder (${id}) can't be opened. Run Orchid Tools > Setup to recreate it.`);
  }
}

/**
 * Menu: Orchid Tools > Setup.
 *
 * Safe to run more than once. Creates the Settings tab and any output folders that are missing or
 * can't be opened (existing, working folders are kept), asks for the Google Site URL, and records
 * this spreadsheet's ID so the full menu appears.
 */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  getOrCreateSettingsSheet_(ss);

  // Output folders: keep any that still open; create the rest under one parent folder
  // next to this spreadsheet.
  const settings = getSettings_(ss);
  const freshCopy = settings.spreadsheetId !== ss.getId();
  let parent = null;
  const created = [];

  Object.keys(OUTPUT_FOLDERS).forEach(kind => {
    const spec = OUTPUT_FOLDERS[kind];
    // On a fresh copy, folder IDs belong to the sheet it was copied from: always make new ones.
    if (!freshCopy && settings[spec.key] && canOpenFolder_(settings[spec.key])) return;

    parent = parent || createParentFolder_(ss);
    const folder = parent.createFolder(spec.name);
    setSetting_(spec.key, folder.getId(), ss);
    created.push(spec.name);
  });

  // Site URL: optional. Blank keeps the current value.
  const currentUrl = freshCopy ? "" : (settings.siteUrl || "");
  const resp = ui.prompt(
    "Google Site URL",
    "Paste the URL of this show's Google Site (used by Go to Website).\n" +
      (currentUrl ? `Current: ${currentUrl}\nLeave blank to keep it.` : "You can leave this blank and run Setup again later."),
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() === ui.Button.OK) {
    const url = resp.getResponseText().trim();
    if (url) setSetting_("siteUrl", url, ss);
    else if (freshCopy) setSetting_("siteUrl", "", ss);
  } else if (freshCopy) {
    setSetting_("siteUrl", "", ss);
  }

  setSetting_("spreadsheetId", ss.getId(), ss);
  onOpen(); // rebuild the menu now that setup is done

  ui.alert(
    "Setup complete",
    (created.length ? `Created folders: ${created.join(", ")}` + (parent ? ` in "${parent.getName()}".` : ".") : "Existing folders kept.") +
      "\n\nSettings are stored in the hidden Settings tab.",
    ui.ButtonSet.OK
  );
}

function canOpenFolder_(id) {
  try {
    return !DriveApp.getFolderById(id).isTrashed();
  } catch (err) {
    return false;
  }
}

/** Creates "<spreadsheet name> Output" in the spreadsheet's Drive folder (or My Drive). */
function createParentFolder_(ss) {
  const name = `${ss.getName()} Output`;
  try {
    const parents = DriveApp.getFileById(ss.getId()).getParents();
    if (parents.hasNext()) return parents.next().createFolder(name);
  } catch (err) {
    // No access to the spreadsheet's folder (e.g. shared view-only): fall back to My Drive.
  }
  return DriveApp.getRootFolder().createFolder(name);
}
