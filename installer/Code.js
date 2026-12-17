/**
 * Orchid installer: the only code in each society's spreadsheet.
 *
 * Everything else lives in the Orchid library (library/ in the orchid repo). Keep this file
 * small and stable: changing it means pushing to every society's copy (see
 * docs/pushing-updates.md). Menu items and page features are added in the library.
 *
 * If you change this file, increase INSTALLER_VERSION, and if the library depends on the
 * change, raise MIN_INSTALLER_VERSION_ in library/Api.js to the same number.
 */
const INSTALLER_VERSION = 2;

/** Simple trigger: builds the Orchid Tools menu. */
function onOpen(e) {
  Orchid.buildMenu(e, INSTALLER_VERSION);
}

/**
 * Simple trigger: gives a new entry its Entry ID as soon as its Entry Name is entered.
 *
 * This runs on every edit, so it is kept here instead of in the library: loading the library
 * takes a few seconds, which made the ID appear only after the user had moved on to the next
 * cell. Same rule as the library's updateCount (used by the uploader): rows with an Entry Name
 * and no Entry ID get highest existing ID + 1. Columns are found by header name.
 */
function onEdit(e) {
  // Every spreadsheet call is a round trip to Google, so this makes as few as possible:
  // the header row, then (only for Entry Name edits) one read of the tab and one write.
  const range = e && e.range;
  if (!range) return;
  const sheet = range.getSheet();
  if (sheet.getName() !== "Orchid Registration") return;
  const firstRow = range.getRow();
  const lastRow = firstRow + range.getNumRows() - 1;
  if (lastRow < 2) return;

  const headers = sheet.getRange("1:1").getValues()[0].map(h => String(h).trim());
  const idCol = headers.indexOf("Entry ID");
  const nameCol = headers.indexOf("Entry Name");
  const firstCol = range.getColumn() - 1;
  if (idCol < 0 || nameCol < firstCol || nameCol > firstCol + range.getNumColumns() - 1) return;

  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    const rows = sheet.getDataRange().getValues();
    let next = 1;
    for (let r = 1; r < rows.length; r++) {
      const id = rows[r][idCol];
      if (typeof id === "number" && id >= next) next = id + 1;
    }
    const start = Math.max(firstRow, 2);
    const ids = [];
    let changed = false;
    for (let row = start; row <= lastRow; row++) {
      const values = rows[row - 1] || [];
      if (!values[idCol] && values[nameCol]) {
        ids.push([next++]);
        changed = true;
      } else {
        ids.push([values[idCol] === undefined ? "" : values[idCol]]);
      }
    }
    if (changed) sheet.getRange(start, idCol + 1, ids.length, 1).setValues(ids);
  } finally {
    lock.releaseLock();
  }
}

/** Web app: serves the Google Site pages (?page=upload | ribbon | kanban | special). */
function doGet(e) {
  return Orchid.doGet(e, INSTALLER_VERSION);
}

/** Every server call from a web page or dialog (orchid.run in the library's Server.html). */
function run(name, args) {
  return Orchid.run(name, args, INSTALLER_VERSION);
}

// Menu slots: the library decides what each one does (library/Menu.js).
function menu1() { Orchid.runMenu(1, INSTALLER_VERSION); }
function menu2() { Orchid.runMenu(2, INSTALLER_VERSION); }
function menu3() { Orchid.runMenu(3, INSTALLER_VERSION); }
function menu4() { Orchid.runMenu(4, INSTALLER_VERSION); }
function menu5() { Orchid.runMenu(5, INSTALLER_VERSION); }
function menu6() { Orchid.runMenu(6, INSTALLER_VERSION); }
function menu7() { Orchid.runMenu(7, INSTALLER_VERSION); }
function menu8() { Orchid.runMenu(8, INSTALLER_VERSION); }
function menu9() { Orchid.runMenu(9, INSTALLER_VERSION); }
function menu10() { Orchid.runMenu(10, INSTALLER_VERSION); }
function menu11() { Orchid.runMenu(11, INSTALLER_VERSION); }
function menu12() { Orchid.runMenu(12, INSTALLER_VERSION); }
function menu13() { Orchid.runMenu(13, INSTALLER_VERSION); }
function menu14() { Orchid.runMenu(14, INSTALLER_VERSION); }
function menu15() { Orchid.runMenu(15, INSTALLER_VERSION); }
function menu16() { Orchid.runMenu(16, INSTALLER_VERSION); }
function menu17() { Orchid.runMenu(17, INSTALLER_VERSION); }
function menu18() { Orchid.runMenu(18, INSTALLER_VERSION); }
function menu19() { Orchid.runMenu(19, INSTALLER_VERSION); }
function menu20() { Orchid.runMenu(20, INSTALLER_VERSION); }
function menu21() { Orchid.runMenu(21, INSTALLER_VERSION); }
function menu22() { Orchid.runMenu(22, INSTALLER_VERSION); }
function menu23() { Orchid.runMenu(23, INSTALLER_VERSION); }
function menu24() { Orchid.runMenu(24, INSTALLER_VERSION); }
function menu25() { Orchid.runMenu(25, INSTALLER_VERSION); }
function menu26() { Orchid.runMenu(26, INSTALLER_VERSION); }
function menu27() { Orchid.runMenu(27, INSTALLER_VERSION); }
function menu28() { Orchid.runMenu(28, INSTALLER_VERSION); }
function menu29() { Orchid.runMenu(29, INSTALLER_VERSION); }
function menu30() { Orchid.runMenu(30, INSTALLER_VERSION); }
