/**
 * Reading the spreadsheet's tabs as tables.
 *
 * Columns are always found by header name, never by position (users may reorder columns),
 * and tab and header names are fixed (see README "Naming rules").
 */

/** Required tab names. */
const SHEETS = {
  REG: "Orchid Registration",
  CLASSES: "Classes",
  TROPHY: "Trophy Group",
  SPECIAL: "Special Awards",
  TEAMS: "Judging Teams",
  EXHIBIT: "Exhibit",
  EXHIBITOR: "Exhibitor",
};

/**
 * Reads a tab into objects keyed by header name.
 *
 * - Headers and string values are trimmed; numbers, booleans and dates are left as they are.
 * - Completely blank rows (all empty or unchecked) are skipped.
 * - Each row object has a non-enumerable `_row`: its 1-based row number in the sheet, for writing back.
 * - Throws a readable error if the tab or any of `requiredCols` is missing.
 *
 * @param {string} sheetName  One of SHEETS.
 * @param {string[]} [requiredCols]
 * @param {Spreadsheet} [ss]
 * @return {{ sheet: Sheet, headers: string[], col: Object<string, number>, rows: Object[] }}
 *         `col` maps header name to 0-based column index (add 1 for getRange).
 */
function readTable_(sheetName, requiredCols, ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error(`The "${sheetName}" tab was not found.`);

  const values = sheet.getDataRange().getValues();
  const headers = (values[0] || []).map(h => String(h == null ? "" : h).trim());
  const col = indexMap(headers);

  const missing = (requiredCols || []).filter(c => col[c] === undefined);
  if (missing.length) {
    throw new Error(`The "${sheetName}" tab is missing column(s): ${missing.join(", ")}.`);
  }

  const rows = [];
  for (let r = 1; r < values.length; r++) {
    const obj = {};
    let blank = true;
    headers.forEach((h, c) => {
      if (!h) return;
      let v = values[r][c];
      if (typeof v === "string") v = v.trim();
      if (v !== "" && v !== null && v !== false) blank = false;
      obj[h] = v;
    });
    if (blank) continue;
    Object.defineProperty(obj, "_row", { value: r + 1 });
    rows.push(obj);
  }

  return { sheet, headers, col, rows };
}

/** A cell value as a trimmed string; null, undefined and false become "". */
function str_(v) {
  return v == null || v === false ? "" : String(v).trim();
}

/**
 * Finds an entry in Orchid Registration by Entry ID.
 * Returns { table, row } where row._row is the sheet row; throws if the entry isn't there.
 */
function findEntryRow_(entryId, requiredCols) {
  const table = readTable_(SHEETS.REG, ["Entry ID"].concat(requiredCols || []));
  const row = table.rows.find(r => str_(r["Entry ID"]) === str_(entryId));
  if (!row) throw new Error(`Entry ${entryId} was not found.`);
  return { table, row };
}

/** Writes one cell of a table row, by header name. */
function setCell_(table, row, header, value) {
  table.sheet.getRange(row._row, table.col[header] + 1).setValue(value);
}

/**
 * Reads Orchid Registration into plain entry objects shared by the web pages and the reports.
 * Placement columns (1st, 2nd, 3rd, Best of Class) keep their raw cell values.
 */
function readEntries_(ss) {
  return readTable_(SHEETS.REG, [], ss).rows.map(r => ({
    entryId: str_(r["Entry ID"]),
    exhibit: str_(r["Exhibit"]),
    exhibitorId: str_(r["Exhibitor"]),
    entryName: str_(r["Entry Name"]),
    class: str_(r["Class"]),
    parent1: str_(r["Parent 1"]),
    parent2: str_(r["Parent 2"]),
    special: str_(r["Special"]),
    "1st": r["1st"],
    "2nd": r["2nd"],
    "3rd": r["3rd"],
    "Best of Class": r["Best of Class"],
  }));
}
