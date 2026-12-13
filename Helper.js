
// Utility: turn header row into {headerName: columnIndex}
function indexMap(headers) {
  const map = {};
  headers.forEach((h, i) => {
    const key = String(h ?? "").trim();
    if (key) map[key] = i;
  });
  return map;
}

// Helper: normalize booleans
function asBool(v) {
  const s = String(v).trim().toLowerCase();
  return v === true || s === 'true' || s === 'y' || s === 'yes' || s === '1';
}

// Normalize string helper
function normalize(val) {
  return String(val || "")
    .trim()
    .toLowerCase();
}

// Helper function to get range based on user choice
function getRangeFromUserOrSelection(sheet, ui) {
  const response = ui.alert(
    "Select Range",
    "Click YES to use the current selection,\nClick NO to enter a range manually.",
    ui.ButtonSet.YES_NO_CANCEL
  );

  if (response == ui.Button.YES) {
    const range = sheet.getActiveRange();
    if (!range) {
      ui.alert("No range selected. Please select a range first.");
      return null;
    }
    return range;
  } else if (response == ui.Button.NO) {
    const input = ui.prompt("Enter the data range (e.g., A2:F100):");
    if (input.getSelectedButton() !== ui.Button.OK) {
      ui.alert("Operation cancelled.");
      return null;
    }
    const rangeString = input.getResponseText();
    try {
      return sheet.getRange(rangeString);
    } catch (e) {
      ui.alert("Invalid range: " + rangeString);
      return null;
    }
  } else {
    ui.alert("Operation cancelled.");
    return null;
  }
}

/**
 * Filters a range to include only visible rows (filter-hidden or user-hidden).
 * @param {GoogleAppsScript.Spreadsheet.Range} range
 * @return {Array<Array<any>>} visible rows only
 */
function filterRangeToVisibleRows(range) {
  if (!range) return [];

  const sheet = range.getSheet();
  const startRow = range.getRow();
  const numRows = range.getNumRows();
  const values = range.getValues();

  const visible = [];

  for (let i = 0; i < numRows; i++) {
    const sheetRow = startRow + i;

    if (
      sheet.isRowHiddenByFilter(sheetRow) ||
      sheet.isRowHiddenByUser(sheetRow)
    ) {
      continue;
    }

    visible.push(values[i]);
  }

  return visible;
}

/** Escapes a value for safe insertion into HTML text or a quoted attribute. */
function escapeHtml_(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
